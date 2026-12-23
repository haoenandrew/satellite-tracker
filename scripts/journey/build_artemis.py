"""阿提米絲 1、2 號:在 JPL Horizons 星曆(build_voyage2.py 產生)後面補上重返大氣到濺落的路徑與各次事件時刻。
進場點由星曆最後一點算出;落點:2 號為維基百科的約略座標,1 號 NASA 只說在下加州外海瓜達盧佩島附近(取約略座標)。1 號是「跳躍式」重返。
用法:python scripts/solar/build_voyage2.py 2022-156 2026-069 && python scripts/journey/build_artemis.py
"""
import json, math, os, sys
import numpy as np
from scipy.interpolate import PchipInterpolator as PC
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_apollo import earthM, ll, iso, jd, tail, ROOT, RE
C = {
  '2022-156': dict(t0='2022-11-16T06:47:44', sp=('2022-12-11T17:40:30', 28.4, -117.4), dro='2022-12-11T17:36:06', mn='2022-12-11T17:37:26', skip=True, ev=dict(fly='2022-11-21T12:57:00', opf='2022-11-21T12:44:00', dri='2022-11-25T21:52:00', far='2022-11-28T21:05:00', drd='2022-12-01T21:53:00', rpf='2022-12-05T16:43:00', cmsep='2022-12-11T17:00:00')),
  '2026-069': dict(t0='2026-04-01T22:35:12', sp=('2026-04-11T00:07:27', 32.3, -117.8), dro='2026-04-11T00:03:00', mn='2026-04-11T00:04:10', skip=False, ev=dict(tli='2026-04-02T23:49:00', fly='2026-04-06T23:00:00', ecl='2026-04-07T01:00:00', cmsep='2026-04-10T23:33:00')),
}
for tag, c in C.items():
    f = os.path.join(ROOT, 'data', 'voyage', tag + '.json'); J = json.load(open(f)); s = J['rel'][-1]; K = s['K'][-7:]; te = (s['t0'] / 1000 + K[0]) / 86400 + 2440587.5; r = np.array(K[1:4]); R = np.linalg.norm(r); u = earthM(te).T @ (r / R); h0 = R - RE; tz = jd(c['sp'][0]); T = (te - tz) * 86400; d1, m1 = (jd(c['dro']) - tz) * 86400, (jd(c['mn']) - tz) * 86400; v0 = np.linalg.norm(K[4:7]) / 1000; k = T / -1216. if c['skip'] else (T - d1) / -623.
    X = [[T, h0, v0], [T + 60 * k, 82, 11.0], [T + 95 * k, 65, 10.4], [T + 130 * k, 60.5, 9.0], [T + 180 * k, 66, 7.9], [T + 260 * k, 84, 7.6], [T + 360 * k, 91, 7.5], [T + 460 * k, 82, 7.4], [T + 540 * k, 66, 6.8], [T + 620 * k, 54, 5.0], [T + 700 * k, 41, 2.3], [T + 760 * k, 28, .9], [T + 830 * k, 16, .3], [d1, 7.6, .14], [m1, 2.9, .06], [m1 + 25, 2.2, .012], [0, 0, .0078]] if c['skip'] else [[T, h0, v0], [T + 60 * k, 78, 11.0], [T + 95 * k, 62, 10.3], [T + 125 * k, 57, 8.9], [T + 170 * k, 58, 7.4], [T + 240 * k, 55, 5.9], [T + 310 * k, 46, 3.9], [T + 370 * k, 36, 1.9], [T + 430 * k, 25, .8], [T + 520 * k, 14, .3], [d1, 7.1, .14], [m1, 1.7, .06], [m1 + 25, 1.3, .012], [0, 0, .0078]]
    b = ll(c['sp'][1], c['sp'][2]); an = math.acos(u @ b); X0 = X; N = 460; tt = np.linspace(T, 0, N + 1)
    def run(g):      # g:中段速度的調整量(高速段才調,開傘前後照公布值),讓「速度 × 時間」剛好走完進場點到落點的距離;否則整條會被等比放大,數據條出現比進場還快的速度
        X = [[x[0], x[1], v0 * (x[2] / v0) ** (g + (1 - g) * min(1, max(0, (2.6 - x[2]) / 2.2)))] for x in X0]; hf, vf = PC([x[0] for x in X], [x[1] for x in X]), PC([x[0] for x in X], [x[2] for x in X]); ds = [0.]
        for i in range(1, N + 1): m = (tt[i] + tt[i - 1]) / 2; st = tt[i] - tt[i - 1]; dh = (hf(tt[i]) - hf(tt[i - 1])) / st; ds.append(ds[-1] + math.sqrt(max(0, vf(m) ** 2 - dh ** 2)) * st * RE / (RE + hf(m)))
        return hf, vf, ds
    lo, hi = .05, 3.
    for _ in range(40): g = (lo + hi) / 2; lo, hi = (g, hi) if run(g)[2][-1] > an * RE else (lo, g)
    hf, vf, ds = run((lo + hi) / 2); print('  調整量', round(g, 3), '各時刻速度 km/h', [round(float(vf(x[0])) * 3600) for x in X0])
    print(tag, '進場點', round(math.degrees(math.asin(u[2])), 2), round(math.degrees(math.atan2(u[1], u[0])), 2), '高', round(h0, 1), '速度', round(v0, 2), '到落點', round(an * RE), 'km,曲線航程', round(ds[-1]))
    rows = []
    for t, d in zip(tt, ds): x = d / ds[-1]; q = (u * math.sin((1 - x) * an) + b * math.sin(x * an)) / math.sin(an); rows.append([round(float(t), 2), round(math.degrees(math.asin(q[2])), 5), round(math.degrees(math.atan2(q[1], q[0])), 5), round(float(hf(t)) * 1000, 1)])
    J['rows'] = dict(splash=iso(tz), drogue=round(d1, 1), mains=round(m1, 1), ent=tail(rows, m1, 8.2)); ms = lambda x: round((x - 2440587.5) * 864e5); J['ev'] = {a: ms(jd(b)) for a, b in c['ev'].items()}; J['ev'].update(t0=ms(jd(c['t0'])), ei=ms(te)); json.dump(J, open(f, 'w'), separators=(',', ':')); print('  寫入', os.path.getsize(f) // 1024, 'KB')
