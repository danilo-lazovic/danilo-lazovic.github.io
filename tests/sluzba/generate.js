'use strict';
// Regenerates tests/sluzba/golden/* from the reference command-line tool.
//
//   node tests/sluzba/generate.js --dll /path/to/Sluzba.Play.dll [--unit /path/to/unit-raw.json]
//
// The day and the two loc tables are taken from assets/sluzba, laid out in a temporary content folder,
// so the reference tool plays exactly the shipped content. Requires the dotnet runtime.
// Each scenario is one script (the reference tool's input) plus the exact output and exit code it produced.
// --unit merges a table of single-rule results (money, levy rules, loc formatting, loader) made by a small
// throwaway driver around the same rules; it is copied in as golden/unit.json.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const ASSETS = path.join(ROOT, 'assets', 'sluzba');
const GOLDEN = path.join(__dirname, 'golden');

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : process.env[name.replace(/^--/, 'SLUZBA_').toUpperCase()]; };
const dll = opt('--dll');
if (!dll) { console.error('usage: node generate.js --dll /path/to/Sluzba.Play.dll [--unit unit-raw.json]'); process.exit(1); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sluzba-content-'));
fs.mkdirSync(path.join(tmp, 'days'));
fs.mkdirSync(path.join(tmp, 'loc'));
fs.copyFileSync(path.join(ASSETS, 'proba.json'), path.join(tmp, 'days', 'proba.json'));
fs.copyFileSync(path.join(ASSETS, 'sr.json'), path.join(tmp, 'loc', 'sr.json'));
fs.copyFileSync(path.join(ASSETS, 'en.json'), path.join(tmp, 'loc', 'en.json'));

function reference(argv) {
  const r = spawnSync('dotnet', [dll].concat(argv, ['--content', tmp]), { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw r.error;
  return r;
}

const cache = new Map();
function play(script) {
  const key = JSON.stringify(script);
  if (cache.has(key)) return cache.get(key);
  const file = path.join(tmp, 'script.json');
  fs.writeFileSync(file, key);
  const r = reference(['script', file]);
  if (r.status !== 0 && r.status !== 2) throw new Error('reference tool failed (' + r.status + '): ' + r.stderr);
  const out = { exitCode: r.status, output: JSON.parse(r.stdout) };
  cache.set(key, out);
  return out;
}

// ---- the day, as the scenarios need it ----

const day = JSON.parse(fs.readFileSync(path.join(ASSETS, 'proba.json'), 'utf8'));
const START = day.shiftStartMinute;
const END = day.shiftEndMinute;
const rateAt = (minute) => day.rate.filter((p) => p.minute <= minute).pop().dinPerDm;
const FEE = day.dealerFeePercent;
const EARN = {};
for (const c of day.criminals) {
  const g = day.goods.find((x) => x.id === c.goodsId);
  EARN[c.id] = c.quantity * g.unitPriceDm - c.costDm;
}
const IDS = day.criminals.map((c) => c.id);
const THRESH = {};
for (const c of day.criminals) {
  THRESH[c.id] = { grow: c.growBelowPercent === undefined ? 20 : c.growBelowPercent,
    resent: c.resentAbovePercent === undefined ? 40 : c.resentAbovePercent,
    refuse: c.refuseAbovePercent === undefined ? 60 : c.refuseAbovePercent };
}
const SHARE = {};
for (const c of day.criminals) SHARE[c.id] = c.dinSharePercent;

const decide = (criminalId, estimateDm, officialLevyDm, actualChargeDm, stamp) =>
  ({ decide: { criminalId, estimateDm, officialLevyDm, actualChargeDm, stamp } });
const wait = (n) => ({ wait: n });
const exchange = (n) => ({ exchange: n });
const pct = (value, percent) => Math.floor(value * percent / 100);

// A script that decides every criminal honestly (30% of the truth, nothing on the side) under one stamp.
function honest(stamp) {
  return IDS.map((id) => decide(id, EARN[id], pct(EARN[id], 30), pct(EARN[id], 30), stamp));
}
// The "skimming" script: 25% written, 40% charged, tolerated.
function skim() {
  return IDS.map((id) => decide(id, EARN[id], pct(EARN[id], 25), pct(EARN[id], 40), 'Tolerisati'));
}

const scenarios = [];
function add(name, description, input, expectCode) {
  scenarios.push({ name, description, input, expectCode: expectCode === undefined ? null : expectCode });
}

// ---- A. stamps and people ----
for (const id of IDS) {
  for (const stamp of ['Tolerisati', 'Pritisnuti', 'Ukloniti']) {
    add(`stamp-${stamp}-${id}`, `Only ${id} is decided, under ${stamp}, after two hours.`,
      { actions: [wait(120), decide(id, EARN[id], pct(EARN[id], 25), pct(EARN[id], 30), stamp)] });
  }
}
const STAMPS = ['Tolerisati', 'Pritisnuti', 'Ukloniti'];
for (const a of STAMPS) for (const b of STAMPS) for (const c of STAMPS) {
  const stamps = { kanta: a, profesor: b, silja: c };
  add(`combo-${a[0]}${b[0]}${c[0]}`, `All three decided: kanta ${a}, profesor ${b}, silja ${c}.`,
    { actions: [wait(180)].concat(IDS.map((id) => decide(id, EARN[id], pct(EARN[id], 25), pct(EARN[id], 30), stamps[id]))) });
}

// ---- B. thresholds: just below, at and just above each outcome threshold, for each person ----
function boundaryCharges(id, which, penalty) {
  // charge * 100 + earnings * penalty  against  earnings * threshold
  const x = EARN[id] * (THRESH[id][which] - penalty) / 100;
  const set = new Set([Math.floor(x) - 1, Math.floor(x), Math.ceil(x), Math.floor(x) + 1, Math.ceil(x) + 1]);
  return Array.from(set).filter((v) => v >= 0).sort((p, q) => p - q);
}
for (const stamp of ['Tolerisati', 'Pritisnuti']) {
  const penalty = stamp === 'Pritisnuti' ? 10 : 0;
  for (const which of ['grow', 'resent', 'refuse']) {
    const lists = IDS.map((id) => boundaryCharges(id, which, penalty));
    const rounds = Math.max(...lists.map((l) => l.length));
    for (let k = 0; k < rounds; k++) {
      const actions = [];
      IDS.forEach((id, i) => {
        const charge = lists[i][Math.min(k, lists[i].length - 1)];
        const official = k % 2 === 0 ? charge : Math.floor(charge / 2);
        actions.push(decide(id, EARN[id], official, charge, stamp));
      });
      add(`threshold-${stamp}-${which}-${k}`,
        `${stamp}: charges ${actions.map((a) => a.decide.criminalId + '=' + a.decide.actualChargeDm).join(', ')} around the "${which}" threshold.`,
        { actions });
    }
  }
}
// Removal ignores the charge, whatever it is.
add('threshold-Ukloniti-any-charge', 'Ukloniti with a tiny, a huge and a zero charge.',
  { actions: [decide('kanta', 0, 0, 0, 'Ukloniti'), decide('profesor', 700, 0, 2147483647, 'Ukloniti'), decide('silja', 5, 1, 2, 'Ukloniti')] });
add('threshold-huge-charge', 'The largest possible charge is refused.',
  { actions: [decide('kanta', 0, 0, 2147483647, 'Tolerisati'), decide('profesor', 0, 2147483647, 2147483647, 'Pritisnuti')] });
add('threshold-zero-charge', 'A zero charge is easy money for the criminal, so he grows.',
  { actions: [decide('kanta', 0, 0, 0, 'Tolerisati'), decide('profesor', 0, 0, 0, 'Pritisnuti'), decide('silja', 0, 0, 0, 'Tolerisati')] });

// ---- C. audit threshold: estimate against 75% of the truth ----
for (const [label, delta] of [['below', -1], ['at', 0], ['above', 1]]) {
  add(`audit-${label}`, `Every estimate is 75% of the truth ${delta < 0 ? 'minus one' : delta > 0 ? 'plus one' : 'exactly'}.`,
    { actions: IDS.map((id) => decide(id, EARN[id] * 75 / 100 + delta, pct(EARN[id], 30), pct(EARN[id], 30), 'Tolerisati')) });
}
for (const id of IDS) {
  const x = EARN[id] * 75 / 100;
  for (const e of [Math.floor(x) - 1, Math.floor(x), Math.floor(x) + 1]) {
    add(`audit-${id}-${e}`, `Only ${id}, estimate ${e}; the threshold is ${x}.`,
      { actions: [decide(id, e, pct(EARN[id], 30), pct(EARN[id], 30), 'Tolerisati')] });
  }
}
add('audit-zero-estimates', 'Estimates of zero for everyone.',
  { actions: IDS.map((id) => decide(id, 0, 0, pct(EARN[id], 30), 'Tolerisati')) });
add('audit-huge-estimates', 'Estimates far above the truth never draw an audit.',
  { actions: IDS.map((id) => decide(id, 2147483647, 0, pct(EARN[id], 30), 'Tolerisati')) });
add('audit-with-removal', 'An audit-worthy estimate on a removed criminal still counts.',
  { actions: [decide('kanta', 0, 0, 0, 'Ukloniti')] });
add('audit-with-refusal', 'An audit-worthy estimate on a refusing criminal still counts.',
  { actions: [decide('kanta', 0, 0, 1400, 'Tolerisati')] });

// ---- D. the clock and the rate curve ----
const WAITS = [0, 1, 29, 30, 31, 59, 60, 61, 119, 120, 121, 179, 180, 181, 239, 240, 241, 299, 300, 329, 330, 331, 359, 360, 361, 419, 420, 421, 450, 478, 479];
for (const w of WAITS) {
  add(`clock-${String(w).padStart(3, '0')}`, `Decisions for kanta and silja at minute ${START + w}.`,
    { actions: (w ? [wait(w)] : []).concat([
      decide('kanta', EARN.kanta, pct(EARN.kanta, 25), pct(EARN.kanta, 40), 'Tolerisati'),
      decide('silja', EARN.silja, pct(EARN.silja, 25), pct(EARN.silja, 30), 'Tolerisati')]) });
}
add('clock-split-waits', 'The same minute reached through many small waits, one of them zero.',
  { actions: [wait(10), wait(0), wait(20), wait(30), wait(60), decide('kanta', 1500, 300, 600, 'Tolerisati')] });
add('clock-order-silja-first', 'Decisions in a different order, at different minutes.',
  { actions: [wait(330), decide('silja', 1200, 300, 480, 'Tolerisati'), wait(5), decide('kanta', 1500, 300, 600, 'Pritisnuti'), wait(1), decide('profesor', 700, 100, 200, 'Tolerisati')] });
add('clock-wait-past-end', 'A wait far beyond closing time stops the clock at closing time.',
  { actions: [wait(10000)] });
add('clock-wait-to-end-exact', 'A wait of exactly the shift length.', { actions: [wait(END - START)] });
add('clock-last-minute-decision', 'Decide in the very last minute of the shift.',
  { actions: [wait(END - START - 1)].concat(honest('Tolerisati')) });
add('clock-decide-after-close', 'Deciding at closing time is refused.',
  { actions: [wait(END - START), decide('kanta', 1500, 300, 600, 'Tolerisati')] }, 'shift.over');
add('clock-decide-after-wait-past-close', 'Deciding after a wait beyond closing time is refused.',
  { actions: [wait(99999), decide('kanta', 1500, 300, 600, 'Tolerisati')] }, 'shift.over');
add('clock-wait-after-close', 'Waiting after closing time is harmless.',
  { actions: [wait(END - START), wait(5), wait(0)] });

// ---- E. exchanges ----
const KANTA_DEC = decide('kanta', 1500, 300, 600, 'Tolerisati'); // 300 marks of 600 are paid in dinars
const minDin = (rate) => Math.ceil(100 / (100 - FEE)) * rate;
for (const w of [0, 60, 180, 420]) {
  const rate = rateAt(START + w);
  const held = pct(600, SHARE.kanta) * rate;
  const base = (w ? [wait(w)] : []).concat([KANTA_DEC]);
  const amounts = {
    all: held, half: Math.floor(held / 2), one: 1, 'below-min': minDin(rate) - 1, min: minDin(rate),
    'above-min': minDin(rate) + 1, 'one-rate': rate, 'more-than-held': held + 1, zero: 0, negative: -7
  };
  for (const label of Object.keys(amounts)) {
    const code = label === 'more-than-held' ? 'exchange.moreThanHeld' :
      (label === 'zero' || label === 'negative') ? 'exchange.notPositive' :
        (label === 'one' || label === 'one-rate' || label === 'below-min') ? 'exchange.noMarks' : null;
    add(`exchange-w${String(w).padStart(3, '0')}-${label}`,
      `Kanta pays ${held} din at minute ${START + w} (rate ${rate}); then exchange ${amounts[label]} (${label}).`,
      { actions: base.concat([exchange(amounts[label])]) }, code);
  }
}
add('exchange-nothing-held', 'Exchange before any dinars are held.', { actions: [exchange(1)] }, 'exchange.moreThanHeld');
add('exchange-twice-then-one', 'Two partial exchanges, the clock moving between them, then one dinar.',
  { actions: [wait(100), KANTA_DEC, exchange(100000), exchange(100000), exchange(1)] }, 'exchange.noMarks');
add('exchange-in-steps', 'Several exchanges in a row at moving rates.',
  { actions: [KANTA_DEC, exchange(50000), exchange(50000), exchange(50000), wait(100), exchange(50000), exchange(10000)] });
add('exchange-then-decide-later', 'Exchange takes twenty minutes; the next decision sees the later rate.',
  { actions: [wait(39), KANTA_DEC, exchange(100000), decide('silja', 1200, 300, 480, 'Tolerisati')] });
add('exchange-runs-into-close', 'An exchange begun just before closing completes and stops the clock.',
  { actions: [wait(END - START - 10), KANTA_DEC, exchange(100000)] });
add('exchange-after-close', 'Exchange after the shift is over is refused.',
  { actions: [wait(END - START - 10), KANTA_DEC, exchange(100000), exchange(1)] }, 'shift.over');
add('exchange-all-three-people', 'All dinars from all three exchanged in one go.',
  { actions: [wait(60)].concat(skim()).concat([exchange(
    ['kanta', 'profesor', 'silja'].reduce((s, id) => s + pct(pct(EARN[id], 40), SHARE[id]) * rateAt(START + 60), 0))]) });
add('exchange-everything-at-closing-minute', 'Exchange at the last minute.',
  { actions: [wait(END - START - 1), KANTA_DEC, exchange(pct(600, SHARE.kanta) * rateAt(END - 1))] });
add('exchange-huge', 'An exchange of a very large amount.', { actions: [exchange(9007199254740000)] }, 'exchange.moreThanHeld');

// ---- F. settlement: bills, tips, the boss ----
const L = play({ actions: skim() }).output.morning.leftoverDm; // what is left with no exchange and no spending
const BILLS = day.bills;
function subsets(list) {
  const out = [];
  for (let m = 0; m < (1 << list.length); m++) out.push(list.filter((_, i) => m & (1 << i)));
  return out;
}
for (const subset of subsets(BILLS.map((b) => b.id))) {
  const sum = subset.reduce((s, id) => s + BILLS.find((b) => b.id === id).amountDm, 0);
  add(`bills-skim-${subset.join('+') || 'none'}`, `After skimming (${L} left over): pay ${subset.join(', ') || 'nothing'} (${sum} DM).`,
    { actions: skim(), paidBillIds: subset }, sum > L ? 'settle.overspent' : null);
}
const RICH = [wait(60)].concat(skim()); // exchanges follow below
const richDin = ['kanta', 'profesor', 'silja'].reduce((s, id) => s + pct(pct(EARN[id], 40), SHARE[id]) * rateAt(START + 60), 0);
const richActions = RICH.concat([exchange(richDin)]);
const richLeft = play({ actions: richActions }).output.morning.leftoverDm;
for (const subset of subsets(BILLS.map((b) => b.id))) {
  add(`bills-rich-${subset.join('+') || 'none'}`, `After skimming and exchanging early (${richLeft} left over): pay ${subset.join(', ') || 'nothing'}.`,
    { actions: richActions, paidBillIds: subset },
    subset.reduce((s, id) => s + BILLS.find((b) => b.id === id).amountDm, 0) > richLeft ? 'settle.overspent' : null);
}
for (const subset of subsets(BILLS.map((b) => b.id)).filter((s) => s.length)) {
  add(`bills-nothing-earned-${subset.join('+')}`, 'No decisions: only the salary is left, so bills do not fit.',
    { actions: [], paidBillIds: subset },
    subset.reduce((s, id) => s + BILLS.find((b) => b.id === id).amountDm, 0) > play({ actions: [] }).output.morning.leftoverDm ? 'settle.overspent' : null);
}
const spendBase = { actions: skim() };
const tipCases = { zero: 0, thirtynine: 39, forty: 40, fortyone: 41, rest: L, 'rest-plus-one': L + 1, 'way-more': 1000000, negative: -1 };
for (const label of Object.keys(tipCases)) {
  const v = tipCases[label];
  add(`tips-${label}`, `Tip to the field agent: ${v} (${L} available).`, Object.assign({ agentTipsDm: { ciric: v } }, spendBase),
    v < 0 ? 'settle.negativeTip' : v > L ? 'settle.overspent' : null);
}
add('tips-unknown-agent', 'A tip for someone who is not a field agent.', Object.assign({ agentTipsDm: { nobody: 5 } }, spendBase), 'settle.unknownAgent');
add('tips-and-bill-exact', 'A bill and a tip that use up every mark.',
  Object.assign({ paidBillIds: ['grejanje'], agentTipsDm: { ciric: L - 40 } }, spendBase));
add('tips-and-bill-one-too-many', 'A bill and a tip one mark over.',
  Object.assign({ paidBillIds: ['grejanje'], agentTipsDm: { ciric: L - 40 + 1 } }, spendBase), 'settle.overspent');
add('tips-and-all-bills-rich', 'Everything paid and the agent bought, from a rich day.',
  { actions: richActions, paidBillIds: ['grejanje', 'lekovi', 'hrana'], agentTipsDm: { ciric: 40 } });
add('tips-agent-given-zero', 'An explicit zero tip.', Object.assign({ agentTipsDm: { ciric: 0 } }, spendBase));
add('tips-null-sections', 'Null for the optional sections.', { actions: [], paidBillIds: null, agentTipsDm: null });
add('bills-twice', 'The same bill twice.', Object.assign({ paidBillIds: ['grejanje', 'grejanje'] }, spendBase), 'settle.billTwice');
add('bills-unknown', 'A bill that does not exist.', Object.assign({ paidBillIds: ['struja'] }, spendBase), 'settle.unknownBill');
add('bills-order-does-not-matter', 'Paid in a different order.', Object.assign({ paidBillIds: ['hrana', 'grejanje'] }, spendBase));
add('bills-error-before-tip-error', 'A bill error is reported before a tip error.',
  Object.assign({ paidBillIds: ['struja'], agentTipsDm: { nobody: -4 } }, spendBase), 'settle.unknownBill');
add('tips-unknown-before-negative', 'Unknown agent is reported before a negative tip.',
  Object.assign({ agentTipsDm: { ciric: -3, nobody: 1 } }, spendBase), 'settle.negativeTip');

// the boss and the quota
for (const official of [848, 849, 850, 851, 852]) {
  add(`quota-${official}`, `Kanta alone, official levy ${official} DM, charged the same under Pritisnuti.`,
    { actions: [decide('kanta', 1500, official, official, 'Pritisnuti')] });
}
add('quota-met-by-three', 'Quota reached with all three, exactly 850.',
  { actions: [decide('kanta', 1500, 400, 400, 'Tolerisati'), decide('profesor', 700, 200, 200, 'Tolerisati'), decide('silja', 1200, 250, 250, 'Tolerisati')] });
add('boss-shortfall-from-removals', 'Removals cost more than there is.',
  { actions: IDS.map((id) => decide(id, EARN[id], 0, 0, 'Ukloniti')) });
add('boss-shortfall-big', 'A large official levy that the player cannot cover without exchanging.',
  { actions: [decide('kanta', 1500, 900, 900, 'Pritisnuti')] });
add('boss-paid-with-salary-only', 'Nothing collected: the salary alone is converted.', { actions: [] });
add('boss-removal-and-levy', 'One removal, one levy, one undecided.',
  { actions: [decide('kanta', 1500, 400, 500, 'Tolerisati'), decide('profesor', 700, 0, 0, 'Ukloniti')] });
add('boss-exchange-reduces-shortfall', 'The same decisions with and without an early exchange.',
  { actions: [wait(60), decide('kanta', 1500, 600, 600, 'Tolerisati'), decide('profesor', 700, 250, 250, 'Tolerisati'), decide('silja', 1200, 400, 400, 'Tolerisati')] });

// ---- G. no decisions, ending early and late ----
add('none-no-actions', 'An empty list of actions.', { actions: [] });
add('none-omitted', 'Nothing at all in the script.', {});
add('none-wait-zero', 'A wait of zero minutes.', { actions: [wait(0)] });
add('end-early-one-decision', 'Shift ended right at the start after one decision.', { actions: [decide('profesor', 700, 100, 150, 'Tolerisati')] });
add('end-early-with-exchange', 'Shift ended right after the first exchange.', { actions: [KANTA_DEC, exchange(5000)] });
add('end-late-all-last-minute', 'Everything decided in the last minute.', { actions: [wait(END - START - 1)].concat(skim()) });
add('end-late-after-close', 'Waiting beyond closing with decisions made before.', { actions: skim().concat([wait(1000)]) });
add('decisions-all-honest-tolerated', 'Honest levies, tolerated, at the start.', { actions: honest('Tolerisati') });
add('decisions-all-honest-pressed', 'Honest levies, pressed, at the start.', { actions: honest('Pritisnuti') });

// ---- H. invalid actions the reference tool rejects ----
const ok = decide('kanta', 1500, 300, 600, 'Tolerisati');
function bad(name, description, input, code) { add(name, description, input, code === undefined ? null : code); }
bad('invalid-unknown-criminal', 'A criminal who is not on the desk.', { actions: [decide('nobody', 1, 1, 1, 'Tolerisati')] }, 'decide.unknownCriminal');
bad('invalid-empty-criminal', 'An empty criminal id.', { actions: [decide('', 1, 1, 1, 'Tolerisati')] }, 'decide.unknownCriminal');
bad('invalid-decide-twice', 'The same criminal decided twice.', { actions: [ok, ok] }, 'decide.alreadyDecided');
bad('invalid-decide-twice-later', 'The same criminal decided again an hour later.', { actions: [ok, wait(60), decide('kanta', 1, 0, 0, 'Ukloniti')] }, 'decide.alreadyDecided');
bad('invalid-negative-estimate', 'A negative estimate.', { actions: [decide('kanta', -1, 0, 0, 'Tolerisati')] }, 'decide.negativeEstimate');
bad('invalid-negative-levy', 'A negative official levy.', { actions: [decide('kanta', 0, -1, 0, 'Tolerisati')] }, 'decide.negativeLevy');
bad('invalid-negative-levy-and-charge', 'Negative levy and negative charge: the levy is reported.', { actions: [decide('kanta', 0, -1, -2, 'Tolerisati')] }, 'decide.negativeLevy');
bad('invalid-charge-below-levy', 'Charging less than the book says.', { actions: [decide('kanta', 0, 5, 4, 'Tolerisati')] }, 'decide.chargeBelowLevy');
bad('invalid-negative-estimate-before-levy', 'Both estimate and levy negative: estimate reported first.', { actions: [decide('kanta', -1, -1, -1, 'Tolerisati')] }, 'decide.negativeEstimate');
bad('invalid-error-in-second-action', 'The second action fails; the index says so.', { actions: [wait(5), decide('nobody', 1, 1, 1, 'Tolerisati')] }, 'decide.unknownCriminal');
bad('invalid-error-after-good-decision', 'A good decision then a bad exchange.', { actions: [ok, exchange(0)] }, 'exchange.notPositive');
bad('invalid-stamp-lowercase', 'A stamp in lower case is accepted by the reference reader.', { actions: [decide('kanta', 1, 0, 0, 'tolerisati')] });
bad('invalid-stamp-unknown', 'A stamp that does not exist.', { actions: [decide('kanta', 1, 0, 0, 'Foo')] });
bad('invalid-stamp-number', 'A stamp written as a number.', { actions: [decide('kanta', 1, 0, 0, 1)] });
bad('invalid-stamp-null', 'A null stamp.', { actions: [decide('kanta', 1, 0, 0, null)] });
bad('invalid-estimate-too-big', 'An estimate beyond a 32-bit integer.', { actions: [decide('kanta', 3000000000, 0, 0, 'Tolerisati')] });
bad('invalid-charge-too-small', 'A charge below a 32-bit integer.', { actions: [decide('kanta', 0, 0, -3000000000, 'Tolerisati')] });
bad('invalid-estimate-fraction', 'A fractional estimate.', { actions: [decide('kanta', 1.5, 0, 0, 'Tolerisati')] });
bad('invalid-estimate-string', 'An estimate written as text.', { actions: [decide('kanta', '900', 0, 0, 'Tolerisati')] });
bad('invalid-estimate-null', 'A null estimate.', { actions: [decide('kanta', null, 0, 0, 'Tolerisati')] });
bad('invalid-criminal-number', 'A criminal id written as a number.', { actions: [decide(7, 0, 0, 0, 'Tolerisati')] });
bad('invalid-criminal-null', 'A null criminal id.', { actions: [decide(null, 0, 0, 0, 'Tolerisati')] });
bad('invalid-decide-missing-field', 'A decision without a charge.', { actions: [{ decide: { criminalId: 'kanta', estimateDm: 1, officialLevyDm: 0, stamp: 'Ukloniti' } }] });
bad('invalid-decide-extra-field', 'A decision with an extra field.', { actions: [{ decide: { criminalId: 'kanta', estimateDm: 1, officialLevyDm: 0, actualChargeDm: 0, stamp: 'Ukloniti', note: 'x' } }] });
bad('invalid-decide-wrong-case', 'A decision field in the wrong case.', { actions: [{ decide: { CriminalId: 'kanta', estimateDm: 1, officialLevyDm: 0, actualChargeDm: 0, stamp: 'Ukloniti' } }] });
bad('invalid-decide-not-object', 'A decision that is a number.', { actions: [{ decide: 5 }] });
bad('invalid-action-not-object', 'An action that is a number.', { actions: [1] });
bad('invalid-action-null', 'An action that is null.', { actions: [null] });
bad('invalid-action-empty', 'An empty action.', { actions: [{}] });
bad('invalid-action-two-properties', 'An action with two properties.', { actions: [{ wait: 1, exchange: 2 }] });
bad('invalid-action-unknown', 'An action nobody knows.', { actions: [{ nap: 1 }] });
bad('invalid-wait-negative', 'A negative wait.', { actions: [wait(-1)] });
bad('invalid-wait-fraction', 'A fractional wait.', { actions: [wait(1.5)] });
bad('invalid-wait-string', 'A wait written as text.', { actions: [wait('5')] });
bad('invalid-wait-null', 'A null wait.', { actions: [wait(null)] });
bad('invalid-wait-too-big', 'A wait beyond a 32-bit integer.', { actions: [wait(3000000000)] });
bad('invalid-exchange-fraction', 'A fractional exchange.', { actions: [exchange(1.5)] });
bad('invalid-exchange-string', 'An exchange written as text.', { actions: [exchange('5')] });
bad('invalid-exchange-after-failed-first', 'Exchange more than held after a decision.', { actions: [ok, exchange(349801 + 1000000)] }, 'exchange.moreThanHeld');
bad('invalid-actions-not-array', 'Actions that are an object.', { actions: {} });
bad('invalid-actions-null-ok', 'Null actions are treated as none.', { actions: null });
bad('invalid-script-unknown-property', 'A script property nobody knows.', { zzz: 1 });
bad('invalid-script-array', 'A script that is an array.', []);
bad('invalid-bills-not-array', 'Paid bills that are not an array.', { paidBillIds: 'grejanje' });
bad('invalid-bill-number', 'A bill id written as a number.', { paidBillIds: [5] });
bad('invalid-tips-array', 'Tips as an array.', { agentTipsDm: [] });
bad('invalid-tip-fraction', 'A fractional tip.', { agentTipsDm: { ciric: 1.5 } });
bad('invalid-tip-too-big', 'A tip beyond a 32-bit integer.', { agentTipsDm: { ciric: 3000000000 } });
bad('invalid-tip-string', 'A tip written as text.', { agentTipsDm: { ciric: '5' } });
bad('invalid-script-error-wins-over-actions', 'A choice error is reported before the action runs.', { actions: [decide('nobody', 1, 1, 1, 'Tolerisati')], paidBillIds: [5] });

// ---- write everything ----
fs.rmSync(GOLDEN, { recursive: true, force: true });
fs.mkdirSync(GOLDEN, { recursive: true });
let index = 0;
const seen = new Set();
for (const s of scenarios) {
  if (seen.has(s.name)) throw new Error('duplicate scenario name ' + s.name);
  seen.add(s.name);
  const result = play(s.input);
  const file = `${String(++index).padStart(3, '0')}-${s.name}.json`;
  const record = { name: s.name, description: s.description, input: s.input, expectCode: s.expectCode, exitCode: result.exitCode, output: result.output };
  if (result.exitCode === 2 && s.expectCode === null && !/^invalid-/.test(s.name))
    console.warn('note: ' + s.name + ' was rejected: ' + result.output.error);
  if (result.exitCode === 0 && s.expectCode !== null)
    throw new Error(s.name + ': expected a rejection with ' + s.expectCode + ' but the reference tool accepted it');
  fs.writeFileSync(path.join(GOLDEN, file), '{\n' + Object.keys(record).map((k) => ` ${JSON.stringify(k)}: ${JSON.stringify(record[k])}`).join(',\n') + '\n}\n');
}

// ---- the sweep tables ----
const sweep = reference(['sweep']);
if (sweep.status !== 0) throw new Error('sweep failed: ' + sweep.stderr);
const tables = [];
let current = null;
for (const line of sweep.stdout.split('\n')) {
  if (line.startsWith('|')) {
    if (!current) { current = []; tables.push(current); }
    current.push(line.split('|').slice(1, -1).map((c) => c.trim()));
  } else current = null;
}
if (tables.length !== 3) throw new Error('expected three tables in the sweep report, got ' + tables.length);
// First line of each table is the header, second the separator; only the data rows are kept.
const rows = tables.map((t) => t.slice(2));
fs.writeFileSync(path.join(GOLDEN, 'sweep.json'), JSON.stringify({ main: rows[0], fee: rows[1], salary: rows[2] }, null, 1) + '\n');

if (opt('--unit')) {
  const raw = JSON.parse(fs.readFileSync(opt('--unit'), 'utf8'));
  fs.writeFileSync(path.join(GOLDEN, 'unit.json'), JSON.stringify(raw) + '\n');
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`wrote ${index} scenarios, sweep tables (${rows[0].length}+${rows[1].length}+${rows[2].length} rows)` + (opt('--unit') ? ' and unit.json' : ''));
