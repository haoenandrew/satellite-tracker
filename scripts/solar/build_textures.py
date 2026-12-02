#!/usr/bin/env python3
"""把 NASA 的公有領域圖磚拼成等距圓柱貼圖,存進 assets/planets/(太陽系模式用,不再每次即時抓)。
  地球:NASA GIBS BlueMarble_ShadedRelief_Bathymetry(4326, 500m, level 3:10×5 張 512px → 縮成 4096×2048)
  月球 / 火星 / 水星:NASA Trek WMTS(level 3:16×8 張 256px → 4096×2048)
用法:python scripts/solar/build_textures.py
"""
import io
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'planets')
TREK = 'https://trek.nasa.gov/tiles/%s/1.0.0/default/default028mm/3/%d/%d.jpg'
JOBS = {
    'moon': ('trek', 'Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02'),
    'mars': ('trek', 'Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m'),
    'mercury': ('trek', 'Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_EnhancedColor_Mosaic_Global_665m'),
    'earth': ('gibs', 'BlueMarble_ShadedRelief_Bathymetry'),
}


def get(url):
    for _ in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'satellite-tracker-textures/1.0'}), timeout=60) as r:
                return Image.open(io.BytesIO(r.read())).convert('RGB')
        except Exception:  # noqa: BLE001
            pass
    raise RuntimeError('failed: ' + url)


def build(name, kind, layer):
    if kind == 'trek':
        cols, rows, ts = 16, 8, 256
        urls = [((x, y), TREK % (layer, y, x)) for y in range(rows) for x in range(cols)]
    else:
        cols, rows, ts = 10, 5, 512
        urls = [((x, y), f'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/{layer}/default/500m/3/{y}/{x}.jpeg') for y in range(rows) for x in range(cols)]
    img = Image.new('RGB', (cols * ts, rows * ts))
    with ThreadPoolExecutor(max_workers=10) as ex:
        for (xy, _), tile in zip(urls, ex.map(lambda u: get(u[1]), urls)):
            img.paste(tile, (xy[0] * ts, xy[1] * ts))
    img = img.resize((4096, 2048), Image.LANCZOS) if img.size != (4096, 2048) else img
    p = os.path.join(OUT, f'{name}_4k.jpg')
    img.save(p, quality=84, optimize=True)
    print(name, os.path.getsize(p) // 1024, 'KB')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    import sys
    for n, (k, l) in JOBS.items():
        if len(sys.argv) > 1 and n not in sys.argv[1:]:
            continue
        build(n, k, l)
