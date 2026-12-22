"""星球貼圖 → WebP(assets/planets/)。4K 的四張另外輸出 2K 版給手機。
用法:python scripts/assets/shrink_textures.py <原始 JPG 資料夾>
畫質以 PSNR 檢查,低於 35 dB(月球、水星這種顆粒多的表面)會提高品質重壓。"""
import io, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'planets')

def enc(im, q):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()

def psnr(a, b):
    d = np.asarray(a.convert('RGB'), float) - np.asarray(Image.open(io.BytesIO(b)).convert('RGB'), float)
    m = (d * d).mean(); return 99 if m == 0 else 10 * np.log10(255 ** 2 / m)

def main(src):
    tot = [0, 0]
    for root, _, fs in os.walk(src):
        for f in sorted(fs):
            if not f.endswith('.jpg'): continue
            p = os.path.join(root, f); im = Image.open(p); im = im if im.mode == 'L' else im.convert('RGB')
            q = 76 if im.size[0] > 1100 else 90      # 小張的省不了多少,用高品質避免色帶
            while True:
                b = enc(im, q); s = psnr(im, b)
                if s >= 35 or q >= 92: break
                q += 5
            rel = os.path.relpath(p, src)[:-4]; out = os.path.join(OUT, rel + '.webp')
            os.makedirs(os.path.dirname(out), exist_ok=True); open(out, 'wb').write(b)
            n = os.path.getsize(p); tot[0] += n; tot[1] += len(b); extra = ''
            if im.size[0] == 4096:
                b2 = enc(im.resize((2048, 1024), Image.LANCZOS), 80); open(os.path.join(OUT, rel.replace('_4k', '_2k') + '.webp'), 'wb').write(b2); extra = f'2k={len(b2)//1024}K'
            print(f'{rel:24} {n//1024:5}K -> {len(b)//1024:5}K q{q} {s:.1f}dB {extra}')
    print('total', tot[0] // 1024, '->', tot[1] // 1024)

main(sys.argv[1])
