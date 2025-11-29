import Database from 'better-sqlite3';
import path from 'path';

// Initialize database
const dbPath = path.join(process.cwd(), 'user_data.db');
const db = new Database(dbPath);

console.log('🔧 Running database migration...');

try {
    // Check if conversation_id column exists
    const tableInfo = db.prepare("PRAGMA table_info(messages)").all();
    const hasConversationId = tableInfo.some((col: any) => col.name === 'conversation_id');

    if (!hasConversationId) {
        console.log('Adding conversation_id column to messages table...');
        db.exec(`ALTER TABLE messages ADD COLUMN conversation_id TEXT`);
        console.log('✅ Added conversation_id column');
    } else {
        console.log('✅ conversation_id column already exists');
    }

    // Check if conversations table exists
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='conversations'").all();

    if (tables.length === 0) {
        console.log('Creating conversations table...');
        db.exec(`
      CREATE TABLE conversations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT DEFAULT 'New Chat',
        created_at INTEGER,
        updated_at INTEGER
      )
    `);
        console.log('✅ Created conversations table');
    } else {
        console.log('✅ conversations table already exists');
    }

    console.log('\n✅ Migration complete!');
    console.log('\nCurrent messages table schema:');
    const finalSchema = db.prepare("PRAGMA table_info(messages)").all();
    console.table(finalSchema);

} catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
}

db.close();
