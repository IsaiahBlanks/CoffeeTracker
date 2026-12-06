# Coffee Tracker

Log AeroPress, espresso, pour-over, and French press brews and review them in Brew History. Name each coffee or bag, then record brew time, coffee weight, water input or espresso yield, grind setting, and optional results and tasting notes. Open a bag from Brew History to compare attempts or choose **Brew again** to start with its latest recipe. Express saves brews in a local SQLite file.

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

After building the client, you can run just `npm --prefix server start` and open [http://localhost:5000](http://localhost:5000) to use the built app.
