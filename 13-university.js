(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  var catalog = PFS.universityCatalog;
  if (!catalog || !Array.isArray(catalog.rows) || !catalog.rows.length) {
    throw new Error('[PFS.universityData] university-data.js를 먼저 불러와야 합니다.');
  }

  var bySchool = Object.create(null);
  var byMajor = Object.create(null);
  var schools = [];
  var sourceUrl = 'https:' + '//www.data.go.kr/data/15107737/standard.do';
  catalog.rows.forEach(function (row) {
    if (!bySchool[row[0]]) { bySchool[row[0]] = []; schools.push(row[0]); }
    if (!byMajor[row[1]]) byMajor[row[1]] = [];
    bySchool[row[0]].push(row);
    byMajor[row[1]].push(row);
  });

  function choose(rng, rows) {
    return rows.length ? rows[Math.floor(rng() * rows.length)] : null;
  }

  function selectRecord(school, major, excludeMajor, rng) {
    var rows;
    if (school) rows = bySchool[school] || [];
    else if (major) rows = byMajor[major] || [];
    else {
      var eligibleSchools = schools.filter(function (name) {
        return bySchool[name].some(function (row) { return row[1] !== excludeMajor; });
      });
      var selectedSchool = choose(rng, eligibleSchools);
      rows = selectedSchool ? bySchool[selectedSchool] : [];
    }
    return choose(rng, rows.filter(function (row) {
      return (!major || row[1] === major) && (!excludeMajor || row[1] !== excludeMajor);
    }));
  }

  function sourceEvidence(record) {
    return {
      matched: Boolean(record),
      year: catalog.year,
      referenceDate: record ? record[4] : null,
      region: record ? [record[2], record[3]].filter(Boolean).join(' ') : null,
      source: '한국대학교육협의회 전국대학별학과정보표준데이터',
      url: sourceUrl,
      possiblyTruncated: catalog.possiblyTruncated
    };
  }

  function admission(goal, changedMajor, rng) {
    var g = goal || {};
    var school = g.school || null;
    var major = changedMajor ? null : (g.major || null);
    var record = selectRecord(school, major, changedMajor ? g.major : null, rng);
    return {
      school: school || (record && record[0]) || '미확인',
      schoolSource: school ? g.schoolSource : (record ? '공공데이터 기반 선택' : '자료에서 확인하지 못함'),
      major: major || (record && record[1]) || '미확인',
      majorSource: major ? g.majorSource : (record ? '공공데이터 기반 선택' : '자료에서 확인하지 못함'),
      evidence: sourceEvidence(record),
      selection: record
        ? (school && major ? '입력 조합이 자료에 있음' : '자료에 있는 조합 중 시드로 선택')
        : '입력에 맞는 조합을 자료에서 확인하지 못함'
    };
  }

  function changeMajor(education, rng) {
    var record = selectRecord(education.school, null, education.major, rng);
    return {
      major: record ? record[1] : '미확인',
      majorSource: record ? '공공데이터 기반 선택' : '자료에서 확인하지 못함',
      evidence: sourceEvidence(record),
      selection: record ? '같은 학교의 자료에 있는 다른 학과 중 시드로 선택' : '같은 학교의 다른 학과를 자료에서 확인하지 못함'
    };
  }

  PFS.universityData = Object.freeze({
    admission: admission,
    changeMajor: changeMajor,
    year: catalog.year,
    sourceUrl: sourceUrl,
    sourceDates: catalog.sourceDates.slice(),
    retrievedAt: catalog.retrievedAt,
    schoolCount: catalog.schoolCount,
    recordCount: catalog.rows.length,
    possiblyTruncated: catalog.possiblyTruncated
  });
})(typeof window !== 'undefined' ? window : globalThis);
