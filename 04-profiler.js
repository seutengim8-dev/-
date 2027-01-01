(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.config || !PFS.rng) {
    throw new Error('[PFS.profiler] 01-config.js, 02-rng.js가 먼저 로드되어야 합니다.');
  }

  var cfg = PFS.config;
  var rng = PFS.rng;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function clamp01(v) {
    return clamp(v, 0.05, 0.95);
  }

  function hasCashShortage(text) {
    return /(?:돈|현금|생활비|자금)(?:이|가|은|는|도)?\s*(?:(?:정말|거의|전혀|많이)\s*)?(?:없(?!지(?:는)?\s*않)|부족(?!하지\s*않)|모자라|모자란)/.test(text);
  }

  function hasNegationNear(lowerText, matchIndex, matchLen) {
    var before = lowerText.slice(Math.max(0, matchIndex - 12), matchIndex).split(/[.!?;,\n]/).pop();
    var after = lowerText.slice(matchIndex + (matchLen || 0), matchIndex + (matchLen || 0) + 24).split(/[.!?;,\n]/)[0];
    if (/(?:^|\s)(?:안|못)\s*$|(?:없는|아닌)\s*$/.test(before)) return true;
    return /^\s*(?:(?:을|를|이|가|은|는|도)\s*)?(?:(?:전혀|거의|더\s*이상|아직|자주|꾸준히|모두|전부|다)\s*)*(?:없(?!지(?:는)?\s*않)|부족(?!하지\s*않)|하지\s*않|하지\s*못|안\s*(?:하|해|했|한|함|키)|못\s*(?:하|해|했|한|함|키)|않|못함|못해|그만두|그만뒀|중단(?:했|함)|아니|아님|우지\s*않|(?:남아\s*)?있지\s*않|갚(?:았|은)|상환(?:했|완료))/.test(after);
  }

  // Checks ALL occurrences of regex pattern instead of only the first match
  function hasPositiveMatch(lowerText, regex) {
    var flags = regex.flags.indexOf('g') === -1 ? (regex.flags + 'g') : regex.flags;
    var gRe = new RegExp(regex.source, flags);
    var m;
    while ((m = gRe.exec(lowerText)) !== null) {
      if (!hasNegationNear(lowerText, m.index, m[0].length)) return true;
      if (m[0].length === 0) gRe.lastIndex++;
    }
    return false;
  }

  function writtenSelfAge(text) {
    var expression = /(?:만\s*|연\s*나이\s*)?(\d{1,2})\s*(?:세|살)/g;
    var match;
    while ((match = expression.exec(text)) !== null) {
      var before = text.slice(0, match.index).split(/[.!?;,\n]/).pop();
      var after = text.slice(expression.lastIndex, expression.lastIndex + 15);
      if (/^(?:이나|이나\s*)?\s*(?:어리|어린|적|많|차이|위|아래)/.test(after)) continue;
      if (/(?:동생|형제|자매|오빠|언니|누나|(?:^|[\s,.!?;])형(?=이|은|는|가|과|와|도|의|을|를|보다|[.,!?\s]|$)|부모|아버지|어머니|친구)/.test(before) &&
          !/(?:저|저는|제가|나|나는|내가)\s*(?:만|연나이)?\s*$/.test(before)) continue;
      var n = Number(match[1]);
      if (n >= 13 && n <= 85) return n;
    }
    return null;
  }

  function extractAge(text, manualAge) {
    if (manualAge !== undefined && manualAge !== null && String(manualAge).trim() !== '') {
      var mNum = parseInt(manualAge, 10);
      if (Number.isFinite(mNum) && mNum >= 13 && mNum <= 85) return mNum;
    }
    var s = String(text || '');
    var written = writtenSelfAge(s);
    if (written !== null) return written;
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

  function extractSibling(text, ownAge, ageSource, manualSibling) {
    if (manualSibling && manualSibling.relation) {
      var rawAge = String(manualSibling.age === undefined ? '' : manualSibling.age).trim();
      var manualAge = Number(rawAge);
      if (!/^(동생|형|오빠|누나|언니|형제자매)$/.test(manualSibling.relation) ||
          !/^\d{1,3}$/.test(rawAge) || manualAge < 0 || manualAge > 110) {
        throw new Error('형제자매 관계와 현재 나이(0~110)를 확인하세요.');
      }
      return { relation: manualSibling.relation, age: manualAge, source: '직접 입력' };
    }
    var s = String(text || '');
    if (/(?:동생|형제|자매|오빠|언니|누나|형)(?:이|은|는|가|도)?\s*(?:한\s*명도\s*)?(?:없|없는|아니)/.test(s)) return null;
    var relations = (s.match(/동생|오빠|언니|누나|형제자매|형제|자매|(?:^|[\s,.!?;])형(?=이|은|는|가|과|와|도|의|을|를|보다|[.,!?\s]|$)/g) || [])
      .map(function (item) { return item.trim(); });
    if (!relations.length || relations.some(function (item) { return item !== relations[0]; }) ||
        /(?:동생|형제|자매)\s*(?:이|은|가|는)?\s*(?:두|세|여러|[2-9])\s*(?:명|분)/.test(s)) return null;
    var relation = relations[0];
    if (relation === '형제' || relation === '자매') relation = '형제자매';
    var directPattern = /(?:동생|오빠|언니|누나|형제자매|형제|자매|형)(?:이|은|는|가)?\s*(?:현재\s*)?(?:만\s*|연\s*나이\s*)?(\d{1,3})\s*(?:살|세)(?!\s*(?:이나)?\s*(?:어리|어린|어려|적|많|차이))/g;
    var direct = directPattern.exec(s);
    if (direct && directPattern.exec(s)) return null;
    if (direct && Number(direct[1]) <= 110) {
      if (/^\s*(?:(?:이|은|는)\s*)?(?:아니|아님)/.test(s.slice(direct.index + direct[0].length))) return null;
      return { relation: relation, age: Number(direct[1]), source: '자기소개에서 추출' };
    }
    if (ageSource === '기본 가정' || ageSource === '학적 키워드로 가정') return null;
    var younger = s.match(/(?:동생(?:이|은|는|가)?\s*(?:(?:나보다|저보다)\s*)?(\d{1,2})\s*(?:살|세)(?:이나)?\s*(?:어리|어린|어려|적)|(?:나보다|저보다)?\s*(\d{1,2})\s*(?:살|세)(?:이나)?\s*(?:어린|적은)\s*동생)/);
    if (younger && relation === '동생') {
      if (/^\s*지\s*않/.test(s.slice(younger.index + younger[0].length))) return null;
      var siblingAge = ownAge - Number(younger[1] || younger[2]);
      if (siblingAge >= 0) return { relation: relation, age: siblingAge, source: '나이 차이로 추정' };
    }
    return null;
  }

  function extractNeighborhood(text, manualNeighborhood) {
    var manual = String(manualNeighborhood || '').trim();
    if (manual) {
      if (manual.length > 100 || /[\r\n]/.test(manual)) throw new Error('동네 이름은 한 줄 100자 이내로 입력하세요.');
      return { name: manual, source: '직접 입력' };
    }
    var s = String(text || '');
    var patterns = [
      /(?:동네|거주지|사는\s*곳)(?:는|은|이|가|\s*[:：])\s*([가-힣A-Za-z0-9·-]{1,30}(?:동|읍|면|리))(?=\s|[.,!?;]|이(?:다|야|고|며|에|라)|입니|$)/g,
      /([가-힣A-Za-z0-9·-]{1,30}(?:동|읍|면|리))\s*(?:에|에서)\s*(?:살고|살아|살며|산다|삽니다|거주)/g
    ];
    var matches = [];
    patterns.forEach(function (pattern) {
      var match;
      while ((match = pattern.exec(s)) !== null) {
        var prefix = s.slice(0, match.index).split(/[.!?;,\n]/).pop();
        var remainder = s.slice(pattern.lastIndex).split(/[.!?;,\n]/)[0];
        if (/(?:친구|지인|동생|형제|자매|부모|어머니|아버지|오빠|언니|누나|그녀|그는)/.test(prefix) &&
            !/(?:나는|제가|저는|내가)\s*$/.test(prefix)) continue;
        if (/(?:아니|아님|않|없|싶|예정|계획|희망|살았|살던)/.test(remainder)) continue;
        if (matches.indexOf(match[1]) === -1) matches.push(match[1]);
      }
    });
    return matches.length === 1 ? { name: matches[0], source: '자기소개에서 추출' } : null;
  }

  function extractEducationGoal(text, schoolInput, majorInput) {
    var school = String(schoolInput || '').trim();
    var major = String(majorInput || '').trim();
    if (school.length > 100 || major.length > 100 || /[\r\n]/.test(school + major)) {
      throw new Error('목표 대학교와 학과는 각각 한 줄 100자 이내로 입력하세요.');
    }
    var candidates = [];
    String(text || '').split(/[.!?;,\n]/).forEach(function (sentence) {
      if (!/(?:희망|목표|지망|진학|가고\s*싶)/.test(sentence) ||
          /(?:아니|않|없|못|원하지\s*않)/.test(sentence) ||
          /(?:친구|지인|동생|형제|자매|오빠|언니|누나|부모)/.test(sentence)) return;
      var pattern = /([가-힣A-Za-z0-9·-]+대학교)\s+([가-힣A-Za-z0-9·-]+(?:학과|학부|전공))/g;
      var match;
      while ((match = pattern.exec(sentence)) !== null) candidates.push({ school: match[1], major: match[2] });
    });
    var inferred = candidates.length === 1 ? candidates[0] : null;
    var schoolSource = school ? '직접 입력' : '';
    var majorSource = major ? '직접 입력' : '';
    if (!school && inferred) { school = inferred.school; schoolSource = '자기소개에서 추출'; }
    if (!major && inferred && school === inferred.school) { major = inferred.major; majorSource = '자기소개에서 추출'; }
    return school || major ? { school: school || null, major: major || null,
      schoolSource: schoolSource || null, majorSource: majorSource || null } : null;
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
    } else if (!isTeen) {
      inRelationship = hasPositiveMatch(lowerText, /(연애 중|여자친구|남자친구|애인|교제 중|동거 중|예비신부|예비신랑)/);
    }

    var isMarried = false;
    if (typeof mf.isMarried === 'boolean') {
      isMarried = mf.isMarried;
    } else if (age >= 23) {
      isMarried = hasPositiveMatch(lowerText, /(기혼|결혼했|남편|아내|배우자|유부)/);
    }
    if (isMarried) inRelationship = true;

    var livesAlone = false;
    if (typeof mf.livesAlone === 'boolean') {
      livesAlone = mf.livesAlone;
    } else if (!isTeen) {
      livesAlone = hasPositiveMatch(lowerText, /(자취|혼자 살|원룸|오피스텔|독립했|1인 가구)/);
    }

    var hasLicense = false;
    if (typeof mf.hasLicense === 'boolean') {
      hasLicense = mf.hasLicense;
    } else if (age >= 19) {
      hasLicense = hasPositiveMatch(lowerText, /(운전면허|자차|운전하|차량|승용차|출퇴근 차)/);
    }

    var hasCar = false;
    if (typeof mf.hasCar === 'boolean') {
      hasCar = mf.hasCar;
    } else if (age >= 20) {
      hasCar = hasPositiveMatch(lowerText, /(자차|내 차|승용차 보유|차 샀|차량 보유)/);
    }
    if (hasCar) hasLicense = true;

    var hasDebt = false;
    if (typeof mf.hasDebt === 'boolean') {
      hasDebt = mf.hasDebt;
    } else {
      hasDebt = hasPositiveMatch(lowerText, /(대출|빚|부채|학자금|할부 상환|마이너스통장)/);
    }

    var ownsHome = false;
    if (typeof mf.ownsHome === 'boolean') {
      ownsHome = mf.ownsHome;
    } else if (age >= 25) {
      ownsHome = hasPositiveMatch(lowerText, /(자가|내 집|집을 샀|아파트 매수|분양 받)/);
    }

    var hasPet = false;
    if (typeof mf.hasPet === 'boolean') {
      hasPet = mf.hasPet;
    } else {
      hasPet = hasPositiveMatch(lowerText, /(반려견|반려묘|강아지 키|고양이 키|강아지를 키|고양이를 키)/);
    }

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
        var idx = 0;
        var matched = false;
        while ((idx = lowerText.indexOf(tok, idx)) !== -1) {
          if (!hasNegationNear(lowerText, idx, tok.length)) { matched = true; break; }
          idx += tok.length;
        }
        if (matched) {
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
        var idx = 0;
        var foundPos = false;
        while ((idx = lowerText.indexOf(kw, idx)) !== -1) {
          if (!hasNegationNear(lowerText, idx, kw.length)) { foundPos = true; break; }
          idx += kw.length;
        }
        if (foundPos) score += kw.length >= 3 ? 1.5 : 1.0;
      }
      if (score > 0) scored.push({ key: rule.key, label: rule.label, score: score });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 3);
  }

  function sanitizeMetrics(rawMetrics) {
    var m = rawMetrics || {};
    function numOrNull(v, lo, hi) {
      if (v === undefined || v === null || String(v).trim() === '') return null;
      var n = Number(v);
      if (!Number.isFinite(n)) return null;
      return clamp(n, lo, hi);
    }
    return {
      savingsMonths: numOrNull(m.savingsMonths, 0, 60),
      debtRatioPct: numOrNull(m.debtRatioPct, 0, 100),
      exercisePerWeek: numOrNull(m.exercisePerWeek, 0, 7),
      prepIntensity: numOrNull(m.prepIntensity, 0, 100),
      satisfaction: numOrNull(m.satisfaction, 0, 100)
    };
  }

  // Derive modest initial SDE state offset from quantitative metrics & flags
  function computeInitialState(metrics, flags, cashShortage) {
    var st = [0, 0, 0, 0]; // [work, finance, relation, health]
    if (metrics) {
      if (metrics.prepIntensity !== null) {
        st[0] += ((metrics.prepIntensity - 50) / 50) * 0.22;
      }
      if (metrics.savingsMonths !== null) {
        st[1] += ((Math.min(24, metrics.savingsMonths) - 6) / 18) * 0.30;
      }
      if (metrics.debtRatioPct !== null) {
        st[1] -= (metrics.debtRatioPct / 100) * 0.35;
      }
      if (metrics.satisfaction !== null) {
        st[2] += ((metrics.satisfaction - 50) / 50) * 0.16;
        st[0] += ((metrics.satisfaction - 50) / 50) * 0.08;
      }
      if (metrics.exercisePerWeek !== null) {
        st[3] += ((metrics.exercisePerWeek - 2) / 5) * 0.28;
      }
    }
    if (flags) {
      if (flags.hasDebt && (!metrics || metrics.debtRatioPct === null)) st[1] -= 0.12;
      if (flags.ownsHome) st[1] += 0.12;
      if (flags.isMarried) st[2] += 0.10;
      else if (flags.inRelationship) st[2] += 0.06;
    }
    if (cashShortage && (!metrics || metrics.savingsMonths === null)) st[1] -= 0.10;
    for (var i = 0; i < 4; i++) st[i] = Number(clamp(st[i], -0.75, 0.75).toFixed(4));
    return st;
  }

  function scoreLatent(lowerText, metrics) {
    function polarity(token) {
      var index = 0, positive = false, negative = false;
      while ((index = lowerText.indexOf(token, index)) !== -1) {
        if (hasNegationNear(lowerText, index, token.length)) negative = true;
        else positive = true;
        index += token.length;
      }
      return { positive: positive, negative: negative };
    }

    var latent = {};
    for (var i = 0; i < cfg.LATENT_RULES.length; i++) {
      var rule = cfg.LATENT_RULES[i];
      var value = 0.50;
      for (var p = 0; p < rule.pos.length; p++) {
        var pos = polarity(rule.pos[p]);
        if (pos.positive) value += 0.085;
        if (pos.negative) value -= 0.07;
      }
      for (var n = 0; n < rule.neg.length; n++) {
        var neg = polarity(rule.neg[n]);
        if (neg.positive) value -= 0.085;
        if (neg.negative) value += 0.05;
      }
      if (rule.axis === 'slack' && hasCashShortage(lowerText)) value -= 0.085;
      latent[rule.axis] = value;
    }

    if (metrics) {
      if (metrics.savingsMonths !== null) {
        var savNorm = Math.min(1, metrics.savingsMonths / 24);
        latent.slack = latent.slack * 0.60 + (0.20 + savNorm * 0.70) * 0.40;
        latent.inertia += (savNorm - 0.35) * 0.14;
      }
      if (metrics.debtRatioPct !== null) {
        var debtNorm = metrics.debtRatioPct / 100;
        latent.slack -= debtNorm * 0.32;
        latent.sensitivity += debtNorm * 0.22;
      }
      if (metrics.exercisePerWeek !== null) {
        var exNorm = metrics.exercisePerWeek / 7;
        latent.slack += (exNorm - 0.30) * 0.20;
        latent.momentum += (exNorm - 0.30) * 0.12;
        latent.sensitivity -= (exNorm - 0.30) * 0.10;
      }
      if (metrics.prepIntensity !== null) {
        var prepNorm = metrics.prepIntensity / 100;
        latent.momentum = latent.momentum * 0.55 + (0.25 + prepNorm * 0.65) * 0.45;
        latent.volatility += (prepNorm - 0.40) * 0.18;
        latent.entropyHint += (prepNorm - 0.40) * 0.15;
      }
      if (metrics.satisfaction !== null) {
        var satNorm = metrics.satisfaction / 100;
        latent.inertia += (satNorm - 0.50) * 0.24;
        latent.volatility -= (satNorm - 0.50) * 0.20;
        latent.sensitivity -= (satNorm - 0.50) * 0.16;
      }
    }

    for (var k in latent) {
      if (Object.prototype.hasOwnProperty.call(latent, k)) {
        latent[k] = Number(clamp01(latent[k]).toFixed(4));
      }
    }
    return latent;
  }

  function applyInterventionToProfile(profile, intervention) {
    if (!profile || !intervention) return profile;
    var nextLat = Object.assign({}, profile.latent);
    var nextInit = (profile.initialState || [0, 0, 0, 0]).slice();
    if (intervention.latentDelta) {
      for (var k in intervention.latentDelta) {
        if (Object.prototype.hasOwnProperty.call(nextLat, k)) {
          nextLat[k] = Number(clamp01(nextLat[k] + Number(intervention.latentDelta[k] || 0)).toFixed(4));
        }
      }
    }
    if (Array.isArray(intervention.initialStateDelta)) {
      for (var i = 0; i < 4; i++) {
        nextInit[i] = Number(clamp(nextInit[i] + Number(intervention.initialStateDelta[i] || 0), -1.0, 1.0).toFixed(4));
      }
    }
    return Object.assign({}, profile, { latent: nextLat, initialState: nextInit });
  }

  function analyze(rawText, options) {
    var text = String(rawText || '').trim();
    var normalized = text.replace(/\s+/g, ' ').trim();
    var opts = options || {};
    var lower = normalized.toLowerCase();
    var profileSeed = rng.hashString(normalized || 'anonymous-profile');
    var age = extractAge(normalized, opts.age);
    var stage = detectStage(lower, age, opts.stage);
    var initialFlags = inferInitialFlags(lower, stage, age, opts.flags);
    var domains = detectDomains(lower);
    var verifiedTopics = detectVerifiedTopics(lower);
    var metrics = sanitizeMetrics(opts.metrics);
    var latent = scoreLatent(lower, metrics);

    if (opts.latentOverrides && typeof opts.latentOverrides === 'object') {
      for (var k in opts.latentOverrides) {
        if (Object.prototype.hasOwnProperty.call(latent, k)) {
          var v = Number(opts.latentOverrides[k]);
          if (Number.isFinite(v)) latent[k] = Number(clamp01(v).toFixed(4));
        }
      }
    }

    var initialState = Array.isArray(opts.initialState) && opts.initialState.length === 4
      ? opts.initialState.map(function (x) { return Number(clamp(Number(x) || 0, -1.5, 1.5).toFixed(4)); })
      : computeInitialState(metrics, initialFlags, hasCashShortage(lower));

    var manualAge = opts.age !== undefined && opts.age !== null && String(opts.age).trim() !== '' &&
      Number.isFinite(parseInt(opts.age, 10)) && parseInt(opts.age, 10) >= 13 && parseInt(opts.age, 10) <= 85;
    var writtenAge = writtenSelfAge(normalized);
    var ageSource = manualAge ? '직접 입력' :
      (writtenAge !== null ? '자기소개에서 추출' :
        (/(고3|고등\s*3|고2|고등\s*2|고1|고등\s*1|중3|중학\s*3|중2|중학\s*2|중1|중학\s*1|고등학생|중학생|대학생|학부생|대학원생)/.test(normalized)
          ? '학적 키워드로 가정' : '기본 가정'));
    var stageSource = opts.stage ? '직접 선택' : age <= 18 ? '나이 기반 가정' :
      (/(중학생|고등학생|중[123]|고[123]|수능 준비|대학원|학부|대학생|휴학생|재학생|졸업 예정|졸업반|창업|사업가|자영업|대표|프리랜서|1인 기업|매장 운영|쇼핑몰 운영|취준|취업 준비|백수|구직|공시생|수험생|무직|직장인|회사원|개발자|엔지니어|디자이너|마케터|매니저|재직|근무|출근|연봉|대리|과장|팀장|선생님|교사|간호사|공무원)/.test(lower)
        ? '자기소개 키워드로 추정' : '나이 기반 가정');

    return {
      rawLength: normalized.length,
      profileSeed: profileSeed,
      age: age,
      stage: stage,
      inputEvidence: { ageSource: ageSource, stageSource: stageSource },
      sibling: extractSibling(normalized, age, ageSource, opts.sibling),
      neighborhood: extractNeighborhood(normalized, opts.neighborhood),
      educationGoal: extractEducationGoal(normalized, opts.targetUniversity, opts.targetMajor),
      initialFlags: initialFlags,
      domains: domains,
      domainKeys: domains.map(function (d) { return d.key; }),
      verifiedTopics: verifiedTopics,
      metrics: metrics,
      latent: latent,
      initialState: initialState
    };
  }

  PFS.profiler = Object.freeze({
    analyze: analyze,
    extractAge: extractAge,
    detectStage: detectStage,
    inferInitialFlags: inferInitialFlags,
    detectVerifiedTopics: detectVerifiedTopics,
    detectDomains: detectDomains,
    sanitizeMetrics: sanitizeMetrics,
    computeInitialState: computeInitialState,
    applyInterventionToProfile: applyInterventionToProfile,
    hasNegationNear: hasNegationNear,
    hasPositiveMatch: hasPositiveMatch
  });
})(typeof window !== 'undefined' ? window : globalThis);
