#!/usr/bin/env python3
"""地球模式用的衛星 3D 模型:從 NASA 3D Resources 下載 → assets/models/earth/,檢查方式同 fetch_models.py。
清單:檔名 → (NASA 資料夾/檔名, 對應衛星的 NORAD 編號)。只收「就是這顆衛星」的模型,同型但不同顆的不硬套
(例如 Landsat 9 不用 Landsat 8 的模型)。授權:NASA 3D Resources 標示 "free and without copyright"。
用法:python scripts/solar/fetch_earth_models.py
"""
import json
import os
import struct
import sys
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetch_models import RAW, inspect  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'assets', 'models', 'earth')
MODELS = {
    'iss.glb': ('International Space Station (ISS) (B)/International Space Station (ISS) (B).glb', ['25544']),
    'hubble.glb': ('Hubble Space Telescope (A)/Hubble Space Telescope (A).glb', ['20580']),
    'terra.glb': ('Terra/Terra.glb', ['25994']),
    'aqua.glb': ('Aqua (A)/Aqua (A).glb', ['27424']),
    'aura.glb': ('Aura (A)/Aura (A).glb', ['28376']),
    'landsat7.glb': ('Landsat 7/Landsat 7.glb', ['25682']),
    'landsat8.glb': ('Landsat 8/Landsat 8.glb', ['39084']),
    'suominpp.glb': ('Suomi National Polar-orbiting Partnership (Suomi NPP)/Suomi National Polar-orbiting Partnership (Suomi NPP).glb', ['37849']),
    'calipso.glb': ('Cloud-Aerosol Lidar and Infrared Pathfinder Satellite (CALIPSO)/Cloud-Aerosol Lidar and Infrared Pathfinder Satellite (CALIPSO).glb', ['29108']),
    'cloudsat.glb': ('CloudSat (A)/CloudSat (A).glb', ['29107']),
    'icesat2.glb': ('Ice, Clouds, and Land Elevation Satellite-2 (ICESat-2) (A)/Ice, Clouds, and Land Elevation Satellite-2 (ICESat-2) (A).glb', ['43613']),
    'gpm.glb': ('Global Precipitation Measurement/Global Precipitation Measurement.glb', ['39574']),
    'oco2.glb': ('Orbiting Carbon Observatory (OCO) 2/Orbiting Carbon Observatory (OCO) 2.glb', ['40059']),
    'sentinel6.glb': ('Jason Continuity of Service (Sentinel-6)/Jason Continuity of Service (Sentinel-6).glb', ['46984']),
    'jason2.glb': ('Ocean Surface Topography Mission (OSTM Jason-2)/Ocean Surface Topography Mission (OSTM Jason-2).glb', ['33105']),
    'jason1.glb': ('Jason 1/Jason 1.glb', ['26997']),
    'topex.glb': ('TOPEX-Poseidon/TOPEX-Poseidon.glb', ['22076']),
    'swift.glb': ('Swift/Swift.glb', ['28485']),
    'fermi.glb': ('Fermi Gamma-ray Large Area Space Telescope/Fermi Gamma-ray Large Area Space Telescope.glb', ['33053']),
    'chandra.glb': ('Chandra X-ray Observatory/Chandra X-ray Observatory.glb', ['25867']),
    'tess.glb': ('Transiting Exoplanet Survey Satellite (TESS) (B)/Transiting Exoplanet Survey Satellite (TESS) (B).glb', ['43435']),
    'sdo.glb': ('Solar Dynamics Observatory/Solar Dynamics Observatory.glb', ['36395']),
    'ibex.glb': ('Interstellar Boundary Explorer (IBEX)/Interstellar Boundary Explorer (IBEX).glb', ['33401']),
    'mms.glb': ('Magnetospheric Multiscale (MMS) (A)/Magnetospheric Multiscale (MMS) (A).glb', ['40482', '40483', '40484', '40485']),
    'themis.glb': ('Time History of Events and Macroscale Interactions During Substorms (THEMIS)/Time History of Events and Macroscale Interactions During Substorms (THEMIS).glb', ['30580', '30797', '30798']),
    'goes.glb': ('Geostationary Operational Environmental Satellites/Geostationary Operational Environmental Satellites.glb', []),
    'tdrs_a.glb': ('Tracking and Data Relay Satellites (TDRS) (A)/Tracking and Data Relay Satellites (TDRS) (A).glb', []),
    'tdrs_b.glb': ('Tracking and Data Relay Satellites (TDRS) (B)/Tracking and Data Relay Satellites (TDRS) (B).glb', []),
    'tdrs_d.glb': ('Tracking and Data Relay Satellites (TDRS) (D)/Tracking and Data Relay Satellites (TDRS) (D).glb', []),
    'tdrs_e.glb': ('Tracking and Data Relay Satellites (TRDS) (E)/Tracking and Data Relay Satellites (TRDS) (E).glb', []),
    'poes.glb': ('Polar Operational Environmental Satellite (POES)/Polar Operational Environmental Satellite (POES).glb', []),
    'quikscat.glb': ('Quick Scatterometer (QuikSCAT)/Quick Scatterometer (QuikSCAT).glb', ['25789']),
    'eo1.glb': ('Earth Observing-1 (EO-1)/Earth Observing-1 (EO-1).glb', ['26619']),
    'hinode.glb': ('Hinode (Solar-B)/Hinode (Solar-B).glb', ['29479']),
    'cygnss.glb': ('Cyclone Global Navigation Satellite System (CYGNSS)/Cyclone Global Navigation Satellite System (CYGNSS).glb', ['41884', '41885', '41886', '41887', '41888', '41889', '41890', '41891']),
    'aquarius.glb': ('Aquarius (A)/Aquarius (A).glb', ['37673']),
    'icon.glb': ('Ionospheric Connection Explorer (ICON)/Ionospheric Connection Explorer (ICON).glb', ['44628']),
    'radarsat1.glb': ('Radar Satellite-1 (RADARSAT-1)/Radar Satellite-1 (RADARSAT-1).glb', ['23710']),
    'sacc.glb': ('Satellite for Scientific Applications (SAC-C)/Satellite for Scientific Applications (SAC-C).glb', ['26620']),
    'swas.glb': ('Submillimeter Wave Astronomy Satellite (SWAS)/Submillimeter Wave Astronomy Satellite (SWAS).glb', ['25560']),
    'acrimsat.glb': ('Active Cavity Irradiance Monitor Satellite (AcrimSAT) (B)/Active Cavity Irradiance Monitor Satellite (AcrimSAT) (B).glb', ['26033']),
    'geotail.glb': ('GeoTailSAT/GeoTailSAT.glb', ['22049']),
    'aim.glb': ('Aeronomy of Ice in the Mesosphere/Aeronomy of Ice in the Mesosphere.glb', ['31304']),
}


def main():
    os.makedirs(OUT, exist_ok=True)
    info, bad = {}, []
    only = set(sys.argv[1:])
    old = os.path.join(ROOT, 'data', 'earth_models.json')
    if only and os.path.exists(old):
        info = json.load(open(old, encoding='utf-8'))['models']
    for fn, (src, ids) in MODELS.items():
        if only and fn not in only:
            continue
        p = os.path.join(OUT, fn)
        try:
            with urllib.request.urlopen(urllib.request.Request(RAW + urllib.parse.quote(src), headers={'User-Agent': 'satellite-tracker-models/1.0'}), timeout=120) as r:
                data = r.read()
            meta = inspect(data)
            if fn == 'iss.glb':   # 原檔根節點下有 7 個飄在模型上方 41 單位的雜物(bendedtru*、pCylinder*),不是 ISS 的零件 → 移除
                cl = struct.unpack('<I', data[12:16])[0]; g = json.loads(data[20:20 + cl]); rest = data[20 + cl:]
                root = next(i for i, n in enumerate(g['nodes']) if n.get('name') == 'isscombine')
                g['nodes'][root]['children'] = [c for c in g['nodes'][root]['children'] if not g['nodes'][c].get('name', '').startswith(('bendedtru', 'pCylinder'))]
                js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
                data = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<I4s', len(js), b'JSON') + js + rest
            open(p, 'wb').write(data)
            meta.update({'file': fn, 'bytes': len(data), 'norad': ids,
                         'source': 'https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/' + urllib.parse.quote(src.split('/')[0])})
            info[fn] = meta
            print('ok ', fn, len(data) // 1024, 'KB size', meta['size'], 'tris', meta['tris'])
        except Exception as e:  # noqa: BLE001
            bad.append((fn, str(e))); print('BAD', fn, e)
            if os.path.exists(p):
                os.remove(p)
    json.dump({'license': 'NASA 3D Resources — "free and without copyright"; NASA media usage guidelines apply', 'models': info},
              open(old, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(info), 'ok,', len(bad), 'rejected; total', sum(v['bytes'] for v in info.values()) // 1024, 'KB')


if __name__ == '__main__':
    main()
