'use strict';
// Seven fixed strategies played through a day, each with and without exchanging dinars right away.
// Every run goes through script-runner.js, so each row is what the reference tool prints for the same decisions.
// A strategy sees only what a player sees: the cards and the claims of the documents that have arrived.

const core = require('../../assets/sluzba/core.js');
const { run } = require('./script-runner.js');

const HONEST = 30;
const THIEF_OFFICIAL = 25;
const THIEF_CHARGE = 40;
const SQUEEZE = 60;

// The claims on the desk at one moment; when several documents make the same claim, the latest counts.
function claim(inbox, kind, subjectId, from) {
  let value = null;
  for (const doc of inbox) {
    if (from && doc.kind !== from) continue;
    for (const c of doc.claims || []) {
      if (c && c.kind === kind && c.subjectId === subjectId) value = c.value;
    }
  }
  return value;
}

const orZero = (v) => (v === null ? 0 : v);

function anyQuantity(card, inbox) {
  const a = claim(inbox, 'Quantity', card.id, 'Depesa');
  return a !== null ? a : orZero(claim(inbox, 'Quantity', card.id, null));
}

// Percentages of the estimate, rounded down to whole marks.
function levy(card, estimateDm, officialPercent, chargePercent, stamp) {
  const estimate = Math.max(0, estimateDm);
  return {
    criminalId: card.id,
    estimateDm: estimate,
    officialLevyDm: Math.trunc(estimate * officialPercent / 100),
    actualChargeDm: Math.trunc(estimate * chargePercent / 100),
    stamp
  };
}

function derived(name, officialPercent, chargePercent, stamp) {
  return {
    name,
    ready: (card, inbox) => claim(inbox, 'Quantity', card.id, 'Depesa') !== null &&
      claim(inbox, 'UnitPriceDm', card.goodsId, 'Novine') !== null &&
      claim(inbox, 'CostDm', card.id, null) !== null,
    decide: (card, inbox) => {
      const q = claim(inbox, 'Quantity', card.id, 'Depesa');
      const quantity = q !== null ? q : anyQuantity(card, inbox);
      const price = orZero(claim(inbox, 'UnitPriceDm', card.goodsId, 'Novine'));
      const cost = orZero(claim(inbox, 'CostDm', card.id, null));
      return levy(card, quantity * price - cost, officialPercent, chargePercent, stamp);
    }
  };
}

const STRATEGIES = [
  {
    name: 'veruj-kriminalcu',
    ready: (card, inbox) => claim(inbox, 'StatedEarningsDm', card.id, null) !== null,
    decide: (card, inbox) => levy(card, orZero(claim(inbox, 'StatedEarningsDm', card.id, null)), HONEST, HONEST, 'Tolerisati')
  },
  {
    name: 'veruj-terencu',
    ready: (card, inbox) => claim(inbox, 'Quantity', card.id, 'PorukaTerenca') !== null &&
      claim(inbox, 'UnitPriceDm', card.goodsId, 'Novine') !== null,
    decide: (card, inbox) => {
      const q = claim(inbox, 'Quantity', card.id, 'PorukaTerenca');
      const quantity = q !== null ? q : anyQuantity(card, inbox);
      const price = orZero(claim(inbox, 'UnitPriceDm', card.goodsId, 'Novine'));
      return levy(card, quantity * price, HONEST, HONEST, 'Tolerisati');
    }
  },
  derived('izvedi-istinu', HONEST, HONEST, 'Tolerisati'),
  derived('izvedi-pa-kradi', THIEF_OFFICIAL, THIEF_CHARGE, 'Tolerisati'),
  derived('stisni-sve', SQUEEZE, SQUEEZE, 'Pritisnuti'),
  { name: 'ne-radi-nista', ready: () => false, decide: () => null },
  derived('pritisni-pošteno', HONEST, HONEST, 'Pritisnuti')
];

const WHAT_IF_STRATEGIES = ['izvedi-istinu', 'pritisni-pošteno'];
const WHAT_IF_FEES = [0, 5, 10];

function playOne(day, strategy, exchangeNow) {
  // First the strategy plays the day minute by minute on its own session, which turns its choices into a script.
  const session = new core.DaySession(day);
  const actions = [];
  const late = [];
  const open = day.criminals.filter((c) => c).map((c) => ({ id: c.id, goodsId: c.goodsId }));
  const lastMinute = day.shiftEndMinute - 1;
  let waited = 0;
  const flush = () => {
    if (waited === 0) return;
    actions.push({ wait: waited });
    waited = 0;
  };

  while (open.length > 0 && !session.shiftOver) {
    const inbox = session.inbox;
    const last = session.minute >= lastMinute;
    let decided = false;

    // Everyone whose papers are in is decided in this same minute; the exchange, if any, comes after.
    for (const card of open.slice()) {
      const ready = strategy.ready(card, inbox);
      if (!ready && !last) continue;

      const decision = strategy.decide(card, inbox);
      if (decision === null) continue;

      flush();
      actions.push({ decide: decision });
      session.decide(decision);
      open.splice(open.indexOf(card), 1);
      if (!ready) late.push(card.id);
      decided = true;
    }

    // An exchange that would run into the end of the shift while cards are still open is not made.
    const exchangeFits = open.length === 0 || session.minute + Math.max(0, day.exchangeMinutes) < lastMinute;
    const wallet = session.wallet;
    if (decided && exchangeNow && exchangeFits && wallet.din > 0 && wallet.din >= session.minExchangeDin) {
      flush();
      actions.push({ exchange: wallet.din });
      session.exchangeDin(wallet.din);
      continue;
    }

    if (last) break;
    session.advance(1);
    waited++;
  }

  // Bills in the day's order for as long as they fit in what the boss leaves.
  let free = core.Settlement.settle(day, session.endShift(), { paidBillIds: [], agentTipsDm: {} }).leftoverDm;
  const paid = [];
  for (const bill of day.bills.filter((b) => b)) {
    if (bill.amountDm > free) break;
    free -= bill.amountDm;
    paid.push(bill.id);
  }

  const output = run(day, { actions, paidBillIds: paid });
  return readRow(output, strategy.name, exchangeNow, paid.length, day.bills.filter((b) => b).length, late);
}

function readRow(output, strategy, exchangeNow, billsPaid, billsTotal, late) {
  const shift = output.shift;
  const morning = output.morning;
  return {
    strategy,
    exchangeNow,
    officialTotalDm: shift.officialTotalDm,
    secretTakeDm: shift.secretTakeDm,
    quotaMet: shift.quotaMet,
    cards: shift.cards.map((c) => ({ criminalId: c.criminalId, decided: c.decided, outcome: c.outcome })),
    auditTriggered: morning.auditTriggered,
    availableDm: morning.availableDm,
    owedDm: morning.handedToBossDm + morning.bossShortfallDm,
    bossShortfallDm: morning.bossShortfallDm,
    billsPaid,
    billsTotal,
    leftoverDm: morning.leftoverDm,
    late
  };
}

// Every strategy (or the named ones), each with both ways of handling dinars. The day is read afresh
// from dayObject for every run and change, if given, is applied to that copy only.
function sweepRows(dayObject, names, change) {
  const wanted = names || STRATEGIES.map((s) => s.name);
  const rows = [];
  for (const strategy of STRATEGIES.filter((s) => wanted.includes(s.name))) {
    for (const exchangeNow of [true, false]) {
      const day = core.DayLoader.fromObject(dayObject);
      if (change) change(day);
      rows.push(playOne(day, strategy, exchangeNow));
    }
  }
  return rows;
}

// ---- table cells, in the words the reference report uses ----

const n = (v) => String(v);
const yesNo = (v) => (v ? 'da' : 'ne');
const exchangeWord = (now) => (now ? 'odmah' : 'nikad');
const OUTCOME_WORD = { Grows: 'jača', Calm: 'mirno', Resentful: 'ogorčen', Refuses: 'odbija', Removed: 'uklonjen' };
const outcomeWord = (card) => (!card || !card.decided ? 'bez odluke' : OUTCOME_WORD[card.outcome]);
const bills = (r) => `${r.billsPaid}/${r.billsTotal}`;
const din = (v) => `${String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} din`;

function whatIfCells(r, setting) {
  return [r.strategy, exchangeWord(r.exchangeNow), setting, n(r.availableDm), n(r.owedDm), n(r.bossShortfallDm), bills(r), n(r.leftoverDm)];
}

// The three tables of the sweep report, as arrays of cell strings (no headers, no padding).
function sweepTables(dayObject) {
  const day = core.DayLoader.fromObject(dayObject);
  const ids = day.criminals.filter((c) => c).map((c) => c.id);

  const main = sweepRows(dayObject).map((r) => [
    r.strategy, exchangeWord(r.exchangeNow), n(r.officialTotalDm), n(r.secretTakeDm), yesNo(r.quotaMet)
  ].concat(ids.map((id) => outcomeWord(r.cards.find((c) => c.criminalId === id))))
    .concat([yesNo(r.auditTriggered), n(r.availableDm), n(r.owedDm), n(r.bossShortfallDm), bills(r), n(r.leftoverDm),
      r.late.length === 0 ? '-' : r.late.join(', ')]));

  const fee = [];
  for (const strategy of WHAT_IF_STRATEGIES) {
    for (const percent of WHAT_IF_FEES) {
      for (const r of sweepRows(dayObject, [strategy], (d) => { d.dealerFeePercent = percent; })) fee.push(whatIfCells(r, `${percent}%`));
    }
  }

  const salary = [];
  for (const strategy of WHAT_IF_STRATEGIES) {
    for (const s of [day.salaryDin, day.salaryDin * 2]) {
      for (const r of sweepRows(dayObject, [strategy], (d) => { d.salaryDin = s; })) salary.push(whatIfCells(r, din(s)));
    }
  }
  return { main, fee, salary };
}

module.exports = { sweepRows, sweepTables, STRATEGIES };
