# Performance Report – RSR TECH EXAM

**Benchmark Source**: `tests/integration/production_audit.test.js` (`PROD AUDIT 3`) against live Express.js + PHP 8.5 + MySQL 8.0 + PostgreSQL 18.

## Observed Endpoint Latencies
| Endpoint | Method | Observed Time |
|---|---|---|
| `/api/v1/health` (MySQL + PG + PHP bridge) | `GET` | **85.47 ms** |
| `/api/v1/public/portal-overview` | `GET` | **6.60 ms** |
| `/api/v1/auth/login` (`bcryptjs` cost 12) | `POST` | **476.42 ms** |
| `/api/v1/analytics/overview` (MySQL + PG) | `GET` | **20.48 ms** |
| 10 Concurrent `/api/v1/public/portal-overview` | `GET x10` | **87.79 ms total** |

## Frontend Build & Media Assets
- **JS Bundle**: `307.24 kB` (`83.73 kB` gzipped)
- **CSS Bundle**: `22.25 kB` (`5.30 kB` gzipped)
- **Technology Showcase Video**: `1.94 MB` (`1920x1080` H.264 `faststart`), Poster: `45.6 KB` WebP, with tab-visibility pause and `prefers-reduced-motion` support.
