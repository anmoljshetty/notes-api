const { Pool } = require('pg');

// A pool reuses database connections across requests instead of opening a new one each time.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

module.exports = pool;
