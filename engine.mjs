// Fortune Foundry's deterministic, dependency-free economy. Money is fictional.
export const SAVE_VERSION = 1;
export const PRESTIGE_THRESHOLD = 1_000_000;
export const DYNASTY_THRESHOLD = 25;
export const OFFLINE_LIMIT = 8 * 60 * 60;
export const BUSINESS_UPGRADE_MULTIPLIER = 1.25;
export const DEAL_COOLDOWN = 1;
export const MAX_PRESTIGE_GAIN = 5;
export const MAX_DYNASTY_GAIN = 3;

export const BUSINESSES = [
  { id: 'coffee', name: 'Coffee Cart', description: 'Big dreams. Small-batch coffee.', baseCost: 240, baseIncome: 4, icon: 'coffee', color: '#eebc76' },
  { id: 'store', name: 'Corner Store', description: 'Become the neighborhood favorite.', baseCost: 2500, baseIncome: 32, icon: 'store', color: '#a8c596' },
  { id: 'delivery', name: 'Delivery Fleet', description: 'Keep the city moving.', baseCost: 18000, baseIncome: 180, icon: 'truck', color: '#91b9df' },
  { id: 'factory', name: 'Smart Factory', description: 'Make ambition a production line.', baseCost: 160000, baseIncome: 1400, icon: 'factory', color: '#c1a0d8' },
  { id: 'cloud', name: 'Cloud Network', description: 'Build the infrastructure of tomorrow.', baseCost: 1300000, baseIncome: 9000, icon: 'server', color: '#78c5bb' },
  { id: 'space', name: 'Orbital Ventures', description: 'Your next market is out of this world.', baseCost: 12000000, baseIncome: 72000, icon: 'rocket', color: '#df9a9a' },
];
export const PROPERTIES = [
  { id: 'townhouse', name: 'Garden Townhouse', description: 'A quiet address with dependable rent.', baseCost: 12000, baseIncome: 90, icon: 'home', color: '#afc79a' },
  { id: 'apartments', name: 'City Apartments', description: 'Turn a city block into steady cash flow.', baseCost: 130000, baseIncome: 750, icon: 'building', color: '#a7b9db' },
  { id: 'hotel', name: 'Grand Hotel', description: 'Five-star stays. First-class returns.', baseCost: 1200000, baseIncome: 6500, icon: 'hotel', color: '#d9b780' },
  { id: 'tower', name: 'Foundry Tower', description: 'Put your name on the skyline.', baseCost: 10000000, baseIncome: 48000, icon: 'tower', color: '#a5c9c4' },
];
export const STOCKS = [
  { id: 'nova', symbol: 'NOVA', name: 'Nova Technologies', description: 'Software & artificial intelligence', basePrice: 128, volatility: 0.055, color: '#91adf4' },
  { id: 'verdant', symbol: 'VRDN', name: 'Verdant Energy', description: 'Clean energy & infrastructure', basePrice: 64, volatility: 0.035, color: '#8cbd91' },
  { id: 'atlas', symbol: 'ATLS', name: 'Atlas Industries', description: 'Manufacturing & logistics', basePrice: 92, volatility: 0.025, color: '#e6b474' },
  { id: 'orbit', symbol: 'ORBT', name: 'Orbit Aerospace', description: 'Space exploration & satellites', basePrice: 215, volatility: 0.075, color: '#bd9ede' },
];
export const UPGRADES = [
  { id: 'hustle', name: 'The Art of the Deal', description: 'Earn 3× more from every deal you close.', cost: 1500, type: 'work', multiplier: 3, icon: 'briefcase', color: '#eebc76' },
  { id: 'automation', name: 'Work Smarter', description: 'All businesses produce 50% more income.', cost: 10000, type: 'business', multiplier: 1.5, icon: 'bolt', color: '#a8c596' },
  { id: 'renovation', name: 'Premium Addresses', description: 'All properties generate 50% more rent.', cost: 25000, type: 'property', multiplier: 1.5, icon: 'home', color: '#91b9df' },
  { id: 'network', name: 'Power Network', description: 'Double the value of every active deal.', cost: 50000, type: 'work', multiplier: 2, icon: 'users', color: '#c1a0d8' },
  { id: 'efficiency', name: 'Economies of Scale', description: 'Double income from all your businesses.', cost: 250000, type: 'business', multiplier: 2, icon: 'chart', color: '#78c5bb' },
  { id: 'landlord', name: 'Property Magnate', description: 'Double rental income across your portfolio.', cost: 750000, type: 'property', multiplier: 2, icon: 'tower', color: '#d9b780' },
  { id: 'global', name: 'Global Reach', description: 'Double all income, including stock dividends.', cost: 2500000, type: 'all', multiplier: 2, icon: 'globe', color: '#df9a9a' },
];

const LIMIT = 1e100;
const MAX_UNITS = 1000;
const grow = 1.16;
const goodNumber = (value, fallback = 0, max = LIMIT) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : fallback;
const whole = (value, fallback = 0, max = MAX_UNITS) => Math.floor(goodNumber(value, fallback, max));
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
const quantityValid = quantity => Number.isSafeInteger(quantity) && quantity > 0 && quantity <= MAX_UNITS;
const failure = message => ({ ok: false, message });
const success = message => ({ ok: true, message });
const cap = value => Math.min(LIMIT, Math.max(0, value));
const catalogItem = (catalog, id) => catalog.find(item => item.id === id);

export function createGame(now = Date.now()) {
  const state = {
    version: SAVE_VERSION, cash: 2500, lifetimeEarned: 0, runEarned: 0, totalClicks: 0,
    elapsed: 0, tickAccumulator: 0, marketTicks: 0, dealCooldown: 0, lastSaved: goodNumber(now, Date.now()),
    businesses: Object.fromEntries(BUSINESSES.map(item => [item.id, { owned: item.id === 'coffee' ? 1 : 0, level: 1 }])),
    properties: Object.fromEntries(PROPERTIES.map(item => [item.id, { owned: 0 }])),
    market: Object.fromEntries(STOCKS.map(item => [item.id, { price: item.basePrice, previousPrice: item.basePrice, buyCycle: null, history: Array.from({ length: 30 }, (_, i) => item.basePrice * (1 + Math.sin(i * .65 + item.basePrice) * .025)) }])),
    holdings: Object.fromEntries(STOCKS.map(item => [item.id, { shares: 0, averageCost: 0 }])),
    prestigePoints: 0, totalPrestigePoints: 0, prestigeCount: 0, dynastyPoints: 0, dynastyCount: 0,
    upgrades: [], events: [],
  };
  STOCKS.forEach(stock => { state.market[stock.id].history[29] = stock.basePrice; });
  addEvent(state, 'Your first Coffee Cart is open. An empire starts here.', 'welcome');
  return state;
}

export function hydrateGame(raw, now = Date.now()) {
  const source = record(raw);
  const state = createGame(now);
  for (const field of ['cash', 'lifetimeEarned', 'runEarned', 'elapsed', 'lastSaved']) state[field] = goodNumber(source[field], state[field]);
  for (const field of ['totalClicks', 'marketTicks', 'prestigePoints', 'totalPrestigePoints', 'prestigeCount', 'dynastyPoints', 'dynastyCount']) state[field] = whole(source[field], state[field], 1e12);
  state.totalPrestigePoints = Math.max(state.totalPrestigePoints, state.prestigePoints);
  state.lifetimeEarned = Math.max(state.lifetimeEarned, state.runEarned);
  state.tickAccumulator = goodNumber(source.tickAccumulator, 0, 4.999999);
  state.dealCooldown = goodNumber(source.dealCooldown, 0, DEAL_COOLDOWN);
  state.lastSaved = Math.min(state.lastSaved, goodNumber(now, Date.now()));
  for (const item of BUSINESSES) {
    const saved = record(record(source.businesses)[item.id]);
    state.businesses[item.id] = { owned: whole(saved.owned, state.businesses[item.id].owned), level: Math.max(1, whole(saved.level, 1, 50)) };
  }
  for (const item of PROPERTIES) state.properties[item.id].owned = whole(record(record(source.properties)[item.id]).owned);
  for (const item of STOCKS) {
    const saved = record(record(source.market)[item.id]);
    const clampPrice = value => Math.max(item.basePrice * .2, Math.min(item.basePrice * 5, goodNumber(value, item.basePrice)));
    state.market[item.id] = {
      price: clampPrice(saved.price), previousPrice: clampPrice(saved.previousPrice),
      buyCycle: null,
      history: Array.isArray(saved.history) && saved.history.length ? saved.history.slice(-40).map(clampPrice) : state.market[item.id].history,
    };
    const cycle = record(saved.buyCycle);
    if (Number.isInteger(cycle.ticksRemaining) && cycle.ticksRemaining >= 1 && cycle.ticksRemaining <= 7
      && typeof cycle.startPrice === 'number' && Number.isFinite(cycle.startPrice)
      && cycle.startPrice >= item.basePrice * .2 && cycle.startPrice <= state.market[item.id].price) {
      state.market[item.id].buyCycle = { ticksRemaining: cycle.ticksRemaining, startPrice: cycle.startPrice };
    }
    const holding = record(record(source.holdings)[item.id]);
    state.holdings[item.id] = { shares: whole(holding.shares, 0, 1e12), averageCost: goodNumber(holding.averageCost) };
    if (!state.holdings[item.id].shares) state.holdings[item.id].averageCost = 0;
  }
  state.upgrades = UPGRADES.filter(item => Array.isArray(source.upgrades) && source.upgrades.includes(item.id)).map(item => item.id);
  if (Array.isArray(source.events)) state.events = source.events.slice(0, 30).filter(event => typeof event?.text === 'string').map((event, i) => ({ id: String(event.id ?? i).slice(0, 100), text: event.text.slice(0, 220), type: ['welcome', 'business', 'property', 'stock', 'upgrade', 'prestige', 'dynasty', 'market'].includes(event.type) ? event.type : 'welcome', at: goodNumber(event.at) }));
  return state;
}

function addEvent(state, text, type = 'business') {
  state.events.unshift({ id: `${state.elapsed}-${state.totalClicks}-${state.events.length}-${state.marketTicks}`, text, type, at: state.elapsed });
  state.events = state.events.slice(0, 30);
}

function upgradeMultiplier(state, type) {
  return UPGRADES.filter(item => state.upgrades.includes(item.id) && (item.type === type || item.type === 'all')).reduce((result, item) => result * item.multiplier, 1);
}

// Logarithmic bonuses keep old windfalls and repeated resets from compounding unchecked.
export function totalMultiplier(state) { return (1 + .2 * Math.log2(1 + state.prestigePoints)) * (1 + Math.log2(1 + state.dynastyPoints)); }
export function businessIncome(state, id) {
  const item = catalogItem(BUSINESSES, id), owned = state.businesses[id];
  return item && owned ? cap(item.baseIncome * owned.owned * BUSINESS_UPGRADE_MULTIPLIER ** (owned.level - 1) * totalMultiplier(state) * upgradeMultiplier(state, 'business')) : 0;
}
export function propertyIncome(state, id) {
  const item = catalogItem(PROPERTIES, id);
  return item ? cap(item.baseIncome * state.properties[id].owned * totalMultiplier(state) * upgradeMultiplier(state, 'property')) : 0;
}
export function stockDividendPerSecond(state) {
  return cap(STOCKS.reduce((sum, item) => sum + state.holdings[item.id].shares * state.market[item.id].price * .00015, 0) * totalMultiplier(state) * upgradeMultiplier(state, 'all'));
}
export function incomePerSecond(state) {
  return cap(BUSINESSES.reduce((sum, item) => sum + businessIncome(state, item.id), 0) + PROPERTIES.reduce((sum, item) => sum + propertyIncome(state, item.id), 0) + stockDividendPerSecond(state));
}

function seriesCost(base, start, quantity, ratio = grow) { return cap(base * ratio ** start * (ratio ** quantity - 1) / (ratio - 1)); }
// A new location pays for the upgrades it inherits. Buying before or after an
// upgrade therefore costs the same; cheap single-location upgrades cannot be spread for free.
function inheritedUpgradeCost(item, level) { return item.baseCost * 6 * (2 ** (level - 1) - 1); }
export function businessCost(state, id, quantity = 1) {
  const item = catalogItem(BUSINESSES, id);
  return item && quantityValid(quantity) ? cap(seriesCost(item.baseCost, state.businesses[id].owned, quantity) + quantity * inheritedUpgradeCost(item, state.businesses[id].level)) : Infinity;
}
export function propertyCost(state, id) {
  const item = catalogItem(PROPERTIES, id);
  return item ? cap(item.baseCost * 1.28 ** state.properties[id].owned) : Infinity;
}
export function businessUpgradeCost(state, id) {
  const item = catalogItem(BUSINESSES, id);
  return item ? cap(item.baseCost * 6 * Math.max(1, state.businesses[id].owned) * 2 ** (state.businesses[id].level - 1)) : Infinity;
}
export function netWorth(state) {
  let worth = state.cash;
  for (const item of BUSINESSES) worth += seriesCost(item.baseCost, 0, state.businesses[item.id].owned) + state.businesses[item.id].owned * inheritedUpgradeCost(item, state.businesses[item.id].level);
  for (const item of PROPERTIES) worth += seriesCost(item.baseCost, 0, state.properties[item.id].owned, 1.28);
  for (const item of STOCKS) worth += state.holdings[item.id].shares * state.market[item.id].price;
  return cap(worth);
}

function earn(state, amount) {
  amount = goodNumber(amount);
  state.cash = cap(state.cash + amount);
  state.runEarned = cap(state.runEarned + amount);
  state.lifetimeEarned = cap(state.lifetimeEarned + amount);
}

export function buyBusiness(state, id, quantity = 1) {
  const item = catalogItem(BUSINESSES, id);
  if (!item || !quantityValid(quantity)) return failure('Choose a valid business and quantity.');
  if (state.businesses[id].owned + quantity > MAX_UNITS) return failure('This business has reached its 1,000-location limit.');
  const cost = businessCost(state, id, quantity);
  if (state.cash < cost) return failure('You need more cash for this investment.');
  state.cash = Math.max(0, state.cash - cost);
  state.businesses[id].owned += quantity;
  const message = `Opened ${quantity > 1 ? `${quantity} × ` : ''}${item.name}.`;
  addEvent(state, message, 'business');
  return success(message);
}
export function buyProperty(state, id) {
  const item = catalogItem(PROPERTIES, id);
  if (!item) return failure('Choose a valid property.');
  if (state.properties[id].owned >= MAX_UNITS) return failure('This property has reached its 1,000-building limit.');
  const cost = propertyCost(state, id);
  if (state.cash < cost) return failure('You need more cash for this property.');
  state.cash = Math.max(0, state.cash - cost);
  state.properties[id].owned++;
  const message = `Purchased ${item.name}. Rent is now arriving.`;
  addEvent(state, message, 'property');
  return success(message);
}
export function upgradeBusiness(state, id) {
  const item = catalogItem(BUSINESSES, id);
  if (!item || !state.businesses[id].owned) return failure('Open this business before upgrading it.');
  if (state.businesses[id].level >= 50) return failure('This business is fully upgraded.');
  const cost = businessUpgradeCost(state, id);
  if (state.cash < cost) return failure('You need more cash for this upgrade.');
  state.cash = Math.max(0, state.cash - cost);
  state.businesses[id].level++;
  const message = `${item.name} reached level ${state.businesses[id].level}. Income increased by 25%.`;
  addEvent(state, message, 'upgrade');
  return success(message);
}
export function buyUpgrade(state, id) {
  const item = catalogItem(UPGRADES, id);
  if (!item) return failure('Choose a valid upgrade.');
  if (state.upgrades.includes(id)) return failure('You already own this upgrade.');
  if (state.cash < item.cost) return failure('You need more cash for this upgrade.');
  state.cash = Math.max(0, state.cash - item.cost);
  state.upgrades.push(id);
  addEvent(state, `${item.name} unlocked.`, 'upgrade');
  return success(`${item.name} unlocked.`);
}
export function workValue(state) { return cap(25 * totalMultiplier(state) * upgradeMultiplier(state, 'work')); }
export function work(state) {
  if (state.dealCooldown > 1e-9) return failure('Your next deal is ready in a moment.');
  const amount = workValue(state);
  earn(state, amount);
  state.totalClicks++;
  state.dealCooldown = DEAL_COOLDOWN;
  return { ok: true, message: 'Deal closed.', amount };
}
export function tradeStock(state, id, side, quantity) {
  const item = catalogItem(STOCKS, id);
  if (!item || !['buy', 'sell'].includes(side) || !quantityValid(quantity)) return failure('Enter a whole number of shares from 1 to 1,000.');
  const holding = state.holdings[id], total = state.market[id].price * quantity;
  if (side === 'buy') {
    if (state.cash < total) return failure('You need more cash for these shares.');
    if (holding.shares + quantity > 1e12) return failure('Your holding is at its limit.');
    holding.averageCost = (holding.averageCost * holding.shares + total) / (holding.shares + quantity);
    holding.shares += quantity;
    state.cash = Math.max(0, state.cash - total);
    // One purchase starts a modest rally. Additional buys cannot extend it.
    const market = state.market[id];
    if (!market.buyCycle) market.buyCycle = { ticksRemaining: 7, startPrice: market.price };
  } else {
    if (holding.shares < quantity) return failure('You do not own enough shares.');
    const profit = Math.max(0, total - holding.averageCost * quantity);
    state.cash = cap(state.cash + total);
    state.runEarned = cap(state.runEarned + profit);
    state.lifetimeEarned = cap(state.lifetimeEarned + profit);
    holding.shares -= quantity;
    if (!holding.shares) holding.averageCost = 0;
  }
  const message = `${side === 'buy' ? 'Bought' : 'Sold'} ${quantity} ${item.symbol} share${quantity === 1 ? '' : 's'}.`;
  addEvent(state, message, 'stock');
  return success(message);
}

function tickMarket(state, rng) {
  state.marketTicks++;
  for (const item of STOCKS) {
    const market = state.market[item.id];
    const random = Math.min(1, goodNumber(rng(), .5, 1));
    market.previousPrice = market.price;
    if (market.buyCycle) {
      const cycle = market.buyCycle;
      if (cycle.ticksRemaining > 2) {
        // Five green ticks, with small variation suited to each stock's volatility.
        market.price *= 1 + item.volatility * (.3 + random * .3);
      } else {
        // Unwind the rally in two equal percentage drops, then resume the market.
        market.price = cycle.ticksRemaining === 1 ? cycle.startPrice : Math.sqrt(market.price * cycle.startPrice);
      }
      cycle.ticksRemaining--;
      if (cycle.ticksRemaining === 0) market.buyCycle = null;
    } else {
      const reversion = (item.basePrice - market.price) / item.basePrice * .012;
      market.price *= 1 + (random * 2 - 1) * item.volatility + reversion;
    }
    market.price = Math.max(item.basePrice * .2, Math.min(item.basePrice * 5, market.price));
    market.history.push(market.price);
    if (market.history.length > 40) market.history.shift();
  }
  if (state.marketTicks % 24 === 0) {
    const best = STOCKS.reduce((a, b) => state.market[a.id].price / a.basePrice > state.market[b.id].price / b.basePrice ? a : b);
    addEvent(state, `${best.symbol} leads the market watch. Prices update every 5 seconds.`, 'market');
  }
}

// Advances elapsed real time in 5-second market steps. Repeated and offline calls
// share the same fractional tick remainder, keeping income and dividends consistent.
export function advance(state, seconds, rng = Math.random) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return { earned: 0, seconds: 0 };
  let remaining = Math.min(OFFLINE_LIMIT, seconds);
  const duration = remaining;
  state.dealCooldown = Math.max(0, (state.dealCooldown || 0) - duration);
  let earned = 0;
  while (remaining > 1e-9) {
    const step = Math.min(remaining, 5 - state.tickAccumulator);
    const amount = incomePerSecond(state) * step;
    earn(state, amount);
    earned = cap(earned + amount);
    state.elapsed += step;
    state.tickAccumulator += step;
    remaining -= step;
    if (state.tickAccumulator >= 5 - 1e-9) { state.tickAccumulator = 0; tickMarket(state, rng); }
  }
  return { earned, seconds: duration };
}

export function prestigeGain(state) { return Math.min(MAX_PRESTIGE_GAIN, Math.floor(Math.log2(1 + state.runEarned / PRESTIGE_THRESHOLD))); }
export function dynastyGain(state) { return Math.min(MAX_DYNASTY_GAIN, Math.floor(Math.log2(1 + state.totalPrestigePoints / DYNASTY_THRESHOLD))); }
export function nextPrestigeTarget(state) { return prestigeGain(state) >= MAX_PRESTIGE_GAIN ? null : (2 ** (prestigeGain(state) + 1) - 1) * PRESTIGE_THRESHOLD; }
export function nextDynastyTarget(state) { return dynastyGain(state) >= MAX_DYNASTY_GAIN ? null : (2 ** (dynastyGain(state) + 1) - 1) * DYNASTY_THRESHOLD; }

function resetRun(state) {
  const fresh = createGame(state.lastSaved);
  for (const key of ['cash', 'runEarned', 'businesses', 'properties', 'market', 'holdings', 'upgrades', 'tickAccumulator', 'marketTicks', 'dealCooldown']) state[key] = fresh[key];
}

export function prestige(state) {
  const gain = prestigeGain(state);
  if (gain < 1) return failure('Earn $1,000,000 in this run to build your legacy.');
  state.prestigePoints += gain;
  state.totalPrestigePoints += gain;
  state.prestigeCount++;
  resetRun(state);
  const message = `A new beginning. Earned ${gain} legacy point${gain === 1 ? '' : 's'} for a permanent income boost.`;
  addEvent(state, message, 'prestige');
  return { ...success(message), gain };
}

export function ascend(state) {
  const gain = dynastyGain(state);
  if (gain < 1) return failure('Earn 25 legacy points in this dynasty to ascend.');
  state.dynastyPoints += gain;
  state.dynastyCount++;
  state.prestigePoints = 0;
  state.totalPrestigePoints = 0;
  resetRun(state);
  const message = `A dynasty is born. Earned ${gain} dynasty crest${gain === 1 ? '' : 's'} for a permanent income multiplier.`;
  addEvent(state, message, 'dynasty');
  return { ...success(message), gain };
}
