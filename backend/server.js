require('dotenv').config();
const app = require('./app');
const db = require('./database');
const { ensureStoreSchema } = require('./utils/ensureSchema');

ensureStoreSchema({ seedCatalog: true })
  .then(() => console.log('Store schema verified'))
  .catch(err => console.error('Schema check skipped:', err.code || err.message));

const port = process.env.PORT || 5000;
const server = app.listen(port, () => console.log(`API running on port ${port}`));

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    db.end().catch(() => {}).finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
