"""惠更斯號著陸區的地面:把 NASA/ESA 公開的全景圖(PIA08113,離地約 9 公里看出去的麥卡托投影)攤回地面座標,
方位與位置用有比例尺的正射拼圖 PIA06439 對準(相關比對:方位 203 度、尺度 9.0 公里)。
高度沒有公開數值檔,由明暗估計(亮的高地約高 150 公尺),畫面標「高度為估計」。
影像:ESA/NASA/JPL/University of Arizona。
用法:python scripts/journey/build_titan.py <放 PIA08113.jpg 的資料夾>
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
KM = 2574.7 * np.pi / 180
A = np.asarray(Image.open(os.path.join(sys.argv[1], 'PIA08113.jpg')).convert('RGB').resize((7500, 5416), Image.LANCZOS)).astype(np.float32)[:, :6668]
K = 6668 / 2 / np.pi; Y0, Hh, ROT = 240, 9.0, 203
E0, N0 = (270 / 600 - .5) * 3.4 + .159, -(327 / 600 - .5) * 3.4 + .045   # 著陸點相對拍攝點
rng = np.random.default_rng(3)
def noise(n, s):
    a = gaussian_filter(rng.standard_normal((n, n)), s, mode='wrap'); return a / a.std()
def ground(span, n):
    t = (np.arange(n) + .5) / n - .5; e, no = np.meshgrid(t * span + E0, -t * span + N0); r = np.hypot(e, no) + 1e-6; az = (np.arctan2(e, no) + np.radians(ROT)) % (2 * np.pi)
    y = np.clip(Y0 + K * np.arcsinh(Hh / r), 0, 5150); o = np.stack([map_coordinates(A[..., c], [y, az * K], order=1, mode='grid-wrap') for c in range(3)], -1)
    ring = np.array([116, 72, 34.]); w = np.clip((r - .36) / .16, 0, 1)[..., None]; w = w * w * (3 - 2 * w); fill = ring * (1 + .05 * noise(n, max(1, n * .06 / span))[..., None] + .035 * noise(n, max(.7, n * .012 / span))[..., None]); o = o * w + fill * (1 - w)
    far = np.clip((r - 45) / 45, 0, 1)[..., None]; return o * (1 - far) + np.array([176, 118, 62.]) * far
out = os.path.join(ROOT, 'assets', 'ground'); spans = [150, 40, 10, 2.6, .6]; img = []
for i, s in enumerate(spans):
    g = ground(s, 1024); f = f'huygens_{i}.webp'; Image.fromarray(np.clip(g, 0, 255).astype('uint8')).save(os.path.join(out, f), quality=86, method=6); img.append(f)
hn = 193; hs = [40, 10]; H = []
for s in hs:
    g = ground(s, hn * 3).mean(-1); px = s / (hn * 3); a = gaussian_filter(g, .35 / px) - 74; h = np.clip(a, -8, 80) * 2.1 + np.clip(gaussian_filter(g, .06 / px) - gaussian_filter(g, .5 / px), -20, 40) * .5; H.append(h[1::3, 1::3])
z = H[1][hn // 2, hn // 2]; np.concatenate([(h - z).round().astype('<i2').ravel() for h in H]).tofile(os.path.join(out, 'huygens.bin')); print('高度', [(round(float((h - z).min())), round(float((h - z).max()))) for h in H])
f = os.path.join(ROOT, 'data', 'ground.json'); J = json.load(open(f, encoding='utf-8')); J['huygens'] = dict(lat=-10.573, lon=167.665, img=img, span=[round(s / KM, 5) for s in spans], h='huygens.bin', hspan=[round(s / KM, 5) for s in hs], hn=hn)
json.dump(J, open(f, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':')); print([os.path.getsize(os.path.join(out, x)) // 1024 for x in img])
