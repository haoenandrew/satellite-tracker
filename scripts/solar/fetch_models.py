#!/usr/bin/env python3
"""下載 NASA 3D Resources(github.com/nasa/NASA-3D-Resources)的探測器 glTF 模型 → assets/models/,並逐一檢查。

授權:該資料庫 README 寫明 "These assets are free and without copyright",使用時遵守 NASA 媒體使用準則
(https://www.nasa.gov/nasa-brand-center/images-and-media:不得暗示 NASA 背書、不得使用 NASA 標誌作商業用途)。

檢查項目(任一不過就不採用):
  1. GLB 檔頭 magic = glTF、版本 2、宣告長度 = 檔案大小
  2. JSON 區塊可解析,有 mesh;不需要外部檔案(buffers / images 都內嵌)
  3. 沒有使用網站不支援的擴充(meshopt、KTX2);Draco 壓縮可以(前端有解碼器),實際解碼另在瀏覽器裡驗證
  4. 由 POSITION accessor 的 min/max 算出模型外框尺寸(套用節點縮放),寫進 data/models.json 供前端顯示與縮放
用法:python scripts/solar/fetch_models.py
"""
import json
import os
import struct
import urllib.parse
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'assets', 'models')
RAW = 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/'
# 檔名 → (NASA 資料夾/檔名, 對應的任務 launch_tag 清單, 真實尺寸說明(公尺,來源見註解))
MODELS = {
    'voyager.glb': ('Voyager Probe (B)/Voyager Probe (B).glb', ['1977-084', '1977-076']),
    'jwst.glb': ('James Webb Space Telescope (B)/James Webb Space Telescope (B).glb', ['2021-130']),
    'juno.glb': ('Juno (B)/Juno (B).glb', ['2011-040']),
    'cassini.glb': ('Cassini-Huygens (B)/Cassini-Huygens (B).glb', ['1997-061']),
    'parker.glb': ('Parker Solar Probe/Parker Solar Probe.glb', ['2018-065']),
    'pioneer10.glb': ('Pioneer 10/Pioneer 10.glb', ['1972-012', '1973-019']),
    'galileo.glb': ('Galileo/Galileo.glb', ['1989-084']),
    'dawn.glb': ('Dawn/Dawn.glb', ['2007-043']),
    'messenger.glb': ('MErcury Surface, Space ENvironment, GEochemistry, and Ranging (MESSENGER)/MErcury Surface, Space ENvironment, GEochemistry, and Ranging (MESSENGER).glb', ['2004-030']),
    'mro.glb': ('Mars Reconnaissance Orbiter (MRO) (C)/Mars Reconnaissance Orbiter (MRO) (C).glb', ['2005-029']),
    'osirisrex.glb': ('Origins, Spectral Interpretation, Resource Identification, and Security - Regolith Explorer (OSIRIS-REx)/OSIRIS-REx.glb', ['2016-055']),
    'rosetta.glb': ('Rosetta/Rosetta.glb', ['2004-006']),
    'deepspace1.glb': ('Deep Space 1/Deep Space 1.glb', ['1998-061']),
    'deepimpact.glb': ('Deep Impact (EPOXI)/EPOXI.glb', ['2005-001']),   # 「Deep Impact.glb」只有撞擊器;EPOXI.glb 是飛掠器+撞擊器
    'stereo.glb': ('Solar TErrestrial RElations Observatory (STEREO)/Solar TErrestrial RElations Observatory (STEREO).glb', ['2006-047']),
    'soho.glb': ('Solar and Heliospheric Observatory/Solar and Heliospheric Observatory.glb', ['1995-065']),
    'wind.glb': ('Wind/Wind.glb', ['1994-071']),
    'spitzer.glb': ('Spitzer Space Telescope/Spitzer Space Telescope.glb', ['2003-038']),
    'roman.glb': ('Nancy Grace Roman Space Telescope (B)/Nancy Grace Roman Space Telescope (B).glb', ['2026-199']),
    'dscovr.glb': ('Deep Space Climate Observatory (DSCOVR) (Triana)/Deep Space Climate Observatory (DSCOVR) (Triana).glb', ['2015-007']),
    'near.glb': ('NEAR Shoemaker/NEAR Shoemaker.glb', ['1996-008']),
    'lro.glb': ('Lunar Reconnaissance Orbiter (A)/Lunar Reconnaissance Orbiter (A).glb', ['2009-031']),
    'perseverance.glb': ('Mars 2020 Perseverance Rover/Mars 2020 Perseverance Rover.glb', ['2020-052']),
    'viking_lander.glb': ('Viking Lander/Viking Lander.glb', ['1975-075', '1975-083']),
    'mer.glb': ('Mars Exploration Rover - Opportunity (MER-B)/Mars Exploration Rover - Opportunity (MER-B).glb', ['2003-027', '2003-032']),
}
BAD_EXT = {'EXT_meshopt_compression', 'KHR_texture_basisu'}   # Draco 可以(Cesium 內建;Three 用官方 DRACOLoader)


def mat_of(node):
    """節點的縮放(只取 scale 與 matrix 的軸長,用來估外框;旋轉不影響外框大小級距)。"""
    if 'matrix' in node:
        m = node['matrix']
        return [sum(m[c * 4 + r] ** 2 for r in range(3)) ** 0.5 for c in range(3)]
    return node.get('scale', [1, 1, 1])


def inspect(data):
    magic, ver, length = struct.unpack('<4sII', data[:12])
    assert magic == b'glTF', 'not GLB'
    assert ver == 2, f'glTF version {ver}'
    assert length == len(data), f'length {length} != {len(data)}'
    clen, ctype = struct.unpack('<I4s', data[12:20])
    assert ctype == b'JSON', 'first chunk not JSON'
    g = json.loads(data[20:20 + clen].decode('utf-8'))
    used = set(g.get('extensionsUsed', []))
    assert not (used & BAD_EXT), f'needs decoder: {used & BAD_EXT}'
    for b in g.get('buffers', []):
        assert 'uri' not in b, 'external buffer'
    for im in g.get('images', []):
        assert 'uri' not in im or im['uri'].startswith('data:'), 'external image ' + im.get('uri', '')
    assert g.get('meshes'), 'no meshes'
    # 外框:每個 mesh 的 POSITION min/max × 掛在它上面的節點縮放(含父節點縮放的近似:沿路相乘)
    parent = {}
    for i, n in enumerate(g.get('nodes', [])):
        for c in n.get('children', []):
            parent[c] = i
    lo, hi = [1e30] * 3, [-1e30] * 3
    for i, n in enumerate(g.get('nodes', [])):
        if 'mesh' not in n:
            continue
        s = [1, 1, 1]; j = i
        while j is not None:
            sj = mat_of(g['nodes'][j]); s = [s[k] * sj[k] for k in range(3)]; j = parent.get(j)
        for p in g['meshes'][n['mesh']]['primitives']:
            a = g['accessors'][p['attributes']['POSITION']]
            if 'min' in a and 'max' in a:
                for k in range(3):
                    lo[k] = min(lo[k], a['min'][k] * s[k]); hi[k] = max(hi[k], a['max'][k] * s[k])
    size = [round(hi[k] - lo[k], 4) for k in range(3)]
    tris = sum(g['accessors'][p['indices']]['count'] // 3 if 'indices' in p else g['accessors'][p['attributes']['POSITION']]['count'] // 3
               for m in g['meshes'] for p in m['primitives'])
    return {'size': size, 'meshes': len(g['meshes']), 'tris': tris, 'textures': len(g.get('images', [])), 'ext': sorted(used),
            'generator': g.get('asset', {}).get('generator', '')}


def main():
    os.makedirs(OUT, exist_ok=True)
    info, bad = {}, []
    for fn, (src, tags) in MODELS.items():
        url = RAW + urllib.parse.quote(src)
        p = os.path.join(OUT, fn)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'satellite-tracker-models/1.0'}), timeout=120) as r:
                data = r.read()
            meta = inspect(data)
            open(p, 'wb').write(data)
            meta.update({'file': fn, 'bytes': len(data), 'source': 'https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/' + urllib.parse.quote(src.split('/')[0]), 'tags': tags})
            info[fn] = meta
            print('ok ', fn, len(data) // 1024, 'KB', 'size', meta['size'], 'tris', meta['tris'], 'tex', meta['textures'], meta['ext'])
        except Exception as e:  # noqa: BLE001
            bad.append((fn, str(e)))
            print('BAD', fn, e)
            if os.path.exists(p):
                os.remove(p)
    json.dump({'license': 'NASA 3D Resources — "free and without copyright"; NASA media usage guidelines apply', 'models': info},
              open(os.path.join(ROOT, 'data', 'models.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(info), 'ok,', len(bad), 'rejected; total', sum(v['bytes'] for v in info.values()) // 1024, 'KB')


if __name__ == '__main__':
    main()
