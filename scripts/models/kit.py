"""小型 3D 建模工具:用基本幾何拼出太空船,輸出 GLB(公尺、Y 朝上)。只需要 numpy。
座標:每個模型自己定義主軸;位置與尺寸都是公尺。每種材質合併成一個網格,所以一艘通常只有 5–9 次繪製。
貼圖(太陽能電池、隔熱毯)放在 assets/models/gen/tex/ 共用,不重複塞進每個檔。"""
import json, math, os, struct
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'models', 'gen')
# 名稱: (底色 RGB 0–255, 金屬感, 粗糙度, 貼圖, 自發光)
MATS = {
    'gold': ((240, 190, 86), .72, .38, 'mli', 0), 'amber': ((206, 138, 66), .6, .42, 'mli', 0), 'silver': ((205, 208, 214), .9, .34, 'mli', 0),
    'blackmli': ((30, 30, 34), .35, .5, 'mli', 0), 'whitemli': ((232, 232, 228), .05, .62, 'mli', 0),
    'coppermli': ((206, 122, 74), .75, .36, 'mli', 0),
    'white': ((236, 236, 232), .02, .55, None, 0), 'grey': ((142, 147, 154), .45, .5, None, 0), 'lgrey': ((190, 194, 200), .3, .5, None, 0), 'dark': ((38, 41, 47), .4, .55, None, 0),
    'black': ((14, 15, 18), .1, .7, None, 0), 'alu': ((188, 193, 200), .92, .33, None, 0), 'mirror': ((225, 230, 238), 1, .08, None, 0), 'copper': ((184, 104, 60), .9, .35, None, 0),
    'cell': ((255, 255, 255), .35, .28, 'cell', 0), 'cellk': ((255, 255, 255), .35, .3, 'cellk', 0), 'osr': ((206, 216, 230), .85, .16, 'osr', 0), 'panelback': ((58, 56, 54), .1, .7, None, 0), 'kapton': ((196, 120, 36), .35, .45, None, 0),
    'red': ((150, 22, 26), .5, .3, None, 0), 'blue': ((40, 74, 140), .3, .5, None, 0), 'green': ((84, 104, 72), .2, .7, None, 0), 'olive': ((112, 110, 84), .15, .75, None, 0), 'tan': ((186, 152, 108), .05, .8, None, 0), 'orange': ((206, 110, 40), .1, .7, None, 0), 'glass': ((20, 26, 40), .6, .08, None, 0),
    'lens': ((24, 34, 70), .9, .05, None, 0), 'nozzle': ((74, 66, 60), .75, .4, None, 0), 'carbon': ((26, 28, 32), .3, .45, None, 0), 'steel': ((170, 172, 176), .95, .28, None, 0), 'a5cop': ((150, 96, 66), .35, .5, None, 0), 'a5brz': ((112, 74, 52), .3, .55, None, 0), 'a5mast': ((98, 104, 108), .15, .7, None, 0),
    'foam': ((206, 116, 52), .0, .88, None, 0), 'teal': ((74, 142, 158), .15, .5, None, 0), 'tealk': ((54, 108, 122), .2, .55, None, 0), 'cream': ((230, 224, 208), .02, .6, None, 0), 'sooty': ((158, 154, 148), .05, .75, None, 0), 'lutred': ((172, 56, 40), .1, .65, None, 0), 'gold0': ((226, 168, 66), .55, .3, None, 0), 'shieldw': ((226, 226, 232), .15, .5, None, 0), 'pink': ((214, 170, 176), .8, .3, None, 0),
}
FLAT = {'gold', 'amber', 'silver', 'blackmli', 'whitemli'}
V = lambda *a: np.array(a, float)

def rot(rx=0, ry=0, rz=0):
    a, b, c = (math.radians(t) for t in (rx, ry, rz))
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X

def align(d):
    """把 +Y 轉到方向 d"""
    d = np.asarray(d, float); d = d / np.linalg.norm(d); y = V(0, 1, 0); v = np.cross(y, d); c = d[1]
    if c < -0.999999: return np.diag([1., -1, -1])
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)

class Model:
    def __init__(s, name): s.name = name; s.m = {}; s.stack = [(np.eye(3), np.zeros(3))]
    # ---- 座標群組:with m.at(pos, rot): ...
    def at(s, p=(0, 0, 0), r=None, mirror=False):
        R = r if isinstance(r, np.ndarray) else rot(*(r or (0, 0, 0))); m = s
        class G:
            def __enter__(g): A, B = m.stack[-1]; m.stack.append((A @ R, A @ np.asarray(p, float) + B))
            def __exit__(g, *a): m.stack.pop()
        return G()
    def add(s, mat, P, N, UV, I):
        A, B = s.stack[-1]; P = np.asarray(P, float) @ A.T + B; N = np.asarray(N, float) @ A.T
        I = np.asarray(I, int).reshape(-1, 3); g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); w = (g * N[I].sum(1)).sum(1) < 0
        I[w] = I[w][:, ::-1]                                # 面的繞向要和法線一致,否則雙面材質的光照會反
        L = s.m.setdefault(mat, []); L.append((P, N, np.asarray(UV, float), I.reshape(-1)))
    def quad(s, mat, a, b, c, d, uv=None):
        a, b, c, d = (np.asarray(t, float) for t in (a, b, c, d)); n = np.cross(b - a, c - a); n = n / (np.linalg.norm(n) or 1); w, h = np.linalg.norm(b - a), np.linalg.norm(d - a); u = uv or (w, h)
        s.add(mat, [a, b, c, d], [n] * 4, [(0, 0), (u[0], 0), (u[0], u[1]), (0, u[1])], [0, 1, 2, 0, 2, 3])
    def hexa(s, mat, q, faces='xXyYzZ', mats=None):
        """八個角的六面體 q[ix][iy][iz];mats 可替個別面換材質,例如 {'Y':'osr'}"""
        F = {'X': ((1, 0, 1), (1, 0, 0), (1, 1, 0), (1, 1, 1)), 'x': ((0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0)), 'Y': ((0, 1, 1), (1, 1, 1), (1, 1, 0), (0, 1, 0)), 'y': ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)), 'Z': ((0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)), 'z': ((1, 0, 0), (0, 0, 0), (0, 1, 0), (1, 1, 0))}
        for f in faces: s.quad((mats or {}).get(f, mat), *[q[i][j][k] for i, j, k in F[f]])
    def box(s, mat, p, d, r=None, mats=None, taper=1.0, faces='xXyYzZ'):
        """p 中心、d 三邊長;taper = 頂面(+Y)縮放"""
        w, h, l = (t / 2 for t in d); q = [[[V((-w, w)[i] * (taper if j else 1), (-h, h)[j], (-l, l)[k] * (taper if j else 1)) for k in (0, 1)] for j in (0, 1)] for i in (0, 1)]
        with s.at(p, r): s.hexa(mat, q, faces, mats)
    def lathe(s, mat, prof, p=(0, 0, 0), d=(0, 1, 0), n=28, arc=360, smooth=True, both=False, flat=False):
        """輪廓 [(半徑, 高)…] 繞 +Y 旋轉,再轉到方向 d。flat=True 做成多邊形柱"""
        pr = np.asarray(prof, float); a = np.radians(np.linspace(0, arc, n + 1)); R = align(d); ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
        sn = []                                             # 每段的法線;相鄰兩段夾角 < 40° 就平均,曲面才不會有稜線
        for (r0, y0), (r1, y1) in zip(pr, pr[1:]): q = math.hypot(y1 - y0, r1 - r0) or 1; sn.append(((y1 - y0) / q, -(r1 - r0) / q))
        def vn(k, j):
            if not 0 <= j < len(sn) or sn[k][0] * sn[j][0] + sn[k][1] * sn[j][1] < .766: return sn[k]
            x, y = sn[k][0] + sn[j][0], sn[k][1] + sn[j][1]; q = math.hypot(x, y); return x / q, y / q
        with s.at(p, R):
            for k in range(len(pr) - 1):
                (r0, y0), (r1, y1) = pr[k], pr[k + 1]; n0, n1 = vn(k, k - 1), vn(k, k + 1)
                if abs(r0 - r1) < 1e-9 and abs(y0 - y1) < 1e-9: continue
                nr, ny = (y1 - y0), -(r1 - r0); q = math.hypot(nr, ny); nr /= q; ny /= q; rm = max(r0, r1)
                if flat:
                    for i in range(n):
                        am = (a[i] + a[i + 1]) / 2; N = V(math.sin(am) * nr, ny, math.cos(am) * nr); w = 2 * rm * math.sin((a[1] - a[0]) / 2)
                        P = [(r0 * math.sin(a[i]), y0, r0 * math.cos(a[i])), (r0 * math.sin(a[i + 1]), y0, r0 * math.cos(a[i + 1])), (r1 * math.sin(a[i + 1]), y1, r1 * math.cos(a[i + 1])), (r1 * math.sin(a[i]), y1, r1 * math.cos(a[i]))]
                        s.add(mat, P, [N] * 4, [(0, ln[k]), (w, ln[k]), (w, ln[k + 1]), (0, ln[k + 1])], [0, 1, 2, 0, 2, 3])
                    continue
                P, N, U, I = [], [], [], []
                for i, t in enumerate(a):
                    for (r, y, v, nn) in ((r0, y0, ln[k], n0), (r1, y1, ln[k + 1], n1)): P.append((r * math.sin(t), y, r * math.cos(t))); N.append((math.sin(t) * nn[0], nn[1], math.cos(t) * nn[0])); U.append((t * rm, v))
                    if i < n: b = 2 * i; I += [b, b + 2, b + 3, b, b + 3, b + 1]
                s.add(mat, P, N, U, I)
    def cyl(s, mat, a, b, r, r2=None, n=20, cap=True, capm=None, flat=False):
        a, b = np.asarray(a, float), np.asarray(b, float); h = np.linalg.norm(b - a); r2 = r if r2 is None else r2; c = capm or mat
        s.lathe(mat, [(r, 0), (r2, h)], a, b - a, n, flat=flat)
        if cap: s.lathe(c, [(0, 0), (r, 0)], a, b - a, n, flat=flat); s.lathe(c, [(r2, h), (0, h)], a, b - a, n, flat=flat)
    def tube(s, mat, pts, r, n=8):
        for a, b in zip(pts, pts[1:]): s.cyl(mat, a, b, r, n=n, cap=False)
    def sphere(s, mat, p, r, n=20, squash=1.0, lo=-90, hi=90, d=(0, 1, 0)):
        k = max(5, n // 2); s.lathe(mat, [(r * math.cos(t), r * squash * math.sin(t)) for t in np.radians(np.linspace(lo, hi, k + 1))], p, d, n)
    def dish(s, mat, p, d, r, depth, back=None, n=36, thick=.02, feed=None, struts=3, strut='grey', fm='grey'):
        """拋物面天線:p 為頂點(碗底)、d 朝外;feed = 饋源離碗底的高度"""
        k = 9; prof = [(r * i / k, depth * (i / k) ** 2) for i in range(k + 1)]
        s.lathe(mat, prof[::-1], p, d, n); s.lathe(back or mat, [(x, y - thick) for x, y in prof], p, d, n); s.lathe(back or mat, [(r, depth - thick), (r, depth)], p, d, n)
        if feed:
            with s.at(p, align(d)):
                s.cyl(fm, (0, feed - .12 * r, 0), (0, feed, 0), .07 * r, .12 * r, 14)
                for i in range(struts): t = 2 * math.pi * i / struts + .4; e = .8; s.cyl(strut, (e * r * math.sin(t), depth * e * e, e * r * math.cos(t)), (0, feed - .06 * r, 0), max(.008, .012 * r), n=6, cap=False)
    def panel(s, p, w, h, r=None, front='cell', back='panelback', t=.03, frame='grey', seg=1, gap=.04, cell=.5, faces=None):
        """太陽能板:在 XZ 平面、正面朝 +Y;w 沿 X、h 沿 Z;seg = 沿 X 分幾片;cell = 一格貼圖對應幾公尺"""
        with s.at(p, r):
            sw = (w - gap * (seg - 1)) / seg
            for i in range(seg):
                x = -w / 2 + sw / 2 + i * (sw + gap); a, b = sw / 2, h / 2
                s.quad(front, (x - a, t / 2, b), (x + a, t / 2, b), (x + a, t / 2, -b), (x - a, t / 2, -b), uv=(round(sw / cell) or 1, round(h / cell) or 1))
                s.box(back, (x, -.001, 0), (sw, t, h), faces='xXyzZ', mats={'x': frame, 'X': frame, 'z': frame, 'Z': frame})
    def nozzle(s, p, d, r, l=None, mat='nozzle', n=20):
        l = l or r * 2.2; s.lathe(mat, [(r * .28, 0), (r * .42, l * .22), (r * .72, l * .6), (r, l)], p, d, n); s.lathe('black', [(r * .97, l), (r * .68, l * .6), (r * .38, l * .22), (r * .2, .01)], p, d, n)
    def ring(s, mat, p, d, R, r, n=32): s.lathe(mat, [(R + r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 9)][::-1], p, d, n)
    def thrusters(s, pts, r=.04, mat='nozzle'):
        for p, d in pts: s.nozzle(p, d, r)
    def truss(s, mat, a, b, w, n, r=.012):
        """三角桁架臂"""
        a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a)
        with s.at(a, align(b - a)):
            C = [V(w * math.sin(t), 0, w * math.cos(t)) for t in (0, 2.094, 4.189)]
            for c in C: s.cyl(mat, c, c + V(0, L, 0), r, n=5, cap=False)
            for i in range(n):
                y0, y1 = L * i / n, L * (i + 1) / n
                for k in range(3): s.cyl(mat, C[k] + V(0, y0, 0), C[(k + 1) % 3] + V(0, y1, 0), r * .7, n=4, cap=False)
    # ---- 輸出
    def save(s, sub=''):
        G = {'asset': {'version': '2.0', 'generator': 'satellite-tracker scripts/models'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': s.name}], 'meshes': [{'primitives': []}], 'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': []}
        buf = bytearray(); tx = []; lo, hi = np.full(3, 1e9), np.full(3, -1e9); tris = 0
        def acc(a, ct, ty, tgt, mm=False):
            while len(buf) % 4: buf.append(0)
            G['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, 'target': tgt}); buf.extend(a.tobytes()); d = {'bufferView': len(G['bufferViews']) - 1, 'componentType': ct, 'count': len(a), 'type': ty}
            if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
            G['accessors'].append(d); return len(G['accessors']) - 1
        for mat, L in s.m.items():
            P = np.concatenate([l[0] for l in L]); N = np.concatenate([l[1] for l in L]); U = np.concatenate([l[2] for l in L]); o = 0; I = []
            for l in L: I.append(l[3] + o); o += len(l[0])
            I = np.concatenate(I); lo = np.minimum(lo, P.min(0)); hi = np.maximum(hi, P.max(0)); tris += len(I) // 3
            c, me, ro, t, em = MATS[mat]; lin = [((x / 255 + .055) / 1.055) ** 2.4 if x > 10 else x / 255 / 12.92 for x in c]
            M = {'name': mat, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': [round(x, 4) for x in lin] + [1], 'metallicFactor': me, 'roughnessFactor': ro}}
            if t:
                if t not in tx: tx.append(t)
                if t == 'mli': M['normalTexture'] = {'index': tx.index(t), 'scale': .62}; U = U * 2.6
                else: M['pbrMetallicRoughness']['baseColorTexture'] = {'index': tx.index(t)}
            G['materials'].append(M); at = {'POSITION': acc(P.astype('<f4'), 5126, 'VEC3', 34962, True), 'NORMAL': acc(N.astype('<f4'), 5126, 'VEC3', 34962)}
            if t: at['TEXCOORD_0'] = acc(U.astype('<f4'), 5126, 'VEC2', 34962)
            G['meshes'][0]['primitives'].append({'attributes': at, 'indices': acc(I.astype('<u2' if len(P) < 65536 else '<u4').reshape(-1), 5123 if len(P) < 65536 else 5125, 'SCALAR', 34963), 'material': len(G['materials']) - 1})
        if tx: G['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]; G['images'] = [{'uri': f'tex/{t}.png'} for t in tx]; G['textures'] = [{'sampler': 0, 'source': i} for i in range(len(tx))]
        while len(buf) % 4: buf.append(0)
        G['buffers'] = [{'byteLength': len(buf)}]; js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        os.makedirs(OUT, exist_ok=True); f = os.path.join(OUT, s.name + '.glb')
        open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
        size = [round(float(x), 3) for x in hi - lo]; return {'size': size, 'tris': tris, 'bytes': os.path.getsize(f), 'center': [round(float(x), 3) for x in (hi + lo) / 2]}

def textures():
    """共用貼圖:太陽能電池(藍 / 黑)、散熱鏡片、隔熱毯皺摺(法線圖)"""
    from PIL import Image, ImageDraw, ImageFilter
    d = os.path.join(OUT, 'tex'); os.makedirs(d, exist_ok=True); rng = np.random.default_rng(7)
    for nm, bg, var, ln in (('cell', (22, 40, 92), 14, (112, 130, 170)), ('cellk', (20, 22, 40), 6, (70, 78, 104))):
        im = Image.new('RGB', (256, 256), ln); dr = ImageDraw.Draw(im)
        for i in range(4):
            for k in range(8):
                v = int(rng.integers(-var, var + 1)); c = tuple(max(0, min(255, x + v)) for x in bg); x, y = i * 64, k * 32; dr.rectangle((x + 2, y + 2, x + 61, y + 29), fill=c)
                for g in range(1, 4): dr.line((x + 16 * g, y + 2, x + 16 * g, y + 29), fill=tuple(min(255, t + 26) for t in c))
        im.save(os.path.join(d, nm + '.png'), optimize=True)
    im = Image.new('RGB', (128, 128), (150, 158, 172)); dr = ImageDraw.Draw(im)
    for i in range(4):
        for k in range(4): v = int(rng.integers(-10, 11)); dr.rectangle((i * 32 + 1, k * 32 + 1, i * 32 + 30, k * 32 + 30), fill=(232 + v, 238 + v, 246 + v // 2))
    im.save(os.path.join(d, 'osr.png'), optimize=True)
    n = 256; h = np.zeros((n, n)); yy, xx = np.mgrid[0:n, 0:n]      # 皺摺 = 多個隨機平面取最大值(可無縫拼接)
    pts = rng.random((34, 2)) * n; D = []
    for px, py in pts: dx = np.minimum(abs(xx - px), n - abs(xx - px)); dy = np.minimum(abs(yy - py), n - abs(yy - py)); D.append(np.hypot(dx, dy))
    D = np.sort(np.array(D), 0); h = (D[1] - D[0]) * .55 + D[0] * .25
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .55; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .55; q = np.sqrt(gx ** 2 + gy ** 2 + 1); N = np.stack([-gx / q, gy / q, 1 / q], -1)
    Image.fromarray(((N * .5 + .5) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.6)).quantize(96).convert('RGB').save(os.path.join(d, 'mli.png'), optimize=True)
