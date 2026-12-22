"""收在整流罩裡(或巡航途中)的太空船:+Y 朝箭頭,中心在原點,公尺。展開後改用網站原本的模型。外形依公開照片,細節為近似。
每艘的座標已經移到該火箭的太空船高度(LV_CFG 的 scY),直接和火箭零件共用座標。"""
import math
from parts import *
from film_models import reg_f
from rockets import polar, PI, C, S
def sc(name, y):
    def deco(f):
        @reg_f('sc_' + name)
        def g(m):
            with m.at((0, y, 0)): f(m)
        return f
    return deco
def vp(m, p, w, h, b): m.box('cellk', p, (.035, h, w), (0, b, 0))      # 立著收在側面的太陽能板;b = 朝外方向的角度
def ringbase(m, y, r=.6, h=.5): m.cyl('alu', (0, y, 0), (0, y + h, 0), r, r * .9, n=32, cap=False); m.ring('grey', (0, y, 0), (0, 1, 0), r, .04, 32)

@sc('cassini', 51.2)
def f(m):      # 卡西尼-惠更斯號:4 公尺天線在頂端,惠更斯號掛在側面
    m.cyl('gold', (0, -2.4, 0), (0, 1.5, 0), .95, n=12, flat=True); m.cyl('blackmli', (0, 1.5, 0), (0, 2.15, 0), 1.0, n=12, flat=True); m.dish('white', (0, 2.45, 0), (0, 1, 0), 2.0, .62, back='white', feed=1.1); m.cyl('gold', (0, -3.0, 0), (0, -2.4, 0), .7, .9, n=16)
    m.lathe('gold', [(1.35, 0), (1.3, .25), (.5, .7), (0, .75)], (1.0, -.2, 0), (1, 0, 0), n=40); m.lathe('gold', [(0, -.3), (.6, -.25), (1.35, 0)], (1.0, -.2, 0), (1, 0, 0), n=40); m.ring('grey', (1.0, -.2, 0), (1, 0, 0), 1.35, .04, 40)
    for a in (2.2, 3.6, 5.0): X, Y, Z = polar(1.25, a, -1.7); m.cyl('dark', (X, Y - .55, Z), (X, Y + .6, Z), .21, n=14); [m.box('dark', (X * 1.14, Y + .02, Z * 1.14), (.05, 1.1, .5), (0, math.degrees(a), 0))]
    m.nozzle((0, -2.8, .28), (0, -1, 0), .22, .7); m.nozzle((0, -2.8, -.28), (0, -1, 0), .22, .7); m.box('blackmli', (-.9, .6, .7), (.7, .8, .6)); m.box('gold', (-.8, .5, -.8), (.7, .9, .6))
@sc('juno', 51.2)
def f(m):      # 朱諾號:六角本體、頂部天線、三片太陽能板摺在側面
    ringbase(m, -1.5, .7, .5); m.cyl('gold', (0, -1, 0), (0, .5, 0), 1.0, n=6, flat=True); m.box('alu', (0, .75, 0), (.9, .5, .9)); m.dish('white', (0, 1.25, 0), (0, 1, 0), 1.25, .35, back='white', feed=.6)
    for i in range(3):
        a = i * 2 * PI / 3
        for k in range(4): X, Y, Z = polar(1.22 + k * .07, a, .1); vp(m, (X, Y, Z), 1.7, 2.6, math.degrees(a)) if k == 3 else m.box('panelback', (X, Y, Z), (.04, 2.6, 1.7), (0, math.degrees(a), 0))
    m.nozzle((0, -1.0, 0), (0, -1, 0), .3, .6)
@sc('juice', 39.4)
def f(m):      # 木星冰月探測器:兩側各五片太陽能板摺疊、2.5 公尺天線
    ringbase(m, -2.1, .6, .6); m.box('blackmli', (0, 0, 0), (2.2, 3.4, 2.0)); m.dish('white', (0, 1.0, 1.2), (0, 0, 1), 1.25, .35, back='blackmli', feed=.5); m.box('silver', (0, 1.95, 0), (1.8, .5, 1.6))
    for s in (1, -1): [m.box('panelback', (s * (1.2 + k * .09), .1, 0), (.05, 3.3, 2.3)) for k in range(4)]; vp(m, (s * 1.58, .1, 0), 2.3, 3.3, 0)
    m.box('gold', (.5, 2.4, -.4), (.5, .5, .5)); m.cyl('grey', (-.8, -1.5, -1.1), (-.8, 1.7, -1.1), .12, n=10)
@sc('webb', 40.6)
def f(m):      # 韋伯:主鏡兩翼收摺、遮陽板托架豎起
    ringbase(m, -4.6, 1.1, .8); m.box('silver', (0, -3.1, 0), (2.6, 1.6, 2.6)); m.box('blackmli', (0, -2.1, 0), (2.9, .3, 2.9))
    for z, c in ((1.75, 'silver'), (-1.75, 'silver')): m.box(c, (0, .9, z), (3.0, 7.4, .34)); m.box('kapton', (0, .9, z * .86), (2.7, 7.0, .06))
    hexr = .66
    for i in range(-1, 2):
        for j in range(-2, 3):
            if abs(i) == 1 and abs(j) == 2 and (i * j) % 3 == 9: continue
            X, Y = i * hexr * 1.5, .9 + (j + (.5 if i % 2 else 0)) * hexr * 1.76
            if abs(j) == 2 and i % 2 and j == 2: continue
            m.cyl('gold', (X, Y, 1.0), (X, Y, 1.08), hexr * .97, n=6, flat=True)
    for s in (1, -1): [m.cyl('gold', (s * 1.5, .9 + (j - .5) * 1.18, .1 - .0), (s * 1.56, .9 + (j - .5) * 1.18, .1), hexr * .97, n=6, flat=True) for j in (0, 1)]; m.box('dark', (s * 1.36, .9, .1), (.1, 3.6, 1.3))
    m.box('dark', (0, .9, .8), (2.9, 4.4, .12)); [m.cyl('dark', (sx * .7, 2.8, 1.0), (0, 4.4, 1.2), .05, n=8) for sx in (-1, 1)]; m.cyl('gold', (0, 4.45, 1.0), (0, 4.45, 1.12), .38, n=20)
@sc('orx', 50.2)
def f(m):      # 歐西里斯號:方形本體、兩片太陽能板摺在側面、頂部返回艙
    ringbase(m, -1.7, .6, .5); m.box('blackmli', (0, -.3, 0), (2.3, 1.9, 2.3)); m.dish('white', (1.2, -.2, 0), (1, 0, 0), 1.0, .28, back='white', feed=.4); m.lathe('white', [(.40, 0), (.41, .12), (.2, .42), (0, .48)], (-.3, .65, .3), n=32); m.box('gold', (.5, .85, -.4), (.5, .4, .5)); m.cyl('white', (-.8, .75, -.9), (.9, .75, -.9), .06, n=10); m.cyl('grey', (.9, .75, -.9), (.9, .9, -.9), .16, n=16)
    for s in (1, -1): [m.box('panelback', (0, -.2, s * (1.24 + k * .07)), (1.9, 2.2, .04)) for k in range(2)]; vp(m, (0, -.2, s * 1.38), 1.9, 2.2, 90)
@sc('dart', 60.2)
def f(m):      # DART:1.3 公尺方盒,捲起來的太陽能陣列在兩側
    ringbase(m, -1.0, .5, .35); m.box('blackmli', (0, 0, 0), (1.2, 1.3, 1.3)); m.box('gold', (0, .7, .2), (.7, .12, .6)); m.cyl('white', (-.3, .4, .7), (-.3, .4, .95), .24, n=24); m.cyl('grey', (0, .0, -.66), (0, .0, -.75), .45, n=30)
    for s in (1, -1): m.cyl('panelback', (s * .85, -.62, 0), (s * .85, .62, 0), .24, n=24); m.box('alu', (s * .66, 0, 0), (.12, 1.2, .5))
    m.box('silver', (.2, -.1, .78), (.36, .24, .3))
@sc('hyb2', 44.2)
def f(m):      # 隼鳥 2 號:1.6 × 1.25 公尺本體、兩片摺疊太陽能板、頂部兩面平面天線
    ringbase(m, -1.0, .5, .35); m.box('gold', (0, .0, 0), (1.6, 1.25, 1.0)); [m.cyl('white', (x, .63, 0), (x, .7, 0), .42, n=34) for x in (-.4, .45)]; m.lathe('amber', [(.2, 0), (.2, .06), (.1, .16), (0, .17)], (.0, -.2, .5), (0, 0, 1), n=24)
    for s in (1, -1): [m.box('panelback', (s * (.86 + k * .05), 0, 0), (.03, 1.2, 1.35)) for k in range(2)]; vp(m, (s * .97, 0, 0), 1.35, 1.2, 0)
    m.cyl('grey', (.2, -.65, .2), (.2, -1.05, .2), .1, .16, n=18); [m.nozzle((-.8, y, z), (-1, 0, 0), .07, .14) for y in (-.2, .2) for z in (-.2, .2)]
@sc('rosetta', 37.2)
def f(m):      # 羅塞塔號:2.8 × 2.1 × 2.0,太陽能板各摺五片,菲萊在側面
    ringbase(m, -1.9, .6, .5); m.box('blackmli', (0, 0, 0), (2.0, 2.8, 2.1)); m.dish('white', (0, .3, -1.3), (0, 0, -1), 1.1, .3, back='white', feed=.45); m.box('gold', (.2, 1.5, .2), (1.3, .3, 1.2)); m.box('dark', (0, .2, 1.3), (.95, .9, .5)); m.box('cellk', (0, .2, 1.57), (.9, .8, .03))
    for s in (1, -1): [m.box('panelback', (s * (1.08 + k * .07), 0, 0), (.04, 2.7, 2.2)) for k in range(4)]; vp(m, (s * 1.37, 0, 0), 2.2, 2.7, 0)
@sc('near', 33.2)
def f(m):      # 尼爾號:八角本體、四片太陽能板收在四側
    m.cyl('alu', (0, -1.35, 0), (0, -1.0, 0), .47, .5, n=30); m.cyl('gold', (0, -1.0, 0), (0, .7, 0), .85, n=8, flat=True); m.dish('white', (0, 1.05, 0), (0, 1, 0), .75, .2, back='white', feed=.4)
    for i in range(4): a = i * PI / 2; vp(m, polar(1.0, a, -.1), 1.2, 1.8, math.degrees(a))

# 火星登陸任務:巡航級 + 隔熱殼。big = 直徑 4.5 公尺(好奇號、毅力號),其餘 2.65 公尺;y = 太空船中心
def cruise(m, R, big):
    k = R / 1.325; m.lathe('amber', [(R, 0), (R * .98, -.1 * k), (R * .3, -.62 * k), (R * .12, -.72 * k), (0, -.74 * k)][::-1], n=64); m.lathe('tan' if not big else 'white', [(R, 0), (R * .99, .12 * k), (R * .72, .8 * k), (R * .42, 1.12 * k), (R * .3, 1.2 * k)], n=64); m.ring('dark', (0, .02, 0), (0, 1, 0), R + .005, .03, 64)
    y = 1.25 * k; m.cyl('alu', (0, y - .1, 0), (0, y + .28 * k, 0), R * .5, R * .62, n=40); m.lathe('blackmli', [(R * .5, y + .02), (R * .9, y + .1), (R * .9, y + .34)], n=56)
    for i in range(12 if big else 10):
        a = i * 2 * PI / (12 if big else 10); n = 12 if big else 10; w = R * 1.0 * 2 * S(PI / n) * .88; p = polar(R * .72, a, y + .37); m.box('cellk', p, (R * .5, .03, w), (0, math.degrees(a), 0)); m.box('panelback', (p[0], p[1] - .03, p[2]), (R * .5, .03, w), (0, math.degrees(a), 0))
    m.cyl('white', (0, y + .3, 0), (0, y + .55, 0), R * .16, n=28); [m.sphere('gold', polar(R * .42, a, y + .1), R * .13, 16) for a in (.6, 2.7, 4.8)]; [m.cyl('dark', polar(R * .3, a, y + .3), polar(R * .3, a, y + .62), .05, n=10) for a in (0, 2.1)]
@reg_f('cring')
def f(m):      # 只有巡航級(太陽能板環、推進劑槽、天線),原點和隔熱殼共用
    R = 1.325; y = 1.25; m.cyl('alu', (0, y - .1, 0), (0, y + .28, 0), R * .5, R * .62, n=40); m.lathe('blackmli', [(R * .5, y + .02), (R * .9, y + .1), (R * .9, y + .34)], n=56)
    for i in range(10): a = i * 2 * PI / 10; w = R * 2 * S(PI / 10) * .88; p = polar(R * .72, a, y + .37); m.box('cellk', p, (R * .5, .03, w), (0, math.degrees(a), 0)); m.box('panelback', (p[0], p[1] - .03, p[2]), (R * .5, .03, w), (0, math.degrees(a), 0))
    m.cyl('white', (0, y + .3, 0), (0, y + .55, 0), R * .16, n=28); [m.sphere('gold', polar(R * .42, a, y + .1), R * .13, 16) for a in (.6, 2.7, 4.8)]
@reg_f('cruise')
def f(m): cruise(m, 1.325, False)
@reg_f('cruise45')
def f(m): cruise(m, 2.25, True)
@reg_f('sc_msl')
def f(m):
    with m.at((0, 51.2, 0)): cruise(m, 2.25, True); m.cyl('alu', (0, -2.2, 0), (0, -.7, 0), .8, 1.5, n=36, cap=False)
@reg_f('sc_ins')
def f(m):
    with m.at((0, 50.2, 0)): cruise(m, 1.325, False); m.cyl('alu', (0, -1.6, 0), (0, -.4, 0), .75, .95, n=32, cap=False)
@reg_f('sc_tw')
def f(m):      # 天問一號:環繞器在下、登陸艙(圓錐)在上
    with m.at((0, 47.6, 0)):
        m.cyl('gold', (0, -2.2, 0), (0, -.5, 0), 1.35, n=6, flat=True); m.dish('white', (1.5, -1.3, 0), (1, 0, 0), 1.2, .35, back='white', feed=.5); m.nozzle((0, -2.2, 0), (0, -1, 0), .35, .7)
        for s_ in (1, -1): vp(m, (0, -1.3, s_ * 1.45), 2.2, 1.7, 90); m.box('panelback', (0, -1.3, s_ * 1.36), (2.2, 1.7, .05))
        m.lathe('white', [(1.7, .3), (1.68, .45), (1.2, 1.5), (.7, 1.95), (.5, 2.0), (0, 2.02)], n=56); m.lathe('amber', [(0, -.45), (.6, -.3), (1.7, .3)], n=56)
@reg_f('sc_phx')
def f(m):
    with m.at((0, 33.2, 0)): cruise(m, 1.325, False); m.cyl('alu', (0, -1.35, 0), (0, -.4, 0), .47, .9, n=30, cap=False)

# 韋伯展開動畫的零件(原點在各自的轉軸)。座標:遮陽板在 XZ 平面、+Y 是冷的那側(鏡子)、鏡子朝 +Z
@reg_f('wb_bus')
def f(m):
    m.box('silver', (0, -1.5, 0), (2.6, 1.5, 2.6)); m.box('blackmli', (0, -.6, 0), (2.9, .3, 2.9)); m.box('blackmli', (0, .5, -.4), (1.6, 1.8, 1.2)); m.dish('white', (.9, -2.6, .9), (0, -1, 0), .35, .1, back='white', feed=.2); m.box('cellk', (0, -2.35, -2.9), (2.0, .05, 3.4)); m.box('alu', (0, -2.3, -1.3), (.2, .1, .5))
@reg_f('wb_pal')
def f(m): m.box('silver', (0, .18, 3.8), (3.0, .34, 7.4)); m.box('kapton', (0, .38, 3.8), (2.6, .08, 7.0))      # 托架:繞原點由直立放平(+Z 側)
@reg_f('wb_shield')
def f(m):      # 五層遮陽板:菱形,21 × 14 公尺
    P = [(0, 10.5), (3.2, 8.2), (7.0, .8), (6.2, -3.2), (2.6, -8.6), (0, -10.4), (-2.6, -8.6), (-6.2, -3.2), (-7.0, .8), (-3.2, 8.2)]
    for k in range(5):
        y = -.55 + k * .24; f0 = 1 - k * .03; mat = 'pink' if k == 0 else 'shieldw'; Q = [(x * f0, y + .5 * (abs(x) / 7) ** 2 * k * .05, z * f0) for x, z in P]; c = (0, y, 0)
        for i in range(len(Q)): a, b = Q[i], Q[(i + 1) % len(Q)]; m.add(mat, [c, a, b], [(0, 1, 0)] * 3, [(.5, .5), (0, 0), (1, 0)], [0, 1, 2]); m.add(mat, [c, b, a], [(0, -1, 0)] * 3, [(.5, .5), (0, 0), (1, 0)], [0, 1, 2])
def seg(m, x, y): m.cyl('gold0', (x, y, 0), (x, y, .07), .74, n=6, flat=True); m.cyl('dark', (x, y, -.12), (x, y, 0), .7, n=6, flat=True)
HX = [(0, 1), (0, -1), (1, .5), (1, -.5), (-1, .5), (-1, -.5), (0, 2), (0, -2), (1, 1.5), (1, -1.5), (-1, 1.5), (-1, -1.5), (2, 1), (2, 0), (2, -1), (-2, 1), (-2, 0), (-2, -1)]
@reg_f('wb_mir')
def f(m):      # 主鏡中央 12 片
    [seg(m, x * 1.14, y * 1.32) for x, y in HX if abs(x) < 2]; m.box('dark', (0, 0, -.4), (3.2, 5.4, .5)); m.cyl('dark', (0, 0, 0), (0, 0, 1.0), .34, .2, n=20); m.box('dark', (0, -3.2, -.5), (1.5, 1.6, .8))
@reg_f('wb_wing')
def f(m): [seg(m, .57 + .0, y * 1.32) for y in (1, 0, -1)]; m.box('dark', (.5, 0, -.3), (.7, 3.6, .3))      # 側翼 3 片:繞原點轉
@reg_f('wb_sec')
def f(m):      # 副鏡支架:繞下緣轉出
    m.cyl('gold0', (0, 0, 7.1), (0, 0, 7.18), .37, n=26); m.cyl('dark', (0, 0, 7.2), (0, 0, 7.4), .4, n=26); [m.cyl('dark', p, (0, 0, 7.2), .05, n=8) for p in ((1.5, -2.6, .2), (-1.5, -2.6, .2), (0, 2.9, .2))]

if __name__ == '__main__':
    import sys, kit
    for e in REG:
        if e['name'].startswith(tuple(sys.argv[1:] or ('f_sc_', 'f_cr', 'f_wb_'))): m = kit.Model(e['name']); e['fn'](m); r = m.save(); print(f"{e['name']:14s} {r['size']} tris {r['tris']} {r['bytes'] // 1024}K")
