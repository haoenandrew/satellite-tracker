#!/usr/bin/env python3
"""向 JPL Horizons 取得深空任務的「日心黃道座標」星曆 → data/ephem.json(前端做內插)。

來源清單:data/missions.json 裡有 naif_id、而且目標不只是地球/月球的任務。
範圍:發射後一天 ~ (已結束:結束日;運作中:今天 + 8 年),Horizons 沒有那麼長的涵蓋範圍時依錯誤訊息自動縮短。
格式(精簡):{ "<launch_tag>": { "naif":-31, "hname":"Voyager 1 ...", "j0":JD, "n":點數, "dt":間隔(天),
                              "d":[x0,y0,z0, dx1,dy1,dz1, ...] } }   單位 1e-6 AU,第一組是絕對值,之後是和前一點的差。
用法:python scripts/solar/fetch_ephem.py [launch_tag ...]   (不給參數 = 全部)
"""
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DEST = os.path.join(ROOT, 'data', 'ephem.json')
API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
MON = {m: i + 1 for i, m in enumerate('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split())}
NOW = dt.datetime.now(dt.timezone.utc).date()


# Horizons 的編號對不上任務名稱的:-231 在 Horizons 是 SWFO-L1,不是 IMAP(同一枚火箭發射,但不是同一艘)
SKIP = {'2025-215'}


def parse_date(s):
    s = (s or '').strip()
    m = re.match(r'^(\d{4})(?:-(\d\d))?(?:-(\d\d))?', s)
    if not m:
        return None
    return dt.date(int(m.group(1)), int(m.group(2) or 6), int(m.group(3) or 15))


def horizons(naif, start, stop, n):
    q = {'format': 'text', 'COMMAND': f"'{naif}'", 'OBJ_DATA': "'YES'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': "'500@10'",
         'START_TIME': f"'{start.isoformat()}'", 'STOP_TIME': f"'{stop.isoformat()}'", 'STEP_SIZE': f"'{n}'", 'VEC_TABLE': "'1'",
         'OUT_UNITS': "'AU-D'", 'REF_PLANE': "'ECLIPTIC'", 'CSV_FORMAT': "'YES'"}
    url = API + '?' + urllib.parse.urlencode(q, safe="'")
    for wait in (0, 10, 30):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'satellite-tracker-ephem/1.0 (hobby project)'}), timeout=90) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception as e:  # noqa: BLE001
            err = str(e)
    return 'ERROR ' + err


def fetch_one(m, per_day=None):
    naif = m['naif_id']
    start = parse_date(m['launch']) + dt.timedelta(days=1)
    end = parse_date(m['end_date']) if m['status'] == 'ended' and m['end_date'] else None
    stop = end or (NOW + dt.timedelta(days=365 * 8))
    if stop <= start + dt.timedelta(days=3):
        stop = start + dt.timedelta(days=30)
    for attempt in range(4):
        n = int(max(120, min(900, (stop - start).days / 2.5))) if not per_day else int(min(16000, (stop - start).days * per_day))
        txt = horizons(naif, start, stop, n)
        if '$$SOE' in txt:
            break
        a = re.search(r'prior to A\.D\. (\d{4})-([A-Z]{3})-(\d\d)', txt)
        b = re.search(r'after A\.D\. (\d{4})-([A-Z]{3})-(\d\d)', txt)
        if a:
            start = dt.date(int(a.group(1)), MON[a.group(2)], int(a.group(3))) + dt.timedelta(days=1)
        elif b:
            stop = dt.date(int(b.group(1)), MON[b.group(2)], int(b.group(3))) - dt.timedelta(days=1)
        else:
            return None, txt[:200].replace('\n', ' ')
    else:
        return None, 'coverage retry failed'
    name = re.search(r'Target body name:\s*(.+?)\s{2,}', txt)
    rows = []
    for line in txt.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines():
        p = [x.strip() for x in line.split(',')]
        try:
            rows.append((float(p[0]), float(p[2]), float(p[3]), float(p[4])))
        except (ValueError, IndexError):
            pass
    if len(rows) < 10:
        return None, 'too few rows'
    d, prev = [], (0, 0, 0)
    for _, x, y, z in rows:
        cur = (round(x * 1e6), round(y * 1e6), round(z * 1e6))
        d += [cur[i] - prev[i] for i in range(3)]
        prev = cur
    j0, j1 = rows[0][0], rows[-1][0]
    return {'naif': naif, 'hname': name.group(1) if name else '', 'j0': j0, 'n': len(rows), 'dt': (j1 - j0) / (len(rows) - 1), 'd': d}, None


def main():
    M = json.load(open(os.path.join(ROOT, 'data', 'missions.json'), encoding='utf-8'))['missions']
    only = set(sys.argv[1:])
    out = json.load(open(DEST, encoding='utf-8')) if os.path.exists(DEST) and only else {}
    bad = []
    for m in M:
        if m['naif_id'] is None or {t['body'] for t in m['targets']} <= {'Earth', 'Moon'}:
            continue
        if m['launch_tag'] in SKIP or (only and m['launch_tag'] not in only):
            continue
        r, err = fetch_one(m)
        if r:   # 很靠近太陽(近日點 < 0.5 AU)的探測器繞一圈只要幾十天,改成每天一點,否則路徑會變成多邊形
            x = y = z = 0; rmin = 99
            for i in range(r['n']):
                x += r['d'][i * 3]; y += r['d'][i * 3 + 1]; z += r['d'][i * 3 + 2]
                rmin = min(rmin, (x * x + y * y + z * z) ** 0.5 / 1e6)
            if rmin < 0.5 and r['dt'] > 1.2:
                r2, _ = fetch_one(m, per_day=3.0 if rmin < 0.1 else 1.0)
                if r2:
                    r = r2
                    print('    dense: min r %.3f AU -> %d pts' % (rmin, r['n']))
        if r:
            out[m['launch_tag']] = r
            print('ok ', m['launch_tag'], m['name'], '->', r['hname'][:40], r['n'], 'pts')
        else:
            bad.append((m['name'], err))
            print('BAD', m['launch_tag'], m['name'], err)
        time.sleep(0.6)
    json.dump(out, open(DEST, 'w', encoding='utf-8'), separators=(',', ':'))
    print(len(out), 'ok;', len(bad), 'failed;', os.path.getsize(DEST) // 1024, 'KB')


if __name__ == '__main__':
    main()
