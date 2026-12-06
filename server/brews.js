const { mkdirSync } = require('node:fs');
const { dirname } = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function openDatabase(filePath) {
    mkdirSync(dirname(filePath), { recursive: true });
    const database = new DatabaseSync(filePath);

    try {
        database.exec('PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
        migrateBrews(database);
        database.exec('COMMIT;');
        return database;
    } catch (error) {
        database.close();
        throw error;
    }
}

function migrateBrews(database) {
    const { user_version: version } = database.prepare('PRAGMA user_version').get();
    if (version === 1) return;
    if (version !== 0) throw new Error(`Unsupported brew database version: ${version}`);

    const legacyTable = database.prepare(`
        SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'brews'
    `).get();
    if (legacyTable) {
        database.exec('ALTER TABLE brews RENAME TO legacy_brews;');
    }

    database.exec(`
        CREATE TABLE brews (
            id INTEGER PRIMARY KEY,
            method TEXT NOT NULL CHECK (method IN ('aeropress', 'espresso', 'pour-over', 'french-press')),
            coffee_grams REAL NOT NULL CHECK (coffee_grams > 0),
            water_grams REAL,
            yield_grams REAL,
            grind_setting TEXT NOT NULL,
            tasting_note TEXT,
            logged_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CHECK (
                (method = 'espresso' AND yield_grams IS NOT NULL AND yield_grams > 0 AND water_grams IS NULL)
                OR
                (method <> 'espresso' AND water_grams IS NOT NULL AND water_grams > 0 AND yield_grams IS NULL)
            )
        ) STRICT;
    `);

    if (legacyTable) {
        database.exec(`
            INSERT INTO brews (id, method, coffee_grams, water_grams, grind_setting, tasting_note, logged_at)
            SELECT id, 'aeropress', coffee_grams, water_grams, grind_setting, tasting_note, logged_at
            FROM legacy_brews;
            DROP TABLE legacy_brews;
        `);
    }
    database.exec('PRAGMA user_version = 1;');
}

module.exports = { openDatabase };
