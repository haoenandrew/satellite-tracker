"""地球衛星 B:天文與科學衛星、雷達衛星、經典老衛星、常見的火箭殘骸。"""
import math
from parts import *
from sats_a import sat, zwings, pol

# ---------- 天文 / 科學(zenith:鏡筒朝天頂,只是示意;真實指向隨觀測目標改變) ----------
@sat('sdo', ['36395'], mode='sun', dims={}, ref='Solar Dynamics Observatory')
def f(m):
    m.box('blackmli', (0, -.4, 0), (2.0, 2.6, 2.0)); m.box('silver', (0, -1.75, 0), (2.1, .1, 2.1)); m.nozzle((0, -1.8, 0), (0, -1, 0), .22, .55); m.box('gold', (0, .95, 0), (2.0, .1, 2.0))
    for i in range(4): m.cyl('gold', (-.75 + i * .5, .9, .45), (-.75 + i * .5, 2.3, .45), .15, n=20, capm='lens'); m.box('white', (-.75 + i * .5, 2.42, .68), (.3, .22, .04)); m.cyl('white', (-.75 + i * .5, 1.2, .45), (-.75 + i * .5, 1.35, .45), .19, n=20)
    m.box('white', (.4, 1.3, -.5), (.7, .7, .6)); m.box('gold', (-.5, 1.25, -.5), (.6, .55, .5))
    for s in (1, -1):                                                                                                                  # 缺角的太陽能板(避免擋到天線)
        P = [(1.05, -.7), (2.0, -1.2), (3.1, -.9), (3.1, .9), (2.0, 1.2), (1.05, .7)]; P = [(s * x, z) for x, z in P]; c = V(s * 2.1, .72, 0)
        for i in range(6): a, b = P[i], P[(i + 1) % 6]; A, B = V(a[0], .72, a[1]), V(b[0], .72, b[1]); U = [((q[0] - c[0]) / .5, (q[2] - c[2]) / .5) for q in (c, A, B)]; m.add('cell', [c, A, B], [(0, 1, 0)] * 3, U, [0, 1, 2]); D = V(0, -.03, 0); m.add('panelback', [c + D, A + D, B + D], [(0, -1, 0)] * 3, U, [0, 1, 2]); m.cyl('grey', A, B, .015, n=5)
    for s in (1, -1): m.cyl('grey', (0, -1.3, s * 1.0), (0, -1.5, s * 2.4), .05); m.dish('white', (0, -1.5, s * 2.5), (0, -.6, s), .37, .1, feed=.25)
@sat('fermi', ['33053'], mode='zenith', dims={'size': '2.8 × 2.5'}, ref='Fermi Gamma-ray Space Telescope')
def f(m):
    m.box('whitemli', (0, .75, 0), (1.8, 1.0, 1.8), taper=.96); m.box('gold', (0, -.45, 0), (1.5, 1.35, 1.5)); m.box('white', (.78, -.4, 0), (.05, 1.3, 1.6), mats={'X': 'osr'}); m.box('white', (-.78, -.4, 0), (.05, 1.3, 1.6), mats={'x': 'osr'})
    for i in range(6): m.cyl('white', (-.5 + (i % 3) * .5, -.35 - (i // 3) * .45, .76), (-.5 + (i % 3) * .5, -.35 - (i // 3) * .45, .86), .1, n=16)
    zwings(m, 1.9, 5.4, 1.6, y=-.4, seg=4, yoke=1.1, style='V', cell=.4); m.tube('grey', [(.3, -1.1, .3), (.5, -1.6, .5)], .04); m.dish('white', (.5, -1.65, .5), (.2, -1, .2), .3, .08)
@sat('nustar', ['38358'], mode='zenith', dims={'size': '10.9 × ⌀1.2'}, ref='NuSTAR')
def f(m):
    m.box('gold', (0, -5.0, 0), (1.0, .7, .9)); m.box('gold', (0, 5.1, 0), (1.3, .8, .95)); m.truss('white', (0, -4.65, 0), (0, 4.7, 0), .2, 44, .012)
    for x in (-.36, .36): m.cyl('gold', (x, 5.1, 0), (x, 5.7, 0), .3, n=28); [m.lathe('lgrey', [(r, 5.6), (r, 5.72)], (x, 0, 0), n=26) for r in (.1, .16, .22, .28)]; m.cyl('dark', (x, -4.7, 0), (x, -4.5, 0), .1, capm='lens'); [m.box('dark', (x, 5.73, 0), (.6, .02, .03), (0, a, 0)) for a in (0, 60, 120)]
    m.cyl('white', (0, 5.5, -.45), (0, 5.9, -.45), .1, capm='black'); m.cyl('grey', (0, -5.0, -.45), (0, -5.0, -.9), .04); [m.panel((0, -5.0, -1.25 - i * .66), 1.2, .62, cell=.3) for i in range(5)]
def xray(m, L):
    m.cyl('gold', (0, -L / 2, 0), (0, -L / 2 + 2.6, 0), 1.15, n=8, flat=True); m.cyl('gold', (0, -L / 2 + 2.6, 0), (0, L / 2 - 1.0, 0), .85, n=8, flat=True); m.box('gold', (0, L / 2 - .7, 0), (1.7, .7, 1.3))
    for x in (-.4, .4): m.cyl('gold', (x, L / 2 - .5, 0), (x, L / 2 + .3, 0), .36, n=26); m.cyl('black', (x, L / 2 + .3, 0), (x, L / 2 + .31, 0), .33, n=26)
    for i in range(8): a = 45 * i + 22.5; r = rot(0, a, 0); m.box('osr' if i % 2 else 'white', r @ V(0, -L / 2 + 1.2, 1.07), (.7, 1.5, .03), (0, a, 0))
    for s in (1, -1): m.cyl('grey', (0, -L / 2 + 2.2, s * 1.0), (0, -L / 2 + 2.2, s * 1.5), .05); [m.panel((0, -L / 2 + 2.2, s * (2.1 + i * 1.18)), 2.3, 1.12, (0, 0, 0), front='cellk', cell=.38) for i in range(3)]
    [tracker(m, (x, -L / 2 + 2.7, .8), (x, .4, 1)) for x in (-.4, .4)]
@sat('xrism', ['57800'], mode='zenith', dims={'length': '7.9'}, ref='X-Ray Imaging and Spectroscopy Mission')
def f(m): xray(m, 7.6)
@sat('hitomi', ['41337'], mode='zenith', dims={'length': '14 / 8.6'}, ref='Hitomi (satellite)', omit=('2016 年 3 月已解體,模型是解體前的樣子', 'broke up in March 2016; shown as it was before'))
def f(m): xray(m, 8.0); m.truss('white', (0, -4.0, 0), (0, -9.6, 0), .3, 14, .015); m.box('gold', (0, -9.8, 0), (1.3, .4, 1.0))
@sat('xmm', ['25989'], mode='zenith', dims={'length': '10', 'span': '16'}, ref='XMM-Newton')
def f(m):
    m.cyl('blackmli', (0, -5.0, 0), (0, -3.5, 0), 1.1, n=8, flat=True); m.lathe('blackmli', [(.95, -3.5), (.9, 2.6)], n=36); m.box('gold', (0, 3.5, 0), (2.5, 1.9, 2.5), taper=.96); [m.cyl('white', (.55 * math.sin(t), 4.45, .55 * math.cos(t)), (.55 * math.sin(t), 5.0, .55 * math.cos(t)), .4, n=28, capm='black') for t in (0, 2.09, 4.19)]
    m.lathe('white', [(.4, -5.0), (.75, -5.5)], (0, 0, 0), n=26); zwings(m, 2.1, 5.9, 1.95, y=3.3, seg=3, yoke=.85, style='V', cell=.48); [m.ring('dark', (0, y, 0), (0, 1, 0), .94, .02, 34) for y in (-2, -.5, 1)]
@sat('swot', ['54754'], dims={'size': '14.9 × 5 × 5'}, ref='Surface Water and Ocean Topography')
def f(m):
    m.box('gold', (0, .9, 0), (1.3, 1.5, 1.4)); m.box('blue', (0, -.6, 0), (1.2, 1.4, 1.3)); m.box('osr', (.62, -.6, 0), (.02, 1.2, 1.1)); m.dish('gold', (0, -1.6, .2), (0, -1, 0), .55, .16, back='gold', feed=.38); m.cyl('gold', (0, 1.65, 0), (0, 1.8, 0), .55, n=30)
    for s in (1, -1):                                                                                                                  # 10 m 干涉儀長臂 + 兩端反射陣列天線(沿飛行方向的垂直軸)
        m.box('gold', (.2, .3, s * 2.9), (.16, .16, 4.4)); m.box('gold', (.2, -.35, s * 5.1), (2.6, .06, .5), (0, 0, 0)); m.box('lgrey', (.2, -.39, s * 5.1), (2.5, .02, .45)); m.cyl('gold', (.2, .3, s * 5.0), (.2, -.35, s * 5.1), .04)
        m.tube('white', [(s * .6, .6, 0), (s * 1.6, .7, 0)], .04); [m.panel((s * (2.35 + i * 1.53), .7, 0), 1.48, 2.6, cell=.37) for i in range(4)]
@sat('smap', ['40376'], dims={'bus': '1.5 × 0.9 × 0.9', 'dish': '6'}, ref='Soil Moisture Active Passive')
def f(m):
    m.box('gold', (0, 0, 0), (.95, 1.3, .95)); m.cyl('gold', (0, .65, 0), (0, 1.1, 0), .5, .4, n=26); m.lathe('white', [(.12, 0), (.28, .5)], (.1, 1.1, 0), (.35, 1, 0), 24); [m.panel((0, -.45, (i - 1) * 1.65), 1.5 if i == 1 else 1.5, 1.6, (0, 0, 0) if 0 else (0, 0, -90), cell=.3) for i in range(3)] if 0 else [m.panel((-.55, -.4, (i - 1) * 1.65), 1.4, 1.6, (0, 0, 90), cell=.3) for i in range(3)]
    m.tube('gold', [(-.3, .9, 0), (-1.5, 1.6, 0), (-2.2, 4.6, 0)], .07); n = 24; c = V(.8, 4.9, 0)                                        # 6 m 網狀旋轉天線
    with m.at(c, rot(0, 0, -8)):
        m.lathe('kapton', [(3.0 * i / 8, .55 * (i / 8) ** 2) for i in range(9)], n=n); m.lathe('panelback', [(3.0 * i / 8, .55 - .55 * (1 - (i / 8) ** 2) * -.55) for i in range(9)], n=n)
        for i in range(n): a, b = [2 * math.pi * (i + k) / n for k in (0, 1)]; m.cyl('dark', pol(3.0, a, .55), pol(3.0, a, 1.05), .018, n=5); m.cyl('dark', pol(3.0, a, 1.05), pol(3.0, b, 1.05), .018, n=5); m.cyl('dark', pol(3.0, a, .55), pol(3.0, b, .55), .018, n=5); m.cyl('dark', pol(3.0, a, .55), pol(3.0, b, 1.05), .012, n=4)
@sat('gpm', ['39574'], dims={'size': '13 × 6.5 × 5'}, ref='Global Precipitation Measurement')
def f(m):
    m.box('gold', (0, 0, 0), (3.6, 1.6, 2.2)); m.box('silver', (-.9, -1.1, 0), (2.4, .6, 2.4)); m.box('white', (-.9, -1.42, 0), (2.3, .04, 2.3)); m.cyl('white', (2.3, -.2, 0), (2.3, -1.0, 0), .5, n=28); m.cyl('grey', (2.0, -.9, 0), (2.7, .6, 0), .04); m.dish('white', (2.9, .9, 0), (-.5, -1, 0), .6, .16)
    m.cyl('grey', (-.3, .8, .4), (-.3, 2.2, .8), .04); m.dish('white', (-.3, 2.25, .8), (0, 1, 0), .6, .15, feed=.4)
    for s in (1, -1): m.cyl('grey', (0, .4, s * 1.1), (0, .4, s * 1.8), .06); [m.panel((0, .4, s * (2.6 + i * 1.6)), 2.4, 1.52, (s * 0, 0, 0), cell=.4) for i in range(3)]
@sat('cryosat2', ['36508'], dims={'size': '4.60 × 2.40 × 2.20'}, ref='CryoSat-2')
def f(m):
    m.box('gold', (0, -.1, 0), (4.4, .9, 1.3)); [m.cyl('white', (1.75, -.65, z), (1.75, -.55, z), .55, n=30) for z in (-.58, .58)]; [m.dish('white', (1.7, -.62, z), (0, -1, 0), .56, .14, feed=.38) for z in (-.58, .58)]
    for s in (1, -1): m.panel((0, .55, s * .62), 4.5, 1.45, (s * 42, 0, 0), front='cell', cell=.36, seg=1)                                # 屋頂型固定太陽能板
    m.box('gold', (0, .3, 0), (4.2, .7, .7)); m.box('white', (-1.8, -.65, 0), (.5, .2, .6)); m.cyl('white', (-2.2, 0, 0), (-2.4, 0, 0), .4, n=26); m.cyl('gold', (0, -.55, 0), (0, -.72, 0), .12)
@sat('swarm', match=r'^SWARM [ABC]$', dims={'length': '9.1'}, ref='Swarm (spacecraft)')
def f(m):
    P = lambda x: [V(x, -.35, -.75), V(x, -.35, .75), V(x, .5, .2), V(x, .5, -.2)]; A, B = P(-1.2), P(3.0); m.quad('gold', *A); m.quad('gold', *B[::-1]); m.quad('gold', A[0], B[0], B[1], A[1])
    for i, k in ((1, 2), (3, 0)): m.quad('cell', A[i], B[i], B[k], A[k], uv=(9, 2))
    m.quad('white', A[2], B[2], B[3], A[3]); m.truss('dark', (-1.2, .1, 0), (-6.0, .1, 0), .1, 22, .01); m.box('white', (-3.6, .1, 0), (.4, .25, .3)); m.box('white', (-6.0, .1, 0), (.25, .2, .2)); m.box('lgrey', (3.02, .1, 0), (.05, .5, .5)); m.cyl('white', (1.0, -.35, 0), (1.0, -.5, 0), .1)

# ---------- 雷達 / 對地 ----------
@sat('saocom', match=r'^SAOCOM', dims={'antenna': '10 × 3.5'}, ref='SAOCOM')
def f(m):
    m.cyl('whitemli', (-1.6, 0, 0), (1.9, 0, 0), .75, n=6, flat=True); m.box('white', (0, 0, 0), (.6, 1.4, 1.3)); [m.box('carbon', ((i - 3) * 0, -1.15, (i - 3) * 1.44), (3.5, .1, 1.4)) for i in range(7)]; [m.box('lgrey', (q, -1.21, (i - 3) * 1.44), (.75, .02, 1.3)) for i in range(7) for q in (-1.3, -.43, .43, 1.3)]
    [m.cyl('grey', (x, -.6, 0), (x, -1.1, 0), .06) for x in (-1, 1)]; m.cyl('grey', (1.2, .6, 0), (1.2, 1.4, 0), .06); [m.panel((1.2 , 1.45, (i - 1) * 1.65), 2.6, 1.6, front='cellk', cell=.43) for i in range(3)]; m.dish('white', (-1.5, -.8, .5), (0, -1, 0), .2, .05)
@sat('cosmoskymed', match=r'^(COSMO-SKYMED|CSG-)', dims={'antenna': '5.7 × 1.4'}, ref='COSMO-SkyMed')
def f(m):
    m.box('gold', (0, .1, 0), (3.2, 1.4, 1.4)); m.box('lgrey', (0, -.85, 0), (5.7, .16, 1.4)); [m.box('white', (-2.28 + i * 1.14, -.94, 0), (1.1, .02, 1.35)) for i in range(5)]; m.box('silver', (0, .82, 0), (2.8, .04, 1.2)); m.box('osr', (0, .1, .71), (2.4, 1.0, .02)); [m.cyl('gold', (x, -.6, 0), (x, -.8, 0), .1) for x in (-1.2, 1.2)]; m.cyl('white', (-1.6, .2, 0), (-1.8, .2, 0), .45, n=28)
    zwings(m, 1.3, 3.9, 1.5, y=.4, x=-.5, seg=4, yoke=.6, front='cellk', cell=.38)
@sat('alos', ['28931'], dims={'span': '27'}, ref='Advanced Land Observation Satellite')
def f(m):
    m.box('gold', (0, 0, 0), (4.5, 3.4, 3.2)); m.box('silver', (1.2, 1.9, 0), (2.0, .5, 2.6)); m.box('lgrey', (.4, -2.4, .2), (3.1, .12, 8.9)); [m.box('white', (.4, -2.47, -3.35 + i * 2.23), (3.0, .02, 2.15)) for i in range(4)]; [m.cyl('white', (1.6, -1.7, x), (1.6, -2.2, x * 1.2), .3, n=22, capm='black') for x in (-1.0, 0, 1.0)]; m.cyl('grey', (-1.0, .5, -1.6), (-1.0, .5, -3.0), .1); [m.panel((-1.0, .5, -3.9 - i * 2.2), 3.1, 2.13, cell=.52) for i in range(9)]; m.dish('white', (-1.5, 1.9, .8), (0, 1, 0), .5, .13)
@sat('alos2', match=r'^ALOS-[24]', dims={'antenna': '9.9 × 2.9', 'span': '16.5'}, ref='ALOS-2')
def f(m):
    m.box('gold', (0, 0, 0), (3.6, 1.8, 1.7)); m.box('lgrey', (0, -1.4, 0), (9.9, .14, 2.9)); [m.box('white', (-3.96 + i * 1.98, -1.48, 0), (1.93, .02, 2.85)) for i in range(5)]; [m.tube('grey', [(s * 1.6, -.7, q), (s * 3.4, -1.32, q)], .04) for s in (1, -1) for q in (-.6, .6)]; m.box('osr', (0, 0, .86), (2.8, 1.3, .02)); m.box('silver', (0, .92, 0), (3.2, .04, 1.4)); zwings(m, 1.7, 6.5, 2.1, y=.4, seg=3, yoke=.85, style='V', cell=.52, front='cellk'); m.dish('white', (1.5, -1.0, 1.0), (0, -1, .3), .25, .06)
@sat('gcomw', ['38337'], dims={'size': '5.1 × 17.5 × 3.4', 'dish': '2.0'}, ref='Global Change Observation Mission')
def f(m):
    m.box('gold', (0, 0, 0), (2.8, 1.6, 1.8)); m.box('osr', (0, 0, .91), (2.0, 1.1, .02)); [m.box('white', (-.9 + i * .6, .81, .3), (.4, .02, .5)) for i in range(4)]; m.box('gold', (1.7, .3, 0), (1.0, 1.2, 1.2)); m.cyl('gold', (1.9, .9, 0), (1.9, 1.5, 0), .6, n=28); m.dish('white', (2.7, 2.4, 0), (-.75, -1, 0), 1.0, .28, back='lgrey'); [m.cyl('dark', (1.7, 1.5, z), (2.5, 2.5, z * 1.8), .025) for z in (-.35, .35)]; m.box('dark', (1.6, 1.6, 0), (.35, .2, .8))
    zwings(m, 3.2, 5.5, 2.4, y=.1, x=-.6, seg=4, yoke=2.3, style='V', cell=.48)
@sat('adeos2', ['27597'], dims={}, ref='ADEOS II')
def f(m):
    m.box('gold', (0, 0, 0), (5.0, 3.0, 3.2)); m.box('silver', (1.6, -1.9, .4), (1.4, .9, 1.6)); m.box('white', (-.4, -1.8, -.5), (1.2, .7, 1.2)); m.cyl('gold', (2.2, 1.5, 0), (2.2, 2.2, 0), .7, n=26); m.dish('white', (3.1, 3.0, 0), (-.75, -1, 0), 1.0, .28); m.cyl('white', (-1.6, -1.5, .3), (-1.6, -2.2, .3), .35, capm='lens'); [m.cyl('lgrey', (-.8, -1.5, s * 1.3), (-.8, -2.6, s * 1.7), .1) for s in (1, -1)]; m.dish('white', (-.8, -2.6, .0), (0, -1, 0), .5, .13); m.cyl('grey', (-1.8, .3, -1.6), (-1.8, .3, -3.0), .1); m.panel((-1.8, .3, -14.4), 3.0, 22.6, cell=.6)
@sat('seasat', ['10967'], dims={'antenna': '10.7 × 2.2'}, ref='Seasat')
def f(m):
    m.lathe('white', [(.76, 1.0), (.76, 5.8)], n=36); [m.box('dark', pol(.765, i * math.pi / 8, 3.4), (.04, 4.6, .02), (0, i * 22.5, 0)) for i in range(16)]; m.box('gold', (0, 6.6, 0), (1.3, 1.4, 1.3)); m.cyl('white', (0, 7.3, 0), (0, 7.9, 0), .45, .35, n=26); m.nozzle((0, 7.9, 0), (0, 1, 0), .35, .7)                                        # 阿金納節 B(留在軌道上)
    m.lathe('dark', [(.5, 1.0), (.35, .5), (.35, -3.8), (.5, -4.2)], n=20); m.lathe('gold', [(.5, -4.2), (.75, -4.6), (.75, -5.6), (.6, -5.9)], n=30); m.cyl('white', (0, -5.9, 0), (0, -6.1, 0), .55, n=30, capm='lgrey')
    with m.at((0, -3.6, 2.6), (35, 0, 0)): m.box('lgrey', (0, -.9, 0), (10.7, .1, 2.2)); [m.box('white', (-4.68 + i * 1.34, -.96, 0), (1.28, .02, 2.1)) for i in range(8)]
    for i in range(4): a = 45 + 90 * i; m.box('white', rot(0, a, 0) @ V(0, -3.7, -1.9) if 0 else rot(0, 150 + i * 20, 0) @ V(0, -3.5 - .15 * i, 1.8), (.14, .1, 3.0), (0, 150 + i * 20, 0))
    zwings(m, 1.4, 4.4, 1.5, y=6.6, seg=1, yoke=.8, cell=.4)

# ---------- 經典老衛星 ----------
def ball(m, R, mat, dots=None, n=48):
    m.sphere(mat, (0, 0, 0), R, n)
    if dots:
        N, r, dm = dots; g = math.pi * (3 - 5 ** .5)
        for i in range(N): y = 1 - 2 * (i + .5) / N; q = math.sqrt(1 - y * y); d = V(q * math.cos(g * i), y, q * math.sin(g * i)); m.lathe('dark', [(r * 1.18, 0), (0, 0)], d * R * 1.001, d, 10); m.lathe(dm, [(r, 0), (0, 0)], d * R * 1.004, d, 10)
@sat('lageos', ['8820', '22195'], dims={'size': '⌀0.60'}, ref='LAGEOS')
def f(m): ball(m, .3, 'copper', (210, .017, 'mirror'))
@sat('ajisai', ['16908'], dims={'size': '⌀2.15'}, ref='Ajisai (satellite)')
def f(m): ball(m, 1.075, 'lgrey', (318, .085, 'mirror'))
@sat('lcs1', ['900'], dims={'size': '⌀1.12'}, ref='Lincoln Calibration Sphere 1')
def f(m): ball(m, .56, 'mirror'); m.ring('alu', (0, 0, 0), (0, 1, 0), .559, .003, 48)
@sat('vanguard1', ['5'], mode='ecl', dims={'size': '⌀0.152'}, ref='Vanguard 1')
def f(m):
    m.sphere('steel', (0, 0, 0), .076, 30); [m.cyl('alu', V(*d) * .07, V(*d) * .38, .004, n=8) for d in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, 1, 0), (0, -1, 0))]
    for t in range(6): d = V(math.sin(t * 1.047 + .5) * .8, .6 if t % 2 else -.6, math.cos(t * 1.047 + .5) * .8); m.box('cellk', d * .077, (.03, .006, .03), align(d))
@sat('oao', ['3597', '6153'], mode='zenith', dims={'size': '3.0 × 2.1'}, ref='Orbiting Astronomical Observatory')
def f(m):
    m.cyl('alu', (0, -1.5, 0), (0, 1.5, 0), 1.05, n=8, flat=True); m.cyl('black', (0, 1.5, 0), (0, 1.52, 0), .55, n=30); m.lathe('white', [(.6, 1.5), (.6, 2.0)], n=30); [m.box('silver' if i % 2 else 'white', rot(0, 45 * i + 22.5, 0) @ V(0, 0, .98), (.7, 2.7, .02), (0, 45 * i + 22.5, 0)) for i in range(8)]
    for s in (1, -1): [m.panel((q * .8, .0, s * 2.2), 1.45, 2.3, (0, 0, 0) if 0 else (s * 34, 0, 0), cell=.36) for q in (1, -1)]; m.cyl('grey', (0, 0, s * .9), (0, 0, s * 1.3), .05)

# ---------- 火箭殘骸(姿態翻滾、未知,畫面上的方向只是示意) ----------
TUMBLE = ('姿態未知(殘骸通常在翻滾)', 'attitude unknown (debris usually tumbles)')
def stage(name, match, R, L, ref, body='white', nz=(.45, 1.0), n_nz=1, extra=None, taper=None, dims=None, ids=()):
    @sat(name, ids=ids, match=match, axis=(0, 0, 1), dims=dims if dims is not None else {'size': f'{L:g} × ⌀{2 * R:g}'}, ref=ref, omit=TUMBLE)
    def f(m):
        a = -L / 2; b = L / 2; m.lathe(body, [(R, a), (R, b)], d=(1, 0, 0), n=40); m.lathe('lgrey', [(0, a + R * .25), (R * .75, a + R * .08), (R, a)], d=(1, 0, 0), n=40); m.lathe('lgrey', [(R, b), (R * .8, b + R * .12), (R * .3, b + R * .2), (0, b + R * .2)], d=(1, 0, 0), n=40)
        for q in (.08, .5, .92): m.lathe('grey', [(R * 1.008, a + L * q), (R * 1.008, a + L * q + .06)], d=(1, 0, 0), n=40)
        for i in range(n_nz): t = 2 * math.pi * i / max(1, n_nz); o = 0 if n_nz == 1 else R * .45; m.nozzle((a + .12, o * math.sin(t), o * math.cos(t)), (-1, 0, 0), nz[0], nz[1], n=26)
        if extra: extra(m, a, b)
    return f
def x_sl16(m, a, b): [m.nozzle((a + .3, 1.35 * math.sin(t), 1.35 * math.cos(t)), (-1, 0, 0), .22, .7) for t in (.8, 2.36, 3.93, 5.5)]; m.lathe('dark', [(1.97, b - .9), (1.97, b - .2)], d=(1, 0, 0), n=40); [m.cyl('white', (a + .4, 1.95 * math.sin(t), 1.95 * math.cos(t)), (a + 1.6, 1.95 * math.sin(t), 1.95 * math.cos(t)), .14) for t in (0, 1.57, 3.14, 4.71)]
stage('sl16rb', r'^SL-16 R/B', 1.95, 10.4, 'Zenit-2', nz=(.75, 1.7), extra=x_sl16)
def x_sl8(m, a, b): [m.sphere('grey', (a + .2, 1.0 * math.sin(t), 1.0 * math.cos(t)), .3, 14) for t in (.4, 2.5, 4.6)]; m.box('grey', (0, 1.25, 0), (4.6, .22, .3)); m.box('grey', (0, -1.25, 0), (4.6, .22, .3))
stage('sl8rb', r'^SL-8 R/B', 1.2, 6.0, 'Kosmos-3M', body='lgrey', nz=(.5, 1.1), extra=x_sl8)
stage('sl3rb', r'^SL-3 R/B', 1.3, 2.8, 'Vostok-2M', body='green', nz=(.42, .9), extra=lambda m, a, b: [m.nozzle((a + .1, 1.0 * math.sin(t), 1.0 * math.cos(t)), (-1, 0, 0), .1, .3) for t in (.8, 2.36, 3.93, 5.5)], dims={'size': '⌀2.6'})
def x_sl14(m, a, b): m.ring('grey', (a + .1, 0, 0), (1, 0, 0), .85, .16, 30); [m.nozzle((a - .05, .95 * math.sin(t), .95 * math.cos(t)), (-1, 0, 0), .1, .28) for t in (0, 1.57, 3.14, 4.71)]
stage('sl14rb', r'^SL-14 R/B', 1.13, 2.4, 'Tsyklon-3', body='green', nz=(.45, .8), extra=x_sl14, dims={'size': '⌀2.25'})
def x_cen(m, a, b): m.nozzle((a + .1, 0, .72), (-1, 0, 0), .5, 1.5, n=26); m.nozzle((a + .1, 0, -.72), (-1, 0, 0), .5, 1.5, n=26); [m.sphere('gold', (a - .1, y, 0), .28, 14) for y in (.9, -.9)]; m.box('grey', (b - .4, 0, 0), (.5, 2.4, 2.4))
stage('centaurrb', r'^ATLAS CENTAUR', 1.525, 9.0, 'Centaur (rocket stage)', body='steel', nz=(.01, .01), extra=x_cen)
stage('h2arb', r'^H-2A R/B', 2.0, 9.2, 'H-IIA', body='orange', nz=(1.1, 2.4), extra=lambda m, a, b: (m.lathe('white', [(2.02, b - 1.6), (2.02, b)], d=(1, 0, 0), n=40), [m.sphere('grey', (a - .1, 1.5 * math.sin(t), 1.5 * math.cos(t)), .3, 14) for t in (.5, 2.6, 4.7)]))
stage('ariane4rb', r'^ARIANE 4\d\S* R/B', 1.3, 9.9, 'Ariane 4', body='white', nz=(.5, 1.2), extra=lambda m, a, b: [m.sphere('amber', (a - .05, .8 * math.sin(t), .8 * math.cos(t)), .25, 14) for t in (0, 2.1, 4.2)])
def x_a5(m, a, b): m.lathe('white', [(1.98, b), (2.7, b + .4), (2.7, b + 1.5)], d=(1, 0, 0), n=44); m.lathe('dark', [(2.66, b + 1.5), (0, b + 1.4)], d=(1, 0, 0), n=40)
stage('ariane5rb', r'^ARIANE 5 R/B', 1.98, 2.2, 'Ariane 5', body='gold', nz=(.6, 1.3), extra=x_a5, dims={'size': '⌀5.4'})
stage('cz4rb', r'^CZ-4[BC]? R/B', 1.45, 4.9, 'Long March 4B', nz=(.35, .8), n_nz=2)
stage('cz2crb', r'^CZ-2[CD] R/B', 1.675, 7.5, 'Long March 2C', nz=(.6, 1.4), extra=lambda m, a, b: [m.nozzle((a + .1, 1.2 * math.sin(t), 1.2 * math.cos(t)), (-1, 0, 0), .15, .5) for t in (0, 1.57, 3.14, 4.71)])
stage('delta2rb', r'^DELTA [12] R/B', 1.22, 5.9, 'Delta II', body='blue', nz=(.65, 1.6), extra=lambda m, a, b: m.lathe('white', [(1.23, a + 1.0), (1.23, a + 2.0)], d=(1, 0, 0), n=36))

# ---------- 台灣的早期衛星與 BIOMASS ----------
@sat('formosat2', ['28254'], dims={'size': '2.4 × 1.6'}, ref='Formosat-2')
def f(m):
    m.cyl('gold', (0, -.1, 0), (0, .75, 0), .78, n=6, flat=True); m.lathe('gold', [(.78, .75), (.45, 1.1), (0, 1.1)], n=6, flat=True); [m.box('osr', rot(0, 60 * i + 30, 0) @ V(0, .35, .685), (.5, .45, .02), (0, 60 * i + 30, 0)) for i in (0, 2, 4)]
    m.box('gold', (-.15, -.75, -.2), (.95, 1.2, .75)); m.box('black', (-.15, -1.36, -.2), (.7, .02, .55)); m.box('grey', (.45, -.4, .25), (.4, .55, .4)); m.cyl('grey', (.5, -.68, .25), (.5, -.9, .25), .13, n=18, capm='black'); m.cyl('grey', (.1, -.25, .42), (.1, -.25, .62), .14, n=18, capm='lens'); m.cyl('white', (.3, 1.05, .1), (.4, 1.5, .15), .02)
    for s in (1, -1): m.cyl('grey', (0, .3, s * .66), (0, .3, s * .9), .035); m.panel((0, .3, s * 1.75), 1.0, 1.7, cell=.34)
@sat('formosat3', match=r'^FORMOSAT-3 ', dims={'size': '⌀1.16 × 0.18'}, ref='Constellation Observing System for Meteorology, Ionosphere, and Climate')
def f(m):
    with m.at((0, 0, 0), (0, 0, 90)): m.cyl('gold', (0, -.09, 0), (0, .09, 0), .58, n=36, capm='alu'); m.lathe('blackmli', [(.585, -.05), (.585, .05)], n=36)                                                   # 圓盤形本體
    for s in (1, -1):
        m.cyl('grey', (0, 0, s * .56), (0, 0, s * .68), .03)
        with m.at((0, 0, s * 1.24)): m.cyl('panelback', (0, -.012, 0), (0, .012, 0), .56, n=36); m.panel((0, .02, 0), .78, .78, cell=.2, t=.01); [m.panel((x, .02, z), w, h, cell=.2, t=.01) for x, z, w, h in ((.45, 0, .1, .6), (-.45, 0, .1, .6), (0, .45, .6, .1), (0, -.45, .6, .1))]
    [m.box('white', (s * .11, y, 0), (.03, .22, .3)) for s in (1, -1) for y in (.2, -.2)]; m.cyl('grey', (0, .56, 0), (0, 2.3, 0), .012); m.box('white', (0, 2.33, 0), (.12, .08, .12)); m.cyl('white', (0, -.57, 0), (0, -.75, 0), .05)
@sat('biomass', ['63772'], dims={'dish': '12'}, ref='Biomass (satellite)')
def f(m):
    m.box('amber', (0, 0, 0), (2.6, 1.7, 1.8)); m.cyl('white', (1.3, 0, 0), (1.45, 0, 0), .6, n=30); m.box('white', (.3, -.2, .92), (1.4, 1.2, .06), mats={'Z': 'lgrey'}); m.box('osr', (0, .86, 0), (2.0, .02, 1.4)); m.cyl('grey', (-.6, -.3, -.9), (-.6, -.3, -1.5), .06); [m.panel((-.6, -.3, -2.3 - i * 1.6), 1.9, 1.52, cell=.38) for i in range(3)]
    m.tube('grey', [(-.6, .85, .5), (-1.4, 3.2, 2.2), (-1.0, 6.8, 5.2)], .08); d = V(.1, -1, -.55)
    with m.at((0, 7.6, 5.4), align(d)):                                                                                              # 12 m 網狀反射面
        k = 12; m.lathe('lgrey', [(6 * i / 8, 1.2 * (i / 8) ** 2) for i in range(9)], n=k); [m.tube('dark', [pol(6, 2 * math.pi * i / k, 1.2), pol(3, 2 * math.pi * i / k, -.5), (0, -.9, 0)], .035, 5) for i in range(k)]; [m.cyl('dark', pol(6, 2 * math.pi * i / k, 1.2), pol(6, 2 * math.pi * (i + 1) / k, 1.2), .03, n=5) for i in range(k)]
