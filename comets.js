/* 彗星系統(太陽系模式):通用圓錐曲線軌道 + 彗髮與雙彗尾
 * 資料:data/comets.json(JPL SBDB,scripts/solar/fetch_comets.py 產生)。軌道是 JPL 解的二體近似,離元期愈遠誤差愈大。
 * 彗尾長度與亮度是視覺化示意,方向才依太陽與軌道速度計算。 */
'use strict';

const COM = { list: [], byId: new Map(), byDes: new Map(), mode: 'active', loading: null, ready: false, root: null, tex: null };
const COM_K = 0.01720209895, COM_RMAX = 150;
const COM_COL = { ion: 0x58b8ff, dust: 0xffe6b3, coma: 0x6ef5c8, line: 0x58b8ff };
const COM_GROUP = { mission: ['探測器造訪', 'Asteroids visited by probes'], neo: ['近地小行星', 'Near-Earth asteroids'], main: ['主帶大型小行星', 'Large main-belt asteroids'], trojan: ['木星特洛伊', 'Jupiter Trojans'], dwarf: ['矮行星與遠方天體', 'Dwarf planets and distant worlds'], famous: ['其他著名天體', 'Other famous objects'], great: ['歷史大彗星', 'Great comets'], probe: ['探測器造訪', 'Visited by probes'], shower: ['流星雨母體', 'Meteor-shower parents'], visitor: ['星際訪客', 'Interstellar visitors'], recent: ['近年亮彗星', 'Recent bright comets'] };
const comN = (c) => L(c.name_zh || c.name, c.name);

Object.assign(I18N.zh, { com_h: '彗星', ast_h: '小行星', com_mode_ast: '彗星+小行星:顯示精選小行星', com_mode_active: '彗星:只看靠近太陽的', com_mode_all: '彗星:全部顯示', com_mode_off: '彗星:隱藏' });
Object.assign(I18N.en, { com_h: 'Comets', ast_h: 'Asteroids', com_mode_ast: 'Comets + featured asteroids', com_mode_active: 'Comets: near the Sun', com_mode_all: 'Comets: show all', com_mode_off: 'Comets: hidden' });

/* ---------- 軌道數學 ---------- */
function comSolveE(M, e) {
  M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  let E = e > 0.8 ? (M >= 0 ? Math.PI : -Math.PI) : M;
  for (let i = 0; i < 80; i++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-12) break; }
  return E;
}
function comSolveH(M, e) {
  let H = Math.sign(M) * Math.log(2 * Math.abs(M) / e + 1.8);
  for (let i = 0; i < 80; i++) { const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1); H -= d; if (Math.abs(d) < 1e-12) break; }
  return H;
}
function comPrep(c) {
  const o = c.orbit, R = Math.PI / 180, co = Math.cos(o.om * R), so = Math.sin(o.om * R), cw = Math.cos(o.w * R), sw = Math.sin(o.w * R), ci = Math.cos(o.i * R), si = Math.sin(o.i * R);
  c.P = [co * cw - so * sw * ci, so * cw + co * sw * ci, sw * si];
  c.Q = [-co * sw - so * cw * ci, -so * sw + co * cw * ci, cw * si];
  const e = o.e; c.kind = Math.abs(e - 1) < 2e-4 ? 'par' : e < 1 ? 'ell' : 'hyp';
  if (c.kind === 'ell') { c.a = o.q / (1 - e); c.n = COM_K / Math.pow(c.a, 1.5); c.T = 2 * Math.PI / c.n; }
  if (c.kind === 'hyp') { c.a = o.q / (e - 1); c.n = COM_K / Math.pow(c.a, 1.5); }
}
/* 日心黃道座標(AU),已轉成 Three 座標(y 向上) */
function comXY(c, jd) {
  const o = c.orbit, e = o.e, dt = jd - o.tp; let x, y;
  if (c.kind === 'ell') { const E = comSolveE(c.n * dt, e); x = c.a * (Math.cos(E) - e); y = c.a * Math.sqrt(1 - e * e) * Math.sin(E); }
  else if (c.kind === 'hyp') { const H = comSolveH(c.n * dt, e); x = c.a * (e - Math.cosh(H)); y = c.a * Math.sqrt(e * e - 1) * Math.sinh(H); }
  else {
    const W = Math.SQRT2 * COM_K * dt / Math.pow(o.q, 1.5), g = 1.5 * W, z = Math.cbrt(g + Math.sqrt(1 + g * g)), D = z - 1 / z, r = o.q * (1 + D * D), nu = 2 * Math.atan(D);
    x = r * Math.cos(nu); y = r * Math.sin(nu);
  }
  return comRot(c, x, y);
}
const comRot = (c, x, y) => { const P = c.P, Q = c.Q, X = x * P[0] + y * Q[0], Y = x * P[1] + y * Q[1], Z = x * P[2] + y * Q[2]; return { x: X, y: Z, z: -Y }; };
const comJd2Date = (jd) => new Date((jd - 2440587.5) * 864e5);

/* ---------- 載入與場景物件 ---------- */
function comTexture() {
  if (COM.tex) return COM.tex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (COM.tex = new THREE.CanvasTexture(cv));
}
const comSprite = (col, n) => {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: comTexture(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  m.visible = false; m.renderOrder = 5; COM.root.add(m); return m;
};
function cometBuild() {
  if (COM.loading) return COM.loading;
  COM.loading = Promise.all([fetch('data/comets.json').then((r) => r.json()), fetch('data/asteroids.json').then((r) => r.json()).catch(() => ({}))]).then(([j, ja]) => {
    COM.list = (j.comets || []).filter((c) => c.orbit && c.orbit.q > 0 && c.orbit.e != null);
    COM.approaches = ja.approaches || []; COM.byAlias = new Map();
    for (const a of ja.asteroids || []) { if (!(a.orbit && a.orbit.q > 0 && a.orbit.e < 1)) continue; a.ast = true; COM.list.push(a); for (const al of a.alias || []) COM.byAlias.set(al, a.id); }
    COM.root = new THREE.Group(); SOL.scene.add(COM.root);
    const labs = SOL.el.querySelector('#solLabels');
    for (const c of COM.list) {
      comPrep(c); COM.byId.set(c.id, c);
      if (/^\d+[PI]$/.test(c.id.split('_')[0]) || /^\d+[PI]/.test(c.id)) COM.byDes.set(c.id.split('_')[0], c);
      c.pos = new THREE.Vector3(); c.r = 0; c.vis = false; c.act = 0;
      c.line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: c.ast ? 0xd9b98a : 0x7fb8ff, transparent: true, opacity: 0.35 })); c.fade = fxFade(c.line.material, 0.14, 3, false);
      c.line.visible = false; COM.root.add(c.line);
      c.lab = document.createElement('div'); c.lab.className = 'sol-lab com-lab'; labs.appendChild(c.lab);
      c.lab.onclick = () => solSelect({ t: 'c', k: c.id });
      if (c.ast) c.lab.classList.add('ast-lab');
    }
    COM.headGeo = new THREE.BufferGeometry();
    COM.heads = new THREE.Points(COM.headGeo, new THREE.PointsMaterial({ map: fxDot('comet'), size: 13, sizeAttenuation: false, vertexColors: true, transparent: true, depthTest: false, depthWrite: false }));
    COM.heads.renderOrder = 6; COM.heads.frustumCulled = false; COM.root.add(COM.heads);
    COM.ready = true;
    cometRebuildLines(); cometInitUi();
    if (SOL.ready || SOL.el) { solList(); solSync(true); }
    if (SOL.pendingComet) { const k = SOL.pendingComet; SOL.pendingComet = ''; if (COM.byId.has(k)) { solSelect({ t: 'c', k }); SOL.view.snap = true; } }
  }).catch((e) => console.warn('彗星資料載入失敗', e));
  return COM.loading;
}
function cometRebuildLines() {
  if (!COM.ready) return;
  for (const c of COM.list) {
    const o = c.orbit, p = o.q * (1 + o.e), v = (p / COM_RMAX - 1) / o.e, nuMax = Math.acos(Math.max(-1, Math.min(1, v))), pts = [], N = 360;
    for (let k = 0; k <= N; k++) {
      const u = (k / N) * 2 - 1, nu = nuMax * Math.sign(u) * Math.pow(Math.abs(u), 1.8), r = p / (1 + o.e * Math.cos(nu));
      const q = comRot(c, r * Math.cos(nu), r * Math.sin(nu)), m = solMap(q); pts.push(m.x, m.y, m.z);
    }
    c.nuMax = nuMax; fxK(c.line.geometry, N + 1); c.line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); c.line.geometry.computeBoundingSphere();
    c.closed = o.e < 1 && p / (1 - o.e) < COM_RMAX; c.fade.uWrap.value = c.closed ? 1 : 0;
  }
}

/* ---------- 每幀更新 ---------- */
/* 世紀大彗星用文獻校準的視星等參數 m = H + 5·log10(Δ) + 2.5·n·log10(r)(依歷史峰值反推的近似);其餘用 JPL SBDB 的 M1/K1 */
const COM_MAG = { '1P': [6.3, 4], '1995_O1': [-1.0, 4], '1996_B2': [5.0, 4], '2006_P1': [2.7, 4], '2020_F3': [6.6, 4], '2023_A3': [4.7, 4], '1965_S1_A': [11.0, 4], '2011_W3': [8.0, 2.5], '2012_S1': [6.5, 4] };
const COM_INERT = new Set(['2017_U1']);   // 'Oumuamua:近日點附近也沒有觀測到彗髮或彗尾
function comMag(c, r, d) {
  const f = COM_MAG[c.id];
  if (f) return f[0] + 5 * Math.log10(Math.max(d, 1e-4)) + 2.5 * f[1] * Math.log10(Math.max(r, 1e-3));
  if (c.ast) return c.mag && c.mag.H != null ? c.mag.H + 5 * Math.log10(Math.max(d * r, 1e-4)) : null;   // 小行星:H 星等,忽略相位角
  if (c.mag && c.mag.M1 != null && c.mag.K1 != null) return c.mag.M1 + 5 * Math.log10(Math.max(d, 1e-4)) + c.mag.K1 * Math.log10(Math.max(r, 1e-3));
  return null;
}
const comAct = (r) => Math.max(0, Math.min(1, Math.pow(2.6 / Math.max(r, 0.01), 2.2)));
const comBright = (c) => (COM_MAG[c.id] ? Math.max(0.25, Math.min(1, 1.25 - (COM_MAG[c.id][0] - 4) / 14)) : c.mag && c.mag.M1 != null ? Math.max(0.25, Math.min(1, 1.25 - (c.mag.M1 - 4) / 14)) : 0.4);
const COM_SEG = 36;
function comRibbon(col) {
  const g = new THREE.BufferGeometry(), n = COM_SEG + 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
  const uv = new Float32Array(n * 2 * 2), idx = [];
  for (let i = 0; i < n; i++) { uv.set([0, i / COM_SEG, 1, i / COM_SEG], i * 4); if (i < COM_SEG) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { col: { value: new THREE.Color(col) }, op: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform vec3 col; uniform float op; void main(){ float x = abs(vUv.x*2.0-1.0); float side = pow(max(0.0,1.0-x*x),1.6); float along = pow(max(0.0,1.0-vUv.y),1.25) * smoothstep(0.0,0.04,vUv.y+0.04); float core = 0.55+0.45*(1.0-vUv.y); gl_FragColor = vec4(col*core, op*side*along); }',
  }));
  m.frustumCulled = false; m.renderOrder = 5; m.visible = false; COM.root.add(m); return m;
}
let _cr, _ct, _cs, _cv;
function comTail(mesh, curve, len, wid, act, op) {
  if (!_cr) { _cr = new THREE.Vector3(); _ct = new THREE.Vector3(); _cs = new THREE.Vector3(); _cv = new THREE.Vector3(); }
  const pos = mesh.geometry.attributes.position, cam = SOL.cam.position; let nr = 1e9;
  for (let i = 0; i <= COM_SEG; i++) {
    const t = i / COM_SEG, a = 1 - t;
    _cr.set(a * a * curve[0].x + 2 * a * t * curve[1].x + t * t * curve[2].x, a * a * curve[0].y + 2 * a * t * curve[1].y + t * t * curve[2].y, a * a * curve[0].z + 2 * a * t * curve[1].z + t * t * curve[2].z);
    _ct.set(2 * a * (curve[1].x - curve[0].x) + 2 * t * (curve[2].x - curve[1].x), 2 * a * (curve[1].y - curve[0].y) + 2 * t * (curve[2].y - curve[1].y), 2 * a * (curve[1].z - curve[0].z) + 2 * t * (curve[2].z - curve[1].z)).normalize();
    _cv.copy(cam).sub(_cr); _cs.crossVectors(_ct, _cv).normalize();
    const w = Math.max(0.003, len * wid * (0.12 + 0.88 * Math.pow(t, 0.7)));
    nr = Math.min(nr, _cv.length() / w); pos.setXYZ(i * 2, _cr.x - _cs.x * w, _cr.y - _cs.y * w, _cr.z - _cs.z * w); pos.setXYZ(i * 2 + 1, _cr.x + _cs.x * w, _cr.y + _cs.y * w, _cr.z + _cs.z * w);
  }
  op *= Math.max(0, Math.min(1, (nr - 1.5) / 5));   // 鏡頭在彗尾裡面時,彗尾稀薄到看不見
  pos.needsUpdate = true; mesh.material.uniforms.op.value = op * Math.min(1, act * 1.4); mesh.visible = mesh.material.uniforms.op.value > 0.01;
}
function cometSync(jd) {
  if (!COM.ready) return;
  const sel = SOL.sel && SOL.sel.t === 'c' ? SOL.sel.k : null, log = SOL.mode === 'log', hp = [], hc = [];
  const thOn = (typeof FF !== 'undefined' && FF.on) || (typeof EV !== 'undefined' && !!EV.rp);
  const cinOn = !!(SOL.cinema && SOL.cinema.on), TO = SOL.view.target, hideFarLines = cinOn || SOL.view.dist < 0.025;
  const RN = typeof evRelNow === 'function' && evRelNow();   // 探測器正在造訪的那一顆:用 JPL 的相對位置
  for (const c of COM.list) {
    const q = comXY(c, jd), r = Math.hypot(q.x, q.y, q.z); c.r = r; c.q = q; c.pos.copy(solMap(q)); if (RN && RN.id === c.id) c.pos.lerp(RN.pos, RN.w);
    if (thOn) c.vis = (c.id === COM.evTarget);
    else c.vis = COM.mode === 'off' ? (c.id === sel || c.id === COM.evTarget) : c.ast ? (COM.mode === 'all' || (COM.mode === 'ast' && c.group !== 'main') || (c.id === sel || c.id === COM.evTarget)) : (COM.mode === 'all' || r < 5 || (c.id === sel || c.id === COM.evTarget));
    c.line.visible = c.vis && (!hideFarLines || (c.id === sel && !cinOn));
    c.line.material.opacity = c.id === sel ? 0.95 : 0.5;
    if (c.line.visible && c.nuMax) {   // 線的亮頭跟著它走:由距離反推真近點角,再換成沿線位置
      const o = c.orbit, nu = Math.acos(Math.max(-1, Math.min(1, (o.q * (1 + o.e) / r - 1) / o.e))), q3 = comXY(c, jd + 1), sg = Math.hypot(q3.x, q3.y, q3.z) >= r ? 1 : -1;
      c.fade.uHead.value = (sg * Math.pow(Math.min(1, nu / c.nuMax), 1 / 1.8) + 1) / 2;
    }
    if (c.vis && !cinOn) { hp.push(c.pos.x - TO.x, c.pos.y - TO.y, c.pos.z - TO.z); hc.push(...(c.ast ? [0.85, 0.5, 0.17] : [0.22, 0.56, 1])); }
    c.act = c.ast || COM_INERT.has(c.id) ? 0 : comAct(r);
    const showTail = c.vis && c.act > 0.02;
    if (showTail && !c.coma) { c.coma = comSprite(COM_COL.coma); c.ion = comRibbon(COM_COL.ion); c.dust = comRibbon(COM_COL.dust); }
    if (!c.coma) continue;
    c.coma.visible = showTail;
    if (!showTail) { c.ion.visible = false; c.dust.visible = false; c.coma.visible = false; continue; }
    const b = comBright(c), q2 = comXY(c, jd + 0.5), q1 = comXY(c, jd - 0.5);
    const sun = c.pos.clone().normalize(), vel = new THREE.Vector3(q2.x - q1.x, q2.y - q1.y, q2.z - q1.z).normalize();
    const dustDir = sun.clone().sub(vel.clone().multiplyScalar(0.45)).normalize();
    const Lion = (0.25 + 0.75 * b) * 0.9 * c.act * SOL_UNIT * (log ? 0.35 : 1), Ld = Lion * 0.62;
    c.coma.position.copy(c.pos); const cs = (0.006 + 0.03 * c.act * (0.4 + b)) * (log ? 0.5 : 1); c.coma.scale.set(cs, cs, 1); c.coma.material.opacity = 0.75 * Math.min(1, c.act * 1.6) * Math.max(0, Math.min(1, (SOL.cam.position.distanceTo(c.pos) / cs - 0.6) / 2));
    const mk = (dir, len, bend) => { const p0 = c.pos.clone(), p1 = c.pos.clone().addScaledVector(sun, len * 0.5), p2 = c.pos.clone().addScaledVector(dir, len); return [p0, p1, p2]; };
    comTail(c.ion, mk(sun, Lion), Lion, 0.035, c.act, 0.7);
    comTail(c.dust, mk(dustDir, Ld), Ld, 0.1, c.act, 0.55);
  }
  COM.heads.position.copy(TO);
  COM.heads.visible = hp.length > 0;
  COM.headGeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); COM.headGeo.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3));
  if (!hp.length) COM.headGeo.setDrawRange(0, 0); else COM.headGeo.setDrawRange(0, hp.length / 3);
}
function cometFrame(put, sel, thTag) {
  if (!COM.ready) return;
  for (const c of COM.list) {
    const isSel = !!sel && sel.t === 'c' && sel.k === c.id;
    const isTgt = !!COM.evTarget && c.id === COM.evTarget;
    if (!c.vis || (thTag && !isSel && !isTgt)) { c.lab.style.display = 'none'; continue; }
    const nm = comN(c); if (c._ln !== nm) { c._ln = nm; c.lab.innerHTML = ic(c.ast ? 'asteroid' : 'comet', 'tiny') + ' ' + esc(nm); } c.lab.classList.toggle('sel', isSel);
    put(c.lab, c.pos, isSel || isTgt);
  }
}
const cometPickList = () => (COM.ready ? COM.list.filter((c) => c.vis).map((c) => ({ s: { t: 'c', k: c.id }, v: c.pos })) : []);
const cometPos = (k) => { const c = COM.byId.get(k); return c ? c.pos : null; };
const cometIdFor = (body) => { if (COM.byAlias && COM.byAlias.has(body)) return COM.byAlias.get(body); const m = /^(\d+[PI])\//.exec(String(body)); const c = m && COM.byDes.get(m[1]); return c ? c.id : null; };

/* ---------- 清單與選單 ---------- */
function cometInitUi() {
  const flt = SOL.el.querySelector('.sol-flt');
  if (flt && !SOL.el.querySelector('#solComet')) {
    flt.insertAdjacentHTML('beforeend', '<select id="solComet"></select>');
    SOL.el.querySelector('#solComet').onchange = (e) => { COM.mode = e.target.value; solSync(true); };
  }
  cometUi();
}
function cometUi() {
  const s = SOL.el && SOL.el.querySelector('#solComet'); if (!s) return;
  s.innerHTML = [['active', t('com_mode_active')], ['ast', t('com_mode_ast')], ['all', t('com_mode_all')], ['off', t('com_mode_off')]].map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join(''); s.value = COM.mode;
}
function cometList() {
  const el = SOL.el; if (!COM.ready || !el) return;
  const q = el.querySelector('#solQ').value.trim().toLowerCase(), v = (id) => el.querySelector(id).value;
  const filtered = v('#solF') !== 'all' || v('#solC') !== 'all' || v('#solT') !== 'all' || v('#solK') !== 'all' || el.querySelector('#solOnlyLive').checked;
  if (filtered) return;
  const hit = COM.list.filter((c) => !q || `${c.name} ${c.name_zh} ${c.id}`.toLowerCase().includes(q));
  if (!hit.length) return;
  const mk = (c) => `<div class="sol-it com-it" data-c="${esc(c.id)}" title="${esc(comN(c) + ' · ' + L(COM_GROUP[c.group][0], COM_GROUP[c.group][1]))}"><i class="${c.ast ? 'd-a' : 'd-c'}"></i><span>${esc(comN(c))}</span><small>${esc(L(COM_GROUP[c.group][0], COM_GROUP[c.group][1]))}</small></div>`;
  const cs = hit.filter((c) => !c.ast), as = hit.filter((c) => c.ast);
  const html = (cs.length ? `<div class="sol-sub com-sub">${ic('comet', 'tiny')} ${esc(t('com_h'))} (${cs.length})</div>` + cs.map(mk).join('') : '')
    + (as.length ? `<div class="sol-sub com-sub">${ic('asteroid', 'tiny')} ${esc(t('ast_h'))} (${as.length})</div>` + as.map(mk).join('') : '')
    + (!q && typeof astApproachHtml === 'function' ? astApproachHtml() : '');
  el.querySelector('#solItems').insertAdjacentHTML(q ? 'afterbegin' : 'beforeend', html);   // 清單以任務為主,彗星與小行星接在後面;上面有按鈕可以直接跳過去
  const nn = el.querySelector('#solN'); if (nn && /^0 \//.test(nn.textContent)) nn.textContent = L(`${cs.length} 顆彗星、${as.length} 顆小行星`, `${cs.length} comets, ${as.length} asteroids`);
  if (nn && !q) {
    nn.insertAdjacentHTML('beforeend', [['comet', t('com_h'), cs.length], ['asteroid', t('ast_h'), as.length]].filter((x) => x[2]).map(([k, n, c]) => `<button type="button" class="sol-jump" data-j="${k}">${ic(k, 'tiny')}${esc(n)} ${c}</button>`).join(''));
    const hd = [...el.querySelectorAll('#solItems .com-sub')];
    nn.querySelectorAll('.sol-jump').forEach((b, i) => (b.onclick = () => { const box = el.querySelector('#solItems'); box.scrollTo({ top: box.scrollTop + hd[i].getBoundingClientRect().top - box.getBoundingClientRect().top - 2, behavior: UX.reduced ? 'auto' : 'smooth' }); }));
  }
  if (typeof astBindList === 'function') astBindList(el);
  el.querySelectorAll('.com-it').forEach((d) => (d.onclick = () => solSelect({ t: 'c', k: d.dataset.c })));
}

/* ---------- 資訊卡 ---------- */
function cometInfo(s, date, earth, row, km) {
  const c = COM.byId.get(s.k), jd = solJD(SOL.t), o = c.orbit, q = c.q || comXY(c, jd);
  if (c.ast && typeof astInfo === 'function') return astInfo(c, q, earth, row, km);
  const r = Math.hypot(q.x, q.y, q.z), re = Math.hypot(q.x - earth.x, q.y - earth.y, q.z - earth.z);
  const inert = COM_INERT.has(c.id), act = inert ? 0 : comAct(r), actTxt = inert ? L('沒有彗髮與彗尾的星際天體(連近日點也觀測不到噴發)', 'Interstellar object with no coma or tail (no outgassing seen even at perihelion)') : act < 0.03 ? L('冰冷休眠(離太陽太遠,沒有彗尾)', 'Dormant (too far from the Sun for a tail)') : act < 0.35 ? L('微微發光,彗髮剛開始長出', 'Waking up — a faint coma') : act < 0.75 ? L('活躍,雙彗尾成形', 'Active — two tails forming') : L('非常活躍,噴發中', 'Very active — outgassing');
  let rows = row(L('離太陽', 'From Sun'), km(r)) + row(L('離地球', 'From Earth'), km(re)) + row(L('光時(到地球)', 'Light time (to Earth)'), solLight(re * AU_KM)) + row(L('目前狀態', 'State'), actTxt);
  const m = comMag(c, r, re);
  if (m != null) {
    const hint = m < -3 ? L('比金星還亮,白天也看得到', 'brighter than Venus, visible by day') : m < 5.5 ? L('肉眼可見', 'naked eye') : m < 8.5 ? L('雙筒望遠鏡', 'binoculars') : m < 15 ? L('需要天文望遠鏡', 'telescope needed') : L('極暗', 'extremely faint');
    rows += row(L('預估視星等', 'Est. magnitude'), `≈ ${m.toFixed(1)} ${L('等', 'mag')} · ${hint}`);
  }
  const kindTxt = { ell: L('橢圓(會再回來)', 'Ellipse (returns)'), par: L('近拋物線(幾乎不會回來)', 'Near-parabolic (almost never returns)'), hyp: L('雙曲線(一去不回)', 'Hyperbola (leaves for good)') }[c.kind];
  rows += row(L('軌道型態', 'Orbit'), kindTxt) + row(L('近日點距離', 'Perihelion'), `${o.q.toFixed(3)} AU`) + row(L('離心率', 'Eccentricity'), o.e.toFixed(4)) + row(L('軌道傾角', 'Inclination'), `${o.i.toFixed(1)}°${o.i > 90 ? L('(逆行)', ' (retrograde)') : ''}`);
  const fd = (j) => { const d = comJd2Date(j), y = d.getUTCFullYear(); return y < 1 ? L(`約西元前 ${1 - y} 年`, `~${1 - y} BCE`) : d.toISOString().slice(0, 10); };
  if (c.kind === 'ell') {
    const P = c.T, last = o.tp + Math.floor((jd - o.tp) / P) * P;
    rows += row(L('公轉週期', 'Period'), P / 365.25 < 1000 ? `${(P / 365.25).toFixed(P / 365.25 < 20 ? 2 : 1)} ${L('年', 'yr')}` : `${fmt(Math.round(P / 365.25))} ${L('年', 'yr')}`) + row(L('上次過近日點', 'Last perihelion'), fd(last)) + row(L('下次過近日點', 'Next perihelion'), fd(last + P));
  } else rows += row(L('過近日點', 'Perihelion date'), fd(o.tp));
  if (c.nucleus_km) rows += row(L('彗核直徑', 'Nucleus'), `≈ ${c.nucleus_km} km`);
  const sw = L(c.shower_zh, c.shower_en);
  let extra = `<p class="sol-sum">${esc(L(c.desc_zh, c.desc_en))}</p>`;
  if (sw) extra += `<p class="sol-sum">${ic('meteor', 'tiny')} ${esc(L('關聯流星雨:', 'Meteor showers: '))}${esc(sw)}</p>`;
  if (c.missions && c.missions.length) {
    extra += `<div class="sol-sub">${L('造訪它的探測器', 'Visited by')}</div><div class="sol-chips">${c.missions.map((tag) => { const x = SOL.byTag.get(tag); return x ? `<a data-tag="${esc(tag)}">${esc(L(x.m.name_zh || x.m.name, x.m.name))}</a>` : ''; }).join('')}</div>`;
  }
  extra += (typeof cometLookBtn === 'function' ? cometLookBtn(c) : '') + `<div class="sol-src">${L('軌道:JPL 小天體資料庫(二體近似,離元期愈遠愈不準);彗尾長度與亮度為視覺化示意,方向才依太陽與軌道速度計算', 'Orbit: JPL Small-Body Database (two-body approximation); tail length and brightness are schematic, directions follow the Sun and orbital velocity')}</div>`;
  return { title: comN(c), rows, extra };
}

/* ---------- 跨模式:從地球夜空仰望、全站搜尋 ---------- */
const cometLookBtn = (c) => `<button class="sol-cta" id="comLook">${ic('telescope')}${L('從地球夜空仰望此彗星', 'Look up at it from Earth')}</button>` + (c.orbit && !c.ast ? `<button class="sol-cta" id="comPeri">${ic('clock')}${L('跳到近日點(最壯觀的時刻)', 'Jump to perihelion (the show)')}</button>` : '');
function cometBindInfo(ex, s) {
  if (s.t !== 'c') return;
  if (typeof astBindInfo === 'function') astBindInfo(ex, s);
  const b = ex.querySelector('#comLook'); if (b) b.onclick = () => cometLookUp(s.k);
  const pb = ex.querySelector('#comPeri'); if (pb) pb.onclick = () => {
    const c = COM.byId.get(s.k), o = c.orbit, jd = solJD(SOL.t); let tp = o.tp;
    if (c.kind === 'ell') { const P = c.T, last = o.tp + Math.floor((jd - o.tp) / P) * P; tp = jd - last < last + P - jd ? last : last + P; }
    SOL.t = comJd2Date(tp).getTime(); SOL.playing = false; SOL.speed = 1; solUi(); solRebuildOrbits(); solSync(true); SOL.view.dist = Math.max(0.6, Math.min(3, SOL.view.dist)); solInfoRender && solInfoRender();
    setStatus(L('已跳到過近日點:' + comJd2Date(tp).toISOString().slice(0, 10) + '(時間已暫停,按播放繼續)', 'Jumped to perihelion: ' + comJd2Date(tp).toISOString().slice(0, 10) + ' (paused — press play)'), 6000);
  };
}
function cometLookClear() { if (COM.lookEnts) { COM.lookEnts.forEach((e) => viewer.entities.remove(e)); COM.lookEnts = null; } }
function comMarkerImg() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  g.strokeStyle = '#6ef5c8'; g.lineWidth = 2.5; g.beginPath(); g.arc(32, 32, 20, 0, 7); g.stroke();
  [[32, 4, 32, 14], [32, 50, 32, 60], [4, 32, 14, 32], [50, 32, 60, 32]].forEach(([a, b, c2, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); });
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 10); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(110,245,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return cv.toDataURL();
}
function cometLookUp(id) {
  const c = COM.byId.get(id); if (!c) return;
  const wantT = SOL.t;
  solClose();
  setTimeout(() => {
    if (!obs) { const ct = CITIES[0]; setObserver(ct.lat, ct.lon, { city: ct }, false); }
    const tms = C.JulianDate.toDate(viewer.clock.currentTime).getTime(), date = new Date(tms), time = Astronomy.MakeTime(date);
    const q = comXY(c, solJD(tms)), ec = new Astronomy.Vector(q.x, -q.z, q.y, time);
    const eq = Astronomy.RotateVector(Astronomy.Rotation_ECL_EQJ(), ec), e = Astronomy.HelioVector(Astronomy.Body.Earth, time);
    const geo = new Astronomy.Vector(eq.x - e.x, eq.y - e.y, eq.z - e.z, time), co = Astronomy.EquatorFromVector(geo);
    const ob = new Astronomy.Observer(obs.lat, obs.lon, 0), hz = Astronomy.Horizon(time, ob, co.ra, co.dec, 'normal');
    const sun = Astronomy.Equator(Astronomy.Body.Sun, time, ob, true, true), sh = Astronomy.Horizon(time, ob, sun.ra, sun.dec, 'normal');
    lookStart(obs.lon, obs.lat, hz.azimuth, Math.max(hz.altitude, 5), tms, null);
    // 在夜空畫出彗星:準星環 + 名稱/星等標籤 + 彗尾方向(背向太陽)
    cometLookClear();
    const rot = Astronomy.Rotation_EQJ_HOR(time, ob), toEnu = (v) => { const h = Astronomy.RotateVector(rot, v); return new C.Cartesian3(-h.y, h.x, h.z); };
    const rr = Math.hypot(q.x, q.y, q.z), dd = Math.hypot(geo.x, geo.y, geo.z), mg = comMag(c, rr, dd);
    const u = new C.Cartesian3(geo.x, geo.y, geo.z); C.Cartesian3.normalize(u, u);
    const hel = new C.Cartesian3(eq.x, eq.y, eq.z), dotp = C.Cartesian3.dot(hel, u), tl = C.Cartesian3.subtract(hel, C.Cartesian3.multiplyByScalar(u, dotp, new C.Cartesian3()), new C.Cartesian3());
    const tlen = C.Cartesian3.magnitude(tl); if (tlen > 1e-9) C.Cartesian3.divideByScalar(tl, tlen, tl);
    const origin = C.Cartesian3.fromDegrees(obs.lon, obs.lat, 0), M = C.Transforms.eastNorthUpToFixedFrame(origin), D = 2.0e7;
    const place = (v) => C.Matrix4.multiplyByPoint(M, C.Cartesian3.multiplyByScalar(toEnu(v), D, new C.Cartesian3()), new C.Cartesian3());
    const pNuc = place(u), tailEnd = place(new Astronomy.Vector(u.x + tl.x * 0.16, u.y + tl.y * 0.16, u.z + tl.z * 0.16, time));
    const lab = comN(c) + (mg != null ? `  ≈ ${mg.toFixed(1)} ${L('等', 'mag')}` : '');
    COM.lookEnts = [
      viewer.entities.add({ position: pNuc, billboard: { image: comMarkerImg(), width: 44, height: 44, disableDepthTestDistance: Number.POSITIVE_INFINITY }, label: { text: lab, font: '600 14px sans-serif', fillColor: C.Color.fromCssColorString('#6ef5c8'), outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, 40), disableDepthTestDistance: Number.POSITIVE_INFINITY } }),
      viewer.entities.add({ polyline: { positions: [pNuc, tailEnd], width: 5, material: new C.PolylineGlowMaterialProperty({ glowPower: 0.35, color: C.Color.fromCssColorString('#58b8ff').withAlpha(0.9) }), depthFailMaterial: undefined } }),
    ];
    const where = tx(`${comN(c)}:方位 ${Math.round(hz.azimuth)}°、仰角 ${Math.round(hz.altitude)}°`, `${comN(c)}: azimuth ${Math.round(hz.azimuth)}°, altitude ${Math.round(hz.altitude)}°`);
    const faint = mg != null && mg > 6 ? tx(` · 預估約 ${mg.toFixed(1)} 等,肉眼看不到`, ` · est. mag ${mg.toFixed(1)}, not visible to the naked eye`) : '';
    const note = hz.altitude < 0 ? tx(' · 目前在地平線以下看不到(圖示標在地平線外)', ' · below the horizon right now') : sh.altitude > -6 ? tx(' · 天還沒黑,看不到', ' · the sky is still bright') : '';
    const dnote = Math.abs(tms - wantT) > 36e5 ? tx(` · 地球模式只能用接近現在的時間,已改用 ${date.toISOString().slice(0, 10)}(想看那天的彗星請留在太陽系模式)`, ` · Earth mode only supports times near now; using ${date.toISOString().slice(0, 10)} (stay in the solar-system view for that date)`) : '';
    setStatus(where + note + faint + dnote, 11000);
    if (typeof uxSetLeft === 'function') uxSetLeft(false);
    const inf = $('#info'); if (inf && !inf.classList.contains('hidden')) inf.classList.add('mini-card');
  }, 700);
}
const cometDataP = () => (COM.dp = COM.dp || fetch('data/comets.json').then((r) => r.json()).then((j) => j.comets || []).catch(() => []));
function solOpenComet(id) {
  if (SOL.open && SOL.ready) { solSelect({ t: 'c', k: id }); return; }
  SOL.pending = 'c:' + id; solOpen();
}
