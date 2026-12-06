const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { test } = require('node:test');
const { openDatabase } = require('./brews');
const { createApp } = require('./index');

test('saves and lists all supported brew methods and rejects invalid entries', async () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'coffee-tracker-test-'));
    const dbPath = path.join(directory, 'brews.sqlite');
    const database = openDatabase(dbPath);
    const server = createApp(database).listen(0, '127.0.0.1');

    try {
        await once(server, 'listening');
        const url = `http://127.0.0.1:${server.address().port}/api/brews`;
        const validBrew = { coffeeGrams: 18.5, waterGrams: 210, grindSetting: '32 clicks' };
        const options = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
        };
        const empty = await fetch(url);
        assert.equal(empty.status, 200);
        assert.deepEqual(await empty.json(), { brews: [] });

        const post = (brew) => fetch(url, { ...options, body: JSON.stringify(brew) });
        const ids = [];
        const espresso = { method: 'espresso', coffeeGrams: 18, yieldGrams: 36, grindSetting: '5' };
        for (const brew of [validBrew, { ...validBrew, method: 'pour-over' },
            { ...validBrew, method: 'french-press' }, espresso]) {
            const created = await post(brew);
            assert.equal(created.status, 201);
            ids.push((await created.json()).id);
        }

        const invalidBrews = [
            [{ ...validBrew, coffeeGrams: 0 }, /Coffee.*greater than 0 g/],
            [{ ...validBrew, waterGrams: -1 }, /Water.*greater than 0 g/],
            [{ ...validBrew, waterGrams: '210' }, /Water.*greater than 0 g/],
            [{ ...validBrew, method: 'drip' }, /supported brew method/],
            [{ ...validBrew, method: 'espresso' }, /Beverage yield.*greater than 0 g/],
            [{ ...espresso, yieldGrams: 0 }, /Beverage yield.*greater than 0 g/],
        ];
        for (const [brew, message] of invalidBrews) {
            const rejected = await post(brew);
            assert.equal(rejected.status, 400);
            assert.match((await rejected.json()).error, message);
        }

        const history = await fetch(url);
        assert.equal(history.status, 200);
        const { brews } = await history.json();
        assert.deepEqual(brews.map((brew) => brew.id), ids.toReversed());
        assert.deepEqual(brews.map((brew) => brew.method), ['espresso', 'french-press', 'pour-over', 'aeropress']);
        assert.equal(brews[0].waterGrams, null);
        assert.equal(brews[0].yieldGrams, 36);
        assert.equal(brews[3].waterGrams, 210);
        assert.equal(brews[3].yieldGrams, null);
        assert.match(brews[0].loggedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);

        const reopened = openDatabase(dbPath);
        try {
            const row = reopened.prepare('SELECT method, yield_grams FROM brews WHERE id = ?').get(ids[3]);
            assert.deepEqual({ ...row }, { method: 'espresso', yield_grams: 36 });
        } finally {
            reopened.close();
        }
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        database.close();
        rmSync(directory, { recursive: true, force: true });
    }
});

test('migrates older AeroPress rows once without changing saved data', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'coffee-tracker-legacy-'));
    const dbPath = path.join(directory, 'brews.sqlite');
    try {
        const legacy = new DatabaseSync(dbPath);
        try {
            legacy.exec(`
                CREATE TABLE brews (
                    id INTEGER PRIMARY KEY,
                    coffee_grams REAL NOT NULL CHECK (coffee_grams > 0),
                    water_grams REAL NOT NULL CHECK (water_grams > 0),
                    grind_setting TEXT NOT NULL,
                    tasting_note TEXT,
                    logged_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                ) STRICT;
                INSERT INTO brews VALUES (7, 18.5, 210, '32 clicks', 'Citrus', '2026-12-05 18:01:00');
            `);
        } finally {
            legacy.close();
        }

        for (let startup = 0; startup < 2; startup++) {
            const upgraded = openDatabase(dbPath);
            try {
                const rows = upgraded.prepare('SELECT * FROM brews').all();
                assert.deepEqual(rows.map((row) => ({ ...row })), [{
                    id: 7,
                    method: 'aeropress',
                    coffee_grams: 18.5,
                    water_grams: 210,
                    yield_grams: null,
                    grind_setting: '32 clicks',
                    tasting_note: 'Citrus',
                    logged_at: '2026-12-05 18:01:00',
                }]);
            } finally {
                upgraded.close();
            }
        }
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
});
