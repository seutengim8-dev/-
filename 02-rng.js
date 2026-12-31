(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};

  // Self-contained factory: safe to serialize via .toString() into a Blob Web Worker.
  function createRngModule() {
    function getCryptoSeed() {
      try {
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
          var buf = new Uint32Array(1);
          crypto.getRandomValues(buf);
          if (buf[0] !== 0) return buf[0] >>> 0;
        }
      } catch (_) {}
      var t = Date.now() & 0xffffffff;
      var r = Math.floor(Math.random() * 0xffffffff);
      return ((t ^ Math.imul(r, 0x45d9f3b)) >>> 0) || 0x9e3779b9;
    }

    function hashString(str) {
      var s = String(str || '');
      var h = 2166136261 >>> 0;
      for (var i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return h >>> 0;
    }

    function mixSeed(a, b) {
      var h = (a ^ Math.imul((b + 0x9e3779b9) | 0, 0x85ebca6b)) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
      return (h ^ (h >>> 16)) >>> 0;
    }

    function mulberry32(seed) {
      var state = seed >>> 0;
      return function next() {
        state = (state + 0x6d2b79f5) | 0;
        var t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function createNormal(rng) {
      var hasSpare = false;
      var spare = 0;
      return function normal() {
        if (hasSpare) {
          hasSpare = false;
          return spare;
        }
        var u1 = rng();
        if (u1 < 1e-12) u1 = 1e-12;
        var u2 = rng();
        var mag = Math.sqrt(-2.0 * Math.log(u1));
        spare = mag * Math.sin(6.283185307179586 * u2);
        hasSpare = true;
        return mag * Math.cos(6.283185307179586 * u2);
      };
    }

    // Bounded heavy-tail shock inspired by Cauchy distribution
    function sampleShock(rng, probability, scale, cap) {
      if (rng() >= probability) return 0;
      var u = rng();
      if (u < 0.002) u = 0.002;
      if (u > 0.998) u = 0.998;
      var raw = Math.tan(Math.PI * (u - 0.5)) * scale;
      var lim = cap > 0 ? cap : 2.5;
      if (raw > lim) return lim;
      if (raw < -lim) return -lim;
      return raw;
    }

    function randInt(rng, minInclusive, maxInclusive) {
      var lo = Math.floor(minInclusive);
      var hi = Math.floor(maxInclusive);
      if (hi <= lo) return lo;
      return lo + Math.floor(rng() * (hi - lo + 1));
    }

    function pick(rng, list) {
      if (!list || !list.length) return null;
      return list[Math.floor(rng() * list.length)];
    }

    return {
      getCryptoSeed: getCryptoSeed,
      hashString: hashString,
      mixSeed: mixSeed,
      mulberry32: mulberry32,
      createNormal: createNormal,
      sampleShock: sampleShock,
      randInt: randInt,
      pick: pick
    };
  }

  var api = createRngModule();
  api.factory = createRngModule;
  PFS.rng = api;
})(typeof window !== 'undefined' ? window : globalThis);
