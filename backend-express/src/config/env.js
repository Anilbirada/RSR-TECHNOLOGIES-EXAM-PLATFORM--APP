require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'rsr_tech_exam_dev_jwt_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'rsr_tech_exam',
  },
  pg: {
    host: process.env.PG_HOST || '127.0.0.1',
    port: Number(process.env.PG_PORT || 55432),
    user: process.env.PG_USER || 'postgres',
    password: process.env.PG_PASSWORD || 'postgres',
    database: process.env.PG_DATABASE || 'rsr_tech_analytics',
  },
  php: {
    serviceUrl: process.env.PHP_SERVICE_URL || 'http://127.0.0.1:8000',
    internalToken: process.env.INTERNAL_SERVICE_TOKEN || 'rsr_internal_bridge_token_2026',
    hmacSecret: process.env.INTERNAL_HMAC_SECRET || 'rsr_internal_hmac_secret_2026',
  },
};
