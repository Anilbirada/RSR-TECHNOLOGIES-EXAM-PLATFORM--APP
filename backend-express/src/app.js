const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const { checkDatabases } = require('./config/db');
const { callPhpEndpoint } = require('./services/phpBridgeService');
const apiRoutes = require('./routes/apiRoutes');

const app = express();

app.use(helmet());
app.use(cors({
  origin: env.corsOrigin === '*' ? true : [env.corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true,
}));

app.use(express.json({ limit: '5mb' }));
app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 3000,
  standardHeaders: true,
  legacyHeaders: false,
}));

app.get('/api/v1/health', async (req, res) => {
  try {
    const dbStatus = await checkDatabases();
    let phpStatus = false;
    try {
      const phpRes = await callPhpEndpoint('/api/health.php');
      phpStatus = Boolean(phpRes.data?.ok);
    } catch {
      phpStatus = false;
    }
    return res.json({
      ok: dbStatus.mysql && dbStatus.postgresql,
      service: 'rsr-tech-exam-express',
      databases: dbStatus,
      php_bridge: phpStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.use('/api/v1', apiRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use((err, req, res, next) => {
  console.error('Unhandled API Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
