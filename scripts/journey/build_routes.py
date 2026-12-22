#!/usr/bin/env python3
"""火星車走過的路,寫到 data/voyage/route_<地點>.json:[[毫秒, 緯度, 經度], …]。
來源:NASA MMGIS(好奇號、毅力號);華盛頓大學 PDS Analyst's Notebook(勇氣號、機會號)。時間由火星日換算(1 火星日 = 88775.244 秒)。"""
import csv, datetime as D, io, json, math, os, sys, urllib.request
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'data', 'voyage'); SOL = 88775.244
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
ms = lambda s: D.datetime.fromisoformat(s + '+00:00').timestamp() * 1000
C = {'gale': ('2012-08-06T05:17:57', 15.0, 'https://mars.nasa.gov/mmgis-maps/MSL/Layers/json/MSL_waypoints.json'), 'jezero': ('2021-02-18T20:43:49', 15.9, 'https://mars.nasa.gov/mmgis-maps/M20/Layers/json/M20_waypoints.json'), 'gusev': ('2004-01-04T04:25:38', 14.4, 'https://an.rsl.wustl.edu/mera/AN/meri/MER/traverse/MERA_traverse.csv'), 'meridiani': ('2004-01-25T04:54:26', 13.3, 'https://an.rsl.wustl.edu/mera/AN/meri/MER/traverse/MERB_traverse_5130.csv')}
for k in sys.argv[1:] or C:
    td, lmst, u = C[k]; t0 = ms(td) - lmst / 24 * SOL * 1000; raw = get(u); P = []
    if u.endswith('json'):
        for f in json.loads(raw)['features']: p = f['properties']; c = f['geometry']['coordinates']; P.append((float(p['sol']), float(c[1]), float(c[0]), float(p.get('dist_total_m') or 0)))
    else:
        R = list(csv.reader(io.StringIO(raw.decode('utf-8', 'ignore')))); H = [h.strip().lower() for h in R[0]]; q, x, y = H.index('end_sol'), H.index('corrected_x'), H.index('corrected_y'); la0, lo0 = {'gusev': (-14.5692, 175.4729), 'meridiani': (-1.9462, -5.5266)}[k]; A = [(float(r[q]), float(r[x]), float(r[y])) for r in R[1:] if len(r) > y and r[q].strip()]; P = [(s, la0 + (b - A[0][2]) / 59274.7, lo0 + (a - A[0][1]) / 59274.7 / math.cos(math.radians(la0)), 0) for s, a, b in A]      # 投影座標(公尺)→ 相對著陸點的經緯度
    P.sort(key=lambda x: (x[0], x[3])); o = []; n = len(P); st = max(1, n // 900); last = None
    for i, (s, la, lo, d) in enumerate(P):
        lo = lo - 360 if lo > 180 else lo
        if i % st and i != n - 1: continue
        t = round(t0 + (s + .6 + .3 * (i % 7) / 7) * SOL * 1000)
        if o and t <= o[-1][0]: t = o[-1][0] + 1000
        o.append([t, round(la, 5), round(lo, 5)])
    json.dump(o, open(os.path.join(OUT, f'route_{k}.json'), 'w'), separators=(',', ':')); print(k, n, '→', len(o), o[0], o[-1], D.datetime.fromtimestamp(o[-1][0] / 1000, D.timezone.utc).date())
