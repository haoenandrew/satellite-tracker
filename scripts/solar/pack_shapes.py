#!/usr/bin/env python3
"""小天體的真實形狀(完整三角網格),給航程導覽用:data/shapes/<名稱>.mesh = [頂點數 u32, 三角形數 u32, 每單位公尺數 f32, 頂點 int16×3, 索引 uint16×3]。
座標:本體座標(z = 自轉軸、x = 經度 0),輸出時轉成 Y 朝上。
來源:愛神星 NASA PDS(R. Gaskell);67P ESA/Rosetta/MPS for OSIRIS Team · DLR SHAP4S;貝努 NASA 3D Resources(OSIRIS-REx/OLA);龍宮 JAXA 等 Watanabe 2019(SHAPE_SFM_49k)。
用法:python scripts/solar/pack_shapes.py <名稱> <檔案 .obj/.stl> <目標最長邊公里,0 = 不縮放>"""
import os, struct, sys
import numpy as np
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
name, f, size = sys.argv[1], sys.argv[2], float(sys.argv[3])
if f.endswith('.obj'):
    V, F = [], []
    for l in open(f, encoding='utf-8', errors='replace'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'f': q = [int(x.split('/')[0]) - 1 for x in p[1:]]; F += [[q[0], q[i], q[i + 1]] for i in range(1, len(q) - 1)]
    V, F = np.array(V), np.array(F)
else:
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[80:84])[0]; a = np.frombuffer(b[84:84 + n * 50], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')])); T = a['v'].reshape(-1, 3).astype(float); K = np.round(T / (np.ptp(T, axis=0).max() * 1e-6)).astype(np.int64); _, i, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); V = T[i]; F = inv.reshape(-1, 3)
e = np.ptp(V, axis=0); print(name, 'extent', e.round(3), 'V', len(V), 'F', len(F), 'center', V.mean(0).round(3))
if size: V = V * (size / e.max())
V = V[:, [0, 2, 1]] * [1, 1, -1]; V = V * 1000; q = np.abs(V).max() / 32000; assert len(V) < 65536
open(os.path.join(ROOT, 'data', 'shapes', name + '.mesh'), 'wb').write(struct.pack('<IIf', len(V), len(F), q) + np.round(V / q).astype('<i2').tobytes() + F.astype('<u2').tobytes()); print('  寫入', os.path.getsize(os.path.join(ROOT, 'data', 'shapes', name + '.mesh')) // 1024, 'KB  最長', round(np.ptp(V, axis=0).max()), 'm')
