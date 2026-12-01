#!/usr/bin/env python3
"""第二輪查證的「對質」:代理回報的每條證據都有 {url, quote},這裡自己去抓那個網頁,檢查引文是否真的出現在頁面上。
引文對不上的證據一律作廢(代理的 WebFetch 常是摘要,可能改寫;也可能是憑空捏造——兩者都不採信)。

輸出:data/missions/research2/verified.json
    {launch_tag: {"claims": {"status": true/false/null, ...}, "n_ok": 2, "n_bad": 1, "bad": [...]}}
用法:python scripts/missions/verify_evidence.py
"""
import glob
import html
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUTS = os.path.join(ROOT, 'data', 'missions', 'research2', 'out', 'batch-*.json')
DEST = os.path.join(ROOT, 'data', 'missions', 'research2', 'verified.json')
CACHE = os.path.join(ROOT, 'data', 'raw', 'pagecache.json')
UA = {'User-Agent': 'satellite-tracker-missions/1.0 (hobby project; contact via github.com/haoenandrew)'}


def norm(s):
    s = html.unescape(str(s)).lower()
    return re.sub(r'[^0-9a-z一-鿿]+', '', s)


def fetch_text(url):
    """回傳頁面的純文字。維基百科用官方 API 取全文(直接抓網頁常被擋)。"""
    try:
        m = re.match(r'^https?://([a-z\-]+)\.wikipedia\.org/wiki/(.+)$', url)
        if m:
            title = urllib.parse.unquote(m.group(2).split('#')[0]).replace('_', ' ')
            api = f'https://{m.group(1)}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=extracts&explaintext=1&titles=' + urllib.parse.quote(title)
            for wait in (0, 15, 40, 90):          # 被限流(429)就等一下再試,不要硬打
                time.sleep(wait)
                try:
                    with urllib.request.urlopen(urllib.request.Request(api, headers=UA), timeout=40) as r:
                        pages = json.loads(r.read().decode('utf-8')).get('query', {}).get('pages', {})
                    return ' '.join(p.get('extract', '') for p in pages.values())
                except urllib.error.HTTPError as e:
                    if e.code != 429:
                        return ''
            return ''
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
            raw = r.read(3_000_000).decode('utf-8', 'replace')
        raw = re.sub(r'(?is)<(script|style|noscript)[^>]*>.*?</\1>', ' ', raw)
        return re.sub(r'<[^>]+>', ' ', raw)
    except Exception:  # noqa: BLE001
        return ''


def shingles(s, n=6):
    return {s[i:i + n] for i in range(max(1, len(s) - n + 1))}


def quote_found(quote, text_norm):
    q = norm(quote)
    if len(q) < 15:
        return False
    if q in text_norm:
        return True
    qs = shingles(q)                       # 容許少量差異(標點、換行、代理摘要時的小改動)
    return len(qs & shingles(text_norm)) / len(qs) >= 0.85 if text_norm else False


def main():
    cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
    items = []
    for f in sorted(glob.glob(OUTS)):
        try:
            items += json.load(open(f, encoding='utf-8'))
        except Exception as e:  # noqa: BLE001
            print('cannot read', f, e)
    urls = sorted({e['url'] for it in items for e in (it.get('evidence') or []) if isinstance(e, dict) and str(e.get('url', '')).startswith('http')})
    todo = [u for u in urls if not cache.get(u)]          # 抓失敗(空)的也重抓
    wiki = [u for u in todo if 'wikipedia.org/wiki/' in u]
    other = [u for u in todo if 'wikipedia.org/wiki/' not in u]
    with ThreadPoolExecutor(max_workers=6) as ex:
        for u, t in zip(other, ex.map(fetch_text, other)):
            cache[u] = norm(t)[:600000]
    for i, u in enumerate(wiki):                           # 維基百科一律「循序 + 間隔」,避免被限流
        cache[u] = norm(fetch_text(u))[:600000]
        time.sleep(1.2)
        if i % 20 == 19:
            json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
    out = {}
    for it in items:
        claims, ok, bad = {}, 0, []
        for e in it.get('evidence') or []:
            if not isinstance(e, dict):
                continue
            good = quote_found(e.get('quote', ''), cache.get(e.get('url', ''), ''))
            claims[e.get('claim')] = claims.get(e.get('claim')) or good
            if good:
                ok += 1
            else:
                bad.append({'claim': e.get('claim'), 'url': e.get('url'), 'why': 'page unreachable or quote not found' if not cache.get(e.get('url', '')) else 'quote not found on page'})
        out[it['launch_tag']] = {'claims': claims, 'n_ok': ok, 'n_bad': len(bad), 'bad': bad}
    json.dump(out, open(DEST, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    tot = sum(v['n_ok'] + v['n_bad'] for v in out.values())
    print(f'{len(items)} missions, {tot} evidence items: {sum(v["n_ok"] for v in out.values())} verified, {sum(v["n_bad"] for v in out.values())} rejected')
    print('missions with a verified status quote:', sum(1 for v in out.values() if v['claims'].get('status')))


if __name__ == '__main__':
    main()
