const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(process.cwd(), 'user_data.db');
const db = new Database(dbPath);

console.log('Running migration...');

try {
    db.exec('ALTER TABLE cart ADD COLUMN name TEXT');
    console.log('Added name column');
} catch (e) {
    console.log('name column might already exist');
}

try {
    db.exec('ALTER TABLE cart ADD COLUMN price REAL');
    console.log('Added price column');
} catch (e) {
    console.log('price column might already exist');
}

try {
    db.exec('ALTER TABLE cart ADD COLUMN image_url TEXT');
    console.log('Added image_url column');
} catch (e) {
    console.log('image_url column might already exist');
}

console.log('Migration complete.');
