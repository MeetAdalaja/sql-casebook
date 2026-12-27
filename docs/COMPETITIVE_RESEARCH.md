# SQL detective game competitive research

Research date: 2026-12-27. Source links below reflect publicly visible product documentation and should be rechecked before treating feature availability as definitive. Lack of public evidence is not proof a competitor lacks a feature.

| Product | Confirmed public positioning/features | Implication |
|---|---|---|
| [Knight Lab SQL Murder Mystery](https://github.com/NUKnightLab/sql-mysteries) | Foundational SQL murder investigation with SQLite and self-directed querying. | A detective story plus SQL editor is **not** novel. |
| [SQLNoir](https://www.sqlnoir.com/) | Multiple story-led cases, SQL editor, progress, XP, hints. | Do **not** differentiate on hints, progress or XP alone. |
| [Query the Murder](https://querythemurder.com/about.html) | 21 cases, PostgreSQL queries, schema panel, query solutions, intermediate/advanced techniques. | Do **not** differentiate on multiple cases or CTE/window coverage alone. |
| [SQL Quest](https://www.bubird.com/games/sql-quest/) | Realistic business narratives, PostgreSQL, rankings, many progressive levels. | Business scenarios and leaderboards already exist. |
| [SQL Detective at sqlearn](https://sqlearn.net/detective) | Evidence/clues, hint history and local progress. | Evidence collection alone is not a defensible gap. |
| [Query (Flutter)](https://github.com/karanks6/Query) | Progress, skill mastery, daily challenges, shareable achievements and a leaderboard. | Gamification alone is crowded. |
| [SQLNoir Devgarh](https://github.com/RayArena/sql-noir) | Browser SQLite, SQL Skill Matrix, case validation and practice sandbox. | Avoid unverified claims of being the first browser SQLite game or skill tracker. |

## Product hypothesis

A useful *combination* for software-engineering interview candidates is under-served in the sampled public positioning: technical incident investigations with explicit evidence capture, actual `EXPLAIN QUERY PLAN` exposure, mode switching for an interview simulation, and a debrief prompting users to defend choices in an interview.

**This is a hypothesis, not evidence that no competitors have these features.** The competitive landscape is crowded; differentiation must be demonstrated by user feedback and outcomes.

## Why target this segment?

Most SQL games emphasize solving a fictional mystery. Our initial cases tie SQL practice to software engineering and analytics work: identifying a payment outage blast radius, correlating auth failures with deployments, and reconciling over-refunds. The debrief asks interview-relevant follow-ups: why these joins, what would an index change, and which conclusion is not yet proved?

## Avoid feature bloat

Do not prioritize: another XP system, leaderboards, a dozen low-quality cases, or an LLM coach that hallucinates SQL correctness. Prioritize validated pedagogy, case writing, task correctness, speed, and first-session completion.

## Proposed research validation

Recruit 15–20 voluntary players through LinkedIn. Ask them to finish a case, inspect the query plan, and answer three questions: (1) what was most useful? (2) what made them stuck? (3) would they use it again instead of their existing SQL practice? Track responses manually and avoid collecting personal data without a notice and consent. Define success as ≥50% completing one case and ≥40% saying they would return; these are proposed experiment thresholds, not achieved metrics.
