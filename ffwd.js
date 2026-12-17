/* 「從發射到現在」:任務時間軸快轉與行星際電影導演(太陽系模式)
 * 流程:(可選)發射序幕 → 離開地球、沿真實星曆巡航 → 重大故事事件平滑推近(探測器 + 目標星球 / 暗淡藍點回望太陽系同框)
 *   → 終章:著陸任務平滑切入 landing.js,運作中任務回到即時(LIVE)並特寫探測器與背景太陽系 / 母行星。
 * 位置全部來自星曆(solProbeAt),距離 / 光時 / 速度為即時真值;「快轉節奏」與發射 / 特寫運鏡為電影化導覽。 */
'use strict';

const FF = { on: false, bar: null, S: null };

function ffAvail(m) { const ent = SOL.byTag && SOL.byTag.get(m.launch_tag); return !!(ent && ent.p); }
function ffInfoHtml(m) {
  if (!ffAvail(m)) return '';
  const live = m.status === 'active', pro = typeof jrnProStart === 'function' && !(typeof JRN_CFG !== 'undefined' && JRN_CFG[m.launch_tag]);
  return `<div class="sol-sub">${L('任務時間軸快轉', 'Mission time-lapse')}</div>`
    + (pro ? `<button class="sol-cta" id="ffPlay1">${ic('play')}${L(live ? '發射 → 現在:含發射序幕' : '發射 → 任務結束:含發射序幕', live ? 'Launch → now (with launch scene)' : 'Launch → end (with launch scene)')}</button>` : '')
    + `<button class="sol-cta${pro ? ' sec' : ''}" id="ffPlay2">${ic('play')}${L(live ? '直接快轉到現在' : '直接快轉到任務結束', live ? 'Fast-forward to now' : 'Fast-forward to the end')}</button>`
    + `<div class="sol-src">${L('時間軸跟著真實星曆走,距離、光時、速度是即時算出的數值;快轉節奏與發射序幕為示意(火箭外形與發射場是依國家與年代挑選的代表畫面)。', 'The timeline follows the real ephemeris and distance, light time and speed are computed live; the pacing and the launch scene are schematic (rocket and site are representative picks by country and era).')}</div>`;
}
function ffBind(ex, s) {
  const a = ex.querySelector('#ffPlay1'), b = ex.querySelector('#ffPlay2');
  if (a) a.onclick = () => ffStart(s.k, true);
  if (b) b.onclick = () => ffStart(s.k, false);
}

const FF_AU = (a, b) => Math.hypot(a[0] - b.x, a[1] - b.y, a[2] - b.z);
const ffEase = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
function ffInv(f) { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ffEase(m) < f) lo = m; else hi = m; } return (lo + hi) / 2; }
function ffEndMs(m, p) {
  const pEnd = (p.j0 + p.dt * (p.n - 1) - 2440587.5) * 864e5;
  if (m.status === 'active') return Math.min(Date.now(), pEnd);
  const ed = String(m.end_date || ''); let e = NaN;
  if (/^\d{4}-\d{2}-\d{2}/.test(ed)) e = Date.parse(ed.slice(0, 10) + 'T12:00:00Z');
  else if (/^\d{4}-\d{2}$/.test(ed)) { const y = +ed.slice(0, 4), mo = +ed.slice(5, 7); e = Date.UTC(y, mo, 0, 12); }
  else if (/^\d{4}$/.test(ed)) e = Date.UTC(+ed, 11, 31, 12);
  return isFinite(e) && e < pEnd && e > Date.parse(m.launch + 'T00:00:00Z') + 864e5 ? e : pEnd;
}

function ffClearFx() {
  if (typeof solCinemaClear === 'function') solCinemaClear();
  if (typeof evHideLocalStage === 'function') evHideLocalStage();
  if (typeof COM !== 'undefined') COM.evTarget = null;
  if (typeof EV !== 'undefined') {
    if (EV.plume) EV.plume.visible = false;
    if (EV.burst) EV.burst.visible = false;
    if (EV.corona) EV.corona.visible = false;
    if (EV.tpsGlow) EV.tpsGlow.visible = false;
  }
}

function ffStart(tag, withPro) {
  const ent = SOL.byTag.get(tag); if (!ent || !ent.p || !SOL.ready) return;
  if (FF.on) ffStop(true);
  const go = () => { Promise.resolve(typeof evLoad === 'function' ? evLoad() : 0).then(() => ffRun(tag)); };
  if (withPro && typeof jrnProStart === 'function') { if (typeof evStop === 'function') evStop(false); if (typeof LND !== 'undefined' && LND.on) lndStop(true); jrnProStart(ent.m, go); }
  else go();
}
function ffRun(tag) {
  const ent = SOL.byTag.get(tag), p = ent.p, m = ent.m;
  if (typeof evStop === 'function') evStop(false);
  if (typeof LND !== 'undefined' && LND.on) lndStop(true);
  if (typeof JRN !== 'undefined' && JRN.on) jrnStop(true);
  if (typeof S5 !== 'undefined' && S5.hist) solHistStop(false);
  if (typeof S5 !== 'undefined' && S5.tool) solTool(null);
  if (typeof FREE !== 'undefined' && FREE.on && typeof solFreeToggle === 'function') solFreeToggle(false);
  ffClearFx();
  const prevMode = SOL.mode; if (SOL.mode !== 'real') solSetMode('real');
  if (typeof evDense === 'function') evDense(ent);
  if (typeof solEnsureModel === 'function') solEnsureModel(tag);
  const pStart = (p.j0 - 2440587.5) * 864e5, launch = Date.parse(m.launch + 'T00:00:00Z'), t0 = Math.max(pStart + 3600e3, isFinite(launch) ? launch : 0);
  const hasLndNext = !!(SOL.theatre && SOL.theatre.tag === tag && SOL.theatre.q[0] === 'lnd');
  const rawEvs = (typeof evList === 'function' ? evList(tag) : []).map((e) => ({ e, ms: evMs(e) })).sort((a, b) => a.ms - b.ms);
  const lndEv = rawEvs.find((x) => x.e.type === 'landing' && x.ms >= t0);
  let t1 = (hasLndNext && lndEv) ? Math.min(ffEndMs(m, p), lndEv.ms) : ffEndMs(m, p);
  if (hasLndNext && p.land && p.land.from) {
    const lm = Date.parse(p.land.from);
    if (isFinite(lm)) t1 = Math.min(t1, lm - 1800e3);
  }
  const live = !hasLndNext && m.status === 'active' && Math.abs(t1 - Date.now()) < 86400e3 * 2, spanD = Math.max(1, (t1 - t0) / 864e5);
  const evs = rawEvs.filter((x) => x.ms >= t0 && x.ms <= t1 + 1000 && x.e.type !== 'launch' && x.e.type !== 'end' && (!hasLndNext || x.e.type !== 'landing'));
  const bar = ffBar(); bar.classList.remove('hidden'); SOL.el.classList.add('ev-on');
  bar.querySelector('#ffTitle').textContent = L(m.name_zh || m.name, m.name);
  bar.querySelector('#ffProg').querySelectorAll('u').forEach((u) => u.remove());
  evs.forEach((x) => { const u = document.createElement('u'); u.style.left = (t1 > t0 ? ((x.ms - t0) / (t1 - t0)) * 100 : 100) + '%'; u.className = 'ev-' + x.e.type; u.onclick = () => ffSeek((x.ms - t0) / Math.max(1, t1 - t0)); bar.querySelector('#ffProg').appendChild(u); });
  bar.querySelector('#ffPause').textContent = '⏸'; bar.querySelector('#ffNow').innerHTML = `<b>${esc(new Date(t0).toISOString().slice(0, 10))}</b> ${esc(L('入軌出發 · 開始離開地球進入行星際巡航', 'Orbit departure — leaving Earth on interplanetary cruise'))}`;
  const dur = hasLndNext ? Math.min(26, Math.max(14, 10 + 5 * Math.log10(spanD + 1))) : Math.min(44, Math.max(20, 14 + 6 * Math.log10(spanD + 1) * 1.5));
  SOL.t = t0;
  const earth0 = solPos('Earth', new Date(t0)), cruiseTgt = solMap(earth0);
  FF.S = { tag, p, m, t0, t1, live, evs, ei: 0, tau: 0, dur, paused: false, userUntil: 0, hudAt: 0, prevMode, finished: false, beat: null, preLndHold: 0, hasLndNext, lndBody: (lndEv && lndEv.e.body) || null, d: 0, cruiseTgt };
  FF.on = true; SOL.sel = { t: 'p', k: tag };
  const earthDef = SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].def : null;
  const v = SOL.view; v.fly = null; v.spin = false; v.zGoal = null; v.follow = { t: 'custom', custom: cruiseTgt }; v.dist = Math.max(earthDef ? solBodyR(earthDef) * 5.2 : 4e-4, 4e-4); v.snap = true; v.el = 0.50; v.az = Math.atan2(-cruiseTgt.z, -cruiseTgt.x) + 0.35;
  if (typeof solTheatreSync === 'function') solTheatreSync();
  SOL.playing = false; SOL.speed = 1; solUi(); solRebuildOrbits(); solSync(true);
  ffHooks();
  setStatus(L('▶ 行星際巡航:沿真實星曆從地球飛向目的地(重要事件自動雙主體特寫),⏭ 下一個里程碑,✕ 離開', '▶ Interplanetary cruise — real-ephemeris flight with hero two-shot close-ups; ⏭ next milestone, ✕ exits'), 7000);
}
function ffBar() {
  if (FF.bar) return FF.bar;
  const d = document.createElement('div'); d.id = 'ffBar'; d.className = 'ev-bar hidden';
  d.innerHTML = `<div class="ev-top"><b id="ffTitle"></b><span class="ev-ctl"><button id="ffRe" title="${esc(L('從頭重播', 'Restart'))}">⟲</button><button id="ffPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">⏸</button><button id="ffNext" title="${esc(L('跳到下一個里程碑', 'Next milestone'))}">⏭</button><button id="ffX" title="${esc(L('離開', 'Exit'))}">✕</button></span></div>
    <div class="ev-now" id="ffNow"></div><div class="ev-hud" id="ffHud"></div><div class="ev-prog" id="ffProg"><i id="ffFill"></i></div>`;
  SOL.el.appendChild(d); FF.bar = d;
  d.querySelector('#ffX').onclick = () => { if (typeof solTheatreCancel === 'function') solTheatreCancel(); ffStop(false); };
  d.querySelector('#ffPause').onclick = () => { const S = FF.S; if (!S || S.finished) return; S.paused = !S.paused; d.querySelector('#ffPause').textContent = S.paused ? '▶' : '⏸'; };
  d.querySelector('#ffNext').onclick = () => {
    const S = FF.S; if (!S) return;
    if (S.beat) {
      S.beat = null;
      ffClearFx();
      const v = SOL.view;
      v.follow = { t: 'custom', custom: S.cruiseTgt };
      v.dist = Math.max(0.8 * SOL_UNIT, v.dist);
      v.snap = true;
    }
    if (S.ei < S.evs.length) {
      const targetTau = ffInv(Math.min(1, Math.max(0, (S.evs[S.ei].ms - S.t0) / Math.max(1, S.t1 - S.t0))));
      S.tau = Math.max(S.tau, targetTau - 0.002);
      S.paused = false; FF.bar.querySelector('#ffPause').textContent = '⏸';
    } else ffSeek(1);
  };
  d.querySelector('#ffRe').onclick = () => { const S = FF.S; if (S) ffStart(S.tag, false); };
  return d;
}
function ffSeek(frac) {
  const S = FF.S; if (!S) return;
  S.beat = null; ffClearFx();
  SOL.view.follow = { t: 'custom', custom: S.cruiseTgt };
  S.tau = ffInv(Math.min(1, Math.max(0, frac))); S.finished = false; S.paused = false; FF.bar.querySelector('#ffPause').textContent = '⏸';
  S.ei = S.evs.findIndex((x) => x.ms > S.t0 + (S.t1 - S.t0) * Math.min(1, Math.max(0, frac)) - 1); if (S.ei < 0) S.ei = S.evs.length;
}
function ffStop(keep) {
  if (!FF.on) return; const S = FF.S; FF.on = false; if (FF.bar) FF.bar.classList.add('hidden'); SOL.el.classList.remove('ev-on');
  ffClearFx();
  if (!keep && SOL.view.follow && SOL.view.follow.t === 'custom') SOL.view.follow = SOL.sel ? { t: 'p', k: S.tag } : null;
  if (!S.live || !S.finished) SOL.playing = false; else { SOL.speed = 1; SOL.playing = true; }
  if (typeof solTheatreSync === 'function') solTheatreSync();
  if (!keep) { if (S.prevMode && S.prevMode !== SOL.mode) solSetMode(S.prevMode); solUi(); if (SOL.sel) solInfoRender(); }
}
let _ffh = false;
function ffHooks() {
  if (_ffh) return; _ffh = true;
  const f = () => { if (FF.on && FF.S && !FF.S.beat) FF.S.userUntil = performance.now() + 5000; };
  for (const k of ['wheel', 'pointerdown']) SOL.el.addEventListener(k, (e) => { if (e.target === SOL.r.domElement) f(); }, { capture: true, passive: true });
  document.addEventListener('keydown', (e) => { if (FF.on && e.key === 'Escape') { if (typeof solTheatreCancel === 'function') solTheatreCancel(); ffStop(false); } }, true);
}

/* ---------- 數值格式 ---------- */
function ffKm(km) { return km < 1e6 ? fmt(Math.round(km)) + ' km' : km < 1e9 ? (km / 1e6).toFixed(km < 1e7 ? 2 : 1) + ' ' + L('百萬公里', 'M km') : (km / 1e9).toFixed(2) + ' ' + L('十億公里', 'B km'); }
function ffDur(s) {
  if (s < 90) return s.toFixed(1) + ' ' + L('秒', 's');
  if (s < 5400) return (s / 60).toFixed(1) + ' ' + L('分鐘', 'min');
  const h = Math.floor(s / 3600), mi = Math.round((s % 3600) / 60); return h + ' ' + L('小時', 'h') + ' ' + mi + ' ' + L('分', 'min');
}
function ffEl(days) {
  if (days < 60) return Math.floor(days) + ' ' + L('天', 'd');
  const y = Math.floor(days / 365.25), d = Math.floor(days - y * 365.25); return y > 0 ? y + ' ' + L('年', 'y') + ' ' + d + ' ' + L('天', 'd') : Math.floor(days) + ' ' + L('天', 'd');
}
function ffState(S) {
  const jd = solJD(SOL.t), a = solProbeAt(S.p, jd, [0, 0, 0]); if (!a) return null;
  const e = solPos('Earth', new Date(SOL.t)), dE = FF_AU(a, e), dS = Math.hypot(a[0], a[1], a[2]), b = solProbeAt(S.p, jd + 1 / 24, [0, 0, 0]);
  const vS = b ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * AU_KM / 3600 : null;
  return { a, e, dE, dS, vS, km: dE * AU_KM };
}
function ffHud(S, st) {
  const el = (SOL.t - S.t0) / 864e5;
  let txt = new Date(SOL.t).toISOString().slice(0, 10) + ' · ' + L('發射後 ', 'T+') + ffEl(el);
  if (st) txt += ' · ' + L('離地球 ', 'Earth ') + ffKm(st.km) + ' (' + st.dE.toFixed(st.dE < 1 ? 3 : 2) + ' AU) · ' + L('離太陽 ', 'Sun ') + st.dS.toFixed(2) + ' AU · ' + L('光時 ', 'light ') + ffDur(st.km / C_KMS) + (st.vS != null ? ' · ' + L('速度(相對太陽) ', 'speed (vs Sun) ') + st.vS.toFixed(st.vS < 10 ? 2 : 1) + ' km/s' : '');
  FF.bar.querySelector('#ffHud').textContent = txt;
}

/* ---------- 目標參考與電影特寫規格 ---------- */
function ffBodyRef(name) {
  if (!name) return null;
  if (name === 'Sun') return { follow: { t: 'b', k: 'Sun' }, r: solBodyR(SOL_SUN), pos: new THREE.Vector3(), bodyKey: 'Sun' };
  if (name === 'Moon') return { follow: { t: 'b', k: 'Moon' }, r: solBodyR(SOL_MOON), pos: SOL.moon ? SOL.moon.pos : null, bodyKey: 'Moon' };
  const pl = SOL.bodies && SOL.bodies.find((b) => b.def[2] === name);
  if (pl) return { follow: { t: 'b', k: name }, r: solBodyR(pl.def), pos: pl.pos, bodyKey: name };
  if (typeof evCom === 'function') {
    const cc = evCom(name);
    if (cc) {
      const ar = typeof astShapeR === 'function' ? astShapeR(cc.id) : 0;
      return { follow: { t: 'c', k: cc.id }, r: ar || 2e-6, pos: cc.pos, comId: cc.id };
    }
  }
  return null;
}
function ffRefineEventMs(S, x) {
  if (!x.e.d || x.e.type === 'special' || !x.e.body) return x.ms;
  const pl = SOL.bodies && SOL.bodies.find((b) => b.def[2] === x.e.body);
  if (!pl && x.e.body !== 'Moon') return x.ms;
  let bestMs = x.ms, bestD = Infinity;
  const tmp = [0, 0, 0];
  for (let h = -12; h <= 12; h += 0.5) {
    const ms = Math.min(S.t1, Math.max(S.t0, x.ms + h * 3600e3));
    const a = solProbeAt(S.p, solJD(ms), tmp); if (!a) continue;
    let bx = 0, by = 0, bz = 0;
    if (x.e.body === 'Moon') { const mv = solEcl(Astronomy.GeoMoon(new Date(ms))), ep = solPos('Earth', new Date(ms)); bx = ep.x + mv.x; by = ep.y + mv.y; bz = ep.z + mv.z; }
    else { const bp = solPos(x.e.body, new Date(ms)); bx = bp.x; by = bp.y; bz = bp.z; }
    const d = Math.hypot(a[0] - bx, a[1] - by, a[2] - bz);
    if (d < bestD) { bestD = d; bestMs = ms; }
  }
  return bestMs;
}
function ffEventShotSpec(S, x) {
  const e = x.e, b = e.body || '';
  if (S.tag === '1977-084' && e.type === 'special' && b === 'Earth') {
    return { mode: 'lookback', targetPos: new THREE.Vector3(0, 0, 0), rb: solBodyR(SOL_SUN), fov: 26, showOrbits: true, highlightBodies: ['Sun', 'Earth', 'Jupiter', 'Saturn'], earthTag: true, dur: 5.4 };
  }
  if (b === 'interstellar') {
    return { mode: 'lookback', targetPos: new THREE.Vector3(0, 0, 0), rb: solBodyR(SOL_SUN), fov: 32, showOrbits: true, highlightBodies: ['Sun', 'Earth', 'Jupiter', 'Saturn', 'Neptune'], dur: 4.8 };
  }
  if (String(b).includes('L2')) {
    const eDef = SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].def : null;
    return { mode: 'twoshot', bodyName: 'Earth', rb: eDef ? solBodyR(eDef) : 4e-5, fov: 40, dur: 4.4 };
  }
  if (S.tag === '2020-052' && e.type === 'special' && b === 'Mars') {
    const mDef = SOL.bodies && SOL.bodies[3] ? SOL.bodies[3].def : null;
    return { mode: 'planet', bodyName: 'Mars', rb: mDef ? solBodyR(mDef) : 2e-5, fov: 44, dur: 4.0 };
  }
  if (S.tag === '2018-065' && b === 'Sun') {
    return { mode: 'parker', bodyName: 'Sun', rb: solBodyR(SOL_SUN), fov: 46, dur: 4.8 };
  }
  if (typeof evIsSmallBody === 'function' && evIsSmallBody(b)) {
    const refS = ffBodyRef(b);
    return {
      mode: 'twoshot', bodyName: b, rb: (refS && refS.r) || 2e-6, comId: refS ? refS.comId : null,
      smallBody: true, evObj: e, fov: 44, dur: 4.8,
      burst: (e.type === 'impact' || e.type === 'sample') ? e.type : null,
    };
  }
  const ref = ffBodyRef(b);
  if (ref && ref.pos) {
    return {
      mode: 'twoshot', bodyName: b, rb: ref.r, comId: ref.comId || null, dur: 4.8,
      plume: (e.type === 'orbit' || e.type === 'arrival'),
      burst: (e.type === 'impact' || e.type === 'sample') ? e.type : null,
    };
  }
  if (e.type === 'flyby' || e.type === 'special' || e.type === 'orbit' || e.type === 'sample' || e.type === 'impact') {
    return { mode: 'lookback', targetPos: new THREE.Vector3(0, 0, 0), rb: solBodyR(SOL_SUN), fov: 36, showOrbits: false, dur: 4.2 };
  }
  return null;
}

function ffCruiseDesired(S, st) {
  const earth = SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].pos : new THREE.Vector3();
  const lndRef = (S.hasLndNext && S.lndBody) ? ffBodyRef(S.lndBody) : null;
  const nearLnd = !!(lndRef && lndRef.pos && (S.tau > 0.80 || (S.t1 - SOL.t) < 14 * 864e5));
  if (nearLnd) {
    const wLnd = ffEase(Math.min(1, Math.max(0, (S.tau - 0.80) / 0.14)));
    const wSun = ffEase(((st ? st.dE : 1) - 0.008) / 0.045);
    const base = earth.clone().lerp(new THREE.Vector3(0, 0, 0), wSun);
    const tgt = base.lerp(lndRef.pos, wLnd);
    const sunAz = Math.atan2(-lndRef.pos.z, -lndRef.pos.x) + 0.25;
    const baseD = Math.max(1.1 * SOL_UNIT, Math.max(st ? st.dS : 1.0, 1.0) * 2.35 * SOL_UNIT);
    const endD = Math.max(lndRef.r * 3.1, 2e-5);
    const dist = Math.exp(Math.log(baseD) + (Math.log(endD) - Math.log(baseD)) * wLnd);
    return { tgt, dist, azWant: sunAz, elWant: 0.28, nearLnd: true, wLnd };
  }
  const dE = st ? st.dE : 0, dS = st ? st.dS : 1;
  const wSun = ffEase((dE - 0.008) / 0.045);
  const tgt = earth.clone().lerp(new THREE.Vector3(0, 0, 0), wSun);
  const earthD = Math.max(dE * 2.5 * SOL_UNIT, 4e-4);
  const sunD = Math.max(1.1 * SOL_UNIT, Math.max(dS, 1.0) * 2.35 * SOL_UNIT);
  const dist = Math.exp(Math.log(earthD) + (Math.log(sunD) - Math.log(earthD)) * wSun);
  return { tgt, dist, azWant: null, elWant: 0.52, nearLnd: false, wLnd: 0 };
}

function ffBeatShot(S, bt) {
  const sp = bt.spec, pp = S.p.pos.clone();
  if (sp.mode === 'planet') {
    if (typeof evHideLocalStage === 'function') evHideLocalStage();
    const ref = ffBodyRef(sp.bodyName), tp = (ref && ref.pos) ? ref.pos.clone() : new THREE.Vector3();
    const sunAz = Math.atan2(-tp.z, -tp.x) + 0.3, D = Math.max(sp.rb * 3.0, 2e-5);
    const camPos = tp.clone().add(new THREE.Vector3(D * Math.cos(0.32) * Math.cos(sunAz), D * Math.sin(0.32), D * Math.cos(0.32) * Math.sin(sunAz)));
    return { camPos, lookAt: tp.clone(), fov: 44, anchor: tp.clone(), dist: D };
  }
  const inst = SOLM.inst[S.tag];
  const rm = (inst && inst.userData && inst.userData.radius) || 6e-11;
  const driftT = bt.phase === 'hold' ? bt.t : bt.phase === 'out' ? bt.holdDur : 0;
  if (sp.smallBody && typeof evNeedLocalBody === 'function' && evNeedLocalBody(S.tag, sp.evObj, pp)) {
    if (typeof COM !== 'undefined') COM.evTarget = null;
    const pPhase = bt.phase === 'hold' ? Math.min(1, bt.t / Math.max(0.1, bt.holdDur)) : bt.phase === 'out' ? 1 : 0.12;
    const stg = evUpdateLocalStage(S.tag, pp, sp.bodyName, sp.evObj.type, pPhase, rm);
    return solCinemaCompute(pp, stg.lPos, stg.R, rm, { mode: 'smallbody', fov: sp.fov || 44, driftT, showOrbits: false });
  }
  if (typeof evHideLocalStage === 'function') evHideLocalStage();
  const ref = sp.bodyName ? ffBodyRef(sp.bodyName) : null;
  const tp = (ref && ref.pos) ? ref.pos.clone() : (sp.targetPos ? sp.targetPos.clone() : new THREE.Vector3());
  return solCinemaCompute(pp, tp, sp.rb || 0, rm, { mode: sp.mode, fov: sp.fov, driftT, showOrbits: !!sp.showOrbits });
}

function ffBlendToShot(fromPos, fromLook, fromDist, fromFov, toShot, anchorTarget, u, outMode) {
  const eMove = ffEase(u);
  const eAnchor = outMode ? ffEase(Math.max(0, (u - 0.32) / 0.68)) : ffEase(Math.min(1, u / 0.52));
  const eLook = outMode ? ffEase(Math.max(0, (u - 0.15) / 0.85)) : ffEase(Math.min(1, u / 0.56));
  const A = fromLook.clone().lerp(anchorTarget, eAnchor);
  const d0 = Math.max(fromDist, 1e-12), d1 = Math.max(toShot.dist, 1e-12);
  const dCur = Math.exp(Math.log(d0) + (Math.log(d1) - Math.log(d0)) * eMove);
  const dir0 = fromPos.clone().sub(fromLook).normalize();
  const dir1 = toShot.camPos.clone().sub(anchorTarget).normalize();
  const dir = dir0.lerp(dir1, ffEase(u)).normalize();
  const camPos = A.clone().addScaledVector(dir, dCur);
  const lookAt = (outMode ? toShot.lookAt.clone().lerp(anchorTarget, eLook) : fromLook.clone().lerp(toShot.lookAt, eLook));
  const fov = fromFov + (toShot.fov - fromFov) * eMove;
  return { camPos, lookAt, fov, anchor: A, dist: dCur };
}

/* ---------- 每幀 ---------- */
function ffFrame(dt) {
  const S = FF.S; if (!S || !FF.on) return; dt = Math.min(dt, 0.1);
  if (S.finished) {
    if (S.hasLndNext) {
      if (!S.paused) {
        S.preLndHold -= dt;
        const ref = ffBodyRef(S.lndBody);
        if (ref && ref.pos && performance.now() > S.userUntil) {
          S.cruiseTgt.lerp(ref.pos, 1 - Math.exp(-dt * 4));
          const v = SOL.view, sunAz = Math.atan2(-ref.pos.z, -ref.pos.x);
          let da = sunAz - v.az; da = Math.atan2(Math.sin(da), Math.cos(da));
          v.az += da * Math.min(1, dt * 3.0);
          v.el += (0.28 - v.el) * Math.min(1, dt * 3.0);
          const want = Math.max(ref.r * 3.0, 2e-5);
          v.dist = Math.exp(Math.log(v.dist) + (Math.log(want) - Math.log(v.dist)) * (1 - Math.exp(-dt * 3.2)));
        }
        if (S.preLndHold <= 0) { const tg = S.tag; ffStop(true); if (typeof solTheatreAdvance === 'function') solTheatreAdvance(tg); }
      }
      return;
    }
    if (S.live) { SOL.playing = true; SOL.speed = 1; }
    if (S.finaleShot && S.p && S.p.on) {
      S.d += dt;
      if (S.finaleT < 1) S.finaleT = Math.min(1, S.finaleT + dt / 1.2);
      const spec = S.finaleShot.spec;
      const toShot = ffBeatShot(S, { phase: 'hold', t: S.d, spec });
      const u = ffEase(S.finaleT);
      const cur = u < 1
        ? ffBlendToShot(S.finaleShot.fromPos, S.finaleShot.fromLook, S.finaleShot.fromDist, S.finaleShot.fromFov, toShot, toShot.anchor, u, false)
        : toShot;
      if (u > 0.35 || S.finaleT >= 1) {
        SOL.cinema = { on: true, tag: S.tag, camPos: cur.camPos, lookAt: cur.lookAt, fov: cur.fov, anchor: cur.anchor, showOrbits: !!spec.showOrbits, highlightBodies: spec.highlightBodies || null, hideProbeLabel: true };
      }
    } else S.d += dt;
    const now = performance.now(); if (now - S.hudAt > 500) { S.hudAt = now; const st = ffState(S); ffHud(S, st); if (st) ffFinale(S, st); }
    return;
  }

  // 三階段電影事件特寫:平滑推近(in) → 穩定雙主體／故事同框(hold) → 平滑拉遠(out)
  if (S.beat) {
    const bt = S.beat;
    if (!S.paused) bt.t += dt;
    if (typeof COM !== 'undefined') COM.evTarget = bt.spec.comId || null;
    if (typeof solEnsureModel === 'function') solEnsureModel(S.tag);
    const toShot = ffBeatShot(S, bt);

    if (bt.phase === 'in') {
      const u = Math.min(1, bt.t / bt.inDur);
      const cur = ffBlendToShot(bt.fromPos, bt.fromLook, bt.fromDist, bt.fromFov, toShot, toShot.anchor, u, false);
      if (u > 0.35) {
        SOL.cinema = { on: true, tag: S.tag, camPos: cur.camPos, lookAt: cur.lookAt, fov: cur.fov, anchor: cur.anchor, showOrbits: !!bt.spec.showOrbits, highlightBodies: bt.spec.highlightBodies || null, earthTag: !!bt.spec.earthTag, hideProbeLabel: true };
      } else {
        SOL.cinema = null;
        SOL.cam.position.copy(cur.camPos); SOL.view.target.copy(cur.anchor); SOL.view.dist = cur.dist;
        SOL.cam.fov = cur.fov; SOL.cam.updateProjectionMatrix(); SOL.cam.lookAt(cur.lookAt);
      }
      if (u >= 1) { bt.phase = 'hold'; bt.t = 0; }
      return;
    }

    if (bt.phase === 'hold') {
      SOL.cinema = { on: true, tag: S.tag, camPos: toShot.camPos, lookAt: toShot.lookAt, fov: toShot.fov, anchor: toShot.anchor, showOrbits: !!bt.spec.showOrbits, highlightBodies: bt.spec.highlightBodies || null, earthTag: !!bt.spec.earthTag, hideProbeLabel: true };
      if (bt.spec.plume && typeof evPlume === 'function') evPlume({ tag: S.tag, p: S.p, hold: Math.max(0.4, bt.holdDur - bt.t) }, true);
      if (bt.spec.burst && typeof evBurst === 'function') evBurst({ p: S.p, hold: Math.max(0, 4.8 * (1 - bt.t / bt.holdDur)) }, bt.spec.burst);
      if (S.tag === '2018-065' && typeof evCorona === 'function') evCorona({ tag: S.tag, p: S.p });
      if (bt.t >= bt.holdDur) {
        const stNow = ffState(S), cr = ffCruiseDesired(S, stNow);
        const dirC = SOL.view.target ? new THREE.Vector3(Math.cos(SOL.view.el) * Math.cos(SOL.view.az), Math.sin(SOL.view.el), Math.cos(SOL.view.el) * Math.sin(SOL.view.az)) : new THREE.Vector3(0.5, 0.5, 0.5).normalize();
        bt.phase = 'out'; bt.t = 0;
        bt.outGoal = { lookAt: cr.tgt.clone(), anchor: cr.tgt.clone(), dist: cr.dist, fov: 45, camPos: cr.tgt.clone().addScaledVector(dirC, cr.dist) };
      }
      return;
    }

    if (bt.phase === 'out') {
      if (typeof EV !== 'undefined') { if (EV.plume) EV.plume.visible = false; if (EV.burst) EV.burst.visible = false; if (EV.corona) EV.corona.visible = false; if (EV.tpsGlow) EV.tpsGlow.visible = false; }
      const u = Math.min(1, bt.t / bt.outDur);
      const outG = bt.outGoal;
      const cur = ffBlendToShot(toShot.camPos, toShot.anchor, toShot.dist, toShot.fov, outG, outG.anchor, u, true);
      if (u < 0.55) {
        SOL.cinema = { on: true, tag: S.tag, camPos: cur.camPos, lookAt: cur.lookAt, fov: cur.fov, anchor: cur.anchor, showOrbits: !!bt.spec.showOrbits, highlightBodies: bt.spec.highlightBodies || null, earthTag: !!bt.spec.earthTag, hideProbeLabel: true };
      } else {
        SOL.cinema = null;
        if (typeof COM !== 'undefined') COM.evTarget = null;
        S.cruiseTgt.copy(cur.anchor);
        SOL.view.follow = { t: 'custom', custom: S.cruiseTgt };
        const diff = cur.camPos.clone().sub(cur.anchor), d = Math.max(1e-12, diff.length());
        SOL.view.dist = d; SOL.view.el = Math.asin(Math.max(-1, Math.min(1, diff.y / d))); SOL.view.az = Math.atan2(diff.z, diff.x);
        SOL.view.target.copy(cur.anchor);
        SOL.cam.fov = cur.fov; SOL.cam.updateProjectionMatrix();
      }
      if (u >= 1) {
        ffClearFx();
        S.cruiseTgt.copy(outG.anchor);
        SOL.view.follow = { t: 'custom', custom: S.cruiseTgt };
        SOL.view.dist = outG.dist;
        S.beat = null;
      }
      return;
    }
  }

  if (!S.paused) S.tau = Math.min(1, S.tau + dt / S.dur);
  const f = ffEase(S.tau); SOL.t = S.t0 + (S.t1 - S.t0) * f; SOL.playing = false;
  if (Math.abs(SOL.t - SOL.orbitsAt) > 86400e3 * 3 && performance.now() - (SOL.rbAt || 0) > 400) { SOL.rbAt = performance.now(); solRebuildOrbits(); }
  const st = ffState(S);

  while (S.ei < S.evs.length && SOL.t >= S.evs[S.ei].ms) {
    const x = S.evs[S.ei++];
    const spec = ffEventShotSpec(S, x);
    const schNote = (spec && spec.smallBody) ? L(' · 畫面的小天體外形與近距位置為示意重現', ' · the close-up small body shape and spacing are schematic') : '';
    FF.bar.querySelector('#ffNow').innerHTML = `<b>${esc(evDate(x.e))}</b> ${esc(L(EV_NAME[x.e.type][0], EV_NAME[x.e.type][1]) + ':', EV_NAME[x.e.type][1] + ': ')}${esc(evText(x.e) + schNote)}`;
    if (spec) {
      const refMs = ffRefineEventMs(S, x);
      SOL.t = refMs; solRebuildOrbits(); solSync(true);
      if (typeof solEnsureModel === 'function') solEnsureModel(S.tag);
      S.beat = {
        phase: 'in', t: 0, inDur: 1.15, holdDur: spec.dur, outDur: 1.05, x, spec,
        fromPos: SOL.cam.position.clone(), fromLook: SOL.view.target.clone(),
        fromDist: Math.max(1e-12, SOL.cam.position.distanceTo(SOL.view.target)), fromFov: SOL.cam.fov || 45,
      };
      break;
    }
  }

  // 連續零跳動巡航攝影機
  const v = SOL.view;
  if (st && !S.beat) {
    const cr = ffCruiseDesired(S, st);
    S.cruiseTgt.copy(cr.tgt);
    v.follow = { t: 'custom', custom: S.cruiseTgt };
    if (performance.now() > S.userUntil) {
      v.dist = Math.exp(Math.log(v.dist) + (Math.log(cr.dist) - Math.log(v.dist)) * (1 - Math.exp(-dt * 1.6)));
      if (cr.azWant != null) {
        let da = cr.azWant - v.az; da = Math.atan2(Math.sin(da), Math.cos(da));
        v.az += da * Math.min(1, dt * 1.8);
      } else v.az += dt * 0.022;
      v.el += (cr.elWant - v.el) * (1 - Math.exp(-dt * 1.8));
    }
    if (cr.nearLnd && S.tau > 0.90) {
      FF.bar.querySelector('#ffNow').innerHTML = `<b>${esc(new Date(SOL.t).toISOString().slice(0, 10))}</b> ${esc(L('即將抵達目標天體大氣層 / 著陸點，準備進入著陸視角…', 'Approaching target body — transitioning to landing sequence…'))}`;
    }
  }
  const now = performance.now(); if (now - S.hudAt > 120) { S.hudAt = now; ffHud(S, st); }
  FF.bar.querySelector('#ffFill').style.width = (S.tau * 100) + '%';
  if (S.tau >= 1 && !S.paused && !S.beat) {
    S.finished = true; SOL.t = S.live ? Date.now() : S.t1; SOL.playing = !!S.live; SOL.speed = 1; solUi(); solRebuildOrbits(); solSync(true);
    FF.bar.querySelector('#ffFill').style.width = '100%'; S.hudAt = 0; S.finale = '';
    if (S.hasLndNext) {
      S.preLndHold = 1.4;
      FF.bar.querySelector('#ffNow').innerHTML = `<b>${esc(new Date(SOL.t).toISOString().slice(0, 10))}</b> ${esc(L('抵達目標天體!切換至著陸過程動畫…', 'Arrived at destination! Switching to landing theatre…'))}`;
    } else {
      const pb = FF.bar.querySelector('#ffPause'); pb.textContent = S.live ? '●' : '▶'; pb.title = S.live ? 'LIVE' : '';
      // 非著陸任務終章:推進至主角探測器與母天體 / 回望太陽系的英雄同框特寫
      if (S.p && S.p.on && typeof solCinemaCompute === 'function') {
        if (typeof solEnsureModel === 'function') solEnsureModel(S.tag);
        const tgts = (S.m.targets || []).map((t) => t.body);
        const isInter = tgts.includes('interstellar');
        const mainPl = tgts.find((b) => ffBodyRef(b));
        const spec = isInter
          ? { mode: 'lookback', targetPos: new THREE.Vector3(0, 0, 0), rb: solBodyR(SOL_SUN), fov: 32, showOrbits: true, highlightBodies: ['Sun', 'Earth', 'Jupiter', 'Saturn', 'Neptune'] }
          : (S.tag === '2018-065')
            ? { mode: 'parker', bodyName: 'Sun', rb: solBodyR(SOL_SUN), fov: 46 }
            : mainPl
              ? { mode: 'twoshot', bodyName: mainPl, rb: ffBodyRef(mainPl).r }
              : { mode: 'lookback', targetPos: new THREE.Vector3(0, 0, 0), rb: solBodyR(SOL_SUN), fov: 34, showOrbits: false };
        S.finaleT = 0;
        S.finaleShot = {
          spec,
          fromPos: SOL.cam.position.clone(),
          fromLook: SOL.view.target.clone(),
          fromDist: Math.max(1e-12, SOL.cam.position.distanceTo(SOL.view.target)),
          fromFov: SOL.cam.fov || 45,
        };
      }
    }
  }
}
function ffFinale(S, st) {
  const m = S.m, name = L(m.name_zh || m.name, m.name), oneWay = st.km / C_KMS, d = new Date(SOL.t).toISOString().slice(0, 10);
  let html;
  if (S.live) {
    html = `<b>● LIVE</b> ${esc(L(`現在,${name}離地球 ${ffKm(st.km)}。無線電訊號以光速傳播,單程要 ${ffDur(oneWay)},來回約 ${ffDur(oneWay * 2)}——你現在看到的位置就是它此刻所在,但地面收到的訊號,是它 ${ffDur(oneWay)} 前發出的。`,
      `Right now ${name} is ${ffKm(st.km)} from Earth. Radio travels at the speed of light: ${ffDur(oneWay)} one way, about ${ffDur(oneWay * 2)} round trip — the position shown is where it is this moment, but the signal reaching the ground left it ${ffDur(oneWay)} ago.`))}<div class="ff-sig" aria-hidden="true"><span>🌍 ${esc(L('地球', 'Earth'))}</span><i class="ff-sig-line"><i class="ff-sig-dot"></i></i><span>🛰 ${esc(name)} · ${esc(ffDur(oneWay))}</span></div>`;
  } else {
    html = `<b>${esc(d)}</b> ${esc(L(`${name} 的軌跡到這裡結束(${m.end_reason || '任務結束'})。最後的位置離地球 ${ffKm(st.km)},訊號單程約 ${ffDur(oneWay)}。`, `${name}'s track ends here (${m.end_reason || 'mission ended'}). Last position: ${ffKm(st.km)} from Earth, ~${ffDur(oneWay)} one-way signal time.`))}`;
  }
  if (S.finale !== html) { S.finale = html; FF.bar.querySelector('#ffNow').innerHTML = html; }
}
