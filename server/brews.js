const { mkdirSync } = require('node:fs');
const { dirname } = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function openDatabase(filePath) {
    mkdirSync(dirname(filePath), { recursive: true });
    const database = new DatabaseSync(filePath);

    try {
        database.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; BEGIN IMMEDIATE;');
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
    if (version === 2) return;
    if (version === 0) {
        migrateAeroPressBrews(database);
    } else if (version !== 1) {
        throw new Error(`Unsupported brew database version: ${version}`);
    }

    database.exec(`
        CREATE TABLE coffees (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 120)
        ) STRICT;
        ALTER TABLE brews ADD COLUMN coffee_id INTEGER REFERENCES coffees(id);
        ALTER TABLE brews ADD COLUMN duration_seconds INTEGER CHECK (duration_seconds > 0);
        ALTER TABLE brews ADD COLUMN outcome TEXT CHECK (outcome IN ('needs-adjustment', 'getting-close', 'dialed-in'));
        PRAGMA user_version = 2;
    `);
}

function migrateAeroPressBrews(database) {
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
}

module.exports = { openDatabase };
