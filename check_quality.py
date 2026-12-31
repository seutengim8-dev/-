#!/usr/bin/env python3
"""PFS v2 정적 점검기: 오프라인 규칙·금칙 소설/잡무/모호 표현·중복 ID 검사."""
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'

FORBIDDEN_NET = ['fetch(', 'XMLHttpRequest', 'http://', 'https://', 'fonts.googleapis.com']
BANNED_POETIC = [
    '입김', '여운', '파동', '궤도', '매듭', '조용히', '창밖',
    '한 정거장', '뒤를 돌아보며', '흩어지는 오후', '조용한 확인',
    '말을 걸어오는', '결이 비슷한', '숨을 쉴 수 있는'
]
BANNED_TRIVIAL = [
    '카드 1장', '카드를 해지', '가계부', '영수증', '캘린더에', '폴더·파일',
    '유통기한', '구독·요금제', '주간 합산', '모임 참여 횟수', '연락처를 정리',
    '알림 시간을', '집안일과 세탁', '책상 높이를', '장보기를'
]
BANNED_VAGUE = [
    '또는', '혹은', '1~2회', '1~2개', '외부 관계자', '가까운 지인',
    '큰 금액의 예정', '예상 못한 제안', '「', '」'
]


def extract_strings(code: str) -> list[str]:
    out = []
    i = 0
    n = len(code)
    while i < n:
        ch = code[i]
        nxt = code[i + 1] if i + 1 < n else ''
        if ch == '/' and nxt == '/':
            while i < n and code[i] != '\n':
                i += 1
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
            out.append(''.join(buf))
        else:
            i += 1
    return out


def main() -> int:
    js_files = sorted(SRC.rglob('*.js'))
    fail = 0
    for path in js_files:
        rel = path.relative_to(ROOT)
        text = path.read_text(encoding='utf-8')
        strings = extract_strings(text)
        issues = []

        for tok in FORBIDDEN_NET:
            if tok in text:
                issues.append(f'오프라인 위반: {tok}')

        if path.name not in ('01-config.js', '03-josa.js', '07-validator.js'):
            for group_name, words in [
                ('소설형', BANNED_POETIC),
                ('잡무형', BANNED_TRIVIAL),
                ('모호형', BANNED_VAGUE),
            ]:
                for w in words:
                    if any(w in s for s in strings):
                        issues.append(f'{group_name} 금칙어 감지: {w}')

        if path.name == '06-events.js':
            ids = re.findall(r"id:\s*'([^']+)'", text)
            dups = [k for k, v in Counter(ids).items() if v > 1]
            if dups:
                issues.append(f'중복 이벤트 ID: {dups}')
            print(f'[INFO] 06-events.js catalog ids={len(ids)} (unique={len(set(ids))})')

        if issues:
            fail += 1
            print(f'[WARN] {rel}')
            for msg in issues:
                print('   -', msg)
        else:
            print(f'[OK]   {rel} ({len(text.encode("utf-8")):,} bytes)')

    return 1 if fail else 0


if __name__ == '__main__':
    raise SystemExit(main())
