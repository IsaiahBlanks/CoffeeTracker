const { mkdirSync } = require('node:fs');
const { dirname } = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function openDatabase(filePath) {
    mkdirSync(dirname(filePath), { recursive: true });
    const database = new DatabaseSync(filePath);
    database.exec(`
        PRAGMA busy_timeout = 5000;
        CREATE TABLE IF NOT EXISTS brews (
            id INTEGER PRIMARY KEY,
            coffee_grams REAL NOT NULL CHECK (coffee_grams > 0),
            water_grams REAL NOT NULL CHECK (water_grams > 0),
            grind_setting TEXT NOT NULL,
            tasting_note TEXT,
            logged_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) STRICT;
    `);
    return database;
}

module.exports = { openDatabase };
