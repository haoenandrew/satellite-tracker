// 介面實測小工具(本機 console):Object.assign(window, await import('/scripts/dev/ui.js'))
// tap() 會先確認「那個位置真的點得到它」,被別的東西蓋住就回報,不是直接呼叫 click()。
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const until = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = f(); if (v) return v; } catch { } await wait(100); } return null; };
const q = (s) => (typeof s === 'string' ? [...document.querySelectorAll(s)].find(shown) || document.querySelector(s) : s);
export function shown(e) { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }
const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (e.getAttribute('aria-label') || e.innerText || e.title || '').trim().replace(/\s+/g, ' ').slice(0, 24) + '"';
export async function tap(s, ms = 400) {
  const e = q(s); if (!e) return 'NOT FOUND ' + s; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await wait(60);
  if (!shown(e)) return 'HIDDEN ' + name(e);
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y);
  if (!h) return 'OFFSCREEN ' + name(e) + ' @' + [x, y].map(Math.round);
  if (!(e.contains(h) || h.contains(e))) return 'COVERED ' + name(e) + ' BY ' + name(h);
  const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, view: window };
  h.dispatchEvent(new PointerEvent('pointerdown', o)); h.dispatchEvent(new MouseEvent('mousedown', o)); h.dispatchEvent(new PointerEvent('pointerup', o)); h.dispatchEvent(new MouseEvent('mouseup', o)); h.click ? h.click() : h.dispatchEvent(new MouseEvent('click', o));
  await wait(ms); return 'ok ' + name(e);
}
export function setv(s, v) { const e = q(s); if (!e) return 'NOT FOUND ' + s; if (e.type === 'checkbox') { e.click(); return 'ok ' + e.checked; } e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return 'ok ' + e.value; }
const lum = (c) => { const a = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
const rgb = (s) => { const m = s.replace(/^color\(srgb/, '').match(/[\d.]+/g); if (!m) return [0, 0, 0, 0]; const v = m.map(Number); return s.startsWith('color(srgb') ? [v[0] * 255, v[1] * 255, v[2] * 255, ...v.slice(3)] : v; };   // color-mix() 會算成 color(srgb …)
// ::after 撐大的觸控範圍也算數
const hit = (e, r) => { const a = getComputedStyle(e, '::after'); return a.content !== 'none' && a.position === 'absolute' ? { w: Math.max(r.width, parseFloat(a.width) || 0), h: Math.max(r.height, parseFloat(a.height) || 0) } : { w: r.width, h: r.height }; };
// 這一點有沒有被外層的捲動區 / 裁切框藏起來(可能好幾層)
const clipped = (e, x, y) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { if (getComputedStyle(p).overflowY === 'visible') continue; const r = p.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top + 4 || y > r.bottom - 4) return true; } return false; };
/* 版面檢查:字太小、按鈕太小、超出畫面、文字被切掉、按鈕被蓋住、對比不足、沒有名稱的按鈕 */
export function ui(root = document.body, o = {}) {
  if (root === document.body) { const m = '#onb,.pp-modal,#theatre,#rkPage,#exPage,#bodyView,#solar,#dash'.split(',').map((x) => document.querySelector(x)).find(shown); if (m) root = m; }   // 有全螢幕頁開著時只看那一層
  const W = innerWidth, H = innerHeight, mob = W <= 760, out = { small: {}, target: {}, off: {}, cut: {}, covered: {}, contrast: {}, noname: {} };
  const add = (k, e, x) => { const n = name(e); out[k][n] = x; };
  if (document.documentElement.scrollWidth > W + 1) out.pageOverflow = document.documentElement.scrollWidth;
  for (const e of root.querySelectorAll('*')) {
    if (e.classList.contains('sol-lab') || !shown(e) || e.closest('svg') && e.tagName !== 'svg' || /^(SCRIPT|STYLE|OPTION|CANVAS)$/.test(e.tagName)) continue;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e), inV = r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own && parseFloat(cs.fontSize) < 12 && parseFloat(cs.fontSize) > 0) add('small', e, cs.fontSize);
    if (!inV) continue;
    const scroller = (() => { let p = e.parentElement; while (p && p !== document.body) { const c = getComputedStyle(p); if (/auto|scroll/.test(c.overflowX + c.overflowY)) return p; p = p.parentElement; } return null; })();
    if (own && !scroller && (r.right > W + 2 || r.left < -2)) add('off', e, [r.left, r.right].map(Math.round) + '/' + W);
    if (scroller) { const p = scroller.getBoundingClientRect(); if (own && r.right > p.right + 2 && scroller.scrollWidth > scroller.clientWidth + 2 && getComputedStyle(scroller).overflowX !== 'visible' && scroller.scrollWidth - scroller.clientWidth < 40) add('off', e, 'in ' + name(scroller)); if (r.bottom < p.top || r.top > p.bottom) continue; }
    if (own && e.scrollWidth > e.clientWidth + 2 && cs.overflowX !== 'visible' && cs.textOverflow !== 'ellipsis' && !cs.webkitLineClamp.match(/\d/) && e.clientWidth) add('cut', e, e.scrollWidth + '>' + e.clientWidth);
    const act = /^(BUTTON|A|SELECT|INPUT|SUMMARY)$/.test(e.tagName) || e.getAttribute('role') === 'button';
    if (act) {
      const ht = hit(e, r); if (mob && (ht.w < 43.5 || ht.h < 43.5) && e.id !== 'uxTlToggle' /* 緊貼時間列下緣,往上加大會搶走滑桿的觸控 */ && e.type !== 'checkbox' && e.type !== 'range' && cs.display !== 'inline') add('target', e, Math.round(r.width) + 'x' + Math.round(r.height));
      const x = r.left + r.width / 2, y = r.top + r.height / 2, h = x > 0 && y > 0 && x < W && y < H && document.elementFromPoint(x, y);
      if (h && !e.contains(h) && !h.contains(e) && cs.pointerEvents !== 'none' && !e.closest('label')) { const pr = scroller && scroller.getBoundingClientRect(); let st = h; while (st && st !== scroller && getComputedStyle(st).position !== 'sticky') st = st.parentElement;   /* 捲到固定標題底下的不算 */ if (!pr || ((!st || st === scroller) && !clipped(e, x, y))) add('covered', e, name(h)); }
      if (!(e.getAttribute('aria-label') || e.title || e.innerText?.trim() || e.placeholder || e.labels?.length || e.getAttribute('aria-labelledby') || e.value && e.type === 'button')) add('noname', e, 1);
    }
    if (own && o.contrast !== false) {
      let p = e, bg = null; while (p) { const c = getComputedStyle(p); if (c.backgroundImage !== 'none') { bg = null; break; } const b = rgb(c.backgroundColor); if (b[3] === undefined || b[3] > 0.6) { bg = b; break; } p = p.parentElement; }
      if (bg) { const f = rgb(cs.color), a = f[3] === undefined ? 1 : f[3], m = [0, 1, 2].map((i) => f[i] * a + bg[i] * (1 - a)), l1 = lum(m), l2 = lum(bg), c = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05), big = parseFloat(cs.fontSize) >= 18.5; if (c < (big ? 3 : 4.4) && !e.disabled && !e.closest('[disabled]')) add('contrast', e, c.toFixed(2)); }
    }
  }
  for (const k in out) if (typeof out[k] === 'object' && !Object.keys(out[k]).length) delete out[k];
  return out;
}
export function errs() { if (!window.__err) { window.__err = []; addEventListener('error', (e) => __err.push('E ' + (e.message || (e.target && (e.target.src || e.target.href)))), true); addEventListener('unhandledrejection', (e) => __err.push('R ' + ((e.reason && e.reason.stack) || e.reason))); const c = console.error; console.error = (...a) => { __err.push('C ' + a.map(String).join(' ').slice(0, 300)); c(...a); }; } return window.__err.splice(0); }
// 瀏覽器視窗被蓋住時 rAF 會降到每秒 1 格,動畫看起來像卡住:改用計時器推動
export function fakeRaf() { let id = 1e6; const m = new Map(); window.requestAnimationFrame = (f) => { const k = ++id; m.set(k, setTimeout(() => { m.delete(k); f(performance.now()); }, 16)); return k; }; window.cancelAnimationFrame = (k) => { clearTimeout(m.get(k)); m.delete(k); }; }
export function begin() { errs(); window.OUT = []; window.log = (k, ...a) => OUT.push([k, ...a, ...((e) => (e.length ? ['ERR', e] : []))(errs())]); window.txt = (s, n = 160) => document.querySelector(s)?.innerText.replace(/\s+/g, ' ').slice(0, n); window.by = (re, r = document) => [...r.querySelectorAll('button,a,summary')].filter(shown).find((b) => re.test((b.innerText || '') + (b.title || '') + (b.ariaLabel || ''))); }
// 英文介面裡不該出現的中文(語言切換鈕與專有名詞除外)
export function cjk() {
  const out = {}, ok = /^(中文?|中文 \/ English|.*(千帆|北斗).*)$/, han = /[\u4e00-\u9fff]/, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.textContent.trim(), p = n.parentElement; if (han.test(t) && !ok.test(t) && p && !/^(SCRIPT|STYLE|OPTION)$/.test(p.tagName) && shown(p)) out[t.slice(0, 60)] = name(p); }
  for (const e of document.querySelectorAll('[title],[aria-label],[placeholder]')) for (const a of ['title', 'aria-label', 'placeholder']) { const v = e.getAttribute(a); if (v && han.test(v) && !ok.test(v) && shown(e)) out['@' + v.slice(0, 60)] = name(e); }
  return out;
}
// 走過每一個畫面並跑 ui():回傳有問題的畫面。shot(名稱) 可在每個畫面停下來做別的事
export async function sweep(shot = async () => { }) {
  const mob = innerWidth <= 760, R = {}, at = async (k, ms = 600, root) => { await wait(ms); const u = ui(root); if (lang === 'en') { const z = cjk(); if (Object.keys(z).length) u.chinese = z; } const e = errs(); if (Object.keys(u).length || e.length) R[k] = e.length ? { ...u, err: e } : u; await shot(k, R[k]); };
  const left = (on) => uxSetLeft(on);
  await until(() => satMap.size > 50 && !OP.on); await wait(2800); select(null); left(false); await at('home');
  // 首頁只有兩張小卡,沒選東西時不畫發射場與軌道線;導覽每一頁都在
  if (!document.body.classList.contains('nv-home') || !shown(document.querySelector('#hmSky')) || sites.some((s) => s.entity.show)) R['home-min'] = { data: '首頁小卡沒出現,或發射場沒隱藏' };
  // 2026-12-24 弄壞過的:換星空時太陽、月亮跟著不見;軌跡預設被關掉
  if (!viewer.scene.sun || !viewer.scene.moon || !active.some((s) => s.trail)) R['earth-sky'] = { data: '太陽、月亮或衛星軌跡不見了' };
  navMore(true); await at('nav-more', 300, document.querySelector('#navMore')); navMore(false); document.querySelector('#tlMore').click(); await at('time-more', 300); document.querySelector('#tlMore').click(); navFind(true); document.querySelector('#search').value = 'ISS'; document.querySelector('#search').dispatchEvent(new Event('input')); await at('nav-find', 1200, document.querySelector('#nav')); navFind(false);
  await lateLoad(); OPS.done = true; for (const k of ['theatre', 'rockets', 'exo', 'data', 'solar', 'earth']) { await navGo(k); await until(() => navMode() === k); await wait(400); if (document.body.dataset.mode !== k || !shown(document.querySelector(mob ? '#navTabs' : '#nav nav'))) R['nav-' + k] = { data: '導覽沒切過去或看不到' }; }
  await wait(600);
  for (const p of ['sat', 'sky', 'filter', 'obs', 'launch', 'more', 'view']) { left(true); showPane(p); await at('left-' + p, p === 'sky' ? 3500 : 900); }
  for (const t of ['previous', 'sites', 'astro']) { showPane('launch'); document.querySelector(`.tab[data-tab="${t}"]`).click(); await at('launch-' + t); }
  document.querySelector('#tabBody .astro').click(); left(!mob); await wait(1500); if (mob) document.querySelector('#info .ux-min')?.click(); await at('astro-card'); document.querySelector('#closeInfo').click(); left(true); showPane('launch');
  document.querySelector('.tab[data-tab="upcoming"]').click(); await wait(300); document.querySelector('#tabBody .item').click(); left(!mob); await wait(1500); if (mob) document.querySelector('#info .ux-min')?.click(); await at('launch-card');
  select(satMap.get('25544')); await wait(2500); await at('sat-mini'); { const e = orbit && orbit.trail.positions, d = e ? C.Cartesian3.distance(e[e.length - 1], selected.cart) : 1e9; if (d > 100) R['trail-lag'] = { data: '軌跡線頭離衛星 ' + Math.round(d) + ' 公尺,拉近會抖' }; } if (mob) document.querySelector('#info .ux-min')?.click(); await at('sat-card');
  document.querySelector('#keyPass')?.click(); await wait(300); document.querySelector('#info .btn.look')?.click(); await at('look', 1500); lookStop(true); await wait(500);
  document.querySelector('#winBtn')?.click(); await at('window', 1500); windowStop(); await wait(300); select(null);
  document.querySelector('#uxPass').click(); await at('passport'); document.querySelector('#ppClose').click();
  document.querySelector('#dashBtn').click(); await at('dash', 3000);
  if (mob) for (const b of [...document.querySelectorAll('#dash .dtabs button, #dash nav button, #dash nav a')]) { b.click(); await at('dash-' + b.innerText, 700); }
  closeDash(); await lateLoad();
  await rocketsOpen(); await until(() => shown(document.querySelector('#rkPage'))); await at('rockets', 2500); rkSelect('saturn-v'); await at('rocket-card', 900); rkSelect(null); rocketsClose();
  await exoOpen(); await until(() => shown(document.querySelector('#exPage'))); await at('exo', 4000); for (const k of ['how', 'sky', 'time']) { document.querySelector(`#exPage [data-tab="${k}"]`).click(); await at('exo-' + k, 1500); }
  for (const h of ['TRAPPIST-1', 'KOI-1257', 'HD 75784', 'Kepler-16', 'KOI-351', '51 Eri']) { exSelect(h); await at('exo-' + h, 1200); const la = [...document.querySelectorAll('.ex-cmplab span')].map((e) => e.getBoundingClientRect()), bx = document.querySelector('#exCmp').getBoundingClientRect(); if (!la.length || la.some((r) => r.bottom > bx.bottom + 1 || r.left < bx.left - 1 || r.right > bx.right + 1)) R['exo-names-' + h] = { data: '行星名稱沒顯示完整' }; } exoClose();
  thOpen(); await at('theatre', 2000); thClose();
  await solOpen(); await until(() => SOL.ready && SOL.byTag); await at('solar', 2500);
  // 星空要最先畫,否則會蓋住動畫裡的藍天和地面
  if (!FX.sky.G.children.length || FX.sky.G.children.some((o) => o.renderOrder > -99 || o.material.transparent)) R['sky-order'] = { data: '星空的繪製順序不對' };
  if (mob) { document.querySelector('#solListBtn').click(); await at('solar-list', 700); document.querySelector('#solListBtn').click(); }
  solSelectMission('1977-084'); await wait(2500); await at('solar-mini'); if (mob) document.querySelector('#solMin')?.click(); await at('solar-card'); solSelect(null);
  for (const t of ['dist', 'dsn']) { solTool(t); await at('solar-' + t, 1500); } solTool(null);
  solFreeToggle(true); await at('solar-free'); solFreeToggle(false); solHistStart(); await at('solar-hist', 2500); solHistStop(false);
  // 著陸點卡片要配到對的任務:發射日在降落日之前、相隔不到三年
  const bad = {}; for (const b in BODY_SITES) for (const [en, , , , date, , , solo] of BODY_SITES[b]) { if (solo) continue; const m = bodyMission(en), d = m && (Date.parse(date) - Date.parse(m.launch)) / 864e5; if (!(d > 0 && d < 1100)) bad[en] = m ? `配到 ${m.name},發射 ${m.launch},降落 ${date}` : '找不到任務'; }
  if (Object.keys(bad).length) { R['landing-sites'] = { data: bad }; await shot('landing-sites', R['landing-sites']); }
  bodyOpen('Moon'); await at('moon', 5000); bodyClose(false); await wait(300); solClose();
  // 開場:重看一次 → 開始探索 → 太陽系開場(土星 → 全景,清單收起)
  opReplay(); await until(() => OP.el && OP.el.classList.contains('live')); await at('opening', 1500); OP.el.querySelector('.op-go').click(); await wait(4500); await at('home-again');
  if (!UX.reduced) { SOL.sel = null; OPS.done = false; await solOpen({ intro: true }); if (!OPS.on) throw new Error('太陽系開場沒有播'); await until(() => !OPS.on); await at('solar-intro-end', 1500); solClose(); }
  return R;
}
