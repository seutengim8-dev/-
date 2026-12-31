(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.config || !PFS.rng) {
    throw new Error('[PFS.profiler] 01-config.js, 02-rng.js가 먼저 로드되어야 합니다.');
  }

  var cfg = PFS.config;
  var rng = PFS.rng;

  function clamp01(v) {
    return v < 0.05 ? 0.05 : (v > 0.95 ? 0.95 : v);
  }

  function hasNegationNear(lowerText, matchIndex) {
    // Check a short window before and after the keyword for simple Korean negation cues
    var preStart = Math.max(0, matchIndex - 8);
    var postEnd = Math.min(lowerText.length, matchIndex + 10);
    var pre = lowerText.slice(preStart, matchIndex);
    var post = lowerText.slice(matchIndex, postEnd);

    for (var i = 0; i < cfg.NEGATION_TOKENS.length; i++) {
      var tok = cfg.NEGATION_TOKENS[i];
      if (pre.indexOf(tok) !== -1) return true;
    }
    if (/(?:안\s*함|안\s*해|하지\s*않|않고|않음|없음|없다|없어|못함|못해|그만둠|중단함)/.test(post)) {
      return true;
    }
    return false;
  }

  function extractAge(text) {
    var m1 = String(text || '').match(/(?:만\s*)?(\d{2})\s*(?:세|살)/);
    if (m1) {
      var n = parseInt(m1[1], 10);
      if (n >= 12 && n <= 85) return n;
    }
    return null;
  }

  function stripParticle(token) {
    var t = token;
    var endings = ['에서는', '으로는', '에게는', '에서', '으로', '에게', '부터', '까지', '처럼', '보다', '은', '는', '이', '가', '을', '를', '과', '와', '도', '만', '에', '의', '로'];
    for (var i = 0; i < endings.length; i++) {
      var e = endings[i];
      if (t.length - e.length >= 2 && t.slice(t.length - e.length) === e) {
        return t.slice(0, t.length - e.length);
      }
    }
    return t;
  }

  function extractKeywords(text, maxCount) {
    var limit = maxCount > 0 ? maxCount : 6;
    var cleaned = String(text || '').replace(/[^0-9A-Za-z가-힣\s]/g, ' ');
    var parts = cleaned.split(/\s+/);
    var freq = {};
    var order = [];

    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i].trim();
      if (raw.length < 2 || raw.length > 12) continue;
      if (/^\d+$/.test(raw)) continue;
      if (cfg.STOPWORDS[raw]) continue;

      var stem = stripParticle(raw);
      if (stem.length < 2 || stem.length > 10) continue;
      if (cfg.STOPWORDS[stem]) continue;
      if (/^\d+(?:세|살|년|개월|월|일|만원|억)$/.test(stem)) continue;

      if (!freq[stem]) {
        freq[stem] = 1;
        order.push(stem);
      } else {
        freq[stem]++;
      }
    }

    order.sort(function (a, b) {
      if (freq[b] !== freq[a]) return freq[b] - freq[a];
      return b.length - a.length;
    });

    return order.slice(0, limit);
  }

  function detectDomains(lowerText) {
    var scored = [];
    for (var i = 0; i < cfg.DOMAIN_RULES.length; i++) {
      var rule = cfg.DOMAIN_RULES[i];
      var score = 0;
      for (var k = 0; k < rule.keywords.length; k++) {
        var kw = rule.keywords[k];
        var idx = lowerText.indexOf(kw);
        if (idx !== -1 && !hasNegationNear(lowerText, idx)) {
          score += kw.length >= 3 ? 1.5 : 1.0;
        }
      }
      if (score > 0) {
        scored.push({ key: rule.key, label: rule.label, score: score });
      }
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 3);
  }

  function scoreLatent(lowerText, seedHash) {
    var latent = {};
    var ruleHashRng = rng.mulberry32(seedHash ^ 0x51f15e1d);

    for (var i = 0; i < cfg.LATENT_RULES.length; i++) {
      var rule = cfg.LATENT_RULES[i];
      // Small deterministic prior centered near 0.50 so blank/short intros still vary smoothly
      var value = 0.50 + (ruleHashRng() - 0.5) * 0.14;
      for (var p = 0; p < rule.pos.length; p++) {
        var pk = rule.pos[p];
        var pidx = lowerText.indexOf(pk);
        if (pidx !== -1) {
          value += hasNegationNear(lowerText, pidx) ? -0.07 : 0.085;
        }
      }
      for (var n = 0; n < rule.neg.length; n++) {
        var nk = rule.neg[n];
        var nidx = lowerText.indexOf(nk);
        if (nidx !== -1) {
          value += hasNegationNear(lowerText, nidx) ? 0.05 : -0.085;
        }
      }
      latent[rule.axis] = Number(clamp01(value).toFixed(4));
    }

    return latent;
  }

  function analyze(rawText, options) {
    var text = String(rawText || '').trim();
    var opts = options || {};
    var lower = text.toLowerCase();
    var profileSeed = rng.hashString(text || 'anonymous-profile');
    var detectedAge = extractAge(text);
    var domains = detectDomains(lower);
    var keywords = extractKeywords(text, 6);
    var latent = scoreLatent(lower, profileSeed);

    // Optional manual overrides (e.g. if UI exposes sliders)
    if (opts.latentOverrides && typeof opts.latentOverrides === 'object') {
      for (var k in opts.latentOverrides) {
        if (Object.prototype.hasOwnProperty.call(latent, k)) {
          var v = Number(opts.latentOverrides[k]);
          if (Number.isFinite(v)) latent[k] = Number(clamp01(v).toFixed(4));
        }
      }
    }

    return {
      rawLength: text.length,
      profileSeed: profileSeed,
      age: detectedAge,
      domains: domains,
      domainKeys: domains.map(function (d) { return d.key; }),
      keywords: keywords,
      latent: latent
    };
  }

  PFS.profiler = Object.freeze({
    analyze: analyze,
    extractAge: extractAge,
    extractKeywords: extractKeywords,
    detectDomains: detectDomains,
    hasNegationNear: hasNegationNear
  });
})(typeof window !== 'undefined' ? window : globalThis);
