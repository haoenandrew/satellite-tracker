#!/usr/bin/env python3
"""航程導覽(voyage.js)用的密集星曆,寫到 data/voyage/<launch_tag>.json:
  segs:日心,離開地球頭 12 天與每次飛掠前後 6 天;rel:同時段「相對該天體」的位置,最近點附近加密到 3 分鐘。
飛掠時一律用 rel + 網站自己的行星位置,距離才正確(網站的行星公式在外行星有數萬公里誤差)。黃道 J2000,AU。來源:JPL Horizons。
用法:python scripts/solar/build_voyage_ephem.py 1977-076 [...]"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
import build_event_ephem as B

OUT = os.path.join(B.ROOT, 'data', 'voyage')
START = {'1977-076': 2443376.5 - 0.35}      # Horizons 最早有資料的時刻,1977-08-20 15:36 起
BODY = {'Earth': 399, 'Mercury': 199, 'Venus': 299, 'Mars': 499, 'Jupiter': 599, 'Saturn': 699, 'Uranus': 799, 'Neptune': 899, 'Pluto': 999}

def hz(cmd, a, b, step, center):
    n = round((b - a) * 1440 / step); q = {'format': 'json', 'COMMAND': f"'{cmd}'", 'OBJ_DATA': "'NO'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': f"'500@{center}'", 'START_TIME': f"'JD {a:.6f}'", 'STOP_TIME': f"'JD {b:.6f}'", 'STEP_SIZE': f"'{n}'", 'OUT_UNITS': "'AU-D'", 'REF_PLANE': "'ECLIPTIC'", 'VEC_TABLE': "'1'"}
    for k in range(5):                                            # Horizons 不接受同時多筆,忙的時候回 503
        try:
            with urllib.request.urlopen(urllib.request.Request(B.API + '?' + urllib.parse.urlencode(q), headers={'User-Agent': 'satellite-tracker-prefetch'}), timeout=60) as r: t = json.loads(r.read().decode('utf-8'))['result']
            break
        except urllib.error.HTTPError:
            time.sleep(2 + 3 * k)
    else: raise SystemExit('Horizons 忙線,稍後再試')
    if '$$SOE' not in t: raise SystemExit(t[-600:])
    P = [round(float(x), 10) for m in re.finditer(r'X =\s*([-+0-9.E]+)\s*Y =\s*([-+0-9.E]+)\s*Z =\s*([-+0-9.E]+)', t[t.index('$$SOE'):t.index('$$EOE')]) for x in m.groups()]
    print(cmd, center, round(a, 3), len(P) // 3, flush=True); return {'j0': a, 'dt': (b - a) / (len(P) // 3 - 1), 'P': P}

E = json.load(open(os.path.join(B.ROOT, 'data', 'ephem.json'), encoding='utf-8')); EV = json.load(open(os.path.join(B.ROOT, 'data', 'mission_events.json'), encoding='utf-8'))['missions']
os.makedirs(OUT, exist_ok=True)
for tag in sys.argv[1:] or list(START):
    e = E[tag]; j = START.get(tag, e['j0'] + 0.01); W = [('Earth', j, j + 12, 20, j, j + 0.5, 4)]
    for x in EV[tag]:
        if x['type'] in ('flyby', 'arrival', 'orbit') and x['body'] in BODY: c = B.jd_of(x['t']); W.append((x['body'], c - 6, c + 6, 30, c - 0.4, c + 0.4, 3))
    S = [hz(e['naif'], w[1], w[2], w[3], 10) for w in W]; R = [[hz(e['naif'], w[1], w[2], w[3], BODY[w[0]]), hz(e['naif'], w[4], w[5], w[6], BODY[w[0]])] for w in W]
    json.dump({'src': 'JPL Horizons', 'segs': S, 'rel': [{'body': w[0], 'a': r[0], 'b': r[1]} for w, r in zip(W, R)]}, open(os.path.join(OUT, tag + '.json'), 'w'), separators=(',', ':'))
