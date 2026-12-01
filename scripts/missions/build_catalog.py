#!/usr/bin/env python3
"""把「所有人造太空物件」整理成一個檔案:data/catalog/objects_all.json.gz

來源:GCAT 的 satcat(美國太空軍目錄)+ auxcat(目錄之外的物件)+ deepcat(深空物件)。
輸出是「欄位陣列 + 資料列」的緊湊格式,gzip 後約數 MB。

用法:python scripts/missions/build_catalog.py [GCAT 原始檔暫存資料夾]
(第一次執行要下載約 27 MB,GCAT 伺服器很慢,可能要 5–10 分鐘。)
"""
import gzip
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gcat  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'data', 'raw', 'gcat')
OUT = os.path.join(ROOT, 'data', 'catalog', 'objects_all.json.gz')

COLS = ['jcat', 'norad', 'name', 'plname', 'launch', 'type', 'status', 'end', 'primary', 'dest', 'orbit', 'owner', 'state', 'mass', 'perigee', 'apogee', 'inc', 'src']
# type:GCAT 的物件類型碼第一個字母 P=酬載 R=火箭 C=組件 D=碎片 Z=其他


def row(x, src):
    launch, _ = gcat.iso_date(x['LDate'])
    end, _ = gcat.iso_date(x['DDate'])
    mass = gcat.num(x['TotMass'] or x['Mass'])
    return [
        x['JCAT'], (x['Satcat'] if x['Satcat'].isdigit() else ''), x['Name'], x['PLName'] if x['PLName'] != '-' else '', launch,
        x['Type'][:1], x['Status'], end, x['Primary'], x['Dest'] if x['Dest'] != '-' else '', x['OpOrbit'] if x['OpOrbit'] != '-' else '',
        x['Owner'] if x['Owner'] != '-' else '', x['State'] if x['State'] != '-' else '', mass,
        gcat.num(x['Perigee']), gcat.num(x['Apogee']), gcat.num(x['Inc']), src,
    ]


def main():
    out, seen, updated = [], set(), ''
    for name, tag in (('satcat', 'S'), ('auxcat', 'A'), ('deepcat', 'D')):
        path = gcat.fetch(name, CACHE)
        rows, upd = gcat.load_tsv(path)
        updated = updated or upd
        n0 = len(out)
        for x in rows:
            k = x['JCAT']
            if k in seen:
                continue
            seen.add(k)
            out.append(row(x, tag))
        print(name, len(rows), 'rows ->', len(out) - n0, 'new')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    doc = {
        'generated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'gcat_updated': updated,
        'source': 'GCAT — Jonathan C. McDowell, https://planet4589.org/space/gcat/ (CC BY 4.0)',
        'note': 'launch/end are ISO dates with GCAT precision (year, month or day); mass in kg; perigee/apogee in km (deepcat values may be negative = heliocentric/escape); src: S=satcat A=auxcat D=deepcat',
        'cols': COLS, 'count': len(out), 'rows': out,
    }
    with gzip.open(OUT, 'wt', encoding='utf-8', compresslevel=9) as f:
        json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', OUT, os.path.getsize(OUT), 'bytes,', len(out), 'objects')


if __name__ == '__main__':
    main()
