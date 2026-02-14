const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.sqlite');

db.serialize(() => {
  // Create Users Table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    storage_used INTEGER DEFAULT 0,
    storage_limit INTEGER DEFAULT 1000000000 -- 1GB Limit
  )`);

  // Create Files Table
  db.run(`CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    filename TEXT,
    filepath TEXT,
    size INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Seed a demo user
  db.run(`INSERT OR IGNORE INTO users (email) VALUES ('demo@example.com')`);
});

module.exports = db;
