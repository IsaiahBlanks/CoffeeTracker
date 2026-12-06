const express = require('express');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { openDatabase } = require('./brews');

const brewMethods = new Set(['aeropress', 'espresso', 'pour-over', 'french-press']);
const clientBuild = path.join(__dirname, '..', 'client', 'build');
const clientIndex = path.join(clientBuild, 'index.html');

function createApp(database) {
    const app = express();
    const insertBrew = database.prepare(`
        INSERT INTO brews (method, coffee_grams, water_grams, yield_grams, grind_setting, tasting_note)
        VALUES (?, ?, ?, ?, ?, ?)
    `);
    const listBrews = database.prepare(`
        SELECT id, method, coffee_grams AS coffeeGrams, water_grams AS waterGrams, yield_grams AS yieldGrams,
               grind_setting AS grindSetting, tasting_note AS tastingNote,
               strftime('%Y-%m-%dT%H:%M:%SZ', logged_at) AS loggedAt
        FROM brews
        ORDER BY logged_at DESC, id DESC
    `);

    app.get('/test', (req, res) => {
        res.send('<h2>welcome to the test page</h2>');
    });
    app.get('/api', (req, res) => {
        res.json({ users: ['noaaisaiah', 'bob', 'alice', 'tom'] });
    });

    app.get('/api/brews', (req, res) => {
        res.set('Cache-Control', 'no-store').json({ brews: listBrews.all() });
    });

    app.post('/api/brews', express.json({ limit: '16kb' }), (req, res) => {
        const { method = 'aeropress', coffeeGrams, waterGrams, yieldGrams, grindSetting, tastingNote } = req.body ?? {};
        if (!brewMethods.has(method)) {
            return res.status(400).json({ error: 'Choose a supported brew method.' });
        }
        if (!Number.isFinite(coffeeGrams) || coffeeGrams <= 0) {
            return res.status(400).json({ error: 'Coffee must be an amount greater than 0 g.' });
        }
        const isEspresso = method === 'espresso';
        const liquidGrams = isEspresso ? yieldGrams : waterGrams;
        if (!Number.isFinite(liquidGrams) || liquidGrams <= 0) {
            const label = isEspresso ? 'Beverage yield' : 'Water';
            return res.status(400).json({ error: `${label} must be an amount greater than 0 g.` });
        }

        const grind = typeof grindSetting === 'string' ? grindSetting.trim() : '';
        if (!grind || grind.length > 100) {
            return res.status(400).json({ error: 'Enter a grind setting of 1 to 100 characters.' });
        }

        const note = tastingNote ?? '';
        if (typeof note !== 'string' || note.length > 2000) {
            return res.status(400).json({ error: 'Enter a tasting note of up to 2,000 characters.' });
        }

        try {
            const result = insertBrew.run(
                method, coffeeGrams, isEspresso ? null : waterGrams, isEspresso ? yieldGrams : null,
                grind, note.trim() || null
            );
            return res.status(201).json({ id: result.lastInsertRowid });
        } catch (error) {
            console.error('Could not save brew:', error);
            return res.status(500).json({ error: 'Could not save your brew. Please try again.' });
        }
    });

    if (existsSync(clientIndex)) {
        app.use(express.static(clientBuild));
        app.get(['/brews', '/brews/new'], (req, res) => {
            res.sendFile(clientIndex);
        });
    } else {
        app.get('/', (req, res) => {
            res.send('<h2>HELLLO from the express world!!!</h2>');
        });
    }

    return app;
}

if (require.main === module) {
    const dbPath = process.env.BREW_DB_PATH || path.join(__dirname, 'data', 'coffee-tracker.sqlite');
    const app = createApp(openDatabase(dbPath));
    app.listen(5000, '127.0.0.1', () => {
        console.log('Server listening on port 5000');
    });
}

module.exports = { createApp };
