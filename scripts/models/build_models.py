"""產生自製 3D 模型(assets/models/gen/*.glb)並登錄到 data/models.json、data/earth_models.json。
用法:python scripts/models/build_models.py [名稱…]   # 不帶名稱 = 全部重建
外形依公開照片、官方渲染圖與公開尺寸手工拼出,不是 NASA 檔案;細節為近似。"""
import json, os, sys, glob
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import kit, parts
ROOT = os.path.join(H, '..', '..')
def load(n):
    try: return __import__(n)
    except ModuleNotFoundError as e:
        if e.name != n: raise
load('probes_a'); np_ = len(parts.REG); load('probes_b'); nprobe = len(parts.REG); load('sats_a'); load('sats_b'); nearth = len(parts.REG); load('film_models'); load('rockets'); load('stowed')      # f_*:電影道具,不登錄
want = set(sys.argv[1:]); probes, earth, total = {}, {}, 0
if not os.path.exists(os.path.join(kit.OUT, 'tex', 'mli.png')): kit.textures()
for i, e in enumerate(parts.REG):
    m = kit.Model(e['name']); e['fn'](m); r = m.save(); total += r['bytes']
    if not want or e['name'] in want: print(f"{e['name']:14s} {r['size']} tris {r['tris']} {r['bytes'] // 1024}K  公開 {e['dims']}")
    if i >= nearth: continue
    o = {'size': r['size'], 'tris': r['tris'], 'bytes': r['bytes'], 'gen': True, 'dims': e['dims'], 'source': 'https://en.wikipedia.org/wiki/' + e['ref'].replace(' ', '_')}
    if e.get('match'): o['match'] = e['match']
    if e['name'] == 'tianwen1': o['site'] = 'gen/zhurong.glb'      # 著陸點放祝融號,不是軌道器
    if e['omit']: o['omit'] = list(e['omit'])
    if i < nprobe: o.update(tags=e['ids'], target=e['target'], axis=list(e['axis'])); probes['gen/' + e['name'] + '.glb'] = o
    else: o.update(norad=[str(x) for x in e['ids']], pose=[e['mode'] or 'lvlh', list(e['axis']), list(e['fwd'])]); earth['gen/' + e['name'] + '.glb'] = o
def merge(f, new):
    p = os.path.join(ROOT, 'data', f); d = json.load(open(p, encoding='utf-8')); d['models'] = {k: v for k, v in d['models'].items() if not v.get('gen')}; d['models'].update(new)
    json.dump(d, open(p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
merge('models.json', probes); merge('earth_models.json', earth)
keep = {e['name'] + '.glb' for e in parts.REG}
for f in glob.glob(os.path.join(kit.OUT, '*.glb')):
    if os.path.basename(f) not in keep: os.remove(f)
print(len(probes), 'probes', len(earth), 'earth', total // 1024, 'KB')
