import uuid

from app.core.security import hash_password
from app.db.pool import get_conn
from app.services.ingestion import ingest_document
from app.services.vulnerability import sync_curated_vulnerabilities

SYNTHETIC_ACCESS_POLICY_V1 = """# ApexCloud FinTech — Access Control & Identity Policy v1 (SYNTHETIC DEMO)
Document Classification: Internal Security Policy (Synthetic Demo Data)
Effective Date: 2025-01-15
NIST CSF Mapping: PR.AA-01, GV.RR-02

## 1. Purpose and Scope
This synthetic policy establishes identity and access control requirements for ApexCloud FinTech production and corporate systems.

## 2. Authentication and MFA
Multi-factor authentication (MFA) is mandatory for all administrative and VPN access. Standard developer SSO accounts may use hardware tokens or TOTP.
Legacy password rotation every 30 days is enforced for service accounts.

## 3. Session Management and Transport
All external APIs must use TLS 1.2 or higher. Legacy internal admin portals using TLS 1.1 are scheduled for deprecation.
"""

SYNTHETIC_ACCESS_POLICY_V2 = """# ApexCloud FinTech — Access Control & Identity Policy v2 (SYNTHETIC DEMO)
Document Classification: Internal Security Policy (Synthetic Demo Data)
Effective Date: 2026-03-01
NIST CSF Mapping: PR.AA-01, PR.PS-01, GV.RR-02

## 1. Purpose and Scope
This synthetic policy establishes zero-trust identity and access control requirements for all ApexCloud FinTech personnel, contractors, and automated workloads.

## 2. Authentication and MFA
Phishing-resistant MFA (FIDO2/WebAuthn) is mandatory for 100% of workforce, VPN, and production console access with zero exemptions.
Passwordless authentication or 16-character passphrases are required per NIST SP 800-63B; periodic arbitrary rotation is discontinued.

## 3. Session Management and Transport
All internal and external services must enforce TLS 1.3 or TLS 1.2 with AEAD ciphers. TLS 1.0 and TLS 1.1 are strictly prohibited.
"""

SYNTHETIC_IRP_DOC = """# ApexCloud FinTech — Incident Response & Recovery Standard (SYNTHETIC DEMO)
Document Classification: Internal Security Standard (Synthetic Demo Data)
NIST CSF Mapping: DE.CM-01, DE.AE-02, RS.MA-01, RS.CO-02, RC.RP-01, RC.CO-03

## 1. Continuous Monitoring and SIEM
Centralized SIEM logging is enabled across Kubernetes clusters, PostgreSQL databases, and API gateways. Security alerts are triaged 24/7 by the SOC.

## 2. Incident Containment and Notification
Critical security incidents (including active CVE exploitation or CISA KEV matches) must be contained within 4 hours and reported to the CISO and legal counsel within 24 hours.

## 3. Backup and Disaster Recovery
Production databases are encrypted at rest using AES-256 KMS keys. Immutable backups are tested quarterly with a target RTO of 4 hours and RPO of 15 minutes.
"""

SYNTHETIC_VULN_ADVISORY = """# ApexCloud FinTech — Q4 Infrastructure & Patch Audit (SYNTHETIC DEMO)
Document Classification: Internal Audit Evidence (Synthetic Demo Data)
NIST CSF Mapping: ID.AM-01, ID.RA-01, ID.RA-05, PR.DS-01

## 1. Asset Inventory Summary
Production edge proxies run NGINX 1.25.1 on Linux container hosts running runc 1.1.11 and OpenSSH 9.6p1.
Core transactional databases run PostgreSQL 16.3 with AES-256 volume encryption.

## 2. Risk Assessment Notes
OpenSSH 9.6p1 is tracked for CVE-2024-6387 (regreSSHion, CVSS 8.1).
NGINX 1.25.1 is tracked for CVE-2023-44487 (HTTP/2 Rapid Reset, CISA KEV).
runc 1.1.11 is tracked for CVE-2024-21626 (container breakout, CISA KEV).
Note: A legacy branch office document claims MFA is optional for read-only staging dashboards, conflicting with Policy v2.
"""

ISOLATED_TENANT_SECRET_DOC = """# MedVault Health — Confidential Tenant Strategy (ISOLATED TENANT SYNTHETIC)
Project Codename: MEDVAULT-ALPHA-9941
This document belongs exclusively to the isolated MedVault Health workspace and must NEVER appear in ApexCloud FinTech queries.
"""


def seed_demo_environment() -> dict:
    """Idempotently seed demo workspaces, users, curated CVEs, and synthetic documents."""
    sync_curated_vulnerabilities()

    ws_apex_id = "11111111-1111-4111-8111-111111111111"
    ws_med_id = "22222222-2222-4222-8222-222222222222"

    demo_users = [
        ("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1", "admin@apexcloud.demo", "Apex Admin", "administrator", ws_apex_id),
        ("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", "analyst@apexcloud.demo", "Apex Security Analyst", "security_analyst", ws_apex_id),
        ("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3", "reviewer@apexcloud.demo", "Apex Compliance Reviewer", "reviewer", ws_apex_id),
        ("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4", "viewer@apexcloud.demo", "Apex Read-Only Viewer", "viewer", ws_apex_id),
        ("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1", "admin@medvault.demo", "MedVault Admin", "administrator", ws_med_id),
    ]
    pw_hash = hash_password("SentinelDemo!2026")

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO workspaces (id, name, slug, settings_json)
                VALUES
                    (%s, 'ApexCloud FinTech (Synthetic Demo)', 'apexcloud-demo', '{"default_rag_mode": "advanced"}'::jsonb),
                    (%s, 'MedVault Health (Isolated Tenant)', 'medvault-demo', '{"default_rag_mode": "advanced"}'::jsonb)
                ON CONFLICT (id) DO NOTHING
                """,
                (ws_apex_id, ws_med_id),
            )
            for uid, email, name, role, ws_id in demo_users:
                cur.execute(
                    """
                    INSERT INTO users (id, email, password_hash, full_name)
                    VALUES (%s, %s, %s, %s)
                    ON CONFLICT (email) DO NOTHING
                    """,
                    (uid, email, pw_hash, name),
                )
                cur.execute(
                    """
                    INSERT INTO workspace_members (workspace_id, user_id, role)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (workspace_id, user_id) DO NOTHING
                    """,
                    (ws_id, uid, role),
                )

            # Seed synthetic software assets for ApexCloud if none exist
            cur.execute("SELECT COUNT(*) AS cnt FROM software_assets WHERE workspace_id = %s", (ws_apex_id,))
            if int(cur.fetchone()["cnt"]) == 0:
                assets = [
                    ("Edge API Proxy", "nginx", "nginx", "1.25.1", "production", "critical"),
                    ("Bastion SSH Host", "openbsd", "openssh", "9.6p1", "production", "high"),
                    ("K8s Container Runtime", "opencontainers", "runc", "1.1.11", "production", "critical"),
                    ("Core Ledger DB", "postgresql", "postgresql", "16.3", "production", "high"),
                ]
                for name, vendor, product, ver, env, crit in assets:
                    cur.execute(
                        """
                        INSERT INTO software_assets (id, workspace_id, name, vendor, product, version, environment, criticality)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                        """,
                        (str(uuid.uuid4()), ws_apex_id, name, vendor, product, ver, env, crit),
                    )
        conn.commit()

    # Ingest synthetic docs idempotently (content_hash dedup handles re-runs)
    docs_to_seed = [
        (ws_apex_id, demo_users[1][0], "Access Control Policy v1 (Synthetic)", "policy", "access_policy_v1.md", SYNTHETIC_ACCESS_POLICY_V1),
        (ws_apex_id, demo_users[1][0], "Access Control Policy v2 (Synthetic)", "policy", "access_policy_v2.md", SYNTHETIC_ACCESS_POLICY_V2),
        (ws_apex_id, demo_users[1][0], "Incident Response & Recovery Standard (Synthetic)", "standard", "incident_response.md", SYNTHETIC_IRP_DOC),
        (ws_apex_id, demo_users[1][0], "Q4 Infrastructure & Patch Audit (Synthetic)", "audit", "q4_patch_audit.md", SYNTHETIC_VULN_ADVISORY),
        (ws_med_id, demo_users[4][0], "MedVault Confidential Strategy (Synthetic)", "policy", "medvault_alpha.md", ISOLATED_TENANT_SECRET_DOC),
    ]
    seeded_docs = []
    for ws_id, uid, title, dtype, fname, content in docs_to_seed:
        res = ingest_document(
            workspace_id=ws_id,
            user_id=uid,
            title=title,
            doc_type=dtype,
            source_type="synthetic_demo",
            file_name=fname,
            mime_type="text/markdown",
            data=content.encode("utf-8"),
        )
        seeded_docs.append(res)

    return {"workspaces": 2, "users": len(demo_users), "seeded_docs": seeded_docs}
