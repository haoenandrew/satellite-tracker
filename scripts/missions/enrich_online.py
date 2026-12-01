#!/usr/bin/env python3
"""階段 2:替每個任務上網查資料 → data/missions/stage2.json

  ① JPL Horizons 的 lookup API:找每個組件的 NAIF 編號(spkid)。有編號,之後才能向 Horizons 要星曆。
  ② 維基百科:找對應條目,取英文與中文(繁體)簡介、連結,以及資訊框(infobox)裡的營運單位、任務結束日、最後通訊等欄位。

查過的結果快取在 data/raw/enrich_cache.json(不進 git),中斷後重跑只會補沒查過的。
用法:python scripts/missions/enrich_online.py
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
IN = os.path.join(ROOT, 'data', 'missions', 'stage1.json')
OUT = os.path.join(ROOT, 'data', 'missions', 'stage2.json')
CACHE = os.path.join(ROOT, 'data', 'raw', 'enrich_cache.json')
UA = {'User-Agent': 'satellite-tracker-missions/1.0 (hobby project; https://github.com/haoenandrew/satellite-tracker)'}
KEYWORDS = re.compile(r'spacecraft|space probe|probe|lander|rover|orbiter|satellite|mission|flyby|observatory|telescope|impactor|capsule', re.I)
INFO_KEYS = ['operator', 'manufacturer', 'mission_type', 'launch_date', 'mission_end', 'landing_date', 'last_contact', 'decay_date', 'status', 'end_of_mission',
             'destination', 'target', 'orbit_reference', 'cospar_id', 'norad_id', 'launch_site', 'launch_rocket', 'carrier_rocket']


def get_json(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception as e:  # noqa: BLE001
            if i == tries - 1:
                return {'error': str(e)}
            time.sleep(1.5 * (i + 1))


def clean_q(s):
    s = re.sub(r'\[[^\]]*\]|\([^)]*\)', ' ', s)
    s = re.sub(r"[^A-Za-z0-9 \-./_]", ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def norm(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def horizons_lookup(comp, year):
    """回傳 {spkid,name,pdes} 或 None。以「發射年份相符」為接受條件,多筆時取名稱最像的。"""
    queries = []
    for q in (comp['name'], comp['plname']):
        c = clean_q(q)
        if c and c not in queries:
            queries.append(c)
        c2 = re.sub(r'^(AMS|Mission|Chang e|Space probe)\s+', '', c, flags=re.I)
        if c2 and c2 not in queries:
            queries.append(c2)
    first = re.split(r'[\s\-]', clean_q(comp['name']))[0]
    if len(first) >= 4 and first not in queries:
        queries.append(first)
    best = None
    for q in queries[:5]:
        if len(q) < 3:
            continue
        d = get_json('https://ssd.jpl.nasa.gov/api/horizons_lookup.api?format=json&group=sct&sstr=' + urllib.parse.quote(q))
        for r in d.get('result', []) or []:
            if str(r.get('pdes', ''))[:4] != year:
                continue
            nn = norm(re.sub(r'\(spacecraft\)', '', r['name']))
            full = norm(clean_q(comp['name']))
            score = (nn == full) * 3 + (nn.startswith(norm(q)) or norm(q) in nn) * 2
            if not best or score > best[0]:
                best = (score, {'spkid': r['spkid'], 'name': r['name'], 'pdes': r['pdes'], 'query': q})
        if best and best[0] >= 2:
            break
        time.sleep(0.15)
    return best[1] if best else None


def strip_wiki(v):
    v = re.sub(r'<ref[^>]*?/>|<ref[^>]*>.*?</ref>', '', v, flags=re.S)
    v = re.sub(r'<!--.*?-->', '', v, flags=re.S)
    v = re.sub(r'\{\{\s*(?:start date|start-date|end date|dts|date)[^|}]*\|([^}]*)\}\}', lambda m: m.group(1).replace('|', '-'), v, flags=re.I)
    v = re.sub(r'\{\{[^{}]*\}\}', '', v)
    v = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', v)
    v = re.sub(r'<br\s*/?>', '; ', v, flags=re.I)
    v = re.sub(r"'''?", '', v)
    return re.sub(r'\s+', ' ', v).strip(' ;')


def infobox(title):
    d = get_json('https://en.wikipedia.org/w/api.php?action=parse&prop=wikitext&section=0&format=json&redirects=1&page=' + urllib.parse.quote(title))
    txt = ((d.get('parse') or {}).get('wikitext') or {}).get('*', '')
    i = txt.lower().find('{{infobox')
    if i < 0:
        return {}
    depth, j = 0, i
    while j < len(txt) - 1:
        if txt[j:j + 2] == '{{':
            depth += 1; j += 2
        elif txt[j:j + 2] == '}}':
            depth -= 1; j += 2
            if depth == 0:
                break
        else:
            j += 1
    box = txt[i:j]
    out = {}
    for m in re.finditer(r'^\s*\|\s*([a-z_0-9 ]+?)\s*=\s*(.*?)(?=^\s*\|\s*[a-z_0-9 ]+?\s*=|\Z)', box, flags=re.S | re.M | re.I):
        k = m.group(1).strip().lower().replace(' ', '_')
        if k in INFO_KEYS:
            v = strip_wiki(m.group(2))
            if v:
                out[k] = v[:300]
    return out


def wiki_lookup(m):
    name, year = clean_q(m['name']), m['launch'][:4]
    plname = clean_q(m['plname'])
    best = None
    for q in [f'{name} {year} spacecraft', f'{name} spacecraft', name.replace(' ', ''), f'{plname} {year} spacecraft' if plname else '']:
        if not q.strip():
            continue
        d = get_json('https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrlimit=4&gsrsearch=' + urllib.parse.quote(q)
                     + '&prop=extracts|info|langlinks&exintro=1&explaintext=1&exsentences=3&inprop=url&lllang=zh&lllimit=1&redirects=1')
        pages = sorted(((d.get('query') or {}).get('pages') or {}).values(), key=lambda p: p.get('index', 99))
        for p in pages:
            ex = p.get('extract', '') or ''
            if not KEYWORDS.search(ex):
                continue
            t = norm(re.sub(r'\(.*?\)', '', p['title']))
            n = norm(name)
            names = {n, n + 'spacecraft', n + 'probe', n + 'rover', n + 'lander', n + 'orbiter'} | ({norm(plname)} if plname else set())
            score = (t in names) * 4 + (year in ex) * 2 - (bool(n) and t != n and n.startswith(t) and len(t) < len(n)) * 5
            if score >= 5 and (not best or score > best[0]):
                zh = (p.get('langlinks') or [{}])[0].get('*', '')
                best = (score, {'title': p['title'], 'url': p.get('fullurl', ''), 'summary': ex, 'zh_title': zh})
        if best and best[0] >= 6:
            break
        time.sleep(0.15)
    if not best:
        return None
    w = best[1]
    w['infobox'] = infobox(w['title'])
    cy = re.search(r'(\d{4})', w['infobox'].get('cospar_id', ''))
    if cy and cy.group(1) != year and 'Pioneer' not in w['title']:      # 資訊框的 COSPAR 年份不同 → 不是這個任務
        return None
    if w['zh_title']:
        z = get_json('https://zh.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&exintro=1&explaintext=1&exsentences=2&redirects=1&variant=zh-tw&titles=' + urllib.parse.quote(w['zh_title']))
        pz = list(((z.get('query') or {}).get('pages') or {}).values())
        w['zh_summary'] = (pz[0].get('extract', '') if pz else '')
        w['zh_name'] = re.split(r'[（(,，]', w['zh_summary'])[0].strip() if w['zh_summary'] else ''   # 摘要開頭是繁體名稱
        w['zh_url'] = 'https://zh.wikipedia.org/wiki/' + urllib.parse.quote(w['zh_title'].replace(' ', '_'))
    w['match_score'] = best[0]
    return w


def main():
    doc = json.load(open(IN, encoding='utf-8'))
    cache = {}
    if os.path.exists(CACHE):
        cache = json.load(open(CACHE, encoding='utf-8'))
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)

    def job(m):
        key = m['launch_tag']
        c = cache.get(key) or {}
        if 'wiki' not in c:
            c['wiki'] = wiki_lookup(m)
        c.setdefault('horizons', {})
        for comp in m['components']:
            if comp['jcat'] not in c['horizons']:
                c['horizons'][comp['jcat']] = horizons_lookup(comp, m['launch'][:4])
        cache[key] = c
        return key

    done = 0
    with ThreadPoolExecutor(max_workers=5) as ex:
        for _ in ex.map(job, doc['missions']):
            done += 1
            if done % 25 == 0:
                json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
                print('progress', done, '/', len(doc['missions']), flush=True)
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
    for m in doc['missions']:
        c = cache.get(m['launch_tag'], {})
        m['wiki'] = c.get('wiki')
        for comp in m['components']:
            comp['horizons'] = (c.get('horizons') or {}).get(comp['jcat'])
    doc['enriched'] = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    doc['sources'] = ['GCAT (CC BY 4.0)', 'JPL Horizons lookup API', 'Wikipedia (CC BY-SA)']
    json.dump(doc, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    nw = sum(1 for m in doc['missions'] if m['wiki'])
    nh = sum(1 for m in doc['missions'] if any(c.get('horizons') for c in m['components']))
    print(f'wrote {OUT}: wikipedia {nw}/{len(doc["missions"])}, horizons {nh}/{len(doc["missions"])}')


if __name__ == '__main__':
    main()
