"""自動巡覽:開真的瀏覽器走過全站每個畫面,有問題就以非 0 結束(GitHub Actions 每次推送執行,見 .github/workflows/check.yml)。

    pip install playwright && playwright install chromium
    python scripts/dev/ci_sweep.py mobile            # 一種畫面
    python scripts/dev/ci_sweep.py --chrome all      # 用電腦上的 Chrome,全部一起跑

畫面:desktop / tablet / mobile / english / light。檢查內容在 scripts/dev/ui.js 的 sweep():
程式錯誤、本站檔案 404、文字超出畫面或被切掉、按鈕被蓋住、手機按鈕小於 44px、對比不足、沒有名稱的按鈕、英文版殘留中文。
外部服務(CelesTrak、維基百科、地圖圖磚…)一律擋掉:檢查結果不受別人的網站影響,也不增加他們的負擔;
只放行 CDN 的程式庫與本站自己發佈的軌道資料。有問題的畫面截圖存在 sweep-out/。
"""
import argparse, asyncio, base64, functools, http.server, json, os, re, sys, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'sweep-out')
VIEWS = {'desktop': (1280, 800, 'zh', 'dark'), 'tablet': (768, 1024, 'zh', 'dark'), 'mobile': (375, 812, 'zh', 'dark'), 'english': (1280, 800, 'en', 'dark'), 'light': (1024, 768, 'zh', 'light'),
         'films1': (640, 400, 'zh', 'dark'), 'films2': (640, 400, 'zh', 'dark'), 'films3': (640, 400, 'zh', 'dark')}   # 33 支動畫分三份從頭播到尾
ALLOW = re.compile(r'^https://(cdn\.jsdelivr\.net|raw\.githubusercontent\.com/haoenandrew/satellite-tracker/gpdata)/')
TILE = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQsIgAAAEsALGr96VaAAAAAElFTkSuQmCC')
SWEEP = """const m = await import('/scripts/dev/ui.js'); m.errs(); return m.sweep((k, u) => ciAt(k, u));"""
FILMS = """await import('/scripts/dev/go.js'); await import('/scripts/dev/play.js');
    const ks = Object.keys(FILM.films).filter((_, i) => i % 3 === PART); if (ks.length < 5) throw new Error('動畫清單不對:' + ks.length);
    for (const k of ks) { const r = (await playAll([k], 3))[0]; await ciAt('動畫 ' + k, /end true nan 0 mono \\w+ err 0 $/.test(r) ? null : { film: { [r]: '' } }); }"""
NAMES = {'data': '資料對不上', 'film': '動畫播放有問題', 'err': '程式錯誤', 'missing': '檔案不存在', 'off': '超出畫面', 'cut': '文字被切掉', 'covered': '按鈕被蓋住', 'target': '手機按鈕太小', 'contrast': '對比不足', 'noname': '按鈕沒有名稱', 'small': '字太小', 'chinese': '英文版有中文', 'pageOverflow': '整頁可以橫向捲動'}


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256     # 預設只排 5 個連線,幾十個檔案同時要就會被拒絕


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


async def run(browser, base, view, limit):
    w, h, lang, theme = VIEWS[view]
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, has_touch=view == 'mobile', is_mobile=view == 'mobile', service_workers='block', timezone_id='Asia/Taipei')
    await ctx.add_init_script(f"localStorage.setItem('onboarded','1');localStorage.setItem('opened','1');localStorage.setItem('lang','{lang}');localStorage.setItem('theme','{theme}');"
                              "localStorage.setItem('observer',JSON.stringify({lat:25.033,lon:121.565,city:0}));")
    bad, missing, early, now = {}, {}, [], ['開始']

    async def route(r):
        u = r.request.url
        if u.startswith(base) or ALLOW.match(u) or not u.startswith('http'):
            await r.continue_()
        elif r.request.resource_type == 'image' or re.search(r'\.(png|jpe?g|webp)(\?|$)|/tile/', u):
            await r.fulfill(body=TILE, content_type='image/png', headers={'Access-Control-Allow-Origin': '*'})
        else:
            await r.abort()
    await ctx.route('**/*', route)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: early.append(str(e)[:300]))   # 載入階段(ui.js 還沒接手)的錯誤
    page.on('requestfailed', lambda q: missing.setdefault(q.url.replace(base, '') + ' ' + str(q.failure), now[0]) if q.url.startswith(base) and 'ABORTED' not in str(q.failure) else None)
    page.on('response', lambda r: missing.setdefault(r.url.replace(base, ''), now[0]) if r.status >= 400 and r.url.startswith(base) else None)

    async def shot(k, u=None):      # 每走完一個畫面就回報,中途停掉也留得住已找到的問題
        now[0] = k
        if u: bad[k] = u; await problem(k)
    async def problem(k):
        try: await page.screenshot(path=os.path.join(OUT, f'{view}-{k}.png'), timeout=8000)
        except Exception as e: print(view, k, '截圖失敗', str(e)[:80])
    await page.expose_function('ciAt', shot)
    try:
        await page.goto(f'{base}/#lang={lang}', wait_until='domcontentloaded')
        await asyncio.wait_for(page.evaluate("""async () => {
            for (let i = 0; i < 400 && !(typeof satMap !== 'undefined' && satMap.size > 50); i++) await new Promise((r) => setTimeout(r, 100));
            if (!(typeof satMap !== 'undefined' && satMap.size > 50)) throw new Error('40 秒內沒有載入衛星資料');
            BODY
        }""".replace('BODY', FILMS.replace('PART', str(int(view[-1]) - 1)) if view.startswith('films') else SWEEP)), limit)
    except Exception as e:
        bad['(中斷)'] = {'err': [f'走到 {now[0]} 之後停住:' + (str(e)[:400] or f'超過 {limit} 秒')]}; await problem('stopped')
    if early: bad['(頁面)'] = {'err': list(dict.fromkeys(early))}
    if missing: bad['(檔案)'] = {'missing': missing}
    await ctx.close()
    return view, bad, now[0]


def files():
    """不開瀏覽器的檢查:程式裡寫到的本站檔案都要存在,4K 貼圖要有手機用的 2K 版。"""
    bad = []
    for f in sorted(x for x in os.listdir(ROOT) if x.endswith(('.js', '.css', '.html'))):
        with open(os.path.join(ROOT, f), encoding='utf-8') as fh: txt = fh.read()
        bad += [f'{f} 用到不存在的 {m}' for m in sorted(set(re.findall(r'[\'"(]((?:assets|data)/[\w./-]+\.\w{2,5})', txt))) if not os.path.exists(os.path.join(ROOT, m))]
        for m in sorted(set(re.findall(r"'([\w-]+_4k\.webp)'", txt))):
            bad += [f'{f} 用到 {n},但沒有這個檔' for n in (m, m.replace('_4k', '_2k')) if not os.path.exists(os.path.join(ROOT, 'assets', 'planets', n))]
    return list(dict.fromkeys(bad))


async def main():
    ap = argparse.ArgumentParser(); ap.add_argument('views', nargs='+'); ap.add_argument('--chrome', action='store_true'); ap.add_argument('--limit', type=int, default=400); ap.add_argument('--jobs', type=int, default=2)
    a = ap.parse_args(); views = list(VIEWS) if 'all' in a.views else a.views
    os.makedirs(OUT, exist_ok=True)
    lost = files(); print('== 檔案:' + ('、'.join(lost) if lost else '沒有問題'))
    srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    base, sem, n = f'http://127.0.0.1:{srv.server_port}', asyncio.Semaphore(a.jobs), 0
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome' if a.chrome else None, args=[] if a.chrome else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        async def one(v):
            async with sem: return await run(b, base, v, a.limit)
        for view, bad, last in await asyncio.gather(*map(one, views)):
            cnt = sum(1 if k == 'pageOverflow' else len(x) for u in bad.values() for k, x in u.items()); n += cnt
            print(f'\n== {view}:' + (f'{cnt} 個問題' if cnt else '沒有問題') + f'(走到 {last})')
            for scr, u in bad.items():
                for k, x in u.items():
                    for it in (x.items() if isinstance(x, dict) else enumerate(x) if isinstance(x, list) else [('', x)]):
                        print(f'  [{scr}] {NAMES.get(k, k)}:{it[0] if isinstance(x, dict) else ""} {it[1]}'.replace('\n', ' ')[:420])
        await b.close()
    srv.shutdown()
    return 1 if n or lost else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
