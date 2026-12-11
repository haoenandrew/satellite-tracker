#!/usr/bin/env python3
"""為每個「飛掠 / 進入軌道 / 撞擊 / 採樣」事件抓高密度星曆片段(事件前後各 1.5 天、每 10 分鐘一點),
寫到 data/event_ephem/<launch_tag>.json,讓任務重播在近距離遭遇時不會因為主星曆太稀疏(數天一點)而失真。
座標:日心黃道 J2000,單位 AU(同 data/ephem.json)。來源:JPL Horizons。
用法:先跑 build_events.py、merge_events.py,再 python scripts/solar/build_event_ephem.py(可續跑,逐事件快取)。"""
import json, os, re, math, time, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'data', 'event_ephem')
API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
HALF, STEP_MIN = 1.5, 10
TYPES = {'flyby', 'arrival', 'orbit', 'impact', 'sample'}


def jd_of(t):
    import datetime
    d = datetime.datetime.strptime(t[:10], '%Y-%m-%d') + (datetime.timedelta(hours=12) if len(t) == 10 else datetime.timedelta(hours=int(t[11:13]), minutes=int(t[14:16])))
    return 2451545.0 + (d - datetime.datetime(2000, 1, 1, 12)).total_seconds() / 86400


def hz(cmd, j1, j2):
    q = {'format': 'json', 'COMMAND': f"'{cmd}'", 'OBJ_DATA': "'NO'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': "'500@10'",
         'START_TIME': f"'JD {j1:.5f}'", 'STOP_TIME': f"'JD {j2:.5f}'", 'STEP_SIZE': f"'{int((j2 - j1) * 1440 / STEP_MIN)}'", 'OUT_UNITS': "'AU-D'", 'REF_PLANE': "'ECLIPTIC'", 'VEC_TABLE': "'1'"}
    for a in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + '?' + urllib.parse.urlencode(q), headers={'User-Agent': 'satellite-tracker-prefetch'}), timeout=120) as r:
                t = json.loads(r.read().decode('utf-8'))['result']
            break
        except Exception:
            time.sleep(3 + a * 3)
    else:
        return None
    if '$$SOE' not in t:
        return None
    b = t[t.index('$$SOE'):t.index('$$EOE')]
    P = [round(float(x), 9) for m in re.finditer(r'X =\s*([-+0-9.E]+)\s*Y =\s*([-+0-9.E]+)\s*Z =\s*([-+0-9.E]+)', b) for x in m.groups()]
    return P if len(P) >= 30 else None


def main():
    E = json.load(open(os.path.join(ROOT, 'data', 'ephem.json'), encoding='utf-8'))
    EV = json.load(open(os.path.join(ROOT, 'data', 'mission_events.json'), encoding='utf-8'))['missions']
    os.makedirs(OUT, exist_ok=True)
    for tag, evs in EV.items():
        if tag not in E:
            continue
        e = E[tag]; lo, hi = e['j0'] + 1, e['j0'] + e['dt'] * (e['n'] - 1) - 1
        f = os.path.join(OUT, tag + '.json')
        have = json.load(open(f)) if os.path.exists(f) else {'dt': STEP_MIN / 1440, 'segs': []}
        done = {round(s['c'], 2) for s in have['segs']}
        for ev in evs:
            if ev['type'] not in TYPES:
                continue
            c = jd_of(ev['t'])
            if not (lo < c < hi) or round(c, 2) in done:
                continue
            P = hz(e['naif'], c - HALF, c + HALF)
            time.sleep(0.4)
            if P:
                have['segs'].append({'c': round(c, 5), 'j0': round(c - HALF, 5), 'P': P}); done.add(round(c, 2))
                print(tag, ev['t'], ev['type'], len(P) // 3, flush=True)
        have['segs'].sort(key=lambda s: s['j0'])
        if have['segs']:
            json.dump(have, open(f, 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
