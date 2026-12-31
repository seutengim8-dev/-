(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.config) {
    throw new Error('[PFS.validator] 01-config.js가 먼저 로드되어야 합니다.');
  }

  var cfg = PFS.config;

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
    return { ok: errors.length === 0, errors: errors };
  }

  function validateEvents(eventResult) {
    var errors = [];
    var warnings = [];
    if (!eventResult || !Array.isArray(eventResult.events)) {
      return { ok: false, errors: ['events 배열이 없습니다.'], warnings: warnings };
    }

    var seenIds = {};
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

      if (seenIds[ev.id]) errors.push('중복 사건 ID: ' + ev.id);
      seenIds[ev.id] = true;

      if (seenTexts[txt]) errors.push('중복 사건 문장: ' + txt);
      seenTexts[txt] = true;

      if (ev.monthDayKey) {
        if (seenMonthDays[ev.monthDayKey]) warnings.push('동일 월·일 중복: ' + ev.date);
        seenMonthDays[ev.monthDayKey] = true;
      }

      if (/(?:을를|를을|이가|가이|은는|는은|으로로)/.test(txt)) {
        errors.push('조사 오류 의심: ' + txt);
      }

      for (var p = 0; p < cfg.BANNED_POETIC_WORDS.length; p++) {
        if (txt.indexOf(cfg.BANNED_POETIC_WORDS[p]) !== -1) errors.push('소설형 금칙어(' + cfg.BANNED_POETIC_WORDS[p] + '): ' + txt);
      }
      for (var t = 0; t < cfg.BANNED_TRIVIAL_PHRASES.length; t++) {
        if (txt.indexOf(cfg.BANNED_TRIVIAL_PHRASES[t]) !== -1) errors.push('사소한 잡무 금칙어(' + cfg.BANNED_TRIVIAL_PHRASES[t] + '): ' + txt);
      }
      for (var v = 0; v < cfg.BANNED_VAGUE_SUBSTRINGS.length; v++) {
        if (txt.indexOf(cfg.BANNED_VAGUE_SUBSTRINGS[v]) !== -1) errors.push('모호 표현 금칙어(' + cfg.BANNED_VAGUE_SUBSTRINGS[v] + '): ' + txt);
      }
      if (ev.stageAtEvent === 'teen' || (ev.ageAtEvent !== undefined && ev.ageAtEvent <= 18)) {
        for (var a = 0; a < cfg.ADULT_ONLY_KEYWORDS.length; a++) {
          if (txt.indexOf(cfg.ADULT_ONLY_KEYWORDS[a]) !== -1) errors.push('미성년자 부적합 사건(' + cfg.ADULT_ONLY_KEYWORDS[a] + '): ' + txt);
        }
      }
    }

    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  function validateSimulationResult(result) {
    var errors = [];
    if (!result || !result.rank || !result.worldline) return { ok: false, errors: ['시뮬레이션 결과 구조 불완전'] };
    if (!Number.isFinite(result.chosenScore)) errors.push('chosenScore 오류');
    if (result.rank.rank < 1 || result.rank.rank > result.rank.totalRuns) errors.push('rank 범위 오류: ' + result.rank.rank);
    if (!Array.isArray(result.worldline.timeline) || !result.worldline.timeline.length) errors.push('worldline.timeline 비어 있음');
    return { ok: errors.length === 0, errors: errors };
  }

  PFS.validator = Object.freeze({
    validateProfile: validateProfile,
    validateEvents: validateEvents,
    validateSimulationResult: validateSimulationResult
  });
})(typeof window !== 'undefined' ? window : globalThis);
