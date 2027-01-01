(function (root) {
  'use strict';
  var PFS = root.PFS = root.PFS || {};
  if (!PFS.events) return;
  PFS.events.registerPool('student', [
    { id: 'stu_lab_intern', label: '전공 연구실 학부인턴 합류', axis: 'work', tone: 'pos', severity: 2, stages: ['student'], minAge: 19, maxAge: 28, domains: ['student'], tag: 'lab_int', annualProb: 0.16, allowedMonths: [1, 2, 6, 7], once: true, text: '관심 분야 교수님 연구실의 학부 연구생으로 합류해 실제 실험 데이터 정제를 맡았다.' },
    { id: 'stu_exchange_pass', label: '해외 교환학생 선발', axis: 'work', tone: 'pos', severity: 3, stages: ['student'], minAge: 19, maxAge: 27, domains: ['student'], tag: 'exchange', annualProb: 0.08, allowedMonths: [3, 4, 9, 10], once: true, text: '어학 성적과 학점 기준을 충족해 다음 학기 해외 자매대학 교환학생으로 최종 선발됐다.' },
    { id: 'stu_paper_submit', label: '국내 학술대회 논문 투고', axis: 'work', tone: 'pos', severity: 2, stages: ['student'], minAge: 20, maxAge: 34, domains: ['student'], tag: 'paper_sub', annualProb: 0.13, allowedMonths: [4, 5, 10, 11], cooldownPeriods: 2, text: '지도교수님과 정리한 실험 결과를 국내 학술대회 포스터 세션 논문으로 투고했다.' },
    { id: 'stu_team_freeride', label: '전공 팀플 무임승차 갈등', axis: 'relation', tone: 'neg', severity: 2, stages: ['student'], minAge: 18, maxAge: 29, domains: ['student'], tag: 'team_bad', annualProb: 0.22, allowedMonths: [5, 6, 11, 12], cooldownPeriods: 2, text: '졸업설계 팀원이 발표 직전까지 맡은 파트를 제출하지 않아 밤샘 보완 후 기여도를 분리 보고했다.' },
    { id: 'stu_tuition_burden', label: '등록금·교재비 부담 증가', axis: 'finance', tone: 'neg', severity: 2, stages: ['student'], minAge: 18, maxAge: 32, domains: ['student'], tag: 'tuition', annualProb: 0.18, allowedMonths: [2, 8], cooldownPeriods: 2, text: '학기 등록금과 전공 실험비 납부가 겹쳐 단기 교내 근로장학 신청으로 생활비를 메웠다.' },
    { id: 'stu_leave_absence', label: '진로 재정비 휴학 결정', axis: 'work', tone: 'neu', severity: 3, stages: ['student'], minAge: 19, maxAge: 29, domains: ['student'], tag: 'leave_abs', annualProb: 0.1, allowedMonths: [2, 8], once: true, text: '전공 적합성과 실무 경험을 점검하기 위해 1년간 휴학하고 외부 인턴십 준비에 들어갔다.' },
    { id: 'stu_club_president', label: '학회·동아리 회장 선임', axis: 'relation', tone: 'pos', severity: 2, stages: ['student'], minAge: 18, maxAge: 28, domains: ['student'], tag: 'club_lead', annualProb: 0.11, allowedMonths: [3, 9], once: true, text: '전공 학회 운영진 투표를 통해 회장으로 선출돼 연간 세미나 일정을 총괄했다.' },
    { id: 'stu_contest_prize', label: '전국 대학생 공모전 입상', axis: 'work', tone: 'pos', severity: 2, stages: ['student'], minAge: 18, maxAge: 29, domains: ['student'], tag: 'contest', annualProb: 0.12, allowedMonths: [5, 6, 11, 12], cooldownPeriods: 2, text: '기업 연계 대학생 공모전에서 우수상을 받아 상금과 채용 서류 면제 혜택을 확보했다.' },
    { id: 'stu_allnighter_ill', label: '시험기간 과로·면역 저하', axis: 'health', tone: 'neg', severity: 1, stages: ['student'], minAge: 18, maxAge: 30, domains: ['student'], tag: 'exam_ill', annualProb: 0.25, allowedMonths: [4, 6, 10, 12], cooldownPeriods: 2, text: '기말고사 밤샘이 겹치며 급성 인후염이 와서 시험 직후 병원 수액 치료를 받았다.' },
    { id: 'stu_dual_major', label: '복수전공·부전공 이수 신청', axis: 'work', tone: 'neu', severity: 2, stages: ['student'], minAge: 19, maxAge: 27, domains: ['student'], tag: 'dual_maj', annualProb: 0.14, allowedMonths: [1, 7], once: true, text: '취업 선택지를 넓히기 위해 데이터·통계 계열 복수전공을 정식 신청해 학점을 재설계했다.' }
  ], { domain: 'student', label: '학생·학업 확장팩' });
})(typeof window !== 'undefined' ? window : globalThis);
