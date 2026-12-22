"""重壓 GLB 內嵌貼圖(NASA 模型的 WebP 多半是無損或過大):底色最大 1024、其他(法線 / 粗糙度 / 遮蔽)最大 512。
幾何(Draco)不動。只有變小才覆寫。用法:python scripts/assets/shrink_glb.py 檔案..."""
import io, json, struct, sys, os
from PIL import Image

def run(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bn = b[20 + n + 8:]
    if not j.get('images'): return
    src = lambda t: j['textures'][t].get('extensions', {}).get('EXT_texture_webp', {}).get('source', j['textures'][t].get('source'))
    base = set()
    for m in j.get('materials', []):
        t = m.get('pbrMetallicRoughness', {}).get('baseColorTexture');
        if t: base.add(src(t['index']))
        if m.get('emissiveTexture'): base.add(src(m['emissiveTexture']['index']))
    new = {}
    for i, im in enumerate(j['images']):
        v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); d = bn[o:o + v['byteLength']]; a = Image.open(io.BytesIO(d)); a.load()
        if 'A' in a.getbands() and a.getchannel('A').getextrema()[0] == 255: a = a.convert('RGB')
        lim = 1024 if i in base else 512
        if max(a.size) > lim: a = a.resize((max(1, a.size[0] * lim // max(a.size)), max(1, a.size[1] * lim // max(a.size))), Image.LANCZOS)
        w = io.BytesIO(); a.save(w, 'WEBP', quality=78 if i in base else 84, method=6)
        if len(w.getvalue()) < len(d): new[im['bufferView']] = w.getvalue(); im['mimeType'] = 'image/webp'
    out = bytearray()
    for i, v in enumerate(j['bufferViews']):
        o = v.get('byteOffset', 0); d = new.get(i, bn[o:o + v['byteLength']]); out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out)
    js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
    r = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
    if len(r) < len(b) * 0.97: open(p, 'wb').write(r)
    print(f'{os.path.basename(p):22}{len(b)//1024:6}K ->{len(r)//1024:6}K')

for p in sys.argv[1:]: run(p)
