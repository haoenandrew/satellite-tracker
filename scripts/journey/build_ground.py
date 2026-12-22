#!/usr/bin/env python3
"""著陸點的地面:多層巢狀影像(越內層越細)+ 高度格,寫到 assets/ground/<名稱>_<層>.webp、<名稱>.bin、data/ground.json。
月球:LROC(WAC 全球 100 公尺、各阿波羅著陸點 NAC 鑲嵌圖,NASA/GSFC/Arizona State University);高度 = LROC WAC DTM。
火星:Viking MDIM 2.1 彩色(NASA Trek)+ CTX 全球鑲嵌(約 5 公尺,NASA/JPL/MSSS/The Murray Lab);高度 = MOLA。
每層都是以著陸點為中心、等經緯度投影的正方形(span = 緯度寬度,經度寬度 = span / cos(lat)),1024 × 1024。
用法:python scripts/journey/build_ground.py [名稱…]"""
import io, json, math, os, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'assets', 'ground'); os.makedirs(OUT, exist_ok=True); N = 1024
UA = {'User-Agent': 'Mozilla/5.0'}
MARS = dict(gale=(-4.5895, 137.4417), jezero=(18.4446, 77.4509), ares=(19.097, 326.746), gusev=(-14.5692, 175.4729), meridiani=(-1.9462, 354.4734), arctic=(68.2188, 234.2508), elysium=(4.5024, 135.6234), utopia=(25.0659, 109.9259))
MOON = dict(a11=(0.67416, 23.47314, 11), a12=(-3.0128, -23.4219, 12), a14=(-3.64589, -17.47194, 14), a15=(26.13239, 3.63330, 15), a16=(-8.97344, 15.50106, 16), a17=(20.19106, 30.77225, 17))
def get(u, t=60):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
        except Exception as e: err = e
    raise err
def wms(layer, la, lo, sp, w=N, h=N, fmt='image/png'):
    c = math.cos(math.radians(la)); b = (lo - sp / c / 2, la - sp / 2, lo + sp / c / 2, la + sp / 2); d = get('https://wms.im-ldi.com/?' + urllib.parse.urlencode(dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', STYLES='', LAYERS=layer, SRS='EPSG:4326', BBOX=','.join(f'{x:.7f}' for x in b), WIDTH=w, HEIGHT=h, FORMAT=fmt)))
    return np.asarray(Image.open(io.BytesIO(d)).convert('RGB') if 'png' in fmt else Image.open(io.BytesIO(d)), float)
def tiles(url, la, lo, sp, res0, ts, zmax):
    """等經緯度圖磚 → 重新取樣成 N × N。res0 = 第 0 級每像素度數"""
    c = math.cos(math.radians(la)); z = min(zmax, max(0, math.ceil(math.log2(res0 / (sp / N))))); r = res0 / 2 ** z; x0, x1 = (lo - sp / c / 2 + 180) / r, (lo + sp / c / 2 + 180) / r; y0, y1 = (90 - la - sp / 2) / r, (90 - la + sp / 2) / r; X0, X1, Y0, Y1 = int(x0 // ts), int(x1 // ts), max(0, int(y0 // ts)), int(y1 // ts); W = round(360 / r / ts); im = Image.new('RGB', ((X1 - X0 + 1) * ts, (Y1 - Y0 + 1) * ts))
    def one(a):
        x, y = a
        try: im.paste(Image.open(io.BytesIO(get(url(z, y, x % W), 30))).convert('RGB'), ((x - X0) * ts, (y - Y0) * ts))
        except Exception as e: print('   缺圖磚', z, y, x, e)
    with ThreadPoolExecutor(8) as ex: list(ex.map(one, [(x, y) for x in range(X0, X1 + 1) for y in range(Y0, Y1 + 1)]))
    return np.asarray(im.resize((N, N), Image.LANCZOS, box=(x0 - X0 * ts, y0 - Y0 * ts, x1 - X0 * ts, y1 - Y0 * ts)), float)
VIK = lambda z, y, x: f'https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm/{z}/{y}/{x}.jpg'
CTX = lambda z, y, x: f'https://astro.arcgis.com/arcgis/rest/services/OnMars/CTX1/MapServer/tile/{z}/{y}/{x}'
def inner(p, k): n = p.shape[0]; w = int(n * k / 2); return p[n // 2 - w:n // 2 + w, n // 2 - w:n // 2 + w]
def level(child, parent, k):
    """把內層的亮度、對比調到和外層同一塊一致,接縫才看不出來;沒有影像的地方用外層補"""
    P = np.asarray(Image.fromarray(np.clip(inner(parent, k), 0, 255).astype('uint8')).resize((N, N), Image.BICUBIC), float); g = child.mean(2); hole = g < 2
    ok = ~hole
    if ok.mean() < .02: return P
    # 大範圍的明暗用外層的,細節用內層的;起伏限制在合理範圍,不會變成全黑
    bl = lambda x: np.asarray(Image.fromarray(x.astype('float32')).resize((24, 24), Image.BOX).resize((N, N), Image.BICUBIC)); w = bl(ok * 1.0); lo_ = np.where(w > .02, bl(np.where(ok, g, 0)) / np.maximum(w, .02), g[ok].mean()); pl = bl(P.mean(2)); d = (g - lo_) * ok; sd = d[ok].std()
    q = pl * (1 + np.tanh(d / (sd * 3 + 1)) * min(.95, .5 + .7 * sd / max(20, g[ok].mean())))
    col = P / np.maximum(1, P.mean(2, keepdims=True)); col = np.stack([np.asarray(Image.fromarray(col[..., c].astype('float32')).resize((32, 32), Image.BOX).resize((N, N), Image.BICUBIC)) for c in range(3)], 2)
    o = q[..., None] * col; m = np.asarray(Image.fromarray((hole * 255).astype('uint8')).resize((256, 256)).filter(ImageFilter.MaxFilter(39)).filter(ImageFilter.GaussianBlur(13)).resize((N, N), Image.BICUBIC), float)[..., None] / 255; return np.clip(o * (1 - m) + P * m, 0, 255)
def save(name, i, a, q=82): f = f'{name}_{i}.webp'; Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(os.path.join(OUT, f), quality=q, method=5); return f
def heights(layer, la, lo, spans, km):
    H = []
    for sp in spans: a = wms(layer, la, lo, sp, 193, 193, 'image/tiff; mode=32bit'); a = a if a.ndim == 2 else a[..., 0]; H.append(a * (1000 if km else 1))
    z = H[-1][96, 96]; return [np.clip(h - z, -32000, 32000) for h in H]
def build(name):
    if name in MOON:
        la, lo, k = MOON[name]; sp = [24, 6, 1.5, .36, .08, .016]; L = [wms('luna_wac_global', la, lo, s) for s in sp[:3]]; L = [np.clip(a * 1.9, 0, 255) for a in L]
        pick = {11: ('moderate_sun', 'moderate_sun', 'high_resolution'), 14: ('moderate_sun', 'moderate_sun', 'high_resolution')}.get(k, ('high_sun', 'high_sun', 'high_resolution'))
        for s, p in zip(sp[3:], pick): 
            a = wms(f'luna_apollo_{k}_{p}_nac_mosaic', la, lo, s)
            for alt in ('high_sun', 'low_sun'):                       # 主要那張沒拍到的地方,用同地點別的鑲嵌圖補
                h = a.mean(2) < 2
                if h.mean() > .01 and alt != p: b = wms(f'luna_apollo_{k}_{alt}_nac_mosaic', la, lo, s); g = b.mean(2) > 2; r = a[~h].mean() / max(1, b[g].mean()) if g.any() and (~h).any() else 1; a = np.where((h & g)[..., None], np.clip((b - b[g].mean()) * .7 + b[g].mean(), 0, 255) * r, a)
            L.append(level(a, L[-1], s / sp[len(L) - 1]))
        H = heights('luna_wac_dtm_numeric_meters', la, lo, [6, 1.5], False); hs = [6, 1.5]
    else:
        la, lo = MARS[name]; lo = lo - 360 if lo > 180 else lo; sp = [30, 8, 2, .5, .12, .03]; L = [tiles(VIK, la, lo, s, .703125, 256, 7) for s in sp[:3]]
        for s in sp[3:]: L.append(level(tiles(CTX, la, lo, s, .3515625, 512, 12), L[-1], s / sp[len(L) - 1]))
        H = heights('mars_mola_dem_numeric', la, lo, [8, 2], True); hs = [8, 2]
    if name in MARS:                                                  # Viking 的彩色偏藍紫:越靠近地面越換成自然的橘褐色,並避免太暗
        for i, k in enumerate((.35, .5, .7, .85, .9, .9)):
            a = L[i]; g = a.mean(2, keepdims=True); g = g * (1 + (max(1, 104 / g.mean()) - 1) * k); L[i] = a * (1 - k) + g * np.array([1.36, .93, .66]) * k
    f = [save(name, i, a) for i, a in enumerate(L)]; np.concatenate([h.round().astype('<i2').ravel() for h in H]).tofile(os.path.join(OUT, name + '.bin'))
    print(name, round(sum(os.path.getsize(os.path.join(OUT, x)) for x in f) / 1024), 'KB 高度範圍', [(round(h.min()), round(h.max())) for h in H], flush=True); return name, dict(lat=la, lon=lo, img=f, span=sp, h=name + '.bin', hspan=hs, hn=193)
if __name__ == '__main__':
    p = os.path.join(ROOT, 'data', 'ground.json'); J = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    for n in sys.argv[1:] or [*MOON, *MARS]: k, v = build(n); J[k] = v; json.dump(J, open(p, 'w', encoding='utf-8'), separators=(',', ':'))
