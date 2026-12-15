/* 任務事件與重播(太陽系模式)
 * 資料:data/mission_events.json(scripts/solar/merge_events.py 合併):
 *   - 發射 / 結束:來自任務資料庫;
 *   - 飛掠 / 抵達:scripts/solar/build_events.py 向 JPL Horizons 取探測器相對行星的向量,精修出最近點(auto:1);
 *   - 進入軌道 / 著陸 / 採樣 / 撞擊 / 特殊事件:手動整理(scripts/solar/events_manual.json),來源連結見任務的「延伸閱讀」。
 * 重播:只有「有星曆」的任務(約 65 個)才有;時間沿事件軸播放,事件前自動減速、停格顯示說明、鏡頭跟著探測器並依到目標天體的距離拉近。
 * 沒有星曆的任務只列事件、可跳到那一天,不做假動畫。 */
'use strict';

const EV = { cam: 'auto', data: null, dense: null, loading: null, rp: null, bar: null };
const EV_ICON = { launch: '🚀', flyby: '↷', arrival: '◎', orbit: '◎', landing: '⤓', sample: '✦', impact: '💥', special: '★', end: '■' };
const EV_NAME = { launch: ['發射', 'Launch'], flyby: ['飛掠', 'Flyby'], arrival: ['抵達', 'Arrival'], orbit: ['進入軌道', 'Orbit'], landing: ['著陸', 'Landing'], sample: ['採樣', 'Sampling'], impact: ['撞擊', 'Impact'], special: ['里程碑', 'Milestone'], end: ['任務結束', 'End of mission'] };
const evMs = (e) => (e.t.length === 10 ? Date.parse(e.t + 'T12:00:00Z') : Date.parse(e.t.replace('Z', ':00Z')));
const evDate = (e) => (e.d ? e.t.slice(0, 10) : e.t.slice(0, 10) + ' ' + e.t.slice(11, 16) + ' UTC');
const evBody = (b) => (b ? solTgtName(b) : '');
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
/* 可信度標籤:🧮 = JPL Horizons 計算;📖 = 人工整理自公開資料(只有日期的以當天中午代表) */
function evBadge(e, m) {
  if (e.type === 'launch' || e.type === 'end') return { ic: '🗂', tip: L('任務資料庫', 'Mission database'), url: null };
  const mm = m.links || {}, mu = mm.official || mm.nssdca || mm.wikipedia_en;
  if (e.auto) return { ic: '🧮', tip: L('JPL Horizons 計算的最近點(非官方公布值;自動偵測)', 'Closest approach computed from JPL Horizons (not an official figure; auto-detected)'), url: 'https://ssd.jpl.nasa.gov/horizons/' };
  return { ic: '📖', tip: (e.d ? L('日期精度:只到日(以當天中午代表)', 'Date-level precision (placed at noon)') : L('時刻精度:分鐘', 'Minute precision')) + (e.calc ? L(';距離為 Horizons 計算', '; distance computed from Horizons') : ''), url: e.src || mu || null };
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
  const now = SOL.t;
  const rows = evs.map((e, i) => { const bd = evBadge(e, m), fut = evMs(e) > Date.now(); return `<div class="ev-row${fut ? ' fut' : ''}" data-i="${i}" title="${esc(L('跳到這一刻', 'Jump to this moment'))}"><i class="ev-${e.type}">${EV_ICON[e.type]}</i><b>${esc(evDate(e))}${fut ? ' ' + esc(L('(預定)', '(planned)')) : ''}</b><span>${esc(evText(e))} <a class="ev-bd" title="${esc(bd.tip)}" ${bd.url ? `href="${esc(bd.url)}" target="_blank" rel="noopener"` : ''}>${bd.ic}${bd.url ? '↗' : ''}</a></span></div>`; }).join('');
  const canPlay = p && evPlayable(p, evs);
  return `<div class="sol-sub">${L('任務事件', 'Mission events')} (${evs.length})</div><div class="ev-list">${rows}</div>`
    + (canPlay ? `<button class="sol-cta" id="evPlay">${ic('play')}${L('任務重播:跟著探測器飛', 'Mission replay — fly along')}</button>` : `<div class="sol-src">${p ? L('此任務星曆涵蓋的事件不足 2 個,可點事件跳到該日,不提供連續重播。', 'Ephemeris covers fewer than 2 events — click any event to jump there; replay is unavailable.') : L('這個任務沒有即時星曆,只能列出事件、跳到那一天,不提供重播。', 'No live ephemeris for this mission — events are listed but there is no replay.')}</div>`)
    + `<div class="sol-src">${L('標籤:🗂 任務資料庫 · 🧮 JPL Horizons 計算的最近點(距離為離天體中心,括號為離表面)· 📖 人工整理自公開資料,點 ↗ 看來源(任務官方頁或該事件的 NASA 頁)。只有日期的事件以當天中午(UTC)代表;被標「預定」的是尚未發生的預測。', 'Badges: 🗂 mission database · 🧮 closest approach computed from JPL Horizons (distance to body center; surface altitude in brackets) · 📖 compiled from public sources — click ↗ for the source. Date-only events are placed at noon UTC; "planned" marks future predictions.')}</div>`;
}
function evBind(ex, s) {
  if (s.t !== 'p' && s.t !== 'm') return;
  const ent = SOL.byTag.get(s.k), evs = evList(s.k);
  ex.querySelectorAll('.ev-row').forEach((d) => (d.onclick = () => evJump(ent, evs[+d.dataset.i])));
  const pb = ex.querySelector('#evPlay'); if (pb) pb.onclick = () => evStart(s.k);
}
function evCom(b) {   // 事件天體名稱 → 彗星 / 小行星物件(支援 '67P/…' 這種全名)
  if (typeof COM === 'undefined' || !COM.ready || !b) return null;
  return COM.byId.get(b) || COM.byId.get(String(b).replace(/[^A-Za-z0-9]+/g, '_')) || COM.byId.get(String(b).split('/')[0]) || (COM.byAlias && COM.byAlias.has(b) ? COM.byId.get(COM.byAlias.get(b)) : null) || null;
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
  setStatus('⏱ ' + evDate(e) + ' · ' + evText(e), 8000);
}

/* ---------- 重播 ---------- */
function evBarEl() {
  if (EV.bar) return EV.bar;
  const d = document.createElement('div'); d.id = 'evBar'; d.className = 'ev-bar hidden';
  d.innerHTML = `<div class="ev-top"><b id="evTitle"></b><span class="ev-cam" role="group">${[['auto', '🎥', '導演自動(遠近交替)', 'Auto director (push in / pull out)'], ['close', '🚀', '貼身看模型', 'Stay close to the model'], ['wide', '🛰', '全景看位置', 'Wide view of position']].map((c) => `<button data-cam="${c[0]}" class="${EV.cam === c[0] ? 'on' : ''}" title="${esc(L(c[2], c[3]))}" aria-label="${esc(L(c[2], c[3]))}">${c[1]}</button>`).join('')}</span><span class="ev-ctl"><button id="evPrev" title="${esc(L('上一個事件', 'Previous event'))}">⏮</button><button id="evPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">⏸</button><button id="evNext" title="${esc(L('下一個事件', 'Next event'))}">⏭</button><button id="evX" title="${esc(L('結束重播', 'Exit replay'))}">✕</button></span></div>
    <div class="ev-now" id="evNow"></div><div class="ev-hud" id="evHud"></div><div class="ev-prog" id="evProg"><i id="evFill"></i></div>`;
  SOL.el.appendChild(d); EV.bar = d;
  d.querySelectorAll('[data-cam]').forEach((b) => (b.onclick = () => { EV.cam = b.dataset.cam; d.querySelectorAll('[data-cam]').forEach((x) => x.classList.toggle('on', x === b)); if (EV.rp) EV.rp.userUntil = 0; }));
  d.querySelector('#evX').onclick = () => evStop(false);
  d.querySelector('#evPause').onclick = () => { const r = EV.rp; if (!r) return; r.paused = !r.paused; d.querySelector('#evPause').textContent = r.paused ? '▶' : '⏸'; };
  d.querySelector('#evNext').onclick = () => evSkip(1);
  d.querySelector('#evPrev').onclick = () => evSkip(-1);
  return d;
}
function evStart(tag) {
  const ent = SOL.byTag.get(tag), p = ent && ent.p; if (!p) return;
  const evs = evList(tag).filter((e) => evCover(p, e)).map((e) => ({ e, ms: evMs(e) })).sort((a, b) => a.ms - b.ms);
  if (!evs.length || !evPlayable(p, evs.map((x) => x.e))) return;
  if (typeof S5 !== 'undefined' && S5.hist) solHistStop(false);
  if (typeof S5 !== 'undefined' && S5.tool) solTool(null);
  if (typeof FREE !== 'undefined' && FREE.on && typeof solFreeToggle === 'function') solFreeToggle(false);
  evDense(ent);
  const bar = evBarEl(); bar.classList.remove('hidden'); SOL.el.classList.add('ev-on');
  bar.querySelector('#evTitle').textContent = L(ent.m.name_zh || ent.m.name, ent.m.name);
  bar.querySelector('#evNow').innerHTML = ''; bar.querySelector('#evHud').textContent = ''; bar.querySelector('#evFill').style.width = '0%';
  bar.querySelector('#evPause').textContent = '⏸';
  bar.querySelector('#evProg').querySelectorAll('u').forEach((u) => u.remove());
  const single = evs.length === 1, pStart = (p.j0 - 2440587.5) * 864e5 + 3600e3, a = single ? Math.max(evs[0].ms - 5 * 864e5, pStart) : evs[0].ms, b = evs[evs.length - 1].ms, t0 = single ? a : Math.max(a - 3 * 864e5, pStart);
  evs.forEach((x, i) => { const u = document.createElement('u'); u.style.left = (b > a ? (x.ms - a) / (b - a) : 1) * 100 + '%'; u.className = 'ev-' + x.e.type; u.onclick = () => evSkip(0, i); bar.querySelector('#evProg').appendChild(u); });
  EV.rp = { tag, p, evs, i: 0, hold: 0, paused: false, t0: a, t1: b, hudAt: 0 };
  SOL.view.follow = { t: 'p', k: tag }; SOL.view.snap = true;
  SOL.t = t0; SOL.playing = true; SOL.speed = 1; solUi(); solRebuildOrbits();
  setStatus(L('▶ 任務重播:事件前自動減速,按 ⏭ 跳下一個事件、✕ 結束', '▶ Mission replay — slows down before each event; ⏭ skips, ✕ exits'), 7000);
}
function evSkip(dir, abs) {
  const r = EV.rp; if (!r) return;
  let i = abs !== undefined ? abs : dir > 0 ? r.i : Math.max(0, r.i - 2);
  // 已經在下一個事件前 2 小時的起點(再按 ⏭ 會原地不動)→ 直接換下一個事件
  if (abs === undefined && dir > 0 && r.evs[i] && !r.hold && SOL.t >= r.evs[i].ms - 2 * 3600e3 - 2000) i++;
  if (i >= r.evs.length) return;
  r.i = i; r.hold = 0; r.prev = null; r.v = null; const x = r.evs[i]; SOL.t = x.ms - 2 * 3600e3; r.paused = false; EV.bar.querySelector('#evPause').textContent = '⏸'; SOL.view.snap = true;
}
function evStop(keep) {
  if (!EV.rp) return;
  EV.rp = null; for (const k of ['burst', 'cone', 'corona']) if (EV[k]) EV[k].visible = false; if (typeof COM !== 'undefined') COM.evTarget = null; if (EV.plume) EV.plume.visible = false; if (EV.bar) EV.bar.classList.add('hidden'); SOL.el.classList.remove('ev-on');
  SOL.speed = 1; SOL.playing = !!keep ? SOL.playing : false; solUi();
  if (!keep && SOL.sel) solInfoRender();
}
function evLead(e) {   // 事件類型前綴;若說明文字本來就以它開頭(例:飛掠木星)就不重複
  const n = L(EV_NAME[e.type][0], EV_NAME[e.type][1]); return evText(e).startsWith(n) ? '' : n;
}
function evShow(x, last) {
  const bar = EV.bar, now = bar.querySelector('#evNow');
  now.innerHTML = `<i class="ev-${x.e.type}">${EV_ICON[x.e.type]}</i><b>${esc(evDate(x.e))}</b> ${esc(evLead(x.e))}<span>${esc(evText(x.e))}${(x.e.type === 'orbit' || x.e.type === 'arrival') && SOLM.inst[EV.rp && EV.rp.tag] ? esc(L(' · 畫面的減速噴焰是示意(長度與點火時間不是實際值)', ' · the braking plume is schematic (length and burn time are not real)')) : ''}${x.e.type === 'flyby' && SOLM.inst[EV.rp && EV.rp.tag] ? esc(L(' · 淡藍掃描錐是示意(指向目標,視野角非實際值)', ' · the pale-blue cone is schematic (points at the target; field of view is not real)')) : ''}${SOLM.inst[EV.rp && EV.rp.tag] && SOLM.inst[EV.rp.tag].userData.generic ? esc(L(' · 探測器 3D 是示意通用模型(非真實外形與尺寸)', ' · the 3D probe is a generic schematic model (not its real shape or size)')) : ''}${x.e.type === 'impact' || x.e.type === 'sample' ? esc(L(' · 畫面的閃光 / 塵羽是示意(大小與時間不是實際值)', ' · the flash / dust puff is schematic (size and timing are not real)')) : ''}</span>`;
  now.classList.remove('flash'); void now.offsetWidth; now.classList.add('flash');
  if (last) bar.querySelector('#evTitle').textContent += L('(重播結束)', ' (replay finished)');
}
let _evV;
/* HUD:離目標表面高度、相對速度、光時(只在真實距離模式有意義;對數模式下座標被壓縮,不顯示) */
function evHud(r, next, pr) {
  const now = performance.now(), tg = evBodyPos(next.e.body);
  if (tg && pr.on && SOL.mode === 'real') {
    const rel = pr.pos.clone().sub(tg);
    if (r.prev && SOL.t !== r.prev.t && Math.abs(SOL.t - r.prev.t) < 6 * 3600e3) { const inst = rel.distanceTo(r.prev.rel) * AU_KM / SOL_UNIT / (Math.abs(SOL.t - r.prev.t) / 1000); if (inst < 250) r.v = r.v == null ? inst : r.v * 0.8 + inst * 0.2; }
    r.prev = { t: SOL.t, rel };
  } else { r.prev = null; r.v = null; }
  if (now - r.hudAt < 300) return;
  r.hudAt = now; const hud = EV.bar.querySelector('#evHud'), def = solDef(next.e.body);
  let txt = L('下一個事件:', 'Next: ') + L(EV_NAME[next.e.type][0], EV_NAME[next.e.type][1]);
  if (tg && pr.on && SOL.mode === 'real') {
    const d = pr.pos.distanceTo(tg) * AU_KM / SOL_UNIT, alt = def ? d - def[4] : null;
    txt += ' · ' + L('距中心 ', 'center ') + fmt(Math.round(d)) + ' km' + (alt != null && def[4] > 100 ? ' · ' + L('離表面 ', 'altitude ') + fmt(Math.round(alt)) + ' km' : '') + (r.v != null && !r.paused && SOL.speed > 0 ? ' · ' + L('相對速度 ', 'speed ') + r.v.toFixed(r.v < 100 ? 2 : 0) + ' km/s' : '');
  }
  hud.textContent = txt + ' · ' + new Date(SOL.t).toISOString().slice(0, 10);
}
/* 進入軌道的減速點火:事件停格時在探測器前方(逆向點火,噴焰朝前進方向)畫一束示意噴焰。
   只對已有 3D 模型的探測器畫;長度與亮度是示意,不是實際推力或點火時長。 */
let _evA, _evB;
/* 撞擊閃光 / 採樣塵羽:示意特效(大小與時間不是實際值),只在事件停格時出現 */
function evBurst(r, type) {
  if (!type) { if (EV.burst) EV.burst.visible = false; return; }
  if (!EV.burst) { EV.burst = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); EV.burst.frustumCulled = false; SOL.scene.add(EV.burst); }
  const m = EV.burst, p = (4.8 - r.hold) / 4.8, imp = type === 'impact';
  m.visible = true; m.position.copy(r.p.pos);
  m.material.color.setHex(imp ? (p < 0.25 ? 0xffffff : 0xff9a3c) : 0xc9a46a);
  m.material.opacity = imp ? Math.max(0, 1 - p) * 0.9 : Math.max(0, Math.sin(Math.min(1, p * 1.2) * Math.PI)) * 0.45;
  m.scale.setScalar(SOL.view.dist * (imp ? 0.015 + p * 0.07 : 0.01 + p * 0.05));
}
/* 飛掠掃描錐(示意:指向目標天體,視野角不是實際值)與帕克號近日點熱暈(示意:離太陽越近越亮) */
function evFxMesh(key, mk) { if (!EV[key]) { EV[key] = mk(); EV[key].frustumCulled = false; SOL.scene.add(EV[key]); } return EV[key]; }
function evCone(r, on, target) {
  const inst = SOLM.inst[r.tag];
  if (!on || !inst || !inst.visible || !target) { if (EV.cone) EV.cone.visible = false; return; }
  const m = evFxMesh('cone', () => { const g = new THREE.ConeGeometry(1, 1, 28, 1, true); g.translate(0, -0.5, 0); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); });   // 尖端在原點,底朝 −Y
  const dir = target.clone().sub(r.p.pos), L = dir.length(); if (L < 1e-12) { m.visible = false; return; }
  m.visible = true; m.position.copy(r.p.pos); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
  const Lc = Math.min(L, SOL.view.dist * 3);   // 長度不超過鏡頭距離的 3 倍,才不會整片擋住畫面
  m.scale.set(Lc * 0.06, Lc, Lc * 0.06); m.material.opacity = 0.07 + 0.03 * Math.sin(performance.now() * 0.004);
}
function evCorona(r) {
  const inst = SOLM.inst[r.tag];
  const rAU = r.p.pos.length() / SOL_UNIT;
  if (r.tag !== '2018-065' || !inst || !inst.visible || rAU > 0.15) { if (EV.corona) EV.corona.visible = false; return; }
  const m = evFxMesh('corona', () => new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })));
  const R = inst.userData.radius || 1e-9, k = Math.min(1, (0.15 - rAU) / 0.1), sun = r.p.pos.clone().negate().normalize();
  m.visible = true; m.position.copy(r.p.pos).addScaledVector(sun, R * 1.1); m.scale.set(R * 2.6, R * 1.6, R * 2.6).multiplyScalar(0.8 + 0.2 * Math.sin(performance.now() * 0.01)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sun);
  m.material.opacity = 0.15 + 0.4 * k;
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
  if (r.lastAz != null && (Math.abs(v.az - r.lastAz) > 1e-3 || Math.abs(v.el - r.lastEl) > 1e-3)) r.userUntil = now + 6000;
  if (r.lastDist != null && Math.abs(v.dist - r.lastDist) / Math.max(r.lastDist, 1e-12) > 0.015) r.userUntil = now + 6000;
  let want = null, rate = 1.6;
  const rx = pp.x - tp.x, ry = pp.y - tp.y, rz = pp.z - tp.z, rl = Math.hypot(rx, ry, rz) || 1;
  if (!(r.userUntil > now)) {
    if (r.hold > 0 || delta < 3600) {          // 近距離:垂直於連線的側面
      let sx = -rz, sz = rx, sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
      want = [sx * 0.9, 0.32, sz * 0.9]; r.stage = 3; rate = 1.4;
    } else if (delta < 24 * 3600) {            // 接近:從探測器後方看過去
      want = [rx / rl, 0.28, rz / rl]; r.stage = 2; rate = 1.2;
    } else { r.stage = 1; v.az += dt * 0.04; }  // 遠景:緩慢環繞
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
  if (typeof COM !== 'undefined') { const cc = evCom(next.e.body); COM.evTarget = cc ? cc.id : null; }   // 小天體目標即使在「只看彗星」模式下也要顯示
  // 鏡頭:依「探測器到目標天體」的距離自動拉近 / 拉遠(使用者拖曳或滾輪後 6 秒內不介入)
  const target = evBodyPos(next.e.body), pr = r.p, shown = r.evs[r.i - 1], plumeOn = !!(shown && (shown.e.type === 'orbit' || shown.e.type === 'arrival') && r.hold > 0 && SOL.mode === 'real');
  if (target && pr.on) {
    evDirector(r, dt, pr.pos, target, (next.ms - SOL.t) / 1000);
    if (!(r.userUntil > performance.now())) {
      const d = pr.pos.distanceTo(target), def = solDef(next.e.body), rb = def ? solBodyR(def) : 2e-5;
      const inst = typeof SOLM !== 'undefined' && SOLM.inst ? SOLM.inst[r.tag] : null;
      const nearEv = r.hold > 0 || (next.ms - SOL.t) / 1000 < 1800;
      let want = Math.min(3, Math.max(d * 3, rb * 3.5, 2e-6));   // 預設:看得到探測器與目標
      if (inst && (EV.cam === 'close' || (EV.cam === 'auto' && (plumeOn || nearEv)))) want = Math.max(inst.userData.radius * 12, solMinDist());   // 貼身:約 12 倍模型半徑
      if (EV.cam === 'wide') want = Math.min(3, Math.max(d * 4, rb * 8, 2e-6));   // 全景:連目標一起看
      SOL.view.dist = Math.exp(Math.log(SOL.view.dist) + (Math.log(want) - Math.log(SOL.view.dist)) * Math.min(1, dt * 2.2));
    }
    r.lastDist = SOL.view.dist;
  }
  { const cur = r.hold > 0 && shown ? shown : next, dl = (next.ms - SOL.t) / 1000; evCone(r, !!(cur && cur.e.type === 'flyby' && SOL.mode === 'real' && (r.hold > 0 || dl < 1800)), evBodyPos(cur.e.body)); evCorona(r); }
  evPlume(r, plumeOn); evBurst(r, shown && (shown.e.type === 'impact' || shown.e.type === 'sample') && r.hold > 0 ? shown.e.type : null);
  if (r.paused) { SOL.speed = 0; return; }
  if (r.hold > 0) { r.hold -= dt; SOL.speed = 1; if (r.hold <= 0 && r.i >= r.evs.length) { evShow(r.evs[r.evs.length - 1], true); r.paused = true; SOL.speed = 0; EV.bar.querySelector('#evPause').textContent = '▶'; } return; }
  if (r.i >= r.evs.length) return;
  const delta = (next.ms - SOL.t) / 1000;
  if (delta <= 300) { SOL.t = next.ms; evShow(next, false); r.i++; r.hold = 4.8; SOL.speed = 1; return; }
  SOL.speed = Math.min(Math.max(900, delta / 1.5), delta / Math.max(dt, 1 / 120) * 0.8);   // 至少 15 分鐘/秒,避免尾端指數趨近永遠到不了
  // 進度條與距離 HUD
  const f = Math.max(0, Math.min(1, (SOL.t - r.t0) / (r.t1 - r.t0))); EV.bar.querySelector('#evFill').style.width = f * 100 + '%';
  evHud(r, next, pr);
}
