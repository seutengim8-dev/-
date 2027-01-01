(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.rng || !PFS.config) {
    throw new Error('[PFS.engine] 01-config.js, 02-rng.js가 먼저 로드되어야 합니다.');
  }

  function createEngineModule(rngApi, cfgData) {
    var cfg = cfgData || {};
    var CHOL = cfg.CORR_CHOLESKY;
    var MACRO = cfg.MACRO_REGIMES;
    var Q_MAT = cfg.MACRO_GENERATOR_Q;
    var AXES_CFG = cfg.AXES;
    var AXIS_W = AXES_CFG
      ? AXES_CFG.map(function (a) { return a.weight; })
      : [0.30, 0.30, 0.18, 0.22];

    function clamp(v, lo, hi) {
      return v < lo ? lo : (v > hi ? hi : v);
    }

    // Pure uniformization exp(Q * dt) inside factory so Web Workers have zero external deps
    function matExpUniform(Q, dt) {
      var n = Q.length;
      var t = Math.max(0, Number(dt) || 0);
      var i, j, k, m;
      var res = [];
      for (i = 0; i < n; i++) {
        res.push(new Array(n).fill(0));
        res[i][i] = 1.0;
      }
      if (t === 0) return res;
      var lambda = 0;
      for (i = 0; i < n; i++) {
        var r = -Number(Q[i][i]);
        if (r > lambda) lambda = r;
      }
      if (lambda <= 1e-12) return res;
      var Pu = [];
      for (i = 0; i < n; i++) {
        Pu.push(new Array(n).fill(0));
        var s = 0;
        for (j = 0; j < n; j++) {
          var v = (i === j ? 1.0 : 0.0) + Number(Q[i][j]) / lambda;
          if (v < 0) v = 0;
          Pu[i][j] = v;
          s += v;
        }
        if (s > 0) for (j = 0; j < n; j++) Pu[i][j] /= s;
      }
      var alpha = lambda * t;
      var maxK = Math.max(16, Math.min(180, Math.ceil(alpha + 8 * Math.sqrt(Math.max(1, alpha)) + 14)));
      var w = Math.exp(-alpha);
      var out = [];
      var power = [];
      for (i = 0; i < n; i++) {
        out.push(new Array(n).fill(0));
        power.push(new Array(n).fill(0));
        power[i][i] = 1.0;
        out[i][i] = w;
      }
      var wSum = w;
      for (k = 1; k <= maxK; k++) {
        w = w * alpha / k;
        var nextPow = [];
        for (i = 0; i < n; i++) {
          nextPow.push(new Array(n).fill(0));
          for (j = 0; j < n; j++) {
            var acc = 0;
            for (m = 0; m < n; m++) acc += power[i][m] * Pu[m][j];
            nextPow[i][j] = acc;
            out[i][j] += w * acc;
          }
        }
        power = nextPow;
        wSum += w;
        if (1.0 - wSum < 1e-12 && k > alpha + 4) break;
      }
      for (i = 0; i < n; i++) {
        var rs = 0;
        for (j = 0; j < n; j++) { if (out[i][j] < 0) out[i][j] = 0; rs += out[i][j]; }
        if (rs > 0) for (j = 0; j < n; j++) out[i][j] /= rs;
      }
      return out;
    }

    function computeTransitionMatrix(dtYears) {
      if (Q_MAT && Q_MAT.length === 3) return matExpUniform(Q_MAT, dtYears);
      return cfg.MACRO_TRANSITION;
    }

    function buildPeriodTransitions(periodDurations) {
      var cache = {};
      var mats = new Array(periodDurations.length);
      for (var i = 0; i < periodDurations.length; i++) {
        var d = periodDurations[i];
        var key = String(d);
        if (!cache[key]) cache[key] = computeTransitionMatrix(d / 365.25);
        mats[i] = cache[key];
      }
      return mats;
    }

    function computeHorizonSpec(startDateInput, totalDays, forcedResolution) {
      var start = startDateInput instanceof Date
        ? new Date(startDateInput.getTime())
        : new Date();
      start.setHours(0, 0, 0, 0);

      var days = Math.max(7, Math.round(Number(totalDays) || 365));
      var monthsApprox = days / 30.4375;
      var resolution = forcedResolution || 'auto';

      if (resolution === 'auto') {
        if (days <= 45) resolution = 'week';
        else if (monthsApprox <= 18) resolution = 'month';
        else resolution = 'year';
      }

      var periods = [];
      var cursor = new Date(start.getTime());
      var endLimit = new Date(start.getTime());
      endLimit.setDate(endLimit.getDate() + days);

      var idx = 0;
      while (cursor.getTime() < endLimit.getTime() && idx < 120) {
        var next = new Date(cursor.getTime());
        if (resolution === 'week') next.setDate(next.getDate() + 7);
        else if (resolution === 'month') next.setMonth(next.getMonth() + 1);
        else next.setFullYear(next.getFullYear() + 1);

        if (next.getTime() > endLimit.getTime()) next = new Date(endLimit.getTime());
        var periodEnd = new Date(next.getTime());
        if (periodEnd.getTime() > cursor.getTime()) periodEnd.setDate(periodEnd.getDate() - 1);

        periods.push({
          index: idx,
          resolution: resolution,
          startDate: new Date(cursor.getTime()),
          endDate: periodEnd,
          durationDays: Math.max(1, Math.round((next.getTime() - cursor.getTime()) / 86400000))
        });
        cursor = next;
        idx++;
      }

      var subPerPeriod = resolution === 'year' ? 12 : (resolution === 'month' ? 4 : 1);
      return {
        startDate: start,
        endDate: endLimit,
        totalDays: days,
        totalYears: days / 365.25,
        monthsApprox: monthsApprox,
        resolution: resolution,
        substepsPerPeriod: subPerPeriod,
        periods: periods
      };
    }

    // Single source of truth for physics time-grid & precomputed CTMC matrices
    function buildStepSchedule(horizonSpec, overrideSubsteps) {
      var res = horizonSpec.resolution || 'year';
      var sub = overrideSubsteps > 0
        ? Math.round(overrideSubsteps)
        : (horizonSpec.substepsPerPeriod || (res === 'year' ? 12 : (res === 'month' ? 4 : 1)));
      var periodDurations = [];
      for (var i = 0; i < horizonSpec.periods.length; i++) {
        periodDurations.push(horizonSpec.periods[i].durationDays);
      }
      return {
        periodDurations: periodDurations,
        periodTransitions: buildPeriodTransitions(periodDurations),
        substepsPerPeriod: sub,
        periodCount: periodDurations.length,
        totalSteps: periodDurations.length * sub,
        totalYears: horizonSpec.totalYears || (horizonSpec.totalDays / 365.25)
      };
    }

    function nextMacroRegime(curIdx, rng, dtYearsOrMatrix) {
      var mat = null;
      if (Array.isArray(dtYearsOrMatrix)) {
        mat = dtYearsOrMatrix;
      } else if (typeof dtYearsOrMatrix === 'number' && dtYearsOrMatrix >= 0) {
        mat = computeTransitionMatrix(dtYearsOrMatrix);
      } else {
        mat = cfg.MACRO_TRANSITION;
      }
      var row = mat[curIdx] || mat[1];
      var u = rng();
      if (u < row[0]) return 0;
      if (u < row[0] + row[1]) return 1;
      return 2;
    }

    function stepState4D(state, latent, dtYears, rng, normal, macroIdx, intervention) {
      var macro = MACRO[macroIdx !== undefined ? macroIdx : 1] || MACRO[1];
      var iv = intervention || null;
      var inertia = latent.inertia;
      var volMulIv = (iv && Number.isFinite(iv.volMul)) ? iv.volMul : 1.0;
      var shockMulIv = (iv && Number.isFinite(iv.shockMul)) ? iv.shockMul : 1.0;
      var vol = (0.075 + latent.volatility * 0.21) * macro.volMul * volMulIv;
      var driftBase = (latent.momentum - 0.46) * 0.22;
      var coupling = 0.06 + latent.coupling * 0.14;
      var slackFactor = 0.80 + (1.0 - latent.slack) * 0.45;
      var sens = 0.70 + latent.sensitivity * 0.60;
      var entropy = latent.entropyHint;
      var sqrtDt = Math.sqrt(dtYears);

      var z0 = normal();
      var z1 = normal();
      var z2 = normal();
      var z3 = normal();
      var e0 = CHOL[0][0] * z0;
      var e1 = CHOL[1][0] * z0 + CHOL[1][1] * z1;
      var e2 = CHOL[2][0] * z0 + CHOL[2][1] * z1 + CHOL[2][2] * z2;
      var e3 = CHOL[3][0] * z0 + CHOL[3][1] * z1 + CHOL[3][2] * z2 + CHOL[3][3] * z3;

      var x = state[0];
      var y = state[1];
      var z = state[2];
      var w = state[3];

      var dW = iv && Number.isFinite(iv.driftWorkDelta) ? iv.driftWorkDelta : 0;
      var dF = iv && Number.isFinite(iv.driftFinDelta) ? iv.driftFinDelta : 0;
      var dR = iv && Number.isFinite(iv.driftRelDelta) ? iv.driftRelDelta : 0;
      var dH = iv && Number.isFinite(iv.driftHealthDelta) ? iv.driftHealthDelta : 0;

      var revert = (0.20 + inertia * 0.42) * dtYears;
      var dx = (driftBase + macro.driftWork + dW + 0.13 * w + 0.07 * z) * dtYears - revert * x + vol * sqrtDt * e0;
      var dy = (0.11 * x + macro.driftFin + dF - 0.04 * (1.0 - latent.slack)) * dtYears - revert * 0.72 * y + vol * slackFactor * sqrtDt * e1;
      var dz = (coupling * (x * 0.45 + w * 0.35) + dR) * dtYears - revert * 0.90 * z + (vol * 0.82) * sqrtDt * e2;
      var dw = (-0.06 * Math.abs(x) * sens + 0.08 * latent.slack + dH) * dtYears - revert * 0.85 * w + (vol * 0.70) * sqrtDt * e3;

      var shockProb = (0.04 + entropy * 0.07) * dtYears * shockMulIv;
      var negBiasRaw = 0.56 + (macroIdx === 2 ? 0.10 : (macroIdx === 0 ? -0.08 : 0)) + (1.0 - latent.slack) * 0.06;
      var negBias = clamp(negBiasRaw, 0.35, 0.75);
      var shockVal = rngApi.sampleAsymmetricShock(
        rng,
        shockProb,
        (0.28 + vol * 0.65) * macro.negShockMul,
        (0.22 + vol * 0.45) * macro.posShockMul,
        2.1,
        negBias
      );

      var shockAxis = -1;
      if (shockVal !== 0) {
        shockAxis = Math.floor(rng() * 4);
        if (shockAxis === 0) { dx += shockVal; dy += shockVal * 0.35; }
        else if (shockAxis === 1) { dy += shockVal * slackFactor; dw += shockVal * 0.18; }
        else if (shockAxis === 2) { dz += shockVal * (0.7 + latent.coupling * 0.55); dw += shockVal * 0.15; }
        else { dw += shockVal * sens; dx += shockVal * 0.20; }
      }

      state[0] = clamp(x + dx, -6.0, 6.0);
      state[1] = clamp(y + dy, -6.0, 6.0);
      state[2] = clamp(z + dz, -6.0, 6.0);
      state[3] = clamp(w + dw, -6.0, 6.0);

      return { shockAxis: shockAxis, shockMag: shockVal };
    }

    function compositeScore(state) {
      return (state[0] * AXIS_W[0]) + (state[1] * AXIS_W[1]) + (state[2] * AXIS_W[2]) + (state[3] * AXIS_W[3]);
    }

    function makeTrialRng(seed, prngKind) {
      if (rngApi.createPrng) return rngApi.createPrng(seed, prngKind || 'mulberry32');
      return rngApi.mulberry32(seed);
    }

    // Core per-trial simulation using Welford online moments, CTMC transitions & optional antithetic pairing
    function runRangeSync(latent, schedule, startIndex, count, workerSeed, targetGlobalIndex, opts) {
      var o = opts || {};
      var initSt = (Array.isArray(o.initialState) && o.initialState.length === 4) ? o.initialState : [0, 0, 0, 0];
      var initMacro = (o.initialMacroIdx === 0 || o.initialMacroIdx === 1 || o.initialMacroIdx === 2) ? o.initialMacroIdx : 1;
      var prngKind = o.prng || 'mulberry32';
      var useAntithetic = Boolean(o.useAntithetic);
      var intervention = o.intervention || null;
      var fanSampleStride = o.fanSampleStride > 0 ? o.fanSampleStride : Math.max(1, Math.floor(count / 256));

      var pCount = schedule.periodCount;
      var durations = schedule.periodDurations;
      var pTrans = schedule.periodTransitions || buildPeriodTransitions(durations);
      var sub = schedule.substepsPerPeriod;
      var len4 = pCount * 4;

      var scores = new Float32Array(count);
      var meanAxis = new Float64Array(len4);
      var m2Axis = new Float64Array(len4);
      var macroCounts = new Float64Array(3);
      var shockSum = 0;
      var drawdownSum = 0;
      var chosenSeed = -1;
      var chosenScore = 0;

      // Reservoir-style evenly spaced composite snapshots for period fan chart
      var fanCap = Math.min(count, Math.ceil(count / fanSampleStride));
      var fanComposites = new Float32Array(fanCap * pCount);
      var fanWritten = 0;

      var state = [0, 0, 0, 0];
      for (var j = 0; j < count; j++) {
        var globalIdx = startIndex + j;
        var baseGlobal = useAntithetic ? (globalIdx & ~1) : globalIdx;
        var signFlip = (useAntithetic && (globalIdx & 1) === 1) ? -1 : 1;
        var trialSeed = rngApi.mixSeed(workerSeed, globalIdx);
        var pairSeed = useAntithetic ? rngApi.mixSeed(workerSeed, baseGlobal) : trialSeed;
        var rng = makeTrialRng(pairSeed, prngKind);
        var normal = rngApi.createNormal(rng, signFlip);

        state[0] = initSt[0]; state[1] = initSt[1]; state[2] = initSt[2]; state[3] = initSt[3];
        var macroIdx = initMacro;
        var trialShocks = 0;
        var peakComp = compositeScore(state);
        var maxDd = 0;
        var saveFan = (j % fanSampleStride === 0) && (fanWritten < fanCap);
        var fanBase = fanWritten * pCount;
        var nObs = j + 1;

        for (var p = 0; p < pCount; p++) {
          macroIdx = nextMacroRegime(macroIdx, rng, pTrans[p]);
          macroCounts[macroIdx] += 1;
          var dtYears = (durations[p] / 365.25) / sub;
          for (var s = 0; s < sub; s++) {
            var info = stepState4D(state, latent, dtYears, rng, normal, macroIdx, intervention);
            if (info.shockMag !== 0) trialShocks++;
          }
          var base = p * 4;
          for (var a = 0; a < 4; a++) {
            var val = state[a];
            var delta = val - meanAxis[base + a];
            meanAxis[base + a] += delta / nObs;
            var delta2 = val - meanAxis[base + a];
            m2Axis[base + a] += delta * delta2;
          }
          var pComp = compositeScore(state);
          if (pComp > peakComp) peakComp = pComp;
          var dd = peakComp - pComp;
          if (dd > maxDd) maxDd = dd;
          if (saveFan) fanComposites[fanBase + p] = pComp;
        }
        if (saveFan) fanWritten++;

        shockSum += trialShocks;
        drawdownSum += maxDd;
        var sc = compositeScore(state);
        scores[j] = sc;
        if (globalIdx === targetGlobalIndex) {
          chosenSeed = trialSeed;
          chosenScore = sc;
        }
      }

      return {
        scores: scores,
        count: count,
        meanAxis: meanAxis,
        m2Axis: m2Axis,
        macroCounts: macroCounts,
        shockSum: shockSum,
        drawdownSum: drawdownSum,
        fanComposites: fanComposites.subarray(0, fanWritten * pCount),
        fanCount: fanWritten,
        chosenSeed: chosenSeed,
        chosenScore: chosenScore
      };
    }

    // Parallel Chan-Golub-LeVeque merge of Welford (count, mean, M2) blocks
    function mergeWelfordMoments(partList, totalRuns, periodCount) {
      var len = periodCount * 4;
      var mean = new Float64Array(len);
      var m2 = new Float64Array(len);
      var std = new Float64Array(len);
      var macroCounts = new Float64Array(3);
      var shockSum = 0;
      var drawdownSum = 0;
      var totalN = 0;

      for (var w = 0; w < partList.length; w++) {
        var pt = partList[w];
        var nb = pt.count || 0;
        if (nb <= 0) continue;
        var na = totalN;
        var nSum = na + nb;
        for (var k = 0; k < len; k++) {
          var delta = pt.meanAxis[k] - mean[k];
          mean[k] = (na * mean[k] + nb * pt.meanAxis[k]) / nSum;
          m2[k] = m2[k] + pt.m2Axis[k] + (delta * delta * na * nb) / nSum;
        }
        totalN = nSum;
        if (pt.macroCounts) {
          macroCounts[0] += pt.macroCounts[0];
          macroCounts[1] += pt.macroCounts[1];
          macroCounts[2] += pt.macroCounts[2];
        }
        shockSum += pt.shockSum || 0;
        drawdownSum += pt.drawdownSum || 0;
      }

      var denom = Math.max(1, totalN || totalRuns);
      for (var i = 0; i < len; i++) {
        std[i] = Math.sqrt(Math.max(0.0064, m2[i] / denom));
      }
      var mTotal = Math.max(1, macroCounts[0] + macroCounts[1] + macroCounts[2]);
      return {
        mean: mean,
        std: std,
        avgShockCount: shockSum / denom,
        avgMaxDrawdown: Number((drawdownSum / denom).toFixed(4)),
        macroOccupancyPct: {
          boom: Number(((macroCounts[0] * 100) / mTotal).toFixed(2)),
          normal: Number(((macroCounts[1] * 100) / mTotal).toFixed(2)),
          slowdown: Number(((macroCounts[2] * 100) / mTotal).toFixed(2))
        }
      };
    }

    function computeFanChart(fanChunks, periodCount) {
      var rows = [];
      var total = 0;
      for (var c = 0; c < fanChunks.length; c++) {
        total += Math.floor(fanChunks[c].length / periodCount);
      }
      if (!total || periodCount <= 0) return [];
      var col = new Float32Array(total);
      for (var p = 0; p < periodCount; p++) {
        var idx = 0;
        for (var c2 = 0; c2 < fanChunks.length; c2++) {
          var arr = fanChunks[c2];
          var n = Math.floor(arr.length / periodCount);
          for (var r = 0; r < n; r++) col[idx++] = arr[r * periodCount + p];
        }
        var slice = Array.prototype.slice.call(col, 0, idx);
        slice.sort(function (a, b) { return a - b; });
        var qAt = function (pr) {
          var k = Math.floor(clamp(pr, 0, 1) * (slice.length - 1));
          return Number(slice[k].toFixed(4));
        };
        rows.push({
          periodIndex: p,
          p10: qAt(0.10),
          p25: qAt(0.25),
          p50: qAt(0.50),
          p75: qAt(0.75),
          p90: qAt(0.90)
        });
      }
      return rows;
    }

    function computeExactRank(scoreChunks, chosenScore) {
      var higher = 0;
      var total = 0;
      for (var c = 0; c < scoreChunks.length; c++) {
        var arr = scoreChunks[c];
        total += arr.length;
        for (var i = 0; i < arr.length; i++) {
          if (arr[i] > chosenScore) higher++;
        }
      }
      var rank = higher + 1;
      var topPct = total > 0 ? (rank * 100) / total : 50;
      return { rank: rank, totalRuns: total, topPercentile: Number(topPct.toFixed(2)) };
    }

    function computeHistogram(scoreChunks, binCount) {
      var binsN = binCount > 4 ? binCount : 40;
      var minVal = Infinity;
      var maxVal = -Infinity;
      var total = 0;
      for (var c = 0; c < scoreChunks.length; c++) {
        var arr = scoreChunks[c];
        total += arr.length;
        for (var i = 0; i < arr.length; i++) {
          var v = arr[i];
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
      }
      if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || maxVal - minVal < 1e-6) {
        minVal = -1;
        maxVal = 1;
      }
      var bins = new Uint32Array(binsN);
      var span = maxVal - minVal;
      for (var c2 = 0; c2 < scoreChunks.length; c2++) {
        var arr2 = scoreChunks[c2];
        for (var j = 0; j < arr2.length; j++) {
          var idx = Math.floor(((arr2[j] - minVal) / span) * binsN);
          if (idx < 0) idx = 0;
          else if (idx >= binsN) idx = binsN - 1;
          bins[idx]++;
        }
      }

      var modeBin = 0;
      var modeCount = 0;
      for (var b = 0; b < binsN; b++) {
        if (bins[b] > modeCount) { modeCount = bins[b]; modeBin = b; }
      }
      var binWidth = span / binsN;
      var modeLoBin = Math.max(0, modeBin - 1);
      var modeHiBin = Math.min(binsN - 1, modeBin + 1);
      var bandCount = 0;
      for (var mb = modeLoBin; mb <= modeHiBin; mb++) bandCount += bins[mb];

      return {
        min: minVal,
        max: maxVal,
        bins: bins,
        total: total,
        modeBin: modeBin,
        modeCenter: minVal + (modeBin + 0.5) * binWidth,
        modeLo: minVal + modeLoBin * binWidth,
        modeHi: minVal + (modeHiBin + 1) * binWidth,
        modeDensityPct: total > 0 ? Number(((bandCount * 100) / total).toFixed(2)) : 0
      };
    }

    // Golden-ratio quasi-random subsampling avoids periodic aliasing across antithetic pairs
    function estimateQuantiles(scoreChunks, probs) {
      var total = 0;
      for (var c = 0; c < scoreChunks.length; c++) total += scoreChunks[c].length;
      if (total === 0) return probs.map(function () { return 0; });
      var maxSample = 50000;
      var sample = [];
      if (total <= maxSample) {
        for (var c0 = 0; c0 < scoreChunks.length; c0++) {
          var a0 = scoreChunks[c0];
          for (var i0 = 0; i0 < a0.length; i0++) sample.push(a0[i0]);
        }
      } else {
        // Deterministic reservoir-like stratified selection using prime stride
        var kRatio = maxSample / total;
        var acc = 0;
        for (var c2 = 0; c2 < scoreChunks.length; c2++) {
          var arr = scoreChunks[c2];
          for (var i = 0; i < arr.length; i++) {
            acc += kRatio;
            if (acc >= 1.0) {
              acc -= 1.0;
              sample.push(arr[i]);
            }
          }
        }
      }
      sample.sort(function (a, b) { return a - b; });
      var n = sample.length;
      return probs.map(function (p) {
        var idx = Math.floor(clamp(p, 0, 1) * (n - 1));
        return sample[idx];
      });
    }

    // Computes VaR, CVaR (Expected Shortfall), mean, std, skewness, excess kurtosis
    function computeRiskMetrics(scoreChunks, avgMaxDrawdown) {
      var total = 0;
      var mean = 0;
      var m2 = 0;
      var m3 = 0;
      var m4 = 0;
      var n = 0;
      for (var c = 0; c < scoreChunks.length; c++) {
        var arr = scoreChunks[c];
        total += arr.length;
        for (var i = 0; i < arr.length; i++) {
          var x = arr[i];
          n++;
          var delta = x - mean;
          var deltaN = delta / n;
          var deltaN2 = deltaN * deltaN;
          var term1 = delta * deltaN * (n - 1);
          mean += deltaN;
          m4 += term1 * deltaN2 * (n * n - 3 * n + 3) + 6 * deltaN2 * m2 - 4 * deltaN * m3;
          m3 += term1 * deltaN * (n - 2) - 3 * deltaN * m2;
          m2 += term1;
        }
      }
      var qs = estimateQuantiles(scoreChunks, [0.05, 0.10, 0.25, 0.50, 0.75, 0.90, 0.95]);
      var var95 = qs[0];
      var var90 = qs[1];
      var tail95Sum = 0, tail95Cnt = 0;
      var tail90Sum = 0, tail90Cnt = 0;
      for (var c2 = 0; c2 < scoreChunks.length; c2++) {
        var arr2 = scoreChunks[c2];
        for (var j = 0; j < arr2.length; j++) {
          var v = arr2[j];
          if (v <= var90) { tail90Sum += v; tail90Cnt++; }
          if (v <= var95) { tail95Sum += v; tail95Cnt++; }
        }
      }
      var variance = n > 0 ? (m2 / n) : 0;
      var std = Math.sqrt(Math.max(1e-12, variance));
      var skew = variance > 1e-12 ? (Math.sqrt(n) * m3) / Math.pow(m2, 1.5) : 0;
      var kurt = variance > 1e-12 ? (n * m4) / (m2 * m2) - 3.0 : 0;
      return {
        mean: Number(mean.toFixed(4)),
        std: Number(std.toFixed(4)),
        skewness: Number(skew.toFixed(3)),
        excessKurtosis: Number(kurt.toFixed(3)),
        var95: Number(var95.toFixed(4)),
        cvar95: Number((tail95Cnt > 0 ? tail95Sum / tail95Cnt : var95).toFixed(4)),
        var90: Number(var90.toFixed(4)),
        cvar90: Number((tail90Cnt > 0 ? tail90Sum / tail90Cnt : var90).toFixed(4)),
        p25: Number(qs[2].toFixed(4)),
        p75: Number(qs[4].toFixed(4)),
        p95: Number(qs[6].toFixed(4)),
        avgMaxDrawdown: avgMaxDrawdown !== undefined ? avgMaxDrawdown : null,
        totalRuns: total
      };
    }

    function scoreCandidateTrajectory(latent, schedule, trialSeed, moments, opts) {
      var o = opts || {};
      var initSt = (Array.isArray(o.initialState) && o.initialState.length === 4) ? o.initialState : [0, 0, 0, 0];
      var initMacro = (o.initialMacroIdx === 0 || o.initialMacroIdx === 1 || o.initialMacroIdx === 2) ? o.initialMacroIdx : 1;
      var prngKind = o.prng || 'mulberry32';
      var useAntithetic = Boolean(o.useAntithetic);
      var intervention = o.intervention || null;
      var pairSeed = o.pairSeed !== undefined ? o.pairSeed : trialSeed;
      var signFlip = (useAntithetic && o.signFlip === -1) ? -1 : 1;

      var rng = makeTrialRng(pairSeed >>> 0, prngKind);
      var normal = rngApi.createNormal(rng, signFlip);
      var state = [initSt[0], initSt[1], initSt[2], initSt[3]];
      var macroIdx = initMacro;
      var pCount = schedule.periodCount;
      var durations = schedule.periodDurations;
      var pTrans = schedule.periodTransitions || buildPeriodTransitions(durations);
      var sub = schedule.substepsPerPeriod;
      var zDistSum = 0;
      var shockEnergy = 0;
      var shockCount = 0;

      for (var p = 0; p < pCount; p++) {
        macroIdx = nextMacroRegime(macroIdx, rng, pTrans[p]);
        var dtYears = (durations[p] / 365.25) / sub;
        for (var s = 0; s < sub; s++) {
          var info = stepState4D(state, latent, dtYears, rng, normal, macroIdx, intervention);
          if (info.shockMag !== 0) {
            shockCount++;
            shockEnergy += info.shockMag * info.shockMag;
          }
        }
        var base = p * 4;
        for (var a = 0; a < 4; a++) {
          var z = (state[a] - moments.mean[base + a]) / moments.std[base + a];
          zDistSum += AXIS_W[a] * z * z;
        }
      }

      var avgZSq = zDistSum / Math.max(1, pCount);
      var shockExcess = Math.max(0, shockCount - moments.avgShockCount);
      var shockPenalty = 0.25 * (shockEnergy / Math.max(1, schedule.totalYears)) + 0.08 * shockExcess * shockExcess;
      var objectiveJ = avgZSq + shockPenalty;
      var plausibilityScore = Number((100 * Math.exp(-0.55 * objectiveJ)).toFixed(1));
      var finalScore = compositeScore(state);

      return {
        seed: pairSeed >>> 0,
        trialSeed: trialSeed >>> 0,
        signFlip: signFlip,
        finalScore: finalScore,
        avgZSq: avgZSq,
        avgZDeviation: Number(Math.sqrt(avgZSq).toFixed(3)),
        shockCount: shockCount,
        shockPenalty: Number(shockPenalty.toFixed(3)),
        objectiveJ: objectiveJ,
        plausibilityScore: plausibilityScore
      };
    }

    // Single-pass multi-band index collector (replaces 4 separate scans of 1M Float32Array)
    function collectBandsIndices(scoreChunks, bandDefs) {
      var hits = bandDefs.map(function () { return []; });
      var g = 0;
      for (var c = 0; c < scoreChunks.length; c++) {
        var arr = scoreChunks[c];
        for (var i = 0; i < arr.length; i++, g++) {
          var v = arr[i];
          for (var b = 0; b < bandDefs.length; b++) {
            var bd = bandDefs[b];
            if (v >= bd.lo && v <= bd.hi) hits[b].push(g);
          }
        }
      }
      return hits.map(function (list, b) {
        var maxCount = bandDefs[b].maxCount;
        if (list.length <= maxCount) return list;
        var sampled = [];
        var stride = list.length / maxCount;
        for (var k = 0; k < maxCount; k++) sampled.push(list[Math.floor(k * stride)]);
        return sampled;
      });
    }

    function pickBestFromIndices(indices, latent, schedule, masterSeed, moments, simOpts) {
      if (!indices || !indices.length) return null;
      var useAntithetic = Boolean(simOpts && simOpts.useAntithetic);
      var best = null;
      var bestIdx = indices[0];
      for (var i = 0; i < indices.length; i++) {
        var gIdx = indices[i];
        var baseGlobal = useAntithetic ? (gIdx & ~1) : gIdx;
        var signFlip = (useAntithetic && (gIdx & 1) === 1) ? -1 : 1;
        var pairSeed = rngApi.mixSeed(masterSeed, baseGlobal);
        var tSeed = rngApi.mixSeed(masterSeed, gIdx);
        var res = scoreCandidateTrajectory(latent, schedule, tSeed, moments, Object.assign({}, simOpts, {
          pairSeed: pairSeed,
          signFlip: signFlip
        }));
        if (!best || res.objectiveJ < best.objectiveJ) {
          best = res;
          bestIdx = gIdx;
        }
      }
      return { globalIndex: bestIdx, candidatePoolSize: indices.length, stats: best };
    }

    function reintegrateWorldline(latent, horizonSpec, worldlineSeed, overrideSubsteps, opts) {
      var o = opts || {};
      var initSt = (Array.isArray(o.initialState) && o.initialState.length === 4) ? o.initialState : [0, 0, 0, 0];
      var initMacro = (o.initialMacroIdx === 0 || o.initialMacroIdx === 1 || o.initialMacroIdx === 2) ? o.initialMacroIdx : 1;
      var prngKind = o.prng || 'mulberry32';
      var signFlip = o.signFlip === -1 ? -1 : 1;
      var intervention = o.intervention || null;

      var schedule = buildStepSchedule(horizonSpec, overrideSubsteps);
      var rng = makeTrialRng(worldlineSeed >>> 0, prngKind);
      var normal = rngApi.createNormal(rng, signFlip);
      var state = [initSt[0], initSt[1], initSt[2], initSt[3]];
      var macroIdx = initMacro;
      var timeline = [];
      var totalShocks = 0;

      for (var p = 0; p < horizonSpec.periods.length; p++) {
        var period = horizonSpec.periods[p];
        var before = [state[0], state[1], state[2], state[3]];
        macroIdx = nextMacroRegime(macroIdx, rng, schedule.periodTransitions[p]);
        var dtYears = (schedule.periodDurations[p] / 365.25) / schedule.substepsPerPeriod;
        var strongestShockAxis = -1;
        var strongestShockMag = 0;
        var periodShocks = 0;

        for (var s = 0; s < schedule.substepsPerPeriod; s++) {
          var stepInfo = stepState4D(state, latent, dtYears, rng, normal, macroIdx, intervention);
          if (stepInfo.shockMag !== 0) periodShocks++;
          if (Math.abs(stepInfo.shockMag) > Math.abs(strongestShockMag)) {
            strongestShockMag = stepInfo.shockMag;
            strongestShockAxis = stepInfo.shockAxis;
          }
        }
        totalShocks += periodShocks;

        var deltas = [
          Number((state[0] - before[0]).toFixed(4)),
          Number((state[1] - before[1]).toFixed(4)),
          Number((state[2] - before[2]).toFixed(4)),
          Number((state[3] - before[3]).toFixed(4))
        ];

        var dominantIdx = 0;
        var bestAbs = Math.abs(deltas[0]);
        for (var a = 1; a < 4; a++) {
          if (Math.abs(deltas[a]) > bestAbs) {
            bestAbs = Math.abs(deltas[a]);
            dominantIdx = a;
          }
        }
        if (strongestShockAxis >= 0 && Math.abs(strongestShockMag) > 0.30) {
          dominantIdx = strongestShockAxis;
        }

        var domDelta = deltas[dominantIdx];
        var tone = domDelta >= 0.11 ? 'pos' : (domDelta <= -0.11 ? 'neg' : 'neu');
        var intensity = clamp(Math.max(bestAbs, Math.abs(strongestShockMag)), 0, 3.0);
        var severity = (Math.abs(strongestShockMag) >= 0.55 || intensity >= 0.65)
          ? 3
          : (intensity >= 0.28 ? 2 : 1);

        var macroInfo = MACRO[macroIdx] || MACRO[1];
        timeline.push({
          index: period.index,
          resolution: period.resolution,
          startDate: period.startDate,
          endDate: period.endDate,
          durationDays: period.durationDays,
          macroIndex: macroIdx,
          macroId: macroInfo.id,
          macroLabel: macroInfo.label,
          values: [
            Number(state[0].toFixed(4)),
            Number(state[1].toFixed(4)),
            Number(state[2].toFixed(4)),
            Number(state[3].toFixed(4))
          ],
          deltas: deltas,
          composite: Number(compositeScore(state).toFixed(4)),
          dominantAxisIndex: dominantIdx,
          dominantDelta: domDelta,
          shockAxisIndex: strongestShockAxis,
          shockMagnitude: Number(strongestShockMag.toFixed(4)),
          shockCount: periodShocks,
          tone: tone,
          intensity: Number(intensity.toFixed(3)),
          severity: severity
        });
      }

      return {
        worldlineSeed: worldlineSeed >>> 0,
        signFlip: signFlip,
        finalScore: Number(compositeScore(state).toFixed(4)),
        totalShocks: totalShocks,
        totalSteps: schedule.totalSteps,
        timeline: timeline
      };
    }

    function selectRepresentativeWorldline(latent, horizonSpec, masterSeed, scoreChunks, histogram, moments, opts) {
      var o = opts || {};
      var mode = o.selectionMode || 'most_realistic';
      var candLimit = o.candidateLimit || 1200;
      var schedule = buildStepSchedule(horizonSpec, o.substepsPerPeriod);
      var simOpts = {
        initialState: o.initialState,
        initialMacroIdx: o.initialMacroIdx,
        prng: o.prng || 'mulberry32',
        useAntithetic: Boolean(o.useAntithetic),
        intervention: o.intervention || null
      };

      var qProbs = [0.07, 0.10, 0.13, 0.47, 0.50, 0.53, 0.87, 0.90, 0.93];
      var qs = estimateQuantiles(scoreChunks, qProbs);
      var q10 = qs[1], q50 = qs[4], q90 = qs[7];

      // Single pass collects candidate indices for mode + p10 + p50 + p90 simultaneously!
      var bandDefs = [
        { lo: histogram.modeLo, hi: histogram.modeHi, maxCount: candLimit },
        { lo: qs[0], hi: qs[2], maxCount: mode === 'p10' ? Math.min(600, candLimit) : 120 },
        { lo: qs[3], hi: qs[5], maxCount: mode === 'median' ? Math.min(800, candLimit) : 120 },
        { lo: qs[6], hi: qs[8], maxCount: mode === 'p90' ? Math.min(600, candLimit) : 120 }
      ];
      var bands = collectBandsIndices(scoreChunks, bandDefs);

      var selected = null;
      var bandLabel = '';

      if (mode === 'random') {
        var rIdx = Math.floor(rngApi.mulberry32(masterSeed ^ 0x27d4eb2f)() * histogram.total);
        var baseG = simOpts.useAntithetic ? (rIdx & ~1) : rIdx;
        var sFlip = (simOpts.useAntithetic && (rIdx & 1) === 1) ? -1 : 1;
        var pSeed = rngApi.mixSeed(masterSeed, baseG);
        selected = {
          globalIndex: rIdx,
          candidatePoolSize: 1,
          stats: scoreCandidateTrajectory(latent, schedule, rngApi.mixSeed(masterSeed, rIdx), moments, Object.assign({}, simOpts, {
            pairSeed: pSeed, signFlip: sFlip
          }))
        };
        bandLabel = '무작위 1개 (기존 방식)';
      } else if (mode === 'median') {
        selected = pickBestFromIndices(bands[2], latent, schedule, masterSeed, moments, simOpts);
        bandLabel = 'P47~P53 중앙 구간 내 최소 편차';
      } else if (mode === 'p90') {
        selected = pickBestFromIndices(bands[3], latent, schedule, masterSeed, moments, simOpts);
        bandLabel = 'P87~P93 상방 구간 내 최소 편차';
      } else if (mode === 'p10') {
        selected = pickBestFromIndices(bands[1], latent, schedule, masterSeed, moments, simOpts);
        bandLabel = 'P07~P13 하방 구간 내 최소 편차';
      } else {
        mode = 'most_realistic';
        selected = pickBestFromIndices(bands[0], latent, schedule, masterSeed, moments, simOpts);
        bandLabel = '최빈 밀도 구간(상위 ' + histogram.modeDensityPct + '% 집중) 내 전 기간 중심·저충격 대표 경로';
      }

      if (!selected) {
        var fallbackSeed = rngApi.mixSeed(masterSeed, 0);
        selected = {
          globalIndex: 0,
          candidatePoolSize: 1,
          stats: scoreCandidateTrajectory(latent, schedule, fallbackSeed, moments, Object.assign({}, simOpts, {
            pairSeed: fallbackSeed, signFlip: 1
          }))
        };
      }

      var mcScore = selected.stats.finalScore;
      var worldline = reintegrateWorldline(latent, horizonSpec, selected.stats.seed, schedule.substepsPerPeriod, Object.assign({}, simOpts, {
        signFlip: selected.stats.signFlip
      }));
      var rank = computeExactRank(scoreChunks, mcScore);

      var p10Pick = mode === 'p10' ? selected : pickBestFromIndices(bands[1].slice(0, 120), latent, schedule, masterSeed, moments, simOpts);
      var p50Pick = mode === 'median' ? selected : pickBestFromIndices(bands[2].slice(0, 120), latent, schedule, masterSeed, moments, simOpts);
      var p90Pick = mode === 'p90' ? selected : pickBestFromIndices(bands[3].slice(0, 120), latent, schedule, masterSeed, moments, simOpts);

      return {
        selectionMode: mode,
        bandLabel: bandLabel,
        targetGlobalIndex: selected.globalIndex,
        worldlineSeed: selected.stats.seed,
        signFlip: selected.stats.signFlip,
        chosenScore: mcScore,
        rank: rank,
        worldline: worldline,
        quantiles: { p10: Number(q10.toFixed(4)), p50: Number(q50.toFixed(4)), p90: Number(q90.toFixed(4)) },
        scenarioSeeds: {
          p10: p10Pick ? { seed: p10Pick.stats.seed, signFlip: p10Pick.stats.signFlip, score: Number(p10Pick.stats.finalScore.toFixed(4)), plausibility: p10Pick.stats.plausibilityScore } : null,
          p50: p50Pick ? { seed: p50Pick.stats.seed, signFlip: p50Pick.stats.signFlip, score: Number(p50Pick.stats.finalScore.toFixed(4)), plausibility: p50Pick.stats.plausibilityScore } : null,
          p90: p90Pick ? { seed: p90Pick.stats.seed, signFlip: p90Pick.stats.signFlip, score: Number(p90Pick.stats.finalScore.toFixed(4)), plausibility: p90Pick.stats.plausibilityScore } : null
        },
        selectionReport: {
          mode: mode,
          bandLabel: bandLabel,
          candidatePoolSize: selected.candidatePoolSize,
          plausibilityScore: selected.stats.plausibilityScore,
          avgZDeviation: selected.stats.avgZDeviation,
          selectedShockCount: selected.stats.shockCount,
          avgShockCount: Number(moments.avgShockCount.toFixed(2)),
          shockPenalty: selected.stats.shockPenalty,
          modeDensityPct: histogram.modeDensityPct,
          modeCenter: Number(histogram.modeCenter.toFixed(4)),
          scoreConsistencyDelta: Number(Math.abs(worldline.finalScore - mcScore).toFixed(6)),
          prng: simOpts.prng,
          useAntithetic: simOpts.useAntithetic
        }
      };
    }

    function runChunked(latent, horizonSpec, opts, onProgress, onDone, abortState) {
      var o = opts || {};
      var totalRuns = Math.max(1000, Math.round(o.totalRuns || 1000000));
      var chunkSize = Math.max(1000, Math.round(o.chunkSize || 40000));
      var masterSeed = (o.masterSeed >>> 0) || rngApi.getCryptoSeed();
      var schedule = buildStepSchedule(horizonSpec, o.substepsPerPeriod);
      var pCount = schedule.periodCount;

      var scores = new Float32Array(totalRuns);
      var partList = [];
      var fanChunks = [];
      var done = 0;
      var localCancelled = false;
      var fanStride = Math.max(1, Math.floor(totalRuns / 2000));

      function isAborted() {
        return localCancelled || Boolean(abortState && abortState.aborted);
      }

      function tick() {
        if (isAborted()) return;
        var batch = Math.min(chunkSize, totalRuns - done);
        var part = runRangeSync(latent, schedule, done, batch, masterSeed, -1, {
          initialState: o.initialState,
          initialMacroIdx: o.initialMacroIdx,
          prng: o.prng,
          useAntithetic: o.useAntithetic,
          intervention: o.intervention,
          fanSampleStride: fanStride
        });
        scores.set(part.scores, done);
        partList.push({
          count: part.count,
          meanAxis: part.meanAxis,
          m2Axis: part.m2Axis,
          macroCounts: part.macroCounts,
          shockSum: part.shockSum,
          drawdownSum: part.drawdownSum
        });
        if (part.fanCount > 0) fanChunks.push(part.fanComposites);
        done += batch;
        if (typeof onProgress === 'function') onProgress(done, totalRuns);
        if (done < totalRuns) {
          setTimeout(tick, 0);
        } else {
          if (isAborted()) return;
          var histogram = computeHistogram([scores], o.histBins || 40);
          var moments = mergeWelfordMoments(partList, totalRuns, pCount);
          var fanChart = computeFanChart(fanChunks, pCount);
          var riskMetrics = computeRiskMetrics([scores], moments.avgMaxDrawdown);
          var sel = selectRepresentativeWorldline(latent, horizonSpec, masterSeed, [scores], histogram, moments, {
            selectionMode: o.selectionMode || 'most_realistic',
            candidateLimit: o.candidateLimit || 1200,
            substepsPerPeriod: schedule.substepsPerPeriod,
            initialState: o.initialState,
            initialMacroIdx: o.initialMacroIdx,
            prng: o.prng,
            useAntithetic: o.useAntithetic,
            intervention: o.intervention
          });
          onDone({
            masterSeed: masterSeed,
            targetGlobalIndex: sel.targetGlobalIndex,
            worldlineSeed: sel.worldlineSeed,
            signFlip: sel.signFlip,
            chosenScore: sel.chosenScore,
            rank: sel.rank,
            histogram: histogram,
            worldline: sel.worldline,
            quantiles: sel.quantiles,
            fanChart: fanChart,
            riskMetrics: riskMetrics,
            macroOccupancyPct: moments.macroOccupancyPct,
            scenarioSeeds: sel.scenarioSeeds,
            selectionReport: sel.selectionReport,
            mode: 'main-thread'
          });
        }
      }

      setTimeout(tick, 0);
      return function cancel() { localCancelled = true; };
    }

    function runFastComparison(latent, horizonSpec, masterSeed, runs, opts) {
      var o = opts || {};
      var total = Math.max(1000, Math.min(100000, Math.round(runs || 10000)));
      var schedule = buildStepSchedule(horizonSpec, o.substepsPerPeriod);
      var part = runRangeSync(latent, schedule, 0, total, masterSeed >>> 0, -1, {
        initialState: o.initialState,
        initialMacroIdx: o.initialMacroIdx,
        prng: o.prng,
        useAntithetic: o.useAntithetic,
        intervention: o.intervention,
        fanSampleStride: Math.max(1, Math.floor(total / 1000))
      });
      var moments = mergeWelfordMoments([part], total, schedule.periodCount);
      var risk = computeRiskMetrics([part.scores], moments.avgMaxDrawdown);
      var fan = computeFanChart([part.fanComposites], schedule.periodCount);
      var qs = estimateQuantiles([part.scores], [0.10, 0.50, 0.90]);
      return {
        totalRuns: total,
        quantiles: { p10: Number(qs[0].toFixed(4)), p50: Number(qs[1].toFixed(4)), p90: Number(qs[2].toFixed(4)) },
        riskMetrics: risk,
        macroOccupancyPct: moments.macroOccupancyPct,
        fanChart: fan
      };
    }

    return {
      computeTransitionMatrix: computeTransitionMatrix,
      buildPeriodTransitions: buildPeriodTransitions,
      computeHorizonSpec: computeHorizonSpec,
      buildStepSchedule: buildStepSchedule,
      nextMacroRegime: nextMacroRegime,
      stepState4D: stepState4D,
      compositeScore: compositeScore,
      runRangeSync: runRangeSync,
      mergeWelfordMoments: mergeWelfordMoments,
      computeFanChart: computeFanChart,
      computeExactRank: computeExactRank,
      computeHistogram: computeHistogram,
      estimateQuantiles: estimateQuantiles,
      computeRiskMetrics: computeRiskMetrics,
      scoreCandidateTrajectory: scoreCandidateTrajectory,
      selectRepresentativeWorldline: selectRepresentativeWorldline,
      reintegrateWorldline: reintegrateWorldline,
      runChunked: runChunked,
      runFastComparison: runFastComparison
    };
  }

  var api = createEngineModule(PFS.rng, PFS.config);
  api.factory = createEngineModule;
  PFS.engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
