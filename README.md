# RSR TECH EXAM – Intelligent Programming Assessment Platform

Enterprise-grade, full-stack Online Programming Examination & Assessment Platform built with **HTML5, CSS3, JavaScript, React.js, Express.js, PHP 8.5, MySQL 8.0, PostgreSQL 18, Cloud Deployment, and GitHub CI/CD**.

## Live Cloud Deployment (Render)
- **Live Web Application**: https://rsr-tech-exam-web.onrender.com
- **Student & Faculty Login**: https://rsr-tech-exam-web.onrender.com/login
- **Public Certificate Verification**: https://rsr-tech-exam-web.onrender.com/verify-certificate
- **Express.js API Health**: https://rsr-tech-exam-api.onrender.com/api/v1/health
- **PHP 8.4 Reporting Service**: https://rsr-tech-exam-php.onrender.com/api/health.php

## Mandatory Technology Stack
- **Frontend**: HTML5, CSS3 (Custom Enterprise Design System), JavaScript (ES6+), React.js (Vite)
- **Primary API & Auth**: Express.js (JWT, RBAC, Exam Engine, Server Timer, Scoring, Audit Logs)
- **Admin, Import & Reporting Module**: PHP 8.5 (`pdo_mysql`, `pdo_pgsql`, CSV/Excel Question & Student Import/Export, Printable PDF/HTML Reports & Certificates)
- **Transactional Database**: MySQL 8.0 (`rsr_tech_exam`)
- **Analytics & Reporting Database**: PostgreSQL (`rsr_tech_analytics`)
- **Deployment & CI/CD**: Docker Compose + GitHub Actions

## Demo Accounts (Password: `Password@123`)
| Role | Email |
|---|---|
| Super Admin | `superadmin@rsrtech.com` |
| Institution Admin | `admin@rsrtech.com` |
| Mentor | `mentor@rsrtech.com` |
| Student | `student@rsrtech.com` |

## Quick Local Setup
1. Apply MySQL schema & seed categories: `database/mysql/schema.sql` and `database/seeds/01_categories_topics_templates.sql`
2. Apply PostgreSQL schema: `database/postgresql/schema.sql`
3. Start PHP 8.5 service: `php -c backend-php/php.ini -S 127.0.0.1:8000 -t backend-php`
4. Install & seed Express API: `cd backend-express && npm install && npm run seed && npm start`
5. Install & run React Frontend: `cd frontend && npm install && npm run dev`

## Documentation
- [System Architecture](documentation/architecture.md)
- [Database Design](documentation/database-design.md)
- [API & RBAC Matrix](documentation/api-documentation.md)
- [Security Guide](documentation/security-guide.md)
- [Deployment Guide](documentation/deployment-guide.md)
