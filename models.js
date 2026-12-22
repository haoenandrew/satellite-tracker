/* 探測器 3D 模型(S7):NASA 3D Resources 的 glTF(assets/models/,清單與檢查結果在 data/models.json)。
 * 太陽系模式、月球/火星近距離模式的資訊面板有「🛰 查看 3D 模型」→ 開啟模型檢視器(可拖曳旋轉、滾輪縮放)。
 * 近距離模式另外把 LRO、MRO 與火星著陸器的模型直接放在場景裡(Cesium 內建 glTF/Draco 支援)。
 * 為什麼太陽系畫面不直接放模型:太陽系尺度下 1 公尺只有 1e-11 個場景單位,浮點精度不夠,模型會抖動;
 * 所以用獨立的檢視器呈現。
 */
'use strict';

const MDL = { list: null, byTag: {}, p: null, viewer: null };
// 模型原始檔單位已核對為公尺的(最長邊與官方公布尺寸相符,誤差 < 20%);其他模型的原檔沒有可靠單位,不顯示尺寸
const MDL_REAL = {
  'jwst.glb': ['遮陽罩長 21.2 公尺', 'sunshield 21.2 m long'], 'dawn.glb': ['太陽能板展開 19.7 公尺', '19.7 m solar-array span'],
  'deepspace1.glb': ['太陽能板展開 11.8 公尺', '11.8 m solar-array span'], 'rosetta.glb': ['太陽能板展開 32 公尺', '32 m solar-array span'],
  'spitzer.glb': ['高 4.45 公尺', '4.45 m tall'], 'perseverance.glb': ['長 3 公尺', '3 m long'],
  'mro.glb': ['太陽能板展開 13.6 公尺', '13.6 m solar-array span'], 'juno.glb': ['太陽能板展開約 20 公尺', '~20 m solar-array span'],
  'mer.glb': ['寬 2.3、長 1.6、高 1.5 公尺(依此校正比例)', '2.3 m wide, 1.6 m long, 1.5 m high (scale corrected)'],
};
// 原始檔不是公尺、但能用公開尺寸校正的:縮放倍率(MER:模型三邊 12.71/8.69/7.31 對上 2.3/1.6/1.5 公尺 → ×0.181,三邊誤差 < 12%)
const MDL_SCALE = { 'mer.glb': 0.181 };
const modelScale = (fn) => MDL_SCALE[fn] || 1;
const modelVerified = (fn) => !!MDL_REAL[fn] || !!((MDL.list || {})[fn] || {}).gen;
const MDL_BASE = 'https://cdn.jsdelivr.net/npm/three@0.158.0/examples/jsm/';

function mdlLoadList() {
  return (MDL.p = MDL.p || fetch('data/models.json?m=6').then((r) => r.json()).then((j) => {
    MDL.list = j.models || {};
    // 自製模型(m.gen)優先於比例核對不了的 NASA 檔
    for (const [fn, m] of Object.entries(MDL.list).sort((a, b) => !!a[1].gen - !!b[1].gen)) for (const t of m.tags || []) MDL.byTag[t] = fn;
    return MDL.list;
  }).catch(() => ({})));
}
mdlLoadList();
const modelFor = (tag) => MDL.byTag[tag] || null;
const modelSiteFor = (tag) => { const fn = modelFor(tag); return (fn && (MDL.list[fn] || {}).site) || fn; };   // 著陸點用的模型(天問一號 → 祝融號)
const modelUrl = (fn) => 'assets/models/' + fn;
/* 自製模型(scripts/models/ 依公開照片、官方渲染圖與公開尺寸拼出,assets/models/gen/):卡片與檢視器的說明文字 */
const MDL_DIM = { open: ['展開寬', 'unfolded width'], bus: ['本體', 'body'], span: ['太陽能板翼展', 'solar array span'], hga: ['主天線直徑', 'main dish'], height: ['高', 'height'], length: ['長', 'length'], size: ['尺寸', 'size'], dia: ['直徑', 'diameter'], boom: ['長臂', 'boom'], shield: ['遮陽罩', 'sunshield'], mirror: ['主鏡', 'mirror'], rover: ['探測車', 'rover'], deck: ['甲板', 'deck'], depth: ['縱深', 'depth'], car: ['跑車', 'car'], stage: ['火箭二節', 'rocket stage'], antenna: ['雷達天線', 'radar antenna'], dish: ['天線直徑', 'dish'], module: ['艙段', 'module'] };
function modelGenText(meta) {
  const zh = lang === 'zh', i = zh ? 0 : 1, d = Object.entries(meta.dims || {}).map(([k, v]) => `${(MDL_DIM[k] || [k, k])[i]} ${v} m`).join(zh ? '、' : ', ');
  return (zh ? '3D 模型由本站依公開照片與公開尺寸製作,細節為近似,不是官方檔案。' : 'This 3D model was built by us from public photos and published dimensions. Details are approximate; it is not an official file.')
    + (d ? (zh ? `參考尺寸:${d}。` : ` Reference dimensions: ${d}.`) : (zh ? '查不到完整的公開尺寸,大小是依照片比例估計。' : ' Full dimensions are not published; size is estimated from photos.'))
    + (meta.omit ? (zh ? `未包含或注意:${meta.omit[0]}。` : ` Not included / note: ${meta.omit[1]}.`) : '');
}

async function mdlLibs() {
  if (MDL.libs) return MDL.libs;
  if (!window.THREE) window.THREE = await import('three');
  const [{ GLTFLoader }, { DRACOLoader }, { OrbitControls }, { RoomEnvironment }] = await Promise.all([
    import(MDL_BASE + 'loaders/GLTFLoader.js'), import(MDL_BASE + 'loaders/DRACOLoader.js'),
    import(MDL_BASE + 'controls/OrbitControls.js'), import(MDL_BASE + 'environments/RoomEnvironment.js'),
  ]);
  const draco = new DRACOLoader().setDecoderPath(MDL_BASE + 'libs/draco/gltf/');
  MDL.libs = { loader: new GLTFLoader().setDRACOLoader(draco), OrbitControls, RoomEnvironment };
  return MDL.libs;
}

async function openModelViewer(tag, title) {
  await mdlLoadList();
  const fn = modelFor(tag); if (!fn) return;
  closeModelViewer();
  const zh = lang === 'zh', T = (a, b) => (zh ? a : b), meta = MDL.list[fn] || {};
  const el = document.createElement('div'); el.id = 'mv';
  el.innerHTML = `<div class="mv-box"><div class="mv-head"><b>${ic('sat', 'tiny')} ${esc(title)}</b><a id="mvX" role="button" tabindex="0" aria-label="${esc(T('關閉', 'Close'))}">${ic('close')}</a></div>
    <div class="mv-stage"><canvas id="mvCv"></canvas><div class="mv-load" id="mvLoad">${T('載入模型中…', 'Loading model…')}</div></div>
    <div class="mv-foot"><span>${meta.gen ? esc(modelGenText(meta)) + ' · ' : MDL_REAL[fn] ? esc(T(MDL_REAL[fn][0], MDL_REAL[fn][1])) + ' · ' : T('原始檔未標示單位,尺寸未核對 · ', 'Source file has no reliable units; size not verified · ')}${T('拖曳旋轉、滾輪縮放', 'Drag to rotate, scroll to zoom')}</span>
      <a href="${esc(meta.source || 'https://github.com/nasa/NASA-3D-Resources')}" target="_blank" rel="noopener">${meta.gen ? T('參考資料 ↗', 'Reference ↗') : T('模型:NASA 3D Resources(無著作權)↗', 'Model: NASA 3D Resources (no copyright) ↗')}</a></div></div>`;
  document.body.appendChild(el);
  el.onclick = (e) => { if (e.target === el) closeModelViewer(); };
  el.querySelector('#mvX').onclick = closeModelViewer;
  try {
    const { loader, OrbitControls, RoomEnvironment } = await mdlLibs();
    if (!document.body.contains(el)) return;
    const cv = el.querySelector('#mvCv'), stage = el.querySelector('.mv-stage');
    const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const sc = new THREE.Scene(), pm = new THREE.PMREMGenerator(R);
    sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    sc.add(new THREE.AmbientLight(0xffffff, 0.35));
    const sun = new THREE.DirectionalLight(0xfff4e0, 2.6); sun.position.set(4, 3, 5); sc.add(sun);
    const g = await loader.loadAsync(modelUrl(fn));
    if (!document.body.contains(el)) { R.dispose(); return; }
    sc.add(g.scene);
    const box = new THREE.Box3().setFromObject(g.scene), ctr = box.getCenter(new THREE.Vector3()), rad = box.getSize(new THREE.Vector3()).length() / 2;
    g.scene.position.sub(ctr);                                  // 模型置中
    const cam = new THREE.PerspectiveCamera(35, 1, rad / 200, rad * 200);
    cam.position.set(rad * 1.6, rad * 0.9, rad * 2.0);
    const ctl = new OrbitControls(cam, cv); ctl.enableDamping = true; ctl.autoRotate = !(typeof UX !== 'undefined' && UX.reduced); ctl.autoRotateSpeed = 0.8; ctl.minDistance = rad * 0.4; ctl.maxDistance = rad * 8;
    ctl.addEventListener('start', () => (ctl.autoRotate = false));
    const size = () => { const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    size(); el.querySelector('#mvLoad').remove();
    MDL.viewer = { el, R, ctl, raf: 0, size };
    addEventListener('resize', size);
    const loop = () => { if (!MDL.viewer || MDL.viewer.el !== el) return; MDL.viewer.raf = requestAnimationFrame(loop); ctl.update(); R.render(sc, cam); };
    loop();
  } catch (e) {
    console.warn('模型載入失敗', e);
    const l = el.querySelector('#mvLoad'); if (l) l.textContent = T('模型載入失敗(網路?)', 'Model failed to load (network?)');
  }
}
function closeModelViewer() {
  const v = MDL.viewer; MDL.viewer = null;
  if (v) { cancelAnimationFrame(v.raf); removeEventListener('resize', v.size); v.ctl.dispose(); v.R.dispose(); }
  const el = document.getElementById('mv'); if (el) el.remove();
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.getElementById('mv')) { e.stopImmediatePropagation(); closeModelViewer(); } }, true);
const modelButton = (tag) => (modelFor(tag) ? `<button class="sol-cta" data-model="${esc(tag)}">${ic('sat')} ${lang === 'zh' ? '查看 3D 模型' : 'View 3D model'}</button>` : '');
function bindModelButtons(root, title) {
  root.querySelectorAll('[data-model]').forEach((b) => (b.onclick = () => openModelViewer(b.dataset.model, title)));
}
