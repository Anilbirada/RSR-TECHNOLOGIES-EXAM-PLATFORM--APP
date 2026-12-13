# Test Execution Report – RSR TECH EXAM

**Execution Date**: 2026-12-13  
**Environment**: Windows, Node.js v26.7.0, Express.js (Port 5000), PHP 8.5.1 (Port 8000), MySQL 8.0.44 (Port 3306), PostgreSQL 18.6 (Port 55432), Vite/React 18 (Port 5173)  

## Summary
- **Total Automated Integration & Security Tests Executed**: 15
- **Passed**: 15
- **Failed**: 0
- **Skipped / Cancelled**: 0
- **Frontend Production Build (`vite build`)**: Passed (0 errors)
- **PHP Syntax Lint (`php -l`)**: Passed (all `.php` files)
- **Blocked (External Infrastructure)**: Live Cloud Hosting Deployment & Live SMTP Email Delivery (not configured in local dev environment)

## Executed Suites
1. `tests/integration/e2e_qa.test.js` (6/6 passed): Health check, SQLi & unauth blocking, 4-role RBAC, PHP CSV import/export, live exam flow & duplicate lock, certificate verification & PHP rendering.
2. `tests/integration/excel_qa_20.test.js` (3/3 passed): `.xlsx` upload & worksheet detection, `Err:520*` Row 27 flagging, duplicate prevention, 8 category exams in Student Portal, answer key protection, server scoring, PHP exports.
3. `tests/integration/homepage_auth_qa.test.js` (3/3 passed): Public portal overview DB query, enhanced 10-field student registration, duplicate email/Student ID rejection, password reset token flow, invalid certificate 404.
4. `tests/integration/production_audit.test.js` (3/3 passed): Cross-institution IDOR regression (DEFECT-001/002/005), boundary scoring (0 answers = 0 marks), endpoint latency & 10-concurrent request benchmark.
