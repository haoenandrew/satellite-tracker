#!/usr/bin/env python3
"""合併任務事件 → data/mission_events.json:
  1. 每個任務的「發射」「結束」(來自 data/missions.json)
  2. 自動偵測的飛掠 / 抵達(data/mission_events_auto.json,JPL Horizons 算出的最近點)
  3. 手動精選事件(scripts/solar/events_manual.json,每個任務的來源連結在 missions.json 的 links)
手動的「進入軌道 / 著陸」若和自動「抵達」在 30 天內且同一天體,就以手動為準並補上自動算出的最近距離。
用法:python scripts/solar/merge_events.py"""
import json, os, datetime, time

RADIUS = {'Mercury': 2440, 'Venus': 6052, 'Earth': 6371, 'Mars': 3390, 'Jupiter': 69911, 'Saturn': 58232, 'Uranus': 25362, 'Neptune': 24622, 'Pluto': 1188}
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
D = lambda *p: os.path.join(ROOT, *p)


def jd_iso(jd):
    return (datetime.datetime(2000, 1, 1, 12) + datetime.timedelta(days=jd - 2451545.0)).strftime('%Y-%m-%dT%H:%MZ')


def to_dt(t):
    if len(t) == 10:
        return datetime.datetime.strptime(t, '%Y-%m-%d') + datetime.timedelta(hours=12)
    return datetime.datetime.strptime(t, '%Y-%m-%dT%H:%MZ')


def main():
    missions = {m['launch_tag']: m for m in json.load(open(D('data', 'missions.json'), encoding='utf-8'))['missions']}
    auto = json.load(open(D('data', 'mission_events_auto.json'), encoding='utf-8'))['missions'] if os.path.exists(D('data', 'mission_events_auto.json')) else {}
    manual = json.load(open(D('scripts', 'solar', 'events_manual.json'), encoding='utf-8'))
    near = json.load(open(D('scripts', 'solar', 'near.json'), encoding='utf-8')) if os.path.exists(D('scripts', 'solar', 'near.json')) else {}   # 小天體事件的真實時刻(build_event_rel.py)
    out, report = {}, []
    for tag, m in missions.items():
        ev = []
        if m.get('launch'):
            ev.append({'t': m['launch'], 'type': 'launch', 'body': 'Earth', 'd': 1})
        man = [dict(x, d=1 if len(x['t']) == 10 else 0) for x in manual.get(tag, [])]
        for x in man:
            n = near.get(f"{tag}|{x['t'][:10]}|{x['type']}")
            if n and x['d'] == 1: x.update(t=n['t'], d=0, calc=1, **({'dist_km': n['dist_km']} if x['type'] == 'flyby' else {}))
        # 手動已有「進入軌道 / 著陸」的天體:自動偵測的最近點只用來補距離(著陸器的星曆會在地表附近產生假飛掠)
        owned = {x['body'] for x in man if x['type'] in ('orbit', 'landing')}
        for a in auto.get(tag, []):
            ta = to_dt(jd_iso(a['jd'])); R = RADIUS[a['body']]
            if a['dist_km'] > 150 * R:        # 太遠:只是軌道幾何上的最近點,不是任務意義的飛掠
                continue
            if a['dist_km'] < 1.03 * R:        # 貼著地表:是著陸器的星曆,不是飛掠
                continue
            typ = 'arrival' if a.get('bound') else 'flyby'
            if typ == 'arrival' and a['dist_km'] > 30 * R:
                typ = 'flyby'
            merged = False
            for x in man:
                if x['body'] == a['body'] and x['type'] != 'landing' and abs((to_dt(x['t']) - ta).days) < 3:
                    x.setdefault('dist_km', a['dist_km']); x.setdefault('v_kms', a['v_kms']); x['alt_km'] = round(x['dist_km'] - R); x['calc'] = 1; merged = True
                    if x['d'] == 1 and x['type'] in ('flyby', 'orbit', 'arrival'):     # 手動只有日期的飛掠:改用 Horizons 算出的最近點時刻(飛掠、進入軌道、抵達皆然),重播才會停在真正最近點
                        x['t'] = jd_iso(a['jd']); x['d'] = 0
                    report.append((tag, a['body'], x['t'], jd_iso(a['jd']), round((to_dt(x['t']) - ta).total_seconds() / 86400, 1)))
            if not merged and not (typ == 'arrival' and a['body'] in owned):
                ev.append({'t': jd_iso(a['jd']), 'type': typ, 'body': a['body'], 'dist_km': a['dist_km'], 'alt_km': round(a['dist_km'] - R), 'v_kms': a['v_kms'], 'd': 0, 'auto': 1})
        ev += man
        if m.get('end_date'):
            ev.append({'t': m['end_date'], 'type': 'end', 'body': None, 'd': 1 if len(m['end_date']) == 10 else 0, 'reason': m.get('end_reason') or ''})
        ev.sort(key=lambda x: to_dt(x['t']) if len(x['t']) >= 10 else datetime.datetime(1900, 1, 1))
        # 發射日不是日期格式(例如只有年月)時略過
        ev = [x for x in ev if len(x['t']) >= 10]
        out[tag] = ev
    dense = sorted(f[:-5] for f in os.listdir(D('data', 'event_ephem')) if f.endswith('.json')) if os.path.isdir(D('data', 'event_ephem')) else []
    json.dump({'version': 1, 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'dense': dense, 'missions': out}, open(D('data', 'mission_events.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('寫入 data/mission_events.json', sum(len(v) for v in out.values()), '個事件')
    print('手動 vs 自動最近點的日期差(天):')
    for r in report:
        print(' ', r)


if __name__ == '__main__':
    main()
