(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};

  var STORAGE_KEY = 'pfs_history_v1';
  var SCHEMA_VERSION = 1;
  var MAX_ITEMS = 10;

  function canUseStorage() {
    try {
      if (typeof localStorage === 'undefined') return false;
      var k = '__pfs_probe__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadHistory() {
    if (!canUseStorage()) return [];
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.items)) {
        return [];
      }
      return parsed.items;
    } catch (_) {
      return [];
    }
  }

  function saveRun(entry) {
    if (!canUseStorage() || !entry) return false;
    try {
      var items = loadHistory();
      var record = {
        id: 'run_' + Date.now(),
        savedAt: new Date().toISOString(),
        worldlineSeed: entry.worldlineSeed >>> 0,
        masterSeed: entry.masterSeed >>> 0,
        totalRuns: entry.totalRuns || 0,
        horizonDays: entry.horizonDays || 0,
        rank: entry.rank || null,
        summaryText: String(entry.summaryText || '').slice(0, 240)
      };
      items.unshift(record);
      if (items.length > MAX_ITEMS) items.length = MAX_ITEMS;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        items: items
      }));
      return true;
    } catch (_) {
      return false;
    }
  }

  function clearHistory() {
    if (!canUseStorage()) return false;
    try {
      localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (_) {
      return false;
    }
  }

  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function downloadText(text, filename) {
    var blob = new Blob([String(text || '')], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, filename || 'future_log.txt');
  }

  function downloadJSON(obj, filename) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, filename || 'future_log.json');
  }

  function escapeCsvCell(val) {
    var s = String(val === null || val === undefined ? '' : val);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function downloadEventsCSV(events, filename) {
    var header = ['날짜', '영역', '방향', '사건 기록'];
    var rows = [header.map(escapeCsvCell).join(',')];
    var list = Array.isArray(events) ? events : [];
    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      rows.push([ev.date, ev.axisLabel, ev.tone, ev.text].map(escapeCsvCell).join(','));
    }
    // UTF-8 BOM for clean Korean display in Excel
    var csv = '\uFEFF' + rows.join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, filename || 'future_events.csv');
  }

  function copyText(text) {
    var str = String(text || '');
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(str).then(function () { return true; }, function () { return fallbackCopy(str); });
    }
    return Promise.resolve(fallbackCopy(str));
  }

  function fallbackCopy(str) {
    try {
      var ta = document.createElement('textarea');
      ta.value = str;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  PFS.storage = Object.freeze({
    loadHistory: loadHistory,
    saveRun: saveRun,
    clearHistory: clearHistory,
    downloadText: downloadText,
    downloadJSON: downloadJSON,
    downloadEventsCSV: downloadEventsCSV,
    copyText: copyText
  });
})(typeof window !== 'undefined' ? window : globalThis);
