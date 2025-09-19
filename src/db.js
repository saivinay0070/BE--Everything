const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function initDb(databasePath) {
  const dbPath = path.resolve(databasePath);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      id   TEXT PRIMARY KEY,
      path TEXT NOT NULL,
      text TEXT NOT NULL,
      meta TEXT
    );
    CREATE TABLE IF NOT EXISTS vectors (
      id  TEXT PRIMARY KEY,
      dim INTEGER NOT NULL,
      vec BLOB NOT NULL
    );
  `);

  return {
    db,
    upsertDoc: db.prepare(`
      INSERT INTO documents(id, path, text, meta)
      VALUES (@id, @path, @text, @meta)
      ON CONFLICT(id) DO UPDATE SET text=excluded.text, meta=excluded.meta, path=excluded.path;
    `),
    upsertVec: db.prepare(`
      INSERT INTO vectors(id, dim, vec)
      VALUES (@id, @dim, @vec)
      ON CONFLICT(id) DO UPDATE SET dim=excluded.dim, vec=excluded.vec;
    `),
    loadAll: db.prepare(`
      SELECT vectors.id, vectors.vec, documents.path, documents.text
      FROM vectors JOIN documents ON documents.id = vectors.id
    `),
  };
}

module.exports = { initDb };
