#!/usr/bin/env python3
"""環繞行星的運作中探測器:向 JPL Horizons 取「以行星為中心」的現在狀態向量(黃道 J2000,km、km/s)→ data/orbits.json。
前端用二體(克卜勒)傳播畫出軌道橢圓與即時位置(幾週內夠準;GitHub Actions 每天更新一次起始時刻)。
用法:python scripts/solar/fetch_orbits.py
"""
import datetime as dt
import json
import os
import re
import time
import urllib.parse
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DEST = os.path.join(ROOT, 'data', 'orbits.json')
API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
# launch_tag → (中心天體 Horizons 編號, 名稱, GM km³/s²)
ORBITERS = {
    '2001-013': ('499', 'Mars', 42828.375),     # 2001 Mars Odyssey
    '2003-022': ('499', 'Mars', 42828.375),     # Mars Express
    '2005-029': ('499', 'Mars', 42828.375),     # MRO
    '2016-017': ('499', 'Mars', 42828.375),     # ExoMars TGO
    '2020-047': ('499', 'Mars', 42828.375),     # Hope
    '2020-049': ('499', 'Mars', 42828.375),     # Tianwen-1
    '2011-040': ('599', 'Jupiter', 126686534.0),  # Juno
    '2009-031': ('301', 'Moon', 4902.800066),    # LRO
    '2019-042': ('301', 'Moon', 4902.800066),    # Chandrayaan-2 軌道器
    '2022-094': ('301', 'Moon', 4902.800066),    # Danuri (KPLO)
    '2022-070': ('301', 'Moon', 4902.800066),    # CAPSTONE
}


def state(naif, center, when):
    q = {'format': 'text', 'COMMAND': f"'{naif}'", 'OBJ_DATA': "'NO'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': f"'500@{center}'",
         'START_TIME': f"'{when:%Y-%m-%d %H:%M}'", 'STOP_TIME': f"'{when + dt.timedelta(minutes=2):%Y-%m-%d %H:%M}'", 'STEP_SIZE': "'1m'", 'VEC_TABLE': "'2'",
         'OUT_UNITS': "'KM-S'", 'REF_PLANE': "'ECLIPTIC'", 'CSV_FORMAT': "'YES'"}
    url = API + '?' + urllib.parse.urlencode(q, safe="'")
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'satellite-tracker-orbits/1.0 (hobby project)'}), timeout=90) as r:
        txt = r.read().decode('utf-8', 'replace')
    if '$$SOE' not in txt:
        return None, txt[:160].replace('\n', ' ')
    p = [x.strip() for x in txt.split('$$SOE')[1].split('\n')[1].split(',')]
    return {'jd': float(p[0]), 'r': [float(x) for x in p[2:5]], 'v': [float(x) for x in p[5:8]]}, None


def main():
    M = {m['launch_tag']: m for m in json.load(open(os.path.join(ROOT, 'data', 'missions.json'), encoding='utf-8'))['missions']}
    now = dt.datetime.now(dt.timezone.utc).replace(second=0, microsecond=0, tzinfo=None)
    out = {}
    for tag, (center, cname, mu) in ORBITERS.items():
        m = M.get(tag)
        if not m or m['naif_id'] is None:
            continue
        try:
            st, err = state(m['naif_id'], center, now)
        except Exception as e:  # noqa: BLE001
            st, err = None, str(e)
        if st:
            st.update({'center': cname, 'mu': mu})
            out[tag] = st
            print('ok ', tag, m['name'], cname, 'r=%.0f km' % (sum(x * x for x in st['r']) ** 0.5))
        else:
            print('BAD', tag, m['name'], err)
        time.sleep(0.8)
    json.dump(out, open(DEST, 'w', encoding='utf-8'), separators=(',', ':'))
    print(len(out), 'orbiters written')


if __name__ == '__main__':
    main()
