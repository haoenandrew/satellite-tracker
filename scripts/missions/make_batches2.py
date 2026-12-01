#!/usr/bin/env python3
"""第二輪查證的任務選取與分批 → data/missions/research2/in/batch-XX.json

選取條件(任一):狀態是 active 或 unknown、信心 low、沒有可驗證來源網址、Horizons 編號有衝突或只有寬鬆比對。
每批 6 筆(小批,讓代理有餘裕逐筆讀網頁)。
用法:python scripts/missions/make_batches2.py [每批筆數,預設 6]
"""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
PER = int(sys.argv[1]) if len(sys.argv) > 1 else 6
M = json.load(open(os.path.join(ROOT, 'data', 'missions.json'), encoding='utf-8'))['missions']
rep = open(os.path.join(ROOT, 'docs', 'missions-report.md'), encoding='utf-8').read()
flag = {m['launch_tag'] for m in M if f"`{m['launch_tag']}`" in rep and ('Horizons' in rep or True) and any(
    (f"`{m['launch_tag']}`" in line) and ('Horizons' in line or 'NAIF' in line) for line in rep.splitlines())}
sel = []
for m in M:
    why = []
    if m['status'] == 'active':
        why.append('status=active (must confirm still operating as of 2026-12-02)')
    if m['status'] == 'unknown':
        why.append('status unknown')
    if m['confidence'] == 'low':
        why.append('low confidence: ' + (m['notes'] or '')[:200])
    if m['launch_tag'] in flag:
        why.append('NAIF id conflict / loose match')
    if why:
        if not m['verified']:
            why.append('no verifiable source URL yet')
        sel.append({
            'launch_tag': m['launch_tag'], 'name': m['name'], 'name_zh_current': m['name_zh'], 'launch': m['launch'], 'agency': m['agency'],
            'current': {'status': m['status'], 'end_date': m['end_date'], 'end_reason': m['end_reason'], 'naif_id': m['naif_id'], 'kinds': m['kinds'],
                        'targets': m['targets'], 'summary_en': m['summary_en']},
            'known_links': m['links'], 'why_selected': why, 'previous_notes': (m['notes'] or '')[:300],
        })
out = os.path.join(ROOT, 'data', 'missions', 'research2', 'in')
os.makedirs(out, exist_ok=True)
os.makedirs(os.path.join(ROOT, 'data', 'missions', 'research2', 'out'), exist_ok=True)
n = (len(sel) + PER - 1) // PER
for i in range(n):
    with open(os.path.join(out, 'batch-%02d.json' % (i + 1)), 'w', encoding='utf-8') as f:
        json.dump(sel[i * PER:(i + 1) * PER], f, ensure_ascii=False, indent=1)
print(len(sel), 'missions ->', n, 'batches of up to', PER)
