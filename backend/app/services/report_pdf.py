from fpdf import FPDF

from app.db.pool import get_conn


def _safe_latin1(text: str) -> str:
    return text.encode("latin-1", errors="replace").decode("latin-1")


def generate_assessment_pdf(workspace_id: str) -> bytes:
    """Generate an evidence-backed cybersecurity assessment PDF report from real DB records."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT name, slug FROM workspaces WHERE id = %s", (workspace_id,))
            ws = cur.fetchone() or {"name": "Workspace", "slug": "workspace"}
            cur.execute("SELECT COUNT(*) AS cnt FROM documents WHERE workspace_id = %s", (workspace_id,))
            doc_count = int(cur.fetchone()["cnt"])
            cur.execute(
                "SELECT summary_json, findings_json, created_at FROM nist_assessments WHERE workspace_id = %s ORDER BY created_at DESC LIMIT 1",
                (workspace_id,),
            )
            nist = cur.fetchone()
            cur.execute(
                "SELECT title, priority, status, responsible_role FROM remediation_proposals WHERE workspace_id = %s ORDER BY created_at DESC LIMIT 10",
                (workspace_id,),
            )
            remediations = list(cur.fetchall())

    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 18)
    pdf.cell(0, 10, _safe_latin1("SentinelRAG - Evidence-Backed Security Assessment Report"), new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(0, 6, _safe_latin1(f"Workspace: {ws['name']} ({ws['slug']}) | Indexed Documents: {doc_count}"), new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 6, "Disclaimer: Preliminary evidence-based assessment only; not official compliance certification.", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(4)

    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, "1. NIST CSF 2.0 Coverage Summary", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 10)
    if nist:
        summary = nist["summary_json"]
        pdf.cell(0, 6, _safe_latin1(f"Overall Coverage: {summary.get('coverage_pct', 0)}% across {summary.get('total_outcomes', 0)} outcomes"), new_x="LMARGIN", new_y="NEXT")
        for f in (nist["findings_json"] or [])[:15]:
            line = f"- [{f['outcome_id']}] ({f['function']}) {f['title']} -> {f['status']}"
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 5, _safe_latin1(line))
    else:
        pdf.cell(0, 6, "No NIST CSF 2.0 assessment run recorded yet.", new_x="LMARGIN", new_y="NEXT")

    pdf.ln(4)
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, "2. Remediation Proposals", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 10)
    if remediations:
        for r in remediations:
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(
                pdf.epw,
                5,
                _safe_latin1(f"- [{r['priority'].upper()}] {r['title']} | Status: {r['status']} | Owner: {r['responsible_role']}"),
            )
    else:
        pdf.cell(0, 6, "No remediation proposals recorded yet.", new_x="LMARGIN", new_y="NEXT")

    return bytes(pdf.output())
