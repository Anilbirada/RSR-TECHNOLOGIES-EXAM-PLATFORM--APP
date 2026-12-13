# Security Architecture & Hardening Guide

## Mandatory Controls Implemented
1. **Authentication & Password Hashing**:
   - Passwords hashed with `bcryptjs` (cost factor 12) in Express.js and `PASSWORD_BCRYPT` in PHP. Plain-text passwords are never stored.
   - JWT tokens signed with `HS256` and verified on every protected endpoint via `authenticate`.
2. **Role-Based Access Control (RBAC)**:
   - `authorizeRoles(...)` enforces strict separation between `super_admin`, `institution_admin`, `mentor`, and `student`.
   - Institution Admins are scoped to their own `institution_id`.
3. **Examination Integrity**:
   - Answer keys (`is_correct`, `explanation`) are stripped from `GET /attempts/:attemptId` while `status === 'in_progress'`.
   - Server-enforced `expires_at` countdown: expired attempts are automatically evaluated and locked.
   - Duplicate submissions prevented with InnoDB row-level locking (`SELECT ... FOR UPDATE`).
   - All scoring (including negative marking) runs server-side; browser-submitted marks are never accepted.
4. **Input Validation, SQLi, XSS & Rate Limiting**:
   - Parameterized prepared statements across `mysql2`, `pg`, and PHP PDO (`ATTR_EMULATE_PREPARES => false`).
   - Input sanitization and validation helpers (`sanitizeString`, `isValidEmail`, `requireFields`).
   - `helmet()` security headers, `cors()` origin restrictions, and `express-rate-limit` on auth and API routes.
5. **Internal Service-to-Service Security**:
   - Express.js ↔ PHP communication authenticated via `X-Internal-Service-Token` + `X-Internal-Signature` (HMAC-SHA256 verified with `hash_equals`).
6. **Audit Logging**:
   - Logins, failed logins, registrations, password resets, question imports, exam creation, and submissions are recorded in `audit_logs`.
