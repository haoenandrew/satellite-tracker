"""太空船常見零件(太陽能翼、核電池、拋物面天線桅杆、著陸腳…),以及模型登錄表。"""
import math
from kit import Model, V, rot, align

REG = []
def reg(name, ids, target='sun', axis=(0, 1, 0), dims=None, ref='', omit=None, mode=None, fwd=(1, 0, 0), view=None):
    """ids:探測器用發射編號、地球衛星用 NORAD 編號;dims:公開尺寸(公尺,核對用也顯示在卡片);omit:刻意沒做的部分"""
    def deco(f):
        REG.append(dict(name=name, ids=ids, target=target, axis=axis, dims=dims or {}, ref=ref, omit=omit, mode=mode, fwd=fwd, fn=f)); return f
    return deco

def wings(m, x0, w, h, y=0, z=0, seg=3, yoke=.4, front='cell', back='panelback', sides=(1, -1), tilt=0, cell=.5, frame='grey', style='rod', bend=0, gap=.05):
    """左右太陽能翼:x0 = 本體中心到翼根,w = 每側長,h = 寬;正面朝 +Y;tilt = 繞翼軸轉角;bend = 外側上折"""
    for s in sides:
        with m.at((s * x0, y, z), (tilt, 0, s * bend)):
            m.panel((s * w / 2, 0, 0), w, h, front=front, back=back, seg=seg, cell=cell, frame=frame, gap=gap)
            if style == 'rod': m.cyl('grey', (-s * yoke, 0, 0), (0, 0, 0), .035, n=8)
            elif style == 'V':
                for k in (-1, 1): m.cyl('grey', (-s * yoke, 0, 0), (0, 0, k * h * .38), .025, n=6)
            elif style == 'A':   # 梯形框(Mars/Venus Express)
                for k in (-1, 1): m.tube('dark', [(-s * yoke, 0, k * .08), (-s * yoke * .6, 0, k * h * .36), (0, 0, k * h * .36)], .045, 6)
                m.cyl('dark', (0, 0, -h * .42), (0, 0, h * .42), .04, n=6)
def cross(m, x0, a, b, y=0, front='cellk', yoke=.8, side=1, cell=.6, tilt=0):
    """十字形太陽能翼(JUICE、Psyche):沿翼軸 3 片 a×b,中間那片兩側再各 1 片"""
    s = side
    with m.at((s * x0, y, 0), (tilt, 0, 0)):
        for i in range(3): m.panel((s * (a / 2 + i * (a + .06)), 0, 0), a, b, front=front, cell=cell)
        for k in (-1, 1): m.panel((s * (a / 2 + a + .06), 0, k * (b + .06)), a, b, front=front, cell=cell)
        for k in (-1, 1): m.cyl('grey', (-s * yoke, 0, k * .15), (0, 0, k * b * .36), .035, n=6)
def fan(m, p, R, n=10, front='cellk', r=None, hub='amber', rib='kapton'):
    """扇形圓太陽能板(鳳凰號、洞察號、露西號):n 個三角扇葉"""
    with m.at(p, r):
        for i in range(n):
            a, b = 2 * math.pi * i / n + .015, 2 * math.pi * (i + 1) / n - .015; r0 = R * .1; A = lambda t, q, y=0: V(q * math.sin(t), y, q * math.cos(t))
            m.quad(front, A(a, r0), A(a, R), A(b, R), A(b, r0), uv=(R * 2, R)); m.quad('kapton', A(b, r0, -.012), A(b, R, -.012), A(a, R, -.012), A(a, r0, -.012))
            m.cyl(rib, A(a, r0 * .6), A(a, R * 1.01), .012 + R * .003, n=5); m.cyl(rib, A(a, R), A(b, R), .008 + R * .002, n=5)
        m.cyl(hub, (0, -.03, 0), (0, .04, 0), R * .11, n=16)
def rtg(m, p, d, L=1.13, r=.21, fins=8, mat='dark'):
    with m.at(p, align(d)):
        m.cyl(mat, (0, 0, 0), (0, L, 0), r * .55, n=14); m.cyl('grey', (0, -.02, 0), (0, .03, 0), r * .7, n=14)
        for i in range(fins): a = 360 * i / fins; m.box(mat, (0, 0, 0), (0, 0, 0)) if 0 else None; R = rot(0, a, 0); q = R @ V(r * .75, L / 2, 0); m.box(mat, q, (r * .5, L * .94, .012), (0, a, 0))
def radiator(m, p, d, r=None, mat='osr'): m.box('white', p, d, r, mats={'Y': mat})
def tracker(m, p, d, r=.07, l=.22): p = V(*p); d = V(*d) / math.sqrt(sum(x * x for x in d)); m.cyl('white', p, p + d * l * .55, r * .7, n=12); m.cyl('black', p + d * l * .55, p + d * l, r * .7, r * 1.2, n=12)
def omni(m, p, d, l=.35, r=.03): p = V(*p); d = V(*d) / math.sqrt(sum(x * x for x in d)); m.cyl('grey', p, p + d * l, r, n=8); m.cyl('white', p + d * l, p + d * (l + .12), r * 2, r * 1.2, n=10)
def bolts(m, R, y, n, mat='grey', s=.05):
    for i in range(n): t = 2 * math.pi * i / n; m.box(mat, (R * math.sin(t), y, R * math.cos(t)), (s, s, s), (0, math.degrees(t), 0))
