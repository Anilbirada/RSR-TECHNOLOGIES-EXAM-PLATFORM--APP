# RSR TECH EXAM – System Architecture

## 1. Overview
**RSR TECH EXAM – Intelligent Programming Assessment Platform** is a multi-tier, enterprise-grade online programming examination and assessment platform built with:
- **Frontend**: HTML5, CSS3, JavaScript (ES6+), React.js (Vite)
- **Primary API & Auth Backend**: Express.js (Node.js)
- **Administration, Import & Reporting Backend**: PHP 8.5
- **Transactional Database**: MySQL 8.0 (`rsr_tech_exam`)
- **Analytics & Reporting Database**: PostgreSQL (`rsr_tech_analytics`)
- **Deployment & CI/CD**: Docker / Cloud Configuration + GitHub Actions

## 2. Technology Integration Diagram

```mermaid
flowchart TB
    User["Users: Super Admin, Institution Admin, Mentor, Student"]
    FE["Frontend SPA\nHTML5 + CSS3 + JS + React.js\n(Port 5173 / CDN)"]
    EXP["Express.js REST API\nAuth, RBAC, Exam Engine, Timer,\nScoring, Notifications, Audit\n(Port 5000)"]
    PHP["PHP 8.5 Module\nBulk CSV/Excel Import/Export,\nPDF/Excel Reports, Cert Render,\nDB Reconciliation\n(Port 8000)"]
    MYSQL[("MySQL 8.0\nPrimary Transactional DB\nUsers, Questions, Exams,\nAttempts, Answers, Certs")]
    PG[("PostgreSQL\nAnalytics & Reporting DB\nFact Results, Topic/Lang/Batch\nAggregations, Trends")]

    User -->|HTTPS / REST| FE
    FE -->|JWT + CSRF/Origin Headers| EXP
    EXP -->|Signed Internal HMAC + Token| PHP
    EXP -->|mysql2/promise Pool| MYSQL
    EXP -->|pg Pool: Sync & Read Analytics| PG
    PHP -->|PDO_MySQL| MYSQL
    PHP -->|PDO_PGSQL| PG
```

## 3. Data Flow & Security Boundaries
1. **Authentication & Session Control**: Express.js issues signed JWTs (`Authorization: Bearer <token>`) and validates every request via `authenticate` and `authorizeRoles(...)` middleware. Passwords are hashed with `bcryptjs` (cost 12).
2. **Server-Side Exam Integrity**:
   - Correct answers (`is_correct`, `explanation`) are **never** sent to student endpoints prior to exam submission.
   - Exam start records `started_at` and `expires_at` in MySQL. Every answer auto-save and submission checks server time against `expires_at`.
   - Duplicate submissions are prevented via MySQL row-level locking (`SELECT ... FOR UPDATE` inside a transaction).
   - Scoring (including negative marking) runs strictly on the server.
3. **MySQL → PostgreSQL Synchronization**:
   - Upon exam submission, Express.js writes the transactional result to MySQL, inserts an `analytics_sync_outbox` record, and immediately syncs the result + topic/language/difficulty breakdowns to PostgreSQL.
   - If PostgreSQL is temporarily unavailable, the outbox record remains `pending` and can be reconciled via Express.js or PHP's `/api/admin/sync-analytics.php`.
4. **Express.js ↔ PHP Communication**:
   - Express.js proxies/delegates bulk imports (students, questions), Excel/CSV exports, and formatted PDF/HTML reports to PHP over HTTP using `X-Internal-Service-Token` and an HMAC-SHA256 signature (`X-Internal-Signature`).
