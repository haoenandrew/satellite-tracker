/* 地球模式:重要衛星的真實 3D 模型(NASA 3D Resources,assets/models/earth/,清單在 data/earth_models.json)。
 * 模型就放在衛星的即時位置、真實大小,滾輪拉近(約幾公里內)就看得到,不用按鈕。
 *
 * 比例:scale = 原始檔單位 → 公尺,依公開尺寸校正(依據寫在每一行)。比例核對不了的模型不放(見 README)。
 * 朝向:glTF 本地座標裡的兩根軸對準目標:
 *   lvlh   = a 軸朝地心(對地觀測衛星的儀器面)、b 軸朝飛行方向
 *   zenith = a 軸朝天頂(太空望遠鏡的鏡筒;真實指向依觀測目標而變)、b 軸朝飛行方向
 *   sun    = a 軸朝太陽(自旋軸對太陽的衛星)
 *   ecl    = a 軸垂直黃道面(自旋軸)
 * Cesium 載入 glTF 時會做軸修正(實測 (x,y,z) → (z,x,y)),這裡先把該轉換算進去。
 */
'use strict';
const EM = { list: null, ents: new Map(), tmp: null };
const EM_POSE = {
  // 檔名: [模式, a 軸, b 軸, 比例, 依據]
  'iss.glb': ['lvlh', [-1, 0, 0], [0, 1, 0], 2.3, '桁架 42.8 單位 = 98 m(公開 94.5 m)、含太陽能板 45.5 單位 = 105 m(公開 109 m);桁架垂直於飛行方向,艙段沿飛行方向'],
  'hubble.glb': ['zenith', [0, 1, 0], [1, 0, 0], 0.0251, '長 525 單位 = 13.2 m(公開 13.2 m)、太陽能板 501 單位 = 12.6 m;鏡筒開口朝 +Y'],
  'aqua.glb': ['lvlh', [0, -1, 0], [1, 0, 0], 0.0385, '三邊 434/230/124 單位 = 16.7/8.8/4.8 m(公開 16.7/8.04/4.81 m)'],
  'aura.glb': ['lvlh', [0, -1, 0], [1, 0, 0], 0.342, '三邊 50.8/19.0/9.0 單位 = 17.4/6.5/3.1 m(公開 17.37/6.91/4.70 m)'],
  'calipso.glb': ['lvlh', [0, 1, 0], [0, 0, 1], 0.0318, '本體 57.9/45.6 單位 = 1.84/1.45 m(公開 1.84/1.49 m);光達望遠鏡朝 +Y'],
  'cloudsat.glb': ['lvlh', [0, 1, 0], [1, 0, 0], 0.0299, '本體 76.6/62.3 單位 = 2.29/1.86 m(公開 2.29/2.03 m);雷達天線朝 +Y'],
  'icesat2.glb': ['lvlh', [0, 1, 0], [1, 0, 0], 1, '本體 3.74/2.38 m(公開 3.8/2.5 m,原檔即公尺)'],
  'sentinel6.glb': ['lvlh', [0, -1, 0], [1, 0, 0], 1, '5.13/4.37/2.32 m(公開 5.13/4.17/2.34 m);屋頂型太陽能板朝天、高度計天線朝 −Y'],
  'chandra.glb': ['zenith', [-1, 0, 0], [0, 1, 0], 1, '19.5/13.8 m(公開展開 19.5×13.8 m);望遠鏡開口朝 −X'],
  'swift.glb': ['zenith', [0, 1, 0], [0, 0, 1], 0.14, '39.9/29.4 單位 = 5.6/4.1 m(公開 5.6×5.4 m);BAT 編碼遮罩朝 +Y'],
  'tess.glb': ['zenith', [0, 1, 0], [0, 0, 1], 0.5, '7.39/3.31/3.09 單位 = 3.7/1.7/1.5 m(公開 3.7/1.5/1.2 m);相機遮光罩朝 +Y'],
  'ibex.glb': ['sun', [0, 1, 0], [1, 0, 0], 0.62, '直徑 1.53 單位 = 0.95 m、高 0.98 單位 = 0.61 m(公開 0.95/0.58 m);自旋軸 Y 對太陽'],
  'mms.glb': ['ecl', [0, 0, 1], [1, 0, 0], 0.41, '直徑 8.53 單位 = 3.5 m(公開 3.5 m);自旋軸 Z 垂直黃道面(不含 60 m 線天線)'],
  'cygnss.glb': ['lvlh', [0, 0, 1], [0, 1, 0], 1, '1.59/0.51/0.24 m(公開 1.635/0.521/0.229 m);天底天線朝 +Z'],
};
function emLoad() {
  return (EM.p = EM.p || fetch('data/earth_models.json?m=5').then((r) => r.json()).then((j) => {
    EM.byId = {}; EM.size = {}; EM.rules = []; EM.meta = j.models || {};
    for (const [fn, m] of Object.entries(EM.meta)) if (m.gen) { EM_POSE[fn] = [...m.pose, 1, '']; if (m.match) EM.rules.push([new RegExp(m.match), fn]); }   // 自製模型:朝向寫在資料檔、單位是公尺
    for (const [fn, m] of Object.entries(j.models || {})) EM.size[fn] = Math.max(...m.size) * (EM_POSE[fn] ? EM_POSE[fn][3] : 1);
    for (const [fn, m] of Object.entries(j.models || {})) if (EM_POSE[fn]) for (const id of m.norad || []) EM.byId[id] = fn;
    return EM.byId;
  }).catch(() => ({})));
}
/* 編號優先,其次依名稱規則(GPS、星鏈、火箭殘骸這類一整批的);結果記在衛星物件上 */
function emModelFor(s) {
  if (!EM.byId || !s) return null;
  if (s._em === undefined) s._em = EM.byId[s.id] || (EM.rules.find(([re]) => re.test(s.name || '')) || [])[1] || null;
  return s._em;
}
/* 衛星卡片上的模型來源說明 */
function emNoteHtml(s) {
  const fn = emModelFor(s), m = fn && EM.meta[fn];
  const txt = m && m.gen ? modelGenText(m) : m ? tx('3D 模型來自 NASA 3D Resources(依公開尺寸縮放)。', 'The 3D model comes from NASA 3D Resources (scaled from published dimensions).')
    : tx('這顆還沒有專屬模型,畫面上的 3D 外形只是示意圖示。', 'No dedicated model yet; the 3D shape on screen is only a generic icon.');
  return `<div class="srcnote">${ic('info', 'tiny')} ${esc(txt)}</div>`;
}
const emUrl = (fn) => (fn.startsWith('gen/') ? 'assets/models/' : 'assets/models/earth/') + fn;
const emRx = (v) => [v[2], v[0], v[1]];   // Cesium 載入 glTF 的軸修正(Y 朝上→Z 朝上,再把前方 Z→X),實測 axisCorrectionMatrix:(x,y,z) → (z,x,y)
function emOrient(s, pos, vel, date, out) {
  const [mode, a, b] = EM_POSE[emModelFor(s)];
  return emOrientAxes(pos, vel, date, a, b, mode, out);
}
function emOrientAxes(pos, vel, date, a, b, mode, out) {
  const n = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const P = [pos.x, pos.y, pos.z], V = [vel.x, vel.y, vel.z];
  let T1, T2;
  if (mode === 'lvlh' || mode === 'zenith') { T1 = n(mode === 'lvlh' ? P.map((x) => -x) : P); T2 = V; }
  else {
    const gmst = satellite.gstime(date), c = Math.cos(gmst), sn = Math.sin(gmst);
    const toFixed = (e) => [c * e[0] + sn * e[1], -sn * e[0] + c * e[1], e[2]];   // 慣性座標 → 地固座標
    if (mode === 'sun') { T1 = n(toFixed(sunVector(date).v)); }
    else { const eps = 23.4393 * Math.PI / 180; T1 = n(toFixed([0, -Math.sin(eps), Math.cos(eps)])); }
    T2 = V;
  }
  const k = dot(T2, T1); T2 = n([T2[0] - k * T1[0], T2[1] - k * T1[1], T2[2] - k * T1[2]]);
  const T3 = cr(T1, T2), L1 = n(emRx(a)), L2 = n(emRx(b)), L3 = cr(L1, L2);
  // M = [T1 T2 T3] · [L1 L2 L3]ᵀ(把本地軸轉到目標軸)
  const e = (r, col) => T1[r] * L1[col] + T2[r] * L2[col] + T3[r] * L3[col];
  const m = new C.Matrix3(e(0, 0), e(0, 1), e(0, 2), e(1, 0), e(1, 1), e(1, 2), e(2, 0), e(2, 1), e(2, 2));   // 參數為列優先
  return C.Quaternion.fromRotationMatrix(m, out);
}
/* 模型檔只在用得到時下載:被選取,或鏡頭在「看得見距離」的 4 倍以內。以前是一打開網站就全部下載(約 3.8 MB) */
function emNear(s) {
  if (typeof selected !== 'undefined' && selected === s) return true;
  if (!s.ok) return false; const r = Math.max(5000, ((EM.size || {})[emModelFor(s)] || 10) * 3000) * (EM.ents.has(s.id) ? 6 : 4);
  return C.Cartesian3.distanceSquared(viewer.camera.positionWC, s.cart) < r * r;
}
/* 補光:太空裡沒有環境光,背對太陽的那面會全黑、什麼都看不到,所以加一點從鏡頭方向來的弱光 */
function emFill() {
  return (EM.fill = EM.fill || new C.CustomShader({ fragmentShaderText: `void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
    float f = abs(dot(normalize(material.normalEC), normalize(-fsInput.attributes.positionEC)));
    material.emissive += (material.diffuse + material.specular * 0.7) * (0.12 + 0.42 * f);
  }` }));
}
/* 依目前載入的衛星建立 / 移除模型實體 */
function emSync() {
  if (!EM.byId || typeof viewer === 'undefined') return;
  const want = new Set();
  const on = !$('#optModel') || $('#optModel').checked;
  if (on) for (const s of active) if ((s === selected || EM.byId[s.id] || active.length < 1500) && emModelFor(s) && emNear(s)) want.add(s.id);
  for (const [id, e] of EM.ents) if (!want.has(id) || (e.gen && e.sel !== (selected === e.s))) { viewer.entities.remove(e.ent); EM.ents.delete(id); }
  for (const id of want) {
    if (EM.ents.has(id)) continue;
    const s = satMap.get(id), fn = emModelFor(s), pose = EM_POSE[fn], gen = fn.startsWith('gen/'), big = gen && s === selected;
    const st = { s, gen, sel: s === selected, pos: new C.Cartesian3(), q: new C.Quaternion(), t: -1, range: Math.max(5000, (EM.size[fn] || 10) * 3000) };
    const calc = (time) => {
      const ms = C.JulianDate.toDate(time).getTime();
      if (ms === st.t) return;
      // 效能:鏡頭離很遠(模型本來就不會畫)時,位置每 2 秒才重算一次
      if (st.t > 0 && Math.abs(ms - st.t) < 2000 && !st.sel && C.Cartesian3.distance(viewer.camera.positionWC, st.pos) > st.range * 1.5) return;
      st.t = ms;
      const d = new Date(ms), pv = satellite.propagate(s.rec, d);
      if (!pv.position || !pv.velocity) return;
      const g = satellite.gstime(d);
      eciToCart(pv.position, g, st.pos);
      const v = eciToCart(pv.velocity, g, new C.Cartesian3());
      emOrient(s, st.pos, v, d, st.q);
    };
    st.ent = viewer.entities.add({
      position: new C.CallbackProperty((t) => { calc(t); return st.pos; }, false),
      orientation: new C.CallbackProperty((t) => { calc(t); return st.q; }, false),
      model: { uri: emUrl(fn), scale: pose[3], runAnimations: false, customShader: emFill(),
        ...(big ? { minimumPixelSize: 72, maximumScale: 2e5 } : {}),      // 選取時,遠看也至少畫 72 像素(放大示意);拉近就是真實大小
        // 真實大小:只有拉近到「模型大小 × 3000」以內才畫(例如 ISS 約 300 公里內,小衛星約 5 公里內)
        distanceDisplayCondition: big ? undefined : new C.DistanceDisplayCondition(0, Math.max(5000, (EM.size[fn] || 10) * 3000)) },
    });
    st.ent.emSat = s;
    EM.ents.set(id, st);
  }
}
async function emInit() {
  await emLoad();
  emSync();
  setInterval(emSync, 1000);
  setInterval(issHdTick, 1000);
  viewer.scene.preUpdate.addEventListener(issHdPose);              // 圖層開關後幾秒內補上 / 移除
  const om = $('#optModel'); if (om) om.addEventListener('change', emSync);
}

/* ISS 高細節版(NASA IGOAL 模型,有完整貼圖;原檔 96 MB,貼圖改成 1024 px WebP 後 37.5 MB)。
 * 只有鏡頭靠近 ISS(30 公里內)才下載,載好後取代灰色的簡化版;離開 200 公里外就卸載。
 * 軸:桁架 = Z、艙段 = X(俄羅斯段在 +X,所以飛行方向 = −X)、Prichal 節點朝 −Y(天底)。
 * 比例:Z 向 10.09 單位 = 109 m(公開:含太陽能板全長 109 m)→ ×10.8。 */
const ISS_HD = { file: 'assets/models/earth/iss_hd.glb', scale: 10.8, a: [0, -1, 0], b: [-1, 0, 0], model: null, loading: false };
function issHdTick() {
  const st = EM.ents && EM.ents.get('25544'); if (!st || typeof viewer === 'undefined') return;
  const t = viewer.clock.currentTime, pos = st.ent.position.getValue(t); if (!pos) return;
  const dist = C.Cartesian3.distance(viewer.camera.positionWC, pos);
  if (!ISS_HD.model && !ISS_HD.loading && dist < 30e3) {
    ISS_HD.loading = true;
    C.Model.fromGltfAsync({ url: ISS_HD.file, scale: ISS_HD.scale }).then((m) => {
      ISS_HD.loading = false;
      if (!EM.ents.get('25544')) return;
      ISS_HD.model = viewer.scene.primitives.add(m);
      m.readyEvent.addEventListener(() => { st.ent.model.show = false; });   // 高細節版好了才藏起簡化版
    }).catch((e) => { ISS_HD.loading = false; console.warn('ISS 高細節模型載入失敗', e); });
  }
  if (ISS_HD.model && dist > 200e3) {
    viewer.scene.primitives.remove(ISS_HD.model); ISS_HD.model = null; st.ent.model.show = true;
  }
}
const _issQ = { q: null, m3: null };
function issHdPose() {          // 每一幀把高細節模型放到 ISS 的位置與姿態(與簡化版同一套 LVLH)
  const m = ISS_HD.model, st = EM.ents && EM.ents.get('25544'); if (!m || !st) return;
  const t = viewer.clock.currentTime, pos = st.ent.position.getValue(t); if (!pos) return;
  const d = C.JulianDate.toDate(t), pv = satellite.propagate(st.s.rec, d); if (!pv.velocity) return;
  const v = eciToCart(pv.velocity, satellite.gstime(d), new C.Cartesian3());
  const q = emOrientAxes(pos, v, d, ISS_HD.a, ISS_HD.b, 'lvlh');
  m.modelMatrix = C.Matrix4.fromRotationTranslation(C.Matrix3.fromQuaternion(q), pos, m.modelMatrix);
}
