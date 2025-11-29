import Database from 'better-sqlite3';
import path from 'path';

// Initialize database
const dbPath = path.join(process.cwd(), 'user_data.db');
const db = new Database(dbPath);

// Enable Write-Ahead Logging for better concurrency
db.pragma('journal_mode = WAL');

// Initialize Schema
const initDb = () => {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT,
      created_at INTEGER DEFAULT (unixepoch())
    )
  `);

  // Sessions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT UNIQUE NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // Conversations table (for chat history)
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT DEFAULT 'New Chat',
      created_at INTEGER DEFAULT (unixepoch()),
      updated_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // Chat History table
  db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      conversation_id TEXT,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL,
      created_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY(user_id) REFERENCES users(id),
      FOREIGN KEY(conversation_id) REFERENCES conversations(id)
    )
  `);

  // Cart table
  db.exec(`
    CREATE TABLE IF NOT EXISTS cart (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      quantity INTEGER DEFAULT 1,
      name TEXT,
      price REAL,
      image_url TEXT,
      added_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // User Interactions table (for ML personalization)
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_interactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      interaction_type TEXT CHECK(interaction_type IN ('click', 'view', 'add_to_cart', 'purchase', 'like')),
      product_embedding TEXT,
      product_name TEXT,
      price REAL,
      created_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // User Embeddings table (cached ML vectors)
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_embeddings (
      user_id TEXT PRIMARY KEY,
      embedding TEXT,
      last_updated INTEGER,
      interaction_count INTEGER DEFAULT 0,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  console.log('✅ SQLite Database Initialized');
};

// Run initialization
initDb();

export default db;
