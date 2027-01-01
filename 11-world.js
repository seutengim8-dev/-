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

  function create(seed, startDate, baseline, neighborhood) {
    var input = validateBaseline(baseline);
    var location = null;
    if (neighborhood !== undefined && neighborhood !== null) {
      if (typeof neighborhood.name !== 'string' || !neighborhood.name.trim() ||
          neighborhood.name.trim().length > 100 || /[\r\n]/.test(neighborhood.name) ||
          typeof neighborhood.source !== 'string') {
        throw new Error('유효한 동네 이름과 입력 출처가 필요합니다.');
      }
      location = { name: neighborhood.name.trim(), source: neighborhood.source };
    }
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
    var self = { mood: 50, resources: 50, memoryCount: 0, memories: [] };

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

    addPerson({ id: 'acquaintance-1', name: '가상 지인 민서', role: '지인', traits: '이야기를 나누는 것을 좋아한다', interest: '음악' });
    addPerson({ id: 'acquaintance-2', name: '가상 지인 하준', role: '지인', traits: '새로운 경험에 관심이 많다', interest: '사진' });

    function snapshot() {
      return {
        baseline: Object.assign({}, input),
        neighborhood: location ? Object.assign({}, location) : null,
        self: { mood: self.mood, resources: self.resources, memoryCount: self.memoryCount,
          memories: self.memories.map(function (m) { return Object.assign({}, m); }) },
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
        var person = people[order[Math.floor(rng() * order.length)]];
        var places = [
          { kind: 'local', label: location ? location.name + ' 근처' : '거주지 인근 (동네 미입력)' },
          { kind: 'online', label: '온라인' },
          { kind: 'other', label: '다른 지역의 만남 장소' },
          { kind: 'travel', label: '여행지' },
          { kind: 'transit', label: '이동 경로' }
        ];
        var place = places[Math.floor(rng() * places.length)];
        var surprise = rng() < 0.25;
        var helpful = surprise ? rng() < 0.5 : rng() < clamp((person.trust + self.mood + city.society) / 3) / 100;
        var amount = surprise ? 7 : 2;
        var change = helpful ? amount : -amount;
        self.mood = clamp(self.mood + change);
        self.resources = clamp(self.resources + (city.economy - 50) * 0.02 + change * 0.2);
        person.mood = clamp(person.mood + change * 0.5);
        person.trust = clamp(person.trust + change);
        person.resources = clamp(person.resources + change * 0.2);
        city.economy = clamp(city.economy + (self.resources - 50) * 0.03 + change * 0.15);
        city.society = clamp(city.society + change * 0.3 + (person.trust - 50) * 0.02);
        city.services = clamp(city.services + (city.economy - 50) * 0.03 + (city.society - 50) * 0.02);
        var text = '나는 ' + place.label + '에서 ' + person.name +
          (helpful ? '와(과) 서로 도움을 주고받았다.' : '와(과) 의견 차이를 겪었다.');
        if (surprise) text = '예상 밖의 일: ' + text;
        remember(self, nextTick, text, change);
        remember(person, nextTick, text, change * 0.5);
        updates.push({ timestamp: nextTick, text: text, surprise: surprise, location: Object.assign({}, place),
          participants: ['self', person.id],
          city: { economy: city.economy, society: city.society, services: city.services } });
        nextTick += MONTH;
      }
      return updates;
    }

    function weightForEvent(event) {
      var signal = event.axis === 'finance' || event.axis === 'work' ? city.economy - 50 :
        (event.axis === 'relation' ? city.society - 50 : city.services - 50);
      signal += (event.axis === 'finance' || event.axis === 'work' ? self.resources : self.mood) - 50;
      if (event.axis === 'relation') {
        if (order.length) signal += order.reduce(function (sum, id) { return sum + people[id].trust - 50; }, 0) / order.length;
      }
      var direction = event.tone === 'pos' ? 1 : (event.tone === 'neg' ? -1 : 0);
      return Math.max(0.5, Math.min(1.5, 1 + direction * signal / 200));
    }

    function observeEvent(event) {
      var change = event.tone === 'pos' ? 4 : (event.tone === 'neg' ? -4 : 0);
      self.mood = clamp(self.mood + change * 0.5);
      if (event.axis === 'finance' || event.axis === 'work') self.resources = clamp(self.resources + change);
      remember(self, event.timestamp, event.text, change);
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
      return { self: { mood: self.mood, resources: self.resources, memoryCount: self.memoryCount },
        people: affected, city: { economy: city.economy, society: city.society, services: city.services } };
    }

    return Object.freeze({ advance: advance, weightForEvent: weightForEvent, observeEvent: observeEvent, snapshot: snapshot });
  }

  PFS.world = Object.freeze({ validateBaseline: validateBaseline, create: create });
})(typeof window !== 'undefined' ? window : globalThis);
