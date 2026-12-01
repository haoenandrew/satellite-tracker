#!/usr/bin/env python3
"""把 stage2.json 的任務分成幾批,每批一個 JSON 檔,交給網路研究(人工或 AI 代理)逐筆查證。

輸出:data/missions/research/in/batch-XX.json
每筆含 GCAT 事實、自動查到的維基條目與 Horizons 編號(如果有),讓查證的人不用從零開始。
用法:python scripts/missions/make_batches.py [批數,預設 12]
"""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
N = int(sys.argv[1]) if len(sys.argv) > 1 else 12
doc = json.load(open(os.path.join(ROOT, 'data', 'missions', 'stage2.json'), encoding='utf-8'))
out_dir = os.path.join(ROOT, 'data', 'missions', 'research', 'in')
os.makedirs(out_dir, exist_ok=True)

items = []
for m in doc['missions']:
    comps = []
    for c in m['components']:
        comps.append({'name': c['name'], 'jcat': c['jcat'], 'gcat_type': c['type'], 'gcat_last_status': c['last_status'], 'gcat_last_date': c['last_date'],
                      'horizons': (c.get('horizons') or {}).get('spkid'), 'landings': [(l['world'], l['ltype'], l['status'], l['site']) for l in c.get('landings', [])][:3]})
    w = m.get('wiki') or {}
    items.append({
        'launch_tag': m['launch_tag'], 'name': m['name'], 'gcat_program_name': m['plname'], 'launch': m['launch'], 'owner': m['owner'], 'state': m['state'],
        'bodies_from_gcat': [b['en'] for b in m['bodies']], 'components': comps,
        'wikipedia_auto': {'title': w.get('title'), 'url': w.get('url'), 'infobox': w.get('infobox')} if w else None,
    })
# 輪流分配,讓每批都有新舊任務混合
batches = [[] for _ in range(N)]
for i, it in enumerate(items):
    batches[i % N].append(it)
for i, b in enumerate(batches, 1):
    with open(os.path.join(out_dir, 'batch-%02d.json' % i), 'w', encoding='utf-8') as f:
        json.dump(b, f, ensure_ascii=False, indent=1)
    print('batch-%02d' % i, len(b), 'missions')
