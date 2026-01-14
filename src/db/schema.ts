import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { CONFIG } from '../config.js';

const DB_PATH = CONFIG.DB_PATH;
const DATA_DIR = path.dirname(DB_PATH);

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (error) {
    console.error(`Failed to create data directory at ${DATA_DIR}:`, error);
  }
}

export function initializeDatabase(): Database.Database {
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  const schema = `
    CREATE TABLE IF NOT EXISTS responses (
      id TEXT PRIMARY KEY,
      response TEXT NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('groq', 'google')),
      tags TEXT NOT NULL,
      topic TEXT NOT NULL,
      quality_rating INTEGER NOT NULL CHECK(quality_rating >= 1 AND quality_rating <= 5),
      timestamp INTEGER NOT NULL,
      encrypted INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS chat_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      response_id TEXT,
      user_message TEXT NOT NULL,
      ai_response TEXT NOT NULL,
      model TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (response_id) REFERENCES responses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS embeddings (
      id TEXT PRIMARY KEY,
      response_id TEXT NOT NULL UNIQUE,
      embedding_vector TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (response_id) REFERENCES responses(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_tags ON responses(tags);
    CREATE INDEX IF NOT EXISTS idx_topic ON responses(topic);
    CREATE INDEX IF NOT EXISTS idx_quality ON responses(quality_rating);
    CREATE INDEX IF NOT EXISTS idx_timestamp ON responses(timestamp);
    CREATE INDEX IF NOT EXISTS idx_source ON responses(source);
    CREATE INDEX IF NOT EXISTS idx_chat_response_id ON chat_history(response_id);
  `;

  db.exec(schema);
  return db;
}

export function getDatabase(): Database.Database {
  return initializeDatabase();
}

export function closeDatabase(db: Database.Database): void {
  db.close();
}