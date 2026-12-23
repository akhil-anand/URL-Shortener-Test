export function initializeUrls(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS urls (
      id INTEGER PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      destination TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS daily_clicks (
      url_id INTEGER NOT NULL REFERENCES urls(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      clicks INTEGER NOT NULL DEFAULT 1,
      last_click TEXT NOT NULL,
      PRIMARY KEY (url_id, day)
    ) WITHOUT ROWID;
  `)
}
