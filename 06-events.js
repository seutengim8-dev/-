(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.config || !PFS.rng || !PFS.josa) {
    throw new Error('[PFS.events] 01-config.js, 02-rng.js, 03-josa.js가 먼저 로드되어야 합니다.');
  }

  var cfg = PFS.config;
  var rngApi = PFS.rng;
  var josa = PFS.josa;

  function rStep(rng, lo, hi, step) {
    var count = Math.floor((hi - lo) / step);
    return lo + rngApi.randInt(rng, 0, Math.max(0, count)) * step;
  }

  function pickOne(rng, list) {
    return list[Math.floor(rng() * list.length)];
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

  var PLUGIN_POOL = [];

  function registerPool(domainKey, poolObject) {
    if (!domainKey || !poolObject || typeof poolObject !== 'object') {
      throw new Error('[PFS.events.registerPool] 유효한 domainKey와 poolObject가 필요합니다.');
    }
    ['pos', 'neg', 'neu'].forEach(function (tone) {
      var arr = poolObject[tone];
      if (!Array.isArray(arr)) return;
      for (var i = 0; i < arr.length; i++) {
        var item = arr[i];
        if (typeof item === 'string' && item.trim().length > 0) {
          PLUGIN_POOL.push({
            id: 'plg_' + domainKey + '_' + tone + '_' + PLUGIN_POOL.length,
            axis: (domainKey === 'health' || domainKey === 'moving') ? 'health'
              : (domainKey === 'finance' ? 'finance'
                : (domainKey === 'family' ? 'relation' : 'work')),
            tone: tone,
            severity: 2,
            stages: domainKey === 'student' ? ['student'] : ['worker', 'business', 'jobseek', 'student'],
            domains: [domainKey],
            tag: 'plg_' + domainKey,
            once: true,
            text: item.trim()
          });
        } else if (item && typeof item === 'object' && item.id && item.text) {
          PLUGIN_POOL.push(item);
        }
      }
    });
    return PLUGIN_POOL.length;
  }

  function listPools() {
    var counts = { totalCatalog: CATALOG.length, pluginEntries: PLUGIN_POOL.length };
    cfg.AXES.forEach(function (ax) { counts[ax.id] = { pos: 0, neg: 0, neu: 0 }; });
    CATALOG.forEach(function (ev) { if (counts[ev.axis]) counts[ev.axis][ev.tone]++; });
    return counts;
  }

  function checkConditions(ev, state, age, stage) {
    if (ev.minAge !== undefined && age < ev.minAge) return false;
    if (ev.maxAge !== undefined && age > ev.maxAge) return false;
    if (Array.isArray(ev.stages) && ev.stages.indexOf(stage) === -1) return false;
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
    return true;
  }

  function pickUniqueDate(rng, startDate, endDate, usedMonthDays) {
    var s = startDate.getTime();
    var e = Math.max(s, endDate.getTime());
    var spanDays = Math.round((e - s) / 86400000);
    for (var attempt = 0; attempt < 25; attempt++) {
      var d = new Date(s);
      d.setDate(d.getDate() + rngApi.randInt(rng, 0, spanDays));
      var key = josa.formatMonthDayKey(d);
      if (!usedMonthDays[key]) {
        usedMonthDays[key] = true;
        return d;
      }
    }
    var dFallback = new Date(s);
    dFallback.setDate(dFallback.getDate() + rngApi.randInt(rng, 0, spanDays));
    return dFallback;
  }

  function summarizeStateFlags(flags) {
    var parts = [];
    if (flags.isMarried) parts.push('기혼');
    else if (flags.inRelationship) parts.push('교제 중');
    else if (!flags.isTeen) parts.push('미혼');
    if (flags.livesAlone) parts.push('독립 거주');
    if (flags.hasCar) parts.push('차량 보유');
    if (flags.ownsHome) parts.push('자가 보유');
    if (flags.hasDebt) parts.push('대출 상환 중');
    if (flags.hasPet) parts.push('반려동물 동거');
    return parts;
  }

  function stageLabel(stageId) {
    for (var i = 0; i < cfg.STAGES.length; i++) {
      if (cfg.STAGES[i].id === stageId) return cfg.STAGES[i].label;
    }
    return stageId;
  }

  function buildPeriodSummary(axisLabel, tone, items) {
    if (!items.length) return '뚜렷한 변동 없이 기존 상태를 유지했다.';
    var majorTag = items.some(function (it) { return it.severity >= 3; }) ? '핵심 전환점 포함 ' : '';
    if (tone === 'pos') return axisLabel + ' 중심으로 긍정적 결과가 발생했다. (' + majorTag + '주요 사건 ' + items.length + '건)';
    if (tone === 'neg') return axisLabel + ' 분야에서 손실·차질·부담 요인이 발생했다. (' + majorTag + '주요 사건 ' + items.length + '건)';
    return axisLabel + ' 영역에서 환경·조건 조정이 이뤄졌다. (' + majorTag + '주요 사건 ' + items.length + '건)';
  }

  function buildEventsForWorldline(profile, worldline) {
    var rng = rngApi.mulberry32((worldline.worldlineSeed ^ 0x9e3779b1) >>> 0);
    var domainKeys = (profile && Array.isArray(profile.domainKeys)) ? profile.domainKeys : [];
    var age = (profile && profile.age) ? profile.age : 29;
    var stage = (profile && profile.stage) ? profile.stage : 'worker';

    var state = {};
    var initF = (profile && profile.initialFlags) ? profile.initialFlags : {};
    for (var k in initF) state[k] = Boolean(initF[k]);
    var initialStateSnapshot = { age: age, stage: stageLabel(stage), tags: summarizeStateFlags(state) };

    var allPool = CATALOG.concat(PLUGIN_POOL);
    var usedIds = {};
    var usedMonthDays = {};
    var tagLastPeriod = {};
    var lastAxis = -1;
    var periodsOut = [];
    var flatEvents = [];
    var startYear = worldline.timeline.length ? worldline.timeline[0].startDate.getFullYear() : new Date().getFullYear();

    for (var i = 0; i < worldline.timeline.length; i++) {
      var snap = worldline.timeline[i];
      var curAge = age + Math.max(0, snap.startDate.getFullYear() - startYear);
      if (stage === 'teen' && curAge >= 20) { stage = 'student'; state.isTeen = false; state.isStudent = true; }

      var axisIdx = snap.dominantAxisIndex;
      if (axisIdx === lastAxis && snap.severity < 3 && rng() < 0.6) {
        axisIdx = (axisIdx + rngApi.randInt(rng, 1, 3)) % 4;
      }
      lastAxis = axisIdx;

      var targetAxis = (cfg.AXES[axisIdx] || cfg.AXES[0]).id;
      var targetTone = snap.tone;
      var eventCount = (snap.resolution === 'year') ? (snap.severity >= 2 ? 2 : 1) : 1;
      var items = [];

      for (var e = 0; e < eventCount; e++) {
        var desiredAxis = e === 0 ? targetAxis : null;
        var desiredTone = e === 0 ? targetTone : null;
        var candidates = [];

        function collect(matchAxis, matchTone, respectCooldown) {
          var list = [];
          for (var c = 0; c < allPool.length; c++) {
            var ev = allPool[c];
            if (usedIds[ev.id]) continue;
            if (!checkConditions(ev, state, curAge, stage)) continue;
            if (respectCooldown && ev.tag && tagLastPeriod[ev.tag] !== undefined) {
              var cd = ev.cooldownPeriods || 2;
              if ((i - tagLastPeriod[ev.tag]) < cd) continue;
            }
            if (matchAxis && ev.axis !== matchAxis) continue;
            if (matchTone && ev.tone !== matchTone) continue;
            list.push(ev);
          }
          return list;
        }

        if (desiredAxis && desiredTone) candidates = collect(desiredAxis, desiredTone, true);
        if (!candidates.length && desiredAxis) candidates = collect(desiredAxis, null, true);
        if (!candidates.length && desiredTone) candidates = collect(null, desiredTone, true);
        if (!candidates.length) candidates = collect(null, null, true);
        if (!candidates.length) candidates = collect(null, null, false);
        if (!candidates.length) break;

        var weights = [];
        var totalW = 0;
        for (var w = 0; w < candidates.length; w++) {
          var cev = candidates[w];
          var wt = 1.0;
          if (Array.isArray(cev.domains)) {
            for (var d = 0; d < cev.domains.length; d++) {
              if (domainKeys.indexOf(cev.domains[d]) !== -1) wt += 2.2;
            }
          }
          if (snap.severity >= 3 && cev.severity >= 3) wt += 1.6;
          if (cev.axis === targetAxis) wt += 0.8;
          weights.push(wt);
          totalW += wt;
        }

        var roll = rng() * totalW;
        var chosen = candidates[candidates.length - 1];
        for (var wi = 0; wi < candidates.length; wi++) {
          roll -= weights[wi];
          if (roll <= 0) { chosen = candidates[wi]; break; }
        }

        usedIds[chosen.id] = true;
        if (chosen.tag) tagLastPeriod[chosen.tag] = i;

        var evText = typeof chosen.text === 'function'
          ? chosen.text({ rng: rng, age: curAge, stage: stage, state: state })
          : String(chosen.text);

        if (chosen.effects) {
          for (var ek in chosen.effects) {
            if (ek === 'nextStage') stage = chosen.effects.nextStage;
            else state[ek] = Boolean(chosen.effects[ek]);
          }
        }

        var eventDate = pickUniqueDate(rng, snap.startDate, snap.endDate, usedMonthDays);
        var dateLabel = josa.formatDateKo(eventDate);
        var axisObj = cfg.AXES.filter(function (a) { return a.id === chosen.axis; })[0] || cfg.AXES[0];

        var evRecord = {
          id: chosen.id,
          periodIndex: snap.index,
          timestamp: eventDate.getTime(),
          date: dateLabel,
          monthDayKey: josa.formatMonthDayKey(eventDate),
          ageAtEvent: curAge,
          stageAtEvent: stage,
          axis: chosen.axis,
          axisLabel: axisObj.label,
          tone: chosen.tone,
          severity: chosen.severity || 2,
          text: evText,
          line: dateLabel + ' [' + axisObj.label + '] — ' + evText
        };
        items.push(evRecord);
        flatEvents.push(evRecord);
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
        deltas: snap.deltas,
        summary: buildPeriodSummary(primaryAxisLabel, targetTone, items),
        events: items
      });
    }

    flatEvents.sort(function (a, b) { return a.timestamp - b.timestamp; });

    var finalEndAge = worldline.timeline.length
      ? age + Math.max(0, worldline.timeline[worldline.timeline.length - 1].endDate.getFullYear() - startYear)
      : age;

    return {
      initialState: initialStateSnapshot,
      finalState: { age: finalEndAge, stage: stageLabel(stage), tags: summarizeStateFlags(state) },
      periods: periodsOut,
      events: flatEvents
    };
  }

  PFS.events = Object.freeze({
    registerPool: registerPool,
    listPools: listPools,
    buildEventsForWorldline: buildEventsForWorldline
  });
})(typeof window !== 'undefined' ? window : globalThis);
