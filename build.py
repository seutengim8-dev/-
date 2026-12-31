#!/usr/bin/env python3
"""분리된 PFS 부속 JS/CSS를 단일 오프라인 HTML 파일로 합쳐주는 빌드 스크립트.

사용법:
  python3 build.py
  python3 build.py --template examples/integration-snippet.html --out dist/parallel_future_simulator.bundle.html
"""
import argparse
import re
from pathlib import Path

SCRIPT_TAG_RE = re.compile(r'<script\s+src=["\']([^"\']+)["\']\s*></script>', re.I)
LINK_CSS_RE = re.compile(r'<link\s+rel=["\']stylesheet["\']\s+href=["\']([^"\']+)["\']\s*/?>', re.I)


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
            raise FileNotFoundError(f'CSS 파일을 찾을 수 없습니다: {target}')
        css = target.read_text(encoding='utf-8')
        stats.append(('CSS', rel, len(css.encode('utf-8'))))
        return f'<style>\n/* {rel} */\n{css}\n</style>'

    def inline_js(match: re.Match) -> str:
        rel = match.group(1)
        if rel.startswith(('http://', 'https://', '//')):
            return match.group(0)
        target = (base_dir / rel).resolve()
        if not target.is_file():
            raise FileNotFoundError(f'JS 파일을 찾을 수 없습니다: {target}')
        js = target.read_text(encoding='utf-8')
        # Prevent premature closing </script> inside inline JS
        js = js.replace('</script>', '<\\/script>')
        stats.append(('JS', rel, len(js.encode('utf-8'))))
        return f'<script>\n/* {rel} */\n{js}\n</script>'

    html = LINK_CSS_RE.sub(inline_css, html)
    html = SCRIPT_TAG_RE.sub(inline_js, html)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html, encoding='utf-8')

    print(f'[빌드 완료] {out_path} ({len(html.encode("utf-8")):,} bytes)')
    for kind, rel, size in stats:
        print(f'  - {kind:3s} {rel:40s} {size:>7,} bytes')


def main() -> None:
    parser = argparse.ArgumentParser(description='PFS 단일 HTML 오프라인 번들러')
    parser.add_argument('--template', default='examples/integration-snippet.html', help='원본 템플릿 HTML 경로')
    parser.add_argument('--out', default='dist/parallel_future_simulator.bundle.html', help='출력 단일 HTML 경로')
    args = parser.parse_args()
    build_single_html(Path(args.template), Path(args.out))


if __name__ == '__main__':
    main()
