"""產生太空背景(真實銀河與恆星),J2000 赤道座標。
  assets/planets/milkyway_2k.webp — 銀河的經緯度展開圖(中央 = 赤經 0 時,赤經往左增加),太陽系模式用;恆星另外用 data/stars.json 畫
  assets/sky/{px,mx,py,my,pz,mz}.webp — 地球模式(Cesium SkyBox)的六面圖,銀河 + 恆星
來源:NASA/GSFC Scientific Visualization Studio「Deep Star Maps 2020」(https://svs.gsfc.nasa.gov/4851,資料含 Gaia DR2);恆星:data/stars.json。
用法:pip install OpenEXR numpy pillow;python scripts/solar/build_sky.py [已下載的 milkyway_2020_4k.exr](36 MB)"""
import json, math, os, sys, tempfile, urllib.request
import numpy as np, OpenEXR
from PIL import Image, ImageFilter
URL = 'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004800/a004851/milkyway_2020_4k.exr'
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'milkyway_2020_4k.exr')
if not os.path.exists(src): urllib.request.urlretrieve(URL, src)
ch = OpenEXR.File(src).channels(); ch = {k: v.pixels for k, v in ch.items()}
A = (ch['RGB'] if 'RGB' in ch else np.stack([ch['R'], ch['G'], ch['B']], -1)).astype(float)[..., :3]
bg = np.percentile(A, 35); A = np.clip(A - bg, 0, None); A /= np.percentile(A, 99.7)      # 扣掉天空底光,最亮的銀心接近滿格
V = np.clip(A, 0, 1) ** (1 / 1.6)                                                                # 顯示用曲線
im = Image.fromarray((V * 255 + 0.5).astype('uint8')).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(1.6)); V = np.asarray(im).astype(float) / 255      # 去掉暗星的顆粒
P = os.path.join(root, 'assets', 'planets')
im.resize((2048, 1024), Image.LANCZOS).save(os.path.join(P, 'milkyway_2k.webp'), quality=78, method=6)
# 六面圖:每個像素的方向(對應 Cesium CubeMap 的 flipY)
N, S = 1536, os.path.join(root, 'assets', 'sky'); os.makedirs(S, exist_ok=True)
d = json.load(open(os.path.join(root, 'data', 'stars.json'), encoding='utf-8'))['d']; st = np.array(d, float).reshape(-1, 4) / 100
ra, de = np.radians(st[:, 0]), np.radians(st[:, 1]); D = np.stack([np.cos(de) * np.cos(ra), np.cos(de) * np.sin(ra), np.sin(de)], -1); fl = 10 ** (-0.4 * (st[:, 2] - 1)); bv = np.clip(st[:, 3], -0.3, 1.8)
C = np.stack([np.where(bv < .4, .72 + .4 * (bv + .3), 1), np.where(bv < .4, .84 + .2 * (bv + .3), 1 - .22 * (bv - .4)), np.where(bv < .4, 1, 1 - .42 * (bv - .4))], -1)
FACE = {'px': (0, 1, lambda x, y, z: (-z, -y), lambda s, t: (1, -t, -s)), 'mx': (0, -1, lambda x, y, z: (z, -y), lambda s, t: (-1, -t, s)), 'py': (1, 1, lambda x, y, z: (x, z), lambda s, t: (s, 1, t)),
        'my': (1, -1, lambda x, y, z: (x, -z), lambda s, t: (s, -1, -t)), 'pz': (2, 1, lambda x, y, z: (x, -y), lambda s, t: (s, -t, 1)), 'mz': (2, -1, lambda x, y, z: (-x, -y), lambda s, t: (-s, -t, -1))}
H, W = V.shape[:2]; g = (np.arange(N) + .5) / N * 2 - 1
for k, (ax, sg, fst, inv) in FACE.items():
    s, t = np.meshgrid(g, -g); x, y, z = (np.broadcast_to(np.asarray(q, float), s.shape) for q in inv(s, t)); r = np.sqrt(x * x + y * y + z * z)
    u = (0.5 - np.degrees(np.arctan2(y, x)) / 360) % 1 * W - .5; v = (0.5 - np.degrees(np.arcsin(z / r)) / 180) * H - .5; x0, y0 = np.floor(u).astype(int), np.floor(v).astype(int); fx, fy = (u - x0)[..., None], (v - y0)[..., None]
    G = lambda i, j: V[np.clip(j, 0, H - 1), i % W]
    F = ((G(x0, y0) * (1 - fx) + G(x0 + 1, y0) * fx) * (1 - fy) + (G(x0, y0 + 1) * (1 - fx) + G(x0 + 1, y0 + 1) * fx) * fy) * 0.42
    a = D[:, ax] * sg; on = (a > 0) & (np.abs(D).max(1) <= a + 1e-9)
    for q, c, f in zip(D[on] / a[on][:, None], C[on], fl[on]):
        ss, tt = fst(*q); cx, cy = (ss + 1) / 2 * N - .5, (1 - (tt + 1) / 2) * N - .5; sig = 0.58 + 0.32 * f ** 0.3; R = 5; i0, j0 = int(round(cx)), int(round(cy))
        for j in range(max(0, j0 - R), min(N, j0 + R + 1)):
            for i in range(max(0, i0 - R), min(N, i0 + R + 1)): F[j, i] += c * min(1, 0.32 + 1.1 * f ** 0.42) * math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / (2 * sig * sig))
    Image.fromarray((np.clip(F, 0, 1) * 255 + 0.5).astype('uint8')).save(os.path.join(S, k + '.webp'), quality=82, method=6)
print({f: os.path.getsize(os.path.join(q, f)) for q, fs in ((P, ('milkyway_2k.webp',)), (S, [k + '.webp' for k in FACE])) for f in fs})
