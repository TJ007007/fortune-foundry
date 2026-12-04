import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, hydrateGame, advance, incomePerSecond, businessIncome, businessCost, buyBusiness, buyProperty, propertyIncome, businessUpgradeCost, upgradeBusiness, buyUpgrade, work, tradeStock, netWorth, prestigeGain, prestige, dynastyGain, ascend, totalMultiplier, OFFLINE_LIMIT, STOCKS } from './engine.mjs';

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

test('a successful purchase starts a cycle only for its purchased stock', () => {
  const game = createGame();
  for (const stock of STOCKS) assert.equal(game.market[stock.id].buyCycle, null);
  const start = game.market.nova.price;
  assert.equal(tradeStock(game, 'nova', 'buy', 1).ok, true);
  assert.deepEqual(game.market.nova.buyCycle, { ticksRemaining: 7, startPrice: start });
  for (const stock of STOCKS.filter(stock => stock.id !== 'nova')) assert.equal(game.market[stock.id].buyCycle, null);
  advance(game, 5, () => 0);
  assert.ok(game.market.nova.price > start, 'the bought stock rises even with bearish randomness');
  for (const stock of STOCKS.filter(stock => stock.id !== 'nova')) {
    assert.ok(game.market[stock.id].price < stock.basePrice, 'other stocks continue their ordinary price movement');
    assert.equal(game.market[stock.id].buyCycle, null);
  }
});

test('purchase cycles give five rises, two geometric pullbacks, then ordinary trading', () => {
  const stock = STOCKS.find(stock => stock.id === 'nova');
  for (const random of [0, .5, 1]) {
    const game = createGame();
    const start = game.market.nova.price;
    tradeStock(game, 'nova', 'buy', 1);
    let previous = start;
    for (let tick = 1; tick <= 5; tick++) {
      advance(game, 5, () => random);
      const market = game.market.nova;
      const expected = previous * (1 + stock.volatility * (.3 + random * .3));
      assert.ok(market.price > previous, `tick ${tick} must rise`);
      assert.ok(Math.abs(market.price - expected) < 1e-9);
      assert.equal(market.previousPrice, previous);
      assert.equal(market.buyCycle.ticksRemaining, 7 - tick);
      previous = market.price;
    }
    advance(game, 5, () => random);
    assert.ok(game.market.nova.price < previous, 'tick six pulls back');
    assert.ok(Math.abs(game.market.nova.price - Math.sqrt(previous * start)) < 1e-9);
    assert.equal(game.market.nova.buyCycle.ticksRemaining, 1);
    previous = game.market.nova.price;
    advance(game, 5, () => random);
    assert.ok(game.market.nova.price < previous, 'tick seven pulls back');
    assert.ok(Math.abs(game.market.nova.price - start) < 1e-9);
    assert.equal(game.market.nova.buyCycle, null);
    advance(game, 5, () => .1);
    assert.ok(Math.abs(game.market.nova.price - start * (1 - .8 * stock.volatility)) < 1e-9, 'the eighth tick uses the normal market formula');
    assert.equal(game.market.nova.buyCycle, null);
  }
});

test('additional buys do not restart or stretch an active cycle and selling does not cancel it', () => {
  const game = createGame();
  tradeStock(game, 'nova', 'buy', 1);
  advance(game, 10, () => .5);
  const cycle = structuredClone(game.market.nova.buyCycle);
  assert.equal(tradeStock(game, 'nova', 'buy', 1).ok, true);
  assert.deepEqual(game.market.nova.buyCycle, cycle);
  assert.equal(tradeStock(game, 'nova', 'sell', 2).ok, true);
  assert.equal(game.holdings.nova.shares, 0);
  assert.deepEqual(game.market.nova.buyCycle, cycle);
  advance(game, 25, () => .5);
  assert.equal(game.market.nova.buyCycle, null, 'the original seven-tick deadline still applies');
  assert.ok(Math.abs(game.market.nova.price - cycle.startPrice) < 1e-9);
  assert.equal(tradeStock(game, 'nova', 'buy', 1).ok, true);
  assert.deepEqual(game.market.nova.buyCycle, { ticksRemaining: 7, startPrice: game.market.nova.price }, 'a later purchase can begin a fresh completed cycle');
});

test('failed trades and sales never trigger purchase cycles', () => {
  const game = createGame();
  const before = structuredClone(game);
  for (const quantity of [0, -1, .5, 1001, NaN, Infinity]) assert.equal(tradeStock(game, 'nova', 'buy', quantity).ok, false);
  assert.equal(tradeStock(game, 'nova', 'buy', 1000).ok, false);
  assert.equal(tradeStock(game, 'nova', 'sell', 1).ok, false);
  assert.deepEqual(game, before);
  game.holdings.nova = { shares: 1, averageCost: game.market.nova.price };
  assert.equal(tradeStock(game, 'nova', 'sell', 1).ok, true);
  assert.equal(game.market.nova.buyCycle, null);
  tradeStock(game, 'nova', 'buy', 1);
  advance(game, 5, () => .5);
  const active = structuredClone(game.market.nova.buyCycle);
  assert.equal(tradeStock(game, 'nova', 'buy', 1000).ok, false);
  assert.deepEqual(game.market.nova.buyCycle, active, 'an unaffordable purchase also leaves an active cycle unchanged');
});

test('an active purchase cycle survives save and reload halfway without restarting', () => {
  const uninterrupted = createGame(1000);
  tradeStock(uninterrupted, 'nova', 'buy', 2);
  advance(uninterrupted, 17.25, () => .7);
  const restored = hydrateGame(JSON.parse(JSON.stringify(uninterrupted)), 2000);
  assert.deepEqual(restored.market.nova.buyCycle, { ticksRemaining: 4, startPrice: 128 });
  assert.equal(restored.tickAccumulator, 2.25);
  advance(uninterrupted, 27.75, () => .7);
  advance(restored, 27.75, () => .7);
  assert.deepEqual(restored, uninterrupted);
  assert.equal(restored.market.nova.buyCycle, null);
});

test('old and malformed save cycles load safely while valid cycles retain their phase', () => {
  const game = createGame(1000);
  delete game.market.nova.buyCycle;
  assert.equal(hydrateGame(game, 2000).market.nova.buyCycle, null);
  for (const cycle of [null, [], 'active', {}, { ticksRemaining: 0, startPrice: 128 }, { ticksRemaining: 8, startPrice: 128 }, { ticksRemaining: 2.5, startPrice: 128 }, { ticksRemaining: '5', startPrice: 128 }, { ticksRemaining: 5, startPrice: 0 }, { ticksRemaining: 5, startPrice: -1 }, { ticksRemaining: 5, startPrice: Infinity }, { ticksRemaining: 5, startPrice: NaN }, { ticksRemaining: 5, startPrice: 1e50 }]) {
    game.market.nova.buyCycle = cycle;
    assert.equal(hydrateGame(game, 2000).market.nova.buyCycle, null, `invalid cycle ${JSON.stringify(cycle)} must not be resumed`);
  }
  for (const remaining of [1, 2, 4, 7]) {
    game.market.nova.buyCycle = { ticksRemaining: remaining, startPrice: 128 };
    assert.deepEqual(hydrateGame(game, 2000).market.nova.buyCycle, game.market.nova.buyCycle);
  }
});

test('whole and fractional frame advancement remain equivalent through an entire cycle', () => {
  const whole = createGame(1000), fractional = createGame(1000);
  const randomSource = () => { let counter = 0; return () => (++counter % 11) / 10; };
  const wholeRng = randomSource(), fractionalRng = randomSource();
  tradeStock(whole, 'nova', 'buy', 5); tradeStock(fractional, 'nova', 'buy', 5);
  tradeStock(whole, 'verdant', 'buy', 2); tradeStock(fractional, 'verdant', 'buy', 2);
  advance(whole, 49.25, wholeRng);
  for (let frame = 0; frame < 197; frame++) advance(fractional, .25, fractionalRng);
  assert.deepEqual(whole.market, fractional.market);
  assert.equal(whole.tickAccumulator, fractional.tickAccumulator);
  assert.equal(whole.market.nova.buyCycle, null);
  assert.equal(whole.market.verdant.buyCycle, null);
  assert.ok(Math.abs(whole.cash - fractional.cash) < 1e-7);
  assert.ok(Math.abs(whole.runEarned - fractional.runEarned) < 1e-7);
});

test('purchase-cycle momentum respects stock price caps', () => {
  const game = createGame();
  const stock = STOCKS.find(stock => stock.id === 'nova');
  const ceiling = stock.basePrice * 5;
  game.market.nova.price = ceiling * .999;
  tradeStock(game, 'nova', 'buy', 1);
  const start = game.market.nova.price;
  for (let tick = 0; tick < 7; tick++) {
    advance(game, 5, () => 1);
    assert.ok(game.market.nova.price <= ceiling);
    assert.ok(game.market.nova.price >= stock.basePrice * .2);
  }
  assert.equal(game.market.nova.buyCycle, null);
  assert.ok(Math.abs(game.market.nova.price - start) < 1e-9);
});
