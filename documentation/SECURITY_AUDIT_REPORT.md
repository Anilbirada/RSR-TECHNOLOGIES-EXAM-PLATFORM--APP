# Security Audit Report – RSR TECH EXAM

## Controls Verified
1. **Password Security**: `bcryptjs` (cost 12) in Express.js and `PASSWORD_BCRYPT` in PHP; plain-text passwords never stored or returned.
2. **Authentication & Rate Limiting**: JWT (`HS256`) verified on all protected routes; `express-rate-limit` enforced on `/auth/*` (`60` req / 15 min) and global API (`300` req / min).
3. **RBAC & Cross-Institution Isolation**: Verified `403` enforcement for students accessing admin/mentor routes, mentors accessing super-admin routes, cross-institution admin access to exams/analytics/certificates, and unassigned students attempting non-practice exams.
4. **Examination Integrity**: `is_correct` and `explanation` stripped from `GET /attempts/:attemptId` while `status === 'in_progress'`; server-side `expires_at` enforcement; `SELECT ... FOR UPDATE` duplicate submission lock (`409`).
5. **SQLi, XSS & Service Bridge**: Parameterized queries across `mysql2`, `pg`, and PHP PDO (`ATTR_EMULATE_PREPARES => false`); `helmet()` headers; HMAC-SHA256 + `X-Internal-Service-Token` verified with `hash_equals` between Express and PHP.
6. **Secrets Management**: `.env` excluded via `.gitignore`; `backend-express/.env.example` provides template placeholders only.

## Remaining Environment-Specific Hardening
- Configure production `JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, `INTERNAL_HMAC_SECRET`, strict `CORS_ORIGIN`, and HTTPS termination before cloud go-live.
