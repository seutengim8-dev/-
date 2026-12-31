(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.rng || !PFS.engine) {
    throw new Error('[PFS.worker] 02-rng.js, 05-engine.js가 먼저 로드되어야 합니다.');
  }

  var cachedBlobUrl = null;
  var workerBlocked = false;

  function getBlobUrl() {
    if (cachedBlobUrl) return cachedBlobUrl;
    var src = [
      "'use strict';",
      'var _rng = (' + PFS.rng.factory.toString() + ')();',
      'var _eng = (' + PFS.engine.factory.toString() + ')(_rng);',
      'self.onmessage = function(e) {',
      '  var m = e.data;',
      '  if (!m || m.type !== "run") return;',
      '  var done = 0;',
      '  var scores = new Float32Array(m.count);',
      '  var chosenSeed = -1;',
      '  var chosenScore = 0;',
      '  while (done < m.count) {',
      '    var batch = Math.min(m.chunkSize, m.count - done);',
      '    var part = _eng.runRangeSync(m.latent, m.totalYears, m.offset + done, batch, m.workerSeed, m.targetGlobalIndex, m.stepsPerYear);',
      '    scores.set(part.scores, done);',
      '    if (part.chosenSeed !== -1) { chosenSeed = part.chosenSeed; chosenScore = part.chosenScore; }',
      '    done += batch;',
      '    self.postMessage({ type: "progress", workerId: m.workerId, delta: batch });',
      '  }',
      '  self.postMessage({ type: "done", workerId: m.workerId, scoresBuffer: scores.buffer, chosenSeed: chosenSeed, chosenScore: chosenScore }, [scores.buffer]);',
      '};'
    ].join('\n');
    var blob = new Blob([src], { type: 'application/javascript' });
    cachedBlobUrl = URL.createObjectURL(blob);
    return cachedBlobUrl;
  }

  // Runs 1,000,000 Monte Carlo trials across parallel Blob Web Workers.
  // Falls back seamlessly to chunked main-thread execution on restricted file:// environments.
  function runSimulation(latent, horizonSpec, options, onProgress, onDone) {
    var opts = options || {};
    var totalRuns = Math.max(1000, Math.round(opts.totalRuns || 1000000));
    var masterSeed = (opts.masterSeed >>> 0) || PFS.rng.getCryptoSeed();
    var stepsPerYear = opts.stepsPerYear || 12;
    var chunkSize = opts.chunkSize || 40000;
    var substepsPerPeriod = opts.substepsPerPeriod || 4;
    var histBins = opts.histBins || 40;

    var canTryWorker = !workerBlocked
      && typeof Worker !== 'undefined'
      && typeof Blob !== 'undefined'
      && typeof URL !== 'undefined';

    if (!canTryWorker) {
      return PFS.engine.runChunked(latent, horizonSpec, {
        totalRuns: totalRuns,
        chunkSize: chunkSize,
        stepsPerYear: stepsPerYear,
        substepsPerPeriod: substepsPerPeriod,
        histBins: histBins,
        masterSeed: masterSeed
      }, onProgress, onDone);
    }

    var hw = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : 2;
    var workerCount = Math.max(1, Math.min(opts.maxWorkers || 4, hw, Math.floor(totalRuns / (opts.minRunsPerWorker || 100000)) || 1));
    var targetGlobalIndex = Math.floor(PFS.rng.mulberry32(masterSeed ^ 0x27d4eb2f)() * totalRuns);

    var workers = [];
    var scoreChunks = new Array(workerCount);
    var completedRuns = 0;
    var finishedWorkers = 0;
    var chosenSeed = masterSeed;
    var chosenScore = 0;
    var aborted = false;

    function terminateAll() {
      for (var i = 0; i < workers.length; i++) {
        try { workers[i].terminate(); } catch (_) {}
      }
      workers = [];
    }

    function fallbackToMain() {
      if (aborted) return;
      aborted = true;
      workerBlocked = true;
      terminateAll();
      PFS.engine.runChunked(latent, horizonSpec, {
        totalRuns: totalRuns,
        chunkSize: chunkSize,
        stepsPerYear: stepsPerYear,
        substepsPerPeriod: substepsPerPeriod,
        histBins: histBins,
        masterSeed: masterSeed
      }, onProgress, onDone);
    }

    try {
      var url = getBlobUrl();
      var rem = totalRuns;
      var offset = 0;

      for (var w = 0; w < workerCount; w++) {
        var count = Math.floor(rem / (workerCount - w));
        rem -= count;
        var worker = new Worker(url);
        workers.push(worker);

        worker.onmessage = function (e) {
          if (aborted) return;
          var msg = e.data;
          if (!msg) return;
          if (msg.type === 'progress') {
            completedRuns += msg.delta;
            if (typeof onProgress === 'function') onProgress(completedRuns, totalRuns);
          } else if (msg.type === 'done') {
            scoreChunks[msg.workerId] = new Float32Array(msg.scoresBuffer);
            if (msg.chosenSeed !== -1) {
              chosenSeed = msg.chosenSeed;
              chosenScore = msg.chosenScore;
            }
            finishedWorkers++;
            if (finishedWorkers === workerCount) {
              terminateAll();
              var rank = PFS.engine.computeExactRank(scoreChunks, chosenScore);
              var hist = PFS.engine.computeHistogram(scoreChunks, histBins);
              var worldline = PFS.engine.reintegrateWorldline(latent, horizonSpec, chosenSeed, substepsPerPeriod);
              onDone({
                masterSeed: masterSeed,
                targetGlobalIndex: targetGlobalIndex,
                worldlineSeed: chosenSeed,
                chosenScore: chosenScore,
                rank: rank,
                histogram: hist,
                worldline: worldline,
                mode: 'worker(' + workerCount + ')'
              });
            }
          }
        };

        worker.onerror = function () {
          fallbackToMain();
        };

        worker.postMessage({
          type: 'run',
          workerId: w,
          offset: offset,
          count: count,
          workerSeed: masterSeed,
          targetGlobalIndex: targetGlobalIndex,
          latent: latent,
          totalYears: horizonSpec.totalYears,
          stepsPerYear: stepsPerYear,
          chunkSize: chunkSize
        });
        offset += count;
      }

      return function cancel() {
        aborted = true;
        terminateAll();
      };
    } catch (_) {
      workerBlocked = true;
      terminateAll();
      return PFS.engine.runChunked(latent, horizonSpec, {
        totalRuns: totalRuns,
        chunkSize: chunkSize,
        stepsPerYear: stepsPerYear,
        substepsPerPeriod: substepsPerPeriod,
        histBins: histBins,
        masterSeed: masterSeed
      }, onProgress, onDone);
    }
  }

  PFS.worker = Object.freeze({
    runSimulation: runSimulation
  });
})(typeof window !== 'undefined' ? window : globalThis);
