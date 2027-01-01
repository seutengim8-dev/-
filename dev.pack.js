(function (root) {
  'use strict';
  var PFS = root.PFS = root.PFS || {};
  if (!PFS.events) return;
  PFS.events.registerPool('dev', [
    { id: 'dev_oss_star', label: '오픈소스 프로젝트 확산', axis: 'work', tone: 'pos', severity: 2, stages: ['worker', 'student', 'business'], minAge: 19, maxAge: 65, domains: ['dev'], tag: 'oss', annualProb: 0.08, allowedMonths: [2, 5, 8, 11], once: true, text: '공개한 오픈소스 라이브러리가 커뮤니티 주목을 받아 주간 다운로드 수가 급증했다.' },
    { id: 'dev_conf_talk', label: '개발 컨퍼런스 발표', axis: 'work', tone: 'pos', severity: 3, stages: ['worker', 'business'], minAge: 22, maxAge: 65, domains: ['dev'], tag: 'conf_talk', annualProb: 0.07, allowedMonths: [5, 6, 9, 10, 11], cooldownPeriods: 3, text: '국내 기술 컨퍼런스 발표자로 선정돼 프로덕션 장애 복구 사례를 세션으로 공유했다.' },
    { id: 'dev_cloud_cost_cut', label: '클라우드 인프라 비용 절감', axis: 'work', tone: 'pos', severity: 2, stages: ['worker', 'business'], minAge: 22, maxAge: 65, domains: ['dev'], tag: 'cost_cut', annualProb: 0.14, allowedMonths: [1, 4, 7, 10], cooldownPeriods: 2, text: '쿼리 튜닝과 인스턴스 구조 개편으로 월간 클라우드 비용을 32% 줄이는 성과를 냈다.' },
    { id: 'dev_legacy_migration', label: '레거시 시스템 무중단 전환', axis: 'work', tone: 'pos', severity: 3, stages: ['worker'], minAge: 23, maxAge: 65, domains: ['dev'], tag: 'migration', annualProb: 0.12, allowedMonths: [3, 6, 9, 11], cooldownPeriods: 3, text: '핵심 결제 서비스를 무중단 아키텍처로 전환하며 배포 주기를 주 1회에서 일 3회로 단축했다.' },
    { id: 'dev_sec_vuln_patch', label: '긴급 보안 취약점 대응', axis: 'work', tone: 'neg', severity: 3, stages: ['worker', 'business'], minAge: 22, maxAge: 65, domains: ['dev'], tag: 'sec_patch', annualProb: 0.09, allowedMonths: null, cooldownPeriods: 2, text: '운영 라이브러리에서 치명적 보안 취약점이 보고돼 주말 야근을 투입해 전 서버 패치를 마쳤다.' },
    { id: 'dev_db_corruption', label: '배치 작업 데이터 정합성 오류', axis: 'work', tone: 'neg', severity: 2, stages: ['worker'], minAge: 22, maxAge: 65, domains: ['dev'], tag: 'db_err', annualProb: 0.11, allowedMonths: null, cooldownPeriods: 2, text: '정산 배치 오류로 중복 레코드가 발생해 밤샘 롤백과 데이터 보정 스크립트를 실행했다.' },
    { id: 'dev_ai_tool_adoption', label: '개발 생산성 자동화 도입', axis: 'work', tone: 'pos', severity: 1, stages: ['worker', 'business', 'student'], minAge: 19, maxAge: 65, domains: ['dev'], tag: 'auto_tool', annualProb: 0.22, allowedMonths: null, once: true, text: '테스트 자동화와 코드 리뷰 봇을 팀에 정착시켜 단순 회귀 검증 시간을 절반으로 줄였다.' },
    { id: 'dev_hardware_upgrade', label: '개발 워크스테이션 교체', axis: 'finance', tone: 'neu', severity: 1, stages: ['worker', 'business', 'student'], minAge: 19, maxAge: 65, domains: ['dev'], tag: 'hw_up', annualProb: 0.16, allowedMonths: [1, 2, 11, 12], cooldownPeriods: 3, text: '컴파일 속도 저하를 해소하려고 고성능 노트북과 듀얼 모니터 환경을 새로 맞췄다.' },
    { id: 'dev_oncall_burnout', label: '온콜 장애 대기 누적', axis: 'health', tone: 'neg', severity: 2, stages: ['worker'], minAge: 22, maxAge: 60, domains: ['dev'], tag: 'oncall', annualProb: 0.13, allowedMonths: null, cooldownPeriods: 2, text: '새벽 장애 알림이 연달아 울린 달 이후 만성 피로가 쌓여 온콜 로테이션 조정을 요청했다.' },
    { id: 'dev_mentoring_junior', label: '주니어 온보딩 멘토링', axis: 'relation', tone: 'pos', severity: 2, stages: ['worker'], minAge: 26, maxAge: 65, domains: ['dev'], tag: 'mentor', annualProb: 0.18, allowedMonths: [3, 9], cooldownPeriods: 2, text: '신규 입사자 2명의 온보딩 멘토를 맡아 실무 가이드를 정리하며 사내 신뢰도를 높였다.' }
  ], { domain: 'dev', label: '개발·IT 확장팩' });
})(typeof window !== 'undefined' ? window : globalThis);
