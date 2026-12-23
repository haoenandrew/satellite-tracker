#!/usr/bin/env python3
"""向 JPL Small-Body Database 取得精選彗星的軌道要素與星等參數 → data/comets.json。
來源:https://ssd-api.jpl.nasa.gov/sbdb.api(免費、免金鑰)。
軌道是 JPL 解的「二體近似」:離元期(epoch)愈遠,位置誤差愈大;週期彗星受行星攝動,數十年以外只是示意。
任務關聯:比對 data/missions.json 的 targets.body(例如「67P/Churyumov–Gerasimenko」的編號 67P)。
用法:python scripts/solar/fetch_comets.py
"""
import json
import os
import re
import time
import urllib.parse
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DEST = os.path.join(ROOT, 'data', 'comets.json')
API = 'https://ssd-api.jpl.nasa.gov/sbdb.api'

# (sstr, 分類, 中文名, 英文簡介, 中文簡介, 流星雨中文, 流星雨英文)
# 分類:great 歷史大彗星 / probe 探測器造訪 / shower 流星雨母體 / visitor 星際訪客 / recent 近年亮彗星
C = [
    ('1P', 'great', '哈雷彗星', 'The most famous periodic comet, back every 75-76 years; the five-spacecraft "Halley Armada" flew past it in 1986.',
     '最著名的週期彗星,每 75–76 年回歸一次;1986 年五艘探測器組成「哈雷艦隊」近距離飛掠。', '獵戶座流星雨(10 月)、寶瓶座 η 流星雨(5 月)', 'Orionids (Oct), Eta Aquariids (May)'),
    ('C/1995 O1', 'great', '海爾-波普彗星', 'Comet Hale-Bopp: visible to the naked eye for about 18 months in 1996-97, one of the most widely observed comets.',
     '海爾-波普彗星:1996–97 年肉眼可見約 18 個月,是被最多人看過的大彗星之一。', '', ''),
    ('C/1996 B2', 'great', '百武彗星', 'Comet Hyakutake passed only 0.1 AU from Earth in March 1996 and grew a tail across much of the sky.',
     '百武彗星:1996 年 3 月只離地球 0.1 天文單位,彗尾橫跨大半個天空。', '', ''),
    ('C/2006 P1', 'great', '麥克諾特彗星', 'Comet McNaught, the "Great Comet of 2007", brighter than Venus with a huge dust tail seen from the southern hemisphere.',
     '麥克諾特彗星:2007 年的「大彗星」,亮度勝過金星,南半球可見巨大的塵埃尾。', '', ''),
    ('C/2020 F3', 'great', '新智彗星 (NEOWISE)', 'Comet NEOWISE, the bright naked-eye comet of July 2020.',
     '新智彗星:2020 年 7 月肉眼可見的亮彗星。', '', ''),
    ('C/2023 A3', 'great', '紫金山-阿特拉斯彗星', 'Comet Tsuchinshan-ATLAS, bright in the evening sky in October 2024; its orbit will not bring it back for tens of thousands of years.',
     '紫金山-阿特拉斯彗星:2024 年 10 月在傍晚天空明亮可見,下次回來要等數萬年。', '', ''),
    ('C/1965 S1-A', 'great', '池谷-關彗星', 'Comet Ikeya-Seki, a Kreutz sungrazer that became visible in daylight in 1965.',
     '池谷-關彗星:克魯茲族掠日彗星,1965 年白天也看得到。', '', ''),
    ('C/2011 W3', 'great', '洛夫喬伊彗星 (2011)', 'Comet Lovejoy survived a pass through the Sun\'s corona in December 2011.',
     '洛夫喬伊彗星:2011 年 12 月穿過太陽日冕後存活下來。', '', ''),
    ('C/2012 S1', 'great', 'ISON 彗星', 'Comet ISON was hyped as the "comet of the century" but disintegrated near the Sun in November 2013.',
     'ISON 彗星:曾被期待為「世紀彗星」,2013 年 11 月在太陽附近解體。', '', ''),
    ('C/2022 E3', 'recent', 'ZTF 彗星', 'Comet ZTF (C/2022 E3), a green comet visible with binoculars in early 2023, last here about 50,000 years ago.',
     'ZTF 彗星:2023 年初雙筒望遠鏡可見的綠色彗星,上次經過是約 5 萬年前。', '', ''),
    ('C/2024 G3', 'recent', 'ATLAS 彗星 (C/2024 G3)', 'Comet C/2024 G3 (ATLAS) became a bright sungrazing comet in January 2025.',
     'ATLAS 彗星 (C/2024 G3):2025 年 1 月成為明亮的掠日彗星。', '', ''),
    ('C/2025 A6', 'recent', '雷蒙彗星', 'Comet C/2025 A6 (Lemmon) reached naked-eye brightness around its perihelion on 8 November 2025.',
     '雷蒙彗星:2025 年 11 月 8 日過近日點,前後肉眼可見。', '', ''),
    ('C/2025 R3', 'recent', '泛星彗星 (C/2025 R3)', 'Comet C/2025 R3 (PANSTARRS) passed perihelion on 19 April 2026 and was bright enough to see without a telescope.',
     '泛星彗星 (C/2025 R3):2026 年 4 月 19 日過近日點,亮到不用望遠鏡就看得到。', '', ''),
    ('C/2026 A1', 'recent', 'MAPS 彗星 (C/2026 A1)', 'Comet C/2026 A1 (MAPS), a Kreutz sungrazer that broke up near the Sun on 4 April 2026.',
     'MAPS 彗星:克魯茲族掠日彗星,2026 年 4 月 4 日在太陽附近解體。', '', ''),
    ('C/2014 UN271', 'great', '伯納迪內利-伯恩斯坦彗星', 'Comet Bernardinelli-Bernstein has the largest comet nucleus known, over 100 km across; it stays beyond Saturn.',
     '伯納迪內利-伯恩斯坦彗星:已知彗核最大的彗星,直徑超過 100 公里;它不會靠近到土星以內。', '', ''),
    ('29P', 'recent', '29P 施瓦斯曼-瓦克曼 1 號彗星', 'Orbits just beyond Jupiter and erupts in sudden outbursts several times a year.',
     '在木星外側繞太陽的彗星,一年會突然爆發好幾次。', '', ''),
    ('D/1993 F2-A', 'great', '舒梅克-李維 9 號彗星', 'Comet Shoemaker-Levy 9 was torn apart by Jupiter and its fragments struck the planet in July 1994. The orbit drawn is the one before impact.',
     '舒梅克-李維 9 號彗星:被木星扯碎,1994 年 7 月碎片接連撞進木星。畫的是撞擊前的軌道。', '', ''),
    ('12P', 'recent', '龐士-布魯克斯彗星', 'Comet 12P/Pons-Brooks, a 71-year periodic comet visible in spring 2024 with its "horned" outbursts.',
     '龐士-布魯克斯彗星:週期 71 年,2024 年春天可見,爆發時像長了角。', '', ''),
    ('46P', 'recent', '沃塔寧彗星', 'Comet 46P/Wirtanen passed within 0.08 AU of Earth in December 2018 and was a naked-eye object.',
     '沃塔寧彗星:2018 年 12 月靠近地球到 0.08 天文單位,肉眼可見。', '', ''),
    ('17P', 'recent', '赫爾姆斯彗星', 'Comet 17P/Holmes brightened a million-fold in a few hours in October 2007.',
     '赫爾姆斯彗星:2007 年 10 月在幾小時內亮了約一百萬倍。', '', ''),
    ('67P', 'probe', '67P 楚留莫夫-格拉希門克彗星', 'Target of ESA\'s Rosetta; the Philae lander touched down on its nucleus in November 2014.',
     '歐洲太空總署羅塞塔號的目標;2014 年 11 月菲萊著陸器降落在它的彗核上。', '', ''),
    ('9P', 'probe', '坦普爾 1 號彗星', 'Hit by NASA\'s Deep Impact projectile in 2005 and revisited by Stardust in 2011.',
     '2005 年被深度撞擊號的撞擊器擊中,2011 年星塵號再次造訪。', '', ''),
    ('81P', 'probe', '懷爾德 2 號彗星', 'Stardust collected dust from its coma in 2004 and returned the samples to Earth in 2006.',
     '星塵號 2004 年採集它的彗髮塵埃,2006 年把樣本帶回地球。', '', ''),
    ('103P', 'probe', '哈特雷 2 號彗星', 'Visited by the EPOXI extension of Deep Impact in November 2010; its nucleus is shaped like a peanut and spews CO2 jets.',
     '2010 年 11 月被深度撞擊號延伸任務造訪;彗核像花生,會噴出二氧化碳噴流。', '', ''),
    ('19P', 'probe', '包瑞利彗星', 'Deep Space 1 flew by in 2001 and took the best close-up of a comet nucleus at the time.',
     '深空一號 2001 年飛掠,拍到當時最清楚的彗核特寫。', '', ''),
    ('21P', 'probe', '賈科比尼-津納彗星', 'The first comet visited by a spacecraft: ICE passed through its tail in September 1985.',
     '第一顆被探測器造訪的彗星:1985 年 9 月 ICE 穿過它的彗尾。', '十月天龍座流星雨', 'Draconids (Oct)'),
    ('26P', 'probe', '格里格-斯克傑利厄普彗星', 'Giotto flew past in July 1992 on its extended mission, at only about 200 km.',
     '喬托號 1992 年 7 月在延伸任務中飛掠,距離只有約 200 公里。', '', ''),
    ('2P', 'probe', '恩克彗星', 'The shortest-period comet known, orbiting the Sun every 3.3 years; parent of the Taurid meteors.',
     '已知週期最短的彗星,每 3.3 年繞太陽一圈;金牛座流星群的母體。', '金牛座流星群(10–11 月)', 'Taurids (Oct-Nov)'),
    ('73P-C', 'probe', '施瓦斯曼-瓦克曼 3 號彗星', 'Broke into dozens of fragments in 1995 and 2006; CONTOUR was meant to visit it but was lost.',
     '1995 與 2006 年碎裂成數十塊;輪廓號本來要造訪,但任務中途失敗。', '', ''),
    ('311P', 'probe', '311P/PANSTARRS', 'A "main-belt comet" with a tail; China\'s Tianwen-2 is planned to visit it after its asteroid target.',
     '會長尾巴的「主帶彗星」;中國天問二號預計在探訪小行星後造訪它。', '', ''),
    ('C/1861 G1', 'shower', '佘契爾彗星', 'Parent of the April Lyrids; it returns only about once every 400 years.',
     '4 月天琴座流星雨的母體,大約 400 年才回來一次。', '天琴座流星雨(4 月)', 'Lyrids (Apr)'),
    ('109P', 'shower', '斯威夫特-塔特爾彗星', 'Parent of the Perseids: Earth crosses its dust trail every August.',
     '英仙座流星雨的母體:地球每年 8 月穿過它留下的塵埃。', '英仙座流星雨(8 月)', 'Perseids (Aug)'),
    ('55P', 'shower', '坦普爾-塔特爾彗星', 'Parent of the Leonids, which produced meteor storms in 1833 and 1966.',
     '獅子座流星雨的母體,1833 與 1966 年曾出現流星暴。', '獅子座流星雨(11 月)', 'Leonids (Nov)'),
    ('8P', 'shower', '塔特爾彗星', 'Parent of the Ursids, seen every December.',
     '小熊座流星雨的母體,每年 12 月可見。', '小熊座流星雨(12 月)', 'Ursids (Dec)'),
    ('1I', 'visitor', '歐陌陌 (奧陌陌)', "'Oumuamua, the first known interstellar object, passed through in 2017 on a hyperbolic orbit.",
     '歐陌陌:第一個被發現的星際訪客,2017 年沿雙曲線軌道穿越太陽系。', '', ''),
    ('2I', 'visitor', '鮑里索夫彗星', '2I/Borisov, the first interstellar comet, discovered in 2019.',
     '鮑里索夫彗星:第一顆星際彗星,2019 年發現。', '', ''),
    ('3I', 'visitor', 'ATLAS 星際彗星 (3I)', '3I/ATLAS, the third interstellar object, discovered in July 2025.',
     '3I/ATLAS:第三個被發現的星際天體,2025 年 7 月發現。', '', ''),
]


def get(sstr):
    q = {'sstr': sstr, 'phys-par': '1', 'full-prec': '1'}
    req = urllib.request.Request(API + '?' + urllib.parse.urlencode(q), headers={'User-Agent': 'satellite-tracker-prefetch'})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode('utf-8'))


def num(x):
    try:
        return float(x)
    except Exception:
        return None


def main():
    missions = json.load(open(os.path.join(ROOT, 'data', 'missions.json'), encoding='utf-8'))['missions']
    by_des = {}
    for m in missions:
        for t in m.get('targets', []):
            b = t['body']
            if '/' in b:
                by_des.setdefault(b.split('/')[0], set()).add(m['launch_tag'])
    out = []
    for sstr, grp, zh, de, dz, shz, she in C:
        try:
            j = get(sstr)
        except Exception as e:
            print('跳過', sstr, e)
            continue
        if 'orbit' not in j:
            print('沒有軌道', sstr, j.get('message'))
            continue
        el = {e['name']: num(e['value']) for e in j['orbit']['elements']}
        ph = {p['name']: num(p['value']) for p in (j.get('phys_par') or [])}
        des = j['object']['des']
        key = sstr.split('-')[0] if sstr[0].isdigit() else des
        full = j['object']['fullname']
        out.append({
            'id': re.sub(r'[^A-Za-z0-9]+', '_', des).strip('_'), 'name': full, 'name_zh': zh, 'group': grp,
            'orbit': {'epoch': num(j['orbit']['epoch']), 'q': el.get('q'), 'e': el.get('e'), 'i': el.get('i'), 'om': el.get('om'), 'w': el.get('w'), 'tp': el.get('tp')},
            'mag': {'M1': ph.get('M1'), 'K1': ph.get('K1')},
            'nucleus_km': ph.get('diameter'),
            'period_yr': round(el['per'] / 365.25, 2) if el.get('per') else None,
            'shower_zh': shz, 'shower_en': she,
            'missions': sorted(by_des.get(key, [])),
            'desc_zh': dz, 'desc_en': de,
        })
        print('OK', full, 'e=%.4f' % (el.get('e') or 0), 'M1=', ph.get('M1'))
        time.sleep(0.4)
    json.dump({'version': 1, 'source': 'JPL SBDB', 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'comets': out}, open(DEST, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('寫入', DEST, len(out))


if __name__ == '__main__':
    main()
