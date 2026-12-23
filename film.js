/* film.js — 航程導覽的播放引擎:播放列、章節、字幕、合成音樂與音效。畫面由 voyage.js 直接畫在太陽系模式裡。
 * 一部片 = 一串鏡頭 shots[],每個鏡頭是「時間的純函數」:依進度與秒數擺好畫面,沒有累積狀態,所以可以任意跳段、倒回。
 *   { d:秒, voy:行程段落, caps:[[起,止,[中,英],誰說的,補充]...], at:[時間地點], ch:[章節名], title:[大標,副標], mus:'calm|awe|tense|lone|rise', snd:{rum,hiss,wind,beep,boom} }
 * 道具與材質在 film_sets.js;劇本都在 voyage_*.js。 */
const FILM = { on: false, S: null, el: null, env: null, films: {}, snd: null, mute: false };
try { FILM.mute = localStorage.getItem('filmMute') === '1'; } catch {}
const F_cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), F_sm = (x) => { x = F_cl(x); return x * x * (3 - 2 * x); }, F_mix = (a, b, u) => a + (b - a) * u;
const F_st = (a, b, x) => F_sm((x - a) / (b - a));                                   // 0→1 的平滑階梯
const F_hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const F_wob = (t, s) => Math.sin(t * 1.3 + s) * 0.5 + Math.sin(t * 2.17 + s * 2.3) * 0.3 + Math.sin(t * 3.71 + s * 4.1) * 0.2;   // 手持晃動
const F_GLSL_NOISE = `
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;

/* ---------- 播放 ---------- */
const filmHas = (key) => !!FILM.films[key];
/* 道具的環境反射(棚燈);太陽系模式已經做好就共用 */
async function filmEnv() { if (FILM.env) return; if (SOLM.env) { FILM.env = SOLM.env; return; } const { RoomEnvironment } = await mdlLibs(), pm = new THREE.PMREMGenerator(SOL.r); FILM.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
function filmStart(key) {
  const def = FILM.films[key]; if (!def || !SOL.ready) return false;
  filmStop(true); if (typeof evStop === 'function') evStop(false); if (FREE.on) solFreeToggle(false); if (S5.hist) solHistStop(false); if (S5.tool) solTool(null); solCinemaClear();
  const S = (FILM.S = { key, def, shots: [], i: 0, t: 0, T: 0, paused: false, look: [0, 0], zoom: 1, touch: 99, wait: true, idle: 0 });
  FILM.on = true; SOL.el.classList.add('voy-on'); voyEnter(); solTheatreSync(); filmUi(); filmCaption(null); FILM.el.querySelector('#fTitle').innerHTML = '';
  FILM.el.classList.add('load');
  (async () => {
    await filmEnv(); await Promise.all([def.pre(), EV.data || evLoad()]); if (FILM.S !== S) return; const shots = def.make().filter(Boolean); await filmAssets(def.need || []);
    if (FILM.S !== S) return; if (def.ready) await def.ready(); if (FILM.S !== S) return; S.shots = shots; let T = 0; for (const x of shots) { x.T0 = T; T += x.d; } S.total = T;
    S.ch = shots.map((x, i) => (x.ch ? { i, n: x.ch, T: x.T0 } : null)).filter(Boolean); filmProg();
    /* 先準備開頭三幕(編譯 shader、上傳貼圖),其餘邊播邊預熱,播放中才不會卡頓 */
    const lt = FILM.el.querySelector('.f-load span'), n = Math.min(3, shots.length);
    for (let i = 0; i < n; i++) { voyWarm(i); lt.textContent = L('準備出發… ', 'Getting ready… ') + Math.round((i + 1) / n * 100) + '%'; await new Promise((r) => setTimeout(r, 0)); if (FILM.S !== S) return; }
    S.warm = shots.map((_, i) => i).slice(n); SOL.r.setRenderTarget(null); SOL.r.setClearColor(0, 1); voyFrom(); S.wait = false; FILM.el.classList.remove('load'); filmSndStart(); filmEnter(0);
  })().catch((e) => { console.error(e); if (FILM.S === S) { filmStop(); setStatus(L('影片載入失敗', 'Could not load the film'), 5000); } });
  return true;
}
function filmStop(silent) {
  if (!FILM.on) return; FILM.on = false; const S = FILM.S; FILM.S = null; filmSndStop();
  SOL.el.classList.remove('voy-on'); FILM.el.classList.add('hidden'); SOL.r.setRenderTarget(null); SOL.r.setClearColor(0x000000, 1); voyLeave(S.stay);
  if (!silent) { solTheatreSync(); if (SOL.sel) solInfoRender(); }
}
function filmEnter(i) { const S = FILM.S; S.i = i; S.t = 0; S.cap = null; const sh = S.shots[i]; filmCaption(sh); filmTitle(sh); filmSndShot(sh); }
function filmSeek(i) { const S = FILM.S; if (!S || S.wait) return; i = F_cl(i, 0, S.shots.length - 1); filmPause(false); filmEnter(i); S.T = S.shots[i].T0; }
function filmPause(p) { const S = FILM.S; S.paused = p; icPlay(FILM.el.querySelector('#fPlay'), p); filmSndPause(p); FILM.el.classList.toggle('pz', p); }
function filmFrame(dt) {
  const S = FILM.S; if (!S || S.wait) return;
  if (!S.paused) { S.t += dt; S.T += dt; }
  const sh = S.shots[S.i];
  if (S.t >= sh.d) { if (S.i < S.shots.length - 1) { const o = S.t - sh.d; filmEnter(S.i + 1); S.t = o; } else { S.t = sh.d; S.look = [0, 0]; S.zoom = 1; filmRender(); voyQuit(false); return; } }
  if (sh.caps) { const u = S.t / sh.d, c = sh.caps.find((x) => u >= x[0] && u < x[1]) || null; if (c !== S.cap) { S.cap = c; filmCaption({ cap: c && c[2], who: c && c[3], more: c && c[4], at: sh.at }); } }   // 一幕裡的多段旁白
  S.touch += dt; if (!S.dragging && !S.paused && S.touch > 3) { const k = Math.exp(-dt * 1.4); S.look[0] *= k; S.look[1] *= k; S.zoom = Math.exp(Math.log(S.zoom) * k); if (Math.abs(S.look[0]) + Math.abs(S.look[1]) + Math.abs(S.zoom - 1) < 1e-3) { S.look = [0, 0]; S.zoom = 1; } }   // 放手 3 秒後慢慢回到導演鏡頭;暫停時不動
  if (S.warm && (S.wn = (S.wn || 0) + 1) % 7 === 0) { const i = S.warm.shift(); if (i == null) S.warm = null; else { voyWarm(i); SOL.r.setRenderTarget(null); } }
  filmHud(dt); filmSndTick();
}
/* 和太陽系模式一樣直接畫到螢幕(同解析度、同反鋸齒) */
function filmRender() { const S = FILM.S; if (S && !S.wait) voyDraw(S.shots[S.i], S.t); }

/* ---------- 介面:寬銀幕黑邊、字幕、片名、控制列 ---------- */
function filmUi() {
  let el = FILM.el;
  if (!el) {
    el = FILM.el = document.createElement('div'); el.id = 'film';
    el.innerHTML = `<div id="fTitle"></div><div id="fAt"></div><div id="cineCap" aria-live="polite"></div><div class="f-load"><i></i><span></span></div>
      <div class="f-ctl"><div id="fProg" role="slider" tabindex="0"><div class="pb"><i></i></div></div><div class="f-row"><button type="button" id="fPlay"></button><button type="button" id="fPrev"></button><button type="button" id="fNext"></button><span id="fChap"></span><button type="button" id="fStay" class="hidden"></button><button type="button" id="fMute"></button><button type="button" id="fX"></button></div></div>`;
    SOL.el.appendChild(el); const q = (s) => el.querySelector(s);
    q('#fPlay').onclick = () => { filmPause(!FILM.S.paused); }; q('#fX').onclick = () => filmStop(false);
    q('#fMute').onclick = () => { FILM.mute = !FILM.mute; try { localStorage.setItem('filmMute', FILM.mute ? '1' : '0'); } catch {} filmMuteUi(); };
    const chap = (d) => { const S = FILM.S; if (!S || S.wait) return; const C = S.ch, c = C.findIndex((x, k) => x.i <= S.i && (!C[k + 1] || C[k + 1].i > S.i)), n = d > 0 ? C[c + 1] : S.T - C[c].T > 3 ? C[c] : C[Math.max(0, c - 1)]; if (n) filmSeek(n.i); };
    q('#fPrev').onclick = () => chap(-1); q('#fNext').onclick = () => chap(1);
    q('#fStay').onclick = () => voyQuit(false);
    const jump = (e) => { const S = FILM.S; if (!S || S.wait) return; const r = q('#fProg').getBoundingClientRect(), T = F_cl((e.clientX - r.left) / r.width) * S.total; let i = 0; while (i < S.shots.length - 1 && S.shots[i + 1].T0 <= T) i++; filmSeek(i); S.t = Math.min(T - S.shots[i].T0, S.shots[i].d - 0.1); S.T = S.shots[i].T0 + S.t; };
    q('#fProg').onclick = jump; q('#fProg').onkeydown = (e) => { if (e.key === 'ArrowRight') chap(1); if (e.key === 'ArrowLeft') chap(-1); };
    const wake = (e) => { if (FILM.S) FILM.S.idle = 0; el.classList.remove('idle'); if (e && e.type === 'pointerdown' && FILM.snd && FILM.snd.c.state === 'suspended' && FILM.S && !FILM.S.paused) FILM.snd.c.resume().catch(() => {}); }; let d = null;
    const P2 = new Map(), gap = () => { const [a, b] = [...P2.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, zoom = (k) => { const S = FILM.S; if (!S) return; S.touch = 0; S.zoom = F_cl(S.zoom * k, 0.05, 1e6); };
    el.addEventListener('pointermove', (e) => { wake(); const S = FILM.S; if (P2.has(e.pointerId)) { const g0 = P2.size === 2 ? gap() : 0; P2.set(e.pointerId, [e.clientX, e.clientY]); if (P2.size === 2) { zoom(g0 / Math.max(20, gap())); d = null; return; } } if (!d || !S) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; S.touch = 0; S.look[0] = d.l[0] - dx * 0.0018; S.look[1] = F_cl(d.l[1] - dy * 0.0014, -0.75, 0.75); });
    el.addEventListener('pointerdown', (e) => { wake(e); if (e.target.closest('button,#fProg') || !FILM.S) return; const S = FILM.S; P2.set(e.pointerId, [e.clientX, e.clientY]); d = { x: e.clientX, y: e.clientY, l: [...S.look], t: performance.now() }; S.dragging = true; el.setPointerCapture(e.pointerId); });
    el.addEventListener('wheel', (e) => { e.preventDefault(); wake(); zoom(Math.exp(e.deltaY * 0.0011)); }, { passive: false });
    const up = (e) => { P2.delete(e.pointerId); if (!d) { if (FILM.S && !P2.size) FILM.S.dragging = false; return; } const tap = performance.now() - d.t < 250 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6; d = null; if (FILM.S) { FILM.S.dragging = false; if (tap && !FILM.S.wait) filmPause(!FILM.S.paused); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    document.addEventListener('keydown', (e) => { if (!FILM.on || TH.open) return; const k = e.key; if (k === ' ' || k === 'k') { if (e.target.tagName === 'BUTTON') return; q('#fPlay').click(); } else if (k === 'ArrowRight') chap(1); else if (k === 'ArrowLeft') chap(-1); else if (k === 'm') q('#fMute').click(); else if (k === 'Escape') q('#fX').click(); else return; wake(); e.preventDefault(); e.stopImmediatePropagation(); }, true);
  }
  el.classList.remove('hidden', 'idle', 'pz'); const q = (s) => el.querySelector(s), lab = (id, i, z, e) => { const b = q(id); if (i) b.innerHTML = ic(i); b.title = L(z, e); b.setAttribute('aria-label', L(z, e)); };
  lab('#fPlay', 'pause', '播放 / 暫停(空白鍵)', 'Play / pause (space)'); lab('#fPrev', 'prev', '上一章', 'Previous chapter'); lab('#fNext', 'next', '下一章', 'Next chapter'); lab('#fX', 'close', '離開', 'Exit'); lab('#fStay', 'pin', '停在這裡,自己探索', 'Stay here and explore'); q('#fStay').classList.add('hidden'); { const h = document.getElementById('lvHud'); if (h) h.classList.add('hidden'); } el.classList.remove('lvh'); filmMuteUi();
  q('.f-load span').textContent = L('準備出發…', 'Getting ready…');
}
function filmMuteUi() { const b = FILM.el.querySelector('#fMute'), s = FILM.mute ? L('打開聲音', 'Unmute') : L('關閉聲音', 'Mute'); b.innerHTML = ic(FILM.mute ? 'mute' : 'sound'); b.title = s; b.setAttribute('aria-label', s); if (FILM.snd) FILM.snd.out.gain.setTargetAtTime(FILM.mute ? 0 : 0.8, FILM.snd.c.currentTime, 0.1); }
function filmProg() {   // 章節之間留一道細縫(用遮罩切開,不是蓋上色塊)
  const S = FILM.S, b = FILM.el.querySelector('#fProg .pb'), g = ['#000 0']; for (const c of S.ch) { if (!c.T) continue; const p = (c.T / S.total * 100).toFixed(3) + '%'; g.push(`#000 calc(${p} - 1.5px)`, `transparent calc(${p} - 1.5px)`, `transparent calc(${p} + 1.5px)`, `#000 calc(${p} + 1.5px)`); } g.push('#000 100%'); b.style.maskImage = b.style.webkitMaskImage = `linear-gradient(90deg, ${g.join(', ')})`;
}
function filmHud(dt) {
  const S = FILM.S, el = FILM.el; S.idle += dt; if (S.idle > 2.6 && !S.paused) el.classList.add('idle'); else if (S.paused) el.classList.remove('idle');
  el.querySelector('#fProg i').style.width = S.T / S.total * 100 + '%'; let c = null; for (const x of S.ch) if (x.i <= S.i) c = x; const n = (c ? L(...c.n) : '') + ' · ' + voyNow(); { const s = S.shots[S.i].voy, h = s.k === 'lv' && !(s.dive && S.t < s.d * 0.8); const h2 = s.k === 'ld' && !s.rise && s.hud !== false; lvHud(h, h ? s.tm(F_cl(S.t, 0, s.d)) : 0); if (h2) ldHud(true, s.tm(F_cl(S.t, 0, s.d)), s); el.classList.toggle('lvh', h || h2); el.querySelector('#fStay').classList.toggle('hidden', s.k === 'lv'); } const e = el.querySelector('#fChap'); if (e.textContent !== n) e.textContent = n;
}
function filmCaption(sh) {
  const c = FILM.el.querySelector('#cineCap'), a = FILM.el.querySelector('#fAt'), cp = sh && sh.cap ? L(...sh.cap) : '';
  /* 舊字幕留在原位淡出,完全消失後才換上新的:排版不會動,兩句也不會疊在一起 */
  const html = cp ? `<p class="${sh.who ? 'q' : ''}">${sh.who ? `<small>${esc(L(...sh.who))}</small>` : ''}${esc(cp)}${sh.more ? `<em>${esc(L(...sh.more))}</em>` : ''}</p>` : '', p = c.firstElementChild; clearTimeout(FILM.capT);
  if (!sh || !p || !p.offsetWidth) c.innerHTML = html; else { if (!p.classList.contains('out')) { p.style.setProperty('--o', getComputedStyle(p).opacity); p.classList.add('out'); } FILM.capT = setTimeout(() => { c.innerHTML = html; }, 620); }
  const at = sh && sh.at ? L(...sh.at) : ''; if (a.dataset.v !== at) { a.dataset.v = at; a.innerHTML = at ? `<span>${esc(at)}</span>` : ''; }
}
function filmTitle(sh) { const t = FILM.el.querySelector('#fTitle'); t.innerHTML = sh.title ? `<div style="animation-duration:${sh.d}s"><h2>${esc(L(...sh.title[0]))}</h2>${sh.title[1] ? `<p>${esc(L(...sh.title[1]))}</p>` : ''}</div>` : ''; }

/* ---------- 聲音:全部即時合成(沒有音檔)。引擎低頻、氣流、無線電提示音、柔和的和弦鋪底 ---------- */
const F_CH = {   // 和弦(MIDI 音高)
  calm: [[48, 55, 64, 71], [45, 52, 60, 67], [41, 53, 60, 69], [43, 55, 62, 69]], awe: [[50, 57, 66, 73], [47, 54, 62, 69], [43, 55, 62, 66], [45, 57, 64, 69]],
  tense: [[38, 45, 53, 60], [38, 46, 53, 58], [36, 43, 51, 58], [37, 44, 52, 57]], lone: [[45, 60, 64, 71], [41, 57, 60, 67], [40, 55, 59, 66], [45, 57, 64, 72]], rise: [[41, 53, 60, 69], [43, 55, 62, 71], [45, 57, 64, 72], [48, 60, 67, 76]],
};
function filmSndStart() {
  if (FILM.snd) filmSndStop(); const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    const c = new AC(), out = c.createGain(), lim = c.createDynamicsCompressor(); out.gain.value = FILM.mute ? 0 : 0.8; lim.threshold.value = -14; lim.ratio.value = 6; out.connect(lim).connect(c.destination);
    const N = c.sampleRate * 3, nb = c.createBuffer(1, N, c.sampleRate), nd = nb.getChannelData(0); let br = 0; for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; br = (br + 0.02 * w) / 1.02; nd[i] = br * 3.2 * 0.6 + w * 0.12; }
    const ir = c.createBuffer(2, c.sampleRate * 3.4, c.sampleRate); for (let q = 0; q < 2; q++) { const d = ir.getChannelData(q); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
    const rev = c.createConvolver(); rev.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.34; rev.connect(wet).connect(out);
    const chan = (type, f, qv) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = qv; g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(0, Math.random() * 2); return { g, fl }; };
    const mus = c.createGain(); mus.gain.value = 0.55; const mf = c.createGain(); mf.gain.value = 0; mus.connect(mf); mf.connect(out); mf.connect(rev);   // mf = 整部的淡入淡出
    FILM.snd = { c, out, rev, mus, mf, t0: null, nb, rum: chan('lowpass', 95, 0.6), hiss: chan('bandpass', 1800, 0.5), wind: chan('bandpass', 420, 0.8), next: 0, k: 0, mood: '' }; if (c.state === 'suspended') c.resume().catch(() => {});
  } catch (e) { FILM.snd = null; }
}
function filmSndStop() { const s = FILM.snd; FILM.snd = null; if (s) { s.out.gain.setTargetAtTime(0, s.c.currentTime, 0.45); setTimeout(() => s.c.close().catch(() => {}), 2600); } }   // 離開時也是漸漸消失
function filmSndPause(p) { const s = FILM.snd; if (s) (p ? s.c.suspend() : s.c.resume()).catch(() => {}); }
const F_FADE = [4.5, 7];   // 音樂淡入、淡出秒數
const F_hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
function filmTone(m, t, a, h, r, g, type = 'sine', lp = 1200, dst) { const s = FILM.snd, o = s.c.createOscillator(), e = s.c.createGain(), f = s.c.createBiquadFilter(); o.type = type; o.frequency.value = F_hz(m); f.type = 'lowpass'; f.frequency.value = lp; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.setValueAtTime(g, t + a + h); e.gain.exponentialRampToValueAtTime(0.0001, t + a + h + r); o.connect(f).connect(e).connect(dst || s.mus); o.start(t); o.stop(t + a + h + r + 0.05); return o; }
function filmSndShot(sh) {
  const s = FILM.snd; if (!s) return; const now = s.c.currentTime; if (sh.mus != null && sh.mus !== s.mood) { s.mood = sh.mus; s.next = now + 0.05; s.k = 0; }
  const S = sh.snd || {}; for (const b of [].concat(S.beep ?? [])) { const o = filmTone(97.5, now + b, 0.005, 0.24, 0.02, 0.035, 'sine', 4000, s.out); o.frequency.value = 2525; }   // 阿波羅通話的 Quindar 提示音
  for (const b of [].concat(S.boom ?? [])) { const v = sh.voy; if (v && v.k === 'ld' && v.tm && [...ldEvs(v.D), 0].some((q) => Math.abs((v.tm(b) - v.D.td) / 1000 - q) < 1.6)) continue;   /* 分離不出聲;觸地的聲音跟著時刻響(ldTouch) */ filmBoom(s, now + b); }
}
/* 低沉的撞擊聲 */
function filmBoom(s, t) {
  { const n = s.c.createBufferSource(), f = s.c.createBiquadFilter(), g = s.c.createGain(); n.buffer = s.nb; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(60, t + 1.6); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 2.4); n.connect(f).connect(g).connect(s.out); g.connect(s.rev); n.start(t); n.stop(t + 2.5); }
}
function filmSndTick() {
  const s = FILM.snd, S = FILM.S; if (!s || S.paused) return; const sh = S.shots[S.i], q = sh.snd || {}, u = F_cl(S.t / sh.d), now = s.c.currentTime, v = (x) => (typeof x === 'function' ? x(u, S.t) : x || 0);
  s.rum.g.gain.setTargetAtTime(v(q.rum) * 1.5, now, 0.18); s.hiss.g.gain.setTargetAtTime(v(q.hiss) * 0.16, now, 0.15); s.wind.g.gain.setTargetAtTime(v(q.wind) * 0.4, now, 0.4);
  lvSnd();
  if (s.t0 == null) s.t0 = now; s.mf.gain.setTargetAtTime(F_sm((now - s.t0) / F_FADE[0]) * F_sm((S.total - S.T - 0.6) / F_FADE[1]), now, 0.12);   // 開始時漸漸出來,結束前漸漸消失
  const C = F_CH[s.mood]; if (!C || now < s.next - 0.25) return;
  const t = Math.max(now, s.next), ch = C[s.k % C.length], len = s.mood === 'tense' ? 4.2 : 6.4;
  ch.forEach((m, j) => { filmTone(m, t + j * 0.05, 1.9, len - 1.4, 3.2, j ? 0.05 : 0.085, j ? 'triangle' : 'sine', s.mood === 'awe' || s.mood === 'rise' ? 1100 : 720); filmTone(m + 0.07, t + j * 0.05, 2.4, len - 1.8, 3, 0.022, 'triangle', 800); });
  if (s.mood === 'tense') for (let j = 0; j < 8; j++) filmTone(ch[0], t + j * len / 8, 0.01, 0.06, 0.28, 0.085, 'triangle', 260); else { const P = [2, 3, 1, 3, 2]; for (let j = 0; j < (s.mood === 'lone' ? 2 : 4); j++) filmTone(ch[P[(j + s.k) % 5]] + 12, t + 0.8 + j * len / (s.mood === 'lone' ? 2 : 4), 0.02, 0.05, 2.6, 0.03, 'sine', 2600); }
  s.next = t + len; s.k++;
}
