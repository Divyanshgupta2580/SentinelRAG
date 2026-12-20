# Security Policy

## Supported Versions

Security updates are applied to the latest commit on the `main` branch.

| Version / Branch | Supported |
| --- | --- |
| `main` (latest) | Yes |
| Older commits | No |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues, discussions, or pull requests.**

To report a vulnerability privately:

1. Use **GitHub Private Vulnerability Reporting** via the repository's **Security** tab (`Report a vulnerability`), if enabled, **or**
2. Email the maintainer (**Divyansh Gupta**, `@Divyanshgupta2580`) directly at **inbox.DivyanshGupta1@protonmail.com** with `[SentinelRAG Security]` in the subject line.

Please include:

- A clear description of the issue and potential impact
- Affected component, endpoint, or file path
- Steps to reproduce or a minimal proof of concept
- Any suggested remediation (optional)

## Response Expectations

- **Initial acknowledgment:** within 72 hours
- **Triage and status update:** within 7 days
- **Remediation:** prioritized by severity; you will be notified when a fix is merged to `main`

Please allow time for a fix to be developed and verified before any public disclosure.

## Scope Notes

- SentinelRAG is an independent portfolio project providing preliminary, evidence-based assessments—not official compliance certification.
- The documented synthetic demo accounts (e.g., `analyst@apexcloud.demo`) and seed datasets (`ApexCloud FinTech`, `MedVault Health`) are intentionally public for demonstration and are not considered secret leaks.
- Reports involving real workspace-isolation bypasses, authentication/RBAC flaws, prompt-injection escapes affecting system integrity, or leaked secrets/credentials are strongly welcomed.
