"""改過 js / css 後執行:index.html 的 ?v= 全部加 1、更新 AGENTS.md 的版本號,並檢查各檔最外層名稱有沒有重複(全站共用同一個全域空間)。"""
import collections, glob, os, re, sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def sub(path, pat, new):
    s = open(path, encoding='utf-8', newline='').read()
    s, n = re.subn(pat, new, s)
    if not n: sys.exit(f'{path} 找不到 {pat}')
    open(path, 'w', encoding='utf-8', newline='').write(s)


seen = collections.defaultdict(set)
for f in glob.glob('*.js'):
    if f == 'sw.js': continue     # 在 service worker 裡執行,不共用全域空間
    for m in re.finditer(r'^(?:async\s+)?(?:function\*?|const|let|var|class)\s+([\w$]+)', open(f, encoding='utf-8').read(), re.M): seen[m[1]].add(f)
dup = {k: sorted(v) for k, v in seen.items() if len(v) > 1}
if dup: sys.exit('名稱重複,先改名再執行:' + '、'.join(f'{k}({", ".join(v)})' for k, v in dup.items()))
# 設計規則(style.css 開頭的 :root):顏色、字級、圓角一律用代號,不直接寫數值
bad = []
for f in sorted(glob.glob('*.css')):
    t = re.sub(r'/\*.*?\*/|url\([^)]*\)', lambda m: re.sub(r'[^\n]', ' ', m[0]), open(f, encoding='utf-8').read(), flags=re.S)
    if f == 'style.css': t = t[t.index('}') + 1:]
    for n, l in enumerate(t.split('\n'), 1):
        for m in re.finditer(r'(?<=[:,\s(])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])(?=[^{}]*\})|font-size:\s*[\d.]+px|border-radius:[^;}]*?(?<!9)\b\d+px', l):
            if '999px' not in m[0]: bad.append(f'{f} {m[0].strip()}')
if bad: sys.exit('沒有用設計代號(見 style.css 開頭):\n  ' + '\n  '.join(bad[:20]))
v = max(int(x) for x in re.findall(r'\?v=(\d+)', open('index.html', encoding='utf-8').read())) + 1
sub('index.html', r'\?v=\d+', f'?v={v}'); sub('AGENTS.md', r'程式版本:v\d+', f'程式版本:v{v}')
print(f'v{v}')
