import { BUSINESSES, PROPERTIES, STOCKS, UPGRADES, createGame, hydrateGame, advance, incomePerSecond, netWorth, businessCost, propertyCost, businessIncome, propertyIncome, businessUpgradeCost, buyBusiness, buyProperty, upgradeBusiness, tradeStock, work, workValue, prestigeGain, prestige, buyUpgrade, totalMultiplier, stockDividendPerSecond, dynastyGain, ascend, nextPrestigeTarget, nextDynastyTarget, BUSINESS_UPGRADE_MULTIPLIER, DEAL_COOLDOWN, MAX_PRESTIGE_GAIN, MAX_DYNASTY_GAIN, OFFLINE_LIMIT } from './engine.mjs';

const SAVE_KEY = 'fortune-foundry.save.v1';
const SETTINGS_KEY = 'fortune-foundry.settings.v1';
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const escape = value => String(value).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
const compact = value => {
  if (!Number.isFinite(value)) return '—';
  const n = Math.abs(value);
  for (const [threshold, suffix] of [[1e15,'Q'],[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']]) if (n >= threshold) return (value / threshold).toLocaleString('en-US', { maximumFractionDigits: n < threshold * 10 ? 2 : 1 }) + suffix;
  return value.toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 2 : 0 });
};
const money = value => '$' + compact(value);
const exactMoney = value => '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = value => Math.floor(value).toLocaleString('en-US');
const percent = value => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
const timeLabel = seconds => seconds >= 3600 ? `${(seconds / 3600).toFixed(1)} hours` : `${Math.max(1, Math.floor(seconds / 60))} minutes`;

const paths = {
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  chart:'M3 3v18h18 M6 15l5-5 4 3 6-8',
  home:'m3 10 9-7 9 7v11H3z M9 21v-8h6v8',
  building:'M5 21V4h14v17 M2 21h20 M9 8h1 M14 8h1 M9 12h1 M14 12h1 M9 16h1 M14 16h1',
  briefcase:'M8 6V3h8v3 M3 6h18v14H3z M3 12c5 4 13 4 18 0 M10 13h4',
  crown:'m3 6 5 5 4-8 4 8 5-5-2 14H5z M6 17h12',
  trophy:'M7 3h10v7a5 5 0 0 1-10 0z M7 5H3v3a4 4 0 0 0 4 4 M17 5h4v3a4 4 0 0 1-4 4 M12 15v5 M7 21h10',
  help:'M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z',
  wallet:'M20 8V5H4a2 2 0 0 1 0-4h13v4 M3 4v16h19V8H3 M17 12h5v4h-5z',
  bolt:'m13 2-9 12h7l-1 8L21 9h-8z',
  layers:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
  check:'m5 12 4 4L19 6',
  shield:'m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6z m-5 10 3 3 7-7',
  clock:'M12 7v6l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  coffee:'M4 8h13v9a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M17 9h2a3 3 0 0 1 0 6h-2 M7 2v3 M11 2v3 M15 2v3',
  store:'M3 10v11h18V10 M2 10l2-7h16l2 7 M2 10c1 4 4 4 5 0 1 4 4 4 5 0 1 4 4 4 5 0 1 4 4 4 5 0 M9 21v-7h6v7',
  truck:'M2 5h12v12H2z M14 10h5l3 4v3h-8 M5 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  factory:'M3 21V9l6 4V9l6 4V3h5l1 18z M7 17h2 M13 17h2',
  server:'M4 3h16v7H4z M4 14h16v7H4z M7 6h.01 M7 17h.01 M11 6h6 M11 17h6',
  rocket:'M14 4c3-2 7-2 7-2s0 4-2 7l-8 8-4-4z M7 13H2l5-6h4 M11 17v5l6-5v-4 M6 17l-3 4 M15 7h.01',
  hotel:'M4 21V7h16v14 M8 7V3h8v4 M9 21v-5h6v5 M8 11h1 M15 11h1 M2 21h20',
  tower:'M5 21V7l7-4 7 4v14 M9 7v14 M15 7v14 M5 12h14 M5 17h14 M12 3V1 M2 21h20',
  users:'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M2 21v-3a7 7 0 0 1 14 0v3 M17 3a4 4 0 0 1 0 8 M19 14a7 7 0 0 1 3 7',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M2 12h20 M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
  diamond:'m12 2 10 10-10 10L2 12z M2 12h20 M12 2l4 10-4 10-4-10z',
  lock:'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
  plus:'M12 5v14 M5 12h14',
  close:'m6 6 12 12 M6 18 18 6',
  menu:'M3 6h18 M3 12h18 M3 18h18',
  sound:'m3 9 4 0 5-5v16l-5-5H3z M16 8c3 2 3 6 0 8 M19 5c5 4 5 10 0 14',
  mute:'m3 9 4 0 5-5v16l-5-5H3z m5-1 6 6 m-6 0 6-6',
  download:'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
  upload:'M12 16V4 m-5 5 5-5 5 5 M4 16v5h16v-5',
  refresh:'M20 7a9 9 0 1 0 1 8 M20 2v6h-6',
  leaf:'M3 21c0-6 3-10 10-13 M3 15C0 5 12 2 21 3c1 12-8 19-18 12',
};
const icon = (name, className = '', size = 18) => `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.building}"/></svg>`;
const live = (key, value, className = '') => `<span data-live="${key}"${className ? ` class="${className}"` : ''}>${value}</span>`;
const tile = (name, color) => `<div class="tile-icon" style="--tile:${color}">${icon(name)}</div>`;
const businessTotal = () => BUSINESSES.reduce((n,b) => n + businessIncome(state,b.id),0);
const rentTotal = () => PROPERTIES.reduce((n,p) => n + propertyIncome(state,p.id),0);
const stockValue = () => STOCKS.reduce((n,s) => n + state.holdings[s.id].shares * state.market[s.id].price,0);
const propertyCount = () => PROPERTIES.reduce((n,p) => n + state.properties[p.id].owned,0);
const businessCount = () => BUSINESSES.reduce((n,b) => n + state.businesses[b.id].owned,0);
const shareCount = () => STOCKS.reduce((n,s) => n + state.holdings[s.id].shares,0);
const upgradeIncomePercent = Math.round((BUSINESS_UPGRADE_MULTIPLIER - 1) * 100);
const firstPropertyCost = () => propertyCost(state, PROPERTIES[0].id);
const prestigeProgressLabel = () => nextPrestigeTarget(state) === null ? 'Maximum reward reached' : prestigeGain(state) ? 'Next prestige point' : 'First prestige point';
const prestigeProgressText = () => {
  const target = nextPrestigeTarget(state);
  return target === null ? `${MAX_PRESTIGE_GAIN} points ready · run maximum` : `${money(state.runEarned)} / ${money(target)}`;
};
const dynastyProgressText = () => {
  const target = nextDynastyTarget(state);
  return target === null ? 'Maximum reward reached' : `${integer(state.totalPrestigePoints)} / ${integer(target)} prestige`;
};

let state = createGame();
let settings = { sound: false };
let storageAvailable = true;
let offline = null;
let loadError = false;
try {
  const saved = localStorage.getItem(SAVE_KEY);
  if (saved) {
    const data = JSON.parse(saved);
    if (data.game !== 'fortune-foundry' || data.version !== 1 || !data.state || typeof data.state !== 'object') throw new Error('Invalid save');
    state = hydrateGame(data.state);
    const elapsed = Math.max(0,(Date.now() - state.lastSaved) / 1000);
    const result = advance(state, elapsed);
    if (elapsed > 30) offline = { ...result, capped: elapsed > OFFLINE_LIMIT };
  }
  const preferences = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  settings.sound = preferences.sound === true;
} catch { loadError = true; }

const navItems = [ ['overview','grid','Overview'], ['stocks','chart','Stock market'], ['property','building','Real estate'], ['businesses','briefcase','Businesses'], ['legacy','crown','Legacy'] ];
const pageInfo = {
  overview: ['THE BIG PICTURE','Your empire, at a glance.','Every great fortune starts with a single investment.'],
  stocks: ['THE TRADING FLOOR','Make your next move.','Buy the dip, collect dividends, and put your capital to work.'],
  property: ['BUILD SOMETHING LASTING','Own a piece of the city.','From your first front door to the top of the skyline.'],
  businesses: ['THE ENGINE OF YOUR EMPIRE','Great things start small.','Open businesses, upgrade operations, and let the income flow.'],
  legacy: ['PLAY THE LONG GAME','Fortunes fade. Legacies last.','Start again with an advantage that money alone cannot buy.'],
  achievements: ['MARK YOUR PROGRESS','Milestones worth making.','A collection of firsts on your way to something extraordinary.'],
};
let route = pageInfo[location.hash.slice(1)] ? location.hash.slice(1) : 'overview';
let selectedStock = STOCKS[0].id;
let tradeSide = 'buy';
let tradeQuantity = 1;
let purchaseQuantity = 1;
let lastTick = Date.now();
let lastSave = Date.now();
let lastMarketTick = -1;
let audioContext;

function accrue(now = Date.now()) {
  advance(state, Math.max(0, (now - lastTick) / 1000));
  lastTick = now;
}
function save(silent = true) {
  accrue();
  try {
    state.lastSaved = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify({ game: 'fortune-foundry', version: 1, state }));
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    storageAvailable = true;
    lastSave = Date.now();
    if (!silent) toast('Your empire is saved.');
  } catch {
    if (storageAvailable) toast('Browser storage is unavailable. Export your save to keep your progress.',true);
    storageAvailable = false;
  }
  updateSaveStatus();
}
function updateSaveStatus() {
  const element = $('#save-status');
  if (element) element.innerHTML = `${icon(storageAvailable ? 'shield' : 'download', '',14)} ${storageAvailable ? 'Autosave on' : 'Export to save'}`;
}
function beep(high = false) {
  if (!settings.sound) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    audioContext.resume();
    const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
    oscillator.connect(gain); gain.connect(audioContext.destination);
    oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(high ? 740 : 440,audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(high ? 980 : 590,audioContext.currentTime + .08);
    gain.gain.setValueAtTime(.045,audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime + .14);
    oscillator.start(); oscillator.stop(audioContext.currentTime + .15);
  } catch { /* Sound is optional. */ }
}
function toast(message,error = false) {
  const item = document.createElement('div');
  item.className = 'toast' + (error ? ' error' : '');
  item.innerHTML = icon(error ? 'help' : 'check','',16) + `<span>${escape(message)}</span>`;
  $('#toasts').append(item);
  while ($('#toasts').children.length > 3) $('#toasts').firstElementChild.remove();
  setTimeout(() => item.remove(),4300);
}
function showDialog(title,body,actions = '') {
  const dialog = $('#dialog');
  dialog.innerHTML = `<div class="dialog-header"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-action="close-dialog" aria-label="Close dialog">${icon('close')}</button></div><div class="dialog-body">${body}</div>${actions ? `<div class="dialog-actions">${actions}</div>` : ''}`;
  dialog.setAttribute('aria-labelledby','dialog-title');
  if (!dialog.open) dialog.showModal();
}
function resultAction(result) {
  if (result.ok) { beep(true); save(); renderPage(); }
  toast(result.message,!result.ok);
}

function shell() {
  $('#app').innerHTML = `<aside class="sidebar" id="founder-navigation" aria-label="Main navigation">
    <a class="brand" href="#overview" aria-label="Fortune Foundry overview"><svg class="brand-mark" viewBox="0 0 40 44" fill="none" aria-hidden="true"><path d="m20 1 18 10v22L20 43 2 33V11z" stroke="currentColor" stroke-width="1.4"/><path d="M11 12h21l-5 7H18v5h10l-5 6h-5v7l-7-4z" fill="currentColor"/></svg><div class="brand-name">FORTUNE<br><span>FOUNDRY</span></div></a>
    <div class="edition">THE IDLE CAPITAL GAME</div><div class="nav-label">YOUR EMPIRE</div>
    <nav class="nav">${navItems.map(([id,name,label]) => `<a href="#${id}" data-route="${id}">${icon(name)}<span>${label}</span>${id === 'legacy' ? '<span class="nav-badge">PRESTIGE</span>' : ''}</a>`).join('')}</nav>
    <div class="nav-divider"></div><nav class="nav"><a href="#achievements" data-route="achievements">${icon('trophy')}<span>Milestones</span></a><a href="#guide" data-action="guide">${icon('help')}<span>How to play</span></a></nav>
    <div class="sidebar-bottom"><div class="rank-card"><div class="rank-top">${icon('crown','',14)} YOUR FOUNDER JOURNEY</div><strong data-live="rank">Rising entrepreneur</strong><p>Build your first $1M empire</p><div class="rank-track"><i id="rank-progress"></i></div></div><div class="profile"><div class="avatar">FF</div><div><strong>The Founder</strong><small>Building a better tomorrow</small></div><button class="icon-button" data-action="settings" aria-label="Settings">${icon('settings','',16)}</button></div></div>
    </aside><div class="mobile-shade" data-action="close-menu"></div>
    <main class="main"><header class="topbar"><button class="icon-button mobile-menu" data-action="menu" aria-label="Open navigation" aria-expanded="false" aria-controls="founder-navigation">${icon('menu')}</button><div class="breadcrumb"><span class="home-crumb">Your empire</span><span class="crumb-divider">/</span><span id="breadcrumb-page">Overview</span></div><div class="top-actions"><span class="saved" id="save-status"></span><button class="icon-button" id="sound-button" data-action="sound" aria-label="Enable sound" title="Enable sound">${icon('mute','',16)}</button><button class="icon-button help-top" data-action="guide" aria-label="How to play">${icon('help','',16)}</button></div></header><div class="content"><div id="page"></div><footer class="footer"><span>${icon('leaf','',12)} A little ambition. A lot of possibility.</span><span>${icon('clock','',12)} Offline earnings up to 8 hours</span></footer></div></main>`;
  updateSaveStatus(); updateSound(); renderPage();
}

function stat(label,key,value,note,iconName,green = false) {
  return `<div class="stat"><div class="stat-label">${label}${icon(iconName)}</div><div class="stat-value${green ? ' lime' : ''}">${live(key,value)}</div><div class="stat-note">${note}</div></div>`;
}
function stats() {
  return `<section class="stats" aria-label="Your empire statistics">${stat('Total net worth','worth',money(netWorth(state)),'Cash + the value of your assets','chart')}${stat('Available cash','cash',money(state.cash),'Ready for your next investment','wallet')}${stat('Passive income','income',money(incomePerSecond(state)) + '<small> / sec</small>',`<span class="positive">Working, even when you’re away</span>`,'bolt',true)}${stat('Legacy multiplier','multiplier',totalMultiplier(state).toFixed(2) + '×',`${live('legacy-note',integer(state.prestigePoints) + ' prestige points')} · permanent power`,'crown')}</section>`;
}
function renderPage() {
  const focused = document.activeElement;
  const focusKey = focused?.closest('#page') && focused.dataset.action ? { action: focused.dataset.action, id: focused.dataset.id, value: focused.dataset.value } : null;
  const info = pageInfo[route];
  $$('.nav [data-route]').forEach(el => { const active = el.dataset.route === route; el.classList.toggle('active',active); if (active) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current'); });
  $('#breadcrumb-page').textContent = navItems.find(n => n[0] === route)?.[2] || 'Milestones';
  const pages = { overview: overviewPage, businesses: businessesPage, property: propertyPage, stocks: stocksPage, legacy: legacyPage, achievements: achievementsPage };
  $('#page').innerHTML = `<div class="page-title"><div><div class="eyebrow">${info[0]}</div><h1>${info[1]}</h1><p>${info[2]}</p></div><div class="live-pill"><i></i> Your empire is live</div></div>${stats()}${pages[route]()}`;
  refreshLive();
  if (route === 'stocks') refreshTrade();
  if (focusKey) {
    const target = $$('[data-action]').find(el => el.dataset.action === focusKey.action && el.dataset.id === focusKey.id && el.dataset.value === focusKey.value);
    if (target && !target.disabled) target.focus({ preventScroll: true });
  }
}

function overviewPage() {
  return `<div class="overview-middle"><section class="hero"><img class="hero-city" src="city.svg" alt="A miniature city of office towers, apartments, shops, and green parks"><div class="hero-copy"><div class="eyebrow">DREAM BIG. START HERE.</div><h2>Small moves.<br><span>Extraordinary<br>fortunes.</span></h2><p>Your next chapter is waiting.<br>Close a deal. Build your empire.</p><button class="button primary deal-button" data-action="work" data-afford="work">${icon('briefcase','',15)} Close a deal <span data-live="work">+${money(workValue(state))}</span></button><div class="hero-footer">${icon('bolt')} One deal every ${DEAL_COOLDOWN} second${DEAL_COOLDOWN === 1 ? "" : "s"}.</div></div></section><section class="goal-card"><div class="section-top"><h2>Your next big move</h2>${icon('trophy','muted',15)}</div><div class="goal-icon">${icon('building','',22)}</div><h3>Put down roots</h3><p>Purchase your first property and let the city work for you.</p><div class="progress-label"><span>${PROPERTIES[0].name}</span><span data-live="goal-amount">${money(state.cash)} / ${money(firstPropertyCost())}</span></div><div class="progress"><i id="property-progress"></i></div><div class="goal-bottom">${icon('bolt')} Unlock a new stream of passive income</div><a href="#property" class="text-link" style="margin-top:14px">Explore real estate</a></section></div>
    <div class="section-heading"><h2>Built to keep growing</h2><a class="text-link" href="#businesses">Manage your empire</a></div><section class="operation-grid" aria-label="Income sources">
    ${operationCard('Business income','Your ambition, automated.','coffee','#dfb47d','biz-income',money(businessTotal()),'businesses',`${businessCount()} locations running`,'ACTIVE')}
    ${operationCard('Rental income','Good addresses. Great returns.','building','#9ab58d','rent-income',money(rentTotal()),'property',`${propertyCount()} properties owned`,propertyCount() ? 'EARNING' : 'NEXT CHAPTER')}
    ${operationCard('Stock dividends','Make your money make money.','chart','#98abc8','stock-income',money(stockDividendPerSecond(state)),'stocks',`${shareCount()} shares in your portfolio`,shareCount() ? 'EARNING' : 'START INVESTING')}
    </section><div class="overview-bottom"><section class="panel"><div class="section-top"><h2>Market watch</h2><a href="#stocks">Enter the market</a></div><div id="watchlist">${watchlist()}</div></section><section class="panel"><div class="section-top"><h2>Your portfolio</h2><span style="font-size:10px;color:#77866f">ASSET ALLOCATION</span></div><div class="allocation"><div class="donut" id="allocation-chart" role="img" aria-label="Portfolio allocation"><div class="donut-label">${live('worth',money(netWorth(state)))}<br>total value</div></div><div class="legend" id="allocation-legend"></div></div></section></div>`;
}
function operationCard(title,subtitle,name,color,key,value,link,foot,status) {
  return `<article class="operation-card"><div class="operation-head">${tile(name,color)}<div><h3>${title}</h3><p>${subtitle}</p></div><span class="tag${status !== 'ACTIVE' && status !== 'EARNING' ? ' locked' : ''}">${status}</span></div><div class="operation-value">${live(key,value)} <small>/ sec</small></div><div class="operation-bottom"><span>${foot}</span><a href="#${link}">Explore</a></div></article>`;
}
function sparkline(values,color,width = 80,height = 30) {
  const low = Math.min(...values), high = Math.max(...values), span = Math.max(high-low,1);
  const points = values.map((v,i) => `${i/(values.length-1 || 1)*width},${height-3-(v-low)/span*(height-6)}`).join(' ');
  return `<svg class="sparkline" viewBox="0 0 ${width} ${height}" aria-hidden="true"><polyline points="${points}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function priceChange(id) { const m = state.market[id]; return (m.price/m.previousPrice - 1)*100; }
function watchlist() {
  return STOCKS.slice(0,3).map(stock => { const market = state.market[stock.id], change = priceChange(stock.id); return `<div class="watch-row"><span class="stock-symbol" style="--stock:${stock.color}">${stock.symbol.slice(0,1)}</span><div class="stock-name"><strong>${stock.symbol}</strong><small>${stock.name}</small></div>${sparkline(market.history,change >= 0 ? '#7fba90' : '#ca8c79')}<div class="stock-price">${exactMoney(market.price)}</div><div class="stock-change ${change >= 0 ? 'positive' : 'negative'}">${percent(change)}</div></div>`; }).join('');
}
function businessesPage() {
  return `<div class="toolbar"><p>Every location earns automatically. Each upgrade adds ${upgradeIncomePercent}% output across your locations.</p><div class="segmented" aria-label="Purchase quantity">${[1,10,25].map(n => `<button data-action="purchase-quantity" data-value="${n}" aria-pressed="${purchaseQuantity===n}" class="${purchaseQuantity===n?'active':''}">×${n}</button>`).join('')}</div></div><section class="asset-grid">${BUSINESSES.map((b,i) => {
    const owned = state.businesses[b.id], cost = businessCost(state,b.id,purchaseQuantity);
    return `<article class="asset-card"><div class="asset-illustration" style="--asset:${b.color}"><span class="asset-tier">${['MAIN STREET','THE NEIGHBORHOOD','ACROSS THE CITY','INDUSTRIAL DISTRICT','BEYOND BORDERS','THE FINAL FRONTIER'][i]}</span>${icon(b.icon,'art-icon')}<span class="tag ${owned.owned?'':'locked'}">${owned.owned ? 'LEVEL '+owned.level : 'OPPORTUNITY'}</span></div><div class="asset-info"><h2>${b.name}</h2><p>${b.description}</p><div class="asset-meta"><div><label>LOCATIONS OWNED</label><strong>${integer(owned.owned)}</strong></div><div><label>TOTAL INCOME / SEC</label><strong class="positive">${live('business-income:'+b.id,money(businessIncome(state,b.id)))}</strong></div></div><div class="asset-actions"><button class="button primary" data-action="buy-business" data-id="${b.id}" data-afford="business:${b.id}">${icon('plus','',14)} Open ${purchaseQuantity > 1 ? purchaseQuantity+' locations' : 'a location'}<span>${money(cost)}</span></button><button class="button outline" data-action="upgrade-business" data-id="${b.id}" data-afford="business-upgrade:${b.id}">${icon('bolt','',14)} Upgrade · +${upgradeIncomePercent}% income<span>${money(businessUpgradeCost(state,b.id))}</span></button></div></div></article>`;
  }).join('')}</section>`;
}
function propertyPage() {
  return `<div class="toolbar"><p>Rent arrives every second. No tenants to chase. No maintenance.</p><span class="live-pill">${propertyCount()} properties owned</span></div><section class="asset-grid">${PROPERTIES.map((p,i) => `<article class="asset-card"><div class="asset-illustration" style="--asset:${p.color}"><span class="asset-tier">${['GARDEN DISTRICT','CITY CENTER','THE WATERFRONT','FINANCIAL DISTRICT'][i]}</span>${icon(p.icon,'art-icon')}<span class="tag ${state.properties[p.id].owned?'':'locked'}">${state.properties[p.id].owned ? state.properties[p.id].owned+' OWNED' : 'FOR SALE'}</span></div><div class="asset-info"><h2>${p.name}</h2><p>${p.description}</p><div class="asset-meta"><div><label>RENT / PROPERTY</label><strong>${money(p.baseIncome * totalMultiplier(state) * UPGRADES.filter(u => state.upgrades.includes(u.id) && (u.type === 'property' || u.type === 'all')).reduce((n,u) => n * u.multiplier, 1))} / sec</strong></div><div><label>YOUR TOTAL RENT</label><strong class="positive">${live('property-income:'+p.id,money(propertyIncome(state,p.id)))} / sec</strong></div></div><div class="asset-actions"><button class="button primary" data-action="buy-property" data-id="${p.id}" data-afford="property:${p.id}">${icon('plus','',14)} Purchase property<span>${money(propertyCost(state,p.id))}</span></button></div></div></article>`).join('')}</section>`;
}

function stocksPage() {
  const selected = STOCKS.find(s => s.id === selectedStock);
  return `<div class="stock-tabs" aria-label="Select a stock">${STOCKS.map(stock => `<button data-action="select-stock" data-id="${stock.id}" class="stock-tab ${stock.id===selectedStock?'active':''}" aria-pressed="${stock.id===selectedStock}"><strong>${stock.symbol}</strong>${live('price:'+stock.id,exactMoney(state.market[stock.id].price))}<small data-change="${stock.id}" class="${priceChange(stock.id)>=0?'positive':'negative'}">${percent(priceChange(stock.id))}</small></button>`).join('')}</div><div class="market-layout"><section class="panel"><div class="section-top"><div class="chart-title">${tile('chart',selected.color)}<div><h2>${selected.name}</h2><p>${selected.symbol} · ${selected.description}</p></div></div><span class="live-pill"><i></i> Live</span></div><div class="chart-price">${live('price:'+selected.id,exactMoney(state.market[selected.id].price))}<small data-change="${selected.id}" class="positive">${percent(priceChange(selected.id))}</small></div><div id="main-chart">${marketChart()}</div><div class="chart-footer"><span>Recent price history</span><span>Quotes update every 5 seconds</span></div><p class="market-caption">Fictional markets. Real strategy. Every share earns dividends automatically; its price can rise or fall.</p></section><section class="panel trade-panel"><h2>Trade ${selected.symbol}</h2><div class="segmented" aria-label="Trade type"><button data-action="trade-side" data-value="buy" aria-pressed="${tradeSide==='buy'}" class="${tradeSide==='buy'?'active':''}">Buy shares</button><button data-action="trade-side" data-value="sell" aria-pressed="${tradeSide==='sell'}" class="${tradeSide==='sell'?'active':''}">Sell shares</button></div><label for="trade-quantity" class="field-label">Number of shares <span>${integer(state.holdings[selected.id].shares)} owned</span></label><input id="trade-quantity" type="number" min="1" max="1000" step="1" value="${tradeQuantity}" inputmode="numeric"><div class="quantity-shortcuts">${[1,10,100,'Max'].map(n=>`<button data-action="trade-quantity" data-value="${n}">${n==='Max'?'Max':n}</button>`).join('')}</div><div class="trade-row"><span>Price per share</span><strong data-live="price:${selected.id}">${exactMoney(state.market[selected.id].price)}</strong></div><div class="trade-row"><span>Available cash</span><strong data-live="cash">${money(state.cash)}</strong></div><div class="trade-row trade-total"><span>Estimated ${tradeSide==='buy'?'cost':'proceeds'}</span><strong id="trade-total">—</strong></div><button class="button primary wide" data-action="execute-trade" id="trade-submit">${tradeSide==='buy'?'Buy':'Sell'} ${selected.symbol}</button><p class="trade-error" id="trade-error" aria-live="polite"></p><p class="hint">Trades execute at the current live price.<br>No fees. Maximum 1,000 shares per trade.</p></section></div><section class="panel holdings-panel"><div class="section-top"><h2>Your holdings</h2><span class="muted" style="font-size:11px">Dividend income ${live('stock-income',money(stockDividendPerSecond(state)))} / sec</span></div>${holdingsTable()}</section>`;
}
function marketChart() {
  const data = state.market[selectedStock].history, width = 560, height = 210;
  let low = Math.min(...data), high = Math.max(...data); const range = Math.max(high-low,1); low-=range*.18;high+=range*.18;
  const points = data.map((v,i) => `${(i/(data.length-1 || 1)*width).toFixed(1)},${(height-(v-low)/(high-low)*height).toFixed(1)}`);
  const end = points.at(-1).split(',');
  return `<svg class="main-chart" viewBox="0 0 630 250" role="img" aria-label="${STOCKS.find(s=>s.id===selectedStock).name} recent price history, current price ${exactMoney(state.market[selectedStock].price)}"><defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a3d381" stop-opacity=".2"/><stop offset="100%" stop-color="#a3d381" stop-opacity="0"/></linearGradient></defs><g transform="translate(0 20)">${[0,1,2,3].map(i=>`<line x1="0" x2="560" y1="${i*70}" y2="${i*70}" stroke="#2e392b" stroke-dasharray="3 5"/><text x="577" y="${i*70+4}" fill="#718568" font-size="11" font-family="sans-serif">${(high-(high-low)*i/3).toFixed(0)}</text>`).join('')}<path d="M0,${height} L${points.join(' L')} L${width},${height} Z" fill="url(#chart-fill)"/><polyline points="${points.join(' ')}" stroke="#addb8c" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" fill="none"/><circle cx="${end[0]}" cy="${end[1]}" r="4" fill="#b7ed8b" stroke="#1c2917" stroke-width="2"/></g></svg>`;
}
function holdingsTable() {
  const owned = STOCKS.filter(s => state.holdings[s.id].shares > 0);
  if (!owned.length) return '<div class="empty-note" style="margin-top:18px">Your portfolio starts with one share. Choose a company above to begin.</div>';
  return `<div class="table-wrap"><table><thead><tr><th>COMPANY</th><th>SHARES</th><th>AVG. COST</th><th>MARKET VALUE</th><th>RETURN</th></tr></thead><tbody>${owned.map(s=>{const h=state.holdings[s.id];return `<tr><td class="table-name">${s.symbol}<small>${s.name}</small></td><td>${integer(h.shares)}</td><td>${exactMoney(h.averageCost)}</td><td>${live('holding-value:'+s.id,money(h.shares*state.market[s.id].price))}</td><td data-return="${s.id}"></td></tr>`;}).join('')}</tbody></table></div>`;
}
function refreshTrade() {
  if (route !== 'stocks') return;
  const qty = tradeQuantity, price = state.market[selectedStock].price;
  const valid = Number.isSafeInteger(qty) && qty >= 1 && qty <= 1000;
  const can = valid && (tradeSide==='buy' ? state.cash >= qty*price : state.holdings[selectedStock].shares >= qty);
  $('#trade-total').textContent = valid ? exactMoney(qty*price) : '—';
  $('#trade-submit').disabled = !can;
  $('#trade-error').textContent = !valid ? 'Enter a whole number from 1 to 1,000.' : !can ? tradeSide==='buy' ? 'Earn more cash or choose fewer shares.' : 'You do not own enough shares.' : '';
}

function legacyPage() {
  const gain=prestigeGain(state), dynasty= dynastyGain(state);
  return `<section class="legacy-hero"><div class="legacy-main">${icon('crown','legacy-symbol')}<div class="eyebrow gold" style="margin-top:18px">PRESTIGE · YOUR NEXT CHAPTER</div><h2>Rebuild. Rise. Repeat.</h2><p>Turn this run into permanent prestige, up to ${MAX_PRESTIGE_GAIN} points per run. Your first point adds 20% income. Later points add smaller bonuses.</p><div class="legacy-bonus"><div><strong>${live('prestige-gain','+'+gain)}</strong><span>points if you prestige now</span></div><div><strong>${live('run-earned',money(state.runEarned))}</strong><span>earned during this run</span></div><div><strong>${integer(state.prestigeCount)}</strong><span>times reborn</span></div></div><div class="progress-label"><span data-live="prestige-label">${prestigeProgressLabel()}</span><span data-live="prestige-target">${prestigeProgressText()}</span></div><div class="progress" style="margin-bottom:22px"><i id="prestige-progress"></i></div><button class="button gold-button" data-action="prestige" data-afford="prestige">${icon('refresh','',15)} Forge a new legacy</button></div><div class="legacy-side">${tile('diamond','#b7a3db')}<div class="eyebrow" style="color:#b8a4e2">ASCENSION · THE BIGGER PICTURE</div><h2>Establish a dynasty.</h2><p>Collect 25 prestige points to ascend, earning up to ${MAX_DYNASTY_GAIN} dynasty points. Your first dynasty point doubles income; later points add smaller bonuses. Ascending resets your empire and prestige.</p><div class="progress-label"><span data-live="dynasty-gain">+${dynasty} dynasty point${dynasty === 1 ? "" : "s"} available</span><span data-live="dynasty-progress">${dynastyProgressText()}</span></div><div class="progress"><i id="dynasty-progress"></i></div><button class="button outline wide" data-action="ascend" data-afford="dynasty">${icon(dynasty?'diamond':'lock','',15)} ${dynasty ? 'Found your dynasty' : 'Ascension awaits'}</button><p style="font-size:10px;margin:13px 0 0">${integer(state.dynastyPoints)} dynasty points earned. Dynasty and prestige bonuses multiply together.</p></div></section><div class="section-heading"><div><h2>Invest in your edge</h2><p>Powerful upgrades for this run. Cash well spent.</p></div></div><section class="upgrade-grid">${UPGRADES.map(u=>`<article class="upgrade-card">${tile(u.icon,u.color)}<h3>${u.name}</h3><p>${u.description}</p><button class="button ${state.upgrades.includes(u.id)?'outline':'primary'} wide" data-action="buy-upgrade" data-id="${u.id}" data-afford="upgrade:${u.id}">${state.upgrades.includes(u.id) ? icon('check','',14)+' Upgrade active' : money(u.cost)+' · Unlock upgrade'}</button></article>`).join('')}</section>`;
}
const milestones = [
  ['First handshake','Close your first deal.','briefcase',()=>state.totalClicks>=1],
  ['Open for business','Own 10 business locations at once.','store',()=>businessCount()>=10],
  ['Keys to the city','Purchase your first property.','home',()=>propertyCount()>=1],
  ['Skin in the game','Hold shares in a company.','chart',()=>shareCount()>=1],
  ['The hundred club','Earn $100 per second passively.','bolt',()=>incomePerSecond(state)>=100],
  ['A million possibilities','Earn $1 million over your lifetime.','wallet',()=>state.lifetimeEarned>=1e6],
  ['A fresh beginning','Prestige for the first time.','crown',()=>state.prestigeCount>=1],
  ['Built to outlast','Establish your first dynasty.','diamond',()=>state.dynastyCount>=1],
];
function achievementsPage() {
  return `<div class="toolbar"><p>Milestones reflect your current empire and lifetime progress.</p><span class="live-pill">${milestones.filter(m=>m[3]()).length} / ${milestones.length} achieved</span></div><section class="achievement-list">${milestones.map(([name,desc,i,check])=>`<article class="achievement ${check()?'unlocked':''}">${tile(i,'#dfb46b')}<div><h3>${name}</h3><p>${desc}</p></div>${icon(check()?'check':'lock','',16)}</article>`).join('')}</section>`;
}
function rank() { const w=netWorth(state);return state.dynastyCount ? 'Dynasty founder' : w>=1e9 ? 'Capital visionary' : w>=1e6 ? 'Self-made millionaire' : w>=1e5 ? 'Empire builder' : w>=1e4 ? 'Local trailblazer' : 'Rising entrepreneur'; }
function refreshLive() {
  const values = {
    cash:()=>money(state.cash), worth:()=>money(netWorth(state)), income:()=>money(incomePerSecond(state))+' / sec', multiplier:()=>totalMultiplier(state).toFixed(2)+'×', 'legacy-note':()=>integer(state.prestigePoints)+' prestige points', work:()=>state.dealCooldown > 0 ? 'Closing…' : '+'+money(workValue(state)),
    'biz-income':()=>money(businessTotal()),'rent-income':()=>money(rentTotal()),'stock-income':()=>money(stockDividendPerSecond(state)),rank,
    'goal-amount':()=>propertyCount() ? 'First property acquired' : `${money(state.cash)} / ${money(firstPropertyCost())}`, 'prestige-gain':()=>'+'+prestigeGain(state), 'run-earned':()=>money(state.runEarned), 'prestige-label':prestigeProgressLabel, 'prestige-target':prestigeProgressText, 'dynasty-progress':dynastyProgressText, 'dynasty-gain':()=>`+${dynastyGain(state)} dynasty point${dynastyGain(state) === 1 ? '' : 's'} available`,
  };
  $$('[data-live]').forEach(el => {
    const [key,id]=el.dataset.live.split(':');
    const value = values[key] ? values[key]() : key==='price' ? exactMoney(state.market[id].price) : key==='business-income' ? money(businessIncome(state,id)) : key==='property-income' ? money(propertyIncome(state,id)) : key==='holding-value' ? money(state.holdings[id].shares*state.market[id].price) : '';
    if (el.textContent !== value) el.textContent=value;
  });
  $$('[data-afford]').forEach(el => {
    const [type,id]=el.dataset.afford.split(':'); let can=false;
    if (type==='work') can=state.dealCooldown<=0;
    if (type==='business') can = state.cash>=businessCost(state,id,purchaseQuantity) && state.businesses[id].owned+purchaseQuantity<=1000;
    if (type==='property') can = state.cash>=propertyCost(state,id) && state.properties[id].owned<1000;
    if (type==='business-upgrade') can=state.businesses[id].owned>0 && state.businesses[id].level<50 && state.cash>=businessUpgradeCost(state,id);
    if (type==='upgrade') can=!state.upgrades.includes(id) && state.cash>=UPGRADES.find(u=>u.id===id).cost;
    if (type==='prestige') can=prestigeGain(state)>0;
    if (type==='dynasty') can=dynastyGain(state)>0;
    el.disabled=!can;
  });
  const setProgress = (selector,amount) => { const el=$(selector);if(el)el.style.width=`${Math.max(0,Math.min(100,amount*100))}%`; };
  setProgress('#rank-progress',netWorth(state)/1e6);
  setProgress('#property-progress',propertyCount()?1:state.cash/firstPropertyCost());
  const prestigeTarget = nextPrestigeTarget(state), dynastyTarget = nextDynastyTarget(state);
  setProgress('#prestige-progress',prestigeTarget === null ? 1 : state.runEarned/prestigeTarget);
  setProgress('#dynasty-progress',dynastyTarget === null ? 1 : state.totalPrestigePoints/dynastyTarget);
  if ($('#allocation-chart')) {
    const propertyValue=PROPERTIES.reduce((n,p)=>n+p.baseCost*(1.28**state.properties[p.id].owned-1)/.28,0);
    const total=netWorth(state), stock=stockValue();
    const items=[['Cash',state.cash,'#b7ed8b'],['Businesses',Math.max(0,total-state.cash-propertyValue-stock),'#dfb46b'],['Property',propertyValue,'#99afc4'],['Stocks',stock,'#648565']];
    let position=0; const stops=items.map(([,value,color])=>{const start=position;position+=value/Math.max(total,1)*100;return `${color} ${start}% ${position}%`;});
    $('#allocation-chart').style.background=`conic-gradient(${stops.join(',')})`;
    $('#allocation-chart').setAttribute('aria-label',items.map(([name,value])=>`${name} ${money(value)}`).join(', '));
    $('#allocation-legend').innerHTML=items.map(([name,value,color])=>`<div class="legend-row"><i style="--color:${color}"></i><span>${name}</span><span>${money(value)}</span></div>`).join('');
  }
  $$('[data-change]').forEach(el=>{const change=priceChange(el.dataset.change);el.textContent=percent(change);el.classList.toggle('positive',change>=0);el.classList.toggle('negative',change<0);});
  $$('[data-return]').forEach(el=>{const h=state.holdings[el.dataset.return],gain=(state.market[el.dataset.return].price-h.averageCost)*h.shares;el.textContent=(gain>=0?'+':'−')+money(Math.abs(gain));el.classList.toggle('positive',gain>=0);el.classList.toggle('negative',gain<0);});
  if (state.marketTicks!==lastMarketTick) {
    if ($('#watchlist')) $('#watchlist').innerHTML=watchlist();
    if ($('#main-chart')) $('#main-chart').innerHTML=marketChart();
    lastMarketTick=state.marketTicks;
  }
  refreshTrade();
}

function toggleNavigation(open) {
  $('.sidebar').classList.toggle('open', open);
  $('[data-action="menu"]').setAttribute('aria-expanded', String(open));
}
function updateSound() {
  const btn=$('#sound-button');if(!btn)return;
  btn.innerHTML=icon(settings.sound?'sound':'mute','',16);btn.setAttribute('aria-label',settings.sound?'Mute sound':'Enable sound');btn.title=settings.sound?'Mute sound':'Enable sound';
}
function showGuide() {
  showDialog('Your first fortune starts here.',`<p>You begin with <strong>$2,500 and a Coffee Cart</strong>. Your businesses are already earning.</p><ol><li><strong>Close deals.</strong> Use the overview button for instant cash, once every ${DEAL_COOLDOWN} second${DEAL_COOLDOWN === 1 ? "" : "s"}. Deal upgrades and permanent bonuses raise its value.</li><li><strong>Reinvest.</strong> Open more businesses or add ${upgradeIncomePercent}% output with each upgrade. Upgrade prices scale with your locations; new locations include the cost of inherited upgrades. Rent from property adds another stream of income.</li><li><strong>Play the market.</strong> Buy and sell fictional stocks. Every share pays dividends, but prices can fall.</li><li><strong>Build a legacy.</strong> Earn $1M in a run to prestige, with up to ${MAX_PRESTIGE_GAIN} points per run. Your first prestige point adds 20% income; later points add smaller bonuses. Collect 25 points to establish a dynasty. The first dynasty point doubles income; later points have diminishing returns.</li></ol><p>Progress saves in this browser every 5 seconds. Return later to collect up to <strong>8 hours of offline income</strong>. Export a backup in Settings to take your empire with you.</p>`,`<button class="button primary" data-action="close-dialog">Let’s build something</button>`);
}
function showSettings() {
  showDialog('Your game, your way.',`<div class="settings-row"><div><strong>Sound effects</strong><p>A little feedback for every good move.</p></div><button class="button outline" data-action="settings-sound">${settings.sound?'On':'Off'}</button></div><div class="settings-row"><div><strong>Local autosave</strong><p>${storageAvailable?'Your progress stays in this browser.':'Storage unavailable. Export a backup.'}</p></div><button class="button outline" data-action="save">Save now</button></div><div class="settings-buttons"><button class="button outline" data-action="export">${icon('download','',14)} Export save</button><button class="button outline" data-action="import">${icon('upload','',14)} Import save</button></div><p class="settings-warning">Saves are specific to this browser and address. Keep an exported backup before clearing browser data or switching devices.</p><div class="settings-row"><div><strong>Start from scratch</strong><p>Erase all progress, prestige, and dynasties.</p></div><button class="button danger" data-action="reset">Reset game</button></div>`);
}
function exportSave() {
  save();
  const blob=new Blob([JSON.stringify({game:'fortune-foundry',version:1,state},null,2)],{type:'application/json'});
  const link=document.createElement('a'),url=URL.createObjectURL(blob);
  link.href=url;link.download=`fortune-foundry-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Your save file is ready.');
}
function confirmPrestige(isDynasty=false) {
  const gain=isDynasty?dynastyGain(state):prestigeGain(state);if(!gain)return;
  const nextState={...state,prestigePoints:isDynasty?0:state.prestigePoints+gain,dynastyPoints:isDynasty?state.dynastyPoints+gain:state.dynastyPoints};
  showDialog(isDynasty?'A dynasty begins with you.':'Ready for your next chapter?',`<p>You will gain <strong>${gain} ${isDynasty?'dynasty':'prestige'} point${gain===1?'':'s'}</strong>.</p><p>${isDynasty?'Your cash, assets, upgrades, and prestige points will reset. Dynasty points and lifetime statistics remain.':'Your cash, businesses, properties, stocks, and cash upgrades will reset. Prestige points, dynasty points, and lifetime statistics remain.'}</p><p>Your new permanent income multiplier will be <strong>${totalMultiplier(nextState).toFixed(2)}×</strong>. Each additional point has a smaller effect; dynasty and prestige bonuses multiply together.</p>`,`<button class="button outline" data-action="close-dialog">Keep building</button><button class="button gold-button" data-action="${isDynasty?'confirm-ascend':'confirm-prestige'}">${isDynasty?'Found dynasty':'Forge legacy'}</button>`);
}

document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]');if(!button||button.disabled)return;
  accrue();
  const {action,id,value}=button.dataset;
  if(button.tagName==='A')event.preventDefault();
  if(action==='work') {
    const result=work(state);refreshLive();
    if(!result.ok)return;
    beep();
    const pop=document.createElement('span');pop.className='cash-pop';pop.textContent='+'+money(result.amount);
    const rect=button.getBoundingClientRect();pop.style.left=(event.clientX||rect.left+rect.width/2)+'px';pop.style.top=(event.clientY||rect.top)+'px';document.body.append(pop);setTimeout(()=>pop.remove(),1000);
    setTimeout(()=>{accrue();refreshLive();},DEAL_COOLDOWN*1000+10);
  }
  if(action==='buy-business')resultAction(buyBusiness(state,id,purchaseQuantity));
  if(action==='upgrade-business')resultAction(upgradeBusiness(state,id));
  if(action==='buy-property')resultAction(buyProperty(state,id));
  if(action==='buy-upgrade')resultAction(buyUpgrade(state,id));
  if(action==='purchase-quantity'){purchaseQuantity=Number(value);renderPage();}
  if(action==='select-stock'){selectedStock=id;renderPage();}
  if(action==='trade-side'){tradeSide=value;renderPage();}
  if(action==='trade-quantity'){
    tradeQuantity=value==='Max'?Math.max(1,Math.min(1000,tradeSide==='buy'?Math.floor(state.cash/state.market[selectedStock].price):state.holdings[selectedStock].shares)):Number(value);
    $('#trade-quantity').value=tradeQuantity;refreshTrade();
  }
  if(action==='execute-trade')resultAction(tradeStock(state,selectedStock,tradeSide,tradeQuantity));
  if(action==='prestige')confirmPrestige();
  if(action==='ascend')confirmPrestige(true);
  if(action==='confirm-prestige'||action==='confirm-ascend'){$('#dialog').close();resultAction(action==='confirm-prestige'?prestige(state):ascend(state));}
  if(action==='guide')showGuide();
  if(action==='settings')showSettings();
  if(action==='close-dialog')$('#dialog').close();
  if(action==='save')save(false);
  if(action==='sound'||action==='settings-sound'){settings.sound=!settings.sound;updateSound();save();beep();if(action==='settings-sound')showSettings();}
  if(action==='export')exportSave();
  if(action==='import')$('#import-file').click();
  if(action==='reset')showDialog('Start a new story?',`<p>This permanently erases your current empire, prestige points, and dynasties from this browser.</p><p>Export a save first if you want to keep a backup.</p>`,`<button class="button outline" data-action="close-dialog">Keep my empire</button><button class="button danger" data-action="confirm-reset">Erase and restart</button>`);
  if(action==='confirm-reset'){state=createGame();lastTick=Date.now();lastMarketTick=-1;save();$('#dialog').close();location.hash='overview';route='overview';renderPage();toast('A fresh start. Your first Coffee Cart is open.');}
  if(action==='menu')toggleNavigation(!$('.sidebar').classList.contains('open'));
  if(action==='close-menu')toggleNavigation(false);
});
document.addEventListener('input',event=>{if(event.target.id==='trade-quantity'){tradeQuantity=Number(event.target.value);refreshTrade();}});
document.addEventListener('keydown',event=>{if(event.key==='Escape')toggleNavigation(false);});
window.addEventListener('hashchange',()=>{
  const next=location.hash.slice(1);if(!pageInfo[next])return;
  route=next;toggleNavigation(false);renderPage();window.scrollTo({top:0,behavior:'instant'});
});
$('#dialog').addEventListener('click',event=>{if(event.target===$('#dialog')){const r=$('#dialog').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('#dialog').close();}});
$('#import-file').addEventListener('change',async event=>{
  const file=event.target.files[0];event.target.value='';if(!file)return;
  try{
    if(file.size>2e6)throw new Error('Save file is too large.');
    const data=JSON.parse(await file.text());
    if(data.game!=='fortune-foundry'||data.version!==1||!data.state||typeof data.state!=='object'||!Number.isFinite(data.state.cash)||!data.state.businesses)throw new Error('Choose a valid Fortune Foundry save file.');
    const imported=hydrateGame(data.state);
    showDialog('Restore this empire?',`<p>This save contains <strong>${money(netWorth(imported))}</strong> in net worth and <strong>${integer(imported.prestigePoints)} prestige points</strong>.</p><p>Restoring replaces your current local progress.</p>`,`<button class="button outline" data-action="close-dialog">Cancel</button><button class="button primary" id="confirm-import">Restore save</button>`);
    $('#confirm-import').addEventListener('click',()=>{state=imported;advance(state,Math.max(0,(Date.now()-state.lastSaved)/1000));lastTick=Date.now();lastMarketTick=-1;save();$('#dialog').close();renderPage();toast('Your empire has been restored.');},{once:true});
  }catch(error){toast(error.message||'This save file could not be read.',true);}
});

function tick() {
  const now=Date.now();accrue(now);
  refreshLive();
  if(now-lastSave>=5000)save();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){tick();save();}else tick();});
window.addEventListener('pagehide',()=>{tick();save();});
shell();
save();
setInterval(tick,1000);
if(loadError)toast('A saved game could not be loaded. A fresh empire is ready.',true);
if(offline)showDialog('Your empire kept busy.',`<p>Welcome back, Founder. Your investments worked for ${timeLabel(offline.seconds)} while you were away.</p><div class="offline-amount">+${money(offline.earned)}</div><p>in passive earnings${offline.capped?' · 8-hour offline limit applied':''}.</p>`,`<button class="button primary" data-action="close-dialog">Back to building</button>`);
