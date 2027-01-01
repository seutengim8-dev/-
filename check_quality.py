#!/usr/bin/env python3
"""PFS v4 정적 품질·오프라인·수치·카탈로그·팩 정합성 검사기."""
import math
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FORBIDDEN_NET = ['fetch(', 'XMLHttpRequest', 'http://', 'https://', 'fonts.googleapis.com']
EXPECTED_PACKS = [
    'business', 'design', 'dev', 'family', 'finance',
    'health', 'jobseek', 'moving', 'student', 'writing',
]


def strip_js_comments_strings(code: str) -> str:
    out = []
    i = 0
    n = len(code)
    while i < n:
        c = code[i]
        nxt = code[i + 1] if i + 1 < n else ''
        if c == '/' and nxt == '/':
            i += 2
            while i < n and code[i] != '\n':
                i += 1
        elif c == '/' and nxt == '*':
            i += 2
            while i + 1 < n and not (code[i] == '*' and code[i + 1] == '/'):
                i += 1
            i += 2
        elif c in ("'", '"', '`'):
            q = c
            i += 1
            while i < n:
                if code[i] == '\\':
                    i += 2
                elif code[i] == q:
                    i += 1
                    break
                else:
                    i += 1
            out.append(' ')
        elif c == '/' and out:
            prev = ''.join(out[-15:]).rstrip()
            if prev.endswith(('return', 'case')) or (prev and prev[-1] in '(=,[:;!&|?{}-+~^'):
                i += 1
                in_cls = False
                while i < n:
                    if code[i] == '\\':
                        i += 2
                    elif code[i] == '[':
                        in_cls = True
                        i += 1
                    elif code[i] == ']':
                        in_cls = False
                        i += 1
                    elif code[i] == '/' and not in_cls:
                        i += 1
                        break
                    elif code[i] == '\n':
                        break
                    else:
                        i += 1
                out.append(' ')
            else:
                out.append(c)
                i += 1
        else:
            out.append(c)
            i += 1
    return ''.join(out)


def check_delimiters(text: str) -> str:
    stripped = strip_js_comments_strings(text)
    stack = []
    pairs = {')': '(', ']': '[', '}': '{'}
    for ch in stripped:
        if ch in '([{':
            stack.append(ch)
        elif ch in ')]}':
            if not stack or stack[-1] != pairs[ch]:
                return f'괄호 불일치: {ch}'
            stack.pop()
    if stack:
        return f'닫히지 않은 괄호: {stack[-5:]}'
    return ''


def parse_matrix(js_text: str, var_name: str):
    m = re.search(rf'var\s+{var_name}\s*=\s*(\[[\s\S]*?\n\s*\]);', js_text)
    if not m:
        return None
    rows = []
    for rm in re.finditer(r'\[([^\[\]]+)\]', m.group(1)):
        vals = [float(x.strip()) for x in rm.group(1).split(',') if x.strip()]
        if vals:
            rows.append(vals)
    return rows


def mat_exp(M, dt=1.0, terms=32):
    n = len(M)
    res = [[1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]
    term = [[1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]
    for k in range(1, terms + 1):
        term = [[sum(term[i][m] * M[m][j] * dt / k for m in range(n)) for j in range(n)] for i in range(n)]
        res = [[res[i][j] + term[i][j] for j in range(n)] for i in range(n)]
    return res


def cholesky_ok(A):
    n = len(A)
    L = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(i + 1):
            s = A[i][j] - sum(L[i][k] * L[j][k] for k in range(j))
            if i == j:
                if s <= 0:
                    return False, []
                L[i][j] = math.sqrt(s)
            else:
                L[i][j] = s / L[j][j]
    return True, [round(L[i][i], 6) for i in range(n)]


def main() -> int:
    errors = []
    warnings = []

    # 1. JS syntax/delimiter & offline check
    js_files = sorted((ROOT / 'src').rglob('*.js'))
    for p in js_files:
        txt = p.read_text(encoding='utf-8')
        rel = p.relative_to(ROOT).as_posix()
        err = check_delimiters(txt)
        if err:
            errors.append(f'[JS 구문] {rel}: {err}')
        if '</script' in txt.lower():
            errors.append(f'[JS 이스케이프] {rel}: </script 문자열 포함')
        for tok in FORBIDDEN_NET:
            if tok in txt:
                errors.append(f'[오프라인 위반] {rel}: {tok}')

    # 2. HTML templates & built dist check
    html_files = sorted((ROOT / 'examples').glob('*.html')) + sorted((ROOT / 'dist').glob('*.html'))
    for p in html_files:
        txt = p.read_text(encoding='utf-8')
        rel = p.relative_to(ROOT).as_posix()
        for tok in FORBIDDEN_NET:
            if tok in txt:
                errors.append(f'[오프라인 위반] {rel}: {tok}')
    tests_html = ROOT / 'tests' / 'test.html'
    if tests_html.is_file():
        txt = tests_html.read_text(encoding='utf-8')
        for tok in FORBIDDEN_NET:
            if tok in txt:
                errors.append(f'[오프라인 위반] tests/test.html: {tok}')

    # 3. Script src resolution in examples/*.html
    script_re = re.compile(r'<script\s+src=["\']([^"\']+)["\']\s*></script>', re.I)
    for tpl in sorted((ROOT / 'examples').glob('*.html')):
        txt = tpl.read_text(encoding='utf-8')
        for src_rel in script_re.findall(txt):
            target = (tpl.parent / src_rel).resolve()
            if not target.is_file():
                errors.append(f'[누락 스크립트] {tpl.relative_to(ROOT)}: {src_rel}')

    # 4. Version, CORR_MATRIX PSD, CTMC generator exp(Q) == P_ann
    cfg_txt = (ROOT / 'src/core/01-config.js').read_text(encoding='utf-8')
    if "VERSION: '4.0.0'" not in cfg_txt:
        errors.append('[버전] 01-config.js VERSION이 4.0.0이 아닙니다.')

    corr = parse_matrix(cfg_txt, 'CORR_MATRIX')
    if not corr or len(corr) != 4:
        errors.append('[행렬] CORR_MATRIX 4x4 파싱 실패')
    else:
        for i in range(4):
            if abs(corr[i][i] - 1.0) > 1e-9:
                errors.append(f'[행렬] CORR_MATRIX[{i}][{i}] != 1.0')
            for j in range(4):
                if abs(corr[i][j] - corr[j][i]) > 1e-9:
                    errors.append(f'[행렬] CORR_MATRIX 비대칭 ({i},{j})')
        ok_psd, diag = cholesky_ok(corr)
        if not ok_psd:
            errors.append('[행렬] CORR_MATRIX 양정치(PSD) 아님')
        else:
            print(f'[OK] CORR_MATRIX Cholesky 대각: {diag}')

    p_ann = parse_matrix(cfg_txt, 'MACRO_TRANSITION')
    q_mat = parse_matrix(cfg_txt, 'MACRO_GENERATOR_Q')
    if not p_ann or not q_mat:
        errors.append('[행렬] MACRO_TRANSITION 또는 MACRO_GENERATOR_Q 파싱 실패')
    else:
        for i, row in enumerate(p_ann):
            if abs(sum(row) - 1.0) > 1e-6 or any(v < 0 for v in row):
                errors.append(f'[CTMC] MACRO_TRANSITION row {i} 확률합/부호 오류: {row}')
        for i, row in enumerate(q_mat):
            if abs(sum(row)) > 1e-5:
                errors.append(f'[CTMC] MACRO_GENERATOR_Q row {i} 합 != 0: {sum(row):.3e}')
            if any(row[j] < -1e-9 for j in range(len(row)) if j != i):
                errors.append(f'[CTMC] MACRO_GENERATOR_Q 비대각 음수 row {i}: {row}')
        p_exp = mat_exp(q_mat, 1.0)
        max_err = max(abs(p_exp[i][j] - p_ann[i][j]) for i in range(3) for j in range(3))
        if max_err > 1e-4:
            errors.append(f'[CTMC] exp(Q) vs MACRO_TRANSITION 최대 오차 초과: {max_err:.3e}')
        else:
            print(f'[OK] CTMC exp(Q) vs MACRO_TRANSITION 최대 오차: {max_err:.3e}')

    # 5. Core catalog / EVENT_META / BASE_CAUSAL_LINKS
    ev_txt = (ROOT / 'src/logic/06-events.js').read_text(encoding='utf-8')
    cs = ev_txt.find('var CATALOG = [')
    ce = ev_txt.find('\n  ];', cs)
    cat_ids = re.findall(r"id:\s*'([^']+)'", ev_txt[cs:ce])
    dups = [k for k, v in Counter(cat_ids).items() if v > 1]
    if dups:
        errors.append(f'[CATALOG 중복] {dups}')
    cat_set = set(cat_ids)

    ms = ev_txt.find('var EVENT_META = {')
    me = ev_txt.find('\n  };', ms)
    meta_ids = set(re.findall(r'^\s*([a-z0-9_]+):\s*\{', ev_txt[ms:me], re.M))
    missing_meta = sorted(cat_set - meta_ids)
    extra_meta = sorted(meta_ids - cat_set)
    if missing_meta:
        errors.append(f'[EVENT_META 누락] {missing_meta}')
    if extra_meta:
        errors.append(f'[EVENT_META 잉여] {extra_meta}')

    cls = ev_txt.find('var BASE_CAUSAL_LINKS = [')
    cle = ev_txt.find('];', cls)
    causal_pairs = re.findall(r"from:\s*'([^']+)'\s*,\s*to:\s*'([^']+)'", ev_txt[cls:cle])
    print(f'[OK] Core CATALOG={len(cat_ids)}, EVENT_META={len(meta_ids)}, BASE_CAUSAL_LINKS={len(causal_pairs)}')

    # 6. Domain packs & custom pack & interventions
    pack_dir = ROOT / 'src/data/packs'
    all_pack_ids = []
    pack_files = sorted(pack_dir.glob('*.pack.js'))
    found_packs = [p.name.replace('.pack.js', '') for p in pack_files]
    missing_packs = sorted(set(EXPECTED_PACKS) - set(found_packs))
    if missing_packs:
        warnings.append(f'[팩] 누락된 기본 도메인 팩: {missing_packs}')
    for p in pack_files:
        txt = p.read_text(encoding='utf-8')
        ids = re.findall(r"id:\s*'([^']+)'", txt)
        if not ids:
            errors.append(f'[팩] {p.name}: 이벤트 없음')
        all_pack_ids.extend(ids)
    pack_dups = [k for k, v in Counter(all_pack_ids).items() if v > 1]
    if pack_dups:
        errors.append(f'[팩 ID 중복] {pack_dups}')
    overlap = sorted(cat_set & set(all_pack_ids))
    if overlap:
        errors.append(f'[팩/코어 ID 충돌] {overlap}')

    cp_txt = (ROOT / 'src/data/custom-pack.example.js').read_text(encoding='utf-8')
    cp_ids = re.findall(r"id:\s*'([^']+)'", cp_txt)
    if set(cp_ids) & (cat_set | set(all_pack_ids)):
        errors.append('[예제 팩] 코어/도메인 팩과 ID 충돌')

    iv_txt = (ROOT / 'src/data/interventions.js').read_text(encoding='utf-8')
    iv_ids = re.findall(r"id:\s*'([^']+)'", iv_txt)
    print(f'[OK] 도메인 팩={len(pack_files)}종/{len(all_pack_ids)}건, 예제 팩={len(cp_ids)}건, 개입 프리셋={len(iv_ids)}종')

    # 7. Worker serialization check
    wk_txt = (ROOT / 'src/infra/09-worker.js').read_text(encoding='utf-8')
    for key in ['CORR_MATRIX', 'CORR_CHOLESKY', 'MACRO_REGIMES', 'MACRO_TRANSITION', 'MACRO_GENERATOR_Q', 'DEFAULT_SIM']:
        if key not in wk_txt:
            errors.append(f'[Worker 직렬화 누락] {key}')

    # 8. Storage keys v4 check
    st_txt = (ROOT / 'src/infra/08-storage.js').read_text(encoding='utf-8')
    for key in ['pfs_history_v4', 'pfs_predictions_v4', 'pfs_bookmarks_v4', 'pfs_custom_packs_v4']:
        if key not in st_txt:
            errors.append(f'[Storage 키 누락] {key}')

    # 9. Causal links reference valid IDs (warn if referencing pack/future IDs)
    known_ids = cat_set | set(all_pack_ids) | set(cp_ids)
    bad_refs = [(f, t) for f, t in causal_pairs if f not in known_ids or t not in known_ids]
    if bad_refs:
        warnings.append(f'[인과 링크 참조 확인 필요] {bad_refs[:5]}')

    # 10. Dist outputs check
    expected_dists = [
        'dist/parallel_future_simulator-v4.html',
        'dist/event-pack-editor-v4.html',
        'dist/tuning-studio-v4.html',
    ]
    for d in expected_dists:
        dp = ROOT / d
        if not dp.is_file():
            warnings.append(f'[번들 미생성] {d}')
        else:
            sz = dp.stat().st_size
            print(f'[OK] {d} ({sz:,} bytes)')

    print(f'\n=== 품질 검사 요약 ===')
    print(f'JS 파일: {len(js_files)}개 / HTML 파일: {len(html_files)}개')
    print(f'오류: {len(errors)}건 / 경고: {len(warnings)}건')
    for w in warnings:
        print('  [WARN]', w)
    for e in errors:
        print('  [ERROR]', e)
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
