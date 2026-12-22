/* 「從發射到現在」:分段動態變速與行星際電影導演系統(太陽系模式)
 * 流程:真實地球發射序幕(CesiumJS,可選) → DEPART(貼身回望地球與月球縮小遠去)
 *   → 交替 CRUISE(拉遠看太陽系相對位置、軌跡與目標) ↔ ENCOUNTER(絕不死停格,大幅減速連續演出飛掠/入軌/採樣/撞擊/近日點)
 *   → OUTBOUND(拉遠面對整個太陽系遠離) → FINALE(運作中拉近回當下 3D 特寫回望太陽系 + LIVE 光時脈衝條;著陸任務無縫交接 landing.js)。
 * 全部位置與遙測數值皆即時由星曆(solProbeAt)計算;節奏、取景距離與動畫淨化為電影化導覽。 */
'use strict';

const FF = { on: false, bar: null, S: null };

function ffAvail(m) { const ent = SOL.byTag && SOL.byTag.get(m.launch_tag); return !!(ent && ent.p); }
function ffInfoHtml(m) {
  if (!ffAvail(m)) return '';
  const live = m.status === 'active', pro = typeof jrnProStart === 'function' && !(typeof JRN_CFG !== 'undefined' && JRN_CFG[m.launch_tag]);
  return `<div class="sol-sub">${L('任務時間軸快轉', 'Mission time-lapse')}</div>`
    + (pro ? `<button class="sol-cta" id="ffPlay1">${ic('play')}${L(live ? '發射 → 現在:含發射序幕' : '發射 → 任務結束:含發射序幕', live ? 'Launch → now (with launch scene)' : 'Launch → end (with launch scene)')}</button>` : '')
    + `<button class="sol-cta${pro ? ' sec' : ''}" id="ffPlay2">${ic('play')}${L(live ? '直接快轉到現在' : '直接快轉到任務結束', live ? 'Fast-forward to now' : 'Fast-forward to the end')}</button>`
    + `<div class="sol-src">${L('時間軸跟著真實星曆走,距離、光時、速度是即時算出的數值;發射序幕採用真實地球衛星影像與發射場,上升弧線與導演運鏡為示意。', 'The timeline follows the real ephemeris with live distance, light time and speed; launch uses real Earth imagery and pads while ascent arc and camera pacing are illustrative.')}</div>`;
}
function ffBind(ex, s) {
  const a = ex.querySelector('#ffPlay1'), b = ex.querySelector('#ffPlay2');
  if (a) a.onclick = () => ffStart(s.k, true);
  if (b) b.onclick = () => ffStart(s.k, false);
}

const FF_AU = (a, b) => Math.hypot(a[0] - b.x, a[1] - b.y, a[2] - b.z);
const ffEase = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
// 過境段 S 曲線:兩端順滑加速,最近點(u = 0.5)明顯放慢但不靜止
const ffEncFrac = (u) => { const s = 2 * Math.min(1, Math.max(0, u)) - 1; return 0.5 + 0.5 * (0.34 * s + 0.66 * s * s * s); };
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

/* ---------- 任務分類(8 大型態 A～H,對應 64 艘星曆任務) ---------- */
const FF_CLASS_A = new Set(['1972-012', '1973-019', '1977-076', '1977-084', '2006-001']);
const FF_CLASS_B = new Set(['1989-084', '1997-061', '2004-030', '2007-043', '2010-020', '2024-180', '2024-182']);
const FF_CLASS_C = new Set(['1990-090', '2018-065', '2020-010']);
const FF_CLASS_F = new Set(['1998-061', '1999-003', '2003-019', '2005-001', '2014-076', '2016-055', '2021-093', '2021-110', '2023-157']);
const FF_CLASS_H = new Set(['1965-105', '2003-038', '2006-047', '2009-011', '2018-017']);
function ffClassify(tag, m, hasLndNext) {
  if (FF_CLASS_A.has(tag)) return 'A';
  if (FF_CLASS_C.has(tag)) return 'C';
  const tgts = (m.targets || []).map((t) => String(t.body || ''));
  if (tgts.some((b) => /\bL[12]\b/.test(b))) return 'G';
  if (hasLndNext && !FF_CLASS_B.has(tag)) return 'E';
  if (FF_CLASS_F.has(tag)) return 'F';
  if (FF_CLASS_H.has(tag)) return 'H';
  if (FF_CLASS_B.has(tag)) return 'B';
  return 'D';
}

/* ---------- 目標參考與最近點精修 ---------- */
function ffBodyRef(name) {
  if (!name) return null;
  if (name === 'Sun') return { follow: { t: 'b', k: 'Sun' }, r: solBodyR(SOL_SUN), pos: new THREE.Vector3(), bodyKey: 'Sun' };
  if (name === 'Moon') return { follow: { t: 'b', k: 'Moon' }, r: solBodyR(SOL_MOON), pos: SOL.moon ? SOL.moon.pos : null, bodyKey: 'Moon' };
  if (String(name).includes('L2') || String(name).includes('L1')) {
    const eDef = SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].def : null;
    return { follow: { t: 'b', k: 'Earth' }, r: eDef ? solBodyR(eDef) : 4e-5, pos: SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].pos : null, bodyKey: 'Earth' };
  }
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

function ffEncounterMeta(S, x, cls) {
  const e = x.e, b = e.body || '';
  const isOuter = /^(Jupiter|Saturn|Uranus|Neptune|Pluto)$/.test(b);
  const isPbd = S.tag === '1977-084' && e.type === 'special' && b === 'Earth';
  const isParkerSun = S.tag === '2018-065' && b === 'Sun';
  const isSmall = typeof evIsSmallBody === 'function' && evIsSmallBody(b);
  const isL = String(b).includes('L1') || String(b).includes('L2');
  const isMultiRepeat = (S.tag === '2018-065' && b === 'Venus') || (S.tag === '2020-010' && b === 'Venus') || (S.tag === '1997-061' && b === 'Venus') || (S.tag === '2004-030' && b === 'Venus');

  let halfH = isOuter ? 30 : isParkerSun ? 24 : (e.type === 'orbit' || e.type === 'arrival') ? 20 : isSmall ? 12 : isPbd ? 24 : 16;
  let dur = isOuter ? 7.2 : isParkerSun ? 6.6 : isPbd ? 6.8 : (e.type === 'orbit' || e.type === 'arrival') ? 6.2 : isSmall ? 6.2 : isMultiRepeat ? 3.2 : (cls === 'A' ? 7.0 : 5.2);
  if (S.tag === '1977-076') dur = (b === 'Jupiter' || b === 'Saturn') ? 7.5 : 7.0;

  let mode = 'flyby', fov = 0, showOrbits = false, highlightBodies = null, earthTag = false;
  if (isPbd) { mode = 'lookback'; fov = 26; showOrbits = true; highlightBodies = ['Sun', 'Earth', 'Jupiter', 'Saturn']; earthTag = true; }
  else if (isParkerSun) { mode = 'parker'; fov = 46; }
  else if (isSmall) { mode = 'smallbody'; fov = 44; }
  else if (isL) { mode = 'flyby'; fov = 40; }

  return {
    mode, fov, showOrbits, highlightBodies, earthTag,
    smallBody: isSmall,
    plume: (e.type === 'orbit' || e.type === 'arrival'),
    burst: (e.type === 'impact' || e.type === 'sample') ? e.type : null,
    halfMs: halfH * 3600e3,
    dur,
    bodyName: b,
  };
}

/* ---------- 分段動態腳本編譯器 ---------- */
function ffBuildSegments(S) {
  const { tag, m, t0, t1, cls, evs, hasLndNext } = S;
  const segs = [];
  const banners = [];
  const spanD = Math.max(1, (t1 - t0) / 864e5);

  // 1) DEPART: 貼身回望地球與月球遠去
  const depMs = Math.min(t1 - t0, (cls === 'G' ? 2.0 : 2.2) * 864e5);
  const depEnd = t0 + Math.max(3600e3, depMs);
  segs.push({ kind: 'depart', tStart: t0, tEnd: depEnd, dur: tag === '1977-076' ? 5.0 : 4.6, body: 'Earth', camMode: 'depart_earth' });

  // 2) 事件清單: 星際邊界事件轉為 OUTBOUND 期間字幕, 不打斷拉遠鏡頭
  const encRaw = [];
  for (const x of evs) {
    if (x.e.body === 'interstellar') {
      banners.push({ ms: x.ms, x });
      continue;
    }
    const refMs = ffRefineEventMs(S, x);
    if (refMs < depEnd + 1800e3) continue;
    encRaw.push({ x, ms: Math.min(t1, refMs) });
  }
  S.banners = banners.sort((a, b) => a.ms - b.ms);
  S.bannerShown = new Set();

  // 3) 交替 CRUISE ↔ ENCOUNTER
  let cur = depEnd;
  let lastBody = 'Earth';
  const cruiseDur = (gapMs) => {
    const days = Math.max(1, gapMs / 864e5);
    if (tag === '1977-076') return 5.5;
    if (cls === 'G') return Math.min(5.0, Math.max(3.6, 3.0 + Math.log10(days + 1) * 0.9));
    if (cls === 'C' && encRaw.length >= 6) return Math.min(3.4, Math.max(2.0, 1.8 + Math.log10(days + 1) * 0.6));
    if (encRaw.length >= 5) return Math.min(4.6, Math.max(2.8, 2.2 + Math.log10(days + 1) * 0.9));
    return Math.min(6.4, Math.max(4.0, 2.8 + Math.log10(days + 1) * 1.15));
  };

  for (let i = 0; i < encRaw.length; i++) {
    const item = encRaw[i];
    const meta = ffEncounterMeta(S, item.x, cls);
    const eStart = Math.max(cur + 60e3, item.ms - meta.halfMs);
    const eEnd = Math.min(t1, item.ms + meta.halfMs);
    if (eStart > cur + 2 * 3600e3) {
      const gap = eStart - cur;
      const polarPost = (tag === '1990-090' && lastBody === 'Jupiter');
      segs.push({
        kind: 'cruise',
        tStart: cur, tEnd: eStart,
        dur: cruiseDur(gap),
        prevBody: lastBody,
        body: item.x.e.body || '',
        camMode: cls === 'G' ? 'l1l2_local' : polarPost ? 'polar_solar' : 'cruise',
        targetBody: item.x.e.body || '',
      });
    }
    segs.push({
      kind: 'encounter',
      tStart: Math.min(eStart, eEnd),
      tEnd: Math.max(eStart, eEnd),
      ms: item.ms,
      dur: meta.dur,
      body: item.x.e.body || '',
      ev: item.x,
      spec: meta,
      camMode: meta.mode,
    });
    cur = Math.max(cur, eEnd);
    lastBody = item.x.e.body || lastBody;
  }

  // 4) OUTBOUND / 最後巡航段
  const tailMs = t1 - cur;
  if (tailMs > 864e5 * 2 || !encRaw.length) {
    let outMode = 'cruise';
    let outDur = Math.min(6.5, Math.max(4.2, 3.2 + Math.log10(Math.max(1, tailMs / 864e5) + 1) * 1.1));
    if (cls === 'A') { outMode = 'outbound_solar'; outDur = tag === '1977-076' ? 7.5 : 6.6; }
    else if (cls === 'G') { outMode = 'l1l2_local'; outDur = Math.min(6.0, Math.max(4.5, outDur)); }
    else if (tag === '1990-090' && lastBody === 'Jupiter') { outMode = 'polar_solar'; outDur = 6.5; }
    else if (hasLndNext) { outMode = 'approach_lnd'; outDur = Math.min(6.8, Math.max(4.8, outDur)); }
    else if (cls === 'H') { outMode = 'cruise_helio'; outDur = Math.min(7.5, Math.max(5.5, 4.0 + Math.log10(spanD + 1) * 1.2)); }
    else if (tailMs > 30 * 864e5 && cls !== 'B' && cls !== 'D') { outMode = 'cruise'; }
    segs.push({
      kind: 'outbound',
      tStart: cur, tEnd: t1,
      dur: outDur,
      prevBody: lastBody,
      body: hasLndNext ? (S.lndBody || '') : (lastBody || 'Sun'),
      camMode: outMode,
      targetBody: hasLndNext ? (S.lndBody || '') : '',
    });
  } else if (hasLndNext) {
    segs.push({
      kind: 'outbound',
      tStart: cur, tEnd: t1,
      dur: 3.4,
      prevBody: lastBody,
      body: S.lndBody || '',
      camMode: 'approach_lnd',
      targetBody: S.lndBody || '',
    });
  }

  let acc = 0;
  for (const sg of segs) { sg.gStart = acc; acc += sg.dur; sg.gEnd = acc; }
  S.totalDur = Math.max(1, acc);
  return segs;
}

function ffSegAt(S, gt) {
  const segs = S.segs;
  if (!segs || !segs.length) return null;
  if (gt <= 0) return { seg: segs[0], i: 0, u: 0 };
  for (let i = 0; i < segs.length; i++) {
    const sg = segs[i];
    if (gt < sg.gEnd || i === segs.length - 1) {
      return { seg: sg, i, u: Math.min(1, Math.max(0, (gt - sg.gStart) / Math.max(0.01, sg.dur))) };
    }
  }
  const last = segs[segs.length - 1];
  return { seg: last, i: segs.length - 1, u: 1 };
}

/* ---------- 啟停與介面 ---------- */
function ffStart(tag, withPro) {
  const ent = SOL.byTag.get(tag); if (!ent || !ent.p || !SOL.ready) return;
  if (FF.on) ffStop(true);
  const go = () => { Promise.resolve(typeof evLoad === 'function' ? evLoad() : 0).then(() => ffRun(tag)); };
  if (withPro && typeof jrnProStart === 'function') {
    if (typeof evStop === 'function') evStop(false);
    if (typeof LND !== 'undefined' && LND.on) lndStop(true);
    jrnProStart(ent.m, go);
  } else go();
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
  const pStart = (p.j0 - 2440587.5) * 864e5, launch = Date.parse(m.launch + 'T00:00:00Z');
  const t0 = Math.max(pStart + 3600e3, isFinite(launch) ? launch : 0);
  const hasLndNext = !!(SOL.theatre && SOL.theatre.tag === tag && SOL.theatre.q[0] === 'lnd');
  const rawEvs = (typeof evList === 'function' ? evList(tag) : []).map((e) => ({ e, ms: evMs(e) })).sort((a, b) => a.ms - b.ms);
  const lndEv = rawEvs.find((x) => x.e.type === 'landing' && x.ms >= t0);
  let t1 = (hasLndNext && lndEv) ? Math.min(ffEndMs(m, p), lndEv.ms) : ffEndMs(m, p);
  if (hasLndNext && p.land && p.land.from) {
    const lm = Date.parse(p.land.from);
    if (isFinite(lm)) t1 = Math.min(t1, lm - 1800e3);
  }
  const live = !hasLndNext && m.status === 'active' && Math.abs(t1 - Date.now()) < 86400e3 * 2;
  const evs = rawEvs.filter((x) => x.ms >= t0 && x.ms <= t1 + 1000 && x.e.type !== 'launch' && x.e.type !== 'end' && (!hasLndNext || x.e.type !== 'landing'));
  const cls = ffClassify(tag, m, hasLndNext);
  const earth0 = solPos('Earth', new Date(t0)), cruiseTgt = solMap(earth0);
  const S = {
    tag, p, m, cls, t0, t1, live, evs, hasLndNext, lndBody: (lndEv && lndEv.e.body) || null,
    gt: 0, segIdx: -1, paused: false, userUntil: 0, hudAt: 0, prevMode, finished: false,
    preLndHold: 0, d: 0, cruiseTgt, cinSmooth: null, transFrom: null, transKey: '',
    finaleShot: null, finaleT: 0, finale: '', lastCap: '', lastBanner: null,
  };
  S.segs = ffBuildSegments(S);
  FF.S = S; FF.on = true; SOL.sel = { t: 'p', k: tag };

  const bar = ffBar(); bar.classList.remove('hidden'); SOL.el.classList.add('ev-on');
  bar.querySelector('#ffTitle').textContent = L(m.name_zh || m.name, m.name);
  const prog = bar.querySelector('#ffProg');
  prog.querySelectorAll('u').forEach((u) => u.remove());
  S.segs.forEach((sg) => {
    if (sg.kind !== 'encounter') return;
    const u = document.createElement('u');
    u.style.left = ((sg.gStart / S.totalDur) * 100) + '%';
    u.className = 'ev-' + (sg.ev ? sg.ev.e.type : 'special');
    u.title = sg.ev ? evDate(sg.ev.e) : '';
    u.onclick = () => ffSeekTime(sg.gStart);
    prog.appendChild(u);
  });
  icPlay(bar.querySelector('#ffPause'), false);
  bar.querySelector('#ffFill').style.width = '0%';
  bar.querySelector('#ffNow').innerHTML = `<b>${esc(new Date(t0).toISOString().slice(0, 10))}</b> ${esc(L('離開地球 · 正在飛離地球與月球', 'Leaving Earth — pulling away from Earth and the Moon'))}`;

  SOL.t = t0;
  const earthDef = SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].def : null;
  const v = SOL.view; v.fly = null; v.spin = false; v.zGoal = null; v.follow = { t: 'custom', custom: cruiseTgt };
  v.dist = Math.max(earthDef ? solBodyR(earthDef) * 5.2 : 4e-4, 4e-4); v.snap = true; v.el = 0.48; v.az = Math.atan2(-cruiseTgt.z, -cruiseTgt.x) + 0.35;
  if (typeof solTheatreSync === 'function') solTheatreSync();
  SOL.playing = false; SOL.speed = 1; solUi(); solRebuildOrbits(); solSync(true);
  ffHooks();
  setStatus(L('任務動畫:鏡頭會自動切換,可以跳到下一個事件或隨時離開', 'Mission playback: the camera is automatic. Skip ahead or leave any time'), 7000);
}
function ffBar() {
  if (FF.bar) return FF.bar;
  const d = document.createElement('div'); d.id = 'ffBar'; d.className = 'ev-bar hidden';
  d.innerHTML = `<div class="ev-top"><b id="ffTitle"></b><span class="ev-ctl"><button id="ffRe" title="${esc(L('從頭重播', 'Restart'))}">${ic('restart')}</button><button id="ffPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">${ic('pause')}</button><button id="ffNext" title="${esc(L('跳到下一個里程碑', 'Next milestone'))}">${ic('next')}</button><button id="ffX" title="${esc(L('離開', 'Exit'))}">${ic('close')}</button></span></div>
    <div class="ev-now" id="ffNow"></div><div class="ev-hud" id="ffHud"></div><div class="ev-prog" id="ffProg"><i id="ffFill"></i></div>`;
  SOL.el.appendChild(d); FF.bar = d;
  d.querySelector('#ffX').onclick = () => { if (typeof solTheatreCancel === 'function') solTheatreCancel(); ffStop(false); };
  d.querySelector('#ffPause').onclick = () => { const S = FF.S; if (!S || S.finished) return; S.paused = !S.paused; icPlay(d.querySelector('#ffPause'), S.paused); };
  d.querySelector('#ffNext').onclick = () => {
    const S = FF.S; if (!S) return;
    if (S.finished) return;
    const nxt = S.segs.find((sg) => sg.gStart > S.gt + 0.05 && (sg.kind === 'encounter' || sg.kind === 'outbound'));
    if (nxt) ffSeekTime(nxt.gStart);
    else ffSeekTime(S.totalDur);
  };
  d.querySelector('#ffRe').onclick = () => { const S = FF.S; if (S) ffStart(S.tag, false); };
  return d;
}
function ffSeekTime(gt) {
  const S = FF.S; if (!S) return;
  ffClearFx();
  S.gt = Math.min(S.totalDur, Math.max(0, gt));
  S.finished = false; S.paused = false; S.segIdx = -1;
  S.cinSmooth = null; S.transFrom = null; S.transKey = ''; S.finaleShot = null; S.finale = ''; S.lastCap = ''; S.lastBanner = null;
  S.bannerShown.clear();
  if (FF.bar) icPlay(FF.bar.querySelector('#ffPause'), false);
  const cur = ffSegAt(S, S.gt);
  if (cur) {
    SOL.t = cur.seg.tStart + (cur.seg.tEnd - cur.seg.tStart) * cur.u;
    solRebuildOrbits(); solSync(true);
  }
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
  const f = () => { if (FF.on && FF.S) FF.S.userUntil = performance.now() + 5000; };
  for (const k of ['wheel', 'pointerdown']) SOL.el.addEventListener(k, (e) => { if (e.target === SOL.r.domElement) f(); }, { capture: true, passive: true });
  document.addEventListener('keydown', (e) => { if (FF.on && e.key === 'Escape') { if (typeof solTheatreCancel === 'function') solTheatreCancel(); ffStop(false); } }, true);
}

/* ---------- 數值與字幕格式 ---------- */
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
function ffSegCaption(S, sg) {
  const dStr = new Date(SOL.t).toISOString().slice(0, 10);
  if (S.lastBanner && SOL.t >= S.lastBanner.ms && sg.kind === 'outbound') {
    const bx = S.lastBanner.x;
    return `<b>${esc(evDate(bx.e))}</b> ${esc(L(EV_NAME[bx.e.type][0], EV_NAME[bx.e.type][1]) + ': ')}${esc(evText(bx.e))}`;
  }
  if (sg.kind === 'depart') return `<b>${esc(dStr)}</b> ${esc(L('離開地球 · 正在飛離地球與月球', 'Leaving Earth — pulling away from Earth and the Moon'))}`;
  if (sg.kind === 'encounter' && sg.ev) {
    const x = sg.ev, sch = (sg.spec && sg.spec.smallBody) ? L(' · 小天體外形與近距位置為示意重現', ' · schematic small-body close-up') : '';
    return `<b>${esc(evDate(x.e))}</b> ${esc(L(EV_NAME[x.e.type][0], EV_NAME[x.e.type][1]) + ': ')}${esc(evText(x.e) + sch)}`;
  }
  if (sg.kind === 'outbound') {
    if (sg.camMode === 'outbound_solar') return `<b>${esc(dStr)}</b> ${esc(L('離開太陽系 · 正飛越外行星軌道，朝星際空間前進', 'Leaving the Solar System — heading out into interstellar space'))}`;
    if (sg.camMode === 'approach_lnd') return `<b>${esc(dStr)}</b> ${esc(L('接近目標天體 · 準備切換至著陸過程動畫…', 'Approaching target body — transitioning to landing sequence…'))}`;
    if (sg.camMode === 'polar_solar') return `<b>${esc(dStr)}</b> ${esc(L('極地繞日軌道 · 垂直飛越太陽南北極', 'Polar solar orbit — looping over the Sun poles'))}`;
    if (sg.camMode === 'l1l2_local') return `<b>${esc(dStr)}</b> ${esc(L('日地拉格朗日點軌道 · 呈現相對地球與太陽的位置', 'Sun-Earth Lagrange orbit — local view relative to Earth'))}`;
    if (sg.camMode === 'cruise_helio') return `<b>${esc(dStr)}</b> ${esc(L('繞日運行 · 沿地球軌道相對漂移', 'Heliocentric orbit — drifting relative to Earth'))}`;
    return `<b>${esc(dStr)}</b> ${esc(L('深空巡航 · 朝任務終點前進', 'Deep-space cruise toward mission end'))}`;
  }
  if (sg.camMode === 'l1l2_local') return `<b>${esc(dStr)}</b> ${esc(L('地日局部尺度 · 正前往 ' + (evBody(sg.body) || 'L1/L2'), 'Earth-Sun local view — en route to ' + (evBody(sg.body) || 'L1/L2')))}`;
  const prevL = sg.prevBody && sg.prevBody !== 'Earth' ? evBody(sg.prevBody) : '';
  const far = sg.body === 'Earth' && (ffState(S) || {}).dE > 6;                    // 「暗淡藍點」這類回望地球的事件,不是真的飛回地球
  const tgtL = sg.body && !far ? evBody(sg.body) : '';
  if (prevL && tgtL) return `<b>${esc(dStr)}</b> ${esc(L('星際巡航 · 離開' + prevL + '，正前往' + tgtL, 'Cruise — departing ' + prevL + ', heading to ' + tgtL))}`;
  if (tgtL) return `<b>${esc(dStr)}</b> ${esc(L('星際巡航 · 沿真實軌道前往' + tgtL, 'Cruise — heading to ' + tgtL + ' along real trajectory'))}`;
  return `<b>${esc(dStr)}</b> ${esc(L('星際巡航 · 在太陽系中的相對位置與軌跡', 'Cruise — Solar System position and trajectory'))}`;
}

/* ---------- 平滑混合與鏡頭輔助 ---------- */
function ffBlendToShot(fromPos, fromLook, fromDist, fromFov, toShot, anchorTarget, u, outMode) {
  const eMove = ffEase(u);
  const eAnchor = outMode ? ffEase(Math.max(0, (u - 0.30) / 0.70)) : ffEase(Math.min(1, u / 0.55));
  const eLook = outMode ? ffEase(Math.max(0, (u - 0.14) / 0.86)) : ffEase(Math.min(1, u / 0.58));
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
function ffSmoothShot(S, shot, dt, rate) {
  if (!S.cinSmooth) {
    S.cinSmooth = { camPos: shot.camPos.clone(), lookAt: shot.lookAt.clone(), anchor: shot.anchor.clone(), fov: shot.fov, dist: shot.dist };
    return shot;
  }
  const k = 1 - Math.exp(-dt * (rate || 5.2));
  // 錨點鎖住移動主角(0 滯後), 只對相對方向與距離做阻尼
  const off0 = S.cinSmooth.camPos.clone().sub(S.cinSmooth.anchor);
  const off1 = shot.camPos.clone().sub(shot.anchor);
  const look0 = S.cinSmooth.lookAt.clone().sub(S.cinSmooth.anchor);
  const look1 = shot.lookAt.clone().sub(shot.anchor);
  off0.lerp(off1, k);
  look0.lerp(look1, k);
  S.cinSmooth.anchor.copy(shot.anchor);
  S.cinSmooth.camPos.copy(shot.anchor).add(off0);
  S.cinSmooth.lookAt.copy(shot.anchor).add(look0);
  S.cinSmooth.fov += (shot.fov - S.cinSmooth.fov) * k;
  S.cinSmooth.dist = S.cinSmooth.camPos.distanceTo(S.cinSmooth.anchor);
  return { camPos: S.cinSmooth.camPos.clone(), lookAt: S.cinSmooth.lookAt.clone(), anchor: S.cinSmooth.anchor.clone(), fov: S.cinSmooth.fov, dist: S.cinSmooth.dist };
}

function ffCruiseGoal(S, sg, st) {
  const earth = SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].pos : new THREE.Vector3();
  const pp = S.p && S.p.on ? S.p.pos : earth;
  if (sg.camMode === 'l1l2_local') {
    const tgt = earth.clone().lerp(pp, 0.35);
    const dEP = Math.max(earth.distanceTo(pp), 0.008 * SOL_UNIT);
    const dist = Math.min(0.055 * SOL_UNIT, Math.max(0.026 * SOL_UNIT, dEP * 3.4));
    return { tgt, dist, azWant: Math.atan2(-earth.z, -earth.x) + 1.15, elWant: 0.44 };
  }
  if (sg.camMode === 'outbound_solar') {
    const rP = Math.max(pp.length(), 1.5 * SOL_UNIT);
    const tgt = new THREE.Vector3().lerp(pp, 0.18);
    // 站於探測器外側, 面對太陽系, 清楚看到離開外行星軌道
    const azOut = Math.atan2(pp.z, pp.x) + 0.32;
    const dist = Math.max(rP * 1.48, 3.8 * SOL_UNIT);
    return { tgt, dist, azWant: azOut, elWant: 0.46 };
  }
  if (sg.camMode === 'polar_solar') {
    const rP = Math.max(pp.length(), 1.5 * SOL_UNIT);
    return { tgt: new THREE.Vector3(0, 0, 0), dist: Math.max(rP * 2.3, 4.5 * SOL_UNIT), azWant: Math.atan2(-pp.z, -pp.x) + 1.2, elWant: 0.18 };
  }
  if (sg.camMode === 'approach_lnd') {
    const ref = ffBodyRef(S.lndBody);
    const lp = (ref && ref.pos) ? ref.pos : pp;
    const baseD = Math.max(1.1 * SOL_UNIT, Math.max(st ? st.dS : 1.0, 1.0) * 2.2 * SOL_UNIT);
    const endD = Math.max(ref ? ref.r * 3.1 : 2e-5, 2e-5);
    const w = ffEase(Math.min(1, Math.max(0, (sg.uNow - 0.30) / 0.65)));
    const tgt = new THREE.Vector3(0, 0, 0).lerp(pp, 0.25).lerp(lp, w);
    const dist = Math.exp(Math.log(baseD) + (Math.log(endD) - Math.log(baseD)) * w);
    return { tgt, dist, azWant: Math.atan2(-lp.z, -lp.x) + 0.25, elWant: 0.42 - 0.14 * w };
  }
  if (sg.camMode === 'cruise_helio') {
    const rS = Math.max(st ? st.dS : 1.0, 1.0);
    return { tgt: new THREE.Vector3().lerp(earth, 0.18), dist: rS * 2.65 * SOL_UNIT, azWant: null, elWant: 0.64 };
  }
  // 標準 CRUISE: 同時框住太陽、金色軌跡、探測器與下一站目標
  const nextRef = sg.targetBody ? ffBodyRef(sg.targetBody) : null;
  const rP = pp.length();
  const rN = (nextRef && nextRef.pos) ? nextRef.pos.length() : rP;
  const maxR = Math.max(rP, rN, 1.15 * SOL_UNIT);
  const tgt = new THREE.Vector3(0, 0, 0).lerp(pp, 0.12);
  if (nextRef && nextRef.pos) tgt.lerp(nextRef.pos, 0.12);
  const dist = Math.max(1.5 * SOL_UNIT, maxR * 2.38);
  return { tgt, dist, azWant: null, elWant: 0.50 };
}

function ffEncounterShot(S, sg, u, dt) {
  const sp = sg.spec, pp = S.p.pos.clone();
  const inst = SOLM.inst[S.tag];
  const rm = (inst && inst.userData && inst.userData.radius) || 6e-11;
  if (sp.smallBody && typeof evNeedLocalBody === 'function' && evNeedLocalBody(S.tag, sg.ev.e, pp)) {
    if (typeof COM !== 'undefined') COM.evTarget = null;
    const stg = evUpdateLocalStage(S.tag, pp, sp.bodyName, sg.ev.e.type, u, rm);
    return solCinemaCompute(pp, stg.lPos, stg.R, rm, { mode: 'smallbody', fov: sp.fov || 44, driftT: u * sg.dur, showOrbits: false });
  }
  if (typeof evHideLocalStage === 'function') evHideLocalStage();
  const ref = sp.bodyName ? ffBodyRef(sp.bodyName) : null;
  const tp = (sp.mode === 'lookback') ? new THREE.Vector3() : ((ref && ref.pos) ? ref.pos.clone() : new THREE.Vector3());
  const rb = (sp.mode === 'lookback') ? solBodyR(SOL_SUN) : (ref ? ref.r : 0);
  if (typeof COM !== 'undefined') COM.evTarget = (ref && ref.comId) ? ref.comId : null;
  return solCinemaCompute(pp, tp, rb, rm, { mode: sp.mode, fov: sp.fov || 0, driftT: u * sg.dur, showOrbits: !!sp.showOrbits });
}

/* ---------- 1) 時間軸推進(於 solSync 之前執行) ---------- */
function ffFrame(dt) {
  const S = FF.S; if (!FF.on || !S) return; dt = Math.min(dt, 0.1);
  if (S.finished) {
    if (S.hasLndNext) {
      if (!S.paused) {
        S.preLndHold -= dt;
        if (S.preLndHold <= 0) { const tg = S.tag; ffStop(true); if (typeof solTheatreAdvance === 'function') solTheatreAdvance(tg); }
      }
      return;
    }
    if (S.live) { SOL.playing = true; SOL.speed = 1; }
    S.d += dt;
    const now = performance.now();
    if (now - S.hudAt > 450) { S.hudAt = now; const st = ffState(S); ffHud(S, st); if (st) ffFinale(S, st); }
    return;
  }

  if (!S.paused) S.gt = Math.min(S.totalDur, S.gt + dt);
  const cur = ffSegAt(S, S.gt); if (!cur) return;
  const { seg: sg, i, u } = cur;
  sg.uNow = u;
  S.curSeg = sg; S.curU = u;

  // 虛擬時間連續計算(ENCOUNTER 採慢中段 S 曲線, 絕不死停格)
  const frac = sg.kind === 'encounter' ? ffEncFrac(u) : (sg.kind === 'depart' ? Math.pow(u, 1.35) : u);
  SOL.t = sg.tStart + (sg.tEnd - sg.tStart) * frac;
  SOL.playing = false;

  if (i !== S.segIdx) {
    S.segIdx = i;
    S.transKey = sg.kind + ':' + i;
    S.transFrom = {
      camPos: SOL.cam.position.clone(),
      lookAt: SOL.view.target.clone(),
      dist: Math.max(1e-12, SOL.cam.position.distanceTo(SOL.view.target)),
      fov: SOL.cam.fov || 45,
    };
    S.cinSmooth = null;
    if (sg.kind !== 'encounter') {
      if (typeof evHideLocalStage === 'function') evHideLocalStage();
      if (typeof EV !== 'undefined') { if (EV.plume) EV.plume.visible = false; if (EV.burst) EV.burst.visible = false; if (EV.corona) EV.corona.visible = false; if (EV.tpsGlow) EV.tpsGlow.visible = false; }
      if (typeof COM !== 'undefined') COM.evTarget = null;
    }
    if (sg.kind === 'encounter' && typeof solEnsureModel === 'function') solEnsureModel(S.tag);
  }

  // OUTBOUND 期間的星際邊界里程碑提示
  if (sg.kind === 'outbound' && S.banners && S.banners.length) {
    for (const bn of S.banners) {
      if (SOL.t >= bn.ms && !S.bannerShown.has(bn.ms)) {
        S.bannerShown.add(bn.ms); S.lastBanner = bn;
      }
    }
  }

  if (Math.abs(SOL.t - SOL.orbitsAt) > 86400e3 * (sg.kind === 'encounter' ? 1 : 4) && performance.now() - (SOL.rbAt || 0) > 280) {
    SOL.rbAt = performance.now(); solRebuildOrbits();
  }

  const cap = ffSegCaption(S, sg);
  if (cap !== S.lastCap) { S.lastCap = cap; FF.bar.querySelector('#ffNow').innerHTML = cap; }
  FF.bar.querySelector('#ffFill').style.width = ((S.gt / S.totalDur) * 100) + '%';
  const now = performance.now();
  if (now - S.hudAt > 120) { S.hudAt = now; ffHud(S, ffState(S)); }

  if (S.gt >= S.totalDur && !S.paused) {
    S.finished = true; SOL.t = S.live ? Date.now() : S.t1; SOL.playing = !!S.live; SOL.speed = 1;
    solUi(); solRebuildOrbits(); solSync(true);
    FF.bar.querySelector('#ffFill').style.width = '100%'; S.hudAt = 0; S.finale = '';
    if (S.hasLndNext) {
      S.preLndHold = 1.2;
      FF.bar.querySelector('#ffNow').innerHTML = `<b>${esc(new Date(SOL.t).toISOString().slice(0, 10))}</b> ${esc(L('抵達目標天體!切換至著陸過程動畫…', 'Arrived at destination! Switching to landing theatre…'))}`;
    } else {
      const pb = FF.bar.querySelector('#ffPause'); pb.innerHTML = ic(S.live ? 'dot' : 'play'); pb.title = S.live ? 'LIVE' : '';
      if (typeof solEnsureModel === 'function') solEnsureModel(S.tag);
      const tgts = (S.m.targets || []).map((t) => t.body);
      const isOuter = S.cls === 'A' || tgts.includes('interstellar');
      const mainPl = tgts.find((b) => ffBodyRef(b));
      const spec = isOuter
        ? { mode: 'lookback', targetPos: new THREE.Vector3(0, 0, 0), rb: solBodyR(SOL_SUN), fov: 30, showOrbits: true, highlightBodies: ['Sun', 'Earth', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] }
        : (S.tag === '2018-065')
          ? { mode: 'parker', bodyName: 'Sun', rb: solBodyR(SOL_SUN), fov: 46 }
          : (S.cls === 'G')
            ? { mode: 'flyby', bodyName: 'Earth', rb: solBodyR(SOL.bodies[2].def), fov: 36, showOrbits: false, targetBody: 'Earth' }
            : mainPl
              ? { mode: 'flyby', bodyName: mainPl, rb: ffBodyRef(mainPl).r, targetBody: mainPl }
              : { mode: 'lookback', targetPos: new THREE.Vector3(0, 0, 0), rb: solBodyR(SOL_SUN), fov: 34, showOrbits: true };
      S.finaleT = 0; S.cinSmooth = null;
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

/* ---------- 2) 零延遲攝影機與特效(於 solSync & solModelsFrame 之後執行) ---------- */
function ffCamFrame(dt) {
  const S = FF.S; if (!FF.on || !S) return; dt = Math.min(dt, 0.1);
  if (S.finished) {
    if (S.hasLndNext) {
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
      return;
    }
    if (S.finaleShot && S.p && S.p.on && typeof solCinemaCompute === 'function') {
      const sp = S.finaleShot.spec, pp = S.p.pos.clone();
      const inst = SOLM.inst[S.tag], rm = (inst && inst.userData && inst.userData.radius) || 6e-11;
      const ref = sp.bodyName ? ffBodyRef(sp.bodyName) : null;
      const tp = (sp.mode === 'lookback') ? new THREE.Vector3() : ((ref && ref.pos) ? ref.pos.clone() : new THREE.Vector3());
      const rb = (sp.mode === 'lookback') ? solBodyR(SOL_SUN) : (sp.rb || 0);
      const raw = solCinemaCompute(pp, tp, rb, rm, { mode: sp.mode, fov: sp.fov || 0, driftT: S.d, showOrbits: !!sp.showOrbits });
      const targetShot = ffSmoothShot(S, raw, dt, 4.0);
      S.finaleT = Math.min(1, S.finaleT + dt / 1.4);
      const cur = S.finaleT < 1 ? ffBlendToShot(S.finaleShot.fromPos, S.finaleShot.fromLook, S.finaleShot.fromDist, S.finaleShot.fromFov, targetShot, targetShot.anchor, S.finaleT, false) : targetShot;
      if (S.finaleT > 0.30 || S.finaleT >= 1) {
        SOL.cinema = { on: true, tag: S.tag, camPos: cur.camPos, lookAt: cur.lookAt, fov: cur.fov, anchor: cur.anchor, showOrbits: !!sp.showOrbits, highlightBodies: sp.highlightBodies || null, targetBody: sp.targetBody || null, hideProbeLabel: true };
      }
    }
    return;
  }

  const sg = S.curSeg; if (!sg) return;
  const u = S.curU, st = ffState(S);
  const v = SOL.view;
  const userWait = performance.now() < S.userUntil;

  // DEPART: 貼身鎖定探測器 3D 模型, 面向地球(與月球), 看母星在身後縮小
  if (sg.kind === 'depart' && S.p && S.p.on && !userWait) {
    if (typeof solEnsureModel === 'function') solEnsureModel(S.tag);
    const earth = SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].pos : new THREE.Vector3();
    const eDef = SOL.bodies && SOL.bodies[2] ? SOL.bodies[2].def : null;
    const inst = SOLM.inst[S.tag], rm = (inst && inst.userData && inst.userData.radius) || 6e-11;
    const raw = solCinemaCompute(S.p.pos.clone(), earth.clone(), eDef ? solBodyR(eDef) : 4e-5, rm, { mode: 'flyby', fov: 44, driftT: u * sg.dur });
    const shot = ffSmoothShot(S, raw, dt, 4.5);
    const outDur = 1.05, outT = sg.dur * (1 - u);
    if (outT < outDur) {
      const cr = ffCruiseGoal(S, { camMode: S.cls === 'G' ? 'l1l2_local' : 'cruise', targetBody: (S.segs[1] && S.segs[1].targetBody) || '' }, st);
      const dirC = new THREE.Vector3(Math.cos(0.48) * Math.cos(v.az), Math.sin(0.48), Math.cos(0.48) * Math.sin(v.az));
      const outGoal = { lookAt: cr.tgt.clone(), anchor: cr.tgt.clone(), dist: cr.dist, fov: 45, camPos: cr.tgt.clone().addScaledVector(dirC, cr.dist) };
      const uOut = 1 - outT / outDur;
      const cur = ffBlendToShot(shot.camPos, shot.anchor, shot.dist, shot.fov, outGoal, outGoal.anchor, uOut, true);
      if (uOut < 0.55) SOL.cinema = { on: true, tag: S.tag, camPos: cur.camPos, lookAt: cur.lookAt, fov: cur.fov, anchor: cur.anchor, showOrbits: false, targetBody: 'Earth', showMoon: true, hideProbeLabel: true };
      else {
        SOL.cinema = null; S.cruiseTgt.copy(cur.anchor); v.follow = { t: 'custom', custom: S.cruiseTgt };
        const diff = cur.camPos.clone().sub(cur.anchor), d = Math.max(1e-12, diff.length());
        v.dist = d; v.el = Math.asin(Math.max(-1, Math.min(1, diff.y / d))); v.az = Math.atan2(diff.z, diff.x);
        v.target.copy(cur.anchor); SOL.cam.fov = cur.fov; SOL.cam.updateProjectionMatrix();
      }
    } else {
      SOL.cinema = { on: true, tag: S.tag, camPos: shot.camPos, lookAt: shot.lookAt, fov: shot.fov, anchor: shot.anchor, showOrbits: false, targetBody: 'Earth', showMoon: true, hideProbeLabel: true };
    }
    return;
  }

  // ENCOUNTER: 動態連續過境(推近 → 貼身面向目標連續掠過 → 拉遠)
  if (sg.kind === 'encounter' && S.p && S.p.on && !userWait) {
    const raw = ffEncounterShot(S, sg, u, dt);
    const shot = ffSmoothShot(S, raw, dt, 4.2);
    const inDur = Math.min(0.95, sg.dur * 0.24), outDur = Math.min(1.05, sg.dur * 0.26);
    const tIn = u * sg.dur, tOut = (1 - u) * sg.dur;

    if (sg.spec.plume && typeof evPlume === 'function') {
      const burnOn = u > 0.24 && u < 0.80;
      evPlume({ tag: S.tag, p: S.p, hold: burnOn ? Math.max(0.4, (0.80 - u) * 6) : 0 }, burnOn);
    }
    if (sg.spec.burst && typeof evBurst === 'function') {
      evBurst({ tag: S.tag, p: S.p, hold: Math.max(0, 4.8 * (1 - u)) }, sg.spec.burst);
    }
    if (S.tag === '2018-065' && typeof evCorona === 'function') evCorona({ tag: S.tag, p: S.p });

    let cur = shot;
    if (tIn < inDur && S.transFrom) {
      const uIn = tIn / inDur;
      cur = ffBlendToShot(S.transFrom.camPos, S.transFrom.lookAt, S.transFrom.dist, S.transFrom.fov, shot, shot.anchor, uIn, false);
      if (uIn > 0.30) {
        SOL.cinema = { on: true, tag: S.tag, camPos: cur.camPos, lookAt: cur.lookAt, fov: cur.fov, anchor: cur.anchor, showOrbits: !!sg.spec.showOrbits, showSelTrail: sg.spec.mode === 'flyby', highlightBodies: sg.spec.highlightBodies || null, targetBody: sg.spec.bodyName || null, earthTag: !!sg.spec.earthTag, hideProbeLabel: true };
      } else {
        SOL.cinema = null;
        SOL.cam.position.copy(cur.camPos); v.target.copy(cur.anchor); v.dist = cur.dist;
        SOL.cam.fov = cur.fov; SOL.cam.updateProjectionMatrix(); SOL.cam.lookAt(cur.lookAt);
      }
      return;
    }
    if (tOut < outDur) {
      const nxtSeg = S.segs[S.segIdx + 1];
      const cr = ffCruiseGoal(S, nxtSeg || { camMode: S.cls === 'A' ? 'outbound_solar' : 'cruise', targetBody: '' }, st);
      const azG = cr.azWant != null ? cr.azWant : v.az;
      const dirC = new THREE.Vector3(Math.cos(cr.elWant) * Math.cos(azG), Math.sin(cr.elWant), Math.cos(cr.elWant) * Math.sin(azG));
      const outGoal = { lookAt: cr.tgt.clone(), anchor: cr.tgt.clone(), dist: cr.dist, fov: 45, camPos: cr.tgt.clone().addScaledVector(dirC, cr.dist) };
      const uOut = 1 - tOut / outDur;
      cur = ffBlendToShot(shot.camPos, shot.anchor, shot.dist, shot.fov, outGoal, outGoal.anchor, uOut, true);
      if (uOut < 0.55) {
        SOL.cinema = { on: true, tag: S.tag, camPos: cur.camPos, lookAt: cur.lookAt, fov: cur.fov, anchor: cur.anchor, showOrbits: !!sg.spec.showOrbits, showSelTrail: sg.spec.mode === 'flyby', highlightBodies: sg.spec.highlightBodies || null, targetBody: sg.spec.bodyName || null, earthTag: !!sg.spec.earthTag, hideProbeLabel: true };
      } else {
        SOL.cinema = null;
        S.cruiseTgt.copy(cur.anchor); v.follow = { t: 'custom', custom: S.cruiseTgt };
        const diff = cur.camPos.clone().sub(cur.anchor), d = Math.max(1e-12, diff.length());
        v.dist = d; v.el = Math.asin(Math.max(-1, Math.min(1, diff.y / d))); v.az = Math.atan2(diff.z, diff.x);
        v.target.copy(cur.anchor); SOL.cam.fov = cur.fov; SOL.cam.updateProjectionMatrix();
      }
      return;
    }
    SOL.cinema = { on: true, tag: S.tag, camPos: shot.camPos, lookAt: shot.lookAt, fov: shot.fov, anchor: shot.anchor, showOrbits: !!sg.spec.showOrbits, showSelTrail: sg.spec.mode === 'flyby', highlightBodies: sg.spec.highlightBodies || null, targetBody: sg.spec.bodyName || null, earthTag: !!sg.spec.earthTag, hideProbeLabel: true };
    return;
  }

  // CRUISE / OUTBOUND: 連續動態大局視角
  if (SOL.cinema) solCinemaClear();
  const cr = ffCruiseGoal(S, sg, st);
  if (sg.camMode === 'l1l2_local') S.cruiseTgt.copy(cr.tgt);
  else S.cruiseTgt.lerp(cr.tgt, 1 - Math.exp(-dt * 2.2));
  v.follow = { t: 'custom', custom: S.cruiseTgt };
  if (!userWait) {
    v.dist = Math.exp(Math.log(Math.max(1e-12, v.dist)) + (Math.log(cr.dist) - Math.log(Math.max(1e-12, v.dist))) * (1 - Math.exp(-dt * 2.0)));
    if (cr.azWant != null) {
      let da = cr.azWant - v.az; da = Math.atan2(Math.sin(da), Math.cos(da));
      v.az += da * Math.min(1, dt * 1.6);
    } else v.az += dt * 0.025;
    v.el += (cr.elWant - v.el) * (1 - Math.exp(-dt * 1.8));
  }
}

function ffFinale(S, st) {
  const m = S.m, name = L(m.name_zh || m.name, m.name), oneWay = st.km / C_KMS, d = new Date(SOL.t).toISOString().slice(0, 10);
  let html;
  if (S.live) {
    html = `<b>● LIVE</b> ${esc(L(`現在,${name}離地球 ${ffKm(st.km)}。無線電訊號以光速傳播,單程要 ${ffDur(oneWay)},來回約 ${ffDur(oneWay * 2)}——你現在看到的位置就是它此刻所在,但地面收到的訊號,是它 ${ffDur(oneWay)} 前發出的。`,
      `Right now ${name} is ${ffKm(st.km)} from Earth. Radio travels at the speed of light: ${ffDur(oneWay)} one way, about ${ffDur(oneWay * 2)} round trip — the position shown is where it is this moment, but the signal reaching the ground left it ${ffDur(oneWay)} ago.`))}<div class="ff-sig" aria-hidden="true"><span>${ic('globe', 'tiny')} ${esc(L('地球', 'Earth'))}</span><i class="ff-sig-line"><i class="ff-sig-dot"></i></i><span>${ic('sat', 'tiny')} ${esc(name)} · ${esc(ffDur(oneWay))}</span></div>`;
  } else {
    html = `<b>${esc(d)}</b> ${esc(L(`${name} 的軌跡到這裡結束(${m.end_reason || '任務結束'})。最後的位置離地球 ${ffKm(st.km)},訊號單程約 ${ffDur(oneWay)}。`, `${name}'s track ends here (${m.end_reason || 'mission ended'}). Last position: ${ffKm(st.km)} from Earth, ~${ffDur(oneWay)} one-way signal time.`))}`;
  }
  if (S.finale !== html) { S.finale = html; FF.bar.querySelector('#ffNow').innerHTML = html; }
}
