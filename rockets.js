/* 各國火箭圖鑑:#rockets=1 全螢幕頁。資料 data/rockets.json(scripts/build_rockets.py 產生),形狀由 rockets-svg.js 畫。 */
const RK0 = /rockets=([^&]*)/.exec(window.HASH0 || location.hash);      // 這支檔案較晚載入,用頁面一開始的網址
const RK = { data: null, open: false, sel: null, f: { country: 'all', era: 'all', status: 'all', tw: false, q: '', pins: false }, zoom: 1, loading: null, sort: 'h', pins: new Set() };
const RK_L = (zh, en) => (lang === 'zh' ? zh : en);
Object.assign(I18N.zh, { q_rockets: '火箭圖鑑', rockets_title: '各國火箭圖鑑(同比例大小比較)' });
Object.assign(I18N.en, { q_rockets: 'Rockets', rockets_title: 'Rocket encyclopedia (to-scale lineup)' });
const RK_CTRY = { US: ['US', '美國', 'USA'], RU: ['RU', '蘇聯 / 俄羅斯', 'USSR / Russia'], EU: ['EU', '歐洲', 'Europe'], CN: ['CN', '中國', 'China'], JP: ['JP', '日本', 'Japan'], IN: ['IN', '印度', 'India'],
  UK: ['UK', '英國', 'UK'], IL: ['IL', '以色列', 'Israel'], IR: ['IR', '伊朗', 'Iran'], KP: ['KP', '北韓', 'N. Korea'], KR: ['KR', '南韓', 'S. Korea'], TW: ['TW', '台灣', 'Taiwan'] };
const RK_ERA = { coldwar: ['冷戰太空競賽 (~1975)', 'Space race (to 1975)'], shuttle: ['太空梭時代 (1976–1999)', 'Shuttle era (1976–99)'], modern: ['現代 (2000–2014)', 'Modern (2000–14)'], newspace: ['新太空 (2015~)', 'New Space (2015+)'] };
const RK_ST = { active: ['現役', 'Active'], retired: ['已退役', 'Retired'], testing: ['測試中', 'Testing'], suborbital: ['探空(次軌道)', 'Sub-orbital'] };
const RK_REF = [{ n: ['人 1.75 m', 'Person 1.75 m'], h: 1.75, c: '#ffd54f' }, { n: ['747 · 71 m', '747 · 71 m'], h: 70.7, c: '#9aa3b2' }, { n: ['自由女神 93 m', 'Liberty 93 m'], h: 93, c: '#5ec8a8' }];
const RK_TR = Object.entries({
  '五段式固體助推器': '5-segment solid boosters', '固體火箭助推器': 'Solid rocket boosters', '固體助推器': 'Solid boosters', '固體助推': 'Solid boosters', 'PAL 液體助推': 'PAL liquid boosters', 'Super Heavy 助推器': 'Super Heavy booster',
  'MA-5 助推 × 2 + 主引擎': 'MA-5 boosters × 2 + sustainer', 'M55 與 SR19': 'M55 & SR19', 'Orion 上節': 'Orion upper stages', '第三、四節': 'Stages 3 & 4', '第三節與第四節': 'Stages 3 & 4', '液體 × 4 噴嘴': 'Liquid × 4 nozzles', '固體 × 2 節': 'Solid × 2 stages',
  '臨時低溫推進節': 'ICPS upper stage', '儀器艙與阿波羅': 'Instrument unit & Apollo', '儀器艙與太空船': 'Instrument unit & spacecraft', '固體上節群': 'Solid upper stages', '常溫推進劑': 'Storable propellants', '偏二甲肼': 'UDMH', '四氧化二氮': 'N2O4', '過氧化氫': 'Hydrogen peroxide', '固體燃料 / 氧化劑': 'Solid fuel / oxidizer',
  '(在軌道器上)': ' (on the orbiter)', '(單節飛行)': ' (single stage)', '(固體)': ' (solid)', '星艦(第二節)': 'Starship (upper stage)', '登月組合': 'Lunar complex', '紅石飛彈': 'Redstone missile', '藍色閃電': 'Blue Streak', '宇宙神 D': 'Atlas D', '半人馬座 V': 'Centaur V', '半人馬座': 'Centaur', '外儲箱': 'External tank', '固體火箭': 'Solid motor',
  '第一節': 'First stage', '第二節': 'Second stage', '第三節': 'Third stage', '第四節': 'Fourth stage', '主核心節': 'Main core stage', '核心節': 'Core stage', '芯一級': 'Core stage 1', '芯二級': 'Core stage 2', '共同核心': 'Common core', '中央核心': 'Center core', '低溫節': 'Cryogenic stage', '儀器艙': 'Instrument unit',
  '紅石': 'Redstone', '聯氨': 'Hydrazine', '酒精': 'Alcohol', '硝酸': 'Nitric acid', '煤油': 'Kerosene', '液氧': 'LOX', '液氫': 'LH2', '甲烷': 'Methane', '固體': 'Solid', '液體': 'Liquid', '混合式': 'Hybrid', '助推器': 'Boosters', '節': ' stage',
  '福衛一號': 'FORMOSAT-1', '福衛二號': 'FORMOSAT-2', '福衛三號 / COSMIC': 'FORMOSAT-3/COSMIC', '福衛五號': 'FORMOSAT-5', '福衛七號 / COSMIC-2': 'FORMOSAT-7/COSMIC-2', '福衛八號 A': 'FORMOSAT-8A', '中山科學研究院': 'NCSIST', '國立陽明交通大學': 'NYCU', '蘇聯': 'USSR',
}).sort((a, b) => b[0].length - a[0].length);
// 由長到短替換,並用佔位符避免已翻好的片段被較短的詞再切碎
function rkTr(x) { if (lang === 'zh' || !x) return x || ''; let o = String(x); const keep = []; for (const [a, b] of RK_TR) if (o.includes(a)) o = o.split(a).join('\u0001' + (keep.push(b) - 1) + '\u0002'); o = o.replace(/\u0001(\d+)\u0002/g, (m, i) => keep[i]); return o.replace(/\s+/g, ' ').replace(/\s*\/\s*/g, ' / ').replace(/\( /g, '(').trim(); }
const rkName = (r) => (lang === 'zh' ? r.name_zh : r.name);
const rkShort = (r) => rkName(r).replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').trim();
const rkTxt = (r) => (lang === 'zh' ? r.zh : r.en);
const rkEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RK_VER = ((document.currentScript && /v=(\d+)/.exec(document.currentScript.src)) || [])[1] || '0';
/* 現役火箭的發射次數:data/rocket_counts.json 每天由 prefetch.py 從 Launch Library 更新;抓不到或超過 2 秒就用 rockets.json 裡整理時的數字,不擋圖鑑打開 */
function rkCounts(list, j) {
  if (!j || !j.counts) return; const d = String(j.updated).slice(0, 10);
  for (const r of list) { const c = j.counts[r.id]; if (c && c.n >= (r.flights || 0)) { r.flights = c.n; r.successes = c.ok; r.flights_asof = d; r.live = true; } }
}
function rkLoad() { return (RK.loading = RK.loading || Promise.all([fetch('data/rockets.json?v=' + RK_VER).then((r) => r.json()), Promise.race([fetch('data/rocket_counts.json').then((r) => r.json()).catch(() => null), new Promise((ok) => setTimeout(ok, 2000))])]).then(([j, n]) => { rkCounts(j.rockets, n); return (RK.data = j.rockets); }).catch(() => (RK.data = []))); }
const rocketsDataP = rkLoad;
const rkNum = (v) => (v >= 1000 ? Math.round(v).toLocaleString() : v < 1 ? String(+v.toFixed(3)) : String(+v.toFixed(v < 10 ? 2 : 1)));
const rkFmt = (v, u, approx) => (v == null ? '—' : (approx ? '≈ ' : '') + rkNum(v) + ' ' + u);
const RK_SORTS = { h: ['依高度', 'By height', -1], first: ['依首飛年份', 'By first flight', 1], leo: ['依低軌酬載', 'By LEO payload', -1], thrust: ['依起飛推力', 'By thrust', -1], mass: ['依起飛重量', 'By liftoff mass', -1] };
RK.dir = -1;   // 一打開先看到最大的
const RK_ZOOMS = [0.75, 1, 1.5, 2.2, 3.5, 5];
// 酬載:一萬公斤以上改用噸,避免六位數
const rkPay = (kg, approx) => (kg == null || kg === 0 ? '—' : (approx ? '≈ ' : '') + (kg >= 10000 ? rkNum(kg / 1000) + ' ' + RK_L('噸', 't') : rkNum(kg) + ' kg'));
const rkSub = (r) => r.status === 'suborbital' || (!r.leo && r.apogee_km);
const rkTwr = (r) => (r.thrust && r.mass ? r.thrust / (r.mass * 9.81) : null);
// 代表性真空比衝(依推進劑估計)
function rkIsp(fuel) {
  const f = String(fuel || '');
  if (/過氧化氫/.test(f)) return 260; if (/液氫/.test(f)) return 450; if (/甲烷/.test(f)) return 360; if (/混合/.test(f)) return 230;
  if (/酒精/.test(f)) return 235; if (/煤油/.test(f)) return 330; if (/偏二甲肼|四氧化二氮|聯氨|硝酸|常溫/.test(f)) return 315; if (/固體/.test(f)) return 280; return null;
}
const RK_NOSE = { fairing: ['整流罩', 'Payload fairing'], ogive: ['整流罩', 'Payload fairing'], mercury: ['水星號太空艙 + 逃逸塔', 'Mercury capsule + escape tower'], gemini: ['雙子星號太空艙', 'Gemini spacecraft'],
  apollo: ['太空船 + 逃逸塔', 'Spacecraft + escape tower'], les: ['太空船 + 逃逸塔', 'Spacecraft + escape tower'], las: ['太空船 + 逃逸塔', 'Spacecraft + escape tower'], capsule: ['太空艙', 'Capsule'],
  soyuz: ['載人整流罩 + 逃逸塔', 'Crew fairing + escape tower'], shenzhou: ['載人整流罩 + 逃逸塔', 'Crew fairing + escape tower'], vostok: ['太空艙整流罩', 'Spacecraft shroud'], n1: ['L3 登月組合 + 逃逸塔', 'L3 lunar complex + escape tower'],
  cone: ['鼻錐 / 酬載艙', 'Nose cone / payload'], r7: ['鼻錐 / 酬載艙', 'Nose cone / payload'], stack: ['自旋上節 + 衛星', 'Spinning upper stages + satellite'] };
const RK_TWSAT = { '福衛五號': 42920, '福衛八號 A': 66666 };
const rkSite = (n) => (typeof sites !== 'undefined' && sites.find((s) => s.nameEn === n)) || (typeof SITES !== 'undefined' && SITES.find((s) => s.nameEn === n)) || null;

function rkVisible() {
  const f = RK.f, q = f.q.trim().toLowerCase().replace(/土星/, '農神').replace(/阿利安|亞利安/, '阿麗安').replace(/擎天神/, '宇宙神').replace(/星舰/, '星艦'), k = RK.sort, d = RK.dir;
  return RK.data.filter((r) => (f.country === 'all' || r.country === f.country) && (f.era === 'all' || r.era === f.era) && (f.status === 'all' || r.status === f.status)
    && (!f.tw || (r.tw && r.tw.length) || r.country === 'TW') && (!q || (r.name + ' ' + r.name_zh + ' ' + r.id + ' ' + r.agency).toLowerCase().includes(q)))
    .filter((r) => !f.pins || RK.pins.has(r.id))
    // 缺值永遠排最後
    .sort((a, b) => { const x = a[k] || (a[k] === 0 && k !== 'leo' ? 0 : null), y = b[k] || (b[k] === 0 && k !== 'leo' ? 0 : null); if (x == null && y == null) return a.h - b.h; if (x == null) return 1; if (y == null) return -1; return (x - y) * d || a.h - b.h; });
}
function rkMetric(r) {
  const k = RK.sort, v = r[k];
  if (k === 'h') return `${rkNum(r.h)} m · ${r.first}`;
  if (k === 'first') return String(r.first);
  if (v == null) return '—';
  if (k === 'leo') return !v ? (r.apogee_km ? `↑ ${rkNum(r.apogee_km)} km` : '—') : v >= 1000 ? `${+(v / 1000).toFixed(1)} t LEO` : `${v} kg LEO`;
  if (k === 'thrust') return `${rkNum(v)} kN`;
  return `${rkNum(v)} t`;
}
function rkAnalogy(r) {
  const a = [];
  a.push(RK_L(`高 ${rkNum(r.h)} 公尺 ≈ ${Math.round(r.h / 3)} 層樓;是台北 101(508 m)的 ${Math.round(r.h / 5.08)}%`, `${rkNum(r.h)} m tall ≈ ${Math.round(r.h / 3)} storeys; ${Math.round(r.h / 5.08)}% of Taipei 101 (508 m)`));
  if (r.mass) { const big = r.mass >= 3, eq = big ? Math.round(r.mass / 1.5).toLocaleString() : Math.max(1, Math.round(r.mass * 1000 / 75)); a.push(RK_L(`起飛重量約 ${rkNum(r.mass)} 噸 ≈ ${eq} ${big ? '輛小客車' : '個成年人'}`, `Liftoff mass ~${rkNum(r.mass)} t ≈ ${eq} ${big ? 'cars' : 'adults'}`)); }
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
    c.innerHTML = `<span class="rk-card-i">${ic('rocket')}</span><span><b>${rkEsc(RK_L('各國火箭圖鑑', 'Rocket encyclopedia'))}</b><small>${rkEsc(RK_L('74 款火箭同比例比大小,含台灣篇', '74 rockets to scale, incl. a Taiwan chapter'))}</small></span><span class="rk-go">›</span>`;
    c.onclick = () => rocketsOpen(); pane.insertBefore(c, pane.firstChild);
  }
}
// 只改 hash 裡的 rockets= 參數,保留 lang= 等其他狀態
function rkHash(v) {
  const parts = location.hash.replace(/^#/, '').split('&').filter((p) => p && !/^(rockets|exo)=/.test(p)).map((p) => (/^lang=/.test(p) ? 'lang=' + lang : p));
  if (v != null) parts.push('rockets=' + v);
  history.replaceState(history.state, '', location.pathname + location.search + (parts.length ? '#' + parts.join('&') : ''));
}
// 圖鑑頁是全螢幕遮罩,主頁狀態列會被蓋住 → 用頁內 toast
function rkToast(msg, ms = 2600) {
  if (!RK.root) { setStatus(msg, ms); return; }
  let t = RK.root.querySelector('.rk-toast'); if (!t) { t = document.createElement('div'); t.className = 'rk-toast'; t.setAttribute('role', 'status'); RK.root.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(RK._tt); RK._tt = setTimeout(() => t.classList.remove('on'), ms);
}
async function rocketsOpen(id) {
  if (RK.open && !id) return;
  await rkLoad();
  if (!RK.root) {
    RK.root = document.createElement('div'); RK.root.id = 'rkPage'; RK.root.className = 'rk-page'; document.body.appendChild(RK.root);
  }
  const wasOpen = RK.open; RK.open = true; document.body.classList.add('rk-open');
  if (!wasOpen && !id) { RK.sel = null; RK.f.pins = false; }      // 直接打開圖鑑:右側收著,點火箭才出現
  if (id && RK.data.find((r) => r.id === id)) { RK.sel = id; RK.hi = null; RK.center = true; }
  rkHash(RK.sel || '1');
  if (wasOpen) { rkStageUpdate(); rkSideUpdate(); } else { rkRender(); RK.root.querySelector('.rk-x')?.focus(); }
}
function rocketsClose() {
  if (!RK.open) return; RK.open = false; document.body.classList.remove('rk-open'); if (RK.ro) RK.ro.disconnect(); RK.root?.remove(); RK.root = null;
  rkHash(null); if (typeof writeHash === 'function') writeHash();
}
function rkFilters() {
  const opts = (obj, key, all) => `<option value="all">${rkEsc(all)}</option>` + Object.keys(obj).map((k) => `<option value="${k}" ${RK.f[key] === k ? 'selected' : ''}>${rkEsc(obj[k].length === 3 ? '[' + obj[k][0] + '] ' + RK_L(obj[k][1], obj[k][2]) : RK_L(obj[k][0], obj[k][1]))}</option>`).join('');
  return `<input id="rkQ" class="rk-q" type="search" placeholder="${rkEsc(RK_L('搜尋火箭…', 'Search rockets…'))}" value="${rkEsc(RK.f.q)}">
  <select id="rkC" aria-label="${rkEsc(RK_L('國家', 'Country'))}">${opts(RK_CTRY, 'country', RK_L('全部國家', 'All countries'))}</select>
  <select id="rkE" aria-label="${rkEsc(RK_L('年代', 'Era'))}">${opts(RK_ERA, 'era', RK_L('全部年代', 'All eras'))}</select>
  <select id="rkS" aria-label="${rkEsc(RK_L('狀態', 'Status'))}">${opts(RK_ST, 'status', RK_L('全部狀態', 'All statuses'))}</select>
  <span class="rk-grp"><select id="rkSort" aria-label="${rkEsc(RK_L('排序', 'Sort'))}">${Object.keys(RK_SORTS).map((k) => `<option value="${k}" ${RK.sort === k ? 'selected' : ''}>${rkEsc(RK_L(RK_SORTS[k][0], RK_SORTS[k][1]))}</option>`).join('')}</select><button id="rkDir" class="rk-chip rk-dir" title="${rkEsc(RK_L('切換升降冪', 'Toggle sort direction'))}"></button></span>
  <button id="rkTw" class="rk-chip ${RK.f.tw ? 'on' : ''}">${rkEsc(RK_L('台灣篇', 'Taiwan'))}</button>
  <span class="rk-grp"><button id="rkPins" class="rk-chip"></button><button id="rkClr" class="rk-chip rk-clr" title="${rkEsc(RK_L('清空比較台', 'Clear compare'))}">${ic('close')}</button></span>`;
}
function rkTopSync() {
  const R = RK.root; if (!R) return;
  const pb = R.querySelector('#rkPins'); pb.textContent = RK_L('比較台', 'Compare') + ` (${RK.pins.size})`; pb.disabled = !RK.pins.size; pb.classList.toggle('on', RK.f.pins);
  R.querySelector('#rkClr').hidden = !RK.pins.size;
  R.querySelector('#rkDir').textContent = RK.dir > 0 ? '↑' : '↓';
  R.querySelector('#rkDir').title = RK.dir > 0 ? RK_L('目前由小到大(點一下反轉)', 'Ascending (tap to reverse)') : RK_L('目前由大到小(點一下反轉)', 'Descending (tap to reverse)');
  R.querySelector('#rkZv').textContent = RK.zoom + '×';
  rkSideOpen();
}
// 排排站:依 .rk-scroll 的實際可用高度換算比例尺,工具列換行也不會切到火箭
function rkStageUpdate(keepCenter) {
  const R = RK.root; if (!R) return; const sc = R.querySelector('#rkScroll'), hud = R.querySelector('.rk-hud'); if (!sc) return;
  rkTopSync();
  const list = rkVisible();
  if (!list.length) { sc.innerHTML = `<div class="rk-empty">${rkEsc(RK_L('沒有符合的火箭', 'No rockets match'))}</div>`; hud.innerHTML = ''; return; }
  const old = { w: sc.scrollWidth || 1, l: sc.scrollLeft, cw: sc.clientWidth, b: sc.scrollHeight - sc.scrollTop - sc.clientHeight };
  const avail = sc.clientHeight, NAME = 57, PAD = 16, maxH = Math.max(...list.map((r) => r.h), 20);
  // base = 名牌區(54px)+ SVG 底部留邊 padBot(9px):每枚火箭的 Y(0) 正好落在 .rk-ground 上(.rk-lineup 以 flex 靠底對齊)
  const s = Math.max(0.3, (avail - NAME - PAD - 22) / maxH) * RK.zoom, base = 54 + 9;
  let cols = '';
  for (const r of list) {
    const o = rocketSvg(r, s, { hi: -1 }), pin = RK.pins.has(r.id), tw = (r.tw && r.tw.length) || r.country === 'TW';
    // + 與 TW 徽章貼在這枚火箭鼻錐正上方,不再飄在全場最高火箭的高度
    const tipY = Math.max(2, (maxH - r.h) * s + 3 - 30);
    cols += `<button class="rk-col ${RK.sel === r.id ? 'sel' : ''} ${pin ? 'pin' : ''}" data-id="${r.id}" aria-label="${rkEsc(rkName(r))}" style="width:${Math.max(o.w, 86).toFixed(0)}px">`
      + `<span class="rk-bdg" style="top:${tipY.toFixed(0)}px"><span class="rk-add" data-add="${r.id}" role="button" title="${rkEsc(pin ? RK_L('移出比較台', 'Remove from compare') : RK_L('加入比較台', 'Add to compare'))}">${pin ? ic('check', 'tiny') : '+'}</span>${tw ? '<b class="rk-flag rk-twb">TW</b>' : ''}</span>`
      + `<span class="rk-fig" style="height:${(maxH * s + 12).toFixed(0)}px">${o.svg}</span><span class="rk-nm" title="${rkEsc(rkName(r))}">${rkEsc(rkShort(r))}</span><span class="rk-yr">${rkEsc(rkMetric(r))}</span></button>`;
  }
  const rulers = [10, 20, 50, 100].filter((m) => m < maxH * 0.98);
  const refs = RK_REF.map((x, i) => ({ ...x, i })).filter((x) => x.h <= maxH * 1.02 && x.h * s > 3);
  const lines = rulers.map((m) => `<div class="rk-rule" style="bottom:${(m * s + base).toFixed(0)}px"></div>`).join('') + refs.map((x) => `<div class="rk-ref" data-k="${x.i}" style="bottom:${(x.h * s + base).toFixed(0)}px"></div>`).join('') + `<div class="rk-ground" style="bottom:${base}px"></div>`;
  sc.innerHTML = `<div class="rk-lineup" style="min-height:${avail}px">${lines}<div class="rk-cols">${cols}</div></div>`;
  let lastB = base;   // 刻度太擠(小於 16px)就略過標籤,只留虛線
  hud.innerHTML = rulers.filter((m) => { const b = m * s + base; if (b - lastB < 16) return false; lastB = b; return true; }).map((m) => `<span class="rk-hl" data-b="${(m * s + base).toFixed(0)}">${m} m</span>`).join('') + `<span class="rk-hl" data-b="${base}">0 m</span>`
    + refs.map((x) => `<span class="rk-hr" data-k="${x.i}" data-b="${(x.h * s + base).toFixed(0)}">${rkEsc(RK_L(x.n[0], x.n[1]))}</span>`).join('');
  // 捲動位置:選取的火箭置中 > 縮放時保持畫面中心 > 保留原位置
  const col = sc.querySelector('.rk-col.sel');
  if (RK.center && col) { RK.center = false; sc.scrollLeft = col.offsetLeft + col.offsetWidth / 2 - sc.clientWidth / 2; }
  else if (keepCenter) { sc.scrollLeft = ((old.l + old.cw / 2) / old.w) * sc.scrollWidth - sc.clientWidth / 2; }
  else sc.scrollLeft = old.l;
  RK.center = false;
  sc.scrollTop = sc.scrollHeight - sc.clientHeight - (keepCenter ? 0 : Math.max(0, old.b));
  rkHud(); rkBindStage();
}
// 刻度與參考物標籤固定在舞台左右兩側,不隨橫向捲動消失
function rkHud() {
  const R = RK.root; if (!R) return; const sc = R.querySelector('#rkScroll'), lu = sc && sc.querySelector('.rk-lineup'); if (!lu) return;
  const top0 = sc.offsetTop - sc.scrollTop + lu.offsetHeight;
  R.querySelectorAll('.rk-hud span').forEach((el) => { const y = top0 - +el.dataset.b; el.style.top = y + 'px'; el.style.visibility = y < sc.offsetTop + 18 || y > sc.offsetTop + sc.clientHeight - 4 ? 'hidden' : 'visible'; });
}
function rkPin(id) {
  RK.pins.has(id) ? RK.pins.delete(id) : RK.pins.add(id); if (!RK.pins.size) RK.f.pins = false;
  rkStageUpdate(); rkSideUpdate();
  rkToast(RK.pins.has(id) ? RK_L(`已加入比較台(${RK.pins.size})`, `Added to compare (${RK.pins.size})`) : RK_L('已移出比較台', 'Removed from compare'), 1600);
}
function rkCompare() {
  const list = rkVisible().filter((r) => RK.pins.has(r.id)); if (!list.length) return `<div class="rk-hint">${rkEsc(RK_L('比較台是空的:點火箭左上角的 + 加入。', 'Compare is empty — tap + on a rocket to add it.'))}</div>`;
  const rate = (r) => (r.flights ? r.successes / r.flights : null);
  // [鍵, 名稱, 單位, 取值, 格式, 冠軍規則(1 = 越大越好)]
  const rows = [
    ['h', RK_L('全高', 'Height'), 'm', (r) => r.h, rkNum, 1],
    ['d', RK_L('芯級直徑', 'Core diameter'), 'm', (r) => r.d, rkNum, 1],
    ['mass', RK_L('起飛重量', 'Liftoff mass'), RK_L('噸', 't'), (r) => r.mass, rkNum, 1],
    ['thrust', RK_L('起飛推力', 'Thrust'), 'kN', (r) => r.thrust, rkNum, 1],
    ['tw', RK_L('推重比', 'Thrust / weight'), '', rkTwr, (v) => v.toFixed(2), 1],
    ['leo', RK_L('低軌酬載', 'LEO payload'), '', (r) => r.leo || null, (v) => rkPay(v), 1],
    ['gto', RK_L('同步轉移軌道 GTO', 'GTO payload'), '', (r) => r.gto_kg, (v) => rkPay(v), 1],
    ['fl', RK_L('發射次數', 'Launches'), '', (r) => r.flights, rkNum, 1],
    ['sr', RK_L('成功率', 'Success rate'), '', rate, (v) => (v * 100).toFixed(1) + '%', 1],
  ].filter((x) => list.some((r) => x[3](r) != null));
  const body = rows.map(([k, n, u, get, fmt, better]) => {
    const vs = list.map(get), ok = vs.filter((v) => v != null), mx = Math.max(...ok, 0) || 1, best = ok.length > 1 ? (better > 0 ? Math.max(...ok) : Math.min(...ok)) : null;
    return `<tr><th>${rkEsc(n)}</th>${vs.map((v) => `<td class="${v != null && v === best ? 'win' : ''}">${v == null ? '—' : `<b>${rkEsc(fmt(v))}</b>${u ? ` <small>${rkEsc(u)}</small>` : ''}<i style="width:${Math.round((v / mx) * 100)}%"></i>`}</td>`).join('')}</tr>`;
  }).join('')
    + `<tr><th>${rkEsc(RK_L('首飛', 'First flight'))}</th>${list.map((r) => `<td><b>${r.first}</b></td>`).join('')}</tr><tr><th>${rkEsc(RK_L('回收', 'Reuse'))}</th>${list.map((r) => `<td>${rkEsc(r.recovery ? RK_L(r.recovery.zh, r.recovery.en) : r.reusable ? RK_L('可回收', 'Reusable') : RK_L('拋棄式', 'Expendable'))}</td>`).join('')}</tr>`;
  return `<div class="rk-pk"><div class="rk-h3">${rkEsc(RK_L('並排規格(每列最高值以 ★ 標出)', 'Side by side (★ = best in row)'))}</div><div class="rk-pkw"><table><thead><tr><th></th>${list.map((r) => `<th><button class="rk-pkn" data-id="${r.id}">${rkEsc(rkShort(r))}</button><button class="rk-pkx" data-rm="${r.id}" aria-label="${rkEsc(RK_L('移出比較台', 'Remove from compare'))}" title="${rkEsc(RK_L('移出比較台', 'Remove from compare'))}">${ic('close')}</button></th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div><p class="rk-note">${rkEsc(RK_L('推重比 = 起飛推力 ÷ 起飛重量;大於 1 才離得開發射台。發射次數與成功率為整理時的統計。', 'Thrust/weight = liftoff thrust ÷ liftoff weight; it must exceed 1 to leave the pad. Launch counts are as of the date noted on each rocket.'))}</p></div>`;
}
// 分節列表依真實位置「由上而下」排列:整流罩 / 太空船 → 最上節 … → 第一節 → 助推器
function rkStageRows(r, o) {
  const sub = (...p) => p.filter(Boolean).join(' · '), sw = (c) => `<i class="rk-sw" style="background:${c}"></i>`;
  const row = (i, c, title, small, isp) => `<button class="rk-st ${RK.hi === i ? 'on' : ''}" data-st="${i}">${sw(c)}<span><b>${rkEsc(title)}</b><small>${rkEsc(small)}${isp ? ` · <abbr class="rk-isp" title="${rkEsc(RK_L('比衝:火箭引擎的「油耗效率」,數字越大,同樣的推進劑能推得越久。此為依推進劑種類估計的代表性真空值。', 'Specific impulse: the engine’s fuel efficiency — higher means the same propellant pushes longer. Typical vacuum value estimated from the propellant type.'))}">Isp ≈ ${isp} s</abbr>` : ''}</small></span></button>`;
  const out = [];
  if (r.id === 'space-shuttle') {
    out.push(row(2, o.cols.fairing, RK_L('軌道器', 'Orbiter'), sub('RS-25 × 3', RK_L('液氫 / 液氧', 'LH2 / LOX'), '37.1 m'), 450));
    out.push(row(0, o.cols.stages[0], rkTr(r.stages[0].name), sub(RK_L('供應軌道器主引擎', 'Feeds the orbiter engines'), rkTr(r.stages[0].fuel), rkNum(r.stages[0].h) + ' m'), null));
    if (r.boosters) out.push(row(1, o.cols.booster, RK_L('助推器 × ' + r.boosters.n, 'Boosters × ' + r.boosters.n), sub(rkTr(r.boosters.engines), rkNum(r.boosters.h) + ' m'), 268));
    return out.join('');
  }
  if (o.nose) {
    const nl = RK_NOSE[o.nose.kind] || RK_NOSE.fairing;
    out.push(row(o.fair, o.cols.fairing, RK_L(nl[0], nl[1]), sub(o.nose.d ? RK_L('直徑 ', 'Ø ') + rkNum(o.nose.d) + ' m' : '', RK_L('高 ', 'height ') + rkNum(o.nose.h) + ' m'), null));
  }
  for (let i = r.stages.length - 1; i >= 0; i--) {
    const s = r.stages[i], name = /^第|核心|芯|外儲|共同|主核心|中央/.test(s.name) ? rkTr(s.name) : RK_L('第 ' + (i + 1) + ' 節 ', 'Stage ' + (i + 1) + ' ') + rkTr(s.name);
    out.push(row(i, o.cols.stages[i] || o.cols.stages[0], name, sub(rkTr(s.engines), rkTr(s.fuel), rkNum(s.h) + ' m'), rkIsp(s.fuel)));
  }
  if (r.boosters) out.push(row(r.stages.length, o.cols.booster, RK_L('助推器 × ' + r.boosters.n, 'Boosters × ' + r.boosters.n), sub(rkTr(r.boosters.engines), rkNum(r.boosters.h) + ' m'), rkIsp(r.boosters.engines + ' ' + (r.boosters.fuel || '') + (/固體|SRB|GEM|P\d|S\d/.test(r.boosters.engines || '') ? ' 固體' : ''))));
  return out.join('');
}
function rkFlights(r) {
  if (!r.flights) return '';
  const ok = r.successes == null ? null : r.successes, fail = ok == null ? 0 : r.flights - ok, pct = ok == null ? null : (ok / r.flights) * 100;
  const asof = r.flights_asof ? RK_L(`截至 ${r.flights_asof}`, `as of ${r.flights_asof}`) : RK_L('最終紀錄', 'final record');
  const cells = r.flights <= 60 ? Array.from({ length: r.flights }, (_, i) => `<i class="${ok != null && i >= ok ? 'f' : ''}"></i>`).join('') : '';
  return `<div class="rk-fl"><div class="rk-flt"><b>${rkEsc(RK_L(`${rkNum(r.flights)} 次發射`, `${rkNum(r.flights)} launches`))}</b>${ok != null ? `<span>${rkEsc(RK_L(`${rkNum(ok)} 次成功`, `${rkNum(ok)} successful`))} <em>${pct.toFixed(pct >= 99.95 || pct === 0 ? 0 : 1)}%</em></span>` : ''}<small>${rkEsc(asof)}</small></div>`
    + (cells ? `<div class="rk-flc" aria-hidden="true">${cells}</div>` : ok != null ? `<div class="rk-flb" aria-hidden="true"><i style="width:${pct}%"></i><i class="f" style="width:${100 - pct}%"></i></div>` : '')
    + (fail > 0 ? `<div class="rk-flk">${rkEsc(RK_L(`失敗或部分失敗 ${fail} 次`, `${fail} failure${fail > 1 ? 's' : ''} or partial failure${fail > 1 ? 's' : ''}`))}</div>` : '') + '</div>';
}
function rkLinks(r) {
  const pill = (attrs, icon, label) => `<button class="rk-pill" ${attrs}><span>${icon}</span>${rkEsc(label)}</button>`;
  const ms = (r.missions || []).map((m) => (m.mission ? pill(`data-mis="${rkEsc(m.mission)}"`, ic('planet', 'tiny'), RK_L(m.zh, m.en)) : m.norad ? pill(`data-sat="${m.norad}"`, ic('sat', 'tiny'), RK_L(m.zh, m.en)) : `<span class="rk-pill off">${rkEsc(RK_L(m.zh, m.en))}</span>`));
  const tws = (r.tw || []).filter((x) => RK_TWSAT[x] && !(r.missions || []).some((m) => m.norad === RK_TWSAT[x])).map((x) => pill(`data-sat="${RK_TWSAT[x]}"`, ic('sat', 'tiny'), rkTr(x)));
  const ss = (r.sites || []).map((s) => { const n = typeof s === 'string' ? s : s.en, st = typeof s === 'string' ? rkSite(s) : null, lab = st ? RK_L(st.name, st.nameEn) : typeof s === 'string' ? s : RK_L(s.zh, s.en); return st ? pill(`data-site="${rkEsc(n)}"`, ic('pin', 'tiny'), lab) : `<span class="rk-pill off">${ic('pin', 'tiny')} ${rkEsc(lab)}</span>`; });
  let h = '';
  if (ms.length || tws.length) h += `<div class="rk-h3">${rkEsc(RK_L('代表任務(點一下前往)', 'Notable missions (tap to visit)'))}</div><div class="rk-pills">${ms.concat(tws).join('')}</div>`;
  if (ss.length) h += `<div class="rk-h3">${rkEsc(RK_L('主要發射場', 'Launch sites'))}</div><div class="rk-pills">${ss.join('')}</div>`;
  return h;
}
function rkDetail() {
  const r = RK.data.find((x) => x.id === RK.sel); if (!r) return `<div class="rk-hint">${rkEsc(RK_L('點選左側任一枚火箭,看它的分節構造、規格與照片;點火箭頭頂的 + 可加入比較台。鍵盤 ← → 可切換上一枚 / 下一枚。', 'Pick a rocket to see its stages, specs and a photo; tap + above a rocket to add it to Compare. Use ← → to step through rockets.'))}</div>`;
  const ap = (k) => (r.approx || []).includes(k);
  const ct = RK_CTRY[r.country] || ['', r.country, r.country];
  const o = rocketSvg(r, Math.min(420 / r.h, 14), { hi: RK.hi == null ? -1 : RK.hi, uid: 'd' });
  const tw = r.country === 'TW' ? `<div class="rk-tw"><b class="rk-flag">TW</b> ${rkEsc(RK_L('台灣自製火箭', 'Made in Taiwan'))}</div>` : r.tw && r.tw.length ? `<div class="rk-tw"><b class="rk-flag">TW</b> ${rkEsc(RK_L('發射過台灣衛星:', 'Launched Taiwan satellites: '))}${r.tw.map((x) => (RK_TWSAT[x] ? `<button class="rk-twl" data-sat="${RK_TWSAT[x]}">${rkEsc(rkTr(x))}</button>` : rkEsc(rkTr(x)))).join(RK_L('、', ', '))}</div>` : '';
  const kind = (r.photo && r.photo.kind) || 'photo', kl = { photo: RK_L('真實照片', 'Photo'), model: RK_L('展示模型照片', 'Photo of a display model'), render: RK_L('概念渲染圖', 'Artist rendering') }[kind];
  const ph = r.photo ? `<figure class="rk-photo" style="--u:url('${rkEsc(String(r.photo.url).replace(/[()']/g, (c) => '%' + c.charCodeAt(0).toString(16)))}')"><button class="rk-zoomph" aria-label="${rkEsc(RK_L('放大照片', 'Enlarge photo'))}"><img src="${rkEsc(r.photo.url)}" alt="${rkEsc(rkName(r))}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('figure').classList.add('broken')"></button>${kind !== 'photo' ? `<span class="rk-kind">${rkEsc(kl)}</span>` : ''}<span class="rk-zi" aria-hidden="true">⤢</span><figcaption>${rkEsc(kl)}: ${rkEsc(r.photo.credit)}${r.photo.page ? ` · <a href="${rkEsc(r.photo.page)}" target="_blank" rel="noopener">Wikimedia</a>` : ''}</figcaption></figure>`
    : `<div class="rk-nophoto"><div class="rk-npfig">${rocketSvg(r, Math.min(200 / r.h, 8), { uid: 'np' }).svg}</div><span>${rkEsc(RK_L('這款暫無可用授權照片,以藍圖示意', 'No freely licensed photo — blueprint shown'))}</span></div>`;
  const spec = (k, v, cls) => `<div class="${cls || ''}"><dt>${rkEsc(k)}</dt><dd>${v}</dd></div>`;
  const list = rkVisible(), i = list.findIndex((x) => x.id === r.id), prev = i > 0 ? list[i - 1] : null, next = i >= 0 ? list[i + 1] : null;
  const twr = rkTwr(r), yrs = r.last ? `${r.first} – ${r.last}` : r.status === 'testing' ? `${r.first} – ${RK_L('測試中', 'testing')}` : `${r.first} – ${RK_L('現役', 'today')}`;
  const pay = rkSub(r) ? spec(RK_L('最大飛高', 'Apogee'), r.apogee_km ? (ap('apogee') ? '≈ ' : '') + rkNum(r.apogee_km) + ' km' : '—') : spec(RK_L('低軌酬載 LEO', 'LEO payload'), rkPay(r.leo, ap('leo')));
  const reuse = r.recovery ? RK_L(r.recovery.zh, r.recovery.en) : r.reusable ? RK_L('可回收', 'Reusable') : RK_L('拋棄式', 'Expendable');
  const pinned = RK.pins.has(r.id);
  return `<div class="rk-d">${ph}
    <div class="rk-dh"><button class="rk-grab" aria-label="${rkEsc(RK_L('展開 / 收合詳情', 'Expand / collapse details'))}"><i></i></button><div class="rk-dht"><h2>${rkEsc(rkName(r))}</h2><div class="rk-sub"><b class="rk-flag">${ct[0]}</b> ${rkEsc(RK_L(ct[1], ct[2]))} · ${rkEsc(rkTr(r.agency))} · ${rkEsc(RK_L(RK_ST[r.status][0], RK_ST[r.status][1]))}</div></div>
      <div class="rk-nav"><button class="rk-nb rk-pv" data-go="${prev ? prev.id : ''}" ${prev ? '' : 'disabled'} aria-label="${rkEsc(RK_L('上一枚', 'Previous'))}" title="${rkEsc(RK_L('上一枚(←)', 'Previous (←)'))}">‹</button><button class="rk-nb rk-pv" data-go="${next ? next.id : ''}" ${next ? '' : 'disabled'} aria-label="${rkEsc(RK_L('下一枚', 'Next'))}" title="${rkEsc(RK_L('下一枚(→)', 'Next (→)'))}">›</button><button class="rk-nb" id="rkBack" aria-label="${rkEsc(RK_L('收起詳情', 'Close details'))}" title="${rkEsc(RK_L('收起詳情(Esc)', 'Close details (Esc)'))}">${ic('close')}</button></div></div>
    <p class="rk-intro">${rkEsc(rkTxt(r))}</p>${tw}
    <div class="rk-act"><button class="rk-ab main ${pinned ? 'on' : ''}" id="rkPin">${pinned ? ic('check', 'tiny') + ' ' + rkEsc(RK_L('已在比較台', 'In compare')) : '+ ' + rkEsc(RK_L('加入比較台', 'Add to compare'))}</button><button class="rk-ab" id="rkPost" title="${rkEsc(RK_L('存成明信片', 'Save postcard'))}">${ic('camera')}<span>${rkEsc(RK_L('明信片', 'Postcard'))}</span></button><button class="rk-ab" id="rkShare" title="${rkEsc(RK_L('複製連結', 'Copy link'))}">${ic('link')}<span>${rkEsc(RK_L('連結', 'Link'))}</span></button></div>
    ${rkFlights(r)}
    <div class="rk-h3">${rkEsc(RK_L('分節構造(點火箭圖或右側列表)', 'Stages (tap the drawing or the list)'))}</div>
    <div class="rk-ana"><div class="rk-fig2" title="${rkEsc(RK_L('點火箭的任一部位看它是哪一節', 'Tap any part of the rocket'))}">${o.svg}</div><div class="rk-sts">${rkStageRows(r, o)}</div></div>
    <dl class="rk-spec">${spec(RK_L('全高', 'Height'), rkFmt(r.h, 'm', ap('h')))}${spec(RK_L('芯級直徑', 'Core diameter'), rkFmt(r.d, 'm', ap('d')))}${spec(RK_L('起飛重量', 'Liftoff mass'), rkFmt(r.mass, RK_L('噸', 't'), ap('mass')))}${spec(RK_L('起飛推力', 'Thrust'), rkFmt(r.thrust, 'kN', ap('thrust')))}${spec(RK_L('起飛推重比', 'Liftoff T/W'), twr ? (ap('thrust') || ap('mass') ? '≈ ' : '') + twr.toFixed(2) : '—')}${pay}${r.gto_kg ? spec(RK_L('同步轉移軌道 GTO', 'GTO payload'), rkPay(r.gto_kg, ap('gto'))) : ''}${r.tli_kg ? spec(RK_L('奔月軌道 TLI', 'Trans-lunar (TLI)'), rkPay(r.tli_kg, ap('tli'))) : ''}${spec(RK_L(r.status === 'testing' ? '首飛' : '服役年份', r.status === 'testing' ? 'First flight' : 'Service years'), yrs)}${spec(RK_L('回收方式', 'Reuse'), rkEsc(reuse), 'wide')}${spec(RK_L('載人', 'Crewed'), r.crewed ? RK_L('可載人', 'Yes') : RK_L('否', 'No'))}</dl>
    ${rkLinks(r)}
    <div class="rk-h3">${rkEsc(RK_L('白話比一比', 'In everyday terms'))}</div><ul class="rk-ul">${rkAnalogy(r).map((x) => `<li>${rkEsc(x)}</li>`).join('')}${twr ? `<li>${rkEsc(twr < 1.3 ? RK_L(`推重比 ${twr.toFixed(2)}:起飛時慢慢爬升,像負重登山。`, `T/W ${twr.toFixed(2)}: it climbs off the pad slowly, like a hiker with a heavy pack.`) : twr > 2 ? RK_L(`推重比 ${twr.toFixed(2)}:像被彈射出去一樣猛烈離台。`, `T/W ${twr.toFixed(2)}: it leaps off the pad as if catapulted.`) : RK_L(`推重比 ${twr.toFixed(2)}:穩健俐落地離開發射台。`, `T/W ${twr.toFixed(2)}: a brisk, steady liftoff.`))}</li>` : ''}</ul>
    <p class="rk-note">${rkEsc(RK_L('尺寸、推力、酬載依公開資料整理,取代表構型;標 ≈ 的為約略值,形狀為示意圖。直徑為芯級直徑(不含側掛助推器);比衝為依推進劑估計的代表值。', 'Figures are rounded from public sources for a representative configuration; ≈ = approximate; shapes are schematic. Diameter = core stage, excluding side boosters; Isp values are typical for the propellant.'))}</p></div>`;
}
// 右側資訊框只在選了火箭或開著比較台時出現(寬度歸還給火箭舞台)
function rkSideOpen() { RK.root.querySelector('.rk-main').classList.toggle('has-sel', !!RK.sel || (RK.f.pins && RK.pins.size > 0)); }
function rkSideUpdate() {
  const R = RK.root; if (!R) return; rkSideOpen(); const sd = R.querySelector('.rk-side');
  const cmp = RK.f.pins && RK.pins.size > 0, sel = RK.data.find((x) => x.id === RK.sel);
  if (!cmp) RK.tab = 'det'; else if (!sel) RK.tab = 'cmp';
  const tabs = cmp ? `<div class="rk-tabs" role="tablist"><button role="tab" data-tab="cmp" class="${RK.tab === 'cmp' ? 'on' : ''}">${rkEsc(RK_L('並排比較', 'Compare'))} <b>${RK.pins.size}</b></button><button role="tab" data-tab="det" class="${RK.tab === 'det' ? 'on' : ''}" ${sel ? '' : 'disabled'}>${rkEsc(RK_L('單枚詳情', 'Details'))}${sel ? ':' + rkEsc(rkShort(sel)) : ''}</button></div>` : '';
  sd.innerHTML = tabs + (cmp && RK.tab === 'cmp' ? rkCompare() : rkDetail());
  sd.classList.toggle('wide', cmp && RK.tab === 'cmp');
  rkTopSync(); rkBindSide();
}
function rkRender() {
  if (!RK.root) return;
  RK.root.innerHTML = `<div class="rk-top"><h1>${ic('rocket')}${rkEsc(RK_L('各國火箭圖鑑', 'Rocket encyclopedia'))}</h1><div class="rk-filters">${rkFilters()}</div><div class="rk-zoom"><button id="rkZm" aria-label="${rkEsc(RK_L('縮小', 'Zoom out'))}">−</button><span id="rkZv"></span><button id="rkZp" aria-label="${rkEsc(RK_L('放大', 'Zoom in'))}">+</button></div><div class="rk-tg"><button id="rkTheme" class="rk-chip" title="${rkEsc(RK_L('切換深色 / 淺色', 'Toggle dark / light'))}">${ic('theme')}</button><button id="rkLang" class="rk-chip" title="${rkEsc(RK_L('切換語言', 'Switch language'))}">${lang === 'zh' ? 'EN' : '中'}</button></div><button class="rk-x" aria-label="${rkEsc(RK_L('關閉', 'Close'))}">${ic('close')}<span>${rkEsc(RK_L('關閉', 'Close'))}</button></div>
    <div class="rk-main"><div class="rk-stage"><div class="rk-box"><div class="rk-scroll" id="rkScroll"></div><div class="rk-hud" aria-hidden="true"></div></div><div class="rk-foot">${rkEsc(RK_L('點火箭看詳情。所有火箭使用同一比例尺;滑鼠拖曳或滾輪橫向瀏覽。可切換排序與升降冪,火箭下方顯示目前排序的數值;點 + 加入比較台。', 'Click a rocket for details. All rockets share one scale; drag or scroll sideways. Change the sort and its direction; each rocket shows the current sort value. Tap + to add one to Compare.'))}</div></div><aside class="rk-side"></aside></div>`;
  rkBindTop(); rkSideUpdate();
  const sc = RK.root.querySelector('#rkScroll'); rkDragScroll(sc); sc.addEventListener('scroll', rkHud, { passive: true });
  if (RK.ro) RK.ro.disconnect();
  let lastH = sc.clientHeight; RK.ro = new ResizeObserver(() => requestAnimationFrame(() => { if (!RK.root) return; const h = sc.clientHeight; if (Math.abs(h - lastH) > 2) { lastH = h; rkStageUpdate(); } else rkHud(); })); RK.ro.observe(sc);
  rkStageUpdate();
}
function rkDragScroll(sc) {
  if (!sc) return; let down = null, moved = false;
  sc.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.shiftKey && sc.scrollWidth > sc.clientWidth) { sc.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  sc.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; down = { x: e.clientX, l: sc.scrollLeft, id: e.pointerId }; moved = false; });
  sc.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - down.x; if (!moved && Math.abs(dx) > 4) { moved = true; sc.classList.add('drag'); try { sc.setPointerCapture(down.id); } catch (er) { /* ignore */ } } if (moved) sc.scrollLeft = down.l - dx; });
  const end = () => { down = null; sc.classList.remove('drag'); };
  sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  sc.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}
function rkSelect(id, smooth) {
  RK.sel = id; RK.hi = null; rkHash(id || '1'); if (id) RK.tab = 'det';
  RK.root.querySelectorAll('.rk-col').forEach((c) => c.classList.toggle('sel', c.dataset.id === id));
  rkSideUpdate(); const sd = RK.root.querySelector('.rk-side'); if (sd) sd.scrollTop = 0;
  const col = RK.root.querySelector('.rk-col.sel'); if (col) col.scrollIntoView({ inline: smooth ? 'center' : 'nearest', block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
}
function rkStep(d) {
  const list = rkVisible(); if (!list.length) return; const i = list.findIndex((x) => x.id === RK.sel);
  const n = list[i < 0 ? (d > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, i + d))]; if (n && n.id !== RK.sel) rkSelect(n.id, true);
}
function rkBindTop() {
  const R = RK.root, $$ = (s) => R.querySelector(s), st = () => { rkStageUpdate(); if (RK.sel || RK.f.pins) rkSideUpdate(); };
  R.querySelector('.rk-x').onclick = rocketsClose;
  $$('#rkTheme').onclick = () => { if (typeof toggleTheme === 'function') toggleTheme(); else document.documentElement.setAttribute('data-theme', document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'); rkTopSync(); };
  $$('#rkLang').onclick = () => { if (typeof setLang === 'function') setLang(lang === 'zh' ? 'en' : 'zh'); };
  // 中文輸入法組字中不重繪,組字結束再更新;而且只更新舞台,輸入框本身不會被換掉
  const q = $$('#rkQ');
  q.addEventListener('compositionstart', () => (RK.comp = true));
  q.addEventListener('compositionend', (e) => { RK.comp = false; RK.f.q = e.target.value; rkStageUpdate(); });
  q.addEventListener('input', (e) => { if (RK.comp || e.isComposing) return; RK.f.q = e.target.value; rkStageUpdate(); });
  $$('#rkC').onchange = (e) => { RK.f.country = e.target.value; st(); }; $$('#rkE').onchange = (e) => { RK.f.era = e.target.value; st(); }; $$('#rkS').onchange = (e) => { RK.f.status = e.target.value; st(); };
  $$('#rkTw').onclick = (e) => { RK.f.tw = !RK.f.tw; e.currentTarget.classList.toggle('on', RK.f.tw); st(); };
  const resort = () => { RK.center = true; if (!RK.sel) $$('#rkScroll').scrollLeft = 0; st(); };
  $$('#rkSort').onchange = (e) => { RK.sort = e.target.value; RK.dir = RK_SORTS[RK.sort][2]; resort(); };
  $$('#rkDir').onclick = () => { RK.dir = -RK.dir; resort(); };
  $$('#rkPins').onclick = () => { RK.f.pins = !RK.f.pins; RK.tab = RK.f.pins ? 'cmp' : 'det'; rkStageUpdate(); rkSideUpdate(); };
  $$('#rkClr').onclick = () => { RK.pins.clear(); RK.f.pins = false; rkStageUpdate(); rkSideUpdate(); rkToast(RK_L('比較台已清空', 'Compare cleared'), 1600); };
  const zoom = (d) => { const i = RK_ZOOMS.indexOf(RK.zoom), n = RK_ZOOMS[Math.max(0, Math.min(RK_ZOOMS.length - 1, (i < 0 ? 1 : i) + d))]; if (n === RK.zoom) return; RK.zoom = n; if (R.querySelector('.rk-col.sel')) RK.center = true; rkStageUpdate(true); };
  $$('#rkZm').onclick = () => zoom(-1); $$('#rkZp').onclick = () => zoom(1);
  // 點舞台上方空白夜空 = 取消選取
  $$('#rkScroll').addEventListener('click', (e) => { if (!e.target.closest('.rk-col') && RK.sel) rkSelect(null); });
}
function rkBindStage() {
  RK.root.querySelectorAll('.rk-col').forEach((b) => (b.onclick = (e) => { const a = e.target.closest('[data-add]'); if (a) { e.stopPropagation(); rkPin(a.dataset.add); return; } rkSelect(b.dataset.id); }));
}
// 分節高亮:只改各圖形的 opacity 屬性(CSS transition 會淡入淡出),高亮框換新
function rkFigPaint(hi) {
  const R = RK.root, fig = R && R.querySelector('.rk-fig2'), r = RK.data.find((x) => x.id === RK.sel); if (!fig || !r) return;
  if (fig._hi === hi) return; fig._hi = hi;
  const o = rocketSvg(r, Math.min(420 / r.h, 14), { hi: hi == null ? -1 : hi, uid: 'd' }), t = document.createElement('div'); t.innerHTML = o.svg;
  const og = fig.querySelector('svg > g'), ng = t.querySelector('svg > g');
  const oe = og ? [...og.children].filter((x) => !x.classList.contains('rk-hib')) : [], ne = [...ng.children].filter((x) => !x.classList.contains('rk-hib'));
  if (!og || oe.length !== ne.length) { fig.innerHTML = o.svg; return; }
  oe.forEach((el, i) => { const v = ne[i].getAttribute('opacity'); v == null ? el.removeAttribute('opacity') : el.setAttribute('opacity', v); });
  og.querySelectorAll('.rk-hib').forEach((x) => x.remove()); ng.querySelectorAll('.rk-hib').forEach((x) => og.appendChild(x));
  R.querySelectorAll('.rk-st').forEach((x) => x.classList.toggle('pv', hi != null && +x.dataset.st === hi && hi !== RK.hi));
}
function rkHitAt(e) {
  const r = RK.data.find((x) => x.id === RK.sel), svg = RK.root.querySelector('.rk-fig2 svg'); if (!r || !svg) return null;
  const o = rocketSvg(r, Math.min(420 / r.h, 14), { uid: 'd' }), b = svg.getBoundingClientRect(), x = ((e.clientX - b.left) * o.w) / b.width, y = ((e.clientY - b.top) * o.h) / b.height;
  for (let k = o.hits.length - 1; k >= 0; k--) { const h = o.hits[k]; if (x >= h.x1 - 2 && x <= h.x2 + 2 && y >= h.y1 - 2 && y <= h.y2 + 2) return h.i; }
  return null;
}
function rkLock(i) { RK.hi = RK.hi === i ? null : i; const f = RK.root.querySelector('.rk-fig2'); if (f) f._hi = undefined; rkFigPaint(RK.hi); RK.root.querySelectorAll('.rk-st').forEach((x) => x.classList.toggle('on', +x.dataset.st === RK.hi)); }
function rkLightbox() {
  const r = RK.data.find((x) => x.id === RK.sel); if (!r || !r.photo) return;
  const big = String(r.photo.url).replace(/\/\d+px-/, '/1920px-');
  const lb = document.createElement('div'); lb.className = 'rk-lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', rkName(r));
  lb.innerHTML = `<img src="${rkEsc(big)}" alt="${rkEsc(rkName(r))}" referrerpolicy="no-referrer"><div class="rk-lbc">${rkEsc(rkName(r))} · ${rkEsc(r.photo.credit)}${r.photo.page ? ` · <a href="${rkEsc(r.photo.page)}" target="_blank" rel="noopener">Wikimedia</a>` : ''}<span>${rkEsc(RK_L('滾輪縮放 · 拖曳移動 · Esc 或點背景關閉', 'Wheel to zoom · drag to pan · Esc or click outside to close'))}</span></div><button class="rk-lbx" aria-label="${rkEsc(RK_L('關閉', 'Close'))}">${ic('close')}</button>`;
  RK.root.appendChild(lb); requestAnimationFrame(() => lb.classList.add('on')); RK.lb = lb;
  const img = lb.querySelector('img'); img.onerror = () => { if (img.src !== r.photo.url) img.src = r.photo.url; };
  let z = 1, tx = 0, ty = 0, drag = null; const ap = () => (img.style.transform = `translate(${tx}px,${ty}px) scale(${z})`);
  lb.addEventListener('wheel', (e) => { e.preventDefault(); z = Math.max(1, Math.min(6, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); if (z === 1) tx = ty = 0; ap(); }, { passive: false });
  img.addEventListener('pointerdown', (e) => { drag = { x: e.clientX - tx, y: e.clientY - ty, m: false }; img.setPointerCapture(e.pointerId); e.preventDefault(); });
  img.addEventListener('pointermove', (e) => { if (!drag) return; drag.m = true; tx = e.clientX - drag.x; ty = e.clientY - drag.y; ap(); });
  img.addEventListener('pointerup', () => { if (drag && !drag.m) { z = z > 1 ? 1 : 2.5; if (z === 1) tx = ty = 0; ap(); } drag = null; });
  lb.addEventListener('click', (e) => { if (e.target === lb || e.target.closest('.rk-lbx')) rkLightboxClose(); });
  lb.querySelector('.rk-lbx').focus();
}
function rkLightboxClose() { const lb = RK.lb; if (!lb) return; RK.lb = null; lb.classList.remove('on'); setTimeout(() => lb.remove(), 200); }
// 跨模式跳轉:關掉圖鑑 → 太陽系任務 / 地球衛星 / 發射場
function rkJump(kind, v) {
  rocketsClose();
  setTimeout(async () => {
    if (kind === 'mis') { if (typeof solOpenMission === 'function') solOpenMission(v); return; }
    if (typeof SOL !== 'undefined' && SOL.open && typeof solClose === 'function') solClose();
    if (kind === 'sat') { const s = typeof tourSelect === 'function' ? await tourSelect(+v) : null; if (!s) setStatus(RK_L('這顆衛星目前抓不到軌道資料', 'Could not load this satellite right now'), 3500); }
    if (kind === 'site') { const st = rkSite(v); if (st && typeof flyToSite === 'function') flyToSite(st); }
  }, 60);
}
function rkBindSide() {
  const R = RK.root, $$ = (s) => R.querySelector('.rk-side ' + s);
  R.querySelectorAll('.rk-st').forEach((b) => {
    b.onclick = () => rkLock(+b.dataset.st);
    b.onmouseenter = () => rkFigPaint(+b.dataset.st); b.onmouseleave = () => rkFigPaint(RK.hi);
  });
  const fig = $$('.rk-fig2');
  if (fig) {
    fig.onmousemove = (e) => { const i = rkHitAt(e); fig.style.cursor = i == null ? 'default' : 'pointer'; rkFigPaint(i == null ? RK.hi : i); };
    fig.onmouseleave = () => rkFigPaint(RK.hi);
    fig.onclick = (e) => { const i = rkHitAt(e); if (i != null) rkLock(i); };
  }
  R.querySelectorAll('.rk-tabs [data-tab]').forEach((b) => (b.onclick = () => { RK.tab = b.dataset.tab; rkSideUpdate(); R.querySelector('.rk-side').scrollTop = 0; }));
  R.querySelectorAll('.rk-pv').forEach((b) => (b.onclick = () => { if (b.dataset.go) rkSelect(b.dataset.go, true); }));
  R.querySelectorAll('.rk-pkn').forEach((b) => (b.onclick = () => rkSelect(b.dataset.id, true)));
  R.querySelectorAll('.rk-pkx').forEach((b) => (b.onclick = () => rkPin(b.dataset.rm)));
  R.querySelectorAll('.rk-side [data-mis]').forEach((b) => (b.onclick = () => rkJump('mis', b.dataset.mis)));
  R.querySelectorAll('.rk-side [data-sat]').forEach((b) => (b.onclick = () => rkJump('sat', b.dataset.sat)));
  R.querySelectorAll('.rk-side [data-site]').forEach((b) => (b.onclick = () => rkJump('site', b.dataset.site)));
  const zp = $$('.rk-zoomph'); if (zp) zp.onclick = rkLightbox;
  const gb = $$('.rk-grab');
  if (gb) {
    let gy = null;
    gb.onpointerdown = (e) => { gy = e.clientY; gb.setPointerCapture(e.pointerId); };
    gb.onpointerup = (e) => {
      if (gy == null) return;
      const dy = e.clientY - gy, main = R.querySelector('.rk-main'); gy = null;
      if (Math.abs(dy) < 10) main.classList.toggle('exp');
      else main.classList.toggle('exp', dy < 0);
    };
    gb.onpointercancel = () => { gy = null; };
  }
  const bk = $$('#rkBack'); if (bk) bk.onclick = () => rkSelect(null);
  const pn = $$('#rkPin'); if (pn) pn.onclick = () => rkPin(RK.sel);
  const ps = $$('#rkPost'); if (ps) ps.onclick = rkPostcard;
  const sh = $$('#rkShare'); if (sh) sh.onclick = () => { const u = location.origin + location.pathname + '#lang=' + lang + '&rockets=' + RK.sel; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => rkToast(RK_L('已複製連結', 'Link copied'))).catch(() => rkToast(u, 6000)); };
}
// 鍵盤:← → 切換;Esc 依序關燈箱 → 收起詳情 → 關閉圖鑑(capture,避免同時關掉太陽系模式)
function rkKeys(e) {
  if (!RK.open) return;
  const typing = e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  if (e.key === 'Escape') {
    e.stopPropagation(); e.preventDefault();
    if (RK.lb) rkLightboxClose(); else if (typing) e.target.blur(); else if (RK.sel) rkSelect(null); else if (RK.root.querySelector('.rk-main.exp')) RK.root.querySelector('.rk-main').classList.remove('exp'); else rocketsClose();
    return;
  }
  if (typing || RK.lb || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); rkStep(e.key === 'ArrowRight' ? 1 : -1); }
}
// 中文逐字換行,英文按單字換行
function rkWrap(x, text, maxW) {
  const toks = lang === 'zh' ? Array.from(text) : text.split(/(\s+)/); const out = []; let line = '';
  for (const t of toks) { if (x.measureText(line + t).width > maxW && line.trim()) { out.push(line.trim()); line = t.trimStart(); } else line += t; }
  if (line.trim()) out.push(line.trim()); return out;
}
function rkPostcard() {
  const r = RK.data.find((x) => x.id === RK.sel); if (!r) return;
  const W = 1280, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), F = 'system-ui,"Microsoft JhengHei",sans-serif';
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05070d'); g.addColorStop(1, '#16223a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.6})`; x.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4); }
  const o = rocketSvg(r, Math.min(560 / r.h, 16), { hi: -1, uid: 'p' }), img = new Image();
  img.onload = () => {
    const S = Math.min(560 / r.h, 16), rx = 130 + (360 - o.w) / 2, ry = 60 + (600 - o.h) / 2 + 10, gy = ry + o.h - 9;
    // 同比例參考:地平線、波音 747 高度虛線、1.75 m 人形剪影
    x.strokeStyle = 'rgba(120,170,255,.55)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(70, gy); x.lineTo(500, gy); x.stroke();
    x.font = `14px ${F}`; x.fillStyle = '#7f93b8';
    if (70.7 * S < o.h - 20) { const y7 = gy - 70.7 * S; x.setLineDash([6, 6]); x.strokeStyle = 'rgba(154,163,178,.6)'; x.beginPath(); x.moveTo(70, y7); x.lineTo(500, y7); x.stroke(); x.setLineDash([]); x.fillText(RK_L('波音 747 長度 71 m', 'Boeing 747 length 71 m'), 74, y7 - 6); }
    x.drawImage(img, rx, ry, o.w, o.h);
    const ph = Math.max(1.75 * S, 3), px = rx + o.w + 18; x.fillStyle = '#ffd54f';
    x.beginPath(); x.arc(px, gy - ph * 0.9, ph * 0.1, 0, Math.PI * 2); x.fill(); x.fillRect(px - ph * 0.08, gy - ph * 0.8, ph * 0.16, ph * 0.8);
    x.strokeStyle = '#ffd54f'; x.lineWidth = 1; x.beginPath(); x.moveTo(px + 4, gy - ph); x.lineTo(px + 26, gy - ph - 22); x.stroke();
    x.font = `14px ${F}`; x.fillText(RK_L('人 1.75 m(同比例)', 'Person 1.75 m (to scale)'), px + 29, gy - ph - 24);
    const ct = RK_CTRY[r.country] || ['', r.country, r.country], maxW = 660;
    let fs = 54; x.font = `bold ${fs}px ${F}`; while (x.measureText(rkName(r)).width > maxW && fs > 26) { fs -= 2; x.font = `bold ${fs}px ${F}`; }
    x.fillStyle = '#fff'; x.fillText(rkName(r), 560, 140);
    x.fillStyle = '#9fb3d4'; x.font = `24px ${F}`; x.fillText(rkWrap(x, `${ct[0]} ${RK_L(ct[1], ct[2])} · ${rkTr(r.agency)}`, maxW)[0], 560, 182);
    const ap = (k) => (r.approx || []).includes(k), twr = rkTwr(r);
    const rows = [[RK_L('全高', 'Height'), rkFmt(r.h, 'm', ap('h'))], [RK_L('起飛重量', 'Mass'), rkFmt(r.mass, RK_L('噸', 't'), ap('mass'))],
      rkSub(r) ? [RK_L('最大飛高', 'Apogee'), r.apogee_km ? '≈ ' + rkNum(r.apogee_km) + ' km' : '—'] : [RK_L('低軌酬載', 'LEO payload'), rkPay(r.leo, ap('leo'))],
      [RK_L('起飛推重比', 'Liftoff T/W'), twr ? twr.toFixed(2) : '—'],
      r.flights ? [RK_L('發射戰績', 'Launch record'), r.successes != null ? RK_L(`${r.flights} 次 · 成功 ${r.successes}`, `${r.flights} · ${r.successes} OK`) : RK_L(`${r.flights} 次`, `${r.flights}`)] : [RK_L('首飛', 'First flight'), String(r.first)],
      [RK_L('節數', 'Stages'), String(r.stages.length) + (r.boosters ? ' + ' + r.boosters.n + RK_L(' 助推器', ' boosters') : '')]];
    rows.forEach((q, i) => { x.fillStyle = '#7f93b8'; x.font = `22px ${F}`; x.fillText(q[0], 560, 248 + i * 50); x.fillStyle = '#ffd54f'; x.font = `bold 30px ${F}`; x.fillText(q[1], 800, 250 + i * 50); });
    x.fillStyle = '#c9d6ee'; x.font = `20px ${F}`;
    rkWrap(x, rkTxt(r), maxW).slice(0, 3).forEach((ln, i) => x.fillText(ln, 560, 570 + i * 30));
    const url = RK_L('離地', 'Off Earth') + ' · haoenandrew.github.io/satellite-tracker'; x.font = `16px ${F}`; const uw = x.measureText(url).width + 28;
    x.strokeStyle = 'rgba(120,170,255,.55)'; x.lineWidth = 1; x.beginPath(); if (x.roundRect) x.roundRect(W - uw - 40, 662, uw, 34, 17); else x.rect(W - uw - 40, 662, uw, 34); x.stroke();
    x.fillStyle = '#9fb3d4'; x.fillText(url, W - uw - 26, 685);
    c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `rocket-${r.id}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); if (typeof earnBadge === 'function') try { earnBadge('rocket'); } catch (e) { /* ignore */ } rkToast(RK_L('明信片已存檔', 'Postcard saved')); }, 'image/png');
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o.svg);
}
function rkEntryRefresh() {
  const b = $('#rocketsBtn'); if (b) { b.title = RK_L('各國火箭圖鑑', 'Rocket encyclopedia'); const sp = b.querySelector('span'); if (sp) sp.textContent = RK_L('火箭圖鑑', 'Rockets'); }
  const c = $('#rkCard'); if (c) { c.querySelector('b').textContent = RK_L('各國火箭圖鑑', 'Rocket encyclopedia'); c.querySelector('small').textContent = RK_L('74 款火箭同比例比大小,含台灣篇', '74 rockets to scale, incl. a Taiwan chapter'); }
}
function rocketsInit() {
  rkEntryButtons();
  if (typeof setLang === 'function' && !setLang._rk) { const o = setLang; window.setLang = function (l) { const r = o.apply(this, arguments); rkEntryRefresh(); if (RK.open) { rkRender(); rkHash(RK.sel || '1'); } return r; }; window.setLang._rk = 1; }
  const chk = () => { const m = /rockets=([^&]*)/.exec(location.hash); if (m && !RK.open) rocketsOpen(m[1] && m[1] !== '1' ? decodeURIComponent(m[1]) : null); else if (m && RK.open) { const id = m[1] && m[1] !== '1' ? decodeURIComponent(m[1]) : null; if (id && id !== RK.sel && RK.data.find((r) => r.id === id)) rkSelect(id, true); } else if (!m && RK.open) rocketsClose(); };
  addEventListener('hashchange', chk);
  if (RK0 && !RK.open) rocketsOpen(RK0[1] && RK0[1] !== '1' ? decodeURIComponent(RK0[1]) : null);
  addEventListener('keydown', rkKeys, true);
}
if (document.readyState !== 'loading') setTimeout(rocketsInit, 600); else addEventListener('DOMContentLoaded', () => setTimeout(rocketsInit, 600));
