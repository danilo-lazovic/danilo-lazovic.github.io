'use strict';
// Plays one day from a list of actions and returns the same JSON shape as the reference command-line tool.
//
// Script: { actions: [ {wait: n}, {decide: {...}}, {exchange: n} ], paidBillIds: [], agentTipsDm: {} }
// Output: { shift, morning, truth, inboxAtDecision, decisions, exchanges }
// A script that cannot be played throws a ScriptError with .message and .actionIndex (-1 = whole script).

const core = require('../../assets/sluzba/core.js');

const NO_ACTION = -1;
const INT_MAX = 2147483647;
const INT_MIN = -2147483648;
const ACTION_KINDS = "'wait', 'decide' or 'exchange'";
const DECIDE_FIELDS = ['criminalId', 'estimateDm', 'officialLevyDm', 'actualChargeDm', 'stamp'];
const DECIDE_FIELD_LIST = 'criminalId, estimateDm, officialLevyDm, actualChargeDm and stamp';
const DECIDE_AMOUNTS = ['estimateDm', 'officialLevyDm', 'actualChargeDm'];

class ScriptError extends Error {
  // code is the rule error's stable code when a rule refused the move, null for a malformed script
  constructor(actionIndex, message, code) {
    super(message);
    this.name = 'ScriptError';
    this.actionIndex = actionIndex;
    this.code = code || null;
  }
}

// A malformed action (as opposed to a move the rules refuse).
class FormatFault extends Error {}

const isWhole = (v) => typeof v === 'number' && Number.isInteger(v);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Settings that make the reference tool's JSON reader refuse a value; its wording is kept.
function convertStamp(value, path) {
  if (typeof value === 'string') {
    const lower = value.toLowerCase();
    for (const name of Object.keys(core.Stamp)) if (name.toLowerCase() === lower) return name;
    throw new FormatFault(`Error converting value "${value}" to type 'Sluzba.Core.Stamp'. Path '${path}'.`);
  }
  if (value === null) throw new FormatFault(`Cannot convert null value to Sluzba.Core.Stamp. Path '${path}'.`);
  const shown = typeof value === 'boolean' ? (value ? 'True' : 'False') : String(value);
  throw new FormatFault(`Error converting value ${shown} to type 'Sluzba.Core.Stamp'. Path '${path}'.`);
}

function convertInt(value, path) {
  if (value > INT_MAX || value < INT_MIN) throw new FormatFault(`Could not convert to integer: ${value}. Path '${path}'.`);
  return value;
}

function optionalProperty(script, name, shape, test) {
  const v = script[name];
  if (v === undefined || v === null) return null;
  if (test(v)) return v;
  throw new ScriptError(NO_ACTION, `'${name}' must be ${shape}.`);
}

function readChoice(script) {
  const choice = { paidBillIds: [], agentTipsDm: {} };
  const bills = optionalProperty(script, 'paidBillIds', 'an array of bill ids', Array.isArray);
  for (const id of bills || []) {
    if (typeof id !== 'string') throw new ScriptError(NO_ACTION, "'paidBillIds' must hold bill ids as strings.");
    choice.paidBillIds.push(id);
  }
  const tips = optionalProperty(script, 'agentTipsDm', 'an object of field agent id to marks', isObject);
  for (const name of Object.keys(tips || {})) {
    const v = tips[name];
    if (!isWhole(v) || v > INT_MAX || v < INT_MIN)
      throw new ScriptError(NO_ACTION, `The tip for field agent '${name}' must be a whole number of marks.`);
    choice.agentTipsDm[name] = v;
  }
  return choice;
}

function perform(action, index, session, output) {
  if (!isObject(action)) throw new FormatFault('An action must be a JSON object such as {"wait": 30}.');
  const names = Object.keys(action);
  if (names.length !== 1) throw new FormatFault(`An action must have exactly one property: ${ACTION_KINDS}.`);
  const name = names[0];
  const value = action[name];

  switch (name) {
    case 'wait':
      if (!isWhole(value) || value < 0 || value > INT_MAX)
        throw new FormatFault("'wait' must be a whole number of minutes, zero or more.");
      session.advance(value);
      break;

    case 'exchange': {
      if (!isWhole(value)) throw new FormatFault("'exchange' must be a whole number of dinars.");
      const startedAt = session.minute;
      const receipt = session.exchangeDin(value);
      output.exchanges.push({
        minute: startedAt,
        rate: receipt.rateUsed,
        dinGiven: receipt.dinGiven,
        dmReceived: receipt.dmReceived
      });
      break;
    }

    case 'decide': {
      if (!isObject(value))
        throw new FormatFault("'decide' must be an object with criminalId, estimateDm, officialLevyDm, actualChargeDm and stamp.");
      const fields = Object.keys(value);
      for (const f of fields) {
        if (!DECIDE_FIELDS.includes(f))
          throw new FormatFault(`Unknown 'decide' property '${f}'; expected exactly ${DECIDE_FIELD_LIST}, written in that case.`);
      }
      for (const f of DECIDE_FIELDS) {
        if (!fields.includes(f))
          throw new FormatFault(`'decide' is missing the property '${f}'; expected exactly ${DECIDE_FIELD_LIST}.`);
      }
      if (typeof value.criminalId !== 'string') throw new FormatFault("'criminalId' must be a string.");
      for (const f of DECIDE_AMOUNTS) {
        if (!isWhole(value[f])) throw new FormatFault(`'${f}' must be a whole number written as a JSON number.`);
      }
      const base = `actions[${index}].decide.`;
      const estimateDm = convertInt(value.estimateDm, base + 'estimateDm');
      const officialLevyDm = convertInt(value.officialLevyDm, base + 'officialLevyDm');
      const actualChargeDm = convertInt(value.actualChargeDm, base + 'actualChargeDm');
      const stamp = convertStamp(value.stamp, base + 'stamp');

      // Taken before the decision: what the player could have read when choosing.
      const inbox = session.inbox.map((d) => d.id);
      const decidedAt = session.minute;
      const rate = session.currentRate;
      const envelope = session.decide({ criminalId: value.criminalId, estimateDm, officialLevyDm, actualChargeDm, stamp });
      output.inboxAtDecision[value.criminalId] = inbox;
      output.decisions.push({
        criminalId: envelope.criminalId,
        minute: decidedAt,
        rate,
        outcome: envelope.outcome,
        envelopeDm: envelope.dm,
        envelopeDin: envelope.din
      });
      break;
    }

    default:
      throw new FormatFault(`Unknown action '${name}'; expected ${ACTION_KINDS}.`);
  }
}

// What the reference tool treats as a fault of the script itself: bad actions and moves the rules refuse.
// Bad content is not one, and neither is a failure that is not an argument problem.
function isScriptFault(e) {
  if (e instanceof FormatFault) return true;
  return !!(e && e.name === 'SluzbaError' && !/^content/.test(e.code));
}

function run(day, script) {
  if (!isObject(script)) throw new ScriptError(NO_ACTION, "The script must be a JSON object with 'actions', 'paidBillIds' and 'agentTipsDm'.");
  for (const p of Object.keys(script)) {
    if (p !== 'actions' && p !== 'paidBillIds' && p !== 'agentTipsDm')
      throw new ScriptError(NO_ACTION, `Unknown script property '${p}'; expected 'actions', 'paidBillIds' or 'agentTipsDm'.`);
  }
  const actions = optionalProperty(script, 'actions', 'an array of actions', Array.isArray) || [];
  const choice = readChoice(script);

  const session = new core.DaySession(day);
  const output = { shift: null, morning: null, truth: {}, inboxAtDecision: {}, decisions: [], exchanges: [] };
  actions.forEach((action, i) => {
    try {
      perform(action, i, session, output);
    } catch (e) {
      if (isScriptFault(e)) throw new ScriptError(i, e.message, e.code);
      throw e;
    }
  });

  output.shift = session.endShift();
  try {
    output.morning = core.Settlement.settle(day, output.shift, choice);
  } catch (e) {
    // Settlement problems except an arithmetic overflow are reported as faults of the whole script.
    if (e && e.name === 'SluzbaError' && e.code !== 'overflow' && !/^content/.test(e.code))
      throw new ScriptError(NO_ACTION, e.message, e.code);
    throw e;
  }
  output.truth = core.trueEarnings(day);
  return output;
}

function errorJson(error) {
  return { error: error.message, actionIndex: error.actionIndex };
}

module.exports = { run, errorJson, ScriptError, NO_ACTION };
