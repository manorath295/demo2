const db = require('better-sqlite3')('user_data.db');

// Create trip_plans table
db.exec(`
  CREATE TABLE IF NOT EXISTS trip_plans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    destination TEXT NOT NULL,
    duration INTEGER NOT NULL,
    plan TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

console.log('✅ Created trip_plans table');
