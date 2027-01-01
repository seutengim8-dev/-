(function (root) {
  'use strict';
  var PFS = root.PFS = root.PFS || {};
  if (!PFS.events) return;

  PFS.events.registerPool('example_custom', [
    {
      id: 'cust_patent_file',
      label: '사내 직무발명·특허 출원',
      axis: 'work', tone: 'pos', severity: 2,
      stages: ['worker', 'business'], minAge: 23, maxAge: 65,
      domains: ['dev', 'design'], tag: 'patent', once: true,
      annualProb: 0.05, allowedMonths: [3, 4, 9, 10],
      text: '업무 중 고안한 핵심 알고리즘이 직무발명으로 채택돼 국내 특허 출원을 마쳤다.'
    },
    {
      id: 'cust_public_lecture',
      label: '외부 기관 단기 특강',
      axis: 'work', tone: 'pos', severity: 2,
      stages: ['worker', 'business', 'student'], minAge: 21, maxAge: 65,
      domains: ['dev', 'design', 'writing'], tag: 'lecture', cooldownPeriods: 2,
      annualProb: 0.09, allowedMonths: [4, 5, 10, 11],
      text: '외부 교육 기관의 초청으로 실무 주제의 2시간 유료 특강을 진행했다.'
    }
  ], { domain: null, label: '사용자 예시 팩' });
})(typeof window !== 'undefined' ? window : globalThis);
