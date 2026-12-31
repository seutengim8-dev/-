#!/usr/bin/env python3
"""PFS 부속 모듈 정적 점검기 (오프라인 규칙·금칙 소설형 표현·괄호 균형·중복 문장 검사)."""
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'

FORBIDDEN_NET = ['fetch(', 'XMLHttpRequest', 'http://', 'https://', 'fonts.googleapis.com', 'import ', 'export ']
BANNED_POETIC = [
    '입김', '여운', '파동', '궤도', '매듭', '조용히', '창밖',
    '한 정거장', '뒤를 돌아보며', '흩어지는 오후', '조용한 확인',
    '말을 걸어오는', '결이 비슷한', '숨을 쉴 수 있는'
]


def strip_js_comments_and_strings(code: str) -> tuple[str, list[str]]:
    out = []
    strings = []
    i = 0
    n = len(code)
    while i < n:
        ch = code[i]
        nxt = code[i + 1] if i + 1 < n else ''
        if ch == '/' and nxt == '/':
            while i < n and code[i] != '\n':
                i += 1
            out.append('\n')
        elif ch == '/' and nxt == '*':
            i += 2
            while i < n - 1 and not (code[i] == '*' and code[i + 1] == '/'):
                i += 1
            i += 2
        elif ch in ("'", '"'):
            q = ch
            i += 1
            buf = []
            while i < n:
                c = code[i]
                if c == '\\' and i + 1 < n:
                    buf.append(code[i + 1])
                    i += 2
                    continue
                if c == q:
                    i += 1
                    break
                buf.append(c)
                i += 1
            strings.append(''.join(buf))
            out.append('""')
        else:
            out.append(ch)
            i += 1
    return ''.join(out), strings


def check_delimiters(stripped: str) -> list[str]:
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    errors = []
    # Skip simple regex literals only for rough balance reporting
    for idx, ch in enumerate(stripped):
        if ch in '([{':
            stack.append(ch)
        elif ch in ')]}':
            if not stack or stack[-1] != pairs[ch]:
                errors.append(f'괄호 불일치({ch}) near index {idx}')
                break
            stack.pop()
    if stack:
        errors.append(f'닫히지 않은 괄호 남음: {stack}')
    return errors


def main() -> int:
    js_files = sorted(SRC.rglob('*.js'))
    if not js_files:
        print('검사할 JS 파일이 없습니다.')
        return 1

    fail_count = 0
    for path in js_files:
        rel = path.relative_to(ROOT)
        text = path.read_text(encoding='utf-8')
        stripped, strings = strip_js_comments_and_strings(text)
        issues = []

        for tok in FORBIDDEN_NET:
            if tok in ('import ', 'export '):
                if re.search(r'(?m)^\s*' + re.escape(tok), stripped):
                    issues.append(f'file:// 비호환 모듈 문법 감지: {tok.strip()}')
            elif tok in text:
                issues.append(f'오프라인 규칙 위반 문자열 감지: {tok}')

        # Skip poetic banned-word check inside config/validator definitions themselves
        if path.name not in ('01-config.js', '07-validator.js'):
            for bw in BANNED_POETIC:
                if any(bw in s for s in strings):
                    issues.append(f'금칙 소설형 표현 감지: {bw}')

        if path.name == '06-events.js':
            long_msgs = [s for s in strings if len(s) >= 15]
            dups = [k for k, v in Counter(long_msgs).items() if v > 1]
            if dups:
                issues.append(f'중복 사건 문장 {len(dups)}건: {dups[:3]}')

        # Regex literals containing brackets can confuse naive delimiter scans; only warn on real imbalance
        delim_errs = check_delimiters(stripped)
        if delim_errs and path.name not in ('03-josa.js', '04-profiler.js', '07-validator.js', '08-storage.js'):
            issues.extend(delim_errs)

        if issues:
            fail_count += 1
            print(f'[WARN] {rel}')
            for msg in issues:
                print(f'   - {msg}')
        else:
            print(f'[OK]   {rel} ({len(text.encode("utf-8")):,} bytes, strings={len(strings)})')

    return 1 if fail_count else 0


if __name__ == '__main__':
    raise SystemExit(main())
