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
        if (typeof v !== 'number' || !Number.isFinite(v)) {
          errors.push('latent.' + k + ' 값이 유효한 숫자가 아닙니다.');
        } else if (v < 0 || v > 1) {
          errors.push('latent.' + k + ' 값이 [0, 1] 범위를 벗어났습니다: ' + v);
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

    var seenText = {};
    var prevTs = -Infinity;
    var datePattern = /^\d{4}년 \d{1,2}월 \d{1,2}일$/;
    var brokenParticlePattern = /(?:을를|를을|이가|가이|은는|는은|으로로|」을|」를)/;

    for (var i = 0; i < eventResult.events.length; i++) {
      var ev = eventResult.events[i];
      if (!datePattern.test(ev.date || '')) {
        errors.push('잘못된 날짜 형식: ' + ev.date);
      }
      if (typeof ev.timestamp === 'number' && ev.timestamp < prevTs) {
        errors.push('사건 날짜가 오름차순으로 정렬되지 않았습니다: ' + ev.line);
      }
      prevTs = ev.timestamp;

      if (seenText[ev.text]) {
        warnings.push('중복 사건 문장 감지: ' + ev.text);
      }
      seenText[ev.text] = true;

      if (brokenParticlePattern.test(ev.text || '')) {
        warnings.push('조사 오류 의심 구간: ' + ev.text);
      }

      for (var b = 0; b < cfg.BANNED_POETIC_WORDS.length; b++) {
        var bw = cfg.BANNED_POETIC_WORDS[b];
        if ((ev.text || '').indexOf(bw) !== -1) {
          errors.push('금칙 소설형 표현(' + bw + ') 포함: ' + ev.text);
        }
      }
    }

    return {
      ok: errors.length === 0,
      errors: errors,
      warnings: warnings
    };
  }

  function validateSimulationResult(result) {
    var errors = [];
    if (!result || !result.rank || !result.worldline) {
      return { ok: false, errors: ['시뮬레이션 결과 구조가 불완전합니다.'] };
    }
    if (!Number.isFinite(result.chosenScore)) {
      errors.push('chosenScore가 유한 숫자가 아닙니다.');
    }
    if (result.rank.rank < 1 || result.rank.rank > result.rank.totalRuns) {
      errors.push('rank 범위 오류: ' + result.rank.rank + ' / ' + result.rank.totalRuns);
    }
    if (!Array.isArray(result.worldline.timeline) || result.worldline.timeline.length === 0) {
      errors.push('worldline.timeline이 비어 있습니다.');
    }
    return { ok: errors.length === 0, errors: errors };
  }

  PFS.validator = Object.freeze({
    validateProfile: validateProfile,
    validateEvents: validateEvents,
    validateSimulationResult: validateSimulationResult
  });
})(typeof window !== 'undefined' ? window : globalThis);
