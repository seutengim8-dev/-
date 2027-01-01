'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

[
  '01-config.js', '02-rng.js', '03-josa.js', '04-profiler.js', '05-engine.js', 'university-data.js', '13-university.js',
  '06-events.js', '07-validator.js', '08-storage.js', '09-worker.js', '10-playback.js', '11-world.js', '12-world-data.js'
].forEach(function (name) { require('./' + name); });

test('offline world data keeps observed values and selects the latest matching year', function () {
  const raw = JSON.parse(fs.readFileSync('world-development-data.json', 'utf8'));
  const data = PFS.worldData.open(raw);
  assert.ok(Object.keys(data.countries).length >= 200);
  assert.ok(data.indicators.length >= 30);
  assert.ok(data.indicators.reduce((n, item) => n + Object.values(item.series).reduce((s, rows) => s + rows.length, 0), 0) > 200000);
  const inflation = data.series('KOR', 'FP.CPI.TOTL.ZG');
  const unemployment = data.series('KOR', 'SL.UEM.TOTL.ZS');
  const firstCommon = inflation.find(row => unemployment.some(other => other.year === row.year));
  const baseline = data.baseline('KOR');
  assert.equal(baseline.inflation, firstCommon.value);
  assert.equal(baseline.unemployment, unemployment.find(row => row.year === firstCommon.year).value);
  assert.equal(baseline.date, firstCommon.year + '-12-31');
  assert.match(baseline.source, /연간 자료/);
});

test('offline world data rejects invalid records and missing matching years', function () {
  const doc = {
    format: 'pfs-world-development-v1', retrievedUtc: '2027-01-01', countries: { KOR: 'Korea' },
    indicators: [
      { id: 'FP.CPI.TOTL.ZG', name: 'Inflation', description: '', provider: '', updated: '', series: { KOR: [{ year: 2024, value: 2 }] } },
      { id: 'SL.UEM.TOTL.ZS', name: 'Unemployment', description: '', provider: '', updated: '', series: { KOR: [{ year: 2023, value: 3 }] } }
    ]
  };
  assert.throws(() => PFS.worldData.open(doc).baseline('KOR'), /같은 연도/);
  doc.indicators[1].series.KOR.push({ year: 2024, value: 4 });
  assert.equal(PFS.worldData.open(doc).baseline('KOR').unemployment, 4);
  doc.indicators[0].series.KOR.push({ year: 2024, value: 10 });
  assert.throws(() => PFS.worldData.open(doc), /관측값/);
  doc.indicators[0].series.KOR.pop();
  doc.indicators[0].series.KOR[0].value = null;
  assert.throws(() => PFS.worldData.open(doc), /관측값/);
});

test('sibling age extraction distinguishes the user from a younger sibling', function () {
  for (const text of [
    '나는 연나이 17살이고 나보다 4살 어린 동생이 한 명 있다.',
    '나는 17살이다. 동생이 4살이나 적은데 동생밖에 없다.'
  ]) {
    const profile = PFS.profiler.analyze(text);
    assert.equal(profile.age, 17);
    assert.deepEqual(profile.sibling, { relation: '동생', age: 13, source: '나이 차이로 추정' });
  }
  const direct = PFS.profiler.analyze('동생은 13살이고 나는 17살이다.');
  assert.equal(direct.age, 17);
  assert.equal(direct.sibling.age, 13);
  const gap = PFS.profiler.analyze('나는 17살이고 동생이 4살이나 적다.');
  assert.equal(gap.sibling.age, 13);
  assert.equal(PFS.profiler.analyze('동생은 13살이다.').inputEvidence.ageSource, '기본 가정');
  assert.equal(PFS.profiler.analyze('성격 유형은 내향적이고 17살이다.').age, 17);
  assert.equal(PFS.profiler.analyze('나는 17살이고 형제자매가 없다.').sibling, null);
  assert.equal(PFS.profiler.analyze('나는 17살이고 동생이 두 명이다.').sibling, null);
  assert.equal(PFS.profiler.analyze('나는 17살이고 동생이 있다.').sibling, null);
  assert.equal(PFS.profiler.analyze('나는 17살이고 동생은 13살이 아니다.').sibling, null);
  assert.equal(PFS.profiler.analyze('나는 17살이고 동생이 4살 적지 않다.').sibling, null);
  assert.equal(PFS.profiler.analyze('나는 17살이다.', { sibling: { relation: '동생', age: '12' } }).sibling.age, 12);
  assert.throws(() => PFS.profiler.analyze('나는 17살이다.', { sibling: { relation: '동생', age: '' } }), /형제자매/);
});

test('education goals preserve input sources and only extract unambiguous personal goals', function () {
  const bio = '나는 서울대학교 컴퓨터공학과에 가고 싶다.';
  const inferred = PFS.profiler.analyze(bio).educationGoal;
  assert.deepEqual(inferred, {
    school: '서울대학교', major: '컴퓨터공학과',
    schoolSource: '자기소개에서 추출', majorSource: '자기소개에서 추출'
  });
  const explicit = PFS.profiler.analyze(bio, { targetUniversity: '다른대학교', targetMajor: '수학과' }).educationGoal;
  assert.equal(explicit.school, '다른대학교');
  assert.equal(explicit.major, '수학과');
  assert.equal(explicit.majorSource, '직접 입력');
  assert.equal(PFS.profiler.analyze(bio, { targetUniversity: '다른대학교' }).educationGoal.major, null);
  assert.equal(PFS.profiler.analyze('서울대학교 컴퓨터공학부 진학이 목표다.').educationGoal.major, '컴퓨터공학부');
  for (const text of [
    '친구는 서울대학교 컴퓨터공학과 진학이 목표다.',
    '서울대학교 컴퓨터공학과에 가고 싶지 않다.',
    '서울대학교 컴퓨터공학과 재학생이다.',
    '서울대학교 컴퓨터공학과와 연세대학교 수학과 진학이 목표다.'
  ]) assert.equal(PFS.profiler.analyze(text).educationGoal, null);
  assert.throws(() => PFS.profiler.analyze('', { targetUniversity: 'x'.repeat(101) }), /100자/);
});

test('admission details are reproducible, sourced, and consistent through major changes and graduation', function () {
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 3650);
  function run(seed, options) {
    const profile = PFS.profiler.analyze('', Object.assign({ age: 17, stage: 'teen' }, options));
    const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, seed, undefined, { initialState: profile.initialState });
    return PFS.events.buildEventsForWorldline(profile, worldline, {});
  }
  const options = { targetUniversity: '서울대학교', targetMajor: '컴퓨터공학부' };
  const first = run(1, options);
  const admission = first.events.find(event => event.id === 'tn_univ_pass');
  const transfer = first.events.find(event => event.id === 'st_major_change');
  const graduation = first.events.find(event => event.id === 'st_graduate');
  assert.ok(admission && transfer && graduation);
  assert.equal(admission.education.admissionType, '수시 최종 합격');
  assert.equal(admission.education.school, options.targetUniversity);
  assert.equal(admission.education.major, options.targetMajor);
  assert.equal(admission.education.schoolSource, '직접 입력');
  assert.equal(admission.education.evidence.matched, true);
  assert.equal(admission.education.evidence.year, PFS.universityCatalog.year);
  assert.match(admission.education.evidence.referenceDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(admission.text, /현재 개설·전형 및 실제 합격은 확인하지 않았다/);
  assert.notEqual(transfer.education.major, admission.education.major);
  assert.equal(transfer.education.school, admission.education.school);
  assert.equal(transfer.education.evidence.matched, true);
  assert.ok(PFS.universityCatalog.rows.some(row => row[0] === options.targetUniversity && row[1] === transfer.education.major));
  assert.equal(graduation.education.major, transfer.education.major);
  assert.equal(first.finalState.education.status, '졸업');
  assert.deepEqual(run(1, options), first);
  const named = run(1, { targetUniversity: '친구연인대학교', targetMajor: '수학과' });
  assert.deepEqual(named.events.map(event => event.id), first.events.map(event => event.id));
  assert.deepEqual(named.events.find(event => event.id === 'tn_univ_pass').people, []);

  const regular = run(2, options).events.find(event => event.id === 'tn_univ_enter_check');
  assert.ok(regular);
  assert.equal(regular.education.admissionType, '정시 추가 합격');
  assert.equal(regular.education.major, options.targetMajor);

  const changedGoal = run(4, options);
  const changedAdmission = changedGoal.events.find(event => event.id === 'tn_univ_pass');
  assert.ok(changedGoal.events.some(event => event.id === 'tn_track_change'));
  assert.equal(changedAdmission.education.majorSource, '공공데이터 기반 선택');
  assert.equal(changedAdmission.education.evidence.matched, true);
  assert.notEqual(changedAdmission.education.major, options.targetMajor);

  for (const partial of [{}, { targetUniversity: '서울대학교' }, { targetMajor: '컴퓨터공학부' }]) {
    const event = run(1, partial).events.find(e => e.id === 'tn_univ_pass');
    assert.ok(event);
    assert.equal(event.education.schoolSource, partial.targetUniversity ? '직접 입력' : '공공데이터 기반 선택');
    assert.equal(event.education.majorSource, partial.targetMajor ? '직접 입력' : '공공데이터 기반 선택');
    assert.equal(event.education.evidence.matched, true);
    assert.ok(PFS.universityCatalog.rows.some(row => row[0] === event.education.school && row[1] === event.education.major));
  }
  const unknown = run(1, { targetUniversity: '확인불가대학교' }).events.find(e => e.id === 'tn_univ_pass');
  assert.equal(unknown.education.school, '확인불가대학교');
  assert.equal(unknown.education.major, '미확인');
  assert.equal(unknown.education.evidence.matched, false);
  assert.equal(run(1, { targetUniversity: '확인불가대학교' }).events.find(e => e.id === 'st_major_change').education.major, '미확인');
  const unknownMajor = run(1, { targetMajor: '없는학과' }).events.find(e => e.id === 'tn_univ_pass');
  assert.equal(unknownMajor.education.school, '미확인');
  assert.equal(unknownMajor.education.major, '없는학과');
  const unknownPair = run(1, { targetUniversity: '서울대학교', targetMajor: '없는학과' }).events.find(e => e.id === 'tn_univ_pass');
  assert.equal(unknownPair.education.major, '없는학과');
  assert.equal(unknownPair.education.evidence.matched, false);
  assert.match(unknownPair.education.selection, /확인하지 못함/);
  const noAdmission = run(1, { age: 29, stage: 'worker' });
  assert.equal(noAdmission.finalState.education, null);
  assert.ok(noAdmission.events.every(event => event.education === null));
});

test('sibling marriage requires a known adult sibling in playback and cohort', function () {
  require('./family.pack.js');
  const entry = PFS.events.exportPackJSON('family').events.find(event => event.id === 'fam_sibling_event');
  assert.equal(entry.requiresAdultSibling, true);
  PFS.events.unregisterPool('family');
  PFS.events.registerPool('family_test', [Object.assign({}, entry, { annualProb: 1, allowedMonths: null })]);
  try {
    const start = new Date(2027, 0, 1);
    const minor = PFS.profiler.analyze('나는 연나이 17살이고 나보다 4살 어린 동생이 한 명 있다.');
    const unknown = PFS.profiler.analyze('나는 17살이고 형제가 없다.');
    const options = { enabledPacks: ['family_test'], cohortRuns: 500, topN: 30 };
    function run(profile, days) {
      const spec = PFS.engine.computeHorizonSpec(start, days);
      const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, 34, undefined, { initialState: profile.initialState });
      return {
        events: PFS.events.buildEventsForWorldline(profile, worldline, options).events.filter(event => event.id === 'fam_sibling_event'),
        cohort: PFS.events.estimateEventProbabilities(profile, spec, 34, options).items.filter(event => event.id === 'fam_sibling_event')
      };
    }
    for (const profile of [minor, unknown]) {
      const result = run(profile, 5 * 365);
      assert.equal(result.events.length, 0);
      assert.equal(result.cohort.length, 0);
    }
    const older = run(minor, 10 * 365);
    assert.equal(older.events.length, 1);
    assert.ok(new Date(older.events[0].timestamp).getFullYear() >= 2034);
    assert.equal(older.cohort.length, 1);
    const adult = PFS.profiler.analyze('나는 17살이다.', { sibling: { relation: '오빠', age: '22' } });
    assert.equal(run(adult, 365).events.length, 1);
    assert.equal(run(adult, 365).cohort.length, 1);
  } finally {
    PFS.events.unregisterPool('family_test');
    PFS.events.unregisterPool('family');
  }
});

test('event validation does not mistake ordinary Korean words for duplicate particles', function () {
  const rows = ['의견 차이가 생겼다.', '실무 가이드를 정리했다.'].map((text, index) => ({
    id: 'lint_' + index, instanceId: 'lint_' + index, timestamp: Date.UTC(2027, 0, index + 1),
    date: '2027년 1월 ' + (index + 1) + '일', text: text, axis: 'relation', tone: 'neu', ageAtEvent: 30
  }));
  assert.equal(PFS.validator.validateEvents({ events: rows }).ok, true);
  rows[0].text = '물건을를 옮겼다.';
  assert.ok(PFS.validator.validateEvents({ events: rows }).errors.some(error => error.includes('조사 오류')));
});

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
  const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, 10, undefined, { initialState: profile.initialState });
  function collect(values) {
    const iterator = PFS.events.createEventStream(profile, worldline).iterator;
    const result = [];
    for (let next = iterator.next(); !next.done; next = iterator.next()) {
      const event = iterator.next(values).value;
      if (event) result.push(event.id);
    }
    return result;
  }
  assert.notDeepEqual(collect([6, 6, 6, 6]), collect([-6, -6, -6, -6]));
});

test('negation stays within the relevant phrase and cash shortage lowers financial state', function () {
  const plain = PFS.profiler.analyze('');
  for (const text of ['빚이 많다. 돈이 없다', '빚이 많고 돈이 없다']) {
    const profile = PFS.profiler.analyze(text);
    assert.equal(profile.initialFlags.hasDebt, true);
    assert.ok(profile.latent.slack < plain.latent.slack);
    assert.ok(profile.initialState[1] < plain.initialState[1]);
  }
  const noDebt = PFS.profiler.analyze('빚이 없다. 돈이 많다');
  assert.equal(noDebt.initialFlags.hasDebt, false);
  assert.ok(noDebt.latent.slack > plain.latent.slack);
  assert.ok(PFS.profiler.analyze('돈이 없다').initialState[1] < 0);
  assert.equal(PFS.profiler.analyze('돈이 부족하지 않다').initialState[1], 0);
  assert.ok(PFS.profiler.analyze('운동하지 않는다').latent.momentum < plain.latent.momentum);
  assert.ok(PFS.profiler.analyze('운동하지 않는다. 운동한다').latent.momentum > PFS.profiler.analyze('운동하지 않는다').latent.momentum);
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

test('one million worldlines run for the requested horizon', async function () {
  const profile = PFS.profiler.analyze('29세 직장인');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 30);
  let lastProgress = 0;
  const result = await new Promise(function (resolve) {
    PFS.worker.runSimulation(profile.latent, spec,
      { totalRuns: 1000000, masterSeed: 12345, initialState: profile.initialState },
      function (done, total) { lastProgress = done; assert.equal(total, 1000000); },
      resolve);
  });
  assert.equal(lastProgress, 1000000);
  assert.equal(result.rank.totalRuns, 1000000);
  assert.equal(result.worldline.timeline.length, spec.periods.length);
});

test('prediction scoring waits for the horizon and rejects unverified negative outcomes', function () {
  const original = globalThis.localStorage;
  const data = new Map();
  globalThis.localStorage = {
    setItem: function (key, value) { data.set(key, String(value)); },
    getItem: function (key) { return data.has(key) ? data.get(key) : null; },
    removeItem: function (key) { data.delete(key); }
  };
  try {
    const now = Date.now();
    const future = new Date(now + 60000).toISOString();
    const past = new Date(now - 60000).toISOString();
    const rows = [{ id: 'event_1', label: '사건', axis: 'work', probability: 0.38 }];
    assert.equal(PFS.storage.savePredictionSet('future', future, rows), true);
    assert.equal(PFS.storage.savePredictionSet('future', future, rows), false);
    assert.equal(PFS.storage.resolvePrediction('future', 'event_1', false), false);
    assert.equal(PFS.storage.resolvePrediction('future', 'event_1', true), true);
    assert.deepEqual(PFS.storage.flattenResolvedPredictions(), []);
    assert.equal(PFS.storage.resolvePrediction('future', 'event_1', null), true);
    assert.equal(PFS.storage.loadPredictions()[0].items[0].occurred, null);
    assert.equal(PFS.storage.savePredictionSet('past', past, rows), true);
    assert.equal(PFS.storage.resolvePrediction('past', 'event_1', false), true);
    assert.deepEqual(PFS.storage.flattenResolvedPredictions(), [{ predictedProb: 0.38, occurred: false }]);
    assert.equal(PFS.storage.resolvePrediction('past', 'event_1', 'false'), false);

    const legacy = [
      { runId: 'legacy', endDateIso: '2020-01-01', items: [{ eventId: 'old', predictedProb: 0.4, occurred: false }] },
      { runId: 'past', endDateIso: past, items: [{ eventId: 'event_1', predictedProb: 0.38, occurred: true }] }
    ];
    const current = PFS.storage.loadPredictions();
    globalThis.localStorage.setItem(PFS.storage.PRED_KEY, JSON.stringify(current.concat(legacy)));
    assert.deepEqual(PFS.storage.flattenResolvedPredictions(), [{ predictedProb: 0.38, occurred: false }]);
    assert.equal(PFS.storage.resolvePrediction('legacy', 'old', false), true);
    assert.equal(PFS.storage.flattenResolvedPredictions().length, 2);
    assert.equal(PFS.validator.computeBrierScore([
      { predictedProb: null, occurred: false }, { predictedProb: '', occurred: true },
      { predictedProb: 0.38, occurred: false }
    ]).count, 1);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test('core event settings retain configured probabilities and allowed months', function () {
  const catalog = PFS.events.getCatalogSnapshot();
  for (const [id, probability, months] of [
    ['wk_salary_jump', 0.38, [1, 2, 3, 4]],
    ['wk_promo_lead', 0.07, [1, 2, 3, 7]],
    ['st_scholar', 0.24, [3, 9]],
    ['fn_house_lottery', 0.008, null]
  ]) {
    const event = catalog.find(function (item) { return item.id === id; });
    assert.equal(event.annualProb, probability);
    assert.deepEqual(event.allowedMonths, months);
  }
  const profile = PFS.profiler.analyze('29세 직장인');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 3650);
  let salaryCount = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, seed, undefined, { initialState: profile.initialState });
    for (const event of PFS.events.buildEventsForWorldline(profile, worldline).events) {
      const setting = catalog.find(function (item) { return item.id === event.id; });
      assert.equal(event.annualProb, setting.annualProb);
      if (setting.allowedMonths) assert.ok(setting.allowedMonths.includes(new Date(event.timestamp).getMonth() + 1), event.id);
      if (event.id === 'wk_salary_jump') salaryCount++;
    }
  }
  assert.ok(salaryCount > 0);
});

test('annual event probability applies across eligible months in playback and cohort', function () {
  const start = new Date(2027, 0, 1), end = new Date(2027, 11, 31);
  assert.ok(Math.abs(PFS.events.annualExposure(start, end, [1, 2, 3, 4]) - 1) < 1e-12);
  assert.equal(PFS.events.annualExposure(new Date(2027, 6, 1), end, [1, 2, 3, 4]), 0);
  assert.ok(Math.abs(PFS.events.annualExposure(new Date(2028, 0, 1), new Date(2028, 11, 31), [2]) - 1) < 1e-12);
  PFS.events.registerPool('probability_test', [{
    id: 'probability_test_event', axis: 'relation', tone: 'neu', text: '확률 테스트 사건',
    annualProb: 0.38, allowedMonths: [1, 2, 3, 4], once: true
  }]);
  try {
    const profile = PFS.profiler.analyze('29세 직장인');
    let hits = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const worldline = { worldlineSeed: seed, timeline: [{
        index: 0, resolution: 'year', startDate: start, endDate: end, values: [0, 0, 0, 0],
        dominantAxisIndex: 0, tone: 'neu', macroId: 'normal', macroLabel: '보합'
      }] };
      const event = PFS.events.buildEventsForWorldline(profile, worldline).events.find(function (item) { return item.id === 'probability_test_event'; });
      if (event) {
        hits++;
        assert.ok([1, 2, 3, 4].includes(new Date(event.timestamp).getMonth() + 1));
      }
    }
    assert.ok(hits >= 690 && hits <= 830, 'playback hits=' + hits);
    const spec = PFS.engine.computeHorizonSpec(start, 365);
    let monthlyHits = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const worldline = { worldlineSeed: seed, timeline: spec.periods.map(function (period) {
        return Object.assign({}, period, { values: [0, 0, 0, 0], dominantAxisIndex: 0, tone: 'neu', macroId: 'normal', macroLabel: '보합' });
      }) };
      if (PFS.events.buildEventsForWorldline(profile, worldline).events.some(function (event) { return event.id === 'probability_test_event'; })) monthlyHits++;
    }
    assert.ok(monthlyHits >= 150 && monthlyHits <= 230, 'monthly playback hits=' + monthlyHits);
    const cohort = PFS.events.estimateEventProbabilities(profile, spec, 22, { cohortRuns: 5000, topN: 30 });
    const row = cohort.items.find(function (item) { return item.id === 'probability_test_event'; });
    assert.equal(row.annualProbPct, 38);
    assert.ok(row.probabilityPct >= 35 && row.probabilityPct <= 41, 'cohort=' + row.probabilityPct);
    const outside = PFS.engine.computeHorizonSpec(new Date(2027, 6, 1), 90);
    const noHits = PFS.events.estimateEventProbabilities(profile, outside, 22, { cohortRuns: 500, topN: 30 });
    assert.ok(!noHits.items.some(function (item) { return item.id === 'probability_test_event'; }));
  } finally {
    PFS.events.unregisterPool('probability_test');
  }
});

test('distinct guaranteed events with identical text are not discarded', function () {
  const entries = [1, 2].map(function (n) {
    return { id: 'same_text_' + n, axis: 'relation', tone: 'neu', text: '같은 사건 설명',
      annualProb: 1, allowedMonths: [3], once: true };
  });
  PFS.events.registerPool('same_text_test', entries);
  try {
    const profile = PFS.profiler.analyze('29세 직장인');
    const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 365);
    const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, 23, undefined, { initialState: profile.initialState });
    const result = PFS.events.buildEventsForWorldline(profile, worldline);
    const events = result.events.filter(function (e) { return e.id.startsWith('same_text_'); });
    assert.equal(events.length, 2);
    assert.ok(events.every(function (e) { return new Date(e.timestamp).getMonth() === 2; }));
    assert.notEqual(events[0].text, events[1].text);
    assert.ok(PFS.validator.validateEvents(result).ok);
  } finally {
    PFS.events.unregisterPool('same_text_test');
  }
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
  let seed = 1, events;
  for (; seed <= 300; seed++) {
    events = generate(seed);
    if (events.some(function (e) { return e.id === 'rl_dating_start'; }) &&
        events.some(function (e) { return e.id === 'rl_marriage'; })) break;
  }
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
  assert.deepEqual(events, generate(seed));
  let friend, breakupEvents;
  for (let i = 1; i <= 300 && (!friend || !breakupEvents); i++) {
    const candidate = generate(i);
    if (!friend) friend = candidate.find(function (e) { return e.id === 'rl_money_conflict'; });
    if (!breakupEvents && candidate.some(function (e) { return e.id === 'rl_dating_start'; }) &&
        candidate.some(function (e) { return e.id === 'rl_breakup'; })) breakupEvents = candidate;
  }
  assert.ok(friend && breakupEvents);
  assert.equal(friend.people[0].role, '친구');
  assert.ok(friend.people[0].name && friend.people[0].traits && friend.people[0].interest);
  assert.ok(events.some(function (e) { return e.people.length === 0; }));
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
  assert.equal(a.snapshot().neighborhood, null);
});

test('neighborhood comes from explicit input or unambiguous residence text, not the statistical baseline', function () {
  const analyze = PFS.profiler.analyze;
  assert.deepEqual(analyze('17살이고 연남동에 살고 있다.').neighborhood, { name: '연남동', source: '자기소개에서 추출' });
  assert.deepEqual(analyze('동네는 연남동이다.').neighborhood, { name: '연남동', source: '자기소개에서 추출' });
  assert.equal(analyze('연남동에 살고 있지 않다.').neighborhood, null);
  assert.equal(analyze('연남동에 살고 싶다.').neighborhood, null);
  assert.equal(analyze('친구가 연남동에 살고 있다.').neighborhood, null);
  assert.equal(analyze('연남동에 살고 있다. 망원동에 살고 있다.').neighborhood, null);
  assert.equal(analyze('연남동에 가끔 놀러 간다.').neighborhood, null);
  assert.deepEqual(analyze('연남동에 살고 있다.', { neighborhood: '망원동' }).neighborhood,
    { name: '망원동', source: '직접 입력' });
  assert.throws(() => analyze('17살', { neighborhood: 'x'.repeat(101) }), /동네/);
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
    assert.ok(updates.every(function (u) { return u.participants[0] === 'self' && u.text.includes('나는 '); }));
    assert.equal(world.snapshot().self.memoryCount, 22);
    assert.ok(world.snapshot().people.every(function (p) { return p.mood >= 0 && p.mood <= 100; }));
    return { updates: updates, snapshot: world.snapshot() };
  }
  assert.deepEqual(run(), run());
});

test('personal interactions use the named neighborhood as well as other locations', function () {
  const start = new Date(2027, 0, 1);
  const place = { name: '연남동', source: '직접 입력' };
  function run() {
    const world = PFS.world.create(7, start, undefined, place);
    const before = world.weightForEvent({ axis: 'relation', tone: 'pos' });
    const updates = world.advance(start.getTime() + 720 * 86400000);
    const snapshot = world.snapshot();
    assert.deepEqual(snapshot.neighborhood, place);
    assert.equal(snapshot.self.memoryCount, updates.length);
    assert.equal(snapshot.self.memories.length, 6);
    assert.ok(updates.some(update => update.location.kind === 'local' && update.text.includes('연남동')));
    assert.ok(updates.some(update => update.location.kind !== 'local' && !update.text.includes('연남동')));
    assert.ok(updates.every(update => update.participants[0] === 'self'));
    assert.notEqual(world.weightForEvent({ axis: 'relation', tone: 'pos' }), before);
    assert.ok(snapshot.people.every(person => person.role !== '이웃'));
    return { updates, snapshot };
  }
  assert.deepEqual(run(), run());
  assert.throws(() => PFS.world.create(7, start, undefined, { name: '', source: '직접 입력' }), /동네/);
});

test('major event selection incorporates the current world weights', function () {
  const profile = PFS.profiler.analyze('29세 직장인');
  const spec = PFS.engine.computeHorizonSpec(new Date(2027, 0, 1), 365);
  const worldline = PFS.engine.reintegrateWorldline(profile.latent, spec, 1, undefined, { initialState: profile.initialState });
  function collect(tone) {
    const iterator = PFS.events.createEventStream(profile, worldline).iterator;
    const values = [0, 0, 0, 0], events = [];
    values.world = { weightForEvent: function (event) { return event.tone === tone ? 1000 : 0.001; } };
    for (let next = iterator.next(); !next.done; next = iterator.next()) {
      const event = iterator.next(values).value;
      if (event) events.push(event);
    }
    return events;
  }
  const positive = collect('pos'), negative = collect('neg');
  assert.ok(positive.some(function (event) { return event.tone === 'pos'; }));
  assert.ok(negative.some(function (event) { return event.tone === 'neg'; }));
  assert.notDeepEqual(positive.map(function (event) { return event.id; }), negative.map(function (event) { return event.id; }));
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
