const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { openDatabase } = require('./brews');
const { createApp } = require('./index');

test('saves valid brews to disk and rejects invalid quantities', async () => {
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
        const created = await fetch(url, { ...options, body: JSON.stringify(validBrew) });
        assert.equal(created.status, 201);
        const { id } = await created.json();

        for (const changes of [{ coffeeGrams: 0 }, { waterGrams: -1 }, { waterGrams: '210' }]) {
            const rejected = await fetch(url, {
                ...options,
                body: JSON.stringify({ ...validBrew, ...changes }),
            });
            assert.equal(rejected.status, 400);
            assert.match((await rejected.json()).error, /greater than 0 g/);
        }

        const reopened = openDatabase(dbPath);
        try {
            const rows = reopened.prepare(`
                SELECT id, coffee_grams, water_grams, grind_setting, tasting_note FROM brews
            `).all();
            assert.deepEqual(rows.map((row) => ({ ...row })), [{
                id,
                coffee_grams: 18.5,
                water_grams: 210,
                grind_setting: '32 clicks',
                tasting_note: null,
            }]);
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
