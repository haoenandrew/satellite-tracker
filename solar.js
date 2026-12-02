/* 太陽系模式(S1 原型):點 🪐 打開,全螢幕 Three.js 場景(地球畫面暫停)。
 * 行星位置:astronomy-engine(瀏覽器內離線計算,任何日期都行)。
 * 比例:「對數」(內行星不會擠成一點,非等比例)/「真實」(線性 AU,行星小到幾乎看不見)。
 * 時間:打開時從地球模式的時鐘接過來,關閉時再交回去(共用時間)。
 * Three.js 與 astronomy-engine 只在第一次打開時才從 CDN 載入,首頁仍只載入 Cesium。
 */
'use strict';

const SOL = { open: false, ready: false, el: null, loading: null, mode: 'log', t: 0, speed: 1, playing: true, last: 0, sel: null, raf: 0 };
const SOL_LIBS = [
  'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js',
  'https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/astronomy.browser.min.js',
];
const AU_KM = 149597870.7, C_KMS = 299792.458;
/* name_zh, name_en, Astronomy body, 顏色, 半徑(km), 公轉週期(天) */
const SOL_BODIES = [
  ['水星', 'Mercury', 'Mercury', 0xb5b0a8, 2440, 87.97],
  ['金星', 'Venus', 'Venus', 0xe6c98a, 6052, 224.7],
  ['地球', 'Earth', 'Earth', 0x4f9df7, 6371, 365.25],
  ['火星', 'Mars', 'Mars', 0xd9694a, 3390, 687],
  ['木星', 'Jupiter', 'Jupiter', 0xd8b48a, 69911, 4333],
  ['土星', 'Saturn', 'Saturn', 0xe3d09a, 58232, 10759],
  ['天王星', 'Uranus', 'Uranus', 0x8fd6d9, 25362, 30687],
  ['海王星', 'Neptune', 'Neptune', 0x5877e8, 24622, 60190],
  ['冥王星', 'Pluto', 'Pluto', 0xc9b8a6, 1188, 90560],
];
const solLoadScript = (src) => new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s);
});
const solName = (b) => L(b[0], b[1]);

/* 距離 → 場景單位。log: Neptune(30 AU) ≈ 60 單位;real: 每 AU 2 單位 */
const solR = (au) => (SOL.mode === 'log' ? 10.5 * Math.log(1 + au / 0.1) : au * 2);
function solPos(body, date) {                       // 日心黃道座標(AU)→ Three 座標(y 向上)
  const v = Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECL(), Astronomy.HelioVector(Astronomy.Body[body], date));
  return { x: v.x, y: v.z, z: -v.y };
}
function solMap(p) {
  const r = Math.hypot(p.x, p.y, p.z) || 1e-9, k = solR(r) / r;
  return new THREE.Vector3(p.x * k, p.y * k, p.z * k);
}
const solSizes = () => (SOL.mode === 'log' ? { sun: 2.4, k: 1 } : { sun: 0.45, k: 0.2 });
const solBodyR = (b) => (SOL.mode === 'log' ? 0.45 + Math.log10(b[4] / 1000) * 0.55 : Math.max(0.05, b[4] / AU_KM * 2 * 40));

async function solLoad() {
  if (SOL.ready) return;
  if (!SOL.loading) SOL.loading = (async () => { for (const s of SOL_LIBS) await solLoadScript(s); solBuild(); SOL.ready = true; })();
  await SOL.loading;
}

function solBuild() {
  const el = SOL.el;
  el.innerHTML = `
    <canvas id="solCv"></canvas>
    <div id="solLabels"></div>
    <div class="dtop sol-top">
      <div class="dtitle"><h1>🪐 <span id="solH"></span></h1><p id="solSub"></p></div>
      <div class="dnav">
        <span class="sol-seg" id="solMode"><a data-m="log"></a><a data-m="real"></a></span>
        <button class="dbtn" id="solBack"></button>
      </div>
    </div>
    <div id="solInfo" class="sol-info hidden"></div>
    <div id="solScaleNote" class="sol-note"></div>
    <div class="sol-bar">
      <button class="mini" id="solPlay">⏸</button>
      <input type="date" id="solDate">
      <select id="solSpeed"></select>
      <button class="mini" id="solNow"></button>
    </div>`;
  const cv = el.querySelector('#solCv');
  const R = (SOL.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }));
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  SOL.scene = new THREE.Scene();
  SOL.cam = new THREE.PerspectiveCamera(45, 1, 0.01, 4000);
  SOL.cam.up.set(0, 1, 0);
  SOL.view = { az: 0.6, el: 0.55, dist: 150, target: new THREE.Vector3(), follow: null };

  // 星空
  const sp = [];
  for (let i = 0; i < 1800; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * 6.2832, r = Math.sqrt(1 - u * u), d = 1800;
    sp.push(d * r * Math.cos(a), d * u, d * r * Math.sin(a));
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  SOL.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7 })));

  // 太陽
  SOL.sun = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffd36a }));
  SOL.scene.add(SOL.sun);
  const cvs = document.createElement('canvas'); cvs.width = cvs.height = 128;
  const g = cvs.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,220,120,.95)'); gr.addColorStop(0.25, 'rgba(255,180,60,.35)'); gr.addColorStop(1, 'rgba(255,160,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  SOL.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cvs), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  SOL.scene.add(SOL.glow);
  SOL.scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  SOL.scene.add(new THREE.PointLight(0xffffff, 2.2, 0, 0));

  // 行星、軌道線、標籤
  SOL.bodies = SOL_BODIES.map((b) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshStandardMaterial({ color: b[3], roughness: 0.9, metalness: 0 }));
    SOL.scene.add(mesh);
    const line = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: b[3], transparent: true, opacity: 0.38 }));
    SOL.scene.add(line);
    const lab = document.createElement('div'); lab.className = 'sol-lab';
    el.querySelector('#solLabels').appendChild(lab);
    lab.onclick = () => solSelect(b[2]);
    return { def: b, mesh, line, lab, pos: new THREE.Vector3(), au: 0 };
  });
  // 土星環
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 2.1, 64), new THREE.MeshBasicMaterial({ color: 0xd9c690, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
  ring.rotation.x = Math.PI / 2 - 0.47; SOL.ring = ring; SOL.scene.add(ring);

  // 小行星帶(示意:隨機點,不是真實小行星位置)
  const ap = [];
  for (let i = 0; i < 2500; i++) {
    const r = 2.1 + Math.random() * 1.2, a = Math.random() * 6.2832, y = (Math.random() - 0.5) * 0.25 * r * 0.3;
    ap.push(r, y, a);
  }
  SOL.beltRaw = ap;
  SOL.belt = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0x8a8378, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.6 }));
  SOL.scene.add(SOL.belt);

  solControls(cv);
  el.querySelector('#solBack').onclick = solClose;
  el.querySelector('#solMode').onclick = (e) => { const m = e.target.dataset && e.target.dataset.m; if (m) solSetMode(m); };
  el.querySelector('#solPlay').onclick = () => { SOL.playing = !SOL.playing; solUi(); };
  el.querySelector('#solNow').onclick = () => { SOL.t = Date.now(); SOL.speed = 1; solUi(); };
  el.querySelector('#solSpeed').onchange = (e) => { SOL.speed = +e.target.value; SOL.playing = SOL.speed !== 0 || SOL.playing; solUi(); };
  el.querySelector('#solDate').onchange = (e) => { const d = new Date(e.target.value + 'T00:00:00Z'); if (!isNaN(d)) SOL.t = d.getTime(); };
  addEventListener('resize', solResize);
  solRebuildOrbits();
}

/* 滑鼠 / 觸控:拖曳旋轉、滾輪縮放、點選天體 */
function solControls(cv) {
  const v = SOL.view; let down = null, pinch = 0; const pts = new Map();
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); down = { x: e.clientX, y: e.clientY, moved: 0 }; };
  cv.onpointermove = (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()]; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) v.dist = Math.min(1500, Math.max(0.5, v.dist * (pinch / d)));
      pinch = d; pts.set(e.pointerId, e); return;
    }
    const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY;
    if (down) down.moved += Math.abs(dx) + Math.abs(dy);
    v.az -= dx * 0.006; v.el = Math.max(-1.45, Math.min(1.45, v.el + dy * 0.006));
    pts.set(e.pointerId, e);
  };
  cv.onpointerup = cv.onpointercancel = (e) => {
    pts.delete(e.pointerId); pinch = 0;
    if (down && down.moved < 5 && e.type === 'pointerup') solPick(e.clientX, e.clientY);
    down = null;
  };
  cv.onwheel = (e) => { e.preventDefault(); v.dist = Math.min(1500, Math.max(0.5, v.dist * Math.exp(e.deltaY * 0.0012))); };
}
function solPick(x, y) {
  const cv = SOL.el.querySelector('#solCv'), r = cv.getBoundingClientRect();
  let best = null, bd = 28;
  const list = [{ k: 'Sun', v: new THREE.Vector3() }, ...SOL.bodies.map((b) => ({ k: b.def[2], v: b.pos }))];
  for (const o of list) {
    const p = o.v.clone().project(SOL.cam); if (p.z > 1) continue;
    const d = Math.hypot((p.x * 0.5 + 0.5) * r.width + r.left - x, (-p.y * 0.5 + 0.5) * r.height + r.top - y);
    if (d < bd) { bd = d; best = o.k; }
  }
  solSelect(best);
}
function solSelect(k) {
  SOL.sel = k;
  SOL.view.follow = k;
  const info = SOL.el.querySelector('#solInfo');
  if (!k) { info.classList.add('hidden'); SOL.view.follow = null; return; }
  info.classList.remove('hidden');
  if (SOL.view.dist > 60 && k !== 'Sun') SOL.view.dist = Math.max(4, solBodyR(SOL_BODIES.find((b) => b[2] === k)) * 14);
  solInfoRender();
}
function solInfoRender() {
  const k = SOL.sel; if (!k) return;
  const info = SOL.el.querySelector('#solInfo'), date = new Date(SOL.t);
  const sun = k === 'Sun';
  const b = sun ? ['太陽', 'Sun', 'Sun', 0, 695700, 0] : SOL_BODIES.find((x) => x[2] === k);
  let rows = '';
  if (sun) {
    const e = solPos('Earth', date), d = Math.hypot(e.x, e.y, e.z);
    rows = row(L('離地球', 'From Earth'), `${d.toFixed(3)} AU`) + row(L('光時', 'Light time'), solLight(d * AU_KM));
  } else {
    const p = solPos(k, date), e = solPos('Earth', date);
    const rs = Math.hypot(p.x, p.y, p.z), re = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
    const p2 = solPos(k, new Date(SOL.t + 3600e3)), sp = Math.hypot(p2.x - p.x, p2.y - p.y, p2.z - p.z) * AU_KM / 3600;
    rows = row(L('離太陽', 'From Sun'), `${rs.toFixed(3)} AU（${fmt(Math.round(rs * AU_KM / 1e6))} ${L('百萬公里', 'M km')}）`)
      + (k === 'Earth' ? '' : row(L('離地球', 'From Earth'), `${re.toFixed(3)} AU（${fmt(Math.round(re * AU_KM / 1e6))} ${L('百萬公里', 'M km')}）`)
        + row(L('光時(到地球)', 'Light time (to Earth)'), solLight(re * AU_KM)))
      + row(L('軌道速度', 'Orbital speed'), `${sp.toFixed(1)} km/s`)
      + row(L('公轉週期', 'Orbital period'), `${b[5] >= 730 ? (b[5] / 365.25).toFixed(1) + L(' 年', ' yr') : b[5] + L(' 天', ' d')}`);
  }
  rows += row(L('半徑', 'Radius'), `${fmt(b[4])} km`);
  info.innerHTML = `<div class="sol-ih"><b>${esc(solName(b))}</b><a id="solX">✕</a></div>${rows}`;
  info.querySelector('#solX').onclick = () => solSelect(null);
  function row(a, v) { return `<div class="sol-r"><span>${a}</span><b>${v}</b></div>`; }
}
function solLight(km) {
  const s = km / C_KMS;
  if (s < 90) return `${s.toFixed(1)} ${L('秒', 's')}`;
  if (s < 5400) return `${(s / 60).toFixed(1)} ${L('分鐘', 'min')}`;
  return `${(s / 3600).toFixed(2)} ${L('小時', 'h')}`;
}

function solRebuildOrbits() {
  const date = new Date(SOL.t);
  for (const b of SOL.bodies) {
    const pts = [], N = b.def[2] === 'Mercury' ? 90 : 180, T = b.def[5] * 86400e3;
    for (let i = 0; i < N; i++) {
      const p = solMap(solPos(b.def[2], new Date(date.getTime() + (i / N) * T)));
      pts.push(p.x, p.y, p.z);
    }
    b.line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    b.line.geometry.computeBoundingSphere();
  }
  const bp = [];
  for (let i = 0; i < SOL.beltRaw.length; i += 3) {
    const r = solR(SOL.beltRaw[i]), a = SOL.beltRaw[i + 2];
    bp.push(r * Math.cos(a), SOL.beltRaw[i + 1] * 2, r * Math.sin(a));
  }
  SOL.belt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  SOL.belt.geometry.computeBoundingSphere();
  SOL.orbitsAt = SOL.t;
}
function solSetMode(m) {
  SOL.mode = m; solRebuildOrbits(); SOL.view.dist = m === 'log' ? 150 : 90; solUi(); solSync(true);
}
function solSync(force) {
  const date = new Date(SOL.t), sz = solSizes();
  SOL.sun.scale.setScalar(sz.sun);
  SOL.glow.scale.setScalar(sz.sun * 6);
  for (const b of SOL.bodies) {
    const p = solPos(b.def[2], date);
    b.au = Math.hypot(p.x, p.y, p.z);
    b.pos.copy(solMap(p));
    b.mesh.position.copy(b.pos);
    b.mesh.scale.setScalar(solBodyR(b.def) * sz.k);
    b.lab.textContent = solName(b.def);
  }
  const sat = SOL.bodies[5];
  SOL.ring.position.copy(sat.pos); SOL.ring.scale.setScalar(solBodyR(sat.def) * sz.k);
  if (SOL.sel && (force || (performance.now() - (SOL.infoAt || 0) > 250))) { SOL.infoAt = performance.now(); solInfoRender(); }
}

function solUi() {
  const el = SOL.el;
  el.querySelector('#solH').textContent = L('太陽系', 'Solar System');
  el.querySelector('#solSub').textContent = L('行星位置為即時計算(任何日期)。探測器將在下一階段加入。', 'Planet positions are computed live for any date. Spacecraft arrive in the next stage.');
  el.querySelector('#solBack').textContent = '← ' + L('回到地球', 'Back to Earth');
  const [a, b] = el.querySelectorAll('#solMode a');
  a.textContent = L('對數比例', 'Log scale'); b.textContent = L('真實比例', 'True scale');
  a.classList.toggle('active', SOL.mode === 'log'); b.classList.toggle('active', SOL.mode === 'real');
  el.querySelector('#solScaleNote').textContent = SOL.mode === 'log'
    ? L('⚠ 對數比例:距離經過壓縮,行星大小也放大了,僅供辨識,不是真實比例', '⚠ Log scale: distances are compressed and planets enlarged — not to scale')
    : L('真實距離(線性 AU),天體大小仍略為放大才看得見', 'True distances (linear AU); bodies slightly enlarged to stay visible');
  el.querySelector('#solPlay').textContent = SOL.playing ? '⏸' : '▶';
  const sp = el.querySelector('#solSpeed'), opts = [[-365, '−1 ' + L('年/秒', 'yr/s')], [-30, '−30 ' + L('天/秒', 'd/s')], [0, L('暫停', 'Paused')], [1 / 86400, '1×'], [1, '1 ' + L('天/秒', 'd/s')], [10, '10 ' + L('天/秒', 'd/s')], [30, '30 ' + L('天/秒', 'd/s')], [365, '1 ' + L('年/秒', 'yr/s')], [3650, '10 ' + L('年/秒', 'yr/s')]];
  if (sp.dataset.lang !== lang) { sp.innerHTML = opts.map(([v, s]) => `<option value="${v}">${s}</option>`).join(''); sp.dataset.lang = lang; }
  sp.value = String(SOL.speed);
  el.querySelector('#solNow').textContent = L('現在', 'Now');
}
function solResize() {
  if (!SOL.open || !SOL.r) return;
  const w = innerWidth, h = innerHeight;
  SOL.r.setSize(w, h, false); SOL.cam.aspect = w / h; SOL.cam.updateProjectionMatrix();
}
function solFrame(now) {
  if (!SOL.open) return;
  SOL.raf = requestAnimationFrame(solFrame);
  const dt = Math.min(0.1, (now - (SOL.last || now)) / 1000); SOL.last = now;
  if (SOL.playing) SOL.t += dt * SOL.speed * 86400e3;
  const di = SOL.el.querySelector('#solDate'); if (document.activeElement !== di) di.value = new Date(SOL.t).toISOString().slice(0, 10);
  solSync(false);
  const v = SOL.view;
  let tgt = new THREE.Vector3();
  if (v.follow && v.follow !== 'Sun') { const b = SOL.bodies.find((x) => x.def[2] === v.follow); if (b) tgt = b.pos; }
  v.target.lerp(tgt, 0.12);
  const ce = Math.cos(v.el);
  SOL.cam.position.set(v.target.x + v.dist * ce * Math.cos(v.az), v.target.y + v.dist * Math.sin(v.el), v.target.z + v.dist * ce * Math.sin(v.az));
  SOL.cam.lookAt(v.target);
  SOL.r.render(SOL.scene, SOL.cam);
  // 標籤
  const w = innerWidth, h = innerHeight, show = (el, vec, extra) => {
    const p = vec.clone().project(SOL.cam), on = p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05;
    el.style.display = on ? '' : 'none';
    if (on) el.style.transform = `translate(${(p.x * 0.5 + 0.5) * w + 8}px,${(-p.y * 0.5 + 0.5) * h - 8}px)`;
  };
  for (const b of SOL.bodies) { show(b.lab, b.pos); b.lab.classList.toggle('sel', SOL.sel === b.def[2]); }
}

async function solOpen() {
  if (SOL.open) return;
  if (!SOL.el) { SOL.el = document.createElement('div'); SOL.el.id = 'solar'; document.body.appendChild(SOL.el); }
  if (typeof dashOpen === 'function' && dashOpen()) closeDash();
  SOL.open = true;
  SOL.el.classList.remove('hidden');
  if (!SOL.ready) SOL.el.innerHTML = `<div class="dloading">${esc(t('loading'))}</div>`;
  $('#cesiumContainer').style.visibility = 'hidden';
  $('#timebar').style.visibility = 'hidden';
  viewer.useDefaultRenderLoop = false;
  try { await solLoad(); } catch (e) {
    SOL.el.innerHTML = `<div class="dloading">${L('3D 函式庫載入失敗(網路?)', '3D library failed to load (network?)')}<br><button class="dbtn" id="solErr">← ${L('回到地球', 'Back')}</button></div>`;
    SOL.el.querySelector('#solErr').onclick = solClose; SOL.loading = null; return;
  }
  if (!SOL.open) return;
  SOL.t = C.JulianDate.toDate(viewer.clock.currentTime).getTime();
  SOL.speed = 1; SOL.playing = true; SOL.last = 0;
  solResize(); solUi(); solRebuildOrbits(); solSync(true);
  cancelAnimationFrame(SOL.raf); SOL.raf = requestAnimationFrame(solFrame);
  scheduleHash();
}
function solClose() {
  if (!SOL.open) return;
  SOL.open = false; cancelAnimationFrame(SOL.raf);
  SOL.el.classList.add('hidden');
  if (SOL.ready) viewer.clock.currentTime = C.JulianDate.fromDate(new Date(SOL.t));   // 時間交還給地球模式
  $('#cesiumContainer').style.visibility = '';
  $('#timebar').style.visibility = '';
  viewer.useDefaultRenderLoop = true; viewer.resize();
  scheduleHash();
}
const solarOpen = () => SOL.open;
function solarLangChanged() { if (SOL.open && SOL.ready) { solUi(); solSync(true); } }
function initSolar() {
  $('#solarBtn').onclick = () => (SOL.open ? solClose() : solOpen());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && SOL.open) solClose(); });
}
