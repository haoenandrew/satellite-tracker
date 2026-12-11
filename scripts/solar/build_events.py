#!/usr/bin/env python3
"""自動偵測探測器對行星的飛掠 / 抵達 → data/mission_events_auto.json。
做法:對 data/ephem.json 裡的每個任務,向 JPL Horizons 取「探測器相對目標行星中心」的向量,
先在整段任務上粗取樣找距離局部極小,再用 3 輪縮小視窗(每輪 400 點)精修最近點的時間與距離。
bound:最近點相對速度低於該距離的脫離速度(重力束縛)才算進入軌道,否則是飛掠;超過 150 倍行星半徑的最近點不列。
來源:https://ssd.jpl.nasa.gov/api/horizons.api(免費、免金鑰)。用法:python scripts/solar/build_events.py(約 20 分鐘,可中斷續跑,快取在 scripts/solar/.events_cache.json)"""
import json, os, re, math, time, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.events_cache.json')
DEST = os.path.join(ROOT, 'data', 'mission_events_auto.json')
API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
PLANETS = {'Mercury': '199', 'Venus': '299', 'Earth': '399', 'Mars': '499', 'Jupiter': '599', 'Saturn': '699', 'Uranus': '799', 'Neptune': '899', 'Pluto': '999'}
# 行星平均半徑(km)與重力參數 GM(km^3/s^2,JPL 行星常數)
RADIUS = {'Mercury': 2440, 'Venus': 6052, 'Earth': 6371, 'Mars': 3390, 'Jupiter': 69911, 'Saturn': 58232, 'Uranus': 25362, 'Neptune': 24622, 'Pluto': 1188}
GM = {'Mercury': 22032, 'Venus': 324859, 'Earth': 398600, 'Mars': 42828, 'Jupiter': 126686534, 'Saturn': 37931187, 'Uranus': 5793939, 'Neptune': 6836529, 'Pluto': 975}
MAXR = 150   # 超過 150 倍行星半徑的最近點不列
NOW_JD = time.time() / 86400 + 2440587.5


def hz(cmd, center, j1, j2, n):
    q = {'format': 'json', 'COMMAND': f"'{cmd}'", 'OBJ_DATA': "'NO'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': f"'500@{center}'",
         'START_TIME': f"'JD {j1:.6f}'", 'STOP_TIME': f"'JD {j2:.6f}'", 'STEP_SIZE': f"'{n}'", 'OUT_UNITS': "'KM-S'", 'REF_PLANE': "'ECLIPTIC'", 'VEC_TABLE': "'2'"}
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + '?' + urllib.parse.urlencode(q), headers={'User-Agent': 'satellite-tracker-prefetch'}), timeout=120) as r:
                t = json.loads(r.read().decode('utf-8'))['result']
            break
        except Exception as e:
            time.sleep(3 + attempt * 3)
    else:
        return []
    if '$$SOE' not in t:
        return []
    b = t[t.index('$$SOE'):t.index('$$EOE')]
    rows = []
    for m in re.finditer(r'(\d{7}\.\d+) = A\.D\..*?\n\s*X =\s*([-+0-9.E]+)\s*Y =\s*([-+0-9.E]+)\s*Z =\s*([-+0-9.E]+)\s*\n\s*VX=\s*([-+0-9.E]+)\s*VY=\s*([-+0-9.E]+)\s*VZ=\s*([-+0-9.E]+)', b):
        v = [float(m[i]) for i in range(1, 8)]
        rows.append({'jd': v[0], 'd': math.hypot(*v[1:4]), 'v': math.hypot(*v[4:7])})
    time.sleep(0.4)
    return rows


def refine(cmd, center, jc, half):
    """以 jc 為中心、±half 天精修,回傳最小距離那筆"""
    best = None
    for _ in range(3):
        rows = hz(cmd, center, jc - half, jc + half, 400)
        if not rows:
            return best
        best = min(rows, key=lambda r: r['d']); jc = best['jd']; half = max(half / 25, 0.02)
    return best


def main():
    E = json.load(open(os.path.join(ROOT, 'data', 'ephem.json'), encoding='utf-8'))
    M = {m['launch_tag']: m for m in json.load(open(os.path.join(ROOT, 'data', 'missions.json'), encoding='utf-8'))['missions']}
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    for tag, e in E.items():
        m = M.get(tag)
        if not m:
            continue
        j1, j2 = e['j0'], e['j0'] + e['dt'] * (e['n'] - 1)
        for body in sorted({t['body'] for t in m.get('targets', [])} & set(PLANETS)):
            key = f'{tag}|{body}'
            if key in cache:
                continue
            cmd = str(e['naif']); center = PLANETS[body]
            coarse = hz(cmd, center, j1, j2, 500)
            evs = []
            if coarse:
                step = (j2 - j1) / 499
                for i in range(1, len(coarse) - 1):
                    a, b, c = coarse[i - 1]['d'], coarse[i]['d'], coarse[i + 1]['d']
                    # 只精修「夠近」的局部極小:150 倍行星半徑內(再加粗取樣一步的位移誤差);更遠的只是軌道幾何上的最近點,不是任務意義的飛掠
                    if b <= a and b <= c and b < MAXR * RADIUS[body] + coarse[i]['v'] * step * 86400:
                        if body == 'Earth' and coarse[i]['jd'] - j1 < 5 + step:
                            continue
                        best = refine(cmd, center, coarse[i]['jd'], step * 1.2)
                        if not best:
                            continue
                        vesc = math.sqrt(2 * GM[body] / best['d'])
                        bound = best['v'] < vesc        # 最近點相對速度低於脫離速度 = 已被重力束縛(進入軌道)
                        evs.append({'jd': round(best['jd'], 5), 'body': body, 'dist_km': round(best['d']), 'v_kms': round(best['v'], 2), 'vesc_kms': round(vesc, 2), 'bound': bound, 'r_ratio': round(best['d'] / RADIUS[body], 2)})
                        if bound and best['d'] < 30 * RADIUS[body]:
                            break   # 已進入軌道:之後每圈近心點都不算新事件,不再往下精修
            cache[key] = sorted(evs, key=lambda x: x['jd'])
            json.dump(cache, open(CACHE, 'w'))
            print(key, [(x['jd'], x['dist_km'], x['bound']) for x in cache[key]], flush=True)
    out = {}
    for key, evs in cache.items():
        tag = key.split('|')[0]
        out.setdefault(tag, []).extend(evs)
    for v in out.values():
        v.sort(key=lambda x: x['jd'])
    json.dump({'version': 1, 'source': 'JPL Horizons (computed closest approach)', 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'missions': out},
              open(DEST, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('寫入', DEST, len(out))


if __name__ == '__main__':
    main()
