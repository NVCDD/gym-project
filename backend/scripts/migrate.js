// Additive, repeat-safe migration runner for IronCore Pro Gear Store.
// Never drops or truncates existing tables or data.
require('dotenv').config();
const db = require('../database');
const { ensureStoreSchema } = require('../utils/ensureSchema');

ensureStoreSchema({ seedCatalog: true })
  .then(() => console.log('Store schema migration complete (all additive checks passed).'))
  .catch(err => {
    console.error('Migration failed:', err.code || err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
