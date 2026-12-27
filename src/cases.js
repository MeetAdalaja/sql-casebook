import { expandedCases } from './cases-expansion.js';
import { newCases } from './cases-pathways.js';

// Original fictional cases. All data is intentionally synthetic.
// SQLite-compatible, self-contained, and safe to run in the browser.
const originalCases = [
  {
    id: 'midnight-checkout', number: '01', label: 'THE MIDNIGHT CHECKOUT',
    title: 'The Midnight Checkout', kicker: 'A payment failure hiding in plain sight.',
    category: 'Payments · Incident response', difficulty: 'Rookie', minutes: 12, accent: 'mint',
    tags: ['SELECT', 'WHERE', 'JOIN', 'GROUP BY'],
    situation: 'At 01:05, your on-call channel lights up. Customers report that checkout is failing, but the dashboard insists payments look healthy. You have one hour of order and payment events. Find the blast radius and isolate the provider.',
    stake: 'The checkout team needs an evidence-backed incident update before the morning handoff.',
    database: `
CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, full_name TEXT, segment TEXT);
INSERT INTO customers VALUES
 (101,'Maya Chen','pro'),(102,'Adrian Cole','starter'),(103,'Leila Hart','pro'),
 (104,'Jordan Kim','starter'),(105,'Nina Shah','pro'),(106,'Priya Singh','starter');
CREATE TABLE orders (order_id INTEGER PRIMARY KEY, customer_id INTEGER, placed_at TEXT, status TEXT, total_cents INTEGER, channel TEXT);
INSERT INTO orders VALUES
 (501,101,'2026-11-18 00:12:00','failed',12900,'mobile'),
 (502,102,'2026-11-18 00:18:00','failed',8900,'mobile'),
 (503,103,'2026-11-18 00:25:00','paid',10900,'web'),
 (504,104,'2026-11-18 00:28:00','failed',14900,'mobile'),
 (505,105,'2026-11-18 00:31:00','paid',9200,'mobile'),
 (506,106,'2026-11-18 00:35:00','failed',6900,'mobile'),
 (507,101,'2026-11-17 23:44:00','paid',5400,'web'),
 (508,102,'2026-11-18 01:10:00','failed',6800,'web'),
 (509,104,'2026-11-18 00:56:00','failed',3800,'mobile');
CREATE TABLE payments (payment_id INTEGER PRIMARY KEY, order_id INTEGER, provider TEXT, status TEXT, amount_cents INTEGER);
INSERT INTO payments VALUES
 (801,501,'NorthPay','failed',12900),(802,502,'NorthPay','failed',8900),
 (803,503,'ClearCard','settled',10900),(804,504,'NorthPay','failed',14900),
 (805,505,'ClearCard','settled',9200),(806,506,'NorthPay','failed',6900),
 (807,507,'ClearCard','settled',5400),(808,508,'ClearCard','failed',6800),
 (809,509,'NorthPay','failed',3800);
CREATE INDEX idx_orders_placed_at ON orders(placed_at);
CREATE INDEX idx_payments_order_id ON payments(order_id);
`,
    schema: [
      { name: 'customers', columns: ['customer_id PK', 'full_name', 'segment'] },
      { name: 'orders', columns: ['order_id PK', 'customer_id FK', 'placed_at', 'status', 'total_cents', 'channel'] },
      { name: 'payments', columns: ['payment_id PK', 'order_id FK', 'provider', 'status', 'amount_cents'] },
    ],
    objectives: [
      {
        id: 'blast-radius', title: 'Establish the blast radius',
        question: 'List the order_id values for failed orders placed between 00:00 (inclusive) and 01:00 (exclusive) on Nov 18. Return a column named order_id.',
        concept: 'Filtering a time window', required: ['WHERE'],
        expected: { columns: ['order_id'], rows: [[501],[502],[504],[506],[509]] },
        solution: `SELECT order_id FROM orders WHERE status = 'failed' AND placed_at >= '2026-11-18 00:00:00' AND placed_at < '2026-11-18 01:00:00';`,
        starter: 'SELECT order_id\nFROM orders\nWHERE ',
        hints: [
          'Start from orders. A failure is represented by status = failed.',
          'Use a half-open interval: placed_at >= midnight AND placed_at < 01:00.',
          "SELECT order_id FROM orders WHERE status = 'failed' AND placed_at >= '2026-11-18 00:00:00' AND placed_at < '2026-11-18 01:00:00';",
        ],
        evidenceLabel: 'Five failed checkout attempts occurred in the incident window.',
      },
      {
        id: 'provider', title: 'Find the failure source',
        question: 'For failed orders in that same one-hour window, count failed payments per provider. Return provider and failures, ordered any way.',
        concept: 'Join and aggregate', required: ['JOIN', 'GROUP BY'],
        expected: { columns: ['provider','failures'], rows: [['NorthPay',5]] },
        solution: `SELECT p.provider, COUNT(*) AS failures FROM payments p JOIN orders o ON o.order_id=p.order_id WHERE p.status='failed' AND o.placed_at >= '2026-11-18 00:00:00' AND o.placed_at < '2026-11-18 01:00:00' GROUP BY p.provider;`,
        starter: 'SELECT p.provider, COUNT(*) AS failures\nFROM payments p\nJOIN orders o ON ',
        hints: [
          'Payments stores provider, but orders stores the incident timestamp.',
          'Join payments to orders on order_id; filter the hour, then GROUP BY provider.',
          "SELECT p.provider, COUNT(*) AS failures FROM payments p JOIN orders o ON o.order_id=p.order_id WHERE p.status='failed' AND o.placed_at >= '2026-11-18 00:00:00' AND o.placed_at < '2026-11-18 01:00:00' GROUP BY p.provider;",
        ],
        evidenceLabel: 'NorthPay appears on all five failed payments during the outage.',
      },
      {
        id: 'affected-customers', title: 'Name the affected customers',
        question: 'Return the DISTINCT full_name values of customers with failed NorthPay payments between 00:00 and 01:00. Return full_name.',
        concept: 'Multi-table joins', required: ['JOIN', 'DISTINCT'],
        expected: { columns: ['full_name'], rows: [['Maya Chen'],['Adrian Cole'],['Jordan Kim'],['Priya Singh']] },
        solution: `SELECT DISTINCT c.full_name FROM customers c JOIN orders o ON o.customer_id=c.customer_id JOIN payments p ON p.order_id=o.order_id WHERE p.provider='NorthPay' AND p.status='failed' AND o.placed_at >= '2026-11-18 00:00:00' AND o.placed_at < '2026-11-18 01:00:00';`,
        starter: 'SELECT DISTINCT c.full_name\nFROM customers c\nJOIN orders o ON ',
        hints: [
          'The name is in customers, provider is in payments, and timestamp is in orders.',
          'Join customers → orders → payments; filter provider/status/window.',
          "SELECT DISTINCT c.full_name FROM customers c JOIN orders o ON o.customer_id=c.customer_id JOIN payments p ON p.order_id=o.order_id WHERE p.provider='NorthPay' AND p.status='failed' AND o.placed_at >= '2026-11-18 00:00:00' AND o.placed_at < '2026-11-18 01:00:00';",
        ],
        evidenceLabel: 'Four distinct customers were affected in the incident window.',
      },
    ],
    resolution: 'A NorthPay integration failure affected mobile checkout during the incident window. Five failed payments involved four customers. The next engineering step would be to inspect the NorthPay integration release and retry behavior; the data alone does not prove the underlying software defect.',
  },
  {
    id: 'ghost-logins', number: '02', label: 'THE GHOST LOGINS',
    title: 'The Ghost Logins', kicker: 'After a deployment, certain users cannot sign in.',
    category: 'Authentication · Production support', difficulty: 'Analyst', minutes: 15, accent: 'violet',
    tags: ['JOIN', 'HAVING', 'CTE', 'DATE FILTERS'],
    situation: 'The authentication team shipped a release at 10:00. Support reports repeated SSO failures, but not every identity provider is affected. Analyze login events and change history before the next incident call.',
    stake: 'Correlate the failure pattern with a plausible deployment without claiming correlation proves causation.',
    database: `
CREATE TABLE accounts (account_id INTEGER PRIMARY KEY, email TEXT, team TEXT);
INSERT INTO accounts VALUES
 (201,'alice@acme.test','sales'),(202,'bob@acme.test','product'),
 (203,'carol@acme.test','finance'),(204,'dev@acme.test','support'),
 (205,'emma@acme.test','sales');
CREATE TABLE login_events (event_id INTEGER PRIMARY KEY, account_id INTEGER, provider TEXT, occurred_at TEXT, outcome TEXT, error_code TEXT);
INSERT INTO login_events VALUES
 (1,201,'OrbitSSO','2026-12-03 09:40:00','success',NULL),
 (2,201,'OrbitSSO','2026-12-03 10:06:00','failed','TOKEN_401'),
 (3,201,'OrbitSSO','2026-12-03 10:08:00','failed','TOKEN_401'),
 (4,202,'OrbitSSO','2026-12-03 10:11:00','failed','TOKEN_401'),
 (5,202,'OrbitSSO','2026-12-03 10:17:00','failed','TOKEN_401'),
 (6,203,'PassKey','2026-12-03 10:19:00','success',NULL),
 (7,204,'OrbitSSO','2026-12-03 10:22:00','failed','TOKEN_401'),
 (8,204,'OrbitSSO','2026-12-03 10:24:00','failed','TOKEN_401'),
 (9,205,'PassKey','2026-12-03 10:25:00','success',NULL),
 (10,203,'PassKey','2026-12-03 09:50:00','success',NULL),
 (11,205,'PassKey','2026-12-03 10:35:00','failed','BAD_PASSWORD'),
 (12,201,'OrbitSSO','2026-12-03 11:05:00','failed','TOKEN_401');
CREATE TABLE deployments (deployment_id INTEGER PRIMARY KEY, service TEXT, provider TEXT, deployed_at TEXT, version TEXT);
INSERT INTO deployments VALUES
 (901,'auth-gateway','OrbitSSO','2026-12-03 10:00:00','4.8.2'),
 (902,'email-worker','MailQ','2026-12-03 09:55:00','2.3.1'),
 (903,'login-ui','PassKey','2026-12-03 10:15:00','3.1.0');
CREATE INDEX idx_login_time ON login_events(occurred_at);
CREATE INDEX idx_login_provider ON login_events(provider);
`,
    schema: [
      { name: 'accounts', columns: ['account_id PK', 'email', 'team'] },
      { name: 'login_events', columns: ['event_id PK', 'account_id FK', 'provider', 'occurred_at', 'outcome', 'error_code'] },
      { name: 'deployments', columns: ['deployment_id PK', 'service', 'provider', 'deployed_at', 'version'] },
    ],
    objectives: [
      {
        id: 'failing-accounts', title: 'Identify recurring failures',
        question: 'Find the account_id values with at least two TOKEN_401 failures from 10:00 (inclusive) to 11:00 (exclusive). Return account_id.',
        concept: 'GROUP BY and HAVING', required: ['GROUP BY','HAVING'],
        expected: { columns: ['account_id'], rows: [[201],[202],[204]] },
        solution: `SELECT account_id FROM login_events WHERE error_code='TOKEN_401' AND occurred_at >= '2026-12-03 10:00:00' AND occurred_at < '2026-12-03 11:00:00' GROUP BY account_id HAVING COUNT(*) >= 2;`,
        starter: 'SELECT account_id\nFROM login_events\nWHERE ',
        hints: [
          'Filter the error_code and a precise one-hour interval first.',
          'GROUP BY account_id, then use HAVING COUNT(*) >= 2.',
          "SELECT account_id FROM login_events WHERE error_code='TOKEN_401' AND occurred_at >= '2026-12-03 10:00:00' AND occurred_at < '2026-12-03 11:00:00' GROUP BY account_id HAVING COUNT(*) >= 2;",
        ],
        evidenceLabel: 'Three accounts show repeated TOKEN_401 failures after 10:00.',
      },
      {
        id: 'affected-provider', title: 'Isolate the identity provider',
        question: 'Count TOKEN_401 failures from 10:00 to 11:00 per provider. Return provider and failures.',
        concept: 'Aggregation', required: ['GROUP BY'],
        expected: { columns: ['provider','failures'], rows: [['OrbitSSO',6]] },
        solution: `SELECT provider, COUNT(*) AS failures FROM login_events WHERE error_code='TOKEN_401' AND occurred_at >= '2026-12-03 10:00:00' AND occurred_at < '2026-12-03 11:00:00' GROUP BY provider;`,
        starter: 'SELECT provider, COUNT(*) AS failures\nFROM login_events\nWHERE ',
        hints: [
          'A provider grouping can separate SSO failures from password errors.',
          'Filter error_code and time window, then GROUP BY provider.',
          "SELECT provider, COUNT(*) AS failures FROM login_events WHERE error_code='TOKEN_401' AND occurred_at >= '2026-12-03 10:00:00' AND occurred_at < '2026-12-03 11:00:00' GROUP BY provider;",
        ],
        evidenceLabel: 'All six TOKEN_401 failures in the window came from OrbitSSO.',
      },
      {
        id: 'related-deployment', title: 'Correlate the deployment',
        question: 'Use a CTE to find deployment_id values for deployments whose provider had TOKEN_401 failures within 30 minutes after deployment. Return deployment_id. Do not treat the match as proof of cause.',
        concept: 'CTE and cross-table correlation', required: ['WITH','JOIN'],
        expected: { columns: ['deployment_id'], rows: [[901]] },
        solution: `WITH failures AS (SELECT provider, occurred_at FROM login_events WHERE error_code='TOKEN_401') SELECT DISTINCT d.deployment_id FROM deployments d JOIN failures f ON f.provider=d.provider WHERE f.occurred_at >= d.deployed_at AND f.occurred_at < datetime(d.deployed_at, '+30 minutes');`,
        starter: 'WITH failures AS (\n  SELECT provider, occurred_at\n  FROM login_events\n  WHERE error_code = \'TOKEN_401\'\n)\nSELECT ',
        hints: [
          'Start a CTE with only TOKEN_401 events, including provider and occurred_at.',
          "JOIN failures to deployments on provider, then compare occurred_at to deployed_at and datetime(deployed_at, '+30 minutes').",
          "WITH failures AS (SELECT provider, occurred_at FROM login_events WHERE error_code='TOKEN_401') SELECT DISTINCT d.deployment_id FROM deployments d JOIN failures f ON f.provider=d.provider WHERE f.occurred_at >= d.deployed_at AND f.occurred_at < datetime(d.deployed_at, '+30 minutes');",
        ],
        evidenceLabel: 'Auth-gateway v4.8.2 is temporally associated with OrbitSSO errors.',
      },
    ],
    resolution: 'OrbitSSO accounts experienced repeated TOKEN_401 failures shortly after auth-gateway v4.8.2 deployed. The deployment is a credible suspect, not a proven root cause; investigate token validation logs, rollout changes, and controlled rollback evidence.',
  },
  {
    id: 'phantom-refunds', number: '03', label: 'THE PHANTOM REFUNDS',
    title: 'The Phantom Refunds', kicker: 'The ledger balances. The customer accounts do not.',
    category: 'Fintech · Data integrity', difficulty: 'Specialist', minutes: 20, accent: 'amber',
    tags: ['JOIN', 'CTE', 'WINDOWS', 'AGGREGATION'],
    situation: 'Your finance reconciliation catches orders with refund totals that exceed their original payment. Your task is to identify affected orders, trace the suspicious approval pattern, and rank the most exposed agents.',
    stake: 'Provide a reproducible SQL trail. These records justify investigation, not allegations of misconduct.',
    database: `
CREATE TABLE purchases (order_id INTEGER PRIMARY KEY, customer TEXT, paid_cents INTEGER);
INSERT INTO purchases VALUES
 (7001,'Helena',12000),(7002,'Marcus',10000),(7003,'Ibrahim',9000),
 (7004,'Owen',7500),(7005,'Selena',15000),(7006,'Rae',4500);
CREATE TABLE agents (agent_id INTEGER PRIMARY KEY, agent_name TEXT, team TEXT);
INSERT INTO agents VALUES (41,'Aria West','support'),(42,'Miles Park','support'),(43,'Jules Rowan','risk');
CREATE TABLE refunds (refund_id INTEGER PRIMARY KEY, order_id INTEGER, agent_id INTEGER, issued_at TEXT, amount_cents INTEGER, approval TEXT);
INSERT INTO refunds VALUES
 (91,7001,41,'2026-12-09 10:00:00',2000,'approved'),
 (92,7002,42,'2026-12-09 10:05:00',8000,'manual_override'),
 (93,7002,42,'2026-12-09 10:07:00',5000,'manual_override'),
 (94,7003,43,'2026-12-09 10:15:00',3000,'approved'),
 (95,7004,42,'2026-12-09 10:20:00',5000,'manual_override'),
 (96,7004,42,'2026-12-09 10:21:00',4000,'manual_override'),
 (97,7005,41,'2026-12-09 10:35:00',7000,'approved'),
 (98,7006,43,'2026-12-09 10:40:00',1500,'approved');
CREATE TABLE audit_log (audit_id INTEGER PRIMARY KEY, refund_id INTEGER, event_type TEXT, actor TEXT);
INSERT INTO audit_log VALUES
 (1001,91,'policy_approved','rules-engine'),(1002,92,'override','miles.park'),
 (1003,93,'override','miles.park'),(1004,94,'policy_approved','rules-engine'),
 (1005,95,'override','miles.park'),(1006,96,'override','miles.park'),
 (1007,97,'policy_approved','rules-engine'),(1008,98,'policy_approved','rules-engine');
CREATE INDEX idx_refunds_order ON refunds(order_id);
CREATE INDEX idx_refunds_agent ON refunds(agent_id);
`,
    schema: [
      { name: 'purchases', columns: ['order_id PK', 'customer', 'paid_cents'] },
      { name: 'refunds', columns: ['refund_id PK', 'order_id FK', 'agent_id FK', 'issued_at', 'amount_cents', 'approval'] },
      { name: 'agents', columns: ['agent_id PK', 'agent_name', 'team'] },
      { name: 'audit_log', columns: ['audit_id PK', 'refund_id FK', 'event_type', 'actor'] },
    ],
    objectives: [
      {
        id: 'overrefunded-orders', title: 'Reconcile refund totals',
        question: 'Find order_id values where total refunded amount exceeds paid_cents. Return order_id.',
        concept: 'Financial aggregation', required: ['JOIN','GROUP BY','HAVING'],
        expected: { columns: ['order_id'], rows: [[7002],[7004]] },
        solution: `SELECT p.order_id FROM purchases p JOIN refunds r ON p.order_id=r.order_id GROUP BY p.order_id,p.paid_cents HAVING SUM(r.amount_cents)>p.paid_cents;`,
        starter: 'SELECT p.order_id\nFROM purchases p\nJOIN refunds r ON ',
        hints: [
          'One purchase can have many refunds. Compare a SUM to the original amount.',
          'JOIN purchases to refunds; GROUP BY the order and paid amount; HAVING SUM(amount_cents) > paid_cents.',
          'SELECT p.order_id FROM purchases p JOIN refunds r ON p.order_id=r.order_id GROUP BY p.order_id,p.paid_cents HAVING SUM(r.amount_cents)>p.paid_cents;',
        ],
        evidenceLabel: 'Orders 7002 and 7004 were refunded above their original payment.',
      },
      {
        id: 'override-pattern', title: 'Trace manual approval overrides',
        question: 'For over-refunded orders, return DISTINCT actor values that recorded override events. Use a CTE and return actor.',
        concept: 'CTE and audit joins', required: ['WITH','JOIN'],
        expected: { columns: ['actor'], rows: [['miles.park']] },
        solution: `WITH affected AS (SELECT p.order_id FROM purchases p JOIN refunds r ON r.order_id=p.order_id GROUP BY p.order_id,p.paid_cents HAVING SUM(r.amount_cents)>p.paid_cents) SELECT DISTINCT a.actor FROM affected x JOIN refunds r ON r.order_id=x.order_id JOIN audit_log a ON a.refund_id=r.refund_id WHERE a.event_type='override';`,
        starter: 'WITH affected AS (\n  SELECT p.order_id\n  FROM purchases p\n  JOIN refunds r ON r.order_id = p.order_id\n  GROUP BY p.order_id, p.paid_cents\n  HAVING SUM(r.amount_cents) > p.paid_cents\n)\nSELECT ',
        hints: [
          'Build a CTE for over-refunded orders, then follow refunds into audit_log.',
          "Use audit_log.event_type = 'override' and SELECT DISTINCT actor.",
          "WITH affected AS (SELECT p.order_id FROM purchases p JOIN refunds r ON r.order_id=p.order_id GROUP BY p.order_id,p.paid_cents HAVING SUM(r.amount_cents)>p.paid_cents) SELECT DISTINCT a.actor FROM affected x JOIN refunds r ON r.order_id=x.order_id JOIN audit_log a ON a.refund_id=r.refund_id WHERE a.event_type='override';",
        ],
        evidenceLabel: 'Audit records associate the manual overrides with miles.park.',
      },
      {
        id: 'agent-ranking', title: 'Rank the refund exposure',
        question: 'Use a CTE and RANK() OVER (...) to rank agents by total refunded amount in descending order. Return only the top-ranked row with columns agent_name and refunded_cents.',
        concept: 'Window function ranking', required: ['WITH','OVER','RANK'],
        expected: { columns: ['agent_name','refunded_cents'], rows: [['Miles Park',22000]] },
        solution: `WITH totals AS (SELECT a.agent_name, SUM(r.amount_cents) AS refunded_cents FROM agents a JOIN refunds r ON a.agent_id=r.agent_id GROUP BY a.agent_name), ranked AS (SELECT agent_name,refunded_cents,RANK() OVER (ORDER BY refunded_cents DESC) AS rn FROM totals) SELECT agent_name,refunded_cents FROM ranked WHERE rn=1;`,
        starter: 'WITH totals AS (\n  SELECT a.agent_name, SUM(r.amount_cents) AS refunded_cents\n  FROM agents a\n  JOIN refunds r ON r.agent_id = a.agent_id\n  GROUP BY a.agent_name\n), ranked AS (\n  SELECT agent_name, refunded_cents,\n         RANK() OVER (ORDER BY refunded_cents DESC) AS rn\n  FROM totals\n)\nSELECT ',
        hints: [
          'Aggregate refunds per agent first. Window functions rank those aggregates.',
          'Use RANK() OVER (ORDER BY refunded_cents DESC) inside a second CTE; select rn = 1.',
          'WITH totals AS (SELECT a.agent_name, SUM(r.amount_cents) AS refunded_cents FROM agents a JOIN refunds r ON a.agent_id=r.agent_id GROUP BY a.agent_name), ranked AS (SELECT agent_name,refunded_cents,RANK() OVER (ORDER BY refunded_cents DESC) AS rn FROM totals) SELECT agent_name,refunded_cents FROM ranked WHERE rn=1;',
        ],
        evidenceLabel: 'Miles Park accounts for the largest refunded amount in the sample (22,000 cents).',
      },
    ],
    resolution: 'Two orders exceed the original paid amounts. Their refund audit trail shows manual overrides by miles.park, and Miles Park has the highest aggregate refunds in this sample. Those are investigation leads, not proof of wrongdoing; verify policy context and approval controls.',
  },
];

export const cases = [...originalCases, ...expandedCases, ...newCases];

export const getCase = id => cases.find(item => item.id === id) || cases[0];
