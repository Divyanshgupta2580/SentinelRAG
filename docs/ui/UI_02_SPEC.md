# SentinelRAG — UI-02 Specification ("SentinelRAG Ember")

## Objective
Verify the live hosted application (`https://frontend-three-alpha-85.vercel.app/` + `https://sentinelrag-7fvf.onrender.com`), capture baseline evidence, and transform the entire frontend into **SentinelRAG Ember** — a dark-mode-only (`#0B0D10`) enterprise cybersecurity interface with `#FF6B00` orange brand accents, semantic severity colors, WCAG AA contrast, restrained motion (`prefers-reduced-motion`), and full responsive coverage across desktop, tablet, and mobile.

## Non-Negotiable Constraints
- Preserve all 13 modules, 11 screens, data fields, API integrations, and RBAC/security guarantees.
- No fake stats, no fake streaming, no backend RAG/schema changes unless fixing a reproducible hosted defect.
- Measure bundle size before and after.

## Design Tokens
- `--background: #0B0D10`
- `--sidebar: #101318`
- `--surface: #14171C`
- `--surface-elevated: #1C2027`
- `--surface-hover: #242932`
- `--border: #2B303A`
- `--primary: #FF6B00`, `--primary-hover: #FF8533`, `--primary-accent: #FF9D45`, `--primary-muted: #3A2419`
- `--text-primary: #F1F5F9`, `--text-secondary: #A1AAB8`, `--text-muted: #84909F`
- `--success: #34D399`, `--warning: #FBBF24`, `--danger: #F87171`, `--info: #60A5FA`
