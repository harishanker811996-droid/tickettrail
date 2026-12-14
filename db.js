const { DatabaseSync } = require('node:sqlite');

// Open (or create) the database file
const db = new DatabaseSync('tickets.db');

// Create the tickets table if it doesn't exist yet
db.exec(`
  CREATE TABLE IF NOT EXISTS tickets (
    id     INTEGER PRIMARY KEY AUTOINCREMENT,
    title  TEXT    NOT NULL,
    status TEXT    NOT NULL DEFAULT 'open'
  )
`);

module.exports = db;