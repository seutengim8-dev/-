(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};

  var HISTORY_KEY = 'pfs_history_v4';
  var PRED_KEY = 'pfs_predictions_v4';
  var BOOKMARK_KEY = 'pfs_bookmarks_v4';
  var PACKS_KEY = 'pfs_custom_packs_v4';
  var BIO_KEY = 'pfs_saved_bio_v4';
  var LEGACY_HIST_KEYS = ['pfs_history_v3', 'pfs_history_v2'];
  var LEGACY_PRED_KEYS = ['pfs_predictions_v3'];
  var MAX_RECORDS = 50;
  var MAX_PRED_RUNS = 20;
  var MAX_BOOKMARKS = 15;

  function canUseStorage() {
    try {
      var k = '__pfs_test__';
      root.localStorage.setItem(k, '1');
      root.localStorage.removeItem(k);
      return true;
    } catch (_) {
      return false;
    }
  }

  function safeSetJSON(key, value) {
    if (!canUseStorage()) return false;
    try {
      root.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      // Retry after trimming oldest half if quota exceeded
      try {
        if (Array.isArray(value) && value.length > 4) {
          root.localStorage.setItem(key, JSON.stringify(value.slice(0, Math.ceil(value.length / 2))));
          return true;
        }
      } catch (__) {}
      return false;
    }
  }

  function readArrayWithMigration(key, legacyKeys) {
    if (!canUseStorage()) return [];
    try {
      var raw = root.localStorage.getItem(key);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
      if (Array.isArray(legacyKeys)) {
        for (var i = 0; i < legacyKeys.length; i++) {
          var lraw = root.localStorage.getItem(legacyKeys[i]);
          if (lraw) {
            var lp = JSON.parse(lraw);
            if (Array.isArray(lp) && lp.length) {
              safeSetJSON(key, lp);
              return lp;
            }
          }
        }
      }
      return [];
    } catch (_) {
      return [];
    }
  }

  function loadHistory() { return readArrayWithMigration(HISTORY_KEY, LEGACY_HIST_KEYS); }

  function loadSavedBio() {
    if (!canUseStorage()) return null;
    try { return root.localStorage.getItem(BIO_KEY); } catch (_) { return null; }
  }

  function saveBio(text) {
    if (!canUseStorage()) return false;
    try { root.localStorage.setItem(BIO_KEY, String(text)); return true; } catch (_) { return false; }
  }

  function clearSavedBio() {
    if (!canUseStorage()) return false;
    try { root.localStorage.removeItem(BIO_KEY); return true; } catch (_) { return false; }
  }

  function saveRun(entry) {
    var list = loadHistory();
    var rec = {
      id: 'run_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      createdAt: new Date().toISOString(),
      worldlineSeed: entry.worldlineSeed,
      masterSeed: entry.masterSeed,
      totalRuns: entry.totalRuns,
      eventCount: entry.eventCount,
      horizonDays: entry.horizonDays,
      selectionMode: entry.selectionMode || 'most_realistic',
      plausibilityScore: entry.plausibilityScore !== undefined ? entry.plausibilityScore : null,
      modeDensityPct: entry.modeDensityPct !== undefined ? entry.modeDensityPct : null,
      quantiles: entry.quantiles || null,
      riskMetrics: entry.riskMetrics || null,
      rank: entry.rank,
      summaryText: String(entry.summaryText || '').slice(0, 300)
    };
    list.unshift(rec);
    if (list.length > MAX_RECORDS) list = list.slice(0, MAX_RECORDS);
    return safeSetJSON(HISTORY_KEY, list) ? rec.id : null;
  }

  function clearHistory() {
    if (!canUseStorage()) return false;
    try { root.localStorage.removeItem(HISTORY_KEY); return true; } catch (_) { return false; }
  }

  function loadPredictions() { return readArrayWithMigration(PRED_KEY, LEGACY_PRED_KEYS); }

  function predictionEndTime(run) {
    var value = run && run.endDateIso;
    if (typeof value !== 'string') return null;
    var dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    var time = Date.parse(dateOnly ? value + 'T00:00:00Z' : value);
    if (!Number.isFinite(time)) return null;
    if (dateOnly) {
      if (new Date(time).toISOString().slice(0, 10) !== value) return null;
      return time + 86400000;
    }
    return time;
  }

  function predictionHorizonComplete(run) {
    var end = predictionEndTime(run);
    return end !== null && Date.now() >= end;
  }

  function predictionOutcomeEligible(run, item) {
    if (!predictionHorizonComplete(run) || !item || typeof item.occurred !== 'boolean') return false;
    if (item.occurred === false) {
      var resolvedAt = Date.parse(item.resolvedAt);
      return Number.isFinite(resolvedAt) && resolvedAt >= predictionEndTime(run);
    }
    return true;
  }

  function savePredictionSet(runId, endDateIso, cohortItems) {
    if (typeof runId !== 'string' || !runId || predictionEndTime({ endDateIso: endDateIso }) === null ||
        !Array.isArray(cohortItems) || !cohortItems.length ||
        cohortItems.some(function (item) {
          return !item || !item.id || !Number.isFinite(item.probability) || item.probability < 0 || item.probability > 1;
        })) return false;
    var ids = Object.create(null);
    for (var c = 0; c < cohortItems.length; c++) {
      if (ids[cohortItems[c].id]) return false;
      ids[cohortItems[c].id] = true;
    }
    var list = loadPredictions();
    if (list.some(function (run) { return run.runId === runId; })) return false;
    list.unshift({
      runId: runId,
      createdAt: new Date().toISOString(),
      endDateIso: endDateIso || null,
      items: cohortItems.map(function (it) {
        return {
          eventId: it.id,
          label: it.label || it.id,
          axis: it.axis,
          predictedProb: Number(it.probability),
          occurred: null
        };
      })
    });
    if (list.length > MAX_PRED_RUNS) list = list.slice(0, MAX_PRED_RUNS);
    return safeSetJSON(PRED_KEY, list);
  }

  function resolvePrediction(runId, eventId, occurredBool) {
    if (occurredBool !== true && occurredBool !== false && occurredBool !== null) return false;
    var list = loadPredictions();
    var updated = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].runId !== runId) continue;
      if (occurredBool === false && !predictionHorizonComplete(list[i])) return false;
      for (var j = 0; j < list[i].items.length; j++) {
        if (list[i].items[j].eventId === eventId) {
          list[i].items[j].occurred = occurredBool;
          list[i].items[j].resolvedAt = occurredBool === null ? null : new Date().toISOString();
          updated = true;
          break;
        }
      }
    }
    if (!updated) return false;
    return safeSetJSON(PRED_KEY, list);
  }

  function flattenResolvedPredictions() {
    var runs = loadPredictions();
    var out = [];
    var seen = {};
    for (var i = 0; i < runs.length; i++) {
      var items = runs[i].items || [];
      for (var j = 0; j < items.length; j++) {
        if (!runs[i].runId || !items[j].eventId) continue;
        var key = JSON.stringify([runs[i].runId, items[j].eventId]);
        if (seen[key]) continue;
        seen[key] = true;
        if (!predictionOutcomeEligible(runs[i], items[j])) continue;
        out.push({ predictedProb: items[j].predictedProb, occurred: items[j].occurred });
      }
    }
    return out;
  }

  function loadBookmarks() { return readArrayWithMigration(BOOKMARK_KEY, []); }
  function saveBookmark(bm) {
    var list = loadBookmarks();
    list.unshift({
      id: 'bm_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      createdAt: new Date().toISOString(),
      name: String(bm.name || '시나리오').slice(0, 60),
      worldlineSeed: bm.worldlineSeed,
      masterSeed: bm.masterSeed,
      chosenScore: bm.chosenScore,
      plausibilityScore: bm.plausibilityScore,
      interventionId: bm.interventionId || 'none',
      quantiles: bm.quantiles || null,
      riskMetrics: bm.riskMetrics || null
    });
    if (list.length > MAX_BOOKMARKS) list = list.slice(0, MAX_BOOKMARKS);
    return safeSetJSON(BOOKMARK_KEY, list);
  }
  function deleteBookmark(bmId) {
    var list = loadBookmarks().filter(function (b) { return b.id !== bmId; });
    return safeSetJSON(BOOKMARK_KEY, list);
  }

  function loadCustomPacks() { return readArrayWithMigration(PACKS_KEY, []); }
  function saveCustomPack(packObj) {
    if (!packObj || !packObj.name || !Array.isArray(packObj.events)) return false;
    var list = loadCustomPacks().filter(function (p) { return p.name !== packObj.name; });
    list.unshift(packObj);
    return safeSetJSON(PACKS_KEY, list.slice(0, 12));
  }
  function deleteCustomPack(name) {
    return safeSetJSON(PACKS_KEY, loadCustomPacks().filter(function (p) { return p.name !== name; }));
  }

  function exportBackupJSON() {
    return {
      schema: 'pfs-backup-v4',
      exportedAt: new Date().toISOString(),
      history: loadHistory(),
      predictions: loadPredictions(),
      bookmarks: loadBookmarks(),
      customPacks: loadCustomPacks()
    };
  }

  function importBackupJSON(rawText, mode) {
    var parsed;
    try { parsed = typeof rawText === 'string' ? JSON.parse(rawText) : rawText; }
    catch (_) { return { ok: false, error: 'JSON 파싱 실패' }; }
    if (!parsed || typeof parsed !== 'object') return { ok: false, error: '유효하지 않은 백업 객체' };
    var merge = mode !== 'replace';

    function mergeByKey(cur, inc, keyFn, maxLen) {
      if (!merge) return inc.slice(0, maxLen);
      var seen = {};
      var out = [];
      cur.concat(inc).forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        var k = keyFn(item);
        if (seen[k]) return;
        seen[k] = true;
        out.push(item);
      });
      return out.slice(0, maxLen);
    }

    var counts = { history: 0, predictions: 0, bookmarks: 0, customPacks: 0 };
    if (Array.isArray(parsed.history)) {
      var h = mergeByKey(loadHistory(), parsed.history, function (x) { return x.id || x.createdAt; }, MAX_RECORDS);
      safeSetJSON(HISTORY_KEY, h); counts.history = h.length;
    }
    if (Array.isArray(parsed.predictions)) {
      var p = mergeByKey(loadPredictions(), parsed.predictions, function (x) { return x.runId; }, MAX_PRED_RUNS);
      safeSetJSON(PRED_KEY, p); counts.predictions = p.length;
    }
    if (Array.isArray(parsed.bookmarks)) {
      var b = mergeByKey(loadBookmarks(), parsed.bookmarks, function (x) { return x.id; }, MAX_BOOKMARKS);
      safeSetJSON(BOOKMARK_KEY, b); counts.bookmarks = b.length;
    }
    if (Array.isArray(parsed.customPacks)) {
      var c = mergeByKey(loadCustomPacks(), parsed.customPacks, function (x) { return x.name; }, 12);
      safeSetJSON(PACKS_KEY, c); counts.customPacks = c.length;
    }
    return { ok: true, counts: counts };
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  function downloadJSON(dataObj, filename) {
    downloadBlob(new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json;charset=utf-8' }), filename || 'future_log_v4.json');
  }

  function downloadText(text, filename) {
    downloadBlob(new Blob([String(text || '')], { type: 'text/plain;charset=utf-8' }), filename || 'future_events_v4.txt');
  }

  // Formula-injection hardened CSV cell escaping (Excel/Calc safe)
  function escapeCsvCell(val) {
    var s = String(val === undefined || val === null ? '' : val);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function downloadEventsCSV(events, filename) {
    var header = ['인스턴스ID', '종류', '시각(ISO)', '날짜', '영역', '성향', '중요도', '거시국면', '연간기저율(%)', '팩', '인과선행', '사건내용', '가상 인물', '사회 변화', '4축 상태', '4축 변화량', '사건 나이', '대학교', '대학교 출처', '학과', '학과 출처', '입학 전형', '학적 사건', '대학 학과 자료 확인', '대학 자료 연도', '대학 자료 기준일', '대학 자료 지역', '대학 자료 출처'];
    var lines = [header.map(escapeCsvCell).join(',')];
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      var probPct = ev.annualProb !== undefined ? (ev.annualProb * 100).toFixed(1) : '';
      lines.push([
        ev.instanceId || ev.id || '', ev.type || 'major', Number.isFinite(ev.timestamp) ? new Date(ev.timestamp).toISOString() : '', ev.date || '', ev.axisLabel || '', ev.tone || '',
        ev.severity || '', ev.macroLabel || '', probPct, ev.pack || (!ev.type || ev.type === 'major' ? 'core' : ''),
        ev.causalFrom || '', ev.text || '', ev.people && ev.people.length ? PFS.events.describePeople(ev.people) : '',
        ev.worldUpdates ? ev.worldUpdates.map(function (u) { return u.text; }).join(' / ') : '',
        ev.values ? ev.values.join(', ') : '', ev.delta ? ev.delta.join(', ') : '',
        ev.ageAtEvent, ev.education ? ev.education.school : '', ev.education ? ev.education.schoolSource : '',
        ev.education ? ev.education.major : '', ev.education ? ev.education.majorSource : '',
        ev.education ? ev.education.admissionType : '', ev.education ? ev.education.status : '',
        ev.education && ev.education.evidence ? (ev.education.evidence.matched ? '자료에 있음' : '자료에서 확인하지 못함') : '',
        ev.education && ev.education.evidence ? ev.education.evidence.year : '',
        ev.education && ev.education.evidence ? ev.education.evidence.referenceDate : '',
        ev.education && ev.education.evidence ? ev.education.evidence.region : '',
        ev.education && ev.education.evidence ? ev.education.evidence.url : ''
      ].map(escapeCsvCell).join(','));
    }
    var csv = '\ufeff' + lines.join('\r\n');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename || 'future_events_v4.csv');
  }

  function copyText(text) {
    if (root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === 'function') {
      return root.navigator.clipboard.writeText(String(text || '')).then(function () { return true; }).catch(function () {
        return fallbackCopy(text);
      });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = String(text || '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (_) { return false; }
  }

  PFS.storage = Object.freeze({
    HISTORY_KEY: HISTORY_KEY,
    PRED_KEY: PRED_KEY,
    BOOKMARK_KEY: BOOKMARK_KEY,
    PACKS_KEY: PACKS_KEY,
    loadSavedBio: loadSavedBio,
    saveBio: saveBio,
    clearSavedBio: clearSavedBio,
    loadHistory: loadHistory,
    saveRun: saveRun,
    clearHistory: clearHistory,
    loadPredictions: loadPredictions,
    predictionHorizonComplete: predictionHorizonComplete,
    predictionOutcomeEligible: predictionOutcomeEligible,
    savePredictionSet: savePredictionSet,
    resolvePrediction: resolvePrediction,
    flattenResolvedPredictions: flattenResolvedPredictions,
    loadBookmarks: loadBookmarks,
    saveBookmark: saveBookmark,
    deleteBookmark: deleteBookmark,
    loadCustomPacks: loadCustomPacks,
    saveCustomPack: saveCustomPack,
    deleteCustomPack: deleteCustomPack,
    exportBackupJSON: exportBackupJSON,
    importBackupJSON: importBackupJSON,
    escapeCsvCell: escapeCsvCell,
    downloadJSON: downloadJSON,
    downloadText: downloadText,
    downloadEventsCSV: downloadEventsCSV,
    copyText: copyText
  });
})(typeof window !== 'undefined' ? window : globalThis);
