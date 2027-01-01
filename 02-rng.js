(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};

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

    // 128-bit state PRNG (Small Fast Chaotic 32) for massive parallel Monte Carlo trials
    function sfc32(seed) {
      var s0 = seed >>> 0;
      var a = mixSeed(s0, 0x243f6a88);
      var b = mixSeed(s0, 0x85a308d3);
      var c = mixSeed(s0, 0x13198a2e);
      var d = mixSeed(s0, 0x03707344) || 1;
      for (var warm = 0; warm < 12; warm++) {
        var wt = (a + b) | 0;
        a = b ^ (b >>> 9);
        b = (c + (c << 3)) | 0;
        c = ((c << 21) | (c >>> 11));
        d = (d + 1) | 0;
        wt = (wt + d) | 0;
        c = (c + wt) | 0;
      }
      return function next() {
        a |= 0; b |= 0; c |= 0; d |= 0;
        var t = (a + b) | 0;
        a = b ^ (b >>> 9);
        b = (c + (c << 3)) | 0;
        c = ((c << 21) | (c >>> 11));
        d = (d + 1) | 0;
        t = (t + d) | 0;
        c = (c + t) | 0;
        return (t >>> 0) / 4294967296;
      };
    }

    function createPrng(seed, kind) {
      return kind === 'sfc32' ? sfc32(seed) : mulberry32(seed);
    }

    function createNormal(rng, signFlip) {
      var hasSpare = false;
      var spare = 0;
      var sgn = signFlip === -1 ? -1 : 1;
      return function normal() {
        if (hasSpare) {
          hasSpare = false;
          return spare * sgn;
        }
        var u1 = rng();
        if (u1 < 1e-12) u1 = 1e-12;
        var u2 = rng();
        var mag = Math.sqrt(-2.0 * Math.log(u1));
        spare = mag * Math.sin(6.283185307179586 * u2);
        hasSpare = true;
        return mag * Math.cos(6.283185307179586 * u2) * sgn;
      };
    }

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

    // Asymmetric tail jump: heavier negative tail (accidents, layoffs, scams) than upside windfalls
    function sampleAsymmetricShock(rng, probability, negScale, posScale, cap, negProb) {
      if (rng() >= probability) return 0;
      var isNeg = rng() < negProb;
      var u = rng();
      if (u < 1e-4) u = 1e-4;
      var mag = -Math.log(u) * (isNeg ? negScale : posScale);
      var lim = cap > 0 ? cap : 2.4;
      if (mag > lim) mag = lim;
      return isNeg ? -mag : mag;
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
      sfc32: sfc32,
      createPrng: createPrng,
      createNormal: createNormal,
      sampleShock: sampleShock,
      sampleAsymmetricShock: sampleAsymmetricShock,
      randInt: randInt,
      pick: pick
    };
  }

  var api = createRngModule();
  api.factory = createRngModule;
  PFS.rng = api;
})(typeof window !== 'undefined' ? window : globalThis);
