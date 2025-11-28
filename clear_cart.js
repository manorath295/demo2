const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(process.cwd(), 'user_data.db');
const db = new Database(dbPath);

console.log('Clearing cart...');

try {
    const info = db.prepare('DELETE FROM cart').run();
    console.log(`Deleted ${info.changes} items from the cart.`);
} catch (e) {
    console.error('Error clearing cart:', e);
}

console.log('Cart cleared.');
