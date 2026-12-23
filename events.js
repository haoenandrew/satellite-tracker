/* 任務事件與重播(太陽系模式)
 * 資料:data/mission_events.json(scripts/solar/merge_events.py 合併):
 *   - 發射 / 結束:來自任務資料庫;
 *   - 飛掠 / 抵達:scripts/solar/build_events.py 向 JPL Horizons 取探測器相對行星的向量,精修出最近點(auto:1);
 *   - 進入軌道 / 著陸 / 採樣 / 撞擊 / 特殊事件:手動整理(scripts/solar/events_manual.json),來源連結見任務的「延伸閱讀」。
 * 重播:只有「有星曆」的任務(約 65 個)才有;時間沿事件軸播放,事件前自動減速、停格顯示說明、鏡頭跟著探測器並依到目標天體的距離拉近。
 * 沒有星曆的任務只列事件、可跳到那一天,不做假動畫。 */
'use strict';

const EV = { cam: 'auto', data: null, dense: null, loading: null, rp: null, bar: null };
const EV_ICON = Object.fromEntries(Object.entries({ launch: 'rocket', flyby: 'flyby', arrival: 'orbit', orbit: 'orbit', landing: 'land', sample: 'sample', impact: 'impact', special: 'star', end: 'stop' }).map(([k, v]) => [k, ic(v)]));
const EV_NAME = { launch: ['發射', 'Launch'], flyby: ['飛掠', 'Flyby'], arrival: ['抵達', 'Arrival'], orbit: ['進入軌道', 'Orbit'], landing: ['著陸', 'Landing'], sample: ['採樣', 'Sampling'], impact: ['撞擊', 'Impact'], special: ['里程碑', 'Milestone'], end: ['任務結束', 'End of mission'] };
const evMs = (e) => (e.t.length === 10 ? Date.parse(e.t + 'T12:00:00Z') : Date.parse(e.t.replace('Z', ':00Z')));
const evDate = (e) => (e.d ? e.t.slice(0, 10) : e.t.slice(0, 10) + ' ' + e.t.slice(11, 16) + ' UTC');
const evBody = (b) => { const c = b && evIsSmallBody(b) && evCom(b); return c ? L(c.name_zh || c.name, c.name.replace(/ \(.*$/, '')) : b ? solTgtName(b) : ''; };
/* 距離一律標明基準:dist_km 是「離天體中心」,alt_km 是「離表面」 */
function evDistTxt(e) {
  if (!e.dist_km) return '';
  return L(`距中心約 ${fmt(e.dist_km)} 公里` + (e.alt_km != null ? `(離表面約 ${fmt(e.alt_km)} 公里)` : ''), `${fmt(e.dist_km)} km from center` + (e.alt_km != null ? ` (~${fmt(e.alt_km)} km above the surface)` : ''));
}
function evText(e) {
  const dist = evDistTxt(e), vtxt = e.v_kms ? L(`,相對速度 ${e.v_kms} km/s`, `, ${e.v_kms} km/s relative`) : '';
  if (e.zh || e.en) return L(e.zh || e.en, e.en || e.zh) + (dist ? L(`(計算值:${dist}${vtxt})`, ` (computed: ${dist}${vtxt})`) : '');
  const n = L(EV_NAME[e.type][0], EV_NAME[e.type][1]), b = evBody(e.body);
  if (e.type === 'launch') return L('從地球發射', 'Launched from Earth');
  if (e.type === 'end') return L('任務結束', 'Mission ended') + (e.reason && lang !== 'zh' ? ` — ${e.reason}` : '');
  if (e.type === 'flyby') return L(`飛掠${b}:最近點${dist}${vtxt}`, `Closest approach to ${b}: ${dist}${vtxt}`);
  if (e.type === 'arrival') return L(`${b}:最近點${dist}${vtxt};速度低於該處脫離速度,判定為被重力束縛(進入軌道)`, `${b}: ${dist}${vtxt}; below escape speed there, so gravitationally bound (orbit)`);
  return n;
}
/* 可信度標籤:計算機圖示 = JPL Horizons 計算;書本圖示 = 人工整理自公開資料(只有日期的以當天中午代表) */
function evBadge(e, m) {
  if (e.type === 'launch' || e.type === 'end') return { ic: ic('folder', 'tiny'), tip: L('任務資料庫', 'Mission database'), url: null };
  const mm = m.links || {}, mu = mm.official || mm.nssdca || mm.wikipedia_en;
  if (e.auto) return { ic: ic('calc', 'tiny'), tip: L('JPL Horizons 計算的最近點(非官方公布值;自動偵測)', 'Closest approach computed from JPL Horizons (not an official figure; auto-detected)'), url: 'https://ssd.jpl.nasa.gov/horizons/' };
  return { ic: ic('book', 'tiny'), tip: (e.d ? L('日期精度:只到日(以當天中午代表)', 'Date-level precision (placed at noon)') : L('時刻精度:分鐘', 'Minute precision')) + (e.calc ? L(';距離為 Horizons 計算', '; distance computed from Horizons') : ''), url: e.src || mu || null };
}
function evLoad() {
  return (EV.loading = EV.loading || fetch('data/mission_events.json').then((r) => r.json()).then((j) => { EV.data = j.missions || {}; EV.dense = j.dense ? new Set(j.dense) : null; if (SOL.sel) solInfoRender(); }).catch((e) => console.warn('任務事件載入失敗', e)));
}
/* 高密度星曆片段:選到有星曆的任務時才載入(data/event_ephem/<tag>.json),載入後重畫軌道 */
function evDense(ent) {
  const p = ent && ent.p; if (!p || p.denseTried) return; p.denseTried = true;
  if (EV.dense && !EV.dense.has(ent.m.launch_tag)) return;
  fetch(`data/event_ephem/${encodeURIComponent(ent.m.launch_tag)}.json`).then((r) => (r.ok ? r.json() : null)).then((j) => {
    if (!j || !j.segs) return; p.denseDt = j.dt;
    const K = SOL_UNIT / AU_KM;                      // 小天體事件:探測器相對天體的真實位置(build_event_rel.py),公里 → 場景單位、黃道 → Three 座標
    p.evRel = (j.rel || []).map((q) => { const n = q.R.length / 3, P = new Float64Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = q.R[i * 3] * K; P[i * 3 + 1] = q.R[i * 3 + 2] * K; P[i * 3 + 2] = -q.R[i * 3 + 1] * K; } return { b: q.b, j0: q.j0, dt: q.dt, n, P }; });
    p.dense = j.segs.map((sg) => { const n = sg.P.length / 3, P = new Float64Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = sg.P[i * 3]; P[i * 3 + 1] = sg.P[i * 3 + 2]; P[i * 3 + 2] = -sg.P[i * 3 + 1]; } return { j0: sg.j0, n, P }; });
    const keep = p.dense; p.dense = null;            // 算端點與「純主星曆」的差,供 solDenseBlend 淡出用
    for (const sg of keep) {
      sg.F = Math.max(p.dt, 1); const t0 = [0, 0, 0], t1 = [0, 0, 0], n = sg.n;
      solProbeAt(p, sg.j0, t0); solProbeAt(p, sg.j0 + (n - 1) * p.denseDt, t1);
      sg.c0 = [0, 1, 2].map((k) => (t0[k] === 0 && sg.P[k] === 0 ? 0 : sg.P[k] - t0[k])); sg.c1 = [0, 1, 2].map((k) => sg.P[(n - 1) * 3 + k] - t1[k]);
    }
    p.dense = keep;
    if (EV.rp && EV.rp.tag === ent.m.launch_tag) { EV.rp.prev = null; EV.rp.v = null; }
    if (typeof solRebuildOrbits === 'function') solRebuildOrbits(); solSync(true);
  }).catch(() => {});
}
/* 探測器相對小天體的位置(場景單位);不在資料時段內回 null。w = 時段頭尾 2 小時的淡入淡出,天體才不會突然跳位 */
function evRel(p, b, ms) {
  const jd = solJD(ms);
  for (const q of (p && p.evRel) || []) {
    const f = (jd - q.j0) / q.dt; if ((b && q.b !== b) || f < 0 || f > q.n - 1) continue;
    const i = Math.min(q.n - 2, Math.floor(f)), u = f - i, u2 = u * u, u3 = u2 * u, i0 = Math.max(0, i - 1), i3 = Math.min(q.n - 1, i + 2), P = q.P;
    const v = [0, 1, 2].map((k) => { const a = P[i0 * 3 + k], c = P[i * 3 + k], d = P[(i + 1) * 3 + k], e = P[i3 * 3 + k]; return 0.5 * (2 * c + (d - a) * u + (2 * a - 5 * c + 4 * d - e) * u2 + (3 * c - a - 3 * d + e) * u3); });
    return { b: q.b, v: new THREE.Vector3(...v), w: Math.min(1, f * q.dt * 12, (q.n - 1 - f) * q.dt * 12) };
  }
  return null;
}
/* 小天體事件前後各播多久(毫秒):依最近距離 ÷ 相對速度決定,高速飛掠時天體才不會一下就遠到看不見;繞行與著陸維持半天 */
function evRelHalf(p, e, ms) {
  if (!evIsSmallBody(e.body) || !/^(flyby|impact|sample)$/.test(e.type)) return 0;
  const a = evRel(p, e.body, ms), b = evRel(p, e.body, ms + 60e3); if (!a || !b) return 0;
  return Math.min(6 * 3600e3, Math.max(8 * 60e3, 25 * a.v.length() / Math.max(1e-15, a.v.distanceTo(b.v)) * 60e3));
}
/* 現在該把哪顆小天體擺到真實位置(重播、快轉,或選著那艘探測器時) */
function evRelNow() {
  if (SOL.mode !== 'real' || (typeof FILM !== 'undefined' && FILM.on)) return null;
  const tag = EV.rp ? EV.rp.tag : typeof FF !== 'undefined' && FF.on && FF.S ? FF.S.tag : SOL.sel && SOL.sel.t === 'p' ? SOL.sel.k : null, x = tag && SOL.byTag && SOL.byTag.get(tag), p = x && x.p;
  const R = p && p.evRel && p.evRel.length && evRel(p, null, SOL.t), c = R && evCom(R.b), a = c && solProbeAt(p, solJD(SOL.t), [0, 0, 0]);
  return a ? { id: c.id, pos: solMap({ x: a[0], y: a[1], z: a[2] }).clone().sub(R.v), w: R.w } : null;
}
const evList = (tag) => (EV.data && EV.data[tag]) || [];
const evCore = (e) => e.type !== 'launch' && e.type !== 'end';
/* 可重播:星曆涵蓋 ≥2 個事件,或涵蓋 1 個核心事件(飛掠 / 進入軌道 / 撞擊…,從事件前幾天開始飛) */
const evPlayable = (p, evs) => { const c = evs.filter((e) => evCover(p, e)); return c.length >= 2 || c.some(evCore); };
const evCover = (p, e) => { if (!p) return false; const jd = solJD(evMs(e)); return jd >= p.j0 && jd <= p.j0 + p.dt * (p.n - 1); };

/* ---------- 資訊卡區塊 ---------- */
function evInfoHtml(m, p) {
  if (!EV.data) { evLoad(); return ''; }
  const evs = evList(m.launch_tag); if (evs.length < 1) return '';
  if (p) evDense(SOL.byTag.get(m.launch_tag));
  const rows = evs.map((e, i) => { const bd = evBadge(e, m), fut = evMs(e) > Date.now(); return `<div class="ev-row${fut ? ' fut' : ''}" data-i="${i}" title="${esc(L('跳到這一刻', 'Jump to this moment'))}"><i class="ev-${e.type}">${EV_ICON[e.type]}</i><b>${esc(evDate(e))}${fut ? ' ' + esc(L('(預定)', '(planned)')) : ''}</b><span>${esc(evText(e))} <a class="ev-bd" title="${esc(bd.tip)}" ${bd.url ? `href="${esc(bd.url)}" target="_blank" rel="noopener"` : ''}>${bd.ic}${bd.url ? '↗' : ''}</a></span></div>`; }).join('');
  const note = !p
    ? `<div class="sol-src">${L('這個任務沒有即時星曆,點選上方任一事件可將太陽系時間跳至該日。', 'No live ephemeris for this mission — click any event above to jump the clock to that date.')}</div>`
    : `<div class="sol-src">${ic('folder', 'tiny')} ${L('任務資料庫', 'mission DB')} · ${ic('calc', 'tiny')} ${L('JPL Horizons 計算最近點(距中心/離表面)', 'Horizons closest approach')} · ${ic('book', 'tiny')} ${L('公開資料(↗ 看來源)。點任一事件跳到該日。', 'public sources (↗). Click any event to jump there.')}</div>`;
  return `<div class="sol-sub">${L('任務事件', 'Mission events')} (${evs.length})</div><div class="ev-list">${rows}</div>${note}`;
}
function evBind(ex, s) {
  if (s.t !== 'p' && s.t !== 'm') return;
  const ent = SOL.byTag.get(s.k), evs = evList(s.k);
  ex.querySelectorAll('.ev-row').forEach((d) => (d.onclick = () => evJump(ent, evs[+d.dataset.i])));
}
function evCom(b) {   // 事件天體名稱 → 彗星 / 小行星物件(支援 '67P/…' 這種全名)
  if (typeof COM === 'undefined' || !COM.ready || !b) return null;
  const s = String(b), head = s.split('/')[0];
  return COM.byId.get(b) || COM.byId.get(s.replace(/[^A-Za-z0-9]+/g, '_')) || COM.byId.get(head) || (COM.byDes && COM.byDes.get(head)) || (COM.byAlias && COM.byAlias.has(b) ? COM.byId.get(COM.byAlias.get(b)) : null) || null;
}
function evBodyPos(b) {
  if (!b) return null;
  const pl = SOL.bodies.find((x) => x.def[2] === b); if (pl) return pl.pos;
  if (b === 'Sun') return new THREE.Vector3();
  if (b === 'Moon') return SOL.moon.pos;
  if (typeof fxMoonPos === 'function' && fxMoonPos(b)) return fxMoonPos(b);
  if (typeof COM !== 'undefined' && COM.ready) { const c = evCom(b); if (c) return c.pos; if (COM.byAlias && COM.byAlias.has(b)) return COM.byId.get(COM.byAlias.get(b)).pos; }
  return null;
}
function evSetTime(ms) {
  SOL.t = ms; SOL.playing = false; SOL.speed = 1; solUi(); solRebuildOrbits(); solSync(true);
}
function evJump(ent, e) {
  if (!e) return;
  evStop(true);
  evSetTime(evMs(e));
  if (ent.p && evCover(ent.p, e)) { SOL.view.follow = { t: 'p', k: ent.m.launch_tag }; }
  else { const k = e.body && SOL.bodies.find((x) => x.def[2] === e.body) ? e.body : null; if (k) SOL.view.follow = { t: 'b', k }; }
  SOL.view.snap = true;
  setStatus(evDate(e) + ' · ' + evText(e), 8000);
}

/* ---------- 重播 ---------- */
function evBarEl() {
  if (EV.bar) return EV.bar;
  const d = document.createElement('div'); d.id = 'evBar'; d.className = 'ev-bar hidden';
  d.innerHTML = `<div class="ev-top"><b id="evTitle"></b><span class="ev-cam" role="group">${[['auto', 'video', '導演自動(遠近交替)', 'Auto director (push in / pull out)'], ['close', 'rocket', '貼身看模型', 'Stay close to the model'], ['wide', 'expand', '全景看位置', 'Wide view of position']].map((c) => `<button data-cam="${c[0]}" class="${EV.cam === c[0] ? 'on' : ''}" title="${esc(L(c[2], c[3]))}" aria-label="${esc(L(c[2], c[3]))}">${ic(c[1])}</button>`).join('')}</span><span class="ev-ctl"><button id="evPrev" title="${esc(L('上一個事件', 'Previous event'))}">${ic('prev')}</button><button id="evPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">${ic('pause')}</button><button id="evNext" title="${esc(L('下一個事件', 'Next event'))}">${ic('next')}</button><button id="evX" title="${esc(L('結束重播', 'Exit replay'))}">${ic('close')}</button></span></div>
    <div class="ev-now" id="evNow"></div><div class="ev-hud" id="evHud"></div><div class="ev-prog" id="evProg"><i id="evFill"></i></div>`;
  SOL.el.appendChild(d); EV.bar = d;
  d.querySelectorAll('[data-cam]').forEach((b) => (b.onclick = () => { EV.cam = b.dataset.cam; d.querySelectorAll('[data-cam]').forEach((x) => x.classList.toggle('on', x === b)); if (EV.rp) EV.rp.userUntil = 0; }));
  d.querySelector('#evX').onclick = () => { evStop(false); };
  d.querySelector('#evPause').onclick = () => { const r = EV.rp; if (!r) return; r.paused = !r.paused; icPlay(d.querySelector('#evPause'), r.paused); };
  d.querySelector('#evNext').onclick = () => evSkip(1);
  d.querySelector('#evPrev').onclick = () => evSkip(-1);
  return d;
}
let _evh = false;
function evHooks() {
  if (_evh) return; _evh = true;
  const f = () => { if (EV.rp && !(EV.rp.cinT > 0 && EV.rp.cinT < 1.2)) EV.rp.userUntil = performance.now() + 6000; };
  for (const k of ['wheel', 'pointerdown']) SOL.el.addEventListener(k, (e) => { if (e.target === SOL.r.domElement) f(); }, { capture: true, passive: true });
}
function evStart(tag) {
  const ent = SOL.byTag.get(tag), p = ent && ent.p; if (!p) return;
  const evs = evList(tag).filter((e) => evCover(p, e)).map((e) => ({ e, ms: evMs(e) })).sort((a, b) => a.ms - b.ms);
  if (!evs.length || !evPlayable(p, evs.map((x) => x.e))) return;
  if (typeof S5 !== 'undefined' && S5.hist) solHistStop(false);
  if (typeof S5 !== 'undefined' && S5.tool) solTool(null);
  if (typeof FREE !== 'undefined' && FREE.on && typeof solFreeToggle === 'function') solFreeToggle(false);
  if (typeof solCinemaClear === 'function') solCinemaClear();
  if (typeof solEnsureModel === 'function') solEnsureModel(tag);
  evDense(ent);
  evHooks();
  const bar = evBarEl(); bar.classList.remove('hidden'); SOL.el.classList.add('ev-on');
  bar.querySelector('#evTitle').textContent = L(ent.m.name_zh || ent.m.name, ent.m.name);
  bar.querySelector('#evNow').innerHTML = ''; bar.querySelector('#evHud').textContent = ''; bar.querySelector('#evFill').style.width = '0%';
  icPlay(bar.querySelector('#evPause'), false);
  bar.querySelector('#evProg').querySelectorAll('u').forEach((u) => u.remove());
  const single = evs.length === 1, pStart = (p.j0 - 2440587.5) * 864e5 + 3600e3, a = single ? Math.max(evs[0].ms - 5 * 864e5, pStart) : evs[0].ms, b = evs[evs.length - 1].ms, t0 = single ? a : Math.max(a - 3 * 864e5, pStart);
  evs.forEach((x, i) => { const u = document.createElement('u'); u.style.left = (b > a ? (x.ms - a) / (b - a) : 1) * 100 + '%'; u.className = 'ev-' + x.e.type; u.title = evDate(x.e) + ' ' + L(EV_NAME[x.e.type][0], EV_NAME[x.e.type][1]); u.onclick = () => evSkip(0, i); bar.querySelector('#evProg').appendChild(u); });
  EV.rp = { tag, p, evs, i: 0, hold: 0, paused: false, finished: false, t0: a, t1: b, hudAt: 0, userUntil: 0, cinT: 0, cinStart: null };
  if (typeof solTheatreSync === 'function') solTheatreSync();
  SOL.view.follow = { t: 'p', k: tag }; SOL.view.snap = true;
  SOL.t = t0; SOL.playing = true; SOL.speed = 1; solUi(); solRebuildOrbits();
  setStatus(L('任務重播:事件前會自動減速,可以跳到下一個事件或隨時離開', 'Mission replay: slows down before each event. Skip ahead or leave any time'), 7000);
}
function evSkip(dir, abs) {
  const r = EV.rp; if (!r) return;
  let i = abs !== undefined ? abs : dir > 0 ? r.i : Math.max(0, r.i - 2);
  // 已經在下一個事件前 2 小時的起點(再按 ⏭ 會原地不動)→ 直接換下一個事件
  if (abs === undefined && dir > 0 && r.evs[i] && !r.hold && SOL.t >= r.evs[i].ms - 2 * 3600e3 - 2000) i++;
  if (i >= r.evs.length) return;
  r.i = i; r.hold = 0; r.finished = false; r.prev = null; r.v = null; r.cinT = 0; r.cinStart = null; if (typeof solCinemaClear === 'function') solCinemaClear(); const x = r.evs[i]; SOL.t = x.ms - 2 * 3600e3; r.paused = false; icPlay(EV.bar.querySelector('#evPause'), false); SOL.view.snap = true;
}
function evStop(keep) {
  if (!EV.rp) return;
  EV.rp = null; for (const k of ['burst', 'corona', 'tpsGlow']) if (EV[k]) EV[k].visible = false; if (typeof evHideLocalStage === 'function') evHideLocalStage(); if (typeof COM !== 'undefined') COM.evTarget = null; if (EV.plume) EV.plume.visible = false; if (EV.bar) EV.bar.classList.add('hidden'); SOL.el.classList.remove('ev-on');
  if (typeof solCinemaClear === 'function') solCinemaClear();
  SOL.speed = 1; SOL.playing = !!keep ? SOL.playing : false; solUi();
  if (typeof solTheatreSync === 'function') solTheatreSync();
  if (!keep) { if (SOL.sel) solInfoRender(); }
}
function evLead(e) {   // 事件類型前綴;若說明文字本來就以它開頭(例:飛掠木星)就不重複
  const n = L(EV_NAME[e.type][0], EV_NAME[e.type][1]); return evText(e).startsWith(n) ? '' : n;
}
function evShow(x, last) {
  const bar = EV.bar, now = bar.querySelector('#evNow');
  const schBody = (EV.local && EV.local.visible) || (EV.rp && evNeedLocalBody(EV.rp.tag, x.e, EV.rp.p && EV.rp.p.pos));
  now.innerHTML = `<i class="ev-${x.e.type}">${EV_ICON[x.e.type]}</i><b>${esc(evDate(x.e))}</b> ${esc(evLead(x.e))}<span>${esc(evText(x.e))}${(x.e.type === 'orbit' || x.e.type === 'arrival') && SOLM.inst[EV.rp && EV.rp.tag] ? esc(L(' · 畫面的減速噴焰是示意(長度與點火時間不是實際值)', ' · the braking plume is schematic (length and burn time are not real)')) : ''}${SOLM.inst[EV.rp && EV.rp.tag] && SOLM.inst[EV.rp.tag].userData.generic ? esc(L(' · 探測器 3D 是示意通用模型(非真實外形與尺寸)', ' · the 3D probe is a generic schematic model (not its real shape or size)')) : ''}${schBody ? esc(L(' · 畫面裡小天體的外形與靠近的樣子是示意,下面的距離與速度是真的', ' · the close-up of the small body is schematic; the distance and speed below are real')) : evIsSmallBody(x.e.body) ? esc(L(' · 小天體的位置、距離與大小照 JPL 資料,外形' + (astMeshOf(evCom(x.e.body) || {}) ? '是真的' : '是示意'), ' · body position, distance and size follow JPL data; its shape is ' + (astMeshOf(evCom(x.e.body) || {}) ? 'real' : 'schematic'))) : ''}${x.e.type === 'impact' || x.e.type === 'sample' ? esc(L(' · 畫面的閃光 / 塵羽是示意(大小與時間不是實際值)', ' · the flash / dust puff is schematic (size and timing are not real)')) : ''}</span>`;
  now.classList.remove('flash'); void now.offsetWidth; now.classList.add('flash');
  if (last) bar.querySelector('#evTitle').textContent += L('(重播結束)', ' (replay finished)');
}
let _evV;
/* HUD:離目標表面高度、相對速度、光時(只在真實距離模式有意義;對數模式下座標被壓縮,不顯示) */
function evHud(r, next, pr, inEnc) {
  const now = performance.now(), tg = evBodyPos(next.e.body);
  if (tg && pr.on && SOL.mode === 'real') {
    const rel = pr.pos.clone().sub(tg);
    if (r.prev && SOL.t !== r.prev.t && Math.abs(SOL.t - r.prev.t) < 6 * 3600e3) { const inst = rel.distanceTo(r.prev.rel) * AU_KM / SOL_UNIT / (Math.abs(SOL.t - r.prev.t) / 1000); if (inst < 250) r.v = r.v == null ? inst : r.v * 0.8 + inst * 0.2; }
    r.prev = { t: SOL.t, rel };
  } else { r.prev = null; r.v = null; }
  if (now - r.hudAt < 250) return;
  r.hudAt = now; const hud = EV.bar.querySelector('#evHud'), def = solDef(next.e.body), bLabel = evBody(next.e.body);
  let txt = (inEnc ? L('正在過境:', 'Passing: ') : L('下一個事件:', 'Next: ')) + L(EV_NAME[next.e.type][0], EV_NAME[next.e.type][1]) + (bLabel ? ' (' + bLabel + ')' : '');
  const R = !def && SOL.mode === 'real' && evRel(pr, next.e.body, SOL.t), R2 = R && evRel(pr, next.e.body, SOL.t - 60e3);
  if (R) {   // 彗星、小行星:用 JPL 的相對位置(網站自己的軌道要素在近距離會差上萬公里)
    const km = R.v.length() * AU_KM / SOL_UNIT, v = R2 ? R.v.distanceTo(R2.v) * AU_KM / SOL_UNIT / 60 : null;
    txt += ' · ' + L('離天體中心 ', 'center ') + (km < 100 ? km.toFixed(km < 10 ? 2 : 1) : fmt(Math.round(km))) + ' km' + (v != null ? ' · ' + L('相對速度 ', 'speed ') + (v < 0.1 ? (v * 1000).toFixed(v < 0.01 ? 1 : 0) + ' m/s' : v.toFixed(2) + ' km/s') : '');
  } else if (tg && def && pr.on && SOL.mode === 'real') {
    const d = pr.pos.distanceTo(tg) * AU_KM / SOL_UNIT, alt = def ? d - def[4] : null;
    txt += ' · ' + L('距中心 ', 'center ') + fmt(Math.round(d)) + ' km' + (alt != null && def[4] > 100 ? ' · ' + L('離表面 ', 'altitude ') + fmt(Math.round(alt)) + ' km' : '') + (r.v != null && !r.paused && (SOL.speed > 0 || inEnc) ? ' · ' + L('相對速度 ', 'speed ') + r.v.toFixed(r.v < 100 ? 2 : 0) + ' km/s' : '');
  }
  hud.textContent = txt + ' · ' + new Date(SOL.t).toISOString().slice(0, 10);
  if (!inEnc && !r.paused && !r.finished && r.hold <= 0) {
    const remMs = next.ms - SOL.t;
    const remStr = remMs >= 2 * 86400e3 ? Math.round(remMs / 86400e3) + L(' 天', ' d') : remMs > 0 ? Math.max(1, Math.round(remMs / 3600e3)) + L(' 小時', ' h') : L('即將抵達', 'arriving');
    const en = L(EV_NAME[next.e.type][0], EV_NAME[next.e.type][1]);
    EV.bar.querySelector('#evNow').innerHTML = `<i class="ev-${next.e.type}">${EV_ICON[next.e.type]}</i><b>${esc(new Date(SOL.t).toISOString().slice(0, 10))}</b> <span>${esc(L('航向目標 · 正在前往「', 'En route · approaching '))}${esc(bLabel || L('下一站', 'next target'))}${esc(L('」' + en + '（剩餘約 ' + remStr + '）', ' ' + en + ' (~' + remStr + ' left)'))}</span>`;
  }
}
/* 進入軌道的減速點火:事件停格時在探測器前方(逆向點火,噴焰朝前進方向)畫一束示意噴焰。
   只對已有 3D 模型的探測器畫;長度與亮度是示意,不是實際推力或點火時長。 */
let _evA, _evB;
/* 小天體近距舞台（解決 9P/Arrokoth 缺星曆或 Bennu/Ryugu 兩體漂移，並提供撞擊與採樣動態） */
function evIsSmallBody(b) {
  if (!b) return false;
  if (b === 'Sun' || String(b).includes('L2') || b === 'interstellar') return false;
  if (typeof solDef === 'function' && solDef(b)) return false;
  return true;
}
function evNeedLocalBody(tag, ev, prPos) {
  if (!ev || !evIsSmallBody(ev.body)) return false;
  if (ev.type === 'impact' || ev.type === 'sample') return true;
  const ent = SOL.byTag.get(tag); if (ent && ent.p && evRel(ent.p, ev.body, SOL.t)) return false;   // 有真實相對位置就照實畫
  const tg = evBodyPos(ev.body);
  if (!tg || !prPos) return true;
  return (tg.distanceTo(prPos) * AU_KM / SOL_UNIT) > 2500;
}
function evBodyStyle(bName) {
  const s = String(bName || '').toLowerCase();
  if (/arrokoth/.test(s)) return { kind: 'bilobe', col: 0x8f4e3a, bright: 0xb67a63 };
  if (/67p|churyumov/.test(s)) return { kind: 'bilobe', col: 0x3f3b37, bright: 0x625d57 };
  if (/^[0-9]+p|tempel|wild|hartley|comet/.test(s)) return { kind: 'comet', col: 0x454850, bright: 0x7da4c4 };
  if (/bennu|ryugu/.test(s)) return { kind: 'rubble', col: 0x3a3938, bright: 0x5d5b59 };
  return { kind: 'rubble', col: 0x787167, bright: 0x9b9386 };
}
function evRockTex(hexBase, hexHi) {
  EV._rtex = EV._rtex || {};
  const key = hexBase + '_' + hexHi;
  if (EV._rtex[key]) return EV._rtex[key];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const css = (h) => '#' + (h >>> 0).toString(16).padStart(6, '0');
  g.fillStyle = css(hexBase); g.fillRect(0, 0, 128, 128);
  let s = ((hexBase ^ (hexHi << 3)) >>> 0) || 1337;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 36; i++) {
    const x = rnd() * 128, y = rnd() * 128, r = 2 + rnd() * 9;
    g.fillStyle = 'rgba(0,0,0,' + (0.12 + rnd() * 0.18).toFixed(2) + ')';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = css(hexHi); g.globalAlpha = 0.28; g.lineWidth = 1;
    g.beginPath(); g.arc(x - r * 0.14, y - r * 0.14, r * 0.92, 0.4, Math.PI * 1.4); g.stroke();
    g.globalAlpha = 1;
  }
  for (let i = 0; i < 140; i++) {
    g.fillStyle = rnd() > 0.5 ? css(hexHi) : '#121010';
    g.globalAlpha = 0.16; g.fillRect(rnd() * 128, rnd() * 128, 1.5, 1.5);
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (EV._rtex[key] = t);
}
function evBuildLocalBody(bName, rm) {
  if (EV.local && EV.localKey === bName && Math.abs((EV.localRm || 0) - rm) <= rm * 0.15) return EV.local;
  if (EV.local) { SOL.scene.remove(EV.local); EV.local = null; }
  const st = evBodyStyle(bName), g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: evRockTex(st.col, st.bright), roughness: 0.92, metalness: 0.04 });
  const hiMat = new THREE.MeshStandardMaterial({ color: st.bright, roughness: 0.88, metalness: 0.04 });
  const R = Math.max(rm * 2.2, 1.5e-10);
  const deform = (geo, sx, sy, sz, amp, ridge) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const l = Math.hypot(x, y, z) || 1, nx = x / l, ny = y / l, nz = z / l;
      const n = 1 + amp * (Math.sin(nx * 9.3 + ny * 6.1) * 0.55 + Math.cos(nz * 8.7 - nx * 4.3) * 0.45) + (ridge ? ridge * Math.max(0, 1 - Math.abs(ny) * 2.6) : 0);
      pos.setXYZ(i, x * sx * n, y * sy * n, z * sz * n);
    }
    geo.computeVertexNormals(); return geo;
  };
  if (st.kind === 'bilobe') {
    g.add(new THREE.Mesh(deform(new THREE.SphereGeometry(R * 0.68, 48, 32), 1.12, 0.84, 0.92, 0.09, 0), baseMat));
    const sm = new THREE.Mesh(deform(new THREE.SphereGeometry(R * 0.46, 48, 32), 1.04, 0.88, 0.90, 0.09, 0), baseMat);
    const axis = new THREE.Vector3(0.72, 0.34, 0.22);
    sm.position.copy(axis).multiplyScalar(R); g.add(sm);
    const neck = new THREE.Mesh(new THREE.TorusGeometry(R * 0.28, R * 0.09, 12, 24), hiMat);
    neck.position.copy(axis).multiplyScalar(R * 0.54);
    neck.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis.clone().normalize());
    g.add(neck);
    EV.localR = R * 1.15;
  } else if (st.kind === 'comet') {
    g.add(new THREE.Mesh(deform(new THREE.SphereGeometry(R * 0.88, 48, 32), 1.32, 0.82, 0.90, 0.12, 0), baseMat));
    const coma = new THREE.Sprite(new THREE.SpriteMaterial({ map: evGlowTex(), color: 0x8cc8ff, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false }));
    coma.scale.set(R * 4.0, R * 4.0, 1); g.add(coma);
    EV.localR = R * 1.10;
  } else {
    g.add(new THREE.Mesh(deform(new THREE.SphereGeometry(R * 0.90, 48, 32), 1.04, 0.86, 1.02, 0.10, 0.15), baseMat));
    for (let k = 0; k < 5; k++) {
      const a = k * 1.25, bld = new THREE.Mesh(new THREE.DodecahedronGeometry(R * 0.12, 1), hiMat);
      bld.position.set(Math.cos(a) * R * 0.72, Math.sin(k * 2.1) * R * 0.42, Math.sin(a) * R * 0.72);
      g.add(bld);
    }
    EV.localR = R * 1.02;
  }
  g.frustumCulled = false; g.visible = false; SOL.scene.add(g);
  EV.local = g; EV.localKey = bName; EV.localRm = rm; EV.localBaseR = R;
  return g;
}
function evHideLocalStage() {
  for (const k of ['local', 'impactor', 'ejecta', 'tagArm', 'pebbles']) if (EV[k]) EV[k].visible = false;
  EV.localPos = null;
}
function evConeTex() {
  if (EV._ctex) return EV._ctex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,248,236,0.95)');
  gr.addColorStop(0.32, 'rgba(255,232,196,0.45)');
  gr.addColorStop(0.68, 'rgba(255,220,180,0.12)');
  gr.addColorStop(1, 'rgba(255,220,180,0.0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
  return (EV._ctex = new THREE.CanvasTexture(c));
}
function evUpdateLocalStage(tag, prPos, bName, evType, pPhase, rm) {
  if (!prPos || !bName) { evHideLocalStage(); return null; }
  const inst = SOLM.inst && SOLM.inst[tag], rUse = Math.max(rm || (inst && inst.userData && inst.userData.radius) || 6e-11, 4e-11);
  const body = evBuildLocalBody(bName, rUse), R = EV.localR || (rUse * 2.2);
  const toSun = prPos.lengthSq() > 1e-12 ? prPos.clone().negate().normalize() : new THREE.Vector3(0, 0, 1);
  const tang = new THREE.Vector3(-toSun.z, 0.18, toSun.x).normalize();
  const distB = R + rUse * (evType === 'sample' ? 2.9 : 3.9);
  const lPos = prPos.clone().addScaledVector(tang, distB).addScaledVector(toSun, distB * 0.28);
  body.visible = true; body.position.copy(lPos);
  body.rotation.y = (performance.now() * 0.00018) % (Math.PI * 2);
  EV.localPos = lPos;
  const toB = lPos.clone().sub(prPos).normalize();
  const surfPos = lPos.clone().addScaledVector(toB, -R * 0.92);
  if (evType === 'impact') {
    const imp = evFxMesh('impactor', () => new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.9, 12), new THREE.MeshStandardMaterial({ color: 0xd97d3a, emissive: 0x3b1a04, metalness: 0.8, roughness: 0.3 })));
    const p = Math.min(1, Math.max(0, pPhase));
    if (p < 0.45) {
      const k = p / 0.45;
      imp.visible = true; imp.position.copy(prPos).lerp(surfPos, k);
      imp.scale.setScalar(rUse * 0.35);
      imp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), toB);
    } else imp.visible = false;
    const ej = evFxMesh('ejecta', () => new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true), new THREE.MeshBasicMaterial({ map: evConeTex(), color: 0xffeed6, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    if (p >= 0.42) {
      const ek = Math.min(1, (p - 0.42) / 0.55);
      ej.visible = true;
      const hEj = R * (0.22 + ek * 0.85), wEj = R * (0.18 + ek * 0.42);
      ej.position.copy(surfPos).addScaledVector(toB, -(hEj * 0.5 - R * 0.04));
      ej.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), toB);
      ej.scale.set(wEj, hEj, wEj);
      ej.material.opacity = Math.max(0, (1 - ek * 0.65) * 0.58);
    } else ej.visible = false;
    if (EV.tagArm) EV.tagArm.visible = false;
    if (EV.pebbles) EV.pebbles.visible = false;
  } else if (evType === 'sample') {
    const p = Math.min(1, Math.max(0, pPhase));
    const ext = p < 0.45 ? p / 0.45 : p < 0.65 ? 1 : Math.max(0, 1 - (p - 0.65) / 0.35);
    const arm = evFxMesh('tagArm', () => {
      const g = new THREE.Group();
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 8), new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 0.7, roughness: 0.35 }));
      rod.position.y = 0.5; g.add(rod);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0xe6e8ec, metalness: 0.6, roughness: 0.4 }));
      head.position.y = 1; g.add(head); return g;
    });
    const span = prPos.distanceTo(surfPos) * (0.18 + 0.80 * ext);
    arm.visible = true; arm.position.copy(prPos);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), toB);
    arm.scale.set(rUse * 0.8, Math.max(rUse * 0.2, span), rUse * 0.8);
    const peb = evFxMesh('pebbles', () => {
      const g = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: 0xb5aba0, roughness: 0.85, metalness: 0.08 });
      const bg = new THREE.DodecahedronGeometry(1, 0);
      for (let i = 0; i < 16; i++) {
        const m = new THREE.Mesh(bg, pm);
        m.userData = { a: (i / 16) * Math.PI * 2, e: 0.3 + (i % 4) * 0.22, s: 0.035 + (i % 3) * 0.02 };
        g.add(m);
      }
      return g;
    });
    if (p >= 0.40) {
      const pk = Math.min(1, (p - 0.40) / 0.55);
      peb.visible = true; peb.position.copy(surfPos);
      peb.children.forEach((m) => {
        const d = m.userData, rad = R * (0.12 + pk * d.e * 1.4);
        m.position.copy(toB).multiplyScalar(-rad * 0.55)
          .addScaledVector(toSun, Math.cos(d.a) * rad * 0.45)
          .addScaledVector(tang, Math.sin(d.a) * rad * 0.45);
        m.scale.setScalar(R * d.s * Math.max(0.2, 1 - pk * 0.5));
      });
    } else peb.visible = false;
    if (EV.impactor) EV.impactor.visible = false;
    if (EV.ejecta) EV.ejecta.visible = false;
  } else {
    for (const k of ['impactor', 'ejecta', 'tagArm', 'pebbles']) if (EV[k]) EV[k].visible = false;
  }
  return { lPos, R };
}
/* 撞擊閃光 / 採樣塵羽:柔邊徑向輝光特效(大小與時間不是實際值),不遮蔽探測器本體 */
function evGlowTex() {
  if (EV._tex) return EV._tex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 63);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.22, 'rgba(255,255,255,0.65)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.16)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return (EV._tex = new THREE.CanvasTexture(c));
}
function evBurst(r, type) {
  if (!type) { if (EV.burst) EV.burst.visible = false; return; }
  if (!EV.burst) { EV.burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: evGlowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); EV.burst.frustumCulled = false; SOL.scene.add(EV.burst); }
  const m = EV.burst, dur = r.encDur || 4.8, p = Math.min(1, Math.max(0, (dur - r.hold) / dur)), imp = type === 'impact';
  const inst = SOLM.inst && SOLM.inst[r.tag], R = (inst && inst.userData && inst.userData.radius) || 6e-11;
  m.visible = true;
  if (EV.localPos && EV.local && EV.local.visible) {
    const dir = r.p.pos.clone().sub(EV.localPos).normalize();
    m.position.copy(EV.localPos).addScaledVector(dir, (EV.localR || R) * 0.92);
  } else m.position.copy(r.p.pos);
  m.material.color.setHex(imp ? (p < 0.25 ? 0xffffff : 0xff9a3c) : 0xe8c484);
  m.material.opacity = imp ? Math.max(0, 1 - p) * 0.85 : Math.max(0, Math.sin(Math.min(1, p * 1.15) * Math.PI)) * 0.55;
  const sc = (EV.localPos && EV.local && EV.local.visible)
    ? (EV.localR || R) * (imp ? 0.75 + p * 1.75 : 0.55 + p * 1.05)
    : Math.max(R * (imp ? 4 + p * 14 : 3.2 + p * 7.5), SOL.view.dist * (imp ? 0.04 + p * 0.14 : 0.03 + p * 0.08));
  m.scale.set(sc, sc, 1);
}
/* 帕克號近日點熱暈與 1,400°C 防熱盾輝光（柔邊徑向輝光） */
function evFxMesh(key, mk) { if (!EV[key]) { EV[key] = mk(); EV[key].frustumCulled = false; SOL.scene.add(EV[key]); } return EV[key]; }
function evCorona(r) {
  const inst = SOLM.inst[r.tag];
  const rAU = r.p.pos.length() / SOL_UNIT;
  if (r.tag !== '2018-065' || !inst || !inst.visible || rAU > 0.25) {
    if (EV.corona) EV.corona.visible = false;
    if (EV.tpsGlow) EV.tpsGlow.visible = false;
    return;
  }
  const m = evFxMesh('corona', () => new THREE.Sprite(new THREE.SpriteMaterial({ map: evGlowTex(), color: 0xff8a24, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })));
  const tps = evFxMesh('tpsGlow', () => new THREE.Sprite(new THREE.SpriteMaterial({ map: evGlowTex(), color: 0xff4a12, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
  const R = inst.userData.radius || 1e-9, k = Math.min(1, (0.25 - rAU) / 0.18), sun = r.p.pos.clone().negate().normalize();
  const pulse = 0.92 + 0.08 * Math.sin(performance.now() * 0.008);
  const sc = R * 4.2 * pulse;
  m.visible = true; m.position.copy(r.p.pos).addScaledVector(sun, R * 0.95); m.scale.set(sc, sc, 1);
  m.material.opacity = 0.22 + 0.48 * k;
  tps.visible = true; tps.position.copy(r.p.pos).addScaledVector(sun, R * 0.48); tps.scale.set(R * 2.5 * pulse, R * 2.5 * pulse, 1);
  tps.material.opacity = 0.28 + 0.55 * k;
}
function evPlume(r, on) {
  const inst = SOLM.inst[r.tag];
  if (!on || !inst || !inst.visible) { if (EV.plume) EV.plume.visible = false; return; }
  if (!EV.plume) {
    const g = new THREE.Group();
    for (const [rad, op, col] of [[0.34, 0.22, 0xffa347], [0.2, 0.45, 0xffd89a], [0.09, 0.85, 0xffffff]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(rad, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.geometry.translate(0, 0.5, 0); g.add(m);   // 尖端朝 +Y(噴焰尾端),底在原點
    }
    g.children.forEach((m) => m.geometry.rotateX(Math.PI));   // 尖端朝 −Y
    g.frustumCulled = false; EV.plume = g; SOL.scene.add(g);
  }
  if (!_evA) { _evA = new THREE.Vector3(); _evB = new THREE.Vector3(); }
  const jd = solJD(SOL.t), a = solProbeAt(r.p, jd - 0.01, _evA), b = solProbeAt(r.p, jd + 0.01, _evB);
  if (!a || !b) { EV.plume.visible = false; return; }
  const v = _evB.clone().sub(_evA).normalize(), R = inst.userData.radius || 1e-9, k = Math.min(1, (r.hold > 4 ? (5 - r.hold) : r.hold) * 1.5), flick = 0.9 + 0.1 * Math.sin(performance.now() * 0.05);
  EV.plume.visible = true; EV.plume.position.copy(r.p.pos).addScaledVector(v, R * 0.6);
  EV.plume.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), v);   // −Y 對齊前進方向
  EV.plume.scale.set(R * 1.6 * flick, R * 4.5 * k * flick, R * 1.6 * flick);
}
/* 三段式鏡頭:遠景(緩慢環繞)→ 接近(追擊視角:目標在探測器前方)→ 近距離(側面看探測器掠過目標)。
   使用者自己拖曳視角後 6 秒內不介入。 */
const _evUp = { x: 0, y: 1, z: 0 };
function evDirector(r, dt, pp, tp, delta) {
  const v = SOL.view, now = performance.now();
  let want = null, rate = 1.1;
  const rx = pp.x - tp.x, ry = pp.y - tp.y, rz = pp.z - tp.z, rl = Math.hypot(rx, ry, rz) || 1;
  // 確保目標行星向陽面納入構圖(太陽在原點 0,0,0,故 -tp 指向太陽)
  const tl = Math.hypot(tp.x, tp.z) || 1, sx = -tp.x / tl, sz = -tp.z / tl;
  if (!(r.userUntil > now)) {
    if (r.hold > 0 || delta < 3600) {
      const c = Math.cos(0.4), s = Math.sin(0.4), hx = Math.hypot(rx, rz) || 1e-12;
      const bx = (rx * c - rz * s) / hx * 0.55 + sx * 0.45, bz = (rx * s + rz * c) / hx * 0.55 + sz * 0.45;
      want = [bx, 0.25, bz]; r.stage = 3; rate = 1.15;
    } else if (delta < 24 * 3600) {
      want = [rx / rl * 0.7 + sx * 0.3, 0.28, rz / rl * 0.7 + sz * 0.3]; r.stage = 2; rate = 1.05;
    } else { r.stage = 1; v.az += dt * 0.025; }
  }
  if (want) {
    const l = Math.hypot(...want), ux = want[0] / l, uy = want[1] / l, uz = want[2] / l, ta = Math.atan2(uz, ux), te = Math.asin(Math.max(-1, Math.min(1, uy)));
    let da = ta - v.az; da = Math.atan2(Math.sin(da), Math.cos(da)); const k = Math.min(1, dt * rate);
    v.az += da * k; v.el += (te - v.el) * k;
  }
  r.lastAz = v.az; r.lastEl = v.el;
}
function evFrame(dt) {
  const r = EV.rp; if (!r) return;
  if (!SOL.sel || SOL.sel.k !== r.tag) { evStop(true); return; }
  const next = r.evs[Math.min(r.i, r.evs.length - 1)];
  const focusEv = ((r.hold > 0 || r.finished) && r.evs[r.i - 1]) ? r.evs[r.i - 1] : next;
  if (typeof COM !== 'undefined') { const cc = evCom(focusEv.e.body); COM.evTarget = cc ? cc.id : null; }   // 小天體目標即使在「只看彗星」模式下也要顯示
  // 鏡頭:重要事件 / 貼身模式採用與 ffwd 一致的動態連續過境構圖(不死停格)
  const pr = r.p, shown = r.evs[r.i - 1], plumeOn = !!(shown && (shown.e.type === 'orbit' || shown.e.type === 'arrival') && (r.hold > 0 || r.finished) && SOL.mode === 'real');
  const isLandingNext = focusEv.e.type === 'landing' && !!solDef(focusEv.e.body);   // 降落在行星上:真正的降落過程在航程導覽裡,這裡維持高空視角
  const userWait = r.userUntil > performance.now();
  const useCinema = !userWait && !isLandingNext && SOL.mode === 'real' && typeof solCinemaCompute === 'function' && EV.cam !== 'wide'
    && (r.hold > 0 || r.finished || (EV.cam === 'close' && (next.ms - SOL.t) / 1000 < 2400))
    && focusEv.e.type !== 'launch' && focusEv.e.type !== 'end';
  let cinHandled = false;
  if (useCinema && pr.on) {
    if (typeof solEnsureModel === 'function') solEnsureModel(r.tag);
    const bName = focusEv.e.body || '';
    const isPbd = r.tag === '1977-084' && focusEv.e.type === 'special' && bName === 'Earth';
    const isParker = r.tag === '2018-065' && bName === 'Sun';
    const isInter = bName === 'interstellar';
    const isL2 = String(bName).includes('L2');
    const rm = (SOLM.inst[r.tag] && SOLM.inst[r.tag].userData && SOLM.inst[r.tag].userData.radius) || 6e-11;
    const useLocal = !isPbd && !isInter && !isL2 && evNeedLocalBody(r.tag, focusEv.e, pr.pos);
    let tp, rb;
    if (useLocal) {
      if (typeof COM !== 'undefined') COM.evTarget = null;
      const eDur = r.encDur || 6.0;
      const pPhase = r.hold > 0 ? Math.min(1, Math.max(0, (eDur - r.hold) / eDur)) : (r.finished ? 1 : 0.15);
      const stg = evUpdateLocalStage(r.tag, pr.pos, bName, focusEv.e.type, pPhase, rm);
      tp = stg.lPos; rb = stg.R;
    } else {
      evHideLocalStage();
      tp = isPbd || isInter ? new THREE.Vector3() : isL2 ? (SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].pos : new THREE.Vector3()) : (evBodyPos(bName) || new THREE.Vector3());
      const cc = evCom(bName), def = solDef(isL2 ? 'Earth' : bName);
      rb = (isPbd || isInter) ? solBodyR(SOL_SUN) : def ? solBodyR(def) : (cc && typeof astShapeR === 'function' ? (astShapeR(cc.id) || 2e-6) : 0);
    }
    const evKey = focusEv.e.t + ':' + focusEv.e.type;
    if (!r.cinStart || r.cinKey !== evKey) {
      r.cinKey = evKey; r.cinT = 0;
      r.cinStart = {
        fromPos: SOL.cam.position.clone(),
        fromLook: SOL.view.target.clone(),
        fromDist: Math.max(1e-12, SOL.cam.position.distanceTo(SOL.view.target)),
        fromFov: SOL.cam.fov || 45,
      };
    }
    r.cinT += dt;
    const inDur = 1.0, uIn = Math.min(1, r.cinT / inDur);
    const mode = isParker ? 'parker' : useLocal ? 'smallbody' : (isPbd || isInter) ? 'lookback' : 'flyby';
    const angSm = !useLocal && evIsSmallBody(bName) && rb > 0 ? 114.6 * Math.atan2(rb, pr.pos.distanceTo(tp)) : 0;   // 小天體很小:用長鏡頭,才看得到真實比例的它
    const fovOpt = isPbd ? 26 : isInter ? 32 : isParker ? 46 : isL2 ? 40 : useLocal ? 44 : angSm ? Math.min(40, Math.max(4, angSm * 5)) : 0;
    const shot = solCinemaCompute(pr.pos, tp, rb, rm, { mode, fov: fovOpt, driftT: Math.max(0, r.cinT - inDur), showOrbits: isPbd || isInter });
    let cur = shot;
    if (uIn < 1 && typeof ffBlendToShot === 'function') {
      cur = ffBlendToShot(r.cinStart.fromPos, r.cinStart.fromLook, r.cinStart.fromDist, r.cinStart.fromFov, shot, shot.anchor, uIn, false);
    }
    if (uIn > 0.30 || uIn >= 1) {
      SOL.cinema = { on: true, tag: r.tag, camPos: cur.camPos, lookAt: cur.lookAt, fov: cur.fov, anchor: cur.anchor, showOrbits: isPbd || isInter, showSelTrail: mode === 'flyby', highlightBodies: isPbd ? ['Sun', 'Earth', 'Jupiter', 'Saturn'] : isInter ? ['Sun', 'Earth', 'Jupiter', 'Saturn', 'Neptune'] : null, targetBody: bName || null, earthTag: isPbd, hideProbeLabel: true };
    } else {
      SOL.cinema = null;
      SOL.cam.position.copy(cur.camPos); SOL.view.target.copy(cur.anchor); SOL.view.dist = cur.dist;
      SOL.cam.fov = cur.fov; SOL.cam.updateProjectionMatrix(); SOL.cam.lookAt(cur.lookAt);
    }
    r.lastAz = SOL.view.az; r.lastEl = SOL.view.el; r.lastDist = SOL.view.dist;
    cinHandled = true;
  } else {
    evHideLocalStage();
    r.cinT = 0; r.cinStart = null; r.cinKey = null;
    if (typeof solCinemaClear === 'function' && SOL.cinema) solCinemaClear();
  }
  const target = evBodyPos(next.e.body);
  if (!cinHandled && target && pr.on) {
    evDirector(r, dt, pr.pos, target, (next.ms - SOL.t) / 1000);
    if (!userWait) {
      const d = pr.pos.distanceTo(target), def = solDef(next.e.body), rb = def ? solBodyR(def) : 2e-5;
      const inst = typeof SOLM !== 'undefined' && SOLM.inst ? SOLM.inst[r.tag] : null;
      const nearEv = r.hold > 0 || (next.ms - SOL.t) / 1000 < 1800;
      let want = Math.min(3, Math.max(d * 3, rb * 3.5, 2e-6));
      if (isLandingNext) want = Math.min(3, Math.max(d * 2.5, rb * 3.0, 2e-6));   // 著陸前維持行星軌道高空視角,不直接貼近地面懸空模型
      else if (inst && (EV.cam === 'close' || (EV.cam === 'auto' && (plumeOn || nearEv)))) want = Math.max(rb * 2.6, inst.userData.radius * 18, solMinDist());
      if (EV.cam === 'wide') want = Math.min(3, Math.max(d * 4, rb * 8, 2e-6));
      SOL.view.dist = Math.exp(Math.log(SOL.view.dist) + (Math.log(want) - Math.log(SOL.view.dist)) * (1 - Math.exp(-dt * 1.8)));
    }
    r.lastDist = SOL.view.dist;
  }
  evCorona(r);
  evPlume(r, plumeOn); evBurst(r, shown && (shown.e.type === 'impact' || shown.e.type === 'sample') && (r.hold > 0 || r.finished) ? shown.e.type : null);
  if (r.paused) { SOL.speed = 0; return; }
  if (r.hold > 0) {
    r.hold -= dt;
    if (r.encMs && r.encHalfMs && r.encDur > 2) {
      // 動態連續過境: 時間沿 [encMs - half, encMs + half] 慢中段連續流動, 不再死停格
      const u = Math.min(1, Math.max(0, 1 - r.hold / r.encDur));
      const f = typeof ffEncFrac === 'function' ? ffEncFrac(u) : u;
      SOL.t = r.encMs - r.encHalfMs + 2 * r.encHalfMs * f;
      SOL.speed = 0;
      if (shown) evHud(r, shown, pr, true);
    } else SOL.speed = 0;
    if (r.hold <= 0) {
      r.encMs = 0; r.encHalfMs = 0; r.encDur = 0;
      if (r.i >= r.evs.length) { evShow(r.evs[r.evs.length - 1], true); r.finished = true; r.paused = true; SOL.speed = 0; icPlay(EV.bar.querySelector('#evPause'), true); }
    }
    return;
  }
  if (r.i >= r.evs.length) return;
  const delta = (next.ms - SOL.t) / 1000;
  const isOuter = /^(Jupiter|Saturn|Uranus|Neptune|Pluto)$/.test(next.e.body || '');
  const halfH = evRelHalf(r.p, next.e, next.ms) / 3600e3 || (isOuter ? 24 : 12);
  if (delta <= (halfH * 3600) || delta <= 300) {
    evShow(next, false);
    r.i++;
    r.encDur = isOuter ? 7.0 : 6.0;
    r.encMs = next.ms;
    r.encHalfMs = halfH * 3600e3;
    r.hold = r.encDur;
    SOL.t = r.encMs - r.encHalfMs;
    solRebuildOrbits(); solSync(true); if (typeof solModelsFrame === 'function') solModelsFrame();
    SOL.speed = 0; return;
  }
  SOL.speed = Math.min(Math.max(900, delta / 1.5), delta / Math.max(dt, 1 / 120) * 0.8);   // 至少 15 分鐘/秒,避免尾端指數趨近永遠到不了
  // 進度條與距離 HUD
  const f = Math.max(0, Math.min(1, (SOL.t - r.t0) / (r.t1 - r.t0))); EV.bar.querySelector('#evFill').style.width = f * 100 + '%';
  evHud(r, next, pr);
}
