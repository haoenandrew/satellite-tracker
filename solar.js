/* 太陽系模式:點 🪐 打開,全螢幕 Three.js 場景(地球畫面暫停)。
 * 預設「真實」:真實距離(線性 AU)、真實天體大小、真實時間(1 秒 = 1 秒),天體依真實自轉週期與軸傾角旋轉。
 * 行星 / 月球位置:astronomy-engine(瀏覽器內離線計算,任何日期)。
 * 探測器位置:data/ephem.json(JPL Horizons 日心黃道座標,scripts/solar/fetch_ephem.py 產生),前端做三次內插。
 * 「示意(對數)」比例只用來看清楚內行星,畫面上會標示非真實比例。
 * 時間:打開時從地球模式的時鐘接過來,關閉時再交回去(共用時間)。
 * Three.js 與 astronomy-engine 只在第一次打開時才從 CDN 載入,首頁仍只載入 Cesium。
 */
'use strict';

const SOL = { open: false, ready: false, el: null, loading: null, mode: 'real', t: 0, speed: 1, playing: true, last: 0, sel: null, raf: 0, probes: [], lastLabel: 0, cinema: null };
const SOL_LIBS = [
  'https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/astronomy.browser.min.js',
];
const AU_KM = 149597870.7, C_KMS = 299792.458, SOL_UNIT = 2;   // 真實比例:1 AU = 2 場景單位
/* 中文名, 英文名, Astronomy body, 顏色, 半徑 km, 公轉週期 天, 自轉週期 小時(負=逆行), 軸傾角 度, 表面型態 */
const SOL_BODIES = [
  ['水星', 'Mercury', 'Mercury', 0xb5b0a8, 2440, 87.97, 1407.6, 0.03, 'rock'],
  ['金星', 'Venus', 'Venus', 0xe6c98a, 6052, 224.7, -5832.5, 177.4, 'cloud'],
  ['地球', 'Earth', 'Earth', 0x4f9df7, 6371, 365.25, 23.934, 23.44, 'earth'],
  ['火星', 'Mars', 'Mars', 0xd9694a, 3390, 687, 24.623, 25.19, 'rock'],
  ['木星', 'Jupiter', 'Jupiter', 0xd8b48a, 69911, 4333, 9.925, 3.13, 'bands'],
  ['土星', 'Saturn', 'Saturn', 0xe3d09a, 58232, 10759, 10.656, 26.73, 'bands'],
  ['天王星', 'Uranus', 'Uranus', 0x8fd6d9, 25362, 30687, -17.24, 97.77, 'cloud'],
  ['海王星', 'Neptune', 'Neptune', 0x5877e8, 24622, 60190, 16.11, 28.32, 'bands'],
  ['冥王星', 'Pluto', 'Pluto', 0xc9b8a6, 1188, 90560, -153.3, 122.5, 'rock'],
];
const SOL_SUN = ['太陽', 'Sun', 'Sun', 0xffd36a, 695700, 0, 609.1, 7.25];
const SOL_MOON = ['月球', 'Moon', 'Moon', 0xb8b5af, 1737.4, 27.32, 655.7, 6.7, 'rock'];
const solDef = (k) => (k === 'Sun' ? SOL_SUN : k === 'Moon' ? SOL_MOON : SOL_BODIES.find((x) => x[2] === k) || (typeof fxMoonDef === 'function' ? fxMoonDef(k) : null));
const solLoadScript = (src) => new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s);
});
const solName = (b) => L(b[0], b[1]);
const solJD = (ms) => ms / 86400000 + 2440587.5;
const solSpan = (sec) => {   // 速度顯示
  const a = Math.abs(sec); const s = sec < 0 ? '−' : '';
  if (a >= 86400 * 365) return `${s}${a / 86400 / 365.25} ${L('年/秒', 'yr/s')}`;
  if (a >= 86400) return `${s}${a / 86400} ${L('天/秒', 'd/s')}`;
  if (a >= 3600) return `${s}${a / 3600} ${L('小時/秒', 'h/s')}`;
  if (a >= 60) return `${s}${a / 60} ${L('分鐘/秒', 'min/s')}`;
  return `${s}${a}×`;
};

/* 距離 → 場景單位。log: Neptune(30 AU) ≈ 60 單位;real: 每 AU 2 單位 */
const solR = (au) => (SOL.mode === 'log' ? 10.5 * Math.log(1 + au / 0.1) : au * SOL_UNIT);
function solEcl(vec) { const v = Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECL(), vec); return { x: v.x, y: v.z, z: -v.y }; }   // → Three 座標(y 向上)
const solPos = (body, date) => solEcl(Astronomy.HelioVector(Astronomy.Body[body], date));
function solMap(p) {
  const r = Math.hypot(p.x, p.y, p.z) || 1e-9, k = solR(r) / r;
  return new THREE.Vector3(p.x * k, p.y * k, p.z * k);
}
/* 天體半徑(場景單位):真實比例用真實半徑;示意比例放大 */
const solBodyR = (b) => (SOL.mode === 'log' ? (b[2] === 'Sun' ? 2.4 : 0.45 + Math.log10(b[4] / 1000) * 0.55) : (b[4] / AU_KM) * SOL_UNIT);

const solJson = (n) => { const k = 'js_' + n; return (SOL[k] = SOL[k] || fetch(`data/${n}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { SOL[k] = null; return {}; })); };   // 儀表板與太陽系共用同一份
/* 先把貼圖抓進瀏覽器快取。low = 背景預載(滑到按鈕上或閒置時),不和畫面搶頻寬 */
const solTexUrl = (f) => 'assets/planets/' + (SOL.lowTex ? f.replace('_4k', '_2k') : f);
function solWarm(low) {
  if (SOL.warm) return; SOL.lowTex = innerWidth <= 760 || (navigator.deviceMemory || 8) < 4;      // 手機先用 2K,靠近那顆星球時再換 4K
  SOL.warm = [...Object.values(SOL_TEX), 'sunmap.webp', 'earthcloudmap.webp', 'earthcloudmaptrans.webp', 'saturn_ring.png'].map((f) => { const i = new Image(); if (low) i.fetchPriority = 'low'; i.crossOrigin = 'anonymous'; i.src = solTexUrl(f); return i; });
}
/* 手機:選到或靠近大貼圖的星球時,換成 4K */
function solTexHi(k) {
  const f = SOL_TEX[k]; if (!SOL.lowTex || !f || !/_4k/.test(f) || !SOL.ready) return; SOL.hi = SOL.hi || new Set(); if (SOL.hi.has(k)) return; SOL.hi.add(k);
  const b = [...SOL.bodies, SOL.moon].find((x) => x.def[2] === k); new THREE.TextureLoader().load('assets/planets/' + f, (tx) => { tx.anisotropy = 8; tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; const m = b.mesh.material, o = m.map; m.map = tx; m.needsUpdate = true; if (o) o.dispose(); });
}
/* 背景預載整套太陽系資源:滑鼠移到按鈕上,或桌機閒置且網路夠快時 */
function solPreload(low) {
  if (SOL.pre || SOL.ready) return; SOL.pre = true; lateLoad(); solWarm(low); solMissionsP(); solJson('ephem'); solJson('orbits');
  if (!window.THREE) import('three').then((m) => (window.THREE = window.THREE || m)).catch(() => {}); if (!window.Astronomy && typeof skyLib === 'function') skyLib().catch(() => {});
}
const solMissionsP = () => (SOL.mp = SOL.mp || fetch('data/missions.json').then((r) => r.json()).then((j) => j.missions || []).catch(() => []));
async function solLoad() {
  if (SOL.ready) return;
  if (!SOL.loading) SOL.loading = (async () => {
    solWarm();                                               // 貼圖和下面的函式庫、資料同時下載,不要排隊
    const lib = Promise.all([window.THREE || import('three').then((m) => (window.THREE = m)), window.Astronomy || Promise.all(SOL_LIBS.map(solLoadScript)), lateLoad()]);   // ES 模組版(和 glTF / Draco 載入器共用同一份 Three)
    const [ms, e, o] = await Promise.all([solMissionsP(), solJson('ephem'), solJson('orbits'), lib]);
    SOL.orbitsRaw = o || {};
    solBuild(ms, e, o);
    // 所有貼圖都載入才進畫面。網路很慢時(20 秒)不自動進去,而是給一顆「先進去」的按鈕由使用者決定
    let skip = null; const slow = setTimeout(() => { const o = SOL.el.querySelector('#solLoading'); if (o) { SOL.texSlow = true; solTexProgress(false); } }, 20000);
    await Promise.race([SOL.texPromise, new Promise((r) => { skip = r; SOL.texSkip = r; })]); clearTimeout(slow);
    SOL.ready = true;
    const ov = SOL.el.querySelector('#solLoading'); if (ov) ov.remove();
  })();
  await SOL.loading;
}

/* 貼圖都放在 assets/planets/(來源與授權見頁面右下角「貼圖來源」):
 * 地球 = NASA GIBS Blue Marble;月球 / 火星 / 水星 = NASA Trek(公有領域);
 * 金星(雲層)/ 木星 / 土星與環 / 天王星 / 海王星 = Solar System Scope(CC BY 4.0,依 NASA 資料製作;木星顏色經調整);冥王星 = 新視野號(NASA/JHUAPL/SwRI/USGS)。
 * 土星環貼圖:橫向 = 離土星中心 70,100 到 140,960 公里(真實的透明度與縫隙)。
 * 載入前先顯示程式產生的花紋,載入失敗就維持花紋。 */
/* 自轉造成的扁平:[赤道, 兩極] 半徑 ÷ 平均半徑 */
const SOL_OB = { Jupiter: [1.0226, 0.9563], Saturn: [1.0350, 0.9336], Uranus: [1.0077, 0.9846], Neptune: [1.0058, 0.9886] };
const SOL_TEX = {
  Mercury: 'mercury_4k.webp', Venus: 'venus_2k.webp', Earth: 'earth_4k.webp', Mars: 'mars_4k.webp', Jupiter: 'jupiter_4k.webp',
  Saturn: 'saturn_4k.webp', Uranus: 'uranus_2k.webp', Neptune: 'neptune_2k.webp', Pluto: 'plutomap_nh.webp', Moon: 'moon_4k.webp',
};
function solTexProgress(done) {
  SOL.texD = (SOL.texD || 0) + (done ? 1 : 0);
  const o = SOL.el && SOL.el.querySelector('#solLoading'); if (o && OPS.cover) opsCover(); if (o) o.innerHTML = `<div class="ld"><div class="ld-t">${L('正在準備太陽系', 'Preparing the solar system')}</div><div class="ld-bar"><i style="width:${SOL.texN ? Math.round(SOL.texD / SOL.texN * 100) : 0}%"></i></div><div class="ld-s">${L('載入行星與太陽的貼圖', 'Loading planet textures')} ${SOL.texD} / ${SOL.texN}</div>${SOL.texSlow ? `<button type="button" class="dbtn ld-skip" onclick="SOL.texSkip()">${L('網路較慢,先進去(貼圖之後補上)', 'Slow network: enter now, textures will follow')}</button>` : ''}</div>`;
}
function solApplyTextures() {
  const ld = new THREE.TextureLoader(); SOL.texN = 0; SOL.texD = 0; const all = [];
  const load = (file, ok) => { SOL.texN++; const pr = new Promise((res) => ld.load(solTexUrl(file), (tx) => {
    tx.anisotropy = 8; if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace; try { ok(tx); } catch (e) { console.warn(e); } solTexProgress(true); res();
  }, undefined, () => { console.warn('貼圖載入失敗', file); solTexProgress(true); res(); })); all.push(pr); return pr; };
  for (const b of [...SOL.bodies, SOL.moon]) {
    const f = SOL_TEX[b.def[2]]; if (!f) continue;
    load(f, (tx) => { tx.wrapS = THREE.RepeatWrapping; const m = b.mesh.material; m.map = tx; m.color.set(0xffffff); m.needsUpdate = true; });
  }
  load('sunmap.webp', (tx) => { tx.wrapS = THREE.RepeatWrapping; SOL.sun.material.map = tx; SOL.sun.material.color.set(0xffffff); SOL.sun.material.needsUpdate = true; });
  load('earth_sea.webp', (tx) => { tx.colorSpace = THREE.NoColorSpace; tx.wrapS = THREE.RepeatWrapping; const m = SOL.bodies[2].mesh.material; m.roughnessMap = tx; m.needsUpdate = true; });
  const cm = SOL.bodies[2].clouds.material;
  let c1 = null, c2 = null;
  const pc = [load('earthcloudmap.webp', (t) => { c1 = t; }), load('earthcloudmaptrans.webp', (t) => { c2 = t; })];
  Promise.all(pc).then(() => { if (cm.userData.live || !c1 || !c2) return; c1.wrapS = c2.wrapS = THREE.RepeatWrapping; cm.map = c1; cm.alphaMap = c2; cm.needsUpdate = true; });
  if (typeof CLOUD_URL === 'string') {
    SOL.texN++;
    all.push(new Promise((res) => { const fin = () => { solTexProgress(true); res(); }; setTimeout(fin, 7000);   // 即時雲圖最多等 7 秒,不擋住進入畫面
    const im = new Image(); im.crossOrigin = 'anonymous'; im.onerror = fin;
    im.onload = () => { const tx = new THREE.Texture(im); tx.needsUpdate = true; tx.wrapS = THREE.RepeatWrapping; tx.anisotropy = 8; if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace; cm.userData.live = true; cm.map = tx; cm.alphaMap = null; cm.needsUpdate = true; fin(); };
    im.src = CLOUD_URL; }));
  }
  load('saturn_ring.png', (tx) => {
    const m = SOL.ring.material, pos = SOL.ring.geometry.attributes.position, uv = SOL.ring.geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - 1.2038) / (2.4207 - 1.2038), 0.5);
    uv.needsUpdate = true; tx.anisotropy = 16; m.map = tx; m.alphaMap = null; m.color.set(0xffffff); m.opacity = 1; m.depthWrite = false; m.needsUpdate = true;
  });
  SOL.texPromise = Promise.all(all);
  solTexProgress(false);
}

/* 真實自轉姿態:IAU 轉軸(astronomy-engine 的 RotationAxis)→ 本體座標軸 → Three 座標 */
function solOrient(body, date, withSpin) {
  const ax = Astronomy.RotationAxis(Astronomy.Body[body], date);
  const al = (ax.ra * 15 * Math.PI) / 180, W = withSpin ? (ax.spin * Math.PI) / 180 : 0;
  const z = [ax.north.x, ax.north.y, ax.north.z], N = [-Math.sin(al), Math.cos(al), 0];
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const zN = cr(z, N), x = [0, 1, 2].map((i) => Math.cos(W) * N[i] + Math.sin(W) * zN[i]), y = cr(z, x);
  const rot = Astronomy.Rotation_EQJ_ECL();
  const T = (v) => { const r = Astronomy.RotateVector(rot, new Astronomy.Vector(v[0], v[1], v[2], date)); return new THREE.Vector3(r.x, r.z, -r.y); };
  // Three 球體:本地 +x = 經度 0,本地 +y = 北極,本地 −z = 東
  const m = new THREE.Matrix4().makeBasis(T(x), T(z), T(y).negate());
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

/* 程式產生的表面花紋(不用外部貼圖,沒有授權問題;只是讓自轉看得出來) */
function solTexture(kind, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'), col = new THREE.Color(color), css = (k, a = 1) => `rgba(${Math.round(col.r * 255 * k)},${Math.round(col.g * 255 * k)},${Math.round(col.b * 255 * k)},${a})`;
  g.fillStyle = css(1); g.fillRect(0, 0, 256, 128);
  let seed = color; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  if (kind === 'bands') { for (let y = 0; y < 128; y += 4) { g.fillStyle = css(0.7 + rnd() * 0.5, 0.75); g.fillRect(0, y, 256, 2 + rnd() * 4); } }
  else if (kind === 'earth') {
    g.fillStyle = '#2c6fd0'; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${70 + rnd() * 60},${130 + rnd() * 50},${60},0.95)`; g.beginPath(); g.ellipse(rnd() * 256, 20 + rnd() * 88, 8 + rnd() * 24, 5 + rnd() * 12, rnd() * 3, 0, 6.28); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 0, 256, 8); g.fillRect(0, 120, 256, 8);
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 128, 10 + rnd() * 24, 3 + rnd() * 5, 0, 0, 6.28); g.fill(); }
  } else if (kind === 'cloud') { for (let i = 0; i < 40; i++) { g.fillStyle = css(0.85 + rnd() * 0.3, 0.5); g.beginPath(); g.ellipse(rnd() * 256, rnd() * 128, 14 + rnd() * 30, 3 + rnd() * 8, 0, 0, 6.28); g.fill(); } }
  else { for (let i = 0; i < 70; i++) { g.fillStyle = css(0.55 + rnd() * 0.6, 0.6); g.beginPath(); g.arc(rnd() * 256, rnd() * 128, 2 + rnd() * 9, 0, 6.28); g.fill(); } }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.RepeatWrapping; return tx;
}

function mobileListBtn(el, sel) {           // 手機:清單預設收起,用左下角按鈕開關
  const b = el.querySelector('.m-listbtn'), l = el.querySelector(sel); if (!b || !l) return;
  b.innerHTML = ic('menu') + '<span>' + L('清單', 'List') + '</span>';
  b.onclick = () => {
    if (innerWidth > 760 && el.id === 'solar') { el.classList.remove('list-min'); return; }
    const open = l.classList.toggle('open');
    if (open && innerWidth <= 760 && el.id === 'solar') {
      if (typeof S5 !== 'undefined' && S5.tool) solTool(null);
      if (typeof S5 !== 'undefined' && S5.hist) solHistStop(false);
      el.querySelector('#solHist')?.classList.add('hidden');
    }
  };
  // 依頂列與「自由移動」提示框的實際高度定位,不再寫死 top
  const place = () => { if (!b.isConnected) return; let y = 8; for (const q of ['.sol-top', '#solFreeHint:not(.hidden)', '.bv-top']) { const n = el.querySelector(q); if (n && n.offsetHeight) y = Math.max(y, n.getBoundingClientRect().bottom - el.getBoundingClientRect().top + 8); } b.style.top = y + 'px'; };
  if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(place); ['.sol-top', '#solFreeHint', '.bv-top'].forEach((q) => { const n = el.querySelector(q); if (n) ro.observe(n); }); }
  addEventListener('resize', place); addEventListener('orientationchange', () => setTimeout(place, 120)); setTimeout(place, 50);
  l.addEventListener('click', (e) => { if (e.target.closest('.sol-it[data-k],.sol-it[data-i]')) setTimeout(() => l.classList.remove('open'), 50); });
}
function solBuild(missions, eph, orbits) {
  const el = SOL.el;
  el.innerHTML = `
    <div id="solLoading" class="sol-loading"></div>
    <canvas id="solCv"></canvas>
    <div id="solLabels"></div>
    <div class="dtop sol-top">
      <div class="dtitle"><h1>${ic('planet')}<span id="solH"></span></h1><p id="solSub"></p></div>
      <div class="dnav">
        <button class="dbtn" id="solThBtn"></button><button class="dbtn" id="solHome"></button><button class="dbtn" id="solFreeBtn"></button><button class="dbtn" id="solHistBtn"></button><button class="dbtn" id="solDistBtn"></button><button class="dbtn" id="solDsnBtn"></button>
        <button class="dbtn" id="solBack"></button>
      </div>
    </div>
    <div id="solList" class="sol-list"><input id="solQ" type="search" autocomplete="off"><div class="sol-flt"><select id="solF"></select><select id="solC"></select><select id="solT"></select><select id="solK"></select><select id="solS"></select><label class="chk sol-livechk"><input type="checkbox" id="solOnlyLive"><span id="solOnlyLiveT"></span></label></div><div id="solN" class="sol-n"></div><div id="solItems"></div><button type="button" class="sol-crbtn" id="solCrM"></button></div>
    <div id="solInfo" class="sol-info hidden"></div>
    <div id="solTool" class="sol-info sol-tool hidden"></div>
    <div id="solHist" class="sol-hist hidden"></div>
    <div id="solScaleNote" class="sol-note"></div>
    <div id="solZoom" class="sol-zoom"></div>
    <div id="solFreeHint" class="sol-freehint hidden"></div>
    <div id="solCredit" class="sol-credit"><div class="sol-crpop hidden" id="solCrPop"></div><button type="button" class="sol-crbtn" id="solCrBtn" aria-expanded="false" aria-controls="solCrPop"></button></div>
    <div class="sol-bar">
      <button class="mini" id="solPlay"></button>
      <span class="sol-live" id="solLive"></span>
      <span id="solClock"></span>
      <input type="date" id="solDate">
      <select id="solSpeed"></select>
      <button class="mini" id="solNow"></button>
    </div>
    <button class="m-listbtn" id="solListBtn"></button><button type="button" class="sol-lmin" id="solListMin">${ic('chevleft')}</button>`;
  mobileListBtn(el, '.sol-list'); el.querySelector('#solListMin').onclick = () => el.classList.add('list-min');
  const cv = el.querySelector('#solCv');
  const R = (SOL.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, logarithmicDepthBuffer: true }));
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  R.setClearColor(0x000000, 1);
  SOL.scene = new THREE.Scene();
  SOL.cam = new THREE.PerspectiveCamera(45, 1, 1e-6, 1e5);
  SOL.view = { az: 0.6, el: 0.55, dist: 110, target: new THREE.Vector3(), follow: null };

  const sp = [];
  for (let i = 0; i < 1800; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * 6.2832, r = Math.sqrt(1 - u * u), d = 3000;
    sp.push(d * r * Math.cos(a), d * u, d * r * Math.sin(a));
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  SOL.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7 }));
  SOL.scene.add(SOL.stars);

  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffd36a, toneMapped: false });
  sunMat.onBeforeCompile = (sh) => {            // 邊緣昏暗(limb darkening):太陽盤面中心亮、邊緣暗紅
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN = normalize(normalMatrix * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <opaque_fragment>', 'float mu = clamp(vN.z, 0.0, 1.0), lu = dot(outgoingLight, vec3(.3, .6, .1)); vec3 sc = mix(vec3(.55, .13, .01), vec3(1.0, .60, .17), smoothstep(.02, .45, lu)); sc = mix(sc, vec3(1.0, .90, .66), smoothstep(.35, .95, lu) * (0.35 + 0.65 * mu)); outgoingLight = sc * (0.34 + 0.66 * pow(mu, 0.55)) * mix(vec3(1.0, .72, .42), vec3(1.0), smoothstep(0.0, 0.55, mu)) * 1.12;\n#include <opaque_fragment>');
  };
  SOL.sun = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), sunMat);
  SOL.scene.add(SOL.sun);
  /* 光暈:像相機拍太陽一樣,越外圍越淡(近似反平方),不加星芒 */
  const gc = document.createElement('canvas'); gc.width = gc.height = 512;
  const g = gc.getContext('2d'), gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  for (let i = 0; i <= 40; i++) { const x = i / 40, f = Math.pow(1 - x, 2) * Math.min(1, 0.02 / (x * x + 0.02)) * 0.95 + Math.pow(1 - x, 3) * 0.04; gr.addColorStop(x, `rgba(255,${Math.round(222 - 90 * Math.sqrt(x))},${Math.round(170 - 140 * Math.sqrt(x))},${f.toFixed(4)})`); }
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  SOL.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  SOL.scene.add(SOL.glow);
  SOL.scene.add(new THREE.AmbientLight(0xffffff, 0.22));
  SOL.scene.add(new THREE.PointLight(0xffffff, 2.6, 0, 0));

  const mkBody = (def, withOrbit) => {
    const grp = new THREE.Group(), tilt = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshStandardMaterial({ map: solTexture(def[8], def[3]), roughness: 0.95, metalness: 0 }));
    tilt.rotation.x = -(def[7] * Math.PI) / 180;   // 地球:北極在場景座標是 (0, cos ε, −sin ε);其他行星每次由 solOrient 覆寫
    tilt.add(mesh); grp.add(tilt); SOL.scene.add(grp);
    const o = { def, grp, mesh, tilt, pos: new THREE.Vector3(), au: 0 };
    if (withOrbit) { o.line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(def[3]).lerp(new THREE.Color(0xffffff), 0.06), transparent: true, opacity: 0.38 })); o.fade = fxFade(o.line.material, 0.2, 2.4, true); SOL.scene.add(o.line); }
    const lab = document.createElement('div'); lab.className = 'sol-lab'; el.querySelector('#solLabels').appendChild(lab);
    lab.onclick = () => solSelect({ t: 'b', k: def[2] });
    o.lab = lab; return o;
  };
  SOL.bodies = SOL_BODIES.map((b) => mkBody(b, true));
  SOL.moon = mkBody(SOL_MOON, false);
  const eb = SOL.bodies[2];
  eb.mesh.material.color.set(0xffffff); eb.mesh.material.roughness = 0.8;
  eb.mesh.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;\n#ifdef USE_ROUGHNESSMAP\nroughnessFactor = mix(0.92, 0.4, texture2D(roughnessMap, vRoughnessMapUv).g);\n#endif'); };   // 海面反光
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.018, 48, 24), new THREE.MeshBasicMaterial({ color: 0x5aa2ff, transparent: true, opacity: 0.16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  eb.tilt.add(atm);
  eb.atm = atm;
  // 雲層:先用專案內的靜態雲圖,再嘗試換成即時衛星雲圖(和地球模式同一份);雲跟著地球自轉(固定在經緯度上)
  eb.clouds = new THREE.Mesh(new THREE.SphereGeometry(1.006, 64, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, roughness: 1, metalness: 0, depthWrite: false }));
  eb.tilt.add(eb.clouds);
  solApplyTextures();
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2038, 2.4207, 180, 2), new THREE.MeshBasicMaterial({ color: 0xd9c690, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
  SOL.bodies[5].grp.add(ring); SOL.ring = ring;
  // 固定像素大小的標記點(真實比例下行星小到看不見,靠這個找得到)
  SOL.markGeo = new THREE.BufferGeometry();
  SOL.marks = new THREE.Points(SOL.markGeo, new THREE.PointsMaterial({ map: fxDot('planet'), size: 22, sizeAttenuation: false, vertexColors: true, transparent: true, depthTest: false, depthWrite: false }));
  SOL.scene.add(SOL.marks);

  const ap = [];                                   // 小行星帶(示意點,不是真實小行星位置)
  for (let i = 0; i < 2500; i++) ap.push(2.1 + Math.random() * 1.2, (Math.random() - 0.5) * 0.08, Math.random() * 6.2832);
  SOL.beltRaw = ap;
  SOL.belt = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0x8a8378, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.6 }));
  SOL.scene.add(SOL.belt);

  solBuildProbes(missions, eph, orbits || {});
  if (typeof cometBuild === 'function') cometBuild();
  if (typeof solFxInit === 'function') solFxInit();
  solControls(cv);
  el.querySelector('#solBack').onclick = solClose;
  el.querySelector('#solThBtn').onclick = theatreGo;
  el.querySelector('#solPlay').onclick = () => { SOL.playing = !SOL.playing; solUi(); };
  el.querySelector('#solNow').onclick = () => { SOL.t = Date.now(); SOL.speed = 1; SOL.playing = true; solUi(); };
  el.querySelector('#solSpeed').onchange = (e) => { SOL.speed = +e.target.value; SOL.playing = true; solUi(); };
  el.querySelector('#solDate').onchange = (e) => { const d = new Date(e.target.value + 'T' + new Date(SOL.t).toISOString().slice(11, 19) + 'Z'); if (!isNaN(d)) { SOL.t = d.getTime(); solRebuildOrbits(); } };
  el.querySelector('#solQ').oninput = solList;
  el.querySelector('#solFreeBtn').onclick = () => solFreeToggle(!FREE.on);
  el.querySelector('#solHome').onclick = () => {   // 回到全景:取消選取、離開自由移動、鏡頭回到初始
    solCinemaClear();
    if (FREE.on) solFreeToggle(false);
    SOL.preview = null; solSelect(null); Object.assign(SOL.view, { az: 0.6, el: 0.55, dist: 110 }); SOL.view.follow = null;
  };
  ['#solF', '#solC', '#solT', '#solK', '#solS', '#solOnlyLive'].forEach((q) => (el.querySelector(q).onchange = solList));
  addEventListener('resize', solResize);
  solS5Init();
  solRebuildOrbits();
}

/* ---------- 探測器 ---------- */
/* 火星著陸器:降落日、結束日、地點(緯度 °N、經度 °E)。降落後位置固定在地表,隨火星自轉 */
const SOL_LAND = {
  '1996-068': { w: 'Mars', from: '1997-07-04', to: '1997-09-27', lat: 19.13, lon: 326.75 },   // Mars Pathfinder
  '2003-027': { w: 'Mars', from: '2004-01-04', to: '2011-05-25', lat: -14.57, lon: 175.47 },  // Spirit
  '2003-032': { w: 'Mars', from: '2004-01-25', to: '2019-02-13', lat: -1.95, lon: 354.47 },   // Opportunity
  '2007-034': { w: 'Mars', from: '2008-05-25', to: '2008-11-02', lat: 68.22, lon: 234.25 },   // Phoenix
  '2011-070': { w: 'Mars', from: '2012-08-06', to: null, lat: -4.59, lon: 137.44 },            // Curiosity(蓋爾撞擊坑)
  '2018-042': { w: 'Mars', from: '2018-11-26', to: '2022-12-21', lat: 4.50, lon: 135.62 },     // InSight
  '2020-052': { w: 'Mars', from: '2021-02-18', to: null, lat: 18.44, lon: 77.45 },             // Perseverance(傑澤羅撞擊坑)
};
/* 二體(克卜勒)傳播:由 Horizons 的行星中心狀態向量(km, km/s,黃道座標)求軌道要素,畫橢圓並算即時位置 */
function solKepler(o) {
  const r = o.r, v = o.v, mu = o.mu, rm = Math.hypot(...r), v2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
  const a = 1 / (2 / rm - v2 / mu); if (!(a > 0)) return null;
  const cr = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const h = cr(r, v), vh = cr(v, h), ev = [0, 1, 2].map((i) => vh[i] / mu - r[i] / rm), e = Math.hypot(...ev);
  if (!(e < 0.98)) return null;
  const hm = Math.hypot(...h), W = h.map((x) => x / hm), P = e > 1e-6 ? ev.map((x) => x / e) : r.map((x) => x / rm), Q = cr(W, P);
  const rv = r[0] * v[0] + r[1] * v[1] + r[2] * v[2], E0 = Math.atan2(rv / Math.sqrt(mu * a), 1 - rm / a), M0 = E0 - e * Math.sin(E0);
  return { a, e, b: a * Math.sqrt(1 - e * e), n: Math.sqrt(mu / (a * a * a)), M0, P, Q, t0: o.jd, period: (2 * Math.PI) / Math.sqrt(mu / (a * a * a)) };
}
function solKeplerAt(k, jd, E) {   // → 行星中心黃道座標 km;E 省略就依時間算
  if (E === undefined) {
    let M = (k.M0 + k.n * (jd - k.t0) * 86400) % (2 * Math.PI); E = M;
    for (let i = 0; i < 8; i++) E -= (E - k.e * Math.sin(E) - M) / (1 - k.e * Math.cos(E));
  }
  const x = k.a * (Math.cos(E) - k.e), y = k.b * Math.sin(E);
  return [0, 1, 2].map((i) => x * k.P[i] + y * k.Q[i]);
}
const solKmToScene = (v) => new THREE.Vector3(v[0], v[2], -v[1]).multiplyScalar(SOL_UNIT / AU_KM);   // 黃道 → Three,km → 場景單位

function solBuildProbes(missions, eph, orbits) {
  SOL.probes = [];
  for (const m of missions) {
    const e = eph[m.launch_tag]; if (!e) continue;
    const n = e.n, P = new Float64Array(n * 3); let x = 0, y = 0, z = 0;
    for (let i = 0; i < n; i++) { x += e.d[i * 3]; y += e.d[i * 3 + 1]; z += e.d[i * 3 + 2]; P[i * 3] = x / 1e6; P[i * 3 + 1] = z / 1e6; P[i * 3 + 2] = -y / 1e6; }   // → Three 座標
    const pr = { m, e, P, j0: e.j0, dt: e.dt, n, pos: new THREE.Vector3(), au: 0, on: false, orb: null, land: SOL_LAND[m.launch_tag] || null };
    const ob = orbits[m.launch_tag];
    if (ob) { const k = solKepler(ob); if (k) pr.orb = { k, center: ob.center, ring: null }; }
    SOL.probes.push(pr);
  }
  const byP = new Map(SOL.probes.map((p) => [p.m.launch_tag, p]));
  SOL.all = missions.map((m) => ({ m, p: byP.get(m.launch_tag) || null }));
  SOL.byTag = new Map(SOL.all.map((x) => [x.m.launch_tag, x]));
  SOL.byBody = {};
  for (const x of SOL.all) for (const t of new Set((x.m.targets || []).map((t) => t.body))) (SOL.byBody[t] = SOL.byBody[t] || []).push(x);
  const rk = { active: 0, unknown: 1, ended: 2 };
  SOL.all.sort((a, b) => rk[a.m.status] - rk[b.m.status] || b.m.launch.localeCompare(a.m.launch));
  SOL.probes.sort((a, b) => (b.m.status === 'active') - (a.m.status === 'active') || a.m.launch.localeCompare(b.m.launch));
  // 路徑:全部畫淡線
  // 未選取的探測器:只畫「最近一小段時間 → 現在」的尾跡(顏色由暗漸亮);選取後才畫完整路徑
  const TN = SOL_TRAIL_N;
  SOL.trPos = new Float32Array(SOL.probes.length * TN * 6); SOL.trCol = new Float32Array(SOL.probes.length * TN * 6);
  SOL.trGeo = new THREE.BufferGeometry();
  SOL.trGeo.setAttribute('position', new THREE.BufferAttribute(SOL.trPos, 3).setUsage(THREE.DynamicDrawUsage));
  SOL.trGeo.setAttribute('color', new THREE.BufferAttribute(SOL.trCol, 3).setUsage(THREE.DynamicDrawUsage));
  SOL.trails = new THREE.LineSegments(SOL.trGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  SOL.trails.frustumCulled = false;
  SOL.scene.add(SOL.trails);
  SOL.selPast = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd36a, transparent: true }));
  SOL.selFuture = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0x7fb6ff, dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0.8 }));
  SOL.scene.add(SOL.selPast, SOL.selFuture);
  // 近距離軌跡:放大到探測器附近時改用「以探測器為原點」的相對座標重畫(float32 的絕對座標在 45 AU 處有數百公里誤差,放大後線會抖、小點會偏離模型)
  for (const [k, c] of [['nearPast', 0xffd36a], ['nearFut', 0x7fb6ff]]) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 97), 3).setUsage(THREE.DynamicDrawUsage));
    SOL[k] = new THREE.Line(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: k === 'nearFut' ? 0.85 : 1 })); SOL[k].frustumCulled = false; SOL[k].visible = false; SOL.scene.add(SOL[k]);
  }
  SOL.pGeo = new THREE.BufferGeometry();
  SOL.pPts = new THREE.Points(SOL.pGeo, new THREE.PointsMaterial({ map: fxDot('probe'), size: 15, sizeAttenuation: false, vertexColors: true, depthTest: false, depthWrite: false, transparent: true }));
  SOL.scene.add(SOL.pPts);
  for (const p of SOL.probes) {
    const lab = document.createElement('div'); lab.className = 'sol-lab sol-plab'; SOL.el.querySelector('#solLabels').appendChild(lab);
    lab.onclick = () => solSelect({ t: 'p', k: p.m.launch_tag });
    p.lab = lab;
    if (p.orb) {   // 軌道橢圓(行星中心座標,畫面上跟著行星移動)
      const pts = []; for (let i = 0; i < 180; i++) pts.push(solKmToScene(solKeplerAt(p.orb.k, 0, (i / 180) * 2 * Math.PI)));
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: p.m.status === 'active' ? 0x6fe3a8 : 0x9fadc6, transparent: true, opacity: 0.5 }));
      ring.visible = false; SOL.scene.add(ring); p.orb.ring = ring;
    }
  }
}
/* Catmull-Rom 內插;超出範圍回傳 null */
function solProbeAt(p, jd, out) {
  if (p.pre) { const q = voyAt(p, jd, out); if (q) return q; }   // 航程導覽的密集星曆
  const f = (jd - p.j0) / p.dt;
  if (f < 0 || f > p.n - 1) return null;
  const i = Math.min(p.n - 2, Math.floor(f)), u = f - i, P = p.P, n = p.n;
  const i0 = Math.max(0, i - 1), i1 = i, i2 = i + 1, i3 = Math.min(n - 1, i + 2), u2 = u * u, u3 = u2 * u;
  for (let k = 0; k < 3; k++) {
    const a = P[i0 * 3 + k], b = P[i1 * 3 + k], c = P[i2 * 3 + k], d = P[i3 * 3 + k];
    out[k] = 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  }
  if (p.dense) solDenseBlend(p, jd, out);
  return out;
}
/* 高密度片段(events.js 載入的 data/event_ephem):近距離遭遇前後 ±1.5 天、每 10 分鐘一點;片段外以端點差值平滑淡出 */
function solDenseBlend(p, jd, out) {
  const dt = p.denseDt;
  for (const sg of p.dense) {
    const f = (jd - sg.j0) / dt, n = sg.n;
    if (f >= 0 && f <= n - 1) {                       // 片段內:完全採用高密度位置
      const i = Math.min(n - 2, Math.floor(f)), u = f - i, u2 = u * u, u3 = u2 * u, P = sg.P, i0 = Math.max(0, i - 1), i3 = Math.min(n - 1, i + 2);
      for (let k = 0; k < 3; k++) {
        const a = P[i0 * 3 + k], b = P[i * 3 + k], c = P[(i + 1) * 3 + k], d = P[i3 * 3 + k];
        out[k] = 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      }
      return;
    }
    // 片段外:把「片段端點與主星曆的差」沿主星曆一個步長(至少 1 天)平滑淡出,位置才不會在片段邊界跳動
    const away = f < 0 ? -f * dt : (f - (n - 1)) * dt;
    if (away < sg.F) {
      const e = 1 - away / sg.F, w = e * e * (3 - 2 * e), c = f < 0 ? sg.c0 : sg.c1;
      out[0] += c[0] * w; out[1] += c[1] * w; out[2] += c[2] * w;
      return;
    }
  }
}
const probeColor = (p) => (p.m.status === 'active' ? [0.12, 0.78, 0.4] : p.m.status === 'ended' ? [0.35, 0.42, 0.57] : [1, 0.6, 0.18]);
const SOL_TRAIL_N = 180, SOL_TRAIL_DAYS = 180;   // 尾跡:最近 180 天;段數依星曆密度(12~180 段),快速探測器才不會變多邊形
function solProbeLines_unused() {
  const seg = [];
  for (const p of SOL.probes) {
    let prev = null;
    for (let i = 0; i < p.n; i += 2) {
      const v = solMap({ x: p.P[i * 3], y: p.P[i * 3 + 1], z: p.P[i * 3 + 2] });
      if (prev) seg.push(prev.x, prev.y, prev.z, v.x, v.y, v.z);
      prev = v;
    }
  }
  SOL.pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); SOL.pathGeo.computeBoundingSphere();
}
/* 鏡頭近到看得見 3D 模型(約 800 倍模型半徑內)時,小點與軌跡線都隱藏;拉遠又出現。所有探測器共用。 */
const SOL_MODEL_NEAR = 800;
/* 點選探測器的運鏡:先把鏡頭中心移到探測器(前 45%),再把距離以對數方式拉近到約 50 公尺寬(後 85%),兩者各自緩入緩出,
 * 不會像以前那樣「目標還沒到、距離已經縮很小」而讓探測器從畫面外猛然衝進來。到達後開始慢速繞轉(v.spin)。 */
function solFlyStep(dt, tgt) {
  const v = SOL.view, F = v.fly;
  if (v.dist !== F.lastD || FREE.on || (typeof EV !== 'undefined' && EV.rp)) { v.fly = null; return; }   // 被別處改了距離(使用者操作、重播運鏡)→ 放棄
  F.t += dt;
  const s = Math.min(1, F.t / F.dur), ez = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const from = F.from ? solPosOf(F.from) : F.T0;   // 起點:原本跟隨的天體「現在」的位置(會動);沒有就用起飛時的鏡頭中心
  if (F.arch) {   // 縮小時「轉向」目標:鏡頭先沿視線倒退,同時視線(看的點)從舊探測器滑向新探測器,再從原地筆直推進
    let e = ez((s - 0.2) / 0.6); const r = s < 0.5 ? Math.exp(Math.log(F.d0) + (F.arch - Math.log(F.d0)) * ez(s / 0.5)) : Math.exp(Math.log(F.r2s) + (Math.log(F.d1) - Math.log(F.r2s)) * ez((s - 0.5) / 0.5));
    // 轉向需要鏡頭離得夠遠(看的點移動 e×間距,鏡頭至少要有它的兩倍距離),所以 e 受目前鏡頭距離限制:越拉遠才轉得越多
    const Dm = Math.exp(F.arch); e = s < 0.5 ? Math.min(e, 0.5 * r / Dm * ez((s - 0.08) / 0.42)) : Math.max(e, 1 - 0.5 * r / F.r2s * ez((0.92 - s) / 0.42));   // 乘上緩入/緩出係數:視線方向從 0 開始慢慢偏、最後慢慢收回,不會在某一幀突然轉一個角度
    const BA = tgt.clone().sub(from);   // 舊→新(只在兩者間距尺度上用,不與 1e-9 的小量直接相減,避免浮點誤差)
    const off = s < 0.5 ? F.dir0.clone().multiplyScalar(r).addScaledVector(BA, -e) : BA.multiplyScalar(1 - e).addScaledVector(F.u, r);
    v.target.copy(from).lerp(tgt, e);
    const L2 = off.length() || 1e-12; v.dist = L2; v.el = Math.asin(Math.max(-1, Math.min(1, off.y / L2))); v.az = Math.atan2(off.z, off.x);
  } else {
    v.target.copy(from).lerp(tgt, ez(s / 0.45));
    v.dist = Math.exp(Math.log(F.d0) * (1 - ez((s - 0.15) / 0.85)) + Math.log(F.d1) * ez((s - 0.15) / 0.85));
  }
  F.lastD = v.dist;
  if (s >= 1) {
    const g = Math.max(F.goal, solMinDist());
    if (g < v.dist * 0.98) v.fly = { t: 0, d0: v.dist, d1: g, goal: F.goal, T0: v.target.clone(), from: null, dur: 2.2, lastD: v.dist, arch: 0 };   // 滑行途中模型才載入、最小距離變小:再補一小段
    else { v.fly = null; v.spin = SOL.mode === 'real' && !!SOL.sel && SOL.sel.t === 'p'; }
  }
}
function solZoomSmooth(dt) {   // 滾輪縮放:距離以 log 空間指數趨近目標(約 0.1 秒收斂 90%),畫面不再一格一跳
  const v = SOL.view; if (v.zGoal == null) return;
  if (v.zLast !== v.dist) { v.zGoal = null; v.zFly = 0; return; }   // 別處(飛行、選取、重設視角)改了距離 → 放棄滾輪目標
  if (v.zFly) v.zGoal = Math.max(v.zFly, solMinDist());   // 模型載入後最小距離會變(依模型大小),滑行終點隨之更新
  const k = 1 - Math.exp(-dt * (v.zRate || 16)), lg = Math.log(v.zGoal / v.dist);
  if (Math.abs(lg) < 0.0015) { v.dist = v.zGoal; v.zGoal = null; v.zRate = 0; v.zFly = 0; } else v.dist *= Math.exp(lg * k);
  v.zLast = v.dist;
}
function solZoomInd(nearKey) {   // 左下角:目前放大倍率與畫面寬度,讓人知道自己有沒有在放大
  const el = SOL.el.querySelector('#solZoom'); if (!el) return;
  const d = SOL.view.dist, mag = (SOL.mode === 'log' ? 150 : 110) / d, big = mag >= 50;
  const km = d * 2 * Math.tan(SOL.cam.fov * Math.PI / 360) * (SOL.cam.aspect || 1.6) * AU_KM / SOL_UNIT;
  const fk = (k) => k < 1 ? L(`${Math.round(k * 1000)} 公尺`, `${Math.round(k * 1000)} m`) : k < 1e4 ? L(`${k.toFixed(k < 100 ? 1 : 0)} 公里`, `${k.toFixed(k < 100 ? 1 : 0)} km`) : k < 1e8 ? L(`${(k / 1e4).toFixed(1)} 萬公里`, `${(k / 1e6).toFixed(2)} million km`) : L(`${(k / 1e8).toFixed(2)} 億公里 (${(k / AU_KM).toFixed(2)} AU)`, `${(k / 1e6).toFixed(0)} million km (${(k / AU_KM).toFixed(2)} AU)`);
  const m = mag >= 1e8 ? L((mag / 1e8).toFixed(1) + ' 億', (mag / 1e9).toFixed(1) + ' billion') : mag >= 1e5 ? L((mag / 1e4).toFixed(0) + ' 萬', (mag / 1e6).toFixed(1) + ' million') : mag >= 10 ? Math.round(mag).toLocaleString() : mag.toFixed(1);
  el.textContent = L(`放大 ×${m}`, `Zoom ×${m}`) + (SOL.mode === 'log' ? L(' · 示意比例', ' · schematic scale') : L(` · 畫面寬約 ${fk(km)}`, ` · view ≈ ${fk(km)} wide`));
}
function solCinemaClear() {
  SOL.cinema = null;
  if (SOL.cam && Math.abs(SOL.cam.fov - 45) > 0.05) { SOL.cam.fov = 45; SOL.cam.updateProjectionMatrix(); }
}
function solEnsureModel(tag) {
  const ent = SOL.byTag && SOL.byTag.get(tag); if (!ent || !ent.p) return null;
  if (SOLM.inst[tag]) return SOLM.inst[tag];
  const fn = modelFor(tag);
  if (solPose(fn)) solModelLoad(ent.p, fn);
  else if (!ent.p.land) solGenericModel(tag);
  return SOLM.inst[tag] || null;
}
function solCinemaCompute(pp, tp, rb, rm, opts) {
  opts = opts || {};
  const toT = tp.clone().sub(pp), Dpb = toT.length(), u = Dpb > 1e-12 ? toT.divideScalar(Dpb) : new THREE.Vector3(1, 0, 0);
  const wUp = Math.abs(u.y) > 0.94 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(u, wUp).normalize();
  const up = new THREE.Vector3().crossVectors(right, u).normalize();
  const sunDir = pp.lengthSq() > 1e-12 ? pp.clone().negate().normalize() : new THREE.Vector3(0, 0, 1);
  const side = opts.sideSign || (right.dot(sunDir) >= 0 ? 1 : -1);
  const angDeg = (rb > 0 && Dpb > rb * 1.02) ? 2 * THREE.MathUtils.radToDeg(Math.atan2(rb, Dpb)) : 0;
  let fov = opts.fov || 44;
  if (opts.mode === 'parker') fov = opts.fov || 46;
  else if (opts.mode === 'lookback') fov = opts.fov || 28;
  else if (opts.mode === 'portrait') fov = opts.fov || 42;
  else if (!opts.fov) {
    if (angDeg >= 55) fov = 52;
    else if (angDeg >= 15) fov = 44;
    else if (angDeg >= 2) fov = Math.min(42, Math.max(18, angDeg * 2.5));
    else fov = 24;
  }
  const aspect = Math.max(0.40, (SOL.cam && SOL.cam.aspect) || (innerWidth / Math.max(1, innerHeight)));
  const vTan = Math.tan(THREE.MathUtils.degToRad(fov) * 0.5), effTan = Math.min(vTan, vTan * aspect * 1.15);
  const rSafe = Math.max(rm || 4e-11, 2e-11);
  let dCam = Math.max(rSafe / (effTan * (opts.mode === 'parker' ? 0.18 : 0.16)), rSafe * 3.8);
  if (Dpb > 1e-10) dCam = Math.min(dCam, Dpb * 0.35);
  const sway = Math.sin((opts.driftT || 0) * 0.42) * 0.055;
  if (opts.mode === 'parker') {
    const camPos = pp.clone()
      .addScaledVector(u, -dCam * 0.42)
      .addScaledVector(right, side * dCam * (aspect < 0.85 ? 0.56 : 0.88))
      .addScaledVector(up, dCam * 0.14);
    const lookAt = pp.clone()
      .addScaledVector(u, dCam * 0.10)
      .addScaledVector(right, side * dCam * sway * 0.15)
      .addScaledVector(up, -dCam * vTan * 0.04);
    return { camPos, lookAt, fov, anchor: pp.clone(), dist: camPos.distanceTo(pp) };
  }
  if (opts.mode === 'smallbody') {
    const mid = pp.clone().lerp(tp, 0.54);
    const span = (Dpb + rSafe + Math.max(rb, rSafe)) * 0.55;
    const hTan = vTan * aspect;
    const dSb = Math.max(span / (hTan * (aspect < 0.85 ? 0.78 : 0.66)), Math.max(rb, rSafe * 1.3) / (vTan * 0.34), rSafe * 7.5);
    const viewDir = right.clone().multiplyScalar(side * 0.94).addScaledVector(u, -0.26).addScaledVector(up, 0.16).normalize();
    const camPos = mid.clone().addScaledVector(viewDir, dSb).addScaledVector(right, side * dSb * sway * 0.15);
    const lookAt = mid.clone().addScaledVector(up, -dSb * vTan * (aspect < 0.85 ? 0.20 : 0.14));
    return { camPos, lookAt, fov, anchor: mid, dist: camPos.distanceTo(mid) };
  }
  if (opts.mode === 'flyby') {
    const fovF = opts.fov || (angDeg >= 48 ? 50 : angDeg >= 16 ? 44 : angDeg >= 3 ? Math.min(44, Math.max(26, angDeg * 2.4)) : 32);
    const vTanF = Math.tan(THREE.MathUtils.degToRad(fovF) * 0.5), effTanF = Math.min(vTanF, vTanF * aspect * 1.15);
    let dF = Math.max(rSafe / (effTanF * 0.17), rSafe * 4.2);
    if (Dpb > 1e-10 && Dpb * 0.45 > rSafe * 4.2) dF = Math.min(dF, Dpb * 0.45);
    const lat = side * (aspect < 0.85 ? 0.22 : 0.34) + sway * 0.45;
    const kLookF = aspect < 0.85 ? 0.10 : 0.16;
    const camPos = pp.clone().addScaledVector(u, -dF).addScaledVector(right, dF * effTanF * lat).addScaledVector(up, dF * vTanF * 0.08);
    const lookDir = u.clone().addScaledVector(right, -side * effTanF * kLookF).addScaledVector(up, -vTanF * 0.10).normalize();
    const lookAt = camPos.clone().addScaledVector(lookDir, dF);
    return { camPos, lookAt, fov: fovF, anchor: pp.clone(), dist: camPos.distanceTo(pp) };
  }
  const sideLat = side * (aspect < 0.85 ? 0.24 : 0.40) + sway;
  const kLook = (opts.mode === 'lookback') ? 0.14 : (angDeg > 50 ? 0.12 : (aspect < 0.85 ? 0.14 : 0.22));
  const camPos = pp.clone().addScaledVector(u, -dCam).addScaledVector(right, dCam * effTan * sideLat).addScaledVector(up, dCam * vTan * 0.08);
  const lookDir = u.clone().addScaledVector(right, -side * effTan * kLook).addScaledVector(up, -vTan * 0.13).normalize();
  const lookAt = camPos.clone().addScaledVector(lookDir, dCam);
  return { camPos, lookAt, fov, anchor: pp.clone(), dist: camPos.distanceTo(pp) };
}
/* 淡出係數 0~1:距離 ≥ 4×門檻(3200 倍模型半徑)全顯示,≤ 門檻(800 倍)全消失,中間依對數距離漸變 */
function solModelFade(p) {
  const mi = SOLM.inst[p.m.launch_tag]; if (!mi || !mi.visible) return 1;
  const r = SOL.cam.position.distanceTo(p.pos) / (mi.userData.radius * SOL_MODEL_NEAR);
  return r <= 1 ? 0 : r >= 40 ? 1 : Math.log(r) / Math.log(40);
}
/* 名稱標籤比模型/軌跡更晚淡出:8000 倍模型半徑以外全顯示,200 倍以內才完全消失 */
function solLabelFade(p) {
  const mi = SOLM.inst[p.m.launch_tag]; if (!mi || !mi.visible) return 1;
  const r = SOL.cam.position.distanceTo(p.pos) / (mi.userData.radius * 200);
  return r <= 1 ? 0 : r >= 40 ? 1 : Math.log(r) / Math.log(40);
}
function solModelNear(p) { return solModelFade(p) < 0.03; }
/* 整條遠景軌跡以「鏡頭目標」為原點存相對座標(double → float32),線放大到任何倍率都不抖;目標移動超過視野 2% 才重建 */
function solSelRebase() {
  if (!SOL.selV) return;
  const O = SOL.view.target, last = SOL.selO;
  if (last && last.distanceTo(O) < SOL.view.dist * 0.004) return;
  SOL.selO = O.clone();
  [SOL.selPast, SOL.selFuture].forEach((line, k) => {
    const arr = SOL.selV[k], g = line.geometry; let at = g.attributes.position;
    if (!at || at.array.length !== arr.length * 3) { at = new THREE.BufferAttribute(new Float32Array(arr.length * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', at); }
    const a = at.array; for (let i = 0; i < arr.length; i++) { a[i * 3] = arr[i].x - O.x; a[i * 3 + 1] = arr[i].y - O.y; a[i * 3 + 2] = arr[i].z - O.z; }
    at.needsUpdate = true; g.setDrawRange(0, arr.length); g.boundingSphere = null; line.frustumCulled = false; line.position.copy(O);
    if (line.material.isLineDashedMaterial) line.computeLineDistances();
    line.visible = arr.length > 1 && !(SOL._selHide);
  });
}
function solLineMix() { const sp = SOL.selSpacing; return sp ? Math.min(1, Math.max(0, Math.log(SOL.view.dist / (sp * 0.3)) / Math.log(8))) : 1; }   // 1 = 只畫整條遠景軌跡,0 = 只畫近距離軌跡
function solFadeLines() {   // 每個畫面更新選取探測器的軌跡線透明度(暫停時也會動)
  const s = SOL.sel, p = s && s.t === 'p' && SOL.probes.find((x) => x.m.launch_tag === s.k);
  const cin = !!(SOL.cinema && SOL.cinema.on), showSel = cin && !!SOL.cinema.showSelTrail;
  const a = showSel ? 0.55 : (cin ? 0 : (p ? solModelFade(p) : 1)) * (SOL.voyMix ?? 1);   // 航程導覽用自己的軌跡線
  for (const l of [SOL.selPast, SOL.selFuture, SOL.nearPast, SOL.nearFut]) { const m = l.material, base = l === SOL.selFuture ? 0.8 : l === SOL.nearFut ? 0.85 : 1; m.transparent = true; m.depthWrite = false; m.opacity = base * a * ((l === SOL.nearPast || l === SOL.nearFut) ? 0 : 1); }   // 整條軌跡只依「靠近 3D 模型」淡出(800~32000 倍模型半徑)
  SOL._selHide = !showSel && (cin || a < 0.02);
  if (!SOL._selHide) solSelRebase();
  if (SOL.selV) { SOL.selPast.visible = !SOL._selHide && SOL.selV[0].length > 1; SOL.selFuture.visible = !SOL._selHide && SOL.selV[1].length > 1; }
  // 行星軌道與小行星帶:高倍率或電影特寫時平滑淡出(回望太陽系時保留軌道環以利辨識)
  const orbCut = cin ? (SOL.cinema.orb ?? (SOL.cinema.showOrbits ? 0.82 : 0)) : Math.min(1, Math.max(0, (Math.log(Math.max(SOL.view.dist, 1e-12)) - Math.log(0.008)) / (Math.log(0.18) - Math.log(0.008))));
  if (SOL.bodies) {
    for (const b of SOL.bodies) {
      if (!b.line) continue;
      const dBody = SOL.cam.position.distanceTo(b.pos), nearFade = cin ? 1 : Math.min(1, Math.max(0, (dBody - solBodyR(b.def) * 14) / (solBodyR(b.def) * 24)));
      const op = 0.62 * orbCut * nearFade; b.fade.uHead.value = (((SOL.t - SOL.orbitsAt) / (b.def[5] * 86400e3)) % 1 + 1) % 1;
      b.line.material.opacity = op; b.line.visible = op > 0.01;
    }
  }
  if (SOL.belt) { const bop = cin ? SOL.cinema.belt || 0 : 0.6 * orbCut; SOL.belt.material.opacity = bop; SOL.belt.visible = bop > 0.01; }
}
function solSelNear(jd) {
  const s = SOL.sel, p = s && s.t === 'p' && SOL.probes.find((x) => x.m.launch_tag === s.k), hide = !!(p && solModelNear(p)), near = false, tc = 1;   // 不再單獨畫「探測器附近一小段」軌跡:一律顯示整條軌跡(座標已以鏡頭目標為原點,放大不抖)
  SOL.nearPast.visible = SOL.nearFut.visible = near;
  if (!p) return;
  if (SOL.selPast.geometry.attributes.position) { const has = (SOL.selPast.geometry.attributes.position.count > 1); SOL.selPast.visible = has && !hide; SOL.selFuture.visible = !!(SOL.selFuture.geometry.attributes.position && SOL.selFuture.geometry.attributes.position.count > 1) && !hide; }
  if (!near) return;
  const t = [0, 0, 0], u = [0, 0, 0], a = solProbeAt(p, jd - 0.01, t), b = a && solProbeAt(p, jd + 0.01, u), c0 = solProbeAt(p, jd, [0, 0, 0]); if (!b || !c0) { SOL.nearPast.visible = SOL.nearFut.visible = false; return; }
  const m0 = solMap({ x: c0[0], y: c0[1], z: c0[2] }), va = solMap({ x: a[0], y: a[1], z: a[2] }), vb = solMap({ x: b[0], y: b[1], z: b[2] }), perDay = va.distanceTo(vb) / 0.02 || 1e-9;
  const W = Math.max(1e-6, Math.min((SOL.view.dist * 6) / perDay, p.dt * 8)), N = 48, tmp = [0, 0, 0];
  for (const [line, i0, i1] of [[SOL.nearPast, -N, 0], [SOL.nearFut, 0, N]]) {
    const arr = line.geometry.attributes.position.array; let o = 0;
    for (let i = i0; i <= i1; i++) { const q = i === 0 ? c0 : solProbeAt(p, jd + W * i / N, tmp); if (!q) continue; const v = solMap({ x: q[0], y: q[1], z: q[2] }); arr[o++] = v.x - m0.x; arr[o++] = v.y - m0.y; arr[o++] = v.z - m0.z; }
    line.geometry.setDrawRange(0, o / 3); line.geometry.attributes.position.needsUpdate = true; line.position.copy(m0);
  }
}
function solSelLines() {
  const s = SOL.sel, p = s && s.t === 'p' && SOL.probes.find((x) => x.m.launch_tag === s.k);
  if (!p) { SOL.selV = null; SOL.selPast.visible = SOL.selFuture.visible = false; return; }
  const jd = solJD(SOL.t), past = [], fut = [];
  const tmp = [0, 0, 0]; let chord = 0, nc = 0, last = null;
  for (let i = 0; i < p.n; i++) {
    for (let k = 0; k < (i < p.n - 1 ? 4 : 1); k++) {   // 每段內插 4 點:折線貼近真實曲線(放大時不會看到一段一段的弦)
      const jk = p.j0 + (i + k / 4) * p.dt, a = k === 0 ? [p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]] : solProbeAt(p, jk, tmp); if (!a) continue;
      const v = solMap({ x: a[0], y: a[1], z: a[2] }); if (last) { chord += v.distanceTo(last); nc++; } last = v;
      (jk <= jd ? past : fut).push(v);
    }
  }
  SOL.selSpacing = nc ? chord / nc : 0;
  const cu = solProbeAt(p, jd, [0, 0, 0]);          // 把「現在」的內插位置接進兩段,放大時線才會穿過探測器
  if (cu) { const cv = solMap({ x: cu[0], y: cu[1], z: cu[2] }); past.push(cv); fut.unshift(cv.clone()); }
  else if (past.length && fut.length) fut.unshift(past[past.length - 1]);
  SOL.selV = [past, fut]; SOL.selO = null; solSelRebase();
}

/* ---------- 操作 ---------- */
function solControls(cv) {
  const v = SOL.view; let down = null, pinch = 0, multi = false; const pts = new Map();
  const zoom = (f) => { if (v.zGoal == null || v.zLast !== v.dist) v.zGoal = v.dist; v.zGoal = Math.min(500, Math.max(solMinDist(), v.zGoal * f)); v.zLast = v.dist; v.zRate = 0; v.zFly = 0; };   // 只設目標距離,每幀在 log 空間平順追上(solZoomSmooth)
  cv.onpointerdown = (e) => { SOL.view.spin = false; SOL.view.fly = null; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); if (pts.size > 1) multi = true; down = { x: e.clientX, y: e.clientY, moved: 0 }; };
  cv.onpointermove = (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 2) {
      pts.set(e.pointerId, e);
      const [a, b] = [...pts.values()]; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch > 0 && d > 0) {
        if (FREE.on) {
          FREE.fly = null;
          const span = Math.max(120, Math.min(innerWidth, innerHeight));
          FREE.rel.addScaledVector(solFwd(), ((d - pinch) / span) * solNearest(SOL.cam.position) * 2.4);
        } else zoom(pinch / d);
      }
      pinch = d; return;
    }
    const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY;
    if (down) down.moved += Math.abs(dx) + Math.abs(dy);
    const lookK = innerWidth <= 760 ? 0.0036 : 0.002;
    if (FREE.on) { FREE.fly = null; FREE.yaw -= dx * lookK; FREE.pitch = Math.max(-1.55, Math.min(1.55, FREE.pitch + dy * lookK)); }   // 自由模式:拖曳轉向(畫面跟著滑鼠走)
    else { v.aim = null; v.az += dx * 0.0035; v.el = Math.max(-1.5, Math.min(1.5, v.el + dy * 0.0035)); }
    pts.set(e.pointerId, e);
  };
  cv.onpointerup = cv.onpointercancel = (e) => {
    pts.delete(e.pointerId); pinch = 0;
    // 劇場/重播/快轉進行中點空白處絕不中斷播放並退回全景
    const thBusy = (typeof FF !== 'undefined' && FF.on) || (typeof EV !== 'undefined' && !!EV.rp);
    if (!thBusy && down && !multi && down.moved < 5 && e.type === 'pointerup') solPick(e.clientX, e.clientY);
    down = null; if (!pts.size) multi = false;
  };
  let wt = 0, boost = 1;
  const onWheel = (e) => {
    if (e.target !== cv && e.target.closest && e.target.closest('.sol-list,.sol-info,.sol-tool,.sol-hist,.ev-bar,.sol-top,.sol-bar')) return;
    SOL.view.spin = false; SOL.view.fly = null;
    e.preventDefault(); const n = performance.now(); boost = n - wt < 180 ? Math.min(3, boost * 1.12) : 1; wt = n;
    if (FREE.on) solFreeWheel(e.deltaY, boost); else zoom(Math.exp(e.deltaY * 0.0012 * boost));
  };
  SOL.el.addEventListener('wheel', onWheel, { passive: false });   // 連續滾動會加速;滑鼠停在標籤上時一樣可縮放
}
function solSelRadius() {
  const s = SOL.sel; if (!s || s.t !== 'b') return 0;
  const b = solDef(s.k);
  return b ? solBodyR(b) : 0;
}
const solMinDist = () => {
  const s = SOL.sel;
  if (s && s.t === 'p') {
    const pr = SOL.probes && SOL.probes.find((x) => x.m.launch_tag === s.k);
    if (pr && pr.mode === 'land') {
      const cb = pr.land && SOL.bodies.find((x) => x.def[2] === pr.land.w);
      if (cb) return Math.max(solBodyR(cb.def) * 0.28, 2e-6);
    }
  }
  const mr = s && s.t === 'p' ? solModelRadius(s.k) : 0, ar = s && s.t === 'c' && typeof astShapeR === 'function' ? astShapeR(s.k) : 0;
  if (ar) return ar * 1.4;
  return mr ? mr * 1.3 : (s && s.t === 'p' && SOL.mode === 'real') ? 1e-10 : Math.max(2e-6, solSelRadius() * 1.15);
};
function solPick(x, y) {
  const r = SOL.el.querySelector('#solCv').getBoundingClientRect();
  const coarse = innerWidth <= 760 || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
  let best = null, bd = coarse ? 34 : 16;
  const list = [{ s: { t: 'b', k: 'Sun' }, v: new THREE.Vector3() }, ...SOL.bodies.map((b) => ({ s: { t: 'b', k: b.def[2] }, v: b.pos })), { s: { t: 'b', k: 'Moon' }, v: SOL.moon.pos }, ...(typeof fxPickList === 'function' ? fxPickList() : []),
    ...SOL.probes.filter((p) => p.on).map((p) => ({ s: { t: 'p', k: p.m.launch_tag }, v: p.pos })), ...(typeof cometPickList === 'function' ? cometPickList() : [])];
  for (const o of list) {
    const p = o.v.clone().project(SOL.cam); if (p.z > 1) continue;
    const d = Math.hypot((p.x * 0.5 + 0.5) * r.width + r.left - x, (-p.y * 0.5 + 0.5) * r.height + r.top - y);
    if (d < bd) { bd = d; best = o.s; }
  }
  solSelect(best);
}
function solLive() { SOL.t = Date.now(); SOL.speed = 1; SOL.playing = true; solUi(); solRebuildOrbits(); solSync(true); }
function solSelect(s) {
  if (typeof FILM !== 'undefined' && FILM.on && FILM.S.def.solar && s && !(s.t === 'p' && s.k === FILM.S.key.split(':')[0])) voyQuit(true);   // 播放中去選別的:停在這裡,接手
  const v0 = SOL.view;
  if (s && !SOL.sel) SOL.preview = { az: v0.az, el: v0.el, dist: v0.dist };          // 第一次選取前先記住目前鏡頭
  if (!s && SOL.sel) {                                                              // 按 ✕:回到選取前的鏡頭(沒有就用初始鏡頭)
    const pv = SOL.preview || { az: 0.6, el: 0.55, dist: 110 };
    v0.az = pv.az; v0.el = pv.el; v0.dist = pv.dist; SOL.preview = null;
  }
  v0.aim = null;
  // 上次點選已結束的任務時自動跳到它的年代;改看別的(或關掉卡片)就回到現在,使用者自己調過時間則不動
  if (SOL.autoT != null && !(s && SOL.sel && s.k === SOL.sel.k)) { const same = SOL.t === SOL.autoT && !SOL.playing; SOL.autoT = null; if (same && !(typeof FILM !== 'undefined' && FILM.on)) solLive(); }
  const oldFollow = SOL.view.follow;   // 換選時,拉遠階段要繼續跟著「原本那顆」(它每秒移動十幾公里,不跟著就會立刻跑出 50 公尺寬的畫面)
  if (s && s.t === 'b') solTexHi(s.k);
  SOL.sel = s; SOL.view.follow = s; SOL.view.fly = null; SOL.view.spin = false; scheduleHash();
  if (s && s.t === 'm') {   // 沒有星曆的任務:飛到它的目標天體(優先非地球)
    const ent = SOL.byTag.get(s.k), bs = (ent.m.targets || []).map((t) => t.body).filter((b) => SOL_BODY_KEYS.has(b)), tb = bs.find((b) => b !== 'Earth') || bs[0];
    SOL.view.follow = tb ? { t: 'b', k: tb } : null;
    if (!tb && typeof cometIdFor === 'function') { const cid = (ent.m.targets || []).map((t) => cometIdFor(t.body)).find(Boolean); if (cid) { SOL.view.follow = { t: 'c', k: cid }; SOL.view.dist = 3; } }
    if (tb) { const bd = solDef(tb); SOL.view.dist = Math.max(solBodyR(bd) * 4, 2e-6); }
  }
  solSelLines();
  if (FREE.on) solFreeReanchor(s);
  const info = SOL.el.querySelector('#solInfo');
  if (!s) { info.classList.add('hidden'); return; }
  if (innerWidth <= 760) {
    SOL.el.querySelector('#solList')?.classList.remove('open');
    if (typeof S5 !== 'undefined' && S5.tool) solTool(null);
    if (!(typeof S5 !== 'undefined' && S5.hist)) SOL.el.querySelector('#solHist')?.classList.add('hidden');
  }
  info.classList.remove('hidden');
  if (s.t === 'b') {
    SOL.view.dist = Math.max(solSelRadius() * Math.max(4, 2.9 / (SOL.cam.aspect || 1.6)) * (s.k === 'Saturn' ? 1.5 : 1), solMinDist());   // 直式手機畫面窄:退遠一點才裝得下(土星還要算上環)
    const P = solPosOf(s), sl = P && P.length();   // 鏡頭如果在背光面,慢慢轉到照得到太陽的那一側
    if (sl > 1e-3 && !FREE.on) {
      const sx = -P.x / sl, sy = -P.y / sl, sz = -P.z / sl, ce = Math.cos(v0.el);
      if (ce * Math.cos(v0.az) * sx + Math.sin(v0.el) * sy + ce * Math.sin(v0.az) * sz < 0.45) v0.aim = { az: Math.atan2(sz, sx) + 0.6, el: Math.max(-1.2, Math.min(1.2, Math.asin(sy) + 0.2)) };
    }
  }
  else if (s.t === 'c') SOL.view.dist = 3;
  else if (s.t === 'p') {
    let pr = SOL.probes.find((x) => x.m.launch_tag === s.k);
    // 已結束 / 尚未發射的任務在目前時間沒有座標(p.pos = 太陽原點):自動將時間跳到其運作期間再對焦,絕不衝進太陽
    if (pr && !pr.on && solProbeAt(pr, solJD(Date.now()), [0, 0, 0])) solLive();   // 現在有位置的任務:回到現在,不要跳到舊事件
    else if (pr && !pr.on) {
      let jumpMs = null;
      if (pr.land) {
        const tFrom = Date.parse(pr.land.from), tTo = pr.land.to ? Date.parse(pr.land.to) : Infinity;
        if (isFinite(tFrom)) jumpMs = Math.min(tTo - 3600e3, tFrom + 86400e3);
      }
      if (jumpMs == null && typeof evList === 'function' && typeof evCover === 'function' && typeof evMs === 'function') {
        const core = evList(s.k).find((e) => e.type !== 'launch' && e.type !== 'end' && evCover(pr, e));
        if (core) jumpMs = evMs(core);
      }
      if (jumpMs == null) {
        const pEnd = ((pr.j0 + pr.dt * Math.max(0, pr.n - 2)) - 2440587.5) * 864e5;
        jumpMs = pEnd;
      }
      if (jumpMs != null && isFinite(jumpMs)) {
        SOL.t = SOL.autoT = Math.round(jumpMs); SOL.playing = false; solUi(); solRebuildOrbits(); solSync(true);
        setStatus(L(`已切換至「${L(pr.m.name_zh || pr.m.name, pr.m.name)}」運作時期 (${new Date(jumpMs).toISOString().slice(0, 10)})`, `Jumped to ${pr.m.name} active era (${new Date(jumpMs).toISOString().slice(0, 10)})`), 5500);
      }
    }
    const W = pr && (pr.orb ? pr.orb.center : pr.land ? pr.land.w : null), cb = W && SOL.bodies.find((x) => x.def[2] === W);
    if (pr && pr.mode === 'land' && cb && SOL.mode === 'real' && !FREE.on) {
      // 地表著陸器在太陽系全景模式停在「高空軌道鳥瞰」(看清目標行星與著陸位置,細部檢視交給著陸劇場,不在行星多邊形邊緣懸空穿幫)
      const d1 = Math.max(solBodyR(cb.def) * 2.4, 2e-6);
      v0.zGoal = null; v0.zFly = 0; v0.spin = false;
      const sep = pr.pos.distanceTo(v0.target), dm = Math.min(400, Math.max(sep * 1.15, 1e-3));
      const arch = v0.dist < sep * 0.3 && dm > Math.max(v0.dist, d1) * 4;
      let dir0 = null, uu = null, r2s = 0;
      if (arch) {
        const ce0 = Math.cos(v0.el); dir0 = new THREE.Vector3(ce0 * Math.cos(v0.az), Math.sin(v0.el), ce0 * Math.sin(v0.az));
        const A0 = oldFollow ? solPosOf(oldFollow) : v0.target.clone();
        uu = A0.clone().addScaledVector(dir0, dm).sub(pr.pos); r2s = uu.length(); uu.divideScalar(r2s || 1);
      }
      v0.fly = { t: 0, d0: v0.dist, d1, goal: d1, T0: v0.target.clone(), from: oldFollow || null, sep, lastD: v0.dist, arch: arch ? Math.log(dm) : 0, dir0, u: uu, r2s,
        dur: Math.min(5.5, 1.8 + 0.25 * Math.log10(Math.max(10, v0.dist / d1))) };
    } else if (SOL.mode === 'real' && !FREE.on) {   // 點選軌道/深空探測器:鏡頭滑行至模型特寫
      // 停在剛好裝得下這艘探測器的距離(依模型實際大小與畫面長寬;以前一律停在「畫面寬 50 公尺」,小探測器只剩一個點)
      const asp = SOL.cam.aspect || 1.6, hv = SOL.cam.fov * Math.PI / 360, half = Math.min(hv, Math.atan(Math.tan(hv) * asp));
      const goal = (solModelR(s.k) || 8 / M_PER_UNIT) * (asp < 1 ? 1.1 : 1.35) / Math.sin(half);
      const d1 = Math.max(goal, solMinDist());
      v0.zGoal = null; v0.zFly = 0; v0.spin = false;
      // 從「已貼近另一個探測器」的視角換到下一個:先拉遠、再平移、再拉近(以前距離不變直接平移,畫面等於以 50 公尺寬的視野高速掃過整個太陽系)
      const sep = pr ? pr.pos.distanceTo(v0.target) : 0, dm = Math.min(400, Math.max(sep * 1.15, 1e-3));
      const arch = !!pr && v0.dist < sep * 0.3 && dm > Math.max(v0.dist, d1) * 4;
      // 運鏡幾何:鏡頭沿原本視線「倒退」到 P(距舊探測器 dm),過程中視線轉向新探測器(鏡頭位置不動、只轉動),再從 P 筆直推進到新探測器
      let dir0 = null, uu = null, r2s = 0;
      if (arch) {
        const ce0 = Math.cos(v0.el); dir0 = new THREE.Vector3(ce0 * Math.cos(v0.az), Math.sin(v0.el), ce0 * Math.sin(v0.az));
        const A0 = oldFollow ? solPosOf(oldFollow) : v0.target.clone();
        uu = A0.clone().addScaledVector(dir0, dm).sub(pr.pos); r2s = uu.length(); uu.divideScalar(r2s || 1);
      }
      v0.fly = { t: 0, d0: v0.dist, d1, goal, T0: v0.target.clone(), from: oldFollow || null, sep, lastD: v0.dist, arch: arch ? Math.log(dm) : 0, dir0, u: uu, r2s,
        dur: Math.min(9, 2.2 + 0.32 * Math.log10(Math.max(10, v0.dist / d1)) + (arch ? 0.32 * Math.log10(dm / d1) : 0)) };
    } else if (cb && SOL.mode === 'real') SOL.view.dist = Math.max(solBodyR(cb.def) * 3.2, pr.orb ? (pr.orb.k.a * (1 + pr.orb.k.e) * SOL_UNIT / AU_KM) * 2.6 : 0);
    else SOL.view.dist = Math.max(SOL.view.dist > 40 ? 0.05 : SOL.view.dist, 0.002);
  }
  solInfoRender();
}
/* 任務代表圖:data/mission_photos.json(scripts/missions/fetch_photos.py 從維基百科條目主圖抓,只收 Wikimedia Commons 授權明確的;圖片直接引用 upload.wikimedia.org)。 */
function solPhotoHtml(m) {
  if (!SOL.photos) { if (!SOL.photosLoading) SOL.photosLoading = fetch('data/mission_photos.json').then((r) => r.json()).then((j) => { SOL.photos = j.photos || {}; if (SOL.sel) solInfoRender(); }).catch(() => { SOL.photos = {}; }); return ''; }
  const ph = SOL.photos[m.launch_tag], inst = SOLM.inst[m.launch_tag], gen = inst && inst.userData.generic;
  let h = '';
  if (ph) h += `<figure class="sol-ph"><img src="${esc(ph.url)}" alt="${esc(L(m.name_zh || m.name, m.name))}" loading="lazy" referrerpolicy="no-referrer"><figcaption>${esc(ph.kind === 'art' ? L('藝術想像圖 / 渲染圖(非實拍)', 'Artist concept / rendering (not a photo)') : L('照片或探測器實際影像', 'Photo or real spacecraft imagery'))} · ${esc(ph.credit || '')} · <a target="_blank" rel="noopener" href="${esc(ph.page || '#')}">${L('來源頁', 'Source')}</a><br><small>${esc(L('圖片分類為依檔名與說明自動判斷,可能有誤,以來源頁為準。', 'Photo / concept classification is automatic and may be wrong — see the source page.'))}</small></figcaption></figure>`;
  const arch = inst && inst.userData && inst.userData.genKind;
  const archZh = arch === 'rtg' ? '（深空核能型・無太陽能板）' : arch === 'spin' ? '（早期自旋圓筒型）' : arch === 'solar' ? '（雙翼太陽能板型）' : '';
  const archEn = arch === 'rtg' ? ' (deep-space RTG · no solar arrays)' : arch === 'spin' ? ' (spin-stabilized drum)' : arch === 'solar' ? ' (dual solar wings)' : '';
  if (gen) h += `<div class="sol-src">${L('畫面中的 3D 外形是示意用的通用模型' + archZh + '，並非這艘探測器的真實外形與尺寸。', 'The 3D shape in the scene is a generic schematic model' + archEn + ' — not this spacecraft\'s real shape or size.')}</div>`;
  else if (inst && (MDL.list[modelFor(m.launch_tag)] || {}).gen) h += `<div class="sol-src">${esc(modelGenText(MDL.list[modelFor(m.launch_tag)]))}</div>`;
  else if (inst) h += `<div class="sol-src">${L('畫面中的 3D 模型來自 NASA 3D Resources(依公開資料縮放)。', 'The 3D model in the scene comes from NASA 3D Resources (scaled from public data).')}</div>`;
  return h;
}
/* 卡片最上面的一個大數字與三個次要數字:從下面算好的資料列裡挑,沒有星曆的任務用發射年 */
function solLead(R, s) {
  const by = (l) => R.find((r) => r[0] === l), used = new Set(); let lead = null;
  for (const l of [L('離地球', 'From Earth'), L('離太陽', 'From Sun')]) {
    const r = by(l), x = r && String(r[1]).replace(/,/g, ''), big = x && /\(([\d.]+) (?:百萬公里|M km)\)/.exec(x), km = x && /^([\d.]+) (?:公里|km)/.exec(x); if (!big && !km) continue;
    const k = big ? big[1] * 1e6 : +km[1], zh = k >= 1e8 ? [(k / 1e8).toFixed(k >= 1e10 ? 0 : 1), '億公里'] : k >= 1e4 ? [(k / 1e4).toFixed(k >= 1e7 ? 0 : 1), '萬公里'] : [fmt(Math.round(k)), '公里'], en = k >= 1e9 ? [(k / 1e9).toFixed(2), 'billion km'] : k >= 1e6 ? [(k / 1e6).toFixed(k >= 1e8 ? 0 : 1), 'million km'] : [fmt(Math.round(k)), 'km'];
    used.add(l); lead = [...(lang === 'zh' ? zh : en), l === L('離地球', 'From Earth') ? L('離地球的距離', 'from Earth') : L('離太陽的距離', 'from the Sun')]; break;
  }
  const y = by(L('發射', 'Launched'));
  if (!lead && y) { used.add(y[0]); lead = [String(y[1]).slice(0, 4), L('年', ''), L('發射年份', 'launch year')]; }
  const short = { [L('光時(到地球)', 'Light time (to Earth)')]: L('光走過來', 'light travel'), [L('相對太陽速度', 'Speed vs Sun')]: L('公里 / 秒', 'km per second'), [L('軌道速度', 'Orbital speed')]: L('公里 / 秒', 'km per second') }, plain = (v) => String(v).replace(/<[^>]*>/g, '').trim(), three = [];
  const take = (r) => { if (!r || used.has(r[0]) || three.length > 2) return; let v = plain(r[1]).replace(/ km\/s$/, '').replace('分鐘', '分').replace('小時', '時'); if (r[0] === L('發射', 'Launched')) v = L(v.slice(0, 4) + ' 年', v.slice(0, 4)); if (v.length > (lang === 'zh' ? 11 : 13)) return; used.add(r[0]); three.push([v, short[r[0]] || (r[0] === L('發射', 'Launched') ? L('發射', 'launched') : r[0])]); };
  [L('光時(到地球)', 'Light time (to Earth)'), L('光時', 'Light time'), L('相對太陽速度', 'Speed vs Sun'), L('公轉週期', 'Orbital period'), L('自轉週期', 'Rotation'), L('下次過近日點', 'Next perihelion'), L('發射', 'Launched'), L('狀態', 'Status')].forEach((l) => take(by(l))); R.forEach(take);
  return `${lead ? `<div class="ic-lead"><b>${lead[0]}</b><em>${lead[1]}</em><small>${lead[2]}</small></div>` : ''}${three.length ? `<div class="ic-three">${three.map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('')}</div>` : ''}`;
}
/* 其餘內容:播放與進入按鈕放最前面,其他依小標題收成一行一行 */
function solFold(ex) {
  const N = [...ex.childNodes], top = document.createElement('div'), box = document.createElement('div'); top.className = 'ic-acts'; let title = L('介紹', 'About'), cur = [];
  const end = () => { if (cur.some((n) => n.nodeType === 1 || n.textContent.trim())) foldMake(box, title, cur, false); cur = []; };
  for (const n of N) { if (n.nodeType === 1 && n.matches('.th-box,.sol-cta')) top.append(n); else if (n.nodeType === 1 && n.matches('.sol-sub')) { end(); title = n.textContent.trim(); n.remove(); } else cur.push(n); }
  end(); ex.append(top, box);
}
function solInfoRender() {
  const s = SOL.sel; if (!s) return; const R = [];
  const info = SOL.el.querySelector('#solInfo'), date = new Date(SOL.t), row = (a, v) => { R.push([a, v]); return `<div class="sol-r"><span>${a}</span><b>${v}</b></div>`; };
  const earth = solPos('Earth', date), km = (au) => au < 0.02 ? `${fmt(Math.round(au * AU_KM))} ${L('公里', 'km')}` : `${au.toFixed(au < 1 ? 4 : 3)} AU (${fmt(Math.round(au * AU_KM / 1e6 * 10) / 10)} ${L('百萬公里', 'M km')})`;
  let title, rows = '', extra = '';
  if (s.t === 'p' || s.t === 'm') {
    const ent = SOL.byTag.get(s.k), p = ent.p, m = ent.m, jd = solJD(SOL.t);
    title = L(m.name_zh || m.name, m.name);
    const a = p ? solProbeAt(p, jd, [0, 0, 0]) : null;
    const stLbl = { active: L('運作中', 'Active'), ended: L('已結束', 'Ended'), unknown: L('狀態未知', 'Unknown') }[m.status];
    rows += row(L('機構', 'Agency'), esc(m.agency || '–')) + row(L('發射', 'Launched'), esc(m.launch)) + row(L('狀態', 'Status'), stLbl + (m.end_date ? ` · ${esc(m.end_date)}` : ''));
    if (!p) rows += row(L('位置', 'Position'), L('尚無即時星曆(僅提供任務資料)', 'No live ephemeris (mission data only)')) + solDsnRow(m, row);
    else if (a) {
      const b = solProbeAt(p, jd + 1 / 24, [0, 0, 0]), e = { x: earth.x, y: earth.y, z: earth.z };
      const rs = Math.hypot(a[0], a[1], a[2]), re = Math.hypot(a[0] - e.x, a[1] - e.y, a[2] - e.z);
      rows += row(L('離太陽', 'From Sun'), km(rs)) + row(L('離地球', 'From Earth'), km(re)) + row(L('光時(到地球)', 'Light time (to Earth)'), solLight(re * AU_KM));
      if (b) rows += row(L('相對太陽速度', 'Speed vs Sun'), `${(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * AU_KM / 3600).toFixed(2)} km/s`);
      if (p.mode === 'orbit') { const k = p.orb.k, T = k.period / 3600; rows += row(L('繞行', 'Orbiting'), esc(solTgtName(p.orb.center))) + row(L('軌道週期', 'Orbital period'), T < 48 ? `${T.toFixed(2)} ${L('小時', 'h')}` : `${(T / 24).toFixed(1)} ${L('天', 'd')}`) + row(L('離心率', 'Eccentricity'), k.e.toFixed(3)); }
      rows += solDsnRow(m, row);
      if (p.mode === 'land') rows += row(L('位置', 'Location'), `${Math.abs(p.land.lat).toFixed(2)}°${p.land.lat >= 0 ? 'N' : 'S'}, ${p.land.lon.toFixed(2)}°E`);
    } else rows += row(L('此時間點', 'At this time'), jd < p.j0 ? L('尚未發射', 'Not launched yet') : L('星曆資料已結束', 'Ephemeris ends'));
    const sum = lang === 'zh' ? m.summary_zh || m.summary_en : m.summary_en || m.summary_zh;
    const L2 = m.links || {}, wl = (lang === 'zh' ? L2.wikipedia_zh : L2.wikipedia_en) || L2.wikipedia_en || L2.official;
    extra = solPhotoHtml(m) + (sum ? `<p class="sol-sum">${esc(sum)}</p>` : '') + (wl ? `<a class="sol-link" target="_blank" rel="noopener" href="${esc(wl)}">${L('延伸閱讀 ↗', 'Read more ↗')}</a>` : '')
      + `<div class="sol-chips">${(m.targets || []).map((t) => t.body).filter((b, i, arr) => arr.indexOf(b) === i).map((b) => `<a ${SOL_BODY_KEYS.has(b) ? `data-body="${b}"` : (typeof cometIdFor === 'function' && cometIdFor(b)) ? `data-comet="${cometIdFor(b)}"` : 'class="dim"'}>${esc(solTgtName(b))}</a>`).join('')}</div>`
      + (typeof evInfoHtml === 'function' ? evInfoHtml(m, p) : '') + solTheatreHtml(m, p)
      + (typeof exMissionBtn === 'function' ? exMissionBtn(m) : '')
      + `<div class="sol-src">${p ? L('位置:JPL Horizons 星曆', 'Position: JPL Horizons ephemeris') : L('任務資料:GCAT + 維基百科', 'Mission data: GCAT + Wikipedia')}${m.status_verified ? '' : L(' · 目前狀態尚無可靠來源確認', ' · current status not confirmed')}</div>`;
  } else if (s.t === 'c') {
    const ci = cometInfo(s, date, earth, row, km); title = ci.title; rows = ci.rows; extra = ci.extra;
  } else {
    const k = s.k, b = solDef(k);
    title = solName(b);
    if (k === 'Sun') { const d = Math.hypot(earth.x, earth.y, earth.z); rows = row(L('離地球', 'From Earth'), km(d)) + row(L('光時', 'Light time'), solLight(d * AU_KM)); }
    else if (k === 'Moon') {
      const mv = Astronomy.GeoMoon(date), d = Math.hypot(mv.x, mv.y, mv.z);
      rows = row(L('離地球', 'From Earth'), `${fmt(Math.round(d * AU_KM))} km`) + row(L('光時', 'Light time'), solLight(d * AU_KM)) + row(L('公轉週期', 'Orbital period'), `${b[5]} ${L('天', 'd')}`);
    } else if (typeof fxMoonDef === 'function' && fxMoonDef(k)) {
      const fi = fxMoonInfo(k, row, km, date); rows = fi.rows; extra = fi.extra;
    } else {
      const p = solPos(k, date), p2 = solPos(k, new Date(SOL.t + 3600e3));
      const rs = Math.hypot(p.x, p.y, p.z), re = Math.hypot(p.x - earth.x, p.y - earth.y, p.z - earth.z);
      rows = row(L('離太陽', 'From Sun'), km(rs)) + (k === 'Earth' ? '' : row(L('離地球', 'From Earth'), km(re)) + row(L('光時(到地球)', 'Light time (to Earth)'), solLight(re * AU_KM)))
        + row(L('軌道速度', 'Orbital speed'), `${(Math.hypot(p2.x - p.x, p2.y - p.y, p2.z - p.z) * AU_KM / 3600).toFixed(1)} km/s`)
        + row(L('公轉週期', 'Orbital period'), b[5] >= 730 ? `${(b[5] / 365.25).toFixed(1)} ${L('年', 'yr')}` : `${b[5]} ${L('天', 'd')}`);
    }
    const ml = (SOL.byBody && SOL.byBody[k]) || [];
    if (k === 'Earth') extra = `<button class="sol-cta" id="solEarth">${ic('globe')}${L('進入地球模式(衛星即時追蹤)', 'Earth mode (live satellite tracking)')}</button>`;
    if (k === 'Moon' || k === 'Mars') extra = `<button class="sol-cta" id="solBody">${ic('telescope')}${L('進入近距離模式(著陸點、軌道器)', 'Close-up mode (landing sites, orbiters)')}</button>`;
    if (ml.length) extra += `<div class="sol-sub">${L(`以${solName(b)}為目標的任務(${ml.length})`, `Missions targeting ${solName(b)} (${ml.length})`)}</div><div class="sol-chips">${ml.slice(0, 16).map(({ m }) => `<a data-tag="${esc(m.launch_tag)}">${esc(L(m.name_zh || m.name, m.name))}</a>`).join('')}${ml.length > 16 ? `<a class="dim">+${ml.length - 16}</a>` : ''}</div>`;
    rows += row(L('半徑', 'Radius'), `${fmt(b[4])} km`) + row(L('自轉週期', 'Rotation'), `${Math.abs(b[6]).toFixed(b[6] > 100 ? 0 : 2)} ${L('小時', 'h')}${b[6] < 0 ? L('(逆行)', ' (retro)') : ''}`) + row(L('軸傾角', 'Axial tilt'), `${b[7]}°`);
  }
  const syncSolMin = () => {
    const mb = info.querySelector('#solMin'); if (!mb) return;
    const mini = info.classList.contains('sol-min');
    mb.innerHTML = ic(mini ? 'chevup' : 'chevdown');
    const lbl = mini ? L('展開任務卡', 'Expand card') : L('收合任務卡', 'Collapse card');
    mb.title = lbl; mb.setAttribute('aria-label', lbl);
  };
  if (innerWidth < 760 && info.dataset.t !== title) info.classList.add('sol-min');
  info.dataset.t = title;
  if (!info.querySelector('#solIRows')) {
    info.innerHTML = `<div class="sol-ih"><b id="solITitle"></b><span class="sol-ibtns"><button type="button" class="sol-imin" id="solMin"></button><a id="solX" role="button">${ic('close')}</a></span></div><div id="solIBody"><div id="solILead"></div><div id="solIExtra"></div><details class="fold" id="solIMore"><summary></summary><div id="solIRows"></div></details></div>`;
    info.querySelector('#solX').onclick = (e) => { e.stopPropagation(); solSelect(null); };
    const tog = (e) => { if (e) e.stopPropagation(); info.classList.toggle('sol-min'); syncSolMin(); };
    info.querySelector('#solMin').onclick = tog;
    info.querySelector('.sol-ih').onclick = (e) => { if (innerWidth <= 760 && !e.target.closest('#solX,#solMin')) tog(e); };
  }
  info.querySelector('#solITitle').textContent = title;
  const xLbl = L('關閉', 'Close');
  const xb = info.querySelector('#solX'); xb.title = xLbl; xb.setAttribute('aria-label', xLbl);
  syncSolMin();
  info.querySelector('#solILead').innerHTML = solLead(R, s); if (SOL.leadK !== s.t + s.k) { SOL.leadK = s.t + s.k; navCount(info.querySelector('#solILead .ic-lead b')); } info.querySelector('#solIMore summary').textContent = L('詳細數據', 'All figures');
  info.querySelector('#solIRows').innerHTML = rows;
  const eKey = `${s.t}:${s.k}:${lang}:${title}:${typeof EV !== 'undefined' && EV.data ? 1 : 0}:${typeof fxAccKey === 'function' ? fxAccKey(s) : ''}`;   // 事件資料載入後要重畫 extra
  if (info.dataset.ek !== eKey) {
    info.dataset.ek = eKey;
    const ex = info.querySelector('#solIExtra');
    ex.innerHTML = extra; solFold(ex);
    bindModelButtons(ex, title);
    const bb = ex.querySelector('#solBody'); if (bb) bb.onclick = () => bodyOpen(s.k);
    const be = ex.querySelector('#solEarth'); if (be) be.onclick = () => solClose();
    ex.querySelectorAll('[data-body]').forEach((a) => (a.onclick = () => solSelect({ t: 'b', k: a.dataset.body })));
    ex.querySelectorAll('[data-tag]').forEach((a) => (a.onclick = () => solSelectMission(a.dataset.tag)));
    ex.querySelectorAll('[data-comet]').forEach((a) => (a.onclick = () => solSelect({ t: 'c', k: a.dataset.comet })));
    if (typeof cometBindInfo === 'function') cometBindInfo(ex, s);
    if (typeof evBind === 'function') evBind(ex, s);
    solTheatreBind(ex, s);
  }
}
/* ---------- 任務資訊卡的播放鈕:航程導覽(voyage_*.js)、事件重播、全程快轉 ---------- */
function solTheatreCaps(m, p) {
  const tag = m.launch_tag, fh = typeof filmHas === 'function' ? filmHas : () => false, land = fh(tag + ':land') ? tag + ':land' : null;
  const hasEv = !!p && typeof evPlayable === 'function' && evPlayable(p, evList(tag)), hasFf = !!p && typeof ffAvail === 'function' && ffAvail(m);
  return { tag, hasEv, hasFf, film: fh(tag) ? tag : land, land };
}
function solTheatreHtml(m, p) {
  const c = solTheatreCaps(m, p), live = m.status === 'active'; if (!c.film && !c.hasEv && !c.hasFf) return '';
  const main = c.film ? L('播放這次任務的完整旅程', 'Play the whole mission') : c.hasFf ? (live ? L('從發射日快轉到今天', 'Fast-forward from launch to today') : L('從發射日快轉到任務結束', 'Fast-forward from launch to mission end')) : L('重播任務事件', 'Replay the mission events');
  const pills = [], pill = (act, icon, zh, en) => pills.push(`<button type="button" class="th-pill" data-act="${act}">${ic(icon, 'tiny')} ${L(zh, en)}</button>`);
  if (c.hasEv && (c.film || c.hasFf)) pill('ev', 'flyby', '事件重播', 'Events');
  if (c.land && c.film !== c.land) pill('lnd', 'land', '著陸過程', 'Landing');
  if (c.hasFf && c.film) pill('ff', 'ff', live ? '快轉至今' : '全程快轉', live ? 'To LIVE' : 'Time-lapse');
  const notes = [];
  if (c.film) notes.push(L('直接在太陽系模式裡播放:位置與軌跡來自 JPL / NASA 資料,推算與示意的部分會在畫面上標明。', 'Plays inside solar mode. Positions and paths come from JPL and NASA data; estimates are labelled on screen.'));
  if (p) notes.push(L('太陽系座標與距離 / 光時來自 JPL Horizons 真實星曆。', 'Solar-system positions, distances and light time come from JPL Horizons ephemerides.'));
  return `<div class="th-box"><div class="sol-sub">${L('任務劇場', 'Mission theatre')}</div><button type="button" class="sol-cta th-main" id="thPlay">${ic('play')}<span>${esc(main)}</span></button>${pills.length ? `<div class="th-pills">${pills.join('')}</div>` : ''}<details class="th-note"><summary>ⓘ ${L('動畫性質與資料依據', 'Animation & data basis')}</summary><div class="sol-src">${esc(notes.join(' '))}</div></details></div>`;
}
function solTheatreBind(ex, s) {
  if (s.t !== 'p' && s.t !== 'm') return;
  const mb = ex.querySelector('#thPlay'); if (mb) mb.onclick = () => solTheatrePlay(s.k, 'full');
  ex.querySelectorAll('.th-pill[data-act]').forEach((b) => (b.onclick = () => solTheatrePlay(s.k, b.dataset.act)));
}
function solTheatreSync() { if (SOL.el) SOL.el.classList.toggle('th-on', !!((typeof FF !== 'undefined' && FF.on) || (typeof EV !== 'undefined' && EV.rp))); }
function solTheatrePlay(tag, act) {
  const ent = SOL.byTag && SOL.byTag.get(tag); if (!ent) return;
  const c = solTheatreCaps(ent.m, ent.p);
  if (act === 'lnd' && c.film) filmStart(c.land || c.film);
  else if (act === 'full' && c.film) filmStart(c.film);
  else if (c.hasFf && act !== 'ev') ffStart(tag);
  else if (c.hasEv) evStart(tag);
}
function solLight(km) {
  const s = km / C_KMS;
  if (s < 90) return `${s.toFixed(1)} ${L('秒', 's')}`;
  if (s < 5400) return `${(s / 60).toFixed(1)} ${L('分鐘', 'min')}`;
  return `${(s / 3600).toFixed(2)} ${L('小時', 'h')}`;
}
const SOL_TGT_ZH = { Moon: '月球', Mars: '火星', Venus: '金星', Mercury: '水星', Jupiter: '木星', Saturn: '土星', Uranus: '天王星', Neptune: '海王星', Pluto: '冥王星', Earth: '地球', Sun: '太陽', heliocentric: '日心軌道', interstellar: '星際空間', Titan: '土衛六', Europa: '木衛二', Ganymede: '木衛三', Callisto: '木衛四', Phobos: '火衛一', Deimos: '火衛二' };
const SOL_KIND_ZH = { lander: '著陸器', orbiter: '軌道器', flyby: '飛掠', heliophysics: '太陽物理', observatory: '太空望遠鏡', technology: '技術驗證', rover: '探測車', 'sample-return': '採樣返回', crewed: '載人', 'atmospheric-probe': '大氣探測', impactor: '撞擊器', other: '其他', relay: '中繼' };
const SOL_STATE_ZH = { US: '美國', SU: '蘇聯', CN: '中國', J: '日本', IN: '印度', RU: '俄羅斯', 'I-ESA': '歐洲(ESA)', 'I-ESRO': '歐洲(ESRO)', D: '德國', IL: '以色列', UAE: '阿聯', KR: '韓國' };
const solTgtName = (b) => { const n = String(b); if (/^Sun.+L1$/.test(n)) return L('日地 L1', 'Sun–Earth L1'); if (/^Sun.+L2$/.test(n)) return L('日地 L2', 'Sun–Earth L2'); return L(SOL_TGT_ZH[n] || n, n); };
const SOL_BODY_KEYS = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
function solFilterOptions() {
  const el = SOL.el, set = (id, first, opts) => { const f = el.querySelector(id), v = f.value || 'all'; f.innerHTML = `<option value="all">${first}</option>` + opts.map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join(''); f.value = [...f.options].some((o) => o.value === v) ? v : 'all'; };
  set('#solF', L('全部狀態', 'Any status'), [['active', L('運作中', 'Active')], ['ended', L('已結束', 'Ended')], ['unknown', L('未知', 'Unknown')]]);
  const cnt = (fn) => { const c = {}; SOL.all.forEach((x) => fn(x.m).forEach((k) => (c[k] = (c[k] || 0) + 1))); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
  set('#solC', L('全部國家', 'Any country'), cnt((m) => [m.state]).map(([k, n]) => [k, `${L(SOL_STATE_ZH[k] || k, k)} (${n})`]));
  set('#solT', L('全部目標', 'Any target'), cnt((m) => [...new Set((m.targets || []).map((t) => t.body))]).slice(0, 30).map(([k, n]) => [k, `${solTgtName(k)} (${n})`]));
  set('#solK', L('全部類型', 'Any type'), cnt((m) => m.kinds || []).map(([k, n]) => [k, `${L(SOL_KIND_ZH[k] || k, k)} (${n})`]));
  const so = el.querySelector('#solS'), sv = so.value || 'status';
  so.innerHTML = [['status', L('排序:運作中優先', 'Sort: active first')], ['new', L('排序:最新發射', 'Sort: newest')], ['old', L('排序:最早發射', 'Sort: oldest')], ['name', L('排序:名稱', 'Sort: name')]].map(([k, s]) => `<option value="${k}">${s}</option>`).join(''); so.value = sv;
  el.querySelector('#solOnlyLiveT').textContent = L('只看有即時位置', 'Live position only');
}
/* 清單最上面的精選:第一次來的人不用從 277 個裡面找 */
const SOL_PICK = [['1969-059', '第一次有人登月', 'First people on the Moon'], ['1977-084', '離我們最遠', 'The farthest'], ['2021-130', '看最早的星系', 'Seeing the first galaxies'], ['2011-070', '火星上的實驗室車', 'A lab on Mars'], ['2020-052', '帶過直升機上火星', 'Flew a helicopter on Mars'],
  ['1997-061', '在土星 13 年', '13 years at Saturn'], ['2006-001', '飛掠冥王星', 'Flew past Pluto'], ['2018-065', '最靠近太陽', 'Closest to the Sun'], ['2016-055', '帶回小行星樣本', 'Brought asteroid samples home'], ['2004-006', '第一次登陸彗星', 'First comet landing']];
function solList() {
  const el = SOL.el, q = el.querySelector('#solQ').value.trim().toLowerCase(), v = (id) => el.querySelector(id).value;
  const f = v('#solF'), c = v('#solC'), t = v('#solT'), k = v('#solK'), jd = solJD(SOL.t), only = el.querySelector('#solOnlyLive').checked, sort = v('#solS') || 'status';
  const hit = SOL.all.filter(({ m }) => (f === 'all' || m.status === f) && (c === 'all' || m.state === c) && (t === 'all' || (m.targets || []).some((x) => x.body === t)) && (k === 'all' || (m.kinds || []).includes(k))
    && (!q || `${m.name} ${m.name_zh || ''} ${(m.aliases || []).join(' ')} ${m.launch_tag}`.toLowerCase().includes(q)) && (!only || SOL.byTag.get(m.launch_tag).p));
  if (sort === 'new') hit.sort((a, b) => b.m.launch.localeCompare(a.m.launch)); else if (sort === 'old') hit.sort((a, b) => a.m.launch.localeCompare(b.m.launch));
  else if (sort === 'name') hit.sort((a, b) => L(a.m.name_zh || a.m.name, a.m.name).localeCompare(L(b.m.name_zh || b.m.name, b.m.name), lang === 'zh' ? 'zh-Hant' : 'en'));
  el.querySelector('#solN').textContent = L(`${hit.length} / ${SOL.all.length} 個任務`, `${hit.length} / ${SOL.all.length} missions`);
  el.querySelector('#solItems').innerHTML = hit.map(({ m, p }) => {
    const on = p && jd >= p.j0 && jd <= p.j0 + p.dt * (p.n - 1);
    const tip = `${m.name} · ${m.launch_tag} · ${(m.targets || []).map((x) => solTgtName(x.body)).filter((x, i, a) => a.indexOf(x) === i).join(', ')}`;
    return `<div class="sol-it${p ? (on ? '' : ' off') : ' noeph'}" data-k="${esc(m.launch_tag)}" title="${esc(tip)}"><i class="d-${m.status}"></i><span>${esc(L(m.name_zh || m.name, m.name))}</span><small>${p ? ic('pin', 'tiny') : ''}${esc(m.launch.slice(0, 4))}</small></div>`;
  }).join('') || (typeof COM !== 'undefined' && COM.ready && COM.list.some((c) => q && `${c.name} ${c.name_zh} ${c.id}`.toLowerCase().includes(q)) ? '' : `<div class="sol-it off">${L('沒有符合的任務', 'No matches')}</div>`);
  if (!q && f === 'all' && c === 'all' && t === 'all' && k === 'all' && !only) {
    const top = SOL_PICK.map(([g, zh, en]) => { const x = SOL.byTag.get(g), n = x && L(x.m.name_zh || x.m.name, x.m.name); return x ? `<div class="sol-it sol-pk" data-k="${g}"><i class="d-${x.m.status}"></i><span>${esc(n)}</span><small>${esc(L(zh, en))}</small></div>` : ''; }).join('');
    el.querySelector('#solItems').insertAdjacentHTML('afterbegin', `<div class="sol-sub">${ic('star', 'tiny')} ${L('精選', 'Highlights')}</div>${top}<div class="sol-sub">${L('全部任務', 'All missions')}</div>`);
  }
  el.querySelectorAll('.sol-it[data-k]').forEach((d) => (d.onclick = () => solSelectMission(d.dataset.k)));
  if (typeof cometList === 'function') cometList();
}
function solSelectMission(tag) {
  const x = SOL.byTag && SOL.byTag.get(tag); if (!x) return;
  solSelect({ t: x.p ? 'p' : 'm', k: tag });
}

function solRebuildOrbits() {
  const date = new Date(SOL.t);
  for (const b of SOL.bodies) {
    const pts = [], N = b.def[2] === 'Mercury' ? 90 : 180, T = b.def[5] * 86400e3;
    for (let i = 0; i < N; i++) { const p = solMap(solPos(b.def[2], new Date(date.getTime() + (i / N) * T))); pts.push(p.x, p.y, p.z); }
    pts.push(pts[0], pts[1], pts[2]); fxK(b.line.geometry, N + 1);
    b.line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); b.line.geometry.computeBoundingSphere();
  }
  const bp = [];
  for (let i = 0; i < SOL.beltRaw.length; i += 3) { const r = solR(SOL.beltRaw[i]), a = SOL.beltRaw[i + 2]; bp.push(r * Math.cos(a), SOL.beltRaw[i + 1] * solR(3), r * Math.sin(a)); }
  SOL.belt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); SOL.belt.geometry.computeBoundingSphere();
  solSelLines();
  if (typeof cometRebuildLines === 'function') cometRebuildLines();
  SOL.orbitsAt = SOL.t;
}
function solSetMode(m) {
  SOL.mode = m; solRebuildOrbits(); SOL.view.dist = SOL.sel ? Math.max(SOL.view.dist, solMinDist()) : (m === "log" ? 150 : 110); solUi(); solSync(true);
}
const solRot = (b) => (b[2] === 'Earth' ? (Astronomy.SiderealTime(new Date(SOL.t)) * 15 * Math.PI) / 180 : ((SOL.t / 3600e3 / b[6]) * Math.PI * 2) % (Math.PI * 2));
function solSync(force) {
  const date = new Date(SOL.t), log = SOL.mode === 'log';
  SOL.sun.scale.setScalar(solBodyR(SOL_SUN));
  try { SOL.sun.quaternion.copy(solOrient('Sun', date, true)); } catch (e) { SOL.sun.rotation.y = SOL.t / 3600e3 / 609.1 * 6.2832; } SOL.glow.scale.setScalar(Math.max(solBodyR(SOL_SUN) * 14, 0.05));
  const marks = [], markC = [], TO = SOL.view.target, hideMarks = !!(SOL.cinema && SOL.cinema.on && !SOL.cinema.showOrbits);
  SOL.marks.position.copy(TO);
  for (const b of SOL.bodies) {
    const p = solPos(b.def[2], date);
    b.au = Math.hypot(p.x, p.y, p.z);
    b.pos.copy(solMap(p)); b.grp.position.copy(b.pos);
    { const r = solBodyR(b.def), o = SOL_OB[b.def[2]]; if (o) b.mesh.scale.set(r * o[0], r * o[1], r * o[0]); else b.mesh.scale.setScalar(r); }
    if (b.def[2] === 'Earth') b.mesh.rotation.y = solRot(b.def);
    else { try { b.tilt.quaternion.copy(solOrient(b.def[2], date, true)); b.mesh.rotation.set(0, 0, 0); } catch (e) { b.mesh.rotation.y = solRot(b.def); } }
    if (b.def[2] === 'Saturn') { try { SOL.ring.quaternion.copy(solOrient('Saturn', date, false)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)); } catch (e) { SOL.ring.rotation.x = Math.PI / 2; } }
    if (b.atm) { b.atm.scale.setScalar(solBodyR(b.def)); b.clouds.scale.setScalar(solBodyR(b.def)); }
    b.lab.textContent = (SOL.cinema && SOL.cinema.on && SOL.cinema.earthTag && b.def[2] === 'Earth') ? L('地球 (暗淡藍點)', 'Earth (Pale Blue Dot)') : solName(b.def);
    if (!hideMarks && SOL.cam.position.distanceTo(b.pos) > solBodyR(b.def) * 45) { marks.push(b.pos.x - TO.x, b.pos.y - TO.y, b.pos.z - TO.z); const mc = (b.markC ||= new THREE.Color(b.def[3]).lerp(new THREE.Color(0xffffff), 0.1)); markC.push(mc.r, mc.g, mc.b); }
  }
  const sat = SOL.bodies[5]; SOL.ring.scale.setScalar(solBodyR(sat.def));
  const earth = SOL.bodies[2];
  SOL.moon.grp.visible = !log;
  if (!log) {
    const mv = solEcl(Astronomy.GeoMoon(date));
    SOL.moon.pos.set(earth.pos.x + mv.x * SOL_UNIT, earth.pos.y + mv.y * SOL_UNIT, earth.pos.z + mv.z * SOL_UNIT);
    SOL.moon.grp.position.copy(SOL.moon.pos); SOL.moon.mesh.scale.setScalar(solBodyR(SOL_MOON)); try { SOL.moon.tilt.quaternion.copy(solOrient('Moon', date, true)); SOL.moon.mesh.rotation.set(0, 0, 0); } catch (e) { SOL.moon.mesh.rotation.y = solRot(SOL_MOON); }
    SOL.moon.lab.textContent = solName(SOL_MOON);
  }
  SOL.moon.lab.style.display = log ? 'none' : '';
  SOL.marks.visible = marks.length > 0;
  SOL.markGeo.setAttribute('position', new THREE.Float32BufferAttribute(marks, 3)); SOL.markGeo.setAttribute('color', new THREE.Float32BufferAttribute(markC, 3));
  SOL.markGeo.setDrawRange(0, marks.length / 3);
  // 探測器
  const thTag = (typeof EV !== 'undefined' && EV.rp && EV.rp.tag) || (typeof FF !== 'undefined' && FF.on && FF.S && FF.S.tag) || null;
  const cinHide = !!(SOL.cinema && SOL.cinema.on);
  const jd = solJD(SOL.t), pp = [], pc = [], tmp = [0, 0, 0];
  for (const p of SOL.probes) {
    if (p.orb) p.orb.ring.visible = false;
    const a = solProbeAt(p, jd, tmp); p.on = !!a;
    if (a) { p.pos.copy(solMap({ x: a[0], y: a[1], z: a[2] })); p.au = Math.hypot(a[0], a[1], a[2]); }
    p.mode = 'helio';
    if (!log && p.orb) {                                   // 環繞行星:行星位置 + 二體軌道位置
      const cb = SOL.bodies.find((b) => b.def[2] === p.orb.center), fresh = Math.abs(jd - p.orb.k.t0) < 20;
      p.orb.ring.visible = !cinHide && !!(cb && fresh);
      if (cb && fresh) { p.pos.copy(cb.pos).add(solKmToScene(solKeplerAt(p.orb.k, jd))); p.orb.ring.position.copy(cb.pos); p.on = true; p.mode = 'orbit'; }
    }
    if (!log && p.land && !(SOL.voyMix != null && SOL.voyMix < 1 && p === VOY.p)) {   // 播任務動畫時位置由動畫決定(資料只寫到日期,會提早幾小時把它放到地面)
                                                           // 著陸器:固定在地表(隨行星自轉)
      const L = p.land, t0 = Date.parse(L.from) / 86400000 + 2440587.5, t1 = L.to ? Date.parse(L.to) / 86400000 + 2440587.5 : 1e9;
      const cb = SOL.bodies.find((b) => b.def[2] === L.w);
      if (cb && jd >= t0 && jd <= t1) {
        const la = (L.lat * Math.PI) / 180, lo = (L.lon * Math.PI) / 180, R = solBodyR(cb.def) * 1.00003;
        p.pos.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)).multiplyScalar(R).applyQuaternion(cb.tilt.quaternion).add(cb.pos);
        p.on = true; p.mode = 'land';
      }
    }
    if (p.on && !cinHide && !solModelNear(p)) { pp.push(p.pos.x, p.pos.y, p.pos.z); pc.push(...probeColor(p), solModelFade(p) * (SOL.voyMix != null && p === VOY.p ? SOL.voyMix : 1)); }   // 保留其他探測器;靠近模型或電影特寫時隱藏小點
  }
  // 尾跡(日心星曆內插;電影特寫時全隱)
  {
    const TP = SOL.trPos, TC = SOL.trCol, tmp2 = [0, 0, 0]; let o = 0; SOL.trails.position.copy(TO);
    if (!cinHide) {
      for (const p of SOL.probes) {
        const TN = Math.max(12, Math.min(SOL_TRAIL_N, Math.ceil((SOL_TRAIL_DAYS / p.dt) * 2)));
        if (SOL.sel && SOL.sel.t === 'p' && SOL.sel.k === p.m.launch_tag) continue;
        if (solModelNear(p) || (SOL.voyMix != null && p === VOY.p)) continue;
        const col = probeColor(p).map((x) => x * solModelFade(p)); let prev = null;
        for (let i = 0; i <= TN; i++) {
          const a = solProbeAt(p, jd - SOL_TRAIL_DAYS * (1 - i / TN), tmp2);
          if (!a) { prev = null; continue; }
          const v = solMap({ x: a[0], y: a[1], z: a[2] }), f = 0.62 * Math.pow(i / TN, 2);
          if (prev) {
            TP[o] = prev.v.x - TO.x; TP[o + 1] = prev.v.y - TO.y; TP[o + 2] = prev.v.z - TO.z; TP[o + 3] = v.x - TO.x; TP[o + 4] = v.y - TO.y; TP[o + 5] = v.z - TO.z;
            TC[o] = col[0] * prev.f; TC[o + 1] = col[1] * prev.f; TC[o + 2] = col[2] * prev.f; TC[o + 3] = col[0] * f; TC[o + 4] = col[1] * f; TC[o + 5] = col[2] * f;
            o += 6;
          }
          prev = { v, f };
        }
      }
    }
    SOL.trails.visible = o > 0;
    SOL.trGeo.setDrawRange(0, o / 3);
    SOL.trGeo.attributes.position.needsUpdate = true; SOL.trGeo.attributes.color.needsUpdate = true;
  }
  solSelNear(jd);
  if (typeof cometSync === 'function' && !(SOL.cinema && SOL.cinema.noCom)) cometSync(jd);
  if (typeof solFxSync === 'function') solFxSync(date, jd);
  {
    for (let i = 0; i < pp.length; i += 3) { pp[i] -= TO.x; pp[i + 1] -= TO.y; pp[i + 2] -= TO.z; }
    SOL.pPts.position.copy(TO);
  }
  SOL.pPts.visible = pp.length > 0;
  SOL.pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); SOL.pGeo.setAttribute('color', new THREE.Float32BufferAttribute(pc, 4));
  SOL.pGeo.setDrawRange(0, pp.length / 3);
  if (SOL.sel && SOL.voyMix == null && (force || performance.now() - (SOL.infoAt || 0) > 250)) { SOL.infoAt = performance.now(); solInfoRender(); }
}

function solUi() {
  const el = SOL.el;
  el.querySelector('#solH').textContent = L('太陽系', 'Solar System');
  el.querySelector('#solSub').textContent = L(`行星依真實軌道計算;${SOL.probes.length} 個探測器位置來自 JPL Horizons`, `Planets from real orbits; ${SOL.probes.length} spacecraft from JPL Horizons`);
  const bkLbl = L('回到地球', 'Back to Earth');
  const bk = el.querySelector('#solBack');
  bk.innerHTML = ic('globe') + `<span>${esc(bkLbl)}</span>`; bk.title = bkLbl; bk.setAttribute('aria-label', bkLbl);
  const note = SOL.mode === 'log'
    ? L('示意比例:距離經過壓縮、天體也被放大,不是真實比例', 'Schematic: distances compressed and bodies enlarged — not to scale')
    : L('真實距離與真實大小(行星在這個尺度下小到看不見,以小點標示;選取後可放大看)', 'True distances and sizes (planets are tiny at this scale; marked by dots — select one to zoom in)');
  el.querySelector('#solScaleNote').textContent = SOL.mode === 'log' ? note : '';
  const crB = el.querySelector('#solCrBtn'), crP = el.querySelector('#solCrPop');
  crB.innerHTML = ic('info', 'tiny') + `<span>${esc(L('比例與資料來源', 'Scale and sources'))}</span>`;
  crB.onclick = () => crB.setAttribute('aria-expanded', String(!crP.classList.toggle('hidden')));
  const crM = el.querySelector('#solCrM'); crM.innerHTML = crB.innerHTML; crM.onclick = () => { el.querySelector('#solList').classList.remove('open'); if (crP.classList.contains('hidden')) crB.click(); };   // 手機:入口在清單最下面
  crP.innerHTML = '<p></p><p></p>'; crP.firstChild.textContent = note;
  crP.lastChild.textContent = L('貼圖:地球 NASA GIBS Blue Marble · 月球/火星/水星 NASA Trek · 冥王星與冥衛一 NASA/JHUAPL/SwRI/USGS(新視野號實拍,依亮度上色;沒拍到的南半球為填補)· 金星、木星、土星、天王星、海王星 Solar System Scope(CC BY 4.0)· 太陽 threex.planets(J. Hastings-Trew)· 雲層 matteason(即時衛星合成)· 夜景 DMSP 城市燈光(NASA,公有領域)· 衛星 NASA/JPL/USGS(經 Wikimedia Commons)· 軌道 astronomy-engine · 探測器 JPL Horizons · 小天體外形 NASA/JAXA/ESA-Rosetta-MPS for OSIRIS Team-DLR · 惠更斯號影像 ESA/NASA/JPL/亞利桑那大學 · 月面 NASA/GSFC/亞利桑那州立大學(LROC、LOLA)· 3D 模型 NASA 3D Resources · 銀河 NASA/GSFC SVS Deep Star Maps 2020 · 恆星 耶魯亮星星表 · 雲圖含修改過的 EUMETSAT 資料 · 小行星帶、柯伊伯帶、日球層頂為示意', 'Textures: Earth NASA GIBS Blue Marble · Moon/Mars/Mercury NASA Trek · Pluto and Charon NASA/JHUAPL/SwRI/USGS (New Horizons images, tinted by brightness; the unseen southern part is filled in) · Venus, Jupiter, Saturn, Uranus and Neptune: Solar System Scope (CC BY 4.0) · Sun threex.planets (J. Hastings-Trew) · clouds matteason (live satellite composite) · night lights DMSP (NASA, public domain) · moons NASA/JPL/USGS via Wikimedia Commons · orbits astronomy-engine · spacecraft JPL Horizons · small-body shapes NASA/JAXA/ESA-Rosetta-MPS for OSIRIS Team-DLR · Huygens images ESA/NASA/JPL/University of Arizona · Moon surface NASA/GSFC/Arizona State University (LROC, LOLA) · 3D models NASA 3D Resources · Milky Way NASA/GSFC SVS Deep Star Maps 2020 · stars Yale Bright Star Catalogue · clouds contain modified EUMETSAT data · asteroid belt, Kuiper Belt and heliopause are illustrative');
  el.querySelector('#solPlay').innerHTML = ic(SOL.playing ? 'pause' : 'play');
  const plLbl = L(SOL.playing ? '暫停' : '播放', SOL.playing ? 'Pause' : 'Play');
  el.querySelector('#solPlay').title = plLbl; el.querySelector('#solPlay').setAttribute('aria-label', plLbl);
  const lv = el.querySelector('#solLive'); if (lv) lv.dataset.l = '';
  el.querySelector('#solDate').setAttribute('aria-label', L('選日期', 'Pick a date'));
  const sp = el.querySelector('#solSpeed'), vals = [-86400 * 365.25, -86400 * 30, -86400, -3600, 1, 60, 3600, 86400, 864000, 86400 * 30, 86400 * 365.25, 86400 * 3652.5];
  if (sp.dataset.lang !== lang) { sp.innerHTML = vals.map((v) => `<option value="${v}">${v === 1 ? L('1× 即時', '1× Live') : solSpan(v)}</option>`).join(''); sp.dataset.lang = lang; }
  sp.querySelectorAll('option[data-tmp]').forEach((o) => o.remove());
  if (![...sp.options].some((o) => o.value === String(SOL.speed))) sp.insertAdjacentHTML('beforeend', `<option data-tmp value="${SOL.speed}">${L('探索史快轉', 'History')}</option>`);
  sp.value = String(SOL.speed);
  el.querySelector('#solNow').textContent = L('現在', 'Now');
  const q = el.querySelector('#solQ'); q.placeholder = L('搜尋任務…', 'Search missions…');
  solFilterOptions();
  if (typeof cometUi === 'function') cometUi();
  solList();
  solS5Ui();
  const fb = el.querySelector('#solFreeBtn');
  fb.innerHTML = ic('flight') + `<span>${esc(L('自由移動', 'Free fly'))}</span>`;
  el.querySelector('#solThBtn').innerHTML = ic('play') + `<span>${esc(t('tour_btn'))}</span>`;
  const hb = el.querySelector('#solHome'); hb.innerHTML = ic('expand') + `<span>${esc(L('全景', 'Overview'))}</span>`; hb.title = L('回到太陽系全景', 'Back to the overview'); hb.setAttribute('aria-label', hb.title);
  fb.classList.toggle('on', FREE.on); fb.title = L('切換自由移動(快捷鍵 F)', 'Toggle free flight (key F)'); fb.setAttribute('aria-label', fb.title);
  const mlb = el.querySelector('#solListBtn span'); if (mlb) mlb.textContent = L('清單', 'List'); { const m = el.querySelector('#solListMin'); if (m) { m.title = L('收起清單', 'Hide the list'); m.setAttribute('aria-label', m.title); } }
  const hint = el.querySelector('#solFreeHint');
  hint.classList.toggle('hidden', !FREE.on);
  const isTouch = innerWidth <= 760 || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
  if (isTouch) {
    hint.innerHTML = `<span>${L('<b>單指</b>轉向 · <b>雙指</b>前後飛行 · 點天體飛過去', '<b>1-finger</b> look · <b>Pinch</b> fly · Tap target to approach')}</span>`
      + `<span class="sol-fbtns"><button type="button" data-fk="w">▲ ${L('按住前進', 'Forward')}</button><button type="button" data-fk="s">▼ ${L('後退', 'Back')}</button></span>`;
    hint.querySelectorAll('[data-fk]').forEach((btn) => {
      const k = btn.dataset.fk, off = () => FREE.keys.delete(k);
      btn.onpointerdown = (e) => { e.preventDefault(); btn.setPointerCapture(e.pointerId); FREE.fly = null; FREE.keys.add(k); };
      btn.onpointerup = btn.onpointercancel = btn.onlostpointercapture = off;
    });
  } else {
    hint.innerHTML = L('<b>W A S D</b> 前後左右 · <b>Q / E</b> 下降 / 上升 · <b>Shift</b> 加速 · <b>拖曳</b> 轉向 · <b>滾輪</b> 前進 / 後退 · 點天體或任務會飛過去 · <b>F</b> 回到環繞',
      '<b>W A S D</b> move · <b>Q / E</b> down / up · <b>Shift</b> faster · <b>drag</b> to look · <b>wheel</b> forward / back · click a body or mission to fly there · <b>F</b> back to orbit');
  }
}
function solResize() {
  if (!SOL.open || !SOL.r) return;
  const w = innerWidth, h = innerHeight;
  SOL.r.setSize(w, h, false); SOL.cam.aspect = w / h; SOL.cam.updateProjectionMatrix();
}
let _tgtDelta = null;
const SOL_LAB_ORDER = ['Earth', 'Jupiter', 'Saturn', 'Mars', 'Venus', 'Mercury', 'Uranus', 'Neptune', 'Pluto'];   // 標籤重疊時優先保留的順序
/* 手機展開資訊卡時,把畫面中心往上移到沒被卡片蓋住的那一塊,選到的天體才看得到 */
function solViewShift(dt, off) {
  const V = (SOL.shift ||= { y: 0, want: 0, at: 0 }), c = SOL.cam, now = performance.now();
  if (now - V.at > 200) {
    V.at = now; const i = SOL.el.querySelector('#solInfo');
    V.want = off || innerWidth > 760 || !SOL.sel || FREE.on || i.classList.contains('hidden') || i.classList.contains('sol-min') || !i.offsetHeight ? 0 : Math.max(0, innerHeight / 2 - (i.getBoundingClientRect().top + 110) / 2);
  }
  if (!V.y && !V.want) return;
  V.y += (V.want - V.y) * (1 - Math.exp(-dt * 8)); if (Math.abs(V.want - V.y) < 0.5) V.y = V.want;
  if (V.y) c.setViewOffset(innerWidth, innerHeight, 0, V.y, innerWidth, innerHeight); else c.clearViewOffset();
}
function solFrame(now) {
  if (!_tgtDelta) _tgtDelta = new THREE.Vector3();
  if (!SOL.open) return;
  SOL.raf = requestAnimationFrame(solFrame);
  // 效能:畫面靜止時(沒有操作、時間沒有快轉、沒有飛行或探索史動畫)每秒只畫 30 張;一有操作立刻恢復全速
  const solIdle = typeof perfIdle === 'function' && perfIdle() && Math.abs(SOL.speed) <= 3600 && !FREE.fly && !FREE.keys.size && SOL.view.zGoal == null && !SOL.view.fly && !SOL.view.spin && !(SOL.cinema && SOL.cinema.on) && !(typeof FF !== 'undefined' && FF.on) && !(typeof FILM !== 'undefined' && FILM.on)
    && !(typeof S5 !== 'undefined' && S5.hist) && SOL.view.target.distanceTo(SOL.view.prevTgt || SOL.view.target) < SOL.view.dist * 0.01;
  if (solIdle && now - (SOL.lastDraw || 0) < 1000 / 30 - 2) return;
  SOL.lastDraw = now; SOL.renders = (SOL.renders || 0) + 1;
  const rdt = Math.min(2, (now - (SOL.last || now)) / 1000), dt = Math.min(0.1, rdt); SOL.last = now;
  const labWrap = SOL.el.querySelector('#solLabels');
  const voy = typeof voyOn === 'function' && voyOn();   // 航程導覽:時間與鏡頭由 voyage.js 決定,標籤照常排
  solViewShift(rdt, voy);
  if (labWrap && labWrap.style.display === 'none') { labWrap.style.display = ''; labWrap.style.visibility = ''; }
  if (labWrap) labWrap.classList.toggle('off', !!(voy && SOL.cinema && SOL.cinema.noLab));
  if (voy) { SOL.fpsN = (SOL.fpsN || 0) + 1; SOL.fpsT = (SOL.fpsT || 0) + dt; if (SOL.fpsT > 2) { const fps = SOL.fpsN / SOL.fpsT; SOL.fpsN = SOL.fpsT = 0; if (fps < 24 && SOL.r.getPixelRatio() > 1 && !document.hidden) { SOL.r.setPixelRatio(1); solResize(); } }   // 跟不上才把高 DPI 降回 1 倍,和太陽系模式同一套規則
    filmFrame(dt); if (FILM.on) solRender(); if (!voyOn()) return; } else {
  if (typeof FF !== 'undefined' && FF.on) ffFrame(dt);
  // 效能:2 秒平均低於 30 fps 就把解析度降到 1 倍(高 DPI 螢幕最吃力),之後不再升回,避免來回跳
  if (dt > 0 && !solIdle) { SOL.fpsN = (SOL.fpsN || 0) + 1; SOL.fpsT = (SOL.fpsT || 0) + dt;
    if (SOL.fpsT > 2) { const fps = SOL.fpsN / SOL.fpsT; SOL.fpsN = 0; SOL.fpsT = 0;
      if (fps < 30 && SOL.r.getPixelRatio() > 1) { SOL.r.setPixelRatio(1); solResize(); }
      else if (fps < 24) SOL.fxLow = true; } }
  if (SOL.playing) SOL.t += dt * SOL.speed * 1000;
  if (SOL.playing && SOL.speed === 1 && Math.abs(SOL.t - Date.now()) < 300e3) SOL.t = Date.now();   // 即時播放時對齊真實時鐘(分頁在背景時動畫變慢也不會落後)
  const di = SOL.el.querySelector('#solDate'); if (document.activeElement !== di) di.value = new Date(SOL.t).toISOString().slice(0, 10);
  SOL.el.querySelector('#solClock').textContent = new Date(SOL.t).toISOString().slice(11, 19) + ' UTC';
  const lv = SOL.el.querySelector('#solLive'), live = SOL.playing && SOL.speed === 1 && Math.abs(SOL.t - Date.now()) < 5000;
  if (lv.dataset.l !== lang + live) { lv.dataset.l = lang + live; lv.textContent = live ? L('即時', 'LIVE') : L('非即時', 'NOT LIVE'); lv.classList.toggle('off', !live); }
  if (Math.abs(SOL.t - SOL.orbitsAt) > 86400e3 * 3 && Math.abs(SOL.speed) >= 86400 && now - (SOL.rbAt || 0) > 400) { SOL.rbAt = now; solRebuildOrbits(); }   // 快轉時最多每 0.4 秒重算一次軌道線
  solSync(false);
  solS5Frame();
  solModelsFrame(); if (typeof voyXStay === 'function') voyXStay();
  if (typeof evFrame === 'function') evFrame(dt);
  if (typeof ffCamFrame === 'function' && typeof FF !== 'undefined' && FF.on) ffCamFrame(dt);
  { // 「小點 / 軌跡線 ↔ 3D 模型」的切換狀態一變(含時間暫停時鏡頭拉近拉遠),就立刻重算一次
    let key = ''; for (const p of SOL.probes) { const a = solModelFade(p); if (p.on && a < 1) key += p.m.launch_tag + ':' + Math.round(a * 12) + ','; }
    solFadeLines();
    const sp = '';
    if (key + sp !== SOL._nearKey) { SOL._nearKey = key + sp; solSync(true); }
    solZoomInd(key);
  }
  if (typeof astShapeFrame === 'function') astShapeFrame();
  const v = SOL.view; let tgt = new THREE.Vector3();
  const f = v.follow;
  if (f) tgt = f.t === 'custom' ? (f.custom || tgt) : f.t === 'p' ? (SOL.probes.find((x) => x.m.launch_tag === f.k) || {}).pos || tgt : f.t === 'c' ? (typeof cometPos === 'function' && cometPos(f.k)) || tgt : f.k === 'Sun' ? tgt : f.k === 'Moon' ? SOL.moon.pos : (SOL.bodies.find((x) => x.def[2] === f.k) || { pos: (typeof fxMoonPos === 'function' && fxMoonPos(f.k)) || tgt }).pos;
  if (v.snap) { v.target.copy(tgt); v.snap = false; }
  // 跟隨移動中的天體:先把目標跟著天體這一幀的位移一起移動,再把剩下的偏差慢慢收斂。
  // (只用 lerp 的話,秒速十幾公里的探測器會一直落後鏡頭好幾公里,拉近到模型時就對不準)
  const fkey = f ? f.t + ':' + f.k : '';
  if (f && v.prevKey === fkey && v.prevTgt) v.target.add(_tgtDelta.subVectors(tgt, v.prevTgt));
  v.prevKey = fkey; v.prevTgt = (v.prevTgt || new THREE.Vector3()).copy(tgt);
  v.target.lerp(tgt, 1 - Math.exp(-rdt * (f ? 13.4 : 7.7)));   // 依時間收斂:60 fps 時等於每格 0.2 / 0.12,幀率低的裝置才不會空等好幾秒
  if (f && v.target.distanceTo(tgt) < v.dist * 0.001) v.target.copy(tgt);
  if (SOL.cinema && SOL.cinema.on && SOL.cinema.camPos && SOL.cinema.lookAt) {
    v.target.copy(SOL.cinema.anchor || SOL.cinema.lookAt);
    v.dist = Math.max(1e-12, SOL.cinema.camPos.distanceTo(v.target));
    SOL.cam.position.copy(SOL.cinema.camPos);
    SOL.cam.fov = SOL.cinema.fov || 45;
    SOL.cam.near = Math.max(1e-16, v.dist * 0.002); SOL.cam.far = 1e5; SOL.cam.updateProjectionMatrix();
    SOL.cam.lookAt(SOL.cinema.lookAt);
  } else {
    if (Math.abs(SOL.cam.fov - 45) > 0.05) { SOL.cam.fov += (45 - SOL.cam.fov) * (1 - Math.exp(-dt * 4.5)); SOL.cam.updateProjectionMatrix(); }
    if (v.fly) solFlyStep(dt, tgt);
    if (FREE.on) solFreeFrame(dt, tgt);
    else {
      solZoomSmooth(dt);
      v.dist = Math.max(v.dist, solMinDist());
      if (v.aim) { const da = Math.atan2(Math.sin(v.aim.az - v.az), Math.cos(v.aim.az - v.az)), de = v.aim.el - v.el, k = Math.min(1, dt * 2.5); v.az += da * k; v.el += de * k; if (Math.abs(da) + Math.abs(de) < 0.01) v.aim = null; }
      if (v.spin && !v.fly && !(typeof EV !== 'undefined' && EV.rp)) v.az += dt * 0.1;   // 到達後畫面慢慢繞著探測器轉(約 60 秒一圈),一操作就停
      const ce = Math.cos(v.el);
      SOL.cam.position.set(v.target.x + v.dist * ce * Math.cos(v.az), v.target.y + v.dist * Math.sin(v.el), v.target.z + v.dist * ce * Math.sin(v.az));
      SOL.cam.near = Math.max(1e-16, v.dist * 0.002); SOL.cam.far = 1e5; SOL.cam.updateProjectionMatrix();
      SOL.cam.lookAt(v.target);
    }
  }
  SOL.stars.position.copy(SOL.cam.position); if (FX.sky) FX.sky.uK.value += (SOL.stars.material.opacity / 0.7 * (SOL.cinema && SOL.cinema.on ? 0.4 : 1) - FX.sky.uK.value) * 0.12;   // 發射、著陸的近景在日照下曝光短,背景星空調暗
  solRender();
  }
  // 標籤:行星一定顯示;探測器依序放置,太近的略過(避免擠成一團);做太陽/近距離行星背面遮擋剔除
  const w = innerWidth, h = innerHeight, placed = [], sel = SOL.sel;
  const thTag = (typeof EV !== 'undefined' && EV.rp && EV.rp.tag) || (typeof FF !== 'undefined' && FF.on && FF.S && FF.S.tag) || (voy && VOY.tag) || null;
  const camP = SOL.cam.position, occ = [[new THREE.Vector3(), solBodyR(SOL_SUN) * 0.98, 'Sun']];
  for (const b of SOL.bodies) { const rb = solBodyR(b.def); if (camP.distanceTo(b.pos) < rb * 150) occ.push([b.pos, rb * 0.98, b.def[2]]); }
  if (SOL.mode === 'real' && SOL.moon.mesh) { const rb = 1737.4 / AU_KM * SOL_UNIT; if (camP.distanceTo(SOL.moon.pos) < rb * 150) occ.push([SOL.moon.pos, rb * 0.98, 'Moon']); }
  const occHide = (vec, selfK) => {
    const dx = vec.x - camP.x, dy = vec.y - camP.y, dz = vec.z - camP.z, L = Math.hypot(dx, dy, dz);
    if (!(L > 1e-12)) return false;
    const ux = dx / L, uy = dy / L, uz = dz / L;
    for (const [c, R, k] of occ) {
      if (k === selfK) continue;
      const cx = c.x - camP.x, cy = c.y - camP.y, cz = c.z - camP.z, t = cx * ux + cy * uy + cz * uz;
      if (t > 0 && t < L - R * 0.2) { if (cx * cx + cy * cy + cz * cz - t * t < R * R) return true; }
    }
    return false;
  };
  const put = (el, vec, must, selfK) => {
    const p = vec.clone().project(SOL.cam), x = (p.x * 0.5 + 0.5) * w + 8, y = (-p.y * 0.5 + 0.5) * h - 8;
    let on = p.z < 1 && x > -50 && x < w + 50 && y > -20 && y < h + 20;
    if (on && occHide(vec, selfK)) on = false;
    if (on && !must && placed.some((q) => Math.abs(q[0] - x) < 90 && Math.abs(q[1] - y) < 15)) on = false;
    el.style.display = on ? '' : 'none';
    if (on) { el.style.transform = `translate(${x}px,${y}px)`; placed.push([x, y]); }
  };
  const cinOn = !!(SOL.cinema && SOL.cinema.on), cinHl = cinOn && SOL.cinema.highlightBodies ? new Set(SOL.cinema.highlightBodies) : null;
  const cinTgt = cinOn && SOL.cinema.targetBody ? SOL.cinema.targetBody : null;
  for (const b of SOL_LAB_ORDER.map((k) => SOL.bodies.find((x) => x.def[2] === k))) {
    const isHl = !!(cinHl && cinHl.has(b.def[2]));
    const isSel = (!!sel && sel.t === 'b' && sel.k === b.def[2]) || isHl || (cinTgt === b.def[2]);
    if (cinOn && SOL.cinema.onlyHighlight && !isHl && cinTgt !== b.def[2]) { b.lab.style.display = 'none'; continue; }
    put(b.lab, b.pos, isSel, b.def[2]); b.lab.classList.toggle('sel', isSel);
  }
  if (SOL.mode === 'real') {
    const moonMust = cinOn && (SOL.cinema.showMoon || (cinHl && cinHl.has('Moon')) || cinTgt === 'Moon');
    put(SOL.moon.lab, SOL.moon.pos, !!moonMust, 'Moon');
    SOL.moon.lab.classList.toggle('sel', (!!sel && sel.k === 'Moon') || !!moonMust);
  }
  for (const p of SOL.probes) {
    const isSel = !!sel && sel.t === 'p' && sel.k === p.m.launch_tag;
    if (!p.on || (voy && p === VOY.p && VOY.close) || (cinOn && SOL.cinema.hideProbeLabel && p.m.launch_tag === thTag)) { p.lab.style.display = 'none'; continue; }
    p.lab.textContent = p.labName ? L(...p.labName) : L(p.m.name_zh || p.m.name, p.m.name);
    p.lab.classList.toggle('sel', isSel);
    put(p.lab, p.pos, isSel);
    const fa = solLabelFade(p); p.lab.style.opacity = fa < 1 ? String(fa) : ''; if (fa < 0.03) p.lab.style.display = 'none';   // 名稱標籤和軌跡一樣,靠近模型時漸漸淡出
  }
  if (typeof cometFrame === 'function') cometFrame(put, sel, thTag);
  if (typeof solFxFrame === 'function') solFxFrame(put);
}

function modeFade() {          // 切換模式時的短暫淡入(先黑、再淡開)
  if (typeof UX !== 'undefined' && UX.reduced) return;
  let f = document.getElementById('modeFade');
  if (!f) { f = document.createElement('div'); f.id = 'modeFade'; document.body.appendChild(f); }
  f.className = 'on'; void f.offsetWidth;
  setTimeout(() => { f.className = 'go'; }, 60);
  setTimeout(() => { if (f.className === 'go') f.className = ''; }, 700);   // 動畫結束後確實清掉(背景分頁或省電模式下 transition 可能不跑)
}
async function solOpen(o) {          // o.intro:使用者自己按「太陽系」→ 每次造訪播一次土星開場(opening.js)
  if (SOL.open) return; const intro = !!(o && o.intro) && !OPS.done && !SOL.pending && !SOL.pendingBody && !SOL.pendingTool && !SOL.pendingView && !SOL.sel; OPS.cover = intro;
  solCinemaClear();
  modeFade();
  if (!SOL.el) { SOL.el = document.createElement('div'); SOL.el.id = 'solar'; document.body.appendChild(SOL.el); }
  if (typeof dashOpen === 'function' && dashOpen()) closeDash();
  SOL.open = true;
  SOL.el.classList.remove('hidden');
  if (!SOL.ready) SOL.el.innerHTML = `<div class="dloading">${esc(t('loading'))}</div>`;
  if (intro) opsCover();
  $('#cesiumContainer').style.visibility = 'hidden';
  $('#timebar').style.visibility = 'hidden';
  viewer.useDefaultRenderLoop = false;
  try { await solLoad(); } catch (e) {
    SOL.el.innerHTML = `<div class="dloading">${L('3D 函式庫載入失敗(網路?)', '3D library failed to load (network?)')}<br><button class="dbtn" id="solRetry">${L('重試', 'Retry')}</button> <button class="dbtn" id="solErr">${L('回到地球', 'Back')}</button></div>`;
    SOL.el.querySelector('#solErr').onclick = solClose; SOL.el.querySelector('#solRetry').onclick = () => { SOL.open = false; SOL.loading = null; solOpen(); }; SOL.loading = null; return;
  }
  if (!SOL.open) return;
  SOL.earthT = C.JulianDate.toDate(viewer.clock.currentTime).getTime();
  SOL.t = SOL.earthT;
  SOL.speed = 1; SOL.playing = true; SOL.last = 0;
  solResize(); solUi(); solRebuildOrbits(); solSync(true);
  if (SOL.pendingView) { const [a, e, d] = String(SOL.pendingView).split(',').map(Number); if (isFinite(d)) Object.assign(SOL.view, { az: a, el: e, dist: d }); SOL.pendingView = ''; }   // 分享連結可帶鏡頭 solv=方位,仰角,距離
  const hs = SOL.pending || ''; SOL.pending = '';
  if (SOL.pendingTool) { const pt = SOL.pendingTool; SOL.pendingTool = ''; if (pt === 'hist') solHistStart(); else solTool(pt); }   // 分享連結:soltool=dist|dsn|hist
  if (SOL.pendingBody) { const pb = SOL.pendingBody; SOL.pendingBody = ''; setTimeout(() => bodyOpen(pb), 0); }
  if (hs && !SOL.sel && hs.startsWith('c:')) { SOL.pendingComet = hs.slice(2); if (typeof COM !== 'undefined' && COM.ready) { const k = SOL.pendingComet; SOL.pendingComet = ''; if (COM.byId.has(k)) { solSelect({ t: 'c', k }); SOL.view.snap = true; } } }
  else if (hs && !SOL.sel) { const [tt, kk] = hs.split(':'); if (tt === 'b' ? kk : SOL.byTag.has(kk)) { if (tt === 'b') solSelect({ t: 'b', k: kk }); else solSelectMission(kk); SOL.view.snap = true; } }
  if (intro) { OPS.done = true; opsStart(); }
  cancelAnimationFrame(SOL.raf); SOL.raf = requestAnimationFrame(solFrame);
  scheduleHash();
}
function solClose() {
  if (!SOL.open) return;
  modeFade();
  solCinemaClear();
  if (typeof BV !== 'undefined' && BV.open) bodyClose(true);
  if (typeof FILM !== 'undefined' && FILM.on) filmStop(true);
  if (typeof FF !== 'undefined' && FF.on) ffStop(true);
  if (typeof evStop === 'function') evStop(false);
  solTheatreSync();
  FREE.on = false; FREE.keys.clear();
  SOL.open = false; cancelAnimationFrame(SOL.raf);
  SOL.el.classList.add('hidden');
  if (SOL.ready) {
    const now = Date.now(), maxSpan = 3 * 86400e3;
    const backT = Math.abs(SOL.t - now) <= maxSpan ? SOL.t : (SOL.earthT && Math.abs(SOL.earthT - now) <= maxSpan ? SOL.earthT : now);
    viewer.clock.currentTime = C.JulianDate.fromDate(new Date(backT));
    if (backT !== SOL.t && typeof setStatus === 'function') setStatus(L('太陽系時間超出地球衛星預報範圍，已回到目前時間', 'Solar-system time was outside Earth TLE range; returned to current time'), 4000);
  }
  $('#cesiumContainer').style.visibility = '';
  $('#timebar').style.visibility = '';
  viewer.useDefaultRenderLoop = true; viewer.resize();
  if (typeof update === 'function') update(true);
  scheduleHash();
}
const solarOpen = () => SOL.open;
function solOpenMission(tag) {                 // 從地球模式的搜尋框跳進太陽系並選到該任務
  if (SOL.open && SOL.ready) { solSelectMission(tag); return; }
  SOL.pending = 'p:' + tag; solOpen();
}
function solarLangChanged() { if (SOL.open && SOL.ready) { SOL.el.querySelector('#solSpeed').dataset.lang = ''; solUi(); solSync(true); } }
function initSolar() {
  const sb = $('#solarBtn'); sb.onclick = () => (SOL.open ? solClose() : solOpen({ intro: true }));
  ['pointerenter', 'focus', 'touchstart'].forEach((ev) => sb.addEventListener(ev, () => solPreload(), { passive: true, once: true }));      // 手指 / 滑鼠一到就先開始抓
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && SOL.open && !(typeof FF !== 'undefined' && FF.on) && !(typeof EV !== 'undefined' && EV.rp)) solClose();
  });
}


/* ---------- 太陽系場景中的模型:就放在探測器的位置,滾輪拉近就看得到 ----------
 * 精度:Three.js 在 JS(64 位元)裡算 模型 × 相機 的相對矩陣再交給 GPU,所以就算探測器在 170 AU 外,
 *       相對位置仍有約公尺級的精度(1 公尺 ≈ 1.3e-11 場景單位),模型不會抖動。
 * 比例(scale:原始檔單位 → 公尺)與朝向(axis:模型本地座標裡「要對準目標」的方向)都是逐一從模型零件量出來的,
 * 依據寫在每一行的註解裡。target:earth = 高增益天線對準地球;sun = 遮陽罩 / 太陽能板對準太陽;north = 自轉軸垂直黃道面;
 * surface = 著陸器,上方對準天體表面法線。
 * STEREO、羅曼、DSCOVR 的原始檔各軸比例和公開尺寸對不起來,為了不放錯比例,不放進場景(檢視器也不提供)。 */
const MDL_POSE = {
  'voyager.glb': { axis: [0, 1, 0], target: 'earth', scale: 1, why: '碟形天線 3.81 m(公開 3.7 m);拋物面開口朝 +Y(頂點 y=−2.78、邊緣 y=−2.08、饋源 y=−1.2)' },
  'pioneer10.glb': { axis: [0, 0, 1], target: 'earth', scale: 1, why: '碟形天線 2.74 m(公開 2.74 m);拋物面開口朝 +Z(由網格算出)' },
  'galileo.glb': { axis: [0, 0, 1], target: 'earth', scale: 0.0592, why: '天線 81.1 單位 = 4.8 m;磁力計離自轉軸 178 單位 = 11 m,互相吻合;開口朝 +Z(由網格算出)' },
  'cassini.glb': { axis: [0, 0, 1], target: 'earth', scale: 0.201, why: '高增益天線 19.9 單位 = 4 m;開口朝 +Z(由網格算出)' },
  'messenger.glb': { axis: [1, 0, 0], target: 'sun', scale: 1, why: '遮陽罩 2.64×2.35 m(公開 2.5×2 m),在 +X' },
  'parker.glb': { axis: [0, 0, -1], target: 'sun', scale: 1, why: '隔熱罩座 2.17 m(公開隔熱罩 2.3 m),在 −Z' },
  'jwst.glb': { axis: [0, -1, 0], target: 'sun', scale: 1, why: '遮陽罩 21.0 m(公開 21.2 m),最外層在 −Y' },
  'wind.glb': { axis: [0, 1, 0], target: 'north', scale: 0.784, why: '本體直徑 3.06 單位 = 2.4 m;高 1.94 m(公開 1.8 m);線天線 41 m 吻合' },
  'soho.glb': { axis: [0, 1, 0], target: 'sun', scale: 0.2196, why: '太陽能板 43.27 單位 = 9.5 m;儀器在 +Y 端' },
  'osirisrex.glb': { axis: [0, 1, 0], target: 'sun', scale: 0.179, why: '太陽能板 34.65 單位 = 6.2 m;本體 2.46 m(公開 2.44 m)' },
  'juno.glb': { axis: [0, 1, 0], target: 'earth', scale: 0.877, why: '太陽能板平面 22.9 單位 = 20.1 m(公開);自轉軸 / 天線在 +Y' },
  'dawn.glb': { axis: [0, 0, 1], target: 'sun', scale: 1, why: '太陽能板 19.70 m(公開 19.7 m),板面法線 Z' },
  'rosetta.glb': { axis: [0, 0, 1], target: 'sun', scale: 1, why: '太陽能板 31.96 m(公開 32 m),板面法線 Z' },
  'deepspace1.glb': { axis: [0, 0, 1], target: 'sun', scale: 1, why: '太陽能板 11.80 m(公開 11.8 m),板面法線 Z' },
  'mro.glb': { axis: [0, 1, 0], target: 'earth', scale: 1, why: '高增益天線 3.0 m(公開 3 m),開口朝 +Y(由網格算出);太陽能板 13.18 m(公開 13.6 m)' },
  'near.glb': { axis: [0, 1, 0], target: 'sun', scale: 1, why: '本體 1.5 m、天線 1.5 m;太陽能板在 +Y 平面' },
  'spitzer.glb': { axis: [0, 0, -1], target: 'sun', scale: 1, why: '高 4.49 m(公開 4.45 m)' },
  'deepimpact.glb': { axis: [0, 1, 0], target: 'sun', scale: 1, why: '2.9×2.0×3.9 m(公開飛掠器 3.3×1.7×2.3 m,另含撞擊器)' },
  'perseverance.glb': { axis: [0, 1, 0], target: 'surface', scale: 1, why: '長 3.11 m(公開 3 m)' },
  'mer.glb': { axis: [0, 1, 0], target: 'surface', scale: 0.181, why: '三邊 12.71/8.69/7.31 單位 = 2.3/1.6/1.5 m(公開)' },
};
const MDL_NOT_SCENE = new Set(['stereo.glb', 'roman.glb', 'dscovr.glb']);
const SOLM = { inst: {}, loading: {}, env: null };
/* 自製模型的朝向寫在 data/models.json(單位就是公尺,主軸朝向 target) */
const solPose = (fn) => { if (!fn || MDL_NOT_SCENE.has(fn)) return null; if (MDL_POSE[fn]) return MDL_POSE[fn]; const m = MDL.list && MDL.list[fn]; return m && m.gen ? (MDL_POSE[fn] = { axis: m.axis, target: m.target, scale: 1 }) : null; };
const M_PER_UNIT = AU_KM * 1000 / SOL_UNIT;          // 1 場景單位 = 多少公尺(AU_KM、SOL_UNIT 在本檔前面定義)

async function solModelLoad(p, fn) {
  if (SOLM.loading[p.m.launch_tag]) return;
  SOLM.loading[p.m.launch_tag] = true;
  try {
    const { loader, RoomEnvironment } = await mdlLibs();
    if (!SOLM.env) { const pm = new THREE.PMREMGenerator(SOL.r); SOLM.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; }
    const g = await loader.loadAsync(modelUrl(fn));
    const pose = solPose(fn), root = new THREE.Group(), inner = g.scene;
    const box = new THREE.Box3().setFromObject(inner), c = box.getCenter(new THREE.Vector3());
    inner.position.sub(c);                                  // 以模型中心為原點
    inner.traverse((o) => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.envMap = SOLM.env; m.envMapIntensity = 0.78; m.needsUpdate = true; }); } });
    root.add(inner);
    root.scale.setScalar(pose.scale / M_PER_UNIT);
    root.userData = { radius: box.getSize(new THREE.Vector3()).length() / 2 * pose.scale / M_PER_UNIT, axis: new THREE.Vector3(...pose.axis).normalize(), pose };
    root.visible = false;
    SOL.scene.add(root);
    SOLM.inst[p.m.launch_tag] = root;
  } catch (e) { console.warn('模型載入失敗', fn, e); }
}
let _v = null;
function solModelsFrame() {
  if (!_v) _v = new THREE.Vector3();
  if (SOL.mode !== 'real') { for (const r of Object.values(SOLM.inst)) r.visible = false; return; }
  const cam = SOL.cam.position;
  for (const p of SOL.probes) {
    const fn = modelFor(p.m.launch_tag), gen = !fn && !p.land;   // 沒有真實模型的探測器(非著陸器)改用示意的通用模型
    if (!gen && !solPose(fn)) continue;
    const tag = p.m.launch_tag; let root = SOLM.inst[tag];
    const cinHit = !!(SOL.cinema && SOL.cinema.on && SOL.cinema.tag === tag);
    if (cinHit && !root) root = solEnsureModel(tag);
    if (!root && gen) { if (p.on && ((SOL.sel && SOL.sel.k === tag) || cinHit)) solGenericModel(tag); continue; }
    if (!root) {   // 鏡頭靠近(< 約 1500 公里)或被選取時才下載模型
      if (p.on && (cam.distanceTo(p.pos) < 2e-5 || (SOL.sel && SOL.sel.k === tag))) solModelLoad(p, fn);
      continue;
    }
    root.visible = p.on || cinHit;
    if (!root.visible) continue;
    root.position.copy(p.pos);
    const ud = root.userData, t = (cinHit && SOL.cinema.poseTarget) ? SOL.cinema.poseTarget : ud.pose.target;
    if (t === 'earth') _v.copy(SOL.bodies[2].pos).sub(p.pos);
    else if (t === 'sun') _v.copy(p.pos).negate();
    else if (t === 'north') _v.set(0, 1, 0);
    else { const cb = p.land && SOL.bodies.find((b) => b.def[2] === p.land.w); _v.copy(p.pos).sub(cb ? cb.pos : p.pos); }
    if (_v.lengthSq() > 0) root.quaternion.setFromUnitVectors(ud.axis, _v.normalize());
  }
}
/* 通用示意探測器:方形本體 + 兩片太陽能板 + 天線盤(約 100 個三角面)。沒有該任務的真實外形資料,尺寸與外形都不是實際值,畫面與卡片都會標示。 */
/* 繪製:鏡頭離目標很近(看得到探測器模型)時,整個場景放大 k = 1/距離 倍再畫。
 * 原因:log 深度緩衝用 log2(1 + w),w 只有 1e-10 量級時 1 + w 在 float32 等於 1,所有表面深度相同 → 遮擋亂掉(正面看到天線盤後面的零件)。
 * 放大後 w ≈ 1,深度精度恢復;modelView 矩陣在 JS 以雙精度相乘,所以相機相對座標仍然準確。畫完立刻還原,標籤投影等不受影響。 */
function solRender() {
  if (typeof FILM !== 'undefined' && FILM.on && !FILM.S.wait) { filmRender(); return; }
  const v = SOL.view, c = SOL.cam;
  if (FREE.on || !(v.dist < 1e-2)) { SOL.r.render(SOL.scene, c); return; }
  const T = v.target, L = (SOL.cinema && SOL.cinema.on && SOL.cinema.lookAt) ? SOL.cinema.lookAt : T;
  const k = 1 / Math.max(v.dist, 1e-12), px = c.position.x, py = c.position.y, pz = c.position.z, n0 = c.near, f0 = c.far;
  SOL.scene.position.set(-T.x * k, -T.y * k, -T.z * k); SOL.scene.scale.setScalar(k); SOL.scene.updateMatrixWorld(true);
  c.position.set((px - T.x) * k, (py - T.y) * k, (pz - T.z) * k); c.near = Math.max(1e-4, n0 * k); c.far = f0 * k; c.updateProjectionMatrix();
  c.lookAt((L.x - T.x) * k, (L.y - T.y) * k, (L.z - T.z) * k); c.updateMatrixWorld(true);
  SOL.r.render(SOL.scene, c);
  SOL.scene.position.set(0, 0, 0); SOL.scene.scale.setScalar(1); SOL.scene.updateMatrixWorld(true);
  c.position.set(px, py, pz); c.near = n0; c.far = f0; c.updateProjectionMatrix(); c.lookAt(L); c.updateMatrixWorld(true);
}
function solGenericKind(tag, m) {
  const tgts = (m && m.targets || []).map(x => String(x.body || '').toLowerCase());
  const name = String((m && m.name) || '');
  const yr = parseInt(String((m && m.launch) || tag || '').slice(0, 4), 10) || 2000;
  if (tag === '2006-001' || tag === '1973-019' || tag === '1990-090B' || tag === '1990-090' || tag === '1972-012' || tag === '1977-076' ||
      /new horizons|pioneer\s*1[01]|ulysses/i.test(name) ||
      tgts.some(b => /saturn|uranus|neptune|pluto|kuiper|interstellar/.test(b))) return 'rtg';
  if (tag === '1965-105' || tag === '1997-045' || tag === '1994-071' || tag === '1998-041' || yr <= 1970 ||
      /pioneer\s*[6789]|explorer|ace|wind|nozomi|suisei|sakigake|giotto/i.test(name)) return 'spin';
  return 'solar';
}
function solGenericTex(kind) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const cx = cv.getContext('2d');
  if (kind === 'mli') {
    cx.fillStyle = '#c89b22'; cx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      const x = (i * 53) % 128, y = (i * 97) % 128, w = 10 + (i % 18), h = 8 + ((i * 7) % 14);
      cx.fillStyle = i % 2 ? 'rgba(255,228,110,.26)' : 'rgba(110,72,8,.28)';
      cx.fillRect(x, y, w, h);
    }
  } else if (kind === 'carbon') {
    cx.fillStyle = '#181c22'; cx.fillRect(0, 0, 128, 128);
    cx.fillStyle = '#252b34';
    for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) if (((x + y) / 8) % 2 === 0) cx.fillRect(x, y, 4, 4);
  } else {
    cv.width = 256; cx.fillStyle = '#143266'; cx.fillRect(0, 0, 256, 128);
    cx.strokeStyle = '#5c8ad1'; cx.lineWidth = 2;
    for (let i = 0; i <= 8; i++) { cx.beginPath(); cx.moveTo(i * 32, 0); cx.lineTo(i * 32, 128); cx.stroke(); }
    for (let i = 0; i <= 4; i++) { cx.beginPath(); cx.moveTo(0, i * 32); cx.lineTo(256, i * 32); cx.stroke(); }
    cx.strokeStyle = 'rgba(180,215,255,.35)'; cx.lineWidth = 1;
    for (let i = 0; i < 16; i++) { cx.beginPath(); cx.moveTo(i * 16 + 8, 0); cx.lineTo(i * 16 + 8, 128); cx.stroke(); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function solGenericModel(tag) {   // 三型分類示意探測器（深空核能 / 自旋圓筒 / 雙翼太陽能）：外形為示意，非真實探測器尺度
  if (SOLM.inst[tag]) return;
  const ent = SOL.byTag && SOL.byTag.get(tag);
  const kind = solGenericKind(tag, ent && ent.m);
  const DS = THREE.DoubleSide, env = SOLM.env || null;
  const mat = (o) => new THREE.MeshStandardMaterial(Object.assign({ metalness: 0.5, roughness: 0.48, side: DS, envMap: env, envMapIntensity: 0.85 }, o));
  const mliTex = solGenericTex('mli'), carbTex = solGenericTex('carbon'), cellTex = solGenericTex('cell');
  const gold = mat({ color: 0xe8be46, map: mliTex, emissive: 0x382804, metalness: 0.72, roughness: 0.34 });
  const white = mat({ color: 0xeaebef, emissive: 0x202328, metalness: 0.08, roughness: 0.55 });
  const grey = mat({ color: 0xaab2bc, emissive: 0x1b1f26, metalness: 0.65, roughness: 0.42 });
  const dark = mat({ color: 0x2b303a, emissive: 0x111318, metalness: 0.55, roughness: 0.52 });
  const carbon = mat({ color: 0xffffff, map: carbTex, emissive: 0x0b0d10, metalness: 0.25, roughness: 0.65 });
  const strut = mat({ color: 0xd58632, emissive: 0x281404, metalness: 0.45, roughness: 0.48 });
  const cell = mat({ color: 0xffffff, map: cellTex, emissive: 0x0a1732, metalness: 0.35, roughness: 0.32 });
  const inner = new THREE.Group();
  const add = (g, m, x, y, z, rx, ry, rz) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    if (rx) o.rotation.x = rx; if (ry) o.rotation.y = ry; if (rz) o.rotation.z = rz;
    inner.add(o); return o;
  };
  const dish = (r, y0, f, hornY) => {
    const prof = []; for (let i = 0; i <= 16; i++) { const rr = (i / 16) * r; prof.push(new THREE.Vector2(rr, rr * rr / (4 * f))); }
    add(new THREE.LatheGeometry(prof, 40), white, 0, y0, 0);
    add(new THREE.CylinderGeometry(0.14, 0.24, 0.42, 12), grey, 0, y0 - 0.18, 0);
    for (let k = 0; k < 3; k++) {
      const an = k * Math.PI * 2 / 3 + 0.5;
      const o = add(new THREE.CylinderGeometry(0.038, 0.038, hornY - y0 + 0.15, 8), strut, Math.cos(an) * r * 0.32, (y0 + hornY) * 0.5, Math.sin(an) * r * 0.32);
      o.rotation.set(Math.sin(an) * 0.22, 0, -Math.cos(an) * 0.22);
    }
    add(new THREE.CylinderGeometry(0.09, 0.17, 0.28, 12), dark, 0, hornY, 0);
  };
  let rad = 5.4;
  if (kind === 'rtg') {
    add(new THREE.CylinderGeometry(1.18, 1.28, 1.05, 6), gold, 0, 0, 0);
    add(new THREE.CylinderGeometry(1.22, 1.22, 0.24, 6), white, 0, 0.58, 0);
    dish(1.75, 0.86, 1.15, 2.72);
    // RTG 核能電池（無太陽能板）：黑化鋁散熱鰭片圓筒
    const rtg = new THREE.Group();
    const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.65, 12), dark);
    rtg.add(rBody);
    for (let k = 0; k < 4; k++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.48, 0.045), dark);
      fin.rotation.y = k * Math.PI / 4; rtg.add(fin);
    }
    rtg.position.set(1.82, -0.35, 0); rtg.rotation.z = -1.08; inner.add(rtg);
    add(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 8), grey, 1.15, -0.1, 0, 0, 0, 1.15);
    // 科學儀器（如長焦相機遮光罩 + 反向磁力計長臂）
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.85, 12), dark, -0.85, 0.25, 0.72, 0.9, 0, 0.6);
    add(new THREE.CylinderGeometry(0.035, 0.045, 2.4, 8), grey, -2.05, -0.25, 0, 0, 0, 1.45);
    add(new THREE.BoxGeometry(0.22, 0.22, 0.22), gold, -3.15, -0.38, 0);
    rad = 4.2;
  } else if (kind === 'spin') {
    add(new THREE.CylinderGeometry(1.08, 1.08, 1.42, 24), cell, 0, 0, 0);
    add(new THREE.CylinderGeometry(1.12, 1.12, 0.14, 24), gold, 0, 0.74, 0);
    add(new THREE.CylinderGeometry(1.12, 1.12, 0.14, 24), gold, 0, -0.74, 0);
    add(new THREE.CylinderGeometry(0.26, 0.34, 0.52, 14), white, 0, 1.02, 0);
    add(new THREE.CylinderGeometry(0.07, 0.11, 1.45, 10), grey, 0, 1.85, 0);
    add(new THREE.TorusGeometry(0.26, 0.035, 8, 20), strut, 0, 1.55, 0, Math.PI / 2, 0, 0);
    for (let k = 0; k < 4; k++) {
      const an = k * Math.PI / 2 + 0.35;
      const w = add(new THREE.CylinderGeometry(0.025, 0.025, 2.35, 6), grey, Math.cos(an) * 2.1, -0.1, Math.sin(an) * 2.1);
      w.rotation.set(Math.sin(an) * Math.PI / 2, 0, -Math.cos(an) * Math.PI / 2);
      add(new THREE.SphereGeometry(0.11, 10, 10), gold, Math.cos(an) * 3.25, -0.1, Math.sin(an) * 3.25);
    }
    rad = 3.8;
  } else {
    add(new THREE.CylinderGeometry(0.95, 1.05, 1.55, 8), gold, 0, 0, 0);
    add(new THREE.CylinderGeometry(1.06, 1.06, 0.32, 8), white, 0, -0.68, 0);
    add(new THREE.BoxGeometry(0.55, 0.52, 0.42), dark, 0, 0.1, 0.96);
    add(new THREE.CylinderGeometry(0.14, 0.28, 0.36, 14), dark, 0, -1.04, 0); // 推進噴嘴
    dish(1.48, 0.95, 0.98, 2.48);
    // 雙翼太陽能板（正面光伏格柵 + 背面碳纖維結構框）
    for (const sx of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.055, 0.055, 1.35, 8), grey, sx * 1.48, 0, 0, 0, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(3.85, 0.04, 1.95), cell, sx * 3.95, 0.03, 0);
      add(new THREE.BoxGeometry(3.85, 0.04, 1.95), carbon, sx * 3.95, -0.03, 0);
      add(new THREE.BoxGeometry(3.95, 0.08, 0.09), grey, sx * 3.95, 0, 1.0);
      add(new THREE.BoxGeometry(3.95, 0.08, 0.09), grey, sx * 3.95, 0, -1.0);
    }
    rad = 6.2;
  }
  const root = new THREE.Group(); root.add(inner); root.scale.setScalar(1 / M_PER_UNIT);
  root.userData = { radius: rad / M_PER_UNIT, axis: new THREE.Vector3(0, 1, 0), pose: { target: 'earth', axis: [0, 1, 0], scale: 1 }, generic: true, genKind: kind };
  root.visible = false; SOL.scene.add(root); SOLM.inst[tag] = root;
  if (!SOLM.env && typeof mdlLibs === 'function') mdlLibs().then(({ RoomEnvironment }) => {
    if (!SOLM.env) SOLM.env = new THREE.PMREMGenerator(SOL.r).fromScene(new RoomEnvironment(), 0.04).texture;
    root.traverse((o) => { if (o.isMesh && o.material && !o.material.envMap) { o.material.envMap = SOLM.env; o.material.needsUpdate = true; } });
  }).catch(() => {});
}
const solModelRadius = (tag) => { const r = SOLM.inst[tag]; return r ? r.userData.radius : 0; };

/* ---------- 自由移動(🕹):WASD 移動、拖曳轉向、滾輪前進後退,不再鎖定繞著某個天體轉 ----------
 * 鏡頭位置記成「相對錨點」:沒有選取時錨點是太陽;選取了天體或探測器時錨點就是它,
 * 這樣靠近一顆以每秒十幾公里移動的探測器時,鏡頭會跟著它一起飛,不會一眨眼就被甩開。
 * 移動速度 = 離最近物體的距離 × 1.2 / 秒(Shift 再 ×5):在太陽系外圍一秒飛幾 AU,
 * 到了探測器旁邊一秒只移動幾公尺,所以同一套按鍵可以從行星尺度一路飛到模型旁邊。 */
const FREE = { on: false, yaw: 0, pitch: 0, rel: null, keys: new Set(), fly: null };
function solPosOf(f) {   // 某個跟隨目標現在的位置(複本;找不到就是原點)
  let p = null;
  if (f) p = f.t === 'custom' ? f.custom : f.t === 'p' ? (SOL.probes.find((x) => x.m.launch_tag === f.k) || {}).pos : f.t === 'c' ? (typeof cometPos === 'function' ? cometPos(f.k) : null) : f.k === 'Sun' ? null : f.k === 'Moon' ? SOL.moon.pos : (SOL.bodies.find((x) => x.def[2] === f.k) || {}).pos || (typeof fxMoonPos === 'function' ? fxMoonPos(f.k) : null);
  return p ? p.clone() : new THREE.Vector3();
}
function solFollowPos() {
  const f = SOL.view.follow; let p = null;
  if (f) p = f.t === 'custom' ? f.custom : f.t === 'p' ? (SOL.probes.find((x) => x.m.launch_tag === f.k) || {}).pos : f.t === 'c' ? (typeof cometPos === 'function' ? cometPos(f.k) : null) : f.k === 'Sun' ? null : f.k === 'Moon' ? SOL.moon.pos : (SOL.bodies.find((x) => x.def[2] === f.k) || {}).pos || (typeof fxMoonPos === 'function' ? fxMoonPos(f.k) : null);
  return p ? p.clone() : new THREE.Vector3();
}
function solNearest(c) {          // 鏡頭到最近物體「表面」的距離(場景單位)
  let d = Math.max(1e-14, c.length() - solBodyR(SOL_SUN));
  for (const b of SOL.bodies) d = Math.min(d, Math.max(1e-14, c.distanceTo(b.pos) - solBodyR(b.def)));
  if (SOL.mode === 'real') d = Math.min(d, Math.max(1e-14, c.distanceTo(SOL.moon.pos) - solBodyR(SOL_MOON)));
  for (const p of SOL.probes) if (p.on) d = Math.min(d, Math.max(1e-14, c.distanceTo(p.pos) - solModelRadius(p.m.launch_tag)));
  if (typeof fxNearest === 'function') d = Math.min(d, fxNearest(c));
  return d;
}
const solFwd = () => new THREE.Vector3(Math.cos(FREE.pitch) * Math.cos(FREE.yaw), Math.sin(FREE.pitch), Math.cos(FREE.pitch) * Math.sin(FREE.yaw));
function solFreeSetDir(d) { d = d.clone().normalize(); FREE.yaw = Math.atan2(d.z, d.x); FREE.pitch = Math.asin(Math.max(-1, Math.min(1, d.y))); }
function solFreeToggle(on) {
  if (on === FREE.on) return;
  const v = SOL.view, anchor = solFollowPos();
  if (on) {
    FREE.rel = SOL.cam.position.clone().sub(anchor);
    solFreeSetDir(v.target.clone().sub(SOL.cam.position));
    FREE.fly = null; FREE.on = true;
  } else {                                   // 回到環繞:從目前位置接手,不跳
    const r = FREE.rel, d = r.length() || v.dist;
    v.target.copy(anchor); v.dist = d; v.el = Math.asin(Math.max(-1, Math.min(1, r.y / d))); v.az = Math.atan2(r.z, r.x);
    FREE.on = false; FREE.keys.clear();
  }
  solUi();
}
/* 模型半徑(場景單位);模型還沒載入時用 models.json 的尺寸估 */
function solModelR(tag) {
  const fn = modelFor(tag), pose = solPose(fn), meta = pose && MDL.list && MDL.list[fn];
  return solModelRadius(tag) || (meta ? Math.hypot(...meta.size) / 2 * pose.scale / M_PER_UNIT : 0);
}
/* 自由模式下選取東西:鏡頭不跳,先換錨點,再花 1.5 秒飛到它前面、面向它 */
function solFreeReanchor(s) {
  const cam = SOL.cam.position.clone(), anchor = solFollowPos();
  FREE.rel = cam.clone().sub(anchor);
  if (!s) { FREE.fly = null; return; }
  let d;
  if (s.t === 'p') {                       // 有 3D 模型就飛到模型旁邊(模型還沒載入時用 models.json 的尺寸估半徑)
    d = solModelR(s.k) * 3 || 3e-7;
  }
  else if (s.t === 'c') d = 1.5;
  else { const k = s.t === 'b' ? s.k : null, b = solDef(k || (SOL.view.follow && SOL.view.follow.k)); d = b ? solBodyR(b) * 4 : FREE.rel.length(); }
  const dir = FREE.rel.clone().negate().normalize();
  if (!isFinite(dir.x)) return;
  const y1 = Math.atan2(dir.z, dir.x), p1 = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  let dy = y1 - FREE.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  FREE.fly = { t: 0, from: FREE.rel.clone(), to: dir.clone().multiplyScalar(-d), y0: FREE.yaw, dy, p0: FREE.pitch, p1 };
}
function solFreeFrame(dt, anchor) {
  const cam = SOL.cam, near = solNearest(cam.position);
  if (FREE.fly) {
    const F = FREE.fly; F.t = Math.min(1, F.t + dt / 1.5);
    const e = F.t < 0.5 ? 4 * F.t ** 3 : 1 - (-2 * F.t + 2) ** 3 / 2;   // ease in-out
    // 距離用對數內插(從幾 AU 飛到幾公尺時,前段快、後段慢,看起來才自然)
    const l0 = Math.log(F.from.length() || 1e-12), l1 = Math.log(F.to.length() || 1e-12);
    const dir = F.from.clone().normalize().lerp(F.to.clone().normalize(), e).normalize();
    FREE.rel = dir.multiplyScalar(Math.exp(l0 + (l1 - l0) * e));
    FREE.yaw = F.y0 + F.dy * e; FREE.pitch = F.p0 + (F.p1 - F.p0) * e;
    if (F.t >= 1) FREE.fly = null;
  } else if (FREE.keys.size) {
    const k = FREE.keys, sp = near * 1.2 * (k.has('shift') ? 5 : 1) * dt;
    const f = solFwd(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3(0, 1, 0);
    const m = new THREE.Vector3()
      .addScaledVector(f, (k.has('w') ? 1 : 0) - (k.has('s') ? 1 : 0))
      .addScaledVector(r, (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0))
      .addScaledVector(u, (k.has('e') ? 1 : 0) - (k.has('q') ? 1 : 0));
    if (m.lengthSq()) FREE.rel.addScaledVector(m.normalize(), sp);
  }
  cam.position.copy(anchor).add(FREE.rel);
  cam.near = Math.max(1e-16, solNearest(cam.position) * 0.01); cam.far = 1e5; cam.updateProjectionMatrix();
  cam.lookAt(cam.position.clone().add(solFwd()));
}
function solFreeWheel(deltaY, boost) {
  const near = solNearest(SOL.cam.position);
  FREE.fly = null;
  FREE.rel.addScaledVector(solFwd(), -Math.sign(deltaY) * near * 0.22 * boost);
}
(function solFreeKeys() {
  const typing = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');
  const keyOf = (e) => (e.key === 'Shift' ? 'shift' : (e.key || '').toLowerCase());
  document.addEventListener('keydown', (e) => {
    if (!SOL.open || typing(e) || (typeof BV !== 'undefined' && BV.open)) return;
    const k = keyOf(e);
    if (k === 'f' && !e.ctrlKey && !e.metaKey) { solFreeToggle(!FREE.on); return; }
    if (!FREE.on || !['w', 'a', 's', 'd', 'q', 'e', 'shift'].includes(k)) return;
    FREE.keys.add(k); FREE.fly = null; e.preventDefault();
  });
  document.addEventListener('keyup', (e) => FREE.keys.delete(keyOf(e)));
  addEventListener('blur', () => FREE.keys.clear());
})();
