# Parallel Future Simulator v4 Support Pack (`pfs_support_pack-v4`)

외부 네트워크 요청 없이 브라우저에서 즉시 동작하는 4축(일·학업, 재정, 관계, 건강) 미래 사건 시뮬레이터 v4 모듈·예제·도구·번들 패키지입니다.

## 디렉터리 구조

* `src/core/`: `01-config.js`(설정·Cholesky·CTMC 생성행렬 `MACRO_GENERATOR_Q`), `02-rng.js`(mulberry32 / sfc32 PRNG·비대칭 쇼크), `03-josa.js`(한국어 조사·KRW·날짜 포맷)
* `src/logic/`: `04-profiler.js`(텍스트·수치·개입 분석), `05-engine.js`(CTMC·4D SDE·Welford 병합·팬차트·리스크 지표·대표 경로·고속 비교), `06-events.js`(코어 88건·`EVENT_META` 88건·인과 링크 31건·코호트 확률), `07-validator.js`(프로파일·사건·팩 스키마·PSD·전이행렬·Brier/ECE)
* `src/infra/`: `08-storage.js`(v4 localStorage 키·레거시 마이그레이션·백업/CSV/복사), `09-worker.js`(Web Worker 병렬화·설정 직렬화·폴백)
* `src/data/`: `interventions.js`(개입 프리셋 6종), `custom-pack.example.js`(커스텀 팩 예제 2건), `packs/*.pack.js`(도메인 팩 10종 × 10건 = 100건)
* `examples/`: `integration-snippet.html`, `event-pack-editor.html`, `tuning-studio.html`
* `dist/`: 단일 오프라인 HTML 번들 3종
  * `parallel_future_simulator-v4.html`
  * `event-pack-editor-v4.html`
  * `tuning-studio-v4.html`
* `tests/test.html`: 브라우저 오프라인 자체 검증 스위트
* `tools/check_quality.py`: Python 정적 품질·오프라인·수치·카탈로그 검사기
* `build.py`: 단일 HTML 3종 인라인 번들러 및 ZIP 패키저

## 주요 수치·데이터 요약

* 버전: `4.0.0`
* 코어 이벤트: 88건 (`EVENT_META` 88건, `BASE_CAUSAL_LINKS` 31건)
* 도메인 팩: `business`, `design`, `dev`, `family`, `finance`, `health`, `jobseek`, `moving`, `student`, `writing` (각 10건, 총 100건)
* 예제 커스텀 팩: `custom-pack.example.js` (2건, `cust_patent_file`, `cust_public_lecture`)
* 개입 프리셋: 6종 (`none`, `emergency_buffer`, `career_upskill`, `health_reset`, `debt_deleverage`, `side_income`)
* 스토리지 키: `pfs_history_v4`, `pfs_predictions_v4`, `pfs_bookmarks_v4`, `pfs_custom_packs_v4`
* 오프라인 규칙: `fetch(`, `XMLHttpRequest`, 외부 URL 및 폰트 참조 미사용

## 사용 방법

```bash
# 단일 HTML 3종 빌드 + ZIP 패키징
python3 build.py --zip ../pfs_support_pack-v4.zip

# 정적 품질 검사
python3 tools/check_quality.py
```

빌드된 `dist/parallel_future_simulator-v4.html`, `dist/event-pack-editor-v4.html`, `dist/tuning-studio-v4.html` 및 `tests/test.html`은 별도 서버 없이 브라우저에서 직접 열어 실행할 수 있습니다.
