import difflib
import json
import re
import uuid

from app.db.pool import get_conn
from app.services.prune_client import PRUNEClient

OUTDATED_REFS = [
    (re.compile(r"\b(?:TLS\s*1\.[01]|SSL\s*v?[23])\b", re.I), "References deprecated transport protocol (TLS 1.0/1.1 or SSL)."),
    (re.compile(r"\b(?:MD5|SHA-?1|DES|3DES|RC4)\b", re.I), "References weak/deprecated cryptographic algorithm (MD5/SHA-1/DES/RC4)."),
    (re.compile(r"\bNIST\s+CSF\s+1\.[01]\b", re.I), "References legacy NIST CSF 1.x instead of NIST CSF 2.0."),
    (re.compile(r"\b(?:password\s+rotation\s+every\s+30\s+days|8-character\s+password)\b", re.I), "References legacy password policy superseded by NIST SP 800-63B."),
]


def compare_policy_documents(workspace_id: str, user_id: str | None, doc_a_id: str, doc_b_id: str) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT d.id, d.title, d.current_version, dv.raw_text
                FROM documents d
                JOIN document_versions dv ON dv.document_id = d.id AND dv.version_number = d.current_version
                WHERE d.workspace_id = %s AND d.id IN (%s, %s)
                """,
                (workspace_id, doc_a_id, doc_b_id),
            )
            rows = {str(r["id"]): r for r in cur.fetchall()}

    if doc_a_id not in rows or doc_b_id not in rows:
        raise ValueError("One or both policy documents were not found in this workspace.")

    doc_a = rows[doc_a_id]
    doc_b = rows[doc_b_id]
    lines_a = [ln.strip() for ln in str(doc_a["raw_text"]).splitlines() if ln.strip()]
    lines_b = [ln.strip() for ln in str(doc_b["raw_text"]).splitlines() if ln.strip()]

    diff = list(difflib.unified_diff(lines_a, lines_b, fromfile=doc_a["title"], tofile=doc_b["title"], lineterm=""))
    added = [ln[1:].strip() for ln in diff if ln.startswith("+") and not ln.startswith("+++")]
    removed = [ln[1:].strip() for ln in diff if ln.startswith("-") and not ln.startswith("---")]

    outdated_findings = []
    for label, text in ((doc_a["title"], doc_a["raw_text"]), (doc_b["title"], doc_b["raw_text"])):
        for pat, msg in OUTDATED_REFS:
            if pat.search(text):
                outdated_findings.append({"document": label, "issue": msg})

    conflicts: list[str] = []
    a_lower = str(doc_a["raw_text"]).lower()
    b_lower = str(doc_b["raw_text"]).lower()
    if ("mfa" in a_lower or "multi-factor" in a_lower) and ("optional" in b_lower or "exempt" in b_lower):
        conflicts.append("MFA requirement differs between compared policies.")
    if ("24 hours" in a_lower and "72 hours" in b_lower) or ("72 hours" in a_lower and "24 hours" in b_lower):
        conflicts.append("Incident notification SLA differs (24h vs 72h).")

    diff_payload = {
        "doc_a": {"id": doc_a_id, "title": doc_a["title"], "version": doc_a["current_version"]},
        "doc_b": {"id": doc_b_id, "title": doc_b["title"], "version": doc_b["current_version"]},
        "added_count": len(added),
        "removed_count": len(removed),
        "added_lines": added[:40],
        "removed_lines": removed[:40],
        "outdated_references": outdated_findings,
        "conflicts": conflicts,
    }

    summary = (
        f"Compared '{doc_a['title']}' (v{doc_a['current_version']}) against '{doc_b['title']}' (v{doc_b['current_version']}): "
        f"{len(added)} line(s) added, {len(removed)} line(s) removed, {len(conflicts)} conflict(s), "
        f"{len(outdated_findings)} outdated reference(s)."
    )
    prune = PRUNEClient()
    if prune.is_configured():
        prompt = (
            f"Summarize these deterministic policy differences concisely for a security reviewer:\n"
            f"Added: {added[:10]}\nRemoved: {removed[:10]}\nConflicts: {conflicts}\nOutdated: {outdated_findings}"
        )
        res = prune.chat_completion(
            [{"role": "user", "content": prompt}],
            workspace_id=workspace_id,
            feature_id="policy-diff-summary",
            max_tokens=240,
        )
        if res.provider_mode == "prune" and res.content:
            summary = res.content

    comp_id = str(uuid.uuid4())
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO policy_comparisons (id, workspace_id, doc_a_id, doc_b_id, diff_json, summary_text, created_by)
                VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s)
                """,
                (comp_id, workspace_id, doc_a_id, doc_b_id, json.dumps(diff_payload), summary, user_id),
            )
            cur.execute(
                """
                INSERT INTO audit_logs (id, workspace_id, user_id, action, resource_type, resource_id, status, details_json)
                VALUES (%s, %s, %s, 'policy_compare', 'policy', %s, 'success', %s::jsonb)
                """,
                (str(uuid.uuid4()), workspace_id, user_id, comp_id, json.dumps({"added": len(added), "removed": len(removed)})),
            )
        conn.commit()

    return {"comparison_id": comp_id, "summary": summary, **diff_payload}
