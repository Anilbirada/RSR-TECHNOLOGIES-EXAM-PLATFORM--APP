const app = require('./app');
const env = require('./config/env');

app.listen(env.port, () => {
  console.log(`RSR TECH EXAM Express API listening on http://127.0.0.1:${env.port}`);
});
