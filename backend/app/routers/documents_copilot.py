import json
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.db.pool import get_conn
from app.deps import AuthContext, require_perm
from app.services.ingestion import ingest_document
from app.services.rag_engine import run_rag_query

router = APIRouter(prefix="/api/v1", tags=["knowledge-and-copilot"])


@router.get("/documents")
def list_documents(
    limit: int = 25,
    offset: int = 0,
    ctx: AuthContext = Depends(require_perm("read")),
) -> dict:
    limit = max(1, min(limit, 100))
    offset = max(0, offset)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS cnt FROM documents WHERE workspace_id = %s", (ctx.workspace_id,))
            total = int(cur.fetchone()["cnt"])
            cur.execute(
                """
                SELECT d.id, d.title, d.doc_type, d.source_type, d.current_version, d.status, d.created_at, d.updated_at,
                       (SELECT COUNT(*) FROM child_chunks c WHERE c.document_id = d.id) AS chunk_count
                FROM documents d
                WHERE d.workspace_id = %s
                ORDER BY d.updated_at DESC
                LIMIT %s OFFSET %s
                """,
                (ctx.workspace_id, limit, offset),
            )
            items = [
                {
                    "id": str(r["id"]),
                    "title": r["title"],
                    "doc_type": r["doc_type"],
                    "source_type": r["source_type"],
                    "current_version": r["current_version"],
                    "status": r["status"],
                    "chunk_count": int(r["chunk_count"]),
                    "created_at": r["created_at"].isoformat(),
                    "updated_at": r["updated_at"].isoformat(),
                }
                for r in cur.fetchall()
            ]
    return {"total": total, "limit": limit, "offset": offset, "items": items}


@router.post("/documents/upload", status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    doc_type: str = Form(default="policy"),
    ctx: AuthContext = Depends(require_perm("write")),
) -> dict:
    raw = await file.read()
    doc_title = title.strip() or (file.filename or "Untitled Document")
    try:
        res = ingest_document(
            workspace_id=ctx.workspace_id,
            user_id=ctx.user_id,
            title=doc_title,
            doc_type=doc_type.strip() or "policy",
            source_type="upload",
            file_name=file.filename or "document.txt",
            mime_type=file.content_type or "application/octet-stream",
            data=raw,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail={"code": "INVALID_DOCUMENT", "message": str(exc)}) from exc

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO audit_logs (id, workspace_id, user_id, action, resource_type, resource_id, status, details_json)
                VALUES (%s, %s, %s, 'document_upload', 'document', %s, 'success', %s::jsonb)
                """,
                (str(uuid.uuid4()), ctx.workspace_id, ctx.user_id, res["document_id"], json.dumps({"title": doc_title, "status": res["status"]})),
            )
        conn.commit()
    return res


@router.get("/documents/{document_id}/chunks")
def get_document_chunks(document_id: str, ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, title, current_version FROM documents WHERE id = %s AND workspace_id = %s",
                (document_id, ctx.workspace_id),
            )
            doc = cur.fetchone()
            if not doc:
                raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Document not found"})
            cur.execute(
                """
                SELECT id, chunk_index, heading, page_number, section, content, token_count
                FROM parent_chunks
                WHERE document_id = %s AND workspace_id = %s
                ORDER BY chunk_index ASC
                """,
                (document_id, ctx.workspace_id),
            )
            chunks = [
                {
                    "id": str(c["id"]),
                    "chunk_index": c["chunk_index"],
                    "heading": c["heading"],
                    "page_number": c["page_number"],
                    "section": c["section"],
                    "content": c["content"],
                    "token_count": c["token_count"],
                }
                for c in cur.fetchall()
            ]
    return {"document_id": str(doc["id"]), "title": doc["title"], "version": doc["current_version"], "chunks": chunks}


@router.delete("/documents/{document_id}")
def delete_document(document_id: str, ctx: AuthContext = Depends(require_perm("write"))) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM documents WHERE id = %s AND workspace_id = %s RETURNING id, title",
                (document_id, ctx.workspace_id),
            )
            deleted = cur.fetchone()
            if not deleted:
                raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Document not found"})
            cur.execute(
                """
                INSERT INTO audit_logs (id, workspace_id, user_id, action, resource_type, resource_id, status, details_json)
                VALUES (%s, %s, %s, 'document_delete', 'document', %s, 'success', %s::jsonb)
                """,
                (str(uuid.uuid4()), ctx.workspace_id, ctx.user_id, document_id, json.dumps({"title": deleted["title"]})),
            )
        conn.commit()
    return {"deleted": True, "document_id": str(deleted["id"]), "title": deleted["title"]}


class CopilotQueryRequest(BaseModel):
    query: str = Field(min_length=2, max_length=2000)
    mode: str = Field(default="advanced", pattern="^(baseline|advanced)$")
    doc_type: str | None = Field(default=None, max_length=40)
    history: list[dict[str, str]] = Field(default_factory=list, max_length=8)


@router.post("/copilot/query")
def copilot_query(body: CopilotQueryRequest, ctx: AuthContext = Depends(require_perm("read"))) -> dict:
    res = run_rag_query(
        workspace_id=ctx.workspace_id,
        user_id=ctx.user_id,
        query=body.query.strip(),
        mode=body.mode,
        doc_type=body.doc_type,
        history=body.history,
        use_llm=True,
    )
    return {
        "answer": res.answer,
        "pipeline_mode": res.pipeline_mode,
        "abstained": res.abstained,
        "abstention_reason": res.abstention_reason,
        "query_classification": res.query_classification,
        "citations": res.citations,
        "citation_validation": res.citation_validation,
        "conflicts_detected": res.conflicts_detected,
        "injection_signals": res.injection_signals,
        "provider_mode": res.provider_mode,
        "model": res.model,
        "latency_ms": res.latency_ms,
        "token_usage": res.token_usage,
    }
