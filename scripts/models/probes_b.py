"""深空探測器 B:2010–2026。每艘依公開照片 / 官方渲染圖與公開尺寸手工拼出(+Y = 朝向 target)。"""
import math
from parts import *
pol = lambda r, t, y=0: V(r * math.sin(t), y, r * math.cos(t))

@reg('akatsuki', ['2010-020'], dims={'bus': '1.45 × 1.04 × 1.44'}, ref='Akatsuki (spacecraft)')
def f(m):
    m.box('amber', (0, 0, 0), (1.04, 1.45, 1.44)); m.cyl('white', (0, .72, 0), (0, .79, 0), .47, n=36, capm='lgrey'); m.ring('gold', (0, .78, 0), (0, 1, 0), .48, .025, 36)       # 平板高增益天線
    for s in (1, -1):
        m.cyl('dark', (s * .52, .2, 0), (s * 1.15, .2, 0), .03); m.panel((s * 1.75, .2, 0), 1.2, 1.2, front='cellk', seg=1)
    for z, y in ((-.4, .3), (0, .3), (.4, .3), (-.2, -.15), (.25, -.15)): m.cyl('dark', (0.52, y, z), (.66, y, z), .09, n=16, capm='lens')                                       # 五台相機
    m.box('white', (0, 0, .725), (.7, .9, .02), mats={'Z': 'osr'}); m.box('white', (0, 0, -.725), (.7, .9, .02), mats={'z': 'osr'}); m.nozzle((0, -.72, 0), (0, -1, 0), .13, .34); m.cyl('gold', (-.52, .1, .4), (-.75, .1, .4), .09)
    for x in (-.45, .45):
        for z in (-.62, .62): m.cyl('gold', (x, -.72, z), (x, -.84, z), .06); m.thrusters([((x, -.84, z), (0, -1, 0))], .035)

def rover_curiosity(m):
    W, r = .4 / 2, .25                                                                                                                 # 車輪寬 0.4、直徑 0.5
    for s in (1, -1):
        x = s * 1.15
        for z in (-1.1, 0, 1.1):
            m.lathe('steel', [(r, -W), (r, W)], (x, r, z), (1, 0, 0), 28); m.lathe('dark', [(r * .92, W * .98), (r * .92, -W * .98)], (x, r, z), (1, 0, 0), 28); m.cyl('grey', (x - .1, r, z), (x + .1, r, z), .08, n=14)
            for i in range(12): t = i * math.pi / 6; m.box('alu', (x, r + r * math.cos(t), z + r * math.sin(t)), (.39, .02, .02), (math.degrees(t), 0, 0))
            for i in range(6): t = i * math.pi / 3; m.cyl('alu', (x, r, z), (x, r + .23 * math.cos(t), z + .23 * math.sin(t)), .012, n=5)
        q = s * .86; m.tube('grey', [(q, .72, .15), (q, .74, .75), (q, .52, 1.1)], .04); m.tube('grey', [(q, .72, .15), (q, .6, -.45), (q, .52, 0)], .04); m.tube('grey', [(q, .6, -.45), (q, .55, -1.1)], .04)   # 搖臂轉向架
        for z in (-1.1, 0, 1.1): m.cyl('white', (q, .55, z), (q, .28, z), .05); m.cyl('grey', (q, .28, z), (x - s * .1, r, z), .04)
        m.cyl('grey', (s * .55, .72, .15), (q, .72, .15), .06)
    m.box('white', (0, .84, .0), (1.1, .36, 1.65)); m.box('blackmli', (0, .64, 0), (.95, .1, 1.5)); m.box('white', (0, 1.03, -.05), (1.25, .04, 1.75))
    with m.at((0, .98, -1.05), (-32, 0, 0)):                                                                                           # 核電池(MMRTG)
        m.cyl('white', (0, 0, .25), (0, 0, -.4), .15, n=16)
        for i in range(8): a = i * 45; m.box('white', rot(0, 0, a) @ V(.23, 0, -.08), (.17, .012, .6), (0, 0, a))
    for s in (1, -1): m.box('white', (s * .5, .98, -1.05), (.03, .5, .75), (-20, 0, s * 8))
    m.cyl('white', (.45, 1.05, .62), (.45, 1.88, .62), .055); m.box('white', (.45, 2.02, .62), (.42, .26, .28)); m.cyl('dark', (.52, 2.05, .76), (.52, 2.05, .79), .085, n=20, capm='lens')          # 桅杆頭(ChemCam)
    for x in (.33, .57): m.box('white', (x, 1.84, .7), (.1, .1, .12)); m.cyl('lens', (x, 1.84, .76), (x, 1.84, .77), .03)
    m.cyl('grey', (-.42, 1.05, -.5), (-.42, 1.3, -.5), .03); m.cyl('white', (-.42, 1.3, -.5), (-.42, 1.35, -.46), .16, n=6, flat=True); m.cyl('grey', (.35, 1.05, -.6), (.35, 1.45, -.6), .05)              # 六角高增益天線、UHF 天線
    m.tube('white', [(-.4, .85, .85), (-.5, .95, 1.15), (.2, 1.05, 1.45), (.25, .7, 1.75)], .055); m.cyl('grey', (.25, .7, 1.6), (.25, .7, 1.95), .13, n=16)
    for i in range(5): t = i * 2 * math.pi / 5; m.box(('white', 'gold', 'dark')[i % 3], (.25 + .22 * math.sin(t), .7 + .22 * math.cos(t), 1.8), (.15, .15, .22), (0, 0, math.degrees(-t)))
    for x, z, w in ((.2, .2, .22), (-.2, .4, .25), (-.05, .0, .16)): m.cyl('lgrey', (x, 1.05, z), (x, 1.1, z), w / 2, n=18)

@reg('curiosity', ['2011-070'], target='surface', dims={'size': '2.9 × 2.7 × 2.2'}, ref='Curiosity (rover)')
def f(m): rover_curiosity(m)

@reg('mom', ['2013-060'], dims={'bus': '1.5 × 1.5 × 1.5', 'hga': '2.2'}, ref='Mars Orbiter Mission')
def f(m):
    m.box('silver', (0, 0, 0), (1.5, 1.5, 1.5)); m.box('gold', (0, .77, 0), (1.45, .05, 1.45)); m.box('white', (0, -.1, .76), (.9, .8, .03), mats={'Z': 'osr'}); m.cyl('alu', (0, 0, -.75), (0, 0, -.95), .47, n=30); m.nozzle((0, 0, -.95), (0, 0, -1), .16, .4)
    m.dish('white', (-.86, 0, 0), (-1, 0, .25), 1.1, .3, back='grey', feed=.8); m.cyl('grey', (-.75, 0, 0), (-.9, 0, 0), .3)
    m.cyl('grey', (.75, .3, 0), (1.1, .3, 0), .05)
    for i in range(3): m.panel((1.82 + i * 1.44, .3, 0), 1.4, 1.8, front='cell', cell=.36)
    m.cyl('blackmli', (.1, .8, .1), (.1, 1.12, .1), .28, n=24, capm='lens'); m.cyl('gold', (-.4, .8, .4), (-.4, 1.05, .4), .11, capm='black'); m.box('white', (.5, .9, -.35), (.25, .24, .35)); m.cyl('gold', (-.45, .8, -.4), (-.45, .98, -.4), .1)
    m.dish('white', (.55, -.2, .85), (.2, .1, 1), .2, .05)
    for x in (-.6, .6):
        for y in (-.6, .6): m.thrusters([((x, y, -.75), (0, 0, -1))], .05)

@reg('maven', ['2013-063'], dims={'bus': '2.3 × 2.3 × 2.0', 'span': '11.4', 'hga': '2.0'}, ref='MAVEN')
def f(m):
    m.box('gold', (0, 0, 0), (2.25, 1.5, 2.25)); m.box('blackmli', (0, -.85, 0), (1.9, .25, 1.9)); m.dish('white', (0, .8, 0), (0, 1, 0), 1.0, .26, back='grey', feed=.66)
    for s in (1, -1):
        for i in (0, 1): m.panel((s * (1.35 + 1.05 + i * 2.05 - .1), .15, 0), 2.0, 2.2, front='cell' if i else 'cellk', cell=.44)       # 外側上折 20°(鷗翼)
        with m.at((s * 4.33 + s * .0, .15, 0), (0, 0, s * 20)): m.box('lgrey', (s * .62, 0, 0), (1.1, .03, 1.2)); m.cyl('grey', (s * 1.17, 0, 0), (s * 1.4, 0, 0), .04); m.box('gold', (s * 1.42, 0, 0), (.12, .12, .16))
        m.cyl('grey', (s * 1.12, .15, 0), (s * 1.3, .15, 0), .08)
    m.tube('grey', [(.2, -.95, .7), (.2, -1.7, 1.2), (.2, -2.3, 1.7)], .045); m.box('white', (.2, -2.45, 1.75), (.5, .35, .35)); m.cyl('dark', (.05, -2.45, 1.95), (.05, -2.45, 2.15), .1, capm='lens'); m.cyl('gold', (.35, -2.45, 1.95), (.35, -2.45, 2.12), .09, capm='black')   # 可動儀器平台
    m.tube('grey', [(-.6, .7, 1.1), (-1.0, 1.4, 2.2), (-1.5, 2.6, 4.2)], .012); m.tube('grey', [(.6, .7, 1.1), (1.0, 1.4, 2.2), (1.5, 2.6, 4.2)], .012); m.box('dark', (0, .3, -1.18), (.7, .6, .12)); m.cyl('white', (.7, 0, -1.12), (.7, 0, -1.4), .12, capm='black')
    for x in (-.35, .35):
        for z in (-.5, 0, .5): m.nozzle((x, -.97, z), (0, -1, 0), .09, .22)

@reg('gaia', ['2013-074'], axis=(0, -1, 0), dims={'bus': '4.6 × 2.3', 'shield': '10'}, ref='Gaia (spacecraft)')
def f(m):
    n = 12; R = 5.1
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; m.quad('silver', pol(1.3, a, .04), pol(R, a, .3), pol(R, b, .3), pol(1.3, b, .04)); m.quad('silver', pol(1.3, b, -.05), pol(R, b, .22), pol(R, a, .22), pol(1.3, a, -.05)); m.cyl('dark', pol(R, a, .26), pol(R, b, .26), .045, n=6); m.cyl('grey', pol(1.3, a, .06), pol(R, a, .32), .02, n=5)
        t = (a + b) / 2; m.box('gold', pol(4.35, t, .27), (.75, .03, .5), (-3, math.degrees(t), 0))
        if i % 2 == 0: m.panel(pol(3.4, t, .03), 1.6, 2.6, rot(0, math.degrees(t), 0) @ rot(180, 0, 0) @ rot(3.5, 0, 0), cell=.5)              # 太陽能板在向陽面
    m.lathe('silver', [(1.35, .05), (1.2, .7)], n=36); m.lathe('cellk', [(1.3, -.02), (0, -.03)], n=36); m.lathe('blackmli', [(1.18, .7), (1.5, .95), (1.5, 1.9)], n=36); m.lathe('blackmli', [(1.5, 2.6), (1.5, 2.95), (1.42, 3.05)], n=36); m.cyl('white', (0, 3.05, 0), (0, 3.09, 0), 1.44, n=36)
    for i in range(24):                                                                                                                # 上段留兩個望遠鏡開口
        a, b = 2 * math.pi * i / 24, 2 * math.pi * (i + 1) / 24; t = (math.degrees(a + b) / 2) % 360
        if min(abs(t - 30), 360 - abs(t - 30)) > 27 and abs(t - 137) > 27: m.quad('blackmli', pol(1.5, a, 1.9), pol(1.5, b, 1.9), pol(1.5, b, 2.6), pol(1.5, a, 2.6))
    m.cyl('black', (0, 1.9, 0), (0, 2.6, 0), .9, n=20)
    for t in (30, 137): q = math.radians(t); m.box('mirror', pol(.95, q, 2.25), (1.0, .5, .05), (0, t, 0)); m.box('gold', pol(1.52, q, 1.9), (1.4, .05, .06), (0, t, 0)); m.box('gold', pol(1.52, q, 2.62), (1.4, .05, .06), (0, t, 0))
    m.box('cellk', pol(1.46, 1.35, 1.4), (.7, .7, .05), (0, math.degrees(1.35), 0)); m.box('white', pol(1.35, 4.2, .45), (.6, .35, .1), (0, math.degrees(4.2), 0))

@reg('dscovr', ['2015-007'], target='earth', dims={'bus': '1.4 × 1.8'}, ref='Deep Space Climate Observatory')
def f(m):
    m.cyl('blackmli', (0, -.9, 0), (0, .35, 0), .75, n=6, flat=True); m.cyl('white', (0, .35, 0), (0, .42, 0), .8, n=6, flat=True)
    for i in range(6): a = 60 * i + 30; r = rot(0, a, 0); m.box(('dark', 'osr', 'silver')[i % 3], r @ V(0, -.3, .67), (.6, .95, .04), (0, a, 0))
    m.cyl('whitemli', (-.15, .7, -.55), (-.15, .7, .75), .27, n=24, capm='black'); m.ring('white', (-.15, .7, .76), (0, 0, 1), .27, .03); m.box('white', (.35, .62, 0), (.3, .4, .5)); m.cyl('white', (.35, .8, .15), (.35, 1.05, .15), .1, capm='lens')
    m.tube('grey', [(.3, .42, -.45), (.45, 1.05, -.6)], .03); m.dish('white', (.45, 1.08, -.6), (0, 1, 0), .2, .05)
    for s in (1, -1):                                                                                                                  # 太陽能板朝太陽 = 背對地球
        for i in (0, 1): m.panel((s * (1.55 + i * 1.15), -.5, 0), 1.1, 1.35, (180, 0, 0), cell=.27)
        for k in (-1, 1): m.cyl('grey', (s * .65, -.5, k * .1), (s * 1.0, -.5, k * .45), .025)
    m.truss('white', (0, -.75, -.7), (0, -.75, -4.0), .1, 16, .008); m.box('gold', (0, -.75, -2.6), (.2, .2, .2)); m.sphere('blue', (0, -.75, -4.1), .13); m.cyl('white', (.35, -.9, .2), (.35, -1.15, .2), .13, n=16, capm='gold'); m.cyl('alu', (0, -.9, 0), (0, -.98, 0), .48, n=30)

@reg('lisapf', ['2015-070'], dims={'bus': '⌀2.1 × 1.0'}, ref='LISA Pathfinder')
def f(m):
    n = 8; m.cyl('coppermli', (0, -.45, 0), (0, .42, 0), .98, n=n, flat=True); m.cyl('white', (0, .46, 0), (0, .5, 0), 1.13, n=24); m.cyl('dark', (0, .42, 0), (0, .46, 0), 1.1, n=24)
    m.panel((0, .505, 0), 1.55, 1.55, cell=.31, t=.01); m.panel((.92, .505, 0), .25, 1.1, cell=.25, t=.01); m.panel((-.92, .505, 0), .25, 1.1, cell=.25, t=.01); m.panel((0, .505, .92), 1.1, .25, cell=.25, t=.01); m.panel((0, .505, -.92), 1.1, .25, cell=.25, t=.01)
    m.ring('copper', (0, -.5, 0), (0, 1, 0), .46, .05, 36); m.cyl('alu', (0, -.46, 0), (0, -.45, 0), .9, n=n, flat=True)
    for i in range(n):
        a = 45 * i + 22.5; r = rot(0, a, 0)
        if i % 2: m.box('white', r @ V(0, 0, .915), (.5, .55, .02), (0, a, 0), mats={'Z': 'osr'})
        else: m.cyl('amber', r @ V(0, 0, .9), r @ V(0, 0, .98), .2, n=8, flat=True); [m.cyl('dark', r @ V(x, y, .97), r @ V(x * 1.5, y * 1.5, 1.08), .045, n=12, capm='lens') for x, y in ((-.1, .1), (.1, .1), (-.1, -.1), (.1, -.1))]     # 微牛頓推進器
    m.lathe('dark', [(.03, 0), (.05, .1), (.12, .2)], (-.6, -.45, .4), (-.2, -1, .2), 18); m.cyl('amber', (.6, -.45, -.4), (.6, -.68, -.4), .1); m.cyl('white', (-.5, -.45, -.5), (-.5, -.55, -.5), .07)

@reg('tgo', ['2016-017'], dims={'bus': '3.2 × 2 × 2', 'span': '17.5', 'hga': '2.2'}, ref='Trace Gas Orbiter')
def f(m):
    m.box('blackmli', (0, 0, 0), (2.0, 2.0, 3.0)); m.box('gold', (0, 1.02, .2), (1.7, .06, 2.4)); m.cyl('alu', (0, 0, 1.5), (0, 0, 1.75), .6, .55, n=32)
    wings(m, 2.0, 6.7, 1.9, seg=4, yoke=1.0, front='cell', style='V', cell=.47, back='carbon')
    m.cyl('grey', (0, -1.0, -.6), (0, -1.35, -.6), .12); m.dish('white', (0, -1.4, -.6), (0, -1, .2), 1.1, .28, back='grey', feed=.72)
    for s in (1, -1): m.box('white', (s * 1.02, 0, .4), (.03, 1.5, 1.6), mats={('X' if s > 0 else 'x'): 'osr'})
    m.nozzle((0, 0, -1.5), (0, 0, -1), .19, .5); m.box('white', (.5, 1.25, .7), (.6, .42, .6)); m.cyl('white', (-.5, 1.05, .6), (-.5, 1.62, .6), .22, n=22, capm='black'); m.box('dark', (.1, 1.2, -.4), (.7, .32, .5)); m.cyl('lens', (.1, 1.36, -.4), (.1, 1.38, -.4), .12); m.cyl('gold', (-.6, 1.05, -.5), (-.6, 1.4, -.5), .15)
    for x in (-.8, .8):
        for y in (-.8, .8): m.thrusters([((x, y, -1.5), (0, 0, -1))], .05)

@reg('roadster', ['2018-017'], target='north', dims={'car': '3.95 × 1.87 × 1.13', 'stage': '⌀3.66'}, ref="Elon Musk's Tesla Roadster")
def f(m):
    R = 1.83; m.lathe('white', [(R, -9.0), (R, -.6)], n=44); m.lathe('white', [(R, -.6), (1.4, 0), (.75, .3)], n=44); m.lathe('grey', [(R, -9.0), (1.2, -9.25), (.5, -9.35), (0, -9.35)], n=36)   # 獵鷹重型二節(車子仍連在上面)
    m.nozzle((0, -9.3, 0), (0, -1, 0), 1.45, 3.0, n=36); m.ring('dark', (0, -7.6, 0), (0, 1, 0), R + .01, .03, 44); m.cyl('grey', (0, .3, 0), (0, 1.1, 0), .7, .55, n=30)
    for k in (-1, 1): m.cyl('grey', (k * .4, 1.0, -.3), (k * .4, 1.75, -.3), .06); m.cyl('grey', (k * .4, 1.0, .3), (k * .4, 1.45, .55), .06)
    with m.at((0, 2.1, 0), (22, 0, 0)):
        sec = [(-1.97, .32, .50, .62, .34), (-1.75, .22, .66, .82, .52), (-1.2, .17, .82, .92, .62), (-.55, .16, .84, .93, .66), (.25, .16, .80, .92, .62), (.95, .16, .74, .93, .60), (1.45, .18, .62, .88, .48), (1.8, .22, .5, .74, .4), (1.98, .3, .42, .5, .28)]      # 車身斷面 (z, 底, 頂, 半寬, 頂半寬)
        def ring_(z, b, t, w, wt): return [V(-w * .9, b, z), V(-w, (b + t) * .48, z), V(-wt, t, z), V(wt, t, z), V(w, (b + t) * .48, z), V(w * .9, b, z)]
        G = [ring_(*q) for q in sec]
        for A, B in zip(G, G[1:]):
            for j in range(6): k = (j + 1) % 6; m.quad('red' if j < 5 else 'black', A[j], A[k], B[k], B[j])
        for g, s in ((G[0], 1), (G[-1], -1)): c = sum(g) / 6; [m.quad('red', c, g[j], (g[j] + g[(j + 1) % 6]) / 2, g[(j + 1) % 6]) for j in range(6)]
        m.box('black', (0, .83, -.35), (1.15, .04, 1.0)); m.quad('glass', (-.6, .8, .32), (.6, .8, .32), (.5, 1.12, -.02), (-.5, 1.12, -.02)); m.tube('black', [(-.6, .8, .32), (-.5, 1.13, -.03), (.5, 1.13, -.03), (.6, .8, .32)], .025); m.box('red', (0, .95, -.95), (1.1, .2, .25), taper=.8)
        for x in (-.3, .3): m.box('black', (x, .95, -.62), (.42, .42, .14), (-14, 0, 0)); m.box('black', (x, 1.15, -.68), (.24, .14, .1))
        with m.at((.3, .82, -.42)):                                                                                                    # Starman
            m.box('white', (0, .22, -.08), (.36, .46, .24), (-10, 0, 0)); m.sphere('white', (0, .56, -.1), .15, 18); m.sphere('black', (0, .56, -.06), .125, 16)
            m.tube('white', [(-.2, .38, -.1), (-.36, .3, .05), (-.4, .16, .1)], .05); m.tube('white', [(.2, .38, -.1), (.24, .2, .12), (.1, .16, .38)], .05)
        m.ring('black', (.3, .98, .02), (0, .5, -1), .17, .015, 24); m.box('black', (0, .84, .2), (1.05, .1, .2))
        for x in (-.86, .86):
            for z in (-1.2, 1.18): s = 1 if x > 0 else -1; m.cyl('black', (x - s * .12, .31, z), (x + s * .05, .31, z), .315, n=28); m.cyl('alu', (x + s * .05, .31, z), (x + s * .055, .31, z), .22, n=10)
        for x in (-.6, .6): m.box('white', (x, .5, 1.72), (.24, .09, .2), (30, 0, 0)); m.cyl('red', (x, .52, -1.96), (x, .52, -1.99), .06)

@reg('solarorbiter', ['2020-010'], dims={'bus': '2.5 × 3.1 × 2.7', 'span': '18'}, ref='Solar Orbiter')
def f(m):
    m.box('amber', (0, 0, 0), (1.75, 1.6, 1.8)); m.box('black', (0, 1.32, 0), (3.1, .12, 2.4)); m.box('silver', (0, 1.16, 0), (2.9, .05, 2.25)); m.box('silver', (0, 1.02, 0), (2.5, .04, 2.0))      # 隔熱罩
    for x in (-1.0, 1.0):
        for z in (-.7, .7): m.cyl('grey', (x * .8, .8, z), (x, 1.2, z), .03)
    for x, z, r in ((-.7, .3, .12), (-.2, .5, .1), (.4, .2, .13), (.8, -.4, .1), (-.3, -.5, .09)): m.cyl('dark', (x, 1.385, z), (x, 1.39, z), r, n=18, capm='lens')                                  # 望遠鏡窗口
    for s in (1, -1):
        for i in range(3): m.panel((s * (2.79 + i * 2.5), -.1, 0), 2.42, 1.2, front='cell', cell=.4, frame='kapton'); m.box('osr', (s * (2.79 + i * 2.5), -.083, 0), (.16, .006, 1.1))
        for k in (-1, 1): m.cyl('grey', (s * .87, -.1, k * .1), (s * 1.55, -.1, k * .4), .03)
        m.box('white', (0, 0, s * .915), (1.2, 1.1, .03), mats={('Z' if s > 0 else 'z'): 'osr'})
    m.cyl('grey', (.4, -.8, .5), (.4, -1.4, 1.1), .04); m.dish('carbon', (.4, -1.45, 1.15), (.3, -.4, 1), .55, .13, feed=.36)
    m.tube('dark', [(0, -.8, -.3), (0, -2.4, -.5), (0, -5.2, -.6)], .035); [m.box('gold', (0, y, -.5), (.2, .2, .2)) for y in (-2.4, -3.6, -4.4, -5.2)]
    for d in ((0, 0, 1), (.87, 0, -.5), (-.87, 0, -.5)): d = V(*d); m.cyl('dark', d * .95 + V(0, .5, 0), d * 1.95 + V(0, .5, 0), .02); m.cyl('copper', d * 1.95 + V(0, .5, 0), d * 7.4 + V(0, .5, 0), .014)       # RPW 三支電場天線
    m.cyl('alu', (0, -.8, 0), (0, -.92, 0), .5, n=30)

@reg('hope', ['2020-047'], dims={'bus': '2.37 × 2.90'}, ref='Emirates Mars Mission')
def f(m):
    m.cyl('gold', (0, -1.1, 0), (0, .85, 0), 1.05, n=6, flat=True); m.cyl('alu', (0, .85, 0), (0, .92, 0), 1.1, n=6, flat=True); m.dish('white', (0, 1.0, 0), (0, 1, 0), .75, .2, back='grey', feed=.5)
    for i in range(6): a = 60 * i + 30; r = rot(0, a, 0); m.box('white' if i % 2 else 'blackmli', r @ V(0, -.1, .92), (.75, 1.4, .03), (0, a, 0), mats={'Z': 'osr'} if i % 2 else None)
    for s in (1, -1):
        m.cyl('grey', (s * .95, .5, 0), (s * 1.45, .5, 0), .05)
        for i in range(3): m.panel((s * (1.95 + i * 1.03), .5, 0), 1.0, 1.75, cell=.35)
    m.box('white', (.25, -1.3, .3), (.5, .4, .4)); m.cyl('white', (-.3, -1.1, .2), (-.3, -1.6, .2), .17, n=20, capm='lens'); m.cyl('dark', (.1, -1.1, -.4), (.1, -1.45, -.4), .15, capm='lens')
    for i in range(6): t = i * math.pi / 3; m.nozzle(pol(.72, t, -1.1), (0, -1, 0), .07, .18)

@reg('tianwen1', ['2020-049'], dims={'hga': '2.5'}, ref='Tianwen-1', omit=('著陸艙(2021 年 5 月已分離)', 'lander capsule (separated in May 2021)'))
def f(m):
    m.cyl('gold', (0, -.55, 0), (0, .55, 0), 1.45, n=6, flat=True); m.cyl('alu', (0, .55, 0), (0, .62, 0), 1.5, n=6, flat=True); m.cyl('alu', (0, -.62, 0), (0, -.55, 0), 1.5, n=6, flat=True); m.cyl('grey', (0, -1.05, 0), (0, -.6, 0), .9, 1.1, n=30)
    m.nozzle((0, -1.05, 0), (0, -1, 0), .42, 1.1, n=28); m.lathe('white', [(1.15, .62), (1.05, .95), (1.0, .95)], n=36); m.cyl('silver', (0, .62, 0), (0, .68, 0), .95, n=30)                                      # 3000N 主引擎、器間連接環
    for i in range(6): a = 60 * i + 30; r = rot(0, a, 0); m.box(('gold', 'white', 'blackmli')[i % 3], r @ V(0, 0, 1.33), (.9, .75, .16), (0, a, 0))
    wings(m, 2.1, 5.3, 1.9, y=.1, seg=3, yoke=.75, style='V', cell=.48, front='cell')
    m.cyl('grey', (0, 0, 1.4), (0, .2, 1.95), .09); m.dish('white', (0, .25, 2.0), (0, .35, 1), 1.25, .34, back='gold', feed=.85)
    for i in range(8): t = i * math.pi / 4 + .3; m.nozzle(pol(1.05, t, -.62), (0, -1, 0), .08, .2)
    m.cyl('white', (.5, .3, -1.35), (.5, .3, -2.0), .28, n=24, capm='black'); m.box('dark', (-.5, .2, -1.5), (.4, .4, .3)); m.cyl('grey', (-1.1, .55, .7), (-1.9, 1.9, 1.6), .02)

@reg('lucy', ['2021-093'], dims={'dia': '7.3', 'span': '14–16', 'hga': '2.0'}, ref='Lucy (spacecraft)')
def f(m):
    m.box('silver', (0, 0, 0), (1.7, 1.0, 1.7)); m.box('silver', (0, -.75, 0), (1.2, .6, 1.2)); m.dish('white', (0, .55, 0), (0, 1, 0), 1.0, .26, back='silver', feed=.66); m.nozzle((0, -1.05, 0), (0, -1, 0), .18, .45)
    for s in (1, -1): m.cyl('grey', (s * .85, 0, 0), (s * 1.15, 0, 0), .08); m.box('amber', (s * 1.2, 0, 0), (.2, .16, .5)); fan(m, (s * 4.5, 0, 0), 3.6, 10, front='cellk', hub='amber')
    m.cyl('white', (0, -.35, .85), (0, -.55, 1.35), .09); m.box('silver', (0, -.65, 1.5), (.9, .5, .35)); m.cyl('white', (.2, -.65, 1.65), (.2, -.65, 2.0), .15, n=22, capm='lens'); m.cyl('gold', (-.2, -.6, 1.65), (-.2, -.6, 1.9), .12, capm='black'); m.box('dark', (0, -.88, 1.68), (.2, .12, .1))                     # 儀器指向平台
    for x in (-.7, .7): m.thrusters([((x, -.5, z), (0, -1, 0)) for z in (-.7, .7)], .05)

@reg('dart', ['2021-110'], dims={'bus': '1.2 × 1.3 × 1.3', 'span': '19'}, ref='Double Asteroid Redirection Test')
def f(m):
    m.box('gold', (0, 0, 0), (1.2, 1.3, 1.3)); m.box('silver', (0, .67, 0), (1.15, .05, 1.25))
    for s in (1, -1):                                                                                                                  # 捲開式太陽能板 ROSA,每側 8.5 m
        m.cyl('dark', (s * .6, .1, 0), (s * .85, .1, 0), .07); m.box('white', (s * .92, .1, 0), (.12, .12, 2.3)); m.quad('cellk', (s * .98, .1, 1.05), (s * 9.45, .1, 1.05), (s * 9.45, .1, -1.05), (s * .98, .1, -1.05), uv=(18, 4)); m.quad('kapton', (s * .98, .09, -1.05), (s * 9.45, .09, -1.05), (s * 9.45, .09, 1.05), (s * .98, .09, 1.05))
        for k in (-1, 1): m.cyl('dark', (s * .92, .1, k * 1.12), (s * 9.5, .1, k * 1.12), .045, n=8)
        m.cyl('white', (s * 9.5, .1, -1.15), (s * 9.5, .1, 1.15), .05); [m.box('white', (s * (1.0 + i * 1.7), .1, 0), (.03, .012, 2.1)) for i in range(1, 5)]
    m.cyl('white', (0, .2, .65), (0, .2, .7), .42, n=36, capm='lgrey'); m.cyl('white', (0, -.35, .65), (0, -.35, 1.1), .17, n=22, capm='lens'); m.cyl('grey', (0, 0, -.65), (0, 0, -.8), .22, n=26); m.cyl('lens', (0, 0, -.8), (0, 0, -.81), .18, n=26)      # 圓形平板天線、DRACO 相機、NEXT-C 離子引擎
    m.box('dark', (.45, -.2, -.72), (.3, .4, .15)); tracker(m, (-.4, .68, .4), (-.3, 1, .3)); [m.thrusters([((x, y, z), (0, 0, 1 if z > 0 else -1))], .035) for x in (-.5, .5) for y in (-.55, .55) for z in (-.65, .65)]

@reg('juice', ['2023-053'], dims={'size': '16.8 × 27.1 × 13.7', 'hga': '2.5'}, ref='Jupiter Icy Moons Explorer')
def f(m):
    m.box('silver', (0, 0, 0), (2.2, 2.4, 2.7)); m.box('blackmli', (0, -.0, 0), (2.24, 1.2, 2.2)); [cross(m, 2.7, 3.5, 2.48, y=.4, side=s, yoke=1.6, front='cellk', cell=.62) for s in (1, -1)]
    m.dish('white', (0, .2, 1.45), (0, 0, 1), 1.25, .3, back='grey', feed=.8); m.cyl('grey', (0, .2, 1.3), (0, .2, 1.5), .5)
    m.cyl('white', (0, -1.3, 0), (8.0, -1.3, .0), .02) if 0 else [m.cyl('white', (0, -1.3, -.9), (0, -1.3 , -.9 + 0) if 0 else (0, -1.3 - 0, -.9 - 0.001) if 0 else (s * 5.6, -1.3 - 0, -.9 + s * 5.6), .022) for s in (1, -1)]                    # RIME 雷達天線 16 m
    m.tube('dark', [(.8, 1.2, -1.2), (2.2, 4.0, -3.6), (3.9, 7.6, -6.6)], .04); m.box('gold', (3.9, 7.6, -6.6), (.2, .2, .2)); m.box('gold', (3.0, 5.7, -5.0), (.18, .18, .18))                                                                    # 磁力計長臂 10.6 m
    m.box('white', (0, -1.35, .3), (1.4, .35, 1.3)); m.cyl('white', (.4, -1.5, .5), (.4, -2.0, .5), .24, n=24, capm='lens'); m.cyl('dark', (-.4, -1.5, .5), (-.4, -1.85, .5), .18, capm='lens'); m.box('gold', (-.3, -1.65, -.2), (.4, .35, .4)); m.dish('white', (-.5, 1.25, .6), (0, 1, .3), .3, .07)
    m.nozzle((0, 0, -1.35), (0, 0, -1), .2, .5); [m.cyl('grey', (sx * 1.0, sy * 1.1, 1.0), (sx * 2.0, sy * 3.1, 2.0), .012) for sx in (1, -1) for sy in (1, -1)]

@reg('euclid', ['2023-092'], axis=(0, 0, 1), dims={'bus': '4.5 × 3.1', 'mirror': '1.2'}, ref='Euclid (space telescope)')
def f(m):
    m.cyl('gold', (0, 0, 0), (0, 1.15, 0), 1.45, n=6, flat=True)
    for i in range(6): a = 60 * i + 30; r = rot(0, a, 0); m.box('blue' if i % 2 else 'osr', r @ V(0, .55, 1.27), (1.25, .95, .05), (0, a, 0))
    m.box('gold', (0, 1.55, -.05), (1.9, .75, 1.7)); m.lathe('whitemli', [(.98, 1.9), (.98, 4.35)], n=40, p=(0, 0, -.1)); m.lathe('black', [(.93, 4.35), (.93, 2.0), (0, 2.0)], n=40, p=(0, 0, -.1)); m.lathe('white', [(.93, 4.35), (.98, 4.35)], n=40, p=(0, 0, -.1))
    for y in (2.3, 2.7, 3.1, 3.5, 3.9): m.ring('lgrey', (0, y, -.1), (0, 1, 0), .985, .022, 40)
    m.cyl('mirror', (0, 2.02, -.1), (0, 2.04, -.1), .6, n=34); m.cyl('dark', (0, 3.6, -.1), (0, 3.7, -.1), .2, n=20); [m.cyl('dark', (.2 * math.sin(t), 3.65, -.1 + .2 * math.cos(t)), (.92 * math.sin(t), 3.5, -.1 + .92 * math.cos(t)), .02) for t in (0, 2.09, 4.19)]
    for x in (-1.02, 0, 1.02): m.panel((x, 3.0, 1.3), 1.0, 3.4, (90, 0, 0), front='cell', back='gold', cell=.4)                                                                                                                                   # 遮陽板 + 太陽能板
    m.box('osr', (0, 1.0, 1.34), (3.0, .5, .03)); [m.cyl('gold', (x, 1.6, .8), (x * 1.2, 2.6, 1.25), .04) for x in (-.8, .8)]; [m.cyl('gold', (x, 1.9, .5), (x * 1.2, 4.2, 1.25), .035) for x in (-.8, .8)]
    m.tube('grey', [(.5, 0, .9), (.6, -.35, 1.3)], .04); m.dish('white', (.6, -.4, 1.35), (0, -.5, 1), .35, .08, feed=.24); m.cyl('alu', (0, -.12, 0), (0, 0, 0), .8, n=34)

@reg('aditya', ['2023-132'], dims={'bus': '0.89 × 0.89 × 0.62', 'boom': '6'}, ref='Aditya-L1')
def f(m):
    m.box('gold', (0, 0, 0), (.89, .62, .89)); m.cyl('alu', (0, -.31, 0), (0, -.42, 0), .45, n=30); m.nozzle((0, -.42, 0), (0, -1, 0), .12, .32)
    m.box('gold', (-.1, .48, .12), (.5, .34, .62)); m.cyl('gold', (-.1, .65, .25), (-.1, 1.05, .25), .16, n=22, capm='lens'); m.cyl('white', (.28, .31, .2), (.28, .72, .2), .11, n=18, capm='black'); m.box('gold', (.28, .45, -.2), (.26, .28, .3)); m.cyl('dark', (-.3, .31, -.3), (-.3, .56, -.3), .08, capm='lens')       # VELC 日冕儀、SUIT
    for s in (1, -1): m.cyl('grey', (s * .44, .1, 0), (s * .72, .1, 0), .03); [m.panel((s * (1.12 + i * .82), .1, 0), .78, 1.25, front='cellk', cell=.26) for i in (0, 1)]
    m.tube('dark', [(0, -.1, -.45), (0, -.1, -3.2), (0, -.1, -6.4)], .022); m.box('gold', (0, -.1, -3.4), (.14, .12, .16)); m.box('gold', (0, -.1, -6.45), (.14, .12, .16)); m.dish('white', (.2, -.05, .5), (0, -.2, 1), .28, .07, feed=.2); m.box('white', (-.2, 0, .45), (.3, .4, .02), mats={'Z': 'osr'})

@reg('psyche', ['2023-157'], dims={'bus': '4.9 × 3.1 × 2.4', 'size': '24.8 × 7.3', 'hga': '2.0'}, ref='Psyche (spacecraft)')
def f(m):
    m.box('silver', (0, -.2, 0), (2.4, 2.6, 2.4)); m.box('blackmli', (0, 1.25, 0), (2.1, .4, 2.1)); m.dish('white', (0, .1, 1.35), (0, 0, 1), 1.0, .25, back='grey', feed=.66); m.cyl('grey', (0, .1, 1.2), (0, .1, 1.4), .4); [cross(m, 2.5, 3.3, 2.3, y=0, side=s, yoke=1.3, front='cell', cell=.55) for s in (1, -1)]
    for i in range(4): x, y = ((-.7, .5), (.7, .5), (-.7, -.7), (.7, -.7))[i]; m.box('grey', (x, y, -1.3), (.45, .45, .22)); m.cyl('white', (x, y, -1.41), (x, y, -1.55), .15, n=24); m.cyl('lens', (x, y, -1.55), (x, y, -1.56), .12, n=24)                                                # 四具霍爾推進器 SPT-140
    for s in (1, -1): m.cyl('dark', (s * .9, 1.4, .9), (s * 1.5, 3.1, 2.1), .03); m.sphere('white', (s * 1.5, 3.1, 2.1), .09); m.cyl('white', (s * .4, -1.5, .5), (s * .4, -1.95, .5), .15, n=20, capm='lens')
    m.box('white', (1.22, -.3, 0), (.03, 1.6, 1.6), mats={'X': 'osr'}); m.box('white', (-1.22, -.3, 0), (.03, 1.6, 1.6), mats={'x': 'osr'}); m.cyl('white', (.6, 1.45, -.5), (.6, 2.0, -.5), .12); m.box('gold', (-.5, 1.6, -.4), (.5, .3, .4))

@reg('hera', ['2024-180'], dims={'bus': '1.6 × 1.6 × 1.7', 'span': '11.5', 'hga': '1.13'}, ref='Hera (space mission)')
def f(m):
    m.box('blackmli', (0, 0, 0), (1.6, 1.7, 1.6)); m.box('alu', (0, .87, 0), (1.62, .05, 1.62)); m.cyl('grey', (0, -.3, .8), (0, -.3, .92), .25); m.dish('white', (0, -.3, .95), (0, 0, 1), .565, .14, back='grey', feed=.38)
    for s in (1, -1):
        for k in (-1, 1): m.tube('grey', [(s * .8, .3, k * .2), (s * 1.2, .3, k * .5), (s * 1.5, .3, k * .5)], .045)
        for i in range(3): m.panel((s * (2.2 + i * 1.45), .3, 0), 1.4, 1.95, cell=.35)
        m.box('white', (0, .2, -.81), (1.1, 1.0, .03), mats={'z': 'osr'})
    m.cyl('dark', (.25, .9, .2), (.25, 1.18, .2), .1, capm='lens'); m.cyl('dark', (.5, .9, .2), (.5, 1.18, .2), .1, capm='lens'); m.box('white', (-.3, 1.0, .2), (.28, .22, .24)); m.box('orange', (-.45, 1.0, -.35), (.25, .24, .4)); m.box('dark', (.4, 1.0, -.4), (.25, .24, .4)); m.cyl('white', (0, .9, -.1), (0, 1.3, -.1), .08)
    m.nozzle((0, -.85, 0), (0, -1, 0), .12, .28); [m.thrusters([((x, -.85, z), (0, -1, 0))], .05) for x in (-.65, .65) for z in (-.65, .65)]

@reg('clipper', ['2024-182'], dims={'height': '5', 'span': '30.5', 'hga': '3.1', 'boom': '8.5'}, ref='Europa Clipper')
def f(m):
    m.cyl('silver', (0, -2.0, 0), (0, 1.2, 0), .8, n=30); m.box('silver', (0, 1.7, 0), (1.6, 1.0, 1.5)); m.cyl('blackmli', (0, -1.3, 0), (0, .3, 0), .95, n=8, flat=True); m.dish('white', (0, -.4, 1.05), (0, 0, 1), 1.55, .4, back='grey', feed=1.0); m.cyl('grey', (0, -.4, .8), (0, -.4, 1.1), .5)
    for s in (1, -1):
        m.cyl('grey', (s * .8, -.6, 0), (s * 1.2, -.6, 0), .12)
        for i in range(5): m.panel((s * (2.6 + i * 2.82), -.6, 0), 2.75, 4.1, front='cellk', cell=.68, frame='kapton')
        m.cyl('grey', (s * 6.8, -.75, 0), (s * 6.8, -.75, 8.8), .025); m.cyl('grey', (s * 6.8, -.75, 0), (s * 6.8, -.75, -8.8), .025)                                                                            # 冰層雷達 REASON:17.6 m 高頻天線
        for q in (4.6, 11.4): m.cyl('alu', (s * q, -.9, -1.38), (s * q, -.9, 1.38), .03); m.cyl('alu', (s * q - .35, -.9, -.8), (s * q - .35, -.9, .8), .02); m.cyl('alu', (s * q, -.62, 0), (s * q, -.9, 0), .03)
    m.truss('grey', (.4, 1.9, -.7), (3.2, 5.6, -7.6), .08, 30, .008); m.box('gold', (3.25, 5.65, -7.7), (.2, .2, .2)); m.box('white', (.3, 2.45, .3), (.7, .5, .7)); m.cyl('white', (-.4, 2.2, .3), (-.4, 2.85, .3), .2, n=20, capm='lens'); m.box('gold', (-.3, 2.4, -.4), (.5, .4, .4)); m.cyl('dark', (.4, 2.2, -.3), (.4, 2.75, -.3), .16, capm='lens')
    [m.nozzle(pol(.55, i * math.pi / 4 + .2, -2.0), (0, -1, 0), .09, .22) for i in range(8)]

@reg('roman', ['2026-199'], axis=(0, 0, 1), dims={'height': '12.7', 'mirror': '2.4'}, ref='Nancy Grace Roman Space Telescope')
def f(m):
    m.cyl('gold', (0, 0, 0), (0, 2.0, 0), 2.1, n=6, flat=True); m.cyl('silver', (0, 2.0, 0), (0, 5.3, 0), 2.0, 1.75, n=6, flat=True)
    for i in range(6): a = 60 * i + 30; r = rot(0, a, 0); m.box('gold' if i % 2 else 'white', r @ V(0, 1.0, 1.84), (1.5, 1.5, .08), (0, a, 0))
    for i in range(8):                                                                                                                 # 八角鏡筒,開口斜切
        a, b = math.radians(45 * i + 22.5), math.radians(45 * i + 67.5); T = lambda t: 8.6 + 1.1 * math.cos(t); m.quad('silver', pol(1.75, a, 5.0), pol(1.75, b, 5.0), pol(1.75, b, T(b)), pol(1.75, a, T(a))); m.quad('black', pol(1.68, b, 5.6), pol(1.68, a, 5.6), pol(1.68, a, T(a)), pol(1.68, b, T(b))); m.quad('dark', pol(1.75, a, T(a)), pol(1.75, b, T(b)), pol(1.68, b, T(b)), pol(1.68, a, T(a)))
    m.cyl('mirror', (0, 5.6, 0), (0, 5.63, 0), 1.2, n=40); m.cyl('dark', (0, 8.0, 0), (0, 8.2, 0), .35, n=20); [m.cyl('dark', pol(.3, t, 8.1), pol(1.66, t, 7.9), .04) for t in (0, 2.09, 4.19)]
    m.box('whitemli', (0, 10.0, 1.95), (3.6, 2.9, .06), (-6, 0, 0))                                                                                                                                              # 可展開遮光罩
    for x in (-1.62, 0, 1.62):
        for y in (2.7, 5.9): m.panel((x * 1.02, y + .1, 2.25 - abs(x) * .16), 1.55, 3.1, rot(0, math.copysign(8, x) if x else 0, 0) @ rot(90, 0, 0), front='cellk', back='silver', cell=.52)
    m.box('gold', (0, .65, 2.12), (4.6, .9, .05)); [m.cyl('grey', (x, y, 1.6), (x * 1.1, y, 2.15), .05) for x in (-1.1, 1.1) for y in (2.4, 4.6, 7.0)]
    m.tube('grey', [(0, 0, -.8), (0, -.9, -1.5)], .07); m.dish('white', (0, -1.0, -1.6), (0, -.4, -1), .85, .2, back='grey', feed=.55); m.box('white', (0, 3.4, -1.85), (2.0, 2.2, .1), mats={'z': 'osr'}); m.cyl('alu', (0, -.15, 0), (0, 0, 0), .95, n=30)

@reg('mmx', ['2026-236'], dims={}, ref='Martian Moons eXploration')
def f(m):
    m.box('gold', (0, .55, 0), (1.7, 1.6, 1.7)); m.box('blackmli', (0, -.6, 0), (2.0, .75, 2.0)); m.cyl('blackmli', (0, 1.35, 0), (0, 2.2, 0), .75, .7, n=30); m.cyl('white', (.0, 2.2, 0), (0, 2.75, 0), .5, .42, n=26); m.lathe('tan', [(.33, 0), (.2, .22), (0, .26)], (.45, 2.3, .55), (.5, .3, .8), 24)                              # 推進、探測、返回三模組
    m.cyl('gold', (-.45, 2.2, .3), (-.45, 3.1, .3), .22, n=20); m.nozzle((.15, 2.75, 0), (0, 1, 0), .22, .5); m.box('amber', (-.7, .9, .88), (.5, .5, .1)); m.dish('white', (.3, .75, .9), (0, .1, 1), .5, .12, back='gold', feed=.34)
    for s in (1, -1):
        m.cyl('grey', (s * .85, .6, 0), (s * 1.35, .6, 0), .06)
        for i in range(3): m.panel((s * 2.3, .6, (i - 1) * 1.72), 1.8, 1.68, front='cellk', cell=.42)
        for k in (1, -1):
            foot = V(s * 1.95, -2.3, k * 1.95); m.cyl('steel', (s * .95, -.4, k * .95), foot, .05); m.cyl('grey', (s * .95, -.9, k * .3), foot + V(0, .25, 0), .025); m.cyl('grey', (s * .3, -.9, k * .95), foot + V(0, .25, 0), .025); m.lathe('steel', [(0, 0), (.2, .03), (.22, .08)], foot, n=20)
    m.box('white', (.2, -.7, 1.02), (.7, .5, .1)); m.cyl('white', (-.3, -.98, .3), (-.3, -1.5, .3), .08); m.cyl('dark', (.4, -.98, .5), (.4, -1.2, .5), .14, capm='lens'); m.box('white', (-.6, -1.05, -.5), (.45, .3, .35)); [m.nozzle((x, -.98, z), (0, -1, 0), .1, .25) for x in (-.7, .7) for z in (-.3, .3)]

@reg('zhurong', [], target='surface', dims={'rover': '2.6 × 3.0 × 1.85'}, ref='Zhurong (rover)')
def f(m):
    r = .15
    for s in (1, -1):
        x = s * .95
        for z in (-.95, 0, .95):
            m.lathe('steel', [(r, -.12), (r, .12)], (x, r, z), (1, 0, 0), 24); m.cyl('grey', (x - .08, r, z), (x + .08, r, z), .06, n=12); [m.box('dark', (x, r + r * math.cos(t), z + r * math.sin(t)), (.23, .018, .018), (math.degrees(t), 0, 0)) for t in [i * math.pi / 5 for i in range(10)]]; m.cyl('white', (s * .74, .52, z), (s * .74, .2, z), .035); m.cyl('grey', (s * .74, .2, z), (x - s * .1, r, z), .03)
        m.tube('grey', [(s * .74, .52, .95), (s * .72, .6, .3), (s * .74, .52, 0)], .03); m.tube('grey', [(s * .72, .6, .3), (s * .72, .58, -.4), (s * .74, .52, -.95)], .03)
    m.box('gold', (0, .62, 0), (1.05, .36, 1.35)); m.box('white', (0, .82, 0), (1.1, .04, 1.45)); m.cyl('dark', (-.2, .84, -.2), (-.2, .87, -.2), .2, n=26, capm='lens'); m.cyl('dark', (.25, .84, -.2), (.25, .87, -.2), .2, n=26, capm='lens')      # 集熱窗
    for s in (1, -1):                                                                                                                  # 蝴蝶翅膀狀的四片太陽能板
        with m.at((s * .56, .86, .0), (0, 0, s * 8)): m.panel((s * .55, 0, .42), 1.02, .8, (0, s * 14, 0), front='cell', cell=.26); m.panel((s * .52, 0, -.5), .98, .86, (0, s * -20, 0), front='cell', cell=.26)
    m.cyl('white', (0, .84, .62), (0, 1.6, .62), .045); m.box('white', (0, 1.7, .62), (.5, .14, .14)); [m.cyl('lens', (x, 1.7, .69), (x, 1.7, .71), .04) for x in (-.18, .18)]; m.box('white', (0, 1.8, .62), (.12, .08, .1)); m.cyl('grey', (.4, .84, .5), (.4, 1.05, .5), .03); m.dish('white', (.4, 1.06, .5), (0, 1, .3), .17, .04)
    m.cyl('grey', (-.45, .8, .75), (-.45, 1.5, .85), .012); m.box('dark', (0, .55, .72), (.4, .14, .06)); m.box('red', (.5, .62, .69), (.12, .08, .01))
