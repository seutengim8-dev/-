'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

[
  '01-config.js', '02-rng.js', '03-josa.js', '04-profiler.js', '05-engine.js',
  '06-events.js', '07-validator.js', '08-storage.js', '09-worker.js', '10-playback.js', '11-world.js'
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

test('profile evidence distinguishes input from fallback assumptions', function () {
  const missing = PFS.profiler.analyze('');
  assert.equal(missing.inputEvidence.ageSource, '기본 가정');
  assert.equal(missing.inputEvidence.stageSource, '나이 기반 가정');
  assert.equal(missing.metrics.savingsMonths, null);
  const fromText = PFS.profiler.analyze('29세 개발자');
  assert.equal(fromText.inputEvidence.ageSource, '자기소개에서 추출');
  assert.equal(fromText.inputEvidence.stageSource, '자기소개 키워드로 추정');
  const override = PFS.profiler.analyze('29세 개발자', { age: 31, stage: 'student' });
  assert.equal(override.inputEvidence.ageSource, '직접 입력');
  assert.equal(override.inputEvidence.stageSource, '직접 선택');
  const underage = PFS.profiler.analyze('16세 개발자');
  assert.equal(underage.inputEvidence.stageSource, '나이 기반 가정');
});

test('cohort explains simulation counts and sample uncertainty without changing model results', function () {
  const profile = PFS.profiler.analyze('29세 개발자');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 365);
  const cohort = PFS.events.estimateEventProbabilities(profile, spec, 123, { cohortRuns: 500, topN: 12 });
  assert.equal(cohort.axisHighlights.length, 4);
  for (const item of cohort.items) {
    assert.ok(item.hitCount > 0 && item.hitCount <= cohort.cohortRuns);
    assert.equal(item.probabilityPct, Number((100 * item.hitCount / cohort.cohortRuns).toFixed(1)));
    assert.ok(item.simulationIntervalPct[0] <= item.probabilityPct);
    assert.ok(item.simulationIntervalPct[1] >= item.probabilityPct);
    assert.ok(item.simulationIntervalPct[0] >= 0 && item.simulationIntervalPct[1] <= 100);
  }
  for (const highlight of cohort.axisHighlights) {
    if (highlight.item) assert.equal(highlight.item.axis, highlight.axis);
  }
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

test('relationship characters have stable fictional profiles and reproducible identities', function () {
  const profile = PFS.profiler.analyze('29세 직장인');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 3650);
  function generate(seed) {
    const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, seed, undefined, { initialState: profile.initialState });
    return PFS.events.buildEventsForWorldline(profile, worldline).events;
  }
  const events = generate(2);
  const dating = events.find(function (e) { return e.id === 'rl_dating_start'; });
  const marriage = events.find(function (e) { return e.id === 'rl_marriage'; });
  assert.ok(dating && marriage);
  assert.equal(dating.people[0].role, '연인');
  assert.equal(marriage.people[0].role, '배우자');
  for (const key of ['id', 'name', 'traits', 'interest']) {
    assert.ok(dating.people[0][key]);
    assert.equal(dating.people[0][key], marriage.people[0][key]);
  }
  assert.ok(dating.line.includes(dating.people[0].name));
  assert.deepEqual(events, generate(2));
  const friend = generate(1).find(function (e) { return e.id === 'rl_money_conflict'; });
  assert.equal(friend.people[0].role, '친구');
  assert.ok(friend.people[0].name && friend.people[0].traits && friend.people[0].interest);
  assert.ok(events.some(function (e) { return e.people.length === 0; }));
  const breakupEvents = generate(6);
  const beginning = breakupEvents.find(function (e) { return e.id === 'rl_dating_start'; });
  const breakup = breakupEvents.find(function (e) { return e.id === 'rl_breakup'; });
  assert.ok(beginning && breakup);
  assert.equal(beginning.people[0].id, breakup.people[0].id);
});

test('a new relationship after a breakup receives a different fictional partner', function () {
  const entries = [];
  for (let i = 0; i < 60; i++) {
    entries.push({ id: 'person_start_' + i, axis: 'relation', tone: 'pos', text: '지인의 소개로 새로운 교제를 시작했다 ' + i,
      annualProb: 1, forbids: { inRelationship: true, isMarried: true }, effects: { inRelationship: true } });
    entries.push({ id: 'person_end_' + i, axis: 'relation', tone: 'neg', text: '교제하던 연인과 결별했다 ' + i,
      annualProb: 1, requires: { inRelationship: true }, forbids: { isMarried: true }, effects: { inRelationship: false } });
  }
  PFS.events.registerPool('person_test', entries);
  try {
    const profile = PFS.profiler.analyze('29세 직장인');
    const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 3650);
    const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, 1, undefined, { initialState: profile.initialState });
    const events = PFS.events.buildEventsForWorldline(profile, worldline).events.filter(function (e) { return e.id.startsWith('person_'); });
    assert.ok(events.length >= 4);
    assert.ok(events[0].id.startsWith('person_start_'));
    assert.ok(events[1].id.startsWith('person_end_'));
    assert.ok(events[2].id.startsWith('person_start_'));
    assert.equal(events[0].people[0].id, events[1].people[0].id);
    assert.notEqual(events[1].people[0].id, events[2].people[0].id);
    assert.notEqual(events[1].people[0].name, events[2].people[0].name);
  } finally {
    PFS.events.unregisterPool('person_test');
  }
});

test('world baseline validates source and affects modeled economy without claiming verified data', function () {
  const baseline = { mode: 'user', city: '서울', inflation: 2, unemployment: 3, date: '2026-12-01', source: '통계 출처' };
  assert.throws(function () { PFS.world.validateBaseline(Object.assign({}, baseline, { date: '2026-02-30' })); });
  assert.throws(function () { PFS.world.validateBaseline(Object.assign({}, baseline, { source: '' })); });
  assert.throws(function () { PFS.world.validateBaseline(Object.assign({}, baseline, { unemployment: 101 })); });
  const start = new Date(2027, 0, 1);
  const a = PFS.world.create(1, start, baseline);
  const b = PFS.world.create(1, start, Object.assign({}, baseline, { unemployment: 20 }));
  assert.ok(a.snapshot().city.economy > b.snapshot().city.economy);
  assert.ok(a.weightForEvent({ axis: 'finance', tone: 'pos' }) > b.weightForEvent({ axis: 'finance', tone: 'pos' }));
  assert.equal(a.snapshot().baseline.source, baseline.source);
});

test('world interactions and character memories influence later events reproducibly', function () {
  const start = new Date(2027, 0, 1);
  function run() {
    const world = PFS.world.create(7, start);
    const person = { id: 'person-1', name: '가상 인물', role: '친구' };
    const positive = { timestamp: start.getTime(), axis: 'relation', tone: 'pos', text: '서로 도왔다', people: [person] };
    const before = world.weightForEvent(positive);
    for (let i = 0; i < 10; i++) world.observeEvent(positive);
    const after = world.weightForEvent(positive);
    assert.ok(after > before);
    const personState = world.snapshot().people.find(function (p) { return p.id === person.id; });
    assert.equal(personState.memoryCount, 10);
    assert.equal(personState.memories.length, 6);
    const updates = world.advance(start.getTime() + 360 * 86400000);
    assert.equal(updates.length, 12);
    assert.ok(updates.some(function (u) { return u.surprise; }));
    assert.ok(updates.every(function (u) { return u.participants.length === 2; }));
    assert.ok(world.snapshot().people.every(function (p) { return p.mood >= 0 && p.mood <= 100; }));
    return { updates: updates, snapshot: world.snapshot() };
  }
  assert.deepEqual(run(), run());
});

test('major event selection incorporates the current world weights', function () {
  const profile = PFS.profiler.analyze('29세 직장인');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 365);
  let changed = false;
  for (let seed = 1; seed <= 40 && !changed; seed++) {
    const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, seed, undefined, { initialState: profile.initialState });
    const positive = PFS.events.createEventStream(profile, worldline).iterator;
    const negative = PFS.events.createEventStream(profile, worldline).iterator;
    positive.next();
    negative.next();
    const a = [0, 0, 0, 0], b = [0, 0, 0, 0];
    a.world = { weightForEvent: function (event) { return event.tone === 'pos' ? 1000 : 0.001; } };
    b.world = { weightForEvent: function (event) { return event.tone === 'neg' ? 1000 : 0.001; } };
    const first = positive.next(a).value, second = negative.next(b).value;
    if (first && second && first.tone === 'pos' && second.tone === 'neg') changed = true;
  }
  assert.ok(changed, 'world weights did not affect event selection');
});

test('world changes execute chronologically inside the 80,000-event playback', async function () {
  const start = new Date(2027, 0, 1), end = new Date(2028, 0, 1);
  const worldline = { worldlineSeed: 42, timeline: [{ startDate: start, values: [0, 0, 0, 0] }] };
  const major = [{ timestamp: start.getTime() + 120 * 86400000, id: 'friend', axis: 'relation', tone: 'pos', text: '친구를 만났다',
    people: [{ id: 'person-1', name: '친구', role: '친구' }] }];
  const world = PFS.world.create(42, start);
  const events = await new Promise(function (resolve, reject) {
    PFS.playback.run(eventStream(major), worldline, [0, 0, 0, 0], start, end,
      { latent: { volatility: 0.3 }, world: world, onDone: resolve, onError: reject });
  });
  assert.equal(events.length, 80000);
  const changes = events.flatMap(function (event) {
    return (event.worldUpdates || []).map(function (update) {
      assert.ok(update.timestamp <= event.timestamp);
      return update;
    });
  });
  assert.equal(changes.length, 12);
  assert.ok(changes.every(function (update, i) { return !i || update.timestamp > changes[i - 1].timestamp; }));
  assert.equal(events.find(function (event) { return event.id === 'friend'; }).worldContext.people[0].memoryCount, 1);
  assert.ok(world.snapshot().people.find(function (p) { return p.id === 'person-1'; }).memoryCount >= 1);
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
