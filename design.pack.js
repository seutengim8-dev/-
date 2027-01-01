(function (root) {
  'use strict';
  var PFS = root.PFS = root.PFS || {};
  if (!PFS.events) return;
  PFS.events.registerPool('design', [
    { id: 'des_portfolio_viral', label: '포트폴리오 플랫폼 주목', axis: 'work', tone: 'pos', severity: 2, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 19, maxAge: 60, domains: ['design'], tag: 'pf_viral', annualProb: 0.09, allowedMonths: null, once: true, text: '리디자인 케이스 스터디가 해외 디자인 큐레이션 피드에 소개되며 협업 문의가 늘었다.' },
    { id: 'des_design_system', label: '디자인 시스템 v2 구축', axis: 'work', tone: 'pos', severity: 3, stages: ['worker'], minAge: 22, maxAge: 62, domains: ['design'], tag: 'ds_sys', annualProb: 0.13, allowedMonths: [2, 6, 10], once: true, text: '파편화된 컴포넌트 토큰을 통합한 디자인 시스템을 배포해 개발 협업 리드타임을 줄였다.' },
    { id: 'des_award_shortlist', label: '디자인 어워드 본선 진출', axis: 'work', tone: 'pos', severity: 3, stages: ['worker', 'business', 'student'], minAge: 20, maxAge: 65, domains: ['design'], tag: 'des_award', annualProb: 0.06, allowedMonths: [4, 8, 11], once: true, text: '브랜딩 리뉴얼 작업물이 국제 디자인 어워드 본선에 올라 팀 대표로 시상식에 참석했다.' },
    { id: 'des_freelance_retainer', label: '장기 리테이너 외주 계약', axis: 'finance', tone: 'pos', severity: 2, stages: ['business', 'worker'], minAge: 22, maxAge: 65, domains: ['design'], tag: 'retainer', annualProb: 0.11, allowedMonths: [1, 4, 7, 10], cooldownPeriods: 3, text: 'IT 스타트업과 월 정액 UX 자문 계약을 체결해 고정 부가 수익 흐름을 만들었다.' },
    { id: 'des_revision_hell', label: '전면 시안 재작업 사태', axis: 'work', tone: 'neg', severity: 2, stages: ['worker', 'business'], minAge: 21, maxAge: 65, domains: ['design'], tag: 'rework', annualProb: 0.16, allowedMonths: null, cooldownPeriods: 2, text: '런칭 직전 의사결정권자 변경으로 핵심 화면 시안 20장을 처음부터 다시 제작했다.' },
    { id: 'des_wrist_rehab', label: '손목 건초염 치료', axis: 'health', tone: 'neg', severity: 2, stages: ['worker', 'business', 'student'], minAge: 20, maxAge: 65, domains: ['design'], tag: 'wrist', annualProb: 0.14, allowedMonths: null, cooldownPeriods: 2, text: '장시간 펜 태블릿 작업으로 손목 건초염이 악화돼 물리치료와 보조기 착용을 시작했다.' },
    { id: 'des_copyright_dispute', label: '저작권·폰트 라이선스 이슈', axis: 'finance', tone: 'neg', severity: 2, stages: ['business', 'worker'], minAge: 21, maxAge: 65, domains: ['design'], tag: 'copy_issue', annualProb: 0.05, allowedMonths: null, once: true, text: '외부 납품물에서 상업용 폰트 범위 누락이 발견돼 라이선스 정식 구매 비용을 지급했다.' },
    { id: 'des_asset_store', label: '디지털 템플릿 판매 개시', axis: 'finance', tone: 'pos', severity: 1, stages: ['worker', 'business', 'student'], minAge: 19, maxAge: 60, domains: ['design'], tag: 'asset_sell', annualProb: 0.12, allowedMonths: null, once: true, text: '직접 제작한 아이콘·UI 키트를 글로벌 마켓에 등록해 첫 누적 판매 수익을 기록했다.' },
    { id: 'des_exhibition_join', label: '그룹 전시·워크숍 참여', axis: 'relation', tone: 'pos', severity: 2, stages: ['worker', 'business', 'student'], minAge: 19, maxAge: 65, domains: ['design'], tag: 'exhibit', annualProb: 0.1, allowedMonths: [5, 9, 10, 11], cooldownPeriods: 3, text: '동료 창작자들과 소규모 오프라인 전시회를 공동 기획해 관람객 피드백을 수집했다.' },
    { id: 'des_tool_shift', label: '3D·인터랙션 툴 전환', axis: 'work', tone: 'neu', severity: 1, stages: ['worker', 'business', 'student'], minAge: 19, maxAge: 60, domains: ['design'], tag: 'tool_shift', annualProb: 0.15, allowedMonths: [1, 3, 7, 9], once: true, text: '기존 정적 툴에서 벗어나 3D 프로토타이핑 파이프라인을 실무 프로젝트에 처음 적용했다.' }
  ], { domain: 'design', label: '디자인·창작 확장팩' });
})(typeof window !== 'undefined' ? window : globalThis);
