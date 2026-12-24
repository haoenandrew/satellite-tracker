/* nav.js — 全站共用的導覽與首頁小卡。
 * 導覽:電腦在最上方一條(#nav),手機多一排底部分頁(#navTabs);火箭、儀表板等每個畫面都看得到。播動畫、導覽故事、窗外視角時收起。
 * navMode() 看各模組的開關狀態決定現在在哪裡,寫到 body[data-mode](nav.css 依它排版);navGo(去哪) 先關掉其他畫面再打開。
 * 首頁小卡(#home):今晚看什麼(tonight.js 的結果)與下一次發射(app.js 的 launches);面板打開或選了東西時收起。
 * 卡片版型:cardFold() 把資訊卡的各段收成一行一行,點開才展開(衛星、發射場、發射、太空人);太陽系的在 solar.js 用 solFold()。 */
'use strict';
const NAV = { el: null, tabs: null, home: null, mode: '', key: '', seq: 0, open: new Set() };
const NAV_ITEMS = [   // 代號, 圖示, 中, 英, 手機用的短名
  ['earth', 'globe', '地球', 'Earth'], ['solar', 'planet', '太陽系', 'Solar system', '太陽系', 'Solar'], ['theatre', 'theatre', '任務旅程', 'Missions', '旅程', 'Missions'],
  ['rockets', 'rocket', '火箭', 'Rockets'], ['exo', 'telescope', '系外行星', 'Exoplanets'], ['data', 'dash', '數據', 'Data'],
];
const navIs = (f) => { try { return !!f(); } catch { return false; } };   // 晚載的模組可能還沒定義
function navMode() {
  if (OP.on) return 'opening';
  if (navIs(() => FILM.on) || navIs(() => FF.on) || navIs(() => EV.rp)) return 'film';
  if (navIs(() => TOUR.cur) || navIs(() => WIN.on) || navIs(() => LOOK.on)) return 'view';
  if (navIs(() => TH.open)) return 'theatre';
  if (navIs(() => RK.open)) return 'rockets';
  if (navIs(() => EX.open)) return 'exo';
  if (navIs(() => BV.open)) return 'body';
  if (navIs(() => DB.open)) return 'data';
  return navIs(() => SOL.open) ? 'solar' : 'earth';
}
/* 關掉目前的畫面(keep = 不要關太陽系) */
function navClose(keep) {
  navMore(false); navFind(false);
  if (navIs(() => TH.open)) thClose(true);
  if (navIs(() => RK.open)) rocketsClose();
  if (navIs(() => EX.open)) exoClose();
  if (navIs(() => DB.open)) closeDash();
  if (navIs(() => BV.open)) bodyClose(!keep);
  if (!keep && SOL.open) solClose();
}
async function navGo(k) {
  document.querySelectorAll('#nav .busy,#navTabs .busy').forEach((b) => b.classList.remove('busy'));
  const n = ++NAV.seq;   // 還在載入時又點了別處:以最後一次為準
  const cur = NAV.mode = navMode();
  if (k === 'more') { navMore(!NAV.el.classList.contains('more-on')); return; }
  if (innerWidth <= 760) uxSetLeft(false);
  if (k === cur) { navMore(false); if (k === 'earth') { if (selected) select(null); $('#homeBtn').click(); } else if (k === 'solar') SOL.el.querySelector('#solHome')?.click(); else if (k === 'exo') exTab('home'); return; }
  const back = k === 'earth' && SOL.open;
  if (k === 'solar' && cur === 'earth' && !(await navZoomOut(n))) return;
  navClose(k === 'solar' || k === 'theatre'); if (back) navZoomIn();
  if (k === 'solar' && !SOL.open) solOpen({ intro: true });
  if (k === 'data') openDash('');
  if (k === 'theatre' || k === 'rockets' || k === 'exo') {
    const busy = (on) => document.querySelectorAll('#nav nav [data-k],#navTabs [data-k]').forEach((b) => b.classList.toggle('busy', on && b.dataset.k === k));   // 第一次要等程式下載,先讓按鈕閃動
    busy(true); await lateLoad(); if (n !== NAV.seq) return; busy(false);
    if (k === 'theatre') thOpen(); else if (k === 'rockets') { await rocketsOpen(); if (n !== NAV.seq) rocketsClose(); } else { await exoOpen(); if (n !== NAV.seq) exoClose(); }
  }
  navTick();
}
/* 地球 ↔ 太陽系:鏡頭先拉遠再換畫面,回來時從遠處飛近,而不是直接切換。回傳 false = 途中又點了別處 */
function navZoomOut(n) {
  const c = viewer.camera, p = c.positionCartographic; if (UX.reduced || !p || document.hidden) return true;
  NAV.view = selected ? null : { destination: c.position.clone(), orientation: { heading: c.heading, pitch: c.pitch, roll: c.roll } };
  const w = document.getElementById('cesiumContainer'); setFollow(false); perfWake(); w.classList.add('nv-out');
  return new Promise((ok) => {
    c.flyTo({ destination: C.Cartesian3.fromRadians(p.longitude, p.latitude, Math.min(MAX_ZOOM * 0.9, Math.max(p.height * 3.2, 6e7))), duration: 0.75, easingFunction: C.EasingFunction.CUBIC_IN });
    setTimeout(() => { w.classList.remove('nv-out'); ok(n === NAV.seq); }, 740);
  });
}
function navZoomIn() {
  const v = NAV.view; NAV.view = null; if (UX.reduced || !v || document.hidden) return;
  const c = viewer.camera, g = C.Cartographic.fromCartesian(v.destination); perfWake();
  c.setView({ destination: C.Cartesian3.fromRadians(g.longitude, g.latitude, Math.min(MAX_ZOOM * 0.9, Math.max(g.height * 3.2, 6e7))) });
  c.flyTo({ ...v, duration: 1.3, easingFunction: C.EasingFunction.CUBIC_OUT });
}
/* 卡片的大數字:打開時從 0 快速跑到現在的值(0.5 秒),之後照常即時更新 */
function navCount(el) {
  const m = el && /^[\d.,]+$/.exec(el.textContent.trim()); if (!m || UX.reduced || document.hidden) return;
  const end = +m[0].replace(/,/g, ''), d = (m[0].split('.')[1] || '').length, t0 = performance.now(), sep = m[0].includes(','); if (!(end > 0)) return;
  const f = () => { const k = Math.min(1, (performance.now() - t0) / 500), v = (end * (1 - Math.pow(1 - k, 3))).toFixed(d); if (!el.isConnected) return; el.textContent = sep ? Number(v).toLocaleString('en-US', { minimumFractionDigits: d }) : v; if (k < 1) requestAnimationFrame(f); };
  f();
}
/* 「更多」選單:電腦從右上角展開,手機從底部展開 */
function navMore(on, kb) {
  NAV.el.classList.toggle('more-on', on); NAV.el.querySelector('#nvMore').setAttribute('aria-expanded', String(on)); const t = NAV.tabs.querySelector('[data-k=more]'); if (t) t.setAttribute('aria-expanded', String(on));
  const m = document.getElementById('navMore'); m.hidden = !on; if (!on) return;
  const mob = innerWidth <= 760, it = (id, icon, zh, en) => `<button type="button" data-m="${id}">${ic(icon)}<span>${esc(tx(zh, en))}</span></button>`;
  m.innerHTML = (mob ? it('exo', 'telescope', '系外行星', 'Exoplanets') + it('data', 'dash', '數據', 'Data') : '') + it('share', 'link', '分享這個畫面', 'Share this view') + it('pass', 'medal', '太空觀測護照', 'Space Passport') + it('dice', 'dice', '隨機探索', 'Surprise me')
    + it('guide', 'compass', '一分鐘導覽', 'One-minute tour') + it('help', 'help', '操作說明', 'Help') + it('theme', 'theme', '切換深色 / 淺色', 'Dark / light') + (NAV.mode === 'earth' && innerWidth <= 1100 ? it('imm', 'expand', '只看畫面(隱藏面板)', 'Hide all panels') : '') + it('intro', 'play', '重看開場', 'Replay the opening');
  m.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { const k = b.dataset.m; navMore(false); navDo(k); })); if (kb) m.querySelector('button').focus({ preventScroll: true });
}
function navDo(k) {
  if (k === 'exo' || k === 'data') navGo(k);
  else if (k === 'theme') $('#themeBtn').click();
  else if (k === 'share') $('#shareBtn').click();
  else if (k === 'pass') ppOpen(false);
  else if (k === 'imm') $('#uxImm').click();
  else if (k === 'intro') { navClose(false); opReplay(); }
  else { navClose(false); if (k === 'guide') guideStart(); else if (k === 'help') uxOnboard(true); else if (k === 'dice') $('#uxDice').click(); }
}
/* 搜尋:窄畫面只有一個圖示,按了才展開成一整條 */
function navFind(on) {
  NAV.el.classList.toggle('find-on', on); const s = $('#search'); if (on) s.focus(); else { s.value = ''; $('#results').classList.add('hidden'); }
}
function navDraw() {
  if (!NAV.el) return; const el = NAV.el, q = (s) => el.querySelector(s), btn = ([k, icon, zh, en, z2, e2], tab) => `<button type="button" data-k="${k}">${tab ? ic(icon) : ''}<span>${esc(tab ? tx(z2 || zh, e2 || en) : tx(zh, en))}</span></button>`;
  q('#nvName').textContent = tx('全球衛星追蹤系統', 'Satellite Tracker'); q('#nvName').title = tx('重看開場', 'Replay the opening');
  q('nav').innerHTML = NAV_ITEMS.map((x) => btn(x)).join(''); NAV.tabs.innerHTML = NAV_ITEMS.slice(0, 4).map((x) => btn(x, true)).join('') + btn(['more', 'menu', '更多', 'More'], true);
  q('nav').setAttribute('aria-label', tx('主要導覽', 'Main')); NAV.tabs.setAttribute('aria-label', tx('主要導覽', 'Main'));
  q('#nvLang').textContent = tx('EN', '中文');
  for (const [id, zh, en] of [['nvFind', '搜尋', 'Search'], ['nvMore', '更多', 'More'], ['nvFindX', '關閉搜尋', 'Close search']]) { const b = q('#' + id); b.title = tx(zh, en); b.setAttribute('aria-label', b.title); }
  [q('nav'), NAV.tabs].forEach((n) => n.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => navGo(b.dataset.k))));
  const tm = $('#tlMore'); if (tm) { tm.title = tx('範圍、日期、前後跳', 'Range, date, step'); tm.setAttribute('aria-label', tm.title); }
  NAV.mode = ''; navTick(); homeDraw(true);
}
function navTick() {
  const m = navMode(), B = document.body;
  if (m !== NAV.mode) {
    NAV.mode = m; B.dataset.mode = m; const on = m === 'body' ? 'solar' : m;
    [NAV.el.querySelector('nav'), NAV.tabs].forEach((n) => n.querySelectorAll('[data-k]').forEach((b) => { const a = b.dataset.k === on || (n === NAV.tabs && b.dataset.k === 'more' && (on === 'exo' || on === 'data')); b.classList.toggle('on', a); if (a) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }));
  }
  const h = m === 'earth' && B.classList.contains('left-closed') && $('#info').classList.contains('hidden') && !B.classList.contains('immersive') && !navIs(() => GUIDE.on) && !navIs(() => SKY.map);
  if (h !== B.classList.contains('nv-home')) { B.classList.toggle('nv-home', h); if (h) homeDraw(true); }
}

/* ---------- 首頁小卡 ---------- */
const homeNext = () => { const L = (launches.upcoming || []).filter((l) => Date.parse(l.net) > Date.now()), P = (l) => (typeof l.net_precision === 'object' ? l.net_precision?.abbrev : l.net_precision) || ''; return L.find((l) => !/DAY|WEEK|MONTH|QUARTER|YEAR|HALF|^[DWMQYH]\d*$/i.test(P(l))) || null; };
function homeLeft(ms) { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), z = (x) => String(x).padStart(2, '0'); return d ? tx(`${d} 天 ${Math.floor(s / 3600) % 24} 小時`, `${d} d ${Math.floor(s / 3600) % 24} h`) : `${z(Math.floor(s / 3600))}:${z(Math.floor(s / 60) % 60)}:${z(s % 60)}`; }
function homeDraw(force) {
  if (!NAV.home || typeof launches === 'undefined' || !document.body.classList.contains('nv-home')) return;
  const p = TN.state === 'ok' && TN.list.length ? TN.list.slice().sort((a, b) => tnScore(b) - tnScore(a)).find((x) => x.b > Date.now()) : null, l = homeNext(), key = [lang, TN.state, p && p.id + p.a, l && l.id].join('|');
  if (key !== NAV.key || force) {
    NAV.key = key; const big = (a, b, c) => `<small>${esc(a)}</small><b>${b}</b><span>${esc(c)}</span>`;
    const t = !obs ? big(tx('今晚,從你的位置', 'Tonight, from where you are'), esc(tx('抬頭看什麼?', 'What’s overhead?')), tx('設定位置,看太空站幾點經過', 'Set your location to see when the station passes')) : p ? big(tx(`${tnWhen(p)},從你的位置`, `${tnWhen(p)}, overhead`), esc(tnHM(p.a)), `${tnName(p.s)} · ${tnDir(p.azA)} · ${tx(`${Math.max(1, Math.round((p.b - p.a) / 60000))} 分鐘`, `${Math.max(1, Math.round((p.b - p.a) / 60000))} min`)}`)
      : big(tx('今晚,從你的位置', 'Tonight, from where you are'), esc(TN.state === 'busy' ? tx('計算中…', 'Working it out…') : tx('今晚休息', 'A quiet night')), TN.state === 'busy' ? tx('正在找今晚看得到的衛星', 'Looking for visible passes') : tx('沒有夠亮的衛星經過,點開看天象', 'No bright passes; open for the sky tonight'));
    const [rk, ms] = l ? String(l.name).split(' | ') : [];
    NAV.home.innerHTML = `<button type="button" class="hm-c" id="hmSky">${t}</button>${l ? `<button type="button" class="hm-c" id="hmLaunch">${big(tx('下一次發射', 'Next launch'), `<i id="hmT">${homeLeft(Date.parse(l.net) - Date.now())}</i>`, [rk, ms].filter(Boolean).join(' · '))}</button>` : ''}`;
    $('#hmSky').onclick = () => { uxSetLeft(true); showPane(obs ? 'sat' : 'obs'); }; const b = $('#hmLaunch'); if (b) b.onclick = () => showLaunchPanel(launchById[l.id] || l);
  } else if (l) { const e = $('#hmT'); if (e) e.textContent = homeLeft(Date.parse(l.net) - Date.now()); }
}

/* ---------- 資訊卡:各段收成一行,點開才展開;開過的在這次造訪會記得 ---------- */
function foldMake(box, title, nodes, open) {
  const d = document.createElement('details'); d.className = 'fold'; const k = title.replace(/[\d(),()]+/g, '').trim(); d.open = NAV.open.has(k) || (open && !NAV.open.has('-' + k));
  const s = document.createElement('summary'), long = /^(.+?) ?\((.{8,})\)$/.exec(title); s.textContent = long ? long[1] : title;   // 標題裡的長註解移到裡面
  if (long) { const p = document.createElement('p'); p.className = 'muted small'; p.textContent = long[2]; nodes = [p, ...nodes]; } d.append(s, ...nodes); box.append(d); d.ontoggle = () => { NAV.open.delete(k); NAV.open.delete('-' + k); NAV.open.add((d.open ? '' : '-') + k); }; return d;
}
const infoThree = (L) => { const a = L.filter(([v]) => v || v === 0).slice(0, 3); return a.length ? `<div class="ic-three">${a.map(([v, l]) => `<div><b>${esc(String(v))}</b><small>${esc(l)}</small></div>`).join('')}</div>` : ''; };
function cardFold(info) {
  const kind = typeof infoCtx !== 'undefined' && infoCtx ? infoCtx.kind : 'sat'; let first = true;
  for (const s of info.querySelectorAll(':scope > .sec')) {
    const h = s.querySelector(':scope > h3'); if (!h) continue; const t = h.textContent.trim(), rest = [...s.childNodes].filter((n) => n !== h); h.remove();
    foldMake(s, t, rest, kind !== 'sat' && first); first = false; s.classList.add('folded');
  }
}

(function () {
  const el = NAV.el = document.createElement('header'); el.id = 'nav';
  el.innerHTML = `<button type="button" id="nvName"></button><nav></nav><div class="nv-find" id="nvFindBox"><button type="button" class="nv-i" id="nvFindX">${ic('back')}</button></div><button type="button" class="nv-i" id="nvFind">${ic('search')}</button><button type="button" id="nvLang"></button><button type="button" class="nv-i" id="nvMore" aria-expanded="false">${ic('menu')}</button>`;
  NAV.tabs = document.createElement('nav'); NAV.tabs.id = 'navTabs';
  const m = document.createElement('div'); m.id = 'navMore'; m.hidden = true; NAV.home = document.createElement('section'); NAV.home.id = 'home';
  document.body.append(el, NAV.tabs, m, NAV.home);
  el.querySelector('#nvName').onclick = () => { navClose(false); opReplay(); };
  el.querySelector('#nvFind').onclick = () => navFind(true); el.querySelector('#nvFindX').onclick = () => navFind(false);
  el.querySelector('#nvMore').onclick = (e) => navMore(!el.classList.contains('more-on'), !e.detail); el.querySelector('#nvLang').onclick = () => $('#langBtn').click();
  addEventListener('pointerdown', (e) => { if (!m.hidden && !e.target.closest('#navMore,#nvMore,#navTabs')) navMore(false); if (el.classList.contains('find-on') && !e.target.closest('#nav')) navFind(false); }, true);
  addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!m.hidden) { e.stopImmediatePropagation(); navMore(false); } else if (el.contains(document.activeElement) && document.activeElement.id === 'search') { e.stopImmediatePropagation(); navFind(false); document.activeElement.blur(); } }, true);
})();
/* app.js 的 init() 建好介面後呼叫 */
function navInit() {
  const box = document.querySelector('#left .searchbox'); NAV.el.querySelector('#nvFindBox').append(box);
  // 選了搜尋結果:先回到看得到它的畫面(衛星、圖層 → 地球;任務、彗星 → 太陽系)
  $('#results').addEventListener('click', (e) => { const d = e.target.closest('[data-i],[data-load],[data-lay],[data-dm],[data-cm],[data-rk]'); if (!d) return; navClose('dm' in d.dataset || 'cm' in d.dataset); if ('lay' in d.dataset) uxSetLeft(true); }, true);
  const f = $('#uxOpenLeft'); if (f && !f.querySelector('span')) { f.insertAdjacentHTML('beforeend', '<span></span>'); uxOpenLabel(); }
  // 時間列:範圍、日期、前後跳收在時鐘按鈕裡
  const tm = document.createElement('button'); tm.type = 'button'; tm.id = 'tlMore'; tm.className = 'mini'; tm.innerHTML = ic('clock'); $('#timebar').append(tm);
  tm.onclick = () => tm.setAttribute('aria-expanded', String(document.body.classList.toggle('tl-more')));
  navDraw(); setInterval(navTick, 150); setInterval(() => { if (!document.hidden) homeDraw(); }, 1000);
}
