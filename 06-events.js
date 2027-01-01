(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.config || !PFS.rng || !PFS.josa) {
    throw new Error('[PFS.events] 01-config.js, 02-rng.js, 03-josa.js가 먼저 로드되어야 합니다.');
  }

  var cfg = PFS.config;
  var rngApi = PFS.rng;
  var josa = PFS.josa;

  function pickOne(rng, arr) {
    return rngApi.pick(rng, arr);
  }
  function rStep(rng, lo, hi, step) {
    var s = step || 1;
    var n = Math.floor((hi - lo) / s);
    return lo + Math.floor(rng() * (n + 1)) * s;
  }

  var CATALOG = [
    // WORKER
    { id: 'wk_promo_lead', axis: 'work', tone: 'pos', severity: 3, stages: ['worker'], minAge: 24, maxAge: 62, requires: { hasJob: true }, tag: 'career_up', once: true,
      text: function (c) { return '팀장(파트장)으로 승진해 실무 인력 ' + rngApi.randInt(c.rng, 3, 7) + '명의 일정과 평가를 맡게 됐다.'; } },
    { id: 'wk_job_change_raise', axis: 'work', tone: 'pos', severity: 3, stages: ['worker'], minAge: 22, maxAge: 58, requires: { hasJob: true }, tag: 'job_move', cooldownPeriods: 2,
      text: function (c) { return '연봉 ' + rStep(c.rng, 8, 22, 2) + '% 인상 조건으로 동종 업계 기업과 이직 계약을 확정했다.'; } },
    { id: 'wk_salary_jump', axis: 'work', tone: 'pos', severity: 2, stages: ['worker'], minAge: 21, maxAge: 62, requires: { hasJob: true }, tag: 'salary', cooldownPeriods: 2,
      text: function (c) { return '연봉 협상에서 기본급 ' + rStep(c.rng, 5, 14, 1) + '% 인상안이 최종 승인됐다.'; } },
    { id: 'wk_bonus_award', axis: 'work', tone: 'pos', severity: 2, stages: ['worker'], minAge: 21, maxAge: 62, requires: { hasJob: true }, tag: 'award',
      text: function (c) { return '핵심 프로젝트 완료 공로로 사내 우수사원 표창과 포상금 ' + josa.formatKRW(rStep(c.rng, 100, 500, 50)) + '을 받았다.'; } },
    { id: 'wk_cert_pass', axis: 'work', tone: 'pos', severity: 2, stages: ['worker', 'jobseek', 'student'], minAge: 19, maxAge: 60, tag: 'cert', once: true,
      text: function (c) { return pickOne(c.rng, ['국가기술자격 실기시험', '직무 관련 전문자격증 시험', '공인 어학시험 목표 점수']) + '에 최종 합격했다.'; } },
    { id: 'wk_launch_done', axis: 'work', tone: 'pos', severity: 2, stages: ['worker'], minAge: 22, maxAge: 62, requires: { hasJob: true }, tag: 'project',
      text: function (c) { return rStep(c.rng, 4, 11, 1) + '개월간 단독 총괄한 신규 서비스가 정식 출시됐다.'; } },
    { id: 'wk_overseas_trip', axis: 'work', tone: 'pos', severity: 2, stages: ['worker'], minAge: 23, maxAge: 60, requires: { hasJob: true }, tag: 'dispatch', once: true,
      text: function (c) { return '해외 지사 파견 근무 대상자로 선정돼 ' + rStep(c.rng, 3, 12, 3) + '개월 출장을 확정했다.'; } },
    { id: 'wk_dev_perf', axis: 'work', tone: 'pos', severity: 2, stages: ['worker'], domains: ['dev'], minAge: 21, maxAge: 60, requires: { hasJob: true }, tag: 'dev_win',
      text: function (c) { return '핵심 API 응답 속도를 ' + rStep(c.rng, 40, 75, 5) + '% 단축한 성능 개선 작업을 운영 서버에 반영했다.'; } },
    { id: 'wk_resign_quit', axis: 'work', tone: 'neg', severity: 3, stages: ['worker'], minAge: 22, maxAge: 60, requires: { hasJob: true }, effects: { hasJob: false, nextStage: 'jobseek' }, tag: 'job_end', cooldownPeriods: 2,
      text: function () { return '업무 조건 불일치로 사직서를 제출하고 퇴사를 확정했다.'; } },
    { id: 'wk_layoff_end', axis: 'work', tone: 'neg', severity: 3, stages: ['worker'], minAge: 23, maxAge: 62, requires: { hasJob: true }, effects: { hasJob: false, nextStage: 'jobseek' }, tag: 'job_end', once: true,
      text: function () { return '회사 조직 축소 결정으로 권고사직 통보를 받고 퇴직금 정산 절차를 밟았다.'; } },
    { id: 'wk_dev_outage', axis: 'work', tone: 'neg', severity: 2, stages: ['worker'], domains: ['dev'], minAge: 21, maxAge: 60, requires: { hasJob: true }, tag: 'incident',
      text: function (c) { return '운영 배포 직후 결제 서버 장애가 ' + rngApi.randInt(c.rng, 2, 6) + '시간 동안 이어져 긴급 복구 작업을 수행했다.'; } },
    { id: 'wk_eval_low', axis: 'work', tone: 'neg', severity: 2, stages: ['worker'], minAge: 22, maxAge: 62, requires: { hasJob: true }, tag: 'eval',
      text: function () { return '연말 인사 평가에서 하위 등급을 받아 당해 성과급 지급 대상에서 제외됐다.'; } },
    { id: 'wk_proj_cancel', axis: 'work', tone: 'neg', severity: 2, stages: ['worker'], minAge: 22, maxAge: 62, requires: { hasJob: true }, tag: 'project_fail',
      text: function (c) { return rStep(c.rng, 3, 8, 1) + '개월간 투입한 주력 프로젝트가 경영진 결정으로 전면 중단됐다.'; } },
    { id: 'wk_dept_transfer', axis: 'work', tone: 'neu', severity: 2, stages: ['worker'], minAge: 22, maxAge: 62, requires: { hasJob: true }, tag: 'transfer', cooldownPeriods: 2,
      text: function () { return '사내 조직 개편으로 소속 부서가 변경되며 새로운 직무로 이동했다.'; } },
    { id: 'wk_remote_change', axis: 'work', tone: 'neu', severity: 1, stages: ['worker'], minAge: 21, maxAge: 62, requires: { hasJob: true }, tag: 'work_mode', once: true,
      text: function (c) { return '회사 근무 규정 변경으로 주 ' + rngApi.randInt(c.rng, 3, 5) + '일 전면 출근 제도로 전환됐다.'; } },
    { id: 'wk_side_start', axis: 'work', tone: 'neu', severity: 2, stages: ['worker'], minAge: 22, maxAge: 55, requires: { hasJob: true }, tag: 'side_biz', once: true,
      text: function (c) { return '퇴근 후 운영하는 개인 프로젝트에서 첫 유료 고객 ' + rngApi.randInt(c.rng, 3, 12) + '명을 확보했다.'; } },

    // JOBSEEKER
    { id: 'js_final_hire', axis: 'work', tone: 'pos', severity: 3, stages: ['jobseek'], minAge: 20, maxAge: 55, effects: { hasJob: true, nextStage: 'worker' }, tag: 'hire',
      text: function (c) { return pickOne(c.rng, ['중견기업 정규직', 'IT 스타트업 정규직', '공공기관 무기계약직']) + ' 최종 합격 통보를 받고 입사를 확정했다.'; } },
    { id: 'js_intern_pass', axis: 'work', tone: 'pos', severity: 2, stages: ['jobseek', 'student'], minAge: 20, maxAge: 34, tag: 'intern', once: true,
      text: function (c) { return rStep(c.rng, 3, 6, 3) + '개월 전환형 인턴십 최종 면접에 합격해 첫 출근을 시작했다.'; } },
    { id: 'js_written_pass', axis: 'work', tone: 'pos', severity: 2, stages: ['jobseek'], minAge: 20, maxAge: 50, tag: 'exam',
      text: function () { return '목표하던 채용 필기시험에 합격해 최종 면접 대상자 명단에 올랐다.'; } },
    { id: 'js_final_reject', axis: 'work', tone: 'neg', severity: 2, stages: ['jobseek'], minAge: 20, maxAge: 55, tag: 'reject',
      text: function () { return '최종 면접까지 올라갔던 1순위 지원 기업에서 불합격 통보를 받았다.'; } },
    { id: 'js_exam_fail_narrow', axis: 'work', tone: 'neg', severity: 2, stages: ['jobseek'], minAge: 20, maxAge: 50, tag: 'exam_fail',
      text: function (c) { return '준비하던 국가시험에서 합격 커트라인보다 ' + rngApi.randInt(c.rng, 2, 7) + '점 모자라 탈락했다.'; } },
    { id: 'js_pivot_track', axis: 'work', tone: 'neu', severity: 2, stages: ['jobseek'], minAge: 20, maxAge: 50, tag: 'pivot', once: true,
      text: function () { return '기존 직군 지원을 중단하고 국비 전문 교육과정에 등록해 진로를 변경했다.'; } },
    { id: 'js_short_contract', axis: 'work', tone: 'neu', severity: 2, stages: ['jobseek'], minAge: 20, maxAge: 55, effects: { hasJob: true, nextStage: 'worker' }, tag: 'hire_contract',
      text: function (c) { return rStep(c.rng, 6, 12, 6) + '개월 기간제 계약직으로 취업해 경력을 쌓기 시작했다.'; } },

    // BUSINESS
    { id: 'biz_big_contract', axis: 'work', tone: 'pos', severity: 3, stages: ['business'], minAge: 21, maxAge: 68, tag: 'biz_deal',
      text: function (c) { return '연간 거래액 ' + josa.formatKRW(rStep(c.rng, 2400, 9000, 600)) + ' 규모의 신규 법인 고객과 본계약을 체결했다.'; } },
    { id: 'biz_rev_milestone', axis: 'finance', tone: 'pos', severity: 3, stages: ['business'], minAge: 21, maxAge: 68, tag: 'biz_rev', once: true,
      text: function (c) { return '창업 이후 처음으로 월 매출 ' + josa.formatKRW(rStep(c.rng, 800, 3000, 200)) + '을 돌파했다.'; } },
    { id: 'biz_corp_convert', axis: 'work', tone: 'pos', severity: 3, stages: ['business'], minAge: 23, maxAge: 65, tag: 'corp', once: true,
      text: function (c) { return '개인사업자를 법인사업자로 전환하고 첫 정직원 ' + rngApi.randInt(c.rng, 1, 3) + '명을 채용했다.'; } },
    { id: 'biz_client_loss', axis: 'work', tone: 'neg', severity: 3, stages: ['business'], minAge: 21, maxAge: 68, tag: 'biz_drop',
      text: function (c) { return '전체 매출의 ' + rStep(c.rng, 30, 55, 5) + '%를 차지하던 주력 거래처와 계약이 해지됐다.'; } },
    { id: 'biz_tax_penalty', axis: 'finance', tone: 'neg', severity: 3, stages: ['business'], minAge: 21, maxAge: 68, tag: 'tax_hit', once: true,
      text: function (c) { return '세무 정산 누락이 확인돼 가산세 포함 ' + josa.formatKRW(rStep(c.rng, 250, 1200, 50)) + '을 추가 납부했다.'; } },
    { id: 'biz_unpaid_delay', axis: 'finance', tone: 'neg', severity: 2, stages: ['business'], minAge: 21, maxAge: 68, tag: 'unpaid',
      text: function (c) { return '납품을 마친 거래처 대금 ' + josa.formatKRW(rStep(c.rng, 300, 1500, 100)) + '이 미수 처리돼 지급명령을 신청했다.'; } },
    { id: 'biz_close_pivot', axis: 'work', tone: 'neg', severity: 3, stages: ['business'], minAge: 21, maxAge: 68, effects: { inBusiness: false, hasJob: false, nextStage: 'jobseek' }, tag: 'biz_close', once: true,
      text: function () { return '누적 적자 확대로 사업자 폐업 신고를 마치고 직장 재취업 준비로 전환했다.'; } },
    { id: 'biz_office_open', axis: 'health', tone: 'neu', severity: 2, stages: ['business'], minAge: 21, maxAge: 68, tag: 'office', once: true,
      text: function (c) { return '재택 근무를 종료하고 보증금 ' + josa.formatKRW(rStep(c.rng, 500, 2000, 500)) + ' 조건으로 단독 작업실을 계약했다.'; } },

    // STUDENT
    { id: 'st_scholar', axis: 'finance', tone: 'pos', severity: 2, stages: ['student'], minAge: 19, maxAge: 32, tag: 'scholar',
      text: function (c) { return '직전 학기 성적 우수자로 선정돼 등록금 ' + pickOne(c.rng, ['전액', '50%']) + ' 장학금을 수령했다.'; } },
    { id: 'st_contest_win', axis: 'work', tone: 'pos', severity: 2, stages: ['student'], minAge: 19, maxAge: 32, tag: 'contest', once: true,
      text: function (c) { return '전국 대학생 공모전에서 우수상을 수상하고 상금 ' + josa.formatKRW(rStep(c.rng, 100, 300, 50)) + '을 받았다.'; } },
    { id: 'st_exchange_pass', axis: 'work', tone: 'pos', severity: 3, stages: ['student'], minAge: 20, maxAge: 29, tag: 'exchange', once: true,
      text: function (c) { return '해외 자매대학 ' + pickOne(c.rng, ['1학기', '1년']) + ' 교환학생 파견 대상자로 최종 선발됐다.'; } },
    { id: 'st_graduate', axis: 'work', tone: 'pos', severity: 3, stages: ['student'], minAge: 21, maxAge: 33, effects: { isStudent: false, nextStage: 'jobseek' }, tag: 'graduate', once: true,
      text: function () { return '졸업 논문 최종 심사를 통과해 학위 취득과 졸업을 확정했다.'; } },
    { id: 'st_probation', axis: 'work', tone: 'neg', severity: 2, stages: ['student'], minAge: 19, maxAge: 32, tag: 'gpa_drop', once: true,
      text: function () { return '전공 필수 과목 낙제와 평점 하락으로 학사경고 통지를 받았다.'; } },
    { id: 'st_major_change', axis: 'work', tone: 'neu', severity: 2, stages: ['student'], minAge: 19, maxAge: 27, tag: 'major_change', once: true,
      text: function () { return '진로 재설정을 위해 전과 신청을 완료하고 다음 학기 전공을 변경했다.'; } },
    { id: 'st_leave_absence', axis: 'work', tone: 'neu', severity: 2, stages: ['student'], minAge: 19, maxAge: 30, tag: 'leave', once: true,
      text: function (c) { return '자격증 준비와 현장 경험을 위해 ' + pickOne(c.rng, ['1학기', '1년']) + ' 일반 휴학계를 제출했다.'; } },

    // TEEN (중·고등학생 전용)
    { id: 'tn_grade_jump', axis: 'work', tone: 'pos', severity: 2, stages: ['teen'], minAge: 13, maxAge: 19, tag: 'school_grade',
      text: function (c) { return '기말고사 평균 점수가 직전 시험보다 ' + rngApi.randInt(c.rng, 8, 16) + '점 상승하며 전교 석차가 크게 올랐다.'; } },
    { id: 'tn_mock_up', axis: 'work', tone: 'pos', severity: 2, stages: ['teen'], minAge: 15, maxAge: 19, tag: 'mock_up',
      text: function (c) { return '전국연합 모의고사에서 국어·수학·영어 주요 과목 등급이 총 ' + rngApi.randInt(c.rng, 2, 4) + '등급 상승했다.'; } },
    { id: 'tn_award', axis: 'work', tone: 'pos', severity: 2, stages: ['teen'], minAge: 13, maxAge: 19, tag: 'school_award',
      text: function (c) { return '교내 ' + pickOne(c.rng, ['과학 탐구대회', '영어 말하기 대회', '수학 경시대회', '코딩 해커톤']) + '에서 금상을 수상했다.'; } },
    { id: 'tn_leader', axis: 'relation', tone: 'pos', severity: 2, stages: ['teen'], minAge: 13, maxAge: 19, tag: 'school_role', once: true,
      text: function (c) { return pickOne(c.rng, ['동아리 부장', '학급 반장', '학생회 부회장']) + ' 선거에 당선돼 공식 임기를 시작했다.'; } },
    { id: 'tn_univ_pass', axis: 'work', tone: 'pos', severity: 3, stages: ['teen'], minAge: 17, maxAge: 19, effects: { isTeen: false, isStudent: true, nextStage: 'student' }, tag: 'univ_enter', once: true,
      text: function () { return '지망하던 대학교 수시 전형에 최종 합격해 입학 등록을 마쳤다.'; } },
    { id: 'tn_grade_drop', axis: 'work', tone: 'neg', severity: 2, stages: ['teen'], minAge: 13, maxAge: 19, tag: 'school_drop',
      text: function (c) { return '중간고사 주요 과목 성적이 직전 학기보다 ' + rngApi.randInt(c.rng, 10, 18) + '점 하락해 학습 계획을 전면 수정했다.'; } },
    { id: 'tn_exam_sick', axis: 'health', tone: 'neg', severity: 2, stages: ['teen'], minAge: 13, maxAge: 19, tag: 'sick_exam', once: true,
      text: function (c) { return '고열과 독감 판정으로 ' + rngApi.randInt(c.rng, 4, 7) + '일간 등교하지 못하고 시험 대비 일정이 어긋났다.'; } },
    { id: 'tn_ankle_cast', axis: 'health', tone: 'neg', severity: 2, stages: ['teen'], minAge: 13, maxAge: 19, tag: 'injury_teen', once: true,
      text: function (c) { return '체육 활동 중 발목 인대가 손상돼 ' + rngApi.randInt(c.rng, 3, 5) + '주간 반깁스 치료를 받았다.'; } },
    { id: 'tn_transfer', axis: 'relation', tone: 'neu', severity: 3, stages: ['teen'], minAge: 13, maxAge: 18, tag: 'transfer_school', once: true,
      text: function () { return '가족 이사가 확정되면서 다른 지역 학교로 전학 절차를 마쳤다.'; } },
    { id: 'tn_brace_start', axis: 'health', tone: 'neu', severity: 1, stages: ['teen'], minAge: 13, maxAge: 18, tag: 'dental_teen', once: true,
      text: function (c) { return '치과 정밀 검진 후 ' + rStep(c.rng, 18, 24, 6) + '개월 치아 교정 치료를 시작했다.'; } },
    { id: 'tn_save_goal', axis: 'finance', tone: 'pos', severity: 1, stages: ['teen'], minAge: 13, maxAge: 19, tag: 'teen_save', once: true,
      text: function (c) { return '모아 둔 용돈과 상금으로 ' + josa.formatKRW(rStep(c.rng, 40, 120, 20)) + '을 마련해 본인 명의 통장에 입금했다.'; } },
    { id: 'tn_friend_break', axis: 'relation', tone: 'neg', severity: 2, stages: ['teen'], minAge: 13, maxAge: 19, tag: 'friend_end',
      text: function () { return '금전 문제와 말실수로 친하게 지내던 친구와 갈등이 커져 연락을 끊었다.'; } },
    { id: 'tn_track_change', axis: 'work', tone: 'neu', severity: 2, stages: ['teen'], minAge: 14, maxAge: 18, tag: 'track_switch', once: true,
      text: function () { return '진로 상담 끝에 희망 전공 계열을 변경하고 선택 과목을 새로 확정했다.'; } },
    { id: 'tn_univ_enter_check', axis: 'work', tone: 'pos', severity: 3, stages: ['teen'], minAge: 18, maxAge: 19, effects: { isTeen: false, isStudent: true, nextStage: 'student' }, tag: 'univ_enter_2', once: true,
      text: function () { return '정시 추가 합격 통보를 받아 대학교 진학을 확정했다.'; } },

    // FINANCE
    { id: 'fn_emergency_hit', axis: 'finance', tone: 'pos', severity: 2, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 20, maxAge: 70, tag: 'savings_hit', once: true,
      text: function (c) { return '만기 적금과 여유 자금을 합쳐 비상금 ' + josa.formatKRW(rStep(c.rng, 1000, 3000, 200)) + '을 확보했다.'; } },
    { id: 'fn_invest_gain', axis: 'finance', tone: 'pos', severity: 2, stages: ['worker', 'business', 'student'], minAge: 20, maxAge: 70, tag: 'invest_gain',
      text: function (c) { return '보유하던 주식·ETF 일부를 매도해 ' + josa.formatKRW(rStep(c.rng, 300, 1800, 100)) + '의 실현 수익을 확정했다.'; } },
    { id: 'fn_tax_refund', axis: 'finance', tone: 'pos', severity: 1, stages: ['worker', 'business'], minAge: 22, maxAge: 68, tag: 'refund',
      text: function (c) { return (c.stage === 'business' ? '종합소득세' : '연말정산') + ' 확정 신고 결과 ' + josa.formatKRW(rStep(c.rng, 80, 320, 20)) + '을 환급받았다.'; } },
    { id: 'fn_debt_paid_off', axis: 'finance', tone: 'pos', severity: 3, stages: ['worker', 'business', 'jobseek'], minAge: 22, maxAge: 70, requires: { hasDebt: true }, effects: { hasDebt: false }, tag: 'debt_done', once: true,
      text: function () { return '상환 중이던 대출 원금 잔액을 전액 갚고 부채 상환을 마무리했다.'; } },
    { id: 'fn_house_lottery', axis: 'finance', tone: 'pos', severity: 3, stages: ['worker', 'business'], minAge: 26, maxAge: 65, forbids: { ownsHome: true }, effects: { ownsHome: true, hasDebt: true }, tag: 'home_buy', once: true,
      text: function (c) { return '주택 청약 당첨 통보를 받고 계약금 ' + josa.formatKRW(rStep(c.rng, 3000, 6000, 500)) + ' 납부 계약을 진행했다.'; } },
    { id: 'fn_car_buy', axis: 'finance', tone: 'neu', severity: 2, stages: ['worker', 'business'], minAge: 23, maxAge: 68, requires: { hasLicense: true }, forbids: { hasCar: true }, effects: { hasCar: true, hasDebt: true }, tag: 'car_buy', once: true,
      text: function (c) { return '중고 준중형 승용차를 ' + josa.formatKRW(rStep(c.rng, 1200, 2400, 150)) + '에 구매하고 36개월 할부 약정을 맺었다.'; } },
    { id: 'fn_invest_loss', axis: 'finance', tone: 'neg', severity: 2, stages: ['worker', 'business', 'student'], minAge: 20, maxAge: 70, tag: 'invest_loss',
      text: function (c) { return '급락 장세에서 보유 자산을 손절 매도해 ' + josa.formatKRW(rStep(c.rng, 250, 1400, 50)) + '의 손실이 확정됐다.'; } },
    { id: 'fn_scam_loss', axis: 'finance', tone: 'neg', severity: 3, stages: ['worker', 'business', 'jobseek', 'student'], minAge: 20, maxAge: 70, tag: 'scam', once: true,
      text: function (c) { return pickOne(c.rng, ['중고거래 사기', '보이스피싱']) + ' 피해를 당해 ' + josa.formatKRW(rStep(c.rng, 120, 600, 40)) + '이 손실 처리됐다.'; } },
    { id: 'fn_deposit_dispute', axis: 'finance', tone: 'neg', severity: 3, stages: ['worker', 'business', 'student'], minAge: 21, maxAge: 65, requires: { livesAlone: true }, tag: 'deposit_issue', once: true,
      text: function (c) { return '임대인 자금 사정으로 ' + pickOne(c.rng, ['전세 보증금', '월세 보증금']) + ' 반환이 지연돼 내용증명을 발송했다.'; } },
    { id: 'fn_car_repair', axis: 'finance', tone: 'neg', severity: 2, stages: ['worker', 'business'], minAge: 22, maxAge: 70, requires: { hasCar: true }, tag: 'car_fix',
      text: function (c) { return '차량 접촉사고 처리와 부품 교체로 수리비 ' + josa.formatKRW(rStep(c.rng, 90, 320, 30)) + '을 지출했다.'; } },
    { id: 'fn_new_loan', axis: 'finance', tone: 'neg', severity: 2, stages: ['worker', 'business'], minAge: 22, maxAge: 65, forbids: { hasDebt: true }, effects: { hasDebt: true }, tag: 'loan_open', once: true,
      text: function (c) { return '급한 주거·사업 자금 확보를 위해 시중은행에서 ' + josa.formatKRW(rStep(c.rng, 1500, 4000, 500)) + ' 신용대출을 실행했다.'; } },
    { id: 'fn_rent_hike', axis: 'finance', tone: 'neg', severity: 2, stages: ['worker', 'business', 'student'], minAge: 21, maxAge: 65, requires: { livesAlone: true }, tag: 'rent_up',
      text: function (c) { return '재계약 협상에서 월세가 ' + rStep(c.rng, 10, 25, 5) + '만 원 인상되는 조건으로 계약을 갱신했다.'; } },
    { id: 'fn_major_device', axis: 'finance', tone: 'neu', severity: 1, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 19, maxAge: 70, tag: 'device_buy',
      text: function (c) { return '고장 난 주력 노트북을 폐기하고 ' + josa.formatKRW(rStep(c.rng, 180, 320, 20)) + '짜리 새 작업용 장비로 교체했다.'; } },

    // RELATIONSHIPS
    { id: 'rl_dating_start', axis: 'relation', tone: 'pos', severity: 3, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 20, maxAge: 60, forbids: { inRelationship: true, isMarried: true }, effects: { inRelationship: true }, tag: 'dating', cooldownPeriods: 2,
      text: function () { return '지인 소개로 만난 상대와 정식 교제를 시작했다.'; } },
    { id: 'rl_marriage', axis: 'relation', tone: 'pos', severity: 3, stages: ['worker', 'business'], minAge: 25, maxAge: 55, requires: { inRelationship: true }, forbids: { isMarried: true }, effects: { isMarried: true, livesAlone: false }, tag: 'marriage', once: true,
      text: function () { return '양가 상견례를 마치고 결혼식과 혼인신고를 완료했다.'; } },
    { id: 'rl_child_birth', axis: 'relation', tone: 'pos', severity: 3, stages: ['worker', 'business'], minAge: 26, maxAge: 46, requires: { isMarried: true }, tag: 'baby', once: true,
      text: function () { return '자녀가 출생하면서 육아휴직과 가족 수당 신청 절차를 마쳤다.'; } },
    { id: 'rl_pet_adopt', axis: 'relation', tone: 'pos', severity: 2, stages: ['worker', 'business', 'student'], minAge: 20, maxAge: 65, forbids: { hasPet: true }, effects: { hasPet: true }, tag: 'pet', once: true,
      text: function () { return '유기동물 입양 심사를 통과해 반려동물과 함께 살기 시작했다.'; } },
    { id: 'rl_breakup', axis: 'relation', tone: 'neg', severity: 3, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 20, maxAge: 60, requires: { inRelationship: true }, forbids: { isMarried: true }, effects: { inRelationship: false }, tag: 'breakup', cooldownPeriods: 2,
      text: function () { return '성격과 향후 계획 차이로 교제하던 연인과 결별했다.'; } },
    { id: 'rl_parent_care', axis: 'relation', tone: 'neg', severity: 3, stages: ['worker', 'business', 'jobseek'], minAge: 23, maxAge: 65, tag: 'parent_sick', once: true,
      text: function (c) { return '부모님이 갑작스럽게 입원 치료를 받게 되면서 주 ' + rngApi.randInt(c.rng, 2, 4) + '회 간병 일정을 맡았다.'; } },
    { id: 'rl_money_conflict', axis: 'relation', tone: 'neg', severity: 2, stages: ['worker', 'business'], minAge: 22, maxAge: 65, tag: 'rel_conflict', once: true,
      text: function () { return '친구의 금전 차용 요청을 거절한 뒤 10년 넘은 친분 관계가 단절됐다.'; } },
    { id: 'rl_cohabit', axis: 'relation', tone: 'neu', severity: 2, stages: ['worker', 'business'], minAge: 23, maxAge: 50, requires: { inRelationship: true }, forbids: { isMarried: true }, tag: 'cohabit', once: true,
      text: function () { return '교제 중인 연인과 생활비를 분담하는 조건으로 동거를 시작했다.'; } },
    { id: 'rl_pet_vet', axis: 'finance', tone: 'neg', severity: 2, stages: ['worker', 'business', 'student'], minAge: 20, maxAge: 65, requires: { hasPet: true }, tag: 'pet_vet',
      text: function (c) { return '반려동물의 긴급 수술과 입원으로 병원비 ' + josa.formatKRW(rStep(c.rng, 140, 420, 40)) + '을 지출했다.'; } },

    // HEALTH & LIVING
    { id: 'hl_weight_loss', axis: 'health', tone: 'pos', severity: 2, stages: ['worker', 'business', 'student', 'jobseek', 'teen'], minAge: 15, maxAge: 75, tag: 'diet_win', once: true,
      text: function (c) { return rStep(c.rng, 4, 9, 1) + '개월간 식단과 유산소 운동을 병행해 체중 ' + rngApi.randInt(c.rng, 6, 13) + 'kg을 감량했다.'; } },
    { id: 'hl_checkup_clear', axis: 'health', tone: 'pos', severity: 2, stages: ['worker', 'business', 'jobseek'], minAge: 25, maxAge: 75, tag: 'checkup_ok',
      text: function () { return '종합 건강검진에서 추적 관찰 중이던 간·콜레스테롤 수치가 모두 정상 범위로 회복됐다.'; } },
    { id: 'hl_marathon', axis: 'health', tone: 'pos', severity: 2, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 19, maxAge: 65, tag: 'race', once: true,
      text: function () { return '공식 하프 마라톤 대회(21.1km)에 참가해 완주 기록증을 받았다.'; } },
    { id: 'hl_disc_diag', axis: 'health', tone: 'neg', severity: 3, stages: ['worker', 'business', 'jobseek', 'student'], minAge: 20, maxAge: 75, tag: 'disc', once: true,
      text: function (c) { return 'MRI 검사에서 급성 허리 디스크 진단을 받고 ' + rngApi.randInt(c.rng, 2, 4) + '주간 집중 시술과 치료를 진행했다.'; } },
    { id: 'hl_surgery_hosp', axis: 'health', tone: 'neg', severity: 3, stages: ['worker', 'business', 'student', 'jobseek', 'teen'], minAge: 14, maxAge: 75, tag: 'surgery', once: true,
      text: function (c) { return '급성 맹장염으로 응급실에 이송돼 수술을 받고 ' + rngApi.randInt(c.rng, 4, 7) + '일간 입원했다.'; } },
    { id: 'hl_traffic_acc', axis: 'health', tone: 'neg', severity: 3, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 19, maxAge: 75, tag: 'traffic', once: true,
      text: function (c) { return (c.stage === 'worker' ? '출퇴근길' : '이동 중') + ' 교통사고로 전치 ' + rngApi.randInt(c.rng, 3, 6) + '주 진단을 받고 통원 치료와 보험 합의를 진행했다.'; } },
    { id: 'hl_dental_big', axis: 'health', tone: 'neg', severity: 2, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 20, maxAge: 75, tag: 'dental', once: true,
      text: function (c) { return '치아 균열이 확인돼 발치 후 임플란트 시술을 시작하며 ' + josa.formatKRW(rStep(c.rng, 120, 260, 20)) + '을 지출했다.'; } },
    { id: 'hl_burnout_leave', axis: 'health', tone: 'neg', severity: 3, stages: ['worker'], minAge: 23, maxAge: 62, requires: { hasJob: true }, tag: 'burnout', once: true,
      text: function (c) { return '심한 수면 장애와 번아웃 진단으로 회사에 ' + rngApi.randInt(c.rng, 1, 2) + '개월 병가 휴직을 신청했다.'; } },
    { id: 'hl_lasik', axis: 'health', tone: 'neu', severity: 2, stages: ['worker', 'business', 'student', 'jobseek'], minAge: 19, maxAge: 42, tag: 'lasik', once: true,
      text: function () { return '시력교정술을 받아 안경·렌즈 착용을 중단했다.'; } },
    { id: 'hl_license_get', axis: 'health', tone: 'pos', severity: 2, stages: ['student', 'jobseek', 'worker'], minAge: 19, maxAge: 55, forbids: { hasLicense: true }, effects: { hasLicense: true }, tag: 'license', once: true,
      text: function () { return '도로주행 시험에 합격해 2종 보통 운전면허를 취득했다.'; } },
    { id: 'hl_move_solo', axis: 'health', tone: 'neu', severity: 3, stages: ['worker', 'business', 'student'], minAge: 20, maxAge: 45, forbids: { livesAlone: true, isMarried: true }, effects: { livesAlone: true }, tag: 'move_solo', once: true,
      text: function (c) { return '본가에서 독립해 ' + (c.stage === 'student' ? '학교' : '직장') + '에서 통근 ' + rStep(c.rng, 15, 35, 5) + '분 거리 오피스텔로 이사했다.'; } },
    { id: 'hl_move_upgrade', axis: 'health', tone: 'pos', severity: 2, stages: ['worker', 'business'], minAge: 22, maxAge: 65, requires: { livesAlone: true }, tag: 'move_up', cooldownPeriods: 3,
      text: function (c) { return '계약 만료와 동시에 기존보다 넓은 투룸 전세로 이사하며 통근 시간을 ' + rStep(c.rng, 20, 40, 5) + '분 줄였다.'; } },
    { id: 'hl_move_home', axis: 'health', tone: 'neg', severity: 2, stages: ['worker', 'jobseek', 'student'], minAge: 20, maxAge: 45, requires: { livesAlone: true }, forbids: { isMarried: true }, effects: { livesAlone: false }, tag: 'move_back', once: true,
      text: function () { return '주거비 절감을 위해 원룸 계약을 해지하고 본가로 복귀했다.'; } },
    { id: 'hl_chronic_dx', axis: 'health', tone: 'neg', severity: 2, stages: ['worker', 'business', 'jobseek'], minAge: 26, maxAge: 75, tag: 'chronic', once: true,
      text: function (c) { return '내과 정밀 검사에서 ' + pickOne(c.rng, ['경계성 고혈압', '고지혈증', '만성 역류성 식도염']) + ' 진단을 받고 정기 처방약을 복용하기 시작했다.'; } }
  ];

  var EVENT_META = {
    // WORKER (16)
    wk_promo_lead: { annualProb: 0.07, allowedMonths: [1, 2, 3, 7], label: '팀장·파트장 승진' },
    wk_job_change_raise: { annualProb: 0.14, allowedMonths: null, label: '연봉 인상 이직 계약' },
    wk_salary_jump: { annualProb: 0.38, allowedMonths: [1, 2, 3, 4], label: '연봉 협상 기본급 인상' },
    wk_bonus_award: { annualProb: 0.22, allowedMonths: [12, 1, 2], label: '사내 우수사원 표창·포상금' },
    wk_cert_pass: { annualProb: 0.20, allowedMonths: null, label: '직무·국가기술자격 최종 합격' },
    wk_launch_done: { annualProb: 0.26, allowedMonths: null, label: '총괄 신규 서비스 정식 출시' },
    wk_overseas_trip: { annualProb: 0.05, allowedMonths: null, label: '해외 지사 파견 출장 선정' },
    wk_dev_perf: { annualProb: 0.24, allowedMonths: null, label: '핵심 API 성능 개선 배포' },
    wk_resign_quit: { annualProb: 0.08, allowedMonths: null, label: '사직서 제출 및 퇴사 확정' },
    wk_layoff_end: { annualProb: 0.025, allowedMonths: [11, 12, 1, 2], label: '조직 축소 권고사직 통보' },
    wk_dev_outage: { annualProb: 0.16, allowedMonths: null, label: '결제 서버 운영 장애 복구' },
    wk_eval_low: { annualProb: 0.10, allowedMonths: [11, 12, 1], label: '인사 평가 하위 등급·성과급 제외' },
    wk_proj_cancel: { annualProb: 0.11, allowedMonths: null, label: '주력 프로젝트 전면 중단' },
    wk_dept_transfer: { annualProb: 0.13, allowedMonths: [1, 2, 7], label: '조직 개편 부서·직무 이동' },
    wk_remote_change: { annualProb: 0.10, allowedMonths: null, label: '전면 출근제 근무 규정 전환' },
    wk_side_start: { annualProb: 0.12, allowedMonths: null, label: '개인 프로젝트 첫 유료 고객 확보' },

    // JOBSEEKER (7)
    js_final_hire: { annualProb: 0.42, allowedMonths: [3, 4, 5, 9, 10, 11], label: '정규직 최종 합격·입사 확정' },
    js_intern_pass: { annualProb: 0.28, allowedMonths: [1, 2, 6, 7], label: '전환형 인턴십 합격' },
    js_written_pass: { annualProb: 0.34, allowedMonths: [3, 4, 5, 9, 10, 11], label: '채용 필기시험 합격' },
    js_final_reject: { annualProb: 0.48, allowedMonths: [3, 4, 5, 9, 10, 11], label: '1순위 기업 최종 면접 불합격' },
    js_exam_fail_narrow: { annualProb: 0.30, allowedMonths: null, label: '국가시험 근소 점수 탈락' },
    js_pivot_track: { annualProb: 0.15, allowedMonths: null, label: '국비 교육 등록 및 진로 전환' },
    js_short_contract: { annualProb: 0.22, allowedMonths: null, label: '기간제 계약직 취업' },

    // BUSINESS (8)
    biz_big_contract: { annualProb: 0.25, allowedMonths: null, label: '신규 법인 고객 본계약 체결' },
    biz_rev_milestone: { annualProb: 0.18, allowedMonths: null, label: '창업 후 첫 월 매출 목표 돌파' },
    biz_corp_convert: { annualProb: 0.08, allowedMonths: [1, 2, 3], label: '법인사업자 전환·정직원 채용' },
    biz_client_loss: { annualProb: 0.14, allowedMonths: null, label: '주력 거래처 계약 해지' },
    biz_tax_penalty: { annualProb: 0.06, allowedMonths: [5, 6], label: '세무 정산 누락 가산세 납부' },
    biz_unpaid_delay: { annualProb: 0.15, allowedMonths: null, label: '거래처 대금 미수·지급명령 신청' },
    biz_close_pivot: { annualProb: 0.05, allowedMonths: null, label: '사업자 폐업 신고·재취업 전환' },
    biz_office_open: { annualProb: 0.11, allowedMonths: null, label: '단독 작업실 신규 계약' },

    // STUDENT (7)
    st_scholar: { annualProb: 0.24, allowedMonths: [3, 9], label: '성적 우수 등록금 장학금 수령' },
    st_contest_win: { annualProb: 0.14, allowedMonths: null, label: '전국 대학생 공모전 우수상 수상' },
    st_exchange_pass: { annualProb: 0.07, allowedMonths: [4, 5, 10, 11], label: '해외 교환학생 파견 선발' },
    st_graduate: { annualProb: 0.32, allowedMonths: [2, 8], label: '졸업 논문 통과·학위 취득 확정' },
    st_probation: { annualProb: 0.06, allowedMonths: [1, 7], label: '학사경고 통지' },
    st_major_change: { annualProb: 0.08, allowedMonths: [1, 2, 7, 8], label: '전과 신청 완료·전공 변경' },
    st_leave_absence: { annualProb: 0.14, allowedMonths: [2, 8], label: '일반 휴학계 제출' },

    // TEEN (14)
    tn_grade_jump: { annualProb: 0.26, allowedMonths: [6, 7, 12], label: '기말고사 평균 점수 대폭 상승' },
    tn_mock_up: { annualProb: 0.42, allowedMonths: [3, 6, 9, 10], label: '모의고사 주요 과목 등급 상승' },
    tn_award: { annualProb: 0.16, allowedMonths: null, label: '교내 경진대회 금상 수상' },
    tn_leader: { annualProb: 0.14, allowedMonths: [3, 9], label: '학급·학생회·동아리 임원 당선' },
    tn_univ_pass: { annualProb: 0.55, allowedMonths: [9, 10, 11, 12], label: '대학교 수시 전형 최종 합격' },
    tn_grade_drop: { annualProb: 0.22, allowedMonths: [4, 5, 10, 11], label: '중간고사 주요 과목 성적 하락' },
    tn_exam_sick: { annualProb: 0.14, allowedMonths: [4, 5, 10, 11, 12], label: '독감 결석으로 시험 일정 차질' },
    tn_ankle_cast: { annualProb: 0.07, allowedMonths: null, label: '체육 활동 발목 인대 손상·반깁스' },
    tn_transfer: { annualProb: 0.04, allowedMonths: [2, 3, 8, 9], label: '가족 이사로 인한 전학 완료' },
    tn_brace_start: { annualProb: 0.09, allowedMonths: [1, 2, 7, 8], label: '치아 교정 치료 시작' },
    tn_save_goal: { annualProb: 0.20, allowedMonths: null, label: '용돈·상금 저축 목표 달성' },
    tn_friend_break: { annualProb: 0.12, allowedMonths: null, label: '친한 친구와 갈등 후 연락 단절' },
    tn_track_change: { annualProb: 0.10, allowedMonths: [3, 8, 9], label: '희망 전공 계열·선택 과목 변경' },
    tn_univ_enter_check: { annualProb: 0.22, allowedMonths: [1, 2], label: '정시 추가 합격·대학 진학 확정' },

    // FINANCE (13)
    fn_emergency_hit: { annualProb: 0.26, allowedMonths: null, label: '비상금 목돈 확보 달성' },
    fn_invest_gain: { annualProb: 0.28, allowedMonths: null, label: '주식·ETF 실현 수익 확정' },
    fn_tax_refund: { annualProb: 0.55, allowedMonths: [1, 2, 5], label: '연말정산·종소세 환급 수령' },
    fn_debt_paid_off: { annualProb: 0.12, allowedMonths: null, label: '대출 원금 전액 상환 완료' },
    fn_house_lottery: { annualProb: 0.008, allowedMonths: null, label: '주택 청약 당첨 및 계약' },
    fn_car_buy: { annualProb: 0.08, allowedMonths: null, label: '중고 승용차 구매·할부 약정' },
    fn_invest_loss: { annualProb: 0.24, allowedMonths: null, label: '보유 자산 손절 매도 손실 확정' },
    fn_scam_loss: { annualProb: 0.012, allowedMonths: null, label: '중고거래 사기·보이스피싱 피해' },
    fn_deposit_dispute: { annualProb: 0.035, allowedMonths: null, label: '임대 보증금 반환 지연·내용증명' },
    fn_car_repair: { annualProb: 0.15, allowedMonths: null, label: '차량 접촉사고·수리비 지출' },
    fn_new_loan: { annualProb: 0.07, allowedMonths: null, label: '신용대출 신규 실행' },
    fn_rent_hike: { annualProb: 0.22, allowedMonths: null, label: '월세 재계약 인상 갱신' },
    fn_major_device: { annualProb: 0.16, allowedMonths: null, label: '주력 작업용 노트북 교체' },

    // RELATIONSHIPS (9)
    rl_dating_start: { annualProb: 0.22, allowedMonths: null, label: '지인 소개로 정식 교제 시작' },
    rl_marriage: { annualProb: 0.07, allowedMonths: [4, 5, 9, 10, 11], label: '결혼식 및 혼인신고 완료' },
    rl_child_birth: { annualProb: 0.08, allowedMonths: null, label: '자녀 출생·육아휴직 신청' },
    rl_pet_adopt: { annualProb: 0.05, allowedMonths: null, label: '반려동물 입양' },
    rl_breakup: { annualProb: 0.14, allowedMonths: null, label: '교제 중인 연인과 결별' },
    rl_parent_care: { annualProb: 0.04, allowedMonths: null, label: '부모님 입원 간병 일정 발생' },
    rl_money_conflict: { annualProb: 0.04, allowedMonths: null, label: '지인 금전 거절 후 관계 단절' },
    rl_cohabit: { annualProb: 0.09, allowedMonths: null, label: '연인과 생활비 분담 동거 시작' },
    rl_pet_vet: { annualProb: 0.14, allowedMonths: null, label: '반려동물 긴급 수술·병원비 지출' },

    // HEALTH & LIVING (14)
    hl_weight_loss: { annualProb: 0.18, allowedMonths: null, label: '식단·운동 체중 감량 달성' },
    hl_checkup_clear: { annualProb: 0.25, allowedMonths: [3, 4, 5, 9, 10, 11], label: '건강검진 추적 수치 정상 회복' },
    hl_marathon: { annualProb: 0.05, allowedMonths: [3, 4, 5, 10, 11], label: '하프 마라톤 공식 완주' },
    hl_disc_diag: { annualProb: 0.03, allowedMonths: null, label: '급성 허리 디스크 진단·집중 치료' },
    hl_surgery_hosp: { annualProb: 0.015, allowedMonths: null, label: '급성 맹장염 응급 수술·입원' },
    hl_traffic_acc: { annualProb: 0.02, allowedMonths: null, label: '교통사고 통원 치료·보험 합의' },
    hl_dental_big: { annualProb: 0.05, allowedMonths: null, label: '치아 발치·임플란트 시술 지출' },
    hl_burnout_leave: { annualProb: 0.04, allowedMonths: null, label: '수면 장애·번아웃 병가 휴직' },
    hl_lasik: { annualProb: 0.06, allowedMonths: null, label: '시력교정술 완료' },
    hl_license_get: { annualProb: 0.12, allowedMonths: null, label: '2종 보통 운전면허 취득' },
    hl_move_solo: { annualProb: 0.14, allowedMonths: [2, 3, 8, 9], label: '본가 독립·오피스텔 이사' },
    hl_move_upgrade: { annualProb: 0.10, allowedMonths: null, label: '넓은 투룸 전세로 확장 이사' },
    hl_move_home: { annualProb: 0.06, allowedMonths: null, label: '원룸 계약 해지·본가 복귀' },
    hl_chronic_dx: { annualProb: 0.07, allowedMonths: null, label: '만성 대사 질환 진단·정기 처방' }
  };

  for (var mi = 0; mi < CATALOG.length; mi++) {
    var metaItem = EVENT_META[CATALOG[mi].id];
    if (metaItem) {
      CATALOG[mi].label = metaItem.label;
      CATALOG[mi].annualProb = metaItem.annualProb;
      CATALOG[mi].allowedMonths = metaItem.allowedMonths ? metaItem.allowedMonths.slice() : null;
      if (metaItem.domains && !CATALOG[mi].domains) CATALOG[mi].domains = metaItem.domains.slice();
    } else {
      CATALOG[mi].label = CATALOG[mi].label || CATALOG[mi].id;
      CATALOG[mi].annualProb = CATALOG[mi].annualProb || 0.10;
      CATALOG[mi].allowedMonths = CATALOG[mi].allowedMonths || null;
    }
  }

  // Causal chain links: when `from` occurred within `withinPeriods`, multiply hazard/weight of `to`
  var BASE_CAUSAL_LINKS = [
    { from: 'wk_promo_lead', to: 'wk_salary_jump', mult: 1.85, withinPeriods: 2, note: '승진 이후 연봉 재협상 상승' },
    { from: 'wk_job_change_raise', to: 'fn_invest_gain', mult: 1.35, withinPeriods: 2, note: '이직 보상 증가로 투자 여력 확대' },
    { from: 'wk_layoff_end', to: 'fn_new_loan', mult: 1.90, withinPeriods: 2, note: '공백기 생활비 방어 대출' },
    { from: 'wk_layoff_end', to: 'js_final_hire', mult: 1.55, withinPeriods: 2, note: '재취업 전환 가속' },
    { from: 'wk_layoff_end', to: 'hl_burnout_leave', mult: 1.40, withinPeriods: 1, note: '실직 스트레스 누적' },
    { from: 'wk_cert_pass', to: 'wk_promo_lead', mult: 1.45, withinPeriods: 2, note: '자격 취득이 승진 평가에 기여' },
    { from: 'wk_cert_pass', to: 'wk_job_change_raise', mult: 1.50, withinPeriods: 2, note: '자격 취득 후 이직 성공률 상승' },
    { from: 'wk_dev_outage', to: 'wk_eval_low', mult: 1.65, withinPeriods: 1, note: '대형 장애 후 인사 평가 하락 위험' },
    { from: 'biz_big_contract', to: 'fn_tax_bill', mult: 1.75, withinPeriods: 1, note: '매출 급증에 따른 세금 부담 증가' },
    { from: 'biz_big_contract', to: 'fn_invest_gain', mult: 1.30, withinPeriods: 2, note: '잉여 현금 투자 확대' },
    { from: 'biz_client_loss', to: 'biz_unpaid_delay', mult: 1.50, withinPeriods: 1, note: '거래처 이탈 시 미수금 동반 위험' },
    { from: 'rl_dating_start', to: 'rl_cohabit', mult: 1.80, withinPeriods: 3, note: '교제 지속 후 동거 전환' },
    { from: 'rl_dating_start', to: 'rl_marriage', mult: 1.50, withinPeriods: 4, note: '교제 안정 후 결혼 검토' },
    { from: 'rl_cohabit', to: 'rl_marriage', mult: 2.10, withinPeriods: 3, note: '동거 이후 결혼 이행 가속' },
    { from: 'rl_marriage', to: 'rl_child_birth', mult: 2.40, withinPeriods: 3, note: '혼인 이후 출산 전환' },
    { from: 'rl_marriage', to: 'fn_home_buy', mult: 1.75, withinPeriods: 4, note: '신혼 가구 주택 매수 수요' },
    { from: 'fn_debt_paid_off', to: 'fn_invest_gain', mult: 1.45, withinPeriods: 2, note: '부채 상환 후 투자 여유 확보' },
    { from: 'fn_home_buy', to: 'fn_new_loan', mult: 1.60, withinPeriods: 1, note: '매수 자금 조달 대출 수반' },
    { from: 'hl_move_solo', to: 'hl_move_upgrade', mult: 1.55, withinPeriods: 4, note: '독립 후 주거 상향 이동' },
    { from: 'hl_license_get', to: 'fn_car_buy', mult: 1.85, withinPeriods: 3, note: '면허 취득 후 차량 구매 검토' },
    { from: 'hl_chronic_dx', to: 'hl_checkup_clear', mult: 1.40, withinPeriods: 3, note: '정밀 진단 후 관리·호전 가능' },
    { from: 'tn_univ_pass', to: 'st_scholar', mult: 1.50, withinPeriods: 2, note: '입학 직후 장학 도전' },
    { from: 'js_final_hire', to: 'hl_move_solo', mult: 1.60, withinPeriods: 2, note: '취업 후 직장 인근 독립' },
    { from: 'dev_oss_star', to: 'dev_conf_talk', mult: 1.90, withinPeriods: 2, note: '오픈소스 성과로 컨퍼런스 연사 초청' },
    { from: 'dev_cloud_cost_cut', to: 'wk_bonus_award', mult: 1.50, withinPeriods: 1, note: '비용 절감 성과로 인센티브' },
    { from: 'des_portfolio_viral', to: 'des_freelance_retainer', mult: 1.85, withinPeriods: 2, note: '포트폴리오 반응으로 리테이너 계약' },
    { from: 'fin_etf_dividend_milestone', to: 'fin_rebalance_win', mult: 1.35, withinPeriods: 2, note: '배당 재투자·리밸런싱 선순환' },
    { from: 'hlt_marathon_finish', to: 'hl_checkup_clear', mult: 1.60, withinPeriods: 2, note: '유산소 습관화로 검진 수치 정상화' },
    { from: 'wrt_newsletter_1k', to: 'wrt_book_contract', mult: 2.20, withinPeriods: 3, note: '구독자 기반으로 출판 계약' },
    { from: 'mov_overseas_visa', to: 'mov_overseas_settle', mult: 2.60, withinPeriods: 2, note: '비자 승인 이후 해외 정착' },
    { from: 'fam_child_school', to: 'fam_parents_care', mult: 1.25, withinPeriods: 3, note: '가구 생애주기 돌봄 부담 병행' }
  ];

  var PLUGINS = []; // [{ packName, domain, entry }]
  var CUSTOM_CAUSAL_LINKS = [];
  var PACK_META = {}; // { packName: { domain, label, count } }

  function normalizeEntry(entry, packName, defaultDomain) {
    return Object.assign({
      annualProb: 0.12,
      allowedMonths: null,
      severity: 2,
      domains: defaultDomain ? [defaultDomain] : (entry.domains || null),
      label: entry.label || entry.id,
      _pack: packName
    }, entry);
  }

  function registerPool(arg1, arg2, arg3) {
    var packName = 'plugin_default';
    var items = [];
    var meta = {};
    if (typeof arg1 === 'string') {
      packName = arg1;
      items = Array.isArray(arg2) ? arg2 : [];
      meta = (arg3 && typeof arg3 === 'object') ? arg3 : {};
    } else if (arg1 && typeof arg1 === 'object' && Array.isArray(arg1.events)) {
      packName = arg1.name || arg1.packName || ('pack_' + (PLUGINS.length + 1));
      items = arg1.events;
      meta = arg1;
    } else if (Array.isArray(arg1)) {
      packName = 'legacy_pack_' + (Object.keys(PACK_META).length + 1);
      items = arg1;
    } else {
      return 0;
    }

    // Replace existing pack with same name
    unregisterPool(packName);

    var added = 0;
    var existingMap = {};
    for (var ci = 0; ci < CATALOG.length; ci++) existingMap[CATALOG[ci].id] = true;
    for (var pi = 0; pi < PLUGINS.length; pi++) existingMap[PLUGINS[pi].entry.id] = true;

    for (var i = 0; i < items.length; i++) {
      var raw = items[i];
      if (!raw || !raw.id || !raw.axis || !raw.tone || !raw.text) continue;
      if (existingMap[raw.id]) continue;
      existingMap[raw.id] = true;
      var norm = normalizeEntry(raw, packName, meta.domain || null);
      PLUGINS.push({ packName: packName, domain: meta.domain || null, entry: norm });
      added++;
    }
    PACK_META[packName] = {
      name: packName,
      domain: meta.domain || null,
      label: meta.label || packName,
      count: added
    };
    if (Array.isArray(meta.causalLinks)) {
      for (var li = 0; li < meta.causalLinks.length; li++) {
        var lk = meta.causalLinks[li];
        if (lk && lk.from && lk.to && Number.isFinite(lk.mult)) {
          CUSTOM_CAUSAL_LINKS.push(Object.assign({ _pack: packName }, lk));
        }
      }
    }
    return added;
  }

  function unregisterPool(packName) {
    var before = PLUGINS.length;
    PLUGINS = PLUGINS.filter(function (p) { return p.packName !== packName; });
    CUSTOM_CAUSAL_LINKS = CUSTOM_CAUSAL_LINKS.filter(function (l) { return l._pack !== packName; });
    delete PACK_META[packName];
    return before - PLUGINS.length;
  }

  function clearPlugins() {
    PLUGINS = [];
    CUSTOM_CAUSAL_LINKS = [];
    PACK_META = {};
  }

  function registerCausalLink(link) {
    if (!link || !link.from || !link.to || !Number.isFinite(link.mult)) return false;
    CUSTOM_CAUSAL_LINKS.push({
      from: String(link.from),
      to: String(link.to),
      mult: Number(link.mult),
      withinPeriods: Number(link.withinPeriods) || 2,
      note: String(link.note || ''),
      _pack: link._pack || 'custom'
    });
    return true;
  }

  function listCausalLinks() {
    return BASE_CAUSAL_LINKS.concat(CUSTOM_CAUSAL_LINKS);
  }

  function getActiveCatalog(enabledPacks) {
    var list = CATALOG.slice();
    var allowSet = null;
    if (Array.isArray(enabledPacks)) {
      allowSet = {};
      for (var ep = 0; ep < enabledPacks.length; ep++) allowSet[enabledPacks[ep]] = true;
    }
    for (var i = 0; i < PLUGINS.length; i++) {
      var p = PLUGINS[i];
      if (!allowSet || allowSet[p.packName] || (p.domain && allowSet[p.domain])) {
        list.push(p.entry);
      }
    }
    return list;
  }

  function getCatalogSnapshot(enabledPacks) {
    return getActiveCatalog(enabledPacks).map(function (ev) {
      return {
        id: ev.id,
        label: ev.label,
        axis: ev.axis,
        tone: ev.tone,
        severity: ev.severity || 2,
        stages: ev.stages ? ev.stages.slice() : null,
        domains: ev.domains ? ev.domains.slice() : null,
        annualProb: ev.annualProb || 0.10,
        requiresAdultSibling: Boolean(ev.requiresAdultSibling),
        allowedMonths: ev.allowedMonths ? ev.allowedMonths.slice() : null,
        once: Boolean(ev.once),
        cooldownPeriods: ev.cooldownPeriods || null,
        tag: ev.tag || null,
        pack: ev._pack || 'core'
      };
    });
  }

  function listPools() {
    var byAxis = { work: 0, finance: 0, relation: 0, health: 0 };
    var byPack = { core: CATALOG.length };
    var all = getActiveCatalog();
    for (var i = 0; i < all.length; i++) {
      if (byAxis[all[i].axis] !== undefined) byAxis[all[i].axis]++;
    }
    var packNames = Object.keys(PACK_META);
    for (var p = 0; p < packNames.length; p++) {
      byPack[packNames[p]] = PACK_META[packNames[p]].count;
    }
    return {
      totalCatalog: CATALOG.length,
      pluginEntries: PLUGINS.length,
      totalActive: all.length,
      packNames: packNames,
      packs: Object.assign({}, PACK_META),
      byAxis: byAxis,
      byPack: byPack,
      causalLinkCount: BASE_CAUSAL_LINKS.length + CUSTOM_CAUSAL_LINKS.length
    };
  }

  function exportPackJSON(packName) {
    var items = PLUGINS.filter(function (p) { return p.packName === packName; }).map(function (p) {
      var ev = p.entry;
      return {
        id: ev.id, label: ev.label, axis: ev.axis, tone: ev.tone, severity: ev.severity || 2,
        stages: ev.stages || null, minAge: ev.minAge || null, maxAge: ev.maxAge || null,
        domains: ev.domains || null, requires: ev.requires || null, forbids: ev.forbids || null,
        requiresAdultSibling: Boolean(ev.requiresAdultSibling),
        effects: ev.effects || null, tag: ev.tag || null, once: Boolean(ev.once),
        cooldownPeriods: ev.cooldownPeriods || null, annualProb: ev.annualProb || 0.12,
        allowedMonths: ev.allowedMonths || null,
        text: typeof ev.text === 'string' ? ev.text : ev.text({ rng: rngApi.mulberry32(42), age: 30, stage: 'worker', state: {} })
      };
    });
    return {
      name: packName,
      version: cfg.VERSION,
      domain: PACK_META[packName] ? PACK_META[packName].domain : null,
      events: items
    };
  }

  function matchesConditions(ev, state, stage, age, domainKeys, periodIndex, permanentlyUsedIds, tagLastPeriod, idLastPeriod, profile, periodStartYear, startYear) {
    if (permanentlyUsedIds[ev.id]) return false;
    if (ev.stages && ev.stages.indexOf(stage) === -1) return false;
    if (ev.minAge !== undefined && ev.minAge !== null && age < ev.minAge) return false;
    if (ev.maxAge !== undefined && ev.maxAge !== null && age > ev.maxAge) return false;
    if (ev.requiresAdultSibling) {
      var sibling = profile.sibling;
      if (!sibling || !Number.isInteger(sibling.age) || sibling.age < 0 ||
          sibling.age + Math.max(0, periodStartYear - startYear) < 20) return false;
    }

    if (ev.requires) {
      for (var rk in ev.requires) {
        if (Boolean(state[rk]) !== Boolean(ev.requires[rk])) return false;
      }
    }
    if (ev.forbids) {
      for (var fk in ev.forbids) {
        if (Boolean(state[fk]) === Boolean(ev.forbids[fk])) return false;
      }
    }

    var cd = ev.cooldownPeriods || (ev.once ? 0 : 2);
    if (!ev.once && idLastPeriod && idLastPeriod[ev.id] !== undefined) {
      if ((periodIndex - idLastPeriod[ev.id]) < cd) return false;
    }
    if (ev.tag && tagLastPeriod[ev.tag] !== undefined) {
      var minGap = ev.cooldownPeriods || 2;
      if ((periodIndex - tagLastPeriod[ev.tag]) < minGap) return false;
    }
    return true;
  }

  function collectAllowedDates(startDate, endDate, allowedMonths) {
    var out = [];
    var cur = new Date(startDate.getTime());
    var lim = endDate.getTime();
    var mSet = null;
    if (allowedMonths && allowedMonths.length) {
      mSet = {};
      for (var i = 0; i < allowedMonths.length; i++) mSet[allowedMonths[i]] = true;
    }
    while (cur.getTime() <= lim) {
      if (!mSet || mSet[cur.getMonth() + 1]) out.push(new Date(cur.getTime()));
      cur.setDate(cur.getDate() + 1);
    }
    return out;
  }

  // Exact fraction of period days falling within allowedMonths (fixes seasonality inflation in cohort simulation!)
  function seasonalDayFraction(startDate, endDate, allowedMonths) {
    if (!allowedMonths || !allowedMonths.length) return 1.0;
    var mSet = {};
    for (var i = 0; i < allowedMonths.length; i++) mSet[allowedMonths[i]] = true;
    var total = 0;
    var matched = 0;
    var cur = new Date(startDate.getTime());
    var lim = endDate.getTime();
    while (cur.getTime() <= lim) {
      total++;
      if (mSet[cur.getMonth() + 1]) matched++;
      cur.setDate(cur.getDate() + 1);
    }
    return total > 0 ? (matched / total) : 0;
  }

  function annualExposure(startDate, endDate, allowedMonths) {
    var allowed = allowedMonths && allowedMonths.length ? allowedMonths : null;
    var startYear = startDate.getFullYear(), startMonth = startDate.getMonth();
    var endYear = endDate.getFullYear(), endMonth = endDate.getMonth();
    var cursor = new Date(startYear, startMonth, 1);
    var exposure = 0, cachedYear = null, daysPerYear = 0;
    while (cursor.getFullYear() < endYear || (cursor.getFullYear() === endYear && cursor.getMonth() <= endMonth)) {
      var year = cursor.getFullYear(), month = cursor.getMonth();
      if (cachedYear !== year) {
        cachedYear = year;
        daysPerYear = 0;
        for (var m = 0; m < 12; m++) {
          if (!allowed || allowed.indexOf(m + 1) !== -1) daysPerYear += new Date(year, m + 1, 0).getDate();
        }
      }
      if (!allowed || allowed.indexOf(month + 1) !== -1) {
        var first = year === startYear && month === startMonth ? startDate.getDate() : 1;
        var last = year === endYear && month === endMonth ? endDate.getDate() : new Date(year, month + 1, 0).getDate();
        if (daysPerYear > 0) exposure += (last - first + 1) / daysPerYear;
      }
      cursor.setMonth(month + 1);
    }
    return exposure;
  }

  function periodProbability(baseAnnual, multiplier, exposure) {
    if (!Number.isFinite(baseAnnual) || baseAnnual <= 0 || baseAnnual > 1) {
      throw new Error('사건의 연간 확률은 0보다 크고 1 이하여야 합니다.');
    }
    if (multiplier <= 0 || exposure <= 0) return 0;
    return baseAnnual >= 1 ? 1 : -Math.expm1(Math.log1p(-baseAnnual) * multiplier * exposure);
  }

  function macroHazardMultiplier(ev, macroId) {
    if (macroId === 'boom') {
      if (ev.tone === 'pos' && (ev.axis === 'work' || ev.axis === 'finance')) return 1.32;
      if (ev.tone === 'neg' && (ev.axis === 'work' || ev.axis === 'finance')) return 0.78;
    } else if (macroId === 'slowdown') {
      if (ev.tone === 'neg' && (ev.axis === 'work' || ev.axis === 'finance')) return 1.48;
      if (ev.tone === 'pos' && (ev.axis === 'work' || ev.axis === 'finance')) return 0.72;
    }
    return 1.0;
  }

  // Couples event hazard rate to physical SDE axis state [-6..+6]
  function sdeStateHazardMultiplier(ev, axisValues) {
    if (!Array.isArray(axisValues) || axisValues.length !== 4) return 1.0;
    var axIdx = ev.axis === 'work' ? 0 : (ev.axis === 'finance' ? 1 : (ev.axis === 'relation' ? 2 : 3));
    var val = Number(axisValues[axIdx]) || 0;
    var sign = ev.tone === 'pos' ? 1 : (ev.tone === 'neg' ? -1 : 0);
    if (sign === 0) return 1.0;
    var raw = Math.exp(0.32 * sign * val);
    return raw < 0.45 ? 0.45 : (raw > 2.25 ? 2.25 : raw);
  }

  function causalMultiplierFor(evId, periodIndex, idLastPeriod, links) {
    var mult = 1.0;
    var matchedFrom = null;
    for (var i = 0; i < links.length; i++) {
      var lk = links[i];
      if (lk.to !== evId) continue;
      var last = idLastPeriod[lk.from];
      if (last !== undefined && (periodIndex - last) >= 0 && (periodIndex - last) <= (lk.withinPeriods || 2)) {
        mult *= lk.mult;
        matchedFrom = lk.from;
      }
    }
    return { mult: Math.min(3.5, mult), fromId: matchedFrom };
  }

  function stageLabel(stageId) {
    for (var i = 0; i < cfg.STAGES.length; i++) {
      if (cfg.STAGES[i].id === stageId) return cfg.STAGES[i].label;
    }
    return stageId;
  }

  function summarizeStateFlags(st) {
    var tags = [];
    if (st.isMarried) tags.push('기혼');
    else if (st.inRelationship) tags.push('연애 중');
    if (st.ownsHome) tags.push('자가');
    else if (st.livesAlone) tags.push('독립 거주');
    if (st.hasCar) tags.push('자차 보유');
    if (st.hasDebt) tags.push('대출 상환 중');
    if (st.hasPet) tags.push('반려동물');
    if (st.hasLicense) tags.push('면허 보유');
    return tags;
  }

  function buildPeriodSummary(axisLabel, tone, macroLabel, items) {
    var toneWord = tone === 'pos' ? '상승·확장 흐름' : (tone === 'neg' ? '조정·리스크 구간' : '보합·재정비 구간');
    return '[' + macroLabel + '] ' + axisLabel + ' 중심의 ' + toneWord + ' (' + items.length + '건)';
  }

  function buildCandidateSchedule(worldline, catalog) {
    var rng = rngApi.mulberry32(rngApi.mixSeed(worldline.worldlineSeed, 0x53adbeef));
    var count = 0;
    var periods = worldline.timeline.map(function (snap) {
      var cache = {};
      var entries = [];
      catalog.forEach(function (event) {
        var key = event.allowedMonths && event.allowedMonths.length ? event.allowedMonths.join(',') : '*';
        if (!cache[key]) cache[key] = collectAllowedDates(snap.startDate, snap.endDate, event.allowedMonths);
        var dates = cache[key];
        if (!dates.length) return;
        entries.push({
          event: event,
          date: dates[Math.floor(rng() * dates.length)],
          exposure: annualExposure(snap.startDate, snap.endDate, event.allowedMonths),
          tie: rng()
        });
      });
      entries.sort(function (a, b) { return a.date - b.date || a.tie - b.tie; });
      count += entries.length;
      return entries;
    });
    if (count > cfg.DEFAULT_SIM.eventCount) throw new Error('주요 사건 후보 수가 전체 이벤트 수를 초과했습니다.');
    return { periods: periods, count: count };
  }

  function createPersonTracker(seed) {
    var rng = rngApi.mulberry32(rngApi.mixSeed(seed, 0x4f32a815));
    var familyNames = ['김', '이', '박', '최', '정', '강', '윤', '한', '오', '서'];
    var givenNames = ['지우', '서윤', '민준', '하늘', '수현', '도윤', '유진', '지민', '시우', '예린', '현우', '다은'];
    var traits = ['차분하고 상대의 이야기를 잘 듣는다', '호기심이 많고 새로운 경험을 즐긴다', '약속을 잘 지키고 계획적으로 행동한다', '유머 감각이 있고 분위기를 편하게 만든다', '신중하게 생각하고 솔직하게 의견을 나눈다', '활동적이며 함께 시간을 보내는 것을 좋아한다'];
    var interests = ['산책', '영화', '요리', '음악', '독서', '운동', '여행', '사진'];
    var usedNames = {};
    var people = { friend: null, partner: null };
    var serial = 0;

    function newPerson(role) {
      var name;
      do {
        serial++;
        name = pickOne(rng, familyNames) + pickOne(rng, givenNames);
        if (serial > familyNames.length * givenNames.length * 3 && usedNames[name]) name += ' (' + serial + ')';
      } while (usedNames[name]);
      usedNames[name] = true;
      return { id: 'person-' + serial, name: name, traits: pickOne(rng, traits), interest: pickOne(rng, interests), role: role };
    }

    return function (event, text, wasInRelationship, isMarried) {
      var partnerText = /연인|애인|남자친구|여자친구|배우자|교제하던|교제 중인/.test(text);
      var friendText = /친구/.test(text.replace(/남자친구|여자친구/g, ''));
      var partnerEvent = partnerText || event.id === 'rl_dating_start' || event.id === 'rl_marriage' ||
        Boolean(event.effects && event.effects.inRelationship === true && !wasInRelationship);
      var result = [];
      if (friendText) {
        if (!people.friend) people.friend = newPerson('친구');
        result.push(Object.assign({}, people.friend));
      }
      if (partnerEvent) {
        if (event.effects && event.effects.inRelationship === true && !wasInRelationship) people.partner = null;
        if (!people.partner) people.partner = newPerson('연인');
        result.push(Object.assign({}, people.partner, { role: (isMarried || event.id === 'rl_marriage') ? '배우자' : '연인' }));
      }
      if (friendText && /연락을 끊|관계가 단절/.test(text)) people.friend = null;
      if (event.effects && event.effects.inRelationship === false) people.partner = null;
      return result;
    };
  }

  function describePeople(people) {
    return (people || []).map(function (person) {
      return person.role + ' ' + person.name + ': ' + person.traits + ' · 관심사: ' + person.interest;
    }).join(' / ');
  }

  var FICTIONAL_UNIVERSITIES = ['가상 새봄대학교', '가상 누리대학교', '가상 가람대학교', '가상 다온대학교'];
  var ASSUMED_MAJORS = ['컴퓨터공학과', '경영학과', '심리학과', '디자인학과', '기계공학과', '국어국문학과', '간호학과'];

  function assumedMajor(rng, previous) {
    var choices = ASSUMED_MAJORS.filter(function (name) { return name !== previous; });
    return pickOne(rng, choices);
  }

  function* generateEventsForWorldline(profile, worldline, opts, schedule) {
    var o = opts || {};
    var links = listCausalLinks();
    var intervention = o.intervention || null;
    var rng = rngApi.mulberry32(rngApi.mixSeed(worldline.worldlineSeed, 0x9e3779b9));
    var educationRng = rngApi.mulberry32(rngApi.mixSeed(worldline.worldlineSeed, 0x71ed21));
    var trackPeople = createPersonTracker(worldline.worldlineSeed);
    var education = null;
    var targetMajorChanged = false;
    var state = Object.assign({
      isTeen: profile.stage === 'teen',
      isStudent: profile.stage === 'student',
      hasJob: profile.stage === 'worker' || profile.stage === 'business',
      inBusiness: profile.stage === 'business',
      inRelationship: false,
      isMarried: false,
      livesAlone: false,
      hasLicense: false,
      hasCar: false,
      hasDebt: false,
      ownsHome: false,
      hasPet: false
    }, profile.initialFlags || {});

    var stage = profile.stage || 'worker';
    var age = profile.age || 29;
    var startYear = worldline.timeline.length ? worldline.timeline[0].startDate.getFullYear() : new Date().getFullYear();
    var domainKeys = profile.domainKeys || [];

    var initialStateSnapshot = { age: age, stage: stageLabel(stage), tags: summarizeStateFlags(state) };
    var permanentlyUsedIds = {};
    var idLastPeriod = {};
    var idOccCount = {};
    var usedTexts = {};
    var tagLastPeriod = {};
    var periodsOut = [];
    var flatEvents = [];

    for (var i = 0; i < worldline.timeline.length; i++) {
      var snap = worldline.timeline[i];
      var curAge = age + Math.max(0, snap.startDate.getFullYear() - startYear);
      if (stage === 'teen' && curAge >= 20) {
        stage = 'student';
        state.isTeen = false;
        state.isStudent = true;
      }

      var axisIdx = snap.dominantAxisIndex;
      var targetAxis = (cfg.AXES[axisIdx] || cfg.AXES[0]).id;
      var targetTone = snap.tone;
      var macroId = snap.macroId || 'normal';
      var macroLabel = snap.macroLabel || '평년 보합';
      var items = [];
      var candidates = schedule.periods[i];
      for (var k = 0; k < candidates.length; k++) {
        var candidate = candidates[k];
        var chosen = candidate.event;
        var eventDate = candidate.date;
        var currentValues = yield { timestamp: eventDate.getTime() };
        curAge = age + Math.max(0, eventDate.getFullYear() - startYear);
        if (stage === 'teen' && curAge >= 20) {
          stage = 'student';
          state.isTeen = false;
          state.isStudent = true;
        }
        if (!matchesConditions(chosen, state, stage, curAge, domainKeys, i, permanentlyUsedIds, tagLastPeriod, idLastPeriod, profile, snap.startDate.getFullYear(), startYear)) {
          yield null;
          continue;
        }
        var mult = macroHazardMultiplier(chosen, macroId) * sdeStateHazardMultiplier(chosen, currentValues || snap.values);
        if (chosen.domains && chosen.domains.length) {
          for (var d = 0; d < domainKeys.length; d++) {
            if (chosen.domains.indexOf(domainKeys[d]) !== -1) { mult *= 1.55; break; }
          }
        }
        if (chosen.axis === 'finance' && chosen.tone === 'neg' && profile.latent.slack < 0.4) mult *= 1.35;
        if (chosen.axis === 'work' && chosen.tone === 'pos' && profile.latent.momentum > 0.6) mult *= 1.25;
        if (chosen.axis === 'health' && chosen.tone === 'neg' && profile.latent.sensitivity > 0.65) mult *= 1.25;
        if (currentValues && currentValues.world) mult *= currentValues.world.weightForEvent(chosen);
        var cInfo = causalMultiplierFor(chosen.id, i, idLastPeriod, links);
        mult *= cInfo.mult;
        if (intervention && intervention.eventProbMulByAxis && Number.isFinite(intervention.eventProbMulByAxis[chosen.axis])) {
          mult *= intervention.eventProbMulByAxis[chosen.axis];
        }
        if (rng() >= periodProbability(Number(chosen.annualProb), mult, candidate.exposure)) {
          yield null;
          continue;
        }
        var chosenCausal = cInfo.fromId;
        var evText = typeof chosen.text === 'function'
          ? chosen.text({ rng: rng, age: curAge, stage: stage, state: state })
          : String(chosen.text);
        var peopleMatchText = evText;
        if (chosen.id === 'tn_track_change') {
          targetMajorChanged = true;
          if (profile.educationGoal && profile.educationGoal.major) {
            evText += ' 이후 학과는 기존 목표가 아닌 가상 설정으로 표시한다.';
          }
        }
        var dateLabel = josa.formatDateKo(eventDate);
        if (chosen.id === 'tn_univ_pass' || chosen.id === 'tn_univ_enter_check') {
          var goal = profile.educationGoal || {};
          education = {
            school: goal.school || pickOne(educationRng, FICTIONAL_UNIVERSITIES),
            schoolSource: goal.school ? goal.schoolSource : '가상 설정',
            major: goal.major && !targetMajorChanged ? goal.major : assumedMajor(educationRng, targetMajorChanged ? goal.major : null),
            majorSource: goal.major && !targetMajorChanged ? goal.majorSource : (targetMajorChanged && goal.major ? '가상 설정 (기존 목표 변경)' : '가상 설정'),
            admissionType: chosen.id === 'tn_univ_pass' ? '수시 최종 합격' : '정시 추가 합격',
            admissionDate: dateLabel,
            status: chosen.id === 'tn_univ_pass' ? '입학 등록' : '진학 확정'
          };
          evText = education.school + ' (' + education.schoolSource + ') · ' + education.major + ' (' + education.majorSource + ') ' +
            education.admissionType + '으로 ' + (chosen.id === 'tn_univ_pass' ? '입학 등록을 마쳤다.' : '진학을 확정했다.') +
            ' 학교·학과는 시뮬레이션 가정이며 실제 개설 여부와 합격을 확인한 결과가 아니다.';
        } else if (chosen.id === 'st_major_change' && education) {
          var oldMajor = education.major;
          education = Object.assign({}, education, { major: assumedMajor(educationRng, oldMajor), majorSource: '가상 설정', status: '전과' });
          evText = education.school + ' · ' + oldMajor + '에서 ' + josa.attach(education.major, '으로/로') +
            ' 전과했다. 새 학과는 가상 설정이며 실제 개설 여부는 확인하지 않았다.';
        } else if (chosen.id === 'st_graduate' && education) {
          education = Object.assign({}, education, { status: '졸업' });
          evText = education.school + ' ' + education.major + '의 졸업 논문 심사를 통과해 졸업을 확정했다. 학교·학과는 시뮬레이션 설정이다.';
        }
        var baseText = evText, textOccurrence = 2;
        while (usedTexts[evText]) evText = baseText + ' (' + (textOccurrence++) + '번째)';

        if (chosen.once === true) {
          permanentlyUsedIds[chosen.id] = true;
        }
        idLastPeriod[chosen.id] = i;
        idOccCount[chosen.id] = (idOccCount[chosen.id] || 0) + 1;
        usedTexts[evText] = true;
        if (chosen.tag) tagLastPeriod[chosen.tag] = i;

        var stageBeforeEvent = stage;
        var people = trackPeople(chosen, peopleMatchText, state.inRelationship, state.isMarried);
        if (chosen.effects) {
          for (var ek in chosen.effects) {
            if (ek === 'nextStage') stage = chosen.effects.nextStage;
            else state[ek] = Boolean(chosen.effects[ek]);
          }
        }

        var axisObj = cfg.AXES.filter(function (a) { return a.id === chosen.axis; })[0] || cfg.AXES[0];
        var occNum = idOccCount[chosen.id];

        var evRecord = {
          id: chosen.id,
          instanceId: chosen.id + '#' + occNum,
          occurrence: occNum,
          pack: chosen._pack || 'core',
          causalFrom: chosenCausal || null,
          label: chosen.label || chosen.id,
          periodIndex: snap.index,
          timestamp: eventDate.getTime(),
          date: dateLabel,
          monthDayKey: josa.formatMonthDayKey(eventDate),
          ageAtEvent: curAge,
          stageBeforeEvent: stageBeforeEvent,
          stageAtEvent: stage,
          axis: chosen.axis,
          axisLabel: axisObj.label,
          tone: chosen.tone,
          severity: chosen.severity || 2,
          annualProb: Number(chosen.annualProb || 0.10),
          macroId: macroId,
          macroLabel: macroLabel,
          text: evText,
          education: (chosen.id === 'tn_univ_pass' || chosen.id === 'tn_univ_enter_check' ||
            chosen.id === 'st_major_change' || chosen.id === 'st_graduate') && education ? Object.assign({}, education) : null,
          people: people,
          line: dateLabel + ' [' + axisObj.label + '] — ' + evText + (people.length ? ' (가상 인물: ' + describePeople(people) + ')' : '')
        };
        items.push(evRecord);
        flatEvents.push(evRecord);
        yield evRecord;
      }

      items.sort(function (a, b) { return a.timestamp - b.timestamp; });

      var periodTitle = snap.resolution === 'year'
        ? snap.startDate.getFullYear() + '년 (' + (i + 1) + '년차 · ' + curAge + '세)'
        : (snap.resolution === 'month'
          ? josa.formatMonthKo(snap.startDate)
          : josa.formatDateKo(snap.startDate) + ' ~ ' + josa.formatDateKo(snap.endDate));

      var primaryAxisLabel = items[0] ? items[0].axisLabel : (cfg.AXES[axisIdx] || cfg.AXES[0]).label;
      periodsOut.push({
        index: snap.index,
        title: periodTitle,
        resolution: snap.resolution,
        age: curAge,
        axis: items[0] ? items[0].axis : targetAxis,
        axisLabel: primaryAxisLabel,
        tone: targetTone,
        macroId: macroId,
        macroLabel: macroLabel,
        deltas: snap.deltas,
        values: snap.values,
        summary: buildPeriodSummary(primaryAxisLabel, targetTone, macroLabel, items),
        events: items
      });
    }

    flatEvents.sort(function (a, b) { return a.timestamp - b.timestamp; });

    var finalEndAge = worldline.timeline.length
      ? age + Math.max(0, worldline.timeline[worldline.timeline.length - 1].endDate.getFullYear() - startYear)
      : age;

    return {
      initialState: initialStateSnapshot,
      finalState: { age: finalEndAge, stage: stageLabel(stage), tags: summarizeStateFlags(state), education: education ? Object.assign({}, education) : null },
      periods: periodsOut,
      events: flatEvents
    };
  }

  function createEventStream(profile, worldline, opts) {
    var schedule = buildCandidateSchedule(worldline, getActiveCatalog(opts && opts.enabledPacks));
    return {
      iterator: generateEventsForWorldline(profile, worldline, opts, schedule),
      totalCandidates: schedule.count
    };
  }

  function buildEventsForWorldline(profile, worldline, opts) {
    var iterator = createEventStream(profile, worldline, opts).iterator;
    var step;
    do { step = iterator.next(); } while (!step.done);
    return step.value;
  }

  // Resolution-invariant CTMC + seasonality-aware + causal-linked + SDE-coupled cohort probability estimator
  function estimateEventProbabilities(profile, horizonSpec, masterSeed, opts) {
    var o = opts || {};
    var cohortRuns = Math.max(500, Math.min(20000, Math.round(o.cohortRuns || cfg.DEFAULT_SIM.cohortRuns || 4000)));
    var topN = Math.max(5, Math.min(30, Math.round(o.topN || 12)));
    var catalog = getActiveCatalog(o.enabledPacks);
    var links = listCausalLinks();
    var intervention = o.intervention || null;
    var engine = PFS.engine;
    var startYear = horizonSpec.periods.length ? horizonSpec.periods[0].startDate.getFullYear() : new Date().getFullYear();
    var domainKeys = profile.domainKeys || [];
    var initSt = Array.isArray(profile.initialState) ? profile.initialState : [0, 0, 0, 0];

    // Distribute each annual baseline probability over its eligible calendar days.
    var periodTrans = [];
    var seasonMat = [];
    var macroLabels = cfg.MACRO_REGIMES.map(function (m) { return m.id; });
    for (var pi = 0; pi < horizonSpec.periods.length; pi++) {
      var per = horizonSpec.periods[pi];
      var dtY = per.durationDays / 365.25;
      periodTrans.push(engine && engine.computeTransitionMatrix ? engine.computeTransitionMatrix(dtY) : cfg.MACRO_TRANSITION);
      var sRow = new Float32Array(catalog.length);
      for (var ci = 0; ci < catalog.length; ci++) {
        sRow[ci] = annualExposure(per.startDate, per.endDate, catalog[ci].allowedMonths);
      }
      seasonMat.push(sRow);
    }

    var hits = new Uint32Array(catalog.length);
    var evById = {};
    for (var k0 = 0; k0 < catalog.length; k0++) evById[catalog[k0].id] = k0;

    var rng = rngApi.createPrng ? rngApi.createPrng(rngApi.mixSeed(masterSeed || 1337, 0xc0ffee), 'sfc32') : rngApi.mulberry32(rngApi.mixSeed(masterSeed || 1337, 0xc0ffee));
    var normal = rngApi.createNormal(rng);

    for (var r = 0; r < cohortRuns; r++) {
      var state = Object.assign({
        isTeen: profile.stage === 'teen',
        isStudent: profile.stage === 'student',
        hasJob: profile.stage === 'worker' || profile.stage === 'business',
        inBusiness: profile.stage === 'business',
        inRelationship: false,
        isMarried: false,
        livesAlone: false,
        hasLicense: false,
        hasCar: false,
        hasDebt: false,
        ownsHome: false,
        hasPet: false
      }, profile.initialFlags || {});
      var stage = profile.stage || 'worker';
      var macroIdx = 1;
      var sdeState = [initSt[0], initSt[1], initSt[2], initSt[3]];
      var permUsed = {};
      var idLast = {};
      var tagLast = {};
      var occurred = new Uint8Array(catalog.length);

      for (var p = 0; p < horizonSpec.periods.length; p++) {
        var period = horizonSpec.periods[p];
        var dtYears = period.durationDays / 365.25;
        var curAge = (profile.age || 29) + Math.max(0, period.startDate.getFullYear() - startYear);
        if (stage === 'teen' && curAge >= 20) {
          stage = 'student';
          state.isTeen = false;
          state.isStudent = true;
        }

        // Advance CTMC macro regime with exact dtYears matrix
        var tr = periodTrans[p][macroIdx] || periodTrans[p][1];
        var um = rng();
        macroIdx = um < tr[0] ? 0 : (um < tr[0] + tr[1] ? 1 : 2);
        var macroId = macroLabels[macroIdx] || 'normal';

        // Advance physical 4D SDE in cohort loop so hazards couple directly to life trajectory
        if (engine && engine.stepState4D) {
          engine.stepState4D(sdeState, profile.latent, dtYears, rng, normal, macroIdx, intervention);
        }

        var sRowP = seasonMat[p];
        for (var e = 0; e < catalog.length; e++) {
          var ev = catalog[e];
          var exposure = sRowP[e];
          if (exposure <= 0) continue;
          if (!matchesConditions(ev, state, stage, curAge, domainKeys, p, permUsed, tagLast, idLast, profile, period.startDate.getFullYear(), startYear)) continue;

          var baseAnnual = Number(ev.annualProb || 0.08);
          var mult = macroHazardMultiplier(ev, macroId) * sdeStateHazardMultiplier(ev, sdeState);
          if (ev.domains && ev.domains.length) {
            for (var dk = 0; dk < domainKeys.length; dk++) {
              if (ev.domains.indexOf(domainKeys[dk]) !== -1) { mult *= 1.55; break; }
            }
          }
          if (ev.axis === 'finance' && ev.tone === 'neg' && profile.latent.slack < 0.4) mult *= 1.35;
          if (ev.axis === 'work' && ev.tone === 'pos' && profile.latent.momentum > 0.6) mult *= 1.25;
          if (ev.axis === 'health' && ev.tone === 'neg' && profile.latent.sensitivity > 0.65) mult *= 1.25;
          mult *= causalMultiplierFor(ev.id, p, idLast, links).mult;
          if (intervention && intervention.eventProbMulByAxis && Number.isFinite(intervention.eventProbMulByAxis[ev.axis])) {
            mult *= intervention.eventProbMulByAxis[ev.axis];
          }

          var pPeriod = periodProbability(baseAnnual, mult, exposure);

          if (rng() < pPeriod) {
            occurred[e] = 1;
            if (ev.once === true) permUsed[ev.id] = true;
            idLast[ev.id] = p;
            if (ev.tag) tagLast[ev.tag] = p;
            if (ev.effects) {
              for (var ek in ev.effects) {
                if (ek === 'nextStage') stage = ev.effects.nextStage;
                else state[ek] = Boolean(ev.effects[ek]);
              }
            }
          }
        }
      }

      for (var h = 0; h < catalog.length; h++) {
        if (occurred[h]) hits[h]++;
      }
    }

    var rows = [];
    for (var idx = 0; idx < catalog.length; idx++) {
      if (hits[idx] === 0) continue;
      var item = catalog[idx];
      var axisObj = cfg.AXES.filter(function (a) { return a.id === item.axis; })[0] || cfg.AXES[0];
      var phat = hits[idx] / cohortRuns;
      var z = 1.96;
      var denom = 1 + z * z / cohortRuns;
      var center = (phat + z * z / (2 * cohortRuns)) / denom;
      var margin = z * Math.sqrt((phat * (1 - phat) + z * z / (4 * cohortRuns)) / cohortRuns) / denom;
      rows.push({
        id: item.id,
        label: item.label || item.id,
        pack: item._pack || 'core',
        axis: item.axis,
        axisLabel: axisObj.label,
        tone: item.tone,
        annualProbPct: Number(((item.annualProb || 0.08) * 100).toFixed(1)),
        hitCount: hits[idx],
        probability: Number((hits[idx] / cohortRuns).toFixed(4)),
        probabilityPct: Number(((hits[idx] * 100) / cohortRuns).toFixed(1)),
        simulationIntervalPct: [Number((Math.max(0, center - margin) * 100).toFixed(1)), Number((Math.min(1, center + margin) * 100).toFixed(1))]
      });
    }

    rows.sort(function (a, b) {
      if (b.probability !== a.probability) return b.probability - a.probability;
      return b.annualProbPct - a.annualProbPct;
    });

    return {
      cohortRuns: cohortRuns,
      horizonYears: Number((horizonSpec.totalDays / 365.25).toFixed(2)),
      totalEligibleTracked: rows.length,
      axisHighlights: cfg.AXES.map(function (axis) {
        return { axis: axis.id, axisLabel: axis.label, item: rows.filter(function (row) { return row.axis === axis.id; })[0] || null };
      }),
      items: rows.slice(0, topN)
    };
  }

  PFS.events = Object.freeze({
    registerPool: registerPool,
    unregisterPool: unregisterPool,
    clearPlugins: clearPlugins,
    registerCausalLink: registerCausalLink,
    listCausalLinks: listCausalLinks,
    listPools: listPools,
    getCatalogSnapshot: getCatalogSnapshot,
    exportPackJSON: exportPackJSON,
    buildEventsForWorldline: buildEventsForWorldline,
    createEventStream: createEventStream,
    describePeople: describePeople,
    estimateEventProbabilities: estimateEventProbabilities,
    seasonalDayFraction: seasonalDayFraction,
    annualExposure: annualExposure
  });
})(typeof window !== 'undefined' ? window : globalThis);
