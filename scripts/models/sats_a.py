"""地球衛星 A:太空站、導航、通訊、氣象、地球觀測(+Y = 天頂、−Y = 地心、+X = 飛行方向)。"""
import math
from parts import *
from parts import reg as _reg
pol = lambda r, t, y=0: V(r * math.sin(t), y, r * math.cos(t))
def sat(name, ids=(), match=None, mode='lvlh', axis=None, fwd=(1, 0, 0), **k):
    """match:依名稱配對的正規表示式(星座、火箭殘骸)"""
    d = _reg(name, list(ids), axis=axis or ((0, -1, 0) if mode == 'lvlh' else (0, 1, 0)), mode=mode, fwd=fwd, **k)
    def deco(f): d(f); parts_REG()[-1]['match'] = match; return f
    return deco
def parts_REG():
    import parts; return parts.REG
def zwings(m, z0, w, h, y=0, x=0, tilt=0, **k):
    """太陽能翼沿 Z(垂直飛行方向)展開"""
    with m.at((x, y, 0), (0, 90, 0)): wings(m, z0, w, h, tilt=tilt, **k)

# ---------- 太空站 ----------
def module(m, a, b, R, mat='white'):
    a, b = V(*a), V(*b); d = b - a; L = math.sqrt(sum(d * d)); m.lathe(mat, [(R * .5, 0), (R, .5), (R, L * .62), (R * .8, L * .67), (R * .8, L - .9), (R * .55, L)], a, d, 34)
    for q in (.12, .3, .48, .72): r = R if q < .62 else R * .8; m.lathe('lgrey', [(r * 1.012, L * q), (r * 1.012, L * q + .08)], a, d, 34)
def ship(m, p, d, L, R, wing, seg):
    p = V(*p); d = V(*d); m.lathe('lgrey', [(R * .45, 0), (R * .85, .5), (R * .85, L * .32), (R * .6, L * .36), (R, L * .52), (R, L), (0, L)], p, d, 28)
    with m.at(p + d * L * .8, align(d)):
        for s in (1, -1): m.panel((s * (R + .4 + wing / 2), 0, 0), wing, 1.7, (90, 0, 0), front='cell', seg=seg); m.cyl('grey', (s * R, 0, 0), (s * (R + .4), 0, 0), .06)
@sat('tiangong', ['48274'], dims={'module': '16.6 / 17.9 × ⌀4.2'}, ref='Tiangong space station', omit=('停靠的飛船會隨任務變動', 'docked ships vary with each mission'))
def f(m):
    R = 2.1; m.sphere('white', (0, 0, 0), 1.5, 24); m.lathe('white', [(1.1, 0), (1.4, 1.2), (1.4, 5.4), (R, 6.4), (R, 13.2), (1.7, 14.2), (1.3, 14.6)], (-1.0, 0, 0), (-1, 0, 0), 38)                      # 天和:節點艙在前、朝 −X 延伸
    for x in (-3.5, -7.6, -10.4, -13.4): m.lathe('lgrey', [((1.42 if x > -6 else R * 1.01), 0), ((1.42 if x > -6 else R * 1.01), .1)], (x, 0, 0), (-1, 0, 0), 38)
    for s in (1, -1):
        m.panel((-4.2, .2, s * 6.2), 2.6, 9.0, front='cell', back='kapton', cell=.7); m.cyl('grey', (-4.2, .2, s * 1.3), (-4.2, .2, s * 1.8), .12)                                                              # 天和太陽能翼
        module(m, (0, 0, s * 1.3), (0, 0, s * 19.2), R); m.box('grey', (0, 0, s * 18.6), (.9, .9, 1.1)); m.cyl('grey', (0, -3.0, s * 19.6), (0, 3.0, s * 19.6), .16)                                             # 問天 / 夢天
        for k in (1, -1):
            for q in (-1, 1): m.panel((q * 1.25, k * 15.2, s * 19.6), 2.2, 24, (0, 0, 0) if 0 else rot(90, 0, 0), front='cellk', back='orange', cell=.75); m.box('orange', (q * 1.25, k * 27.3, s * 19.6), (2.2, .35, .1)); m.box('white', (q * 1.25, k * 21.0, s * 19.63), (2.2, .9, .05))
            m.cyl('white', (0, k * 3.0, s * 19.6), (0, k * 27.2, s * 19.6), .09)
        m.box('white', (0, R + .15, s * 9), (1.2, .3, 3.0))
    m.tube('white', [(-2, 1.6, 1.0), (-3.2, 3.6, 2.0), (-7.2, 3.4, 2.4), (-7.6, 2.2, 1.6)], .16)                                                                                                                   # 機械臂
    ship(m, (-15.6, 0, 0), (-1, 0, 0), 10.6, 1.67, 5.5, 3); ship(m, (0, -1.6, 0), (0, -1, 0), 9.2, 1.4, 5.6, 3)                                                                                                    # 天舟(尾端)、神舟(徑向)

@sat('szmodule', match=r'^SZ-\d+ MODULE', dims={'size': '2.8 × ⌀2.25'}, ref='Shenzhou (spacecraft)')
def f(m):
    m.lathe('lgrey', [(.4, 0), (1.12, .35), (1.12, 2.0), (.75, 2.5), (.7, 2.8)], (-1.4, 0, 0), (1, 0, 0), 34); m.cyl('grey', (-1.55, 0, 0), (-1.4, 0, 0), .5); m.cyl('grey', (1.4, 0, 0), (1.62, 0, 0), .62, n=28, capm='black')
    for x in (-.8, -.1, .5): m.lathe('white', [(1.135, 0), (1.135, .06)], (x, 0, 0), (1, 0, 0), 34)
    m.cyl('white', (0, 1.05, .2), (0, 1.2, .2), .28, capm='lens'); [m.thrusters([((-.9, 1.12 * math.cos(t), 1.12 * math.sin(t)), (0, math.cos(t), math.sin(t)))], .05) for t in (0.6, 2.2, 3.8, 5.4)]; m.tube('grey', [(1.3, .5, .4), (1.9, .9, .8)], .02); m.box('gold', (.1, -1.1, 0), (.5, .15, .5))

# ---------- 導航 ----------
def helix(m, pts, h=.45, r=.07, mat='white'):
    for x, z, y in pts: m.cyl(mat, (x, y, z), (x, y - h, z), r, r * .75, n=10)
def cluster(m, y, R=.62, n=8, h=.5, r=.075, mat='white'): helix(m, [(R * math.sin(t), R * math.cos(t), y) for t in [2 * math.pi * i / n for i in range(n)]] + [(R * .45 * math.sin(t), R * .45 * math.cos(t), y) for t in [math.pi / 4 + math.pi / 2 * i for i in range(4)]], h, r, mat)
@sat('gps3', match=r'^GPS BIII-', dims={}, ref='GPS Block III')
def f(m):
    m.box('amber', (0, 0, 0), (1.8, 2.6, 2.3)); m.box('dark', (.91, .1, 0), (.03, 1.9, .9)); m.cyl('white', (.93, -.6, 0), (.93, .9, 0), .28, n=20); m.box('silver', (-.92, 0, 0), (.03, 2.2, 1.9)); m.box('white', (0, 1.32, 0), (1.7, .06, 2.2))
    cluster(m, -1.32, .7, 8, .55, .08); [m.cyl('gold', (x, -1.3, z), (x, -1.75, z), .06) for x, z in ((.8, 1.0), (-.8, 1.0))]; m.tube('grey', [(-.7, -1.3, -1.0), (-1.2, -2.6, -2.6), (-1.4, -3.3, -3.8)], .025); m.cyl('white', (-1.4, -3.3, -3.8), (-1.4, -3.9, -3.8), .03); m.cyl('grey', (-1.9, -3.3, -3.8), (-.9, -3.3, -3.8), .02)
    zwings(m, 2.5, 4.6, 2.6, y=.3, seg=2, yoke=1.35, style='V', cell=.5)
@sat('gps2f', match=r'^GPS BIIF', dims={}, ref='GPS Block IIF')
def f(m):
    m.box('amber', (0, 0, 0), (2.0, 1.7, 2.3)); m.cyl('silver', (0, -.85, 0), (0, -1.0, 0), .95, n=24); cluster(m, -1.0, .7, 8, .5, .09, 'lgrey'); [m.cyl('amber', (x, -.85, z), (x, -1.45, z), .07) for x, z in ((.85, .95), (-.85, .95), (.85, -.95))]
    m.tube('white', [(.9, -.6, 1.0), (1.4, -1.1, 1.5), (1.9, -1.4, 1.7)], .05); m.cyl('white', (1.95, -1.3, 1.7), (1.95, -2.0, 1.7), .14, n=16)
    for s in (1, -1): m.box('osr', (0, .1, s * 1.16), (1.5, 1.2, .02)); m.cyl('grey', (-.6, .3, s * 1.15), (-.6, .3, s * 1.7), .04); m.cyl('grey', (.6, .3, s * 1.15), (.6, .3, s * 1.7), .04)
    zwings(m, 1.7, 6.3, 1.7, y=.3, seg=3, yoke=.5, front='cellk', cell=.42); m.nozzle((0, .85, 0), (0, 1, 0), .18, .4)
@sat('gps2r', match=r'^GPS BIIR', dims={'bus': '1.52 × 1.93 × 1.91', 'span': '11.4'}, ref='GPS Block IIR')
def f(m):
    m.box('gold', (0, 0, 0), (1.52, 1.91, 1.93)); m.box('white', (.77, 0, 0), (.02, 1.4, 1.4), mats={'X': 'osr'}); m.box('white', (-.77, 0, 0), (.02, 1.4, 1.4), mats={'x': 'osr'}); m.box('white', (0, -.98, 0), (1.5, .06, 1.9)); cluster(m, -1.0, .58, 8, .45, .075, 'gold')
    [m.cyl('white', (x, -1.0, z), (x, -1.6, z), .05) for x, z in ((.65, .85), (-.65, .85), (.65, -.85), (-.65, -.85))]; zwings(m, 1.55, 4.15, 1.9, y=.2, seg=2, yoke=.6, front='cell', cell=.47); m.nozzle((0, .95, 0), (0, 1, 0), .16, .4)
@sat('galileo', match=r'^GSAT0\d+', dims={'bus': '2.5 × 1.2 × 1.1', 'span': '14.7'}, ref='List of Galileo satellites')
def f(m):
    m.box('gold', (0, 0, 0), (1.2, 1.1, 2.5) if 0 else (1.2, 2.5, 1.1)); m.box('white', (.61, .1, 0), (.02, 2.0, .9), mats={'X': 'osr'}); m.box('white', (-.61, .1, 0), (.02, 2.0, .9), mats={'x': 'osr'}); m.box('white', (0, -1.27, 0), (1.25, .05, 1.3)); m.cyl('white', (0, -1.3, 0), (0, -1.38, 0), .62, n=6, flat=True); m.cyl('lgrey', (0, -1.38, 0), (0, -1.4, 0), .5, n=30)
    m.cyl('white', (.45, -1.3, .5), (.45, -1.55, .5), .16, n=18); m.cyl('grey', (-.45, -1.3, .5), (-.45, -1.42, .5), .13, capm='mirror'); m.cyl('white', (.0, -1.3, -.6), (0, -1.75, -.6), .06); zwings(m, 1.3, 6.05, 1.35, y=.3, seg=4, yoke=.75, style='rod', cell=.34, front='cell')
@sat('beidou3', match=r'^BEIDOU-3 M', dims={}, ref='BeiDou')
def f(m):
    m.box('gold', (0, 0, 0), (1.25, 2.1, 1.15)); m.box('white', (.63, .1, 0), (.02, 1.6, .9), mats={'X': 'osr'}); m.box('white', (-.63, .1, 0), (.02, 1.6, .9), mats={'x': 'osr'}); m.box('white', (0, -1.07, 0), (1.4, .05, 1.3)); helix(m, [(.42 * math.sin(t), .42 * math.cos(t), -1.1) for t in [i * math.pi / 4 for i in range(8)]] + [(0, 0, -1.1)], .32, .075, 'white')
    m.dish('white', (.5, -1.2, .55), (.2, -1, .2), .18, .05); m.cyl('gold', (-.5, -1.1, .5), (-.5, -1.4, .5), .06); zwings(m, 1.2, 4.6, 1.55, y=.2, seg=3, yoke=.6, style='V', cell=.4); m.nozzle((0, 1.05, 0), (0, 1, 0), .13, .3)
@sat('glonassm', match=r'^COSMOS \d+ \(7\d\d\)$', dims={'span': '7.2', 'length': '7.8'}, ref='GLONASS-M')
def f(m):
    m.lathe('white', [(0, 1.9), (.55, 1.8), (.65, 1.5), (.65, -.6), (.5, -.8)], n=32); [m.ring('lgrey', (0, y, 0), (0, 1, 0), .66, .025, 30) for y in (-.3, .3, .9, 1.4)]; m.box('green', (0, -1.0, 0), (1.35, .4, 1.6)); m.box('white', (0, -1.23, 0), (1.3, .06, 1.55)); cluster(m, -1.26, .52, 8, .4, .08, 'white')
    m.box('cell', (0, .5, .67), (.6, 1.6, .02)); m.cyl('white', (0, 1.9, 0), (0, 5.4, 0), .035); m.box('white', (0, 5.45, 0), (.12, .16, .12)); m.cyl('dark', (.4, -1.25, .6), (.4, -1.45, .6), .1, capm='mirror')
    for s in (1, -1):
        m.cyl('white', (0, .5, s * .65), (0, .5, s * 3.55), .045)
        for i in (0, 1): [m.panel((q * .62, .5, s * (1.45 + i * 1.42)), 1.05, 1.36, cell=.34, frame='white') for q in (1, -1)]
@sat('glonassk', match=r'^COSMOS \d+ \(70\dK\)$', dims={}, ref='GLONASS-K')
def f(m):
    m.box('gold', (0, .2, 0), (1.3, 2.4, 1.5)); m.box('white', (.66, .3, 0), (.02, 1.9, 1.2), mats={'X': 'osr'}); m.box('white', (-.66, .3, 0), (.02, 1.9, 1.2), mats={'x': 'osr'}); m.cyl('white', (0, -1.0, .1), (0, -1.12, .1), .72, n=30)
    for t in [i * math.pi / 4 for i in range(8)]: p = pol(.52, t); m.cyl('orange', (p[0], -1.1, p[2] + .1), (p[0], -1.62, p[2] + .1), .075); m.cyl('white', (p[0], -1.55, p[2] + .1), (p[0], -1.64, p[2] + .1), .08)
    for x in (.35, -.35): m.lathe('orange', [(.1, 0), (.02, .7)], (x, -1.0, -.72), (0, -1, 0), 14)
    [m.cyl('white', (x, -1.0, .85), (x, -1.3, .85), .15, n=18, capm='lens') for x in (-.32, .32)]; zwings(m, 1.35, 4.2, 1.5, y=.4, seg=3, yoke=.6, style='V', cell=.38); m.cyl('white', (0, 1.4, 0), (0, 3.2, 0), .03)

# ---------- 通訊 ----------
@sat('starlink1', match=r'^STARLINK-\d{3,4}(?!\d)', dims={}, ref='Starlink')
def f(m):
    m.box('grey', (0, 0, 0), (2.8, .16, 1.4)); m.box('mirror', (0, -.085, 0), (2.7, .01, 1.35))
    for x in (-.95, -.3, .35, 1.0): m.box('white', (x, -.1, 0), (.58, .03, .62))                                                                                                                                      # 相位陣列天線
    [m.dish('white', (x, -.12, z), (x * .1, -1, z * .3), .22, .05) for x, z in ((1.15, .5), (-1.2, -.5))]; m.box('dark', (0, .12, .5), (1.6, .1, .22)); m.cyl('grey', (1.3, .02, -.4), (1.5, .02, -.4), .07, capm='lens')
    m.cyl('grey', (-.3, .08, -.6), (-.3, .3, -.6), .05); [m.panel((0, .3 + .42 + i * .82, -.6), 2.7, .78, (90, 0, 0), cell=.4, t=.012, gap=.01) for i in range(11)]                                                    # 單片太陽能翼(豎起)
@sat('starlink2', match=r'^STARLINK-\d{5}', dims={'bus': '4.1 × 2.7', 'span': '30'}, ref='Starlink')
def f(m):
    m.box('grey', (0, 0, 0), (4.1, .2, 2.7)); m.box('mirror', (0, -.105, 0), (4.0, .01, 2.6)); [m.box('white', (x, -.13, z), (.85, .04, .85)) for x in (-1.45, -.48, .48, 1.45) for z in (-.7, .7)]; [m.dish('white', (x, -.2, 0), (0, -1, 0), .28, .06) for x in (-1.0, 0, 1.0)]
    m.box('dark', (0, .16, 0), (3.2, .12, .5)); [m.cyl('grey', (2.0, 0, z), (2.2, 0, z), .1, capm='lens') for z in (-.5, .5)]
    for s in (1, -1): m.cyl('grey', (0, .1, s * 1.35), (0, .1, s * 1.9), .07); [m.panel((0, .1, s * (1.9 + .8 + i * 1.64)), 4.05, 1.6, cell=.55, t=.012) for i in range(8)]
@sat('oneweb', match=r'^ONEWEB-', dims={}, ref='Eutelsat OneWeb')
def f(m):
    m.box('gold', (0, 0, 0), (1.0, .95, 1.0)); m.box('tan', (.51, 0, 0), (.02, .7, .75)); m.box('tan', (-.51, 0, 0), (.02, .7, .75)); m.box('silver', (0, .49, 0), (.9, .03, .9))
    for i in range(16): m.box('alu', (-.46 + i * .061, -.6, 0), (.012, .26, .72), (0, 0, (i - 7.5) * 2.2))                                                                                                              # 百葉窗狀 Ku 天線
    for z in (.42, -.42): m.tube('grey', [(.4, -.45, z), (.62, -.7, z * 1.35)], .02); m.dish('white', (.62, -.72, z * 1.35), (.3, -1, 0), .16, .04, feed=.12)
    for s in (1, -1): m.tube('dark', [(0, .1, s * .5), (.12, .1, s * .85), (0, .1, s * 1.1)], .022); m.panel((0, .1, s * 1.98), .95, 1.75, cell=.3)
@sat('iridiumnext', match=r'^IRIDIUM 1\d\d', dims={'bus': '3.1 × 2.4 × 1.5', 'span': '9.4'}, ref='Iridium satellite constellation')
def f(m):
    m.box('blackmli', (0, .15, 0), (3.0, .55, 1.3)); m.box('lgrey', (0, -.2, 0), (2.9, .1, 1.75)); [m.box('white', (-1.2 + i * .345, -.26, k), (.3, .02, .5)) for i in range(8) for k in (-.55, 0, .55)]                      # 主任務相位陣列天線
    for x, z in ((1.75, .45), (1.75, -.45), (1.95, 0)): m.tube('gold', [(1.4, .1, z), (x, -.2, z)], .04); m.dish('gold', (x, -.25, z), (.2, -1, 0), .22, .06)
    for z in (.7, -.7): m.box('gold', (1.35, -.1, z), (.35, .3, .2)); m.dish('white', (1.35, -.3, z), (0, -.6, z), .18, .05)
    for s in (1, -1): m.tube('gold', [(-.9, .2, s * .65), (-.9, .5, s * 1.05)], .04); [m.panel((-.9, .5, s * (1.05 + .9 + i * 1.84)), 1.3, 1.8, back='kapton', cell=.43) for i in (0, 1)]
    m.box('osr', (0, .44, 0), (2.4, .02, 1.1))
@sat('bluebird', match=r'^(SPACEMOBILE|BLUEWALKER)', dims={}, ref='AST SpaceMobile')
def f(m):
    n = 9; s = .9                                                                                                                                                                                                       # 約 8 m 見方(64 m²)相位陣列,朝地面為天線、朝天為太陽能電池
    for i in range(n):
        for k in range(n):
            c = V((i - 4) * s, 0, (k - 4) * s); m.box('white', c, (s * .96, .06, s * .96), mats={'Y': 'cellk', 'y': 'lgrey'}, faces='XxZzyY')
            if (i + k) % 2: m.box('white', c + V(0, -.035, 0), (s * .8, .01, s * .8))
    m.box('gold', (0, .4, 0), (1.3, .8, 1.3)); m.box('osr', (0, .81, 0), (1.1, .02, 1.1)); m.cyl('grey', (.4, .8, .4), (.4, 1.0, .4), .06)
    for q in (-.45, 0, .45): m.cyl('white', (q, -.03, 0), (q, -.35, 0), .06)
@sat('tdrs', match=r'^TDRS [3-7]$', dims={'span': '17.4', 'dish': '4.9'}, ref='Tracking and data relay satellite')
def f(m):
    m.cyl('silver', (0, -.6, 0), (0, .6, 0), 1.3, n=6, flat=True); m.box('white', (0, -.68, 0), (1.5, .1, 1.5)); [m.lathe('gold', [(.05, 0), (.07, .5)], ((i - 2) * .32, -.7, (k - 2.5) * .28), (0, -1, 0), 8) for i in range(5) for k in range(6)]
    for s in (1, -1): m.tube('grey', [(s * 1.1, 0, 0), (s * 2.6, -.2, 0)], .06); m.dish('kapton', (s * 4.4, -.1, 0), (s * .25, -1, 0), 2.45, .75, back='grey', feed=1.9)
    zwings(m, 2.4, 6.3, 3.3, y=.1, seg=3, yoke=1.2, style='V', cell=.66); m.dish('white', (.0, -.75, 1.35), (0, -1, .3), 1.0, .24, feed=.6)
@sat('syncom2', ['634'], dims={'size': '⌀0.71 × 0.39'}, ref='Syncom')
def f(m):
    m.lathe('cell', [(.355, -.195), (.355, .195)], n=40); m.cyl('alu', (0, .195, 0), (0, .2, 0), .35, n=40); m.cyl('alu', (0, -.2, 0), (0, -.195, 0), .35, n=40); m.cyl('white', (0, -.2, 0), (0, -.5, 0), .03); m.nozzle((0, .2, 0), (0, 1, 0), .13, .26); [m.cyl('white', pol(.3, t, -.2), pol(.36, t, -.52), .008) for t in (0, 1.57, 3.14, 4.71)]

# ---------- 氣象 ----------
@sat('goesr', match=r'^GOES (16|17|18|19)$', dims={'size': '6.1 × 5.6 × 3.9'}, ref='GOES-16')
def f(m):
    m.box('blackmli', (0, 0, 0), (2.4, 2.8, 2.2)); m.box('silver', (0, -1.55, 0), (2.5, .3, 2.3)); m.box('white', (.45, -2.1, .3), (1.1, .9, 1.2)); m.cyl('black', (.45, -2.55, .3), (.45, -2.75, .3), .42, n=26); m.cyl('white', (-.7, -1.7, .4), (-.7, -2.5, .4), .28, n=22, capm='lens')                                     # ABI、GLM
    m.dish('white', (-.6, -1.8, -.75), (0, -1, 0), .55, .13, feed=.35); m.dish('white', (.5, -1.8, -.85), (0, -1, 0), .35, .08); m.box('osr', (0, 0, 1.12), (2.0, 2.3, .02)); m.nozzle((0, 1.4, 0), (0, 1, 0), .22, .55)
    m.tube('grey', [(0, .4, -1.1), (0, .4, -1.9)], .1); m.box('blackmli', (0, .4, -2.2), (2.2, .5, .5)); m.cyl('white', (-.5, .65, -2.2), (-.5, 1.1, -2.2), .12, capm='lens'); [m.panel((0, .4, -3.2 - i * 1.42), 3.9, 1.38, back='kapton', cell=.46) for i in range(5)]                                                    # 單側太陽能翼 + SUVI / EXIS
    m.truss('white', (.9, .9, 1.0), (.9, 1.6, 8.6), .1, 26, .008); m.box('white', (.9, 1.6, 8.7), (.2, .2, .2)); m.box('white', (.9, 1.35, 6.2), (.18, .18, .18))
@sat('himawari89', match=r'^HIMAWARI-[89]$', dims={}, ref='Himawari 8')
def f(m):
    m.box('blackmli', (0, 0, 0), (2.1, 2.6, 2.2)); [m.box('osr', (x, y, 1.12), (.8, .8, .02)) for x in (-.5, .5) for y in (-.6, .4)]; m.cyl('white', (-.4, -1.3, .2), (-.4, -2.2, .2), .45, n=26, capm='black'); m.box('silver', (-.4, -1.55, .2), (1.2, .5, 1.2)); m.cyl('gold', (.6, -1.3, -.5), (.6, -1.8, -.5), .2)
    m.dish('carbon', (1.7, -.6, 0), (.25, -1, 0), 1.1, .3, back='dark', feed=.75); m.cyl('grey', (1.0, -.3, 0), (1.6, -.6, 0), .08); m.cyl('grey', (0, 0, -1.1), (0, 0, -1.7), .07); m.cyl('grey', (-.7, 0, -1.7), (.7, 0, -1.7), .05); [m.panel((0, 0, -2.95 - i * 2.45), 2.5, 2.38, front='cellk', cell=.5) for i in (0, 1)]; m.nozzle((0, 1.3, 0), (0, 1, 0), .2, .5)
@sat('msg', match=r'^METEOSAT-(8|9|10|11) ', mode='ecl', dims={'size': '⌀3.2 × 2.4'}, ref='Meteosat')
def f(m):
    m.lathe('cellk', [(1.6, -.9), (1.6, .9)], n=56); m.lathe('alu', [(1.6, .9), (0, .92)], n=44); m.lathe('gold', [(0, -.9), (1.6, -.9)], n=44); m.box('black', (1.58, .1, 0), (.1, .8, .55)); m.box('white', (1.6, .1, 0), (.04, .95, .7)); m.lathe('white', [(.75, .92), (.75, 1.25), (0, 1.25)], n=36); m.lathe('lgrey', [(.45, 1.25), (.45, 1.55), (0, 1.55)], n=30); [m.nozzle(pol(.8, t, -.9), (0, -1, 0), .1, .25) for t in (0, 3.14)]
@sat('metop', match=r'^METOP-[ABC]', dims={'size': '17.6 × 6.5 × 5.2'}, ref='MetOp')
def f(m):
    m.box('gold', (0, 0, 0), (6.0, 1.9, 2.4)); m.box('silver', (-2.0, 1.1, 0), (1.9, .35, 2.2)); m.box('silver', (.9, 1.05, .2), (1.3, .25, 1.6)); [m.box('white', (x, 0, 1.22), (.9, 1.2, .03), mats={'Z': 'osr'}) for x in (-1.6, -.2, 1.3)]
    for x, z, h in ((2.4, .4, .8), (1.5, -.5, .6), (.4, .5, .7), (-.7, -.4, .5)): m.box(('white', 'gold', 'blackmli', 'silver')[int(h * 10) % 4], (x, -.95 - h / 2, z), (.7, h, .8)); m.cyl('black', (x, -.95 - h, z), (x, -1.0 - h, z), .25)
    for a in (-1, 0, 1): m.box('blackmli', (-1.6 + a * .1, -1.4, a * 1.35), (2.4, .06, .35), (a * 45, 0, 0) if a else None)                                                                                                    # ASCAT 散射計天線
    m.dish('white', (2.6, -1.3, -.9), (0, -1, 0), .4, .1); m.tube('grey', [(-2.9, .6, -.6), (-3.9, 1.6, -1.4)], .06); m.box('white', (-3.9, 1.65, -1.45), (.4, .3, .6)); [m.panel((-4.8 - i * 1.2, 1.7, -3.0), 1.14, 5.0, (0, 0, 0), front='cellk', cell=.45) for i in range(8)]; m.cyl('gold', (3.0, 0, .4), (3.6, 0, .4), .35, capm='black')
def jpss(m, big):
    m.box('gold', (0, 0, 0), (4.0, 1.4, 1.7)); m.box('white', (0, .75, 0), (3.9, .1, 1.6)); m.box('osr', (0, 0, .86), (3.2, 1.0, .02)); m.box('blackmli', (1.5, -1.05, .1), (.9, .75, 1.2)); m.cyl('black', (1.5, -1.42, .1), (1.5, -1.45, .1), .3); m.box('white', (.4, -1.0, -.2), (.9, .6, .9)); m.box('gold', (-.6, -.95, .3), (.8, .5, .7)); m.box('silver', (-1.4, -1.0, 0), (.6, .6, .8)); m.cyl('white', (-1.4, -1.3, 0), (-1.4, -1.5, 0), .2, capm='lens')
    m.tube('grey', [(-1.6, .8, .4), (-1.6, 1.6, .5)], .05); m.dish('white', (-1.6, 1.65, .5), (0, 1, 0), .3, .08) if big else m.dish('white', (-1.6, -1.5, .6), (0, -1, 0), .3, .08); m.tube('grey', [(-1.7, .3, -.85), (-2.0, .5, -1.6)], .06); [m.panel((-2.0, .5, -2.9 - i * 2.6), 2.1, 2.5, (0, 0, 0), front='cell', cell=.42) for i in range(3)]
@sat('jpss', match=r'^NOAA 2[01] ', dims={}, ref='NOAA-20')
def f(m): jpss(m, True)
@sat('suominpp', ['37849'], dims={}, ref='Suomi NPP')
def f(m): jpss(m, False)

# ---------- 地球觀測 ----------
@sat('terra', ['25994'], dims={'size': '6.8 × 3.5'}, ref='Terra (satellite)')
def f(m):
    m.box('gold', (0, 0, 0), (6.4, 1.9, 1.9)); [m.box('cellk', (-2.5 + i * 1.25, -.2, .96), (1.15, 1.3, .02)) for i in range(5)]; [m.box('osr', (-2.5 + i * 1.25, .1, -.96), (1.1, 1.2, .02)) for i in range(5)]
    for x, d in ((2.5, (.9, .8, 1.2)), (1.3, (1.0, .6, 1.3)), (0, (1.1, .75, 1.0)), (-1.4, (1.2, .5, 1.2)), (-2.6, (.8, .7, 1.0))): m.box('gold' if x > 0 else 'silver', (x, -.95 - d[1] / 2, 0), d); m.cyl('black', (x, -.95 - d[1], 0), (x, -.98 - d[1], 0), .25)
    m.box('gold', (3.4, -.5, 0), (.5, 1.3, 1.6), (0, 0, 20)); m.tube('gold', [(1.0, .95, 0), (1.0, 2.4, .3)], .07); m.box('gold', (1.0, 2.5, .3), (.5, .35, .5)); m.dish('white', (1.0, 2.7, .3), (0, 1, .2), .65, .17, feed=.45)
    m.tube('grey', [(-2.0, .5, -.95), (-2.0, .9, -2.0)], .08); m.box('gold', (-2.0, .9, -2.2), (5.0, .1, .4)); m.panel((-2.0, .92, -5.9), 4.9, 7.0, seg=1, cell=.6)
@sat('landsat89', match=r'^LANDSAT [89]$', dims={'bus': '4.6 × 3 × 3'}, ref='Landsat 9')
def f(m):
    m.cyl('silver', (-1.2, 0, 0), (.9, 0, 0), 1.0, n=6, flat=True); m.box('blackmli', (0, .7, 0), (1.5, .4, 1.4)); m.box('silver', (1.3, -.3, .1), (1.1, 1.2, 1.2)); m.box('white', (1.35, -1.15, .1), (.9, .6, .9)); m.lathe('silver', [(.45, 0), (.65, .75)], (1.35, -1.3, .1), (.25, -1, 0), 4) ; m.cyl('black', (1.35, -1.42, .1), (1.35, -1.46, .1), .33); m.box('white', (-.2, -1.0, .55), (.8, .5, .7)); m.cyl('lens', (-.2, -1.26, .55), (-.2, -1.28, .55), .2)
    m.dish('white', (-.9, -1.0, -.4), (0, -1, 0), .3, .08); m.cyl('grey', (-.4, .1, -.9), (-.4, .1, -1.5), .08); m.box('white', (-.4, .1, -1.75), (2.6, .06, .45)); [m.panel((-.4, .1, -3.05 - i * 2.35), 2.6, 2.28, cell=.38, frame='white') for i in range(4)]
@sat('envisat', ['27386'], dims={'size': '26 × 10 × 5'}, ref='Envisat')
def f(m):
    m.box('amber', (0, 0, 0), (9.6, 2.6, 2.7)); m.box('silver', (-4.0, 0, 0), (1.8, 2.7, 2.8)); m.box('carbon', (1.2, -1.65, 1.0), (1.3, .15, 10.0), (0, 90, 0) if 0 else None); [m.box('lgrey', (1.2, -1.74, -3.8 + i * 1.92), (1.24, .03, 1.85)) for i in range(5)]                                                       # ASAR 雷達天線 10 m
    for x, z, d in ((4.0, .5, (1.0, 1.2, 1.1)), (3.0, -.6, (.9, .9, 1.0)), (4.2, -.8, (.7, .7, .8)), (-.6, .6, (1.0, .6, .9)), (-1.8, -.5, (.9, .8, 1.0))): m.box('silver', (x, -1.3 - d[1] / 2, z), d); m.cyl('black', (x, -1.3 - d[1], z), (x, -1.33 - d[1], z), .28)
    m.dish('white', (-2.8, -1.8, .5), (0, -1, 0), .6, .15, feed=.4); m.box('blackmli', (3.6, 1.7, 0), (1.6, .8, 1.6)); m.cyl('white', (2.2, 1.3, .6), (2.2, 2.1, .6), .3, capm='lens'); m.cyl('grey', (-5.0, .3, 0), (-6.8, .3, 0), .12); [m.panel((-7.4 - i * 1.02, .3, 0), .98, 4.97, front='cellk', cell=.45) for i in range(14)]
@sat('ers', ['21574', '23560'], dims={'span': '11.7', 'antenna': '10'}, ref='European Remote-Sensing Satellite')
def f(m):
    m.box('silver', (0, .9, 0), (1.9, 2.0, 1.8)); m.box('gold', (0, -.9, 0), (2.0, 1.7, 1.9)); m.box('white', (0, -2.5, .7), (1.0, .12, 10.0), (0, 0, 0)) ; [m.box('lgrey', (0, -2.57, .7 - 4 + i * 2), (.95, .02, 1.9)) for i in range(5)]
    for s in (1, -1): m.box('white', (1.2, -2.6, .7 + s * 2.1), (.12, .35, 3.6), (0, s * 35, 0)); m.cyl('grey', (0, -1.75, s * .6), (0, -2.45, .7 + s * .6), .04)
    m.box('white', (1.0, -2.6, .7), (.12, .35, 2.3)); m.dish('white', (-.9, -1.9, .6), (0, -1, 0), .6, .15, feed=.4); m.dish('white', (-.9, -1.9, -.6), (0, -1, 0), .3, .07); m.cyl('grey', (0, 1.9, 0), (0, 2.3, 0), .1); [m.panel((0, 2.35, s * 3.0), 2.4, 5.7, cell=.4, seg=1) for s in (1, -1)]
@sat('sentinel1', match=r'^SENTINEL-1', dims={'bus': '3.9 × 2.6 × 2.5', 'span': '21', 'antenna': '12.3'}, ref='Sentinel-1')
def f(m):
    m.box('amber', (0, 0, 0), (1.3, 2.4, 2.2)); m.cyl('white', (0, 1.2, 0), (0, 1.32, 0), .75, n=30); m.box('white', (.68, .1, 0), (.03, 1.6, 1.4), mats={'X': 'osr'}); [m.cyl('blue', (-.7, y, .5), (-1.05, y + .1, .7), .09, capm='lens') for y in (.3, -.4)]
    m.box('lgrey', (0, -1.5, 0), (12.3, .12, .9), (0, 0, 0)); [m.box('white', (-4.92 + i * 2.46, -1.57, 0), (2.4, .02, .86)) for i in range(5)]; [m.tube('white', [(s * .5, -.9, q), (s * 3.6, -1.44, q)], .035) for s in (1, -1) for q in (.3, -.3)]
    zwings(m, 2.4, 8.1, 1.3, y=.4, seg=5, yoke=1.3, style='V', front='cellk', cell=.32); m.dish('white', (-.4, -1.25, 1.0), (0, -1, .3), .2, .05)
@sat('sentinel2', match=r'^SENTINEL-2', dims={'bus': '3.4 × 1.8 × 2.35'}, ref='Sentinel-2')
def f(m):
    m.box('amber', (-.7, 0, 0), (1.9, 1.6, 1.8)); m.box('gold', (1.0, 0, 0), (1.5, 2.1, 2.1)); m.box('amber', (1.75, -.2, 0), (.15, 1.4, 1.8)); m.box('black', (1.1, -1.06, 0), (.9, .03, 1.3)); m.box('gold', (.62, -1.15, 0), (.08, .25, 1.5)); m.cyl('dark', (-1.85, 0, 0), (-1.65, 0, 0), .75, n=32)
    m.box('cellk', (-.7, 0, .92), (1.0, .7, .02)); [m.cyl('white', (-.5, y, .9), (-.35, y + .1, 1.4), .11, n=16, capm='lens') for y in (.5, -.45)]; m.box('osr', (.9, .3, 1.07), (1.0, 1.0, .02)); m.box('gold', (-.9, .85, .3), (.5, .2, .5)); m.dish('white', (-.9, -.9, .3), (0, -1, 0), .2, .05)
    m.cyl('grey', (-.9, 0, -.9), (-.9, 0, -1.25), .08); [m.panel((-.9, 0, -2.15 - i * 1.95), 2.0, 1.8, cell=.3) for i in range(3)]
@sat('sentinel3', match=r'^SENTINEL-3', dims={'bus': '3.71 × 2.20 × 2.21'}, ref='Sentinel-3')
def f(m):
    m.box('blackmli', (0, 0, 0), (3.4, 1.9, 2.0)); m.box('grey', (1.4, .3, 0), (.9, 1.3, 2.1)); [m.box('osr', (x, .2, 1.02), (.75, 1.2, .02)) for x in (-1.1, -.2, .7)]; m.dish('white', (-1.1, -1.05, 0), (0, -1, 0), .6, .15, feed=.4); m.box('grey', (.3, -1.15, .3), (.9, .45, .8)); m.cyl('black', (.3, -1.38, .3), (.3, -1.41, .3), .25); m.box('gold', (1.3, -1.1, -.2), (.8, .4, 1.0)); m.dish('gold', (1.9, -.9, .5), (.5, -1, 0), .4, .1); m.cyl('tan', (-1.72, .1, .2), (-1.78, .1, .2), .35, n=24)
    m.tube('white', [(-.6, .3, -1.0), (-.9, .3, -1.5), (-.6, .3, -1.9)], .05); m.tube('white', [(.0, .3, -1.0), (.3, .3, -1.5), (0, .3, -1.9)], .05); [m.panel((-.3, .3, -2.85 - i * 1.85), 2.4, 1.78, cell=.42) for i in range(3)]
@sat('formosat5', ['42920'], dims={'size': '2.8 × 1.6'}, ref='Formosat-5')
def f(m):
    m.cyl('gold', (0, .1, 0), (0, 1.0, 0), .62, n=8, flat=True); m.lathe('gold', [(.5, .1), (.72, -.35), (.72, -1.2)], n=36); m.lathe('black', [(.68, -1.2), (.68, -.4), (0, -.4)], n=36); m.ring('amber', (0, -1.15, 0), (0, 1, 0), .72, .03, 36); m.cyl('lens', (0, -.5, 0), (0, -.48, 0), .4, n=30)
    m.box('gold', (0, 1.15, 0), (.7, .3, .7)); [m.cyl('white', (x, 1.3, z), (x * 1.6, 1.75, z * 1.4), .09, .13, n=16, capm='black') for x, z in ((.15, .15), (-.12, .2), (0, -.2))]; m.box('white', (.45, 1.05, -.35), (.25, .3, .25))
    for s in (1, -1): m.cyl('grey', (0, .35, s * .55), (0, .35, s * .8), .04); m.panel((0, .35, s * 1.5), 1.75, 1.4, cell=.3)
@sat('formosat8', ['66666'], dims={}, ref='FORMOSAT-8')
def f(m):
    m.cyl('gold', (0, .0, 0), (0, .95, 0), .6, n=8, flat=True); m.lathe('blackmli', [(.52, 0), (.6, -.25), (.6, -1.35)], n=36); m.lathe('black', [(.56, -1.35), (.56, -.4), (0, -.4)], n=36); m.cyl('lens', (0, -.45, 0), (0, -.43, 0), .36, n=30); m.cyl('alu', (0, .95, 0), (0, 1.0, 0), .5, n=30)
    [tracker(m, (x, .95, z), (x * 2, 1, z * 2), .08, .3) for x, z in ((.25, .2), (-.25, .2), (0, -.3))]; m.box('white', (.5, .5, 0), (.12, .4, .5), mats={'X': 'osr'}); m.dish('white', (-.45, -.2, .35), (-.3, -1, .2), .12, .03)
    for s in (1, -1): m.cyl('grey', (0, .5, s * .52), (0, .5, s * .75), .035); [m.panel((0, .5, s * (1.12 + i * .78)), 1.45, .74, cell=.29) for i in (0, 1)]
@sat('formosat7', match=r'^FORMOSAT 7-', dims={'bus': '1.0 × 1.25 × 1.25'}, ref='COSMIC-2')
def f(m):
    m.box('white', (0, 0, 0), (1.25, 1.25, 1.0)); [m.cyl('white', (.72, -.42 + i * .28, -.24 + k * .24), (.95, -.42 + i * .28, -.24 + k * .24), .075, n=12) for i in range(4) for k in range(3)]; m.box('white', (.68, 0, 0), (.1, 1.15, .75)); [m.cyl('white', (-.72, -.42 + i * .28, -.24 + k * .24), (-.95, -.42 + i * .28, -.24 + k * .24), .075, n=12) for i in range(4) for k in range(3)]; m.box('white', (-.68, 0, 0), (.1, 1.15, .75))      # TGRS 掩星天線
    m.cyl('white', (.1, .62, 0), (.1, 1.0, 0), .09, n=16); m.cyl('gold', (.2, -.4, .5), (.2, -.4, .54), .2, n=22); m.cyl('red', (.24, -.4, .54), (.24, -.4, .56), .07); m.cyl('grey', (-.3, -.62, 0), (-.3, -.75, 0), .13, capm='lens')
    for s in (1, -1): [m.cyl('grey', (x, .1, s * .5), (x, .1, s * .72), .03) for x in (-.15, .15)]; m.box('carbon', (0, .1, s * .9), (.8, .03, .3)); m.panel((0, .1, s * 1.55), 1.25, .95, front='cellk', back='red', frame='red', cell=.25)
@sat('triton', ['58017'], dims={}, ref='Triton (satellite)')
def f(m):
    m.box('gold', (0, 0, 0), (1.0, 1.1, 1.0)); m.box('white', (0, -.56, 0), (.95, .03, .95)); [m.box('white', (x, -.6, 0), (.42, .06, .8)) for x in (-.24, .24)]; [m.cyl('gold', (-.24 + .48 * (i % 2), -.63, -.28 + .28 * (i // 2)), (-.24 + .48 * (i % 2), -.65, -.28 + .28 * (i // 2)), .08) for i in range(6)]; m.cyl('white', (.2, .55, .2), (.2, .75, .2), .08, capm='lens'); m.box('osr', (.51, .1, 0), (.02, .7, .7)); m.cyl('white', (0, .55, -.2), (0, .62, -.2), .12)
    for s in (1, -1): m.cyl('grey', (0, .3, s * .5), (0, .3, s * .75), .03); m.panel((0, .3, s * 1.35), 1.1, 1.15, cell=.28)
