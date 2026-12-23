/* 階段 D:視覺與沉浸感
 * D1 衛星 3D 模型(程式生成的 glTF,拉近才看得到細節)  D2 即時雲層  D4 極光與 Kp 指數  D6 時間軸
 * (D3 城市夜燈已在階段 A 完成;D5 地形需要 Cesium Ion token,先不做;D7 行動版依指示略過)
 */
'use strict';

Object.assign(I18N.zh, {
  clouds: '即時雲層', aurora: '極光', models3d: '3D 模型',
  tl_play: '播放 / 暫停', tl_date: '選日期', tl_slide: '拖動時間', tl_now: '現在', tl_range: '範圍', tl_h: '{n} 小時', tl_d: '{n} 天', tl_vs_now: '與現在相差',
  tl_warn: '離現在越遠,TLE 軌道預測越不準(超過約 3 天誤差會明顯變大)',
  cloud_fail: '無法載入雲層圖(來源暫時無法連線)', aurora_fail: '無法取得極光資料', aurora_obs: '極光資料時間',
  kp: 'Kp 指數', kp_quiet: '地磁平靜', kp_unsettled: '稍有擾動', kp_active: '地磁活躍', kp_g1: '輕微磁暴 G1', kp_g2: '中度磁暴 G2',
  kp_g3: '強磁暴 G3', kp_g4: '劇烈磁暴 G4', kp_g5: '極端磁暴 G5', sw_src: '資料:NOAA SWPC;雲圖:clouds.matteason.co.uk(衛星紅外線合成,含修改過的 EUMETSAT 資料)',
  aurora_note: '綠到紅:出現極光的機率由低到高(NOAA OVATION 模型,約 30 分鐘預報)',
});
Object.assign(I18N.en, {
  clouds: 'Live clouds', aurora: 'Aurora', models3d: '3D models',
  tl_play: 'Play / pause', tl_date: 'Pick a date', tl_slide: 'Move time', tl_now: 'Now', tl_range: 'Range', tl_h: '{n} h', tl_d: '{n} d', tl_vs_now: 'Offset from now',
  tl_warn: 'The farther from now, the less accurate TLE predictions are (error grows noticeably beyond ~3 days)',
  cloud_fail: 'Could not load the cloud map (source unreachable)', aurora_fail: 'Could not get aurora data', aurora_obs: 'Aurora data time',
  kp: 'Kp index', kp_quiet: 'Quiet', kp_unsettled: 'Unsettled', kp_active: 'Active', kp_g1: 'Minor storm G1', kp_g2: 'Moderate storm G2',
  kp_g3: 'Strong storm G3', kp_g4: 'Severe storm G4', kp_g5: 'Extreme storm G5', sw_src: 'Data: NOAA SWPC; clouds: clouds.matteason.co.uk (infrared satellite composite; contains modified EUMETSAT data)',
  aurora_note: 'Green to red: low to high chance of aurora (NOAA OVATION model, ~30 min forecast)',
});

const PD = { cloudLayer: null, auroraLayer: null, kp: null, auroraTime: null, model: null, modelCache: {}, tl: { dragging: false, resume: true, rangeH: 24 } };

/* ================= D2:即時雲層 ================= */
const CLOUD_URL = 'https://clouds.matteason.co.uk/images/4096x2048/clouds-alpha.png', CLOUD_2K = CLOUD_URL.replace('4096x2048', '2048x1024');   // 6.7 MB / 1.9 MB
async function setClouds(on) {
  if (PD.cloudLayer) { viewer.imageryLayers.remove(PD.cloudLayer, true); PD.cloudLayer = null; }
  if (!on) return;
  try {
    const url = CLOUD_2K + '?t=' + Math.floor(Date.now() / 3600e3), p = await C.SingleTileImageryProvider.fromUrl(url);
    if (!$('#optClouds').checked) return;
    PD.cloudLayer = viewer.imageryLayers.addImageryProvider(p);
    PD.cloudUrl = url; PD.cloudLayer.alpha = EFX.mat ? 0 : 0.85;   // 有 earthfx.js 時由它淡入並依鏡頭高度調整
    // 雲層放在夜燈圖層之下、衛星影像之上,夜燈不會被雲蓋住太多
    if (nightLayer) viewer.imageryLayers.lowerToBottom(PD.cloudLayer), viewer.imageryLayers.raiseToTop(PD.cloudLayer);
  } catch (e) { setStatus(t('cloud_fail'), 5000); $('#optClouds').checked = false; }
}

/* ================= D4:極光與 Kp ================= */
async function setAurora(on) {
  if (PD.auroraLayer) { viewer.imageryLayers.remove(PD.auroraLayer, true); PD.auroraLayer = null; }
  if (!on) { renderSpaceWx(); return; }
  try {
    const j = await (await fetch('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json')).json();
    if (!$('#optAurora').checked) return;
    PD.auroraTime = j['Observation Time'];
    const cv = document.createElement('canvas'); cv.width = 360; cv.height = 181;
    const g = cv.getContext('2d'), img = g.createImageData(360, 181);
    for (const [lon, lat, v] of j.coordinates) {
      const x = (lon + 180) % 360, y = 90 - lat;
      if (y < 0 || y > 180 || v < 6) continue;
      const k = Math.min(1, Math.pow(v / 70, 1.15));
      const o = (y * 360 + x) * 4;
      // 低 → 綠,高 → 黃 → 粉紅
      img.data[o] = Math.round(60 + 195 * Math.max(0, (k - 0.35) / 0.65));
      img.data[o + 1] = Math.round(255 - 160 * Math.max(0, (k - 0.6) / 0.4));
      img.data[o + 2] = Math.round(110 + 100 * Math.max(0, (k - 0.7) / 0.3));
      img.data[o + 3] = Math.round(255 * Math.min(1, 0.05 + k * 0.95));
    }
    g.putImageData(img, 0, 0);
    // 放大並平滑,避免方塊感
    const big = document.createElement('canvas'); big.width = 1440; big.height = 724;
    const bg = big.getContext('2d'); bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high'; bg.filter = 'blur(3px)'; bg.drawImage(cv, 0, 0, 1440, 724);
    const p = await C.SingleTileImageryProvider.fromUrl(big.toDataURL('image/png'), { rectangle: C.Rectangle.fromDegrees(-180, -90, 180, 90) });
    if (!$('#optAurora').checked) return;
    PD.auroraLayer = viewer.imageryLayers.addImageryProvider(p);
    PD.auroraLayer.alpha = 0.9;
  } catch (e) { setStatus(t('aurora_fail'), 5000); $('#optAurora').checked = false; }
  renderSpaceWx();
}
async function loadKp() {
  try {
    const rows = await (await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json')).json();
    const last = rows[rows.length - 1];
    PD.kp = { kp: +last.Kp ?? +last[1], time: last.time_tag ?? last[0] };
    PD.kpRows = rows.filter((r) => r && typeof r === 'object' && !Array.isArray(r) && r.time_tag);
  } catch { PD.kp = null; }
  renderSpaceWx();
}
function kpText(kp) {
  return kp >= 9 ? t('kp_g5') : kp >= 8 ? t('kp_g4') : kp >= 7 ? t('kp_g3') : kp >= 6 ? t('kp_g2') : kp >= 5 ? t('kp_g1') : kp >= 4 ? t('kp_active') : kp >= 3 ? t('kp_unsettled') : t('kp_quiet');
}
function renderSpaceWx() {
  const el = $('#spaceWx');
  if (!el) return;
  let h = '';
  if (PD.kp && !isNaN(PD.kp.kp)) h += `<b>${esc(t('kp'))} ${PD.kp.kp.toFixed(1)}</b> · ${esc(kpText(PD.kp.kp))}`;
  if (PD.auroraLayer) {
    h += `<br><small>${esc(t('aurora_note'))}</small>`;
    if (PD.auroraTime) h += `<br><small>${esc(t('aurora_obs'))}: ${esc(new Date(PD.auroraTime).toLocaleString(locale(), { hour12: false }))}</small>`;
  }
  h += `<br><small>${esc(t('sw_src'))}</small>`;
  el.innerHTML = h;
}

/* ================= D6:時間軸 ================= */
function initTimeline() {
  const bar = $('#timebar');
  if (!bar) return;
  const slider = $('#tlSlider'), range = $('#tlRange'), play = $('#tlPlay');
  const setRange = (h) => {
    PD.tl.rangeH = h;
    slider.min = -h * 60; slider.max = h * 60; slider.step = Math.max(1, Math.round(h / 24));   // 範圍越大步長越大(±90 天約 1.5 小時一格)
  };
  range.innerHTML = [6, 24, 72, 168, 720, 2160].map((h) => `<option value="${h}">±${h < 24 ? t('tl_h', { n: h }) : t('tl_d', { n: h / 24 })}</option>`).join('');
  range.value = String(PD.tl.rangeH);
  setRange(PD.tl.rangeH);
  range.onchange = () => setRange(+range.value);

  const offsetMin = () => (C.JulianDate.toDate(viewer.clock.currentTime) - Date.now()) / 60000;
  const seek = (m) => {
    viewer.clock.currentTime = C.JulianDate.fromDate(new Date(Date.now() + m * 60000));
    lastUpd = 0; update(false); scheduleHash(); renderTimeLabel(); // 拖曳時用輕量更新(軌跡分批),避免每次都全部重算
  };
  slider.oninput = () => seek(+slider.value);
  slider.onpointerdown = () => { PD.tl.dragging = true; PD.tl.resume = viewer.clock.shouldAnimate; viewer.clock.shouldAnimate = false; };
  const up = () => { if (PD.tl.dragging) { PD.tl.dragging = false; viewer.clock.shouldAnimate = PD.tl.resume; } };
  slider.onpointerup = up; slider.onpointercancel = up; slider.onblur = up;
  $('#tlSpeed').onchange = () => {
    const v = +$('#tlSpeed').value;
    viewer.clock.multiplier = v;
    const sp = $('#speed'); if ([...sp.options].some((o) => +o.value === v)) sp.value = String(v);
    scheduleHash();
  };
  play.onclick = () => { viewer.clock.shouldAnimate = !viewer.clock.shouldAnimate; renderTimeLabel(); };
  const tb = $('#tlBack'), tf = $('#tlFwd');
  if (tb) tb.onclick = () => seek(offsetMin() - 60);
  if (tf) tf.onclick = () => seek(offsetMin() + 60);
  $('#tlNow').onclick = () => { $('#nowBtn').click(); renderTimeLabel(); };
  $('#tlDate').onchange = (e) => { const cur = C.JulianDate.toDate(viewer.clock.currentTime), d = new Date(e.target.value + 'T' + cur.toISOString().slice(11, 19) + 'Z'); if (!isNaN(d)) seek((d - Date.now()) / 60000); };
  renderTimeLabel();
}
function renderTimeLabel() {
  if (!$('#tlClock')) return;
  const d = C.JulianDate.toDate(viewer.clock.currentTime), off = Math.round((d - Date.now()) / 60000);
  const a = Math.abs(off), s = off < 0 ? '−' : '+';
  const offTxt = a < 1 ? t('tl_now') : `${s}${a >= 1440 ? Math.floor(a / 1440) + t('d') + ' ' : ''}${Math.floor((a % 1440) / 60)}${t('h')} ${a % 60}${t('m')}`;
  $('#tlClock').textContent = d.toISOString().slice(11, 19) + ' UTC';
  const dt = $('#tlDate'); if (document.activeElement !== dt) dt.value = d.toISOString().slice(0, 10);
  const live = viewer.clock.shouldAnimate && viewer.clock.multiplier === 1 && Math.abs(off) < 1, lv = $('#tlLive');
  if (lv.dataset.l !== lang + live) { lv.dataset.l = lang + live; lv.textContent = live ? tx('即時', 'LIVE') : tx('非即時', 'NOT LIVE'); lv.classList.toggle('off', !live); }
  const sp = $('#tlSpeed'); if (sp && document.activeElement !== sp && sp.value !== String(viewer.clock.multiplier) && [...sp.options].some((o) => +o.value === viewer.clock.multiplier)) sp.value = String(viewer.clock.multiplier);
  const tp = $('#tlPlay'); tp.dataset.ic = viewer.clock.shouldAnimate ? 'pause' : 'play'; applyIcons(tp.parentNode);
  $('#tlClock').title = Math.abs(off) > 3 * 1440 ? t('tl_warn') : offTxt;
  $('#timebar').classList.toggle('far', Math.abs(off) > 3 * 1440);
}
let tlLast = 0;
function timelineTick() {
  const now = performance.now();
  if (now - tlLast < 500 || PD.tl.dragging) return;
  tlLast = now;
  const off = (C.JulianDate.toDate(viewer.clock.currentTime) - Date.now()) / 60000;
  const s = $('#tlSlider');
  if (s) s.value = Math.max(+s.min, Math.min(+s.max, off));
  renderTimeLabel();
}

/* ================= D1:3D 模型(程式生成 glTF) ================= */
// 每個零件:{ box:[sx,sy,sz] 或 cyl:[半徑,長度](軸沿 X), at:[x,y,z], c:[r,g,b], m:金屬度, r:粗糙度 }
const MAT = {
  panel: { c: [0.05, 0.1, 0.32], m: 0.7, r: 0.35 }, truss: { c: [0.72, 0.72, 0.74], m: 0.5, r: 0.5 }, hull: { c: [0.88, 0.88, 0.9], m: 0.3, r: 0.5 },
  gold: { c: [0.85, 0.62, 0.18], m: 0.8, r: 0.3 }, dark: { c: [0.15, 0.15, 0.17], m: 0.4, r: 0.6 }, red: { c: [0.75, 0.15, 0.12], m: 0.3, r: 0.5 },
  rad: { c: [0.95, 0.95, 0.95], m: 0.1, r: 0.7 },
};
const part = (shape, dims, at, mat) => ({ [shape]: dims, at, ...MAT[mat] });
const MODELS = {
  iss: [
    part('box', [2, 2, 64], [0, 0, 0], 'truss'),
    part('cyl', [2.4, 36], [0, -3.5, 0], 'hull'), part('cyl', [2, 14], [-14, -3.5, 5], 'hull'),
    ...[[-7, 1], [7, 1], [-7, -1], [7, -1]].map(([x, s]) => part('box', [11, 0.2, 30], [x, 0, s * 47], 'panel')),
    ...[[-6, 1], [6, 1], [-6, -1], [6, -1]].map(([x, s]) => part('box', [9, 0.2, 12], [x, -1.5, s * 15], 'rad')),
    part('box', [3, 3, 3], [0, 1, 0], 'gold'),
  ],
  css: [ // 天宮:T 字構型
    part('cyl', [2.2, 18], [0, 0, 0], 'hull'), part('cyl', [2, 14], [0, 0, 0], 'hull'),
    part('cyl', [1.8, 16], [4, 0, 0], 'hull'),
    part('box', [3, 3, 18], [-6, 0, 0], 'truss'),
    ...[[-4, 1], [-4, -1]].map(([x, s]) => part('box', [6, 0.2, 26], [x, 0, s * 22], 'panel')),
    ...[[6, 1], [6, -1]].map(([x, s]) => part('box', [6, 0.2, 22], [x, 0, s * 20], 'panel')),
  ],
  hubble: [
    part('cyl', [2.1, 13.2], [0, 0, 0], 'hull'), part('cyl', [2.4, 4.5], [-4.5, 0, 0], 'dark'), part('cyl', [1.6, 3], [6, 0, 0], 'gold'),
    part('box', [2.5, 0.15, 7], [0, 0, 6], 'panel'), part('box', [2.5, 0.15, 7], [0, 0, -6], 'panel'),
  ],
  gps: [
    part('box', [3, 2, 2.5], [0, 0, 0], 'gold'), part('box', [1.5, 0.1, 7], [0, 0, 5.5], 'panel'), part('box', [1.5, 0.1, 7], [0, 0, -5.5], 'panel'),
    part('box', [1, 1, 1], [-2, 0, 0], 'dark'),
  ],
  starlink: [
    part('box', [2.8, 0.25, 7], [0, 0, 0], 'dark'), part('box', [2.8, 0.1, 8.5], [0, 0.4, 7.8], 'panel'),
    part('cyl', [0.3, 1.2], [0, 0.3, -3], 'rad'),
  ],
  rocket: [part('cyl', [1.85, 12], [0, 0, 0], 'rad'), part('cyl', [1.9, 1.2], [5.5, 0, 0], 'dark'), part('cyl', [1.3, 1.5], [-6.3, 0, 0], 'dark')],
  sat: [
    part('box', [2.2, 2, 2], [0, 0, 0], 'gold'), part('box', [1.5, 0.1, 6], [0, 0, 4.2], 'panel'), part('box', [1.5, 0.1, 6], [0, 0, -4.2], 'panel'),
    part('cyl', [0.6, 1], [1.5, 0, 0], 'dark'),
  ],
};
function modelKind(s) {
  const n = s.name.toUpperCase(), ty = s.meta?.OBJECT_TYPE;
  if (ty === 'DEB') return null;
  if (ty === 'R/B' || /\bR\/B\b/.test(n)) return 'rocket';
  if (/^ISS\b|ZARYA/.test(n)) return 'iss';
  if (/^CSS\b|TIANHE|TIANGONG/.test(n)) return 'css';
  if (/^HST\b|HUBBLE/.test(n)) return 'hubble';
  if (/STARLINK/.test(n)) return 'starlink';
  if (/NAVSTAR|^GPS\b|BEIDOU|GALILEO|GLONASS/.test(n)) return 'gps';
  return 'sat';
}
function boxMesh(sx, sy, sz, cx, cy, cz) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2, P = [], N = [], I = [];
  const faces = [[[1, 0, 0], [[hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [hx, -hy, hz]]], [[-1, 0, 0], [[-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-hx, -hy, -hz]]],
    [[0, 1, 0], [[-hx, hy, -hz], [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz]]], [[0, -1, 0], [[-hx, -hy, hz], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz]]],
    [[0, 0, 1], [[hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], [-hx, -hy, hz]]], [[0, 0, -1], [[-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], [hx, -hy, -hz]]]];
  faces.forEach(([n, vs], f) => { vs.forEach((v) => { P.push(v[0] + cx, v[1] + cy, v[2] + cz); N.push(...n); }); I.push(f * 4, f * 4 + 1, f * 4 + 2, f * 4, f * 4 + 2, f * 4 + 3); });
  return { P, N, I };
}
function cylMesh(r, len, cx, cy, cz) { // 軸沿 X
  const seg = 16, P = [], N = [], I = [], h = len / 2;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, y = Math.cos(a), z = Math.sin(a);
    P.push(-h + cx, r * y + cy, r * z + cz, h + cx, r * y + cy, r * z + cz); N.push(0, y, z, 0, y, z);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  for (const [x, nx] of [[-h, -1], [h, 1]]) {
    const base = P.length / 3; P.push(x + cx, cy, cz); N.push(nx, 0, 0);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; P.push(x + cx, r * Math.cos(a) + cy, r * Math.sin(a) + cz); N.push(nx, 0, 0); }
    for (let i = 0; i < seg; i++) nx > 0 ? I.push(base, base + 1 + i, base + 2 + i) : I.push(base, base + 2 + i, base + 1 + i);
  }
  return { P, N, I };
}
function buildGltfUri(parts) {
  const chunks = [], views = [], accessors = [], prims = [], materials = [];
  let offset = 0;
  const addBuf = (arr, Type, target) => { const b = new Type(arr); const bytes = new Uint8Array(b.buffer.slice(0)); chunks.push(bytes); views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target }); offset += bytes.length; return views.length - 1; };
  parts.forEach((p, i) => {
    const m = p.box ? boxMesh(...p.box, ...p.at) : cylMesh(...p.cyl, ...p.at);
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (let k = 0; k < m.P.length; k += 3) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], m.P[k + a]); max[a] = Math.max(max[a], m.P[k + a]); }
    const bp = addBuf(m.P, Float32Array, 34962), bn = addBuf(m.N, Float32Array, 34962), bi = addBuf(m.I, Uint16Array, 34963);
    accessors.push({ bufferView: bp, componentType: 5126, count: m.P.length / 3, type: 'VEC3', min, max });
    accessors.push({ bufferView: bn, componentType: 5126, count: m.N.length / 3, type: 'VEC3' });
    accessors.push({ bufferView: bi, componentType: 5123, count: m.I.length, type: 'SCALAR' });
    materials.push({ pbrMetallicRoughness: { baseColorFactor: [...p.c, 1], metallicFactor: p.m, roughnessFactor: p.r }, doubleSided: true });
    prims.push({ attributes: { POSITION: i * 3, NORMAL: i * 3 + 1 }, indices: i * 3 + 2, material: i });
  });
  const total = chunks.reduce((a, c) => a + c.length, 0), all = new Uint8Array(total);
  let o = 0; chunks.forEach((c) => { all.set(c, o); o += c.length; });
  let bin = ''; for (let i = 0; i < all.length; i += 0x8000) bin += String.fromCharCode.apply(null, all.subarray(i, i + 0x8000));
  const gltf = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: prims }], materials, accessors, bufferViews: views, buffers: [{ byteLength: total, uri: 'data:application/octet-stream;base64,' + btoa(bin) }] };
  return 'data:model/gltf+json;base64,' + btoa(unescape(encodeURIComponent(JSON.stringify(gltf))));
}

function modelSelectionChanged(s) {
  removeModel();
  if (typeof emSync === 'function') emSync();
  if (!s || !$('#optModel')?.checked) return;
  if (typeof emModelFor === 'function' && emModelFor(s)) return;   // 有專屬模型的衛星不再疊示意模型
  const kind = modelKind(s);
  if (!kind) return;
  const uri = (PD.modelCache[kind] ||= buildGltfUri(MODELS[kind]));
  PD.model = {
    s, kind, pos: new C.Cartesian3(), orient: new C.Quaternion(),
  };
  const M = PD.model;
  M.entity = viewer.entities.add({
    position: new C.CallbackProperty(() => M.pos, false),
    orientation: new C.CallbackProperty(() => M.orient, false),
    model: { uri, minimumPixelSize: 64, maximumScale: 2e5, silhouetteColor: C.Color.WHITE.withAlpha(0.0), runAnimations: false },
  });
  modelTick(true);
}
function removeModel() {
  if (!PD.model) return;
  viewer.entities.remove(PD.model.entity);
  PD.model = null;
}
let _hpr = null; // phased.js 比 app.js 先載入,C 要等到執行時才存在
function modelTick() {
  const M = PD.model;
  if (!M) return;
  _hpr ||= new C.HeadingPitchRoll();
  if (selected !== M.s) { removeModel(); return; }
  const date = C.JulianDate.toDate(viewer.clock.currentTime), pv = satellite.propagate(M.s.rec, date);
  if (!pv.position || !pv.velocity) return;
  const gmst = satellite.gstime(date);
  eciToCart(pv.position, gmst, M.pos);
  const v = eciToCart(pv.velocity, gmst, new C.Cartesian3());          // 速度方向(只取方向)
  const enu = C.Transforms.eastNorthUpToFixedFrame(M.pos), inv = C.Matrix4.inverseTransformation(enu, new C.Matrix4());
  const l = C.Matrix4.multiplyByPointAsVector(inv, v, new C.Cartesian3());
  const azimuth = Math.atan2(l.x, l.y);                                 // 從北順時針
  _hpr.heading = azimuth - C.Math.PI_OVER_TWO; _hpr.pitch = 0; _hpr.roll = 0; // 模型 +X = 前進方向
  C.Transforms.headingPitchRollQuaternion(M.pos, _hpr, undefined, undefined, M.orient);
}

/* ================= 初始化 ================= */
function initPhaseD() {
  $('#optClouds').onchange = (e) => { setClouds(e.target.checked); if (e.isTrusted) try { localStorage.setItem('clouds', e.target.checked ? '1' : '0'); } catch {} };
  $('#optAurora').onchange = (e) => setAurora(e.target.checked);
  $('#optModel').onchange = () => modelSelectionChanged(selected);
  initTimeline(); efxInit();
  loadKp();
  setInterval(loadKp, 30 * 60e3);
  setInterval(() => { if ($('#optClouds').checked) setClouds(true); if ($('#optAurora').checked) setAurora(true); }, 60 * 60e3);
  viewer.clock.onTick.addEventListener(() => { timelineTick(); modelTick(); });
}
function phaseDLangChanged() {
  const sel = $('#tlRange');
  if (sel) { const v = sel.value; sel.innerHTML = [6, 24, 72, 168, 720, 2160].map((h) => `<option value="${h}">±${h < 24 ? t('tl_h', { n: h }) : t('tl_d', { n: h / 24 })}</option>`).join(''); sel.value = v; }
  renderTimeLabel(); renderSpaceWx();
}
