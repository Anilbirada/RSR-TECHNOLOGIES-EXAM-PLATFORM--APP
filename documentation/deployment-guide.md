# Cloud Deployment & Operations Guide

## 1. Architecture Components for Cloud Hosting
- **Frontend (`frontend/`)**: Static Vite/React bundle deployed to Vercel / Cloudflare Pages / Nginx with HTTPS.
- **Express.js API (`backend-express/`)**: Deployed as a Node.js container or Render/Railway/AWS ECS service on port `5000` behind HTTPS load balancer.
- **PHP 8.x Service (`backend-php/`)**: Deployed as a PHP container (Docker `php:8.4-cli-alpine` or PHP-FPM + Nginx) on private internal network port `8000` with `pdo_mysql` and `pdo_pgsql` enabled.
- **MySQL 8.0 (`rsr_tech_exam`)**: Managed cloud MySQL (AWS RDS / PlanetScale / Aiven) with automated daily snapshots.
- **PostgreSQL (`rsr_tech_analytics`)**: Managed cloud PostgreSQL (Neon / Supabase / AWS RDS) for OLAP reporting and aggregations.

## 2. Containerized Deployment (`deployment/docker-compose.yml`)
1. Copy `backend-express/.env.example` to `.env` and supply production secrets (`JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, `INTERNAL_HMAC_SECRET`, DB passwords).
2. Run:
   ```bash
   docker compose -f deployment/docker-compose.yml up -d --build
   ```
3. Run initial seed (once):
   ```bash
   docker compose -f deployment/docker-compose.yml exec express-api node ../database/seeds/seed.js
   ```

## 3. Backup & Recovery Strategy
- **MySQL**: Automated daily `mysqldump --single-transaction --routines rsr_tech_exam` + point-in-time binary logs.
- **PostgreSQL**: Daily `pg_dump -Fc rsr_tech_analytics`; if analytics ever drift, `analytics_sync_outbox` + `/api/v1/analytics/sync` (or PHP `/api/admin/sync-analytics.php`) rebuilds analytics deterministically from MySQL transactional records.
