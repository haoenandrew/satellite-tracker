"""產生 data/stars.json:肉眼看得到的真實恆星(太陽系模式的背景)。
來源:耶魯亮星星表第 5 版(BSC5,Hoffleit & Warren 1991),http://tdc-www.harvard.edu/catalogs/bsc5.html
格式:{src, n, d:[赤經×100, 赤緯×100, 視星等×100, B-V×100, …]},J2000。星表不會變,需要重做時才跑:python scripts/solar/build_stars.py"""
import gzip, json, os, urllib.request
URL, LIM = 'http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz', 6.0
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
raw = urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
out = []
for l in gzip.decompress(raw).decode('latin1').splitlines():
    if not l[75:77].strip() or not l[102:107].strip(): continue          # 沒有座標的是已移除的條目(新星、星團)
    mag = float(l[102:107])
    if mag > LIM: continue
    ra = (int(l[75:77]) + int(l[77:79]) / 60 + float(l[79:83]) / 3600) * 15
    de = (int(l[84:86]) + int(l[86:88]) / 60 + int(l[88:90]) / 3600) * (-1 if l[83] == '-' else 1)
    bv = l[109:114].strip()
    out.append((mag, round(ra * 100), round(de * 100), round(mag * 100), round(float(bv) * 100) if bv else 60))
out.sort()
with open(os.path.join(root, 'data', 'stars.json'), 'w', encoding='utf-8') as f:
    json.dump({'src': 'Yale Bright Star Catalogue, 5th ed.', 'n': len(out), 'd': [v for s in out for v in s[1:]]}, f, separators=(',', ':'))
print(len(out), '顆;最亮', out[0])
