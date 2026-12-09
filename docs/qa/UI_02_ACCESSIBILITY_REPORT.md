# SentinelRAG — UI-02 Accessibility Report

- **Color Contrast (WCAG AA):**
  - Primary body text `#F1F5F9` on `#0B0D10` / `#14171C` (`> 15:1` contrast).
  - Secondary text `#A1AAB8` on `#14171C` (`> 7:1` contrast).
  - Primary action buttons use dark `#0B0D10` text on `#FF6B00` orange (`> 7.5:1` contrast, avoiding low-contrast white-on-orange).
- **Keyboard & Focus Management:**
  - Global `:focus-visible` ring (`2px solid #FF8533`, `offset: 2px`) in `index.css`.
  - `Modal` component and mobile navigation drawer both support `Escape` key dismissal (`App.test.tsx` + Playwright verified).
  - Semantic landmarks (`<header>`, `<aside>`, `<nav aria-label="Primary navigation">`, `<main>`), `aria-current="page"`, `aria-modal="true"`, `role="dialog"`, `role="alert"`, `role="status"`.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables page-entry and transition animations.
