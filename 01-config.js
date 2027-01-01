(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};

  var AXES = [
    { id: 'work', label: '일·학업', index: 0, weight: 0.30 },
    { id: 'finance', label: '재정', index: 1, weight: 0.30 },
    { id: 'relation', label: '관계', index: 2, weight: 0.18 },
    { id: 'health', label: '건강·생활', index: 3, weight: 0.22 }
  ];

  var STAGES = [
    { id: 'teen', label: '중·고등학생' },
    { id: 'student', label: '대학생·대학원생' },
    { id: 'jobseek', label: '취업준비생' },
    { id: 'worker', label: '직장인' },
    { id: 'business', label: '프리랜서·사업가' }
  ];

  var SELECTION_MODES = [
    { id: 'most_realistic', label: '가장 현실적인 대표 1개 (최빈·중심 궤적)' },
    { id: 'median', label: '중앙값 P50 대표 경로' },
    { id: 'p90', label: '상방 P90 대표 경로 (상위 10%)' },
    { id: 'p10', label: '하방 P10 대표 경로 (하위 10%)' },
    { id: 'random', label: '무작위 1개 (기존 방식)' }
  ];

  // Canonical 4x4 target correlation matrix for [work, finance, relation, health]
  var CORR_MATRIX = [
    [1.00, 0.48, 0.12, -0.10],
    [0.48, 1.00, 0.22, 0.18],
    [0.12, 0.22, 1.00, 0.24],
    [-0.10, 0.18, 0.24, 1.00]
  ];

  function decomposeCholesky(matrix) {
    if (!Array.isArray(matrix) || !matrix.length) return { ok: false, error: '행렬이 비어 있습니다.', L: null };
    var n = matrix.length;
    var L = [];
    for (var i = 0; i < n; i++) {
      if (!Array.isArray(matrix[i]) || matrix[i].length !== n) {
        return { ok: false, error: '정사각 행렬이 아닙니다.', L: null };
      }
      L.push(new Array(n).fill(0));
    }
    for (var r = 0; r < n; r++) {
      for (var c = 0; c <= r; c++) {
        var symDiff = Math.abs(Number(matrix[r][c]) - Number(matrix[c][r]));
        if (symDiff > 1e-6) {
          return { ok: false, error: '대칭성 위반 (' + r + ',' + c + ')', L: null };
        }
        var sum = 0;
        for (var k = 0; k < c; k++) sum += L[r][k] * L[c][k];
        if (r === c) {
          var diag = Number(matrix[r][r]) - sum;
          if (!Number.isFinite(diag) || diag <= 1e-9) {
            return { ok: false, error: '양의 정부호(PD) 위반: 대각 성분 ' + r + ' (' + diag.toFixed(6) + ')', L: null };
          }
          L[r][c] = Math.sqrt(diag);
        } else {
          L[r][c] = (Number(matrix[r][c]) - sum) / L[c][c];
        }
      }
    }
    return { ok: true, error: null, L: L };
  }

  function roundMatrix(mat, digits) {
    var f = Math.pow(10, digits || 8);
    return mat.map(function (row) {
      return row.map(function (v) { return Math.round(v * f) / f; });
    });
  }

  function validateTransitionMatrix(mat) {
    if (!Array.isArray(mat) || mat.length < 2) return { ok: false, error: '전이행렬 차원 오류' };
    var n = mat.length;
    for (var i = 0; i < n; i++) {
      if (!Array.isArray(mat[i]) || mat[i].length !== n) return { ok: false, error: '정사각 행렬이 아닙니다.' };
      var s = 0;
      for (var j = 0; j < n; j++) {
        var v = Number(mat[i][j]);
        if (!Number.isFinite(v) || v < 0 || v > 1) return { ok: false, error: '원소 범위 오류 (' + i + ',' + j + ')' };
        s += v;
      }
      if (Math.abs(s - 1.0) > 1e-3) return { ok: false, error: i + '행 합계 오류: ' + s.toFixed(4) };
    }
    return { ok: true, error: null };
  }

  // Exact CTMC matrix exponential via uniformization: exp(Q * dt)
  // Guaranteed non-negative probabilities and exact row sum = 1.0
  function matrixExpUniformized(Q, dt) {
    var n = Q.length;
    var t = Math.max(0, Number(dt) || 0);
    var res = [];
    var i, j, k;
    for (i = 0; i < n; i++) {
      res.push(new Array(n).fill(0));
      res[i][i] = 1.0;
    }
    if (t === 0) return res;

    var lambda = 0;
    for (i = 0; i < n; i++) {
      var rate = -Number(Q[i][i]);
      if (rate > lambda) lambda = rate;
    }
    if (lambda <= 1e-12) return res;

    // P_unif = I + Q / lambda (stochastic matrix)
    var Pu = [];
    for (i = 0; i < n; i++) {
      Pu.push(new Array(n).fill(0));
      for (j = 0; j < n; j++) {
        Pu[i][j] = (i === j ? 1.0 : 0.0) + Number(Q[i][j]) / lambda;
        if (Pu[i][j] < 0) Pu[i][j] = 0;
      }
      var rSum = 0;
      for (j = 0; j < n; j++) rSum += Pu[i][j];
      if (rSum > 0) for (j = 0; j < n; j++) Pu[i][j] /= rSum;
    }

    var alpha = lambda * t;
    // Truncate Poisson tail strictly below 1e-12
    var maxK = Math.max(20, Math.min(200, Math.ceil(alpha + 8 * Math.sqrt(Math.max(1, alpha)) + 16)));
    var w = Math.exp(-alpha);
    var out = [];
    var power = [];
    for (i = 0; i < n; i++) {
      out.push(new Array(n).fill(0));
      power.push(new Array(n).fill(0));
      power[i][i] = 1.0;
      out[i][i] = w;
    }
    var weightSum = w;
    for (k = 1; k <= maxK; k++) {
      w = w * alpha / k;
      var nextPow = [];
      for (i = 0; i < n; i++) {
        nextPow.push(new Array(n).fill(0));
        for (j = 0; j < n; j++) {
          var acc = 0;
          for (var m = 0; m < n; m++) acc += power[i][m] * Pu[m][j];
          nextPow[i][j] = acc;
          out[i][j] += w * acc;
        }
      }
      power = nextPow;
      weightSum += w;
      if (1.0 - weightSum < 1e-12 && k > alpha + 4) break;
    }

    // Normalize rows to exact 1.0
    for (i = 0; i < n; i++) {
      var s = 0;
      for (j = 0; j < n; j++) {
        if (out[i][j] < 0) out[i][j] = 0;
        s += out[i][j];
      }
      if (s > 0) for (j = 0; j < n; j++) out[i][j] /= s;
    }
    return out;
  }

  // Approximate generator Q from annual transition matrix P using series log(I + A) or eigen/fallback
  function estimateGeneratorFromAnnual(P) {
    var n = P.length;
    var Q = [];
    var i, j, k;
    // Direct inverse-scaling for 3x3 mildly diagonally dominant matrix via log(P) = log(I + (P - I))
    // Use Padé-like Halley or repeated square root if needed: P^(1/m) -> m * (P^(1/m) - I)
    // Repeated Denman-Beavers / Newton sqrt for m = 8 steps is fast and accurate for stochastic matrices
    var A = P.map(function (row) { return row.slice(); });
    // Compute 3 matrix square roots via fixed-point iteration X_{t+1} = 0.5*(X_t + M*X_t^-1) — or simpler Taylor on (A-I) after 4 sqrts
    function matMul(X, Y) {
      var Z = [];
      for (var r = 0; r < n; r++) {
        Z.push(new Array(n).fill(0));
        for (var c = 0; c < n; c++) {
          var acc = 0;
          for (var m = 0; m < n; m++) acc += X[r][m] * Y[m][c];
          Z[r][c] = acc;
        }
      }
      return Z;
    }
    function matInv3(M) {
      var a = M[0][0], b = M[0][1], c = M[0][2];
      var d = M[1][0], e = M[1][1], f = M[1][2];
      var g = M[2][0], h = M[2][1], ii = M[2][2];
      var A00 = e * ii - f * h, A01 = -(d * ii - f * g), A02 = d * h - e * g;
      var A10 = -(b * ii - c * h), A11 = a * ii - c * g, A12 = -(a * h - b * g);
      var A20 = b * f - c * e, A21 = -(a * f - c * d), A22 = a * e - b * d;
      var det = a * A00 + b * A01 + c * A02;
      if (Math.abs(det) < 1e-12) return null;
      return [
        [A00 / det, A10 / det, A20 / det],
        [A01 / det, A11 / det, A21 / det],
        [A02 / det, A12 / det, A22 / det]
      ];
    }
    var usedSqrts = 0;
    if (n === 3) {
      var okSqrt = true;
      for (var s = 0; s < 3 && okSqrt; s++) {
        var X = A.map(function (r) { return r.slice(); });
        for (var it = 0; it < 20; it++) {
          var invX = matInv3(X);
          if (!invX) { okSqrt = false; break; }
          var AXinv = matMul(A, invX);
          var maxD = 0;
          for (i = 0; i < n; i++) {
            for (j = 0; j < n; j++) {
              var nxt = 0.5 * (X[i][j] + AXinv[i][j]);
              maxD = Math.max(maxD, Math.abs(nxt - X[i][j]));
              X[i][j] = nxt;
            }
          }
          if (maxD < 1e-11) break;
        }
        if (okSqrt) { A = X; usedSqrts++; }
      }
    }
    // log(A) = sum_{k=1}^{16} (-1)^{k-1}/k * (A - I)^k
    var B = [];
    var term = [];
    for (i = 0; i < n; i++) {
      B.push(new Array(n).fill(0));
      term.push(new Array(n).fill(0));
      Q.push(new Array(n).fill(0));
      for (j = 0; j < n; j++) {
        B[i][j] = A[i][j] - (i === j ? 1.0 : 0.0);
        term[i][j] = B[i][j];
      }
    }
    var scale = Math.pow(2, usedSqrts);
    for (k = 1; k <= 16; k++) {
      var coef = ((k % 2 === 1) ? 1.0 : -1.0) / k;
      for (i = 0; i < n; i++) {
        for (j = 0; j < n; j++) Q[i][j] += coef * term[i][j];
      }
      term = matMul(term, B);
    }
    var hadNegativeOffDiag = false;
    for (i = 0; i < n; i++) {
      for (j = 0; j < n; j++) {
        Q[i][j] *= scale;
        if (i !== j && Q[i][j] < -1e-9) { hadNegativeOffDiag = true; Q[i][j] = 0; }
        else if (i !== j && Q[i][j] < 0) Q[i][j] = 0;
      }
      var offSum = 0;
      for (j = 0; j < n; j++) if (i !== j) offSum += Q[i][j];
      Q[i][i] = -offSum;
    }
    return { Q: roundMatrix(Q, 6), validGenerator: !hadNegativeOffDiag };
  }

  function computeStationaryDist(P) {
    var n = P.length;
    var pi = new Array(n).fill(1 / n);
    for (var it = 0; it < 200; it++) {
      var nxt = new Array(n).fill(0);
      for (var i = 0; i < n; i++) {
        for (var j = 0; j < n; j++) nxt[j] += pi[i] * P[i][j];
      }
      var diff = 0;
      for (var k = 0; k < n; k++) {
        diff = Math.max(diff, Math.abs(nxt[k] - pi[k]));
        pi[k] = nxt[k];
      }
      if (diff < 1e-12) break;
    }
    return pi;
  }

  var cholRes = decomposeCholesky(CORR_MATRIX);
  var CORR_CHOLESKY = cholRes.ok ? roundMatrix(cholRes.L, 8) : [
    [1.00000000, 0.00000000, 0.00000000, 0.00000000],
    [0.48000000, 0.87726849, 0.00000000, 0.00000000],
    [0.12000000, 0.18512007, 0.97536176, 0.00000000],
    [-0.10000000, 0.25989763, 0.20903806, 0.93742003]
  ];

  // Macro Markov chain: 0=호황(boom), 1=보합(normal), 2=둔화(slowdown)
  var MACRO_REGIMES = [
    { id: 'boom', label: '경기 확장', driftWork: 0.055, driftFin: 0.065, volMul: 0.95, negShockMul: 0.80, posShockMul: 1.25 },
    { id: 'normal', label: '평년 보합', driftWork: 0.000, driftFin: 0.000, volMul: 1.00, negShockMul: 1.00, posShockMul: 1.00 },
    { id: 'slowdown', label: '경기 둔화', driftWork: -0.060, driftFin: -0.070, volMul: 1.18, negShockMul: 1.35, posShockMul: 0.78 }
  ];

  var MACRO_TRANSITION = [
    [0.52, 0.38, 0.10],
    [0.20, 0.60, 0.20],
    [0.12, 0.42, 0.46]
  ];

  // Exact CTMC generator Q verified against scipy.linalg.logm(MACRO_TRANSITION)
  // expm(Q * 1.0) reproduces MACRO_TRANSITION to < 1e-6 (1.67e-16 unrounded)
  var MACRO_GENERATOR_Q = [
    [-0.803137, 0.737365, 0.065772],
    [0.383316, -0.806916, 0.423600],
    [0.097054, 0.880496, -0.977550]
  ];

  var DEFAULT_SIM = {
    totalRuns: 1000000,
    eventCount: 80000,
    chunkSize: 40000,
    substepsPerYear: 12,
    substepsPerMonth: 4,
    substepsPerWeek: 1,
    histBins: 40,
    maxWorkers: 4,
    minRunsPerWorker: 100000,
    candidateLimit: 1200,
    cohortRuns: 4000,
    selectionMode: 'most_realistic',
    prng: 'mulberry32',
    useAntithetic: false
  };

  var RESOLUTION_RULES = {
    weekMaxDays: 45,
    monthMaxMonths: 18,
    toggleMinMonths: 13,
    toggleMaxMonths: 36
  };

  var BANNED_POETIC_WORDS = [
    '입김', '여운', '파동', '궤도', '매듭', '조용히', '창밖',
    '한 정거장', '뒤를 돌아보며', '흩어지는 오후', '조용한 확인',
    '말을 걸어오는', '결이 비슷한', '숨을 쉴 수 있는'
  ];

  var BANNED_TRIVIAL_PHRASES = [
    '카드 1장', '카드를 해지', '가계부', '영수증', '캘린더에', '폴더·파일',
    '유통기한', '구독·요금제', '주간 합산', '모임 참여 횟수', '연락처를 정리',
    '알림 시간을', '집안일과 세탁', '책상 높이를', '장보기를', '안내 사항을 확인',
    '메신저 그룹을 정리', '주말 중 하루를 비워'
  ];

  var BANNED_VAGUE_SUBSTRINGS = [
    '또는', '혹은', '1~2회', '1~2개', '외부 관계자', '가까운 지인',
    '큰 금액의 예정', '예상 못한 제안', '누군가', '어딘가', '「', '」'
  ];

  var ADULT_ONLY_KEYWORDS = [
    '퇴사', '권고사직', '이직 계약', '결혼식', '혼인신고', '전세 계약', '월세 계약',
    '주택 청약', '준중형 승용차', '법인 전환', '사업자등록', '세무조사'
  ];

  var STOPWORDS = {
    '나는': 1, '저는': 1, '내가': 1, '제가': 1, '지금': 1, '요즘': 1, '최근': 1,
    '계속': 1, '조금': 1, '많이': 1, '아주': 1, '정말': 1, '진짜': 1, '그냥': 1,
    '원래': 1, '아직': 1, '현재': 1, '앞으로': 1, '미래': 1, '생각': 1, '마음': 1,
    '사람': 1, '성격': 1, '생활': 1, '하루': 1, '시간': 1, '정도': 1, '때문': 1
  };

  var NEGATION_TOKENS = [
    '안 ', '않', '없', '못 ', '못하', '그만', '중단', '포기', '쉬고', '끊', '멀리', '아니'
  ];

  var VERIFIED_TOPIC_LEXICON = [
    { key: 'dev', label: '소프트웨어 개발', match: ['개발자', '백엔드', '프론트엔드', '프론트', '풀스택', '코딩', '프로그래밍', '파이썬', '자바', '서버'] },
    { key: 'design', label: '디자인', match: ['디자이너', '디자인', 'ui', 'ux', '일러스트', '영상편집', '브랜딩', '그래픽'] },
    { key: 'business', label: '사업·창업', match: ['창업', '사업', '스타트업', '자영업', '쇼핑몰', '외주', '프리랜서', '매장'] },
    { key: 'student', label: '학업·전공', match: ['대학생', '고등학생', '중학생', '대학원', '전공', '논문', '수능', '편입', '유학', '학점'] },
    { key: 'jobseek', label: '취업·이직', match: ['취준', '취업', '이직', '면접', '공시', '공무원', '자격증', '인턴', '퇴사'] },
    { key: 'finance', label: '자산·재무', match: ['주식', 'etf', '코인', '저축', '적금', '부동산', '청약', '전세', '대출', '부채', '빚'] },
    { key: 'health', label: '건강·체력', match: ['헬스', '러닝', '수영', '다이어트', '식단', '허리', '디스크', '불면', '수술', '치료'] },
    { key: 'writing', label: '집필·출판', match: ['글쓰기', '작가', '블로그', '뉴스레터', '출판', '번역', '에디터', '기자'] },
    { key: 'moving', label: '주거·이사', match: ['이사', '자취', '독립', '해외', '이민', '워홀', '지방'] },
    { key: 'family', label: '결혼·가족', match: ['결혼', '연애', '육아', '출산', '자녀', '부모님', '반려견', '반려묘'] }
  ];

  var DOMAIN_RULES = [
    { key: 'dev', label: '개발·IT', keywords: ['개발', '코딩', '프로그래밍', '백엔드', '프론트', '풀스택', '엔지니어', '데이터', '소프트웨어', '서버', '파이썬', '자바'] },
    { key: 'design', label: '디자인·창작', keywords: ['디자인', '디자이너', 'ui', 'ux', '일러스트', '영상', '편집', '브랜딩', '그래픽', '3d', '그림', '사진'] },
    { key: 'business', label: '사업·창업', keywords: ['창업', '사업', '스타트업', '자영업', '대표', '프리랜서', '외주', '매장', '쇼핑몰', '수익화'] },
    { key: 'student', label: '학생·학업', keywords: ['학생', '대학생', '고등학생', '중학생', '대학원', '전공', '논문', '졸업', '학점', '수능', '유학', '학교'] },
    { key: 'jobseek', label: '취업·이직', keywords: ['취준', '취업', '이직', '면접', '서류', '자격증', '공시', '공무원', '포트폴리오', '인턴', '채용', '퇴사'] },
    { key: 'finance', label: '재정·투자', keywords: ['투자', '주식', 'etf', '코인', '저축', '예금', '적금', '부동산', '대출', '빚', '부채', '학자금', '연봉', '월급'] },
    { key: 'health', label: '건강·운동', keywords: ['운동', '헬스', '러닝', '수영', '다이어트', '식단', '수면', '체력', '병원', '허리', '치료', '금연'] },
    { key: 'writing', label: '글쓰기·지식', keywords: ['글쓰기', '작가', '블로그', '뉴스레터', '출판', '책', '독서', '번역', '기자', '에디터'] },
    { key: 'moving', label: '주거·이동', keywords: ['이사', '자취', '전세', '월세', '매수', '청약', '해외', '이민', '워홀', '출장', '독립'] },
    { key: 'family', label: '가족·관계', keywords: ['가족', '부모님', '결혼', '연애', '육아', '출산', '자녀', '동거', '돌봄', '반려견', '반려동물', '남자친구', '여자친구'] }
  ];

  var LATENT_RULES = [
    { axis: 'inertia', pos: ['꾸준', '성실', '루틴', '매일', '계획', '규칙', '안정', '절약', '저축', '장기'], neg: ['즉흥', '변덕', '미루', '중단', '포기', '불규칙', '퇴사'] },
    { axis: 'volatility', pos: ['도전', '창업', '투자', '코인', '스타트업', '이직', '해외', '모험', '프리랜서', '급변'], neg: ['안정', '공무원', '안전', '보수', '예금', '적금', '현상유지'] },
    { axis: 'momentum', pos: ['공부', '성장', '개발', '운동', '자격증', '준비', '실행', '집중', '성과', '승진', '부업', '프로젝트'], neg: ['무기력', '번아웃', '지침', '포기', '정체', '쉬고', '방황', '막막', '우울'] },
    { axis: 'coupling', pos: ['함께', '팀', '동료', '모임', '스터디', '인맥', '멘토', '협업', '가족', '연애', '결혼'], neg: ['혼자', '독립', '개인', '내향', '단독', '1인'] },
    { axis: 'slack', pos: ['여유', '저축', '예금', '흑자', '체력', '운동', '건강', '숙면', '비상금'], neg: ['빚', '대출', '부채', '적자', '수면부족', '야근', '과로', '촉박', '압박', '아프'] },
    { axis: 'sensitivity', pos: ['예민', '불안', '걱정', '스트레스', '긴장', '완벽주의', '조급', '야근', '피로'], neg: ['무던', '느긋', '침착', '회복', '단단', '낙관', '멘탈'] },
    { axis: 'entropyHint', pos: ['변화', '고민', '전환', '미정', '복잡', '겹침', '갈등', '선택', '변수', '불확실'], neg: ['단순', '일관', '고정', '명확', '정해짐', '예측', '반복'] }
  ];

  PFS.config = Object.freeze({
    VERSION: '4.0.0',
    AXES: AXES,
    STAGES: STAGES,
    SELECTION_MODES: SELECTION_MODES,
    CORR_MATRIX: CORR_MATRIX,
    CORR_CHOLESKY: CORR_CHOLESKY,
    MACRO_REGIMES: MACRO_REGIMES,
    MACRO_TRANSITION: MACRO_TRANSITION,
    MACRO_GENERATOR_Q: MACRO_GENERATOR_Q,
    DEFAULT_SIM: DEFAULT_SIM,
    RESOLUTION_RULES: RESOLUTION_RULES,
    BANNED_POETIC_WORDS: BANNED_POETIC_WORDS,
    BANNED_TRIVIAL_PHRASES: BANNED_TRIVIAL_PHRASES,
    BANNED_VAGUE_SUBSTRINGS: BANNED_VAGUE_SUBSTRINGS,
    ADULT_ONLY_KEYWORDS: ADULT_ONLY_KEYWORDS,
    STOPWORDS: STOPWORDS,
    NEGATION_TOKENS: NEGATION_TOKENS,
    VERIFIED_TOPIC_LEXICON: VERIFIED_TOPIC_LEXICON,
    DOMAIN_RULES: DOMAIN_RULES,
    LATENT_RULES: LATENT_RULES,
    decomposeCholesky: decomposeCholesky,
    validateTransitionMatrix: validateTransitionMatrix,
    matrixExpUniformized: matrixExpUniformized,
    estimateGeneratorFromAnnual: estimateGeneratorFromAnnual,
    computeStationaryDist: computeStationaryDist
  });
})(typeof window !== 'undefined' ? window : globalThis);
