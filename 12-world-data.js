(function (root) {
  'use strict';
  var PFS = root.PFS = root.PFS || {};

  function open(document) {
    if (!document || document.format !== 'pfs-world-development-v1' ||
        !document.countries || typeof document.countries !== 'object' ||
        !Array.isArray(document.indicators) || !document.indicators.length ||
        typeof document.retrievedUtc !== 'string') {
      throw new Error('지원하지 않는 세계 통계 파일입니다.');
    }
    var countries = document.countries;
    var countryCodes = Object.keys(countries);
    if (!countryCodes.length || countryCodes.some(function (code) {
      return !/^[A-Z]{3}$/.test(code) || typeof countries[code] !== 'string' || !countries[code];
    })) throw new Error('국가 정보가 올바르지 않습니다.');
    var indicators = Object.create(null);
    document.indicators.forEach(function (item) {
      if (!item || typeof item.id !== 'string' || !/^[A-Z0-9.]+$/.test(item.id) ||
          indicators[item.id] || typeof item.name !== 'string' || !item.name ||
          typeof item.description !== 'string' || typeof item.provider !== 'string' ||
          typeof item.updated !== 'string' || !item.series || typeof item.series !== 'object') {
        throw new Error('지표 정보가 올바르지 않습니다.');
      }
      Object.keys(item.series).forEach(function (country) {
        if (!Object.prototype.hasOwnProperty.call(countries, country) || !Array.isArray(item.series[country])) {
          throw new Error('국가별 지표 정보가 올바르지 않습니다.');
        }
        var years = new Set();
        item.series[country].forEach(function (row) {
          if (!row || !Number.isInteger(row.year) || row.year < 1800 || row.year > 2200 ||
              typeof row.value !== 'number' || !Number.isFinite(row.value) || years.has(row.year)) {
            throw new Error('관측값 또는 연도가 올바르지 않습니다.');
          }
          years.add(row.year);
        });
      });
      indicators[item.id] = item;
    });

    function series(country, indicator) {
      var item = indicators[indicator];
      if (!Object.prototype.hasOwnProperty.call(countries, country) || !item) {
        throw new Error('알 수 없는 국가 또는 지표입니다.');
      }
      return (item.series[country] || []).slice().sort(function (a, b) { return b.year - a.year; });
    }

    function baseline(country) {
      var inflation = series(country, 'FP.CPI.TOTL.ZG');
      var unemployment = series(country, 'SL.UEM.TOTL.ZS');
      var unemploymentByYear = new Map(unemployment.map(function (row) { return [row.year, row.value]; }));
      var match = inflation.find(function (row) { return unemploymentByYear.has(row.year); });
      if (!match) throw new Error('같은 연도의 물가상승률과 실업률 자료가 없습니다.');
      var value = {
        mode: 'user', city: countries[country], inflation: match.value,
        unemployment: unemploymentByYear.get(match.year), date: match.year + '-12-31',
        source: 'World Bank WDI ' + match.year + '년 연간 자료 (' + country + '); 기준일은 연도 종료일'
      };
      return PFS.world.validateBaseline(value);
    }

    return Object.freeze({
      retrievedUtc: document.retrievedUtc,
      countries: countries,
      indicators: document.indicators,
      series: series,
      baseline: baseline
    });
  }
  PFS.worldData = Object.freeze({ open: open });
})(typeof window !== 'undefined' ? window : globalThis);
