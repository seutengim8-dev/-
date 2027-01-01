#!/usr/bin/env python3
"""분리된 PFS v4 부속 JS/CSS를 단일 오프라인 HTML 3종으로 합치고 ZIP 패키징하는 번들러."""
import argparse
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SCRIPT_TAG_RE = re.compile(r'<script\s+src=["\']([^"\']+)["\']\s*></script>', re.I)
LINK_CSS_RE = re.compile(r'<link\s+rel=["\']stylesheet["\']\s+href=["\']([^"\']+)["\']\s*/?>', re.I)
FORBIDDEN_NET = ['fetch(', 'XMLHttpRequest', 'http://', 'https://', 'fonts.googleapis.com']
EXCLUDE_NAMES = {'__pycache__', '.DS_Store', 'Thumbs.db'}
EXCLUDE_SUFFIXES = {'.pyc', '.pyo', '.tmp'}

DEFAULT_TARGETS = [
    ('integration-snippet.html', 'parallel_future_simulator-v4.html'),
    ('event-pack-editor.html', 'event-pack-editor-v4.html'),
    ('tuning-studio.html', 'tuning-studio-v4.html'),
]


def build_single_html(template_path: Path, out_path: Path) -> None:
    base_dir = template_path.parent
    html = template_path.read_text(encoding='utf-8')
    stats = []

    def inline_css(match: re.Match) -> str:
        rel = match.group(1)
        if rel.startswith(('http://', 'https://', '//')):
            return match.group(0)
        target = (base_dir / rel).resolve()
        if not target.is_file():
            target = ROOT / Path(rel).name
        if not target.is_file():
            raise FileNotFoundError(f'CSS 없음: {target}')
        css = target.read_text(encoding='utf-8')
        stats.append(('CSS', rel, len(css.encode('utf-8'))))
        return f'<style>\n/* {rel} */\n{css}\n</style>'

    def inline_js(match: re.Match) -> str:
        rel = match.group(1)
        if rel.startswith(('http://', 'https://', '//')):
            return match.group(0)
        target = (base_dir / rel).resolve()
        if not target.is_file():
            target = ROOT / Path(rel).name
        if not target.is_file():
            raise FileNotFoundError(f'JS 없음: {target}')
        js = re.sub(r'</script', r'<\\/script', target.read_text(encoding='utf-8'), flags=re.I)
        stats.append(('JS', rel, len(js.encode('utf-8'))))
        return f'<script>\n/* {rel} */\n{js}\n</script>'

    html = LINK_CSS_RE.sub(inline_css, html)
    html = SCRIPT_TAG_RE.sub(inline_js, html)

    # Explicit reference links do not load network resources until the user opens them.
    offline_check = re.sub(r'(<a\s[^>]*\bhref=)(["\'])https?://[^"\']+\2', r'\1"#reference"', html, flags=re.I)
    for tok in FORBIDDEN_NET:
        if tok in offline_check:
            raise RuntimeError(f'오프라인 규칙 위반 토큰 감지({out_path}): {tok}')

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html, encoding='utf-8')
    print(f'[빌드 완료] {out_path} ({len(html.encode("utf-8")):,} bytes, {len(stats)}개 리소스 인라인)')


def build_zip(zip_path: Path) -> None:
    include_items = [p.name for p in ROOT.glob('*.js')] + [
        'integration-snippet.html', 'event-pack-editor.html', 'tuning-studio.html',
        'parallel_future_simulator-v4.html', 'event-pack-editor-v4.html', 'tuning-studio-v4.html',
        'test.html', 'test-ui.html', 'build.py', 'README.md',
        'world-development-data.json', 'update-world-data.py', 'update-university-data.py',
    ]
    arc_prefix = ROOT.name
    zip_path.parent.mkdir(parents=True, exist_ok=True)
    count = 0
    with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for item in include_items:
            target = ROOT / item
            if not target.exists():
                continue
            if target.is_file():
                zf.write(target, f'{arc_prefix}/{target.relative_to(ROOT).as_posix()}')
                count += 1
            else:
                for path in sorted(target.rglob('*')):
                    if not path.is_file():
                        continue
                    if any(part in EXCLUDE_NAMES for part in path.parts) or path.suffix in EXCLUDE_SUFFIXES:
                        continue
                    zf.write(path, f'{arc_prefix}/{path.relative_to(ROOT).as_posix()}')
                    count += 1
    print(f'[ZIP 완료] {zip_path} ({zip_path.stat().st_size:,} bytes, {count}개 파일)')


def main() -> None:
    parser = argparse.ArgumentParser(description='PFS v4 단일 HTML 번들러 및 ZIP 패키저')
    parser.add_argument('--zip', dest='zip_out', default='', help='생성할 ZIP 경로 (예: ../pfs_support_pack-v4.zip)')
    parser.add_argument('--simulator-only', action='store_true', help='시뮬레이터만 빌드')
    args = parser.parse_args()
    for tpl, out in DEFAULT_TARGETS[:1] if args.simulator_only else DEFAULT_TARGETS:
        build_single_html(ROOT / tpl, ROOT / out)
    if args.zip_out:
        build_zip(Path(args.zip_out))


if __name__ == '__main__':
    main()
