(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.config || !PFS.rng || !PFS.engine) {
    throw new Error('[PFS.worker] 01-config.js, 02-rng.js, 05-engine.js가 먼저 로드되어야 합니다.');
  }

  var cachedBlobUrl = null;
  var cachedConfigHash = null;

  function serializeWorkerConfig() {
    var cfg = PFS.config;
    return {
      AXES: cfg.AXES,
      CORR_MATRIX: cfg.CORR_MATRIX,
      CORR_CHOLESKY: cfg.CORR_CHOLESKY,
      MACRO_REGIMES: cfg.MACRO_REGIMES,
      MACRO_TRANSITION: cfg.MACRO_TRANSITION,
      MACRO_GENERATOR_Q: cfg.MACRO_GENERATOR_Q,
      DEFAULT_SIM: cfg.DEFAULT_SIM
    };
  }

  function buildWorkerScript(cfgPayload) {
    var cfgJson = JSON.stringify(cfgPayload);
    return [
      'var _rng = (' + PFS.rng.factory.toString() + ')();',
      'var _cfg = ' + cfgJson + ';',
      'var _eng = (' + PFS.engine.factory.toString() + ')(_rng, _cfg);',
      'self.onmessage = function (e) {',
      '  var d = e.data;',
      '  if (!d) return;',
      '  var done = 0;',
      '  var count = d.count;',
      '  var chunkSize = d.chunkSize || 40000;',
      '  var scores = new Float32Array(count);',
      '  var pCount = d.schedule.periodCount;',
      '  var len4 = pCount * 4;',
      '  var totMean = new Float64Array(len4);',
      '  var totM2 = new Float64Array(len4);',
      '  var totN = 0;',
      '  var macroCounts = [0, 0, 0];',
      '  var shockSum = 0;',
      '  var drawdownSum = 0;',
      '  var fanChunks = [];',
      '  var fanTotalLen = 0;',
      '  var fanStride = d.fanStride || Math.max(1, Math.floor(count / 500));',
      '  while (done < count) {',
      '    var batch = Math.min(chunkSize, count - done);',
      '    var part = _eng.runRangeSync(d.latent, d.schedule, d.startIndex + done, batch, d.masterSeed, -1, {',
      '      initialState: d.initialState, initialMacroIdx: d.initialMacroIdx,',
      '      prng: d.prng, useAntithetic: d.useAntithetic, intervention: d.intervention,',
      '      fanSampleStride: fanStride',
      '    });',
      '    scores.set(part.scores, done);',
      '    var nb = part.count;',
      '    var na = totN;',
      '    var nSum = na + nb;',
      '    for (var k = 0; k < len4; k++) {',
      '      var delta = part.meanAxis[k] - totMean[k];',
      '      totMean[k] = (na * totMean[k] + nb * part.meanAxis[k]) / nSum;',
      '      totM2[k] = totM2[k] + part.m2Axis[k] + (delta * delta * na * nb) / nSum;',
      '    }',
      '    totN = nSum;',
      '    macroCounts[0] += part.macroCounts[0];',
      '    macroCounts[1] += part.macroCounts[1];',
      '    macroCounts[2] += part.macroCounts[2];',
      '    shockSum += part.shockSum;',
      '    drawdownSum += part.drawdownSum;',
      '    if (part.fanCount > 0) { fanChunks.push(part.fanComposites); fanTotalLen += part.fanComposites.length; }',
      '    done += batch;',
      '    self.postMessage({ type: "progress", workerId: d.workerId, delta: batch });',
      '  }',
      '  var mergedFan = new Float32Array(fanTotalLen);',
      '  var off = 0;',
      '  for (var fi = 0; fi < fanChunks.length; fi++) { mergedFan.set(fanChunks[fi], off); off += fanChunks[fi].length; }',
      '  self.postMessage({',
      '    type: "done", workerId: d.workerId, startIndex: d.startIndex, count: totN,',
      '    scores: scores, meanAxis: totMean, m2Axis: totM2,',
      '    macroCounts: macroCounts, shockSum: shockSum, drawdownSum: drawdownSum,',
      '    fanComposites: mergedFan',
      '  }, [scores.buffer, totMean.buffer, totM2.buffer, mergedFan.buffer]);',
      '};'
    ].join('\n');
  }

  function getWorkerUrl() {
    var payload = serializeWorkerConfig();
    var hash = PFS.rng.hashString(JSON.stringify(payload));
    if (cachedBlobUrl && cachedConfigHash === hash) return cachedBlobUrl;
    if (cachedBlobUrl) {
      try { URL.revokeObjectURL(cachedBlobUrl); } catch (_) {}
      cachedBlobUrl = null;
    }
    var src = buildWorkerScript(payload);
    cachedBlobUrl = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
    cachedConfigHash = hash;
    return cachedBlobUrl;
  }

  function canUseWorkers() {
    return typeof root.Worker === 'function' && typeof root.Blob === 'function' && typeof URL !== 'undefined';
  }

  function runSimulation(latent, horizonSpec, options, onProgress, onDone) {
    var opts = options || {};
    var cfg = PFS.config.DEFAULT_SIM;
    var totalRuns = Math.max(1000, Math.round(opts.totalRuns || cfg.totalRuns));
    var masterSeed = (opts.masterSeed >>> 0) || PFS.rng.getCryptoSeed();
    var selectionMode = opts.selectionMode || cfg.selectionMode || 'most_realistic';
    var prng = opts.prng || cfg.prng || 'mulberry32';
    var useAntithetic = Boolean(opts.useAntithetic);
    var initialState = Array.isArray(opts.initialState) ? opts.initialState : [0, 0, 0, 0];
    var initialMacroIdx = (opts.initialMacroIdx === 0 || opts.initialMacroIdx === 1 || opts.initialMacroIdx === 2) ? opts.initialMacroIdx : 1;
    var intervention = opts.intervention || null;
    var schedule = PFS.engine.buildStepSchedule(horizonSpec, opts.substepsPerPeriod);

    var abortState = { aborted: false, mainCancel: null };
    var workers = [];

    function cleanup() {
      for (var i = 0; i < workers.length; i++) {
        try { workers[i].terminate(); } catch (_) {}
      }
      workers = [];
    }

    function cancel() {
      abortState.aborted = true;
      cleanup();
      if (abortState.mainCancel) abortState.mainCancel();
    }

    function fallbackToMain() {
      if (abortState.aborted) return;
      cleanup();
      abortState.mainCancel = PFS.engine.runChunked(
        latent,
        horizonSpec,
        {
          totalRuns: totalRuns,
          masterSeed: masterSeed,
          chunkSize: opts.chunkSize || cfg.chunkSize,
          histBins: opts.histBins || cfg.histBins,
          selectionMode: selectionMode,
          candidateLimit: opts.candidateLimit || cfg.candidateLimit,
          substepsPerPeriod: schedule.substepsPerPeriod,
          initialState: initialState,
          initialMacroIdx: initialMacroIdx,
          prng: prng,
          useAntithetic: useAntithetic,
          intervention: intervention
        },
        onProgress,
        onDone,
        abortState
      );
    }

    if (!canUseWorkers() || totalRuns < cfg.minRunsPerWorker) {
      fallbackToMain();
      return cancel;
    }

    var url;
    try { url = getWorkerUrl(); }
    catch (_) { fallbackToMain(); return cancel; }

    var hw = (root.navigator && root.navigator.hardwareConcurrency) ? root.navigator.hardwareConcurrency : 2;
    var maxW = Math.max(1, Math.min(opts.maxWorkers || cfg.maxWorkers, hw));
    var workerCount = Math.min(maxW, Math.max(1, Math.floor(totalRuns / cfg.minRunsPerWorker)));
    if (workerCount <= 1) { fallbackToMain(); return cancel; }

    var rawBase = Math.floor(totalRuns / workerCount);
    var baseCount = useAntithetic ? (rawBase & ~1) : rawBase;
    if (baseCount < 2) { fallbackToMain(); return cancel; }

    var completed = 0;
    var doneWorkers = 0;
    var scoreChunks = new Array(workerCount);
    var partResults = new Array(workerCount);
    var fanChunks = [];
    var fanStride = Math.max(1, Math.floor(totalRuns / 2000));

    try {
      var cursor = 0;
      for (var w = 0; w < workerCount; w++) {
        var count = (w === workerCount - 1) ? (totalRuns - cursor) : baseCount;
        var startIndex = cursor;
        cursor += count;

        var worker = new Worker(url);
        workers.push(worker);

        worker.onmessage = function (ev) {
          if (abortState.aborted) return;
          var msg = ev.data;
          if (!msg) return;
          if (msg.type === 'progress') {
            completed += msg.delta;
            if (typeof onProgress === 'function') onProgress(completed, totalRuns);
          } else if (msg.type === 'done') {
            scoreChunks[msg.workerId] = msg.scores;
            partResults[msg.workerId] = {
              count: msg.count,
              meanAxis: msg.meanAxis,
              m2Axis: msg.m2Axis,
              macroCounts: msg.macroCounts,
              shockSum: msg.shockSum,
              drawdownSum: msg.drawdownSum
            };
            if (msg.fanComposites && msg.fanComposites.length) fanChunks.push(msg.fanComposites);
            doneWorkers++;
            if (doneWorkers === workerCount) {
              cleanup();
              var histogram = PFS.engine.computeHistogram(scoreChunks, opts.histBins || cfg.histBins);
              var moments = PFS.engine.mergeWelfordMoments(partResults, totalRuns, schedule.periodCount);
              var fanChart = PFS.engine.computeFanChart(fanChunks, schedule.periodCount);
              var riskMetrics = PFS.engine.computeRiskMetrics(scoreChunks, moments.avgMaxDrawdown);
              var sel = PFS.engine.selectRepresentativeWorldline(
                latent, horizonSpec, masterSeed, scoreChunks, histogram, moments,
                {
                  selectionMode: selectionMode,
                  candidateLimit: opts.candidateLimit || cfg.candidateLimit,
                  substepsPerPeriod: schedule.substepsPerPeriod,
                  initialState: initialState,
                  initialMacroIdx: initialMacroIdx,
                  prng: prng,
                  useAntithetic: useAntithetic,
                  intervention: intervention
                }
              );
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
                mode: 'web-worker x' + workerCount
              });
            }
          }
        };

        worker.onerror = function () { fallbackToMain(); };

        worker.postMessage({
          workerId: w,
          latent: latent,
          schedule: schedule,
          startIndex: startIndex,
          count: count,
          masterSeed: masterSeed,
          chunkSize: opts.chunkSize || cfg.chunkSize,
          initialState: initialState,
          initialMacroIdx: initialMacroIdx,
          prng: prng,
          useAntithetic: useAntithetic,
          intervention: intervention,
          fanStride: fanStride
        });
      }
    } catch (_) {
      fallbackToMain();
    }

    return cancel;
  }

  function invalidateCache() {
    if (cachedBlobUrl) {
      try { URL.revokeObjectURL(cachedBlobUrl); } catch (_) {}
      cachedBlobUrl = null;
      cachedConfigHash = null;
    }
  }

  PFS.worker = Object.freeze({
    runSimulation: runSimulation,
    canUseWorkers: canUseWorkers,
    invalidateCache: invalidateCache
  });
})(typeof window !== 'undefined' ? window : globalThis);
