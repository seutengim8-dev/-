(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.config || !PFS.rng || !PFS.josa) {
    throw new Error('[PFS.events] 01-config.js, 02-rng.js, 03-josa.js가 먼저 로드되어야 합니다.');
  }

  var cfg = PFS.config;
  var rngApi = PFS.rng;
  var josa = PFS.josa;

  // Base factual pools: dry, concrete, zero poetic/novel clichés.
  // Each item can be either a plain string or an object { id, text }.
  var BASE_POOLS = {
    work: {
      pos: [
        '담당 업무 범위가 넓어지며 월간 주요 과제의 책임 역할을 맡았다.',
        '미뤄 두었던 핵심 작업의 결과물을 최종 제출하고 긍정적인 평가를 받았다.',
        '외부 기관 또는 타 부서로부터 협업 제안을 받아 일정 조율에 들어갔다.',
        '기존 작업 방식을 자동화하거나 단순화해 주간 소요 시간을 줄였다.',
        '새로운 역할·직무 전환 면접을 통과해 다음 분기부터 조건을 변경하기로 했다.',
        '장기간 준비한 평가·시험에서 기준 점수를 넘어 다음 단계 자격을 확보했다.',
        '실무 성과가 공식 기록에 반영되면서 보상·처우 조정 논의가 시작됐다.',
        '진행 중인 프로젝트가 지연 없이 1차 마일스톤을 통과했다.'
      ],
      neg: [
        '갑작스러운 일정 변경으로 마감 기한이 앞당겨져 연장 작업이 이어졌다.',
        '핵심 담당자가 바뀌거나 기준이 수정되면서 기존 작업 일부를 다시 작성했다.',
        '기대했던 제안이나 지원 건이 보류·탈락 통보를 받았다.',
        '장비 오류 또는 자료 누락으로 반나절 이상 작업이 중단됐다.',
        '업무량이 한 주에 집중되며 우선순위가 낮았던 일정 두 건을 다음 달로 미뤘다.',
        '협업 과정에서 요구사항 전달 오류가 발생해 수정 요청을 처리했다.',
        '예상보다 결과물 검수 단계가 길어져 최종 확정이 지연됐다.',
        '반복 업무 부담이 늘어나 계획했던 자기계발 시간을 줄였다.'
      ],
      neu: [
        '진행 중인 과제의 범위를 재검토하고 불필요한 항목 세 건을 정리했다.',
        '분기별 작업 기록을 문서로 취합해 다음 일정 기준표를 업데이트했다.',
        '기존 방식 대신 새 도구를 일주일간 시범 적용해 장단점을 비교했다.',
        '담당 역할에는 변화가 없었으나 보고 주기와 회의 시간이 조정됐다.',
        '장기 계획 중 단기 실행 항목만 남기고 나머지는 보류 목록으로 옮겼다.',
        '오래된 폴더·파일과 백업 데이터를 일괄 정리했다.'
      ]
    },
    finance: {
      pos: [
        '예상하지 못한 환급·정산금 또는 부수입이 입금되어 여유 자금이 늘었다.',
        '고정 지출 항목을 점검해 불필요한 구독·요금제를 해지했다.',
        '목표로 잡았던 비상금 구간을 예정보다 일찍 달성했다.',
        '적립해 둔 자산 평가액이 상승해 장부상 수익 구간에 진입했다.',
        '연장 계약 또는 추가 거래가 성사되며 월 현금 흐름이 개선됐다.',
        '장기 상환 중이던 부채 일부를 중도 상환해 이자 부담을 줄였다.'
      ],
      neg: [
        '가전·장비 수리 또는 교체 비용이 발생해 예비비를 사용했다.',
        '세금·공과금·보험료 등 정기 지출이 예상보다 높게 청구됐다.',
        '보유 자산 평가액이 단기간 하락해 추가 매수·조정을 보류했다.',
        '계획에 없던 경조사·이동·체류 비용이 한꺼번에 나갔다.',
        '예상했던 입금·정산 일정이 다음 달로 밀렸다.',
        '변동 금리 또는 물가 상승 영향으로 월 고정 지출이 늘어났다.'
      ],
      neu: [
        '월간 수입·지출 내역을 결산해 예산 배분 비율을 미세 조정했다.',
        '만기가 도래한 예금·계좌 조건을 비교해 갱신 여부를 결정했다.',
        '큰 수익이나 손실 없이 정해진 자동이체와 적립 계획이 그대로 유지됐다.',
        '현금 비중과 투자 비중을 점검하고 리밸런싱 시점을 다음 분기로 잡았다.',
        '보험·세금 공제 증빙 자료를 모아 연간 정산 폴더에 보관했다.'
      ]
    },
    relation: {
      pos: [
        '오랫동안 연락이 뜸했던 지인과 다시 연락이 닿아 정보를 교환했다.',
        '실무·관심 분야가 겹치는 새 모임에 참여해 정기 연락처를 확보했다.',
        '주변인의 소개로 도움이 되는 전문가·경력자와 짧은 미팅을 진행했다.',
        '가족 또는 가까운 지인과의 주요 일정 합의가 갈등 없이 마무리됐다.',
        '어려웠던 협의에서 상대측과 조건을 절충해 공동 진행에 합의했다.',
        '지인의 추천으로 새로운 기회·정보를 공식 공고보다 먼저 접했다.'
      ],
      neg: [
        '연락 시점이나 표현 방식 차이로 지인·동료와 오해가 생겨 해명했다.',
        '함께 진행하던 일정이 상대측 사정으로 갑자기 취소·연기됐다.',
        '가족 또는 가까운 사람의 일정 변수가 생겨 주말 계획을 변경했다.',
        '무리한 부탁을 거절하는 과정에서 어색한 분위기가 잠시 이어졌다.',
        '오래 함께한 동료·지인이 다른 지역이나 소속으로 이동해 교류가 줄었다.',
        '메시지 회신 지연으로 약속 장소·시간이 엇갈렸다.'
      ],
      neu: [
        '정기 모임 참석 횟수를 조정하고 핵심 관계 위주로 일정을 단순화했다.',
        '연락처와 메신저 그룹을 정리하며 활동이 없는 방에서 나왔다.',
        '다가오는 가족 행사 날짜와 분담 역할을 미리 확정했다.',
        '새 인맥을 넓히기보다 기존 지인들과의 식사·통화를 유지했다.',
        '협업 메신저의 알림 시간을 근무·활동 시간대로 제한했다.'
      ]
    },
    health: {
      pos: [
        '정기 검진에서 주요 수치가 이전보다 안정 범위로 돌아온 것을 확인했다.',
        '기상·취침 시각을 일정하게 맞추며 주중 평균 수면 시간이 늘었다.',
        '미뤄 두었던 운동 루틴을 주 3회 이상 연속으로 유지했다.',
        '만성적으로 불편하던 근육·관절 통증이 관리 이후 완화됐다.',
        '식비·배달 빈도를 줄이고 정해진 식사 시간으로 생활 패턴을 정비했다.',
        '집중력이 떨어지던 오후 시간대에 짧은 산책·휴식 규칙이 자리 잡았다.'
      ],
      neg: [
        '감기·몸살 또는 피로 누적으로 며칠간 예정된 일정을 취소하고 쉬었다.',
        '야근·수면 부족이 겹치며 집중력 저하와 두통이 반복됐다.',
        '치과·정형외과 등 예상하지 못한 병원 진료와 검사 비용이 발생했다.',
        '허리·목·어깨 등 통증이 심해져 물리치료나 약 처방을 받았다.',
        '생활 리듬이 무너지며 2주 가까이 운동과 식단 관리를 중단했다.',
        '스트레스가 높아지면서 위장 불편 또는 불면 증상을 겪었다.'
      ],
      neu: [
        '건강검진 예약을 완료하고 필요한 사전 안내 사항을 확인했다.',
        '평소 복용하던 영양제·상비약 유통기한을 점검하고 새로 교체했다.',
        '계절 변화에 맞춰 침구·실내 습도와 작업 책상 높이를 다시 맞췄다.',
        '특별한 질환이나 호전 없이 기존 컨디션 수준을 유지했다.',
        '주말 중 하루를 비워 밀린 집안일과 세탁·장보기를 처리했다.'
      ]
    }
  };

  // Custom domain packs registered via registerPool()
  var DOMAIN_POOLS = {
    dev: {
      pos: [
        '운영 중이던 서비스의 병목 구간을 개선해 응답 속도를 크게 단축했다.',
        '자동 테스트·배포 파이프라인을 정리해 배포 오류 빈도를 줄였다.',
        '기술 문서나 오픈소스 기여 내용이 외부 개발자들 사이에서 공유됐다.'
      ],
      neg: [
        '배포 직후 예상하지 못한 장애가 발생해 긴급 롤백과 원인 분석을 진행했다.',
        '외부 API 정책·버전 변경으로 기존 연동 코드를 급하게 수정했다.'
      ],
      neu: [
        '의존성 라이브러리 버전을 일괄 점검하고 보안 패치를 적용했다.'
      ]
    },
    business: {
      pos: [
        '신규 고객 유입 채널에서 첫 유료 전환 건이 발생해 단가를 검증했다.',
        '기존 거래처와 재계약 조건을 갱신하며 최소 물량을 확보했다.'
      ],
      neg: [
        '원가 또는 광고 단가가 상승하며 수익성이 일시적으로 낮아졌다.',
        '입점·납품 일정이 거래처 사정으로 지연돼 재고 관리에 차질이 생겼다.'
      ],
      neu: [
        '분기 세무 증빙과 거래처 정산 내역을 회계 담당과 대조했다.'
      ]
    },
    student: {
      pos: [
        '중요 발표·과제에서 상위권 평가를 받아 장학금·연구 기회를 노릴 수 있게 됐다.',
        '전공 핵심 개념 정리가 끝나 시험 준비 속도가 빨라졌다.'
      ],
      neg: [
        '조별 과제 일정 조율이 어긋나 본인 분량 외 추가 수정을 떠맡았다.',
        '실험·자료 분석 결과가 가설과 다르게 나와 재검증 기간이 필요해졌다.'
      ],
      neu: [
        '다음 학기 수강 계획과 졸업 요건 이수 현황을 체크리스트로 점검했다.'
      ]
    },
    jobseek: {
      pos: [
        '지원한 곳 중 한 곳에서 서류 통과 연락을 받아 실무 면접 일정을 확정했다.',
        '포트폴리오 핵심 사례를 재구성한 뒤 응답률이 눈에 띄게 올라갔다.'
      ],
      neg: [
        '최종 면접까지 진행한 공고가 채용 보류 또는 불합격으로 종료됐다.',
        '준비하던 시험 일정이 겹치며 한 가지 전형에만 집중하기로 결정했다.'
      ],
      neu: [
        '최근 3개월 지원 이력과 탈락 사유 메모를 정리해 다음 목표 기업군을 좁혔다.'
      ]
    },
    moving: {
      pos: [
        '조건에 맞는 주거 공간 또는 임대 갱신 안을 찾아 계약을 마무리했다.',
        '통근·이동 동선이 단축되며 하루 여유 시간이 확보됐다.'
      ],
      neg: [
        '계약 조건이나 수리 범위 문제로 입주·이사 일정이 한 차례 밀렸다.',
        '관리비·교통비 상승으로 월 고정 이동 비용이 늘었다.'
      ],
      neu: [
        '다가오는 계약 만료일에 맞춰 주변 시세와 보증금 조건을 조사했다.'
      ]
    }
  };

  function registerPool(domainKey, poolObject) {
    if (!domainKey || !poolObject || typeof poolObject !== 'object') {
      throw new Error('[PFS.events.registerPool] 유효한 domainKey와 poolObject가 필요합니다.');
    }
    var target = DOMAIN_POOLS[domainKey] || { pos: [], neg: [], neu: [] };
    ['pos', 'neg', 'neu'].forEach(function (tone) {
      if (Array.isArray(poolObject[tone])) {
        target[tone] = target[tone].concat(poolObject[tone].filter(function (x) {
          return typeof x === 'string' && x.trim().length > 0;
        }));
      }
    });
    DOMAIN_POOLS[domainKey] = target;
    return target;
  }

  function listPools() {
    var out = {};
    Object.keys(BASE_POOLS).forEach(function (k) {
      out[k] = {
        pos: BASE_POOLS[k].pos.length,
        neg: BASE_POOLS[k].neg.length,
        neu: BASE_POOLS[k].neu.length
      };
    });
    Object.keys(DOMAIN_POOLS).forEach(function (k) {
      out['domain:' + k] = {
        pos: DOMAIN_POOLS[k].pos.length,
        neg: DOMAIN_POOLS[k].neg.length,
        neu: DOMAIN_POOLS[k].neu.length
      };
    });
    return out;
  }

  function randomDateBetween(rng, startDate, endDate) {
    var s = startDate.getTime();
    var e = Math.max(s, endDate.getTime());
    var spanDays = Math.round((e - s) / 86400000);
    var offset = rngApi.randInt(rng, 0, spanDays);
    var d = new Date(s);
    d.setDate(d.getDate() + offset);
    return d;
  }

  function pickNonDuplicate(rng, candidates, usedSet) {
    var fresh = [];
    for (var i = 0; i < candidates.length; i++) {
      if (!usedSet[candidates[i]]) fresh.push(candidates[i]);
    }
    var pool = fresh.length ? fresh : candidates;
    var chosen = rngApi.pick(rng, pool);
    if (chosen) usedSet[chosen] = true;
    return chosen;
  }

  function buildPeriodSummary(axisLabel, tone, eventCount) {
    if (tone === 'pos') {
      return axisLabel + ' 중심으로 긍정적 변화가 우세했다. 주요 기록 ' + eventCount + '건이 확인됐다.';
    }
    if (tone === 'neg') {
      return axisLabel + ' 분야에서 일정 지연·부담 요인이 겹쳤다. 주요 기록 ' + eventCount + '건이 발생했다.';
    }
    return axisLabel + ' 영역이 큰 급변 없이 조정 구간을 통과했다. 주요 기록 ' + eventCount + '건이 남았다.';
  }

  function buildEventsForWorldline(profile, worldline, options) {
    var opts = options || {};
    var rng = rngApi.mulberry32((worldline.worldlineSeed ^ 0x9e3779b1) >>> 0);
    var used = {};
    var domainKeys = (profile && Array.isArray(profile.domainKeys)) ? profile.domainKeys : [];
    var keywords = (profile && Array.isArray(profile.keywords)) ? profile.keywords : [];
    var maxKeywordTags = opts.maxKeywordTags !== undefined ? opts.maxKeywordTags : 2;
    var keywordUsed = 0;
    var lastAxis = -1;
    var periodsOut = [];
    var flatEvents = [];

    for (var i = 0; i < worldline.timeline.length; i++) {
      var snap = worldline.timeline[i];
      var axisIdx = snap.dominantAxisIndex;
      // Mild cooldown when intensity is low so identical categories don't stack every single period
      if (axisIdx === lastAxis && snap.intensity < 0.45 && rng() < 0.55) {
        axisIdx = (axisIdx + rngApi.randInt(rng, 1, 3)) % 4;
      }
      lastAxis = axisIdx;

      var axisMeta = cfg.AXES[axisIdx] || cfg.AXES[0];
      var tone = snap.tone;
      var eventCount = snap.intensity >= 0.72 ? 2 : 1;
      var items = [];

      for (var e = 0; e < eventCount; e++) {
        var useDomainPool = (e === 0 && domainKeys.length > 0 && rng() < 0.38);
        var chosenText = null;
        var chosenCategory = axisMeta.id;

        if (useDomainPool) {
          var dk = rngApi.pick(rng, domainKeys);
          var dpool = DOMAIN_POOLS[dk] && DOMAIN_POOLS[dk][tone];
          if (dpool && dpool.length) {
            chosenText = pickNonDuplicate(rng, dpool, used);
            chosenCategory = axisMeta.id;
          }
        }
        if (!chosenText) {
          var bpool = (BASE_POOLS[axisMeta.id] && BASE_POOLS[axisMeta.id][tone]) || BASE_POOLS.work.neu;
          chosenText = pickNonDuplicate(rng, bpool, used);
        }

        // Optional safe framing for user anchor keyword (never modifies sentence particles)
        if (keywordUsed < maxKeywordTags && keywords.length > 0 && rng() < 0.25) {
          var kw = keywords[keywordUsed % keywords.length];
          chosenText = josa.frameKeyword(kw) + ' ' + chosenText;
          keywordUsed++;
        }

        var eventDate = randomDateBetween(rng, snap.startDate, snap.endDate);
        var dateLabel = josa.formatDateKo(eventDate);
        var evObj = {
          id: 'ev_' + i + '_' + e,
          periodIndex: snap.index,
          timestamp: eventDate.getTime(),
          date: dateLabel,
          axis: chosenCategory,
          axisLabel: axisMeta.label,
          tone: tone,
          text: chosenText,
          line: dateLabel + ' — ' + chosenText
        };
        items.push(evObj);
        flatEvents.push(evObj);
      }

      // Sort events chronologically inside period
      items.sort(function (a, b) { return a.timestamp - b.timestamp; });

      var periodTitle = snap.resolution === 'year'
        ? snap.startDate.getFullYear() + '년'
        : (snap.resolution === 'month'
          ? josa.formatMonthKo(snap.startDate)
          : josa.formatDateKo(snap.startDate) + ' ~ ' + josa.formatDateKo(snap.endDate));

      periodsOut.push({
        index: snap.index,
        title: periodTitle,
        resolution: snap.resolution,
        axis: axisMeta.id,
        axisLabel: axisMeta.label,
        tone: tone,
        deltas: snap.deltas,
        summary: buildPeriodSummary(axisMeta.label, tone, items.length),
        events: items
      });
    }

    flatEvents.sort(function (a, b) { return a.timestamp - b.timestamp; });

    return {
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
