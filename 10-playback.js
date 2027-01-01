(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  var EVENT_COUNT = PFS.config.DEFAULT_SIM.eventCount;

  function run(stream, worldline, initialState, startDate, endDate, callbacks) {
    var handlers = callbacks || {};
    var start = startDate.getTime();
    var end = endDate.getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
        !stream || !stream.iterator || !Number.isInteger(stream.totalCandidates) ||
        stream.totalCandidates < 0 || stream.totalCandidates > EVENT_COUNT ||
        !worldline || !Array.isArray(worldline.timeline) || !worldline.timeline.length ||
        !Array.isArray(initialState) || initialState.length !== 4 ||
        !initialState.every(Number.isFinite) || !handlers.latent ||
        !Number.isFinite(handlers.latent.volatility) || !Number.isFinite(worldline.worldlineSeed)) {
      throw new Error('유효하지 않은 시뮬레이션 기간 또는 사건 스트림입니다.');
    }
    var periodVolatility = [];
    var interventionVol = handlers.intervention && Number.isFinite(handlers.intervention.volMul)
      ? handlers.intervention.volMul : 1;
    for (var p = 0; p < worldline.timeline.length; p++) {
      var snapshot = worldline.timeline[p];
      if (!(snapshot.startDate instanceof Date) || !Number.isFinite(snapshot.startDate.getTime()) ||
          !Array.isArray(snapshot.values) || snapshot.values.length !== 4 || !snapshot.values.every(Number.isFinite) ||
          (p === 0 && snapshot.startDate.getTime() !== start) ||
          (p > 0 && snapshot.startDate.getTime() <= worldline.timeline[p - 1].startDate.getTime()) ||
          snapshot.startDate.getTime() >= end) {
        throw new Error('유효하지 않은 세계선 구간입니다.');
      }
      var macro = PFS.config.MACRO_REGIMES.filter(function (item) { return item.id === snapshot.macroId; })[0];
      periodVolatility.push((0.075 + handlers.latent.volatility * 0.21) * (macro ? macro.volMul : 1) * interventionVol);
    }

    var events = [];
    var index = 0;
    var majorCount = 0;
    var remaining = stream.totalCandidates;
    var nextTime = null;
    var nextSlot = null;
    var lastSlot = -1;
    var lastScheduledTime = start;
    var lastTime = start;
    var periodIndex = 0;
    var state = initialState.slice();
    var rng = PFS.rng.createPrng(PFS.rng.mixSeed(worldline.worldlineSeed, 0x7f4a7c15), handlers.prng);
    var normal = PFS.rng.createNormal(rng, worldline.signFlip);
    var chol = PFS.config.CORR_CHOLESKY;
    var result = null;
    var cancelled = false;
    var timer = null;

    function advanceTo(timestamp) {
      while (lastTime < timestamp) {
        var period = worldline.timeline[periodIndex];
        var periodEnd = periodIndex + 1 < worldline.timeline.length
          ? worldline.timeline[periodIndex + 1].startDate.getTime() : end;
        var nextTime = Math.min(timestamp, periodEnd);
        var fraction = (nextTime - lastTime) / (periodEnd - lastTime);
        var years = (nextTime - lastTime) / (86400000 * 365.25);
        var scale = periodVolatility[periodIndex] * Math.sqrt(years * (1 - fraction));
        var z = scale ? [normal(), normal(), normal(), normal()] : [0, 0, 0, 0];
        for (var axis = 0; axis < 4; axis++) {
          var noise = 0;
          for (var j = 0; j <= axis; j++) noise += chol[axis][j] * z[j];
          state[axis] += (period.values[axis] - state[axis]) * fraction + scale * noise;
          state[axis] = Math.max(-6, Math.min(6, state[axis]));
        }
        lastTime = nextTime;
        if (lastTime === periodEnd && periodIndex + 1 < worldline.timeline.length) periodIndex++;
      }
    }

    function scheduleNext() {
      var scheduled = stream.iterator.next();
      if (scheduled.done) {
        if (remaining !== 0) throw new Error('사건 스트림이 예정보다 일찍 종료되었습니다.');
        result = scheduled.value;
        nextTime = null;
        return;
      }
      var time = scheduled.value && scheduled.value.timestamp;
      if (!remaining || !Number.isFinite(time) || time < lastScheduledTime || time >= end) {
        throw new Error('주요 사건의 시간이 시뮬레이션 기간을 벗어나거나 순서가 잘못되었습니다.');
      }
      nextTime = time;
      nextSlot = Math.min(
        Math.max(lastSlot + 1, Math.floor((time - start) / (end - start) * EVENT_COUNT)),
        EVENT_COUNT - remaining
      );
      lastSlot = nextSlot;
      lastScheduledTime = time;
    }

    function tick() {
      if (cancelled) return;
      try {
        var limit = Math.min(EVENT_COUNT, index + 500);
        while (index < limit) {
          var ev = null;
          var worldUpdates = [];
          var previousState = state.slice();
          if (nextTime !== null && nextSlot === index) {
            advanceTo(nextTime);
            if (handlers.world) worldUpdates = handlers.world.advance(nextTime);
            var selectionState = state.slice();
            if (handlers.world) selectionState.world = handlers.world;
            var generated = stream.iterator.next(selectionState);
            if (generated.done || (generated.value && generated.value.timestamp !== nextTime)) {
              throw new Error('사건 스트림의 실행 결과가 예정된 시각과 다릅니다.');
            }
            if (generated.value) {
              if (handlers.world) generated.value.worldContext = handlers.world.observeEvent(generated.value);
              ev = Object.assign({ type: 'major' }, generated.value);
              majorCount++;
            }
            remaining--;
            scheduleNext();
          }
          if (!ev) {
            var timestamp = start + Math.floor((end - start) * (index + 1) / EVENT_COUNT);
            timestamp = Math.min(end - 1, timestamp);
            if (nextTime !== null) timestamp = Math.min(timestamp, nextTime);
            timestamp = Math.max(lastTime, timestamp);
            advanceTo(timestamp);
            if (handlers.world) worldUpdates = worldUpdates.concat(handlers.world.advance(timestamp));
            ev = {
              type: 'state',
              instanceId: 'state#' + (index + 1),
              timestamp: timestamp,
              date: PFS.josa.formatDateKo(new Date(timestamp)),
              text: '4축 상태 변화'
            };
          }
          if (worldUpdates.length) {
            ev.worldUpdates = worldUpdates;
            if (ev.type === 'state') {
              ev.type = 'world';
              ev.text = worldUpdates.map(function (update) { return update.text; }).join(' / ');
            }
          }
          ev.values = state.slice();
          ev.delta = state.map(function (value, axis) { return value - previousState[axis]; });
          events.push(ev);
          index++;
        }
        if (handlers.onProgress) handlers.onProgress(index, EVENT_COUNT, lastTime, events[events.length - 1], majorCount);
        if (cancelled) return;
        if (index < EVENT_COUNT) {
          timer = root.setTimeout(tick, 0);
        } else {
          if (nextTime !== null || !result) throw new Error('주요 사건 스트림이 완료되지 않았습니다.');
          if (handlers.onDone) handlers.onDone(events, result);
        }
      } catch (error) {
        cancelled = true;
        if (handlers.onError) handlers.onError(error);
        else throw error;
      }
    }

    scheduleNext();
    timer = root.setTimeout(tick, 0);
    return function () {
      cancelled = true;
      if (timer !== null) root.clearTimeout(timer);
      if (typeof stream.iterator.return === 'function') stream.iterator.return();
    };
  }

  PFS.playback = Object.freeze({ run: run });
})(typeof window !== 'undefined' ? window : globalThis);
