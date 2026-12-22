"""電影用道具(film.js 的特寫鏡頭):+Y 為機鼻 / 上方,單位公尺。只輸出 GLB,不登錄到任務資料。"""
import math
from parts import *
pol = lambda r, t, y=0: V(r * math.sin(t), y, r * math.cos(t))
def reg_f(name): return reg('f_' + name, [], ref='')

def cone_cm(m, base, body, rim='grey'):
    m.lathe(body, [(1.955, .0), (1.93, .18), (.62, 2.62), (.42, 2.95), (.0, 2.98)], n=48); m.lathe(base, [(0, -.62), (.9, -.5), (1.55, -.24), (1.955, .02)], n=48); m.ring(rim, (0, .04, 0), (0, 1, 0), 1.95, .035, 48)
    for t in (.5, -.5, 1.9, -1.9):                                                                                                       # 舷窗
        r = 1.35; y = 1.28; q = pol(r, t, y); m.box('dark', q, (.34, .3, .1), (-28, math.degrees(t), 0)); m.box('glass', pol(r + .045, t, y + .02), (.24, .2, .05), (-28, math.degrees(t), 0))
    m.box(rim, pol(1.3, 0, 1.25), (.86, 1.2, .05), (-28, 0, 0)); m.cyl(rim, (0, 2.9, 0), (0, 3.12, 0), .4, .34, n=24); [m.box('dark', pol(1.72, t, .5), (.2, .12, .08), (-28, math.degrees(t), 0)) for t in (.9, 2.6, -2.6, 3.14)]

@reg_f('csm')
def f(m):
    cone_cm(m, 'grey', 'silver'); m.lathe('lgrey', [(1.955, -.35), (1.955, -4.95)], n=48); m.lathe('dark', [(1.95, -.35), (1.8, -.05)], n=48); m.lathe('grey', [(1.955, -4.95), (1.3, -5.05), (0, -5.05)], n=48)
    for i in range(6): t = i * math.pi / 3 + .3; m.box('alu', pol(1.965, t, -2.6), (.05, 4.4, .02), (0, math.degrees(t), 0))
    for t in (1.1, 4.25): [m.box('white', pol(1.93, t + q * .3, -3.6), (.56, 2.2, .1), (0, math.degrees(t + q * .3), 0)) for q in (-1, 0, 1)]                            # 散熱板
    m.nozzle((0, -5.0, 0), (0, -1, 0), 1.02, 2.9, n=40); m.ring('alu', (0, -7.88, 0), (0, 1, 0), 1.0, .03, 40)
    for i in range(4):
        t = i * math.pi / 2 + .78; q = pol(1.97, t, -1.3); m.box('white', q, (.8, .9, .1), (0, math.degrees(t), 0)); d = pol(1, t); s = V(d[2], 0, -d[0]); c = pol(2.12, t, -1.3); m.box('grey', c, (.2, .2, .2), (0, math.degrees(t), 0)); [m.nozzle(c, v, .1, .24) for v in (V(0, 1, 0), V(0, -1, 0), s, -s)]
    m.tube('alu', [pol(1.7, 3.0, -4.9), pol(2.5, 3.0, -5.5), pol(3.1, 3.0, -5.6)], .05); [m.dish('white', pol(3.2, 3.0, -5.6) + V(x, 0, z), (.05, -.2, -1), .4, .1, back='lgrey', feed=.26) for x in (-.42, .42) for z in (0,)]; [m.dish('white', pol(3.2, 3.0, -6.4) + V(x, 0, 0), (.05, -.2, -1), .4, .1, back='lgrey', feed=.26) for x in (-.42, .42)]
    m.box('red', pol(1.975, 5.6, -2.2), (.5, .3, .02), (0, math.degrees(5.6), 0)); m.box('white', pol(1.98, 5.6, -2.14), (.5, .05, .02), (0, math.degrees(5.6), 0))
@reg_f('cm')
def f(m):
    m.lathe('steel', [(1.93, .2), (.62, 2.62)], n=48); cone_cm(m, 'black', 'kapton', 'dark')
@reg_f('orioncm')
def f(m):
    k = 2.5 / 1.955; m.lathe('black', [(2.5, 0), (2.44, .22), (.8, 2.9), (.72, 3.2), (0, 3.25)], n=48); m.lathe('tan', [(0, -.8), (1.2, -.62), (2.0, -.3), (2.5, .02)], n=48); m.ring('silver', (0, .05, 0), (0, 1, 0), 2.49, .045, 48)
    for t in (.4, -.4, 1.2, -1.2): m.box('glass', pol(1.62, t, 1.65), (.3, .34, .06), (-31, math.degrees(t), 0)); m.box('silver', pol(1.58, t, 1.63), (.4, .44, .06), (-31, math.degrees(t), 0))
    for t in (2.2, 3.14, 4.1): m.box('white', pol(1.9, t, .95), (.5, .3, .05), (-31, math.degrees(t), 0))

@reg_f('orion')
def f(m):
    k = 2.5 / 1.955; m.lathe('black', [(2.5, 0), (2.44, .22), (.8, 2.9), (.72, 3.2), (0, 3.25)], n=48); m.lathe('tan', [(0, -.8), (1.2, -.62), (2.0, -.3), (2.5, .02)], n=48); m.ring('silver', (0, .05, 0), (0, 1, 0), 2.49, .045, 48)
    for t in (.4, -.4, 1.2, -1.2): m.box('glass', pol(1.62, t, 1.65), (.3, .34, .06), (-31, math.degrees(t), 0)); m.box('silver', pol(1.58, t, 1.63), (.4, .44, .06), (-31, math.degrees(t), 0))
    for t in (2.2, 3.14, 4.1): m.box('white', pol(1.9, t, .95), (.5, .3, .05), (-31, math.degrees(t), 0))
    m.cyl('white', (0, -.4, 0), (0, -1.1, 0), 2.45, 2.2, n=48); m.lathe('silver', [(2.05, -1.1), (2.05, -3.9)], n=48); m.lathe('dark', [(2.06, -1.1), (2.06, -1.45)], n=48); m.lathe('grey', [(2.05, -3.9), (0, -4.0)], n=40); m.nozzle((0, -3.9, 0), (0, -1, 0), .62, 1.5, n=32); [m.nozzle(pol(1.5, i * math.pi / 4 + .39, -3.95), (0, -1, 0), .13, .3) for i in range(8)]
    for i in range(8): t = i * math.pi / 4; m.box('white', pol(2.06, t, -2.6), (.95, 2.0, .03), (0, math.degrees(t), 0))
    for i in range(4):
        t = i * math.pi / 2 + math.pi / 4
        with m.at((0, -3.3, 0), (0, math.degrees(t) - 90, 0)):
            m.cyl('alu', (2.0, 0, 0), (2.9, 0, 0), .06, n=8)
            for j in range(3): m.panel((3.9 + j * 2.03, 0, 0), 1.98, 1.95, (180, 0, 0), front='cell', back='kapton', cell=.5)

@reg_f('orib')
def f(m):
    k = 2.5 / 1.955; m.lathe('black', [(2.5, 0), (2.44, .22), (.8, 2.9), (.72, 3.2), (0, 3.25)], n=48); m.lathe('tan', [(0, -.8), (1.2, -.62), (2.0, -.3), (2.5, .02)], n=48); m.ring('silver', (0, .05, 0), (0, 1, 0), 2.49, .045, 48)
    for t in (.4, -.4, 1.2, -1.2): m.box('glass', pol(1.62, t, 1.65), (.3, .34, .06), (-31, math.degrees(t), 0)); m.box('silver', pol(1.58, t, 1.63), (.4, .44, .06), (-31, math.degrees(t), 0))
    for t in (2.2, 3.14, 4.1): m.box('white', pol(1.9, t, .95), (.5, .3, .05), (-31, math.degrees(t), 0))
    m.cyl('white', (0, -.4, 0), (0, -1.1, 0), 2.45, 2.2, n=48); m.lathe('silver', [(2.05, -1.1), (2.05, -3.9)], n=48); m.lathe('dark', [(2.06, -1.1), (2.06, -1.45)], n=48); m.lathe('grey', [(2.05, -3.9), (0, -4.0)], n=40); m.nozzle((0, -3.9, 0), (0, -1, 0), .62, 1.5, n=32); [m.nozzle(pol(1.5, i * math.pi / 4 + .39, -3.95), (0, -1, 0), .13, .3) for i in range(8)]
    for i in range(8): t = i * math.pi / 4; m.box('white', pol(2.06, t, -2.6), (.95, 2.0, .03), (0, math.degrees(t), 0))
@reg_f('oriw')
def f(m):      # 獵戶座的一片太陽翼(沿 +X 展開,原點在鉸鏈)
    m.cyl('alu', (0, 0, 0), (.9, 0, 0), .06, n=8)
    for j in range(3): m.panel((1.9 + j * 2.03, 0, 0), 1.98, 1.95, (180, 0, 0), front='cell', back='kapton', cell=.5)

@reg_f('lmd')
def f(m):
    m.cyl('gold', (0, 1.55, 0), (0, 3.15, 0), 2.12, n=8, flat=True, capm='blackmli')
    for i in range(8): a = 45 * i + 22.5; r = rot(0, a, 0); m.box(('amber', 'gold', 'blackmli', 'gold')[i % 4], r @ V(0, 2.35, 1.97), (1.35, 1.35, .06), (0, a, 0))
    m.nozzle((0, 1.75, 0), (0, -1, 0), .76, 1.25, n=36); m.cyl('blackmli', (0, 3.15, 0), (0, 3.3, 0), 1.5, n=24)
    for i in range(4):
        t = i * math.pi / 2; d = pol(1, t); foot = d * 4.45; k = d * 2.35 + V(0, 3.05, 0); m.cyl('amber', k, foot + V(0, .32, 0), .1, .085, n=12); m.cyl('gold', d * 3.05 + V(0, 2.32, 0), foot + V(0, .9, 0), .12, n=12); s = V(d[2], 0, -d[0])
        for q in (-1, 1): m.cyl('blackmli', s * q * 1.35 + d * 1.75 + V(0, 1.75, 0), d * 3.75 + V(0, 1.22, 0), .05, n=8); m.cyl('amber', s * q * 1.2 + d * 1.8 + V(0, 3.0, 0), d * 3.1 + V(0, 2.25, 0), .04, n=8)
        m.lathe('gold', [(0, .1), (.32, .07), (.46, .18), (.42, .22), (.3, .14), (0, .16)], foot, n=28); m.cyl('amber', foot + V(0, .15, 0), foot + V(0, .4, 0), .1, n=10)
    for x in (-.24, .24): m.cyl('alu', (x, .85, 4.12), (x, 3.0, 2.75), .022, n=6)
    for i in range(9): u = i / 8; m.cyl('alu', (-.24, .85 + 2.15 * u, 4.12 - 1.37 * u), (.24, .85 + 2.15 * u, 4.12 - 1.37 * u), .018, n=6)
    m.box('alu', (0, 3.2, 2.45), (.95, .05, .9)); [m.cyl('alu', (x, 3.2, 2.85), (x, 3.75, 2.85), .018, n=6) for x in (-.45, .45)]; m.box('gold', (1.35, 2.2, 1.5), (.8, .9, .3), (0, 42, 0))
@reg_f('lmf')
def f(m):      # 收腳的下降段:裝在轉接段裡、對接後飛往月球時的樣子
    m.cyl('gold', (0, 1.55, 0), (0, 3.15, 0), 2.12, n=8, flat=True, capm='blackmli')
    for i in range(8): a = 45 * i + 22.5; r = rot(0, a, 0); m.box(('amber', 'gold', 'blackmli', 'gold')[i % 4], r @ V(0, 2.35, 1.97), (1.35, 1.35, .06), (0, a, 0))
    m.nozzle((0, 1.75, 0), (0, -1, 0), .76, 1.25, n=36); m.cyl('blackmli', (0, 3.15, 0), (0, 3.3, 0), 1.5, n=24)
    for i in range(4):
        d = pol(1, i * math.pi / 2); foot = d * 2.5 + V(0, .1, 0); k = d * 2.35 + V(0, 3.05, 0); m.cyl('amber', k, foot + V(0, .3, 0), .1, .085, n=12); m.cyl('gold', d * 2.6 + V(0, 2.5, 0), foot + V(0, .9, 0), .12, n=12); s = V(d[2], 0, -d[0])
        for q in (-1, 1): m.cyl('blackmli', s * q * 1.2 + d * 1.75 + V(0, 1.75, 0), foot + V(0, 1.1, 0), .05, n=8)
        m.lathe('gold', [(0, .1), (.32, .07), (.46, .18), (.42, .22), (.3, .14), (0, .16)], foot - V(0, .1, 0), n=28)
@reg_f('lma')
def f(m):
    m.cyl('lgrey', (0, 3.95, -.95), (0, 3.95, 1.25), 1.17, n=32, capm='blackmli'); m.box('blackmli', (0, 4.0, -.1), (3.0, 1.35, 1.9)); m.box('lgrey', (0, 4.1, 1.05), (2.1, 1.6, .5))                                                        # 圓筒座艙 + 兩側燃料艙
    q = [[[V(x * (1.02 if k == 0 else .74), y, z) for z, k in ((1.2, 0), (1.72, 1))] for y in (3.35, 5.1)] for x in (-1, 1)]; m.hexa('grey', q); m.box('blackmli', (0, 3.62, 1.6), (.86, .84, .28)); m.box('white', (0, 3.62, 1.76), (.72, .74, .04))      # 前艙與艙門
    for s in (-1, 1):                                                                                                                    # 三角窗
        a, b, c = V(s * .22, 4.98, 1.755), V(s * .86, 4.92, 1.52), V(s * .34, 4.36, 1.77); m.add('dark', [a, b, c], [(0, 0, 1)] * 3, [(0, 0)] * 3, [0, 1, 2]); e = (a + b + c) / 3; A = [e + (p - e) * .78 + V(0, 0, .03) for p in (a, b, c)]; m.add('glass', A, [(0, 0, 1)] * 3, [(0, 0)] * 3, [0, 1, 2])
        m.sphere('blackmli', (s * 1.75, 4.05, .1), .72, 20); m.cyl('gold', (s * 1.55, 3.45, -1.0), (s * 1.55, 4.5, -1.0), .42, n=18)
        for z in (-1.35, 1.35): c = V(s * 1.85, 4.45, z); m.box('grey', c, (.22, .24, .22)); m.cyl('alu', (s * 1.2, 4.3, z * .75), c, .04, n=6); [m.nozzle(c, d, .09, .22) for d in (V(0, 1, 0), V(0, -1, 0), V(s, 0, 0), V(0, 0, 1 if z > 0 else -1))]
    m.box('silver', (0, 4.2, -1.45), (2.3, 1.5, .85)); m.box('gold', (0, 4.2, -1.95), (2.0, 1.3, .18)); m.cyl('grey', (0, 5.05, -.1), (0, 5.42, -.1), .44, .4, n=28); m.cyl('dark', (0, 5.42, -.1), (0, 5.44, -.1), .36, n=28); m.box('lgrey', (0, 5.1, .9), (1.2, .3, .8))
    m.nozzle((0, 3.35, 0), (0, -1, 0), .4, .62, n=24); m.cyl('blackmli', (0, 3.1, 0), (0, 3.4, 0), 1.35, n=20); m.tube('alu', [(.9, 5.1, .8), (1.15, 5.65, .9)], .03); m.dish('white', (1.15, 5.7, .92), (.3, 1, .5), .34, .09, back='lgrey', feed=.22); m.cyl('alu', (-.7, 5.2, -.6), (-.75, 6.0, -.7), .015, n=5); m.box('white', (-.45, 5.4, 1.15), (.35, .25, .35)); m.box('white', (.66, 3.9, 1.8), (.4, .24, .01))
@reg_f('lrv')
def f(m):
    for x in (-.92, .92):
        for z in (-1.14, 1.14): m.lathe('steel', [(.41, -.115), (.41, .115)], (x, .41, z), (1, 0, 0), 32); m.lathe('gold', [(.38, .1), (.13, .06), (0, .06)], (x, .41, z), (1, 0, 0), 24); m.lathe('gold', [(0, -.06), (.13, -.06), (.38, -.1)], (x, .41, z), (1, 0, 0), 24); m.box('orange', (x, .86, z), (.28, .02, .9), (0, 0, 0)); [m.box('dark', V(x, .41, z) + V(0, .415 * math.cos(t), .415 * math.sin(t)), (.2, .015, .05), (math.degrees(t), 0, 0)) for t in [i * math.pi / 9 for i in range(18)]]
    for x in (-.6, .6): m.cyl('alu', (x, .5, -1.4), (x, .5, 1.45), .035, n=8)
    for z in (-1.3, -.5, .4, 1.3): m.cyl('alu', (-.85, .5, z), (.85, .5, z), .03, n=8)
    m.box('lgrey', (0, .52, -.05), (1.1, .03, 1.0)); m.box('white', (0, .62, 1.1), (1.0, .2, .6)); m.box('gold', (0, .74, 1.12), (.9, .06, .5)); m.box('white', (0, .75, -1.15), (1.0, .45, .55))
    for x in (-.4, .4): m.box('white', (x, .74, -.35), (.46, .04, .44)); m.box('white', (x, 1.02, -.58), (.46, .52, .04), (-10, 0, 0)); [m.cyl('alu', (x + q, .52, z), (x + q, .74, z), .015, n=5) for q in (-.2, .2) for z in (-.15, -.55)]
    m.box('dark', (0, .95, .45), (.34, .3, .1), (-25, 0, 0)); m.cyl('alu', (0, .55, .5), (0, .9, .45), .03, n=6); m.cyl('alu', (.35, .6, 1.35), (.35, 1.75, 1.4), .02, n=6); m.dish('gold', (.35, 1.8, 1.4), (.15, 1, .2), .5, .13, back='kapton', feed=.36); m.cyl('alu', (-.38, .6, 1.38), (-.38, 1.2, 1.38), .02, n=6); m.box('silver', (-.38, 1.28, 1.42), (.16, .14, .34)); m.cyl('lens', (-.38, 1.28, 1.58), (-.38, 1.28, 1.64), .05, n=14)

@reg_f('hs')
def f(m): m.lathe('tan', [(0, -1.02), (.6, -.93), (2.2, -.1), (2.25, 0), (2.2, .1)], n=56); m.lathe('dark', [(2.2, .1), (.6, -.75), (0, -.84)], n=48); m.ring('grey', (0, .05, 0), (0, 1, 0), 2.18, .05, 56)
@reg_f('bs')
def f(m):
    m.lathe('white', [(2.25, 0), (2.2, .16), (1.55, 1.15), (1.05, 1.8), (.75, 2.05), (0, 2.1)], n=56); m.lathe('dark', [(2.2, .02), (0, .02)], n=40); m.lathe('lgrey', [(1.58, 1.12), (1.52, 1.2)], n=56); m.cyl('grey', (0, 2.05, 0), (0, 2.3, 0), .7, .6, n=28); [m.nozzle(pol(1.85, i * math.pi / 2 + .4, .8), pol(1, i * math.pi / 2 + .4, .5), .08, .18) for i in range(4)]
@reg_f('sky')
def f(m):
    m.cyl('dark', (0, -.1, 0), (0, .12, 0), 1.15, n=8, flat=True); m.cyl('silver', (0, .12, 0), (0, .42, 0), .8, n=8, flat=True)
    for i in range(3): t = i * 2 * math.pi / 3 + .5; m.sphere('silver', pol(.72, t, .28), .36, 22)
    for i in range(2): t = i * math.pi + 1.2; m.sphere('gold', pol(.5, t, .55), .22, 18)
    for i in range(4):
        t = i * math.pi / 2 + math.pi / 4; c = pol(1.55, t, -.02); m.cyl('alu', pol(.95, t, 0), c, .07, n=10); m.box('grey', c, (.5, .2, .24), (0, math.degrees(t), 0)); s = V(math.cos(t), 0, -math.sin(t))
        for q in (-1, 1): m.nozzle(c + s * q * .2 + V(0, -.05, 0), pol(.32, t, -1), .16, .42, n=18)
    m.cyl('white', (.55, .3, .4), (.55, .75, .4), .03, n=6); m.box('white', (-.5, .5, -.35), (.4, .25, .4)); m.box('blackmli', (0, -.2, 0), (1.1, .16, 1.1))
@reg_f('helo')
def f(m):
    m.box('gold', (0, .2, 0), (.14, .16, .19)); m.box('blackmli', (0, .285, 0), (.12, .012, .17)); m.cyl('grey', (0, .28, 0), (0, .5, 0), .012, n=10); m.panel((0, .53, 0), .43, .17, cell=.12, t=.006); m.cyl('lens', (0, .13, .06), (0, .115, .06), .018, n=12)
    for i in range(4): t = i * math.pi / 2 + math.pi / 4; m.cyl('carbon', pol(.07, t, .26), pol(.3, t, .0), .007, n=6); m.sphere('carbon', pol(.3, t, 0), .012, 8)
@reg_f('philae')
def f(m):
    m.cyl('cellk', (0, .45, 0), (0, 1.12, 0), .5, n=8, flat=True, capm='cellk'); m.box('dark', (0, .42, 0), (.95, .08, .95)); m.box('gold', (0, .62, -.52), (.5, .4, .12)); m.cyl('grey', (0, .1, 0), (0, .42, 0), .1, n=14); m.box('white', (0, 1.15, 0), (.3, .04, .3))
    for i in range(3): t = i * 2 * math.pi / 3; d = pol(1, t); m.cyl('grey', V(0, .32, 0), d * .75 + V(0, .34, 0), .03, n=8); m.cyl('grey', d * .75 + V(0, .34, 0), d * 1.35 + V(0, .05, 0), .028, n=8); [m.cyl('alu', d * 1.35 + V(d[2], 0, -d[0]) * q * .12 + V(0, .0, 0), d * 1.35 + V(d[2], 0, -d[0]) * q * .12 + V(0, .07, 0), .09, n=16) for q in (-1, 1)]
    [m.cyl('grey', pol(.45, t, 1.1), pol(.75, t, 1.35), .008, n=5) for t in (.6, 2.5)]; [m.cyl('lens', pol(.47, t, .85), pol(.5, t, .85), .04, n=12) for t in (0, .8, 1.6, 2.4, 3.2, 4.0, 4.8)]
@reg_f('huygens')
def f(m):
    m.lathe('gold', [(0, 0), (.45, .03), (.62, .16), (.65, .3)], n=40); m.lathe('alu', [(.65, .3), (.65, .36), (.6, .4), (0, .42)], n=40); m.cyl('white', (0, .42, 0), (0, .56, 0), .2, .16, n=20); m.box('gold', (.3, .5, .1), (.2, .16, .2)); m.box('white', (-.28, .48, -.1), (.22, .12, .24)); [m.box('dark', pol(.66, i * math.pi / 18, .22), (.04, .12, .015), (0, i * 10 + 25, 0)) for i in range(36)]; [m.cyl('alu', pol(.4, t, .4), pol(.55, t, .85), .008, n=5) for t in (.5, 3.6)]; m.cyl('grey', (0, -.12, 0), (0, .02, 0), .05, n=10)
@reg_f('sojourner')
def f(m):
    m.box('gold', (0, .19, 0), (.36, .1, .48)); m.panel((0, .27, -.02), .45, .6, front='cellk', cell=.15, t=.014); m.cyl('grey', (-.18, .27, .26), (-.18, .55, .26), .006, n=6); m.box('white', (.1, .18, .27), (.1, .06, .05)); [m.cyl('lens', (x, .19, .24), (x, .19, .262), .014, n=10) for x in (-.09, .09)]
    for x in (-.21, .21):
        for z in (-.24, 0, .24): m.lathe('steel', [(.065, -.035), (.065, .035)], (x, .065, z), (1, 0, 0), 20); m.cyl('dark', (x - .03, .065, z), (x + .03, .065, z), .05, n=12); [m.box('alu', V(x, .065, z) + V(0, .067 * math.cos(t), .067 * math.sin(t)), (.07, .01, .008), (math.degrees(t), 0, 0)) for t in [i * math.pi / 6 for i in range(12)]]
        m.tube('alu', [(x, .065, -.24), (x, .17, -.11), (x, .065, 0)], .01); m.tube('alu', [(x, .17, -.11), (x, .2, .08), (x, .065, .24)], .01)
# ---- 太陽能板還沒展開的著陸器(film_land.js 會另外畫扇形板的展開)
def _closed(src, name):
    import probes_a; fn = next(e['fn'] for e in REG if e['name'] == src); g = fn.__globals__
    def f(m):
        old = g['fan']; g['fan'] = lambda *a, **k: None
        try: fn(m)
        finally: g['fan'] = old
    reg_f(name)(f)
_closed('phoenix', 'phx')
@reg_f('ins')
def f(m):      # 洞察號剛落地:太陽能板與地震儀都還沒展開
    import probes_a; g = probes_a.lander.__globals__; old = g['fan']; g['fan'] = lambda *a, **k: None
    try: probes_a.lander(m, 1.075, 6.0, .95, True)
    finally: g['fan'] = old
    m.lathe('white', [(.36, 0), (.34, .16), (.2, .3), (0, .34)], (-.3, .95, .25), n=28); m.dish('white', (.3, 1.12, .2), (0, 1, .2), .3, .06); m.tube('white', [(-.6, 1.05, .5), (0, 1.12, .62), (.55, 1.05, .5)], .035); m.cyl('white', (.25, 1.0, -.2), (.25, 1.3, -.2), .015)
    for q in (1, -1): m.cyl('gold', (q * .78, .5, 0), (q * .78, 1.25, 0), .12, n=12)
@reg_f('twl')
def f(m):      # 天問一號著陸平台:平台、四腳、兩側坡道
    m.cyl('gold', (0, .75, 0), (0, 1.05, 0), 1.35, n=8, flat=True, capm='alu'); m.cyl('blackmli', (0, .5, 0), (0, .75, 0), 1.0, 1.3, n=12); m.nozzle((0, .55, 0), (0, -1, 0), .34, .36, n=28)
    for i in range(4):
        t = i * math.pi / 2 + math.pi / 4; d = pol(1, t); foot = d * 2.15; m.cyl('alu', d * 1.25 + V(0, .95, 0), foot + V(0, .1, 0), .06, n=12); m.lathe('alu', [(0, .1), (.22, .03), (.26, .09)], foot, n=24); s = V(d[2], 0, -d[0])
        for q in (-1, 1): m.cyl('grey', d * 1.0 + s * q * .45 + V(0, .62, 0), foot + V(0, .24, 0), .028, n=8)
    for x in (-.62, .62):
        for z in (1, -1): m.cyl('alu', (x, 1.06, z * 1.2), (x, .06, z * 3.3), .05, n=8); [m.box('alu', (x, 1.06 - k / 8 * 1.0, z * (1.2 + k / 8 * 2.1)), (.3, .03, .05)) for k in range(9)]
@reg_f('petal')
def f(m):      # 火星探測漫遊車的著陸平台:中央三角 + 三片打開的花瓣 + 洩氣的氣囊
    def tri(c, a, mat):
        with m.at(c, (0, a, 0)):
            r = 1.05; P = [V(r * math.sin(2 * math.pi * i / 3), 0, r * math.cos(2 * math.pi * i / 3)) for i in range(3)]; u = V(0, .05, 0); m.quad(mat, u, P[0] + u, (P[0] + P[1]) / 2 + u, P[1] + u, uv=(1, 1)); m.quad(mat, u, P[1] + u, (P[1] + P[2]) / 2 + u, P[2] + u, uv=(1, 1)); m.quad(mat, u, P[2] + u, (P[2] + P[0]) / 2 + u, P[0] + u, uv=(1, 1)); [m.cyl('alu', P[i] + u, P[(i + 1) % 3] + u, .03, n=8) for i in range(3)]
    tri((0, .22, 0), 0, 'gold')
    for i in range(3):
        t = math.pi + 2 * math.pi * i / 3; tri((1.1 * math.sin(t), .18, 1.1 * math.cos(t)), 180, 'gold')
        for k in (-.6, -.2, .2, .6): a = t + k; q = 1.45 if abs(k) > .4 else 2.0; m.sphere('tan', (q * math.sin(a), .08, q * math.cos(a)), .42, 16, squash=.4)
# ---- 泰坦 3E-半人馬座(旅行者 1/2 號,1977):每節一個檔,座標共用(y=0 在助推器噴口,公尺),組裝時直接疊在一起。
#      比例依公開尺寸(全高 48.8、助推器 25.9 × 3.05、整流罩徑 4.27)與發射照片;細節為近似。
@reg_f('t3_srb')
def f(m):      # 五節式固態助推器(+X 側;另一支轉 180 度)
    X = 3.12; R = 1.525; m.lathe('white', [(1.35, 1.9), (R, 2.7), (R, 21.9)], (X, 0, 0), n=48); m.lathe('lgrey', [(R, 21.9), (1.42, 22.9), (1.0, 25.2), (.55, 26.9), (.2, 27.25), (0, 27.3)], (X, 0, 0), n=48)
    for y in (2.75, 6.1, 9.3, 12.5, 15.7, 18.9, 21.9): m.ring('red' if y < 21 else 'grey', (X, y, 0), (0, 1, 0), R + .012, .035, 48); m.ring('grey', (X, y + .12, 0), (0, 1, 0), R + .01, .03, 48)
    m.nozzle((X, 2.0, 0), (.1, -1, 0), 1.18, 2.1, n=40); m.cyl('lgrey', (X, 3.2, 1.86), (X, 9.6, 1.86), .36, n=20); m.sphere('lgrey', (X, 9.6, 1.86), .36, 18); m.sphere('lgrey', (X, 3.2, 1.86), .36, 18); m.box('grey', (X, 12, -1.56), (.22, 17.5, .1))
    for y in (4.2, 20.6): [m.cyl('grey', (X - 1.35, y, z), (1.45, y + .3, z * .8), .06, n=8) for z in (-.6, .6)]
    for a in (.8, 2.4, 4.0, 5.6): m.cyl('dark', (X + .9 * math.cos(a), 25.0, .9 * math.sin(a)), (X + 1.15 * math.cos(a), 24.6, 1.15 * math.sin(a)), .11, n=10)
    for a in (.8, 2.4, 4.0, 5.6): m.cyl('dark', (X + 1.45 * math.cos(a), 3.2, 1.45 * math.sin(a)), (X + 1.7 * math.cos(a), 2.9, 1.7 * math.sin(a)), .11, n=10)

@reg_f('t3_s1')
def f(m):      # 第一節:鋁色箭身,兩具引擎
    R = 1.525; m.lathe('lgrey', [(R, 3.6), (R, 20.2)], n=56); m.lathe('dark', [(R + .01, 19.4), (R + .01, 20.6)], n=56); m.lathe('grey', [(R, 3.6), (1.2, 3.3), (0, 3.3)], n=40)
    for y in (4.6, 7.9, 8.1, 12.2, 12.4, 16.6, 19.3): m.ring('grey', (0, y, 0), (0, 1, 0), R + .008, .028, 56)
    for z in (1, -1): m.nozzle((0, 3.5, z * .74), (0, -1, 0), .62, 2.3, n=36); m.cyl('grey', (0, 3.6, z * .74), (0, 3.2, z * .74), .3, n=16); m.box('lgrey', (.5, 11.5, z * 1.5), (.26, 14.5, .14)); m.box('white', (-.45, 12, z * 1.515), (.75, 9.6, .05))
    for z in (1, -1): [m.box('dark', (-.45, 8.6 + k * .72, z * 1.545), (.34, .42, .02)) for k in range(10)]                         # 「UNITED STATES」字樣位置
    for i in range(16): a = i * math.pi / 8; m.box('black', (1.53 * math.sin(a), 20.0, 1.53 * math.cos(a)), (.36, .5, .05), (0, math.degrees(a), 0))      # 級間通氣孔

@reg_f('t3_s2')
def f(m):      # 第二節
    R = 1.525; m.lathe('lgrey', [(R, 20.6), (R, 28.4)], n=56); m.lathe('grey', [(R, 28.4), (R, 30.3)], n=56); m.lathe('grey', [(R, 20.6), (1.0, 20.9), (0, 21)], n=40); m.nozzle((0, 21.0, 0), (0, -1, 0), .85, 2.0, n=36); m.lathe('dark', [(R + .01, 27.7), (R + .01, 28.5)], n=56)
    for y in (22.2, 24.4, 24.6, 26.6, 29.4, 30.25): m.ring('grey', (0, y, 0), (0, 1, 0), R + .008, .028, 56)
    for z in (1, -1): m.box('lgrey', (.5, 24.5, z * 1.5), (.26, 6.6, .14)); m.box('gold', (-.5, 27, z * 1.53), (.5, .5, .03))

@reg_f('t3_shr')
def f(m):      # 整流罩半片(+X 側)
    P = [(1.56, 30.3), (1.6, 30.8), (2.135, 32.2), (2.135, 44.0), (1.86, 45.6), (1.2, 47.5), (.6, 48.55), (.22, 48.8), (0, 48.82)]
    m.lathe('white', P[:3], n=56, arc=180, both=True); m.lathe('lgrey', P[2:4], n=56, arc=180, both=True); m.lathe('white', P[3:], n=56, arc=180, both=True)
    for y in (32.25, 34.6, 36.9, 37.1, 39.4, 41.7, 43.95): m.lathe('grey', [(2.15, y - .04), (2.15, y + .04)], n=56, arc=180)
    for a in (.7, 1.5, 2.4): m.box('white', (2.14 * math.sin(a), 38.2, 2.14 * math.cos(a)), (.5, .6, .03), (0, math.degrees(a), 0)); m.box('dark', (2.14 * math.sin(a), 35.4, 2.14 * math.cos(a)), (.3, .3, .03), (0, math.degrees(a), 0))

@reg_f('t3_cen')
def f(m):      # 半人馬座 D-1T:不鏽鋼箭身,兩具 RL10
    m.lathe('steel', [(1.15, 32.0), (1.525, 32.6), (1.525, 39.4), (1.2, 40.3), (.7, 40.7), (0, 40.8)], n=56); m.lathe('whitemli', [(1.535, 33.6), (1.535, 38.6)], n=56); m.lathe('grey', [(1.15, 32.0), (0, 31.9)], n=40)
    for y in (32.6, 33.55, 38.65, 39.4): m.ring('grey', (0, y, 0), (0, 1, 0), 1.53, .035, 56)
    for z in (1, -1): m.nozzle((0, 32.1, z * .62), (0, -1, 0), .5, 1.55, n=32); m.cyl('grey', (0, 32.2, z * .62), (0, 31.6, z * .62), .2, n=14)
    for a in range(6): t = a * math.pi / 3; m.sphere('silver', (1.15 * math.cos(t), 31.75, 1.15 * math.sin(t)), .28, 14)
    for a in range(8): t = a * math.pi / 4; m.box('gold' if a % 2 else 'blackmli', (1.1 * math.cos(t), 40.75, 1.1 * math.sin(t)), (.5, .5, .34), (0, -math.degrees(t), 0))
    m.cyl('alu', (0, 40.8, 0), (0, 41.5, 0), .95, .8, n=24, cap=False)

@reg_f('t3_pm')
def f(m):      # 推進艙(固態馬達)+ 收折的旅行者號
    m.cyl('alu', (0, 41.5, 0), (0, 42.0, 0), .82, .72, n=28); m.sphere('grey', (0, 42.0, 0), .56, 24); m.nozzle((0, 41.6, 0), (0, -1, 0), .36, .5, n=28); [m.cyl('alu', (.72 * math.cos(a), 42.0, .72 * math.sin(a)), (.8 * math.cos(a), 42.9, .8 * math.sin(a)), .035, n=8) for a in [i * math.pi / 4 for i in range(8)]]
    m.cyl('blackmli', (0, 42.9, 0), (0, 43.37, 0), .92, n=10, flat=True); m.dish('white', (0, 43.75, 0), (0, 1, 0), 1.83, .62, back='lgrey', feed=1.0); m.cyl('white', (0, 43.4, 0), (0, 43.8, 0), .3, n=20)
    m.cyl('grey', (1.1, 41.9, 0), (1.1, 43.3, 0), .2, n=16); m.box('blackmli', (-1.05, 42.6, 0), (.45, 1.3, .5)); m.cyl('grey', (0, 42.2, 1.0), (0, 43.0, 1.0), .16, n=14)
# ---- 擎天神 5 號 551 型(新視野號,2006):座標共用(y=0 在噴口,公尺)。尺寸依 NASA 發射資料冊(全高 59.7、整流罩徑 5.4)與發射照片;細節為近似。
@reg_f('a5_srb')
def f(m):      # 固態助推器(+X 側,其餘四支繞箭身旋轉)
    X = 2.76; R = .79; m.lathe('white', [(.62, 1.05), (R, 1.5), (R, 16.4)], (X, 0, 0), n=40)
    m.lathe('white', [(R, 16.4), (.77, 17.4), (.66, 18.4), (.46, 19.4), (.2, 20.0), (0, 20.05)], (X, 0, 0), n=40)
    for y in (1.55, 4.9, 8.3, 11.7, 15.1, 16.4): m.ring('lgrey', (X, y, 0), (0, 1, 0), R + .006, .022, 40)
    m.nozzle((X, 1.15, 0), (.05, -1, 0), .56, 1.15, n=32); m.box('lgrey', (X + .02, 9, .8), (.2, 14.2, .08)); m.box('grey', (X - .82, 3.0, 0), (.24, .5, .5)); m.box('grey', (X - .82, 15.6, 0), (.24, .5, .4))

@reg_f('a5_s1')
def f(m):      # 第一節:銅褐色共用核心 + 白色級間段,RD-180 兩個噴口
    R = 1.905; m.lathe('a5cop', [(R, 5.0), (R, 33.3)], n=64); m.lathe('a5brz', [(1.86, 2.3), (R + .02, 3.2), (R + .02, 5.0)], n=64); m.lathe('dark', [(1.86, 2.3), (1.2, 2.2), (0, 2.2)], n=40)
    for y in (5.0, 9.1, 13.2, 17.3, 18.0, 23.4, 24.0, 28.8, 33.2): m.ring('a5brz', (0, y, 0), (0, 1, 0), R + .01, .035, 64)
    m.box('a5brz', (0, 18.5, -1.98), (.52, 29.2, .2)); m.cyl('a5cop', (.75, 4.4, -1.92), (.75, 32.6, -1.92), .13, n=14)
    m.lathe('white', [(R + .015, 33.3), (R + .015, 37.9)], n=64); m.lathe('lgrey', [(R + .015, 37.9), (1.6, 38.0)], n=48)
    for y in (33.35, 34.9, 36.4, 37.85): m.ring('lgrey', (0, y, 0), (0, 1, 0), R + .02, .025, 64)
    for z in (.78, -.78): m.nozzle((0, 2.5, z), (0, -1, 0), .72, 2.35, n=40); m.cyl('steel', (0, 2.9, z), (0, 2.3, z), .36, n=18)
    m.box('blue', (.55, 36.9, 1.84), (.44, .3, .03)); m.box('red', (1.02, 36.75, 1.62), (.5, .1, .03), (0, 30, 0)); m.box('red', (1.02, 36.98, 1.62), (.5, .1, .03), (0, 30, 0))

@reg_f('a5_shr')
def f(m):      # 整流罩半片(+X 側)
    P = [(1.92, 37.9), (2.7, 39.9), (2.7, 52.2), (2.62, 53.6), (2.36, 55.3), (1.94, 57.0), (1.3, 58.6), (.62, 59.5), (0, 59.7)]
    m.lathe('white', P[:2], n=64, arc=180, both=True); m.lathe('white', P[1:3], n=64, arc=180, both=True); m.lathe('white', P[2:], n=64, arc=180, both=True)
    for y in (39.95, 45.6, 50.4, 52.2): m.lathe('lgrey', [(2.712, y - .03), (2.712, y + .03)], n=64, arc=180)
    m.lathe('white', [(2.64, 40.0), (2.64, 52.2)][::-1], n=48, arc=180)
    for y, c, r in ((49.0, 'blue', .82), (45.3, 'blue', .5), (42.0, 'blue', .72)):          # 任務徽章與標誌的位置(示意色塊)
        with m.at((2.7 * math.sin(math.radians(52)), y, 2.7 * math.cos(math.radians(52))), (0, 52, 0)): m.cyl(c, (0, 0, -.02), (0, 0, .045), r, n=28 if r > .6 else 3)
    with m.at((2.7 * math.sin(math.radians(52)), 49.0, 2.7 * math.cos(math.radians(52))), (0, 52, 0)): m.box('red', (0, -.2, .05), (1.1, .22, .03)); m.box('white', (0, .16, .05), (.9, .26, .03))

@reg_f('a5_cen')
def f(m):      # 半人馬座:單具 RL10
    m.lathe('white', [(.9, 37.5), (1.525, 38.4), (1.525, 46.7), (1.25, 47.7), (.95, 48.2)], n=56); m.lathe('steel', [(1.535, 38.4), (1.535, 39.0)], n=56); m.lathe('lgrey', [(.95, 48.2), (.8, 49.3), (0, 49.3)], n=40); m.lathe('grey', [(.9, 37.5), (0, 37.4)], n=40)
    for y in (39.0, 41.6, 44.2, 46.7): m.ring('lgrey', (0, y, 0), (0, 1, 0), 1.53, .03, 56)
    m.nozzle((0, 37.6, 0), (0, -1, 0), .73, 2.2, n=36); m.cyl('grey', (0, 38, 0), (0, 37.3, 0), .28, n=16)
    for i in range(4): t = i * math.pi / 2 + .5; m.sphere('silver', (1.05 * math.cos(t), 37.6, 1.05 * math.sin(t)), .3, 16)
    m.box('lgrey', (0, 43, 1.56), (.34, 7.4, .12)); m.box('gold', (.9, 48.6, .5), (.5, .5, .4)); m.box('blackmli', (-.9, 48.6, .4), (.5, .5, .4))

@reg_f('a5_s48')
def f(m):      # 第三節:STAR 48B 固態馬達 + 轉接環
    m.sphere('lgrey', (0, 50.55, 0), .62, 36); m.ring('grey', (0, 50.55, 0), (0, 1, 0), .63, .03, 36); m.nozzle((0, 50.05, 0), (0, -1, 0), .37, .85, n=30); m.cyl('white', (0, 50.9, 0), (0, 51.5, 0), .56, .46, n=36); m.ring('alu', (0, 51.5, 0), (0, 1, 0), .47, .03, 36)
    for i in range(3): t = i * 2.0944; m.box('blackmli', (.66 * math.cos(t), 50.75, .66 * math.sin(t)), (.2, .3, .2), (0, -math.degrees(t), 0))

@reg_f('a5_pad')
def f(m):      # 41 號發射台(2002 年以後):移動發射平台、臍帶塔、四座避雷塔。原點在地面、火箭正下方;火箭噴口在 y=9.5
    for x in (-1, 1): m.box('grey', (x * 6.6, 5.4, 0), (5.2, 5.6, 17), faces='xXyYzZ')
    for z in (-1, 1): m.box('grey', (0, 5.4, z * 6.1), (8.2, 5.6, 4.8))
    m.box('dark', (0, .15, 0), (30, .3, 24)); m.box('lgrey', (0, 8.25, 6.1), (18.4, .12, 4.8)); m.box('lgrey', (0, 8.25, -6.1), (18.4, .12, 4.8))
    for x in (-8, 8):
        for z in (-7, 7): m.box('dark', (x, 1.5, z), (2.2, 2.8, 2.6))
    m.box('a5mast', (-7.6, 32.5, 0), (3.7, 49, 4.6), taper=.42); m.box('dark', (-9.5, 26, 0), (.3, 35, 3)); m.box('grey', (-12.6, 6, 0), (6, 9, 9))
    for y, w in ((35.0, 3.0), (43.0, 2.6), (46.4, 2.2), (55.0, 2.6)): m.box('lgrey', (-4.6, y, 0), (w + 1.6, .32, .5)); m.cyl('dark', (-6, y - 1.2, .5), (-2.6, y - .4, .3), .09, n=8, cap=False)
    for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        with m.at((sx * 47, 0, sz * 42)):
            H = 82; B = 6.2; T = 2.0; c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; at = lambda k, y: (c[k][0] * (B + (T - B) * y / H), y, c[k][1] * (B + (T - B) * y / H)); n = 9
            for k in range(4): m.cyl('steel', at(k, 0), at(k, H), .34, .22, n=6, cap=False)
            for i in range(n):
                y0, y1 = H * i / n, H * (i + 1) / n
                for k in range(4): q = (k + 1) % 4; m.cyl('grey', at(k, y1), at(q, y1), .16, n=5, cap=False); m.cyl('grey', at(k, y0), at(q, y1), .13, n=5, cap=False); m.cyl('grey', at(q, y0), at(k, y1), .13, n=5, cap=False)
            m.box('grey', (0, H, 0), (5, .5, 5)); m.cyl('white', (0, H - 8, 0), (0, H + 24, 0), .95, .8, n=20)
