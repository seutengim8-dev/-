(function (root) {
  'use strict';
  var PFS = root.PFS = root.PFS || {};

  var PRESETS = [
    {
      id: 'none',
      label: '기본 경로 (개입 없음)',
      desc: '현재 프로파일과 거시국면 그대로 진행',
      driftWorkDelta: 0, driftFinDelta: 0, driftRelDelta: 0, driftHealthDelta: 0,
      volMul: 1.0, shockMul: 1.0,
      latentDelta: {},
      initialStateDelta: [0, 0, 0, 0],
      eventProbMulByAxis: {}
    },
    {
      id: 'emergency_buffer',
      label: '비상금 강화 (생활비 12개월 확보)',
      desc: '재무 하방 충격 완화 및 저축·안정성 강화',
      driftWorkDelta: 0.01, driftFinDelta: 0.045, driftRelDelta: 0.01, driftHealthDelta: 0.02,
      volMul: 0.88, shockMul: 0.85,
      latentDelta: { slack: 0.16, sensitivity: -0.08, inertia: 0.05 },
      initialStateDelta: [0, 0.25, 0, 0.05],
      eventProbMulByAxis: { finance: 0.92 }
    },
    {
      id: 'career_upskill',
      label: '역량·이직 올인 (주 10시간 투자)',
      desc: '커리어 기대수익 확대, 단기 건강 피로·변동성 증가',
      driftWorkDelta: 0.075, driftFinDelta: 0.035, driftRelDelta: -0.015, driftHealthDelta: -0.03,
      volMul: 1.12, shockMul: 1.08,
      latentDelta: { momentum: 0.15, volatility: 0.08, slack: -0.06 },
      initialStateDelta: [0.15, 0, 0, -0.05],
      eventProbMulByAxis: { work: 1.25 }
    },
    {
      id: 'health_reset',
      label: '수면·운동 루틴 고정 (주 4회)',
      desc: '번아웃·만성 리스크 감소 및 업무 회복탄력성 개선',
      driftWorkDelta: 0.02, driftFinDelta: 0.01, driftRelDelta: 0.025, driftHealthDelta: 0.075,
      volMul: 0.92, shockMul: 0.82,
      latentDelta: { slack: 0.10, sensitivity: -0.14, inertia: 0.08 },
      initialStateDelta: [0.05, 0, 0.05, 0.25],
      eventProbMulByAxis: { health: 0.85 }
    },
    {
      id: 'debt_deleverage',
      label: '고금리 부채 선상환 집중',
      desc: '지출 통제·부채 축소로 장기 하방 꼬리위험(CVaR) 개선',
      driftWorkDelta: 0.00, driftFinDelta: 0.055, driftRelDelta: -0.005, driftHealthDelta: 0.01,
      volMul: 0.84, shockMul: 0.78,
      latentDelta: { slack: 0.14, volatility: -0.10, inertia: 0.10 },
      initialStateDelta: [0, 0.20, 0, 0],
      eventProbMulByAxis: { finance: 0.88 }
    },
    {
      id: 'side_income',
      label: '부업·수익 다각화 실험',
      desc: '상방 잠재력(P90) 확대, 변동성·피로도 소폭 상승',
      driftWorkDelta: 0.04, driftFinDelta: 0.06, driftRelDelta: -0.02, driftHealthDelta: -0.035,
      volMul: 1.22, shockMul: 1.15,
      latentDelta: { momentum: 0.12, volatility: 0.14, entropyHint: 0.08 },
      initialStateDelta: [0.08, 0.10, -0.03, -0.06],
      eventProbMulByAxis: { finance: 1.22, work: 1.15 }
    }
  ];

  function getById(id) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return PRESETS[0];
  }

  PFS.interventions = Object.freeze({
    PRESETS: PRESETS,
    getById: getById
  });
})(typeof window !== 'undefined' ? window : globalThis);
