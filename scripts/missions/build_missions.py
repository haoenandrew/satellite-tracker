#!/usr/bin/env python3
"""階段 1:從 GCAT 的深空目錄整理出「任務清單」草稿 → data/missions/stage1.json

一次發射(Launch_Tag)裡進入深空的酬載 = 一個「任務」;同一次發射的軌道器、著陸器、探測車、子衛星是它的「組件」。
這一步只整理 GCAT 有的事實(不做網路查詢、不下判斷);後面的步驟再補 Horizons 編號、維基百科、任務狀態。

用法:python scripts/missions/build_missions.py [GCAT 原始檔暫存資料夾]
"""
import json
import os
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gcat  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'data', 'raw', 'gcat')
OUT = os.path.join(ROOT, 'data', 'missions', 'stage1.json')

# GCAT 的天體名稱 → 中英文(未列出的保留原文)
BODY = {
    'Luna': ('月球', 'Moon'), 'Mars': ('火星', 'Mars'), 'Venus': ('金星', 'Venus'), 'Mercury': ('水星', 'Mercury'), 'Jupiter': ('木星', 'Jupiter'),
    'Saturn': ('土星', 'Saturn'), 'Uranus': ('天王星', 'Uranus'), 'Neptune': ('海王星', 'Neptune'), 'Titan': ('土衛六', 'Titan'), 'Enceladus': ('土衛二', 'Enceladus'),
    'Europa': ('木衛二', 'Europa'), 'Io': ('木衛一', 'Io'), 'Callisto': ('木衛四', 'Callisto'), 'Ganymede': ('木衛三', 'Ganymede'), 'Phobos': ('火衛一', 'Phobos'),
    'Deimos': ('火衛二', 'Deimos'), 'Sun': ('太陽', 'Sun'), 'Earth': ('地球', 'Earth'), 'SEL1': ('日地 L1 點', 'Sun–Earth L1'), 'SEL2': ('日地 L2 點', 'Sun–Earth L2'),
    'Ryugu': ('龍宮', 'Ryugu'), 'Itokawa': ('糸川', 'Itokawa'), 'Bennu': ('貝努', 'Bennu'), 'Eros': ('愛神星', 'Eros'), '67P/': ('67P 彗星', '67P/Churyumov–Gerasimenko'),
    'HCO': ('繞太陽軌道', 'Heliocentric orbit'), 'Pluto': ('冥王星', 'Pluto'), 'Ceres': ('穀神星', 'Ceres'), 'Vesta': ('灶神星', 'Vesta'),
}


BODY.update({'EML2': ('地月 L2 點', 'Earth–Moon L2'), 'EML1': ('地月 L1 點', 'Earth–Moon L1'), 'SSE': ('逃出太陽系', 'Solar-system escape'), 'Phoebe': ('土衛九', 'Phoebe'),
             'Tethys': ('土衛三', 'Tethys'), 'Hyperion': ('土衛七', 'Hyperion'), 'Dione': ('土衛四', 'Dione'), 'Rhea': ('土衛五', 'Rhea'), 'Iapetus': ('土衛八', 'Iapetus'),
             'Arrokoth': ('阿羅科斯', 'Arrokoth')})
# 地球上的降落 / 回收地點(任務最後回到地球),不算「造訪的天體」
EARTH_PLACES = {'POR', 'IOR', 'Pacific', 'Atlantic', 'Zhongguo', 'Kazakhstan', 'Australia', 'W Atlantic', 'E Pacific', 'N Pacific', 'S Pacific', 'G of Guinea', 'KRZ?', 'LOST'}


def norm_body(b):
    b = re.sub(r'^Sun.{1,3}Earth L([12])$', r'SEL', b)        # GCAT 檔案裡的「Sun–Earth」破字
    return b


def main():
    deep, upd = gcat.load_tsv(gcat.fetch('deepcat', CACHE))
    hco, _ = gcat.load_tsv(gcat.fetch('hcocat', CACHE))
    lpr, _ = gcat.load_tsv(gcat.fetch('lprcat', CACHE))
    lan, _ = gcat.load_tsv(gcat.fetch('landercat', CACHE))
    orgs, _ = gcat.load_tsv(gcat.fetch('orgs', CACHE))
    org = {o['Code']: {'name': o['Name'], 'ename': o['EName'], 'state': o['StateCode']} for o in orgs}

    pay = [x for x in deep if x['Type'].startswith('P')]
    by_jcat = {x['JCAT']: x for x in pay}
    phases = defaultdict(list)           # JCAT → 各階段(hcocat、lprcat)
    for src, rows in (('deep', deep), ('hco', hco), ('lpr', lpr)):
        for x in rows:
            if x['JCAT'] in by_jcat:
                s, _u = gcat.iso_date(x['SDate'])
                e, _u2 = gcat.iso_date(x['DDate'])
                phases[x['JCAT']].append({'cat': src, 'primary': x['Primary'], 'status': x['Status'], 'dest': x['Dest'] if x['Dest'] != '-' else '', 'start': s, 'end': e})
    landings = defaultdict(list)
    for x in lan:
        if x['JCAT'] in by_jcat:
            landings[x['JCAT']].append({'world': x['World'], 'lon': gcat.num(x['Lon']), 'lat': gcat.num(x['Lat']), 'ltype': x['LType'], 'status': x['Status'],
                                        'date': gcat.iso_date(x['LandDate'])[0], 'site': x['LSite'] if x['LSite'] != '-' else '', 'comment': x['Comment'] if x['Comment'] != '-' else ''})

    # 酬載在 satcat / auxcat 裡通常有比較完整的擁有者資料(深空目錄裡常是 '-')
    meta = {}
    for nm in ('satcat', 'auxcat'):
        rows, _u = gcat.load_tsv(gcat.fetch(nm, CACHE))
        for x in rows:
            if x['Satcat'].isdigit():
                meta.setdefault(x['Satcat'], x)

    groups = defaultdict(list)
    for x in pay:
        tag = x['Launch_Tag'] if x['Launch_Tag'] not in ('', '-') else x['Piece']
        groups[tag].append(x)

    missions = []
    for tag, comps in groups.items():
        comps.sort(key=lambda c: -(gcat.num(c['TotMass']) or 0))
        main = comps[0]
        launch, _ = gcat.iso_date(main['LDate'])
        mm = meta.get(main['Satcat'], {}) if main['Satcat'].isdigit() else {}
        oc = main['Owner'] if main['Owner'] != '-' else mm.get('Owner', '-')
        st = main['State'] if main['State'] != '-' else mm.get('State', '-')
        manu = main['Manufacturer'] if main['Manufacturer'] != '-' else mm.get('Manufacturer', '-')
        owner = org.get(oc, {})
        bodies = []
        seen = set()
        for c in comps:
            for p in phases.get(c['JCAT'], []):
                pb = norm_body(p['primary'])
                if pb not in ('Earth', 'Sun') and pb not in EARTH_PLACES and pb not in seen:
                    seen.add(pb); bodies.append(pb)
            for p in phases.get(c['JCAT'], []):
                pd = norm_body(p['dest'])
                if pd and pd not in ('HCO', 'Earth', '-', 'LOST') and pd not in EARTH_PLACES and pd not in seen and not re.match(r'^[A-Z]\d{5}$', pd) and not re.match(r'^[\d.]+[NSEW]', pd):
                    seen.add(pd); bodies.append(pd)
            for l in landings.get(c['JCAT'], []):
                if l['world'] not in seen:
                    seen.add(l['world']); bodies.append(l['world'])
        comp_out = []
        for c in comps:
            comp_out.append({'jcat': c['JCAT'], 'norad': c['Satcat'] if c['Satcat'].isdigit() else '', 'name': c['Name'], 'plname': c['PLName'] if c['PLName'] != '-' else '',
                             'type': c['Type'], 'mass_kg': gcat.num(c['TotMass'] or c['Mass']), 'last_status': c['Status'], 'last_date': gcat.iso_date(c['DDate'])[0],
                             'phases': phases.get(c['JCAT'], []), 'landings': landings.get(c['JCAT'], [])})
        missions.append({
            'launch_tag': tag, 'name': main['Name'], 'plname': main['PLName'] if main['PLName'] != '-' else '', 'launch': launch,
            'owner_code': oc, 'owner': owner.get('ename') or owner.get('name') or oc, 'state': st, 'manufacturer': manu if manu != '-' else '',
            'bodies': [{'gcat': b, 'zh': BODY.get(b, (b, b))[0], 'en': BODY.get(b, (b, b))[1]} for b in bodies],
            'components': comp_out,
        })
    missions.sort(key=lambda m: (m['launch'], m['launch_tag']))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    doc = {'generated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'gcat_updated': upd, 'source': 'GCAT — Jonathan C. McDowell, https://planet4589.org/space/gcat/ (CC BY 4.0)',
           'count': len(missions), 'missions': missions}
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    print('wrote', OUT, len(missions), 'missions,', sum(len(m['components']) for m in missions), 'components')


if __name__ == '__main__':
    main()
