#!/usr/bin/env python3
"""向 JPL Small-Body Database 取得精選小行星的軌道要素與物理參數,並用 JPL CAD API 取得未來十年最接近地球的小行星
→ data/asteroids.json。來源皆免費免金鑰(https://ssd-api.jpl.nasa.gov)。
軌道是 JPL 的二體近似,離元期愈遠位置誤差愈大(畫面上標「示意軌道」)。
任務關聯:比對 data/missions.json 的 targets.body(用下表的 alias)。
用法:python scripts/solar/fetch_asteroids.py
"""
import json, os, re, time, datetime, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DEST = os.path.join(ROOT, 'data', 'asteroids.json')
SBDB = 'https://ssd-api.jpl.nasa.gov/sbdb.api'
CAD = 'https://ssd-api.jpl.nasa.gov/cad.api'

# (sstr, 中文名, 分類, 任務目標別名(與 missions.json targets.body 比對), 中文簡介, 英文簡介)
# 分類:mission 探測器造訪 / neo 近地 / main 主帶大型 / trojan 木星特洛伊 / famous 其他著名
A = [
    ('1', '穀神星', 'main', ['Ceres'], '主帶最大天體,也是矮行星;曙光號 2015 年進入軌道,發現神秘的明亮鹽斑。', 'Largest body of the main belt and a dwarf planet; Dawn orbited it in 2015 and found bright salt deposits.'),
    ('4', '灶神星', 'main', ['Vesta'], '主帶第二大的岩質天體;曙光號 2011 年進入軌道,看見巨大的雷亞西爾維亞撞擊盆地。', 'A large rocky protoplanet; Dawn orbited it in 2011 and mapped the giant Rheasilvia basin.'),
    ('2', '智神星', 'main', [], '主帶第三大天體,軌道傾角高達 34 度。', 'Third largest main-belt body, with a steep 34-degree orbital tilt.'),
    ('10', '健神星', 'main', [], '主帶第四大,幾乎是球形,可能是最小的矮行星候選。', 'Fourth largest in the belt and nearly round — a dwarf-planet candidate.'),
    ('3', '婚神星', 'main', [], '1804 年發現的第三顆小行星。', 'The third asteroid discovered, in 1804.'),
    ('7', '虹神星', 'main', [], '主帶明亮的 S 型小行星,肉眼勉強可見的候選。', 'A bright S-type main-belt asteroid.'),
    ('6', '韶神星', 'main', [], '被認為是許多普通球粒隕石的母體。', 'Thought to be a parent body of many ordinary chondrite meteorites.'),
    ('15', '司法星', 'main', [], '主帶最大的 S 型小行星之一。', 'One of the largest S-type asteroids.'),
    ('704', '', 'main', ['Interamnia'], '主帶體積第五大左右的大型小行星,接近球形。', 'One of the largest main-belt asteroids, nearly round.'),
    ('87', '林神星', 'main', [], '有兩顆小衛星的大型 C 型小行星。', 'A large C-type asteroid with two small moons.'),
    ('511', '', 'main', [], '主帶最大的小行星之一,形狀不規則。', 'One of the largest main-belt asteroids.'),
    ('16', '靈神星', 'mission', ['16 Psyche', 'Psyche'], '富含金屬的大型小行星,NASA 靈神星號 2023 年發射、預計 2029 年抵達。', 'A large metal-rich asteroid; NASA Psyche launched in 2023 and arrives in 2029.'),
    ('433', '愛神星', 'mission', ['433 Eros'], '第一顆被探測器進入軌道並著陸的小行星(NEAR 舒梅克號,2000–2001)。', 'First asteroid orbited and landed on by a spacecraft (NEAR Shoemaker, 2000-2001).'),
    ('951', '加斯普拉', 'mission', ['951 Gaspra'], '伽利略號 1991 年飛掠,是第一顆被近距離拍攝的小行星。', 'First asteroid imaged up close, by Galileo in 1991.'),
    ('243', '艾達', 'mission', ['243 Ida'], '伽利略號 1993 年發現它有衛星艾達(Dactyl)。', 'Galileo found its moon Dactyl in 1993.'),
    ('253', '瑪蒂爾德', 'mission', ['253 Mathilde'], 'NEAR 舒梅克號 1997 年飛掠的黑色 C 型小行星。', 'A dark C-type asteroid flown past by NEAR Shoemaker in 1997.'),
    ('21', '盧特西亞', 'mission', ['Lutetia'], '羅塞塔號 2010 年飛掠。', 'Flown past by Rosetta in 2010.'),
    ('2867', '斯坦因斯', 'mission', ['Steins'], '羅塞塔號 2008 年飛掠,形狀像一顆鑽石。', 'Flown past by Rosetta in 2008; shaped like a diamond.'),
    ('9969', '布萊葉', 'mission', ['9969 Braille'], '深空一號 1999 年飛掠。', 'Flown past by Deep Space 1 in 1999.'),
    ('25143', '糸川', 'mission', ['25143 Itokawa'], '日本隼鳥號 2005 年造訪,2010 年把樣本帶回地球,是第一次小行星取樣返回。', 'Visited by Hayabusa in 2005; samples returned in 2010 — the first asteroid sample return.'),
    ('162173', '龍宮', 'mission', ['Ryugu'], '隼鳥 2 號 2018–2019 年造訪並取樣,樣本 2020 年返回地球。', 'Visited and sampled by Hayabusa2 in 2018-19; samples returned in 2020.'),
    ('101955', '貝努', 'mission', ['Bennu'], 'OSIRIS-REx 2018–2021 年造訪並取樣,樣本 2023 年送回地球。', 'OSIRIS-REx visited and sampled it in 2018-21; samples returned in 2023.'),
    ('65803', '迪迪莫斯', 'mission', ['Didymos'], '雙小行星系統,DART 2022 年撞擊它的衛星迪莫弗斯,成功改變其軌道。', 'A binary asteroid; DART hit its moon Dimorphos in 2022 and changed its orbit.'),
    ('152830', '丁金內什', 'mission', ['152830 Dinkinesh'], '露西號 2023 年飛掠,發現它其實是一對接觸雙小行星。', 'Lucy flew past in 2023 and found a contact-binary moon.'),
    ('52246', '唐納德約翰森', 'mission', ['52246 Donaldjohanson'], '露西號 2025 年飛掠。', 'Flown past by Lucy in 2025.'),
    ('3548', '歐律巴忒斯', 'trojan', ['3548 Eurybates'], '木星特洛伊小行星,露西號的目標。', 'A Jupiter Trojan targeted by Lucy.'),
    ('15094', '波呂墨勒', 'trojan', ['15094 Polymele'], '木星特洛伊小行星,露西號的目標。', 'A Jupiter Trojan targeted by Lucy.'),
    ('11351', '琉卡斯', 'trojan', ['11351 Leucus'], '木星特洛伊小行星,自轉極慢,露西號的目標。', 'A very slowly rotating Jupiter Trojan targeted by Lucy.'),
    ('21900', '俄魯斯', 'trojan', ['21900 Orus'], '木星特洛伊小行星,露西號的目標。', 'A Jupiter Trojan targeted by Lucy.'),
    ('617', '帕特羅克洛斯', 'trojan', ['617 Patroclus'], '木星特洛伊雙小行星,露西號最後的目標。', 'A binary Jupiter Trojan; Lucy final target.'),
    ('624', '赫克托耳', 'trojan', [], '最大的木星特洛伊小行星之一,形狀細長。', 'One of the largest Jupiter Trojans; elongated.'),
    ('588', '阿基里斯', 'trojan', [], '第一顆被發現的木星特洛伊小行星(1906)。', 'The first Jupiter Trojan found (1906).'),
    ('469219', '卡莫奧阿萊瓦', 'mission', ['469219 Kamoʻoalewa', 'Kamo'], '可能是月球碎片的準衛星,天問二號預計造訪。', 'A quasi-satellite that may be lunar debris; Tianwen-2 is headed there.'),
    ('2001 CC21', '2001 CC21', 'mission', ['2001 CC21'], '近地小行星 Torifune;任務資料庫收錄它為飛掠目標。', 'Near-Earth asteroid Torifune, listed as a flyby target in the mission database.'),
    ('1998 KY26', '1998 KY26', 'mission', ['1998 KY26'], '隼鳥 2 號延伸任務預定 2031 年飛掠的快速自轉小行星。', 'A tiny fast rotator that Hayabusa2 extended mission will visit in 2031.'),
    ('4179', '圖塔蒂斯', 'mission', ['4179 Toutatis'], '嫦娥二號 2012 年近距離飛掠的近地小行星,自轉混亂翻滾。', 'Flown past by Chang e 2 in 2012; it tumbles chaotically.'),
    ('99942', '阿波菲斯', 'neo', ['Apophis'], '2029 年 4 月 13 日將從地球附近飛過:距地心約 3.8 萬公里(離地表約 3.2 萬公里),比同步衛星軌道還近,肉眼可見;不會撞地球。', 'On 13 April 2029 it passes about 38,000 km from Earth\'s center (about 32,000 km above the surface), inside the geostationary ring and visible to the naked eye; no impact.'),
    ('1566', '伊卡魯斯', 'neo', [], '近日點進到水星軌道內,以希臘神話飛向太陽的人物命名。', 'Dips inside Mercury orbit at perihelion.'),
    ('1862', '阿波羅', 'neo', [], '阿波羅型近地小行星的原型。', 'Prototype of the Apollo-class near-Earth asteroids.'),
    ('2062', '阿登', 'neo', [], '阿登型近地小行星的原型,軌道比地球小。', 'Prototype of the Aten class.'),
    ('1221', '阿莫爾', 'neo', [], '阿莫爾型近地小行星的原型,會靠近但不穿越地球軌道。', 'Prototype of the Amor class.'),
    ('1036', '加尼米德(小行星)', 'neo', [], '最大的近地小行星,直徑約 35 公里。', 'The largest near-Earth asteroid, about 35 km across.'),
    ('3200', '法厄同', 'neo', [], '雙子座流星雨的母體,近日點非常近太陽。', 'Parent body of the Geminid meteor shower.'),
    ('1620', '地理星', 'neo', [], '細長的近地小行星,2013 年近距離掠過地球。', 'An elongated near-Earth asteroid.'),
    ('4660', '涅柔斯', 'neo', [], '曾是太空船造訪的候選目標。', 'Once a candidate spacecraft target.'),
    ('3122', '佛羅倫斯', 'neo', [], '2017 年近距離飛掠地球的大型近地小行星(約 4.5 公里),有兩顆衛星。', 'A large near-Earth asteroid with two moons.'),
    ('367943', '杜恩德', 'neo', [], '2012 DA14:2013 年 2 月飛到離地表約 2.8 萬公里處。', '2012 DA14: passed about 28,000 km above Earth\'s surface in Feb 2013.'),
    ('1685', '托羅', 'neo', [], '與地球保持軌道共振的近地小行星。', 'A near-Earth asteroid in resonance with Earth.'),
    ('2101', '阿多尼斯', 'neo', [], '1936 年發現的近地小行星,曾和地球擦身而過。', 'A near-Earth asteroid discovered in 1936.'),
    ('69230', '赫耳墨斯', 'neo', [], '1937 年與地球擦身而過後「失蹤」,2003 年才重新找到。', 'Lost after a 1937 close pass and recovered in 2003.'),
    ('2024 YR4', '2024 YR4', 'neo', [], '2024 年底發現,一度被評為有撞地球機率,後排除;後來對月球仍有約 4% 的 2032 年撞擊機率。', 'Found in late 2024; Earth impact was ruled out, a small lunar-impact chance in 2032 remained.'),
    ('2010 TK7', '2010 TK7', 'neo', [], '第一顆被發現的地球特洛伊小行星,與地球共用軌道。', 'The first known Earth Trojan.'),
    ('163693', '阿提拉', 'neo', [], '第一顆被發現的完全在地球軌道內側的小行星。', 'First asteroid found entirely inside Earth orbit.'),
    ('29075', '1950 DA', 'neo', [], '2880 年有微小撞擊機率的近地小行星,自轉快到快要解體。', 'A near-Earth asteroid spinning near its breakup limit.'),
    ('486958', '阿羅科斯', 'mission', ['Arrokoth'], '古柏帶天體,新視野號 2019 年元旦飛掠,是人類近距離看過最遠的天體。兩塊壓扁的天體輕輕黏在一起,45 億年來幾乎沒變過。', 'A Kuiper Belt object flown past by New Horizons on New Year\'s Day 2019, the most distant object ever seen up close: two flattened bodies gently joined, almost unchanged for 4.5 billion years.'),
    ('90377', '賽德娜', 'famous', [], '遠在柯伊伯帶之外的偏遠天體,軌道週期約一萬一千年。', 'A distant object with a ~11,000-year orbit.'),
]

DIAM = {'486958': 18.3}      # SBDB 沒有直徑的:阿羅科斯等體積直徑(新視野號量測,全長約 36 公里)


def get(url, q):
    req = urllib.request.Request(url + '?' + urllib.parse.urlencode(q), headers={'User-Agent': 'satellite-tracker-prefetch'})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode('utf-8'))


def num(x):
    try:
        return float(x)
    except Exception:
        return None


def main():
    missions = json.load(open(os.path.join(ROOT, 'data', 'missions.json'), encoding='utf-8'))['missions']
    by_body = {}
    for m in missions:
        for t in m.get('targets', []):
            by_body.setdefault(t['body'], set()).add(m['launch_tag'])
    out = []
    for sstr, zh, grp, alias, dz, de in A:
        try:
            j = get(SBDB, {'sstr': sstr, 'phys-par': '1', 'full-prec': '1'})
        except Exception as e:
            print('跳過', sstr, e); continue
        if 'orbit' not in j:
            print('沒有軌道', sstr, j.get('message')); continue
        el = {e['name']: num(e['value']) for e in j['orbit']['elements']}
        ph = {p['name']: num(p['value']) for p in (j.get('phys_par') or [])}
        phs = {p['name']: p['value'] for p in (j.get('phys_par') or [])}
        o = j['object']
        if el.get('e') is None or el.get('q') is None or el['e'] >= 1:
            print('不是橢圓', sstr); continue
        tags = sorted(set(t for a in alias for t in by_body.get(a, [])))
        out.append({
            'id': 'A' + re.sub(r'[^A-Za-z0-9]+', '_', o['des']).strip('_'), 'des': o['des'], 'name': o['fullname'].strip(), 'name_zh': zh, 'group': grp,
            'cls': (o.get('orbit_class') or {}).get('name'),
            'orbit': {'epoch': num(j['orbit']['epoch']), 'q': el['q'], 'e': el['e'], 'i': el['i'], 'om': el['om'], 'w': el['w'], 'tp': el['tp']},
            'mag': {'H': ph.get('H'), 'G': ph.get('G')},
            'diam_km': ph.get('diameter') or DIAM.get(sstr), 'rot_h': ph.get('rot_per'), 'albedo': ph.get('albedo'), 'spec': phs.get('spec_T') or phs.get('spec_B'),
            'moid_au': num(j['orbit'].get('moid')), 'period_yr': round(el['per'] / 365.25, 2) if el.get('per') else None,
            'alias': alias, 'missions': tags, 'desc_zh': dz, 'desc_en': de,
        })
        print('OK', o['fullname'].strip(), 'e=%.3f' % el['e'], 'D=', ph.get('diameter'))
        time.sleep(0.4)
    # 未來 10 年最接近地球(月距 0.00257 AU 的 ~20 倍以內)
    today = datetime.date.today()
    appr = []
    try:
        j = get(CAD, {'dist-max': '0.02', 'date-min': today.isoformat(), 'date-max': (today.replace(year=today.year + 10)).isoformat(), 'sort': 'dist', 'limit': '25', 'fullname': 'true', 'diameter': 'true'})
        f = j['fields']
        for r in j['data']:
            d = dict(zip(f, r))
            appr.append({'des': d['des'], 'name': (d['fullname'] or d['des']).strip(), 'jd': num(d['jd']), 'cd': d['cd'], 'dist_au': num(d['dist']), 'v_kms': num(d['v_rel']), 'h': num(d['h']), 'diam_km': num(d['diameter'])})
        print('接近表', len(appr))
    except Exception as e:
        print('CAD 失敗', e)
    json.dump({'version': 1, 'source': 'JPL SBDB + CAD', 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'asteroids': out, 'approaches': appr}, open(DEST, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('寫入', DEST, len(out))


if __name__ == '__main__':
    main()
