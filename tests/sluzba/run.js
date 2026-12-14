'use strict';
// Plays every golden scenario through assets/sluzba/core.js and compares with what the reference tool printed.
//   node tests/sluzba/run.js          (no dependencies; exit code 1 on any mismatch)

const fs = require('fs');
const path = require('path');
const core = require('../../assets/sluzba/core.js');
const runner = require('./script-runner.js');
const { sweepTables } = require('./sweep.js');

const ASSETS = path.join(__dirname, '..', '..', 'assets', 'sluzba');
const GOLDEN = path.join(__dirname, 'golden');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

const dayJson = readJson(path.join(ASSETS, 'proba.json'));
const locJson = { sr: readJson(path.join(ASSETS, 'sr.json')), en: readJson(path.join(ASSETS, 'en.json')) };

let checks = 0;
const failures = [];
const fail = (what, detail) => { failures.push(what + (detail ? '\n    ' + detail : '')); };

// Structural equality that ignores key order; returns a description of the first difference or null.
function diff(a, b, where) {
  where = where || '$';
  if (a === b) return null;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object')
    return `${where}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${where}: array vs object`;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return `${where}: length ${a.length} != ${b.length}`;
    for (let i = 0; i < a.length; i++) { const d = diff(a[i], b[i], `${where}[${i}]`); if (d) return d; }
    return null;
  }
  const keys = new Set(Object.keys(a).concat(Object.keys(b)));
  for (const k of keys) {
    if (!(k in a)) return `${where}.${k}: missing in port`;
    if (!(k in b)) return `${where}.${k}: not in reference`;
    const d = diff(a[k], b[k], `${where}.${k}`);
    if (d) return d;
  }
  return null;
}

function expect(what, actual, expected) {
  checks++;
  const d = diff(actual, expected);
  if (d) fail(what, d + '\n    port:      ' + JSON.stringify(actual).slice(0, 400) + '\n    reference: ' + JSON.stringify(expected).slice(0, 400));
}

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach((k) => deepFreeze(o[k])); }
  return o;
}

// The reference messages carry the reader's position in the text, which a parsed object does not have.
const stripPosition = (m) => String(m).replace(/, line \d+, position \d+/g, '');

// ---- golden scenarios ----
const day = deepFreeze(core.DayLoader.fromObject(dayJson));
const files = fs.readdirSync(GOLDEN).filter((f) => /^\d{3}-.*\.json$/.test(f)).sort();
let rejected = 0;
for (const f of files) {
  const g = readJson(path.join(GOLDEN, f));
  let got;
  try {
    got = { exitCode: 0, output: runner.run(day, g.input), code: null };
  } catch (e) {
    if (e instanceof runner.ScriptError) got = { exitCode: 2, output: runner.errorJson(e), code: e.code };
    else { fail(f, 'unexpected exception: ' + (e && e.stack || e)); continue; }
  }
  if (got.exitCode === 2) rejected++;
  expect(f + ' (exit code)', got.exitCode, g.exitCode);
  if (g.exitCode === 2) {
    expect(f + ' (error)', { error: stripPosition(got.output.error), actionIndex: got.output.actionIndex },
      { error: stripPosition(g.output.error), actionIndex: g.output.actionIndex });
  } else {
    expect(f + ' (output)', JSON.parse(JSON.stringify(got.output)), g.output);
  }
  if (g.expectCode !== null) {
    checks++;
    if (got.code !== g.expectCode) fail(f + ' (error code)', `port threw ${got.code}, expected ${g.expectCode}`);
  }
}

// ---- sweep ----
const sweepGolden = readJson(path.join(GOLDEN, 'sweep.json'));
const sweepMine = sweepTables(dayJson);
for (const t of ['main', 'fee', 'salary']) {
  checks++;
  if (sweepMine[t].length !== sweepGolden[t].length) fail(`sweep ${t}`, `rows ${sweepMine[t].length} != ${sweepGolden[t].length}`);
  sweepGolden[t].forEach((row, i) => expect(`sweep ${t} row ${i + 1}`, sweepMine[t][i], row));
}

// ---- single rules ----
const unit = readJson(path.join(GOLDEN, 'unit.json'));
const errMessage = (f) => {
  try { return { ok: f() }; } catch (e) { return { error: e.message, type: e && e.name }; }
};
const compareResult = (what, mine, ref) => {
  if (ref.error !== undefined) expect(what, { error: mine.error }, { error: ref.error });
  else expect(what, mine, { ok: ref.ok });
};

// localisation
const tables = { sr: core.LocTable.fromObject(locJson.sr), en: core.LocTable.fromObject(locJson.en) };
const synthetic = {};
for (const e of unit.loc) if (e.table === 'synthetic' && e.args === null && e.key !== null && e.has) synthetic[e.key] = e.text;
tables.synthetic = core.LocTable.fromObject(synthetic);
for (const e of unit.loc) {
  const t = tables[e.table];
  const args = e.args === null ? undefined : e.args;
  expect(`loc ${e.table} has(${JSON.stringify(e.key)})`, t.has(e.key), e.has);
  expect(`loc ${e.table} get(${JSON.stringify(e.key)}, ${JSON.stringify(e.args)})`, t.get(e.key, args), e.text);
}
for (const e of unit.locLoad) {
  const r = errMessage(() => core.LocTable.fromObject(JSON.parse(e.json)).get('a'));
  checks++;
  if (r.error !== undefined && e.result.ok !== undefined) fail('locLoad ' + e.json, 'port rejects: ' + r.error);
  else if (r.error === undefined && e.result.ok === undefined) fail('locLoad ' + e.json, 'port accepts, reference rejects');
  else if (r.error === undefined) expect('locLoad ' + e.json, r.ok, e.result.ok.get);
}

// exchange
for (const e of unit.exchange) {
  compareResult(`exchange din=${e.din} rate=${e.rate} fee=${e.fee}`, errMessage(() => core.Exchange.dinToDm(e.din, e.rate, e.fee)), e.result);
}

// levy rules
const defs = { a: {}, b: { growBelowPercent: 20, resentAbovePercent: 35, refuseAbovePercent: 55 }, c: { growBelowPercent: 0, resentAbovePercent: 100, refuseAbovePercent: 100 } };
defs.a = { growBelowPercent: 20, resentAbovePercent: 40, refuseAbovePercent: 60 };
for (const [id, earnings, charge, stamp, outcome] of unit.levy) {
  expect(`levy ${id} earnings=${earnings} charge=${charge} ${stamp}`, core.LevyRules.outcome(charge, earnings, defs[id], stamp), outcome);
}
for (const [estimate, earnings, suspicious] of unit.audit) {
  expect(`audit estimate=${estimate} earnings=${earnings}`, core.LevyRules.auditSuspicious(estimate, earnings), suspicious);
}

// rate curve
const curve = new core.RateCurve(day.rate);
for (const [minute, result] of unit.rateAt) compareResult(`rateAt ${minute}`, errMessage(() => curve.dinPerDmAt(minute)), result);
for (const c of unit.rateCurves) {
  compareResult('rate curve ' + JSON.stringify(c.points), errMessage(() => new core.RateCurve(c.points).dinPerDmAt(1000)), c.result);
}
for (const [fee, minute, rate, min] of unit.minExchange) {
  const d = core.DayLoader.fromObject(dayJson);
  d.dealerFeePercent = fee;
  const s = new core.DaySession(d);
  s.advance(minute - d.shiftStartMinute);
  expect(`minExchange fee=${fee} minute=${minute}`, [s.currentRate, s.minExchangeDin === Infinity ? 'max' : String(s.minExchangeDin)], [rate, min]);
}

// day loading
for (const e of unit.loader) {
  let parsed;
  try { parsed = e.json === '<proba>' ? dayJson : JSON.parse(e.json); } catch (x) { parsed = undefined; }
  const r = parsed === undefined ? { error: 'not json' } : errMessage(() => core.DayLoader.fromObject(parsed));
  checks++;
  if (e.result.error !== undefined) {
    if (r.error === undefined) fail('loader ' + e.json.slice(0, 80), 'port accepts, reference rejects: ' + e.result.error);
    else if (r.type !== 'SluzbaError' && r.error !== 'not json') fail('loader ' + e.json.slice(0, 80), 'wrong error kind ' + r.type);
  } else if (r.error !== undefined) fail('loader ' + e.json.slice(0, 80), 'port rejects: ' + r.error);
  else expect('loader ' + e.json.slice(0, 80), JSON.parse(JSON.stringify(r.ok)), e.result.ok);
}
const criminalsForErrors = [
  { id: 'z', goodsId: 'nema', quantity: 1, costDm: 0 },
  { id: 'z', goodsId: 'benzin', quantity: 2147483647, costDm: 0 },
  { id: 'z', goodsId: 'benzin', quantity: 5, costDm: -2147483648 }
];
unit.trueEarnings.forEach((ref, i) => compareResult('trueEarnings ' + i, errMessage(() => core.trueEarningsDm(day, criminalsForErrors[i])), ref));

// ---- guards on the port itself ----
const source = fs.readFileSync(path.join(ASSETS, 'core.js'), 'utf8');
checks++;
if (/\?\?|\?\.[a-zA-Z(\[]|\*\*|\bBigInt\b|\basync\b|\bawait\b|\bimport\b\s|\bexport\b\s|\brequire\s*\(/.test(source.replace(/^\s*\/\*[\s\S]*?\*\//, '').replace(/\/\/.*$/gm, '')))
  fail('core.js syntax guard', 'uses syntax newer than ES2017, modules or require');

// the plain-script form defines a global
checks++;
{
  const vm = require('vm');
  const ctx = { self: {} };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  if (!ctx.SluzbaCore || typeof ctx.SluzbaCore.DaySession !== 'function') fail('script form', 'SluzbaCore global not defined');
}

// ---- summary ----
if (failures.length) {
  console.log(failures.slice(0, 40).join('\n'));
  if (failures.length > 40) console.log(`... and ${failures.length - 40} more`);
}
const total = files.length;
console.log(`${failures.length ? 'FAIL' : 'OK'}: ${total} golden scenarios (${rejected} rejected by the rules), ` +
  `sweep ${sweepGolden.main.length + sweepGolden.fee.length + sweepGolden.salary.length} rows, ` +
  `${unit.loc.length + unit.exchange.length + unit.levy.length + unit.audit.length} single-rule cases, ` +
  `${checks} checks, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
