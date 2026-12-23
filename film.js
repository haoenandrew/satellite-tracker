/* film.js — 任務重播引擎:把任務拆成有分鏡的場景,和軌跡、數據同步(film_map.js),隨時可以暫停、環繞、切到 3D 軌跡、跳到任何時刻。
 * 一部片 = 一串鏡頭 shots[]。每個鏡頭是「時間的純函數」:f(u, t, s) 依進度 u(0–1)與秒數 t 擺好整個場景,沒有累積狀態,
 * 所以可以任意跳段、倒回,轉場時前後兩個鏡頭也能同時算圖疊化。
 *   { set:'moon', d:秒, f(u,t,s), cam:{k:[[u,位置,看向,視角,傾斜]...], ease, hand, shake} 或函數, cap:[中,英], who:[中,英](誰說的), at:[時間地點],
 *     via:'cut|dis|black|white', vd:轉場秒數, ch:[章節名], title:[大標,副標], mus:'calm|awe|tense|lone|rise', snd:{rum,hiss,wind,beep,boom}, exp:曝光 }
 * 每個鏡頭有 m:[起,止] = 任務時刻(單位由 S.N 決定,見 film_map.js);沒有 m 的鏡頭(控制中心等)沿用上一幕。
 * 場景(sets)與零件在 film_sets.js;劇本都在 voyage_*.js(直接在太陽系模式裡播)。
 * 算圖借用太陽系的 WebGL(SOL.r):先畫到 HDR 緩衝,再做光暈、ACES 色調、暗角、顆粒與疊化。單位由各場景自定。 */
const FILM = { on: false, S: null, el: null, rt: null, sets: {}, defs: {}, films: {}, snd: null, mute: false, q: { s: 1, ms: 4 } };
try { FILM.mute = localStorage.getItem('filmMute') === '1'; } catch {}
const F_cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), F_sm = (x) => { x = F_cl(x); return x * x * (3 - 2 * x); }, F_mix = (a, b, u) => a + (b - a) * u;
const F_st = (a, b, x) => F_sm((x - a) / (b - a));                                   // 0→1 的平滑階梯
const F_hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const F_wob = (t, s) => Math.sin(t * 1.3 + s) * 0.5 + Math.sin(t * 2.17 + s * 2.3) * 0.3 + Math.sin(t * 3.71 + s * 4.1) * 0.2;   // 手持晃動
const F_EASE = { lin: (x) => x, io: F_sm, in: (x) => x * x, out: (x) => 1 - (1 - x) * (1 - x), soft: (x) => x * 0.35 + F_sm(x) * 0.65 };
const F_GLSL_NOISE = `
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;

/* ---------- 後製:HDR 緩衝 → 光暈 → 合成 ---------- */
function filmPost() {
  if (FILM.post) return FILM.post;
  const P = (FILM.post = { sc: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) });
  P.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); P.q.frustumCulled = false; P.sc.add(P.q);
  const V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: f, depthTest: false, depthWrite: false });
  P.bright = M({ t: { value: null }, x: { value: 1 } }, 'varying vec2 v;uniform sampler2D t;uniform float x;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(24.))*x;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.9,l),1.);}');
  P.blur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
  P.comp = M({ a: { value: null }, b: { value: null }, mx: { value: 0 }, b0: { value: null }, b1: { value: null }, b2: { value: null }, ea: { value: 1 }, eb: { value: 1 }, fade: { value: 0 }, fc: { value: new THREE.Color(0) }, tm: { value: 0 }, asp: { value: 1.6 }, tint: { value: new THREE.Color(1, 1, 1) }, bl: { value: 1 } }, `
    varying vec2 v;uniform sampler2D a,b,b0,b1,b2;uniform float mx,ea,eb,fade,tm,asp,bl;uniform vec3 fc,tint;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec3 c=min(texture2D(b,v).rgb,vec3(40.))*eb;if(mx<1.)c=mix(min(texture2D(a,v).rgb,vec3(40.))*ea,c,mx);
      c+=(texture2D(b0,v).rgb*.55+texture2D(b1,v).rgb*.5+texture2D(b2,v).rgb*.55)*bl;
      vec2 q=(v-.5)*vec2(min(asp,1.8)/1.8,1.);c*=1.-.55*smoothstep(.28,.82,length(q));
      c=aces(c*tint*.92);c=mix(c,fc,fade);c=pow(c,vec3(1./2.2));c+=(h(v*917.+fract(tm))-.5)*.022;gl_FragColor=vec4(c,1.);}`);
  return P;
}
/* 畫質階梯:播放時量每格時間,跟不上 30 fps 就往下一階(記住給下次用) */
const F_Q = [{ s: 1.4, ms: 4 }, { s: 1, ms: 4 }, { s: 1, ms: 2 }, { s: 0.8, ms: 2 }, { s: 0.66, ms: 2 }, { s: 0.52, ms: 0 }];
function filmQuality(l) { l = F_cl(l, 0, F_Q.length - 1); FILM.ql = l; const q = F_Q[l]; FILM.q = { s: Math.min(q.s, Math.max(1, SOL.r.getPixelRatio())), ms: q.ms }; if (l < 1 && FILM.q.s <= 1) FILM.ql = 1; try { localStorage.setItem('filmQ', FILM.ql); } catch {} }
function filmPace(dt) { const S = FILM.S; if (S.def.solar) return; if (document.hidden || S.paused || dt >= 0.099) { S.pn = S.pt = 0; return; } S.pn = (S.pn || 0) + 1; S.pt = (S.pt || 0) + dt; if (S.pn >= 36) { const a = S.pt / S.pn; S.pn = S.pt = 0; if (a > 1 / 28 && FILM.ql < F_Q.length - 1) filmQuality(FILM.ql + (a > 1 / 15 ? 2 : 1)); } }
function filmRT() {
  const Q = FILM.q, w = Math.max(320, Math.round(innerWidth * Q.s)), h = Math.max(200, Math.round(innerHeight * Q.s));
  if (FILM.rt && FILM.rt.w === w && FILM.rt.h === h && FILM.rt.ms === Q.ms) return FILM.rt;
  filmRTfree(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const full = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Q.ms }), R = (FILM.rt = { w, h, ms: Q.ms, a: full(), b: full(), m: [] });
  for (const k of [4, 8, 20]) R.m.push([0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), o)));
  return R;
}
function filmRTfree() { const R = FILM.rt; if (!R) return; R.a.dispose(); R.b.dispose(); R.m.flat().forEach((x) => x.dispose()); FILM.rt = null; }

/* ---------- 鏡頭 ---------- */
function filmCam(sh, u, t) {
  let c = sh.cam; if (typeof c === 'function') c = c(u, t, sh);
  if (!c.k) return c;
  const K = c.k, e = (F_EASE[c.ease || 'soft'])(F_cl(u)), n = K.length; let i = 0; while (i < n - 2 && e > K[i + 1][0]) i++;
  const A = K[Math.max(0, i - 1)], B = K[i], C = K[Math.min(n - 1, i + 1)], D = K[Math.min(n - 1, i + 2)], x = F_cl((e - B[0]) / Math.max(1e-6, C[0] - B[0]));
  const cr = (a, b, d, f) => (n < 3 ? b + (d - b) * x : 0.5 * (2 * b + (d - a) * x + (2 * a - 5 * b + 4 * d - f) * x * x + (3 * b - a - 3 * d + f) * x * x * x));
  const v3 = (j) => [0, 1, 2].map((q) => cr(A[j][q], B[j][q], C[j][q], D[j][q])), g = (j, d) => cr(A[j] ?? d, B[j] ?? d, C[j] ?? d, D[j] ?? d);
  return { p: v3(1), l: v3(2), f: g(3, 40), r: g(4, 0), hand: c.hand, shake: c.shake, up: c.up };
}
function filmApplyCam(cam, c, t) {
  const S = FILM.S, d = Math.hypot(c.p[0] - c.l[0], c.p[1] - c.l[1], c.p[2] - c.l[2]) || 1, hd = (c.hand ?? 0.5) * 0.006 * d, sk = (typeof c.shake === 'number' ? c.shake : 0) * 0.012 * d;
  cam.up.set(...(c.up || [0, 1, 0])); cam.position.set(c.p[0], c.p[1], c.p[2]);
  const j = (n) => F_wob(t * 0.55, n) * hd + (sk ? (F_hash(Math.floor(t * 30) + n) - 0.5) * 2 * sk : 0);
  const l = new THREE.Vector3(c.l[0] + j(1), c.l[1] + j(2), c.l[2] + j(3));
  let zf = 1;
  if (S.look[0] || S.look[1] || S.zoom !== 1) {                                     // 使用者拖曳 / 滾輪:繞著主角轉、拉近拉遠;窗邊與室內改成轉頭
    const st = S.set, orbit = st !== FILM.sets.mocr && (st === FILM.sets.ascent || st.H || d > 2.2);
    if (orbit) {
      const c0 = new THREE.Vector3(...c.l), v = cam.position.clone().sub(c0), y = new THREE.Vector3(0, 1, 0), el = Math.asin(F_cl(v.y / v.length(), -1, 1)), r = new THREE.Vector3().crossVectors(y, v).normalize();
      v.applyAxisAngle(r, -(F_cl(el - S.look[1] * 2, -1.45, 1.45) - el)).applyAxisAngle(y, S.look[0] * 3).multiplyScalar(S.zoom); cam.position.copy(c0).add(v);
      if (st.H) cam.position.y = Math.max(cam.position.y, st.H(cam.position.x, cam.position.z) + 0.35); else if (st.floor != null) cam.position.y = Math.max(cam.position.y, st.floor);
    } else { const v = l.clone().sub(cam.position), r = new THREE.Vector3().crossVectors(v, cam.up).normalize(); v.applyAxisAngle(cam.up, S.look[0]).applyAxisAngle(r, S.look[1]); l.copy(cam.position).add(v); zf = F_cl(S.zoom, 0.35, 1.5); }
  }
  let vt = Math.tan((c.f || 40) * Math.PI / 360) * zf; const asp = cam.aspect; if (asp < 1.6) vt *= Math.pow(1.6 / asp, 0.72);   // 直立手機:視角放寬,主角才不會被切掉
  cam.fov = Math.atan(vt) * 360 / Math.PI; cam.near = c.near || d * 0.002 * Math.min(1, S.zoom); cam.far = c.far || 1e7; if (S.N && innerWidth > 900) cam.setViewOffset(innerWidth, innerHeight, 60, 0, innerWidth, innerHeight); else cam.clearViewOffset();   // 右側有資料面板,主角稍微往左
  cam.updateProjectionMatrix(); cam.lookAt(l); if (c.r) cam.rotateZ(c.r); cam.updateMatrixWorld(true);
}
function filmDraw(i, t, target) {
  const S = FILM.S, sh = S.shots[i], set = filmSet(sh.set), u = F_cl(t / sh.d); if (set.solar) { S.set = set; return voyDraw(sh, t, target); }   // 直接用太陽系模式的場景(voyage.js)
  if (!S.camObj) S.camObj = new THREE.PerspectiveCamera(40, 1.6, 0.1, 1e7);
  const cam = S.camObj; cam.aspect = innerWidth / innerHeight; S.set = set; set.cam = cam; set.reset(); set.t = t; const c = filmCam(sh, u, t); set.c = c;
  if (sh.zm) c.p = c.p.map((v, k) => c.l[k] + (v - c.l[k]) * sh.zm);                                            // 小型主角:鏡頭靠近一點
  if (sh.gnd && set.H) { const h = set.H(sh.gnd[0], sh.gnd[1]); c.p = [c.p[0], c.p[1] + h, c.p[2]]; c.l = [c.l[0], c.l[1] + h, c.l[2]]; }      // 地面鏡頭:高度跟著主角腳下的地形
  if (sh.f) sh.f(u, t, set, c); filmApplyCam(cam, c, t); if (set.tick) set.tick(t, cam, u, S.T); if (sh.after) sh.after(u, t, set, cam);
  set.scene.updateMatrixWorld(true); SOL.r.setRenderTarget(target); SOL.r.setClearColor(set.bg || 0, 1); SOL.r.clear(); SOL.r.render(set.scene, cam);
  return sh.exp == null ? 1 : typeof sh.exp === 'function' ? sh.exp(u, t) : sh.exp;
}
function filmSet(n) { return FILM.sets[n] || (FILM.sets[n] = FILM.defs[n]()); }
/* 場景的基底:reset() 把所有登記的物件藏起來,鏡頭自己 show 需要的 */
function filmStage(o) {
  const scene = new THREE.Scene(), s = Object.assign({ scene, all: [], reset() { for (const x of s.all) x.visible = false; }, add(x, keep) { scene.add(x); if (!keep) { x.visible = false; s.all.push(x); } return x; }, show(...a) { for (const x of a) if (x) x.visible = true; } }, o);
  s.M = {}; s.made = (n, f) => { if (!s.M[n]) s.M[n] = s.add(f()); const c = s.M[n]; c.visible = true; return c; }; s.prop = (n, len, env) => s.made('p_' + n, () => fSized(n, len, env, false));   // 需要時才建立的道具
  if (JRN.env) scene.environment = JRN.env; return s;
}

/* ---------- 播放 ---------- */
const filmHas = (key) => !!FILM.films[key];
function filmStart(key, after) {
  const def = FILM.films[key]; if (!def || !SOL.ready) return false;
  if (FILM.ql == null) { let l = innerWidth <= 760 ? 3 : 1; try { const v = localStorage.getItem('filmQ'); if (v != null) l = +v; else { const g = SOL.r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; if (/Intel|SwiftShader|Basic Render/i.test(n)) l = 3; else if (/NVIDIA|Radeon RX|Apple M/i.test(n)) l = 0; } } catch {} filmQuality(l); }
  filmStop(true); if (typeof evStop === 'function') evStop(false); if (FREE.on) solFreeToggle(false); if (S5.hist) solHistStop(false); if (S5.tool) solTool(null); solCinemaClear();
  const S = (FILM.S = { key, def, shots: [], i: 0, t: 0, T: 0, paused: false, end: false, look: [0, 0], zoom: 1, vt: 0, vx: 0, touch: 99, drag: 0, wait: true, idle: 0, after });
  FILM.on = true; if (def.solar) SOL.el.classList.add('voy-on'); else SOL.el.classList.add('jrn-on', 'film-on'); SOL.scene.visible = !!def.solar; if (def.solar) voyEnter(); solTheatreSync(); filmUi(); filmView(0, true); filmCaption(null); FILM.el.querySelector('#fTitle').innerHTML = '';
  S.shadow = SOL.r.shadowMap.enabled; if (!def.solar) { SOL.r.shadowMap.enabled = true; SOL.r.shadowMap.type = THREE.PCFSoftShadowMap; }
  FILM.el.classList.add('load');
  (async () => {
    await jrnEnsureEnv(null); if (def.pre) await Promise.all([def.pre(), EV.data || evLoad()]); if (FILM.S !== S) return; const shots = def.make().filter(Boolean); await filmAssets(def.need || []);
    if (FILM.S !== S) return; if (def.ready) await def.ready(); if (FILM.S !== S) return; S.shots = shots; let T = 0; for (const x of shots) { x.T0 = T; T += x.d; } S.total = T;
    if (def.nav) await Promise.all([JRN.data || jrnLoad(), EV.data || evLoad()]); if (FILM.S !== S) return; S.N = def.nav ? def.nav() : null; if (S.N) { if (S.N.kind === 'moon') fMoonTimes(S.N, shots); filmTimes(S); FILM.el.querySelector('#fNote').textContent = S.N.note; } FILM.el.classList.toggle('nomap', !S.N);
    S.ch = shots.map((x, i) => (x.ch ? { i, n: x.ch, T: x.T0 } : null)).filter(Boolean); filmProg();
    /* 先把場景建好、每個鏡頭試算一格(編譯 shader、上傳貼圖),播放中才不會卡頓 */
    const lt = FILM.el.querySelector('.f-load span'), tiny = new THREE.WebGLRenderTarget(64, 40, { type: THREE.HalfFloatType });
    for (const s of Object.values(FILM.sets)) if (JRN.env && !s.noEnv) s.scene.environment = JRN.env;
    const seen = new Set(), first = [], rest = []; shots.forEach((x, i) => { if (i < 3 || !seen.has(x.set)) first.push(i); else rest.push(i); seen.add(x.set); });   // 先準備開頭與每個佈景,其餘邊播邊預熱
    for (let q = 0; q < first.length; q++) { const i = first[q], set = filmSet(shots[i].set); if (JRN.env && !set.noEnv) set.scene.environment = JRN.env; (def.solar ? voyWarm(i) : filmDraw(i, shots[i].d * 0.55, tiny)); lt.textContent = (def.solar ? L('準備出發… ', 'Getting ready… ') : L('準備放映… ', 'Getting ready… ')) + Math.round((q + 1) / first.length * 100) + '%'; await new Promise((r) => setTimeout(r, 0)); if (FILM.S !== S) { tiny.dispose(); return; } }
    S.warm = rest; S.tiny = tiny; if (S.N && !def.solar) S.warm.push(-1); SOL.r.setRenderTarget(null); if (def.solar) { SOL.r.setClearColor(0, 1); voyFrom(); } S.wait = false; FILM.el.classList.remove('load'); filmSndStart(); filmEnter(0);
  })().catch((e) => { console.error(e); if (FILM.S === S) { filmStop(); setStatus(L('影片載入失敗', 'Could not load the film'), 5000); } });
  return true;
}
function filmStop(silent) {
  if (!FILM.on) return; FILM.on = false; const S = FILM.S; FILM.S = null; if (S.tiny) S.tiny.dispose(); filmSndStop();
  SOL.el.classList.remove('jrn-on', 'film-on', 'voy-on'); FILM.el.classList.add('hidden'); SOL.scene.visible = true; SOL.r.setRenderTarget(null); SOL.r.shadowMap.enabled = !!S.shadow; SOL.r.shadowMap.autoUpdate = true;
  for (const s of Object.values(FILM.sets)) { if (s.solar) continue; s.scene.environment = null; jrnDisposeObj(s.scene); } FILM.sets = {}; filmRTfree(); SOL.r.setClearColor(0x000000, 1); if (S.def.solar) voyLeave(S.stay); else SOL.view.snap = true;
  if (!silent) { solTheatreSync(); if (SOL.sel) solInfoRender(); }
}
function filmEnter(i) { const S = FILM.S; S.i = i; S.t = 0; S.cap = null; const sh = S.shots[i]; filmCaption(sh); filmTitle(sh); filmSndShot(sh); }
function filmSeek(i) { const S = FILM.S; if (!S || S.wait) return; i = F_cl(i, 0, S.shots.length - 1); S.end = false; S.cutIn = true; filmPause(false); filmEnter(i); S.T = S.shots[i].T0; }
function filmPause(p) { const S = FILM.S; S.paused = p; icPlay(FILM.el.querySelector('#fPlay'), p); filmSndPause(p); FILM.el.classList.toggle('pz', p); }
function filmFrame(dt) {
  const S = FILM.S; if (!S || S.wait) return;
  if (!S.paused) { S.t += dt; S.T += dt; }
  const sh = S.shots[S.i];
  if (S.t >= sh.d) { if (S.i < S.shots.length - 1) { const o = S.t - sh.d; S.cutIn = false; filmEnter(S.i + 1); S.t = o; } else if (S.def.solar) { S.t = sh.d; S.look = [0, 0]; S.zoom = 1; filmRender(); voyQuit(false); return; } else if (!S.end) { S.end = true; S.t = sh.d; filmPause(true); FILM.el.classList.add('fin'); if (S.after) { const f = S.after; filmStop(true); f(); return; } } }
  if (sh.caps) { const u = S.t / sh.d, c = S.end ? S.cap : sh.caps.find((x) => u >= x[0] && u < x[1]) || null; if (c !== S.cap) { S.cap = c; filmCaption({ cap: c && c[2], who: c && c[3], more: c && c[4], at: sh.at }); } }   // 一幕裡的多段旁白
  if (S.end) FILM.el.classList.add('fin'); else FILM.el.classList.remove('fin');
  S.touch += dt; if (!S.dragging && !S.paused && S.touch > 3) { const k = Math.exp(-dt * 1.4); S.look[0] *= k; S.look[1] *= k; S.zoom = Math.exp(Math.log(S.zoom) * k); if (Math.abs(S.look[0]) + Math.abs(S.look[1]) + Math.abs(S.zoom - 1) < 1e-3) { S.look = [0, 0]; S.zoom = 1; } }   // 放手 3 秒後慢慢回到導演鏡頭;暫停時不動
  S.vx += (S.vt - S.vx) * (1 - Math.exp(-dt * 6)); if (Math.abs(S.vt - S.vx) < 0.004) S.vx = S.vt;
  if (S.N) { const m = filmM(S), r = S.N.m1 - S.N.m0; if (S.md == null) S.md = m; S.md += (m - S.md) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(m - S.md) < r * 1e-7) S.md = m; }
  if (S.warm && (S.wn = (S.wn || 0) + 1) % 7 === 0) { const i = S.warm.shift(); if (i == null) { S.warm = null; S.tiny.dispose(); } else { if (i < 0) filmTrackDraw(S.N.m0, S.tiny); else if (S.def.solar) voyWarm(i); else filmDraw(i, S.shots[i].d * 0.55, S.tiny); SOL.r.setRenderTarget(null); S.pn = S.pt = 0; } }
  filmHud(dt); filmSndTick(); filmPace(dt);
}
function filmRender() {
  const S = FILM.S, r = SOL.r; if (!S) return; if (S.wait) { r.setRenderTarget(null); r.setClearColor(0, 1); r.clear(); return; }
  if (S.def.solar) { voyDraw(S.shots[S.i], S.t); return; }   // 航程導覽:和太陽系模式一樣直接畫到螢幕(同解析度、同反鋸齒),不經過後製緩衝
  const P = filmPost(), R = filmRT(), U = P.comp.uniforms, sh = S.shots[S.i], via = S.cutIn ? 'cut' : sh.via || 'cut', vd = sh.vd || (via === 'dis' ? 1.4 : 0.9);
  const env = JRN.env; for (const s of Object.values(FILM.sets)) if (env && !s.noEnv && s.scene.environment !== env) s.scene.environment = env;
  r.shadowMap.autoUpdate = FILM.ql < 3 || (S.fn = (S.fn || 0) + 1) % 2 === 0 || S.lastI !== S.i || S.t < vd; S.lastI = S.i;
  U.eb.value = S.vx >= 1 ? 1 : filmDraw(S.i, S.t, R.b); U.mx.value = 1; U.fade.value = 0;
  if (S.i > 0 && via === 'dis' && S.t < vd && S.vx < 1) { U.mx.value = F_sm(S.t / vd); U.ea.value = filmDraw(S.i - 1, S.shots[S.i - 1].d + S.t, R.a); }
  if (S.vx > 0) { U.ea.value = 1; filmTrackDraw(S.md ?? S.N.m0, R.a); if (S.vx >= 1) { U.mx.value = 0; U.eb.value = 0.0001; } else U.mx.value = 1 - F_sm(S.vx); }   // 切到 3D 軌跡
  if (S.vx < 0.5 && (via === 'black' || via === 'white')) { if (S.t < vd) U.fade.value = 1 - F_sm(S.t / vd); U.fc.value.set(via === 'white' ? 0xffffff : 0); }
  const nx = S.shots[S.i + 1], nv = nx && (nx.via === 'black' || nx.via === 'white') ? nx.via : null, od = nx ? (nx.vd || 0.9) * 0.8 : 1.6;
  if (nv && S.vx < 0.5 && S.t > sh.d - od) { U.fade.value = Math.max(U.fade.value, F_sm((S.t - sh.d + od) / od)); U.fc.value.set(nv === 'white' ? 0xffffff : 0); }
  const pass = (m, t) => { P.q.material = m; r.setRenderTarget(t); r.render(P.sc, P.cam); };
  P.bright.uniforms.t.value = S.vx >= 0.5 ? R.a.texture : R.b.texture; P.bright.uniforms.x.value = S.vx >= 0.5 ? 1 : U.eb.value; pass(P.bright, R.m[0][0]);
  R.m.forEach(([a, b], k) => { if (k) { P.blur.uniforms.t.value = R.m[k - 1][0].texture; P.blur.uniforms.d.value.set(0, 0); pass(P.blur, a); } for (let q = 0; q < 2; q++) { P.blur.uniforms.t.value = a.texture; P.blur.uniforms.d.value.set((1 + q) / a.width, 0); pass(P.blur, b); P.blur.uniforms.t.value = b.texture; P.blur.uniforms.d.value.set(0, (1 + q) / a.height); pass(P.blur, a); } });
  U.a.value = R.a.texture; U.b.value = R.b.texture; U.b0.value = R.m[0][0].texture; U.b1.value = R.m[1][0].texture; U.b2.value = R.m[2][0].texture; U.tm.value = S.T; U.asp.value = innerWidth / innerHeight; U.tint.value.set(...((S.vx < 0.5 && sh.tint) || [1, 1, 1])); U.bl.value = S.vx >= 0.5 ? 0.8 : sh.bloom ?? 1;
  pass(P.comp, null);
}

/* ---------- 介面:寬銀幕黑邊、字幕、片名、控制列 ---------- */
function filmUi() {
  let el = FILM.el;
  if (!el) {
    el = FILM.el = document.createElement('div'); el.id = 'film';
    el.innerHTML = `<i class="f-bar b"></i><div id="fLabs"></div><div id="fTitle"></div><div id="fAt"></div><div id="fSide"><canvas id="fMapC"></canvas><div id="fTel"></div><div class="f-act"><button type="button" id="fView"></button><button type="button" id="fGo"></button></div><small id="fNote"></small></div><div id="cineCap" aria-live="polite"></div><div class="f-load"><i></i><span></span></div>
      <div class="f-end"><button type="button" id="fAgain"></button><button type="button" id="fDone"></button></div>
      <div class="f-ctl"><div id="fProg" role="slider" tabindex="0"><div class="pb"><i></i></div></div><div class="f-row"><button type="button" id="fPlay"></button><button type="button" id="fPrev"></button><button type="button" id="fNext"></button><b id="fName"></b><span id="fChap"></span><button type="button" id="fStay" class="hidden"></button><button type="button" id="fMute"></button><button type="button" id="fX"></button></div></div>`;
    SOL.el.appendChild(el); const q = (s) => el.querySelector(s);
    q('#fPlay').onclick = () => { const S = FILM.S; if (S.end) filmSeek(0); else filmPause(!S.paused); }; q('#fX').onclick = q('#fDone').onclick = () => { solTheatreCancel(); filmStop(false); }; q('#fAgain').onclick = () => filmSeek(0);
    q('#fMute').onclick = () => { FILM.mute = !FILM.mute; try { localStorage.setItem('filmMute', FILM.mute ? '1' : '0'); } catch {} filmMuteUi(); };
    const chap = (d) => { const S = FILM.S; if (!S || S.wait) return; const C = S.ch, c = C.findIndex((x, k) => x.i <= S.i && (!C[k + 1] || C[k + 1].i > S.i)), n = d > 0 ? C[c + 1] : S.T - C[c].T > 3 ? C[c] : C[Math.max(0, c - 1)]; if (n) filmSeek(n.i); };
    q('#fPrev').onclick = () => chap(-1); q('#fNext').onclick = () => chap(1);
    q('#fStay').onclick = () => voyQuit(false); q('#fView').onclick = () => filmView(FILM.S.vt ? 0 : 1); q('#fGo').onclick = filmGo; const mp = q('#fMapC'); let md = false; mp.onpointerdown = (e) => { md = true; mp.setPointerCapture(e.pointerId); filmMapPick(e); }; mp.onpointermove = (e) => { if (md) filmMapPick(e); }; mp.onpointerup = mp.onpointercancel = () => { md = false; };
    const jump = (e) => { const S = FILM.S; if (!S || S.wait) return; const r = q('#fProg').getBoundingClientRect(), T = F_cl((e.clientX - r.left) / r.width) * S.total; let i = 0; while (i < S.shots.length - 1 && S.shots[i + 1].T0 <= T) i++; filmSeek(i); S.t = Math.min(T - S.shots[i].T0, S.shots[i].d - 0.1); S.T = S.shots[i].T0 + S.t; };
    q('#fProg').onclick = jump; q('#fProg').onkeydown = (e) => { if (e.key === 'ArrowRight') chap(1); if (e.key === 'ArrowLeft') chap(-1); };
    const wake = (e) => { if (FILM.S) FILM.S.idle = 0; el.classList.remove('idle'); if (e && e.type === 'pointerdown' && FILM.snd && FILM.snd.c.state === 'suspended' && FILM.S && !FILM.S.paused) FILM.snd.c.resume().catch(() => {}); }; let d = null;
    const P2 = new Map(), gap = () => { const [a, b] = [...P2.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, zoom = (k) => { const S = FILM.S; if (!S) return; S.touch = 0; if (S.vt) S.tv.z = F_cl(S.tv.z * k, 0.03, 6); else S.zoom = S.def.solar ? F_cl(S.zoom * k, 0.05, 1e6) : F_cl(S.zoom * k, 0.35, 5); };
    el.addEventListener('pointermove', (e) => { wake(); const S = FILM.S; if (P2.has(e.pointerId)) { const g0 = P2.size === 2 ? gap() : 0; P2.set(e.pointerId, [e.clientX, e.clientY]); if (P2.size === 2) { zoom(g0 / Math.max(20, gap())); d = null; return; } } if (!d || !S) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; S.touch = 0; if (S.vt) { S.tv.az = d.l[0] - dx * 0.005; S.tv.el = F_cl(d.l[1] + dy * 0.004, -2, 1.2); } else { S.look[0] = d.l[0] - dx * 0.0018; S.look[1] = F_cl(d.l[1] - dy * 0.0014, -0.75, 0.75); } });
    el.addEventListener('pointerdown', (e) => { wake(e); if (e.target.closest('button,#fProg,#fSide') || !FILM.S) return; const S = FILM.S; P2.set(e.pointerId, [e.clientX, e.clientY]); d = { x: e.clientX, y: e.clientY, l: S.vt ? [S.tv.az || 0, S.tv.el || 0] : [...S.look], t: performance.now() }; S.dragging = true; el.setPointerCapture(e.pointerId); });
    el.addEventListener('wheel', (e) => { e.preventDefault(); wake(); zoom(Math.exp(e.deltaY * 0.0011)); }, { passive: false });
    const up = (e) => { P2.delete(e.pointerId); if (!d) { if (FILM.S && !P2.size) FILM.S.dragging = false; return; } const tap = performance.now() - d.t < 250 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6; d = null; if (FILM.S) { FILM.S.dragging = false; if (tap && !FILM.S.wait && !FILM.S.end) filmPause(!FILM.S.paused); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    document.addEventListener('keydown', (e) => { if (!FILM.on || TH.open) return; const k = e.key; if (k === ' ' || k === 'k') { if (e.target.tagName === 'BUTTON') return; q('#fPlay').click(); } else if (k === 'ArrowRight') chap(1); else if (k === 'ArrowLeft') chap(-1); else if (k === 'm') q('#fMute').click(); else if (k === 't' && FILM.S.N) q('#fView').click(); else if (k === 'Escape') q('#fX').click(); else return; wake(); e.preventDefault(); e.stopImmediatePropagation(); }, true);
  }
  el.classList.remove('hidden', 'fin', 'idle', 'pz'); const q = (s) => el.querySelector(s), lab = (id, i, z, e) => { const b = q(id); if (i) b.innerHTML = ic(i); b.title = L(z, e); b.setAttribute('aria-label', L(z, e)); };
  lab('#fPlay', 'pause', '播放 / 暫停(空白鍵)', 'Play / pause (space)'); lab('#fPrev', 'prev', '上一章', 'Previous chapter'); lab('#fNext', 'next', '下一章', 'Next chapter'); lab('#fX', 'close', '離開', 'Exit'); lab('#fStay', 'pin', '停在這裡,自己探索', 'Stay here and explore'); q('#fStay').classList.add('hidden'); { const h = document.getElementById('lvHud'); if (h) h.classList.add('hidden'); } el.classList.remove('lvh'); filmMuteUi();
  q('#fAgain').innerHTML = ic('restart') + `<span>${esc(L('再看一次', 'Watch again'))}</span>`; q('#fDone').innerHTML = ic('theatre') + `<span>${esc(L('選下一部', 'Pick another'))}</span>`; q('.f-load span').textContent = FILM.S.def.solar ? L('準備出發…', 'Getting ready…') : L('準備放映…', 'Getting ready…'); q('#fName').textContent = L(...FILM.S.def.name);
}
/* 場景 ⇄ 3D 軌跡 */
function filmView(v, init) {
  const S = FILM.S, b = FILM.el.querySelector('#fView'), n = v ? L('回到現場', 'Back to the scene') : L('看完整軌跡', 'See the full path'); S.vt = v; if (init) { S.vx = v; S.labE = null; FILM.el.querySelector('#fLabs').innerHTML = ''; } else if (v && S.tv) S.tv.z = 1;
  FILM.el.classList.toggle('trk', !!v); b.innerHTML = ic(v ? 'eye' : 'orbit') + `<span>${esc(n)}</span>`; b.setAttribute('aria-pressed', v ? 'true' : 'false');
}
function filmMuteUi() { const b = FILM.el.querySelector('#fMute'), s = FILM.mute ? L('打開聲音', 'Unmute') : L('關閉聲音', 'Mute'); b.innerHTML = ic(FILM.mute ? 'mute' : 'sound'); b.title = s; b.setAttribute('aria-label', s); if (FILM.snd) FILM.snd.out.gain.setTargetAtTime(FILM.mute ? 0 : 0.8, FILM.snd.c.currentTime, 0.1); }
function filmProg() {   // 章節之間留一道細縫(用遮罩切開,不是蓋上色塊)
  const S = FILM.S, b = FILM.el.querySelector('#fProg .pb'), g = ['#000 0']; for (const c of S.ch) { if (!c.T) continue; const p = (c.T / S.total * 100).toFixed(3) + '%'; g.push(`#000 calc(${p} - 1.5px)`, `transparent calc(${p} - 1.5px)`, `transparent calc(${p} + 1.5px)`, `#000 calc(${p} + 1.5px)`); } g.push('#000 100%'); b.style.maskImage = b.style.webkitMaskImage = `linear-gradient(90deg, ${g.join(', ')})`;
}
function filmHud(dt) {
  const S = FILM.S, el = FILM.el; S.idle += dt; if (S.idle > 2.6 && !S.paused) el.classList.add('idle'); else if (S.paused) el.classList.remove('idle');
  if (S.N) { filmMapDraw(); filmTel(); filmLabels(); const l = filmLink(), g = el.querySelector('#fGo'), n0 = l ? l.n : ''; if (g.dataset.v !== n0) { g.dataset.v = n0; g.classList.toggle('hidden', !l); g.innerHTML = l ? ic('pin') + `<span>${esc(n0)}</span>` : ''; } }
  el.querySelector('#fProg i').style.width = S.T / S.total * 100 + '%'; let c = null; for (const x of S.ch) if (x.i <= S.i) c = x; const n = (c ? L(...c.n) : '') + (S.def.solar ? ' · ' + voyNow() : ''); if (S.def.solar) { const s = S.shots[S.i].voy, h = s.k === 'lv' && !(s.dive && S.t < s.d * 0.8); const h2 = s.k === 'ld' && !s.rise && s.hud !== false; lvHud(h, h ? s.tm(F_cl(S.t, 0, s.d)) : 0); if (h2) ldHud(true, s.tm(F_cl(S.t, 0, s.d)), s); el.classList.toggle('lvh', h || h2); el.querySelector('#fStay').classList.toggle('hidden', s.k === 'lv'); } const e = el.querySelector('#fChap'); if (e.textContent !== n) e.textContent = n;
}
function filmCaption(sh) {
  const c = FILM.el.querySelector('#cineCap'), a = FILM.el.querySelector('#fAt'), cp = sh && sh.cap ? L(...sh.cap) : '';
  /* 舊字幕留在原位淡出,完全消失後才換上新的:排版不會動,兩句也不會疊在一起 */
  const html = cp ? `<p class="${sh.who ? 'q' : ''}">${sh.who ? `<small>${esc(L(...sh.who))}</small>` : ''}${esc(cp)}${sh.more ? `<em>${esc(L(...sh.more))}</em>` : ''}</p>` : '', p = c.firstElementChild; clearTimeout(FILM.capT);
  if (!sh || !p || !p.offsetWidth) c.innerHTML = html; else { if (!p.classList.contains('out')) { p.style.setProperty('--o', getComputedStyle(p).opacity); p.classList.add('out'); } FILM.capT = setTimeout(() => { c.innerHTML = html; }, 620); }
  const at = sh && sh.at ? L(...sh.at) : ''; if (a.dataset.v !== at) { a.dataset.v = at; a.innerHTML = at ? `<span>${esc(at)}</span>` : ''; }
}
function filmTitle(sh) { const t = FILM.el.querySelector('#fTitle'); t.innerHTML = sh.title ? `<div style="animation-duration:${sh.d}s" class="${sh.endcard ? 'e' : ''}"><h2>${esc(L(...sh.title[0]))}</h2>${sh.title[1] ? `<p>${esc(L(...sh.title[1]))}</p>` : ''}</div>` : ''; }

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
  if (S.def.solar) lvSnd();
  if (s.t0 == null) s.t0 = now; s.mf.gain.setTargetAtTime(F_sm((now - s.t0) / F_FADE[0]) * F_sm((S.total - S.T - 0.6) / F_FADE[1]), now, 0.12);   // 開始時漸漸出來,結束前漸漸消失
  const C = F_CH[s.mood]; if (!C || now < s.next - 0.25) return;
  const t = Math.max(now, s.next), ch = C[s.k % C.length], len = s.mood === 'tense' ? 4.2 : 6.4;
  ch.forEach((m, j) => { filmTone(m, t + j * 0.05, 1.9, len - 1.4, 3.2, j ? 0.05 : 0.085, j ? 'triangle' : 'sine', s.mood === 'awe' || s.mood === 'rise' ? 1100 : 720); filmTone(m + 0.07, t + j * 0.05, 2.4, len - 1.8, 3, 0.022, 'triangle', 800); });
  if (s.mood === 'tense') for (let j = 0; j < 8; j++) filmTone(ch[0], t + j * len / 8, 0.01, 0.06, 0.28, 0.085, 'triangle', 260); else { const P = [2, 3, 1, 3, 2]; for (let j = 0; j < (s.mood === 'lone' ? 2 : 4); j++) filmTone(ch[P[(j + s.k) % 5]] + 12, t + 0.8 + j * len / (s.mood === 'lone' ? 2 : 4), 0.02, 0.05, 2.6, 0.03, 'sine', 2600); }
  s.next = t + len; s.k++;
}
