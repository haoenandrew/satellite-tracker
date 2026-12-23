#!/usr/bin/env python3
"""整理各國火箭資料 → data/rockets.json,並向 Wikipedia / Wikimedia Commons 取得授權照片網址。
數據是依公開資料整理的「約略值」(同一型號不同構型差很多,這裡取代表構型),
'approx' 欄位列出不確定、只是示意的欄位。照片只收公有領域、CC0、CC BY、CC BY-SA,並保留作者與授權。
用法:python scripts/build_rockets.py [--no-photos]
欄位:id,name,name_zh,country,agency,status(active/retired/testing/suborbital),first,last,h(公尺),d(公尺),mass(噸),thrust(kN,海平面起飛),
      leo(公斤,低軌),reusable,crewed,stages[(name,h,d,engines,fuel)],boosters{n,h,d,engines},nose(造型),colors[body,band,accent],
      tw[台灣衛星],wiki(英文維基標題),zh,en(一句話介紹)
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DEST = os.path.join(ROOT, 'data', 'rockets.json')

W, K, G, O, S = '#f2f4f7', '#15181f', '#9aa3b2', '#d8742c', '#c9ced6'   # 白 / 黑 / 灰 / 橘 / 銀


def R(id, name, zh, country, agency, status, first, last, h, d, mass, thrust, leo, wiki, zh_txt, en_txt, stages, nose='ogive', nose_h=None,
      boosters=None, colors=(W, K, W), reusable=False, crewed=False, tw=(), approx=(), lang='en'):
    return dict(id=id, name=name, name_zh=zh, country=country, agency=agency, status=status, first=first, last=last, h=h, d=d, mass=mass, thrust=thrust, leo=leo,
                reusable=reusable, crewed=crewed, tw=list(tw), approx=list(approx), wiki=wiki, lang=lang, zh=zh_txt, en=en_txt,
                stages=[dict(name=a, h=b, d=c, engines=e, fuel=f) for a, b, c, e, f in stages], boosters=boosters, nose=nose, nose_h=nose_h, colors=list(colors))


L = []
A = L.append
# ───────────── 美國 ─────────────
A(R('juno-1', 'Juno I', '朱諾一號', 'US', 'ABMA / JPL', 'retired', 1958, 1958, 21.2, 1.78, 29, 370, 11, 'Juno I',
    '美國第一顆人造衛星探險者一號的發射火箭,由紅石飛彈加上固體小火箭組成。', 'Launched Explorer 1, the first US satellite; a Redstone missile topped with solid-fuel upper stages.',
    [('紅石飛彈', 17.5, 1.78, 'A-7 × 1', '酒精 / 液氧'), ('固體上節群', 3.7, 0.8, '固體火箭', '固體')], 'cone', 2.0, colors=(S, K, W), approx=('thrust',)))
A(R('redstone', 'Mercury-Redstone', '水星-紅石', 'US', 'NASA / ABMA', 'retired', 1960, 1961, 25.4, 1.78, 30, 350, 0, 'Mercury-Redstone Launch Vehicle',
    '送第一位美國人謝潑德做 15 分鐘次軌道飛行的火箭。', 'Flew Alan Shepard on the first US crewed suborbital flight in 1961.',
    [('紅石', 21.0, 1.78, 'A-7 × 1', '酒精 / 液氧')], 'capsule', 4.4, colors=(W, K, K), crewed=True, approx=('thrust',)))
A(R('atlas-lv3b', 'Mercury-Atlas', '水星-宇宙神', 'US', 'NASA / USAF', 'retired', 1960, 1963, 29, 3.05, 120, 1600, 1360, 'Mercury-Atlas Launch Vehicle',
    '送葛倫成為第一位環繞地球的美國人。', 'Carried John Glenn on the first US orbital flight in 1962.',
    [('宇宙神 D', 24.6, 3.05, 'MA-5 助推 × 2 + 主引擎', '煤油 / 液氧')], 'capsule', 4.4, colors=(S, K, K), crewed=True, approx=('thrust',)))
A(R('titan-ii-glv', 'Titan II GLV', '泰坦二號 (雙子星)', 'US', 'NASA / USAF', 'retired', 1964, 1966, 33.2, 3.05, 154, 1900, 3600, 'Titan II GLV',
    '把雙子星號太空人送上軌道的飛彈改裝火箭。', 'A converted ICBM that launched all ten crewed Gemini flights.',
    [('第一節', 21.4, 3.05, 'LR-87 × 2', '聯氨 / 四氧化二氮'), ('第二節', 8.0, 3.05, 'LR-91 × 1', '聯氨 / 四氧化二氮')], 'capsule', 3.8, colors=(W, K, K), crewed=True, approx=('leo',)))
A(R('saturn-ib', 'Saturn IB', '農神一B號', 'US', 'NASA', 'retired', 1966, 1975, 68, 6.6, 590, 7100, 21000, 'Saturn IB',
    '阿波羅登月前的地球軌道測試火箭,也送天空實驗室太空人上去。', 'Tested Apollo hardware in Earth orbit and carried Skylab crews.',
    [('S-IB', 24.5, 6.6, 'H-1 × 8', '煤油 / 液氧'), ('S-IVB', 17.9, 6.6, 'J-2 × 1', '液氫 / 液氧'), ('儀器艙與太空船', 17.6, 3.9, '', '')], 'les', 10.0, colors=(W, K, W), crewed=True))
A(R('saturn-v', 'Saturn V', '農神五號', 'US', 'NASA', 'retired', 1967, 1973, 110.6, 10.1, 2970, 35100, 140000, 'Saturn V',
    '人類最強大的成功火箭,把阿波羅號太空人送上月球,至今仍是最高最重的成功飛行火箭之一。', 'The rocket that took Apollo astronauts to the Moon; still among the tallest and heaviest ever flown.',
    [('S-IC 第一節', 42.1, 10.1, 'F-1 × 5', '煤油 / 液氧'), ('S-II 第二節', 24.8, 10.1, 'J-2 × 5', '液氫 / 液氧'), ('S-IVB 第三節', 17.8, 6.6, 'J-2 × 1', '液氫 / 液氧'), ('儀器艙與阿波羅', 14.0, 3.9, '', '')],
    'les', 12.0, colors=(W, K, W), crewed=True))
A(R('space-shuttle', 'Space Shuttle', '太空梭', 'US', 'NASA', 'retired', 1981, 2011, 56.1, 8.7, 2030, 30000, 27500, 'Space Shuttle',
    '第一種部分重複使用的載人太空運輸系統,飛了 135 次,建造了國際太空站。', 'The first partly reusable crewed spacecraft; 135 flights and the main builder of the ISS.',
    [('外儲箱', 46.9, 8.4, 'RS-25 × 3(在軌道器上)', '液氫 / 液氧')], 'shuttle', 9.2, boosters=dict(n=2, h=45.5, d=3.7, engines='固體火箭助推器', nose=3.0), colors=(O, W, W), reusable=True, crewed=True, approx=('thrust',)))
A(R('delta-ii', 'Delta II', '三角洲二號', 'US', 'NASA / ULA', 'retired', 1989, 2018, 38.2, 2.44, 232, None, 6100, 'Delta II',
    '發射過 GPS、火星探測車與許多地球科學衛星的長壽中型火箭。', 'Workhorse that launched GPS satellites, Mars rovers and many Earth-science missions.',
    [('第一節', 26.0, 2.44, 'RS-27A × 1', '煤油 / 液氧'), ('第二節', 5.9, 2.44, 'AJ10 × 1', '常溫推進劑')], 'ogive', 6.3, boosters=dict(n=9, h=13.0, d=1.0, engines='GEM-40 固體', nose=1.0), colors=(W, K, W)))
A(R('atlas-v', 'Atlas V', '宇宙神五號', 'US', 'ULA', 'active', 2002, None, 58.3, 3.81, 546, 10200, 18850, 'Atlas V',
    '以俄製 RD-180 引擎聞名的主力火箭,發射過火星、木星、冥王星探測器。', 'Powered by a Russian RD-180; launched Mars, Jupiter and Pluto missions.',
    [('第一節', 32.5, 3.81, 'RD-180 × 1', '煤油 / 液氧'), ('半人馬座', 12.7, 3.05, 'RL10 × 1', '液氫 / 液氧')], 'ogive', 13.1, boosters=dict(n=5, h=20.0, d=1.6, engines='AJ-60A 固體', nose=1.5), colors=(W, '#1f4fa3', W), approx=('thrust',)))
A(R('delta-iv-heavy', 'Delta IV Heavy', '三角洲四號重型', 'US', 'ULA', 'retired', 2004, 2024, 72, 5.1, 733, 9400, 28790, 'Delta IV Heavy',
    '三個核心捆在一起、全液氫推進的重型火箭;2024 年最後一次飛行。', 'Three liquid-hydrogen cores strapped together; flew for the last time in 2024.',
    [('共同核心', 40.8, 5.1, 'RS-68A × 1', '液氫 / 液氧'), ('第二節', 12.0, 5.1, 'RL10 × 1', '液氫 / 液氧')], 'ogive', 19.2, boosters=dict(n=2, h=40.8, d=5.1, engines='RS-68A', nose=5.0), colors=(O, K, W)))
A(R('falcon-1', 'Falcon 1', '獵鷹一號', 'US', 'SpaceX', 'retired', 2006, 2009, 22.25, 1.7, 38.55, 454, 670, 'Falcon 1',
    'SpaceX 的第一種火箭,2008 年第四次發射成功,是第一枚私人液體火箭入軌。', 'SpaceX\'s first rocket; its fourth flight in 2008 was the first privately built liquid rocket to reach orbit.',
    [('第一節', 15.2, 1.7, 'Merlin 1C × 1', '煤油 / 液氧'), ('第二節', 3.9, 1.7, 'Kestrel × 1', '煤油 / 液氧')], 'ogive', 3.15, colors=(W, K, W)))
A(R('antares', 'Antares', '天鵝座-安塔瑞斯', 'US', 'Northrop Grumman', 'active', 2013, None, 40.5, 3.9, 298, None, 8000, 'Antares (rocket)',
    '專門把天鵝座貨運太空船送上國際太空站的火箭。', 'Built to launch Cygnus cargo ships to the ISS.',
    [('第一節', 24.5, 3.9, 'RD-181 × 2', '煤油 / 液氧'), ('第二節', 6.0, 3.9, 'Castor 30 固體', '固體')], 'ogive', 10.0, colors=(W, K, W)))
A(R('falcon-9', 'Falcon 9 Block 5', '獵鷹九號', 'US', 'SpaceX', 'active', 2010, None, 70, 3.7, 549, 7607, 22800, 'Falcon 9',
    '第一節可以降落回收、重複飛行的火箭,把發射次數與成本都改寫了。', 'Its first stage lands and flies again, changing launch cadence and cost.',
    [('第一節', 41.2, 3.7, 'Merlin 1D × 9', '煤油 / 液氧'), ('第二節', 13.8, 3.7, 'Merlin Vac × 1', '煤油 / 液氧')], 'fairing', 15.0, colors=(W, K, W), reusable=True, crewed=True, tw=('福衛五號', '福衛八號 A')))
A(R('falcon-heavy', 'Falcon Heavy', '獵鷹重型', 'US', 'SpaceX', 'active', 2018, None, 70, 12.2, 1420, 22819, 63800, 'Falcon Heavy',
    '三個獵鷹九號第一節綁在一起,兩側助推器可降落回收。', 'Three Falcon 9 cores joined together; the side boosters land for reuse.',
    [('中央核心', 41.2, 3.7, 'Merlin 1D × 9', '煤油 / 液氧'), ('第二節', 13.8, 3.7, 'Merlin Vac × 1', '煤油 / 液氧')], 'fairing', 15.0, boosters=dict(n=2, h=44.0, d=3.7, engines='Merlin 1D × 9', nose=3.0), colors=(W, K, W), reusable=True, tw=('福衛七號 / COSMIC-2',)))
A(R('electron', 'Electron', '電子號', 'US', 'Rocket Lab', 'active', 2017, None, 18, 1.2, 12.5, 224, 300, 'Electron (rocket)',
    '小型衛星專用火箭,使用 3D 列印引擎,從紐西蘭發射。', 'A small-satellite launcher with 3D-printed engines, flown from New Zealand.',
    [('第一節', 12.0, 1.2, 'Rutherford × 9', '煤油 / 液氧'), ('第二節', 2.8, 1.2, 'Rutherford Vac × 1', '煤油 / 液氧')], 'fairing', 3.2, colors=(K, '#c0392b', K), reusable=True))
A(R('sls', 'SLS Block 1', '太空發射系統', 'US', 'NASA', 'active', 2022, None, 98, 8.4, 2610, 39100, 95000, 'Space Launch System',
    '阿提密斯登月計畫的火箭,是目前推力最大的運作中火箭之一。', 'Launches the Artemis lunar missions; among the most powerful operating rockets.',
    [('核心節', 65.0, 8.4, 'RS-25 × 4', '液氫 / 液氧'), ('臨時低溫推進節', 13.5, 5.1, 'RL10 × 1', '液氫 / 液氧')], 'les', 14.0, boosters=dict(n=2, h=54.0, d=3.7, engines='五段式固體助推器', nose=5.0), colors=(O, W, W), crewed=True, approx=('mass',)))
A(R('vulcan', 'Vulcan Centaur', '火神號', 'US', 'ULA', 'active', 2024, None, 61.6, 5.4, 546, None, 27200, 'Vulcan Centaur',
    '用液氧甲烷 BE-4 引擎取代俄製引擎的 ULA 新火箭。', 'ULA\'s new rocket with methane-fueled BE-4 engines replacing Russian ones.',
    [('第一節', 33.0, 5.4, 'BE-4 × 2', '甲烷 / 液氧'), ('半人馬座 V', 12.5, 5.4, 'RL10 × 2', '液氫 / 液氧')], 'fairing', 16.1, boosters=dict(n=4, h=21.0, d=1.6, engines='GEM 63XL 固體', nose=1.5), colors=(W, '#1f4fa3', W)))
A(R('new-glenn', 'New Glenn', '新格倫', 'US', 'Blue Origin', 'active', 2025, None, 98, 7, None, 17100, 45000, 'New Glenn',
    '藍色起源的大型可回收火箭,第一節用 7 具 BE-4 引擎。', 'Blue Origin\'s large reusable rocket; seven BE-4 engines on the first stage.',
    [('第一節', 57.0, 7.0, 'BE-4 × 7', '甲烷 / 液氧'), ('第二節', 17.0, 7.0, 'BE-3U × 2', '液氫 / 液氧')], 'fairing', 24.0, colors=(W, '#1b3a6b', '#1b3a6b'), reusable=True))
A(R('starship', 'Starship', '星艦', 'US', 'SpaceX', 'testing', 2023, None, 121, 9, 5000, 74000, 100000, 'SpaceX Starship',
    '完全重複使用的超重型火箭,目前最高最重、推力最大的火箭,仍在測試。', 'A fully reusable super-heavy rocket — the tallest and most powerful ever built — still in testing.',
    [('Super Heavy 助推器', 71.0, 9.0, 'Raptor × 33', '甲烷 / 液氧'), ('星艦(第二節)', 50.0, 9.0, 'Raptor × 6', '甲烷 / 液氧')], 'starship', 12.0, colors=(S, K, S), reusable=True, crewed=True, approx=('leo', 'mass')))
A(R('minotaur-i', 'Minotaur I', '米諾陶一號', 'US', 'Northrop Grumman', 'retired', 2000, 2021, 19.2, 1.67, 36.2, None, 580, 'Minotaur I',
    '用退役的民兵飛彈做成的小型火箭,發射過福衛三號。', 'A small rocket built from retired Minuteman missiles; it launched FORMOSAT-3.',
    [('M55 與 SR19', 13.0, 1.67, '固體 × 2 節', '固體'), ('Orion 上節', 3.5, 1.0, '固體 × 2 節', '固體')], 'fairing', 2.7, colors=(W, K, W), tw=('福衛三號 / COSMIC',)))
A(R('athena-i', 'Athena I', '雅典娜一號', 'US', 'Lockheed Martin', 'retired', 1995, 2001, 19, 2.4, None, None, 820, 'Athena (rocket family)',
    '發射過福衛一號的小型固體火箭,從卡納維爾角升空。', 'A small solid-fuel rocket that launched FORMOSAT-1 from Cape Canaveral.',
    [('第一節 Castor 120', 11.0, 2.36, '固體', '固體'), ('第二節 Orbus 21', 4.0, 2.36, '固體', '固體')], 'fairing', 4.0, colors=(W, K, W), tw=('福衛一號',), approx=('h', 'd')))
A(R('taurus-xl', 'Taurus XL', '金牛座 XL', 'US', 'Orbital Sciences', 'retired', 1994, 2011, 27.9, 2.36, 73, None, 1320, 'Taurus (rocket)',
    '全固體小型火箭,發射過福衛二號。', 'An all-solid-fuel small rocket that launched FORMOSAT-2.',
    [('第一節 Castor 120', 13.0, 2.36, '固體', '固體'), ('第二節', 9.0, 2.36, '固體', '固體')], 'fairing', 5.9, colors=(W, K, W), tw=('福衛二號',), approx=('h',)))
A(R('pegasus-xl', 'Pegasus XL', '飛馬座 XL', 'US', 'Orbital Sciences / Northrop Grumman', 'retired', 1990, 2026, 17.6, 1.28, 23.1, 726, 450, 'Northrop Grumman Pegasus',
    '從飛機肚子底下丟出來再點火的火箭。', 'A winged rocket dropped from an airliner before ignition.',
    [('第一節 Orion 50SXL', 10.3, 1.28, 'Orion 50SXL × 1', '固體'), ('第二節 Orion 50XL', 3.1, 1.28, 'Orion 50XL × 1', '固體'), ('第三節 Orion 38', 1.3, 0.97, 'Orion 38 × 1', '固體')], 'fairing', 2.1, colors=(W, '#1d4f91', W)))
A(R('alpha', 'Firefly Alpha', '螢火蟲 阿爾法', 'US', 'Firefly Aerospace', 'active', 2021, None, 29, 1.82, 54, 736, 1030, 'Firefly Alpha',
    '碳纖維箭體的小型火箭,接到通知 27 小時內就能發射。', 'A carbon-composite small launcher that once flew 27 hours after getting the order.',
    [('第一節', 18.0, 1.82, 'Reaver × 4', '煤油 / 液氧'), ('第二節', 6.0, 1.82, 'Lightning × 1', '煤油 / 液氧')], 'fairing', 5.0, colors=('#20252c', '#e2662b', W)))
# ───────────── 蘇聯 / 俄羅斯 ─────────────
A(R('sputnik-8k71ps', 'Sputnik 8K71PS', '衛星號 (8K71PS)', 'RU', 'OKB-1', 'retired', 1957, 1957, 29.2, 2.95, 267, 3900, 500, 'Sputnik (rocket)',
    '史普尼克一號的發射火箭,由 R-7 洲際飛彈改造,開啟太空時代。', 'Launched Sputnik 1 in 1957 — an R-7 ICBM modified to open the Space Age.',
    [('核心節', 25.0, 2.95, 'RD-108 × 1', '煤油 / 液氧')], 'cone', 4.2, boosters=dict(n=4, h=19.0, d=2.7, engines='RD-107', nose=3.0), colors=(G, K, G), approx=('thrust',)))
A(R('vostok-k', 'Vostok-K', '東方號', 'RU', 'OKB-1', 'retired', 1960, 1964, 38.2, 2.95, 287, None, 4725, 'Vostok-K',
    '把加加林送上太空、第一位進入太空的人類的火箭。', 'Launched Yuri Gagarin, the first human in space, in 1961.',
    [('核心節', 28.0, 2.95, 'RD-108 × 1', '煤油 / 液氧'), ('第三節', 2.8, 2.6, 'RD-0109', '煤油 / 液氧')], 'cone', 7.4, boosters=dict(n=4, h=19.0, d=2.7, engines='RD-107', nose=3.0), colors=(G, K, G), crewed=True))
A(R('voskhod', 'Voskhod 11A57', '上升號', 'RU', 'OKB-1', 'retired', 1963, 1976, 44.6, 2.95, 298, None, 5900, 'Voskhod (rocket)',
    '送多人太空船上升號上去,也完成第一次太空漫步。', 'Launched the multi-crew Voskhod spacecraft, including the first spacewalk in 1965.',
    [('核心節', 28.0, 2.95, 'RD-108', '煤油 / 液氧'), ('第三節', 8.0, 2.6, 'RD-0110', '煤油 / 液氧')], 'cone', 8.6, boosters=dict(n=4, h=19.0, d=2.7, engines='RD-107', nose=3.0), colors=(G, K, G), crewed=True))
A(R('n1', 'N1', 'N1 登月巨獸', 'RU', 'OKB-1 (Korolev / Mishin)', 'retired', 1969, 1972, 105.3, 17, 2750, 45400, 95000, 'N1 (rocket)',
    '蘇聯的登月巨型火箭,第一節用 30 具引擎;四次發射都失敗,計畫取消。', 'The Soviet Moon rocket with 30 first-stage engines; all four launches failed and the programme was cancelled.',
    [('第一節 (Block A)', 30.0, 17.0, 'NK-15 × 30', '煤油 / 液氧'), ('第二節 (Block B)', 20.0, 12.0, 'NK-15V × 8', '煤油 / 液氧'), ('第三節 (Block V)', 14.0, 7.6, 'NK-21 × 4', '煤油 / 液氧'), ('登月組合', 26.0, 4.0, '', '')],
    'les', 15.0, colors=(W, K, K), approx=('thrust',)))
A(R('proton-k', 'Proton-K', '質子號 K', 'RU', 'Khrunichev', 'retired', 1967, 2012, 53, 4.15, 700, None, 19760, 'Proton-K',
    '發射過禮炮與和平號太空站模組的重型火箭,使用有毒推進劑。', 'Launched Salyut and Mir station modules; burns toxic propellants.',
    [('第一節', 21.2, 7.4, 'RD-253 × 6', '偏二甲肼 / 四氧化二氮'), ('第二節', 14.0, 4.15, 'RD-0210 × 3', '偏二甲肼 / 四氧化二氮'), ('第三節', 6.5, 4.15, 'RD-0213', '偏二甲肼 / 四氧化二氮')], 'ogive', 11.3, colors=(W, '#7a8a99', W), approx=('mass',)))
A(R('soyuz-u', 'Soyuz-U', '聯盟號 U', 'RU', 'TsSKB-Progress', 'retired', 1973, 2017, 51.1, 2.95, 308, 4100, 7050, 'Soyuz-U',
    '服役 40 多年的載人與貨運火箭,是人類歷史上發射次數最多的火箭系列之一。', 'Flew for over four decades; one of the most-launched rocket types in history.',
    [('核心節', 28.0, 2.95, 'RD-108A', '煤油 / 液氧'), ('第三節', 6.7, 2.66, 'RD-0110', '煤油 / 液氧')], 'les', 14.0, boosters=dict(n=4, h=19.6, d=2.68, engines='RD-107A', nose=3.4), colors=(G, K, '#5a8a5e'), crewed=True))
A(R('energia', 'Energia', '能源號', 'RU', 'NPO Energia', 'retired', 1987, 1988, 58.7, 7.75, 2400, 34800, 100000, 'Energia (rocket)',
    '蘇聯的重型火箭,1988 年把無人暴風雪號太空梭送上軌道。', 'The Soviet heavy-lift rocket that put the uncrewed Buran shuttle in orbit in 1988.',
    [('核心節', 58.7, 7.75, 'RD-0120 × 4', '液氫 / 液氧')], 'cone', 4.0, boosters=dict(n=4, h=38.0, d=3.9, engines='RD-170', nose=5.0), colors=(O, W, W), approx=('thrust',)))
A(R('zenit-2', 'Zenit-2', '天頂號 2', 'RU', 'Yuzhnoye', 'retired', 1985, 2017, 57, 3.9, 459, 7900, 13740, 'Zenit-2',
    '烏克蘭設計的全自動化火箭,也是海上發射計畫的主力。', 'Ukrainian-built; the workhorse of the Sea Launch programme.',
    [('第一節', 32.9, 3.9, 'RD-171 × 1', '煤油 / 液氧'), ('第二節', 10.4, 3.9, 'RD-120', '煤油 / 液氧')], 'fairing', 13.7, colors=(W, '#c0392b', W)))
A(R('soyuz-fg', 'Soyuz-FG', '聯盟號 FG', 'RU', 'TsSKB-Progress', 'retired', 2001, 2019, 49.5, 2.95, 305, 4100, 7200, 'Soyuz-FG',
    '2019 年前接送國際太空站太空人的火箭。', 'Carried ISS crews until 2019.',
    [('核心節', 27.8, 2.95, 'RD-108A', '煤油 / 液氧'), ('第三節', 6.7, 2.66, 'RD-0110', '煤油 / 液氧')], 'les', 15.0, boosters=dict(n=4, h=19.6, d=2.68, engines='RD-107A', nose=3.4), colors=(G, K, '#5a8a5e'), crewed=True))
A(R('proton-m', 'Proton-M', '質子號 M', 'RU', 'Khrunichev', 'active', 2001, None, 58.2, 4.15, 705, 10000, 23000, 'Proton-M',
    '質子號的改良型,仍在發射大型通訊衛星。', 'The upgraded Proton, still launching large communications satellites.',
    [('第一節', 21.2, 7.4, 'RD-276 × 6', '偏二甲肼 / 四氧化二氮'), ('第二節', 14.0, 4.15, 'RD-0210 × 3', '偏二甲肼 / 四氧化二氮'), ('第三節', 6.5, 4.15, 'RD-0213', '偏二甲肼 / 四氧化二氮')], 'fairing', 14.0, colors=(W, '#7a8a99', W)))
A(R('soyuz-2-1b', 'Soyuz-2.1b', '聯盟號 2.1b', 'RU', 'TsSKB-Progress', 'active', 2006, None, 46.3, 2.95, 312, 4100, 8200, 'Soyuz-2.1b',
    '數位控制的新一代聯盟號,現役主力。', 'The digitally controlled modern Soyuz; Russia\'s workhorse today.',
    [('核心節', 27.8, 2.95, 'RD-108A', '煤油 / 液氧'), ('第三節', 6.7, 2.66, 'RD-0124', '煤油 / 液氧')], 'fairing', 11.0, boosters=dict(n=4, h=19.6, d=2.68, engines='RD-107A', nose=3.4), colors=(G, K, '#5a8a5e')))
A(R('angara-a5', 'Angara A5', '安加拉 A5', 'RU', 'Khrunichev', 'active', 2014, None, 55.4, 3.6, 773, 9600, 24500, 'Angara A5',
    '俄羅斯新一代重型火箭,使用無毒煤油與液氧。', 'Russia\'s new heavy-lift rocket using non-toxic kerosene and liquid oxygen.',
    [('核心節', 30.0, 3.6, 'RD-191 × 1', '煤油 / 液氧'), ('第二節', 10.0, 3.6, 'RD-0124A', '煤油 / 液氧')], 'fairing', 15.4, boosters=dict(n=4, h=25.0, d=2.9, engines='RD-191', nose=3.0), colors=(W, '#c0392b', W), approx=('mass',)))
# ───────────── 歐洲 ─────────────
A(R('diamant-a', 'Diamant A', '鑽石號 A', 'EU', 'CNES', 'retired', 1965, 1967, 18.9, 1.4, 18, None, 80, 'Diamant',
    '法國第一枚入軌火箭,法國成為世界第三個自力發射衛星的國家。', 'France\'s first orbital rocket, making it the third nation to launch its own satellite.',
    [('第一節 Émeraude', 10.5, 1.4, '液體', '硝酸 / 煤油'), ('第二節 Topaze', 3.8, 0.8, '固體', '固體'), ('第三節 Rubis', 1.2, 0.6, '固體', '固體')], 'cone', 3.4, colors=(W, '#1f4fa3', W), approx=('mass',)))
A(R('europa', 'Europa', '歐羅巴號', 'EU', 'ELDO', 'retired', 1964, 1971, 31.7, 3.05, 105, None, 1000, 'Europa (rocket)',
    '歐洲早期多國合作火箭,發射屢次失敗,促成後來的歐洲太空總署與阿麗安。', 'An early multinational rocket whose failures led to ESA and Ariane.',
    [('藍色閃電', 18.4, 3.05, 'RZ.2 × 2', '煤油 / 液氧'), ('第二節 Coralie', 5.8, 3.05, '液體', '常溫推進劑'), ('第三節 Astris', 4.0, 3.05, '液體', '常溫推進劑')], 'ogive', 3.5, colors=(W, K, W), approx=('leo', 'mass')))
A(R('ariane-1', 'Ariane 1', '阿麗安 1', 'EU', 'ESA / Arianespace', 'retired', 1979, 1986, 47.4, 3.8, 208, 2445, None, 'Ariane 1',
    '歐洲自己的商業發射火箭,1979 年首飛。', 'Europe\'s first independent commercial launcher, debuting in 1979.',
    [('第一節', 18.4, 3.8, 'Viking 5 × 4', '偏二甲肼 / 四氧化二氮'), ('第二節', 11.6, 2.6, 'Viking 4 × 1', '偏二甲肼 / 四氧化二氮'), ('第三節', 9.8, 2.6, 'HM7', '液氫 / 液氧')], 'ogive', 7.6, colors=(W, '#1f4fa3', W)))
A(R('ariane-4', 'Ariane 4', '阿麗安 4', 'EU', 'ESA / Arianespace', 'retired', 1988, 2003, 58.4, 3.8, 470, None, None, 'Ariane 4',
    '商業衛星發射市場的長青樹,飛了 116 次。', 'The long-lived commercial workhorse, flown 116 times.',
    [('第一節', 24.0, 3.8, 'Viking 5C × 4', '偏二甲肼 / 四氧化二氮'), ('第二節', 11.6, 2.6, 'Viking 4B', '偏二甲肼 / 四氧化二氮'), ('第三節', 11.0, 2.6, 'HM7B', '液氫 / 液氧')], 'fairing', 10.0, boosters=dict(n=4, h=18.6, d=1.1, engines='PAL 液體助推', nose=1.5), colors=(W, '#1f4fa3', W), approx=('h',)))
A(R('ariane-5', 'Ariane 5 ECA', '阿麗安 5', 'EU', 'ESA / Arianespace', 'retired', 1996, 2023, 53, 5.4, 780, None, 21000, 'Ariane 5',
    '把詹姆斯·韋伯太空望遠鏡送上太空的火箭。', 'The rocket that launched the James Webb Space Telescope.',
    [('主核心節', 30.0, 5.4, 'Vulcain 2 × 1', '液氫 / 液氧'), ('第二節', 4.5, 5.4, 'HM7B', '液氫 / 液氧')], 'fairing', 17.0, boosters=dict(n=2, h=31.0, d=3.05, engines='固體助推器', nose=3.0), colors=(W, '#1f4fa3', W), approx=('h',)))
A(R('vega', 'Vega', '織女星', 'EU', 'ESA / Avio', 'retired', 2012, 2024, 29.9, 3, 137, None, 1500, 'Vega (rocket)',
    '義大利主導的小型火箭,四節大多固體燃料。', 'An Italian-led small launcher with mostly solid-fuel stages.',
    [('P80 第一節', 11.2, 3.0, '固體', '固體'), ('Zefiro 23', 8.5, 1.9, '固體', '固體'), ('Zefiro 9', 4.2, 1.9, '固體', '固體'), ('AVUM', 1.7, 1.9, '液體', '常溫推進劑')], 'fairing', 4.3, colors=(W, '#1f4fa3', W)))
A(R('vega-c', 'Vega-C', '織女星 C', 'EU', 'ESA / Avio', 'active', 2022, None, 35, 3.4, 210, None, 2300, 'Vega-C',
    '織女星的增強型,第一節換成更大的 P120C。', 'An enhanced Vega with the larger P120C first stage.',
    [('P120C 第一節', 13.5, 3.4, '固體', '固體'), ('Zefiro 40', 8.4, 2.3, '固體', '固體'), ('Zefiro 9', 4.2, 1.9, '固體', '固體'), ('AVUM+', 1.7, 1.9, '液體', '常溫推進劑')], 'fairing', 7.0, colors=(W, '#1f4fa3', W)))
A(R('ariane-6', 'Ariane 6 (A64)', '阿麗安 6', 'EU', 'ESA / ArianeGroup', 'active', 2024, None, 63, 5.4, 860, None, 21650, 'Ariane 6',
    '歐洲新一代主力火箭,可點燃兩次的第二節支援多衛星任務。', 'Europe\'s new workhorse with a restartable upper stage for multi-satellite missions.',
    [('第一節', 33.0, 5.4, 'Vulcain 2.1 × 1', '液氫 / 液氧'), ('第二節', 11.0, 5.4, 'Vinci × 1', '液氫 / 液氧')], 'fairing', 19.0, boosters=dict(n=4, h=22.0, d=3.4, engines='P120C 固體', nose=1.5), colors=(W, '#1f4fa3', W), approx=('mass',)))
# ───────────── 中國 ─────────────
A(R('spectrum', 'Spectrum', '光譜號', 'EU', 'Isar Aerospace', 'active', 2025, None, 28, 2, None, 675, 1000, 'Spectrum (small-lift rocket)',
    '德國新創公司的小型火箭,2026 年從挪威把衛星送上軌道。', 'A small launcher from a German start-up that reached orbit from Norway in 2026.',
    [('第一節', 17.5, 2.0, 'Aquila × 9', '丙烷 / 液氧'), ('第二節', 5.5, 2.0, 'Aquila Vac × 1', '丙烷 / 液氧')], 'fairing', 5.0, colors=(W, K, W)))
A(R('cz-1', 'Long March 1', '長征一號', 'CN', 'CALT', 'retired', 1970, 1971, 29.5, 2.25, 81.6, None, 300, 'Long March 1',
    '1970 年把東方紅一號送上軌道,中國成為世界第五個自力發射衛星的國家。', 'Launched Dongfanghong-1 in 1970, making China the fifth nation to orbit its own satellite.',
    [('第一節', 17.0, 2.25, 'YF-2A × 4', '偏二甲肼 / 四氧化二氮'), ('第二節', 7.0, 2.25, 'YF-3', '偏二甲肼 / 四氧化二氮'), ('第三節 (固體)', 2.5, 0.77, '固體', '固體')], 'cone', 3.0, colors=(W, '#c0392b', W)))
A(R('cz-2c', 'Long March 2C', '長征二號丙', 'CN', 'CALT', 'active', 1975, None, 43, 3.35, 233, 2800, 3850, 'Long March 2C',
    '返回式衛星與大量低軌衛星的主力。', 'Workhorse for recoverable satellites and many low-orbit launches.',
    [('第一節', 22.0, 3.35, 'YF-21B × 4', '偏二甲肼 / 四氧化二氮'), ('第二節', 12.0, 3.35, 'YF-24B', '偏二甲肼 / 四氧化二氮')], 'fairing', 9.0, colors=(W, '#c0392b', W), approx=('thrust',)))
A(R('cz-4c', 'Long March 4C', '長征四號丙', 'CN', 'SAST', 'active', 2006, None, 45.8, 3.35, 249, None, 4200, 'Long March 4C',
    '用於太陽同步軌道的三節式常規推進火箭。', 'Three-stage hypergolic rocket common for sun-synchronous launches.',
    [('第一節', 24.0, 3.35, 'YF-21C × 4', '偏二甲肼 / 四氧化二氮'), ('第二節', 10.0, 3.35, 'YF-24C', '偏二甲肼 / 四氧化二氮'), ('第三節', 4.0, 2.9, 'YF-40', '偏二甲肼 / 四氧化二氮')], 'fairing', 7.8, colors=(W, '#c0392b', W), approx=('mass',)))
A(R('cz-3b', 'Long March 3B', '長征三號乙', 'CN', 'CALT', 'active', 1996, None, 56.3, 3.35, 458, None, 11500, 'Long March 3B',
    '發射北斗導航與大部分通訊衛星的主力火箭。', 'Launches most BeiDou navigation and communications satellites.',
    [('第一節', 23.0, 3.35, 'YF-21C × 4', '偏二甲肼 / 四氧化二氮'), ('第二節', 12.0, 3.35, 'YF-24E', '偏二甲肼 / 四氧化二氮'), ('第三節', 12.4, 3.0, 'YF-75 × 2', '液氫 / 液氧')], 'fairing', 9.0, boosters=dict(n=4, h=16.0, d=2.25, engines='YF-25', nose=1.5), colors=(W, '#c0392b', W)))
A(R('cz-2f', 'Long March 2F', '長征二號 F', 'CN', 'CALT', 'active', 1999, None, 58.3, 3.35, 464, 5923, 8400, 'Long March 2F',
    '神舟載人太空船的專用火箭,頂端有逃生塔。', 'The dedicated launcher for crewed Shenzhou missions, with an escape tower on top.',
    [('第一節', 23.0, 3.35, 'YF-20B × 4', '偏二甲肼 / 四氧化二氮'), ('第二節', 13.0, 3.35, 'YF-24B', '偏二甲肼 / 四氧化二氮')], 'les', 18.0, boosters=dict(n=4, h=15.0, d=2.25, engines='YF-20B', nose=1.5), colors=(W, '#c0392b', W), crewed=True))
A(R('cz-5', 'Long March 5', '長征五號 (胖五)', 'CN', 'CALT', 'active', 2016, None, 56.97, 5.0, 869, 10600, 25000, 'Long March 5',
    '中國最大的火箭,發射過嫦娥五號、天問一號與天宮空間站核心艙。', 'China\'s largest rocket; launched Chang\'e-5, Tianwen-1 and the Tiangong core module.',
    [('芯一級', 33.0, 5.0, 'YF-77 × 2', '液氫 / 液氧'), ('芯二級', 10.0, 5.0, 'YF-75D × 2', '液氫 / 液氧')], 'fairing', 13.0, boosters=dict(n=4, h=27.6, d=3.35, engines='YF-100 × 2', nose=2.0), colors=(W, '#c0392b', W)))
A(R('cz-7', 'Long March 7', '長征七號', 'CN', 'CALT', 'active', 2016, None, 53.1, 3.35, 597, 7200, 13500, 'Long March 7',
    '送天舟貨運太空船上天宮空間站的液氧煤油火箭。', 'Kerosene-LOX rocket that sends Tianzhou cargo ships to the Tiangong station.',
    [('芯一級', 28.0, 3.35, 'YF-100 × 4', '煤油 / 液氧'), ('芯二級', 10.0, 3.35, 'YF-115 × 1', '煤油 / 液氧')], 'fairing', 11.0, boosters=dict(n=4, h=27.0, d=2.25, engines='YF-100', nose=2.0), colors=(W, '#c0392b', W)))
A(R('cz-8', 'Long March 8', '長征八號', 'CN', 'CALT', 'active', 2020, None, 50.3, 3.35, 356, None, 8100, 'Long March 8',
    '為商業衛星與太陽同步軌道設計的中型火箭。', 'A medium launcher aimed at commercial and sun-synchronous missions.',
    [('芯一級', 27.0, 3.35, 'YF-100 × 2', '煤油 / 液氧'), ('芯二級', 11.0, 3.0, 'YF-75 × 2', '液氫 / 液氧')], 'fairing', 9.0, boosters=dict(n=2, h=20.0, d=2.25, engines='YF-100', nose=1.5), colors=(W, '#c0392b', W), approx=('mass',)))
A(R('zhuque-2', 'Zhuque-2', '朱雀二號', 'CN', 'LandSpace', 'active', 2022, None, 49.5, 3.35, 216, None, None, 'Zhuque-2',
    '2023 年成為全球第一枚入軌的液氧甲烷火箭。', 'In 2023 became the world\'s first methane-LOX rocket to reach orbit.',
    [('第一節', 30.0, 3.35, 'TQ-12 × 4', '甲烷 / 液氧'), ('第二節', 10.0, 3.35, 'TQ-12 + TQ-11', '甲烷 / 液氧')], 'fairing', 9.5, colors=(W, '#c0392b', S)))
A(R('zhuque-3', 'Zhuque-3', '朱雀三號', 'CN', 'LandSpace', 'active', 2025, None, 65.9, 4.5, 550, 7200, 11800, 'Zhuque-3',
    '不鏽鋼箭體的液氧甲烷火箭,第一節可以降落回收。', 'A stainless-steel methane rocket with a first stage that lands for reuse.',
    [('第一節', 43.0, 4.5, 'TQ-12A × 9', '甲烷 / 液氧'), ('第二節', 12.0, 4.5, 'TQ-15A × 1', '甲烷 / 液氧')], 'fairing', 10.9, colors=('#c9ced6', K, S), reusable=True))
# ───────────── 日本 ─────────────
A(R('lambda-4s', 'Lambda-4S', '拉姆達 4S', 'JP', 'ISAS (Tokyo Univ.)', 'retired', 1966, 1970, 16.5, 0.74, 9.4, None, 26, 'Lambda-4S',
    '1970 年把大隅號送上軌道,日本成為第四個自力發射衛星的國家。', 'Orbited Ohsumi in 1970, making Japan the fourth nation to launch its own satellite.',
    [('第一節', 8.0, 0.74, '固體', '固體'), ('第二節', 4.0, 0.74, '固體', '固體'), ('第三節與第四節', 2.5, 0.5, '固體', '固體')], 'cone', 2.0, boosters=dict(n=2, h=4.0, d=0.4, engines='固體助推', nose=0.4), colors=(W, '#c0392b', W), approx=('mass',)))
A(R('m-v', 'M-V', 'M-V', 'JP', 'ISAS / JAXA', 'retired', 1997, 2006, 30.8, 2.5, 139, None, 1800, 'M-V',
    '全固體大型火箭,發射過小行星探測器隼鳥號。', 'A large all-solid rocket that launched the Hayabusa asteroid probe.',
    [('第一節', 15.0, 2.5, '固體', '固體'), ('第二節', 7.0, 2.5, '固體', '固體'), ('第三節', 3.5, 1.4, '固體', '固體')], 'fairing', 5.3, colors=(W, '#c0392b', W)))
A(R('h-ii', 'H-II', 'H-II', 'JP', 'NASDA', 'retired', 1994, 1999, 49, 4, 260, None, 10500, 'H-II',
    '日本第一款完全自主研發的大型液體火箭。', 'Japan\'s first large, fully domestic liquid-fuel rocket.',
    [('第一節', 28.0, 4.0, 'LE-7 × 1', '液氫 / 液氧'), ('第二節', 10.0, 4.0, 'LE-5A', '液氫 / 液氧')], 'fairing', 11.0, boosters=dict(n=2, h=23.0, d=1.8, engines='SRB 固體', nose=1.5), colors=(W, '#c0392b', W), approx=('mass',)))
A(R('h-iia', 'H-IIA', 'H-IIA', 'JP', 'MHI / JAXA', 'retired', 2001, 2025, 53, 4, 289, None, 10000, 'H-IIA',
    '日本的主力火箭,發射過月亮女神、隼鳥二號與多顆氣象衛星,2025 年退役。', 'Japan\'s workhorse (Kaguya, Hayabusa2, weather satellites), retired in 2025.',
    [('第一節', 32.0, 4.0, 'LE-7A × 1', '液氫 / 液氧'), ('第二節', 10.0, 4.0, 'LE-5B', '液氫 / 液氧')], 'fairing', 11.0, boosters=dict(n=2, h=15.0, d=2.5, engines='SRB-A', nose=1.5), colors=(W, '#c0392b', W), approx=('mass',)))
A(R('h-iib', 'H-IIB', 'H-IIB', 'JP', 'MHI / JAXA', 'retired', 2009, 2020, 56.6, 5.2, 531, None, 19000, 'H-IIB',
    '發射 HTV(鸛號)貨運太空船補給國際太空站。', 'Launched the HTV cargo ships to the ISS.',
    [('第一節', 34.0, 5.2, 'LE-7A × 2', '液氫 / 液氧'), ('第二節', 10.0, 4.0, 'LE-5B', '液氫 / 液氧')], 'fairing', 12.0, boosters=dict(n=4, h=15.0, d=2.5, engines='SRB-A', nose=1.5), colors=(W, '#c0392b', W), approx=('h',)))
A(R('epsilon', 'Epsilon', '艾普西龍', 'JP', 'JAXA / IHI', 'retired', 2013, 2022, 26, 2.6, 91, None, 1500, 'Epsilon (rocket)',
    '日本的小型固體火箭,強調自動檢查與低成本。', 'Japan\'s small solid rocket designed for automated checkout and low cost.',
    [('第一節 SRB-A3', 14.0, 2.6, '固體', '固體'), ('第二節 M-34c', 5.0, 2.0, '固體', '固體'), ('第三節 KM-V2c', 2.5, 1.4, '固體', '固體')], 'fairing', 4.5, colors=(W, '#c0392b', W)))
A(R('h3', 'H3', 'H3', 'JP', 'JAXA / MHI', 'active', 2023, None, 63, 5.2, 574, None, None, 'H3 (rocket)',
    'H-IIA 的接班火箭,採用新的 LE-9 引擎,目標降低成本。', 'H-IIA\'s successor with the new LE-9 engine, aimed at lower cost.',
    [('第一節', 37.0, 5.2, 'LE-9 × 3', '液氫 / 液氧'), ('第二節', 11.0, 5.2, 'LE-5B-3', '液氫 / 液氧')], 'fairing', 15.0, boosters=dict(n=2, h=15.0, d=2.5, engines='SRB-3', nose=1.5), colors=(W, '#c0392b', W), approx=('mass',)))
# ───────────── 印度 ─────────────
A(R('slv-3', 'SLV-3', 'SLV-3', 'IN', 'ISRO', 'retired', 1979, 1983, 22, 1, 17, None, 40, 'Satellite Launch Vehicle',
    '印度第一枚衛星運載火箭,1980 年把羅希尼號送上軌道。', 'India\'s first satellite launcher; orbited Rohini in 1980.',
    [('第一節', 10.0, 1.0, '固體', '固體'), ('第二節', 6.0, 0.8, '固體', '固體'), ('第三、四節', 4.0, 0.6, '固體', '固體')], 'cone', 2.0, colors=(W, '#e08a1e', W), approx=('mass', 'leo')))
A(R('pslv', 'PSLV-XL', '極軌衛星運載火箭', 'IN', 'ISRO', 'active', 1993, None, 44, 2.8, 320, None, 3800, 'Polar Satellite Launch Vehicle',
    '發射過月船一號、火星軌道器與一次 104 顆衛星的紀錄。', 'Launched Chandrayaan-1, the Mars Orbiter and a record 104 satellites at once.',
    [('第一節 PS1', 20.0, 2.8, '固體', '固體'), ('第二節 PS2', 12.5, 2.8, 'Vikas', '偏二甲肼 / 四氧化二氮'), ('第三節 PS3', 3.5, 2.0, '固體', '固體'), ('第四節 PS4', 2.9, 1.3, '液體', '常溫推進劑')], 'fairing', 5.0, boosters=dict(n=6, h=12.0, d=1.0, engines='PSOM 固體', nose=1.0), colors=(W, '#e08a1e', W)))
A(R('lvm3', 'LVM3 (GSLV Mk III)', 'LVM3', 'IN', 'ISRO', 'active', 2017, None, 43.5, 4, 640, None, 8000, 'LVM3',
    '發射月船三號、印度最大的火箭。', 'Launched Chandrayaan-3; India\'s heaviest launcher.',
    [('核心節 L110', 21.0, 4.0, 'Vikas × 2', '偏二甲肼 / 四氧化二氮'), ('C25 低溫節', 13.5, 4.0, 'CE-20 × 1', '液氫 / 液氧')], 'fairing', 9.0, boosters=dict(n=2, h=26.0, d=3.2, engines='S200 固體', nose=2.0), colors=(W, '#e08a1e', W), approx=('mass',)))
A(R('sslv', 'SSLV', '小衛星運載火箭', 'IN', 'ISRO', 'active', 2022, None, 34, 2, 120, None, 500, 'Small Satellite Launch Vehicle',
    '為小衛星設計的低成本三節固體火箭。', 'A low-cost three-stage solid rocket for small satellites.',
    [('SS1', 13.0, 2.0, '固體', '固體'), ('SS2', 8.0, 2.0, '固體', '固體'), ('SS3', 4.0, 2.0, '固體', '固體'), ('VTM', 1.0, 2.0, '液體', '常溫推進劑')], 'fairing', 6.0, colors=(W, '#e08a1e', W), approx=('mass',)))
# ───────────── 其他國家 ─────────────
A(R('black-arrow', 'Black Arrow', '黑箭', 'UK', 'Royal Aircraft Establishment', 'retired', 1969, 1971, 13, 2, 18.1, 222, 135, 'Black Arrow',
    '英國唯一一枚成功入軌的自製火箭,1971 年發射普羅斯佩羅號後計畫取消。', 'Britain\'s only home-built orbital rocket; cancelled after launching Prospero in 1971.',
    [('第一節', 7.0, 2.0, 'Gamma 8 × 1', '煤油 / 過氧化氫'), ('第二節', 3.0, 1.4, 'Gamma 2', '煤油 / 過氧化氫'), ('第三節', 1.2, 0.8, '固體', '固體')], 'cone', 1.8, colors=(K, '#c0392b', K)))
A(R('shavit', 'Shavit', '沙維特', 'IL', 'IAI', 'active', 1988, None, 26.4, 1.35, 70, None, 350, 'Shavit',
    '以色列的衛星運載火箭,朝西往地中海發射(逆向以避開鄰國)。', 'Israel\'s satellite launcher, flown westward over the Mediterranean (retrograde) to avoid neighbours.',
    [('第一節', 10.0, 1.35, '固體', '固體'), ('第二節', 8.0, 1.35, '固體', '固體'), ('第三節', 4.0, 1.35, '固體', '固體')], 'fairing', 4.4, colors=(W, '#1f4fa3', W), approx=('h', 'mass', 'leo')))
A(R('safir', 'Safir', '使者號', 'IR', 'Iranian Space Agency', 'retired', 2008, 2019, 22, 1.25, 26, None, 50, 'Safir (rocket)',
    '伊朗第一枚入軌火箭,2009 年發射歐米德衛星。', 'Iran\'s first orbital rocket; launched Omid in 2009.',
    [('第一節', 15.0, 1.25, '液體', '常溫推進劑'), ('第二節', 4.0, 1.25, '液體', '常溫推進劑')], 'cone', 3.0, colors=(W, K, W), approx=('h', 'leo', 'mass')))
A(R('unha-3', 'Unha-3', '銀河三號', 'KP', 'NADA', 'active', 2012, None, 30, 2.4, 91, None, 100, 'Unha',
    '2012 年把光明星三號二號機送上軌道的北韓火箭。', 'The North Korean rocket that orbited Kwangmyŏngsŏng-3 Unit 2 in 2012.',
    [('第一節', 15.0, 2.4, '液體 × 4 噴嘴', '常溫推進劑'), ('第二節', 8.0, 1.4, '液體', '常溫推進劑'), ('第三節', 2.0, 1.0, '固體', '固體')], 'cone', 3.5, colors=(W, '#c0392b', W), approx=('h', 'mass', 'leo')))
A(R('naro-1', 'Naro-1 (KSLV-I)', '羅老號', 'KR', 'KARI', 'retired', 2009, 2013, 33, 2.9, 140, 1700, 100, 'Naro-1',
    '韓國第一枚入軌火箭,第一節由俄羅斯提供。', 'South Korea\'s first orbital rocket; the first stage was supplied by Russia.',
    [('第一節 URM-1', 25.0, 2.9, 'RD-151 × 1', '煤油 / 液氧'), ('第二節 KSR-1', 5.0, 1.0, '固體', '固體')], 'fairing', 3.0, colors=(W, '#1f4fa3', W)))
A(R('nuri', 'Nuri (KSLV-II)', '世界號', 'KR', 'KARI', 'active', 2021, None, 47.2, 3.5, 200, 2940, 3300, 'Nuri (rocket)',
    '韓國完全自製的三節液體火箭,2022 年首次成功入軌。', 'South Korea\'s fully home-built three-stage liquid rocket; first successful orbit in 2022.',
    [('第一節', 25.0, 3.5, 'KRE-075 × 4', '煤油 / 液氧'), ('第二節', 12.0, 3.5, 'KRE-075 × 1', '煤油 / 液氧'), ('第三節', 5.0, 2.6, 'KRE-007', '煤油 / 液氧')], 'fairing', 5.2, colors=(W, '#1f4fa3', W)))
# ───────────── 台灣 ─────────────
A(R('tw-sr', 'Taiwan Sounding Rocket (SR-1…10)', '台灣探空火箭(探空一號至十號)', 'TW', 'NSPO / 中山科學研究院', 'suborbital', 1998, 2014, 7.7, 0.4, 1.68, None, 0, '台灣探空火箭',
    '兩節式探空火箭,從九鵬基地發射,量測電離層與高層大氣;最高飛到約 290 公里。', 'Two-stage sounding rockets flown from Jiupeng to study the ionosphere; apogees up to about 290 km.',
    [('第一節', 3.5, 0.4, '固體', '固體'), ('第二節', 3.0, 0.4, '固體', '固體')], 'cone', 1.2, colors=(W, '#c0392b', W), approx=('d',), lang='zh'))
A(R('tw-http3a', 'HTTP-3A', 'HTTP-3A 混合式火箭(陽明交大)', 'TW', '國立陽明交通大學 ARRC', 'testing', 2022, None, 4.8, 0.7, 0.365, None, 0, '旭海科研火箭發射場',
    '全球首支可導控的混合式火箭;第二節高 4.8 公尺,2022 年在旭海發射場首飛。', 'A guided hybrid rocket; its 4.8 m second stage made the first flight from Hsu-Hai in 2022.',
    [('第二節(單節飛行)', 4.8, 0.7, '混合式', '固體燃料 / 氧化劑')], 'cone', 1.0, colors=(W, K, '#c0392b'), approx=('d', 'nose'), lang='zh'))

ERAS = [(1957, 1975, 'coldwar'), (1976, 1999, 'shuttle'), (2000, 2014, 'modern'), (2015, 9999, 'newspace')]
UA = {'User-Agent': 'satellite-tracker-build/1.0 (https://github.com/haoenandrew/satellite-tracker)'}
OK_LIC = re.compile(r'public domain|cc0|cc[- ]by(-sa)?[- ]\d|pd-|nasa|usgs|^pd|^attribution$', re.I)


def api(lang, **q):
    url = f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode(dict(q, format='json', redirects='1', formatversion='2'))
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
        return json.loads(r.read().decode('utf-8'))


BAD = re.compile(r'graphic|logo|patch|emblem|diagram|insignia|crest|flag|map|icon|symbol|badge|\.svg|\.gif|\.tif|profile|comparison|schematic|chart|infographic', re.I)


def lic_ok(fn):
    u = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', prop='imageinfo', iiprop='extmetadata|url', iiurlwidth='900', titles='File:' + fn, format='json', formatversion='2'))
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40) as r:
        ii = json.loads(r.read().decode('utf-8'))['query']['pages'][0]['imageinfo'][0]
    md = ii.get('extmetadata', {})
    lic = (md.get('LicenseShortName') or {}).get('value', '')
    if not OK_LIC.search(lic):
        return {'rejected': lic or 'unknown'}
    art = re.sub('<[^>]+>', '', (md.get('Artist') or {}).get('value', '')).strip()
    return {'url': ii.get('thumburl') or ii.get('url'), 'credit': (art[:80] + ' · ' if art else '') + lic, 'page': ii.get('descriptionurl')}


def photo(title, lang):
    try:
        j = api(lang, action='query', prop='pageimages|images', piprop='name', imlimit='40', titles=title)
        p = j['query']['pages'][0]
        cands = []
        if p.get('pageimage'):
            cands.append(p['pageimage'].replace('_', ' '))
        for im in p.get('images', []):
            n = im['title'].split(':', 1)[1]
            if re.search(r'\.(jpe?g|png)$', n, re.I) and n not in cands:
                cands.append(n)
        last = None
        for fn in cands[:12]:
            toks = re.sub(r'\(.*?\)', ' ', title.lower())
            toks = re.sub(r'[^a-z0-9]+', ' ', toks).split()
            words = ' ' + re.sub(r'[^a-z0-9]+', ' ', fn.lower()) + ' '
            if BAD.search(fn) or not toks or any((' ' + t + ' ') not in words for t in toks):
                continue
            res = lic_ok(fn)
            if res.get('url'):
                return res
            last = res
        return last
    except Exception as e:
        return {'error': str(e)}


def commons_search(r):
    qs = [r['name'].split('(')[0].strip() + ' rocket', r['name'].split('(')[0].strip() + ' launch']
    toks_src = re.sub(r'[^a-z0-9]+', ' ', r['name'].split('(')[0].lower()).split()
    for q in qs:
        try:
            u = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', list='search', srnamespace='6', srsearch=q, srlimit='15', format='json', formatversion='2'))
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40) as rr:
                hits = json.loads(rr.read().decode('utf-8'))['query']['search']
            for h in hits:
                fn = h['title'].split(':', 1)[1]
                words = ' ' + re.sub(r'[^a-z0-9]+', ' ', fn.lower()) + ' '
                if not re.search(r'\.jpe?g$', fn, re.I) or BAD.search(fn) or any((' ' + t + ' ') not in words for t in toks_src[:3]):
                    continue
                res = lic_ok(fn)
                if res.get('url'):
                    return res
        except Exception:
            pass
    return None


# 審視報告修正:補齊起飛推力(kN,取代表構型的約略值,標 ≈)與少數 LEO 酬載;移除自動抓錯的照片
FILL_THRUST = {'delta-ii': 3800, 'antares': 3900, 'vulcan': 11800, 'minotaur-i': 1800, 'athena-i': 1900, 'taurus-xl': 1500, 'vostok-k': 4100, 'voskhod': 4100, 'proton-k': 9800,
               'diamant-a': 280, 'europa': 1350, 'ariane-4': 3000, 'ariane-5': 15000, 'vega': 3000, 'vega-c': 4500, 'ariane-6': 17000, 'cz-1': 1100, 'cz-4c': 3000, 'cz-3b': 5900,
               'cz-8': 4800, 'zhuque-2': 2700, 'm-v': 3800, 'h-ii': 4200, 'h-iia': 5500, 'h-iib': 11000, 'epsilon': 2300, 'h3': 5800, 'pslv': 4800, 'lvm3': 10000, 'unha-3': 1200}
FILL_LEO = {'h3': 6500, 'zhuque-2': 6000, 'ariane-1': 4850, 'ariane-4': 7600}
NO_PHOTO = set()
# 第二輪審視:手動精選 Wikimedia Commons 檔案(仍逐張檢查授權);kind = photo 實拍 / model 展示模型 / render 概念圖
PHOTO_PIN = {'falcon-9': ('Bangabandhu Satellite-1 Mission (42025499722).jpg', 'photo'), 'electron': ('TROPICS Rocket Launch (KSC-20230526-PH-RKL01 0003).jpg', 'photo'),
             'saturn-v': ('Apollo 11 Launch - GPN-2000-000630.jpg', 'photo'), 'energia': ('Polyus (spacecraft) on expendable Energia rocket.jpg', 'photo'),
             'titan-ii-glv': ('Gemini-Titan 11 Launch - GPN-2000-001020.jpg', 'photo'), 'saturn-ib': ('Saturn IB-Apollo 7 lifts off.jpg', 'photo'),
             'antares': ('Antares Orb-D1 launches from Wallops (201309180016HQ).jpg', 'photo'), 'athena-i': ('Athena 1 rocket launching from Kodiak Island.jpg', 'photo'),
             'taurus-xl': ('Taurus XL with OCO on Launch Pad 576-E.jpg', 'photo'), 'sputnik-8k71ps': ('Sputnik rocket.jpg', 'model'), 'voskhod': ('Voshod-rocket.jpg', 'model'),
             'proton-k': ('Proton Zvezda crop.jpg', 'photo'), 'soyuz-fg': ('Soyuz TMA-03M rocket at the launch pad.jpg', 'photo'), 'ariane-4': ('Ariane42P rocket.png', 'photo'),
             'cz-2c': ('CZ-2C launch vehicle model.JPG', 'model'), 'cz-4c': ('Long March 4C launch 20240511.png', 'photo'), 'cz-8': ('Long March 8 rollout 01.png', 'photo'),
             'tw-http3a': ('HTTP-3A S2 Rocket.jpg', 'photo'), 'sls': ('Artemis I Launch (NHQ202211160017).jpg', 'photo')}
KIND_FORCE = {'zhuque-2': 'render'}
KIND_RE = [(re.compile(r'artist|concept|render', re.I), 'render'), (re.compile(r'model|maquette|mockup|replica', re.I), 'model')]
FILL_MASS = {'athena-i': 66.3}
FILL_THRUST2 = {'slv-3': 500, 'sslv': 2500, 'safir': 350}
FIX = {'h3': lambda r: (r['stages'][0].update(engines='LE-9 × 2'), r.update(thrust=7300)), 'falcon-heavy': lambda r: r.update(d=3.7),
       'antares': lambda r: r.update(status='retired', last=2023)}


def clean_credit(c):
    import html
    c = html.unescape(c or '')
    c = re.sub(r'(Unknown author)+', 'Unknown author', c)
    return re.sub(r'\s+', ' ', c).strip()


# 第三輪審視:百科深度資料(簡介、發射戰績、GTO/TLI、飛高、回收方式、發射場、代表任務),逐筆查證後存在 rockets_extra.json
EXTRA = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rockets_extra.json'), encoding='utf-8'))
FIX3 = {'shavit': lambda r: r.update(thrust=554, approx=sorted(set(r.get('approx', []) + ['thrust']))), 'antares': lambda r: r.update(name_zh='安塔瑞斯'),
        'falcon-9': lambda r: r.update(name='Falcon 9'), 'tw-sr': lambda r: r.update(approx=sorted(set(r.get('approx', []) + ['apogee'])))}


def apply_patch(r):
    if r['id'] in FILL_THRUST and r.get('thrust') is None:
        r['thrust'] = FILL_THRUST[r['id']]; r['approx'] = sorted(set(r.get('approx', []) + ['thrust']))
    if r['id'] in FILL_LEO and r.get('leo') is None:
        r['leo'] = FILL_LEO[r['id']]; r['approx'] = sorted(set(r.get('approx', []) + ['leo']))
    if r['id'] in FILL_MASS and r.get('mass') is None:
        r['mass'] = FILL_MASS[r['id']]; r['approx'] = sorted(set(r.get('approx', []) + ['mass']))
    if r['id'] in FILL_THRUST2 and r.get('thrust') is None:
        r['thrust'] = FILL_THRUST2[r['id']]; r['approx'] = sorted(set(r.get('approx', []) + ['thrust']))
    if r['id'] in FIX:
        FIX[r['id']](r)
    if r['id'] in NO_PHOTO:
        r.pop('photo', None)
    if r['id'] in PHOTO_PIN and not (r.get('photo') or {}).get('pinned'):
        fn, kind = PHOTO_PIN[r['id']]
        try:
            ph = lic_ok(fn)
            if ph.get('url'):
                r['photo'] = dict(ph, kind=kind, pinned=True)
            else:
                print('授權不符', r['id'], ph)
        except Exception as e:
            print('照片失敗', r['id'], e)
    if r.get('photo') and 'kind' not in r['photo']:
        name = urllib.parse.unquote(r['photo'].get('page') or r['photo']['url'])
        r['photo']['kind'] = next((k for rx, k in KIND_RE if rx.search(name)), 'photo')
    if r.get('photo') and r['id'] in KIND_FORCE:
        r['photo']['kind'] = KIND_FORCE[r['id']]
    if r.get('photo'):
        r['photo']['credit'] = clean_credit(r['photo'].get('credit'))
    for k, v in EXTRA.get(r['id'], {}).items():
        r[k] = v
    if r['id'] in FIX3:
        FIX3[r['id']](r)
    return r


def main():
    photos = '--no-photos' not in sys.argv
    # 已經有照片的沿用,只替新的火箭找;要全部重找加 --refresh-photos
    had = {} if '--refresh-photos' in sys.argv or not os.path.exists(DEST) else {r['id']: r['photo'] for r in json.load(open(DEST, encoding='utf-8'))['rockets'] if r.get('photo')}
    out = []
    for r in L:
        h = r['h']; n = r['nose_h'] or 0
        body = sum(s['h'] for s in r['stages'])
        top = h - n
        if body and abs(body - top) > 0.05:
            k = top / body
            for s in r['stages']:
                s['h'] = round(s['h'] * k, 2)
        r['era'] = next(e for a, b, e in ERAS if a <= r['first'] <= b)
        if r['id'] in had:
            r['photo'] = had[r['id']]
        elif photos:
            ph = photo(r['wiki'], r['lang'])
            if not (ph and ph.get('url')):
                ph = commons_search(r)
            if ph and ph.get('url'):
                r['photo'] = ph
                print('照片 OK', r['id'], ph['credit'][:50])
            else:
                print('沒有可用照片', r['id'], ph)
            time.sleep(0.25)
        r.pop('wiki'); r.pop('lang')
        out.append(apply_patch(r))
    json.dump({'version': 1, 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'rockets': out}, open(DEST, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('寫入', DEST, len(out), '款;有照片', sum(1 for r in out if r.get('photo')))


if __name__ == '__main__':
    main()
