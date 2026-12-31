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
    var preStart = Math.max(0, matchIndex - 8);
    var postEnd = Math.min(lowerText.length, matchIndex + 10);
    var pre = lowerText.slice(preStart, matchIndex);
    var post = lowerText.slice(matchIndex, postEnd);

    for (var i = 0; i < cfg.NEGATION_TOKENS.length; i++) {
      if (pre.indexOf(cfg.NEGATION_TOKENS[i]) !== -1) return true;
    }
    return /(?:안\s*함|안\s*해|하지\s*않|않고|않음|없음|없다|없어|못함|못해|그만둠|중단함|아님|아니)/.test(post);
  }

  function extractAge(text, manualAge) {
    if (manualAge !== undefined && manualAge !== null && String(manualAge).trim() !== '') {
      var mNum = parseInt(manualAge, 10);
      if (Number.isFinite(mNum) && mNum >= 13 && mNum <= 85) return mNum;
    }
    var s = String(text || '');
    var m1 = s.match(/(?:만\s*)?(\d{1,2})\s*(?:세|살)/);
    if (m1) {
      var n = parseInt(m1[1], 10);
      if (n >= 13 && n <= 85) return n;
    }
    if (/고3|고등\s*3/.test(s)) return 19;
    if (/고2|고등\s*2/.test(s)) return 18;
    if (/고1|고등\s*1/.test(s)) return 17;
    if (/중3|중학\s*3/.test(s)) return 16;
    if (/중2|중학\s*2/.test(s)) return 15;
    if (/중1|중학\s*1/.test(s)) return 14;
    if (/고등학생/.test(s)) return 17;
    if (/중학생/.test(s)) return 15;
    if (/대학생|학부생/.test(s)) return 22;
    if (/대학원생/.test(s)) return 26;
    return 29;
  }

  function detectStage(lowerText, age, manualStage) {
    var allowed = { teen: 1, student: 1, jobseek: 1, worker: 1, business: 1 };
    if (manualStage && allowed[manualStage]) return manualStage;

    if (age <= 18 || /(중학생|고등학생|중[123]|고[123]|수능 준비)/.test(lowerText)) {
      return 'teen';
    }
    if (/(대학원|학부|대학생|휴학생|재학생|졸업 예정|졸업반)/.test(lowerText)) {
      return 'student';
    }
    if (/(창업|사업가|자영업|대표|프리랜서|1인 기업|매장 운영|쇼핑몰 운영)/.test(lowerText)) {
      return 'business';
    }
    if (/(취준|취업 준비|백수|구직|공시생|수험생|무직)/.test(lowerText) && !/(직장인|재직|회사원|근무 중)/.test(lowerText)) {
      return 'jobseek';
    }
    if (/(직장인|회사원|개발자|엔지니어|디자이너|마케터|매니저|재직|근무|출근|연봉|대리|과장|팀장|선생님|교사|간호사|공무원)/.test(lowerText)) {
      return 'worker';
    }
    if (age <= 23) return 'student';
    if (age <= 26) return 'jobseek';
    return 'worker';
  }

  function inferInitialFlags(lowerText, stage, age, manualFlags) {
    var mf = manualFlags || {};
    var isTeen = stage === 'teen';
    var isStudent = stage === 'student';

    var hasJob = (stage === 'worker' || stage === 'business');
    if (isTeen) hasJob = false;

    var inRelationship = false;
    if (typeof mf.inRelationship === 'boolean') {
      inRelationship = mf.inRelationship;
    } else if (!isTeen && /(연애 중|여자친구|남자친구|애인|교제 중|동거 중|예비신부|예비신랑)/.test(lowerText)) {
      var relIdx = lowerText.search(/(연애 중|여자친구|남자친구|애인|교제 중)/);
      inRelationship = relIdx === -1 || !hasNegationNear(lowerText, relIdx);
    }

    var isMarried = false;
    if (typeof mf.isMarried === 'boolean') {
      isMarried = mf.isMarried;
    } else if (age >= 23 && /(기혼|결혼했|남편|아내|배우자|유부)/.test(lowerText)) {
      var marIdx = lowerText.search(/(기혼|결혼했|남편|아내|배우자)/);
      isMarried = marIdx === -1 || !hasNegationNear(lowerText, marIdx);
    }
    if (isMarried) inRelationship = true;

    var livesAlone = false;
    if (typeof mf.livesAlone === 'boolean') {
      livesAlone = mf.livesAlone;
    } else if (!isTeen && /(자취|혼자 살|원룸|오피스텔|독립했|1인 가구)/.test(lowerText)) {
      livesAlone = true;
    }

    var hasLicense = false;
    if (typeof mf.hasLicense === 'boolean') {
      hasLicense = mf.hasLicense;
    } else if (age >= 19 && /(운전면허|자차|운전하|차량|승용차|출퇴근 차)/.test(lowerText)) {
      hasLicense = true;
    }

    var hasCar = Boolean(mf.hasCar) || (age >= 20 && /(자차|내 차|승용차 보유|차 샀|차량 보유)/.test(lowerText));
    if (hasCar) hasLicense = true;

    var hasDebt = false;
    if (typeof mf.hasDebt === 'boolean') {
      hasDebt = mf.hasDebt;
    } else if (/(대출|빚|부채|학자금|할부 상환|마이너스통장)/.test(lowerText)) {
      var debtIdx = lowerText.search(/(대출|빚|부채|학자금)/);
      hasDebt = debtIdx === -1 || !hasNegationNear(lowerText, debtIdx);
    }

    var ownsHome = Boolean(mf.ownsHome) || (age >= 25 && /(자가|내 집|집을 샀|아파트 매수|분양 받)/.test(lowerText));
    var hasPet = Boolean(mf.hasPet) || /(반려견|반려묘|강아지 키|고양이 키)/.test(lowerText);

    return {
      isTeen: isTeen,
      isStudent: isStudent,
      hasJob: hasJob,
      inBusiness: stage === 'business',
      inRelationship: inRelationship,
      isMarried: isMarried,
      livesAlone: livesAlone,
      hasLicense: hasLicense,
      hasCar: hasCar,
      hasDebt: hasDebt,
      ownsHome: ownsHome,
      hasPet: hasPet
    };
  }

  function detectVerifiedTopics(lowerText) {
    var out = [];
    for (var i = 0; i < cfg.VERIFIED_TOPIC_LEXICON.length; i++) {
      var entry = cfg.VERIFIED_TOPIC_LEXICON[i];
      for (var m = 0; m < entry.match.length; m++) {
        var tok = entry.match[m];
        var idx = lowerText.indexOf(tok);
        if (idx !== -1 && !hasNegationNear(lowerText, idx)) {
          out.push(entry.label);
          break;
        }
      }
    }
    return out.slice(0, 3);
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
      if (score > 0) scored.push({ key: rule.key, label: rule.label, score: score });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 3);
  }

  function scoreLatent(lowerText, seedHash) {
    var latent = {};
    var ruleHashRng = rng.mulberry32(seedHash ^ 0x51f15e1d);
    for (var i = 0; i < cfg.LATENT_RULES.length; i++) {
      var rule = cfg.LATENT_RULES[i];
      var value = 0.50 + (ruleHashRng() - 0.5) * 0.14;
      for (var p = 0; p < rule.pos.length; p++) {
        var pidx = lowerText.indexOf(rule.pos[p]);
        if (pidx !== -1) value += hasNegationNear(lowerText, pidx) ? -0.07 : 0.085;
      }
      for (var n = 0; n < rule.neg.length; n++) {
        var nidx = lowerText.indexOf(rule.neg[n]);
        if (nidx !== -1) value += hasNegationNear(lowerText, nidx) ? 0.05 : -0.085;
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
    var age = extractAge(text, opts.age);
    var stage = detectStage(lower, age, opts.stage);
    var initialFlags = inferInitialFlags(lower, stage, age, opts.flags);
    var domains = detectDomains(lower);
    var verifiedTopics = detectVerifiedTopics(lower);
    var latent = scoreLatent(lower, profileSeed);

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
      age: age,
      stage: stage,
      initialFlags: initialFlags,
      domains: domains,
      domainKeys: domains.map(function (d) { return d.key; }),
      verifiedTopics: verifiedTopics,
      latent: latent
    };
  }

  PFS.profiler = Object.freeze({
    analyze: analyze,
    extractAge: extractAge,
    detectStage: detectStage,
    inferInitialFlags: inferInitialFlags,
    detectVerifiedTopics: detectVerifiedTopics,
    detectDomains: detectDomains,
    hasNegationNear: hasNegationNear
  });
})(typeof window !== 'undefined' ? window : globalThis);
