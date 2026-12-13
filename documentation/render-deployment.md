# Deploying RSR TECH EXAM on Render

This repository includes a complete [render.yaml](file:///e:/rsr%20tech%20exam/render.yaml) Blueprint that provisions:
1. **`rsr-tech-analytics-pg`** — Render Managed PostgreSQL database
2. **`rsr-tech-exam-php`** — PHP 8.4 Docker Web Service (`pdo_mysql` + `pdo_pgsql`)
3. **`rsr-tech-exam-api`** — Express.js Node Web Service
4. **`rsr-tech-exam-web`** — React (Vite) Static Site with SPA rewrite (`/* -> /index.html`)

## Step 1: Provision a Managed MySQL 8.0 Database
Render natively hosts PostgreSQL, so connect a managed MySQL 8.0 instance (e.g., **Aiven**, **TiDB Cloud**, **Railway**, or **AWS RDS**) and import:
1. `database/mysql/schema.sql`
2. `database/mysql/02_excel_import_migration.sql`
3. `database/mysql/03_controlled_exam_migration.sql`
4. `database/seeds/01_categories_topics_templates.sql`

Also import `database/postgresql/schema.sql` into Render's `rsr-tech-analytics-pg` database.

## Step 2: Deploy via Render Blueprint
1. Open https://dashboard.render.com → **New** → **Blueprint**.
2. Connect GitHub repository **`Anilbirada/RSR-TECHNOLOGIES-EXAM-PLATFORM--APP`** (`main` branch).
3. Enter the prompted environment variables for both `rsr-tech-exam-api` and `rsr-tech-exam-php`:
   - `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE` (`rsr_tech_exam`), `MYSQL_USER`, `MYSQL_PASSWORD`
   - `INTERNAL_SERVICE_TOKEN` and `INTERNAL_HMAC_SECRET` (use the exact same random strings on both services!)
4. Click **Apply** to build and deploy all services.

## Step 3: Seed Production Data (Once)
In Render Dashboard → `rsr-tech-exam-api` → **Shell**, run:
```bash
npm run seed
node ../database/seeds/import_official_workbook.js
node ../database/seeds/import_dsatm_roster_and_master_exam.js
```
Then verify health at `https://rsr-tech-exam-api.onrender.com/api/v1/health`.
