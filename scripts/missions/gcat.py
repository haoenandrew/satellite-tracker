"""GCAT(Jonathan McDowell 的「人造太空物件總目錄」)的共用工具。

資料來源:https://planet4589.org/space/gcat/  授權 CC BY 4.0,使用時需標示出處。
"""
import os
import re
import sys
import time
import urllib.request

BASE = 'https://planet4589.org/space/gcat/tsv/'
UA = {'User-Agent': 'satellite-tracker-missions/1.0 (hobby project)'}
MONTHS = {m: i + 1 for i, m in enumerate(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])}

# 檔案相對於 BASE 的路徑
FILES = {
    'satcat': 'cat/satcat.tsv', 'auxcat': 'cat/auxcat.tsv', 'deepcat': 'cat/deepcat.tsv', 'hcocat': 'cat/hcocat.tsv',
    'lprcat': 'cat/lprcat.tsv', 'landercat': 'cat/landercat.tsv', 'pdeepcat': 'cat/pdeepcat.tsv', 'orgs': 'tables/orgs.tsv',
}


def fetch(name, cache_dir, timeout=600):
    """下載到 cache_dir(已存在就不重抓)。GCAT 伺服器很慢(satcat 約 19 MB、要好幾分鐘)。"""
    os.makedirs(cache_dir, exist_ok=True)
    path = os.path.join(cache_dir, name + '.tsv')
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return path
    req = urllib.request.Request(BASE + FILES[name], headers=UA)
    for i in range(3):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r, open(path + '.part', 'wb') as f:
                while True:
                    b = r.read(1 << 16)
                    if not b:
                        break
                    f.write(b)
            os.replace(path + '.part', path)
            return path
        except Exception as e:  # noqa: BLE001
            print('retry', name, i + 1, e, file=sys.stderr)
            time.sleep(5 * (i + 1))
    raise RuntimeError('download failed: ' + name)


def load_tsv(path):
    """回傳 (標題列, 資料列 list[dict]);註解行(# 開頭)略過。"""
    rows, hdr, updated = [], None, ''
    raw = open(path, 'rb').read()
    try:
        text = raw.decode('utf-8')
    except UnicodeDecodeError:
        text = raw.decode('cp1252', errors='replace')   # GCAT 的部分檔案不是 UTF-8(例如「–」)
    if True:
        for line in text.splitlines(True):
            if line.startswith('#JCAT') or line.startswith('#Code'):
                hdr = [h.strip() for h in line.lstrip('#').rstrip('\n').split('\t')]
                continue
            if line.startswith('# Updated'):
                updated = line[2:].strip()
                continue
            if line.startswith('#') or not hdr:
                continue
            p = [x.strip() for x in line.rstrip('\n').split('\t')]
            if len(p) >= len(hdr):
                rows.append(dict(zip(hdr, p)))
    return rows, updated


def iso_date(s):
    """GCAT 的「模糊日期」('1957 Oct  4 1933'、'1999 May'、'1977?')→ ISO 字串(精度跟著原資料)。
    回傳 (iso, 不確定?)。"""
    if not s or s in ('-', '?'):
        return '', False
    unc = '?' in s
    s = s.replace('?', '').strip()
    m = re.match(r'^(\d{4})(?:\s+([A-Z][a-z]{2}))?(?:\s+(\d{1,2}))?(?:\s+(\d{2})(\d{2}))?', s)
    if not m:
        return '', unc
    y, mo, d, hh, mm = m.groups()
    out = y
    if mo and mo in MONTHS:
        out += '-%02d' % MONTHS[mo]
        if d:
            out += '-%02d' % int(d)
            if hh:
                out += 'T%s:%s' % (hh, mm)
    return out, unc


def num(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return None
