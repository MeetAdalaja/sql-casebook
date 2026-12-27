# Product roadmap

## v1 — initial playable release (implemented)

- Three original incident-centered investigations, nine verifiable SQL tasks
- Browser SQLite engine, real query output and `EXPLAIN QUERY PLAN`
- Interview mode, progressive hints, notebook, progress persistence
- Exportable debrief and challenge link
- Accessible core controls, mobile responsive UI, local-first privacy
- CI tests + GitHub Pages deployment workflow

## Before announcing publicly (release checklist)

- [ ] Create GitHub remote and push the committed source
- [ ] Enable GitHub Pages with GitHub Actions
- [ ] Verify successful public deployment and real URL
- [ ] In production, complete all nine objectives using keyboard and mouse
- [ ] Validate on Chrome, Firefox and Safari, including small screens
- [ ] Check SQL.js runtime from the production domain and CDN fallback behavior
- [ ] Invite 3–5 beta testers to catch unclear objectives
- [ ] Add a verified absolute social-card URL to the Open Graph tag for LinkedIn previews
- [ ] Capture product screenshots from the deployed site and optionally a walkthrough GIF
- [ ] Enable a feedback channel; do not collect data without a privacy notice
- [ ] Write LinkedIn post with confirmed live URL

## v1.1 — based on user feedback

- Host SQL.js JS and WASM locally for offline-friendly/self-contained deployment
- Stronger editor ergonomics (syntax highlighting, tables explorer, keyboard shortcuts)
- Teaching notes tied to likely SQL mistakes and query-plan comparisons
- Query timeout recovery as a single-click action
- Export/import progress without accounts
- Better intermediate objective feedback without answer leakage

## v2 — only after retention evidence

- Expand to 10–12 carefully authored and validated incident investigations
- PostgreSQL dialect mode with explicit compatibility notes (not a simulated PostgreSQL engine)
- Optional anonymous aggregate analytics with privacy disclosure
- Community-submitted case format with a validated content pipeline
- Opt-in real user accounts and sync (only when justified by demand)
- Structured user interviews and a before/after interview-readiness learning study

## Out of scope for v1

- Global scoreboard (client-side scores would be trivial to manipulate)
- AI-generated case solution checking (deterministic output grading is more reliable)
- Unverified claims of job-interview score validity or actual production diagnosis
- Real patient, customer, payment or identity records
