# API Design & Role-Based Permission Matrix

## 1. User-Role Permission Matrix

| Capability / Module | Super Admin | Institution Admin | Mentor | Student |
|---|---|---|---|---|
| Manage All Institutions & Subscriptions | Full | Own Profile | - | - |
| Manage Global Settings & Audit Logs | Full | - | - | - |
| Manage Departments & Batches | Full | Own Institution | View Assigned | - |
| Create/Import Students & Assign Mentors | Full | Own Institution | View Assigned | - |
| Manage Programming Categories | Full | View | View | View |
| Question Bank (CRUD, Duplicate, Import/Export) | Full | Own Institution + Global | Create/Edit Own + Import | - |
| Create & Schedule Examinations | Full | Own Institution | Assigned Batches/Students | - |
| Assign Exams to Students/Batches/Depts | Full | Own Institution | Assigned Students/Batches | - |
| Attempt Exams, Auto-Save, Mark Review, Submit | - | - | - | Assigned Exams Only |
| View Results & Explanations (when permitted) | Full | Own Institution | Assigned Students | Own Results |
| Analytics & Leaderboards | Platform-wide | Institution-wide | Assigned Batches/Students | Personal Analytics |
| Export Excel/PDF Reports (via PHP) | Platform-wide | Own Institution | Assigned Batches/Students | - |
| Certificate Verification | Public + Full | Public + Institution | Public + Assigned | Public + Own PDF |
| Notifications | Full | Own | Own | Own |

## 2. Express.js REST API (`/api/v1`)
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password`
- **Admin / Institutions**: `GET/POST/PUT /institutions`, `GET/POST/PUT /departments`, `GET/POST/PUT /batches`, `GET/POST/PUT /users`, `GET /audit-logs`, `GET/PUT /settings`
- **Categories & Topics**: `GET/POST /categories`, `GET/POST /categories/:id/topics`
- **Question Bank**: `GET/POST /questions`, `GET/PUT/DELETE /questions/:id`, `POST /questions/:id/duplicate`, `POST /questions/import` (delegates to PHP), `GET /questions/export` (delegates to PHP)
- **Examinations**: `GET /templates`, `GET/POST /exams`, `GET/PUT/DELETE /exams/:id`, `POST /exams/:id/assign`, `GET /exams/:id/attempts`
- **Student Live Exam**: `GET /student/exams`, `POST /attempts/start`, `GET /attempts/:attemptId`, `PUT /attempts/:attemptId/answer`, `POST /attempts/:attemptId/submit`, `POST /attempts/:attemptId/activity`
- **Results & Analytics (PostgreSQL)**: `GET /analytics/overview`, `GET /analytics/student`, `GET /analytics/languages`, `GET /analytics/topics`, `GET /analytics/batches`, `GET /analytics/leaderboard`, `POST /analytics/sync`
- **Certificates**: `GET /certificates/my`, `GET /certificates/verify/:verificationId`, `GET /certificates/:id/download` (delegates to PHP)
- **Notifications**: `GET /notifications`, `PUT /notifications/:id/read`, `PUT /notifications/read-all`
- **Reports (via PHP)**: `GET /reports/export?type=...&format=csv|html`

## 3. PHP 8.5 Backend Module (`/api/*`)
- `GET /api/health.php` — MySQL & PostgreSQL PDO health check
- `POST /api/questions/import.php` — Validates & bulk-inserts CSV questions into MySQL
- `GET /api/questions/export.php` — Exports MySQL questions to CSV/Excel
- `POST /api/students/import.php` — Bulk-imports student accounts into MySQL
- `GET /api/reports/generate.php` — Queries MySQL + PostgreSQL to generate CSV/Excel or printable PDF-ready HTML reports
- `GET /api/certificates/render.php` — Renders verifiable printable/PDF certificate HTML from MySQL
- `POST /api/admin/sync-analytics.php` — Reconciles pending MySQL `analytics_sync_outbox` records into PostgreSQL
