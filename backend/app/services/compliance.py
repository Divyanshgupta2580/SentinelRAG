import json
import uuid
from pathlib import Path

from app.db.pool import get_conn

NIST_PATH = Path(__file__).resolve().parents[3] / "datasets" / "public" / "nist_csf_2_0.json"


def load_nist_catalog() -> dict:
    return json.loads(NIST_PATH.read_text(encoding="utf-8"))


def run_nist_assessment(workspace_id: str, user_id: str | None) -> dict:
    """Deterministically assess workspace evidence against NIST CSF 2.0 outcomes."""
    catalog = load_nist_catalog()
    outcomes = catalog["outcomes"]

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT p.id AS parent_id, p.document_id, d.title, p.heading, p.page_number, p.content
                FROM parent_chunks p
                JOIN documents d ON d.id = p.document_id
                WHERE p.workspace_id = %s
                """,
                (workspace_id,),
            )
            chunks = list(cur.fetchall())

    findings: list[dict] = []
    function_stats: dict[str, dict[str, int]] = {
        fn: {"total": 0, "evidence_present": 0, "partial_evidence": 0, "evidence_missing": 0, "conflicting_evidence": 0, "not_assessed": 0}
        for fn in ("Govern", "Identify", "Protect", "Detect", "Respond", "Recover")
    }

    for outcome in outcomes:
        fn = outcome["function"]
        function_stats[fn]["total"] += 1
        keywords = [k.lower() for k in outcome["keywords"]]

        if not chunks:
            status = "not_assessed"
            matched_refs = []
            rationale = "No indexed documents in workspace yet."
        else:
            scored_chunks = []
            for ch in chunks:
                txt = str(ch["content"]).lower()
                hits = [kw for kw in keywords if kw in txt]
                if hits:
                    scored_chunks.append((len(hits), hits, ch))
            scored_chunks.sort(key=lambda x: x[0], reverse=True)

            if not scored_chunks:
                status = "evidence_missing"
                matched_refs = []
                rationale = "No matching policy or control evidence found in indexed documents. Missing evidence does not confirm compliance failure."
            else:
                top_hits_count = scored_chunks[0][0]
                matched_refs = [
                    {
                        "document_id": str(c["document_id"]),
                        "title": c["title"],
                        "heading": c["heading"],
                        "page_number": c["page_number"],
                        "matched_keywords": hits,
                    }
                    for _, hits, c in scored_chunks[:3]
                ]
                # Check for conflicting statements across matched chunks
                contents = " ".join(str(c["content"]).lower() for _, _, c in scored_chunks[:3])
                if ("mandatory" in contents or "required" in contents) and ("optional" in contents or "exempt" in contents):
                    status = "conflicting_evidence"
                    rationale = "Evidence found across documents contains potentially conflicting requirements."
                elif top_hits_count >= 2:
                    status = "evidence_present"
                    rationale = f"Found {len(scored_chunks)} supporting passage(s) matching {top_hits_count} outcome indicators."
                else:
                    status = "partial_evidence"
                    rationale = "Single-indicator evidence found; additional operational verification recommended."

        function_stats[fn][status] += 1
        findings.append(
            {
                "outcome_id": outcome["id"],
                "function": fn,
                "category": outcome["category"],
                "title": outcome["title"],
                "status": status,
                "rationale": rationale,
                "evidence_refs": matched_refs,
            }
        )

    total_outcomes = len(outcomes)
    covered = sum(1 for f in findings if f["status"] == "evidence_present")
    partial = sum(1 for f in findings if f["status"] == "partial_evidence")
    coverage_pct = round(((covered + 0.5 * partial) / max(total_outcomes, 1)) * 100, 1)

    summary = {
        "framework": "NIST CSF 2.0",
        "disclaimer": "Preliminary evidence-based assessment only; not an official compliance certification.",
        "total_outcomes": total_outcomes,
        "coverage_pct": coverage_pct,
        "by_function": function_stats,
        "provenance": catalog["provenance"],
    }

    assessment_id = str(uuid.uuid4())
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO nist_assessments (id, workspace_id, assessed_by, summary_json, findings_json)
                VALUES (%s, %s, %s, %s::jsonb, %s::jsonb)
                """,
                (assessment_id, workspace_id, user_id, json.dumps(summary), json.dumps(findings)),
            )
            cur.execute(
                """
                INSERT INTO audit_logs (id, workspace_id, user_id, action, resource_type, resource_id, status, details_json)
                VALUES (%s, %s, %s, 'nist_assessment', 'compliance', %s, 'success', %s::jsonb)
                """,
                (str(uuid.uuid4()), workspace_id, user_id, assessment_id, json.dumps({"coverage_pct": coverage_pct})),
            )
        conn.commit()

    return {"assessment_id": assessment_id, "summary": summary, "findings": findings}
