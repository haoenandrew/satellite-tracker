/* 各國火箭圖鑑:#rockets=1 全螢幕頁。資料 data/rockets.json(scripts/build_rockets.py 產生),形狀由 rockets-svg.js 畫。 */
const RK0 = /rockets=([^&]*)/.exec(location.hash);
const RK = { data: null, open: false, sel: null, f: { country: 'all', era: 'all', status: 'all', tw: false, q: '' }, zoom: 1, loading: null };
const RK_L = (zh, en) => (lang === 'zh' ? zh : en);
Object.assign(I18N.zh, { q_rockets: '火箭圖鑑', rockets_title: '各國火箭圖鑑(同比例大小比較)' });
Object.assign(I18N.en, { q_rockets: 'Rockets', rockets_title: 'Rocket encyclopedia (to-scale lineup)' });
const RK_CTRY = { US: ['🇺🇸', '美國', 'USA'], RU: ['🇷🇺', '蘇聯 / 俄羅斯', 'USSR / Russia'], EU: ['🇪🇺', '歐洲', 'Europe'], CN: ['🇨🇳', '中國', 'China'], JP: ['🇯🇵', '日本', 'Japan'], IN: ['🇮🇳', '印度', 'India'],
  UK: ['🇬🇧', '英國', 'UK'], IL: ['🇮🇱', '以色列', 'Israel'], IR: ['🇮🇷', '伊朗', 'Iran'], KP: ['🇰🇵', '北韓', 'N. Korea'], KR: ['🇰🇷', '南韓', 'S. Korea'], TW: ['🇹🇼', '台灣', 'Taiwan'] };
const RK_ERA = { coldwar: ['冷戰太空競賽 (~1975)', 'Space race (to 1975)'], shuttle: ['太空梭時代 (1976–1999)', 'Shuttle era (1976–99)'], modern: ['現代 (2000–2014)', 'Modern (2000–14)'], newspace: ['新太空 (2015~)', 'New Space (2015+)'] };
const RK_ST = { active: ['現役', 'Active'], retired: ['已退役', 'Retired'], testing: ['測試中', 'Testing'], suborbital: ['探空(次軌道)', 'Sub-orbital'] };
const RK_REF = [{ n: ['人 1.75 m', 'Person 1.75 m'], h: 1.75, c: '#ffd54f' }, { n: ['波音 747(長 71 m)', 'Boeing 747 (71 m)'], h: 70.7, c: '#9aa3b2' }, { n: ['自由女神(93 m)', 'Statue of Liberty (93 m)'], h: 93, c: '#5ec8a8' }];
const rkName = (r) => (lang === 'zh' ? r.name_zh : r.name);
const rkTxt = (r) => (lang === 'zh' ? r.zh : r.en);
const rkEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function rkLoad() { return (RK.loading = RK.loading || fetch('data/rockets.json').then((r) => r.json()).then((j) => (RK.data = j.rockets)).catch(() => (RK.data = []))); }
const rocketsDataP = rkLoad;
const rkFmt = (v, u, approx) => (v == null ? '—' : (approx ? '≈ ' : '') + (v >= 100 ? Math.round(v).toLocaleString() : +v.toFixed(v < 10 ? 2 : 1)) + ' ' + u);

function rkVisible() {
  const f = RK.f, q = f.q.trim().toLowerCase();
  return RK.data.filter((r) => (f.country === 'all' || r.country === f.country) && (f.era === 'all' || r.era === f.era) && (f.status === 'all' || r.status === f.status)
    && (!f.tw || (r.tw && r.tw.length) || r.country === 'TW') && (!q || (r.name + ' ' + r.name_zh + ' ' + r.id + ' ' + r.agency).toLowerCase().includes(q)))
    .sort((a, b) => a.h - b.h);
}
function rkAnalogy(r) {
  const a = [];
  a.push(RK_L(`高 ${r.h} 公尺 ≈ ${Math.round(r.h / 3)} 層樓;是台北 101(508 m)的 ${Math.round(r.h / 5.08)}%`, `${r.h} m tall ≈ ${Math.round(r.h / 3)} storeys; ${Math.round(r.h / 5.08)}% of Taipei 101 (508 m)`));
  if (r.mass) a.push(RK_L(`起飛重量約 ${r.mass} 噸 ≈ ${Math.round(r.mass / 1.5).toLocaleString()} 輛小客車`, `Liftoff mass ~${r.mass} t ≈ ${Math.round(r.mass / 1.5).toLocaleString()} cars`));
  if (r.leo) a.push(RK_L(`低軌道可載約 ${r.leo.toLocaleString()} 公斤 ≈ ${r.leo >= 1500 ? Math.round(r.leo / 1500) + ' 輛小客車' : Math.max(1, Math.round(r.leo / 70)) + ' 個成年人'}`, `LEO payload ~${r.leo.toLocaleString()} kg ≈ ${r.leo >= 1500 ? Math.round(r.leo / 1500) + ' cars' : Math.max(1, Math.round(r.leo / 70)) + ' adults'}`));
  return a;
}
const rkNorm = (x) => String(x || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
function rocketIdFor(name) {
  if (!RK.data || !name) return null; const n = rkNorm(name).replace(/ /g, ''); const cnt = {}, ks = [];
  for (const r of RK.data) { const w = rkNorm(r.name).split(' '); const set = new Set([w.join(''), w.slice(0, 3).join(''), w.slice(0, 2).join('')]); if (w[0].length >= 5) set.add(w[0]); set.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; ks.push([k, r.id]); }); }
  let best = null, bl = 0; for (const [k, id] of ks) if (cnt[k] === 1 && k.length > bl && n.includes(k)) { best = id; bl = k.length; }
  return best;
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest && e.target.closest('[data-rkname]'); if (!a) return; e.preventDefault();
  await rkLoad(); const id = rocketIdFor(a.dataset.rkname);
  if (id) rocketsOpen(id); else { setStatus(RK_L('圖鑑裡還沒有這款火箭', 'Not in the encyclopedia yet'), 3000); }
});
function rkEntryButtons() {
  const bar = document.querySelector('.quick');
  if (bar && !$('#rocketsBtn')) {
    const b = document.createElement('button'); b.id = 'rocketsBtn'; b.className = 'qbtn'; b.title = RK_L('各國火箭圖鑑', 'Rocket encyclopedia');
    b.innerHTML = `<i data-ic="rocket"></i><span>${rkEsc(RK_L('火箭圖鑑', 'Rockets'))}</span>`;
    b.onclick = () => rocketsOpen(); const solar = $('#solarBtn'); solar ? solar.after(b) : bar.appendChild(b);
    if (typeof applyIcons === 'function') applyIcons(b);
  }
  const pane = document.querySelector('.pane[data-pane="launch"]');
  if (pane && !$('#rkCard')) {
    const c = document.createElement('button'); c.id = 'rkCard'; c.className = 'rk-card';
    c.innerHTML = `<span class="rk-card-i">${ic('rocket')}</span><span><b>${rkEsc(RK_L('各國火箭圖鑑', 'Rocket encyclopedia'))}</b><small>${rkEsc(RK_L('70 款火箭同比例比大小,含台灣篇', '70 rockets to scale, incl. a Taiwan chapter'))}</small></span><span class="rk-go">›</span>`;
    c.onclick = () => rocketsOpen(); pane.insertBefore(c, pane.firstChild);
  }
}
async function rocketsOpen(id) {
  if (RK.open && !id) return;
  await rkLoad();
  if (!RK.root) {
    RK.root = document.createElement('div'); RK.root.id = 'rkPage'; RK.root.className = 'rk-page'; document.body.appendChild(RK.root);
    RK.root.addEventListener('keydown', (e) => { if (e.key === 'Escape') rocketsClose(); });
  }
  RK.open = true; document.body.classList.add('rk-open');
  if (id && RK.data.find((r) => r.id === id)) RK.sel = id; else if (!RK.sel) RK.sel = null;
  if (location.hash.indexOf('rockets=') < 0) history.replaceState(null, '', location.pathname + location.search + '#rockets=' + (RK.sel || '1'));
  rkRender(); RK.root.querySelector('.rk-x')?.focus();
}
function rocketsClose() {
  if (!RK.open) return; RK.open = false; document.body.classList.remove('rk-open'); RK.root?.remove(); RK.root = null;
  if (location.hash.indexOf('rockets=') >= 0) { history.replaceState(null, '', location.pathname + location.search); if (typeof writeHash === 'function') writeHash(); }
}
function rkFilters() {
  const opts = (obj, key, all) => `<option value="all">${rkEsc(all)}</option>` + Object.keys(obj).map((k) => `<option value="${k}" ${RK.f[key] === k ? 'selected' : ''}>${rkEsc(Array.isArray(obj[k]) ? (obj[k].length === 3 ? obj[k][0] + ' ' + RK_L(obj[k][1], obj[k][2]) : RK_L(obj[k][0], obj[k][1])) : obj[k])}</option>`).join('');
  return `<input id="rkQ" class="rk-q" type="search" placeholder="${rkEsc(RK_L('搜尋火箭…', 'Search rockets…'))}" value="${rkEsc(RK.f.q)}">
  <select id="rkC" aria-label="country">${opts(RK_CTRY, 'country', RK_L('全部國家', 'All countries'))}</select>
  <select id="rkE" aria-label="era">${opts(RK_ERA, 'era', RK_L('全部年代', 'All eras'))}</select>
  <select id="rkS" aria-label="status">${opts(RK_ST, 'status', RK_L('全部狀態', 'All statuses'))}</select>
  <button id="rkTw" class="rk-chip ${RK.f.tw ? 'on' : ''}">${rkEsc(RK_L('台灣篇', 'Taiwan'))}</button>`;
}
function rkStage() {
  const list = rkVisible(); if (!list.length) return `<div class="rk-empty">${rkEsc(RK_L('沒有符合的火箭', 'No rockets match'))}</div>`;
  const maxH = Math.max(...list.map((r) => r.h), 20), stageH = (innerWidth <= 760 ? Math.max(150, RK.sel ? innerHeight * 0.22 : innerHeight - 300) : Math.max(200, innerHeight - 215));
  const s = (stageH / maxH) * RK.zoom;
  let cols = '', gx = 0;
  for (const r of list) {
    const o = rocketSvg(r, s, { hi: -1 });
    cols += `<button class="rk-col ${RK.sel === r.id ? 'sel' : ''}" data-id="${r.id}" aria-label="${rkEsc(rkName(r))}" style="width:${Math.max(o.w, 54).toFixed(0)}px"><span class="rk-fig" style="height:${(maxH * s + 12).toFixed(0)}px">${o.svg}</span><span class="rk-nm">${rkEsc(rkName(r))}</span><span class="rk-yr">${r.first}${r.tw && r.tw.length ? ' 🇹🇼' : ''}${r.country === 'TW' ? ' 🇹🇼' : ''}</span></button>`;
    gx += o.w;
  }
  // 參考物與刻度線
  const total = maxH * s + 12;
  const rulers = [10, 20, 50, 100].filter((m) => m < maxH * 0.98).map((m) => `<div class="rk-rule" style="bottom:${(m * s + 6 + 53).toFixed(0)}px"><span>${m} m</span></div>`).join('');
  const refs = RK_REF.filter((x) => x.h <= maxH * 1.02 && x.h * s > 3).map((x) => `<div class="rk-ref" style="bottom:${(x.h * s + 6 + 53).toFixed(0)}px;border-color:${x.c}"><span style="color:${x.c}">${rkEsc(RK_L(x.n[0], x.n[1]))}</span></div>`).join('');
  return `<div class="rk-scroll" id="rkScroll"><div class="rk-lineup" style="min-height:${(total + 48).toFixed(0)}px">${rulers}${refs}<div class="rk-cols">${cols}</div></div></div>`;
}
function rkDetail() {
  const r = RK.data.find((x) => x.id === RK.sel); if (!r) return `<div class="rk-hint">${rkEsc(RK_L('點選左側任一枚火箭,看它的分節構造、規格與照片。', 'Pick a rocket to see its stages, specs and a photo.'))}</div>`;
  const ap = (k) => (r.approx || []).includes(k);
  const ct = RK_CTRY[r.country] || ['', r.country, r.country];
  const o = rocketSvg(r, Math.min(420 / r.h, 14), { hi: RK.hi == null ? -1 : RK.hi, uid: 'd' });
  const stRows = r.stages.map((s, i) => `<button class="rk-st ${RK.hi === i ? 'on' : ''}" data-st="${i}"><i style="background:${RKS.STAGE_COLORS[i % 4]}"></i><span><b>${rkEsc(RK_L('第 ' + (i + 1) + ' 節', 'Stage ' + (i + 1)))}</b> ${rkEsc(s.name)}<small>${rkEsc(s.engines || '')}${s.fuel ? ' · ' + rkEsc(s.fuel) : ''} · ${s.h} m</small></span></button>`).join('')
    + (r.boosters ? `<button class="rk-st ${RK.hi === r.stages.length ? 'on' : ''}" data-st="${r.stages.length}"><i style="background:#d8b04a"></i><span><b>${rkEsc(RK_L('助推器 × ' + r.boosters.n, 'Boosters × ' + r.boosters.n))}</b> ${rkEsc(r.boosters.engines || '')}<small>${r.boosters.h} m</small></span></button>` : '')
    + (r.id === 'space-shuttle' ? `<button class="rk-st ${RK.hi === r.stages.length + (r.boosters ? 1 : 0) ? 'on' : ''}" data-st="${r.stages.length + (r.boosters ? 1 : 0)}"><i style="background:#eef0f2"></i><span><b>${rkEsc(RK_L('軌道器', 'Orbiter'))}</b><small>37.1 m</small></span></button>` : '');
  const tw = r.country === 'TW' ? `<div class="rk-tw">🇹🇼 ${rkEsc(RK_L('台灣自製火箭', 'Made in Taiwan'))}</div>` : r.tw && r.tw.length ? `<div class="rk-tw">🇹🇼 ${rkEsc(RK_L('發射過台灣衛星:', 'Launched Taiwan satellites: '))}${rkEsc(r.tw.join('、'))}</div>` : '';
  const ph = r.photo ? `<figure class="rk-photo"><img src="${rkEsc(r.photo.url)}" alt="${rkEsc(rkName(r))}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('figure').remove()"><figcaption>${rkEsc(RK_L('真實照片', 'Photo'))}:${rkEsc(r.photo.credit)}${r.photo.page ? ` · <a href="${rkEsc(r.photo.page)}" target="_blank" rel="noopener">Wikimedia</a>` : ''}</figcaption></figure>` : `<div class="rk-nophoto">${rkEsc(RK_L('這款暫無可用授權照片,以示意圖呈現', 'No freely licensed photo available — schematic shown'))}</div>`;
  const spec = (k, v) => `<div><dt>${rkEsc(k)}</dt><dd>${v}</dd></div>`;
  return `<div class="rk-d">${ph}
    <div class="rk-dh"><div><h2>${rkEsc(rkName(r))}</h2><div class="rk-sub">${ct[0]} ${rkEsc(RK_L(ct[1], ct[2]))} · ${rkEsc(r.agency)} · ${rkEsc(RK_L(RK_ST[r.status][0], RK_ST[r.status][1]))}</div></div><button class="rk-xs" id="rkBack" aria-label="close">✕</button></div>
    <p class="rk-intro">${rkEsc(rkTxt(r))}</p>${tw}
    <div class="rk-ana"><div class="rk-fig2">${o.svg}</div><div class="rk-sts"><div class="rk-h3">${rkEsc(RK_L('分節構造(點選高亮)', 'Stages (tap to highlight)'))}</div>${stRows}</div></div>
    <dl class="rk-spec">${spec(RK_L('全高', 'Height'), rkFmt(r.h, 'm', ap('h')))}${spec(RK_L('最大直徑', 'Diameter'), rkFmt(r.d, 'm', ap('d')))}${spec(RK_L('起飛重量', 'Liftoff mass'), rkFmt(r.mass, RK_L('噸', 't'), ap('mass')))}${spec(RK_L('起飛推力', 'Thrust'), rkFmt(r.thrust, 'kN', ap('thrust')))}${spec(RK_L('低軌酬載', 'LEO payload'), rkFmt(r.leo, 'kg', ap('leo')))}${spec(RK_L('首飛', 'First flight'), r.first + (r.last ? ' – ' + r.last : ''))}${spec(RK_L('重複使用', 'Reusable'), r.reusable ? RK_L('是', 'Yes') : RK_L('否', 'No'))}${spec(RK_L('載人', 'Crewed'), r.crewed ? RK_L('可載人', 'Yes') : RK_L('否', 'No'))}</dl>
    <div class="rk-h3">${rkEsc(RK_L('白話比一比', 'In everyday terms'))}</div><ul class="rk-ul">${rkAnalogy(r).map((x) => `<li>${rkEsc(x)}</li>`).join('')}</ul>
    <div class="rk-act"><button class="btn" id="rkPost">${ic('camera')} ${rkEsc(RK_L('存成明信片', 'Save postcard'))}</button><button class="btn" id="rkShare">${ic('link')} ${rkEsc(RK_L('複製連結', 'Copy link'))}</button></div>
    <p class="rk-note">${rkEsc(RK_L('尺寸、推力、酬載依公開資料整理,取代表構型;標 ≈ 的為約略值,形狀為示意圖。', 'Figures are rounded from public sources for a representative configuration; ≈ = approximate; shapes are schematic.'))}</p></div>`;
}
function rkRender() {
  if (!RK.root) return;
  const keepS = $('#rkScroll')?.scrollLeft || 0, keepD = RK.root.querySelector('.rk-side')?.scrollTop || 0;
  RK.root.innerHTML = `<div class="rk-top"><h1>${ic('rocket')}${rkEsc(RK_L('各國火箭圖鑑', 'Rocket encyclopedia'))}</h1><div class="rk-filters">${rkFilters()}</div><div class="rk-zoom"><button id="rkZm" aria-label="zoom out">−</button><span>${RK.zoom}×</span><button id="rkZp" aria-label="zoom in">+</button></div><button class="rk-x" aria-label="close">✕ ${rkEsc(RK_L('關閉', 'Close'))}</button></div>
    <div class="rk-main ${RK.sel ? 'has-sel' : ''}"><div class="rk-stage">${rkStage()}<div class="rk-foot">${rkEsc(RK_L('所有火箭使用同一比例尺;橫向捲動瀏覽,依高度由矮到高排列。', 'All rockets share one scale; scroll sideways — sorted short to tall.'))}</div></div><aside class="rk-side">${rkDetail()}</aside></div>`;
  const sc = $('#rkScroll'); if (sc) sc.scrollLeft = keepS; const sd = RK.root.querySelector('.rk-side'); if (sd) sd.scrollTop = keepD;
  rkBind();
}
function rkDragScroll(sc) {
  if (!sc) return; let down = null, moved = false;
  sc.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.shiftKey) { sc.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  sc.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; down = { x: e.clientX, l: sc.scrollLeft, id: e.pointerId }; moved = false; });
  sc.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - down.x; if (!moved && Math.abs(dx) > 4) { moved = true; sc.classList.add('drag'); try { sc.setPointerCapture(down.id); } catch (er) { /* ignore */ } } if (moved) sc.scrollLeft = down.l - dx; });
  const end = () => { down = null; sc.classList.remove('drag'); };
  sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  sc.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}
function rkBind() {
  rkDragScroll($('#rkScroll'));
  const R = RK.root, $$ = (s) => R.querySelector(s);
  R.querySelector('.rk-x').onclick = rocketsClose;
  const re = () => { rkRender(); };
  $$('#rkQ').oninput = (e) => { RK.f.q = e.target.value; const p = e.target.selectionStart; rkRender(); const n = $$('#rkQ'); n.focus(); n.setSelectionRange(p, p); };
  $$('#rkC').onchange = (e) => { RK.f.country = e.target.value; re(); }; $$('#rkE').onchange = (e) => { RK.f.era = e.target.value; re(); }; $$('#rkS').onchange = (e) => { RK.f.status = e.target.value; re(); };
  $$('#rkTw').onclick = () => { RK.f.tw = !RK.f.tw; re(); };
  $$('#rkZm').onclick = () => { RK.zoom = Math.max(0.5, RK.zoom / 2); re(); }; $$('#rkZp').onclick = () => { RK.zoom = Math.min(8, RK.zoom * 2); re(); };
  R.querySelectorAll('.rk-col').forEach((b) => (b.onclick = () => { RK.sel = b.dataset.id; RK.hi = null; history.replaceState(null, '', location.pathname + location.search + '#rockets=' + RK.sel); rkRender(); R.querySelector('.rk-side').scrollTop = 0; }));
  R.querySelectorAll('.rk-st').forEach((b) => (b.onclick = () => { const i = +b.dataset.st; RK.hi = RK.hi === i ? null : i; rkRender(); }));
  const bk = $$('#rkBack'); if (bk) bk.onclick = () => { RK.sel = null; RK.hi = null; history.replaceState(null, '', location.pathname + location.search + '#rockets=1'); rkRender(); };
  const ps = $$('#rkPost'); if (ps) ps.onclick = rkPostcard;
  const sh = $$('#rkShare'); if (sh) sh.onclick = () => { const u = location.origin + location.pathname + '#rockets=' + RK.sel; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => setStatus(RK_L('已複製連結', 'Link copied'), 2500)).catch(() => setStatus(u, 6000)); };
  const col = R.querySelector('.rk-col.sel'); if (col && !RK._scrolled) { RK._scrolled = 1; col.scrollIntoView({ inline: 'center', block: 'nearest' }); }
}
function rkPostcard() {
  const r = RK.data.find((x) => x.id === RK.sel); if (!r) return;
  const W = 1280, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05070d'); g.addColorStop(1, '#16223a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.6})`; x.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4); }
  const o = rocketSvg(r, Math.min(560 / r.h, 16), { hi: -1, uid: 'p' }), img = new Image();
  img.onload = () => {
    x.drawImage(img, 130 + (360 - o.w) / 2, 60 + (600 - o.h) / 2 + 10, o.w, o.h);
    const ct = RK_CTRY[r.country] || ['', r.country, r.country];
    x.fillStyle = '#fff'; x.font = 'bold 54px system-ui,"Microsoft JhengHei",sans-serif'; x.fillText(rkName(r), 560, 150);
    x.fillStyle = '#9fb3d4'; x.font = '26px system-ui,"Microsoft JhengHei",sans-serif'; x.fillText(`${ct[0]} ${RK_L(ct[1], ct[2])} · ${r.agency}`, 560, 196);
    const rows = [[RK_L('全高', 'Height'), rkFmt(r.h, 'm', (r.approx || []).includes('h'))], [RK_L('起飛重量', 'Mass'), rkFmt(r.mass, RK_L('噸', 't'), (r.approx || []).includes('mass'))], [RK_L('低軌酬載', 'LEO payload'), rkFmt(r.leo, 'kg', (r.approx || []).includes('leo'))], [RK_L('首飛', 'First flight'), String(r.first)], [RK_L('節數', 'Stages'), String(r.stages.length) + (r.boosters ? ' + ' + r.boosters.n + RK_L(' 助推器', ' boosters') : '')]];
    rows.forEach((q, i) => { x.fillStyle = '#7f93b8'; x.font = '24px system-ui,"Microsoft JhengHei",sans-serif'; x.fillText(q[0], 560, 270 + i * 58); x.fillStyle = '#ffd54f'; x.font = 'bold 34px system-ui,sans-serif'; x.fillText(q[1], 800, 272 + i * 58); });
    x.fillStyle = '#c9d6ee'; x.font = '22px system-ui,"Microsoft JhengHei",sans-serif';
    const t = rkTxt(r); let line = '', yy = 585; for (const ch of t) { line += ch; if (x.measureText(line).width > 640) { x.fillText(line, 560, yy); yy += 32; line = ''; if (yy > 660) break; } } if (line && yy <= 660) x.fillText(line, 560, yy);
    x.fillStyle = '#6a7d9e'; x.font = '18px system-ui,sans-serif'; x.fillText('haoenandrew.github.io/satellite-tracker', 560, 700);
    c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `rocket-${r.id}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); if (typeof earnBadge === 'function') try { earnBadge('rocket'); } catch (e) { /* ignore */ } setStatus(RK_L('明信片已存檔', 'Postcard saved'), 3000); }, 'image/png');
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o.svg);
}
function rocketsInit() {
  rkEntryButtons();
  const chk = () => { const m = /rockets=([^&]*)/.exec(location.hash); if (m && !RK.open) rocketsOpen(m[1] && m[1] !== '1' ? decodeURIComponent(m[1]) : null); else if (!m && RK.open) rocketsClose(); };
  addEventListener('hashchange', chk);
  let rt; addEventListener('resize', () => { if (RK.open) { clearTimeout(rt); rt = setTimeout(rkRender, 250); } });
  if (RK0 && !RK.open) rocketsOpen(RK0[1] && RK0[1] !== '1' ? decodeURIComponent(RK0[1]) : null);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && RK.open) rocketsClose(); });
}
if (document.readyState !== 'loading') setTimeout(rocketsInit, 600); else addEventListener('DOMContentLoaded', () => setTimeout(rocketsInit, 600));
