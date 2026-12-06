const express = require('express');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { openDatabase } = require('./brews');

const brewMethods = new Set(['aeropress', 'espresso', 'pour-over', 'french-press']);
const brewOutcomes = new Set(['needs-adjustment', 'getting-close', 'dialed-in']);
const clientBuild = path.join(__dirname, '..', 'client', 'build');
const clientIndex = path.join(clientBuild, 'index.html');
const brewQuery = `
    SELECT brews.id, brews.method, coffee_grams AS coffeeGrams, water_grams AS waterGrams, yield_grams AS yieldGrams,
           grind_setting AS grindSetting, tasting_note AS tastingNote, coffee_id AS coffeeId, coffees.name AS coffeeName,
           duration_seconds AS durationSeconds, outcome, strftime('%Y-%m-%dT%H:%M:%SZ', logged_at) AS loggedAt
    FROM brews
    LEFT JOIN coffees ON brews.coffee_id = coffees.id
`;
const newestFirst = 'ORDER BY logged_at DESC, brews.id DESC';

function findById(statement, value) {
    const id = Number(value);
    if (/^[1-9]\d*$/.test(value) && Number.isSafeInteger(id)) {
        return statement.get(id);
    }
}

function createApp(database) {
    const app = express();
    const insertBrew = database.prepare(`
        INSERT INTO brews (method, coffee_grams, water_grams, yield_grams, grind_setting, tasting_note,
                           coffee_id, duration_seconds, outcome)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const listBrews = database.prepare(`${brewQuery} ${newestFirst}`);
    const listCoffeeBrews = database.prepare(`${brewQuery} WHERE brews.coffee_id = ? ${newestFirst}`);
    const getBrew = database.prepare(`${brewQuery} WHERE brews.id = ?`);
    const listCoffees = database.prepare('SELECT id, name FROM coffees ORDER BY name, id');
    const getCoffee = database.prepare('SELECT id, name FROM coffees WHERE id = ?');
    const findCoffeeByName = database.prepare('SELECT id, name FROM coffees WHERE name = ?');
    const insertCoffee = database.prepare('INSERT INTO coffees (name) VALUES (?) ON CONFLICT(name) DO NOTHING');

    app.get('/test', (req, res) => {
        res.send('<h2>welcome to the test page</h2>');
    });
    app.get('/api', (req, res) => {
        res.json({ users: ['noaaisaiah', 'bob', 'alice', 'tom'] });
    });

    app.get('/api/brews', (req, res) => {
        res.set('Cache-Control', 'no-store').json({ brews: listBrews.all() });
    });

    app.get('/api/brews/:id', (req, res) => {
        const brew = findById(getBrew, req.params.id);
        if (!brew) return res.status(404).json({ error: 'Brew not found.' });
        return res.set('Cache-Control', 'no-store').json({ brew });
    });

    app.get('/api/coffees', (req, res) => {
        res.set('Cache-Control', 'no-store').json({ coffees: listCoffees.all() });
    });

    app.get('/api/coffees/:id', (req, res) => {
        const coffee = findById(getCoffee, req.params.id);
        if (!coffee) return res.status(404).json({ error: 'Coffee not found.' });
        return res.set('Cache-Control', 'no-store').json({ coffee, brews: listCoffeeBrews.all(coffee.id) });
    });

    app.post('/api/brews', express.json({ limit: '16kb' }), (req, res) => {
        const {
            method = 'aeropress', coffeeGrams, waterGrams, yieldGrams, grindSetting, tastingNote,
            coffeeId, coffeeName, durationSeconds, outcome,
        } = req.body ?? {};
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

        if (coffeeId != null && (!Number.isSafeInteger(coffeeId) || coffeeId <= 0 || coffeeName != null)) {
            return res.status(400).json({ error: 'Choose a saved coffee or enter a new coffee name.' });
        }
        const name = typeof coffeeName === 'string' ? coffeeName.trim() : '';
        if (coffeeName != null && (!name || name.length > 120)) {
            return res.status(400).json({ error: 'Enter a coffee name of 1 to 120 characters.' });
        }
        if (durationSeconds != null && (!Number.isSafeInteger(durationSeconds) || durationSeconds <= 0)) {
            return res.status(400).json({ error: 'Enter a brew time greater than zero in whole seconds.' });
        }
        if (outcome != null && !brewOutcomes.has(outcome)) {
            return res.status(400).json({ error: 'Choose a supported brew result.' });
        }

        try {
            let coffee = coffeeId == null ? null : getCoffee.get(coffeeId);
            if (coffeeId != null && !coffee) {
                return res.status(400).json({ error: 'That coffee could not be found. Choose a saved coffee.' });
            }

            database.exec('BEGIN IMMEDIATE;');
            if (name) {
                insertCoffee.run(name);
                coffee = findCoffeeByName.get(name);
            }
            const result = insertBrew.run(
                method, coffeeGrams, isEspresso ? null : waterGrams, isEspresso ? yieldGrams : null,
                grind, note.trim() || null, coffee?.id ?? null, durationSeconds ?? null, outcome ?? null
            );
            database.exec('COMMIT;');
            return res.status(201).json({ id: result.lastInsertRowid, ...(coffee && { coffee }) });
        } catch (error) {
            if (database.isTransaction) database.exec('ROLLBACK;');
            console.error('Could not save brew:', error);
            return res.status(500).json({ error: 'Could not save your brew. Please try again.' });
        }
    });

    if (existsSync(clientIndex)) {
        app.use(express.static(clientBuild));
        app.get(['/brews', '/brews/new', /^\/coffees\/[1-9]\d*\/?$/], (req, res) => {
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
