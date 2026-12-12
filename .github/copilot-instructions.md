# AI Podium / Vibe Canvas — Copilot Engineering Rules

- **Design System:** Follow Cool-Slate Editorial Minimalism. Always use CSS variables (`--bg-main`, `--bg-surface`, `--bg-editor`, `--bg-elevated`, `--text-main`, `--text-secondary`, `--text-tertiary`, `--accent-primary`) from `src/index.css`. Never introduce hardcoded hex colors (`#0F172A`, `#F1F5F9`, `#38BDF8`, etc.) in components.
- **No AI Slop:** Never add emojis in UI copy, toast messages, logs, or comments. Avoid `Sparkles` icons unless explicitly required. Never write `Phase X`, `Step X`, `CRITICAL`, `LUXURY`, `CYBER`, or `LUMINOUS` in comments, class names, or identifiers.
- **TypeScript & Safety:** Avoid `any` (`: any` / `as any`). Never use `.innerHTML =` or un-sanitized HTML.
- **Responsive & Accessible:** Use `100dvh` (not `h-screen`), include `aria-label` on icon-only buttons, and use `role="dialog"` + `aria-modal="true"` on modals.
- **Verification:** After every code change, run `npm run lint` and `npm test` in the terminal and fix any failures before finishing.
