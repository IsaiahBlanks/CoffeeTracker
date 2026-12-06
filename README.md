# Coffee Tracker

Log AeroPress brews with coffee and water weights, a grind setting, and an optional tasting note. The React app sends brews to the Express server, which saves them in a local SQLite file.

## Set up a fresh clone

Use Node.js 24 LTS and its bundled npm. Node supplies the SQLite driver, and the server creates the database on startup.

```sh
git clone https://github.com/IsaiahBlanks/CoffeeTracker.git
cd CoffeeTracker
npm ci --prefix server
npm ci --prefix client
```

## Start the app

Run each command in its own terminal from the repository root.

```sh
npm --prefix server start
```

```sh
npm --prefix client start
```

Open [http://localhost:3000](http://localhost:3000). The React dev server proxies API requests to Express on port 5000. To log a brew from your phone on the same Wi-Fi network, open port 3000 at your computer's numeric local IP address from the phone.

No environment variables are required. The database defaults to `server/data/coffee-tracker.sqlite`. To store it elsewhere, set `BREW_DB_PATH` in the server terminal before starting the app.

```sh
BREW_DB_PATH="/path/to/coffee-tracker.sqlite" npm --prefix server start
```

Keep the database file to retain your brews across restarts.

## Test and build

```sh
CI=true npm --prefix client test -- --runInBand
npm --prefix server test
npm --prefix client run build
```
