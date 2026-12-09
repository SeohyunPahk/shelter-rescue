"""Regenerate H-level QR assets without touching any encoded QR modules."""
import argparse
import json
import math
import re
from html import escape
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import qrcode
from qrcode.constants import ERROR_CORRECT_H

ROOT = Path(__file__).resolve().parent


def qr_url(base, shelter_id):
    parts = urlsplit(base)
    if parts.scheme not in ('https', 'http') or not parts.netloc:
        raise ValueError('BASE_URL must be an absolute HTTP(S) URL')
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    query['id'] = shelter_id
    return urlunsplit((parts.scheme, parts.netloc, parts.path or '/', urlencode(query), ''))


def make_svg(matrix, title):
    size = len(matrix)
    modules = ' '.join(f'M{x},{y}h1v1h-1z' for y, row in enumerate(matrix) for x, dark in enumerate(row) if dark)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="2400" height="2400" shape-rendering="crispEdges" role="img"><title>{escape(title)}</title><rect width="{size}" height="{size}" fill="white"/><path d="{modules}" fill="black"/></svg>\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', required=True)
    parser.add_argument('--ids', nargs='+', default=['SH-0001'])
    parser.add_argument('--output', default=str(ROOT / 'qr'))
    args = parser.parse_args()
    out = Path(args.output).resolve()
    if ROOT not in out.parents and out != ROOT:
        raise ValueError('Output must stay inside this project folder')
    out.mkdir(parents=True, exist_ok=True)
    manifest = []
    for index, shelter_id in enumerate(args.ids):
        if not re.fullmatch(r'[A-Z0-9][A-Z0-9_-]{1,39}', shelter_id):
            raise ValueError(f'Invalid shelter ID: {shelter_id}')
        url = qr_url(args.base_url, shelter_id)
        qr = qrcode.QRCode(error_correction=ERROR_CORRECT_H, border=4, box_size=1)
        qr.add_data(url)
        qr.make(fit=True)
        matrix = qr.get_matrix()  # Includes a four-module white quiet zone.
        qr.box_size = math.ceil(2400 / len(matrix))
        image = qr.make_image(fill_color='black', back_color='white').convert('RGB')
        image.save(out / f'{shelter_id}.png')
        svg = make_svg(matrix, f'{shelter_id} · {url}')
        (out / f'{shelter_id}.svg').write_text(svg, encoding='utf-8')
        if index == 0:
            # 160mm repeat square; complete 104mm QR block, white quiet zone intact.
            nested = svg[svg.index('<rect'):svg.rindex('</svg>')]
            n = len(matrix)
            tile = f'''<svg xmlns="http://www.w3.org/2000/svg" width="160mm" height="160mm" viewBox="0 0 800 800">
<title>Repeat tile · {escape(shelter_id)} · SCAN · 구조 정보</title>
<rect width="800" height="800" fill="white"/>
<path d="M0 0h800v800H0z" fill="none" stroke="#B74343" stroke-width="24"/>
<path d="M35 35h730v730H35z" fill="none" stroke="#B74343" stroke-width="3"/>
<g fill="#B74343"><path d="M65 60h20v20H65zM95 60h20v20H95zM125 60h20v20h-20zM655 60h20v20h-20zM685 60h20v20h-20zM715 60h20v20h-20z"/>
<path d="M65 720h20v20H65zM95 720h20v20H95zM125 720h20v20h-20zM655 720h20v20h-20zM685 720h20v20h-20zM715 720h20v20h-20z"/></g>
<text x="400" y="92" text-anchor="middle" fill="#B74343" font-family="Pretendard,Arial,sans-serif" font-size="29" font-weight="700">SCAN · 구조 정보</text>
<svg x="140" y="140" width="520" height="520" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">{nested}</svg>
<text x="400" y="708" text-anchor="middle" fill="#252b30" font-family="Pretendard,Arial,sans-serif" font-size="24" font-weight="700">{escape(shelter_id)}</text>
<text x="400" y="745" text-anchor="middle" fill="#59656f" font-family="Pretendard,Arial,sans-serif" font-size="16">SHELTER RESCUE INFORMATION</text>
</svg>\n'''
            (out / 'pattern_tile.svg').write_text(tile, encoding='utf-8')
        manifest.append({'id': shelter_id, 'url': url, 'errorCorrection': 'H', 'quietZoneModules': 4, 'pixels': image.width, 'modulesIncludingQuietZone': len(matrix)})
        print(f'{shelter_id}: {image.width}px, H, {url}')
    (out / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
