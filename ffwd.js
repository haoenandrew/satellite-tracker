/* 「從發射到現在」:任務時間軸快轉(太陽系模式)
 * 流程:(可選)發射序幕 → 時間從發射日快轉到「現在」(運作中任務)或任務結束(已結束任務),鏡頭跟著探測器、依距離自動取景
 *   → 終章:運作中任務回到即時(LIVE),顯示它此刻離地球多遠、無線電訊號單程要走多久。
 * 畫面上的位置全部來自星曆(solProbeAt),距離 / 光時 / 速度是即時由星曆算出的真值;只有「快轉的節奏」與發射序幕是示意。
 * 用 SOL.t 直接驅動時間(SOL.playing=false),所以行星、探測器、軌跡都用太陽系模式本來的繪製。 */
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
  const prevMode = SOL.mode; if (SOL.mode !== 'real') solSetMode('real');
  const pStart = (p.j0 - 2440587.5) * 864e5, launch = Date.parse(m.launch + 'T00:00:00Z'), t0 = Math.max(pStart + 3600e3, isFinite(launch) ? launch : 0), t1 = ffEndMs(m, p);
  const live = m.status === 'active' && Math.abs(t1 - Date.now()) < 86400e3 * 2, spanD = Math.max(1, (t1 - t0) / 864e5);
  const evs = (typeof evList === 'function' ? evList(tag) : []).map((e) => ({ e, ms: evMs(e) })).filter((x) => x.ms >= t0 && x.ms <= t1 + 1000 && x.e.type !== 'launch').sort((a, b) => a.ms - b.ms);
  const bar = ffBar(); bar.classList.remove('hidden'); SOL.el.classList.add('ev-on');
  bar.querySelector('#ffTitle').textContent = L(m.name_zh || m.name, m.name);
  bar.querySelector('#ffProg').querySelectorAll('u').forEach((u) => u.remove());
  evs.forEach((x) => { const u = document.createElement('u'); u.style.left = ((x.ms - t0) / (t1 - t0)) * 100 + '%'; u.className = 'ev-' + x.e.type; u.onclick = () => ffSeek((x.ms - t0) / (t1 - t0)); bar.querySelector('#ffProg').appendChild(u); });
  bar.querySelector('#ffPause').textContent = '⏸'; bar.querySelector('#ffNow').innerHTML = `<b>${esc(new Date(t0).toISOString().slice(0, 10))}</b> ${esc(L('發射 · 時間開始快轉', 'Launch — the clock starts to run'))}`;
  FF.S = { tag, p, m, t0, t1, live, evs, ei: 0, tau: 0, dur: Math.min(46, Math.max(22, 14 + 6 * Math.log10(spanD + 1) * 1.6)), paused: false, userUntil: 0, near: true, hudAt: 0, prevMode, finished: false, d: 0 };
  FF.on = true; SOL.sel = { t: 'p', k: tag }; const v = SOL.view; v.fly = null; v.spin = false; v.zGoal = null; v.follow = { t: 'b', k: 'Earth' }; v.snap = true; v.el = 0.55;
  if (typeof solTheatreSync === 'function') solTheatreSync();
  SOL.playing = false; SOL.speed = 1; SOL.t = t0; solUi(); solRebuildOrbits(); solSync(true);
  ffHooks();
  setStatus(L('▶ 任務快轉:拖曳 / 滾輪可自己取景(5 秒後恢復自動),⏭ 直接到終點,✕ 離開', '▶ Mission time-lapse — drag / wheel to frame it yourself (auto-framing resumes after 5 s); ⏭ jumps to the end, ✕ exits'), 7000);
}
function ffBar() {
  if (FF.bar) return FF.bar;
  const d = document.createElement('div'); d.id = 'ffBar'; d.className = 'ev-bar hidden';
  d.innerHTML = `<div class="ev-top"><b id="ffTitle"></b><span class="ev-ctl"><button id="ffRe" title="${esc(L('從頭重播', 'Restart'))}">⟲</button><button id="ffPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">⏸</button><button id="ffNext" title="${esc(L('跳到終點', 'Jump to the end'))}">⏭</button><button id="ffX" title="${esc(L('離開', 'Exit'))}">✕</button></span></div>
    <div class="ev-now" id="ffNow"></div><div class="ev-hud" id="ffHud"></div><div class="ev-prog" id="ffProg"><i id="ffFill"></i></div>`;
  SOL.el.appendChild(d); FF.bar = d;
  d.querySelector('#ffX').onclick = () => { if (typeof solTheatreCancel === 'function') solTheatreCancel(); ffStop(false); };
  d.querySelector('#ffPause').onclick = () => { const S = FF.S; if (!S || S.finished) return; S.paused = !S.paused; d.querySelector('#ffPause').textContent = S.paused ? '▶' : '⏸'; };
  d.querySelector('#ffNext').onclick = () => ffSeek(1);
  d.querySelector('#ffRe').onclick = () => { const S = FF.S; if (S) ffStart(S.tag, false); };
  return d;
}
function ffSeek(frac) {
  const S = FF.S; if (!S) return; S.tau = ffInv(Math.min(1, Math.max(0, frac))); S.finished = false; S.paused = false; FF.bar.querySelector('#ffPause').textContent = '⏸';
  S.ei = S.evs.findIndex((x) => x.ms > S.t0 + (S.t1 - S.t0) * Math.min(1, Math.max(0, frac)) - 1); if (S.ei < 0) S.ei = S.evs.length;
}
function ffStop(keep) {
  if (!FF.on) return; const S = FF.S; FF.on = false; if (FF.bar) FF.bar.classList.add('hidden'); SOL.el.classList.remove('ev-on');
  if (!S.live || !S.finished) SOL.playing = false; else { SOL.speed = 1; SOL.playing = true; }
  if (!keep) { if (typeof solTheatreSync === 'function') solTheatreSync(); if (S.prevMode && S.prevMode !== SOL.mode) solSetMode(S.prevMode); solUi(); if (SOL.sel) solInfoRender(); }
}
let _ffh = false;
function ffHooks() {
  if (_ffh) return; _ffh = true;
  const f = () => { if (FF.on && FF.S) FF.S.userUntil = performance.now() + 5000; };
  for (const k of ['wheel', 'pointerdown']) SOL.el.addEventListener(k, (e) => { if (e.target === SOL.r.domElement) f(); }, { capture: true, passive: true });
  document.addEventListener('keydown', (e) => { if (FF.on && e.key === 'Escape') { if (typeof solTheatreCancel === 'function') solTheatreCancel(); ffStop(false); } }, true);
}

/* ---------- 數值格式 ---------- */
function ffKm(km) { return km < 1e6 ? fmt(Math.round(km)) + ' km' : km < 1e9 ? (km / 1e6).toFixed(km < 1e7 ? 2 : 1) + ' ' + L('百萬公里', 'M km') : (km / 1e9).toFixed(2) + ' ' + L('十億公里', 'B km'); }
function ffDur(s) {   // 光時:秒 → 人看得懂的長度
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
function ffHud(S, st, final) {
  const el = (SOL.t - S.t0) / 864e5;
  let txt = new Date(SOL.t).toISOString().slice(0, 10) + ' · ' + L('發射後 ', 'T+') + ffEl(el);
  if (st) txt += ' · ' + L('離地球 ', 'Earth ') + ffKm(st.km) + ' (' + st.dE.toFixed(st.dE < 1 ? 3 : 2) + ' AU) · ' + L('離太陽 ', 'Sun ') + st.dS.toFixed(2) + ' AU · ' + L('光時 ', 'light ') + ffDur(st.km / C_KMS) + (st.vS != null ? ' · ' + L('速度(相對太陽) ', 'speed (vs Sun) ') + st.vS.toFixed(st.vS < 10 ? 2 : 1) + ' km/s' : '');
  FF.bar.querySelector('#ffHud').textContent = txt;
}

/* ---------- 每幀 ---------- */
function ffFrame(dt) {
  const S = FF.S; if (!S || !FF.on) return; dt = Math.min(dt, 0.1);
  if (S.finished) {   // 終章:運作中任務回即時,數值每秒更新;已結束任務停在終點
    if (S.live) { SOL.playing = true; SOL.speed = 1; }
    S.d += dt; const now = performance.now(); if (now - S.hudAt > 500) { S.hudAt = now; const st = ffState(S); ffHud(S, st, true); if (st) ffFinale(S, st); }
    return;
  }
  if (!S.paused) S.tau = Math.min(1, S.tau + dt / S.dur);
  const f = ffEase(S.tau); SOL.t = S.t0 + (S.t1 - S.t0) * f; SOL.playing = false;
  if (Math.abs(SOL.t - SOL.orbitsAt) > 86400e3 * 3 && performance.now() - (SOL.rbAt || 0) > 400) { SOL.rbAt = performance.now(); solRebuildOrbits(); }
  const st = ffState(S);
  // 事件說明(經過時顯示,不停格)
  while (S.ei < S.evs.length && SOL.t >= S.evs[S.ei].ms) { const x = S.evs[S.ei++]; FF.bar.querySelector('#ffNow').innerHTML = `<b>${esc(evDate(x.e))}</b> ${esc(L(EV_NAME[x.e.type][0], EV_NAME[x.e.type][1]) + ':', EV_NAME[x.e.type][1] + ': ')}${esc(evText(x.e))}`; }
  // 取景:靠近地球(月球任務 / 剛發射)看地球與探測器,其餘以太陽為中心看整個路徑;使用者操作後 5 秒內不自動取景
  const v = SOL.view;
  if (st) {
    if (S.near && st.dE > 0.06) S.near = false; else if (!S.near && st.dE < 0.03) S.near = true;
    v.follow = S.near ? { t: 'b', k: 'Earth' } : { t: 'b', k: 'Sun' };
    if (performance.now() > S.userUntil) {
      const want = S.near ? Math.max(st.dE * 2.3 * SOL_UNIT, 4e-4) : Math.max(1.15 * SOL_UNIT, Math.max(st.dS, 1.0) * 2.5 * SOL_UNIT);
      v.dist = Math.exp(Math.log(v.dist) + (Math.log(want) - Math.log(v.dist)) * (1 - Math.exp(-dt * 2.4)));
      v.az += dt * 0.05; v.el += (0.55 - v.el) * 0.02;
    }
  }
  const now = performance.now(); if (now - S.hudAt > 120) { S.hudAt = now; ffHud(S, st); }
  FF.bar.querySelector('#ffFill').style.width = (S.tau * 100) + '%';
  if (S.tau >= 1 && !S.paused) {
    S.finished = true; SOL.t = S.live ? Date.now() : S.t1; SOL.playing = !!S.live; SOL.speed = 1; solUi(); solRebuildOrbits();
    const pb = FF.bar.querySelector('#ffPause'); pb.textContent = S.live ? '●' : '▶'; pb.title = S.live ? 'LIVE' : '';
    FF.bar.querySelector('#ffFill').style.width = '100%'; S.hudAt = 0; S.finale = '';
  }
}
function ffFinale(S, st) {
  const m = S.m, name = L(m.name_zh || m.name, m.name), oneWay = st.km / C_KMS, d = new Date(SOL.t).toISOString().slice(0, 10);
  let html;
  if (S.live) {
    html = `<b>● LIVE</b> ${esc(L(`現在,${name}離地球 ${ffKm(st.km)}。無線電訊號以光速傳播,單程要 ${ffDur(oneWay)},來回約 ${ffDur(oneWay * 2)}——你現在看到的位置就是它此刻所在,但地面收到的訊號,是它 ${ffDur(oneWay)} 前發出的。`,
      `Right now ${name} is ${ffKm(st.km)} from Earth. Radio travels at the speed of light: ${ffDur(oneWay)} one way, about ${ffDur(oneWay * 2)} round trip — the position shown is where it is this moment, but the signal reaching the ground left it ${ffDur(oneWay)} ago.`))}`;
  } else {
    html = `<b>${esc(d)}</b> ${esc(L(`${name} 的軌跡到這裡結束(${m.end_reason || '任務結束'})。最後的位置離地球 ${ffKm(st.km)},訊號單程約 ${ffDur(oneWay)}。`, `${name}'s track ends here (${m.end_reason || 'mission ended'}). Last position: ${ffKm(st.km)} from Earth, ~${ffDur(oneWay)} one-way signal time.`))}`;
  }
  if (S.finale !== html) { S.finale = html; FF.bar.querySelector('#ffNow').innerHTML = html; }
}
