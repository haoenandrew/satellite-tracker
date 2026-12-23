"""阿波羅 8、10–17 號的航程(公開的 JPL 星曆只有第三節火箭,沒有太空船,所以自己積分)。
輸入都是 NASA SP-4029《Apollo by the Numbers》的實際值(阿波羅 13 號入射緯度掃描檔印成 -3.8635,由傾角 31.817 度反推應為 -8.8635):入射(TLI)與返回進場(EI)的完整狀態(高度、速度、經緯度、航跡角、方位角)、各次點火與著陸時刻、著陸點。
做法:地球 + 月球 + 太陽重力積分;入射後微調速度,命中實際抵月時刻的近月點;由進場狀態往回積分,命中實際離月時刻的環月軌道。
月球附近:環月軌道 = 通過著陸點的圓軌道,軌道面固定在太空中(方位由 PDI 點推得),角度依各次點火時刻分段內插;下降 / 上升高度依公布的階段內插。全部標「推算」。
輸出 data/voyage/<標籤>.json(v2 格式;rows = 動力下降與上升的 [秒, 緯度, 經度, 高度公尺])。
用法:python scripts/journey/build_apollo.py [標籤…]
"""
import json, math, os, sys
import numpy as np, astronomy as A
from scipy.integrate import solve_ivp
from scipy.interpolate import CubicSpline
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); sys.path.insert(0, os.path.join(ROOT, 'scripts', 'solar'))
from build_voyage2 import knots
ME, MM, MS, AU, RE, RM = 398600.44, 4902.80, 1.32712440018e11, 149597870.7, 6371.0, 1737.4
NMI, FT = 1.852, .0003048; D = math.radians; EPS = D(23.4392911)
def ecl(v): return np.array([v[0], v[1] * math.cos(EPS) + v[2] * math.sin(EPS), -v[1] * math.sin(EPS) + v[2] * math.cos(EPS)])
def jd(s): from datetime import datetime; return (datetime.fromisoformat(s) - datetime(1970, 1, 1)).total_seconds() / 86400 + 2440587.5
def at(j): return A.Time(j - 2451545.0)
def moon(j): v = A.GeoMoon(at(j)); return ecl([v.x, v.y, v.z]) * AU
def sun(j): v = A.GeoVector(A.Body.Sun, at(j), False); return ecl([v.x, v.y, v.z]) * AU
def earthM(j):
    """地球固定 → 黃道(和網站一樣:視恆星時 + 黃赤交角)"""
    th = D(A.SiderealTime(at(j)) * 15); c, s = math.cos(th), math.sin(th); return np.stack([ecl([c, s, 0]), ecl([-s, c, 0]), ecl([0, 0, 1])], 1)
def moonM(j):
    ax = A.RotationAxis(A.Body.Moon, at(j)); al, W = D(ax.ra * 15), D(ax.spin); z = np.array([ax.north.x, ax.north.y, ax.north.z]); N = np.array([-math.sin(al), math.cos(al), 0]); x = math.cos(W) * N + math.sin(W) * np.cross(z, N); return np.stack([ecl(x), ecl(np.cross(z, x)), ecl(z)], 1)
def ll(la, lo): return np.array([math.cos(D(la)) * math.cos(D(lo)), math.cos(D(la)) * math.sin(D(lo)), math.sin(D(la))])
def state(M, la, lo, r, v, fpa, hd):
    """緯度、經度、半徑、慣性速度、航跡角、方位角 → 慣性狀態"""
    u = M @ ll(la, lo); n = M[:, 2]; e = np.cross(n, u); e /= np.linalg.norm(e); no = np.cross(u, e); h = no * math.cos(D(hd)) + e * math.sin(D(hd)); return np.concatenate([u * r, v * (u * math.sin(D(fpa)) + h * math.cos(D(fpa)))])
# 入射 [高度 nmi, 速度 ft/s, 地心緯度, 經度, 航跡角, 方位角];進場 [速度, 緯度, 經度, 航跡角, 方位角];時刻為 GET(時:分:秒)
C = {
  '1968-118': dict(sp=('147:00:42', 8.10, -165.00, '146:54:47.8', '146:55:38.9'), k='a8', t0='1968-12-21T12:51:00', tli=['2:56:05.51', 187.221, 35505.41, 21.346, -143.9242, 7.897, 67.494], loi='69:10:20', tei='89:20:58', ei=['146:46:12.8', 36221.1, 20.83, -179.89, -6.50, 121.57], site=(2.63, 34.03, float(os.environ.get('A8H', 282)))),
  '1969-043': dict(sp=('192:03:23', -15.07, -164.65, '191:57:18', '191:58:05'), k='a10', t0='1969-05-18T16:49:00', tli=['2:39:20.58', 179.920, 35562.96, -13.5435, 159.9201, 7.379, 61.065], loi='75:58:52', tei='137:37:51', ei=['191:48:54.5', 36314, -23.60, 174.39, -6.54, 71.89], site=(.7333, 23.65, 269), low='100:41:43', prof=[['98:11:57', 111], ['99:46:01', 111], ['100:41:43', 14.4], ['101:55:00', 300], ['102:50:00', 23], ['104:30:00', 60], ['106:22:02', 111]]),
  '1969-059': dict(sp=('195:18:35', 13.30, -169.15, '195:12:06.9', '195:12:57'), k='a11', t0='1969-07-16T13:32:00', tli=['2:50:13.03', 180.581, 35545.6, 9.9204, -164.8373, 7.367, 60.073], loi='75:52:49', tei='135:24:58', ei=['195:03:05.7', 36194.4, -3.19, 171.96, -6.48, 50.18], site=(.67408, 23.47297, 269), doi='101:36:14', pdi='102:33:05', td='102:45:39.9', p64=-248, man=-147, up='124:22:00.79', ins=435, dock='128:03:00'),
  '1969-099': dict(sp=('244:36:25', -15.78, -165.15, '244:30:39.7', '244:31:30.2'), k='a12', t0='1969-11-14T16:22:00', tli=['2:53:13.94', 199.023, 35389.8, 16.0791, -154.2798, 8.584, 63.902], loi='83:28:19', tei='172:28:22', ei=['244:22:19.09', 36116.6, -13.80, 173.52, -6.48, 98.16], site=(-3.01239, -23.42157, 284), doi='109:23:39.9', pdi='110:20:38.1', td='110:32:36.2', p64=-205, man=-120, up='142:03:47.78', ins=432, dock='145:36:20'),
  '1970-029': dict(sp=('142:54:41', -21.63, -165.37, '142:48:10', '142:49:00'), k='a13', t0='1970-04-11T19:13:00', tli=['2:41:47.15', 182.445, 35538.4, -8.8635, 167.2074, 7.635, 59.318], fly=['77:20:57', 254, 3.02, -179.29], pc2='79:29:51', ei=['142:40:45.7', 36210.6, -28.23, 173.44, -6.269, 77.21]),
  '1971-008': dict(sp=('216:01:58.1', -27.02, -172.67, '215:56:08', '215:56:58'), k='a14', t0='1971-01-31T21:03:02', tli=['2:34:33.24', 179.544, 35511.6, -19.4388, 141.7312, 7.480, 65.583], loi='81:59:46', tei='148:37:17', ei=['215:47:45.3', 36170.2, -36.36, 165.80, -6.37, 70.84], site=(-3.64530, -17.47136, 284), doi='107:05:00', pdi='108:02:26.5', td='108:15:09.3', p64=-239, man=-130, up='141:45:40', ins=432, dock='143:32:50.5'),
  '1971-063': dict(sp=('295:11:53', 26.13, -158.13, '295:06:46', '295:07:34'), k='a15', t0='1971-07-26T13:34:00', tli=['2:56:03.61', 173.679, 35579.1, 24.8341, -142.1295, 7.430, 73.173], loi='78:35:06', tei='223:49:56', ei=['294:58:54.7', 36096.4, 14.23, -175.02, -6.51, 52.06], site=(26.13222, 3.63386, 270), doi='103:33:00', pdi='104:30:09.4', td='104:42:29.3', p64=-177, man=-90, up='171:37:23.2', ins=431, dock='173:36:25.5'),
  '1972-031': dict(sp=('265:51:05', -.70, -156.22, '265:45:26', '265:46:16'), k='a16', t0='1972-04-16T17:54:00', tli=['2:39:28.42', 171.243, 35566.1, -11.9117, 162.4820, 7.461, 59.524], loi='74:31:35', tei='200:22:54', ei=['265:37:31', 36196.1, -19.87, -162.13, -6.55, 21.08], site=(-8.97301, 15.50019, 270), doi='103:20:00', pdi='104:17:25', td='104:29:35', p64=-163, man=-85, up='175:31:47.9', ins=428, dock='177:41:18'),
  '1972-096': dict(sp=('301:51:59', -17.88, -166.11, '301:46:22', '301:47:13'), k='a17', t0='1972-12-07T05:33:00', tli=['3:18:37.64', 169.401, 35555.3, 4.6824, -53.1190, 7.379, 118.110], loi='86:17:39', tei='234:03:21', ei=['301:38:38', 36090.3, .71, -173.34, -6.49, 156.53], site=(20.19080, 30.77168, 270), doi='109:22:42', pdi='110:09:53', td='110:21:58', p64=-163, man=-85, up='185:21:37', ins=441, dock='187:37:15'),
}
def get(c, s): h, m, x = s.split(':'); return jd(c['t0']) + (float(h) * 3600 + float(m) * 60 + float(x)) / 86400
E_MM = [MM]   # 求解時月球重力由 0 漸增到實際值
class Eph:
    def __init__(s, a, b): t = np.arange(a - .3, b + .3, 1 / 48); s.r = t[0]; s.m = CubicSpline(t - s.r, np.array([moon(x) for x in t])); s.s = CubicSpline(t - s.r, np.array([sun(x) for x in t]))
    def f(s, j0):
        def g(t, y):
            q = j0 - s.r + t / 86400; r = y[:3]; m = s.m(q); u = s.s(q); d = r - m; e = r - u; a = -ME * r / np.linalg.norm(r) ** 3 - E_MM[0] * (d / np.linalg.norm(d) ** 3 + m / np.linalg.norm(m) ** 3) - MS * (e / np.linalg.norm(e) ** 3 + u / np.linalg.norm(u) ** 3); return np.concatenate([y[3:], a])
        return g
    def go(s, y, a, b, dense=False): return solve_ivp(s.f(a), (0, (b - a) * 86400), y, method='DOP853', rtol=1e-9 if dense else 1e-8, atol=1e-6 if dense else 1e-5, dense_output=dense)
    def rel(s, y, j): q = j - s.r; return y - np.concatenate([s.m(q), s.m(q, 1) / 86400])
def newton(fn, x, steps, lim=25, tol=1e-3):
    r = fn(x); n = len(x)
    for it in range(lim):
        J = np.array([(fn(x + np.eye(n)[k] * steps[k]) - r) / steps[k] for k in range(n)]).T; dx = -np.linalg.solve(J, r); s = 1.0
        for _ in range(10):
            rr = fn(x + dx * s)
            if np.linalg.norm(rr) < np.linalg.norm(r): break
            s /= 2
        x, r = x + dx * s, rr
        if np.linalg.norm(r) < tol: break
    return x, np.linalg.norm(r)
def aim(E, y, a, b, res, free=None):
    """微調 y 的速度,命中 res(終點相對月球的狀態, 額外參數) = 0。先當月球沒有重力,再逐步加到實際值;free = 額外參數(環月角度)的初值,最後一步才放開"""
    end = lambda v: E.rel(E.go(y + np.concatenate([[0, 0, 0], v]), a, b).y[:, -1], b); x = np.zeros(3); st = [1e-5] * 3; fx = [] if free is None else [free]
    for lam in (0, .3, .6, .85, 1): E_MM[0] = MM * lam; x, er = newton(lambda v: res(end(v), fx)[:3], x, st)
    if free is not None: x, er = newton(lambda v: res(end(v[:3]), v[3:]), np.concatenate([x, fx]), st + [1e-4])
    return x, er
def prof(K, t):
    """單調平滑內插"""
    if t <= K[0][0]: return K[0][1]
    for a, b in zip(K, K[1:]):
        if t <= b[0]: u = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u)
    return K[-1][1]
def seg(body, R, tol, **x): t0 = R[0][0]; K, n = knots(R, t0, tol); return dict(body=body, nb=1, t0=round((t0 - 2440587.5) * 864e5), t1=round((R[-1][0] - 2440587.5) * 864e5), K=K, **x), n
def rows(f, a, b, dt):
    n = max(2, int(math.ceil((b - a) * 86400 / dt))); o = []
    for i in range(n + 1): t = a + (b - a) * i / n; p = f(t); e = .5 / 86400; v = (f(t + e) - f(t - e)); o.append((t, list(p), list(v)))
    return o
def tail(rows, m1, v):
    """掛在主降落傘下的最後一段:以 v 公尺/秒等速下降、只隨風飄一點點;之前的路徑平順接上"""
    F = rows[-1]; T0 = rows[0][0]; sm = lambda x: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, x))); i0 = min(range(len(rows)), key=lambda i: abs(rows[i][0] - m1)); off = [(rows[i0][k] - F[k]) for k in (1, 2)]; up = v * -m1 + 400 - rows[i0][3]; out = []
    for t, la, lo, h in rows:      # 開主傘時比等速線高 400 公尺,18 秒內減到等速
        if t >= m1: h = v * -t + 400 * (1 - min(1, (t - m1) / 18)) ** 3; la = F[1] + (la - F[1]) * .12; lo = F[2] + (lo - F[2]) * .12
        else: w = sm((t - T0) / (m1 - T0)) * .88; la -= off[0] * w; lo -= off[1] * w; h += up * sm((t - m1 + 150) / 150)
        out.append([t, round(la, 6), round(lo, 6), round(max(0, h), 1)])
    return out
def main(tag):
    c = C[tag]; print(tag, c['k']); g = lambda s: get(c, s); tl, te = g(c['tli'][0]), g(c['ei'][0]); E = Eph(tl, te); T = c['tli'][1:]; r = 6378.137 * (1 - .00335281 * math.sin(D(T[2])) ** 2) + T[0] * NMI; y0 = state(earthM(tl), T[2], T[3], r, T[1] * FT, T[4], T[5])
    e = c['ei']; q0 = state(earthM(te), e[2], e[3], 6378.137 * (1 - .00335281 * math.sin(D(e[2])) ** 2) + 121.92, e[1] * FT, e[4], e[5]); near = lambda f, lo: (lambda p: max(lo, f * sum(x * x for x in p) ** .5)); J = {'v': 2, 'src': '推算:NASA SP-4029 狀態 + 三體積分', 'rel': [], 'moons': [], 'extra': [], 'ev': {}}
    if 'fly' in c:
        tf = g(c['fly'][0]); tgt = moonM(tf) @ ll(c['fly'][2], c['fly'][3]) * (RM + c['fly'][1]); x, er = aim(E, y0, tl, tf, lambda s, _: s[:3] - tgt); y1 = y0 + np.concatenate([[0, 0, 0], x]); S1 = E.go(y1, tl, tf, True); print('  出發修正 %.1f m/s 誤差 %.3f km' % (np.linalg.norm(x) * 1000, er)); s1 = S1.y[:, -1]; rl = E.rel(s1, tf); print('  近月點徑向速度 %.3f km/s' % (rl[:3] @ rl[3:] / np.linalg.norm(rl[:3])))
        tp = g(c['pc2']); S2 = E.go(s1, tf, tp, True); s2 = S2.y[:, -1]; x, rr = newton(lambda v: E.go(s2 + np.concatenate([[0, 0, 0], v]), tp, te).y[:3, -1] - q0[:3], np.zeros(3), [1e-5] * 3, 40, .01)
        S3 = E.go(s2 + np.concatenate([[0, 0, 0], x]), tp, te, True); print('  PC+2 %.1f m/s(實際 262.3)誤差 %.2f km' % (np.linalg.norm(x) * 1000, rr)); vE = S3.y[3:, -1]; print('  進場速度 %.2f km/s(實際 %.2f)' % (np.linalg.norm(vE), e[1] * FT))
        def pos(t): return S1.sol((t - tl) * 86400)[:3] if t < tf else S2.sol((t - tf) * 86400)[:3] if t < tp else S3.sol((t - tp) * 86400)[:3]
        a, b = tf - .55, tf + .55
        L = [('Earth', tl, a, 60, pos), ('Moon', a, b, 60, lambda t: pos(t) - E.m(t - E.r)), ('Earth', b, te, 60, pos)]; J['ev'] = {k: round((g(v) - 2440587.5) * 864e5) for k, v in dict(fly=c['fly'][0], pc2=c['pc2']).items()}
    else:
        la, lo, hd = c['site']; s = ll(la, lo); n = np.array([0, 0, 1.]); ea = np.cross(n, s); ea /= np.linalg.norm(ea); no = np.cross(s, ea); fw = no * math.cos(D(hd)) + ea * math.sin(D(hd)); tA = g(c.get('pdi') or c.get('low') or c['loi']); tB = g(c['up']) + c['ins'] / 86400 if 'up' in c else tA; MA, MB = moonM(tA), moonM(tB); orb = lambda t, th, h: (MA if t < (tA + tB) / 2 or tA == tB else MB) @ (s * math.cos(th) + fw * math.sin(th)) * (RM + h)   # 軌道面固定在太空中:下降前以 PDI 那一刻、起飛後以入軌那一刻的月面方位為準
        H0 = 111.; tL, tT = g(c['loi']), g(c['tei'])
        fit = lambda t: (lambda q, x: np.concatenate([q[:3] - orb(t, x[0], 125. if t == tL else H0), [q[:3] @ q[3:] / 100]]))
        def solve(y, a, b, nm):   # 幾個起始角度都試,取「順著環月方向」而且修正量最小的解
            best = None
            for ph in (2.2, 2.6, 3.0, 3.4, 3.8, 4.2):
                try: x, er = aim(E, y, a, b, fit(b), ph)
                except Exception: E_MM[0] = MM; continue
                q = E.rel(E.go(y + np.concatenate([[0, 0, 0], x[:3]]), a, b).y[:, -1], b); tg = orb(b, x[3] + 1e-3, H0) - orb(b, x[3], H0); c2 = tg @ q[3:] / np.linalg.norm(tg) / np.linalg.norm(q[3:])
                if '-v' in sys.argv: print('     ', nm, ph, '→', round(x[3], 3), '修正', round(np.linalg.norm(x[:3]) * 1000, 1), '誤差', round(er, 3), '與軌道夾角', round(math.degrees(math.acos(max(-1, min(1, c2)))), 1))
                if er < 3 and c2 > .5 and (best is None or np.linalg.norm(x[:3]) < np.linalg.norm(best[0][:3])): best = (x, er)
            return best
        (x, er), (z, e2) = solve(y0, tl, tL, '去程'), solve(q0, te, tT, '返程'); print('  出發修正 %.1f m/s 誤差 %.3f km  返程修正 %.1f m/s 誤差 %.3f km' % (np.linalg.norm(x[:3]) * 1000, er, np.linalg.norm(z[:3]) * 1000, e2)); tb = .02
        S1 = E.go(y0 + np.concatenate([[0, 0, 0], x[:3]]), tl, tL + tb, True); S3 = E.go(q0 + np.concatenate([[0, 0, 0], z[:3]]), te, tT - tb, True); pin = lambda t: S1.sol((t - tl) * 86400)[:3] - E.m(t - E.r); pout = lambda t: S3.sol((t - te) * 86400)[:3] - E.m(t - E.r)
        w0 = math.sqrt(MM / (RM + H0) ** 3) * 86400
        per = 2 * math.pi / w0; A0 = []   # 角度的定位點:[時刻, 角度](每次通過著陸點 = 2π 的倍數)
        def link(a, tha, b, thb): k = round((w0 * (b - a) - (thb - tha)) / (2 * math.pi)); return thb + 2 * math.pi * k
        P = [(tL, x[3])]
        if 'td' in c:
            tp, td, tu = g(c['pdi']), g(c['td']), g(c['up']); T0 = (tp - td) * 86400; V = [[T0, 15.0, 1.69], [T0 * .83, 13.8, 1.42], [T0 * .66, 11.6, 1.05], [T0 * .5, 8.9, .70], [(T0 * .5 + c['p64']) / 2, 5.6, .40], [c['p64'], 2.25, .155], [(c['p64'] + c['man']) / 2, .85, .075], [c['man'], .16, .021], [c['man'] * .55, .055, .011], [c['man'] * .2, .012, .0012], [-4, .0022, .0002], [0, 0, 0]]
            from scipy.interpolate import PchipInterpolator as PC; hf, vf = PC([v[0] for v in V], [v[1] for v in V]), PC([v[0] for v in V], [v[2] for v in V]); N = 400; ts = np.linspace(T0, 0, N + 1) if False else -abs(T0) * (np.linspace(1, 0, N + 1) ** 1.6); dist = [0]
            for i in range(N, 0, -1): m = (ts[i] + ts[i - 1]) / 2; dh = (hf(ts[i]) - hf(ts[i - 1])) / (ts[i] - ts[i - 1]); dist.append(dist[-1] + math.sqrt(max(0, vf(m) ** 2 - dh ** 2)) * (ts[i] - ts[i - 1]) * RM / (RM + hf(m)))
            dist = dist[::-1]; print('  下降航程 %.0f km' % dist[0]); inv = lambda u: (math.degrees(math.asin(u[2])), math.degrees(math.atan2(u[1], u[0]))); TR = []
            for t, d in zip(ts, dist): u = inv(s * math.cos(-d / RM) + fw * math.sin(-d / RM)); TR.append([round(float(t), 2), round(u[0], 6), round(u[1], 6), round(float(hf(t)) * 1000, 2)])
            TR[-1][3] = 0; U = [[0, 0, 0], [10, .09, .018], [16, .24, .035], [40, 1.35, .12], [90, 4.6, .30], [160, 9.2, .56], [250, 13.6, .93], [350, 16.8, 1.35], [c['ins'], 18.3, 1.69]]; hu, vu = PC([v[0] for v in U], [v[1] for v in U]), PC([v[0] for v in U], [v[2] for v in U]); du, UP = 0, []
            for i in range(N + 1):
                t = c['ins'] * i / N; m = t - c['ins'] / N / 2
                if i: dh = hu(t) - hu(t - c['ins'] / N); st = c['ins'] / N; du += math.sqrt(max(0, vu(m) ** 2 - (dh / st) ** 2)) * st * RM / (RM + hu(m))
                u = inv(s * math.cos(du / RM) + fw * math.sin(du / RM)); UP.append([round(t, 2), round(u[0], 6), round(u[1], 6), round(float(hu(t)) * 1000, 2)])
            J['rows'] = dict(td=iso(td), up=iso(tu), desc=TR, asc=UP)
            ti = tu + c['ins'] / 86400; tk = g(c['dock']); P += [(tp, -dist[0] / RM)]; P[-1] = (tp, link(P[0][0], P[0][1], *P[-1])); P += [(tp + 1e-4, P[-1][1])]; P2 = [(ti, du / RM)]; P2 += [(tT, link(ti, P2[0][1], tT, z[3]))]
            HH = [[g(c['doi']), H0], [tp, 15.0]]; H2 = [[ti, 18.3], [ti + .035, 84], [ti + .07, 84], [tk, H0]]
        else:
            P += [(tT, link(tL, x[3], tT, z[3]))]
            if 'low' in c: a = (g(c['low']), 0.); a = (a[0], link(tL, x[3], *a)); P = [P[0], a, (tT, link(a[0], a[1], tT, z[3]))]
            P2 = None; HH = [[g(a), b] for a, b in c.get('prof', [])] or [[tL, H0]]
        for Z in (P, P2 or []):
            for a, b in zip(Z, Z[1:]):
                if b[0] - a[0] > .02: print('   環月 %.1f 圈,每圈 %.1f 分(圓軌道 %.1f)' % ((b[1] - a[1]) / 2 / math.pi, (b[0] - a[0]) * 1440 / ((b[1] - a[1]) / 2 / math.pi), per * 1440))
        ang = lambda Z, t: np.interp(t, [p[0] for p in Z], [p[1] for p in Z])
        def thr(Z, t):   # 角度:定位點之間等速,轉折處平滑(±20 分)
            return float(ang(Z, t))
        def lun(t):
            if P2 is not None and t > (tp + tu) / 2: th, h = thr(P2, t), prof(H2, t)
            else: th, h = thr(P, t), prof(HH, t)
            q = orb(t, th, h); w = 1.
            if t < tL + tb: u = min(1, max(0, (t - tL) / tb)); h2 = prof([[tL, 125.], [tL + tb, h]], t); q = orb(t, th, h2); w = u * u * u * (10 - 15 * u + 6 * u * u); return pin(t) * (1 - w) + q * w if w < 1 else q
            if t > tT - tb: u = min(1, max(0, (t - tT + tb) / tb)); w = u * u * u * (10 - 15 * u + 6 * u * u); return q * (1 - w) + pout(t) * w
            return q
        a, b = tL - .5, tT + .5; mid = lambda t: pin(t) if t < tL else pout(t) if t > tT else lun(t)
        if 'low' in c:   # 低空掠過:前後各幾分鐘的月面座標(畫面用真實地面)
            tw = g(c['low']); W = []
            for x in np.linspace(-300, 160, 116): t = tw + x / 86400; q = lun(t); u = moonM(t).T @ q; r2 = np.linalg.norm(u); u /= r2; W.append([round(float(x - 160), 2), round(math.degrees(math.asin(u[2])), 6), round(math.degrees(math.atan2(u[1], u[0])), 6), round((r2 - RM) * 1000, 1)])
            J['rows'] = dict(td=iso(tw + 160 / 86400), desc=W)
        J['ev'] = {k: round((g(c[k]) - 2440587.5) * 864e5) for k in ('loi', 'tei', 'doi', 'pdi', 'td', 'up', 'dock', 'low') if k in c}
        L = [('Earth', tl, a, 60, lambda t: S1.sol((t - tl) * 86400)[:3])]
        L += [('Moon', a, tp + 2e-4, 20, mid), ('Moon', ti - 1e-4, b, 20, mid)] if 'td' in c else [('Moon', a, b, 20, mid)]
        L += [('Earth', b, te, 60, lambda t: S3.sol((t - te) * 86400)[:3])]
    J['ev'].update(tli=round((tl - 2440587.5) * 864e5), ei=round((te - 2440587.5) * 864e5), t0=round((jd(c['t0']) - 2440587.5) * 864e5))
    # 重返大氣:沿進場點到濺落點的大圓;速度曲線依阿波羅的典型進場(先減速、略為回升、再直落),航程對齊實際落點
    from scipy.interpolate import PchipInterpolator as PC; ts, la2, lo2, dr, mn = c['sp']; tz = g(ts); Tz = (te - tz) * 86400; d1, m1 = (g(dr) - tz) * 86400, (g(mn) - tz) * 86400; a0, b0 = ll(e[2], e[3]), ll(la2, lo2); an = math.acos(a0 @ b0); kk = (-d1 + Tz) / -(836 - 295) if False else (Tz - d1) / (-836 + 295.)
    X = [[Tz + 0 * kk, 121.92, 11.0], [Tz + 45 * kk, 76, 11.05], [Tz + 75 * kk, 60, 10.6], [Tz + 100 * kk, 56.5, 9.3], [Tz + 130 * kk, 58, 7.9], [Tz + 190 * kk, 62, 6.9], [Tz + 250 * kk, 59, 6.1], [Tz + 320 * kk, 49, 4.2], [Tz + 380 * kk, 37, 1.9], [Tz + 430 * kk, 24, .75], [Tz + 490 * kk, 12.5, .24], [d1, 7.2, .13], [m1, 3.2, .075], [m1 + 25, 2.4, .012], [0, 0, .0088]]
    hf2, vf2 = PC([x[0] for x in X], [x[1] for x in X]), PC([x[0] for x in X], [x[2] for x in X]); N = 420; tt = np.linspace(Tz, 0, N + 1); ds = [0.]
    for i in range(1, N + 1): m = (tt[i] + tt[i - 1]) / 2; st = tt[i] - tt[i - 1]; dh = (hf2(tt[i]) - hf2(tt[i - 1])) / st; ds.append(ds[-1] + math.sqrt(max(0, vf2(m) ** 2 - dh ** 2)) * st * RE / (RE + hf2(m)))
    print('  重返航程 %.0f km(公布的落點距離 %.0f)' % (ds[-1], an * RE)); J.setdefault('rows', {}); J['rows']['splash'] = iso(tz); J['rows']['drogue'] = round(d1, 1); J['rows']['mains'] = round(m1, 1); J['rows']['ent'] = []
    for t, d in zip(tt, ds): u = d / ds[-1]; q = (a0 * math.sin((1 - u) * an) + b0 * math.sin(u * an)) / math.sin(an); J['rows']['ent'].append([round(float(t), 2), round(math.degrees(math.asin(q[2])), 5), round(math.degrees(math.atan2(q[1], q[0])), 5), round(float(hf2(t)) * 1000, 1)])
    J['rows']['ent'] = tail(J['rows']['ent'], m1, 9.2)
    for body, a, b, dt, f in L: q, n = seg(body, rows(f, a, b, dt), near(5e-6, .06 if body == 'Moon' else .05)); J['rel'].append(q); print('  ', body, '節點', n, '約', round(np.linalg.norm(q['K'][1:4])), '→', round(np.linalg.norm(q['K'][-6:-3])), 'km')
    p = lambda t: next(f(t) + (E.m(t - E.r) if body == 'Moon' else 0) for body, a, b, dt, f in L if t <= b + 1e-9)
    f = os.path.join(os.environ.get('OUT') or os.path.join(ROOT, 'data', 'voyage'), tag + '.json'); json.dump(J, open(f, 'w'), separators=(',', ':')); print('  寫入', os.path.getsize(f) // 1024, 'KB')
def iso(j): from datetime import datetime, timedelta; return (datetime(1970, 1, 1) + timedelta(days=j - 2440587.5)).strftime('%Y-%m-%dT%H:%M:%S.%f')[:-4] + 'Z'
if __name__ == '__main__':
    for t in [a for a in sys.argv[1:] if a != '-v'] or list(C): main(t)
