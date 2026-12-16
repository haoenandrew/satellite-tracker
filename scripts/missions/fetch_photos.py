#!/usr/bin/env python3
"""為每個任務抓一張代表圖(Wikipedia 條目的主圖,只收 Wikimedia Commons 上授權明確的:公有領域 / NASA / CC BY / CC BY-SA)
→ data/mission_photos.json:{launch_tag: {url, credit, page, kind}}。圖片不存進 repo,前端直接引用 upload.wikimedia.org 的縮圖。
kind:photo(實拍或探測器實際影像)/ art(依檔名與描述判斷是藝術想像圖、渲染圖或示意圖)。分類是自動判斷,可能有誤,卡片上會寫明並附來源頁。
可續跑(scripts/missions/.photos_cache.json)。用法:python scripts/missions/fetch_photos.py"""
import json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
UA = {'User-Agent': 'satellite-tracker-build/1.0 (https://github.com/haoenandrew/satellite-tracker)'}
OK_LIC = re.compile(r'public domain|cc0|cc[- ]by(-sa)?[- ]\d|pd-|nasa|usgs|^pd|^attribution$', re.I)
BAD = re.compile(r'logo|patch|emblem|insignia|crest|flag|map|icon|symbol|badge|\.svg|\.gif|\.tif|profile|chart|infographic|trajectory|orbit|diagram|timeline|graph|stamp|cpa[_ -]?\d|miniature[_ ]sheet|topovenera|locations[_ ]planitia|antenna[_ ]for[_ ]|mole[_ ]push|ion[_ ]thruster|whipple[_ ]shield|scooped[_ ]sampling|impact[_ ]ejecta|launch[_ ]kit[_ ]cover|mission[_ ]control|launch[_ ]of[_ ]pioneer', re.I)
ART = re.compile(r'artist|concept|illustration|rendering|render|simulation|animation|depiction|impression|drawing|painting|cgi|model|mockup|replica|computer[- ]generated|schematic', re.I)
OVERRIDES = {
    '2020-052': 'PIA23962-Mars2020-Rover&Helicopter-20200714 (cropped).jpg',
    '2018-042': 'InSight spacecraft model.png',
    '1970-029': 'View of damaged Apollo 13 Service Module from the Lunar-Command Modules (as13-59-8500).jpg',
    '1972-012': 'Testing Pioneer F Spacecraft - GPN-2000-001626.jpg',
    '2013-063': 'MAVEN spacecraft model.png',
    '2014-076': 'Artist’s impression of Hayabusa2 touching down on asteroid 1998 KY26 (artist’s impression) (noirlab2527b).jpg',
    '2007-043': 'Dawn spacecraft model.png',
    '1985-056': 'Giotto (spacecraft).jpg',
    '2023-053': 'JUICE spacecraft concept.jpg',
    '2021-110': 'DART-Separation-from-Second-Stage 01.jpg',
    '2024-083': "Chang'e 6 lander and ascender.jpg",
    '2024-U02': "Chang'e 6 lander and ascender.jpg",
    '2003-027': 'NASA Mars Rover.jpg',
}
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.photos_cache.json')


def get(url):
    for a in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception:
            time.sleep(2 + a * 3)
    return None


def api(lang, **q):
    return get(f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode(dict(q, format='json', redirects='1', formatversion='2')))


def lic(fn):
    j = get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', prop='imageinfo', iiprop='extmetadata|url', iiurlwidth='640', titles='File:' + fn, format='json', formatversion='2')))
    try:
        ii = j['query']['pages'][0]['imageinfo'][0]
    except Exception:
        return None            # 不在 Commons(多半是非自由的本地檔)→ 不用
    md = ii.get('extmetadata', {})
    L = (md.get('LicenseShortName') or {}).get('value', '')
    if not OK_LIC.search(L):
        return None
    art = re.sub('<[^>]+>', '', (md.get('Artist') or {}).get('value', '')).strip()
    desc = re.sub('<[^>]+>', '', (md.get('ImageDescription') or {}).get('value', ''))
    kind = 'art' if ART.search(fn + ' ' + desc[:300]) else 'photo'
    return {'url': ii.get('thumburl') or ii.get('url'), 'credit': (re.sub(r'^(.{3,}?)\1$', r'\1', art)[:70] + ' · ' if art else '') + L, 'page': ii.get('descriptionurl'), 'kind': kind}


def photo(title, lang):
    j = api(lang, action='query', prop='pageimages|images', piprop='name', imlimit='30', titles=title)
    try:
        p = j['query']['pages'][0]
    except Exception:
        return None
    cands = []
    if p.get('pageimage'):
        cands.append((p['pageimage'].replace('_', ' '), False))
    toks = [t for t in re.sub(r'[^a-z0-9]+', ' ', re.sub(r'\(.*?\)', ' ', title.lower().replace('_', ' '))).split() if len(t) > 1]
    for im in p.get('images', []):
        n = im['title'].split(':', 1)[1]
        words = ' ' + re.sub(r'[^a-z0-9]+', ' ', n.lower()) + ' '
        if re.search(r'\.(jpe?g|png)$', n, re.I) and all((' ' + t + ' ') in words for t in toks) and (n, False) not in cands:
            cands.append((n, True))
    for fn, _ in cands[:8]:
        if BAD.search(fn):
            continue
        r = lic(fn)
        time.sleep(0.1)
        if r:
            return r
    return None


def main():
    ms = json.load(open(os.path.join(ROOT, 'data', 'missions.json'), encoding='utf-8'))['missions']
    cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
    for i, m in enumerate(ms):
        tag = m['launch_tag']
        if tag in cache:
            cur = cache[tag]
            if not cur or not BAD.search(urllib.parse.unquote(cur.get('page', ''))):
                continue
        if tag in OVERRIDES:
            r = lic(OVERRIDES[tag])
            if r:
                cache[tag] = r; continue
        w = (m.get('links') or {}).get('wikipedia_en')
        if not w:
            cache[tag] = None; continue
        title = urllib.parse.unquote(w.rsplit('/wiki/', 1)[-1])
        try:
            cache[tag] = photo(title, 'en')
        except Exception as e:
            print('ERR', tag, e, flush=True); continue
        print(i, tag, m['name'], '->', (cache[tag] or {}).get('kind'), flush=True)
        if i % 10 == 0:
            json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
        time.sleep(0.2)
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
    out = {k: v for k, v in cache.items() if v}
    json.dump({'version': 1, 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'photos': out}, open(os.path.join(ROOT, 'data', 'mission_photos.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('done', len(out), '/', len(ms))


if __name__ == '__main__':
    main()
