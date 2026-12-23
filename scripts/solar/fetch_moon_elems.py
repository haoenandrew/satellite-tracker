#!/usr/bin/env python3
"""向 JPL Horizons 取得主要天然衛星(相對母行星中心、黃道 J2000)的瞬時軌道要素,每 10 天一組 → data/moon_elems.json。
前端用「最接近的一組要素 + 該組的平均運動量」做克卜勒推進(誤差最多幾度,視覺用);木衛一~四改用 astronomy-engine 的 JupiterMoons,不在此檔。
來源:https://ssd.jpl.nasa.gov/api/horizons.api(免費、免金鑰)。用法:python scripts/solar/fetch_moon_elems.py"""
import json, os, re, time, datetime, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DEST = os.path.join(ROOT, 'data', 'moon_elems.json')
API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
MOONS = {'Mimas': ('601', '699'), 'Tethys': ('603', '699'), 'Dione': ('604', '699'), 'Iapetus': ('608', '699'), 'Miranda': ('705', '799'), 'Ariel': ('701', '799'), 'Umbriel': ('702', '799'), 'Oberon': ('704', '799'),
         'Titan': ('606', '699'), 'Enceladus': ('602', '699'), 'Rhea': ('605', '699'), 'Titania': ('703', '799'),
         'Triton': ('801', '899'), 'Charon': ('901', '999'), 'Phobos': ('401', '499'), 'Deimos': ('402', '499')}
STEP = 10


def get(cmd, center, start, stop):
    q = {'format': 'json', 'COMMAND': f"'{cmd}'", 'OBJ_DATA': "'NO'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'ELEMENTS'", 'CENTER': f"'500@{center}'",
         'START_TIME': f"'{start}'", 'STOP_TIME': f"'{stop}'", 'STEP_SIZE': f"'{STEP} d'", 'OUT_UNITS': "'KM-S'", 'REF_PLANE': "'ECLIPTIC'", 'REF_SYSTEM': "'J2000'", 'TLIST_TYPE': "'JD'"}
    req = urllib.request.Request(API + '?' + urllib.parse.urlencode(q), headers={'User-Agent': 'satellite-tracker-prefetch'})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode('utf-8'))['result']


def parse(txt):
    body = txt[txt.index('$$SOE') + 5:txt.index('$$EOE')]
    rows = []
    for blk in re.split(r'\n(?=\d{7}\.\d+ = A\.D\.)', body.strip()):
        f = {k: float(v) for k, v in re.findall(r'\b(EC|IN|OM|W|N|MA|A)\s*=\s*([-+0-9.Ee]+)', blk)}
        rows.append([round(f['A']), round(f['EC'], 6), round(f['IN'], 4), round(f['OM'], 4), round(f['W'], 4), round(f['MA'], 4), round(f['N'] * 86400, 8)])
    return rows


def main():
    today = datetime.date.today()
    start = (today.replace(year=today.year - 3)).isoformat()
    stop = (today.replace(year=today.year + 4)).isoformat()
    out = {}
    for name, (cmd, ctr) in MOONS.items():
        txt = get(cmd, ctr, start, stop)
        first = float(re.search(r'\n(\d{7}\.\d+) = A\.D\.', txt).group(1))
        rows = parse(txt)
        out[name] = {'j0': first, 'dt': STEP, 'rows': rows}
        print('OK', name, len(rows))
        time.sleep(1.0)
    json.dump({'version': 1, 'source': 'JPL Horizons (osculating elements, ecliptic J2000, parent-centred)', 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
               'cols': ['a_km', 'e', 'i_deg', 'om_deg', 'w_deg', 'ma_deg', 'n_deg_per_day'], 'moons': out}, open(DEST, 'w', encoding='utf-8'), separators=(',', ':'))
    print('寫入', DEST, os.path.getsize(DEST), 'bytes')


if __name__ == '__main__':
    main()
