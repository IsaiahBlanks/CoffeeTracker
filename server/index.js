const express = require('express');
const path = require('node:path');
const { openDatabase } = require('./brews');

function createApp(database) {
    const app = express();
    const insertBrew = database.prepare(`
        INSERT INTO brews (coffee_grams, water_grams, grind_setting, tasting_note)
        VALUES (?, ?, ?, ?)
    `);

    app.get('/', (req, res) => {
        res.send('<h2>HELLLO from the express world!!!</h2>');
    });
    app.get('/test', (req, res) => {
        res.send('<h2>welcome to the test page</h2>');
    });
    app.get('/api', (req, res) => {
        res.json({ users: ['noaaisaiah', 'bob', 'alice', 'tom'] });
    });

    app.post('/api/brews', express.json({ limit: '16kb' }), (req, res) => {
        const { coffeeGrams, waterGrams, grindSetting, tastingNote } = req.body ?? {};
        if (!Number.isFinite(coffeeGrams) || coffeeGrams <= 0 ||
            !Number.isFinite(waterGrams) || waterGrams <= 0) {
            return res.status(400).json({ error: 'Coffee and water must be amounts greater than 0 g.' });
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
            const result = insertBrew.run(coffeeGrams, waterGrams, grind, note.trim() || null);
            return res.status(201).json({ id: result.lastInsertRowid });
        } catch (error) {
            console.error('Could not save brew:', error);
            return res.status(500).json({ error: 'Could not save your brew. Please try again.' });
        }
    });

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
