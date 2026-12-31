(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};

  var AXES = [
    { id: 'work', label: '일·학업', index: 0 },
    { id: 'finance', label: '재정', index: 1 },
    { id: 'relation', label: '관계', index: 2 },
    { id: 'health', label: '건강·생활', index: 3 }
  ];

  var STAGES = [
    { id: 'teen', label: '중·고등학생' },
    { id: 'student', label: '대학생·대학원생' },
    { id: 'jobseek', label: '취업준비생' },
    { id: 'worker', label: '직장인' },
    { id: 'business', label: '프리랜서·사업가' }
  ];

  var DEFAULT_SIM = {
    totalRuns: 1000000,
    chunkSize: 40000,
    stepsPerYear: 12,
    substepsPerPeriod: 4,
    histBins: 40,
    maxWorkers: 4,
    minRunsPerWorker: 100000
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
    VERSION: '2.0.0',
    AXES: AXES,
    STAGES: STAGES,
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
    LATENT_RULES: LATENT_RULES
  });
})(typeof window !== 'undefined' ? window : globalThis);
