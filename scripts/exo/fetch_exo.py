#!/usr/bin/env python3
"""NASA Exoplanet Archive (TAP, pscomppars) → data/exo.json(緊湊陣列格式)。
瀏覽器無法直連(無 CORS),所以由 GitHub Actions 預先抓成靜態檔。資料請標示致謝:NASA Exoplanet Archive。"""
import csv, io, json, os, sys, urllib.parse, urllib.request, datetime

COLS = ['pl_name', 'hostname', 'disc_year', 'discoverymethod', 'sy_pnum', 'ra', 'dec', 'sy_dist', 'sy_vmag',
        'pl_orbper', 'pl_orbsmax', 'pl_orbeccen', 'pl_rade', 'pl_bmasse', 'pl_eqt', 'pl_insol',
        'st_teff', 'st_rad', 'st_mass', 'st_lum', 'st_spectype', 'disc_facility']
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
    q = 'select ' + ','.join(COLS) + ' from pscomppars'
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
        out.append(rec)
    out.sort(key=lambda x: (x[1] or '', x[0]))
    json.dump({'version': 1, 'source': 'NASA Exoplanet Archive (pscomppars)', 'generated': datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'),
               'cols': COLS, 'rows': out}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'planets,', round(os.path.getsize(OUT) / 1024), 'KB')


if __name__ == '__main__':
    main()
