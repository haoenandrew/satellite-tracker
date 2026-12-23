#!/usr/bin/env python3
"""小天體事件(彗星、小行星)的真實相對位置:探測器減天體中心,事件前後 0.55 天、每 2 分鐘一點,單位公里、黃道 J2000。
寫進 data/event_ephem/<launch_tag>.json 的 rel 陣列 {b: 事件的 body 名稱, j0, dt, R: [x,y,z,…]},重播時天體位置 = 探測器位置 − R,
所以兩者的距離、方向、速度都是真的(網站自己用軌道要素算的小天體位置,近距離時會差上萬公里)。
只有日期的飛掠 / 撞擊 / 採樣 / 著陸,另算出最近點時刻存到 scripts/solar/near.json,merge_events.py 會拿來取代「當天中午」。
來源:JPL Horizons。Horizons 不接受龍宮當中心,改抓兩者的日心位置相減。
用法:python scripts/solar/build_event_rel.py [launch_tag …],之後再跑 merge_events.py。"""
import datetime, json, os, re, sys, time, urllib.parse, urllib.request
from build_event_ephem import API, OUT, ROOT, jd_of

CENTER = {'A433': '2000433', '81P/Wild 2': '1000107', '67P/Churyumov–Gerasimenko': '1000012', '9P/Tempel 1': '1000093', 'Arrokoth': '2486958', 'Vesta': '2000004', 'Ceres': '2000001',
          'Bennu': '2101955', 'A152830': '20152830', 'A52246': '20052246', 'A65803': '920065803', 'A951': '2000951', 'A243': '2000243', 'A253': '2000253', 'A2867': '2002867', '103P/Hartley 2': '1000041'}
SUBTRACT = {'Ryugu': '162173;', 'A9969': '9969;', 'A5535': '5535;', 'A21': '21;', 'A98943': '98943;'}
HALF, STEP = 0.55, 2
# 菲萊著陸時,有星曆的是留在 20 公里外的羅塞塔號本體,最近點不是著陸時刻
# 布萊葉、鳥船:Horizons 的探測器星曆在這兩次飛掠不夠準(算出 102 公里、4 公里,公布值是約 26 公里、離表面約 0.4 公里),不採用算出的距離
SKIP = {'2004-006|2014-11-12|landing', '1998-061|1999-07-29|flyby', '2014-076|2026-07-05|flyby'}
NEAR = os.path.join(ROOT, 'scripts', 'solar', 'near.json')


def tdb_utc(j):
    """Horizons 的向量用 TDB,網站的時鐘是 UTC:差 32.184 秒 + 閏秒(天)。"""
    leap = 32 if j < 2453736.5 else 33 if j < 2454832.5 else 34 if j < 2456109.5 else 35 if j < 2457204.5 else 36 if j < 2457754.5 else 37
    return (32.184 + leap) / 86400


def vec(cmd, center, j1, j2, n):
    q = {'format': 'json', 'COMMAND': f"'{cmd}'", 'OBJ_DATA': "'NO'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': f"'500@{center}'", 'START_TIME': f"'JD {j1:.6f}'", 'STOP_TIME': f"'JD {j2:.6f}'",
         'STEP_SIZE': f"'{n}'", 'OUT_UNITS': "'KM-S'", 'REF_PLANE': "'ECLIPTIC'", 'VEC_TABLE': "'1'"}
    for a in range(6):          # Horizons 忙的時候回 503,等一下再試
        try:
            with urllib.request.urlopen(urllib.request.Request(API + '?' + urllib.parse.urlencode(q), headers={'User-Agent': 'satellite-tracker-prefetch'}), timeout=90) as r:
                t = json.loads(r.read().decode('utf-8')).get('result', '')
            break
        except Exception:       # noqa: BLE001
            time.sleep(3 + 3 * a)
    else:
        raise RuntimeError('Horizons 沒有回應')
    if '$$SOE' not in t:
        m = re.search(r'No ephemeris for target .*? (prior to|after) A\.D\. (\S+ \S+)', ' '.join(t.split()))
        return m and (m.group(1), m.group(2)) or ('error', ' '.join(t.split())[-200:])
    return [tuple(map(float, m)) for m in re.findall(r'X =\s*([-+0-9.E]+)\s*Y =\s*([-+0-9.E]+)\s*Z =\s*([-+0-9.E]+)', t[t.index('$$SOE'):t.index('$$EOE')])]


def rel(naif, body, j1, j2):
    """回傳 (j1, j2, 向量);星曆在事件中途結束(著陸、撞擊)時縮短到結束為止。"""
    for _ in range(3):
        n = max(2, round((j2 - j1) * 1440 / STEP))
        a = vec(naif, CENTER.get(body, '10'), j1, j2, n)
        if isinstance(a, tuple) and a[0] in ('after', 'prior to'):
            d = datetime.datetime.strptime(a[1][:17], '%Y-%b-%d %H:%M'); j = 2451545.0 + (d - datetime.datetime(2000, 1, 1, 12)).total_seconds() / 86400
            if a[0] == 'after': j2 = j - 2 / 1440
            else: j1 = j + 2 / 1440
            continue
        if isinstance(a, tuple): raise RuntimeError(a[1])
        if body in SUBTRACT:
            b = vec(SUBTRACT[body], '10', j1, j2, n); a = [tuple(p - q for p, q in zip(u, w)) for u, w in zip(a, b)]
        return j1, j2, a


def main():
    E = json.load(open(os.path.join(ROOT, 'data', 'ephem.json'), encoding='utf-8')); EV = json.load(open(os.path.join(ROOT, 'data', 'mission_events.json'), encoding='utf-8'))['missions']
    near = json.load(open(NEAR, encoding='utf-8')) if os.path.exists(NEAR) and sys.argv[1:] else {}
    raw = json.load(open(os.path.join(ROOT, 'scripts', 'solar', 'events_manual.json'), encoding='utf-8'))       # 用原始日期,不用已經被 near.json 取代過的時刻
    for tag in EV:
        todo = [e for e in raw.get(tag, []) if e.get('body') in CENTER or e.get('body') in SUBTRACT]
        if not todo or tag not in E or (sys.argv[1:] and tag not in sys.argv[1:]): continue
        f = os.path.join(OUT, tag + '.json'); have = json.load(open(f)) if os.path.exists(f) else {'dt': 10 / 1440, 'segs': []}
        e0, out = E[tag], []
        for e in todo:
            c = jd_of(e['t'])
            if not e0['j0'] < c < e0['j0'] + e0['dt'] * e0['n']: print(tag, e['t'], '不在星曆範圍'); continue
            try: j1, j2, V = rel(e0['naif'], e['body'], c - HALF, c + HALF)
            except Exception as x: print(tag, e['t'], e['body'], '失敗', str(x)[:160]); continue
            D = [sum(k * k for k in v) ** .5 for v in V]; i = D.index(min(D)); dt = (j2 - j1) / (len(V) - 1)
            day = e['t'][:10]; k = f'{tag}|{day}|{e["type"]}'
            if len(e['t']) == 10 and k not in SKIP and e['type'] in ('flyby', 'landing', 'sample', 'special'):
                if e['type'] == 'flyby' and 0 < i < len(V) - 1:      # 飛掠幾乎是等速直線:用速度把最近點算到秒
                    a, b = V[i - 1], V[i + 1]; w = [(q - p) / (2 * dt) for p, q in zip(a, b)]; u = -sum(p * q for p, q in zip(V[i], w)) / sum(q * q for q in w)
                    jn, dn = j1 + i * dt + u, sum((p + q * u) ** 2 for p, q in zip(V[i], w)) ** .5
                else:                                                # 採樣取最近的那一刻;著陸後距離就不再變,取第一次到達的時刻
                    i = i if e['type'] == 'sample' else next(n for n, d in enumerate(D) if d < min(D) * 1.01 + 0.02); jn, dn = j1 + i * dt, D[i]
                t = datetime.datetime(2000, 1, 1, 12) + datetime.timedelta(days=jn - tdb_utc(jn) - 2451545.0) + datetime.timedelta(seconds=30)
                if t.strftime('%Y-%m-%d') == day:
                    near[k] = {'t': t.strftime('%Y-%m-%dT%H:%MZ'), 'dist_km': round(dn, 1) if dn < 100 else round(dn)}
                    j1, j2, V = rel(e0['naif'], e['body'], jn - HALF, jn + HALF); dt = (j2 - j1) / (len(V) - 1); D = [sum(q * q for q in v) ** .5 for v in V]     # 以那一刻為中心重抓
            out.append({'b': e['body'], 'j0': round(j1 - tdb_utc(j1), 6), 'dt': round(dt, 9), 'R': [round(x, 2 if min(D) < 5000 else 1) for v in V for x in v]})
            print(tag, e['t'], e['type'], e['body'], f'最近 {min(D):.2f} km', near.get(k, {}).get('t', ''), len(V), flush=True); time.sleep(0.5)
        if out: have['rel'] = out; json.dump(have, open(f, 'w'), separators=(',', ':'))
        json.dump(near, open(NEAR, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
