#!/usr/bin/env python3
"""自動偵測探測器對行星的飛掠 / 抵達 → data/mission_events_auto.json。
做法:對 data/ephem.json 裡的每個任務,向 JPL Horizons 取「探測器相對目標行星中心」的向量,
先在整段任務上粗取樣找距離局部極小,再用 3 輪縮小視窗(每輪 400 點)精修最近點的時間與距離。
captured:最近點之後 120 天仍在 2.5e7 km 內視為被捕獲(進入軌道 / 著陸),否則是飛掠。
來源:https://ssd.jpl.nasa.gov/api/horizons.api(免費、免金鑰)。用法:python scripts/solar/build_events.py(約 20 分鐘,可中斷續跑,快取在 scripts/solar/.events_cache.json)"""
import json, os, re, math, time, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.events_cache.json')
DEST = os.path.join(ROOT, 'data', 'mission_events_auto.json')
API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
PLANETS = {'Mercury': '199', 'Venus': '299', 'Earth': '399', 'Mars': '499', 'Jupiter': '599', 'Saturn': '699', 'Uranus': '799', 'Neptune': '899', 'Pluto': '999'}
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
                    if b <= a and b <= c and b < 1.5e8:
                        if body == 'Earth' and coarse[i]['jd'] - j1 < 5 + step:
                            continue
                        best = refine(cmd, center, coarse[i]['jd'], step * 1.2)
                        if not best:
                            continue
                        after = hz(cmd, center, best['jd'] + 120, best['jd'] + 120.5, 2) if best['jd'] + 120 < j2 else []
                        captured = bool(after) and after[0]['d'] < 2.5e7
                        evs.append({'jd': round(best['jd'], 5), 'body': body, 'dist_km': round(best['d']), 'v_kms': round(best['v'], 2), 'captured': captured})
                        if captured:
                            break   # 已被捕獲:之後每圈近心點都不算新事件,不再往下精修(省下數百次查詢)
            # 被捕獲的天體只保留最早一次最近點(之後每圈近心點不列)
            cap = [x for x in evs if x['captured']]
            if cap:
                first = min(cap, key=lambda x: x['jd']); evs = [x for x in evs if not x['captured']] + [first]
            cache[key] = sorted(evs, key=lambda x: x['jd'])
            json.dump(cache, open(CACHE, 'w'))
            print(key, [(x['jd'], x['dist_km'], x['captured']) for x in cache[key]], flush=True)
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
