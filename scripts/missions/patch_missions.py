"""任務資料的人工更正與更新(每筆都附來源),直接套用到 data/missions.json。
merge_missions.py 重新產生 missions.json 之後要再跑一次這支;重複執行結果相同。
之後:fetch_ephem.py <標籤> 補軌跡 → merge_events.py 更新事件。用法:python scripts/missions/patch_missions.py"""
import json, os
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'missions.json')
P = {
    # https://www.esa.int/Science_Exploration/Space_Science/BepiColombo/Latest_updates_BepiColombo_s_arrival_at_Mercury;Horizons -121
    '2018-080': dict(naif_id=-121, end_reason='still operating (in Mercury orbit)',
                     summary_en='BepiColombo is a joint ESA-JAXA mission carrying two orbiters, MPO and Mio. After Earth, Venus and Mercury flybys it entered Mercury orbit on 21 November 2026, and the two orbiters separated in December. The science phase is planned for 2027.',
                     summary_zh='貝比科倫坡號是ESA與JAXA合作的水星任務，攜帶MPO與Mio兩顆軌道器。經過地球、金星與水星的多次飛掠，2026年11月21日進入水星軌道，12月兩顆軌道器分離，預定2027年開始科學觀測。'),
    '2025-260': dict(naif_id=-9),        # ESCAPADE,Horizons -9
    '2025-215': dict(naif_id=-43),       # IMAP,Horizons -43(-231 是同一枚火箭上的 SWFO-L1)
    # https://science.nasa.gov/blogs/lucy/2026/10/28/nasas-lucy-reaches-trojan-asteroid-region-5-years-after-launch/
    '2021-093': dict(status='active', end_reason='still operating (reached the Trojan region in October 2026)'),
    # https://www.esa.int/articles/hera-spacecraft-in-rectangular-orbit-around-target-asteroids
    '2024-180': dict(status='active', end_reason='still operating (at Didymos)',
                     summary_en="ESA planetary-defence mission that reached the Didymos binary asteroid in early November 2026 to survey the effects of NASA's DART impact, carrying the Juventas and Milani CubeSats.",
                     summary_zh='歐洲太空總署的行星防禦任務，2026年11月初抵達雙小行星迪迪莫斯，調查NASA雙小行星重定向測試（DART）撞擊的結果，並攜帶Juventas與Milani立方衛星。'),
}
d = json.load(open(F, encoding='utf-8')); n = 0
for m in d['missions']:
    for k, v in P.get(m['launch_tag'], {}).items():
        if m.get(k) != v: m[k] = v; n += 1
raw = open(F, encoding='utf-8').read(); ind = 1 if '\n' in raw.strip() else None
json.dump(d, open(F, 'w', encoding='utf-8', newline=''), ensure_ascii=False, separators=(',', ':') if ind is None else None, indent=ind)
print('更新', n, '個欄位')
