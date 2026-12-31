# PFS 부속·보강 모듈 패키지 (스파게티 방지용)

`parallel_future_simulator.html`을 기능 확장할 때 코드가 한 파일에 뒤엉키지 않도록 **단일 네임스페이스(`window.PFS`) + 단방향 계층 구조**로 분리한 오프라인 부속 코드 모음입니다.

## 왜 `import/export` 대신 `window.PFS`를 쓰나요?
* `file://` 더블클릭 실행 시 ES 모듈(`<script type="module">`)은 브라우저 CORS 정책 때문에 막힙니다.
* 클래식 `<script>` 순서 로딩 + IIFE + `window.PFS` 네임스페이스를 쓰면 **Git·Node·서버 없이도** 로컬 더블클릭과 GitHub Pages 양쪽에서 100% 동일하게 돌아갑니다.
* 배포 시 파일 하나로 올리고 싶으면 `python3 build.py`로 즉시 단일 HTML로 합칠 수 있습니다.

## 폴더 구조 및 단방향 의존성
```
src/
├── core/
│   ├── 01-config.js       # 상수, 도메인/잠재수치 규칙, 금칙 표현 목록 (매직넘버 제거)
│   ├── 02-rng.js          # 시드 PRNG(Mulberry32), crypto 시드, 정규·중꼬리 충격 샘플러
│   └── 03-josa.js         # 한글/숫자/영문 받침 판별, ㄹ 예외(으로/로), 안전 키워드 프레임 「...」
├── logic/
│   ├── 04-profiler.js     # 자유 텍스트 → 7개 잠재수치·나이·도메인·부정어 반영 분석기
│   ├── 05-engine.js       # DOM 무의존 4D 몬테카를로 엔진 + 시드 기반 단일 세계선 100% 재현
│   ├── 06-events.js       # 날짜별 건조한 사실 기록 생성기 + 플러그인 사건 등록 API
│   └── 07-validator.js    # 프로필·시뮬레이션·사건 품질/중복/금칙 표현 자동 검증기
├── infra/
│   ├── 08-storage.js      # 안전 localStorage(버전 스키마), TXT/JSON/CSV(UTF-8 BOM) 저장
│   └── 09-worker.js       # 병렬 Blob Web Worker 브리지 (file:// 차단 시 메인스레드 자동 폴백)
└── data/
    └── custom-pack.example.js  # 본체 수정 없이 사건을 확장하는 예시 플러그인 팩
examples/
└── integration-snippet.html    # 위 모듈을 전부 연결한 최소 동작 예시 HTML
tests/
└── test.html                   # Node 없이 브라우저 더블클릭으로 돌리는 단위 테스트 러너
tools/
└── check_quality.py            # 오프라인 규칙/금칙어/중복 문장 Python 정적 점검기
build.py                        # 분리된 파일을 단일 HTML로 합쳐주는 번들러
```

## 바로 쓰는 방법
1. **동작 확인:** `examples/integration-snippet.html`을 브라우저로 더블클릭합니다.
2. **단위 테스트:** `tests/test.html`을 더블클릭해 모든 `[PASS]` 여부를 확인합니다.
3. **사건 추가:** `06-events.js`를 수정하지 말고 `src/data/`에 새 파일을 만들어 `PFS.events.registerPool('분야', { pos: [...], neg: [...], neu: [...] })`로 등록합니다.
4. **단일 HTML로 다시 합치기 (GitHub 업로드용):**
   ```bash
   python3 build.py --template examples/integration-snippet.html --out dist/parallel_future_simulator.bundle.html
   ```
   기존 본체 HTML에 연결할 때는 `<script src="...">` 태그들을 `examples/integration-snippet.html`과 같은 순서로 넣은 뒤 `--template`에 해당 파일 경로를 넘기면 됩니다.
5. **정적 점검:**
   ```bash
   python3 tools/check_quality.py
   ```
