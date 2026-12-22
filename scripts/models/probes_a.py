"""深空探測器 A:1962–2009。每艘依公開照片 / 官方渲染圖與公開尺寸手工拼出(+Y = 朝向 target)。"""
import math
from parts import *

@reg('mariner2', ['1962 A RHO'], dims={'bus': '1.04 × 0.36', 'span': '5.05', 'height': '3.66'}, ref='Mariner 2')
def f(m):
    m.cyl('alu', (0, -.18, 0), (0, .18, 0), .56, n=6, flat=True)
    for i in range(6): a = 60 * i + 30; r = rot(0, a, 0); m.box('silver' if i % 2 else 'white', r @ V(0, 0, .52), (.44, .32, .1), (0, a, 0))
    B = [V(.5 * math.sin(t), .18, .5 * math.cos(t)) for t in [i * math.pi / 3 for i in range(6)]]; T = [V(.2 * math.sin(t), 1.75, .2 * math.cos(t)) for t in [i * math.pi / 3 for i in range(6)]]
    for i in range(6): m.cyl('alu', B[i], T[i], .016, n=6); m.cyl('alu', B[i], T[(i + 1) % 6], .009, n=5)
    for y, r in ((.75, .39), (1.25, .29), (1.75, .2)): m.ring('alu', (0, y, 0), (0, 1, 0), r, .013, 18)
    m.cyl('alu', (0, 1.75, 0), (0, 1.95, 0), .2, .25); m.cyl('carbon', (0, 1.95, 0), (0, 2.45, 0), .25, capm='white', n=28)          # 頂端全向天線
    m.sphere('steel', (.3, 1.1, .05), .15, 16); m.box('white', (-.28, .85, .12), (.2, .26, .2))
    m.dish('alu', (0, .8, .42), (0, .15, 1), .25, .07, feed=.2)                                                                       # 微波輻射計
    m.cyl('grey', (0, -.18, 0), (0, -.55, 0), .03); m.dish('alu', (0, -.6, 0), (.35, -1, 0), .6, .16, back='grey', feed=.45)           # 高增益天線
    m.panel((1.42, .1, 0), 1.52, .76, seg=2, front='cellk'); m.panel((-1.42, .1, 0), 1.52, .76, seg=2, front='cellk'); m.panel((-2.36, .1, 0), .31, .76, front='whitemli', back='white')
    for s in (1, -1): m.cyl('alu', (s * .5, .05, .2), (s * .66, .1, .3), .015); m.cyl('alu', (s * .5, .05, -.2), (s * .66, .1, -.3), .015)

@reg('pioneer6', ['1965-105'], target='north', dims={'bus': '⌀0.94 × 0.81', 'boom': '2.1'}, ref='Pioneer 6, 7, 8, and 9')
def f(m):
    m.lathe('cellk', [(.47, -.4), (.47, -.09)], n=36); m.lathe('cellk', [(.47, .09), (.47, .4)], n=36); m.lathe('alu', [(.475, -.09), (.475, .09)], n=36)
    m.lathe('dark', [(.47, .4), (.44, .4), (.42, .28), (0, .28)], n=36); m.lathe('silver', [(0, -.38), (.47, -.4)], n=36)
    for i in range(12): t = i * math.pi / 6 + .2; m.box('dark' if i % 3 else 'lens', (.475 * math.sin(t), 0, .475 * math.cos(t)), (.07, .08, .03), (0, math.degrees(t), 0))
    for i in range(3):
        t = 2 * math.pi * i / 3; d = V(math.sin(t), 0, math.cos(t)); m.cyl('alu', d * .47, d * 2.1, .013, n=8); m.ring('alu', d * .5, d, .035, .01, 12)
    m.cyl('white', V(0, -.0, 2.1), V(0, 0, 2.28), .06); a = V(math.sin(2.094), 0, math.cos(2.094)) * 2.1; m.box('alu', a, (.05, .16, .05)); a = V(math.sin(4.189), 0, math.cos(4.189)) * 2.1; m.sphere('steel', a, .05)
    m.cyl('white', (0, .28, 0), (0, 1.72, 0), .022, n=10); m.cyl('white', (0, 1.35, 0), (0, 1.72, 0), .04, n=12); m.cyl('alu', (.1, -.4, 0), (.1, -1.15, 0), .008); m.cyl('alu', (-.1, -.4, 0), (-.1, -.85, 0), .008)

@reg('ulysses', ['1990-090'], target='earth', dims={'bus': '3.2 × 3.3 × 2.1', 'hga': '1.65', 'boom': '5.6'}, ref='Ulysses (spacecraft)', omit=('72 公尺線天線', '72 m wire antenna'))
def f(m):
    m.box('gold', (0, 0, 0), (1.5, .85, 1.7)); m.box('gold', (.98, -.05, .1), (.5, .65, 1.1)); m.box('gold', (-.95, .05, 0), (.45, .55, 1.3)); m.box('gold', (0, -.1, 1.02), (1.0, .6, .4)); m.box('blackmli', (0, .48, 0), (1.3, .12, 1.4))
    m.dish('carbon', (0, .62, 0), (0, 1, 0), .825, .26, back='gold', feed=.85, strut='dark'); m.cyl('kapton', (.35, .7, .1), (.35, .73, .1), .1); m.cyl('kapton', (-.3, .68, .2), (-.3, .71, .2), .1)
    for k in (-1, 1): m.cyl('grey', (1.2, -.1, k * .25), (1.75, -.12, 0), .03)
    rtg(m, (1.75, -.12, 0), (1, -.05, 0)); m.box('silver', (1.4, .2, 0), (.03, .8, .9))
    m.tube('dark', [(-1.15, 0, .3), (-3.2, 0, .3), (-5.4, 0, .3)], .03); m.box('gold', (-3.6, 0, .3), (.3, .2, .2)); m.box('gold', (-5.4, 0, .3), (.22, .2, .2)); m.sphere('gold', (-4.5, 0, .3), .11)
    m.cyl('grey', (0, -.43, .3), (0, -1.6, .3), .02); m.cyl('white', (.5, -.1, 1.2), (.5, -.1, 1.5), .09); m.cyl('dark', (-.3, 0, 1.2), (-.3, .05, 1.55), .12); bolts(m, .45, -.46, 8)
    for x in (-1.1, 1.2): m.thrusters([((x, .1, -.75), (0, 0, -1)), ((x, .2, -.7), (0, 1, 0))], .04)

@reg('pathfinder', ['1996-068'], target='surface', dims={'open': '2.75', 'height': '1.5', 'rover': '0.65 × 0.48 × 0.30'}, ref='Mars Pathfinder')
def f(m):
    S, h = 1.6, 1.6 * math.sqrt(3) / 2; c = .22
    def tri(cx, cz, ang, y, cells, tilt=0):
        with m.at((cx, y, cz), (0, ang, 0)):
            r = S / math.sqrt(3); P = []
            for i in range(3):
                t = 2 * math.pi * i / 3; v = V(r * math.sin(t), 0, r * math.cos(t)); n1 = V(r * math.sin(t - 2.094), 0, r * math.cos(t - 2.094)); n2 = V(r * math.sin(t + 2.094), 0, r * math.cos(t + 2.094)); P += [v + (n1 - v) * c / S, v + (n2 - v) * c / S]
            for i in range(6):
                a, b = P[i], P[(i + 1) % 6]; m.quad('cellk' if cells else 'gold', (0, .03, 0), a + V(0, .03, 0), (a + b) / 2 + V(0, .03, 0), b + V(0, .03, 0), uv=(1, 1)); m.quad('gold', a, b, b + V(0, .03, 0), a + V(0, .03, 0)); m.cyl('alu', a + V(0, .02, 0), b + V(0, .02, 0), .018, n=6)
            m.quad('panelback', P[0], P[1], P[2], P[3]); m.quad('panelback', P[0], P[3], P[4], P[5])
    tri(0, 0, 0, .32, False)
    for i in range(3): t = math.pi + 2 * math.pi * i / 3; d = 2 * S / math.sqrt(3) / 2; tri(d * math.sin(t), d * math.cos(t), 180, .28, True)
    for i in range(3):                                                                                                               # 洩氣的氣囊
        t = math.pi + 2 * math.pi * i / 3
        for k in (-.55, 0, .55): a = t + k; q = 1.25 if k else 1.62; m.sphere('tan', (q * math.sin(a), .1, q * math.cos(a)), .3, 14, squash=.45)
    m.box('blackmli', (0, .5, .02), (.62, .3, .5)); m.box('white', (0, .7, .14), (.5, .16, .3), (-14, 0, 0)); m.cyl('alu', (0, .65, -.12), (0, 1.18, -.12), .06, n=12); m.cyl('white', (-.1, 1.27, -.12), (.1, 1.27, -.12), .09, n=16)
    for x in (-.05, .05): m.cyl('lens', (x, 1.27, -.04), (x, 1.27, -.02), .022)
    m.cyl('white', (.28, .62, -.1), (.28, 1.0, -.1), .02); m.cyl('white', (.28, 1.0, -.1), (.28, 1.03, -.12), .13, n=20); m.cyl('grey', (-.75, .3, .55), (-.75, 1.4, .55), .013); m.sphere('white', (-.75, 1.1, .55), .03)
    with m.at((0, .33, -.95)):                                                                                                       # 旅居者號探測車
        m.box('gold', (0, .2, 0), (.38, .12, .5)); m.panel((0, .3, 0), .46, .6, front='cellk', cell=.3, t=.02); m.cyl('white', (-.17, .3, .24), (-.17, .62, .24), .008)
        for x in (-.22, .22):
            for z in (-.24, 0, .24): m.cyl('steel', (x - .035, .065, z), (x + .035, .065, z), .065, n=16)
            m.tube('alu', [(x, .065, -.24), (x, .16, -.12), (x, .065, 0)], .01); m.tube('alu', [(x, .16, -.12), (x, .2, .08), (x, .065, .24)], .01)

@reg('ace', ['1997-045'], dims={'bus': '⌀1.6–2 × 1.0', 'span': '8.3'}, ref='Advanced Composition Explorer')
def f(m):
    m.cyl('silver', (0, -.5, 0), (0, .5, 0), .87, n=8, flat=True); m.cyl('alu', (0, .5, 0), (0, .56, 0), .9, n=8, flat=True); m.cyl('alu', (0, -.56, 0), (0, -.5, 0), .9, n=8, flat=True)
    for i in range(8):
        a = 45 * i + 22.5; r = rot(0, a, 0)
        m.box(('white', 'gold', 'dark', 'silver')[i % 4], r @ V(0, .05 * (i % 3), .9), (.4, .45 + .12 * (i % 2), .22), (0, a, 0))
        if i % 2: m.cyl('dark', r @ V(.08, .1, 1.0), r @ V(.08, .1, 1.09), .1, n=14)
    for i in range(4): a = 45 + 90 * i; r = rot(0, a, 0); m.panel(r @ V(0, .5, .87 + .8), .86, 1.49, (0, a, 0), front='cell', back='kapton'); m.cyl('grey', r @ V(.3, .5, .8), r @ V(.3, .5, .95), .03); m.cyl('grey', r @ V(-.3, .5, .8), r @ V(-.3, .5, .95), .03)
    for a in (45, 225): r = rot(0, a, 0); m.cyl('alu', r @ V(0, .5, 2.4), r @ V(0, .5, 4.05), .018); m.box('gold', r @ V(0, .5, 4.1), (.12, .1, .14), (0, a, 0))
    for p, h, q in (((.35, .3), .32, .16), ((-.38, .28), .4, .13), ((.1, -.42), .28, .2), ((-.35, -.3), .22, .15)): m.cyl('white', (p[0], .56, p[1]), (p[0], .56 + h, p[1]), q, n=16, capm='black')
    m.box('gold', (.42, .66, -.05), (.24, .2, .3)); m.dish('white', (0, -.62, 0), (0, -1, 0), .38, .11, feed=.3); m.cyl('grey', (0, -.56, 0), (0, -.64, 0), .1)

@reg('nozomi', ['1998-041'], target='earth', dims={'bus': '1.6 × 1.6 × 0.58', 'span': '6.22', 'boom': '5'}, ref='Nozomi (spacecraft)', omit=('50 公尺線天線', '50 m wire antennas'))
def f(m):
    m.cyl('gold', (0, -.29, 0), (0, .29, 0), .86, n=8, flat=True); m.cyl('alu', (0, .29, 0), (0, .33, 0), .84, n=8, flat=True); m.dish('white', (0, .36, 0), (0, 1, 0), .8, .2, back='grey', feed=.62, struts=4, strut='gold')
    m.nozzle((0, -.29, 0), (0, -1, 0), .17, .42); m.cyl('steel', (0, -.42, 0), (0, -.29, 0), .35)
    wings(m, 1.2, 1.9, .92, y=0, seg=2, yoke=.45)
    m.truss('dark', (.3, -.1, .75), (1.0, -.1, 5.6), .06, 26, .006); m.box('gold', (1.02, -.1, 5.7), (.12, .12, .12)); m.cyl('white', (-.2, 0, -.8), (-.45, 0, -1.8), .02); m.sphere('white', (-.46, 0, -1.84), .07)
    for i in range(6): t = .5 + i * 1.05; m.box(('white', 'dark', 'gold')[i % 3], (.88 * math.sin(t), -.05, .88 * math.cos(t)), (.24, .28, .2), (0, math.degrees(t), 0))

@reg('stardust', ['1999-003'], dims={'bus': '1.7 × 0.66 × 0.66', 'span': '4.8'}, ref='Stardust (spacecraft)')
def f(m):
    m.box('gold', (0, 0, 0), (1.7, .66, .66)); m.box('silver', (.95, 0, 0), (.05, .9, .95))                                          # 本體 + 惠普爾防護盾
    for i in range(3): m.box('white', (1.03 + .07 * i, .02, 0), (.02, 1.0 - .1 * i, 1.1 - .12 * i))
    for s in (1, -1):
        m.panel((-.45, .05, s * 1.35), 3.9, .84, front='cellk', cell=.42, seg=2, frame='lgrey'); m.box('white', (1.55, .05, s * 1.35), (.06, .24, .98)); m.box('white', (1.63, .05, s * 1.35), (.03, .2, .9))
        for x in (-.4, .4): m.cyl('grey', (x, .05, s * .33), (x, .05, s * .94), .03)
    m.lathe('tan', [(0, -.32), (.2, -.28), (.405, -.02), (.4, .04)], (-.92, .02, 0), (-1, 0, 0), 28); m.lathe('dark', [(.4, .04), (.22, .14), (0, .14)], (-.92, .02, 0), (-1, 0, 0), 28)
    m.lathe('white', [(.41, 0), (.2, .26), (0, .3)], (-1.15, -.42, 0), (-.5, -1, 0), 28); m.cyl('grey', (-1.0, .1, 0), (-1.0, .62, 0), .025)
    with m.at((-1.0, .92, 0), (0, 0, 78)):                                                                                           # 氣凝膠收集器
        m.cyl('alu', (0, -.02, 0), (0, .02, 0), .32, n=24); m.panel((0, .03, 0), .42, .42, front='osr', t=.01, cell=.12)
    m.dish('white', (-.1, .36, 0), (0, 1, 0), .3, .08, feed=.22); tracker(m, (.6, .33, .2), (.4, 1, 0)); m.cyl('dark', (.75, -.25, .33), (1.0, -.25, .45), .1, capm='lens')
    for x in (-.7, .7): m.thrusters([((x, -.33, k * .28), (0, -1, 0)) for k in (-1, 1)], .035)

@reg('odyssey', ['2001-013'], dims={'bus': '2.2 × 1.7 × 2.6', 'span': '5.7', 'boom': '6.2'}, ref='2001 Mars Odyssey')
def f(m):
    m.box('amber', (0, 0, 0), (2.0, 1.5, 1.7)); m.box('gold', (.1, .82, 0), (1.5, .22, 1.3)); m.box('blackmli', (0, -.8, 0), (1.6, .14, 1.4)); m.nozzle((0, -.85, 0), (0, -1, 0), .16, .4)
    for i, z in enumerate((-1.95, 0, 1.95)): m.panel((-1.55, .2, z), 1.5, 1.86, front='cellk', cell=.46, frame='alu')
    m.cyl('grey', (-1.0, .1, 0), (-.8, .1, 0), .06); m.box('dark', (-1.55, .15, 0), (.3, .06, 5.6))
    m.truss('white', (.9, -.2, .5), (6.6, -.2, .5), .1, 30, .009); m.cyl('white', (6.6, -.2, .5), (6.95, -.2, .5), .16, n=18); m.cyl('grey', (6.95, -.2, .5), (6.95, .12, .5), .27, n=24, capm='alu'); m.cyl('gold', (6.62, .4, .5), (6.66, .42, .5), .3, n=22); m.box('dark', (6.75, -.45, .5), (.16, .3, .16))
    m.tube('gold', [(.3, .6, -.85), (.3, 1.2, -1.35), (.3, 1.75, -1.5)], .035); m.dish('white', (.3, 1.85, -1.5), (.25, 1, -.2), .65, .17, back='grey', feed=.5); m.box('silver', (.3, 1.72, -1.5), (.3, .22, .3))
    for p, q in (((.55, .0, .87), .13), ((.15, .3, .87), .09), ((-.4, -.2, .87), .11)): m.cyl('white', p, V(*p) + V(0, 0, .2), q, n=16, capm='black')
    m.box('white', (-.5, .35, .9), (.5, .4, .06)); m.cyl('white', (.8, .75, .5), (.8, 1.1, .6), .03)

@reg('wmap', ['2001-027'], axis=(0, -1, 0), dims={'height': '3.6', 'shield': '5.1'}, ref='Wilkinson Microwave Anisotropy Probe')
def f(m):
    n = 12; R = 2.55
    for i in range(n):                                                                                                               # 六片太陽能板 + 之間的隔熱布
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; A = lambda t, r, y: V(r * math.sin(t), y, r * math.cos(t)); q = i % 2 == 0
        m.quad('gold', A(a, .6, .02), A(a, R, .02), A(b, R, .02), A(b, .6, .02)); m.quad('cell' if q else 'gold', A(b, .7, -.02), A(b, R * .97, -.02), A(a, R * .97, -.02), A(a, .7, -.02), uv=(4, 2)); m.cyl('alu', A(a, R, 0), A(b, R, 0), .02, n=5)
    m.cyl('gold', (0, 0, 0), (0, .62, 0), .95, n=6, flat=True); m.cyl('blackmli', (0, -.12, 0), (0, .0, 0), .7, n=6, flat=True)
    for i in range(6): a = 60 * i + 30; r = rot(0, a, 0); m.box('white' if i % 2 else 'gold', r @ V(0, .32, .9), (.45, .36, .12), (0, a, 0))
    m.lathe('silver', [(.85, .62), (.5, .8), (.5, 1.1)], n=30); m.lathe('silver', [(.95, .64), (.95, .72), (.5, .84)], n=30); m.box('white', (0, 1.45, 0), (1.1, .7, .5))
    for s in (1, -1):
        m.box('white', (s * .66, 1.95, 0), (.05, 1.7, 1.75), (0, 0, 0))                                                              # 大面積散熱板
        with m.at((0, 2.72, s * .42), (s * 68, 0, 0)): m.lathe('alu', [(0, 0), (.3, .02), (.55, .07), (.75, .14)], n=32); m.lathe('gold', [(0, -.02), (.55, .04), (.76, .13)], n=32)
        with m.at((0, 1.5, s * 1.18), (s * -58, 0, 0)): m.lathe('alu', [(0, 0), (.3, .02), (.5, .06)], n=26); m.lathe('gold', [(0, -.03), (.5, .05)], n=26)
        for x in (-.3, 0, .3): m.cyl('gold', (x, 1.4, s * .25), (x, 1.75, s * .52), .05, .09, n=10)
        m.box('gold', (0, 1.55, s * .62), (1.2, .06, 1.1), (s * -20, 0, 0)); m.cyl('grey', (.4, 1.2, s * .3), (.4, 2.5, s * .3), .03); m.cyl('grey', (-.4, 1.2, s * .3), (-.4, 2.5, s * .3), .03)

@reg('genesis', ['2001-034'], dims={'bus': '2.3 × 2.0', 'span': '7.9', 'dia': '1.5'}, ref='Genesis (spacecraft)')
def f(m):
    m.box('amber', (0, -.35, 0), (2.0, .34, 1.7)); m.box('gold', (0, -.6, 0), (1.5, .2, 1.3)); wings(m, 1.35, 2.6, .92, y=-.3, seg=3, yoke=.4)
    for s in (1, -1): m.box('kapton', (s * 3.75, -.3, 0), (.12, .02, 1.02))
    m.lathe('white', [(.76, 0), (.76, .1), (.68, .16), (.62, .12), (.6, .0), (0, .0)], (0, -.1, 0), n=36); m.lathe('tan', [(.76, 0), (.4, -.12), (0, -.14)], (0, -.1, 0), n=36)   # 返回艙本體
    m.lathe('tan', [(.76, 0), (.5, .3), (.25, .42), (0, .44)], (0, .55, -1.18), (0, .45, -1), 36); m.lathe('gold', [(.72, 0), (.45, .25), (0, .34)], (0, .55, -1.18), (0, .45, -1), 30); m.ring('white', (0, .55, -1.18), (0, .45, -1), .74, .03)
    m.cyl('gold', (0, -.05, 0), (0, .22, 0), .42, n=30, capm='gold'); m.ring('dark', (0, .23, 0), (0, 1, 0), .38, .025)               # 科學罐
    for p, r in (((.0, .3, .0), .34), ((-.62, .42, .28), .34), ((.5, .5, .45), .34)):                                                # 六角收集片陣列
        m.cyl('gold', p, V(*p) + V(0, .02, 0), r, n=24)
        for i in range(7): t = i * math.pi / 3; q = 0 if i == 6 else r * .62; m.cyl('osr' if i % 2 else 'lens', (p[0] + q * math.sin(t), p[1] + .02, p[2] + q * math.cos(t)), (p[0] + q * math.sin(t), p[1] + .03, p[2] + q * math.cos(t)), r * .29, n=6, flat=True)
    m.lathe('gold', [(.42, 0), (.42, .12), (.36, .14), (0, .1)], (0, .3, 1.15), (0, .5, 1), 26); m.cyl('white', (0, -.05, .7), (0, .2, 1.0), .05)
    for s in (1, -1): m.cyl('white', (s * .85, -.2, -.6), (s * .85, .12, -.75), .1, n=14, capm='black'); m.sphere('steel', (s * .55, -.6, .65), .24)

def hayabusa_bus(m, d, wing, ion, disc):
    w, h, l = d; m.box('amber', (0, 0, 0), (w, h, l)); m.box('silver', (0, h / 2 + .01, 0), (w * .96, .03, l * .96)); m.box('osr', (0, .05, -l / 2 - .01), (w * .6, h * .55, .02), mats={'z': 'osr'})
    for i, (x, y) in enumerate(ion): m.cyl('alu', (w / 2, y, x), (w / 2 + .1, y, x), .09, n=20); m.cyl('lens', (w / 2 + .1, y, x), (w / 2 + .105, y, x), .075, n=20); m.cyl('white', (w / 2 + .02, y + .13, x), (w / 2 + .14, y + .1, x), .02)
    m.cyl('gold', (0, -h / 2, .1), (0, -h / 2 - .35, .1), .14, .1, n=18); m.cyl('alu', (0, -h / 2 - .35, .1), (0, -h / 2 - .95, .1), .085, n=16); m.lathe('steel', [(.085, 0), (.14, -.14)], (0, -h / 2 - .95, .1), n=16)
    for y in (.42, .55, .68, .81): m.ring('gold', (0, -h / 2 - y, .1), (0, 1, 0), .09, .012, 14)
    for s in (1, -1):
        for z in (l * .36, -l * .36): m.thrusters([((s * w / 2 * .95, -h / 2, z), (0, -1, .15)), ((s * w / 2 * .95, h / 2, z), (0, 1, .15))], .035)

@reg('hayabusa', ['2003-019'], dims={'bus': '1.0 × 1.6 × 1.1', 'span': '5.7'}, ref='Hayabusa')
def f(m):
    hayabusa_bus(m, (1.5, 1.1, 1.05), 0, ((-.22, .2), (.22, .2), (-.22, -.18), (.22, -.18)), 0)
    m.dish('lgrey', (0, .62, 0), (0, 1, 0), .75, .16, back='grey')
    for i in range(3): t = 2 * math.pi * i / 3; m.cyl('white', (.4 * math.sin(t), .62, .4 * math.cos(t)), (.06 * math.sin(t), 1.32, .06 * math.cos(t)), .02)
    m.cyl('white', (0, 1.28, 0), (0, 1.36, 0), .09)
    for s in (1, -1):
        for k in (-1, 1): m.cyl('white', (s * .7, .5, k * .15), (s * 1.3, .5, k * .15), .018)
        m.panel((s * 1.72, .5, 0), .8, 1.35, front='cell'); m.panel((s * 2.5, .5, 0), .7, 2.05, front='cell'); m.panel((s * 1.72, .5, 1.05), .8, .68, front='cell'); m.panel((s * 1.72, .5, -1.05), .8, .68, front='cell')
    m.sphere('gold', (.0, -.25, .55), .2, 18); m.box('dark', (.35, .25, .54), (.24, .32, .05), mats={'Z': 'osr'}); m.box('dark', (-.35, .25, .54), (.24, .32, .05), mats={'Z': 'osr'}); m.cyl('dark', (0, .28, .52), (0, .28, .68), .08, capm='lens')

@reg('hayabusa2', ['2014-076'], dims={'bus': '1.0 × 1.6 × 1.25', 'span': '6', 'depth': '4.23'}, ref='Hayabusa2')
def f(m):
    hayabusa_bus(m, (1.6, 1.25, 1.0), 0, ((-.2, .25), (.2, .25), (-.2, -.15), (.2, -.15)), 0)
    m.cyl('white', (-.38, .64, 0), (-.38, .7, 0), .42, n=32, capm='lgrey'); m.cyl('white', (.42, .64, 0), (.42, .7, 0), .38, n=32, capm='gold')      # 兩具平板高增益天線
    for s in (1, -1):
        for k in (-1, 1): m.tube('dark', [(s * .8, .5, k * .2), (s * 1.45, .5, k * .45)], .025)
        for i in (-1, 0, 1): m.panel((s * 2.22, .5, i * 1.42), 1.5, 1.37, front='cellk', cell=.46)
    m.lathe('tan', [(.2, 0), (.16, .1), (0, .14)], (0, -.1, .5), (0, 0, 1), 24); m.lathe('copper', [(.16, -.12), (.15, 0), (0, .02)], (-.55, -.62, -.2), (0, -1, 0), 20); m.box('dark', (.5, -.68, -.2), (.3, .16, .3))
    tracker(m, (.6, .3, .5), (.3, .3, 1)); m.cyl('dark', (.35, -.6, .3), (.35, -.75, .3), .08, capm='lens')

def express(m, wing, seg, hga, front, cyl=True):
    m.box('blackmli' if front == 'cellk' else 'gold', (0, 0, 0), (1.5, 1.4, 1.8)); m.box('gold', (0, .72, 0), (1.4, .06, 1.7)); m.box('white', (.76, 0, .3), (.02, .9, .8), mats={'X': 'osr'}); m.box('white', (-.76, 0, .3), (.02, .9, .8), mats={'x': 'osr'})
    wings(m, 1.75, wing, 1.8, seg=seg, yoke=1.0, front=front, style='A', cell=.45, back='carbon')
    m.dish('white' if front == 'cellk' else 'carbon', (0, .05, .98), (0, 0, 1), hga / 2, hga * .13, back='gold', feed=hga * .34, strut='dark'); m.nozzle((0, 0, -.9), (0, 0, -1), .17, .42)
    m.cyl('steel', (0, -.7, 0), (0, -.8, 0), .47, n=30); m.box('white', (-.35, -.78, .5), (.35, .18, .5)); m.cyl('dark', (.35, -.7, .5), (.35, -.98, .5), .13, capm='lens'); m.cyl('white', (.1, -.7, -.55), (.1, -.92, -.55), .1, capm='black'); m.box('dark', (-.4, -.8, -.5), (.3, .2, .3))
    for x in (-.6, .6):
        for y in (-.5, .5): m.thrusters([((x, y, -.9), (0, 0, -1))], .045)
    tracker(m, (.5, .72, -.5), (.3, 1, -.3)); omni(m, (-.6, .72, .6), (0, 1, .4))

@reg('marsexpress', ['2003-022'], dims={'bus': '1.5 × 1.8 × 1.4', 'span': '12', 'hga': '1.65'}, ref='Mars Express', omit=('兩支 20 公尺雷達天線', 'two 20 m radar booms'))
def f(m): express(m, 4.2, 4, 1.65, 'cellk')

@reg('venusexpress', ['2005-045'], dims={'bus': '1.5 × 1.8 × 1.4', 'span': '8', 'hga': '1.3'}, ref='Venus Express')
def f(m):
    express(m, 2.25, 2, 1.3, 'cell')
    for s in (1, -1):
        for i in range(9): m.box('osr', (s * (1.86 + i * .25), .02, 0), (.07, .006, 1.76))                                          # 電池之間的鏡面條
    m.cyl('white', (.2, .72, .6), (.45, 1.75, .6), .012); m.box('dark', (.46, 1.78, .6), (.08, .08, .08))

@reg('newhorizons', ['2006-001'], target='earth', dims={'bus': '2.2 × 2.1 × 0.7', 'hga': '2.1'}, ref='New Horizons')
def f(m):
    P = [(-1.0, .55), (-1.0, -.55), (-.75, -.8), (.95, -.42), (1.15, -.2), (1.15, .2), (.95, .42), (-.75, .8)]; y0, y1 = -.35, .33          # 三角形本體(上視)
    for i in range(len(P)): a, b = P[i], P[(i + 1) % len(P)]; m.quad('silver', (a[0], y0, a[1]), (a[0], y1, a[1]), (b[0], y1, b[1]), (b[0], y0, b[1])); m.quad('silver', (0, y1, 0), (a[0], y1, a[1]), ((a[0] + b[0]) / 2, y1, (a[1] + b[1]) / 2), (b[0], y1, b[1])); m.quad('silver', (0, y0, 0), (b[0], y0, b[1]), ((a[0] + b[0]) / 2, y0, (a[1] + b[1]) / 2), (a[0], y0, a[1]))
    m.cyl('gold', (-.05, .33, 0), (-.05, .52, 0), .5, .65); m.dish('white', (-.05, .55, 0), (0, 1, 0), 1.05, .32, back='gold', feed=1.02, strut='white'); m.dish('white', (-.05, 1.55, 0), (0, 1, 0), .15, .05); m.cyl('white', (-.05, 1.6, 0), (-.05, 1.78, 0), .03)
    m.cyl('gold', (1.15, 0, 0), (1.34, -.02, 0), .26, .3, n=12); rtg(m, (1.4, -.03, 0), (1, -.06, 0), 1.13, .24)
    for x, z, ry in ((-.35, .69, 12), (.15, .6, 12), (-.35, -.69, 12), (.45, -.53, -12)):                                            # 散熱百葉
        m.box('dark', (x, -.02, z), (.36, .3, .03), (0, ry if z > 0 else -ry, 0))
        for i in range(5): m.box('alu', (x, -.12 + .05 * i, z + (.02 if z > 0 else -.02)), (.34, .012, .03), (0, ry if z > 0 else -ry, 0))
    m.cyl('dark', (-.95, .05, .2), (-1.28, .05, .2), .15, n=20, capm='lens'); m.cyl('blackmli', (-.8, .0, -.35), (-1.2, .0, -.35), .19, n=20, capm='black'); m.box('white', (-1.1, -.15, 0), (.22, .22, .24)); m.cyl('white', (-.5, -.35, 0), (-.5, -.43, 0), .42, n=28); m.ring('alu', (-.5, -.44, 0), (0, 1, 0), .38, .02)
    m.box('gold', (.5, .1, .55), (.24, .24, .2)); m.cyl('white', (.6, -.35, 0), (.6, -.46, 0), .22, n=20); tracker(m, (-.6, .33, -.6), (-.5, .7, -.7)); tracker(m, (-.6, .33, .55), (-.5, .7, .7))
    for x, z in ((-.95, .6), (-.95, -.6), (.95, .36), (.95, -.36)): m.thrusters([((x, .15, z), (0, 0, 1 if z > 0 else -1)), ((x, -.2, z), (0, -1, 0))], .03)

@reg('stereo', ['2006-047'], dims={'bus': '1.14 × 2.03 × 1.22', 'span': '6.47', 'hga': '1.2'}, ref='STEREO', omit=('三支 6 公尺線天線', 'three 6 m wire antennas'))
def f(m):
    m.box('silver', (0, 0, 0), (1.2, 1.9, 1.1)); m.box('blackmli', (0, .97, 0), (1.05, .06, 1.0)); wings(m, .82, 2.4, .76, y=.35, seg=2, yoke=.24, front='cellk', cell=.38, frame='alu')
    m.box('white', (.15, 1.1, .15), (.5, .5, .42)); m.cyl('white', (-.3, .97, -.2), (-.3, 1.55, -.2), .12, n=18, capm='black'); m.cyl('white', (.05, 1.3, .2), (.05, 1.62, .2), .09, n=16, capm='lens'); m.cyl('gold', (.32, 1.3, .1), (.32, 1.5, .1), .08, capm='black'); m.box('white', (-.2, 1.08, .3), (.3, .25, .25))
    m.dish('white', (0, .1, .72), (0, 0, 1), .6, .15, back='silver', feed=.44, struts=4); m.cyl('grey', (0, .1, .5), (0, .1, .74), .12)
    m.box('white', (0, .3, -.72), (.6, .5, .32)); m.cyl('black', (0, .3, -.88), (0, .3, -.95), .16, capm='lens')                       # HI 日球成像儀
    m.cyl('dark', (.2, -.95, 0), (.2, -5.2, 0), .025); m.box('gold', (.2, -3.8, 0), (.12, .2, .12)); m.box('gold', (.2, -5.25, 0), (.14, .14, .14)); m.cyl('steel', (-.1, -.95, 0), (-.1, -1.05, 0), .42, n=28)

def lander(m, R, span, deckh, seis):
    deck = .75; m.cyl('tan', (0, deckh - .16, 0), (0, deckh, 0), deck, n=8, flat=True, capm='tan'); m.cyl('blackmli', (0, deckh - .34, 0), (0, deckh - .16, 0), deck * .78, deck * .95, n=12)
    for i in range(3):
        t = 2 * math.pi * i / 3 + math.pi / 6; d = V(math.sin(t), 0, math.cos(t)); foot = d * 1.12; m.cyl('alu', d * .72 + V(0, deckh - .15, 0), foot + V(0, .06, 0), .035, n=10); m.lathe('alu', [(0, .05), (.13, .02), (.15, .06)], foot, n=18)
        for k in (-1, 1): e = V(math.cos(t), 0, -math.sin(t)) * .3 * k; m.cyl('alu', d * .6 + e + V(0, deckh - .3, 0), foot + V(0, .1, 0), .016, n=6)
        for q in (-.25, 0, .25): a = t + 1.05 + q; m.nozzle((.55 * math.sin(a), deckh - .3, .55 * math.cos(a)), (0, -1, 0), .045, .12)
    for s in (1, -1): m.sphere('tan', (.4, deckh - .25, s * .45), .22, 16); fan(m, (s * (span / 2 - R), deckh - .02, 0), R, 10); m.cyl('grey', (s * .65, deckh - .05, 0), (s * (span / 2 - 2 * R + .05), deckh - .03, 0), .03)
    m.box('tan', (.1, deckh + .1, -.3), (.42, .2, .34)); m.box('white', (-.32, deckh + .08, -.25), (.24, .16, .3))

@reg('phoenix', ['2007-034'], target='surface', dims={'span': '5.52', 'deck': '1.5', 'height': '2.2'}, ref='Phoenix (spacecraft)')
def f(m):
    lander(m, .92, 5.52, .98, False); m.cyl('white', (.35, .98, .3), (.35, 1.8, .3), .035); m.cyl('white', (.22, 1.86, .3), (.48, 1.86, .3), .08, n=14)
    for x in (.29, .41): m.cyl('lens', (x, 1.86, .38), (x, 1.86, .39), .025)
    m.cyl('white', (-.45, .98, -.4), (-.45, 2.2, -.4), .016); m.sphere('white', (-.45, 2.2, -.4), .03)
    m.tube('white', [(.1, 1.02, .5), (.1, 1.55, 1.0), (.1, .75, 1.75), (.1, .3, 1.85)], .035); m.box('steel', (.1, .26, 1.9), (.12, .1, .16)); m.box('gold', (-.2, 1.1, .2), (.5, .24, .3)); m.cyl('white', (0, 1.1, 0), (0, 1.32, 0), .1); m.cyl('blackmli', (-.05, 1.1, -.35), (-.05, 1.35, -.35), .12, capm='lens')

@reg('insight', ['2018-042'], target='surface', dims={'span': '6.0', 'deck': '1.56', 'dia': '2.15'}, ref='InSight')
def f(m):
    lander(m, 1.075, 6.0, .95, True); m.tube('white', [(-.3, 1.0, .4), (-.3, 1.55, .9), (-.3, 1.15, 1.65)], .035); m.tube('grey', [(-.3, 1.15, 1.65), (-.3, .9, 1.68)], .012); m.box('dark', (-.3, 1.4, 1.2), (.1, .09, .1), mats={'Z': 'lens'})
    m.lathe('white', [(.36, 0), (.34, .16), (.2, .3), (0, .34)], (-.45, .02, 2.1), n=28); m.ring('steel', (-.45, .03, 2.1), (0, 1, 0), .37, .02); m.tube('white', [(-.3, .9, .7), (-.35, .05, 1.2), (-.42, .04, 1.75)], .012)   # SEIS 地震儀(防風罩)
    m.box('white', (.6, .1, 2.0), (.2, .1, .3)); m.cyl('grey', (.6, .02, 2.05), (.6, .5, 2.05), .04); m.cyl('white', (.25, 1.0, -.2), (.25, 1.3, -.2), .015); m.box('white', (.25, 1.32, -.2), (.3, .04, .05)); m.cyl('white', (0, 1.15, .1), (0, 1.35, .1), .3, .3, n=6, flat=True) if 0 else m.dish('white', (.1, 1.12, .12), (0, 1, .2), .3, .06)

@reg('kepler', ['2009-011'], axis=(0, 0, 1), dims={'height': '4.7', 'dia': '2.7', 'mirror': '1.4'}, ref='Kepler space telescope')
def f(m):
    m.cyl('white', (0, 0, 0), (0, .75, 0), 1.3, n=6, flat=True); m.cyl('gold', (0, .75, 0), (0, 1.1, 0), 1.1, .95, n=24)
    n = 40; r = .8; top = lambda t: 4.15 + .5 * math.cos(t)                                                                          # 鏡筒開口斜切:向陽側較高
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; A = lambda t, y, q=r: V(q * math.sin(t), y, q * math.cos(t)); N = [V(math.sin(t), 0, math.cos(t)) for t in (a, b, b, a)]
        m.add('gold', [A(a, 1.05, .92), A(b, 1.05, .92), A(b, top(b)), A(a, top(a))], N, [(a, 0), (b, 0), (b, 3), (a, 3)], [0, 1, 2, 0, 2, 3]); m.add('black', [A(a, 1.4, .74), A(b, 1.4, .74), A(b, top(b), .77), A(a, top(a), .77)], [-x for x in N], [(0, 0)] * 4, [0, 1, 2, 0, 2, 3]); m.quad('dark', A(a, top(a)), A(b, top(b)), A(b, top(b), .77), A(a, top(a), .77))
    for y in (2.0, 2.6, 3.2, 3.8): m.ring('dark', (0, y, 0), (0, 1, 0), .72, .025, 30)
    m.cyl('mirror', (0, 1.42, 0), (0, 1.44, 0), .7, n=30)
    for a, x in ((-40, -.95), (-14, -.34), (14, .34), (40, .95)):                                                                    # 四片固定太陽能板(包住向陽側)
        t = math.radians(a); c = V(1.12 * math.sin(t), 2.35, 1.12 * math.cos(t)); m.panel(c, .6, 2.9, rot(0, a, 0) @ rot(90, 0, 0), back='white', cell=.4)
    m.box('white', (0, 3.95, 1.0), (1.5, .3, .05), (12, 0, 0)); m.box('osr', (-.1, 2.1, -.93), (.9, 1.1, .04), mats={'z': 'osr'})
    m.cyl('gold', (.5, .3, -1.15), (.5, .1, -1.5), .05); m.dish('gold', (.5, .1, -1.52), (.1, -.3, -1), .4, .1, feed=.3)
    for i in range(6): a = 60 * i + 30; r2 = rot(0, a, 0); m.box(('white', 'dark', 'lgrey')[i % 3], r2 @ V(0, .35, 1.16), (.6, .5, .12), (0, a, 0))
    tracker(m, (-.8, .4, -.8), (-1, .3, -.6), .1, .3); tracker(m, (-.5, .4, -1.0), (-.4, .3, -1), .1, .3); m.nozzle((0, 0, 0), (0, -1, 0), .1, .2)

@reg('herschel', ['2009-026'], axis=(0, 0, 1), dims={'height': '7.5', 'dia': '4.0', 'mirror': '3.5'}, ref='Herschel Space Observatory')
def f(m):
    m.cyl('blackmli', (0, 0, 0), (0, 1.0, 0), 1.6, n=8, flat=True); m.cyl('alu', (0, 1.0, 0), (0, 1.06, 0), 1.62, n=8, flat=True)
    for i in range(8): a = 45 * i + 22.5; r = rot(0, a, 0); m.box('white' if i % 2 else 'dark', r @ V(0, .5, 1.49), (.9, .75, .05), (0, a, 0))
    for i in range(12): t = 2 * math.pi * i / 12; t2 = t + (.26 if i % 2 else -.26); m.cyl('grey', (1.2 * math.sin(t), 1.06, 1.2 * math.cos(t)), (.9 * math.sin(t2), 1.6, .9 * math.cos(t2)), .03)
    m.lathe('silver', [(0, 1.55), (.7, 1.6), (.98, 1.85), (.98, 3.6), (.8, 3.85), (.35, 4.0)], n=32); m.lathe('blackmli', [(1.0, 2.0), (1.0, 3.4)], n=24, arc=200, p=(0, 0, 0))
    for y in (2.0, 2.7, 3.4): m.ring('alu', (0, y, 0), (0, 1, 0), 1.0, .025, 30)
    m.lathe('mirror', [(1.75, 4.55), (1.3, 4.36), (.8, 4.24), (.3, 4.18), (.14, 4.17)], n=44); m.lathe('kapton', [(.14, 4.1), (.8, 4.17), (1.3, 4.29), (1.76, 4.5), (1.76, 4.56)], n=44)
    for i in range(3): t = 2 * math.pi * i / 3 + math.pi; m.cyl('dark', (1.7 * math.sin(t), 4.5, 1.7 * math.cos(t)), (.12 * math.sin(t), 5.95, .12 * math.cos(t)), .03)
    m.cyl('dark', (0, 5.9, 0), (0, 6.0, 0), .16, n=20)
    for i in range(6):                                                                                                               # 遮陽罩(下半是太陽能板、上半是隔熱板)
        a = -50 + 20 * i; t = math.radians(a); c = 1.98; w = .7; m.panel((c * math.sin(t), 2.75, c * math.cos(t)), w, 3.1, rot(0, a, 0) @ rot(90, 0, 0), back='silver', front='cell')
        hh = 2.9 if 0 < i < 5 else 2.2; m.panel((c * math.sin(t), 4.36 + hh / 2, c * math.cos(t)), w, hh, rot(0, a, 0) @ rot(90, 0, 0), back='copper', front='osr', cell=.3)
    for s in (-1, 1): m.cyl('grey', (s * .8, 2.2, .6), (s * .9, 2.4, 1.85), .03); m.cyl('grey', (s * .7, 3.5, .6), (s * .9, 3.9, 1.85), .03)
    m.dish('white', (0, 0, -.3), (0, -1, -.1), .2, .05); m.box('dark', (0, 1.3, -1.35), (.8, .5, .12), mats={'z': 'cellk'})
