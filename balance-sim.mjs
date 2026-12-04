// Deterministic pacing benchmark against the actual economy.
// It reinvests in the best affordable marginal payback, with at most two
// investment actions per second. This idealized strategy trades no stocks;
// results are a regression benchmark, not an upper bound for every strategy.
import { pathToFileURL } from 'node:url';
import * as engine from './engine.mjs';

function effectiveIncome(state, acceptedClicksPerSecond) {
  return engine.incomePerSecond(state) + acceptedClicksPerSecond * engine.workValue(state);
}

function investmentChoices(state, acceptedClicksPerSecond) {
  const before = effectiveIncome(state, acceptedClicksPerSecond);
  const choices = [];
  const add = (cost, after, purchase) => {
    const gain = after - before;
    if (gain > 0 && Number.isFinite(cost / gain)) choices.push({ cost, payback: cost / gain, purchase });
  };
  for (const item of engine.BUSINESSES) {
    const business = state.businesses[item.id];
    if (business.owned < 1000) {
      const cost = engine.businessCost(state, item.id);
      business.owned++;
      const after = effectiveIncome(state, acceptedClicksPerSecond);
      business.owned--;
      add(cost, after, () => engine.buyBusiness(state, item.id));
    }
    if (business.owned && business.level < 50) {
      const cost = engine.businessUpgradeCost(state, item.id);
      business.level++;
      const after = effectiveIncome(state, acceptedClicksPerSecond);
      business.level--;
      add(cost, after, () => engine.upgradeBusiness(state, item.id));
    }
  }
  for (const item of engine.PROPERTIES) {
    const property = state.properties[item.id];
    if (property.owned >= 1000) continue;
    const cost = engine.propertyCost(state, item.id);
    property.owned++;
    const after = effectiveIncome(state, acceptedClicksPerSecond);
    property.owned--;
    add(cost, after, () => engine.buyProperty(state, item.id));
  }
  for (const item of engine.UPGRADES) {
    if (state.upgrades.includes(item.id)) continue;
    state.upgrades.push(item.id);
    const after = effectiveIncome(state, acceptedClicksPerSecond);
    state.upgrades.pop();
    add(item.cost, after, () => engine.buyUpgrade(state, item.id));
  }
  return choices.sort((a, b) => a.payback - b.payback);
}

export function simulateBalance({ duration = 3600, clicksPerSecond = 1, prestigeOnce = false, investmentActionsPerSecond = 2 } = {}) {
  if (!Number.isInteger(duration) || duration < 0 || !Number.isInteger(clicksPerSecond) || clicksPerSecond < 0 || !Number.isInteger(investmentActionsPerSecond) || investmentActionsPerSecond < 0) throw new Error('Simulation options must be non-negative integers.');
  const state = engine.createGame(1000);
  const acceptedClicksPerSecond = Math.min(clicksPerSecond, 1 / engine.DEAL_COOLDOWN);
  let firstEligibleAt = null, firstPrestige = null;
  const snapshots = [];
  for (let second = 0; second <= duration; second++) {
    for (let action = 0; action < investmentActionsPerSecond; action++) {
      const choice = investmentChoices(state, acceptedClicksPerSecond).find(choice => choice.cost <= state.cash);
      if (!choice) break;
      const result = choice.purchase();
      if (!result.ok) throw new Error(`Simulation investment failed: ${result.message}`);
    }
    if (firstEligibleAt === null && engine.prestigeGain(state) > 0) firstEligibleAt = second;
    if (prestigeOnce && firstPrestige === null && engine.prestigeGain(state) > 0) {
      firstPrestige = { second, points: engine.prestigeGain(state) };
      engine.prestige(state);
    }
    if ([900, 1800, 3600].includes(second) || firstPrestige && second === firstPrestige.second + 900) {
      snapshots.push({
        second, secondsAfterPrestige: firstPrestige ? second - firstPrestige.second : null,
        netWorth: engine.netWorth(state), cash: state.cash, runEarned: state.runEarned,
        incomePerSecond: engine.incomePerSecond(state), prestigePoints: state.prestigePoints,
      });
    }
    if (second === duration) break;
    // Repeated attempts intentionally call work(); the actual engine enforces
    // its cooldown rather than having the benchmark silently discard spam.
    for (let click = 0; click < clicksPerSecond; click++) engine.work(state);
    engine.advance(state, 1, () => .5);
  }
  return { clicksPerSecond, prestigeOnce, firstEligibleAt, firstPrestige, snapshots, totalClicks: state.totalClicks };
}

function report() {
  console.log('Fortune Foundry balance benchmark');
  console.log('Deterministic idealized reinvestment: at most 2 investment actions/second, no stock trades.');
  console.log('Not an upper bound on every possible trading strategy. Values shown in dollars.');
  const results = [];
  for (const clicksPerSecond of [0, 1, 5]) {
    for (const prestigeOnce of [false, true]) {
      const simulation = simulateBalance({ clicksPerSecond, prestigeOnce });
      results.push(simulation);
      const eligible = simulation.firstEligibleAt;
      console.log(`\n${clicksPerSecond === 0 ? 'Passive' : `${clicksPerSecond} click attempts/sec`} | ${prestigeOnce ? 'one prestige at first eligibility' : 'no prestige'} | first $1M: ${eligible === null ? 'not reached' : `${Math.floor(eligible / 60)}m ${eligible % 60}s`}`);
      console.table(simulation.snapshots.map(snapshot => ({
        time: `${Math.floor(snapshot.second / 60)}m ${snapshot.second % 60}s`,
        afterPrestige: snapshot.secondsAfterPrestige === null ? '—' : `${Math.floor(snapshot.secondsAfterPrestige / 60)}m ${snapshot.secondsAfterPrestige % 60}s`,
        netWorth: Math.round(snapshot.netWorth), cash: Math.round(snapshot.cash),
        passivePerSecond: Math.round(snapshot.incomePerSecond), prestigePoints: snapshot.prestigePoints,
      })));
    }
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(results, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) report();
