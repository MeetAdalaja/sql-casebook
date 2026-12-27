# First real-user launch on LinkedIn

The objective is learning, not vanity metrics: recruit interested SQL learners, observe where they get stuck, and validate whether engineering incident scenarios + interview debrief beat generic SQL drills.

## Phase 1: personal beta (first 3–5 testers)

- Deploy and complete all 3 cases yourself; inspect result tables and query plans.
- Invite 3–5 peers who have recently practiced SQL for software/data interviews.
- Ask each tester to play Case 01 with no handholding. Observe: where do they click first? Can they run a query? Do they understand why the verifier passed or failed?
- Log only voluntarily reported feedback and non-sensitive product issues.

## Phase 2: LinkedIn launch (sample copy)

I was practicing SQL interview questions when I discovered something more fun: solving mysteries with real queries.

So I built SQL Casebook — a free SQL detective lab focused on the kinds of problems engineers actually investigate.

Instead of finding a fictional murderer, you can:

• Diagnose a midnight checkout outage
• Trace login failures after a deployment
• Investigate a suspicious refund pattern

Every query runs against a real SQLite database in your browser. You can pin evidence, inspect query plans, and get a short interview debrief when you finish.

No signup. No backend. Just SQL and the evidence.

I’d love feedback, particularly from developers and data analysts preparing for interviews: Is it actually helpful? Where does the flow get confusing?

▶ [INSERT THE VERIFIED, LIVE URL]

#SQL #SoftwareEngineering #DataAnalytics #BuildInPublic #LearningInPublic

## Phase 3: honest evaluation

Suggested initial product measures, **not current results**:

- 20 voluntary tester responses; at least 10 complete one case.
- Track the highest friction point in the first run and fix it before adding more content.
- Ask whether users would play another case next week (behavioral intention, not retention).
- Separate traffic from active SQL attempts if implementing analytics later, with disclosure and user choice.

## Distribution improvements

- Post a 15–30 second gameplay recording, not just a repository screenshot.
- Use a challenge deep link (`?case=midnight-checkout&mode=interview`) once deployed.
- Respond to feedback with small public changelog posts.
- Share with SQL study groups, university alumni, and tech interview communities without spamming.
