(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};
  if (!PFS.events) return;

  PFS.events.registerPool('dev', {
    pos: [
      '클라우드 인프라 비용을 35% 절감한 아키텍처 전환 작업을 완료해 기술 발표에 선정됐다.'
    ],
    neg: [
      '외부 API 버전 종료 공지 대응이 늦어져 3일간 비상 패치 작업을 진행했다.'
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);
