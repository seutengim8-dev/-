'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

[
  '01-config.js', '02-rng.js', '03-josa.js', '04-profiler.js', '05-engine.js',
  '06-events.js', '07-validator.js', '08-storage.js', '09-worker.js', '10-playback.js'
].forEach(function (name) { require('./' + name); });

function eventStream(major, onExecute) {
  function* generate() {
    for (const event of major) {
      const state = yield { timestamp: event.timestamp };
      if (onExecute) onExecute(event, state);
      yield event;
    }
    return { events: major };
  }
  return { iterator: generate(), totalCandidates: major.length };
}

function play(stream, worldline, initial, start, end, onProgress) {
  return new Promise(function (resolve, reject) {
    PFS.playback.run(stream, worldline, initial, start, end, {
      onProgress: onProgress,
      onDone: resolve,
      onError: reject,
      latent: { volatility: 0.3 }
    });
  });
}

test('80,000 chronological events execute major events and stochastic state transitions', async function () {
  const start = new Date(2027, 0, 1);
  const end = new Date(2027, 0, 31);
  const halfway = new Date(2027, 0, 16);
  const worldline = { worldlineSeed: 1234, timeline: [
    { startDate: start, values: [1, 2, 3, 4] },
    { startDate: halfway, values: [2, 4, 6, 8] }
  ] };
  const major = [
    { id: 'a', instanceId: 'a#1', timestamp: start.getTime(), text: 'a' },
    { id: 'b', instanceId: 'b#1', timestamp: start.getTime(), text: 'b' },
    { id: 'c', instanceId: 'c#1', timestamp: end.getTime() - 1, text: 'c' }
  ];
  let calls = 0;
  const executed = [];
  const executionStates = [];
  const events = await play(eventStream(major, function (e, state) { executed.push(e.id); executionStates.push(state); }), worldline, [0, 0, 0, 0], start, end,
    function (done, total) {
      calls++;
      assert.equal(total, 80000);
      assert.ok(done <= total);
      if (done === 500) assert.deepEqual(executed, ['a', 'b']);
    });
  assert.equal(events.length, 80000);
  assert.ok(calls > 1);
  assert.deepEqual(events.filter(function (e) { return e.type === 'major'; }).map(function (e) { return e.id; }), ['a', 'b', 'c']);
  assert.equal(executionStates.length, 3);
  assert.deepEqual(executionStates[2], events.find(function (e) { return e.id === 'c'; }).values);
  assert.equal(new Set(events.map(function (e) { return e.instanceId; })).size, 80000);
  for (let i = 0; i < events.length; i++) {
    assert.ok(events[i].timestamp >= start.getTime() && events[i].timestamp < end.getTime());
    if (i) assert.ok(events[i].timestamp >= events[i - 1].timestamp);
    assert.equal(events[i].values.length, 4);
    assert.ok(events[i].values.every(Number.isFinite));
    if (i) {
      for (let axis = 0; axis < 4; axis++) {
        assert.ok(Math.abs(events[i].delta[axis] - (events[i].values[axis] - events[i - 1].values[axis])) < 1e-12);
      }
    }
  }
  assert.deepEqual(events[0].values, [0, 0, 0, 0]);
  assert.deepEqual(events.find(function (e) { return e.timestamp === halfway.getTime(); }).values, [1, 2, 3, 4]);
  assert.ok(events[events.length - 1].values[0] > 1.99);
  assert.notEqual(events[10000].values[0], (events[10000].timestamp - start.getTime()) / (halfway.getTime() - start.getTime()));
});

test('cancellation stops work without reporting completion', async function () {
  const start = new Date(2027, 0, 1), end = new Date(2027, 0, 8);
  const worldline = { worldlineSeed: 42, timeline: [{ startDate: start, values: [1, 1, 1, 1] }] };
  let progress = 0, completed = false, executed = false;
  let cancel;
  cancel = PFS.playback.run(eventStream([{ timestamp: end.getTime() - 1 }], function () { executed = true; }), worldline, [0, 0, 0, 0], start, end, {
    onProgress: function () { progress++; cancel(); },
    onDone: function () { completed = true; },
    latent: { volatility: 0.3 }
  });
  await new Promise(function (resolve) { setTimeout(resolve, 50); });
  assert.equal(progress, 1);
  assert.equal(completed, false);
  assert.equal(executed, false);
});

test('invalid or out-of-order major events are rejected', async function () {
  const start = new Date(2027, 0, 1), end = new Date(2027, 0, 8);
  const worldline = { worldlineSeed: 42, timeline: [{ startDate: start, values: [0, 0, 0, 0] }] };
  assert.throws(function () {
    PFS.playback.run(eventStream([{ timestamp: end.getTime() }]), worldline, [0, 0, 0, 0], start, end, { latent: { volatility: 0.3 } });
  });
  await assert.rejects(play(eventStream([{ timestamp: start.getTime() + 2 }, { timestamp: start.getTime() + 1 }]), worldline, [0, 0, 0, 0], start, end));
});

test('streamed state transitions and major events are deterministic', async function () {
  const profile = PFS.profiler.analyze('29세 직장인');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 365);
  const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, 123, undefined, { initialState: profile.initialState });
  const events = await play(PFS.events.createEventStream(profile, worldline), worldline, profile.initialState, spec.startDate, spec.endDate);
  const repeated = await play(PFS.events.createEventStream(profile, worldline), worldline, profile.initialState, spec.startDate, spec.endDate);
  assert.deepEqual(events.filter(function (e) { return e.type === 'major'; }).map(function (e) { return e.instanceId; }),
    repeated.filter(function (e) { return e.type === 'major'; }).map(function (e) { return e.instanceId; }));
  for (const index of [0, 1000, 40000, 79999]) assert.deepEqual(events[index].values, repeated[index].values);
});

test('major event selection uses the state at execution time', function () {
  const profile = PFS.profiler.analyze('29세 직장인');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 365);
  let affected = false;
  for (let seed = 1; seed <= 40 && !affected; seed++) {
    const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, seed, undefined, { initialState: profile.initialState });
    const positive = PFS.events.createEventStream(profile, worldline).iterator;
    const negative = PFS.events.createEventStream(profile, worldline).iterator;
    assert.equal(positive.next().value.timestamp, negative.next().value.timestamp);
    const a = positive.next([6, 6, 6, 6]).value;
    const b = negative.next([-6, -6, -6, -6]).value;
    if (a && b && a.id !== b.id) affected = true;
  }
  assert.ok(affected, 'event selection did not respond to the current simulated state');
});

test('major event state transitions follow chronological order', function () {
  const profile = PFS.profiler.analyze('29세 직장인');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 3650);
  for (let seed = 1; seed <= 30; seed++) {
    const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, seed, undefined, { initialState: profile.initialState });
    const result = PFS.events.buildEventsForWorldline(profile, worldline);
    let stage = profile.stage;
    let previous = -Infinity;
    for (const event of result.events) {
      assert.ok(event.timestamp >= previous);
      assert.equal(event.stageBeforeEvent, stage);
      stage = event.stageAtEvent;
      previous = event.timestamp;
    }
    assert.ok(PFS.validator.validateEvents(result).ok);
  }
});

test('standalone and source HTML scripts parse and referenced scripts exist', function () {
  for (const name of ['integration-snippet.html', 'parallel_future_simulator-v4.html', 'test.html']) {
    const html = fs.readFileSync(name, 'utf8');
    for (const match of html.matchAll(/<script(?:\s+src="([^"]+)")?\s*>([\s\S]*?)<\/script>/gi)) {
      if (match[1]) assert.ok(fs.existsSync(match[1]), name + ': ' + match[1]);
      else new vm.Script(match[2], { filename: name });
    }
  }
});
