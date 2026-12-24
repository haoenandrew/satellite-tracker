#!/usr/bin/env python3
"""NASA Exoplanet Archive (TAP, pscomppars) → data/exo.json(緊湊陣列格式)。
瀏覽器無法直連(無 CORS),所以由 GitHub Actions 預先抓成靜態檔。資料請標示致謝:NASA Exoplanet Archive。"""
import csv, io, json, os, sys, urllib.parse, urllib.request, datetime

COLS = ['pl_name', 'hostname', 'disc_year', 'discoverymethod', 'sy_pnum', 'ra', 'dec', 'sy_dist', 'sy_vmag',
        'pl_orbper', 'pl_orbsmax', 'pl_orbeccen', 'pl_rade', 'pl_bmasse', 'pl_eqt', 'pl_insol',
        'st_teff', 'st_rad', 'st_mass', 'st_lum', 'st_spectype', 'disc_facility']
EXTRA = ['pl_rade_reflink', 'pl_bmasse_reflink', 'pl_bmassprov', 'cb_flag']      # 只用來算最後一欄 est:1 = 半徑是由質量推算的(沒有量過)、2 = 質量是由半徑推算的、4 = 質量只知道下限(M sin i)、8 = 繞著兩顆恆星
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'exo.json')
DEC = {'ra': 3, 'dec': 3, 'sy_dist': 3, 'sy_vmag': 2, 'pl_orbper': 5, 'pl_orbsmax': 5, 'pl_orbeccen': 3, 'pl_rade': 3, 'pl_bmasse': 3,
       'pl_eqt': 0, 'pl_insol': 3, 'st_teff': 0, 'st_rad': 3, 'st_mass': 3, 'st_lum': 3}


def num(v, d):
    if v == '' or v is None:
        return None
    try:
        x = float(v)
    except ValueError:
        return None
    return int(round(x)) if d == 0 else round(x, d)


def main():
    q = 'select ' + ','.join(COLS + EXTRA) + ' from pscomppars'
    url = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync?' + urllib.parse.urlencode({'query': q, 'format': 'csv'})
    req = urllib.request.Request(url, headers={'User-Agent': 'satellite-tracker-prefetch'})
    raw = urllib.request.urlopen(req, timeout=120).read().decode('utf-8')
    rows = list(csv.DictReader(io.StringIO(raw)))
    if len(rows) < 3000:
        sys.exit('too few rows: %d' % len(rows))
    out = []
    for r in rows:
        rec = []
        for c in COLS:
            v = r[c]
            if c in DEC:
                rec.append(num(v, DEC[c]))
            elif c == 'disc_year' or c == 'sy_pnum':
                rec.append(num(v, 0))
            else:
                rec.append(v or None)
        calc = lambda c: 'CALCULATED_VALUE' in (r[c] or '')
        rec.append((1 if calc('pl_rade_reflink') else 0) | (2 if calc('pl_bmasse_reflink') else 0) | (4 if 'sin' in (r['pl_bmassprov'] or '').lower() else 0) | (8 if r['cb_flag'] == '1' else 0))
        out.append(rec)
    out.sort(key=lambda x: (x[1] or '', x[0]))
    json.dump({'version': 1, 'source': 'NASA Exoplanet Archive (pscomppars)', 'generated': datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'),
               'cols': COLS + ['est'], 'rows': out}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'planets,', round(os.path.getsize(OUT) / 1024), 'KB')


if __name__ == '__main__':
    main()
