(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  var MONTH = 30 * 86400000;

  function clamp(value) { return Math.max(0, Math.min(100, value)); }

  function validateBaseline(input) {
    if (!input || input.mode === 'fictional') return { mode: 'fictional' };
    var city = String(input.city || '').trim();
    var source = String(input.source || '').trim();
    var date = String(input.date || '').trim();
    var inflation = input.inflation;
    var unemployment = input.unemployment;
    var parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
    if (!city || city.length > 100 || !source || source.length > 500 || !parsedDate ||
        !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date ||
        typeof inflation !== 'number' || !Number.isFinite(inflation) || inflation < -20 || inflation > 100 ||
        typeof unemployment !== 'number' || !Number.isFinite(unemployment) || unemployment < 0 || unemployment > 100) {
      throw new Error('도시, 출처, 유효한 기준일, 물가상승률(-20~100%)과 실업률(0~100%)을 모두 입력하세요.');
    }
    return { mode: 'user', city: city, source: source, date: date, inflation: inflation, unemployment: unemployment };
  }

  function create(seed, startDate, baseline) {
    var input = validateBaseline(baseline);
    var start = startDate instanceof Date ? startDate.getTime() : Number(startDate);
    if (!Number.isFinite(start) || !Number.isFinite(seed)) throw new Error('유효하지 않은 세계 초기 설정입니다.');
    var rng = PFS.rng.mulberry32(PFS.rng.mixSeed(seed, 0x31a71c25));
    var city = {
      economy: input.mode === 'user' ? clamp(65 - input.unemployment * 2 - Math.abs(input.inflation - 2) * 1.5) : 50,
      society: 50,
      services: 50
    };
    var people = {};
    var order = [];
    var nextTick = start + MONTH;

    function addPerson(person) {
      if (!people[person.id]) {
        people[person.id] = {
          id: person.id, name: person.name, role: person.role,
          traits: person.traits || '', interest: person.interest || '',
          mood: 45 + Math.floor(rng() * 11), resources: 45 + Math.floor(rng() * 11),
          trust: 45 + Math.floor(rng() * 11), memoryCount: 0, memories: []
        };
        order.push(person.id);
      }
      people[person.id].role = person.role;
      return people[person.id];
    }

    function remember(person, timestamp, text, effect) {
      person.memoryCount++;
      person.memories.push({ timestamp: timestamp, text: text, effect: effect });
      if (person.memories.length > 6) person.memories.shift();
    }

    addPerson({ id: 'resident-1', name: '가상 주민 민서', role: '이웃', traits: '이웃과 교류한다', interest: '지역 모임' });
    addPerson({ id: 'resident-2', name: '가상 주민 하준', role: '상점 운영자', traits: '지역 상점을 운영한다', interest: '지역 경제' });

    function snapshot() {
      return {
        baseline: Object.assign({}, input),
        city: { economy: city.economy, society: city.society, services: city.services },
        people: order.map(function (id) {
          var p = people[id];
          return {
            id: p.id, name: p.name, role: p.role, traits: p.traits, interest: p.interest,
            mood: p.mood, resources: p.resources, trust: p.trust,
            memoryCount: p.memoryCount, memories: p.memories.map(function (m) { return Object.assign({}, m); })
          };
        })
      };
    }

    function advance(timestamp) {
      var updates = [];
      while (nextTick <= timestamp) {
        var a = people[order[Math.floor(rng() * order.length)]];
        var otherIds = order.filter(function (id) { return id !== a.id; });
        var b = people[otherIds[Math.floor(rng() * otherIds.length)]];
        var surprise = rng() < 0.25;
        var helpful = surprise ? rng() < 0.5 : rng() < clamp((a.trust + a.mood + city.society) / 3) / 100;
        var amount = surprise ? 7 : 2;
        var change = helpful ? amount : -amount;
        a.mood = clamp(a.mood + change * 0.5);
        b.mood = clamp(b.mood + change);
        a.trust = clamp(a.trust + change * 0.5);
        b.trust = clamp(b.trust + change);
        a.resources = clamp(a.resources + (city.economy - 50) * 0.03 + change * 0.2);
        b.resources = clamp(b.resources + (city.economy - 50) * 0.02 + change * 0.2);
        city.economy = clamp(city.economy + (a.resources - 50) * 0.03 + change * 0.15);
        city.society = clamp(city.society + change * 0.3 + (b.trust - 50) * 0.02);
        city.services = clamp(city.services + (city.economy - 50) * 0.03 + (city.society - 50) * 0.02);
        var text = a.name + '와(과) ' + b.name + (helpful ? '이(가) 서로 도움을 주고받았다.' : ' 사이에 갈등이 생겼다.');
        if (surprise) text = '예상 밖의 일: ' + text;
        remember(a, nextTick, text, change * 0.5);
        remember(b, nextTick, text, change);
        updates.push({ timestamp: nextTick, text: text, surprise: surprise, participants: [a.id, b.id],
          city: { economy: city.economy, society: city.society, services: city.services } });
        nextTick += MONTH;
      }
      return updates;
    }

    function weightForEvent(event) {
      var signal = event.axis === 'finance' || event.axis === 'work' ? city.economy - 50 :
        (event.axis === 'relation' ? city.society - 50 : city.services - 50);
      if (event.axis === 'relation') {
        var relations = order.filter(function (id) { return id.indexOf('person-') === 0; });
        if (relations.length) signal += relations.reduce(function (sum, id) { return sum + people[id].trust - 50; }, 0) / relations.length;
      }
      var direction = event.tone === 'pos' ? 1 : (event.tone === 'neg' ? -1 : 0);
      return Math.max(0.5, Math.min(1.5, 1 + direction * signal / 200));
    }

    function observeEvent(event) {
      var change = event.tone === 'pos' ? 4 : (event.tone === 'neg' ? -4 : 0);
      var affected = (event.people || []).map(function (item) {
        var p = addPerson(item);
        p.trust = clamp(p.trust + change);
        p.mood = clamp(p.mood + change * 0.5);
        remember(p, event.timestamp, event.text, change);
        return { id: p.id, name: p.name, trust: p.trust, mood: p.mood, memoryCount: p.memoryCount };
      });
      if (event.axis === 'finance' || event.axis === 'work') city.economy = clamp(city.economy + change * 0.25);
      if (event.axis === 'relation') city.society = clamp(city.society + change * 0.25);
      if (event.axis === 'health') city.services = clamp(city.services + change * 0.25);
      return { people: affected, city: { economy: city.economy, society: city.society, services: city.services } };
    }

    return Object.freeze({ advance: advance, weightForEvent: weightForEvent, observeEvent: observeEvent, snapshot: snapshot });
  }

  PFS.world = Object.freeze({ validateBaseline: validateBaseline, create: create });
})(typeof window !== 'undefined' ? window : globalThis);
