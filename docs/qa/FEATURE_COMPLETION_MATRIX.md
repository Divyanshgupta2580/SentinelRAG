# SentinelRAG — Feature Completion Matrix

| ID | Feature | Status | Backend | Frontend | DB Persistence | Evidence |
|---|---|---|---|---|---|---|
| F-01 | Auth & Workspace Isolation | VERIFIED | `auth.py`, `deps.py` | `AuthPage.tsx` | `users`, `workspaces`, `workspace_members` | `test_rbac_enforcement`, `test_cross_workspace_isolation` |
| F-02 | Command Center | VERIFIED | `intelligence.py` | `CommandCenterPage.tsx` | Aggregated SQL queries | Playwright E2E |
| F-03 | Knowledge Base | VERIFIED | `documents_copilot.py`, `ingestion.py` | `KnowledgeBasePage.tsx` | `documents`, `document_versions`, `parent_chunks`, `child_chunks` | `test_pdf_ingestion_retrieval_and_delete_cleanup` |
| F-04 | AI Security Copilot | VERIFIED | `rag_engine.py` | `CopilotPage.tsx` | `child_chunks`, `parent_chunks`, `audit_logs` | `test_unanswerable_abstention`, Playwright E2E |
| F-05 | Compliance Center (NIST CSF 2.0) | VERIFIED | `compliance.py` | `CompliancePage.tsx` | `nist_assessments` | `test_compliance_vuln_policy_remediation_and_pdf_report`, E2E |
| F-06 | Vulnerability Radar | VERIFIED | `vulnerability.py` | `VulnerabilityPage.tsx` | `software_assets`, `vulnerability_records` | `test_compliance_vuln_policy_remediation_and_pdf_report`, E2E |
| F-07 | Policy Intelligence | VERIFIED | `policy_diff.py` | `PolicyIntelPage.tsx` | `policy_comparisons` | `test_compliance_vuln_policy_remediation_and_pdf_report`, E2E |
| F-08 | Remediation Workspace | VERIFIED | `remediation_agent.py` | `RemediationPage.tsx` | `remediation_proposals` | `test_compliance_vuln_policy_remediation_and_pdf_report` |
| F-09 | RAG Evaluation Lab | VERIFIED | `evaluator.py` | `EvalLabPage.tsx` | `eval_runs` | 100-Q benchmark run + Playwright E2E |
| F-10 | Audit & Governance + PRUNE Monitor | VERIFIED | `intelligence.py` | `GovernancePage.tsx` | `audit_logs`, `prune_telemetry` | Playwright E2E + regression test |
| F-11 | PRUNE Provider Adapter | IMPLEMENTED (External Key Revoked) | `prune_client.py` | `GovernancePage.tsx` | `prune_telemetry` | `test_prune_client_mocked_success_and_error`; live key returned 401 `key_revoked` |
| F-12 | Report Generator (PDF) | VERIFIED | `report_pdf.py` | `CommandCenterPage`, `CompliancePage` | Queries live DB state | `test_compliance_vuln_policy_remediation_and_pdf_report` (`%PDF-`) |
| F-13 | Settings | VERIFIED | `intelligence.py` | `SettingsPage.tsx` | `workspaces.settings_json` | `test_rbac_enforcement` |
