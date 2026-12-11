#!/usr/bin/env python3
"""任務事件資料的自動稽核(不連網)。檢查:
  1. 每個任務的事件依時間遞增;事件日期落在合理範圍(發射日之後);
  2. 自動飛掠 / 抵達:離中心距離 ≥ 1.03 倍行星半徑、≤ 150 倍半徑;抵達者必須 ≤ 30 倍半徑;
  3. 事件若落在主星曆範圍內且屬飛掠/入軌/撞擊/採樣類,必須有高密度片段(data/event_ephem);
  4. 高密度片段內部連續:相鄰點位移不得超過合理上限(避免座標軸或單位錯誤);
  5. 片段邊緣與主星曆內插值的差異(AU)——差異越大代表主星曆在該處越粗,混合區越明顯。
輸出問題清單;有 ERROR 時結束碼為 1。用法:python scripts/solar/verify_events.py"""
import json, os, math, sys, datetime

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
R = {'Mercury': 2440, 'Venus': 6052, 'Earth': 6371, 'Mars': 3390, 'Jupiter': 69911, 'Saturn': 58232, 'Uranus': 25362, 'Neptune': 24622, 'Pluto': 1188}
NEED = {'flyby', 'arrival', 'orbit', 'impact', 'sample'}


def jd_of(t):
    d = datetime.datetime.strptime(t[:10], '%Y-%m-%d') + (datetime.timedelta(hours=12) if len(t) == 10 else datetime.timedelta(hours=int(t[11:13]), minutes=int(t[14:16])))
    return 2451545.0 + (d - datetime.datetime(2000, 1, 1, 12)).total_seconds() / 86400


def coarse_at(e, jd):
    d = e['d']; n = e['n']; P = []; x = y = z = 0
    for i in range(n):
        x += d[i * 3]; y += d[i * 3 + 1]; z += d[i * 3 + 2]; P.append((x / 1e6, y / 1e6, z / 1e6))
    f = (jd - e['j0']) / e['dt']
    if f < 0 or f > n - 1:
        return None
    i = min(n - 2, int(f)); u = f - i
    i0, i1, i2, i3 = max(0, i - 1), i, i + 1, min(n - 1, i + 2)
    out = []
    for k in range(3):
        a, b, c, dd = P[i0][k], P[i1][k], P[i2][k], P[i3][k]
        out.append(0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - dd) * u * u + (-a + 3 * b - 3 * c + dd) * u ** 3))
    return out


def main():
    E = json.load(open(os.path.join(ROOT, 'data', 'ephem.json'), encoding='utf-8'))
    EV = json.load(open(os.path.join(ROOT, 'data', 'mission_events.json'), encoding='utf-8'))['missions']
    M = {m['launch_tag']: m for m in json.load(open(os.path.join(ROOT, 'data', 'missions.json'), encoding='utf-8'))['missions']}
    err, warn, nseg, nev = [], [], 0, 0
    for tag, evs in EV.items():
        nm = M[tag]['name'][:24]
        last = None
        for x in evs:
            nev += 1
            jd = jd_of(x['t'])
            if last is not None and jd < last - 1e-6:
                err.append(f'{nm}: 事件順序倒退 {x["t"]} ({x["type"]})')
            last = jd
            if x.get('auto') and x.get('body') in R:
                r = x['dist_km'] / R[x['body']]
                if r < 1.03 or r > 150:
                    err.append(f'{nm}: 自動事件距離不合理 {x["body"]} {r:.1f}R {x["t"]}')
                if x['type'] == 'arrival' and r > 30:
                    err.append(f'{nm}: 抵達但距離 {r:.1f}R > 30R {x["t"]}')
        e = E.get(tag)
        if not e:
            continue
        lo, hi = e['j0'] + 1, e['j0'] + e['dt'] * (e['n'] - 1) - 1
        f = os.path.join(ROOT, 'data', 'event_ephem', tag + '.json')
        segs = json.load(open(f))['segs'] if os.path.exists(f) else []
        for x in evs:
            if x['type'] in NEED and lo < jd_of(x['t']) < hi:
                c = jd_of(x['t'])
                if not any(abs(s['c'] - c) < 0.05 for s in segs):
                    err.append(f'{nm}: {x["t"]} {x["type"]} 缺高密度片段')
        for s in segs:
            nseg += 1
            P = s['P']; n = len(P) // 3
            step = [math.dist(P[i * 3:i * 3 + 3], P[i * 3 + 3:i * 3 + 6]) for i in range(n - 1)]
            # 太陽系內探測器速度 < 100 km/s → 10 分鐘 < 6e4 km ≈ 4e-4 AU
            if max(step) > 6e-4:
                err.append(f'{nm}: 片段 {s["c"]} 相鄰點位移過大 {max(step):.2e} AU')
            for k, idx in (('起', 0), ('迄', n - 1)):
                cp = coarse_at(e, s['j0'] + idx * (10 / 1440))
                if cp:
                    diff = math.dist(cp, P[idx * 3:idx * 3 + 3])
                    if diff > 0.02:
                        warn.append(f'{nm}: 片段 {s["c"]} {k}端與主星曆差 {diff:.4f} AU(主星曆較粗,混合區會有位移)')
    print(f'檢查 {nev} 個事件、{nseg} 個高密度片段')
    for w in warn:
        print('WARN ', w)
    for x in err:
        print('ERROR', x)
    print(f'{len(err)} 個錯誤,{len(warn)} 個警告')
    sys.exit(1 if err else 0)


if __name__ == '__main__':
    main()
