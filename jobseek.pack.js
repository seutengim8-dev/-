(function (root) {
  'use strict';
  var PFS = root.PFS = root.PFS || {};
  if (!PFS.events) return;
  PFS.events.registerPool('jobseek', [
    { id: 'job_intern_convert', label: '인턴십 정규직 전환 제안', axis: 'work', tone: 'pos', severity: 3, stages: ['jobseek', 'student'], minAge: 21, maxAge: 38, domains: ['jobseek'], tag: 'conv_offer', annualProb: 0.14, allowedMonths: [2, 6, 8, 12], once: true, effects: { hasJob: true, nextStage: 'worker' }, text: '3개월 전환형 인턴십 평가에서 상위 등급을 받아 정규직 최종 오퍼를 수령했다.' },
    { id: 'job_mock_interview', label: '실전 모의면접 스터디 성과', axis: 'work', tone: 'pos', severity: 1, stages: ['jobseek'], minAge: 20, maxAge: 45, domains: ['jobseek'], tag: 'mock_iv', annualProb: 0.26, allowedMonths: [3, 4, 9, 10], cooldownPeriods: 2, text: '현직자 멘토와 진행한 모의면접 피드백으로 답변 구조를 개편해 1차 합격률이 올랐다.' },
    { id: 'job_lang_score', label: '어학 공인 성적 갱신', axis: 'work', tone: 'pos', severity: 2, stages: ['jobseek', 'student', 'worker'], minAge: 19, maxAge: 42, domains: ['jobseek'], tag: 'lang_up', annualProb: 0.22, allowedMonths: [1, 2, 7, 8], cooldownPeriods: 3, text: '주말 집중 학습 끝에 목표 어학 등급을 확보해 주요 기업 지원 자격 요건을 충족했다.' },
    { id: 'job_unemp_benefit', label: '국비훈련·구직촉진수당 수령', axis: 'finance', tone: 'pos', severity: 1, stages: ['jobseek'], minAge: 20, maxAge: 50, domains: ['jobseek'], tag: 'unemp_ben', annualProb: 0.18, allowedMonths: null, once: true, text: '국민취업지원제도 참여가 승인돼 월간 구직촉진수당을 받으며 교육비를 절감했다.' },
    { id: 'job_ghost_company', label: '허위·열정페이 채용 회피', axis: 'work', tone: 'neu', severity: 1, stages: ['jobseek'], minAge: 20, maxAge: 48, domains: ['jobseek'], tag: 'bad_co', annualProb: 0.16, allowedMonths: null, cooldownPeriods: 2, text: '최종 면접 단계에서 처우 조건이 공고와 달라 입사 제안을 정중히 고사하고 방향을 유지했다.' },
    { id: 'job_long_gap_stress', label: '구직 장기화 자존감 하락', axis: 'health', tone: 'neg', severity: 2, stages: ['jobseek'], minAge: 21, maxAge: 48, domains: ['jobseek'], tag: 'gap_stress', annualProb: 0.2, allowedMonths: [6, 7, 11, 12], cooldownPeriods: 2, text: '서류 탈락이 석 달간 이어지며 수면 리듬이 무너져 오전 도서관 출근 루틴으로 재정비했다.' },
    { id: 'job_algo_streak', label: '코딩·직무 테스트 통과율 상승', axis: 'work', tone: 'pos', severity: 2, stages: ['jobseek'], minAge: 20, maxAge: 42, domains: ['jobseek'], tag: 'test_up', annualProb: 0.2, allowedMonths: [3, 4, 9, 10], cooldownPeriods: 2, text: '기출 문제 150건을 복습한 뒤 상반기 직무 필기·과제 전형에서 연속 합격 소식을 받았다.' },
    { id: 'job_cert_fail', label: '자격증 실기 1점 차 낙방', axis: 'work', tone: 'neg', severity: 2, stages: ['jobseek', 'student', 'worker'], minAge: 19, maxAge: 50, domains: ['jobseek'], tag: 'cert_fail', annualProb: 0.16, allowedMonths: [5, 8, 11], cooldownPeriods: 2, text: '국가기술자격 실기 시험에서 합격선에 2점 모자라 다음 회차 응시 일정을 다시 잡았다.' },
    { id: 'job_family_pressure', label: '명절 취업 압박 갈등', axis: 'relation', tone: 'neg', severity: 1, stages: ['jobseek'], minAge: 22, maxAge: 40, domains: ['jobseek'], tag: 'fam_press', annualProb: 0.24, allowedMonths: [1, 2, 9, 10], cooldownPeriods: 2, text: '가족 모임에서 진로 비교 발언을 들은 뒤 감정 소모를 줄이려 연락 빈도를 잠시 조정했다.' },
    { id: 'job_salary_neg_fail', label: '처우 협상 결렬', axis: 'finance', tone: 'neg', severity: 2, stages: ['jobseek', 'worker'], minAge: 22, maxAge: 55, domains: ['jobseek'], tag: 'neg_fail', annualProb: 0.09, allowedMonths: null, cooldownPeriods: 2, text: '최종 합격 직후 희망 연봉 간극이 좁혀지지 않아 협상이 결렬되고 차순위 기업과 재논의했다.' }
  ], { domain: 'jobseek', label: '취업·이직 확장팩' });
})(typeof window !== 'undefined' ? window : globalThis);
