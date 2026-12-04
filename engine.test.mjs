import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, hydrateGame, advance, incomePerSecond, businessIncome, businessCost, buyBusiness, buyProperty, propertyIncome, businessUpgradeCost, upgradeBusiness, buyUpgrade, work, tradeStock, netWorth, prestigeGain, prestige, dynastyGain, ascend, totalMultiplier, OFFLINE_LIMIT } from './engine.mjs';

test('a new founder earns passive income immediately and can make active deals', () => {
  const game = createGame(1000);
  assert.equal(game.cash, 2500);
  assert.equal(incomePerSecond(game), 4);
  assert.equal(advance(game, 10, () => .5).earned, 40);
  assert.equal(game.cash, 2540);
  assert.equal(game.elapsed, 10);
  assert.equal(game.marketTicks, 2);
  assert.equal(work(game).amount, 25);
  assert.equal(game.totalClicks, 1);
  assert.equal(game.runEarned, 65);
});

test('bulk purchases equal sequential pricing and upgrades double all units', () => {
  const bulk = createGame(), sequential = createGame();
  bulk.cash = sequential.cash = 1e6;
  const cost = businessCost(bulk, 'coffee', 10);
  assert.equal(buyBusiness(bulk, 'coffee', 10).ok, true);
  for (let i = 0; i < 10; i++) buyBusiness(sequential, 'coffee');
  assert.ok(Math.abs(bulk.cash - sequential.cash) < 1e-6);
  assert.ok(Math.abs(1e6 - bulk.cash - cost) < 1e-6);
  const before = businessIncome(bulk, 'coffee'), upgradeCost = businessUpgradeCost(bulk, 'coffee');
  const cash = bulk.cash;
  assert.equal(upgradeBusiness(bulk, 'coffee').ok, true);
  assert.equal(businessIncome(bulk, 'coffee'), before * 2);
  assert.equal(bulk.cash, cash - upgradeCost);
});

test('invalid and unaffordable investments never change state', () => {
  const game = createGame();
  const before = structuredClone(game);
  for (const quantity of [0, -1, .5, NaN, Infinity, '1', 1001]) assert.equal(buyBusiness(game, 'coffee', quantity).ok, false);
  assert.equal(buyBusiness(game, 'missing').ok, false);
  assert.equal(buyBusiness(game, 'space').ok, false);
  assert.equal(buyProperty(game, 'tower').ok, false);
  assert.equal(upgradeBusiness(game, 'space').ok, false);
  assert.deepEqual(game, before);
});

test('property and category upgrades increase the correct income', () => {
  const game = createGame(); game.cash = 1e7;
  assert.equal(buyProperty(game, 'townhouse').ok, true);
  assert.equal(propertyIncome(game, 'townhouse'), 90);
  assert.equal(buyUpgrade(game, 'renovation').ok, true);
  assert.equal(propertyIncome(game, 'townhouse'), 135);
  assert.equal(businessIncome(game, 'coffee'), 4);
  const cash = game.cash;
  assert.equal(buyUpgrade(game, 'renovation').ok, false);
  assert.equal(game.cash, cash);
  buyUpgrade(game, 'automation');
  assert.equal(businessIncome(game, 'coffee'), 6);
});

test('stock trading preserves capital, calculates average basis, and counts only gains', () => {
  const game = createGame();
  const worth = netWorth(game);
  assert.equal(tradeStock(game, 'nova', 'buy', 10).ok, true);
  assert.equal(game.holdings.nova.averageCost, 128);
  assert.equal(netWorth(game), worth);
  game.market.nova.price = 160;
  assert.equal(tradeStock(game, 'nova', 'buy', 5).ok, true);
  assert.equal(game.holdings.nova.shares, 15);
  assert.ok(Math.abs(game.holdings.nova.averageCost - 138.66666666666666) < 1e-9);
  assert.equal(tradeStock(game, 'nova', 'sell', 15).ok, true);
  assert.ok(Math.abs(game.cash - 2820) < 1e-9);
  assert.ok(Math.abs(game.runEarned - 320) < 1e-9);
  assert.equal(game.holdings.nova.averageCost, 0);
  const before = structuredClone(game);
  for (const q of [-2, 0, .5, Infinity, NaN, 1001]) assert.equal(tradeStock(game, 'nova', 'buy', q).ok, false);
  assert.equal(tradeStock(game, 'nova', 'sell', 1).ok, false);
  assert.equal(tradeStock(game, 'nova', 'gift', 1).ok, false);
  assert.deepEqual(game, before);
});

test('market ticks and dividends behave identically across frame sizes', () => {
  const a = createGame(), b = createGame();
  tradeStock(a, 'nova', 'buy', 5); tradeStock(b, 'nova', 'buy', 5);
  advance(a, 17.25, () => .7);
  for (let i = 0; i < 69; i++) advance(b, .25, () => .7);
  assert.ok(Math.abs(a.cash - b.cash) < 1e-7);
  assert.equal(a.market.nova.price, b.market.nova.price);
  assert.equal(a.tickAccumulator, b.tickAccumulator);
  assert.equal(a.marketTicks, 3);
  assert.ok(a.cash > 2500 - 640 + 17.25 * 4);
});

test('offline progress is capped and malformed elapsed time is rejected', () => {
  const game = createGame();
  assert.equal(advance(game, OFFLINE_LIMIT * 10, () => .5).seconds, OFFLINE_LIMIT);
  assert.equal(game.elapsed, OFFLINE_LIMIT);
  assert.equal(game.market.nova.history.length, 40);
  const cash = game.cash;
  for (const seconds of [-1, NaN, Infinity, '99']) assert.equal(advance(game, seconds).earned, 0);
  assert.equal(game.cash, cash);
});

test('prestige resets investments and retains accumulated permanent progress', () => {
  const game = createGame();
  assert.equal(prestige(game).ok, false);
  game.runEarned = game.lifetimeEarned = 4e6; game.cash = 1e6;
  buyBusiness(game, 'store'); buyProperty(game, 'townhouse'); buyUpgrade(game, 'automation');
  assert.equal(prestigeGain(game), 2);
  const lifetime = game.lifetimeEarned;
  assert.equal(prestige(game).gain, 2);
  assert.equal(game.cash, 2500);
  assert.equal(game.runEarned, 0);
  assert.equal(game.lifetimeEarned, lifetime);
  assert.equal(game.businesses.coffee.owned, 1);
  assert.equal(game.businesses.store.owned, 0);
  assert.equal(game.properties.townhouse.owned, 0);
  assert.deepEqual(game.upgrades, []);
  assert.equal(game.prestigePoints, 2);
  assert.equal(game.totalPrestigePoints, 2);
  assert.equal(incomePerSecond(game), 6);
});

test('dynasty ascension resets legacy but preserves dynasty and lifetime totals', () => {
  const game = createGame();
  assert.equal(ascend(game).ok, false);
  game.prestigePoints = game.totalPrestigePoints = 100;
  game.lifetimeEarned = 1e9;
  assert.equal(dynastyGain(game), 2);
  assert.equal(ascend(game).gain, 2);
  assert.equal(game.dynastyPoints, 2);
  assert.equal(game.prestigePoints, 0);
  assert.equal(game.totalPrestigePoints, 0);
  assert.equal(game.lifetimeEarned, 1e9);
  assert.equal(totalMultiplier(game), 3);
  assert.equal(incomePerSecond(game), 12);
  assert.equal(dynastyGain(game), 0);
});

test('save hydration validates malformed nested data and preserves valid progress', () => {
  const game = createGame(1000);
  buyBusiness(game, 'coffee'); advance(game, 2, () => .5);
  const restored = hydrateGame(JSON.parse(JSON.stringify(game)), 2000);
  assert.deepEqual(restored, game);
  const bad = hydrateGame({ cash: -1, runEarned: Infinity, lifetimeEarned: '999', businesses: { coffee: { owned: -2, level: NaN }, store: null }, properties: [], market: { nova: { price: Infinity, history: [null, -1, '4', 1e50] } }, holdings: { nova: { shares: -2, averageCost: NaN } }, upgrades: ['hustle', 'hustle', '<script>'], events: [null, { text: 'ok' }], lastSaved: 1e20 }, 2000);
  assert.equal(bad.cash, 0);
  assert.equal(bad.runEarned, 0);
  assert.equal(bad.businesses.coffee.owned, 0);
  assert.equal(bad.businesses.coffee.level, 1);
  assert.equal(bad.market.nova.price, 128);
  assert.equal(bad.holdings.nova.shares, 0);
  assert.deepEqual(bad.upgrades, ['hustle']);
  assert.equal(bad.lastSaved, 2000);
  assert.equal(bad.events.length, 1);
  assert.equal(hydrateGame(null, 2000).cash, 2500);
  assert.ok(Number.isFinite(incomePerSecond(bad)));
});
