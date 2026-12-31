(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.rng || !PFS.config) {
    throw new Error('[PFS.engine] 01-config.js, 02-rng.js가 먼저 로드되어야 합니다.');
  }

  // Self-contained factory: safe to serialize into a Blob Web Worker.
  function createEngineModule(rngApi) {
    function clamp(v, lo, hi) {
      return v < lo ? lo : (v > hi ? hi : v);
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
        if (resolution === 'week') {
          next.setDate(next.getDate() + 7);
        } else if (resolution === 'month') {
          next.setMonth(next.getMonth() + 1);
        } else {
          next.setFullYear(next.getFullYear() + 1);
        }
        if (next.getTime() > endLimit.getTime()) {
          next = new Date(endLimit.getTime());
        }
        var periodEnd = new Date(next.getTime());
        if (periodEnd.getTime() > cursor.getTime()) {
          periodEnd.setDate(periodEnd.getDate() - 1);
        }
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

      return {
        startDate: start,
        endDate: endLimit,
        totalDays: days,
        totalYears: days / 365.25,
        monthsApprox: monthsApprox,
        resolution: resolution,
        periods: periods
      };
    }

    // Core 4D coupled latent state step (pure numeric, zero event strings)
    function stepState4D(state, latent, dtYears, rng, normal) {
      var inertia = latent.inertia;
      var vol = 0.08 + latent.volatility * 0.24;
      var driftBase = (latent.momentum - 0.46) * 0.22;
      var coupling = 0.06 + latent.coupling * 0.14;
      var slackFactor = 0.80 + (1.0 - latent.slack) * 0.45;
      var sens = 0.70 + latent.sensitivity * 0.60;
      var entropy = latent.entropyHint;
      var sqrtDt = Math.sqrt(dtYears);

      var x = state[0]; // work/activity
      var y = state[1]; // finance/resource
      var z = state[2]; // relation/environment
      var w = state[3]; // health/routine

      // Mean reversion scaled by inertia + nonlinear cross-axis coupling
      var revert = (0.18 + inertia * 0.42) * dtYears;
      var dx = (driftBase + 0.14 * w + 0.08 * z) * dtYears - revert * x + vol * sqrtDt * normal();
      var dy = (0.10 * x - 0.04 * (1.0 - latent.slack)) * dtYears - revert * 0.7 * y + vol * slackFactor * sqrtDt * normal();
      var dz = (coupling * (x * 0.5 + w * 0.35)) * dtYears - revert * 0.9 * z + (vol * 0.85) * sqrtDt * normal();
      var dw = (-0.06 * Math.abs(x) * sens + 0.08 * latent.slack) * dtYears - revert * 0.85 * w + (vol * 0.72) * sqrtDt * normal();

      // Heavy-tailed rare shock per substep
      var shockProb = (0.015 + entropy * 0.045) * dtYears;
      var shockVal = rngApi.sampleShock(rng, shockProb, 0.26 + vol * 0.55, 2.2);
      var shockAxis = -1;
      if (shockVal !== 0) {
        shockAxis = Math.floor(rng() * 4);
        if (shockAxis === 0) dx += shockVal;
        else if (shockAxis === 1) dy += shockVal * slackFactor;
        else if (shockAxis === 2) dz += shockVal * (0.7 + latent.coupling * 0.6);
        else dw += shockVal * sens;
      }

      state[0] = clamp(x + dx, -6.0, 6.0);
      state[1] = clamp(y + dy, -6.0, 6.0);
      state[2] = clamp(z + dz, -6.0, 6.0);
      state[3] = clamp(w + dw, -6.0, 6.0);

      return { shockAxis: shockAxis, shockMag: shockVal };
    }

    function compositeScore(state) {
      return (state[0] * 0.30) + (state[1] * 0.30) + (state[2] * 0.18) + (state[3] * 0.22);
    }

    function runTrialFinalScore(latent, totalSteps, dtYears, trialSeed) {
      var rng = rngApi.mulberry32(trialSeed);
      var normal = rngApi.createNormal(rng);
      var state = [0, 0, 0, 0];
      for (var s = 0; s < totalSteps; s++) {
        stepState4D(state, latent, dtYears, rng, normal);
      }
      return compositeScore(state);
    }

    function runRangeSync(latent, totalYears, startIndex, count, workerSeed, targetGlobalIndex, stepsPerYear) {
      var steps = Math.max(4, Math.round(totalYears * (stepsPerYear || 12)));
      var dtYears = totalYears / steps;
      var scores = new Float32Array(count);
      var chosenSeed = -1;
      var chosenScore = 0;

      for (var j = 0; j < count; j++) {
        var globalIdx = startIndex + j;
        var trialSeed = rngApi.mixSeed(workerSeed, globalIdx);
        var sc = runTrialFinalScore(latent, steps, dtYears, trialSeed);
        scores[j] = sc;
        if (globalIdx === targetGlobalIndex) {
          chosenSeed = trialSeed;
          chosenScore = sc;
        }
      }

      return {
        scores: scores,
        chosenSeed: chosenSeed,
        chosenScore: chosenScore
      };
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
      return {
        rank: rank,
        totalRuns: total,
        topPercentile: Number(topPct.toFixed(2))
      };
    }

    function computeHistogram(scoreChunks, binCount) {
      var binsN = binCount > 4 ? binCount : 40;
      var minVal = Infinity;
      var maxVal = -Infinity;
      for (var c = 0; c < scoreChunks.length; c++) {
        var arr = scoreChunks[c];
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
      return { min: minVal, max: maxVal, bins: bins };
    }

    // Replays the EXACT chosen worldlineSeed at period resolution (week/month/year)
    function reintegrateWorldline(latent, horizonSpec, worldlineSeed, substepsPerPeriod) {
      var sub = substepsPerPeriod > 0 ? substepsPerPeriod : 4;
      var rng = rngApi.mulberry32(worldlineSeed >>> 0);
      var normal = rngApi.createNormal(rng);
      var state = [0, 0, 0, 0];
      var timeline = [];

      for (var p = 0; p < horizonSpec.periods.length; p++) {
        var period = horizonSpec.periods[p];
        var before = [state[0], state[1], state[2], state[3]];
        var dtYears = (period.durationDays / 365.25) / sub;
        var strongestShockAxis = -1;
        var strongestShockMag = 0;

        for (var s = 0; s < sub; s++) {
          var stepInfo = stepState4D(state, latent, dtYears, rng, normal);
          if (Math.abs(stepInfo.shockMag) > Math.abs(strongestShockMag)) {
            strongestShockMag = stepInfo.shockMag;
            strongestShockAxis = stepInfo.shockAxis;
          }
        }

        var deltas = [
          Number((state[0] - before[0]).toFixed(4)),
          Number((state[1] - before[1]).toFixed(4)),
          Number((state[2] - before[2]).toFixed(4)),
          Number((state[3] - before[3]).toFixed(4))
        ];

        // Pick dominant axis by shock or largest absolute delta
        var dominantIdx = 0;
        var bestAbs = Math.abs(deltas[0]);
        for (var a = 1; a < 4; a++) {
          if (Math.abs(deltas[a]) > bestAbs) {
            bestAbs = Math.abs(deltas[a]);
            dominantIdx = a;
          }
        }
        if (strongestShockAxis >= 0 && Math.abs(strongestShockMag) > 0.35) {
          dominantIdx = strongestShockAxis;
        }

        var domDelta = deltas[dominantIdx];
        var tone = domDelta >= 0.14 ? 'pos' : (domDelta <= -0.14 ? 'neg' : 'neu');

        timeline.push({
          index: period.index,
          resolution: period.resolution,
          startDate: period.startDate,
          endDate: period.endDate,
          durationDays: period.durationDays,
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
          tone: tone,
          intensity: Number(clamp(Math.max(bestAbs, Math.abs(strongestShockMag)), 0, 3.0).toFixed(3))
        });
      }

      return {
        worldlineSeed: worldlineSeed >>> 0,
        finalScore: Number(compositeScore(state).toFixed(4)),
        timeline: timeline
      };
    }

    function runChunked(latent, horizonSpec, opts, onProgress, onDone) {
      var totalRuns = Math.max(1000, Math.round(opts.totalRuns || 1000000));
      var chunkSize = Math.max(1000, Math.round(opts.chunkSize || 40000));
      var stepsPerYear = opts.stepsPerYear || 12;
      var masterSeed = (opts.masterSeed >>> 0) || rngApi.getCryptoSeed();
      var targetGlobalIndex = Math.floor(rngApi.mulberry32(masterSeed ^ 0x27d4eb2f)() * totalRuns);

      var scores = new Float32Array(totalRuns);
      var steps = Math.max(4, Math.round(horizonSpec.totalYears * stepsPerYear));
      var dtYears = horizonSpec.totalYears / steps;
      var done = 0;
      var chosenSeed = masterSeed;
      var chosenScore = 0;
      var cancelled = false;

      function tick() {
        if (cancelled) return;
        var batch = Math.min(chunkSize, totalRuns - done);
        for (var j = 0; j < batch; j++) {
          var globalIdx = done + j;
          var trialSeed = rngApi.mixSeed(masterSeed, globalIdx);
          var sc = runTrialFinalScore(latent, steps, dtYears, trialSeed);
          scores[globalIdx] = sc;
          if (globalIdx === targetGlobalIndex) {
            chosenSeed = trialSeed;
            chosenScore = sc;
          }
        }
        done += batch;
        if (typeof onProgress === 'function') {
          onProgress(done, totalRuns);
        }
        if (done < totalRuns) {
          setTimeout(tick, 0);
        } else {
          var rank = computeExactRank([scores], chosenScore);
          var hist = computeHistogram([scores], opts.histBins || 40);
          var worldline = reintegrateWorldline(latent, horizonSpec, chosenSeed, opts.substepsPerPeriod || 4);
          onDone({
            masterSeed: masterSeed,
            targetGlobalIndex: targetGlobalIndex,
            worldlineSeed: chosenSeed,
            chosenScore: chosenScore,
            rank: rank,
            histogram: hist,
            worldline: worldline,
            mode: 'main-thread'
          });
        }
      }

      setTimeout(tick, 0);
      return function cancel() { cancelled = true; };
    }

    return {
      computeHorizonSpec: computeHorizonSpec,
      stepState4D: stepState4D,
      compositeScore: compositeScore,
      runRangeSync: runRangeSync,
      computeExactRank: computeExactRank,
      computeHistogram: computeHistogram,
      reintegrateWorldline: reintegrateWorldline,
      runChunked: runChunked
    };
  }

  var api = createEngineModule(PFS.rng);
  api.factory = createEngineModule;
  PFS.engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
