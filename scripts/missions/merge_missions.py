#!/usr/bin/env python3
"""最後一步:把 GCAT 事實(stage2.json)和逐筆上網查證的結果(research/out/batch-*.json)合併成 data/missions.json,
並做交叉檢查,輸出報告 docs/missions-report.md(列出衝突、低信心、缺漏的任務,方便人工複查)。

用法:python scripts/missions/merge_missions.py
"""
import glob
import json
import os
import re
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
from datetime import datetime, timezone

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
S2 = os.path.join(ROOT, 'data', 'missions', 'stage2.json')
RES = os.path.join(ROOT, 'data', 'missions', 'research', 'out', 'batch-*.json')
OUT = os.path.join(ROOT, 'data', 'missions.json')
REPORT = os.path.join(ROOT, 'docs', 'missions-report.md')

KINDS = {'flyby', 'orbiter', 'lander', 'rover', 'sample-return', 'impactor', 'observatory', 'heliophysics', 'technology', 'relay', 'atmospheric-probe', 'crewed', 'other'}
ROLES = {'impact', 'flyby', 'orbit', 'landing', 'rover', 'sample-return', 'observe', 'escape', 'heliocentric', 'failed-to-reach'}
DATE_RE = re.compile(r'^\d{4}(-\d{2}(-\d{2})?)?$')


LINKCACHE = os.path.join(ROOT, 'data', 'raw', 'linkcheck.json')
UA = {'User-Agent': 'satellite-tracker-missions/1.0 (hobby project)'}


# 同系列任務的中文名要一致(各來源譯法不同:Ranger 曾同時出現遊騎兵 / 漫遊者 / 徘徊者);鍵 = 英文名
NAME_ZH = {
    **{f'Ranger {i}': f'遊騎兵{i}號' for i in range(3, 10)}, 'Viking 2': '維京2號', 'Phobos 1': '福布斯1號', 'HEOS 2': 'HEOS 2號', 'Lunar Orbiter 3': '月球軌道器3號',
    'Pioneer 6': '先驅者6號', 'Pioneer 8': '先驅者8號', 'Pioneer Venus Orbiter': '先驅者金星1號(軌道器)', 'Pioneer Venus Multiprobe': '先驅者金星2號(多重探測器)',
    **{f'Surveyor {i}': f'測量員{i}號' for i in range(1, 8)}, 'Surveyor D-2 (Surveyor SD-2)': '測量員號動力模型 SD-2', 'Surveyor Model 3': '測量員號模型3',
    **{f'Prognoz {i}': f'預報{i}號' for i in range(1, 11)}, 'Prognoz 9 (Relikt-2)': '預報9號', 'Vela 1A': '維拉1A', 'Vela 5B': '維拉5B', 'Vela 6A/6B': '維拉6A/6B',
    'IMP-1 (Explorer 18)': 'IMP 1（探險者18號）', 'IMP-3 (Explorer 28)': 'IMP 3（探險者28號）', 'IMP 6': 'IMP 6（探險者43號）', 'IMP-7 (Explorer 47)': 'IMP 7（探險者47號）', 'IMP-8': 'IMP 8（探險者50號）',
    'Kosmos 146': '宇宙146號', 'Zond 1964A': '探測器 1964A(發射失敗)', 'Luna E-3 No. 1 (failed launch)': '月球號 E-3 1號(發射失敗)', 'Radio Astronomy Explorer 2 (Explorer 49)': '無線電天文探險者2號（探險者49號）',
    'Apollo 14 Lunar Module Antares': '阿波羅14號登月艙「心宿二號」', 'Apollo 16 Lunar Module Orion (ascent stage)': '阿波羅16號登月艙「獵戶座號」上升段', 'Apollo 17 Lunar Module Challenger (ascent stage)': '阿波羅17號登月艙「挑戰者號」上升段',
    'Nozomi': '希望號(日本火星探測器)', 'Hope (Emirates Mars Mission)': '希望號(阿聯火星任務)', 'Peregrine Mission One': '遊隼號登月艙',
}


def url_ok(u):
    """網址真的打得開才算數(代理有時會「憑印象」拼出網址,必須實際檢查)。"""
    if not isinstance(u, str) or not u.startswith('http'):
        return False
    for method in ('HEAD', 'GET'):
        try:
            req = urllib.request.Request(u, headers=UA, method=method)
            with urllib.request.urlopen(req, timeout=25) as r:
                if r.status < 400:
                    return True
        except Exception:  # noqa: BLE001
            continue
    return False


def wiki_exists(urls):
    """維基百科連結改用官方 API 批次檢查(一次最多 50 個標題);直接連網頁常被擋(403/429),會誤判成打不開。"""
    res = {}
    by_host = {}
    for u in urls:
        m = re.match(r'^https?://([a-z\-]+)\.wikipedia\.org/wiki/(.+)$', u)
        if m:
            by_host.setdefault(m.group(1), []).append((u, urllib.parse.unquote(m.group(2)).replace('_', ' ')))
    for host, items in by_host.items():
        for i in range(0, len(items), 40):
            chunk = items[i:i + 40]
            api = f'https://{host}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&titles=' + urllib.parse.quote('|'.join(t for _, t in chunk))
            try:
                with urllib.request.urlopen(urllib.request.Request(api, headers=UA), timeout=40) as r:
                    q = json.loads(r.read().decode('utf-8')).get('query', {})
            except Exception:  # noqa: BLE001
                continue
            alias = {}
            for n in q.get('normalized', []) or []:
                alias[n['from']] = n['to']
            for n in q.get('redirects', []) or []:
                alias[n['from']] = n['to']
            pages = {p['title']: ('missing' not in p) for p in (q.get('pages') or {}).values()}
            for u, title in chunk:
                t = title
                for _ in range(3):
                    t = alias.get(t, t)
                res[u] = pages.get(t, False)
    return res


def check_urls(urls):
    cache = json.load(open(LINKCACHE, encoding='utf-8')) if os.path.exists(LINKCACHE) else {}
    wiki = [u for u in set(urls) if 'wikipedia.org/wiki/' in u]
    cache.update(wiki_exists(wiki))                       # 維基百科:每次都重新用 API 檢查
    todo = [u for u in set(urls) if u not in cache and 'wikipedia.org/wiki/' not in u]
    with ThreadPoolExecutor(max_workers=6) as ex:
        for u, ok in zip(todo, ex.map(url_ok, todo)):
            cache[u] = ok
    os.makedirs(os.path.dirname(LINKCACHE), exist_ok=True)
    json.dump(cache, open(LINKCACHE, 'w', encoding='utf-8'))
    return cache


def slug(s):
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s.lower())).strip('-')


def main():
    doc = json.load(open(S2, encoding='utf-8'))
    research = {}
    for f in sorted(glob.glob(RES)):
        try:
            for r in json.load(open(f, encoding='utf-8')):
                research[r['launch_tag']] = r
        except Exception as e:  # noqa: BLE001
            print('cannot read', f, e)
    # 先把所有研究結果裡出現的網址一次檢查完
    all_urls = [u for r in research.values() for u in list((r.get('links') or {}).values()) + list(r.get('sources') or []) if isinstance(u, str)]
    ok_url = check_urls(all_urls)
    problems = []                         # (launch_tag, name, message)
    out, used = [], set()
    for m in doc['missions']:
        r = research.get(m['launch_tag'])
        w = m.get('wiki') or {}
        name = (r or {}).get('name_en') or m['name']
        mid = slug(name) + '-' + m['launch'][:4]
        while mid in used:
            mid += 'b'
        used.add(mid)
        # Horizons 自動比對只在「名稱幾乎完全一樣」時才採用;用名字第一個字的備援查詢可能配錯(例如把 Mars Global Surveyor 配成 Mars Pathfinder)
        def _nm(x):
            return re.sub(r'[^a-z0-9]', '', re.sub(r'\(spacecraft\)', '', x.lower()))
        spk_auto = next((c['horizons']['spkid'] for c in m['components'] if c.get('horizons') and _nm(c['horizons']['name']) == _nm(c['name'])), None)
        spk_loose = next((c['horizons']['spkid'] for c in m['components'] if c.get('horizons')), None)
        naif = (r or {}).get('naif_id')
        if naif is not None and not isinstance(naif, int):
            problems.append((m['launch_tag'], name, f'naif_id 不是整數: {naif!r}')); naif = None
        if spk_auto is not None and naif is not None and str(naif) != str(spk_auto):
            problems.append((m['launch_tag'], name, f'NAIF 編號不一致:研究 {naif} / Horizons 自動比對 {spk_auto}'))
        if naif is None and spk_auto is not None:
            naif = int(spk_auto)          # 研究沒填、但 Horizons 名稱完全相符
        elif naif is None and spk_loose is not None:
            problems.append((m['launch_tag'], name, f'Horizons 只有寬鬆比對到 {spk_loose},未採用,需要人工確認'))
        kinds = [k for k in ((r or {}).get('kinds') or []) if k in KINDS]
        for k in ((r or {}).get('kinds') or []):
            if k not in KINDS:
                problems.append((m['launch_tag'], name, f'未知的類型 {k!r}'))
        targets = []
        for t in (r or {}).get('targets') or []:
            if isinstance(t, dict) and t.get('body'):
                if t.get('role') not in ROLES:
                    problems.append((m['launch_tag'], name, f'未知的角色 {t.get("role")!r}({t.get("body")})'))
                targets.append({'body': t['body'], 'role': t.get('role')})
        status = (r or {}).get('status') or 'unknown'
        if status not in ('active', 'ended', 'unknown'):
            problems.append((m['launch_tag'], name, f'未知的狀態 {status!r}')); status = 'unknown'
        end = (r or {}).get('end_date')
        if end and not DATE_RE.match(str(end)):
            problems.append((m['launch_tag'], name, f'結束日期格式不對: {end!r}')); end = None
        # 交叉檢查:GCAT 說已降落 / 撞擊 / 重返大氣,但研究說還在運作
        last = [c['last_status'] for c in m['components']]
        if status == 'active' and any(s in ('L', 'I', 'R', 'D', 'LC') for s in last[:1]):
            problems.append((m['launch_tag'], name, f'狀態衝突:研究說運作中,但 GCAT 主組件狀態為 {last[0]}'))
        if end and end < m['launch'][:len(end)]:
            problems.append((m['launch_tag'], name, f'結束日期 {end} 早於發射日期 {m["launch"]}'))
        conf = (r or {}).get('confidence') or ('low' if not r else 'medium')
        if r and not [u for u in ((r or {}).get('sources') or []) if ok_url.get(u)] and conf == 'high':
            conf = 'medium'                # 沒有可驗證的來源網址 → 信心最高只到「中」
            problems.append((m['launch_tag'], name, '沒有可驗證的來源網址,信心降為 medium'))
        if not r:
            problems.append((m['launch_tag'], name, '沒有網路研究結果(只有 GCAT 資料)'))
        elif conf == 'low':
            problems.append((m['launch_tag'], name, '低信心:' + str((r or {}).get('notes') or '')[:140]))
        links = dict((r or {}).get('links') or {})
        for lk, lv in list(links.items()):
            if lv and not ok_url.get(lv):
                problems.append((m['launch_tag'], name, f'連結打不開,已移除 {lk}: {lv}')); del links[lk]
        srcs = [u for u in ((r or {}).get('sources') or []) if ok_url.get(u)]
        verified = bool(srcs)             # 至少有一個實際打得開的來源網址,才算「有查證依據」
        if w.get('url') and not links.get('wikipedia_en'):
            links['wikipedia_en'] = w['url']
        if w.get('zh_url') and not links.get('wikipedia_zh'):
            links['wikipedia_zh'] = w['zh_url']
        out.append({
            'id': mid, 'name': name, 'name_zh': (r or {}).get('name_zh') or w.get('zh_name') or None,
            'aliases': sorted({a for a in ((r or {}).get('aliases') or []) + [m['name']] if a and a != name}),
            'launch': m['launch'], 'launch_tag': m['launch_tag'], 'agency': (r or {}).get('agency') or m['owner'], 'state': m['state'],
            'kinds': kinds, 'targets': targets, 'status': status, 'end_date': end, 'end_reason': (r or {}).get('end_reason'),
            'naif_id': naif, 'summary_en': (r or {}).get('summary_en') or w.get('summary') or None, 'summary_zh': (r or {}).get('summary_zh') or w.get('zh_summary') or None,
            'links': {k: v for k, v in links.items() if v}, 'confidence': conf, 'notes': (r or {}).get('notes') or '', 'sources': srcs, 'verified': verified,
            'components': [{'name': c['name'], 'jcat': c['jcat'], 'norad': c['norad'], 'mass_kg': c['mass_kg'], 'naif_id': int(c['horizons']['spkid']) if c.get('horizons') else None,
                            'landings': c.get('landings', [])} for c in m['components']],
            'gcat': {'bodies': [b['en'] for b in m['bodies']], 'last_status': last[0] if last else None, 'last_date': m['components'][0]['last_date'] if m['components'] else None},
        })
    # ---- 第二輪查證:只採用「引文真的出現在網頁上」的結果 ----
    r2, ver2, changes = {}, {}, []
    p2 = os.path.join(ROOT, 'data', 'missions', 'research2')
    for f in sorted(glob.glob(os.path.join(p2, 'out', 'batch-*.json'))):
        try:
            for r in json.load(open(f, encoding='utf-8')):
                r2[r['launch_tag']] = r
        except Exception as e:  # noqa: BLE001
            print('cannot read', f, e)
    if os.path.exists(os.path.join(p2, 'verified.json')):
        ver2 = json.load(open(os.path.join(p2, 'verified.json'), encoding='utf-8'))
    for rec in out:
        tag = rec['launch_tag']
        rec['status_verified'] = False; rec['status_source_date'] = None; rec['name_zh_verified'] = False
        r = r2.get(tag)
        if not r:
            if rec['status'] == 'active':     # 沒進第二輪的 active:不應該發生
                problems.append((tag, rec['name'], 'active 但沒有第二輪查證'))
            continue
        claims = (ver2.get(tag) or {}).get('claims', {})
        old = (rec['status'], rec['end_date'])
        if claims.get('status'):
            new_status = r.get('status') if r.get('status') in ('active', 'ended', 'unknown') else rec['status']
            sd = str(r.get('status_source_date') or '')
            if new_status == 'active' and not (sd[:4].isdigit() and int(sd[:4]) >= 2025):
                new_status = 'unknown'         # 「運作中」必須有 2025 年之後的來源
                rec['notes'] = (rec['notes'] + ' | ' if rec['notes'] else '') + f'第二輪:運作中的來源日期過舊({sd or "無日期"}),改為未知'
            rec['status'] = new_status; rec['status_verified'] = True; rec['status_source_date'] = sd or None
            if r.get('end_date') and (claims.get('end_date') or claims.get('status')) and DATE_RE.match(str(r['end_date'])):
                rec['end_date'] = r['end_date']; rec['end_reason'] = r.get('end_reason') or rec['end_reason']
            if r.get('confidence') in ('high', 'medium', 'low'):
                rec['confidence'] = r['confidence']
        else:
            if rec['status'] == 'active':
                rec['status'] = 'unknown'      # 第二輪找不到可驗證的當前證據 → 不再標記為運作中
                rec['notes'] = (rec['notes'] + ' | ' if rec['notes'] else '') + '第二輪:找不到可驗證的當前證據,原本記憶中為運作中,改為未知'
            if rec['confidence'] == 'high':
                rec['confidence'] = 'medium'
        if claims.get('name_zh') and r.get('name_zh'):
            rec['name_zh'] = r['name_zh']; rec['name_zh_verified'] = True
        if r.get('naif_id') is not None and isinstance(r.get('naif_id'), int) and rec['naif_id'] is None:
            rec['naif_id'] = r['naif_id']
        if r.get('corrections'):
            rec['corrections'] = r['corrections']
        if (rec['status'], rec['end_date']) != old:
            changes.append((rec['name'], old, (rec['status'], rec['end_date'])))
    for x in out:
        x['name_zh'] = NAME_ZH.get(x['name'], x['name_zh'])
        for a, b in (('測量者', '測量員'), ('勘測者', '測量員'), ('南門二號', '心宿二號'), ('天蠍座登月艙', '「心宿二號」登月艙')):   # Antares 是心宿二
            x['summary_zh'] = (x.get('summary_zh') or '').replace(a, b) or x.get('summary_zh')
    final = {'version': 1, 'generated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'gcat_updated': doc.get('gcat_updated'), 'count': len(out),
             'sources': ['GCAT — Jonathan C. McDowell (CC BY 4.0)', 'JPL Horizons lookup API', 'NASA NSSDCA', 'Wikipedia (CC BY-SA)', 'agency pages'], 'missions': out}
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(final, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', OUT, os.path.getsize(OUT), 'bytes,', len(out), 'missions')

    # ---- 報告 ----
    st = Counter(x['status'] for x in out)
    sv = sum(1 for x in out if x['status_verified'])
    changed_lines = [f'- {nm}: {o[0]} / {o[1]} → {n[0]} / {n[1]}' for nm, o, n in changes]
    st = Counter(x['status'] for x in out); cf = Counter(x['confidence'] for x in out)
    has_zh = sum(1 for x in out if x['name_zh']); has_naif = sum(1 for x in out if x['naif_id'] is not None)
    bodies = Counter(t['body'] for x in out for t in x['targets'])
    kinds = Counter(k for x in out for k in x['kinds'])
    L = ['# 任務清單(missions.json)報告', '', f'產生時間 {final["generated"]} · GCAT 資料 {doc.get("gcat_updated")}', '',
         f'- 任務數:**{len(out)}**(深空任務,以「一次發射」為單位;組件另列)', f'- 有網路研究結果:{sum(1 for x in out if x["launch_tag"] in research)} / {len(out)}',
         f'- 狀態:' + '、'.join(f'{k} {v}' for k, v in st.most_common()), f'- 第二輪查證:{len(r2)} 筆查了網頁,**{sv} 筆的狀態有「引文確實出現在頁面上」的證據**;第二輪改動 {len(changes)} 筆', f'- 信心:' + '、'.join(f'{k} {v}' for k, v in cf.most_common()),
         f'- 有可驗證來源網址的:{sum(1 for x in out if x["verified"])} / {len(out)}(其餘主要來自代理的背景知識 + Horizons 編號比對)',
         f'- 有中文名稱:{has_zh};有 NAIF 編號(可向 Horizons 要星曆):{has_naif}', '',
         '## 目標天體(前 15)', ''] + [f'- {b}: {n}' for b, n in bodies.most_common(15)] + ['', '## 任務類型', ''] + [f'- {k}: {n}' for k, n in kinds.most_common()]
    L += ['', f'## 第二輪改動的任務({len(changes)})', ''] + changed_lines
    L += ['', f'## 需要人工複查({len(problems)} 項)', '']
    cat = {}
    for tag, nm, msg in problems:
        cat.setdefault(msg.split(':')[0].split('(')[0][:20], []).append((tag, nm, msg))
    for k, v in sorted(cat.items(), key=lambda kv: -len(kv[1])):
        L.append(f'### {k}({len(v)})')
        L += [f'- `{tag}` {nm}:{msg}' for tag, nm, msg in v[:60]]
        L.append('')
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    with open(REPORT, 'w', encoding='utf-8') as f:
        f.write('\n'.join(L))
    print('report:', REPORT, '| problems:', len(problems))


if __name__ == '__main__':
    main()
