(function (root) {
  'use strict';

  // 본체(06-events.js)를 건드리지 않고 사건 데이터를 플러그인처럼 확장하는 예시 파일입니다.
  // 규칙: 건조하고 사실적인 과거형 기록 문장만 넣고, 소설형 비유는 쓰지 않습니다.
  var PFS = root.PFS = root.PFS || {};
  if (!PFS.events) return;

  PFS.events.registerPool('dev', {
    pos: [
      '기존 레거시 모듈을 분리 정리해 신규 기능 추가 속도가 빨라졌다.',
      '성능 프로파일링으로 메모리 누수 원인을 찾아 운영 비용을 낮췄다.'
    ],
    neg: [
      '데이터베이스 마이그레이션 작업 중 지연이 생겨 야간 점검이 길어졌다.'
    ],
    neu: [
      '코딩 컨벤션과 폴더 구조 문서를 팀 내부 기준으로 다시 정리했다.'
    ]
  });

  PFS.events.registerPool('health', {
    pos: [
      '주간 유산소 운동 기록을 4주 연속 누락 없이 채웠다.'
    ],
    neg: [
      '장시간 앉아 있는 일정이 이어지며 목·어깨 결림이 재발했다.'
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);
