#!/usr/bin/env python3
"""航程導覽的星曆(第 2 版),寫到 data/voyage/<launch_tag>.json。來源:JPL Horizons,時間一律 UTC,黃道 J2000。
每一串是「不等距節點」:[距 t0 的秒數, x, y, z(公里), vx, vy, vz(公尺/秒)],前端用三次 Hermite 內插;節點由誤差上限自動挑選,所以繞行星十幾年也裝得下。
  helio:日心,全程;rel:相對行星 / 小天體的時段(飛掠或環繞);moons:相對衛星;extra:網站沒有的小天體(網站位置 = 探測器 − 相對位置)。
用法:python scripts/solar/build_voyage2.py 1997-061 [...]"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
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
      extra=[('Ryugu', '20162173', '2018-06-10', '2019-11-25', [(2458279.5, 2458535.5, 60), (2458535.5, 2458536.5, 5), (2458536.5, 2458812.5, 60)]), ('Torifune', '20098943', '2026-06-27', '2026-07-13', [(2461218.5, 2461226.4, 30), (2461226.4, 2461227.4, 1), (2461227.4, 2461234.5, 30)])]),
  '1997-061h': dict(id=-150, start='2004-12-25T02:05', end='2005-01-14T09:10', helio=False, rel=[('Saturn', '2004-12-25T02:05', '2005-01-14T09:10', 30, [])], moons=[('Titan', 'Saturn', None, 0, 1)]),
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

if __name__ == '__main__':
    for tag in sys.argv[1:] or list(C):
        c = C[tag]; print(tag, flush=True); a, b = jd(c['start']), jd(c['end']); J = {'v': 2, 'src': 'JPL Horizons', 'rel': [], 'moons': [], 'extra': []}; near = lambda f, lo: (lambda p: max(lo, f * sum(x * x for x in p) ** .5))
        if c.get('helio', True): R = join([hz(c['id'], a, min(b, a + 14), 20, 10)] + ([hz(c['id'], a + 14, b, c.get('hstep', 720), 10)] if b > a + 14 else [])); s, n = seg(R, near(2e-6, 50)); J['helio'] = s; print('   日心節點', n)
        for w in c['rel']:
            p, q = span(c, w); num = B.get(w[0]) or w[5]; R = join([hz(c['id'], x, y, m, num) for x, y, m in fine(c, w, p, q)]); s, n = seg(R, near(5e-5 if q - p > 400 else 3e-6, .02 if num > 1000 else .3)); D = [sum(x * x for x in r[1]) ** .5 for r in R]; k = D.index(min(D)); s.update(body=w[0], tc=round((R[k][0] - 2440587.5) * 864e5)); J['rel'].append(s); print('  ', w[0], '節點', n, '最近', round(D[k], 1), 'km', time.strftime('%Y-%m-%d %H:%M', time.gmtime(s['tc'] / 1000)))
        for m in c.get('moons', []):
            p, q = (a, b) if m[2] is None else (jd(m[2]) - m[3], jd(m[2]) + m[3]); R = join([hz(c['id'], p, max(p, jd(m[2]) - .12), 10, B[m[0]]), hz(c['id'], jd(m[2]) - .12, jd(m[2]) + .12, m[4], B[m[0]]), hz(c['id'], jd(m[2]) + .12, q, 10, B[m[0]])]) if m[2] else join([hz(c['id'], p, q - .2, 15, B[m[0]]), hz(c['id'], q - .2, q, m[4], B[m[0]])]); s, n = seg(R, near(3e-6, .05)); D = [sum(x * x for x in r[1]) ** .5 for r in R]; k = D.index(min(D)); s.update(body=m[0], parent=m[1], tc=round((R[k][0] - 2440587.5) * 864e5)); J['moons'].append(s); print('  ', m[0], '節點', n, '最近', round(D[k], 1), 'km', time.strftime('%Y-%m-%d %H:%M:%S', time.gmtime(s['tc'] / 1000)))
        for x in c.get('extra', []):
            p, q = jd(x[2]), jd(x[3]); R = join([hz(c['id'], u, v, m, x[1]) for u, v, m in x[4]]) if len(x) > 4 else hz(c['id'], p, q, 30, x[1]); s, n = seg(R, near(3e-6, .003)); D = [sum(y * y for y in r[1]) ** .5 for r in R]; k = D.index(min(D)); s.update(body=x[0], tc=round((R[k][0] - 2440587.5) * 864e5)); J['extra'].append(s); print('  ', x[0], '節點', n, '最近', round(D[k], 3), 'km')
        os.makedirs(OUT, exist_ok=True); f = os.path.join(OUT, tag + '.json'); json.dump(J, open(f, 'w'), separators=(',', ':')); print('  寫入', os.path.getsize(f) // 1024, 'KB', flush=True)
