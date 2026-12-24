#!/usr/bin/env python3
"""預先抓取資料,輸出成網站可直接讀取的小型 JSON(放在 data/)。

為什麼要預抓:Launch Library 2 免費版每小時只有 15 次請求,多人同時使用會被擋。
改成排程(GitHub Actions)定期抓一次,前端讀自己網站上的 JSON 即可。

產生的檔案:
  data/launches.json      即將發射 / 近期發射(含火箭規格、任務、發射台、直播連結)
  data/locations.json     發射場(LL2 location)與底下所有發射台(pad)、累計發射次數
  data/astronauts.json    目前在太空的太空人(含所在太空船,來自 Open Notify)
  data/launch_stats.json  各年度入軌發射次數(依 CelesTrak SATCAT 統計,依發射場/國家)

只用標準函式庫。任何一項抓取失敗時保留舊檔,不會把網站弄壞。
"""
import csv, io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATA = os.path.join(ROOT, 'data')
LL = 'https://ll.thespacedevs.com/2.3.0'
UA = {'User-Agent': 'satellite-tracker-prefetch/1.0 (hobby project)'}


def get(url, timeout=90):
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):  # 被限流 / 2 小時內重複下載時再試只會更糟,直接放棄(保留舊檔)
                raise RuntimeError(f'blocked or rate limited ({e.code}): ' + url)
            print('  retry', i + 1, url[:90], e, file=sys.stderr)
            time.sleep(3 * (i + 1))
        except Exception as e:  # noqa: BLE001
            print('  retry', i + 1, url[:90], e, file=sys.stderr)
            time.sleep(3 * (i + 1))
    raise RuntimeError('failed: ' + url)


def get_json(url):
    return json.loads(get(url).decode('utf-8'))


def save(name, obj):
    os.makedirs(DATA, exist_ok=True)
    with open(os.path.join(DATA, name), 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', name, os.path.getsize(os.path.join(DATA, name)), 'bytes')


def now_iso():
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def g(o, *path):
    for p in path:
        if not isinstance(o, dict):
            return None
        o = o.get(p)
    return o


def img(o):
    i = (o or {}).get('image') if isinstance(o, dict) else None
    return (i or {}).get('image_url') if isinstance(i, dict) else None


def prune_launch(l):
    cfg = g(l, 'rocket', 'configuration') or {}
    pad = l.get('pad') or {}
    loc = pad.get('location') or {}
    prov = l.get('launch_service_provider') or {}
    mi = l.get('mission') or {}
    return {
        'id': l.get('id'), 'name': l.get('name'),
        'status': {'name': g(l, 'status', 'name'), 'abbrev': g(l, 'status', 'abbrev')},
        'net': l.get('net'), 'net_precision': g(l, 'net_precision', 'abbrev'),
        'window_start': l.get('window_start'), 'window_end': l.get('window_end'),
        'probability': l.get('probability'), 'failreason': l.get('failreason') or None,
        'weather_concerns': l.get('weather_concerns'),
        'image': img(l), 'webcast_live': l.get('webcast_live'),
        'launch_service_provider': {
            'name': prov.get('name'), 'abbrev': prov.get('abbrev'),
            'type': g(prov, 'type', 'name'), 'country': [c.get('name') for c in prov.get('country') or []],
            'wiki_url': prov.get('wiki_url'),
        },
        'rocket': {'configuration': {
            'name': cfg.get('name'), 'full_name': cfg.get('full_name'), 'family': cfg.get('family'),
            'reusable': cfg.get('reusable'), 'length': cfg.get('length'), 'diameter': cfg.get('diameter'),
            'launch_mass': cfg.get('launch_mass'), 'leo_capacity': cfg.get('leo_capacity'),
            'gto_capacity': cfg.get('gto_capacity'), 'sso_capacity': cfg.get('sso_capacity'),
            'to_thrust': cfg.get('to_thrust'), 'min_stage': cfg.get('min_stage'), 'max_stage': cfg.get('max_stage'),
            'maiden_flight': cfg.get('maiden_flight'), 'total_launch_count': cfg.get('total_launch_count'),
            'successful_launches': cfg.get('successful_launches'), 'failed_launches': cfg.get('failed_launches'),
            'wiki_url': cfg.get('wiki_url'), 'image': img(cfg),
        }},
        'mission': {
            'name': mi.get('name'), 'type': mi.get('type'), 'description': mi.get('description'),
            'orbit': {'name': g(mi, 'orbit', 'name'), 'abbrev': g(mi, 'orbit', 'abbrev')},
        } if mi else None,
        'pad': {
            'id': pad.get('id'), 'name': pad.get('name'), 'latitude': pad.get('latitude'), 'longitude': pad.get('longitude'),
            'wiki_url': pad.get('wiki_url'), 'map_url': pad.get('map_url'),
            'total_launch_count': pad.get('total_launch_count'),
            'location': {'id': loc.get('id'), 'name': loc.get('name'), 'country_code': loc.get('country_code') or g(loc, 'country', 'alpha_2_code')},
        },
        'program': [p.get('name') for p in l.get('program') or []],
        'vid_urls': [{'url': v.get('url'), 'title': v.get('title')} for v in (l.get('vid_urls') or [])][:4],
        'info_urls': [{'url': v.get('url'), 'title': v.get('title')} for v in (l.get('info_urls') or [])][:4],
        'orbital_launch_attempt_count_year': l.get('orbital_launch_attempt_count_year'),
    }


def do_launches():
    out = {'updated': now_iso()}
    for kind in ('upcoming', 'previous'):
        d = get_json(f'{LL}/launches/{kind}/?limit=25&mode=detailed')
        out[kind] = [prune_launch(l) for l in d.get('results', [])]
    save('launches.json', out)


def do_locations():
    d = get_json(f'{LL}/locations/?limit=100&mode=detailed')
    res = []
    for l in d.get('results', []):
        pads = []
        for p in l.get('pads') or []:
            pads.append({
                'id': p.get('id'), 'name': p.get('name'), 'lat': p.get('latitude'), 'lon': p.get('longitude'),
                'active': p.get('active'), 'launches': p.get('total_launch_count'), 'wiki_url': p.get('wiki_url'),
            })
        pads.sort(key=lambda p: -(p.get('launches') or 0))
        res.append({
            'id': l.get('id'), 'name': l.get('name'), 'country': g(l, 'country', 'name'), 'cc': g(l, 'country', 'alpha_2_code'),
            'lat': l.get('latitude'), 'lon': l.get('longitude'), 'active': l.get('active'),
            'total_launch_count': l.get('total_launch_count'), 'total_landing_count': l.get('total_landing_count'),
            'tz': l.get('timezone_name'), 'description': l.get('description'), 'image': img(l), 'pads': pads,
        })
    save('locations.json', {'updated': now_iso(), 'locations': res})


def do_isslive():
    """「現在正在播」的太空站直播 → data/iss_live.json。來源:Sen(裝在太空站外的 4K 攝影機)與 NASA 官方 YouTube 頻道。
    直播每隔一陣子會換一支新影片(編號會變),寫死編號遲早會壞,所以每小時查一次。只有內容變了才改檔案;查不到就保留舊檔。
    kind:sen 4K 看地球、earth NASA 艙外、station 艙內與通話、event 太空漫步、對接等特別直播。"""
    page = lambda u: get(u, 40).decode('utf-8', 'replace')
    live = []
    for ch in ('Sen', 'NASA'):
        ids = []
        try:
            for b in re.split(r'"videoRenderer":|"lockupViewModel":', page(f'https://www.youtube.com/@{ch}/streams'))[1:]:
                m = re.search(r'"(?:videoId|contentId)":"([\w-]{11})"', b)
                if m and re.search(r'"style":"LIVE"|BADGE_STYLE_TYPE_LIVE_NOW|THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE', b[:9000]) and m[1] not in ids:
                    ids.append(m[1])
        except Exception as e:  # noqa: BLE001
            print('  頻道讀不到', ch, e, file=sys.stderr)
        print('  頻道', ch, '正在播', len(ids), '支')
        for v in ids[:8]:
            # 不開影片頁:GitHub 的機器開影片頁多半會被要求登入。oEmbed 是公開介面,不能嵌入或已移除的影片會回 401 / 404
            try:
                o = get_json('https://www.youtube.com/oembed?format=json&url=' + urllib.parse.quote('https://www.youtube.com/watch?v=' + v, safe=''))
            except Exception as e:  # noqa: BLE001
                print('  影片不能嵌入或讀不到', v, e, file=sys.stderr)
                continue
            title = o.get('title') or ''
            if o.get('author_name') != ch:
                continue
            if ch == 'Sen':
                kind = 'sen' if re.search(r'earth|ISS|space station', title, re.I) else ''
            else:
                kind = 'earth' if re.search(r'High-Definition Views|Earth Views', title, re.I) else 'station' if re.search(r'from the International Space Station', title, re.I) \
                    else 'event' if re.search(r'spacewalk|docking|space station|expedition|crew-?\d|hatch|cargo|dragon|cygnus|soyuz|progress', title, re.I) else ''
            if kind:
                live.append({'id': v, 'kind': kind, 'by': ch, 'title': title})
            time.sleep(1)
    if not live:
        raise RuntimeError('找不到正在播的太空站直播')
    live.sort(key=lambda x: ['sen', 'earth', 'station', 'event'].index(x['kind']))
    path = os.path.join(DATA, 'iss_live.json')
    old = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    if old.get('live') != live:
        with open(path, 'w', encoding='utf-8') as f2:
            json.dump({'source': 'YouTube @Sen, @NASA', 'since': now_iso(), 'live': live}, f2, ensure_ascii=False, separators=(',', ':'))
    print('太空站直播', [(x['kind'], x['id'], x['title'][:50]) for x in live])


def do_astronauts():
    d = get_json(f'{LL}/astronauts/?in_space=true&mode=detailed&limit=40')
    crafts = {}
    try:  # Open Notify 只提供 http,瀏覽器在 https 頁面不能直接用,所以在這裡抓
        o = json.loads(get('http://api.open-notify.org/astros.json', 30).decode('utf-8'))
        for p in o.get('people', []):
            crafts[p['name'].lower()] = p.get('craft')
    except Exception as e:  # noqa: BLE001
        print('open-notify failed:', e, file=sys.stderr)
    people = []
    for a in d.get('results', []):
        if (a.get('name') or '') in ('Starman', 'Laika') or g(a, 'agency', 'abbrev') == 'CCCP':
            continue  # 假人與動物不算太空人
        nat = (a.get('nationality') or [{}])[0]
        up = max(a.get('flights') or [{}], key=lambda f: f.get('net') or '')                          # 這次搭哪一次發射上去
        home = next((x for x in a.get('landings') or [] if not x.get('mission_end')), {})            # 還沒結束的飛行:搭哪艘船、停在哪裡
        dest = (home.get('destination') or '').lower()
        people.append({
            'id': a.get('id'), 'name': a.get('name'), 'agency': g(a, 'agency', 'name'), 'agency_abbrev': g(a, 'agency', 'abbrev'),
            'nationality': nat.get('name'), 'cc': nat.get('alpha_2_code'), 'image': g(a, 'image', 'thumbnail_url'),
            'time_in_space': a.get('time_in_space'), 'flights_count': a.get('flights_count'), 'wiki': a.get('wiki'),
            'last_flight': a.get('last_flight'), 'age': a.get('age'), 'bio': a.get('bio'), 'photo': g(a, 'image', 'image_url'), 'credit': g(a, 'image', 'credit'), 'spacewalks': a.get('spacewalks_count'), 'first_flight': a.get('first_flight'),
            'mission': up.get('name'), 'mission_net': up.get('net'), 'ship': g(home, 'spacecraft', 'name'), 'ship_type': g(home, 'spacecraft', 'spacecraft_config', 'name'),
            'craft': 'ISS' if 'international' in dest else 'Tiangong' if 'tiangong' in dest else crafts.get((a.get('name') or '').lower()),
        })
    save('astronauts.json', {'updated': now_iso(), 'people': people})


# 圖鑑 id → Launch Library 的火箭構型全名(正規式;新的子型號會自動算進來)
ROCKET_CFG = {
    'atlas-v': r'^Atlas V ', 'falcon-9': r'^Falcon 9 ', 'falcon-heavy': r'^Falcon Heavy', 'electron': r'^Electron', 'sls': r'^Space Launch System', 'vulcan': r'^Vulcan ', 'new-glenn': r'^New Glenn',
    'starship': r'^Starship V', 'proton-m': r'^Proton-M', 'soyuz-2-1b': r'^Soyuz 2\.1b', 'angara-a5': r'^Angara A5', 'vega-c': r'^Vega-C', 'ariane-6': r'^Ariane 6\d', 'cz-2c': r'^Long March 2C', 'cz-4c': r'^Long March 4C',
    'cz-3b': r'^Long March 3B', 'cz-2f': r'^Long March 2F', 'cz-5': r'^Long March 5(?!B)', 'cz-7': r'^Long March 7(?!A)', 'cz-8': r'^Long March 8(?!A)', 'zhuque-2': r'^Zhuque-2', 'zhuque-3': r'^Zhuque-3', 'alpha': r'^Firefly Alpha', 'spectrum': r'^Spectrum', 'h3': r'^H3-', 'pslv': r'^PSLV',
    'lvm3': r'^Launch Vehicle Mark-3', 'sslv': r'^SSLV', 'shavit': r'^Shavit', 'nuri': r'^KSLV-2 Nuri', 'safir': r'^Safir'}


def do_rocketcounts():
    """現役火箭的累計發射與成功次數。Launch Library 每小時只能查 15 次,這裡用掉 7 次,所以排在自己的時段。"""
    cfg, url = [], f'{LL}/launcher_configurations/?limit=100&mode=detailed'
    while url:
        d = get_json(url); cfg += d['results']; url = d.get('next')
    haste = get_json(f'{LL}/launches/previous/?limit=100&mode=list&search=HASTE')['results']     # 電子號的次軌道版 HASTE 和一般版共用構型,要扣掉
    base = {r['id']: r for r in json.load(open(os.path.join(DATA, 'rockets.json'), encoding='utf-8'))['rockets']}
    out = {}
    for rid, pat in ROCKET_CFG.items():
        hit = [c for c in cfg if re.match(pat, c.get('full_name') or c['name'])]
        n, ok = sum(c['total_launch_count'] or 0 for c in hit), sum(c['successful_launches'] or 0 for c in hit)
        if rid == 'electron':
            n -= len(haste); ok -= sum(1 for x in haste if g(x, 'status', 'abbrev') == 'Success')
        b = base.get(rid, {}); lost = (b.get('flights') or 0) - (b.get('successes') or 0)
        if not n or n < (b.get('flights') or 0):      # 比整理好的還少:資料庫改了名稱或抓不完整,不採用
            print('  rocketcounts skip', rid, n, b.get('flights'), file=sys.stderr); continue
        out[rid] = {'n': n, 'ok': min(ok, n - lost)}  # Launch Library 把部分失敗也算成功;整理時已算失敗的不能變回成功
    if len(out) < 20:
        raise RuntimeError(f'only {len(out)} rockets matched')
    save('rocket_counts.json', {'updated': now_iso(), 'source': 'Launch Library 2', 'counts': out})


def do_stats():
    raw = get('https://celestrak.org/pub/satcat.csv', 180).decode('utf-8', 'replace')
    seen = set()
    by_site, by_owner, total = {}, {}, {}
    for row in csv.DictReader(io.StringIO(raw)):
        oid = (row.get('OBJECT_ID') or '')
        ld = row.get('LAUNCH_DATE') or ''
        if len(oid) < 8 or len(ld) < 4:
            continue
        key = oid[:8]  # 1957-001 → 一次發射(同一次發射的所有物件共用)
        if key in seen:
            continue
        seen.add(key)
        y, site, owner = ld[:4], row.get('LAUNCH_SITE') or 'UNK', row.get('OWNER') or 'UNK'
        by_site.setdefault(site, {}); by_site[site][y] = by_site[site].get(y, 0) + 1
        by_owner.setdefault(owner, {}); by_owner[owner][y] = by_owner[owner].get(y, 0) + 1
        total[y] = total.get(y, 0) + 1
    save('launch_stats.json', {'updated': now_iso(), 'note': 'distinct launches that placed ≥1 catalogued object (CelesTrak SATCAT)',
                               'total': total, 'bySite': by_site, 'byOwner': by_owner})


def do_catalog():
    """整個 SATCAT 目錄的統計(儀表板用):在軌物件數、類型、國家、高度/傾角分布、歷年新增物件、地球以外的物件。"""
    import math, re
    raw = get('https://celestrak.org/pub/satcat.csv', 180).decode('utf-8', 'replace')
    rows = list(csv.DictReader(io.StringIO(raw)))
    live = [r for r in rows if not r.get('DECAY_DATE')]
    by_type, by_owner, center = {}, {}, {}
    active_codes = set('+PBSX')
    NB = 70
    lo, hi = math.log10(150), math.log10(150000)
    edges = [round(10 ** (lo + (hi - lo) * i / NB)) for i in range(NB + 1)]
    alt_p, alt_o, inc_p, inc_o = [0] * NB, [0] * NB, [0] * 90, [0] * 90
    deep = []
    cons_re = [('Starlink', r'^STARLINK'), ('OneWeb', r'^ONEWEB'), ('Iridium', r'^IRIDIUM'), ('Globalstar', r'^GLOBALSTAR'), ('Orbcomm', r'^ORBCOMM'),
               ('Flock (Planet)', r'^FLOCK'), ('Lemur (Spire)', r'^LEMUR'), ('Kuiper', r'^KUIPER'), ('GPS', r'^NAVSTAR|^GPS '), ('北斗 BeiDou', r'^BEIDOU'),
               ('Galileo', r'^GALILEO|^GSAT'), ('Qianfan 千帆', r'^QIANFAN')]
    cons = {k: 0 for k, _ in cons_re}
    for r in live:
        ty, ow = r['OBJECT_TYPE'] or 'UNK', r['OWNER'] or 'UNK'
        by_type[ty] = by_type.get(ty, 0) + 1
        o = by_owner.setdefault(ow, [0, 0, 0])
        o[2] += 1
        if ty == 'PAY':
            o[1] += 1
            if r['OPS_STATUS_CODE'] in active_codes:
                o[0] += 1
            for k, rx in cons_re:
                if re.search(rx, r['OBJECT_NAME']):
                    cons[k] += 1
        c = r['ORBIT_CENTER'] or 'EA'
        c = 'EA' if c.isdigit() else c  # 繞著太空站(例如 25544)的物件視為地球軌道
        center[c] = center.get(c, 0) + 1
        if c != 'EA':
            deep.append([r['OBJECT_NAME'], c, ow, r['LAUNCH_DATE'], ty, r['OPS_STATUS_CODE']])
            continue
        try:
            ap, pe, inc = float(r['APOGEE']), float(r['PERIGEE']), float(r['INCLINATION'])
        except ValueError:
            continue
        mean = min(max(150.0, (ap + pe) / 2), 149999.0)  # 平均高度(km)
        b = next((i for i in range(NB) if edges[i] <= mean < edges[i + 1]), NB - 1)
        ib = min(89, int(inc // 2))
        (alt_p if ty == 'PAY' else alt_o)[b] += 1
        (inc_p if ty == 'PAY' else inc_o)[ib] += 1
    by_year = {}
    for r in rows:
        y = (r['LAUNCH_DATE'] or '')[:4]
        if len(y) == 4:
            a = by_year.setdefault(y, [0, 0, 0, 0])
            a[{'PAY': 0, 'R/B': 1, 'DEB': 2}.get(r['OBJECT_TYPE'], 3)] += 1
    active_pay = sum(v[0] for v in by_owner.values())
    by_owner = {k: v for k, v in sorted(by_owner.items(), key=lambda kv: -kv[1][2])[:60]}
    deep.sort(key=lambda d: d[3])
    save('catalog_stats.json', {
        'updated': now_iso(), 'total_catalog': len(rows), 'total_live': len(live), 'byType': by_type,
        'activePay': active_pay, 'byOwner': by_owner, 'byCenter': center, 'constellations': cons,
        'altEdges': edges, 'altPay': alt_p, 'altOther': alt_o, 'incPay': inc_p, 'incOther': inc_o, 'byYear': by_year, 'deep': deep[:400],
    })


GP_GROUPS = ['stations', 'visual', 'gps-ops', 'galileo', 'beidou', 'glo-ops', 'weather', 'geo', 'science', 'resource', 'oneweb', 'starlink', 'active',
             'fengyun-1c-debris', 'cosmos-2251-debris', 'iridium-33-debris', 'cosmos-1408-debris']


def gp_out():
    out = os.environ.get('GP_OUT') or os.path.join(DATA, 'gp')
    os.makedirs(out, exist_ok=True)
    return out


def do_conj():
    """CelesTrak SOCRATES 的近距離接近事件:只留未來、真正會接近的前 60 筆(最小距離最近者)。"""
    raw = get('https://celestrak.org/SOCRATES/sort-minRange.csv', 240).decode('utf-8', 'replace')
    now = datetime.now(timezone.utc)
    ev = []
    for r in csv.DictReader(io.StringIO(raw)):
        try:
            tca = datetime.strptime(r['TCA'][:19], '%Y-%m-%d %H:%M:%S').replace(tzinfo=timezone.utc)
            rng, spd, prob = float(r['TCA_RANGE']), float(r['TCA_RELATIVE_SPEED']), float(r['MAX_PROB'])
        except (KeyError, ValueError):
            continue
        if int(r['NORAD_CAT_ID_1']) > 99999 or int(r['NORAD_CAT_ID_2']) > 99999:
            continue  # 六位數編號的新物件沒有 TLE 格式,網站無法載入軌道,先不列
        if r['OBJECT_NAME_1'].startswith('STARLINK') and r['OBJECT_NAME_2'].startswith('STARLINK'):
            continue  # 同一家營運、彼此協調的星鏈互相接近,不列入(否則會佔滿清單)
        if tca < now or spd < 0.01 or rng < 0.001:  # 已經對接在一起的成對物件,距離是 0,不算接近
            continue
        ev.append({'id1': r['NORAD_CAT_ID_1'], 'n1': r['OBJECT_NAME_1'], 'id2': r['NORAD_CAT_ID_2'], 'n2': r['OBJECT_NAME_2'],
                   'tca': tca.strftime('%Y-%m-%dT%H:%M:%SZ'), 'range': rng, 'speed': spd, 'prob': prob})
    ev.sort(key=lambda e: e['range'])
    with open(os.path.join(gp_out(), 'conjunctions.json'), 'w', encoding='utf-8') as f:
        json.dump({'updated': now_iso(), 'events': ev[:60]}, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote conjunctions', len(ev[:60]), 'of', len(ev))


def do_taiwan():
    """台灣(SATCAT 擁有者 ROC/TWN)仍在軌的衛星與各自的 TLE。"""
    raw = get('https://celestrak.org/pub/satcat.csv', 180).decode('utf-8', 'replace')
    rows = [r for r in csv.DictReader(io.StringIO(raw)) if r.get('OWNER') in ('ROC', 'TWN') and not r.get('DECAY_DATE')]
    sats = []
    for r in rows[:80]:
        try:
            tle = get(f"https://celestrak.org/NORAD/elements/gp.php?CATNR={r['NORAD_CAT_ID']}&FORMAT=tle", 60).decode('utf-8', 'replace').strip()
        except Exception as e:  # noqa: BLE001
            print('  tle failed', r['NORAD_CAT_ID'], e, file=sys.stderr)
            continue
        if not tle.startswith(r['OBJECT_NAME'][:6]) and '\n1 ' not in '\n' + tle:
            continue
        sats.append({'id': r['NORAD_CAT_ID'], 'name': r['OBJECT_NAME'], 'launch': r['LAUNCH_DATE'], 'site': r['LAUNCH_SITE'],
                     'ops': r['OPS_STATUS_CODE'], 'tle': tle})
        time.sleep(0.3)
    if not sats:
        raise RuntimeError('no taiwan satellites')
    with open(os.path.join(gp_out(), 'taiwan.json'), 'w', encoding='utf-8') as f:
        json.dump({'updated': now_iso(), 'sats': sats}, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote taiwan', len(sats))
SC_COLS = ['NORAD_CAT_ID', 'OWNER', 'OBJECT_TYPE', 'OPS_STATUS_CODE', 'LAUNCH_DATE', 'LAUNCH_SITE', 'RCS']


def do_names(tle):
    """搜尋用的名稱索引 names.json:[[NORAD, 名稱]…]。星鏈、OneWeb 個別編號太多,不放(可直接搜圖層)。"""
    ln = [x.rstrip() for x in tle.splitlines() if x.strip()]
    rows = [[ln[i + 1][2:7].strip(), ln[i].strip()] for i in range(0, len(ln) - 2, 3) if ln[i + 1].startswith('1 ')]
    rows = [r for r in rows if not r[1].startswith(('STARLINK-', 'ONEWEB-'))]
    with open(os.path.join(gp_out(), 'names.json'), 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote names', len(rows))


def do_gp():
    """各衛星群組的 TLE + 衛星目錄(只留網站用得到的欄位)。

    CelesTrak 規定同一份資料 2 小時內只能下載一次,超過會回 403;
    Starlink / 全部活躍衛星又很大,瀏覽器存不進 localStorage,使用者一重新整理就被擋。
    所以改由這裡定期抓好,網站優先讀這份(輸出位置由環境變數 GP_OUT 決定)。
    """
    out = gp_out()
    done = 0
    for g in GP_GROUPS:
        try:
            tle = get(f'https://celestrak.org/NORAD/elements/gp.php?GROUP={g}&FORMAT=tle', 120).decode('utf-8', 'replace')
            if not any(l.startswith('1 ') for l in tle.splitlines()):
                raise RuntimeError(tle[:120])
            sc = None
            try:
                recs = json.loads(get(f'https://celestrak.org/satcat/records.php?GROUP={g}&FORMAT=json', 180).decode('utf-8'))
                sc = {'cols': SC_COLS, 'rows': [[r.get(c) for c in SC_COLS] for r in recs]}
            except Exception as e:  # noqa: BLE001
                print('  satcat failed for', g, e, file=sys.stderr)
            with open(os.path.join(out, g + '.json'), 'w', encoding='utf-8') as f:
                json.dump({'updated': now_iso(), 'tle': tle, 'sc': sc}, f, ensure_ascii=False, separators=(',', ':'))
            print('wrote gp', g, len(tle), 'bytes of TLE')
            if g == 'active':
                do_names(tle)
            done += 1
        except Exception as e:  # noqa: BLE001
            print('FAILED gp', g, e, file=sys.stderr)
        time.sleep(1)
    if not done:
        raise RuntimeError('no group downloaded')


if __name__ == '__main__':
    only = set(sys.argv[1:])
    ok = True
    for name, fn in (('launches', do_launches), ('locations', do_locations), ('astronauts', do_astronauts), ('isslive', do_isslive), ('stats', do_stats), ('catalog', do_catalog), ('gp', do_gp), ('conj', do_conj), ('taiwan', do_taiwan), ('rocketcounts', do_rocketcounts)):
        if (only and name not in only) or (not only and name in ('gp', 'conj', 'taiwan', 'rocketcounts')):
            continue
        try:
            print('==', name)
            fn()
        except Exception as e:  # noqa: BLE001
            ok = False
            print('FAILED', name, e, file=sys.stderr)
    sys.exit(0 if ok else 1)
