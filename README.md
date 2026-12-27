# SQL Casebook

**Follow the data. Crack the case.**

SQL Casebook is an original detective-style SQL interview simulator. Players investigate realistic engineering incidents by executing **real SQLite queries** entirely in their browser, pinning evidence, inspecting query plans, and receiving an interview-style debrief.

## Playable beta (v1.4)

- **16 fictional cases / 61 verified missions:** six new Rookie investigations (library catalogue, café receipts, support queue, warehouse labels, theatre tickets, and campus clubs), two new Analyst investigations (payout settlement and duplicate notifications), plus the original eight engineering and analytics cases.
- **Actual SQL engine:** SQLite via SQL.js/WebAssembly running in a dedicated Web Worker, with a 4.5-second execution budget and a read-only SQLite connection.
- **Practice progression:** targeted `SELECT`, `WHERE`, `IS NULL`, `JOIN`, `GROUP BY`, `HAVING`, `CASE`, `NOT EXISTS`, CTEs, `DISTINCT`, time-window filtering, conditional aggregation, and window functions.
- **Evidence notebook:** pin verified query outputs; revisit the underlying SQL.
- **Query autopsy:** inspect the live `EXPLAIN QUERY PLAN` output and contextual guidance. A scan is *not* automatically a problem.
- **Guided and interview modes:** optional three-level hints, or no hints/starter queries.
- **Completion debrief:** elapsed time, query attempts, hints used, and an exportable report.
- **Local-first:** anonymous play; progress saved to localStorage; no analytics, user accounts or backend. Challenges can be shared via a link.
- **Premium light interface:** soft dimensional lighting, refined card hover spotlight and scroll-reveal effects, adaptive layouts, high-contrast focus states, and respect for reduced-motion preferences. The SQL editor remains stable and readable while typing.
- **Interactive case discovery:** live text search by SQL concept, industry or case name, difficulty filtering, and a native keyboard-accessible case switcher (Ctrl/⌘ + K).
- **Detective Desk dashboard:** progress ring, cases closed, objectives completed and a recommended next case (or an unfinished investigation).
- **Workbench polish:** a mission-progress track, clear case completion meter, synchronized query line numbers and Copy SQL action.

> All incidents, people, and organizations inside the cases are fictional. Results and debrief scores are practice tools, not validated interview or fraud assessments.

## Run locally

No `npm install`, server, or API key required. Python 3 and a modern browser suffice:

```bash
python3 -m http.server 4173
# open http://localhost:4173
```

Alternatively, `npm run dev` starts the same server. **An internet connection is needed to initially load the pinned SQL.js runtime from cdnjs, with an unpkg fallback.** SQL queries and case records never leave the browser. The CDN serves the static engine assets; it does not receive query text.

## Test

```bash
npm run check
npm test
```

Tests cover grading, concept detection, scoring, query plan interpretation, and every case's canonical SQL answer against Python's SQLite library.

## Project structure

```text
index.html              Landing page and game mount
styles.css              Base layout and component styling
styles-light.css        High-contrast light presentation layer
styles-enhancements.css Amber/orange accents, larger type and learning panels
styles-experience.css   Premium effects, search, progress, responsive palette
src/main.js             UI, case lifecycle, game state, worker messaging
src/cases.js            Original cases, schemas, objectives, expected outputs
src/cases-expansion.js  Five additional case files and 20 missions
src/cases-pathways.js   Six beginner and two analyst cases, 32 missions
src/curriculum.js       Per-case skills and learning outcomes
src/library.js          Search, sorting, progress summaries and recommendations
src/experience.js       Native command palette, reveal motion and hover effects
src/engine.worker.js    SQLite WASM execution, timeouts managed by UI
src/coach.js            Objective grading, concept rubric, debrief
src/storage.js          Local progress persistence
tests/                  Automated JavaScript and SQLite tests
docs/                   Competitor analysis, launch strategy, roadmap
.github/workflows/      CI and GitHub Pages deployment
```

## Deploy for free with GitHub Pages

The project is hosted in [MeetAdalaja/sql-casebook](https://github.com/MeetAdalaja/sql-casebook). The GitHub Actions workflow validates every push to `main` and publishes the static application.

1. In the GitHub repository, open **Settings → Pages** and select **GitHub Actions** under Build and deployment. This one-time Pages setting requires repository-admin access.
2. Open **Actions → Validate and deploy SQL Casebook** to confirm that both testing and publishing succeeded.
3. Use the Pages URL displayed by the successful workflow. Verify all sixteen cases and mobile behavior before sharing the link publicly.

**Do not treat a successful code push as confirmation that the site is deployed.** The Pages environment must be enabled and the deploy workflow must succeed.

## Add more missions

Every case in `src/cases.js`, `src/cases-expansion.js`, or `src/cases-pathways.js` contains its own `database` seed script, `schema` metadata, objectives with expected result rows, required SQL concepts, three hints, and a canonical solution. Run `npm test` after editing a case to ensure every reference answer is executable and accurate.

## Privacy and security

- Queries run in a dedicated worker and on a `PRAGMA query_only=ON` SQLite connection.
- Only SELECT/WITH statements are accepted; a second statement is rejected. The dedicated worker can be terminated on timeout.
- Results are capped at 200 displayed rows. The case data is synthetic, no customer information is collected, and there are no tracking scripts.
- Browser localStorage holds progress. Clearing site storage resets your save.
- No global leaderboard is provided; client-computed scores cannot be trusted as competitive rankings.
- SQL.js is loaded from pinned third-party CDNs; self-hosting the engine would remove that dependency in a subsequent iteration.

## Roadmap and product thinking

Read [Competitive research](docs/COMPETITIVE_RESEARCH.md), [Launch plan](docs/LINKEDIN_LAUNCH.md), and [Roadmap](docs/ROADMAP.md).

## Interface

SQL Casebook uses a light-first interface designed for long SQL practice sessions. Navigate directly to the case catalogue using **Case Library** in the header, search the catalogue by SQL skill, or press **Ctrl/⌘ + K** to jump between cases. Start with the beginner-friendly Missing Library Books tutorial or resume an active investigation from your Detective Desk. A dedicated enhancement layer, `styles-enhancements.css`, adds selective amber/orange accents and larger typography. The case library shows up-front SQL skills; every incident briefing explains what each skill teaches, and each individual mission names its SQL learning goal. Automated tests cover contrast for key tokens, syllabus metadata and GitHub Pages asset packaging. Hover and reveal animations are progressive enhancements and honor the browser's reduced-motion preference. The historical screenshots in `docs/screenshots/` were captured before the light-theme refresh.

## Feedback

[Report a bug or suggest a feature](https://github.com/MeetAdalaja/sql-casebook/issues/new/choose). Share issues without personal, confidential or production data.

## License

MIT. Created by Meet Adalaja.
