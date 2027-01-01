(function (root) {
  'use strict';
  var PFS = root.PFS = root.PFS || {};
  if (!PFS.events) return;
  PFS.events.registerPool('business', [
    { id: 'biz_gov_grant', label: '정부 창업지원금 선정', axis: 'finance', tone: 'pos', severity: 3, stages: ['business'], minAge: 21, maxAge: 65, domains: ['business'], tag: 'gov_grant', annualProb: 0.12, allowedMonths: [3, 4, 5, 6], once: true, text: '초기 사업화 지원 사업에 최종 선정돼 시제품 개발용 정부 자금 5,000만 원을 확보했다.' },
    { id: 'biz_seed_ir', label: '초기 엔젤·시드 투자 협의', axis: 'finance', tone: 'pos', severity: 3, stages: ['business'], minAge: 22, maxAge: 60, domains: ['business'], tag: 'seed_ir', annualProb: 0.07, allowedMonths: [2, 5, 9, 11], once: true, text: '매출 지표 개선을 근거로 초기 투자사와 조건부 투자 의향서를 체결하고 실사를 시작했다.' },
    { id: 'biz_key_hire', label: '핵심 정규직 첫 채용', axis: 'work', tone: 'pos', severity: 3, stages: ['business'], minAge: 23, maxAge: 65, domains: ['business'], tag: 'key_hire', annualProb: 0.14, allowedMonths: [2, 3, 8, 9], once: true, text: '1인 운영 한계를 넘기 위해 경력 실무자를 첫 정규직으로 채용해 업무를 분담했다.' },
    { id: 'biz_channel_expand', label: '신규 판매 채널 입점', axis: 'work', tone: 'pos', severity: 2, stages: ['business'], minAge: 21, maxAge: 68, domains: ['business'], tag: 'ch_exp', annualProb: 0.18, allowedMonths: [3, 4, 9, 10], cooldownPeriods: 2, text: '주요 온라인 플랫폼 기획전에 정식 입점하며 월간 신규 유입 고객 수가 두 배 가까이 늘었다.' },
    { id: 'biz_tax_audit_prep', label: '부가세·세무 신고 정밀 점검', axis: 'finance', tone: 'neu', severity: 2, stages: ['business'], minAge: 21, maxAge: 70, domains: ['business'], tag: 'tax_chk', annualProb: 0.22, allowedMonths: [1, 5, 7], cooldownPeriods: 2, text: '매출 구간이 커지면서 세무 대리인을 교체하고 적격증빙 누락 내역을 전수 정리했다.' },
    { id: 'biz_supply_delay', label: '원자재·공급망 납기 지연', axis: 'work', tone: 'neg', severity: 2, stages: ['business'], minAge: 21, maxAge: 68, domains: ['business'], tag: 'sup_delay', annualProb: 0.15, allowedMonths: null, cooldownPeriods: 2, text: '핵심 거래처의 원자재 수급 차질로 출고가 2주 지연돼 대체 벤더 계약을 급히 체결했다.' },
    { id: 'biz_partner_conflict', label: '공동대표·파트너 수익 갈등', axis: 'relation', tone: 'neg', severity: 3, stages: ['business'], minAge: 22, maxAge: 65, domains: ['business'], tag: 'part_conf', annualProb: 0.07, allowedMonths: null, once: true, text: '지분과 역할 분담을 둘러싼 이견이 커져 변호사 자문을 거쳐 정관·계약서를 재작성했다.' },
    { id: 'biz_rent_increase', label: '사무실·매장 임대료 인상', axis: 'finance', tone: 'neg', severity: 2, stages: ['business'], minAge: 22, maxAge: 70, domains: ['business'], tag: 'biz_rent', annualProb: 0.14, allowedMonths: [1, 2, 6, 12], cooldownPeriods: 3, text: '상가·오피스 갱신 시점에 임대료가 12% 인상돼 고정비 절감 대책을 수립했다.' },
    { id: 'biz_repeat_b2b', label: '연간 B2B 재계약 성공', axis: 'finance', tone: 'pos', severity: 2, stages: ['business'], minAge: 22, maxAge: 68, domains: ['business'], tag: 'b2b_renew', annualProb: 0.2, allowedMonths: [1, 11, 12], cooldownPeriods: 2, text: '기존 기업 고객 3곳이 연간 유지보수 계약을 갱신하며 내년 기본 매출이 안정화됐다.' },
    { id: 'biz_sleep_debt_ceo', label: '경영 압박·불면 악화', axis: 'health', tone: 'neg', severity: 2, stages: ['business'], minAge: 22, maxAge: 65, domains: ['business'], tag: 'ceo_sleep', annualProb: 0.14, allowedMonths: null, cooldownPeriods: 2, text: '자금 회전과 인건비 부담으로 밤마다 각성이 이어져 수면 클리닉 상담을 예약했다.' }
  ], { domain: 'business', label: '사업·창업 확장팩' });
})(typeof window !== 'undefined' ? window : globalThis);
