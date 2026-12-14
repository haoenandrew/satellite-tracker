#!/usr/bin/env python3
"""把形狀模型(OBJ,體心座標、單位 km)壓成輕量「經緯度半徑格」:data/shapes/<des>.bin + data/shapes/index.json。
做法:取模型所有頂點相對中心的方向與半徑,對 72×144 個經緯格各取最近 12 個頂點的平均半徑(星形近似:
會抹掉懸垂與凹洞,但保留整體外形、赤道隆起與大型凹凸),存成 Uint16(單位公尺)。前端依格點重建網格。
用法: python scripts/solar/build_shapes.py <des> <obj路徑> "<來源與授權說明>"   例:
  python scripts/solar/build_shapes.py 101955 bennu.obj "NASA SVS 5069 (OSIRIS-REx OLA v20 PTM), NASA/Goddard/University of Arizona, public domain"
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'data', 'shapes')
NLAT, NLON, K = 72, 144, 12


def load_vertices(path):
    v = []
    with open(path, 'r', encoding='utf-8', errors='replace') as f:
        for line in f:
            if line.startswith('v '):
                p = line.split()
                v.append((float(p[1]), float(p[2]), float(p[3])))
    return np.array(v, dtype=np.float64)


def main():
    des, obj, credit = sys.argv[1], sys.argv[2], sys.argv[3]
    V = load_vertices(obj)
    c = (V.min(axis=0) + V.max(axis=0)) / 2          # 包圍盒中心
    V = V - c
    r = np.linalg.norm(V, axis=1); D = V / r[:, None]
    tree = cKDTree(D)
    lat = np.linspace(-np.pi / 2, np.pi / 2, NLAT)    # 緯度 -90°..90°
    lon = np.linspace(0, 2 * np.pi, NLON)             # 經度 0..360°(最後一欄與第一欄相同,接縫處無裂縫)
    LA, LO = np.meshgrid(lat, lon, indexing='ij')
    dirs = np.stack([np.cos(LA) * np.cos(LO), np.cos(LA) * np.sin(LO), np.sin(LA)], axis=-1).reshape(-1, 3)
    _, idx = tree.query(dirs, k=K)
    rad = r[idx].mean(axis=1).reshape(NLAT, NLON)
    rad[:, -1] = rad[:, 0]
    rad[0, :] = rad[0, :].mean(); rad[-1, :] = rad[-1, :].mean()   # 兩極各只能有一個半徑
    m = np.round(rad * 1000).astype(np.uint16)       # km → m
    os.makedirs(OUT, exist_ok=True)
    m.tofile(os.path.join(OUT, f'{des}.bin'))
    ip = os.path.join(OUT, 'index.json')
    idx_j = json.load(open(ip, encoding='utf-8')) if os.path.exists(ip) else {'nlat': NLAT, 'nlon': NLON, 'shapes': {}}
    mean_r = float(np.mean(rad))
    idx_j['shapes'][des] = {'file': f'{des}.bin', 'credit': credit, 'src_vertices': int(len(V)), 'rmin_m': int(m.min()), 'rmax_m': int(m.max()), 'mean_r_m': int(mean_r * 1000),
                            'extent_m': [int(round((V.max(axis=0) - V.min(axis=0))[i] * 1000)) for i in range(3)]}
    json.dump(idx_j, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(des, 'vertices', len(V), 'radius m min/max/mean', m.min(), m.max(), int(mean_r * 1000), 'extent m', idx_j['shapes'][des]['extent_m'])


if __name__ == '__main__':
    main()
