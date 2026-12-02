#!/usr/bin/env python3
"""縮小 GLB 的貼圖(幾何不動):把每張內嵌圖片縮到最長邊 N 像素並重新壓縮,再重建二進位區塊。
用於 NASA 的高細節 ISS 模型(原檔 96 MB,其中 63 MB 是貼圖)。
用法:python scripts/solar/shrink_glb.py 輸入.glb 輸出.glb [最長邊,預設 1024]
"""
import io
import json
import struct
import sys

from PIL import Image


def main(src, dst, maxpx=1024):
    d = open(src, 'rb').read()
    cl = struct.unpack('<I', d[12:16])[0]
    g = json.loads(d[20:20 + cl])
    bl = struct.unpack('<I', d[20 + cl:24 + cl])[0]
    bin0 = d[28 + cl:28 + cl + bl]
    views = g['bufferViews']
    img_view = {im['bufferView']: im for im in g.get('images', []) if 'bufferView' in im}
    out, before, after = bytearray(), 0, 0
    for i, v in enumerate(views):
        raw = bin0[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']]
        if i in img_view:
            im = img_view[i]
            before += len(raw)
            pic = Image.open(io.BytesIO(raw))
            pic.load()
            if max(pic.size) > maxpx:
                k = maxpx / max(pic.size)
                pic = pic.resize((max(1, round(pic.size[0] * k)), max(1, round(pic.size[1] * k))), Image.LANCZOS)
            buf = io.BytesIO()
            if pic.mode not in ('RGB', 'RGBA'):
                pic = pic.convert('RGBA' if 'A' in pic.mode or 'transparency' in pic.info else 'RGB')
            pic.save(buf, 'WEBP', quality=80, method=6)   # 全部改成 WebP(貼圖用 EXT_texture_webp 引用)
            im['mimeType'] = 'image/webp'
            raw = buf.getvalue()
            after += len(raw)
        while len(out) % 4:
            out.append(0)
        v['byteOffset'] = len(out)
        v['byteLength'] = len(raw)
        out += raw
    while len(out) % 4:
        out.append(0)
    for tex in g.get('textures', []):          # 貼圖改由 EXT_texture_webp 指向 WebP 圖
        srcimg = tex.pop('source', None)
        ext = tex.setdefault('extensions', {}).setdefault('EXT_texture_webp', {})
        if srcimg is not None and 'source' not in ext:
            ext['source'] = srcimg
    # 移除頂點顏色 COLOR_n:這個 ISS 模型有 45 個零件帶 COLOR_0(建模時留下的),Cesium 會把它乘上貼圖,讓俄羅斯段整片變紅
    for m in g['meshes']:
        for pr in m['primitives']:
            for k in [k for k in pr['attributes'] if k.startswith('COLOR_')]:
                del pr['attributes'][k]
            dr = pr.get('extensions', {}).get('KHR_draco_mesh_compression')
            if dr:
                for k in [k for k in dr['attributes'] if k.startswith('COLOR_')]:
                    del dr['attributes'][k]
    for key in ('extensionsUsed', 'extensionsRequired'):
        g[key] = sorted(set(g.get(key, [])) | {'EXT_texture_webp'})
    g['buffers'][0]['byteLength'] = len(out)
    js = json.dumps(g, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(out)
    open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, total) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\x00') + bytes(out))
    print(f'images {before / 1e6:.1f} MB -> {after / 1e6:.1f} MB; file {len(d) / 1e6:.1f} -> {total / 1e6:.1f} MB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1024)
