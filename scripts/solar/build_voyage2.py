#!/usr/bin/env python3
"""航程導覽的星曆(第 2 版),寫到 data/voyage/<launch_tag>.json。來源:JPL Horizons,時間一律 UTC,黃道 J2000。
每一串是「不等距節點」:[距 t0 的秒數, x, y, z(公里), vx, vy, vz(公尺/秒)],前端用三次 Hermite 內插;節點由誤差上限自動挑選,所以繞行星十幾年也裝得下。
  helio:日心,全程;rel:相對行星 / 小天體的時段(飛掠或環繞);moons:相對衛星;extra:網站沒有的小天體(網站位置 = 探測器 − 相對位置)。
用法:python scripts/solar/build_voyage2.py 1997-061 [...]"""
import json, math, os, sys, time, urllib.error, urllib.parse, urllib.request
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'data', 'voyage'); API = 'https://ssd.jpl.nasa.gov/api/horizons.api'; AU = 149597870.7
B = {'Sun': 10, 'Mercury': 199, 'Venus': 299, 'Earth': 399, 'Moon': 301, 'Mars': 499, 'Jupiter': 599, 'Saturn': 699, 'Io': 501, 'Europa': 502, 'Ganymede': 503, 'Callisto': 504, 'Titan': 606, 'Enceladus': 602, 'Rhea': 605}
# rel 的每一筆:(天體, 起, 迄, 平常幾分鐘一點, [加密時段(起, 迄, 分鐘)...]);起訖寫 'YYYY-MM-DDTHH:MM' 或 (最近時刻, 前後天數)
C = {
  '1997-061': dict(id=-82, start='1997-10-15T09:26:20', end='2017-09-15T10:31', rel=[
      ('Earth', None, 12, 20, []), ('Venus', '1998-04-26T13:45', 6, 30, [(.3, 2)]), ('Venus', '1999-06-24T20:30', 6, 30, [(.3, 2)]), ('Earth', '1999-08-18T03:28', 6, 30, [(.3, 2)]), ('Jupiter', '2000-12-30T10:05', 40, 60, []),
      ('Saturn', '2004-05-20T00:00', '2017-09-15T10:31', 60, [('2004-06-30T00:00', '2004-07-02T00:00', 2), ('2015-10-28T03:00', '2015-10-29T03:00', 2), ('2017-04-20T00:00', '2017-09-15T10:31', 5)])],
      moons=[('Titan', 'Saturn', '2004-10-26T15:30', 1.2, 1), ('Titan', 'Saturn', '2004-12-13T11:38', 1.2, 1), ('Enceladus', 'Saturn', '2008-10-09T19:07', .6, .5), ('Enceladus', 'Saturn', '2015-10-28T15:23', .6, .5)]),
  '2011-040': dict(id=-61, start='2011-08-05T17:18:20', end='2028-08-30', rel=[('Earth', None, 12, 20, []), ('Earth', '2013-10-09T19:21', 6, 30, [(.3, 1)]),
      ('Jupiter', '2016-06-15T00:00', '2028-08-30', 12, [('2016-07-04T12:00', '2016-07-05T18:00', 2), ('2017-07-10T20:00', '2017-07-11T08:00', 1)])],
      moons=[('Ganymede', 'Jupiter', '2021-06-07T16:56', .6, .5), ('Europa', 'Jupiter', '2022-09-29T09:36', .6, .5), ('Io', 'Jupiter', '2023-12-30T08:36', .6, .5)]),
  '2018-065': dict(id=-96, start='2018-08-12T08:15:20', end='2031-06-01', hstep=90, rel=[('Earth', None, 12, 20, []), ('Venus', '2018-10-03T08:44', 6, 30, [(.3, 2)]), ('Venus', '2024-11-06T18:43', 6, 30, [(.3, 1)])]),
  '2021-130': dict(id=-170, start='2021-12-25T13:00:10', end='2031-11-01', rel=[('Earth', None, 3570, 720, [('2021-12-25T14:00', '2022-02-01T00:00', 60)])]),
  '2023-053': dict(id=-28, start='2023-04-14T12:42:30', end='2031-07-15', rel=[('Earth', None, 12, 20, []), ('Earth', '2024-08-20T21:56', 6, 30, [(1.2, 2)]), ('Venus', '2025-08-31T05:28', 6, 30, [(.3, 2)]), ('Earth', '2026-09-28T11:45', 6, 30, [(.3, 2)]), ('Earth', '2029-01-17T12:00', 6, 30, [(.5, 2)])]),
  '2016-055': dict(id=-64, start='2016-09-09T00:01:30', end='2030-03-15', rel=[('Earth', None, 12, 20, []), ('Earth', '2017-09-22T16:52', 6, 30, [(.3, 2)]), ('Earth', '2023-09-24T14:46', 6, 30, [(.3, 1)]), ('Earth', '2025-09-23T17:00', 6, 30, [(.3, 2)])],
      extra=[('Bennu', '2101955', '2018-11-10', '2021-05-20', [(2458432.5, 2459142.5, 60), (2459142.5, 2459143.2, 5), (2459143.2, 2459143.5, .5), (2459143.5, 2459354.5, 60)])]),
  '2021-110': dict(id=-135, start='2021-11-24T07:17:00', end='2022-09-26T23:14:23', rel=[('Earth', None, 12, 20, [])],
      extra=[('Didymos', '920065803', '2022-09-10', '2022-09-26T23:14:23', [(2459832.5, 2459849.0, 60), (2459849.0, 2459849.4, 2), (2459849.4, 2459849.46832, .2)]), ('Dimorphos', '120065803', '2022-09-10', '2022-09-26T23:14:23', [(2459832.5, 2459849.0, 60), (2459849.0, 2459849.4, 2), (2459849.4, 2459849.46832, .2)])]),
  '2014-076': dict(id=-37, start='2014-12-03T06:14:00', end='2027-03-01', rel=[('Earth', None, 12, 20, []), ('Earth', '2015-12-03T10:08', 6, 30, [(.3, 2)]), ('Earth', '2020-12-05T17:31', 6, 30, [(.3, 1)])],
      hover=dict(body='Ryugu', keys=[('2018-06-10T00:00', 2100), ('2018-06-18T00:00', 220), ('2018-06-27T00:35', 20.45), ('2019-02-20T23:00', 20.45), ('2019-02-21T21:40', .56), ('2019-02-21T22:08', .492), ('2019-02-21T22:27:20', .4555), ('2019-02-21T22:29:10', .447), ('2019-02-21T22:29:16', .447), ('2019-02-21T22:30:10', .477), ('2019-02-21T22:45', 1.0), ('2019-02-22T06:00', 20.45), ('2019-07-10T02:00', 20.45), ('2019-07-11T00:20', .56), ('2019-07-11T00:45', .478), ('2019-07-11T01:04:28', .4555), ('2019-07-11T01:06:18', .447), ('2019-07-11T01:06:24', .447), ('2019-07-11T01:07:20', .477), ('2019-07-11T01:22', 1.0), ('2019-07-11T09:00', 20.45), ('2019-11-13T01:05', 20.45), ('2019-11-25T00:00', 115)]), pass_=dict(body='Torifune', des='98943', tc='2026-07-05T09:30:00', miss=.744)),
  '2011-070': dict(id=-76, start='2011-11-26T15:51:12', end='2012-08-06T05:12', rel=[('Earth', None, 12, 20, []), ('Mars', '2012-08-01T00:00', '2012-08-06T05:12', 30, [('2012-08-06T00:00', '2012-08-06T05:12', 1)])]),
  '2020-052': dict(id=-168, start='2020-07-30T12:51:40', end='2021-02-18T20:38', rel=[('Earth', None, 12, 20, []), ('Mars', '2021-02-13T00:00', '2021-02-18T20:38', 30, [('2021-02-18T00:00', '2021-02-18T20:38', 1)])]),
  '2018-042': dict(id=-189, start='2018-05-05T12:38:24', end='2018-11-26T19:40', rel=[('Earth', None, 12, 20, []), ('Mars', '2018-11-21T00:00', '2018-11-26T19:40', 30, [('2018-11-26T00:00', '2018-11-26T19:40', 1)])]),
  '2007-034': dict(id=-84, start='2007-08-04T10:46:06', end='2008-05-25T23:31:30', rel=[('Earth', None, 12, 20, []), ('Mars', '2008-05-20T00:00', '2008-05-25T23:31:30', 30, [('2008-05-25T00:00', '2008-05-25T23:31:30', 1)])]),
  '2003-027': dict(id=-254, start='2003-06-10T18:35:20', end='2004-01-04T04:20:30', rel=[('Earth', None, 12, 20, []), ('Mars', '2003-12-30T00:00', '2004-01-04T04:20:30', 30, [('2004-01-03T18:00', '2004-01-04T04:20:30', 1)])]),
  '2003-032': dict(id=-253, start='2003-07-08T04:41:30', end='2004-01-25T04:49:20', rel=[('Earth', None, 12, 20, []), ('Mars', '2004-01-20T00:00', '2004-01-25T04:49:20', 30, [('2004-01-25T00:00', '2004-01-25T04:49:20', 1)])]),
  '2020-049': dict(id=-9901491, start='2020-07-23T05:59:10', end='2021-02-09T00:00', rel=[('Earth', None, 12, 20, []), ('Mars', '2021-02-04T00:00', '2021-02-09T00:00', 30, [])]),
  '1996-008': dict(id=-93, start='1996-02-19T02:05', end='2001-02-12T19:44:15', rel=[('Earth', None, 10, 30, []), ('Earth', '1998-01-23T07:23', 6, 30, [(.3, 2)])],
      extra=[('Eros', '2000433', '1998-12-22', '2001-02-12T19:44:15', [(2451169.5, 2451586.5, 60), (2451586.5, 2451952.8, 30), (2451952.8, 2451953.322396, 1)])], xh=[('Eros', '2000433', '2001-02-12T12:00', '2001-03-03T00:00')]),
  '2004-006': dict(id=-226, start='2004-03-02T09:33:10', end='2016-09-30T10:39:20', rel=[('Earth', None, 12, 20, []), ('Earth', '2005-03-04T22:09', 6, 30, [(.3, 2)]), ('Mars', '2007-02-25T01:54', 6, 30, [(.3, 1)]), ('Earth', '2007-11-13T20:57', 6, 30, [(.3, 2)]), ('Earth', '2009-11-13T07:45', 6, 30, [(.3, 2)])],
      extra=[('C67P', '1000012', '2014-07-20', '2016-09-30T10:39:20', [(2456858.5, 2456973.7, 60), (2456973.7, 2456974.5, 5), (2456974.5, 2457661.3, 60), (2457661.3, 2457661.943981, 2)])]),
  '1996-068': dict(id=-530, start='1997-02-04T02:33', end='1997-07-04T16:50', back=dict(launch='1996-12-04T06:58:07', inj=4252.4, lat=28.4458, lon=-80.5657, rp=6590), rel=[('Mars', '1997-06-29T00:00', '1997-07-04T16:50', 30, [('1997-07-04T04:00', '1997-07-04T16:50', 1)])]),
  # 阿提米絲:只有相對地球 / 月球的段落(helio=False,nb = 段落之間不混合)。1 號進場後、2 號從第三節分離後都由 JPL 提供
  '2022-156': dict(id=-1023, start='2022-11-16T08:48', end='2022-12-11T17:19:50', helio=False, nb=True, rel=[('Earth', '2022-11-16T08:48', '2022-11-20T18:00', 20, [('2022-11-16T08:48', '2022-11-16T14:00', 1)]), ('Moon', '2022-11-20T18:00', '2022-12-06T18:00', 30, [('2022-11-21T10:00', '2022-11-21T16:00', 1), ('2022-12-05T14:00', '2022-12-05T20:00', 1)], 301), ('Earth', '2022-12-06T18:00', '2022-12-11T17:19:50', 20, [('2022-12-11T12:00', '2022-12-11T17:19:50', 1)])]),
  '2026-069': dict(id=-1024, start='2026-04-02T02:00', end='2026-04-10T23:53', helio=False, nb=True, rel=[('Earth', '2026-04-02T02:00', '2026-04-06T04:00', 20, [('2026-04-02T02:00', '2026-04-03T08:00', 2)]), ('Moon', '2026-04-06T04:00', '2026-04-07T17:00', 10, [('2026-04-06T20:00', '2026-04-07T02:00', 1)], 301), ('Earth', '2026-04-07T17:00', '2026-04-10T23:53', 20, [('2026-04-10T18:00', '2026-04-10T23:53', 1)])]),
  '1997-061h': dict(id=-150, start='2004-12-25T02:05', end='2005-01-14T09:10', helio=False, rel=[('Saturn', '2004-12-25T02:05', '2005-01-14T09:10', 30, [])], abs=[('Titan', 606, 699, '2004-12-20', '2005-02-01')]),
}

def jd(s):
    import datetime as D; t = D.datetime.fromisoformat(s if 'T' in s else s + 'T00:00'); return (t - D.datetime(2000, 1, 1, 12)).total_seconds() / 86400 + 2451545
def hz(cmd, a, b, step, center):
    out = []; n = max(1, round((b - a) * 1440 / step)); mx = 40000
    for k0 in range(0, n, mx):
        k1 = min(n, k0 + mx); p, q = a + (b - a) * k0 / n, a + (b - a) * k1 / n
        Q = {'format': 'json', 'COMMAND': f"'{cmd}'", 'OBJ_DATA': "'NO'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': f"'500@{center}'", 'START_TIME': f"'JD {p:.7f}'", 'STOP_TIME': f"'JD {q:.7f}'", 'STEP_SIZE': f"'{k1 - k0}'", 'OUT_UNITS': "'KM-S'", 'REF_PLANE': "'ECLIPTIC'", 'VEC_TABLE': "'2'", 'TIME_TYPE': "'UT'", 'CSV_FORMAT': "'YES'"}
        for k in range(6):
            try:
                with urllib.request.urlopen(urllib.request.Request(API + '?' + urllib.parse.urlencode(Q), headers={'User-Agent': 'satellite-tracker-prefetch'}), timeout=90) as r: t = json.loads(r.read().decode('utf-8'))['result']
                break
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError): time.sleep(2 + 3 * k)
        else: raise SystemExit('Horizons 忙線,稍後再試')
        if '$$SOE' not in t: raise SystemExit(f'{cmd} {center} ' + t[-500:])
        rows = [l.split(',') for l in t[t.index('$$SOE') + 5:t.index('$$EOE')].strip().split('\n')]; R = [(float(r[0]), [float(x) for x in r[2:5]], [float(x) for x in r[5:8]]) for r in rows]
        for i, r in enumerate(R): R[i] = (p + (q - p) * i / (len(R) - 1), r[1], r[2])          # 用整齊的時刻(表上的 JD 只到小數 9 位)
        out += R if not out else R[1:]
    print(' ', cmd, center, round(a, 2), len(out), flush=True); return out
def knots(R, t0, tol):
    """貪婪挑點:相鄰節點間 Hermite 內插的誤差不超過 tol(位置)"""
    def err(i, j):
        a, b = R[i], R[j]; h = (b[0] - a[0]) * 86400; m = 0
        for k in range(i + 1, j, max(1, (j - i) // 12)):
            u = (R[k][0] - a[0]) * 86400 / h; u2 = u * u; u3 = u2 * u; e = 0
            for q in range(3): e += ((2 * u3 - 3 * u2 + 1) * a[1][q] + (u3 - 2 * u2 + u) * h * a[2][q] + (3 * u2 - 2 * u3) * b[1][q] + (u3 - u2) * h * b[2][q] - R[k][1][q]) ** 2
            m = max(m, e ** .5 / tol(R[k][1]))
        return m
    K = [0]; i = 0; n = len(R); g = 8
    while i < n - 1:
        j = min(n - 1, i + g)
        while j > i + 1 and err(i, j) > 1: j = i + max(1, (j - i) // 2)
        while j < n - 1 and j - i < 4000 and err(i, min(n - 1, j + max(1, (j - i) // 4))) <= 1: j = min(n - 1, j + max(1, (j - i) // 4))
        g = max(2, j - i); K.append(j); i = j
    out = []
    for k in K:
        t, p, v = R[k]; r = max(abs(x) for x in p); d = 0 if r > 1e7 else 1 if r > 1e6 else 2 if r > 1e4 else 3; out += [round((t - t0) * 86400, 1)] + [round(x, d) if d else round(x) for x in p] + [round(x * 1000, 0 if r > 1e6 else 2) for x in v]
    return [int(x) if x == int(x) else x for x in out], len(K)
def span(c, w):
    s = jd(c['start']); a, b = w[1], w[2]
    if a is None: return s, s + b
    if isinstance(b, (int, float)): return jd(a) - b, jd(a) + b
    return max(s, jd(a)), jd(b)
def fine(c, w, a, b):
    F = []
    for f in w[4]: F.append((jd(w[1]) - f[0], jd(w[1]) + f[0], f[1]) if len(f) == 2 else (jd(f[0]), jd(f[1]), f[2]))
    if w[1] is None: F.append((a, a + .7, 1))
    S = []; t = a
    for p, q, m in sorted(F): p = max(p, a); q = min(q, b); (p - t > 1e-6) and S.append((t, p, w[3])); S.append((p, q, m)); t = q
    if b - t > 1e-6: S.append((t, b, w[3]))
    return S
def join(L):
    o = []
    for r in L: o += r if not o else r[1:]
    return o
def seg(R, tol): t0 = R[0][0]; K, n = knots(R, t0, tol); return {'t0': round((t0 - 2440587.5) * 864e5), 't1': round((R[-1][0] - 2440587.5) * 864e5), 'K': K}, n

def lerp(T, K):
    """單調三次內插(對數距離)"""
    import numpy as np; from scipy.interpolate import PchipInterpolator; return np.exp(PchipInterpolator([k[0] for k in K], [math.log(k[1]) for k in K])(T))
def hover(c):
    """沒有公開相對星曆的龍宮:依 JAXA 公布的高度時程,沿「龍宮 → 地球」方向(實際的停留位置)推算"""
    import numpy as np; h = c['hover']; K = [(jd(a), b) for a, b in h['keys']]; G = hz(c['id'], K[0][0], K[-1][0], 720, 399); tg = np.array([g[0] for g in G]); D = -np.array([g[1] for g in G]); D /= np.linalg.norm(D, axis=1)[:, None]
    ts = set(np.arange(K[0][0], K[-1][0], 1 / 24)); [ts.update(np.arange(K[i][0], K[i + 1][0], max(5 / 86400, min(1 / 48, (K[i + 1][0] - K[i][0]) / 24)))) for i in range(len(K) - 1)]; ts = np.array(sorted(ts)); f = lambda t: np.stack([np.interp(t, tg, D[:, k]) for k in range(3)], 1) * lerp(np.clip(t, K[0][0], K[-1][0]), K)[:, None]; P = f(ts); e = 1 / 86400; V = (f(ts + e) - f(ts - e)) / 2; return [(t, list(p), list(v)) for t, p, v in zip(ts, P, V)]
def flypast(c):
    """近距離掠過:相對速度由兩者的 JPL 軌道算,最近距離用官方公布值"""
    import numpy as np; q = c['pass_']; t = jd(q['tc']); a = hz(c['id'], t, t + .01, 14.4, 10)[0]; b = hz(f"{q['des']};", t, t + .01, 14.4, 10)[0]; v = np.array(a[2]) - np.array(b[2]); n = np.cross(v, [0, 0, 1.]); n = n / np.linalg.norm(n) * q['miss']; print('   相對速度', round(np.linalg.norm(v), 2), 'km/s'); return [(t + d, list(n + v * d * 86400), list(v)) for d in np.linspace(-5, 5, 41)]
def back(c):
    """沒有早期星曆的任務:由 JPL 最早的狀態倒推回發射日(只算太陽重力,微調速度讓路徑剛好從地球出發),近地段用雙曲線接回停泊軌道。回傳(日心列, 相對地球列)"""
    import numpy as np; b = c['back']; MS, ME = 1.32712440018e11, 398600.44; t1 = jd(c['start']); tl = jd(b['launch']); te = tl + b['inj'] / 86400
    A = hz(c['id'], t1, t1 + 1, 1440, 10)[0]; E = hz(399, te, te + 1, 1440, 10)[0]; r1, v1 = np.array(A[1]), np.array(A[2]); rE, vE = np.array(E[1]), np.array(E[2])
    def prop(v, n=2400, keep=False):
        f = lambda y: np.concatenate([y[3:], -MS * y[:3] / np.linalg.norm(y[:3]) ** 3]); y = np.concatenate([r1, v]); h = (te - t1) * 86400 / n; o = [(t1, y.copy())]
        for i in range(n): k1 = f(y); k2 = f(y + h / 2 * k1); k3 = f(y + h / 2 * k2); k4 = f(y + h * k3); y = y + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4); keep and o.append((t1 + (i + 1) * h / 86400, y.copy()))
        return o if keep else y
    v = v1.copy()
    for _ in range(8):
        y = prop(v); d = y[:3] - rE
        if np.linalg.norm(d) < 1: break
        J = np.array([(prop(v + np.eye(3)[k] * 1e-3)[:3] - y[:3]) / 1e-3 for k in range(3)]).T; v = v - np.linalg.solve(J, d)
    O = prop(v, keep=True)[::-1]; vi = O[0][1][3:] - vE; V = np.linalg.norm(vi); print('   倒推:速度修正', round(np.linalg.norm(v - v1) * 1000, 1), 'm/s  C3', round(V * V, 2))
    th = math.radians(280.46061837 + 360.98564736629 * (tl - 2451545)) + math.radians(b['lon']); la = math.radians(b['lat']); e = math.radians(23.4393); q = np.array([math.cos(la) * math.cos(th), math.cos(la) * math.sin(th), math.sin(la)]); p = np.array([q[0], q[1] * math.cos(e) + q[2] * math.sin(e), -q[1] * math.sin(e) + q[2] * math.cos(e)])      # 發射台方向(黃道)
    N = np.cross(p, vi); N /= np.linalg.norm(N); pole = np.array([0, math.sin(e), math.cos(e)]); N = N if N @ pole > 0 else -N; a = -ME / V ** 2; ec = 1 - b['rp'] / a; ti = math.acos(-1 / ec); u = vi / V; w = np.cross(N, u); P = u * math.cos(ti) - w * math.sin(ti); W = np.cross(N, P); n = math.sqrt(ME / -a ** 3); print('   傾角', round(math.degrees(math.acos(N @ pole)), 2))
    R = []; tp = te - 45 / 86400
    for k in range(0, 5 * 1440 + 1, 2):
        t = te + k / 1440; M = n * (t - tp) * 86400; F = math.asinh(M / ec)
        for _ in range(40): F -= (ec * math.sinh(F) - F - M) / (ec * math.cosh(F) - 1)
        r = -a * (ec * math.cosh(F) - 1); x = -a * (ec - math.cosh(F)); yv = -a * math.sqrt(ec ** 2 - 1) * math.sinh(F); fd = n / (ec * math.cosh(F) - 1); R.append((t, list(P * x + W * yv), list(P * (a * math.sinh(F) * fd) + W * (-a * math.sqrt(ec ** 2 - 1) * math.cosh(F) * fd))))
    return [(t, list(y[:3]), list(y[3:])) for t, y in O[::20]] + [], R
if __name__ == '__main__':
    for tag in sys.argv[1:] or list(C):
        c = C[tag]; print(tag, flush=True); a, b = jd(c['start']), jd(c['end']); J = {'v': 2, 'src': 'JPL Horizons', 'rel': [], 'moons': [], 'extra': []}; near = lambda f, lo: (lambda p: max(lo, f * sum(x * x for x in p) ** .5))
        if c.get('back'): H0, G0 = back(c); g, n = seg(G0, near(3e-6, .3)); g.update(body='Earth', tc=round((G0[0][0] - 2440587.5) * 864e5)); J['rel'].append(g); print('   地球(推算)節點', n)
        if c.get('helio', True): R = join([hz(c['id'], a, min(b, a + 14), 20, 10)] + ([hz(c['id'], a + 14, b, c.get('hstep', 720), 10)] if b > a + 14 else [])); R = (H0[:-1] + R) if c.get('back') else R; s, n = seg(R, near(2e-6, 50)); J['helio'] = s; print('   日心節點', n)
        for w in c['rel']:
            p, q = span(c, w); num = B.get(w[0]) or w[5]; R = join([hz(c['id'], x, y, m, num) for x, y, m in fine(c, w, p, q)]); s, n = seg(R, near(5e-5 if q - p > 400 else 3e-6, .02 if num > 1000 else .3)); D = [sum(x * x for x in r[1]) ** .5 for r in R]; k = D.index(min(D)); s.update(body=w[0], **({'nb': 1} if c.get('nb') else {}), tc=round((R[k][0] - 2440587.5) * 864e5)); J['rel'].append(s); print('  ', w[0], '節點', n, '最近', round(D[k], 1), 'km', time.strftime('%Y-%m-%d %H:%M', time.gmtime(s['tc'] / 1000)))
        for m in c.get('moons', []):
            p, q = (a, b) if m[2] is None else (jd(m[2]) - m[3], jd(m[2]) + m[3]); R = join([hz(c['id'], p, max(p, jd(m[2]) - .12), 10, B[m[0]]), hz(c['id'], jd(m[2]) - .12, jd(m[2]) + .12, m[4], B[m[0]]), hz(c['id'], jd(m[2]) + .12, q, 10, B[m[0]])]) if m[2] else join([hz(c['id'], p, q - .2, 15, B[m[0]]), hz(c['id'], q - .2, q, m[4], B[m[0]])]); s, n = seg(R, near(3e-6, .05)); D = [sum(x * x for x in r[1]) ** .5 for r in R]; k = D.index(min(D)); s.update(body=m[0], parent=m[1], tc=round((R[k][0] - 2440587.5) * 864e5)); J['moons'].append(s); print('  ', m[0], '節點', n, '最近', round(D[k], 1), 'km', time.strftime('%Y-%m-%d %H:%M:%S', time.gmtime(s['tc'] / 1000)))
        for g, nm in ((hover, 'hover'), (flypast, 'pass_')):
            if c.get(nm): R = g(c); s, n = seg(R, near(3e-6, .002)); s.update(body=c[nm]['body'], tc=round(((jd(c[nm]['tc']) if 'tc' in c[nm] else R[0][0]) - 2440587.5) * 864e5)); J['extra'].append(s); print('  ', c[nm]['body'], '(推算)節點', n)
        for k, num, ce, a1, b1 in c.get('abs', []): s, n = seg(hz(num, jd(a1), jd(b1), 60, ce), near(2e-8, .05)); s.update(body=k); J.setdefault('abs', []).append(s); print('  ', k, '對母行星節點', n)   # 衛星本身相對母行星的位置
        for k, num, a1, b1 in c.get('xh', []): s, n = seg(hz(num, jd(a1), jd(b1), 60, 10), near(2e-8, 1)); s.update(body=k); J.setdefault('xh', []).append(s)
        for x in c.get('extra', []):
            p, q = jd(x[2]), jd(x[3]); R = join([hz(c['id'], u, v, m, x[1]) for u, v, m in x[4]]) if len(x) > 4 else hz(c['id'], p, q, 30, x[1]); s, n = seg(R, near(3e-6, .003)); D = [sum(y * y for y in r[1]) ** .5 for r in R]; k = D.index(min(D)); s.update(body=x[0], tc=round((R[k][0] - 2440587.5) * 864e5)); J['extra'].append(s); print('  ', x[0], '節點', n, '最近', round(D[k], 3), 'km')
        os.makedirs(OUT, exist_ok=True); f = os.path.join(OUT, tag + '.json'); json.dump(J, open(f, 'w'), separators=(',', ':')); print('  寫入', os.path.getsize(f) // 1024, 'KB', flush=True)
