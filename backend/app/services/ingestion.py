import csv
import hashlib
import io
import json
import re
import uuid
from dataclasses import dataclass

import docx
import fitz  # PyMuPDF

from app.config import get_settings
from app.db.pool import get_conn
from app.services.embeddings import EmbeddingService

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md", ".csv", ".json"}
HEADING_RE = re.compile(r"^(?:#{1,4}\s+.+|(?:\d+\.)+\s+[A-Z].+|[A-Z][A-Z0-9\s/-]{4,60})$")


@dataclass
class ExtractedPage:
    page_number: int | None
    text: str


@dataclass
class ParentSegment:
    chunk_index: int
    heading: str
    page_number: int | None
    section: str
    content: str
    token_count: int


def extract_text_from_bytes(file_name: str, data: bytes) -> list[ExtractedPage]:
    ext = "." + file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported file extension: {ext or 'none'}")

    if ext == ".pdf":
        pages: list[ExtractedPage] = []
        with fitz.open(stream=data, filetype="pdf") as doc:
            for idx, page in enumerate(doc, start=1):
                txt = page.get_text("text").strip()
                if txt:
                    pages.append(ExtractedPage(page_number=idx, text=txt))
        return pages

    if ext == ".docx":
        document = docx.Document(io.BytesIO(data))
        lines = [p.text.strip() for p in document.paragraphs if p.text.strip()]
        return [ExtractedPage(page_number=1, text="\n".join(lines))]

    raw = data.decode("utf-8", errors="replace")
    if ext == ".csv":
        reader = csv.DictReader(io.StringIO(raw))
        rows = [" | ".join(f"{k}: {v}" for k, v in row.items() if v) for row in reader]
        return [ExtractedPage(page_number=1, text="\n".join(rows))]

    if ext == ".json":
        parsed = json.loads(raw)
        formatted = json.dumps(parsed, indent=2, ensure_ascii=False)
        return [ExtractedPage(page_number=1, text=formatted)]

    return [ExtractedPage(page_number=1, text=raw.strip())]


def build_parent_child_chunks(
    pages: list[ExtractedPage],
    parent_max_chars: int = 1200,
    child_max_chars: int = 420,
    child_overlap: int = 80,
) -> tuple[list[ParentSegment], list[tuple[int, int, str]]]:
    """Structure-aware parent-child chunking preserving headings and page numbers."""
    parents: list[ParentSegment] = []
    children: list[tuple[int, int, str]] = []  # (parent_idx, child_idx, content)

    current_heading = "Overview"
    current_buf: list[str] = []
    current_page: int | None = 1

    def flush_parent() -> None:
        nonlocal current_buf
        text = "\n".join(current_buf).strip()
        if not text:
            current_buf = []
            return
        # Split oversized section into parent_max_chars windows
        start = 0
        while start < len(text):
            piece = text[start : start + parent_max_chars].strip()
            if piece:
                p_idx = len(parents)
                parents.append(
                    ParentSegment(
                        chunk_index=p_idx,
                        heading=current_heading[:140],
                        page_number=current_page,
                        section=current_heading[:140],
                        content=piece,
                        token_count=max(1, len(piece.split())),
                    )
                )
            start += parent_max_chars - 100 if len(text) > parent_max_chars else parent_max_chars
        current_buf = []

    for page in pages:
        current_page = page.page_number
        for raw_line in page.text.splitlines():
            line = raw_line.strip()
            if not line:
                continue
            if HEADING_RE.match(line) and len(line) <= 120:
                flush_parent()
                current_heading = line.lstrip("# ").strip()
                current_buf.append(line)
            else:
                current_buf.append(line)
                if sum(len(x) for x in current_buf) >= parent_max_chars:
                    flush_parent()
    flush_parent()

    child_global_idx = 0
    for p_idx, parent in enumerate(parents):
        text = parent.content
        if len(text) <= child_max_chars:
            children.append((p_idx, child_global_idx, text))
            child_global_idx += 1
            continue
        pos = 0
        while pos < len(text):
            slice_txt = text[pos : pos + child_max_chars].strip()
            if slice_txt:
                children.append((p_idx, child_global_idx, slice_txt))
                child_global_idx += 1
            if pos + child_max_chars >= len(text):
                break
            pos += max(1, child_max_chars - child_overlap)

    return parents, children


def ingest_document(
    *,
    workspace_id: str,
    user_id: str | None,
    title: str,
    doc_type: str,
    source_type: str,
    file_name: str,
    mime_type: str,
    data: bytes,
) -> dict:
    settings = get_settings()
    if len(data) == 0:
        raise ValueError("Uploaded file is empty")
    if len(data) > settings.max_upload_bytes:
        raise ValueError(f"File exceeds maximum size of {settings.max_upload_bytes} bytes")

    content_hash = hashlib.sha256(data).hexdigest()
    pages = extract_text_from_bytes(file_name, data)
    full_text = "\n\n".join(p.text for p in pages).strip()
    if not full_text:
        raise ValueError("No extractable text found in document")

    parents, children = build_parent_child_chunks(pages)
    embedder = EmbeddingService()
    child_texts = [c[2] for c in children]
    vectors, embed_mode = embedder.embed_texts(child_texts, batch_size=32)

    with get_conn() as conn:
        with conn.cursor() as cur:
            # Duplicate hash check within workspace
            cur.execute(
                """
                SELECT d.id, d.title, dv.version_number
                FROM document_versions dv
                JOIN documents d ON d.id = dv.document_id
                WHERE dv.workspace_id = %s AND dv.content_hash = %s
                LIMIT 1
                """,
                (workspace_id, content_hash),
            )
            dup = cur.fetchone()
            if dup:
                return {
                    "document_id": str(dup["id"]),
                    "title": dup["title"],
                    "version": dup["version_number"],
                    "status": "duplicate_skipped",
                    "parent_chunks": 0,
                    "child_chunks": 0,
                    "embedding_mode": embed_mode,
                }

            # Check if document with same title exists in workspace -> version bump
            cur.execute(
                "SELECT id, current_version FROM documents WHERE workspace_id = %s AND title = %s LIMIT 1",
                (workspace_id, title),
            )
            existing_doc = cur.fetchone()
            if existing_doc:
                doc_id = str(existing_doc["id"])
                version_number = int(existing_doc["current_version"]) + 1
                cur.execute(
                    "UPDATE documents SET current_version = %s, doc_type = %s, status = 'indexed', updated_at = NOW() WHERE id = %s",
                    (version_number, doc_type, doc_id),
                )
                # Remove previous active chunks on reindex so stale version chunks aren't retrieved
                cur.execute("DELETE FROM child_chunks WHERE document_id = %s AND workspace_id = %s", (doc_id, workspace_id))
                cur.execute("DELETE FROM parent_chunks WHERE document_id = %s AND workspace_id = %s", (doc_id, workspace_id))
            else:
                doc_id = str(uuid.uuid4())
                version_number = 1
                cur.execute(
                    """
                    INSERT INTO documents (id, workspace_id, title, doc_type, source_type, current_version, status, created_by)
                    VALUES (%s, %s, %s, %s, %s, %s, 'indexed', %s)
                    """,
                    (doc_id, workspace_id, title, doc_type, source_type, version_number, user_id),
                )

            version_id = str(uuid.uuid4())
            cur.execute(
                """
                INSERT INTO document_versions (
                    id, document_id, workspace_id, version_number, content_hash,
                    file_name, mime_type, byte_size, raw_text, metadata_json
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                """,
                (
                    version_id,
                    doc_id,
                    workspace_id,
                    version_number,
                    content_hash,
                    file_name,
                    mime_type,
                    len(data),
                    full_text,
                    json.dumps({"embedding_mode": embed_mode, "pages": len(pages)}),
                ),
            )

            parent_ids: list[str] = []
            for p in parents:
                pid = str(uuid.uuid4())
                parent_ids.append(pid)
                cur.execute(
                    """
                    INSERT INTO parent_chunks (
                        id, workspace_id, document_id, version_id, chunk_index,
                        heading, page_number, section, content, token_count
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        pid,
                        workspace_id,
                        doc_id,
                        version_id,
                        p.chunk_index,
                        p.heading,
                        p.page_number,
                        p.section,
                        p.content,
                        p.token_count,
                    ),
                )

            for (p_idx, c_idx, c_text), vec in zip(children, vectors):
                cid = str(uuid.uuid4())
                p_meta = parents[p_idx]
                cur.execute(
                    """
                    INSERT INTO child_chunks (
                        id, workspace_id, document_id, version_id, parent_id,
                        chunk_index, content, embedding, metadata_json
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                    """,
                    (
                        cid,
                        workspace_id,
                        doc_id,
                        version_id,
                        parent_ids[p_idx],
                        c_idx,
                        c_text,
                        vec,
                        json.dumps({
                            "title": title,
                            "doc_type": doc_type,
                            "heading": p_meta.heading,
                            "page_number": p_meta.page_number,
                            "version": version_number,
                        }),
                    ),
                )

        conn.commit()

    return {
        "document_id": doc_id,
        "version_id": version_id,
        "title": title,
        "version": version_number,
        "status": "indexed",
        "parent_chunks": len(parents),
        "child_chunks": len(children),
        "embedding_mode": embed_mode,
    }
