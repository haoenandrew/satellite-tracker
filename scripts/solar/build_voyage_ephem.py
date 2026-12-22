#!/usr/bin/env python3
"""航程導覽(voyage.js)用的密集星曆,寫到 data/voyage/<launch_tag>.json:
  segs:日心,離開地球頭 12 天與每次飛掠前後 6 天;rel:同時段「相對該天體」的位置,最近點附近加密到 3 分鐘。
飛掠時一律用 rel + 網站自己的行星位置,距離才正確(網站的行星公式在外行星有數萬公里誤差)。黃道 J2000,AU。來源:JPL Horizons。
用法:python scripts/solar/build_voyage_ephem.py 1977-076 [...]"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
import build_event_ephem as B

OUT = os.path.join(B.ROOT, 'data', 'voyage')
START = {'1977-076': 2443376.5 - 0.35, '1977-084': 2443391.5 + 0.5835, '2006-001': 2453754.5 + 0.8275}      # Horizons 最早有資料的時刻(1977-08-20 15:36、1977-09-05 13:59:24、2006-01-19 19:51:18 起)
# 近距離飛掠的衛星:名稱、Horizons 編號、母行星、最近時刻(UTC,腳本會再找一次)。寫到 moons:探測器相對該衛星的位置,前後 1.5 天 10 分鐘一點、前後 0.2 天 1 分鐘一點
MOONS = {'1977-084': [('Io', 501, 'Jupiter', '1979-03-05T15:14Z'), ('Titan', 606, 'Saturn', '1980-11-12T05:41Z')], '2006-001': [('Charon', 901, 'Pluto', '2015-07-14T12:03Z')]}
# 網站本身沒有的小天體:寫到 extra(探測器相對它的位置,前後 8 天 60 分鐘一點、前後 0.25 天 1 分鐘一點),網站位置 = 探測器位置 − 相對位置
EXTRA = {'2006-001': [('Arrokoth', '2486958', '2019-01-01T05:33Z')]}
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
    M = []
    for name, num, par, t in MOONS.get(tag, []):
        c = B.jd_of(t); far = hz(e['naif'], c - 1.5, c + 1.5, 10, num); near = hz(e['naif'], c - 0.2, c + 0.2, 1, num); n = near['P']; D = [sum(x * x for x in n[i:i + 3]) ** .5 for i in range(0, len(n), 3)]; k = D.index(min(D))
        print(name, 'closest', round(min(D) * 149597870.7), 'km  JD', near['j0'] + k * near['dt']); M.append({'body': name, 'parent': par, 'tc': near['j0'] + k * near['dt'], 'a': far, 'b': near})
    X = []
    for name, num, t in EXTRA.get(tag, []):
        c = B.jd_of(t); far = hz(e['naif'], c - 8, c + 8, 60, num); near = hz(e['naif'], c - 0.25, c + 0.25, 1, num); n = near['P']; D = [sum(x * x for x in n[i:i + 3]) ** .5 for i in range(0, len(n), 3)]; k = D.index(min(D))
        print(name, 'closest', round(min(D) * 149597870.7), 'km  JD', near['j0'] + k * near['dt']); X.append({'body': name, 'tc': near['j0'] + k * near['dt'], 'a': far, 'b': near})
    json.dump({'src': 'JPL Horizons', 'segs': S, 'rel': [{'body': w[0], 'a': r[0], 'b': r[1]} for w, r in zip(W, R)], 'moons': M, 'extra': X}, open(os.path.join(OUT, tag + '.json'), 'w'), separators=(',', ':'))
