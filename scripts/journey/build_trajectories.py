"""地月載人旅程的物理推算軌跡(平面受限三體問題 CR3BP,旋轉座標系,地月連線 = +x)。
產出 data/journey/lunar.json:
  freereturn:自由返回軌道(8 字形)— 以「LEO 高度 TLI 點火位置角 + 速度」使月球近點約 111 km、回到地球近點約 50 km 的高度求解
  dro:遠距離逆行軌道(DRO)一圈,供阿提米絲 1 號示意
這些是「物理推算的示意軌跡」,不是任務實際星曆;畫面會標明。
"""
import json, math, sys
import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import fsolve

MU = 0.012150585609624
L_KM = 384400.0
T_DAY = 4.342512  # 1 個無因次時間單位 = 4.3425 天
R_E, R_M = 6371.0, 1737.4

def rhs(t, s):
    x, y, vx, vy = s
    r1 = math.hypot(x + MU, y); r2 = math.hypot(x - 1 + MU, y)
    ax = 2 * vy + x - (1 - MU) * (x + MU) / r1**3 - MU * (x - 1 + MU) / r2**3
    ay = -2 * vx + y - (1 - MU) * y / r1**3 - MU * y / r2**3
    return [vx, vy, ax, ay]

def init(theta, vi, alt=185.0):
    r0 = (R_E + alt) / L_KM
    x = r0 * math.cos(theta) - MU; y = r0 * math.sin(theta)
    vr = vi - r0   # 旋轉系速度大小(切向、逆時針)
    return [x, y, -vr * math.sin(theta), vr * math.cos(theta)]

def run(theta, vi, days=9.0, dense=False):
    ev_e = lambda t, s: math.hypot(s[0] + MU, s[1]) - (R_E + 40) / L_KM
    ev_e.terminal = True; ev_e.direction = -1
    ev_m = lambda t, s: math.hypot(s[0] - 1 + MU, s[1]) - R_M / L_KM
    ev_m.terminal = True
    return solve_ivp(rhs, [0, days / T_DAY], init(theta, vi), method='DOP853', rtol=1e-10, atol=1e-12, events=[ev_e, ev_m], dense_output=dense, max_step=0.01)

def metrics(theta, vi):
    sol = run(theta, vi, 10.0)
    ts = sol.t; xs, ys = sol.y[0], sol.y[1]
    dm = np.hypot(xs - 1 + MU, ys); de = np.hypot(xs + MU, ys)
    i = int(np.argmin(dm))
    # 月球近點之後,地球距離的最小值
    de_after = de[i:]
    return dm[i] * L_KM - R_M, (de_after.min() * L_KM - R_E), ts[i] * T_DAY

def grid_search(thetas, vis, T=1.7, dt=4e-4, target_peri=111.0, target_ret=50.0):
    """向量化 RK4:同時積分整個 (theta, vi) 網格,回傳每格的 (月球近點高度 km, 之後地球近點高度 km, 近月時間 day)"""
    TH, VI = np.meshgrid(thetas, vis, indexing='ij'); TH = TH.ravel(); VI = VI.ravel()
    r0 = (R_E + 185.0) / L_KM
    x = r0 * np.cos(TH) - MU; y = r0 * np.sin(TH); vr = VI - r0
    vx = -vr * np.sin(TH); vy = vr * np.cos(TH)
    def f(x, y, vx, vy):
        r1 = np.hypot(x + MU, y); r2 = np.hypot(x - 1 + MU, y)
        return vx, vy, 2 * vy + x - (1 - MU) * (x + MU) / r1**3 - MU * (x - 1 + MU) / r2**3, -2 * vx + y - (1 - MU) * y / r1**3 - MU * y / r2**3
    n = TH.size; dmin = np.full(n, 9.0); tmin = np.zeros(n); eret = np.full(n, 9.0); seen = np.zeros(n, bool)
    steps = int(T / dt)
    for k in range(steps):
        k1 = f(x, y, vx, vy)
        k2 = f(x + .5*dt*k1[0], y + .5*dt*k1[1], vx + .5*dt*k1[2], vy + .5*dt*k1[3])
        k3 = f(x + .5*dt*k2[0], y + .5*dt*k2[1], vx + .5*dt*k2[2], vy + .5*dt*k2[3])
        k4 = f(x + dt*k3[0], y + dt*k3[1], vx + dt*k3[2], vy + dt*k3[3])
        x = x + dt/6*(k1[0]+2*k2[0]+2*k3[0]+k4[0]); y = y + dt/6*(k1[1]+2*k2[1]+2*k3[1]+k4[1])
        vx = vx + dt/6*(k1[2]+2*k2[2]+2*k3[2]+k4[2]); vy = vy + dt/6*(k1[3]+2*k2[3]+2*k3[3]+k4[3])
        dm = np.hypot(x - 1 + MU, y); de = np.hypot(x + MU, y)
        upd = dm < dmin; dmin = np.where(upd, dm, dmin); tmin = np.where(upd, k * dt, tmin)
        past = (k * dt) > tmin + 0.05
        eret = np.where(past & (de < eret), de, eret)
    return (dmin * L_KM - R_M).reshape(len(thetas), len(vis)), (eret * L_KM - R_E).reshape(len(thetas), len(vis)), (tmin * T_DAY).reshape(len(thetas), len(vis))

def solve_freereturn(target_peri=111.0, target_ret=50.0):
    thetas = np.radians(np.linspace(220, 232, 61)); vis = np.linspace(10.66, 10.78, 61)
    A, B, TM = grid_search(thetas, vis, T=2.0, dt=3e-4)
    cost = (np.clip(A, 0, 3000) - target_peri) ** 2 / 1e4 + (np.clip(B, -6000, 30000) - target_ret) ** 2 / 1e6 + np.where((TM < 1.5) | (TM > 5), 1e6, 0)
    cost = np.where(A < 0, 1e6, cost)
    i, j = np.unravel_index(np.argmin(cost), cost.shape)
    print('grid best', math.degrees(thetas[i]), vis[j], A[i, j], B[i, j], TM[i, j], file=sys.stderr)
    f = lambda p: [metrics(p[0], p[1])[0] - target_peri, min(metrics(p[0], p[1])[1], 5000) - target_ret]
    th, vi = fsolve(f, [thetas[i], vis[j]], xtol=1e-9)
    print('refined', math.degrees(th), vi, metrics(th, vi), file=sys.stderr)
    return th, vi

def sample(theta, vi, days=9.0):
    """自適應取樣:步長 = 0.04 × 離最近天體中心的距離 ÷ 速度(近地、近月處密、巡航處疏),折線不會切掉彎道"""
    sol = run(theta, vi, days, dense=True)
    tend = sol.t[-1]
    ts = [0.0]; t = 0.0
    while t < tend:
        x, y, vx, vy = sol.sol(t)
        de = math.hypot(x + MU, y) * L_KM; dm = math.hypot(x - 1 + MU, y) * L_KM
        sp = max(0.3, math.hypot(vx, vy) * L_KM / T_DAY / 86400.0)   # km/s
        dts = min(0.03 * 86400.0, max(15.0, 0.04 * min(de, dm) / sp))
        t += dts / 86400.0 / T_DAY * 1.0
        ts.append(min(t, tend))
    ts = np.array(ts); Y = sol.sol(ts)
    dm0 = np.hypot(Y[0] - 1 + MU, Y[1]); i0 = int(np.argmin(dm0)); de0 = np.hypot(Y[0] + MU, Y[1])
    iend = i0 + int(np.argmin(de0[i0:i0 + 4000]))   # 近月點之後第一次回到地球最近(再入點),之後截斷
    ts = ts[:iend + 1]; Y = Y[:, :iend + 1]
    out = [[round(float(t) * T_DAY, 5), round((float(Y[0][k]) + MU) * L_KM, 1), round(float(Y[1][k]) * L_KM, 1)] for k, t in enumerate(ts)]
    return out, int(np.argmin(np.hypot(Y[0] - 1 + MU, Y[1]))), float(ts[int(np.argmin(np.hypot(Y[0] - 1 + MU, Y[1])))] * T_DAY)

def dro(A_km=70000.0):
    x0 = 1 - MU + A_km / L_KM
    def cross(vy0):
        ev = lambda t, s: s[1]
        ev.direction = 1; ev.terminal = False
        sol = solve_ivp(rhs, [0, 6.0], [x0, 0, 0, vy0], method='DOP853', rtol=1e-12, atol=1e-14, events=ev, max_step=0.01)
        te = sol.t_events[0]
        if len(te) == 0: return 1.0
        s = sol.y_events[0][0]
        return s[2]
    vy = fsolve(lambda v: cross(v[0]), [-0.55], xtol=1e-12)[0]
    ev = lambda t, s: s[1]; ev.direction = 1; ev.terminal = False
    sol = solve_ivp(rhs, [0, 8.0], [x0, 0, 0, vy], method='DOP853', rtol=1e-12, atol=1e-14, events=ev, max_step=0.01, dense_output=True)
    P = 2 * sol.t_events[0][0] if len(sol.t_events[0]) else 2.0
    ts = np.linspace(0, P, 160); Y = sol.sol(ts)
    return [[round(t * T_DAY, 4), round((Y[0][k] - (1 - MU)) * L_KM, 1), round(Y[1][k] * L_KM, 1)] for k, t in enumerate(ts)], float(P * T_DAY), float(vy)

if __name__ == '__main__':
    th, vi = solve_freereturn()
    path, imin, tm = sample(th, vi)
    d, Pdays, vy = dro()
    res = {'note': 'CR3BP planar rotating frame; freereturn: x,y km from Earth center (+x toward Moon); dro: km relative to Moon', 'moon_km': L_KM, 'omega_rad_day': 2 * math.pi / 27.321661,
           'freereturn': {'theta_rad': th, 'vi_kms': round(vi * 1.0231, 3), 'peri_idx': imin, 'peri_day': tm, 'path': path},
           'dro': {'period_day': Pdays, 'path': d}}
    json.dump(res, open('data/journey/lunar.json', 'w'), separators=(',', ':'))
    print('ok', len(path), imin, tm, Pdays, file=sys.stderr)
