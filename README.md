# Fortune Foundry

A playable, single-player idle capital game. Build a business empire, collect rent, trade fictional stocks, and turn each successful run into permanent prestige and dynasty bonuses.

## Play

Double-click **Start Fortune Foundry.cmd**. The launcher starts the local server and opens the game in your browser. Keep its console window open while playing; press **Ctrl+C** there when you are finished.

Or open a terminal in this directory and run:

```powershell
npm start
```

Then visit **http://127.0.0.1:4173**. Node.js 20 or newer is required; there are no packages to install, build steps, accounts, or API keys.

If the port is occupied, run `npm start -- --port 4174` and open the address printed by the server. The `PORT` environment variable also sets the port. The server listens only on this computer.

## Build your fortune

- **Make deals** for immediate cash, at most once per second. Deal rewards start at $25 and grow with deal upgrades and permanent bonuses. Reinvest them to increase passive income.
- **Businesses** generate steady cash. Each level adds 25% output. Upgrade prices scale with the number of locations, and newly opened locations include the cost of their inherited upgrades.
- **Property** adds rental income and diversifies your empire.
- **Stocks** move with a simulated market. Buying starts a five-tick rally in that stock, followed by a two-tick pullback to its purchase price, then normal movement. Each tick lasts five seconds; buying again during a cycle does not extend it. Select a company, choose a quantity, and buy or sell shares. Prices can fall as well as rise.
- **Prestige** resets a run in exchange for permanent income bonuses. Earn 1–5 points at $1M, $3M, $7M, $15M, and $31M earned during the run; the reward stops at 5 points. The first point adds 20% income, with smaller gains from later points.
- **Dynasty** is the next prestige layer: trade prestige progress for another permanent multiplier. Ascending awards 1, 2, or 3 points at 25, 75, or 175 prestige points accumulated in the current dynasty. The first dynasty point doubles income, with diminishing returns afterward. Dynasty and prestige bonuses multiply together.

All money, companies, assets, and market behavior are fictional game mechanics.

## Saves and offline income

Progress autosaves in this browser's local storage. Returning to the same browser and local address restores the save and credits up to **8 hours** of offline income. Clearing browser site data, switching browser profiles, or changing the local address uses a different save. Use the game's save controls to export a backup before clearing browser data.

Existing saves retain their cash, assets, points, and lifetime statistics after the economy rebalance. Income, prices, and permanent bonuses use the updated formulas. Your next prestige starts a run with the new pacing; there is no forced reset. Even a very large existing fortune awards at most 5 prestige points in one run.

## Development and checks

The app uses plain HTML, CSS, and JavaScript modules. Edit the files and refresh the browser; the local server disables caching.

```powershell
npm test
```

The test command runs the economy engine's tests using Node's built-in test runner.

Run `npm run balance` for reproducible 15-, 30-, and 60-minute pacing simulations. The benchmark reinvests up to twice per second and compares passive play, active deals, and one prestige. It does not trade stocks, so these are reference scenarios rather than limits on every strategy.

- `index.html`, `styles.css`, `app.mjs`: interface and browser behavior
- `engine.mjs`: economy, purchases, market simulation, and progression
- `engine.test.mjs`: economy checks
- `balance-sim.mjs`: repeatable progression benchmark
- `city.svg`: original city illustration
- `server.mjs`: dependency-free local static server

This is a local project. It does not require or create a hosted deployment.
