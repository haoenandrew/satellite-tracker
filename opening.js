/* opening.js — 開場:一進來就是「此刻地球上天正要亮或剛天黑的地方」。
 * 放在 <body> 最前面載入:先顯示一張同角度的靜態圖與標題(不必等 3D),Cesium 準備好後淡入接上。
 * OP.mode:full = 完整開場,等使用者按按鈕(第一次來,或網址加 #intro=1)
 *          quick = 來過的人:靜態圖淡出後,鏡頭直接從開場位置飛到地球全景
 *          none  = 分享連結與重新整理:只有載入時蓋著靜態圖,載入完直接進到該畫面
 * app.js 的 init() 依序呼叫 opPose()(擺鏡頭)、opStage()(載入完成);初始化失敗呼叫 opDrop()。
 * 太陽系也有開場(本檔後半):solOpen({ intro: true }) 才會播,只有使用者自己按「太陽系」時用。 */
'use strict';
const OP = { mode: 'none', on: false, ready: false, el: null, lang: 'zh', next: null, raf: 0, t0: 0, cam: null, spot: null, timers: [] };
const opL = (zh, en) => (OP.lang === 'en' ? en : zh);
const OP_IMG = { earth: 'assets/opening/earth', saturn: 'assets/opening/saturn' };
const opSrc = (k) => `${OP_IMG[k]}_${innerWidth <= 760 ? 'm' : 'd'}.webp`;

/* ---------- 挑地點:夜側有城市燈光、太陽就在地平線附近的地區。全年任何時刻都至少有一個 ---------- */
const OP_SPOTS = [   // 經度, 緯度, 名稱, 扣分(燈光少、大半是海的地方排後面)
  [121, 27, '東亞', 'East Asia'], [138, 36, '日本', 'Japan'], [104, 14, '東南亞', 'Southeast Asia', 1], [113, -3, '印尼', 'Indonesia', 2], [148, -32, '澳洲東部', 'Eastern Australia', 4], [174, -39, '紐西蘭', 'New Zealand', 7],
  [90, 25, '孟加拉灣沿岸', 'the Bay of Bengal'], [77, 24, '印度', 'India'], [68, 30, '巴基斯坦', 'Pakistan'], [52, 29, '波斯灣', 'the Persian Gulf'], [36, 32, '地中海東岸', 'the eastern Mediterranean'], [31, 27, '尼羅河', 'the Nile'],
  [29, -27, '南非', 'South Africa', 3], [14, 44, '義大利', 'Italy'], [4, 47, '西歐', 'Western Europe'], [-4, 40, '伊比利半島', 'the Iberian Peninsula'], [3, 8, '西非', 'West Africa', 1],
  [-37, -7, '巴西東北部', 'Northeastern Brazil', 2], [-46, -21, '巴西東南部', 'Southeastern Brazil'], [-58, -33, '拉普拉塔河', 'the Río de la Plata', 2], [-70, -28, '智利', 'Chile', 4], [-76, 5, '哥倫比亞', 'Colombia', 1], [-77, 38, '美國東岸', 'the US East Coast'], [-88, 38, '美國中西部', 'the US Midwest'], [-99, 24, '墨西哥', 'Mexico'], [-117, 35, '美國西岸', 'the US West Coast'],
];
const OP_R = Math.PI / 180;
/* 太陽直射點(度);誤差約 0.3 度,取景夠用 */
function opSun(ms) {
  const d = ms / 864e5 + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * d) * OP_R, q = 280.459 + 0.98564736 * d, l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * OP_R, e = 23.44 * OP_R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / OP_R, gmst = 280.46062 + 360.98564737 * d, lon = ((ra - gmst + 540) % 360 + 360) % 360 - 180;
  return { lon, lat: Math.asin(Math.sin(e) * Math.sin(l)) / OP_R };
}
/* 某地的太陽仰角、方位與正在升起或落下 */
function opAlt(s, lon, lat) {
  const h = (((lon - s.lon + 540) % 360 + 360) % 360 - 180) * OP_R, a = lat * OP_R, b = s.lat * OP_R;
  const alt = Math.asin(Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(h)), az = Math.atan2(-Math.cos(b) * Math.sin(h), Math.sin(b) * Math.cos(a) - Math.cos(b) * Math.cos(h) * Math.sin(a));
  return { alt: alt / OP_R, az: (az / OP_R + 360) % 360, rise: h < 0 };
}
function opSpot(ms = Date.now()) {
  const s = opSun(ms); let best = null;
  for (const p of OP_SPOTS) { const a = opAlt(s, p[0], p[1]), d = Math.abs(a.alt + 6), k = Math.max(0, d - 4) + d * 0.1 + (p[4] || 0); if (!best || k < best.k) best = { k, lon: p[0], lat: p[1], name: [p[2], p[3]], ...a }; }
  return best;
}
/* 從 (lon, lat) 往方位 az 走 d 度 */
function opGo(lon, lat, az, d) {
  const a = lat * OP_R, z = az * OP_R, r = d * OP_R, la = Math.asin(Math.sin(a) * Math.cos(r) + Math.cos(a) * Math.sin(r) * Math.cos(z));
  return [lon + Math.atan2(Math.sin(z) * Math.sin(r) * Math.cos(a), Math.cos(r) - Math.sin(a) * Math.sin(la)) / OP_R, la / OP_R];
}
/* 地球全景的鏡頭:以使用者的位置(沒設定就是台灣)為準;那裡是黑夜時往有陽光的一側偏,才不會是一顆全黑的地球(設了位置的人只偏一點,自己的地方還看得到)。經度取到 10 度:鏡頭座標會寫進網址,不能透露位置 */
function opHome(ms = Date.now()) {
  const me = typeof obs !== 'undefined' && obs ? Math.round(obs.lon / 10) * 10 : HOME_VIEW.lon, s = opSun(ms), h = ((me - s.lon + 540) % 360 + 360) % 360 - 180, far = Math.abs(h);
  return { lon: me - Math.sign(h) * Math.max(0, Math.min(typeof obs !== 'undefined' && obs ? 62 : 100, far - 74)), lat: HOME_VIEW.lat, h: HOME_VIEW.h };
}

/* ---------- 畫面 ---------- */
const opNum = (n) => Number(n).toLocaleString('en-US');
function opHtml() {
  const nav = [['earth', '地球', 'Earth'], ['solar', '太陽系', 'Solar system'], ['theatre', '任務旅程', 'Missions'], ['rockets', '火箭', 'Rockets'], ['exo', '系外行星', 'Exoplanets']];
  return `<header class="op-nav"><b>${opL('離地', 'Off Earth')}<small>${opL('此刻在太空的一切', 'Everything in space, right now')}</small></b><nav>${nav.map(([k, z, e]) => `<button type="button" data-op="${k}">${opL(z, e)}</button>`).join('')}</nav><button type="button" class="op-lang" data-op="lang">${opL('EN', '中文')}</button></header>
  <main class="op-main"><p class="op-spot" id="opSpot"></p><h1>${opL('此刻,<wbr>地球上空', 'Above Earth, <wbr>right now')}</h1><p class="op-p" id="opP"></p>
    <div class="op-btns"><button type="button" class="op-go" data-op="earth"><span>${opL('開始探索', 'Start exploring')}</span></button><button type="button" data-op="apollo"><span>${opL('看登月旅程', 'Watch the Moon landing')}</span></button></div></main>
  <dl class="op-stats" id="opStats"></dl>`;
}
function opData() {
  const D = OP.data || {}, q = (s) => OP.el && OP.el.querySelector(s); if (!q('#opP')) return;
  q('#opP').textContent = opL('看每顆衛星現在在哪裡,再一路飛到太陽系的邊緣。', 'See where every satellite is, then fly to the edge of the solar system.');
  if (!OP.spot) OP.spot = opSpot(); opPlace();
  const L0 = []; if (D.people) L0.push([opL(`${D.people} 人`, String(D.people)), opL('現在在太空', 'people in space')]);
  if (D.objects) L0.push([opL(`${opNum(D.objects)} 個`, opNum(D.objects)), opL('<i>在太空的</i>衛星與探測器', 'satellites and probes<i> in space</i>'), opL('還沒墜落的全部衛星與探測器,包含已停止運作的;不含火箭殘骸與碎片', 'Everything still up there, including retired ones; rocket bodies and debris are not counted')]);
  const v = opVoyager(Date.now()); L0.push([opL(`${Math.round(v / 1e8)} 億公里`, `${(v / 1e9).toFixed(1)} billion km`), opL('旅行者 1 號<i>離我們</i>', '<i>away: </i>Voyager 1')]);
  q('#opStats').innerHTML = L0.map(([a, b, c]) => `<div${c ? ` title="${c}"` : ''}><dd>${a}</dd><dt>${b}</dt></div>`).join('');
}
/* 旅行者 1 號到地球的距離(公里):它等速直線飛離,用 JPL 星曆 2026-12-24 的位置與速度外推;地球位置用圓軌道近似,誤差約千分之一 */
function opVoyager(ms) {
  const d = (ms - Date.UTC(2026, 11, 24)) / 864e5, l = (opSunLon(ms) + 180) * OP_R;
  return Math.hypot(-32.2634 - 0.0011922 * d - Math.cos(l), 99.4722 + 0.0056765 * d, 137.4849 + 0.0078606 * d + Math.sin(l)) * 149597870.7;
}
function opSunLon(ms) { const d = ms / 864e5 + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * d) * OP_R; return 280.459 + 0.98564736 * d + 1.915 * Math.sin(g); }
function opFetch() {
  if (OP.data) return; OP.data = {}; const v = Math.floor(Date.now() / 600000), get = (n) => fetch(`data/${n}.json?v=${v}`, { priority: 'low' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);   // 網址和 loadData() 相同,瀏覽器只會下載一次
  get('catalog_stats').then((j) => { if (j && j.byType) { OP.data.objects = j.byType.PAY; opData(); } });
  get('astronauts').then((j) => { if (j && j.people) { OP.data.people = j.people.length; opData(); } });
}
function opBuild(replay) {
  const el = OP.el = document.createElement('div'); el.id = 'opening'; el.className = 'op-' + OP.mode;
  el.innerHTML = `<img class="op-img" alt="" src="${opSrc('earth')}" fetchpriority="high" decoding="async"><div class="op-shade"></div>${OP.mode === 'full' ? opHtml() : ''}<div class="op-slow" hidden><p></p><button type="button" onclick="location.reload()"></button></div>`;
  if (replay) el.classList.add('op-replay');
  document.body.appendChild(el); document.body.classList.add('op-on'); OP.on = true;
  if (OP.mode === 'full') { el.setAttribute('role', 'region'); el.setAttribute('aria-label', opL('開場', 'Welcome')); opData(); opFetch(); el.addEventListener('click', (e) => { const b = e.target.closest('[data-op]'); if (b) opDo(b.dataset.op, b); }); }
  if (!OP.ready) OP.timers.push(setTimeout(() => { if (OP.ready || !OP.on) return; const s = el.querySelector('.op-slow'); s.hidden = false; s.querySelector('p').textContent = opL('網路比較慢,3D 地球還在下載。', 'The connection is slow; the 3D globe is still loading.'); s.querySelector('button').textContent = opL('重新整理', 'Reload'); }, 25000));
}

/* ---------- 和 app.js 的 3D 地球接上 ---------- */
function opPose() {          // 鏡頭擺到開場位置;分享連結不動
  if (OP.mode === 'none') return false;
  const s = OP.spot || (OP.spot = opSpot()), hd = s.az - 70, m = innerWidth <= 760; OP.cam = { s, hd, h: m ? 2.6e6 : 1.6e6, back: m ? 17 : 13.5, pitch: m ? -47 : -40 };
  opAim(0); return true;
}
const OP_V = 0.25;           // 每秒飛幾度(約 28 公里);太快時地面影像會來不及載入
function opAim(t) {          // t 秒:沿著晝夜交界一直往前飛,太陽永遠在右前方,所以光線和取景不變;地球就在腳下轉過去
  const c = OP.cam, s = opSun(Date.now()), D = 90 - c.s.alt; if (c.b0 == null) { const la = s.lat * OP_R, lb = c.s.lat * OP_R, dl = (c.s.lon - s.lon) * OP_R; c.b0 = Math.atan2(Math.sin(dl) * Math.cos(lb), Math.cos(la) * Math.sin(lb) - Math.sin(la) * Math.cos(lb) * Math.cos(dl)) / OP_R; }
  const p = opGo(s.lon, s.lat, c.b0 + OP_V * (t - 2 * (1 - Math.exp(-t / 2))) / Math.sin(D * OP_R), D), a = opAlt(s, p[0], p[1]); c.hd = a.az - 70; c.at = [((p[0] + 540) % 360 + 360) % 360 - 180, p[1], a.rise];
  const [lo, la] = opGo(p[0], p[1], c.hd + 180, c.back);
  viewer.camera.setView({ destination: C.Cartesian3.fromDegrees(lo, la, c.h), orientation: { heading: c.hd * OP_R, pitch: c.pitch * OP_R, roll: 0 } });
}
function opPlace() {         // 左下角的地名跟著飛行位置換;附近沒有清單裡的地方就說正在沿著晝夜交界飛
  const e = OP.el && OP.el.querySelector('#opSpot'), c = OP.cam; if (!e) return; let s = OP.spot, rise = s.rise;
  if (c && c.at) { const [lo, la, r] = c.at; rise = r; let bd = 9; s = null; for (const q of OP_SPOTS) { const d = 90 - opAlt({ lon: lo, lat: la }, q[0], q[1]).alt; if (d < bd) { bd = d; s = { name: [q[2], q[3]] }; } } }
  const x = s ? opL(`${s.name[0]},${rise ? '天快亮了' : '剛天黑'}`, `${rise ? 'Dawn is coming to' : 'Night is falling over'} ${s.name[1]}`) : opL('沿著白天與黑夜的交界飛行', 'Flying along the line between day and night'); if (e.textContent !== x) e.textContent = x;
}
function opLights(on) { if (typeof nightLayer !== 'undefined' && nightLayer) { nightLayer.brightness = on ? 1.9 : 1.7; nightLayer.nightAlpha = on ? 0.9 : 0.86; } }   // 開場時城市燈光亮一點
function opStage() {         // 初始化完成:等開場畫面的影像載好(最多 6 秒),再把靜態圖淡掉
  OP.ready = true; const h = document.querySelector('#left .head h1'); if (h) { h.onclick = opReplay; h.title = tx('重看開場', 'Replay the opening'); }
  if (!OP.on) return;
  if (OP.mode === 'none') { opDrop(); return; }
  if (typeof lines !== 'undefined' && lines) lines.show = false;
  opLights(true);
  if (OP.mode === 'quick') opUi();                         // 來過的人:介面馬上可以用,靜態圖墊在後面等地球影像
  const t0 = performance.now(), busy = () => (typeof selected !== 'undefined' && selected) || SOL.open || dashOpen(), go = () => {
    if (!OP.on) return; if (OP.mode === 'quick' && busy()) { opLights(false); if (lines) lines.show = true; opDrop(); return; }
    const w = performance.now() - t0, seen = viewer.scene.globe._surface._tilesToRender.length > 0;   // 3D 地球真的畫出來了才淡掉靜態圖(很慢時最多等 25 秒)
    if (!(viewer.scene.globe.tilesLoaded && seen) && w < (seen ? (OP.mode === 'quick' ? 2500 : 8000) : 25000)) { OP.timers.push(setTimeout(go, 80)); return; }
    OP.el.classList.add('live'); OP.el.querySelector('.op-slow').hidden = true;
    if (OP.next) { const f = OP.next; OP.next = null; f(); return; }
    if (OP.mode === 'quick') { opLeave(true); return; }
    OP.t0 = performance.now(); if (!UX.reduced) { const tick = () => { if (!OP.on || OP.gone) return; OP.raf = requestAnimationFrame(tick); if (document.hidden) return; perfWake(); opAim((performance.now() - OP.t0) / 1000); if (!(++OP.n % 30)) opPlace(); }; OP.n = 0; tick(); }
  };
  setTimeout(go, 60);
}
function opDo(k, b) {
  if (k === 'lang') { OP.lang = OP.lang === 'en' ? 'zh' : 'en'; try { localStorage.setItem('lang', OP.lang); } catch { } if (OP.ready && typeof setLang === 'function') setLang(OP.lang); const el = OP.el; el.querySelectorAll('.op-nav,.op-main,.op-stats').forEach((x) => x.remove()); el.querySelector('.op-shade').insertAdjacentHTML('afterend', opHtml()); opData(); el.querySelector('.op-lang').focus(); return; }
  const f = { earth: () => opLeave(true), solar: () => { opLeave(false); solOpen({ intro: true }); }, theatre: () => { opLeave(false); lateLoad().then(() => thOpen()); }, rockets: () => { opLeave(false); lateLoad().then(() => rocketsOpen()); }, exo: () => { opLeave(false); lateLoad().then(() => exoOpen()); }, apollo: () => { opLeave(false); lateLoad().then(() => thPlay('moon', '1969-059')); } }[k];
  if (OP.el.classList.contains('live')) f(); else { OP.next = f; OP.el.querySelectorAll('.busy').forEach((x) => x.classList.remove('busy')); b.classList.add('busy'); }   // 3D 還沒好:記下來,一好就執行
}
/* 離開開場。fly = 鏡頭拉到地球全景;否則直接到位(接著要去別的畫面) */
function opLeave(fly) {
  if (!OP.on || OP.gone) return; OP.gone = true; cancelAnimationFrame(OP.raf); try { localStorage.setItem('opened', '1'); } catch { }
  const h = opHome(), first = OP.mode === 'full';
  if (typeof lines !== 'undefined' && lines) lines.show = true;
  opLights(false);
  if (fly && !UX.reduced) opRise(h, first ? 3.4 : 2.6); else viewer.camera.setView({ destination: C.Cartesian3.fromDegrees(h.lon, h.lat, h.h) });
  opDrop(); if (first && fly) setTimeout(() => { if (typeof guideHint === 'function') guideHint(); }, 3600);
}
/* 從開場的低空拉起到地球全景。俯角跟著「地平線在哪」一起變,地球不會跑出畫面;使用者一動手就交還 */
function opRise(h, sec) {
  const k0 = viewer.camera.positionCartographic, a = { lon: k0.longitude / OP_R, lat: k0.latitude / OP_R, h: k0.height }, hd = ((OP.cam.hd + 540) % 360 + 360) % 360 - 180, limb = (z) => Math.asin(6371e3 / (6371e3 + z)) / OP_R, f0 = (90 + OP.cam.pitch) / limb(a.h), t0 = performance.now();
  const dl = ((h.lon - a.lon + 540) % 360 + 360) % 360 - 180, ez = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); let id = 0;
  const stop = () => { cancelAnimationFrame(id); ['pointerdown', 'wheel', 'keydown'].forEach((e) => removeEventListener(e, stop, true)); PERF.moving = false; if (typeof scheduleHash === 'function') scheduleHash(); };
  const tick = () => { const u = Math.min(1, (performance.now() - t0) / 1000 / sec), e = ez(u), z = Math.exp(Math.log(a.h) + (Math.log(h.h) - Math.log(a.h)) * e); perfWake();
    viewer.camera.setView({ destination: C.Cartesian3.fromDegrees(a.lon + dl * e, a.lat + (h.lat - a.lat) * e, z), orientation: { heading: hd * (1 - e) * OP_R, pitch: (-90 + limb(z) * f0 * (1 - e)) * OP_R, roll: 0 } });
    if (u < 1) id = requestAnimationFrame(tick); else stop(); };
  ['pointerdown', 'wheel', 'keydown'].forEach((e) => addEventListener(e, stop, true)); id = requestAnimationFrame(tick);
}
function opUi() { document.body.classList.add('op-enter'); document.body.classList.remove('op-on'); OP.el.classList.add('under'); }
function opDrop() {          // 收掉開場,介面淡入
  OP.timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); OP.timers = []; if (!OP.on) return; OP.on = false; const el = OP.el; el.classList.add('out'); document.body.classList.add('op-enter'); document.body.classList.remove('op-on');
  setTimeout(() => { el.remove(); document.body.classList.remove('op-enter'); if (OP.el === el) OP.el = null; }, UX.reduced ? 0 : 1100); if (typeof scheduleHash === 'function' && OP.ready) scheduleHash();
}
/* 重看開場:點左上角的網站名稱 */
function opReplay() {
  if (OP.on || !OP.ready) return; if (SOL.open) solClose(); if (typeof selected !== 'undefined' && selected) select(null); setFollow(false); viewer.camera.cancelFlight(); viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);
  $('#nowBtn').click(); OP.mode = 'full'; OP.gone = false; OP.spot = null; OP.cam = null; OP.lang = lang; opBuild(true); opPose(); opStage();
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && OP.on && OP.mode === 'full') { e.preventDefault(); e.stopImmediatePropagation(); const b = OP.el.querySelector('.op-go'); opDo('earth', b); } }, true);

(function () {
  const p = new URLSearchParams(location.hash.slice(1)); let seen = false, sv = null; try { seen = localStorage.getItem('opened') === '1'; sv = localStorage.getItem('lang'); } catch { }
  OP.lang = p.get('lang') || sv || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'); if (OP.lang !== 'en') OP.lang = 'zh';
  OP.mode = p.get('intro') === '1' ? 'full' : [...p.keys()].some((k) => k !== 'lang' && k !== 'intro') ? 'none' : seen ? 'quick' : 'full';
  opBuild(false);
})();

/* ---------- 太陽系的開場:先停在土星前面,再拉遠到全景 ---------- */
const OPS = { on: false, t: 0, raf: 0 };
const OPS_T = { hold: 3.2, pull: 4.6 };
function opsCover() {        // 載入太陽系時蓋著土星的靜態圖,介面先不出現
  SOL.el.classList.add('ops-on');
  const o = SOL.el.querySelector('#solLoading') || SOL.el.querySelector('.dloading'); if (o) o.classList.add('ops-load'), o.style.setProperty('--ops', `url("${opSrc('saturn')}")`);
}
function opsPose(k) {        // k = 0 土星前,1 = 全景
  const v = SOL.view, b = SOL.bodies.find((x) => x.def[2] === 'Saturn'), R = solBodyR(b.def), m = innerWidth <= 760, a = OPS.a, e = k * k * (3 - 2 * k), z = OPS.end;
  const d0 = R * (m ? 12 : 4.9) * (1 + OPS.t * 0.012); v.dist = Math.exp(Math.log(d0) + (Math.log(z.dist) - Math.log(d0)) * e); v.az = a + (z.az - a) * e; v.el = 0.16 + (z.el - 0.16) * e;
  const w = Math.min(1, v.dist / z.dist * 1.6); v.follow = { t: 'custom', custom: b.pos.clone().multiplyScalar(1 - w * w * (3 - 2 * w)) }; v.snap = true; v.zGoal = null; v.fly = null; v.spin = false;
}
function opsStart() {
  if (OPS.on || UX.reduced || SOL.sel || !SOL.ready || (typeof GUIDE !== 'undefined' && GUIDE.on)) { SOL.el.classList.remove('ops-on'); return; }
  const b = SOL.bodies.find((x) => x.def[2] === 'Saturn'); OPS.a = Math.atan2(-b.pos.z, -b.pos.x) - 0.35; OPS.end = { az: 0.6, el: 0.55, dist: 110 }; while (OPS.end.az - OPS.a > Math.PI) OPS.end.az -= 2 * Math.PI; while (OPS.a - OPS.end.az > Math.PI) OPS.end.az += 2 * Math.PI;
  const km = b.pos.distanceTo(SOL.bodies.find((x) => x.def[2] === 'Earth').pos) / SOL_UNIT * AU_KM, el = document.createElement('div'); el.className = 'ops-cap'; el.innerHTML = `<h2>${tx('土星', 'Saturn')}</h2><p>${tx(`離地球 ${(km / 1e8).toFixed(1)} 億公里,光要走 ${Math.round(km / 299792.458 / 60)} 分鐘`, `${(km / 1e9).toFixed(2)} billion km away; its light takes ${Math.round(km / 299792.458 / 60)} minutes to reach us`)}</p>`;
  SOL.el.appendChild(el); OPS.cap = el; OPS.on = true; OPS.t = 0; SOL.el.classList.add('ops-on'); let last = 0; opsPose(0); solSync(true);
  const tick = (n) => { if (!OPS.on) return; OPS.raf = requestAnimationFrame(tick); if (!SOL.open || SOL.sel) { opsEnd(); return; } const dt = last ? Math.min(0.1, (n - last) / 1000) : 0; last = n; OPS.t += dt; perfWake(); const k = (OPS.t - OPS_T.hold) / OPS_T.pull; if (k > 0) el.classList.add('out'); if (k >= 1) { opsPose(1); opsEnd(); return; } opsPose(Math.max(0, k)); };
  OPS.raf = requestAnimationFrame(tick);
  OPS.stop = (e) => { if (e.type === 'keydown' && /^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)) return; opsEnd(true); }; ['pointerdown', 'wheel', 'keydown'].forEach((x) => addEventListener(x, OPS.stop, { capture: true, passive: true }));
}
function opsEnd(cut) {       // cut = 使用者動手了:馬上跳到全景,把控制權交還
  if (!OPS.on) return; OPS.on = false; cancelAnimationFrame(OPS.raf); ['pointerdown', 'wheel', 'keydown'].forEach((x) => removeEventListener(x, OPS.stop, { capture: true }));
  const v = SOL.view; if (cut && !SOL.sel) Object.assign(v, { az: OPS.end.az, el: OPS.end.el, dist: OPS.end.dist, zGoal: null }); if (v.follow && v.follow.t === 'custom') { v.follow = null; v.target.set(0, 0, 0); v.snap = true; v.prevKey = ''; }
  OPS.cap.remove(); SOL.el.classList.remove('ops-on'); if (innerWidth > 760) SOL.el.classList.add('list-min'); solSync(true);
}
