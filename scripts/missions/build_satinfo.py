#!/usr/bin/env python3
"""把「目前還在軌道上的酬載」的背景資料整理成 data/satinfo.json,衛星面板的「任務說明」用。

欄位(依 NORAD 編號查):
  pg 計畫/星座(例如 'Starlink 2MO S1')  cat 用途類別(COM 通訊、IMG 成像、NAV 導航…)  dis 學科  cm GCAT 的一句話說明
  mf 製造商  bus 衛星平台  m 質量(kg)  dm 乾重(kg)  l/d/s 長/直徑/翼展(m)
來源:GCAT(CC BY 4.0)的 satcat、auxcat、psatcat、orgs。
用法:python scripts/missions/build_satinfo.py [GCAT 原始檔暫存資料夾]
"""
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gcat  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'data', 'raw', 'gcat')
OUT = os.path.join(ROOT, 'data', 'satinfo.json')


def nz(v):
    return '' if v in ('-', '', None) else v


def main():
    orgs, _ = gcat.load_tsv(gcat.fetch('orgs', CACHE))
    org = {o['Code']: (nz(o['EName']) or nz(o['Name'])) for o in orgs}
    psat, upd = gcat.load_tsv(gcat.fetch('psatcat', CACHE))
    pj = {x['JCAT']: x for x in psat}
    info = {}
    for nm in ('satcat', 'auxcat'):
        rows, _u = gcat.load_tsv(gcat.fetch(nm, CACHE))
        for x in rows:
            if not x['Type'].startswith('P') or not x['Satcat'].isdigit():
                continue
            if x['Status'] not in ('O', 'OX', 'DK', 'ATT', 'AO', 'DSO', 'DSA', 'GRP'):   # 還在太空的
                continue
            p = pj.get(x['JCAT'], {})
            rec = {
                'pg': nz(p.get('Program')), 'cat': nz(p.get('Category')), 'dis': nz(p.get('Discipline')), 'cm': nz(p.get('Comment')),
                'mf': org.get(x['Manufacturer'], '') if nz(x['Manufacturer']) else '', 'bus': nz(x['Bus']),
                'm': gcat.num(x['TotMass'] or x['Mass']), 'dm': gcat.num(x['DryMass']),
                'l': gcat.num(x['Length']), 'd': gcat.num(x['Diameter']), 's': gcat.num(x['Span']),
            }
            rec = {k: v for k, v in rec.items() if v not in ('', None, 0, 0.0)}
            if rec:
                info[x['Satcat']] = rec
    doc = {'generated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'gcat_updated': upd,
           'source': 'GCAT — Jonathan C. McDowell, https://planet4589.org/space/gcat/ (CC BY 4.0)', 'count': len(info), 'info': info}
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', OUT, os.path.getsize(OUT), 'bytes,', len(info), 'satellites')


if __name__ == '__main__':
    main()
