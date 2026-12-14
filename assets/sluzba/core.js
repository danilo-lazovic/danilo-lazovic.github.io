/*
 * Sluzba core rules: one day of play, from the desk to the morning after.
 * No dependencies. Plain <script> (defines global SluzbaCore) or Node (require). ES2017.
 * All money is whole numbers (marks "Dm", dinars "Din"); time is whole game minutes.
 * There is no randomness. Values that exceed 2^53 (or int32 where noted) throw code "overflow".
 *
 * PUBLIC API  (SluzbaCore.X)
 *
 *   Stamp            { Tolerisati, Pritisnuti, Ukloniti }   (string values equal to the names)
 *   LevyOutcome      { Grows, Calm, Resentful, Refuses, Removed }   (string values equal to the names)
 *   MorningKeys      { OutcomeGrows, OutcomeCalm, ..., All[] }   loc keys used by the morning report
 *
 *   DayLoader.fromObject(obj) -> day        parsed day JSON in, normalised copy out (defaults applied,
 *                                           unknown members rejected). day = { id, introKey, shiftStartMinute,
 *                                           shiftEndMinute, quotaDm, salaryDin, dealerFeePercent, exchangeMinutes,
 *                                           removalCostDm, rate[{minute,dinPerDm}], goods[{id,nameKey,unitPriceDm}],
 *                                           criminals[{id,nameKey,goodsId,quantity,costDm,liePercent,dinSharePercent,
 *                                           growBelowPercent,resentAbovePercent,refuseAbovePercent}],
 *                                           fieldAgents[{id,nameKey,skimPercent,tipDm}],
 *                                           documents[{id,kind,arrivesAtMinute,titleKey,bodyKey,sourceAgentId,
 *                                           claims[{kind,subjectId,value}]}], bills[{id,nameKey,amountDm,consequenceKey}] }
 *   LocTable.fromObject(obj) -> loc         flat { key: text } object in
 *     loc.has(key) -> bool
 *     loc.get(key, args?) -> string         args: array of strings/numbers, "{0}" placeholders (.NET style, "{{" "}}"
 *                                           escapes apply only when args are given). Never throws: a missing key or
 *                                           text that does not fit the args gives the marker "[key]" with square
 *                                           brackets U+27E6 and U+27E7 (as in the original).
 *   RateCurve(points)                       step function; points [{minute,dinPerDm}] strictly increasing
 *     .dinPerDmAt(minute) -> number         rate of the last point at or before minute
 *   Exchange.dinToDm(din, dinPerDm, feePercent) -> { dinGiven, dmReceived, rateUsed }   whole marks only
 *   Wallet.create() -> { din: 0, dm: 0 }
 *   LevyRules.outcome(chargeDm, trueEarningsDm, criminal, stamp) -> LevyOutcome string
 *   LevyRules.auditSuspicious(estimateDm, trueEarningsDm) -> bool
 *   LevyRules.PressurePenaltyPercent (10), LevyRules.AuditTolerancePercent (25)
 *   trueEarningsDm(day, criminal) -> int    quantity * unit price - cost
 *   trueEarnings(day) -> { criminalId: dm }
 *
 *   new DaySession(day)                     one shift
 *     .minute            current game minute (read only)
 *     .shiftOver         true once the shift has ended or the closing minute is reached
 *     .wallet            copy { din, dm } of what the player holds
 *     .currentRate       dinars per mark now
 *     .minExchangeDin    smallest dinar amount that buys one mark now; Infinity if none does
 *     .inbox             documents that have arrived by now (array, arrival order)
 *     .advance(minutes) -> documents that arrived in (from, to]; the clock never passes the closing minute
 *     .decide({criminalId, estimateDm, officialLevyDm, actualChargeDm, stamp})
 *                        -> { criminalId, outcome, dm, din }   the envelope; the clock does not move
 *     .exchangeDin(din) -> { dinGiven, dmReceived, rateUsed }  moves the clock by day.exchangeMinutes
 *     .endShift() -> shift = { officialTotalDm, removalCostsDm, secretTakeDm, quotaDm, quotaMet, closingRate,
 *                        cash:{din,dm}, cards:[{criminalId, decided, outcome, auditSuspicious, officialLevyDm,
 *                        secretTakeDm}] }   idempotent: the same result object on later calls
 *
 *   Settlement.availableDm(day, shift) -> int   cash marks + all dinars and salary sold at closing rate
 *   Settlement.settle(day, shift, choice?) -> morning
 *       choice = { paidBillIds: [id], agentTipsDm: { agentId: marks } }
 *       morning = { availableDm, handedToBossDm, bossShortfallDm, removalCostsDm, spentAtHomeDm, tipsDm,
 *                   leftoverDm, auditTriggered, lines: [{ key, args: [string] }] }
 *       Line args are loc keys (criminal and agent names) or plain numbers as strings (shortfall);
 *       render with loc.get(key, args.map(a => loc.has(a) ? loc.get(a) : a)).
 *
 * ERRORS  Every failure is an Error with name "SluzbaError", a stable .code and an English .message
 * (the message is the original rule text). Codes:
 *   content  content.unknownGoods  rate.noPoints rate.nullPoint rate.belowOne rate.notIncreasing rate.beforeFirst
 *   time.backwards  shift.over  decide.unknownCriminal decide.alreadyDecided decide.negativeEstimate
 *   decide.negativeLevy decide.chargeBelowLevy decide.unknownStamp
 *   exchange.moreThanHeld exchange.notPositive exchange.badRate exchange.badFee
 *   exchange.noMarks (also .minDin, null when no amount buys a mark)
 *   settle.negativeCash settle.negativeRemovalCosts settle.unknownBill settle.billTwice settle.unknownAgent
 *   settle.negativeTip settle.overspent (also .spentDm .remainingDm) settle.unknownCriminal settle.unknownOutcome
 *   argument.null  argument.notInteger  overflow
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  else root.SluzbaCore = api;
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var INT_MIN = -2147483648;
  var INT_MAX = 2147483647;
  var LONG_LIMIT = 9007199254740991; // 2^53 - 1, the largest exactly representable whole number

  function SluzbaError(code, message, extra) {
    var e = new Error(message);
    e.name = 'SluzbaError';
    e.code = code;
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) e[k] = extra[k];
    return e;
  }

  function fail(code, message, extra) { throw SluzbaError(code, message, extra); }

  // ---- number guards ----

  function overflow() { return fail('overflow', 'Arithmetic operation resulted in an overflow.'); }

  // checked(...) on an int
  function chkInt(n) {
    if (!(n >= INT_MIN && n <= INT_MAX)) overflow();
    return n;
  }

  // checked(...) on a long
  function chkLong(n) {
    if (!(Math.abs(n) <= LONG_LIMIT)) overflow();
    return n;
  }

  function needInteger(n, what) {
    if (typeof n !== 'number' || !isFinite(n) || Math.floor(n) !== n)
      fail('argument.notInteger', what + ' must be a whole number.');
    return n;
  }

  function needObject(x, what) {
    if (x === null || x === undefined) fail('argument.null', what + ' must not be null.');
    return x;
  }

  function trunc(n) { return n < 0 ? Math.ceil(n) : Math.floor(n); } // integer division, rounds toward zero

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---- enums ----

  var Stamp = { Tolerisati: 'Tolerisati', Pritisnuti: 'Pritisnuti', Ukloniti: 'Ukloniti' };
  var LevyOutcome = { Grows: 'Grows', Calm: 'Calm', Resentful: 'Resentful', Refuses: 'Refuses', Removed: 'Removed' };
  var DocumentKind = { Depesa: 'Depesa', Novine: 'Novine', PorukaTerenca: 'PorukaTerenca',
    PorukaKriminalca: 'PorukaKriminalca', Direktiva: 'Direktiva', Dosije: 'Dosije' };
  var ClaimKind = { Quantity: 'Quantity', UnitPriceDm: 'UnitPriceDm', CostDm: 'CostDm', StatedEarningsDm: 'StatedEarningsDm' };

  var MorningKeys = {
    OutcomeGrows: 'morning.outcome.grows',
    OutcomeCalm: 'morning.outcome.calm',
    OutcomeResentful: 'morning.outcome.resentful',
    OutcomeRefuses: 'morning.outcome.refuses',
    OutcomeRemoved: 'morning.outcome.removed',
    OutcomeUndecided: 'morning.outcome.undecided',
    QuotaMet: 'morning.quota.met',
    QuotaMissed: 'morning.quota.missed',
    BossShortfall: 'morning.boss.shortfall',
    Audit: 'morning.audit',
    AgentBought: 'morning.agent.bought',
    AgentSkims: 'morning.agent.skims'
  };
  MorningKeys.All = [
    MorningKeys.OutcomeGrows, MorningKeys.OutcomeCalm, MorningKeys.OutcomeResentful, MorningKeys.OutcomeRefuses,
    MorningKeys.OutcomeRemoved, MorningKeys.OutcomeUndecided, MorningKeys.QuotaMet, MorningKeys.QuotaMissed,
    MorningKeys.BossShortfall, MorningKeys.Audit, MorningKeys.AgentBought, MorningKeys.AgentSkims
  ];

  // ---- day loading ----

  function contentError(message) { return fail('content', message); }

  // Field kinds: 's' string or null, 'i' int, 'l' long, 'e:<enum>' enum name, 'L:<type>' list of objects.
  var TYPES = {
    DayDefinition: {
      id: 's', introKey: 's', shiftStartMinute: 'i', shiftEndMinute: 'i', quotaDm: 'i', salaryDin: 'l',
      dealerFeePercent: 'i', exchangeMinutes: 'i', removalCostDm: 'i',
      rate: 'L:RatePoint', goods: 'L:GoodsDef', criminals: 'L:CriminalDef', fieldAgents: 'L:FieldAgentDef',
      documents: 'L:DocumentDef', bills: 'L:BillDef'
    },
    RatePoint: { minute: 'i', dinPerDm: 'l' },
    GoodsDef: { id: 's', nameKey: 's', unitPriceDm: 'i' },
    CriminalDef: {
      id: 's', nameKey: 's', goodsId: 's', quantity: 'i', costDm: 'i', liePercent: 'i', dinSharePercent: 'i',
      growBelowPercent: 'i', resentAbovePercent: 'i', refuseAbovePercent: 'i'
    },
    FieldAgentDef: { id: 's', nameKey: 's', skimPercent: 'i', tipDm: 'i' },
    DocumentDef: {
      id: 's', kind: 'e:DocumentKind', arrivesAtMinute: 'i', titleKey: 's', bodyKey: 's', sourceAgentId: 's',
      claims: 'L:ClaimDef'
    },
    ClaimDef: { kind: 'e:ClaimKind', subjectId: 's', value: 'i' },
    BillDef: { id: 's', nameKey: 's', amountDm: 'i', consequenceKey: 's' }
  };
  var ENUMS = { DocumentKind: DocumentKind, ClaimKind: ClaimKind };

  var DEFAULTS = {
    DayDefinition: { shiftStartMinute: 420, shiftEndMinute: 900 },
    CriminalDef: { growBelowPercent: 20, resentAbovePercent: 40, refuseAbovePercent: 60 }
  };

  function zeroOf(kind) {
    if (kind === 's') return null;
    if (kind === 'i' || kind === 'l') return 0;
    if (kind.indexOf('e:') === 0) return Object.keys(ENUMS[kind.slice(2)])[0];
    return []; // lists
  }

  function readValue(typeName, name, kind, value) {
    var where = typeName + '.' + name;
    // Like the original reader, text fields take numbers and booleans, and whole-number fields take digit strings.
    if (kind === 's') {
      if (typeof value === 'number' || typeof value === 'boolean') return String(value);
      if (value !== null && typeof value !== 'string') contentError('Value of ' + where + ' must be a string.');
      return value;
    }
    if (kind === 'i' || kind === 'l') {
      if (typeof value === 'string' && /^[+-]?[0-9]+$/.test(value)) value = Number(value);
      var ok = typeof value === 'number' && isFinite(value) && Math.floor(value) === value &&
        (kind === 'i' ? (value >= INT_MIN && value <= INT_MAX) : Math.abs(value) <= LONG_LIMIT);
      if (!ok) contentError('Value of ' + where + ' must be a whole number' + (kind === 'i' ? ' that fits an int.' : '.'));
      return value;
    }
    if (kind.indexOf('e:') === 0) {
      var members = ENUMS[kind.slice(2)];
      if (typeof value === 'string') {
        var lower = value.toLowerCase();
        for (var m in members) if (m.toLowerCase() === lower) return m;
      }
      return contentError('Value of ' + where + ' is not a valid ' + kind.slice(2) + ' name.');
    }
    // list of objects; null stays null here and is normalised by the caller
    if (value === null) return null;
    if (!Array.isArray(value)) contentError('Value of ' + where + ' must be an array.');
    var itemType = kind.slice(2);
    return value.map(function (item) { return readObject(itemType, item); });
  }

  // Members are matched ignoring case and unknown members are an error, as in the original loader.
  function readObject(typeName, obj) {
    if (obj === null) return null;
    if (typeof obj !== 'object' || Array.isArray(obj)) contentError('Expected an object for ' + typeName + '.');
    var spec = TYPES[typeName];
    var out = {};
    var defaults = DEFAULTS[typeName] || {};
    var names = Object.keys(spec);
    for (var i = 0; i < names.length; i++) {
      var n = names[i];
      out[n] = has(defaults, n) ? defaults[n] : zeroOf(spec[n]);
    }
    Object.keys(obj).forEach(function (key) {
      var target = null;
      if (has(spec, key)) target = key;
      else {
        var lower = key.toLowerCase();
        for (var j = 0; j < names.length; j++) if (names[j].toLowerCase() === lower) { target = names[j]; break; }
      }
      if (target === null) contentError("Could not find member '" + key + "' on object of type '" + typeName + "'.");
      out[target] = readValue(typeName, target, spec[target], obj[key]);
    });
    return out;
  }

  var DayLoader = {
    // Takes the parsed JSON object (not text). Returns a fresh normalised day; the input is not changed.
    fromObject: function (obj) {
      if (obj === undefined) fail('argument.null', 'obj must not be null.');
      var day = readObject('DayDefinition', obj);
      if (day === null) contentError('Day content is empty.');
      if (day.id === null) contentError('Day content has no id.');
      ['rate', 'goods', 'criminals', 'fieldAgents', 'documents', 'bills'].forEach(function (k) {
        day[k] = day[k] || [];
      });
      day.documents.forEach(function (d) { if (d) d.claims = d.claims || []; });
      return day;
    }
  };

  function criminalById(day, id) {
    var list = day.criminals || [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
    return null;
  }

  // What the criminal really earned today: quantity times the goods' unit price, minus costs.
  function trueEarningsDm(day, c) {
    needObject(c, 'c');
    var goods = null;
    var list = day.goods || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === c.goodsId) { goods = list[i]; break; }
    }
    if (goods === null)
      fail('content.unknownGoods', "Criminal '" + c.id + "' refers to unknown goods '" + c.goodsId + "'.");
    return chkInt(chkInt(c.quantity * goods.unitPriceDm) - c.costDm);
  }

  function trueEarnings(day) {
    var out = {};
    (day.criminals || []).forEach(function (c) { if (c) out[c.id] = trueEarningsDm(day, c); });
    return out;
  }

  // ---- localisation ----

  function marker(key) { return '\u27E6' + (key === null || key === undefined ? '' : key) + '\u27E7'; }

  function FormatError() { return new Error('format'); }

  // string.Format for string arguments: {index[,alignment][:format]}, "{{" and "}}" escapes.
  function netFormat(text, args) {
    var out = '';
    var i = 0;
    var n = text.length;
    function skipSpaces() { while (i < n && text.charAt(i) === ' ') i++; }
    while (i < n) {
      var ch = text.charAt(i);
      if (ch === '{') {
        if (text.charAt(i + 1) === '{') { out += '{'; i += 2; continue; }
        i++;
        var start = i;
        while (i < n && text.charAt(i) >= '0' && text.charAt(i) <= '9') i++;
        if (i === start) throw FormatError();
        var index = parseInt(text.slice(start, i), 10);
        skipSpaces();
        var align = 0;
        if (text.charAt(i) === ',') {
          i++;
          skipSpaces();
          var neg = false;
          if (text.charAt(i) === '-') { neg = true; i++; }
          var aStart = i;
          while (i < n && text.charAt(i) >= '0' && text.charAt(i) <= '9') i++;
          if (i === aStart) throw FormatError();
          align = parseInt(text.slice(aStart, i), 10);
          if (neg) align = -align;
          skipSpaces();
        }
        if (text.charAt(i) === ':') {
          i++;
          while (i < n && text.charAt(i) !== '}') {
            if (text.charAt(i) === '{') throw FormatError();
            i++;
          }
        }
        if (text.charAt(i) !== '}') throw FormatError();
        i++;
        if (index >= args.length) throw FormatError();
        var arg = args[index];
        var s = arg === null || arg === undefined ? '' : String(arg);
        var width = Math.abs(align);
        while (s.length < width) s = align < 0 ? s + ' ' : ' ' + s;
        out += s;
      } else if (ch === '}') {
        if (text.charAt(i + 1) !== '}') throw FormatError();
        out += '}';
        i += 2;
      } else {
        out += ch;
        i++;
      }
    }
    return out;
  }

  function LocTable(texts) {
    this._texts = texts;
  }

  // Takes the parsed JSON object: a flat map of key to text.
  LocTable.fromObject = function (obj) {
    if (obj === undefined) fail('argument.null', 'obj must not be null.');
    if (obj === null) contentError('Localisation table is empty.');
    if (typeof obj !== 'object' || Array.isArray(obj)) contentError('Localisation table must be an object.');
    var texts = Object.create(null);
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (v === null) contentError("Localisation key '" + k + "' has no text.");
      if (typeof v === 'number' || typeof v === 'boolean') v = String(v);
      if (typeof v !== 'string') contentError("Localisation key '" + k + "' must be text.");
      texts[k] = v;
    });
    return new LocTable(texts);
  };

  LocTable.prototype.has = function (key) {
    return key !== null && key !== undefined && typeof key === 'string' && key in this._texts;
  };

  // Never throws: a missing key, or text whose placeholders do not fit the arguments, yields a visible marker.
  LocTable.prototype.get = function (key, args) {
    if (!this.has(key)) return marker(key);
    var text = this._texts[key];
    if (args === null || args === undefined) return text;
    if (!Array.isArray(args)) args = [args];
    if (args.length === 0) return text;
    try {
      return netFormat(text, args);
    } catch (e) {
      if (e && e.message === 'format') return marker(key);
      throw e;
    }
  };

  // ---- money ----

  function RateCurve(points) {
    needObject(points, 'points');
    var minutes = [];
    var rates = [];
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      if (p === null || p === undefined) fail('rate.nullPoint', 'Rate point must not be null.');
      if (!(p.dinPerDm >= 1)) fail('rate.belowOne', 'Rate must be at least 1 dinar per mark.');
      if (minutes.length > 0 && p.minute <= minutes[minutes.length - 1])
        fail('rate.notIncreasing', 'Rate point minutes must be strictly increasing.');
      minutes.push(p.minute);
      rates.push(p.dinPerDm);
    }
    if (minutes.length === 0) fail('rate.noPoints', 'Rate curve needs at least one point.');
    this._minutes = minutes;
    this._rates = rates;
  }

  RateCurve.prototype.dinPerDmAt = function (minute) {
    if (minute < this._minutes[0]) fail('rate.beforeFirst', 'Minute is before the first rate point.');
    var lo = 0;
    var hi = this._minutes.length - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (this._minutes[mid] <= minute) lo = mid; else hi = mid - 1;
    }
    return this._rates[lo];
  };

  var Exchange = {
    // Buys whole marks only; dinars that do not make up a full mark stay with the caller.
    // When the fee leaves no whole mark at all, nothing is taken either.
    dinToDm: function (din, dinPerDm, feePercent) {
      if (!(din > 0)) fail('exchange.notPositive', 'Dinar amount must be positive.');
      if (!(dinPerDm >= 1)) fail('exchange.badRate', 'Rate must be at least 1 dinar per mark.');
      if (feePercent < 0 || feePercent > 100)
        fail('exchange.badFee', 'Fee must be between 0 and 100 percent.');
      var gross = Math.floor(din / dinPerDm);
      while (gross * dinPerDm > din) gross--;
      while ((gross + 1) * dinPerDm <= din) gross++;
      var received = chkInt(trunc(chkLong(gross * (100 - feePercent)) / 100));
      return {
        dinGiven: received === 0 ? 0 : gross * dinPerDm,
        dmReceived: received,
        rateUsed: dinPerDm
      };
    }
  };

  var Wallet = { create: function () { return { din: 0, dm: 0 }; } };

  // ---- levy rules ----

  var LevyRules = {
    PressurePenaltyPercent: 10,
    AuditTolerancePercent: 25,

    // Compares the charge, as a share of true earnings, with the criminal's thresholds.
    // Integer cross-multiplication only: charge * 100 is weighed against trueEarnings * percent.
    outcome: function (chargeDm, trueEarnings, c, stamp) {
      needObject(c, 'c');
      if (stamp !== Stamp.Tolerisati && stamp !== Stamp.Pritisnuti && stamp !== Stamp.Ukloniti)
        fail('decide.unknownStamp', 'Unknown stamp.');
      if (stamp === Stamp.Ukloniti) return LevyOutcome.Removed;

      // Nothing earned: there is no share to compute, and any positive charge is too much.
      if (trueEarnings <= 0) return chargeDm > 0 ? LevyOutcome.Refuses : LevyOutcome.Calm;

      var earnings = trueEarnings;
      var scaled = chargeDm * 100;
      if (stamp === Stamp.Pritisnuti) scaled += earnings * LevyRules.PressurePenaltyPercent;

      if (scaled < earnings * c.growBelowPercent) return LevyOutcome.Grows;
      if (scaled <= earnings * c.resentAbovePercent) return LevyOutcome.Calm;
      if (scaled <= earnings * c.refuseAbovePercent) return LevyOutcome.Resentful;
      return LevyOutcome.Refuses;
    },

    // An estimate more than AuditTolerancePercent below true earnings draws the auditors' attention.
    auditSuspicious: function (estimateDm, trueEarnings) {
      if (trueEarnings <= 0) return false;
      return estimateDm * 100 < trueEarnings * (100 - LevyRules.AuditTolerancePercent);
    }
  };

  // ---- one shift ----

  function DaySession(day) {
    needObject(day, 'day');
    this._day = day;
    this._rate = new RateCurve(day.rate || []);
    this._decisions = Object.create(null);
    this._result = null;

    // Stable order: documents arriving in the same minute keep their order in the day definition.
    var docs = (day.documents || []).filter(function (d) { return d !== null && d !== undefined; })
      .map(function (d, i) { return { d: d, i: i }; });
    docs.sort(function (a, b) { return (a.d.arrivesAtMinute - b.d.arrivesAtMinute) || (a.i - b.i); });
    this._documents = docs.map(function (x) { return x.d; });

    this._minute = day.shiftStartMinute;
    this._wallet = Wallet.create();
  }

  Object.defineProperties(DaySession.prototype, {
    minute: { get: function () { return this._minute; } },
    shiftOver: { get: function () { return this._result !== null || this._minute >= this._day.shiftEndMinute; } },
    wallet: { get: function () { return { din: this._wallet.din, dm: this._wallet.dm }; } },
    currentRate: { get: function () { return this._rate.dinPerDmAt(this._minute); } },

    // The smallest dinar amount that buys at least one mark at the current rate once the dealer has taken his fee.
    // Infinity when no amount does: the dealer keeps everything, or the amount would not fit.
    minExchangeDin: {
      get: function () {
        var kept = 100 - this._day.dealerFeePercent;
        if (kept <= 0) return Infinity;
        var grossDm = kept >= 100 ? 1 : trunc((100 + kept - 1) / kept);
        var product = grossDm * this.currentRate;
        return Math.abs(product) > LONG_LIMIT ? Infinity : product;
      }
    },

    inbox: {
      get: function () {
        var minute = this._minute;
        return this._documents.filter(function (d) { return d.arrivesAtMinute <= minute; });
      }
    }
  });

  DaySession.prototype.advance = function (minutes) {
    needInteger(minutes, 'minutes');
    if (minutes < 0) fail('time.backwards', 'Time only moves forward.');
    var from = this._minute;
    var to = Math.min(from + minutes, Math.max(from, this._day.shiftEndMinute));
    this._minute = to;
    return this._documents.filter(function (d) { return d.arrivesAtMinute > from && d.arrivesAtMinute <= to; });
  };

  DaySession.prototype.decide = function (d) {
    // Everything is validated and computed before any state changes, so a rejected decision leaves no trace.
    needObject(d, 'd');
    needInteger(d.estimateDm, 'estimateDm');
    needInteger(d.officialLevyDm, 'officialLevyDm');
    needInteger(d.actualChargeDm, 'actualChargeDm');
    if (d.stamp !== Stamp.Tolerisati && d.stamp !== Stamp.Pritisnuti && d.stamp !== Stamp.Ukloniti)
      fail('decide.unknownStamp', 'Unknown stamp.');
    if (this.shiftOver) fail('shift.over', 'The shift is over.');

    var criminal = d.criminalId === null || d.criminalId === undefined ? null : criminalById(this._day, d.criminalId);
    if (criminal === null)
      fail('decide.unknownCriminal', "Unknown criminal '" + (d.criminalId === null || d.criminalId === undefined ? '' : d.criminalId) + "'.");
    if (this._decisions[criminal.id] !== undefined)
      fail('decide.alreadyDecided', "Criminal '" + criminal.id + "' already has a decision.");
    if (d.estimateDm < 0) fail('decide.negativeEstimate', 'Estimate must not be negative.');
    if (d.officialLevyDm < 0) fail('decide.negativeLevy', 'Official levy must not be negative.');
    if (d.actualChargeDm < d.officialLevyDm)
      fail('decide.chargeBelowLevy', 'Actual charge must not be below the official levy.');

    var outcome = LevyRules.outcome(d.actualChargeDm, trueEarningsDm(this._day, criminal), criminal, d.stamp);

    var dm = 0;
    var din = 0;
    if (outcome !== LevyOutcome.Refuses && outcome !== LevyOutcome.Removed) {
      var dinPartDm = d.stamp === Stamp.Tolerisati
        ? chkInt(trunc(d.actualChargeDm * criminal.dinSharePercent / 100))
        : 0;
      din = chkLong(dinPartDm * this.currentRate);
      dm = (d.actualChargeDm - dinPartDm) | 0;
    }

    var walletDm = chkInt(this._wallet.dm + dm);
    var walletDin = chkLong(this._wallet.din + din);

    this._wallet.dm = walletDm;
    this._wallet.din = walletDin;
    this._decisions[criminal.id] = {
      estimateDm: d.estimateDm,
      officialLevyDm: d.officialLevyDm,
      actualChargeDm: d.actualChargeDm,
      outcome: outcome
    };

    return { criminalId: criminal.id, outcome: outcome, dm: dm, din: din };
  };

  DaySession.prototype.exchangeDin = function (din) {
    needInteger(din, 'din');
    if (this.shiftOver) fail('shift.over', 'The shift is over.');
    if (din > this._wallet.din)
      fail('exchange.moreThanHeld', 'Cannot exchange more dinars than the wallet holds.');

    // Rejects non-positive amounts before anything changes.
    var receipt = Exchange.dinToDm(din, this.currentRate, this._day.dealerFeePercent);
    if (receipt.dmReceived === 0) {
      var min = this.minExchangeDin;
      var none = min === Infinity;
      fail('exchange.noMarks',
        none
          ? din + ' dinars buy no marks: at this rate and fee no amount does.'
          : din + ' dinars buy no marks once the dealer has taken his fee; the smallest amount that does is ' + min + ' dinars.',
        { minDin: none ? null : min });
    }

    var walletDm = chkInt(this._wallet.dm + receipt.dmReceived);

    this._wallet.din -= receipt.dinGiven;
    this._wallet.dm = walletDm;

    // An exchange begun before closing time completes; the clock stops at the end of the shift.
    this.advance(Math.max(0, this._day.exchangeMinutes));
    return receipt;
  };

  DaySession.prototype.endShift = function () {
    if (this._result !== null) return this._result;
    var day = this._day;

    var cards = [];
    var officialTotal = 0;
    var removalCosts = 0;
    var secretTake = 0;
    (day.criminals || []).forEach(function (criminal) {
      if (!criminal) return;
      var card = {
        criminalId: criminal.id,
        decided: false,
        outcome: LevyOutcome.Grows,
        auditSuspicious: false,
        officialLevyDm: 0,
        secretTakeDm: 0
      };
      var decision = this._decisions[criminal.id];
      if (decision !== undefined) {
        card.decided = true;
        card.outcome = decision.outcome;
        card.auditSuspicious = LevyRules.auditSuspicious(decision.estimateDm, trueEarningsDm(day, criminal));

        if (decision.outcome === LevyOutcome.Removed) {
          // A removal brings nothing in and is paid for at settlement; a negative cost is bad content.
          removalCosts = chkInt(removalCosts + Math.max(0, day.removalCostDm));
        } else if (decision.outcome !== LevyOutcome.Refuses) {
          card.officialLevyDm = decision.officialLevyDm;
          card.secretTakeDm = (decision.actualChargeDm - decision.officialLevyDm) | 0;
          officialTotal = chkInt(officialTotal + card.officialLevyDm);
          secretTake = chkInt(secretTake + card.secretTakeDm);
        }
      }
      cards.push(card);
    }, this);

    this._result = {
      officialTotalDm: officialTotal,
      removalCostsDm: removalCosts,
      secretTakeDm: secretTake,
      quotaDm: day.quotaDm,
      quotaMet: officialTotal >= day.quotaDm,
      closingRate: this._rate.dinPerDmAt(day.shiftEndMinute),
      cash: { din: this._wallet.din, dm: this._wallet.dm },
      cards: cards
    };
    return this._result;
  };

  // ---- settlement ----

  function outcomeKey(outcome) {
    switch (outcome) {
      case LevyOutcome.Grows: return MorningKeys.OutcomeGrows;
      case LevyOutcome.Calm: return MorningKeys.OutcomeCalm;
      case LevyOutcome.Resentful: return MorningKeys.OutcomeResentful;
      case LevyOutcome.Refuses: return MorningKeys.OutcomeRefuses;
      case LevyOutcome.Removed: return MorningKeys.OutcomeRemoved;
      default: return fail('settle.unknownOutcome', 'Unknown levy outcome.');
    }
  }

  function line(key, args) { return { key: key, args: args || [] }; }

  function notNull(x) { return x !== null && x !== undefined; }

  var Settlement = {
    // Cash marks plus all dinars, salary included, sold at the closing rate with the dealer fee.
    availableDm: function (day, shift) {
      needObject(day, 'day');
      needObject(shift, 'shift');
      var cashDm = shift.cash ? shift.cash.dm : 0;
      var cashDin = shift.cash ? shift.cash.din : 0;
      if (cashDm < 0 || cashDin < 0) fail('settle.negativeCash', 'Cash must not be negative.');

      var din = chkLong(cashDin + day.salaryDin);

      // Exchange refuses to trade nothing; with no dinars there is simply nothing to convert.
      var converted = din > 0 ? Exchange.dinToDm(din, shift.closingRate, day.dealerFeePercent).dmReceived : 0;
      return chkInt(cashDm + converted);
    },

    settle: function (day, shift, choice) {
      var available = Settlement.availableDm(day, shift);
      if (shift.removalCostsDm < 0) fail('settle.negativeRemovalCosts', 'Removal costs must not be negative.');

      // The boss is owed every levy written in the book and, on top of that, what the removals cost.
      var owed = chkInt(Math.max(0, shift.officialTotalDm) + shift.removalCostsDm);
      var handed = Math.min(available, owed);
      var remaining = (available - handed) | 0;

      var bills = (day.bills || []).filter(notNull);
      var agents = (day.fieldAgents || []).filter(notNull);
      var tips = (choice && choice.agentTipsDm) || {};
      var paidIds = (choice && choice.paidBillIds) || [];

      // Sums are plain numbers, so absurd choices are rejected instead of wrapping around.
      var paid = Object.create(null);
      var spent = 0;
      paidIds.forEach(function (id) {
        var bill = null;
        if (notNull(id)) {
          for (var i = 0; i < bills.length; i++) if (bills[i].id === id) { bill = bills[i]; break; }
        }
        if (bill === null) fail('settle.unknownBill', "Unknown bill '" + (notNull(id) ? id : '') + "'.");
        if (paid[id] === true) fail('settle.billTwice', "Bill '" + id + "' is paid twice.");
        paid[id] = true;
        spent += bill.amountDm;
      });

      var tipped = 0;
      Object.keys(tips).forEach(function (agentId) {
        var value = tips[agentId];
        if (!agents.some(function (a) { return a.id === agentId; }))
          fail('settle.unknownAgent', "Unknown field agent '" + agentId + "'.");
        needInteger(value, "The tip for field agent '" + agentId + "'");
        if (value < 0)
          fail('settle.negativeTip', "Tip for field agent '" + agentId + "' must not be negative.");
        tipped += value;
      });

      if (spent + tipped > remaining)
        fail('settle.overspent',
          'Bills and tips come to ' + (spent + tipped) + ' DM but only ' + remaining + ' DM is left after the boss.',
          { spentDm: spent + tipped, remainingDm: remaining });

      var cards = ((shift.cards) || []).filter(notNull);
      var after = {
        availableDm: available,
        handedToBossDm: handed,
        bossShortfallDm: (owed - handed) | 0,
        removalCostsDm: shift.removalCostsDm,
        spentAtHomeDm: spent | 0,
        tipsDm: tipped | 0,
        leftoverDm: (remaining - spent - tipped) | 0,
        auditTriggered: cards.some(function (c) { return c.auditSuspicious; }),
        lines: []
      };

      cards.forEach(function (card) {
        var criminal = criminalById(day, card.criminalId);
        if (criminal === null)
          fail('settle.unknownCriminal', "The shift has a card for unknown criminal '" + card.criminalId + "'.");

        // A card nobody decided paid nothing, so it must not read like a levy that was paid.
        after.lines.push(line(card.decided ? outcomeKey(card.outcome) : MorningKeys.OutcomeUndecided, [criminal.nameKey]));
      });

      after.lines.push(line(shift.quotaMet ? MorningKeys.QuotaMet : MorningKeys.QuotaMissed));

      if (after.bossShortfallDm > 0) after.lines.push(line(MorningKeys.BossShortfall, [String(after.bossShortfallDm)]));

      if (after.auditTriggered) after.lines.push(line(MorningKeys.Audit));

      bills.forEach(function (bill) {
        // A bill authored without a consequence has nothing to say when left unpaid.
        if (paid[bill.id] !== true && notNull(bill.consequenceKey) && bill.consequenceKey !== '')
          after.lines.push(line(bill.consequenceKey));
      });

      agents.forEach(function (agent) {
        if (agent.skimPercent <= 0) return;
        var tip = has(tips, agent.id) ? tips[agent.id] : 0;
        after.lines.push(line(tip >= agent.tipDm ? MorningKeys.AgentBought : MorningKeys.AgentSkims, [agent.nameKey]));
      });

      return after;
    }
  };

  return {
    Stamp: Stamp,
    LevyOutcome: LevyOutcome,
    DocumentKind: DocumentKind,
    ClaimKind: ClaimKind,
    MorningKeys: MorningKeys,
    DayLoader: DayLoader,
    LocTable: LocTable,
    RateCurve: RateCurve,
    Exchange: Exchange,
    Wallet: Wallet,
    LevyRules: LevyRules,
    DaySession: DaySession,
    Settlement: Settlement,
    trueEarningsDm: trueEarningsDm,
    trueEarnings: trueEarnings,
    SluzbaError: SluzbaError
  };
}));
