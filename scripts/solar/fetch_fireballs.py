"""火球紀錄 → data/fireballs.json(前端 meteors.js 用)。
來源:NASA/JPL CNEOS Fireball Data API(免金鑰;沒有 CORS,所以要預抓)。
recent = 最近 30 筆有位置的;top = 1988 年以來能量最大的 5 筆。kt = 估計撞擊能量(千噸 TNT)。
"""
import json
import os
import urllib.request

API = 'https://ssd-api.jpl.nasa.gov/fireball.api?req-loc=true&'
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'fireballs.json')


def get(q):
    req = urllib.request.Request(API + q, headers={'User-Agent': 'satellite-tracker-prefetch'})
    with urllib.request.urlopen(req, timeout=40) as r:
        j = json.loads(r.read().decode('utf-8'))
    out = []
    for row in j.get('data', []):
        d = dict(zip(j['fields'], row))
        num = lambda k: float(d[k]) if d.get(k) not in (None, '') else None
        if num('lat') is None or num('lon') is None or num('impact-e') is None:
            continue
        out.append({'t': d['date'].replace(' ', 'T') + 'Z', 'kt': num('impact-e'),
                    'lat': num('lat') * (-1 if d['lat-dir'] == 'S' else 1), 'lon': num('lon') * (-1 if d['lon-dir'] == 'W' else 1),
                    'alt': num('alt'), 'v': num('vel')})
    return out


def main():
    data = {'source': 'NASA/JPL CNEOS Fireball Data API', 'recent': get('sort=-date&limit=30'), 'top': get('sort=-impact-e&limit=5')}
    if len(data['recent']) < 10 or len(data['top']) < 3:
        raise SystemExit('資料筆數異常,不覆寫')
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(len(data['recent']), data['recent'][0], data['top'][0])


if __name__ == '__main__':
    main()
