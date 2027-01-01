(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.config) {
    throw new Error('[PFS.validator] 01-config.js가 먼저 로드되어야 합니다.');
  }

  var cfg = PFS.config;
  var VALID_AXES = { work: 1, finance: 1, relation: 1, health: 1 };
  var VALID_TONES = { pos: 1, neg: 1, neu: 1 };
  var VALID_STAGES = { teen: 1, student: 1, jobseek: 1, worker: 1, business: 1 };
  var VALID_FLAG_KEYS = {
    isTeen: 1, isStudent: 1, hasJob: 1, inBusiness: 1, inRelationship: 1,
    isMarried: 1, livesAlone: 1, hasLicense: 1, hasCar: 1, hasDebt: 1, ownsHome: 1, hasPet: 1
  };

  function validateProfile(profile) {
    var errors = [];
    if (!profile || typeof profile !== 'object') {
      return { ok: false, errors: ['profile 객체가 없습니다.'] };
    }
    var reqAxes = ['inertia', 'volatility', 'momentum', 'coupling', 'slack', 'sensitivity', 'entropyHint'];
    if (!profile.latent || typeof profile.latent !== 'object') {
      errors.push('profile.latent 객체가 없습니다.');
    } else {
      for (var i = 0; i < reqAxes.length; i++) {
        var k = reqAxes[i];
        var v = profile.latent[k];
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) {
          errors.push('latent.' + k + ' 범위 오류: ' + v);
        }
      }
    }
    if (profile.initialState !== undefined) {
      if (!Array.isArray(profile.initialState) || profile.initialState.length !== 4) {
        errors.push('initialState 길이 오류');
      } else {
        for (var s = 0; s < 4; s++) {
          if (!Number.isFinite(profile.initialState[s])) errors.push('initialState[' + s + '] NaN');
        }
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function checkTextLint(txt, allowTeen, contextLabel) {
    var errs = [];
    if (/(?:을를|를을|이가|가이|은는|는은|으로로)/.test(txt)) {
      errs.push('조사 오류 의심(' + contextLabel + '): ' + txt);
    }
    for (var p = 0; p < cfg.BANNED_POETIC_WORDS.length; p++) {
      if (txt.indexOf(cfg.BANNED_POETIC_WORDS[p]) !== -1) errs.push('소설형 금칙어(' + cfg.BANNED_POETIC_WORDS[p] + '): ' + contextLabel);
    }
    for (var t = 0; t < cfg.BANNED_TRIVIAL_PHRASES.length; t++) {
      if (txt.indexOf(cfg.BANNED_TRIVIAL_PHRASES[t]) !== -1) errs.push('사소한 잡무 금칙어(' + cfg.BANNED_TRIVIAL_PHRASES[t] + '): ' + contextLabel);
    }
    for (var v = 0; v < cfg.BANNED_VAGUE_SUBSTRINGS.length; v++) {
      if (txt.indexOf(cfg.BANNED_VAGUE_SUBSTRINGS[v]) !== -1) errs.push('모호 표현 금칙어(' + cfg.BANNED_VAGUE_SUBSTRINGS[v] + '): ' + contextLabel);
    }
    if (allowTeen) {
      for (var a = 0; a < cfg.ADULT_ONLY_KEYWORDS.length; a++) {
        if (txt.indexOf(cfg.ADULT_ONLY_KEYWORDS[a]) !== -1) errs.push('미성년자 부적합 표현(' + cfg.ADULT_ONLY_KEYWORDS[a] + '): ' + contextLabel);
      }
    }
    return errs;
  }

  function validateEvents(eventResult) {
    var errors = [];
    var warnings = [];
    if (!eventResult || !Array.isArray(eventResult.events)) {
      return { ok: false, errors: ['events 배열이 없습니다.'], warnings: warnings };
    }

    var seenInstances = {};
    var seenTexts = {};
    var seenMonthDays = {};
    var prevTs = -Infinity;
    var datePattern = /^\d{4}년 \d{1,2}월 \d{1,2}일$/;

    for (var i = 0; i < eventResult.events.length; i++) {
      var ev = eventResult.events[i];
      var txt = String(ev.text || '');

      if (!datePattern.test(ev.date || '')) errors.push('날짜 형식 오류: ' + ev.date);
      if (typeof ev.timestamp === 'number' && ev.timestamp < prevTs) {
        errors.push('날짜 오름차순 위반: ' + ev.line);
      }
      prevTs = ev.timestamp;

      var instKey = ev.instanceId || (ev.id + '@' + (ev.periodIndex !== undefined ? ev.periodIndex : i));
      if (seenInstances[instKey]) errors.push('중복 사건 인스턴스: ' + instKey);
      seenInstances[instKey] = true;

      if (seenTexts[txt]) errors.push('중복 사건 문장: ' + txt);
      seenTexts[txt] = true;

      if (ev.monthDayKey) {
        if (seenMonthDays[ev.monthDayKey]) warnings.push('동일 월·일 중복: ' + ev.date);
        seenMonthDays[ev.monthDayKey] = true;
      }

      if (ev.annualProb !== undefined) {
        var ap = Number(ev.annualProb);
        if (!Number.isFinite(ap) || ap <= 0 || ap > 1) {
          errors.push('annualProb 범위 오류(' + ev.id + '): ' + ev.annualProb);
        }
      }

      var isTeen = ev.stageAtEvent === 'teen' || (ev.ageAtEvent !== undefined && ev.ageAtEvent <= 18);
      errors.push.apply(errors, checkTextLint(txt, isTeen, ev.id || txt.slice(0, 16)));
    }

    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  function validatePackSchema(packEntries, existingIds) {
    var errors = [];
    var warnings = [];
    var seen = {};
    var ext = existingIds || {};
    if (!Array.isArray(packEntries)) {
      return { ok: false, errors: ['팩 항목은 배열이어야 합니다.'], warnings: warnings };
    }
    for (var i = 0; i < packEntries.length; i++) {
      var ev = packEntries[i];
      var lbl = (ev && ev.id) ? ev.id : ('index_' + i);
      if (!ev || typeof ev !== 'object') { errors.push(lbl + ': 객체가 아닙니다.'); continue; }
      if (!ev.id || !/^[a-z0-9_]+$/.test(ev.id)) errors.push(lbl + ': ID는 영문 소문자·숫자·밑줄만 허용됩니다.');
      if (seen[ev.id]) errors.push(lbl + ': 팩 내부 중복 ID');
      if (ext[ev.id]) warnings.push(lbl + ': 기존 ID와 중복됩니다.');
      seen[ev.id] = true;

      if (!VALID_AXES[ev.axis]) errors.push(lbl + ': 유효하지 않은 axis (' + ev.axis + ')');
      if (!VALID_TONES[ev.tone]) errors.push(lbl + ': 유효하지 않은 tone (' + ev.tone + ')');
      var sev = Number(ev.severity || 2);
      if (!Number.isInteger(sev) || sev < 1 || sev > 3) errors.push(lbl + ': severity는 1~3 정수여야 합니다.');

      var ap = ev.annualProb !== undefined ? Number(ev.annualProb) : 0.12;
      if (!Number.isFinite(ap) || ap <= 0 || ap > 1) errors.push(lbl + ': annualProb 범위 오류 (' + ev.annualProb + ')');

      if (ev.allowedMonths !== null && ev.allowedMonths !== undefined) {
        if (!Array.isArray(ev.allowedMonths) || ev.allowedMonths.some(function (m) { return !Number.isInteger(m) || m < 1 || m > 12; })) {
          errors.push(lbl + ': allowedMonths는 1~12 정수 배열 또는 null이어야 합니다.');
        }
      }

      if (Array.isArray(ev.stages)) {
        for (var s = 0; s < ev.stages.length; s++) {
          if (!VALID_STAGES[ev.stages[s]]) errors.push(lbl + ': 유효하지 않은 stage (' + ev.stages[s] + ')');
        }
      }

      if (ev.effects && typeof ev.effects === 'object') {
        for (var ek in ev.effects) {
          if (ek === 'nextStage') {
            if (!VALID_STAGES[ev.effects.nextStage]) errors.push(lbl + ': 유효하지 않은 nextStage (' + ev.effects.nextStage + ')');
          } else if (!VALID_FLAG_KEYS[ek]) {
            warnings.push(lbl + ': 비표준 effect 키 (' + ek + ')');
          }
        }
      }

      if (!ev.label || String(ev.label).trim().length < 2) warnings.push(lbl + ': label 누락 또는 너무 짧음');
      if (!ev.text || (typeof ev.text !== 'string' && typeof ev.text !== 'function')) {
        errors.push(lbl + ': text 누락');
      } else if (typeof ev.text === 'string') {
        if (ev.text.trim().length < 10) warnings.push(lbl + ': 문장이 너무 짧습니다 (10자 미만).');
        var allowTeen = Array.isArray(ev.stages) && ev.stages.indexOf('teen') !== -1;
        errors.push.apply(errors, checkTextLint(ev.text, allowTeen, lbl));
      }
    }
    return { ok: errors.length === 0, errors: errors, warnings: warnings, count: packEntries.length };
  }

  function validateMatrixPSD(corrMatrix) {
    return cfg.decomposeCholesky(corrMatrix);
  }

  function validateTransitionMatrix(mat) {
    return cfg.validateTransitionMatrix(mat);
  }

  function validateSimulationResult(result) {
    var errors = [];
    if (!result || !result.rank || !result.worldline) {
      return { ok: false, errors: ['시뮬레이션 결과 구조 불완전'] };
    }
    if (!Number.isFinite(result.chosenScore)) errors.push('chosenScore 오류');
    if (result.rank.rank < 1 || result.rank.rank > result.rank.totalRuns) {
      errors.push('rank 범위 오류: ' + result.rank.rank);
    }
    if (!Array.isArray(result.worldline.timeline) || !result.worldline.timeline.length) {
      errors.push('worldline.timeline 비어 있음');
    }
    if (result.quantiles) {
      var q = result.quantiles;
      if (!(q.p10 <= q.p50 && q.p50 <= q.p90)) {
        errors.push('분위수 단조성 위반: p10=' + q.p10 + ', p50=' + q.p50 + ', p90=' + q.p90);
      }
    }
    if (result.riskMetrics) {
      var rm = result.riskMetrics;
      if (Number.isFinite(rm.cvar95) && Number.isFinite(rm.var95) && rm.cvar95 > rm.var95 + 1e-4) {
        errors.push('CVaR95 > VaR95 오류: ' + rm.cvar95 + ' > ' + rm.var95);
      }
      if (Number.isFinite(rm.cvar90) && Number.isFinite(rm.var90) && rm.cvar90 > rm.var90 + 1e-4) {
        errors.push('CVaR90 > VaR90 오류: ' + rm.cvar90 + ' > ' + rm.var90);
      }
    }
    if (result.macroOccupancyPct) {
      var mo = result.macroOccupancyPct;
      var mSum = Number(mo.boom || 0) + Number(mo.normal || 0) + Number(mo.slowdown || 0);
      if (Math.abs(mSum - 100) > 0.5) errors.push('거시국면 점유율 합계 오류: ' + mSum.toFixed(2));
    }
    if (result.selectionReport) {
      var sr = result.selectionReport;
      if (!Number.isFinite(sr.plausibilityScore) || sr.plausibilityScore < 0 || sr.plausibilityScore > 100) {
        errors.push('plausibilityScore 범위 오류: ' + sr.plausibilityScore);
      }
      if (!Number.isFinite(sr.scoreConsistencyDelta) || sr.scoreConsistencyDelta > 1e-3) {
        errors.push('MC-재생 점수 불일치: ' + sr.scoreConsistencyDelta);
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function validateCohortReport(report) {
    var errors = [];
    if (!report || !Array.isArray(report.items)) {
      return { ok: false, errors: ['결합 확률 보고서 구조 오류'] };
    }
    if (!Number.isFinite(report.cohortRuns) || report.cohortRuns < 100) {
      errors.push('cohortRuns 부족: ' + report.cohortRuns);
    }
    for (var i = 0; i < report.items.length; i++) {
      var it = report.items[i];
      if (!Number.isFinite(it.probabilityPct) || it.probabilityPct < 0 || it.probabilityPct > 100) {
        errors.push('확률 범위 오류(' + it.id + '): ' + it.probabilityPct);
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  // Enhanced calibration suite: Brier, Log-Loss, Brier Skill Score (BSS), ECE, Reliability curve
  function computeBrierScore(predictions, binCount) {
    var list = Array.isArray(predictions) ? predictions : [];
    var nBins = (binCount === 10 || binCount === 5) ? binCount : 5;
    var valid = [];
    var sqSum = 0;
    var logLossSum = 0;
    var obsSum = 0;
    var bins = [];
    for (var b = 0; b < nBins; b++) {
      var lo = Math.round((b * 100) / nBins);
      var hi = Math.round(((b + 1) * 100) / nBins);
      bins.push({ range: lo + '~' + hi + '%', centerPct: (lo + hi) / 2, count: 0, predSum: 0, occSum: 0 });
    }

    for (var i = 0; i < list.length; i++) {
      if (!list[i] || list[i].predictedProb === null || list[i].predictedProb === undefined ||
          typeof list[i].predictedProb === 'boolean' || String(list[i].predictedProb).trim() === '') continue;
      var p = Number(list[i].predictedProb);
      if (!Number.isFinite(p) || p < 0 || p > 1) continue;
      if (typeof list[i].occurred !== 'boolean') continue;
      var y = list[i].occurred ? 1 : 0;
      valid.push({ p: p, y: y });
      sqSum += (p - y) * (p - y);
      var pc = Math.max(1e-6, Math.min(1 - 1e-6, p));
      logLossSum += -(y * Math.log(pc) + (1 - y) * Math.log(1 - pc));
      obsSum += y;
      var bi = Math.min(nBins - 1, Math.floor(p * nBins));
      bins[bi].count++;
      bins[bi].predSum += p;
      bins[bi].occSum += y;
    }

    if (!valid.length) {
      return {
        count: 0,
        brierScore: null,
        logLoss: null,
        brierSkillScore: null,
        baseRate: null,
        ece: null,
        reliability: null,
        resolution: null,
        buckets: []
      };
    }

    var N = valid.length;
    var bs = sqSum / N;
    var ll = logLossSum / N;
    var baseRate = obsSum / N;
    var bsRef = baseRate * (1 - baseRate);
    var bss = bsRef > 1e-9 ? 1.0 - (bs / bsRef) : null;

    var ece = 0;
    var relTerm = 0;
    var resTerm = 0;
    var outBuckets = [];
    for (var k = 0; k < bins.length; k++) {
      var bk = bins[k];
      if (!bk.count) continue;
      var meanP = bk.predSum / bk.count;
      var meanY = bk.occSum / bk.count;
      ece += (bk.count / N) * Math.abs(meanP - meanY);
      relTerm += (bk.count / N) * (meanP - meanY) * (meanP - meanY);
      resTerm += (bk.count / N) * (meanY - baseRate) * (meanY - baseRate);
      outBuckets.push({
        range: bk.range,
        centerPct: bk.centerPct,
        count: bk.count,
        avgPredictedPct: Number((meanP * 100).toFixed(1)),
        observedPct: Number((meanY * 100).toFixed(1))
      });
    }

    return {
      count: N,
      brierScore: Number(bs.toFixed(4)),
      logLoss: Number(ll.toFixed(4)),
      baseRate: Number(baseRate.toFixed(4)),
      brierSkillScore: bss !== null ? Number(bss.toFixed(4)) : null,
      ece: Number(ece.toFixed(4)),
      reliability: Number(relTerm.toFixed(4)),
      resolution: Number(resTerm.toFixed(4)),
      buckets: outBuckets
    };
  }

  PFS.validator = Object.freeze({
    validateProfile: validateProfile,
    validateEvents: validateEvents,
    validatePackSchema: validatePackSchema,
    validateMatrixPSD: validateMatrixPSD,
    validateTransitionMatrix: validateTransitionMatrix,
    validateSimulationResult: validateSimulationResult,
    validateCohortReport: validateCohortReport,
    computeBrierScore: computeBrierScore,
    checkTextLint: checkTextLint
  });
})(typeof window !== 'undefined' ? window : globalThis);
