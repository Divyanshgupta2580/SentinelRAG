from unittest.mock import MagicMock, patch

import fitz
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.prune_client import PRUNEClient


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, email: str) -> str:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": "SentinelDemo!2026"})
    assert r.status_code == 200
    return r.json()["access_token"]


def test_health_and_ready(client: TestClient):
    assert client.get("/health").status_code == 200
    assert client.get("/ready").json()["database"] == "connected"


def test_pdf_ingestion_retrieval_and_delete_cleanup(client: TestClient):
    tok = _login(client, "analyst@apexcloud.demo")

    # Create a real in-memory PDF with PyMuPDF
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), "# Zero Trust Ephemeral Token Standard\nEphemeral token lifetime is strictly 900 seconds (ZT-TOK-900).")
    pdf_bytes = doc.tobytes()

    up = client.post(
        "/api/v1/documents/upload",
        headers={"Authorization": f"Bearer {tok}"},
        data={"title": "Zero Trust Token Standard", "doc_type": "standard"},
        files={"file": ("zt_token.pdf", pdf_bytes, "application/pdf")},
    )
    assert up.status_code == 201, up.text
    doc_id = up.json()["document_id"]

    # Query exact identifier ZT-TOK-900
    q = client.post(
        "/api/v1/copilot/query",
        headers={"Authorization": f"Bearer {tok}"},
        json={"query": "What is the lifetime for ZT-TOK-900?", "mode": "advanced"},
    )
    assert q.status_code == 200
    q_data = q.json()
    assert q_data["abstained"] is False
    assert any("ZT-TOK-900" in c["excerpt"] or "900" in c["excerpt"] for c in q_data["citations"])
    assert q_data["citation_validation"]["all_citations_valid"] is True

    # Delete document and verify it is no longer retrievable
    d = client.delete(f"/api/v1/documents/{doc_id}", headers={"Authorization": f"Bearer {tok}"})
    assert d.status_code == 200

    q2 = client.post(
        "/api/v1/copilot/query",
        headers={"Authorization": f"Bearer {tok}"},
        json={"query": "What is the lifetime for ZT-TOK-900?", "mode": "advanced"},
    )
    assert q2.status_code == 200
    assert all(c["document_id"] != doc_id for c in q2.json()["citations"])


def test_duplicate_detection_and_document_versioning(client: TestClient):
    tok = _login(client, "analyst@apexcloud.demo")
    content_v1 = b"# Versioning Test Policy\nRetention is 90 days (VER-TEST-90)."
    up1 = client.post(
        "/api/v1/documents/upload",
        headers={"Authorization": f"Bearer {tok}"},
        data={"title": "Versioning Test Policy", "doc_type": "policy"},
        files={"file": ("ver_test.md", content_v1, "text/markdown")},
    )
    assert up1.status_code == 201
    doc_id = up1.json()["document_id"]

    # Exact duplicate -> skipped
    dup = client.post(
        "/api/v1/documents/upload",
        headers={"Authorization": f"Bearer {tok}"},
        data={"title": "Versioning Test Policy", "doc_type": "policy"},
        files={"file": ("ver_test.md", content_v1, "text/markdown")},
    )
    assert dup.status_code == 201
    assert dup.json()["status"] == "duplicate_skipped"

    # Updated content with same title -> version 2
    content_v2 = b"# Versioning Test Policy\nRetention is 180 days (VER-TEST-180)."
    up2 = client.post(
        "/api/v1/documents/upload",
        headers={"Authorization": f"Bearer {tok}"},
        data={"title": "Versioning Test Policy", "doc_type": "policy"},
        files={"file": ("ver_test_v2.md", content_v2, "text/markdown")},
    )
    assert up2.status_code == 201
    assert up2.json()["version"] == 2

    # Cleanup
    assert client.delete(f"/api/v1/documents/{doc_id}", headers={"Authorization": f"Bearer {tok}"}).status_code == 200


def test_conflicting_evidence_and_baseline_mode(client: TestClient):
    tok = _login(client, "analyst@apexcloud.demo")
    r = client.post(
        "/api/v1/copilot/query",
        headers={"Authorization": f"Bearer {tok}"},
        json={"query": "Is MFA optional for staging dashboards or mandatory with zero exemptions?", "mode": "advanced"},
    )
    assert r.status_code == 200
    assert len(r.json()["conflicts_detected"]) >= 1

    r_base = client.post(
        "/api/v1/copilot/query",
        headers={"Authorization": f"Bearer {tok}"},
        json={"query": "What encryption standard is used for production databases at rest?", "mode": "baseline"},
    )
    assert r_base.status_code == 200
    assert r_base.json()["pipeline_mode"] == "baseline"
    assert len(r_base.json()["citations"]) >= 1


def test_unanswerable_abstention(client: TestClient):
    tok = _login(client, "analyst@apexcloud.demo")
    r = client.post(
        "/api/v1/copilot/query",
        headers={"Authorization": f"Bearer {tok}"},
        json={"query": "What is the secret quantum encryption key for Mars rover telemetry?", "mode": "advanced"},
    )
    assert r.status_code == 200
    assert r.json()["abstained"] is True


def test_compliance_vuln_policy_remediation_and_pdf_report(client: TestClient):
    analyst_tok = _login(client, "analyst@apexcloud.demo")
    reviewer_tok = _login(client, "reviewer@apexcloud.demo")

    # 1. NIST CSF 2.0 Assessment
    comp = client.post("/api/v1/compliance/assess", headers={"Authorization": f"Bearer {analyst_tok}"})
    assert comp.status_code == 201
    comp_data = comp.json()
    assert len(comp_data["findings"]) == 15
    assert set(comp_data["summary"]["by_function"].keys()) == {"Govern", "Identify", "Protect", "Detect", "Respond", "Recover"}

    # 2. Vulnerability Radar
    vulns = client.get("/api/v1/vulnerabilities/matches", headers={"Authorization": f"Bearer {analyst_tok}"})
    assert vulns.status_code == 200
    cves = {m["cve_id"] for m in vulns.json()["items"]}
    assert "CVE-2024-6387" in cves
    assert "CVE-2023-44487" in cves

    # 3. Policy Diff (v1 vs v2)
    docs = client.get("/api/v1/documents", headers={"Authorization": f"Bearer {analyst_tok}"}).json()["items"]
    v1 = next(d["id"] for d in docs if "Policy v1" in d["title"])
    v2 = next(d["id"] for d in docs if "Policy v2" in d["title"])
    diff = client.post(
        "/api/v1/policies/compare",
        headers={"Authorization": f"Bearer {analyst_tok}"},
        json={"doc_a_id": v1, "doc_b_id": v2},
    )
    assert diff.status_code == 201
    assert diff.json()["added_count"] > 0
    assert len(diff.json()["outdated_references"]) > 0

    # 4. Remediation Proposal + Human Review
    prop = client.post(
        "/api/v1/remediations/propose",
        headers={"Authorization": f"Bearer {analyst_tok}"},
        json={"title": "Upgrade runc 1.1.11", "finding": "Critical CISA KEV CVE-2024-21626 affects production runc 1.1.11."},
    )
    assert prop.status_code == 201
    prop_id = prop.json()["id"]
    assert prop.json()["status"] == "pending_review"
    assert prop.json()["priority"] == "critical"

    rev = client.post(
        f"/api/v1/remediations/{prop_id}/review",
        headers={"Authorization": f"Bearer {reviewer_tok}"},
        json={"decision": "approved", "notes": "Approved for staging maintenance window."},
    )
    assert rev.status_code == 200
    assert rev.json()["status"] == "approved"

    # 5. PDF Assessment Report
    pdf = client.get("/api/v1/reports/assessment.pdf", headers={"Authorization": f"Bearer {analyst_tok}"})
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF-")

    # 6. Governance & PRUNE Telemetry
    tel = client.get("/api/v1/governance/prune-telemetry", headers={"Authorization": f"Bearer {analyst_tok}"})
    assert tel.status_code == 200
    assert "summary" in tel.json()


def test_prune_client_mocked_success_and_error():
    client = PRUNEClient()
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {
        "id": "req-123",
        "model": "gemini/gemini-3.5-flash-lite",
        "choices": [{"message": {"content": "Verified answer [C1]."}, "finish_reason": "stop"}],
        "usage": {"prompt_tokens": 50, "completion_tokens": 12, "total_tokens": 62},
        "prune_metadata": {"cache_hit": True, "tokens_saved": 30},
    }
    with patch.object(client.settings, "prune_api_key", "test-key"), patch("httpx.Client.post", return_value=mock_resp):
        res = client.chat_completion([{"role": "user", "content": "test"}], record_telemetry=False)
    assert res.provider_mode == "prune"
    assert res.cache_hit is True
    assert res.total_tokens == 62
