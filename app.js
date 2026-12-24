'use strict';
/* 離地 Off Earth(全球衛星追蹤)/ Global Satellite Tracker
 * 3D 地球:CesiumJS   軌道計算:satellite.js (SGP4)
 * 軌道與目錄資料:CelesTrak (GP/TLE + SATCAT)   發射資訊:Launch Library 2   夜景:NASA GIBS
 */
const C = Cesium;
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D2R = Math.PI / 180, MU = 398600.4418, RE = 6378.137;

/* ---------------- 語言 ---------------- */
let lang = 'zh';
const t = (k, v) => {
  let s = I18N[lang][k] ?? I18N.zh[k] ?? k;
  if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]);
  return s;
};
const pick = (o, base) => (lang === 'en' && o[base + 'En']) ? o[base + 'En'] : o[base];
const pair = (tbl, code) => { const e = tbl[code]; return e ? (lang === 'en' ? e[1] : e[0]) : (code || '–'); };
const locale = () => (lang === 'en' ? 'en-US' : 'zh-TW');

function applyLang() {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
  document.title = t('page_title');
  $$('[data-i18n]').forEach((e) => (e.textContent = t(e.dataset.i18n)));
  $$('[data-i18n-ph]').forEach((e) => (e.placeholder = t(e.dataset.i18nPh)));
  $$('[data-i18n-title]').forEach((e) => (e.title = t(e.dataset.i18nTitle)));
  $('#langBtn').textContent = lang === 'zh' ? 'EN' : '中文';
  if (typeof presetsRedraw === 'function') presetsRedraw();
}

/* ---------------- 常數與狀態 ---------------- */
const COLORS = {
  LEO: C.Color.fromCssColorString('#4fc3f7'), MEO: C.Color.fromCssColorString('#81c784'),
  GEO: C.Color.fromCssColorString('#ffb74d'), HEO: C.Color.fromCssColorString('#ba68c8'),
};
const GIBS_NIGHT = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png';
const DEFAULT_GROUPS = ['stations', 'visual'];
// 縮小限制:鏡頭離地表最遠 15 萬公里;超過 7 萬公里隱藏衛星/軌跡/名稱,超過 3 萬公里隱藏發射場標記
const MAX_ZOOM = 3e8, HIDE_SAT_H = 2.7e8, HIDE_SITE_H = 4e7;
// 各軌道類型:鏡頭高度超過此值就隱藏(低軌最早消失,同步軌道最晚)
const HIDE_BY_ORBIT = { LEO: 5.5e7, MEO: 2e8, GEO: 2.2e8, HEO: 2.7e8 };
/* 發射場的橘點:平常不畫,看發射相關的東西時才出現;在「顯示」勾選後一直顯示 */
const sitesOn = () => $('#optSites').checked || (!document.body.classList.contains('left-closed') && !$('#left .pane[data-pane="launch"]').classList.contains('hidden')) || !!(infoCtx && (infoCtx.kind === 'site' || infoCtx.kind === 'launch'));
let satsHidden = false, sitesHidden = false, zoomFactorNow = 5;
const FADE_START = 0.5; // 從門檻的 60% 開始逐漸變淡,到門檻時完全消失
const orbAlpha = { LEO: 1, MEO: 1, GEO: 1, HEO: 1 };
const farHidden = (s) => orbAlpha[s.cls] <= 0 && s !== selected;
let trailMode = 'faded';                // faded=每顆後面拖一條漸淡的尾巴(預設) / all=尾巴更亮 / sel=只顯示選取的
try { trailMode = localStorage.getItem('trailMode') || 'faded'; } catch {}
const trailColor = (s) => s.color.withAlpha(s === selected ? 0.95 : orbAlpha[s.cls] * (trailMode === 'faded' ? (innerWidth <= 760 ? 0.24 : 0.42) : 0.85));
/* 衛星小點:亮的核心 + 同色光暈;選取的是白點加一圈同色的環。所有改大小、改顏色的地方都用這支 */
const _dotC = new C.Color(), _dotW = new C.Color();
function satDot(s, core) {
  const p = s.point, a = orbAlpha[s.cls], on = s === selected || !!core;
  p.pixelSize = on ? 9 : 3.5; p.outlineWidth = on ? 4 : 2.5;
  p.color = core || (on ? C.Color.WHITE : C.Color.lerp(s.color, C.Color.WHITE, 0.45, _dotW).withAlpha(a, _dotW));
  p.outlineColor = (core || s.color).withAlpha(on ? 0.55 : 0.38 * a, _dotC);
}
/* 軌跡材質:從尾端往衛星漸亮,邊緣柔化 */
const satTrailMat = (color, soft = 1.7) => new C.Material({ fabric: { type: 'SatTrail', uniforms: { color, soft }, source: 'czm_material czm_getMaterial(czm_materialInput m) { czm_material o = czm_getDefaultMaterial(m); float e = 1.0 - abs(m.st.t * 2.0 - 1.0); o.diffuse = color.rgb; o.emission = color.rgb * 0.3; o.alpha = color.a * pow(clamp(m.st.s, 0.0, 1.0), soft) * smoothstep(0.0, 0.7, e); return o; }' } });
const TYPE_COLORS = { PAY: C.Color.fromCssColorString('#4fc3f7'), 'R/B': C.Color.fromCssColorString('#ffb74d'), DEB: C.Color.fromCssColorString('#ef5350'), UNK: C.Color.fromCssColorString('#bdbdbd') };
const HOME_VIEW = { lon: 121, lat: 24, h: 1.9e7 };

let viewer, satPoints, lines, selLines, selLabel, baseLayer, nightLayer;
const satMap = new Map();           // NORAD id -> sat
let active = [];                    // 目前可見(通過圖層+篩選)的衛星
let selected = null, orbit = null, following = false;
let lastUpd = 0, trailCursor = 0;
const TRAIL_MAX = 1500; // 超過這個數量(例如載入 Starlink)就不畫每顆衛星的軌跡,只畫選取的那顆
const layerState = { custom: { on: true, loaded: true, n: 0 } };
GROUPS.forEach((g) => (layerState[g.k] = { on: false, loaded: false, loading: false, n: 0 }));
const filters = { country: '', type: '', from: 0, to: 0, starShell: '', orbits: { LEO: true, MEO: true, GEO: true, HEO: true } };
let colorMode = 'orbit';
let stats = { cc: { LEO: 0, MEO: 0, GEO: 0, HEO: 0 }, owners: {}, pool: {} };

const sites = [];
const siteById = {};
let launches = { upcoming: [], previous: [] };
let activeTab = 'upcoming';
let infoCtx = null;                 // {kind:'sat'|'site'|'launch', s | l}

/* ---------------- 網址狀態(分享連結) ---------------- */
function parseHash() {
  return Object.fromEntries(new URLSearchParams(location.hash.slice(1)).entries());
}
function buildHash() {
  const a = [];
  const add = (k, v) => a.push(k + '=' + encodeURIComponent(v).replace(/%2C/g, ','));
  add('lang', lang);
  add('g', GROUPS.filter((g) => layerState[g.k].on).map((g) => g.k).join(','));
  if (colorMode !== 'orbit') add('cm', colorMode);
  if (filters.country) add('co', filters.country);
  if (filters.type) add('ty', filters.type);
  if (filters.from) add('yf', filters.from);
  if (filters.to) add('yt', filters.to);
  const off = Object.keys(filters.orbits).filter((o) => !filters.orbits[o]);
  if (off.length) add('oo', off.join(','));
  if (dashOpen()) add('dash', dashMob() && DB.tab !== 'overview' ? DB.tab : 1);
  if (solarOpen()) { add('solar', 1); if (SOL.sel) add('solsel', SOL.sel.t + ':' + SOL.sel.k); if (bodyViewOpen()) add('body', bodyViewOpen()); }
  if (selected) { add('sat', selected.id); if (following) add('f', 1); }
  const m = viewer.clock.multiplier, simT = C.JulianDate.toDate(viewer.clock.currentTime);
  if (m !== 1 || Math.abs(simT - Date.now()) > 60000) { add('t', simT.toISOString()); add('x', m); }
  if (!following && !(typeof LOOK !== 'undefined' && LOOK.on) && C.Matrix4.equals(viewer.camera.transform, C.Matrix4.IDENTITY)) {
    const c = viewer.camera.positionCartographic;
    add('c', [C.Math.toDegrees(c.longitude).toFixed(3), C.Math.toDegrees(c.latitude).toFixed(3), Math.round(c.height),
      C.Math.toDegrees(viewer.camera.heading).toFixed(1), C.Math.toDegrees(viewer.camera.pitch).toFixed(1)].join(','));
  }
  return a.join('&');
}
let hashTimer;
function scheduleHash() { clearTimeout(hashTimer); hashTimer = setTimeout(writeHash, 600); }
function writeHash() { if (OP.on || (typeof RK !== 'undefined' && RK.open) || (typeof EX !== 'undefined' && EX.open)) return; try { history.replaceState(history.state, '', '#' + buildHash()); } catch {} }

/* ---------------- 初始化 ---------------- */
async function init() {
  const H = parseHash();
  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch {}
  lang = H.lang || saved || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
  if (lang !== 'zh' && lang !== 'en') lang = 'zh';

  viewer = new C.Viewer('cesiumContainer', {
    skyBox: false, baseLayer: false, baseLayerPicker: false, geocoder: false, homeButton: false,
    sceneModePicker: false, navigationHelpButton: false, animation: false, timeline: false,
    fullscreenButton: false, infoBox: false, selectionIndicator: false,
  });
  perfHiDpi(viewer);
  const scene = viewer.scene;
  scene.globe.enableLighting = true;
  scene.globe.vertexShadowDarkness = 0.55; // 提高夜側亮度,讓大陸輪廓在夜側仍隱約可見
  scene.globe.baseColor = C.Color.fromCssColorString('#0a1630');
  scene.skyBox = new C.SkyBox({ sources: Object.fromEntries([['positiveX', 'px'], ['negativeX', 'mx'], ['positiveY', 'py'], ['negativeY', 'my'], ['positiveZ', 'pz'], ['negativeZ', 'mz']].map(([k, f]) => [k, `assets/sky/${f}.webp`])) });   // 真實銀河與恆星(scripts/solar/build_sky.py)
  scene.sun = new C.Sun(); scene.moon = new C.Moon();   // skyBox: false 會連太陽和月亮一起拿掉,要自己加回來
  scene.globe.showGroundAtmosphere = true;
  scene.highDynamicRange = false;
  scene.screenSpaceCameraController.minimumZoomDistance = 500;
  scene.screenSpaceCameraController.inertiaZoom = 0.93;   // 滾輪後多滑行一小段,縮放更平順(預設 0.8)
  scene.screenSpaceCameraController.maximumZoomDistance = MAX_ZOOM;
  viewer.screenSpaceEventHandler.removeInputAction(C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

  const clock = viewer.clock;
  clock.clockRange = C.ClockRange.UNBOUNDED;
  clock.currentTime = H.t ? C.JulianDate.fromIso8601(H.t) : C.JulianDate.now();
  clock.multiplier = H.x ? (+H.x || 1) : 1;
  clock.shouldAnimate = true;

  satPoints = scene.primitives.add(new C.PointPrimitiveCollection());
  lines = scene.primitives.add(new C.PolylineCollection()); selLines = scene.primitives.add(new C.PolylineCollection());
  selLabel = scene.primitives.add(new C.LabelCollection()).add({
    show: false, font: '13px sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK,
    outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(12, -14),
  });

  if (H.c) {
    const [lo, la, h, hd, pt] = H.c.split(',').map(Number);
    viewer.camera.setView({ destination: C.Cartesian3.fromDegrees(lo, la, h), orientation: { heading: C.Math.toRadians(hd || 0), pitch: C.Math.toRadians(pt ?? -90), roll: 0 } });
  } else if (!opPose()) { const h = opHome(); viewer.camera.setView({ destination: C.Cartesian3.fromDegrees(h.lon, h.lat, h.h) }); }   // 開場的鏡頭;分享連結沒帶鏡頭時用地球全景

  // 篩選與顯示狀態還原
  if (H.cm === 'group' || H.cm === 'type') colorMode = H.cm;
  filters.country = H.co || ''; filters.type = H.ty || '';
  filters.from = +H.yf || 0; filters.to = +H.yt || 0;
  (H.oo ? H.oo.split(',') : []).forEach((o) => { if (o in filters.orbits) filters.orbits[o] = false; });
  const okG = (a) => a.filter((k) => layerState[k] && k !== 'custom');
  const startGroups = H.g && okG(H.g.split(',')).length ? okG(H.g.split(',')) : okG(DEFAULT_GROUPS);   // 連結裡的圖層名稱全都認不得時用預設,不要給一顆空的地球
  startGroups.forEach((k) => (layerState[k].on = true));

  applyLang();
  buildUI();
  uxInit();
  navInit();
  emInit();
  perfInit();
  $('#colorMode').value = colorMode;
  $('#fType').value = filters.type;
  $('#fFrom').value = filters.from || '';
  $('#fTo').value = filters.to || '';
  if (H.x && $('#speed').querySelector(`option[value="${H.x}"]`)) $('#speed').value = H.x;
  renderLayers();

  await setBaseMap('esri');
  addNightLayer();
  addSites();
  bindPicking();
  phaseCInit();
  initObserver();
  initPhaseD();
  initPhaseE();
  initDash();
  initSolar();
  clock.onTick.addEventListener(() => {
    update(false);
    updateFarVisibility(); selLines.show = lines.show;
    const date = C.JulianDate.toDate(viewer.clock.currentTime), gmst = satellite.gstime(date);
    if (selected) {
      updateSelected(date, gmst); // 選取的衛星每個 tick 都精確更新
      if (following) applyFollow();
      updateOrbit(date, gmst);
    }
    if (satPoints.show) updateNear(date, gmst);   // 要在鏡頭移好之後
  });
  viewer.camera.moveEnd.addEventListener(scheduleHash);

  $('#loading').classList.add('hidden');
  opStage();
  const loads = startGroups.map((k) => loadLayer(k));
  loads.push(loadLaunches());
  await Promise.all(loads);
  applyVisibility();
  perfAfterHome();

  if (H.sat) {
    let s = satMap.get(satKey(H.sat));
    if (!s) { try { s = await loadSingle(H.sat); } catch (e) { console.warn(e); } }
    if (s && s.dock) s = s.dock;
    if (s && s.vis) {
      select(s, { noFollow: true });
      if (H.f === '1') setFollow(true);
      else if (!H.c) flyToSat(s);
    }
  }
  if (H.dash) openDash(H.dash === '1' ? '' : H.dash);
  if (H.solar === '1') { SOL.pending = H.solsel; SOL.pendingView = H.solv; SOL.pendingBody = H.body; SOL.pendingTool = H.soltool; solOpen(); }
  writeHash();
}

let underLayer = null, tileErrs = 0;
async function setBaseMap(kind) {
  const ne = () => C.TileMapServiceImageryProvider.fromUrl(C.buildModuleUrl('Assets/Textures/NaturalEarthII'));
  // 最底層永遠放一張離線地球(Natural Earth,隨 Cesium 附帶):就算高解析底圖載入失敗,地球也不會整顆消失
  if (!underLayer) {
    try { underLayer = viewer.imageryLayers.addImageryProvider(await ne(), 0); underLayer.nightAlpha = 1; } catch (e) { console.warn('離線地球載入失敗', e); }
  }
  let p = null;
  try {
    if (kind === 'esri') {
      p = new C.UrlTemplateImageryProvider({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        maximumLevel: 19, credit: 'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      });
    } else if (kind === 'osm') p = new C.OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' });
  } catch (e) { console.warn('底圖載入失敗,改用離線地球', e); p = null; }
  let layer = null;
  if (p) {
    tileErrs = 0;
    p.errorEvent?.addEventListener(() => {   // 連續載不到圖磚(網路擋住、離線等)就自動改用離線地球
      if (++tileErrs === 8 && baseLayer && baseLayer.imageryProvider === p) {
        setStatus(t('err_tiles'), 8000);
        baseLayer.show = false;
        const sel = $('#basemap'); if (sel) sel.value = 'ne';
      }
    });
    layer = viewer.imageryLayers.addImageryProvider(p, underLayer ? 1 : 0);
    layer.nightAlpha = 1;
  }
  if (baseLayer) viewer.imageryLayers.remove(baseLayer);
  baseLayer = layer;
}

// NASA Black Marble 城市夜燈,只在夜側顯示(需開啟日夜光照)
function addNightLayer() {
  nightLayer = viewer.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({
    url: GIBS_NIGHT, maximumLevel: 8, credit: 'NASA GIBS / VIIRS Black Marble',
  }));
  nightLayer.dayAlpha = 0;
  nightLayer.nightAlpha = 0.7;
  nightLayer.show = $('#optLight').checked;
}

/* ---------------- 衛星資料 ---------------- */
async function fetchCached(key, url, asJson, maxAge = 2 * 3600e3) {
  try {
    const c = JSON.parse(localStorage.getItem(key));
    if (c && Date.now() - c.t < maxAge) return c.d;
  } catch {}
  const r = await fetch(url);
  if (r.status === 403) throw new Error(t('err_403')); // CelesTrak:同一份資料 2 小時內只能下載一次
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = asJson ? await r.json() : await r.text();
  if (!asJson && !/^1 /m.test(d)) throw new Error(String(d).slice(0, 120));
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch {}
  return d;
}
/* 大型群組(Starlink、全部活躍衛星)超過 localStorage 的容量,存不進去,使用者一重新整理就重新下載,
 * 被 CelesTrak 擋下(403)。所以:① 快取改放 IndexedDB;② 優先讀 GitHub Actions 預先抓好的資料(gpdata 分支)。 */
const GP_BASE = 'https://raw.githubusercontent.com/haoenandrew/satellite-tracker/gpdata/gp/';
let _idb = null;
const idb = () => (_idb ||= new Promise((res, rej) => {
  const r = indexedDB.open('sattrack', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
async function idbGet(k) {
  try { const db = await idb(); return await new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); } catch { return undefined; }
}
async function idbSet(k, v) {
  try { const db = await idb(); await new Promise((res) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = res; tx.onabort = res; }); } catch {}
}
const expandSc = (sc) => (sc?.rows || []).map((row) => Object.fromEntries(sc.cols.map((c, i) => [c, row[i]])));

const GP_SPLIT = { kuiper: /^KUIPER/, qianfan: /^QIANFAN/, hulianwang: /^HULIANWANG/ };
async function fetchGroup(g) {
  if (g === 'taiwan') return taiwanGroup();   // 台灣的衛星:由預抓檔 taiwan.json 組成
  if (GP_SPLIT[g]) {   // 網路星座:從「全部活躍衛星」的預抓檔依名稱挑出來
    const all = await fetchGroup('active'), L = all.tle.split(/\r?\n/), out = []; for (let i = 0; i + 2 < L.length; i += 3) if (GP_SPLIT[g].test(L[i])) out.push(L[i], L[i + 1], L[i + 2]);
    return { tle: out.join('\n'), cat: all.cat || [] };
  }
  const hit = await idbGet('grp_' + g);
  if (hit && Date.now() - hit.t < 2 * 3600e3) return hit.d;
  let stale = null, res = null;
  try { // ① 預先抓取的資料(每 3 小時更新一次)
    const r = await fetch(GP_BASE + g + '.json');
    if (r.ok) {
      const j = await r.json();
      const d = { tle: j.tle, cat: expandSc(j.sc) };
      if (Date.now() - Date.parse(j.updated) < 24 * 3600e3) res = d; else stale = d;   // GitHub 的排程常延遲數小時,TLE 一天內誤差仍很小
    }
  } catch {}
  if (!res) { // ② 直接向 CelesTrak 要
    try {
      const [tle, cat] = await Promise.all([fetchTLE(g), fetchSatcat(g).catch(() => [])]);
      res = { tle, cat };
    } catch (e) {
      if (stale) res = stale; // 即時資料抓不到時,寧可用舊一點的預抓資料
      else throw e;
    }
  }
  idbSet('grp_' + g, { t: Date.now(), d: res });
  return res;
}
const fetchTLE = (g) => fetchCached('tle_' + g, `https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`, false);
const fetchSatcat = (g) => fetchCached('sc_' + g, `https://celestrak.org/satcat/records.php?GROUP=${g}&FORMAT=json`, true, 24 * 3600e3);

function classify(rec) {
  const per = (2 * Math.PI) / rec.no;
  if (rec.ecco > 0.25) return 'HEO';
  if (per < 128) return 'LEO';
  if (per < 1300) return 'MEO';
  if (per <= 1500) return 'GEO';
  return 'HEO';
}

function addSats(k, text) {
  const L = text.split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean);
  let n = 0;
  for (let i = 0; i + 2 < L.length; i += 3) {
    const [name, l1, l2] = [L[i].trim(), L[i + 1], L[i + 2]];
    if (!l1.startsWith('1 ') || !l2.startsWith('2 ')) { i -= 2; continue; }
    const raw = l1.substring(2, 7).trim();
    const id = isNaN(+raw) ? raw : String(+raw);
    let s = satMap.get(id);
    if (!s) {
      const rec = satellite.twoline2satrec(l1, l2);
      if (rec.error) continue;
      const cls = classify(rec);
      const yr = rec.epochyr < 57 ? 2000 + rec.epochyr : 1900 + rec.epochyr;
      const iy = +l1.substring(9, 11);
      s = {
        name, rec, cls, id, groups: new Set(), color: COLORS[cls], meta: null,
        intl: l1.substring(9, 17).trim(), year: isNaN(iy) ? 0 : (iy < 57 ? 2000 + iy : 1900 + iy),
        epoch: new Date(Date.UTC(yr, 0, 1) + (rec.epochdays - 1) * 86400000),
        cart: new C.Cartesian3(), trail: null, vis: false, ok: false,
      };
      s.point = satPoints.add({ position: s.cart, pixelSize: 3, color: s.color, id: s, show: false, scaleByDistance: new C.NearFarScalar(3e6, 1.7, 3.5e7, 0.9) }); satDot(s);
      satMap.set(id, s);
    }
    s.groups.add(k);
    n++;
  }
  return n;
}
function mergeCat(arr) {
  for (const r of arr || []) { const s = satMap.get(String(r.NORAD_CAT_ID)); if (s) s.meta = r; }
}

/* ---------------- 太空站的艙段與停靠中的太空船 ----------------
 * 目錄裡每個艙段、每艘停靠的太空船都有自己的編號與軌道資料,更新時間不同,算出來會差幾百公尺,看起來像太空站旁邊有別的衛星。
 * 所以併回太空站:s.dock = 太空站本體,不單獨畫、不算數量,選到它就帶去太空站。艙段是固定的;太空船用軌道判斷,離開後自動恢復 */
const DOCK_HOST = { 25544: ['國際太空站', 'the International Space Station'], 48274: ['天宮太空站', 'the Tiangong space station'] };
const DOCK_MOD = { 36086: ['25544', '探索號(Poisk)', 'Poisk'], 49044: ['25544', '科學號(Nauka)', 'Nauka'], 53239: ['48274', '問天艙', 'Wentian'], 54216: ['48274', '夢天艙', 'Mengtian'] };
const DOCK_SHIP = [[/PROGRESS/, '進步號'], [/SOYUZ/, '聯盟號'], [/(CREW |CARGO )?DRAGON/, '飛龍號'], [/CYGNUS/, '天鵝座號'], [/STARLINER/, '星際飛機'], [/HTV/, '日本貨運太空船'], [/DREAM ?CHASER|TENACITY/, '追夢者號'], [/SHENZHOU/, '神舟'], [/TIANZHOU/, '天舟'], [/MENGZHOU/, '夢舟']];
const DOCK_KM = 5;
let dockN = 0;
function dockNear(s, h) {   // 現在與 90 分鐘後都貼在旁邊才算
  if (Math.abs(s.rec.inclo - h.rec.inclo) > 0.004 || Math.abs(s.rec.no / h.rec.no - 1) > 0.002) return false;
  return [0, 54e5].every((d) => { const t = new Date(Date.now() + d), a = satellite.propagate(s.rec, t).position, b = satellite.propagate(h.rec, t).position; return a && b && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < DOCK_KM; });
}
function dockSync() {
  if (dockN === satMap.size) return; dockN = satMap.size;
  for (const id in DOCK_HOST) {
    const h = satMap.get(id); if (!h) continue;
    for (const s of satMap.values()) if (s !== h) { if (DOCK_MOD[s.id]?.[0] === id || (!/ DEB\b|R\/B/.test(s.name) && DOCK_SHIP.some((x) => x[0].test(s.name)) && dockNear(s, h))) s.dock = h; else if (s.dock === h) s.dock = null; }
  }
}
const dockHostId = (id) => DOCK_MOD[id]?.[0] || satMap.get(String(id))?.dock?.id || null;
const dockName = (s) => { const m = DOCK_MOD[s.id]; if (m) return tx(m[1], m[2]); const x = DOCK_SHIP.find((r) => r[0].test(s.name)); return x && lang === 'zh' ? x[1] + ' ' + s.name.replace(x[0], '').replace(/ *\(.*\)/, '').replace(/^[\s-]+/, '').replace(/^(MS|NG)[\s-]*(\d)/, '$1-$2') : s.name; };
const dockTell = (id, name) => { const h = DOCK_HOST[dockHostId(id)], m = !!DOCK_MOD[id]; setStatus(tx(`${name}${m ? '是' + h[0] + '的艙段' : '正停靠在' + h[0]},已帶你到太空站`, `${name} is ${m ? 'a module of' : 'docked at'} ${h[1]}; showing the station`), 6000); };
function dockHtml(s) {      // 太空站資訊卡:艙段與停靠中的太空船
  if (!DOCK_HOST[s.id]) return ''; const L = [...satMap.values()].filter((o) => o.dock === s), mod = L.filter((o) => DOCK_MOD[o.id]), ship = L.filter((o) => !DOCK_MOD[o.id]); if (!L.length) return '';
  const row = (k, a) => (a.length ? `<dt>${esc(k)}</dt><dd>${a.map((o) => esc(dockName(o))).join(tx('、', ', '))}</dd>` : '');
  return `<div class="sec"><h3>${esc(tx('艙段與停靠的太空船', 'Modules and docked ships'))}</h3><dl>${row(tx('艙段', 'Modules'), mod)}${row(tx('正在停靠', 'Docked now'), ship)}</dl><small class="muted">${esc(tx('只列目錄裡有自己編號與軌道資料的,可能不完整。停靠是推算的:軌道一直貼在太空站旁 5 公里內。', 'Only objects with their own catalogue entry and orbit data, so this may be incomplete. “Docked” is inferred: the orbit stays within 5 km of the station.'))}</small></div>`;
}

async function loadLayer(k) {
  const st = layerState[k];
  if (st.loading || st.loaded) return;
  st.loading = true; renderLayers();
  setStatus(t('loading_tle'));
  try {
    const { tle, cat } = await fetchGroup(k);
    st.n = addSats(k, tle);
    mergeCat(cat);
    st.loaded = true;
    setStatus();
  } catch (e) {
    st.on = false;
    setStatus(t('err_celestrak', { m: e.message }), 8000);
  }
  st.loading = false;
  renderLayers();
}

async function toggleLayer(k, on) {
  layerState[k].on = on;
  if (on && !layerState[k].loaded) await loadLayer(k);
  applyVisibility();
}

// 依 NORAD 編號載入單顆衛星(搜尋或分享連結用)
const satKey = (id) => (isNaN(+id) ? String(id).toUpperCase() : String(+id));   // 新編號(>99999)用 Alpha-5,例如 A1527 = 101527
const a5num = (k) => 'ABCDEFGHJKLMNPQRSTUVWXYZ'.indexOf(k[0]) * 10000 + 100000 + +k.slice(1);
async function loadSingle(id) {
  const dh = dockHostId(isNaN(+id) ? id : String(+id)); if (dh) { const d = satMap.get(String(+id)); dockTell(+id, d ? dockName(d) : tx(DOCK_MOD[+id][1], DOCK_MOD[+id][2])); const h = satMap.get(dh); return h && h.vis ? h : loadSingle(dh); }
  if (isNaN(+id)) {                                             // 沒有 TLE,改用 OMM(JSON)轉成 TLE
    const key = satKey(id), n = a5num(key);
    const js = await fetchCached('omm_c' + n, `https://celestrak.org/NORAD/elements/gp.php?CATNR=${n}&FORMAT=json`, true, 3600e3);
    if (!Array.isArray(js) || !js.length) throw new Error('not found');
    addSats('custom', js.map((o) => ommToTle(o).join('\n')).join('\n'));
    applyVisibility();
    return satMap.get(key);
  }
  id = String(+id);
  const tx = await fetchCached('tle_c' + id, `https://celestrak.org/NORAD/elements/gp.php?CATNR=${id}&FORMAT=tle`, false, 3600e3);
  addSats('custom', tx);
  try { mergeCat(await fetchCached('sc_c' + id, `https://celestrak.org/satcat/records.php?CATNR=${id}&FORMAT=json`, true, 24 * 3600e3)); } catch {}
  applyVisibility();
  return satMap.get(id);
}

/* ---------------- 篩選、可見性、著色 ---------------- */
function passes(s, ignoreOrbit, ignoreCountry) {
  if (s.dock) return false;
  let any = false;
  for (const g of s.groups) if (layerState[g]?.on) { any = true; break; }
  if (!any) return false;
  if (!ignoreOrbit && !filters.orbits[s.cls]) return false;
  const m = s.meta;
  if (!ignoreCountry && filters.country && m?.OWNER !== filters.country) return false;
  if (filters.type && m?.OBJECT_TYPE !== filters.type) return false;
  if (filters.from && s.year < filters.from) return false;
  if (filters.to && s.year > filters.to) return false;
  if (filters.starShell && s.name.startsWith('STARLINK') && starShellKey(s) !== filters.starShell) return false;
  return true;
}
function colorOf(s) {
  if (colorMode === 'type') return TYPE_COLORS[s.meta?.OBJECT_TYPE] || COLORS[s.cls];
  if (colorMode === 'group') {
    for (const g of GROUPS) if (s.groups.has(g.k) && layerState[g.k].on) return C.Color.fromCssColorString(g.color);
  }
  return COLORS[s.cls];
}

function applyVisibility() {
  dockSync();
  active = [];
  const cc = { LEO: 0, MEO: 0, GEO: 0, HEO: 0 }, owners = {}, pool = {};
  for (const s of satMap.values()) {
    if (passes(s, true, true)) { const o = s.meta?.OWNER || 'UNK'; pool[o] = (pool[o] || 0) + 1; }
    const base = passes(s, true, false);
    if (base) cc[s.cls]++;
    const vis = base && filters.orbits[s.cls];
    s.vis = vis;
    if (vis) {
      active.push(s);
      const o = s.meta?.OWNER || 'UNK'; owners[o] = (owners[o] || 0) + 1;
      s.color = colorOf(s);
      if (s !== selected) satDot(s);
    } else {
      s.point.show = false; s.ok = false;
      if (s.trail) { lines.remove(s.trail); s.trail = null; }
    }
  }
  stats = { cc, owners, pool };
  if (selected && !selected.vis) select(null);
  renderLayers(); renderLegend(); renderFilterOptions();
  update(true);
  scheduleHash();
}

/* ---------------- 位置更新 ---------------- */
function eciToCart(p, gmst, out) {
  const c = Math.cos(gmst), sn = Math.sin(gmst);
  out.x = (p.x * c + p.y * sn) * 1e3;
  out.y = (-p.x * sn + p.y * c) * 1e3;
  out.z = p.z * 1e3;
  return out;
}

let updCur = -1;
function update(force) {
  const now = performance.now();
  const interval = active.length > 3000 ? 1000 : active.length > 800 ? 400 : 100;
  const many = !force && active.length > 800;
  if (!many && !force && now - lastUpd < interval) return;
  if (many && updCur < 0 && now - lastUpd < interval) return;      // 上一輪已算完,等下一輪
  if (updCur < 0 || !many) lastUpd = now;
  const date = C.JulianDate.toDate(viewer.clock.currentTime);
  const gmst = satellite.gstime(date);

  // 衛星很多時(星鏈、全部衛星)一次算完會卡一下:每一幀只算約 5 毫秒,分幾幀輪完
  let i0 = many ? Math.max(0, updCur) : 0; const t0 = performance.now(); updCur = -1;
  for (; i0 < active.length; i0++) {
    if (many && (i0 & 63) === 63 && performance.now() - t0 > 5) { updCur = i0; break; }
    const s = active[i0];
    const pv = satellite.propagate(s.rec, date);
    if (!pv.position) { s.point.show = false; s.ok = false; continue; }
    eciToCart(pv.position, gmst, s.cart);
    s.point.position = s.cart;
    s.point.show = !farHidden(s);
    s.ok = true;
  }
  if (updCur >= 0) return;      // 這一輪還沒算完

  observerTick(date, gmst);

  // 軌跡:一次全部重算會每秒卡一下(幾百條線 × 每條 25 次軌道計算 + 更新線條),
  // 所以平常分批更新(每次約 1/10 的衛星,大約一秒輪完一圈),只有圖層/時間大幅改變時才一次全部重算
  const trailOn = $('#optTrails').checked && trailMode !== 'sel' && active.length <= TRAIL_MAX;
  const refreshTrail = (s) => {
    const want = s !== selected && trailOn && s.ok && !farHidden(s);   // 選取的那顆由 updateOrbit() 畫
    if (want) {
      const pts = trailPoints(s, date, gmst);
      if (pts.length > 1) {
        if (!s.trail) s.trail = lines.add({ positions: pts, width: innerWidth <= 760 ? 1.6 : 2.2, material: satTrailMat(trailColor(s)) });
        else { s.trail.positions = pts; s.trail.material.uniforms.color = trailColor(s); }
      }
    } else if (s.trail) { lines.remove(s.trail); s.trail = null; }
  };
  if (force) {
    for (const s of active) refreshTrail(s);
    trailCursor = 0;
  } else if (active.length) {
    const batch = Math.min(active.length, Math.max(6, Math.ceil(active.length / 10)));
    for (let k = 0; k < batch; k++) refreshTrail(active[trailCursor++ % active.length]);
  }
  $('#status').textContent = statusText(date);
}

function updateFarVisibility() {
  const h = viewer.camera.positionCartographic.height;
  const ts = $('#toSolar'); if (ts) ts.classList.toggle('show', h > MAX_ZOOM * 0.8);   // 拉到最遠:提示可以進太陽系
  // 拉遠後滾輪每一格的縮放幅度要小:1,000 萬公里以下維持預設(5),5,000 萬以上降到 2.5,中間依對數平滑過渡
  const zt = Math.min(1, Math.max(0, Math.log(h / 1e7) / Math.log(5)));
  const zf = 5 - 2.5 * zt;
  if (Math.abs(zf - zoomFactorNow) > 0.05) { zoomFactorNow = zf; viewer.scene.screenSpaceCameraController._zoomFactor = zf; }
  const hs = h > HIDE_SAT_H || OP.on, hp = h > HIDE_SITE_H || OP.on || !sitesOn();
  if (hs !== satsHidden) { satsHidden = hs; satPoints.show = !hs; lines.show = !hs; }
  const changed = new Set();
  for (const k in HIDE_BY_ORBIT) {
    const T = HIDE_BY_ORBIT[k];
    const a = h <= T * FADE_START ? 1 : h >= T ? 0 : 1 - (h - T * FADE_START) / (T * (1 - FADE_START));
    const qa = Math.round(a * 20) / 20;
    if (qa !== orbAlpha[k]) { orbAlpha[k] = qa; changed.add(k); }
  }
  if (changed.size) {
    for (const s of active) {
      if (!changed.has(s.cls)) continue;
      if (s !== selected) satDot(s);
      if (s.ok) s.point.show = !farHidden(s);
      if (s.trail && s !== selected) s.trail.material.uniforms.color = trailColor(s);
    }
  }
  if (hp !== sitesHidden) { sitesHidden = hp; sites.forEach((x) => (x.entity.show = !hp)); padsShow(!hp); }
  if (hs) selLabel.show = false; else if (selected) selLabel.show = true;
}

function trailPoints(s, date, gmst) {
  const per = (2 * Math.PI) / s.rec.no;
  const span = per * 0.25, n = 24, pts = [], eci = [];
  for (let k = n; k >= 0; k--) {
    const tm = new Date(date.getTime() - (k * span * 60000) / n);
    const pv = satellite.propagate(s.rec, tm);
    if (pv.position) { eci.push(pv.position); pts.push(eciToCart(pv.position, gmst, new C.Cartesian3())); }
  }
  s.eci = eci; return pts;
}

/* 選取的衛星:尾巴(過去 1/4 圈)與白色軌道線(未來 3/4 圈),放在自己的線組 selLines,每一格都重算。
 * 鏡頭跟著衛星每秒跑 7.7 公里,線如果每秒才更新一次,拉近時會落後十幾公里、看起來亂抖。
 * 越靠近衛星點越密(0.25、0.5、1、2…64 秒),線才會真的穿過衛星;64 秒以外的點每 10 秒重算一次。 */
const ORB_NEAR = [0, 0.25, 0.5, 1, 2, 4, 8, 16, 32, 64];
const eciAt = (s, ms) => satellite.propagate(s.rec, new Date(ms)).position || null;
function updateOrbit(date, gmst) {
  const s = selected, now = date.getTime(), per = (2 * Math.PI / s.rec.no) * 60000;
  if (!orbit || orbit.sat !== s || Math.abs(now - orbit.t) > 10000) {
    if (!orbit) orbit = { trail: selLines.add({ width: 4, material: satTrailMat(trailColor(s), 0.8) }), line: selLines.add({ width: 1.4, material: C.Material.fromType('Color', { color: C.Color.WHITE.withAlpha(0.42) }) }) };
    const far = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => eciAt(s, now + a + ((b - a) * k) / n));
    orbit.sat = s; orbit.t = now; orbit.back = far(-per * 0.25, -76000, 60); orbit.fwd = far(76000, per * 0.76, 180); orbit.trail.material.uniforms.color = trailColor(s);
  }
  const near = (sg) => ORB_NEAR.map((k) => eciAt(s, now + sg * k * 1000)), fix = (a) => a.filter(Boolean).map((p) => eciToCart(p, gmst, new C.Cartesian3()));
  orbit.trail.positions = fix([...orbit.back, ...near(-1).reverse()]);
  orbit.line.positions = fix([...near(1), ...orbit.fwd]);
}
/* 鏡頭附近(3,000 公里內,最多 200 顆)的衛星:小點和尾巴的頭每一格都跟上。其餘的每 0.1~1 秒更新一次就看不出來 */
let nearSats = [], nearAt = 0;
function dropOrbit() { if (orbit) { selLines.removeAll(); orbit = null; } }
function updateNear(date, gmst) {
  const now = performance.now(), cam = viewer.camera.positionWC;
  if (now - nearAt > 500) {
    nearAt = now; const L = [];
    for (const s of active) if (s.ok && s !== selected) { const d = C.Cartesian3.distanceSquared(s.cart, cam); if (d < 9e12) L.push([d, s]); }
    nearSats = L.sort((a, b) => a[0] - b[0]).slice(0, 200).map((x) => x[1]);
  }
  for (const s of nearSats) {
    const p = satellite.propagate(s.rec, date).position; if (!p) continue;
    eciToCart(p, gmst, s.cart); s.point.position = s.cart;
    if (s.trail && s.eci) s.trail.positions = [...s.eci.slice(0, -1).map((q) => eciToCart(q, gmst, new C.Cartesian3())), C.Cartesian3.clone(s.cart)];
  }
}

/* ---------------- 選取 / 資訊面板 ---------------- */
function select(s, opt = {}) {
  if (s && s.dock) { const h = s.dock; dockTell(s.id, dockName(s)); if (!h.vis) { loadSingle(h.id).then((x) => x && select(x, opt)).catch(() => {}); return; } s = h; }
  const prev = selected;
  selected = s; if (prev) satDot(prev);
  observerSelectionChanged(s);
  modelSelectionChanged(s);
  dropOrbit();
  if (!s) {
    setFollow(false); selLabel.show = false;
    if (infoCtx?.kind === 'sat') { infoCtx = null; $('#info').classList.add('hidden'); }
    scheduleHash();
    return;
  }
  satDot(s);
  selLabel.text = s.name; selLabel.show = true;
  infoCtx = { kind: 'sat', s };
  renderInfo();
  update(true);
  if (innerWidth > 760 && innerWidth <= 900 && s !== prev) uxSetLeft(false);   // 平板直向放不下兩張面板:先收起左欄,才看得到地球
  if (!opt.noFollow && s !== prev) flyToSat(s);   // 點選衛星就飛過去並自動跟隨
  if (typeof uxFollowSync === 'function') uxFollowSync();
  scheduleHash();
}

function renderInfo() {
  if (!infoCtx) return;
  if (infoCtx.kind === 'sat') showSatPanel(infoCtx.s);
  else if (infoCtx.kind === 'launch') showLaunchPanel(infoCtx.l, true);
  else if (infoCtx.kind === 'astro') showAstro(infoCtx.p, true);
  else showSitePanel(infoCtx.s, true);
}

function sizeLabel(rcs) {
  if (rcs == null || rcs === '') return '–';
  const v = +rcs;
  return `${v.toFixed(2)} m² (${t(v < 0.1 ? 'sz_s' : v < 1 ? 'sz_m' : 'sz_l')})`;
}

let satTechOpen = false;            // 「軌道與識別資料」展開狀態:換一顆衛星時沿用
const satLap = (s) => { const m = (2 * Math.PI) / s.rec.no; return m < 180 ? tx(`${Math.round(m)} 分`, `${Math.round(m)} min`) : tx(`${(m / 60).toFixed(1)} 時`, `${(m / 60).toFixed(1)} h`); };
function showSatPanel(s) {
  const n = s.rec.no / 60, a = Math.cbrt(MU / (n * n));
  const peri = a * (1 - s.rec.ecco) - RE, apo = a * (1 + s.rec.ecco) - RE;
  const age = (Date.now() - s.epoch) / 86400000;
  const m = s.meta;
  const near = active.filter((o) => o !== s && o.ok && C.Cartesian3.distance(o.cart, s.cart) < 3000).slice(0, 14);
  const purposes = [...new Set(GROUPS.filter((g) => s.groups.has(g.k) && g.k !== 'active').map((g) => pick(g, 'purpose')))];
  const row = (k, v, note) => `<dt${glossAttr(k)}>${t(k)}</dt><dd>${v}${note ? `<small class="gl-note">${esc(note)}</small>` : ''}</dd>`;
  const metaRows = m ? [
    row('p_owner', esc(pair(OWNERS, m.OWNER))),
    row('p_type', esc(pair(OBJTYPES, m.OBJECT_TYPE))),
    row('p_status', esc(pair(OPSSTATUS, m.OPS_STATUS_CODE || '?'))),
    row('p_launch', esc(m.LAUNCH_DATE || '–')),
    row('p_site', esc(pair(LSITES, m.LAUNCH_SITE))),
    row('p_size', esc(sizeLabel(m.RCS))),
  ].join('') : `<dt></dt><dd class="muted">${t('p_no_meta')}</dd>`;
  $('#info').innerHTML = `
    <button class="close" id="closeInfo" aria-label="${esc(tx('關閉', 'Close'))}">${ic('close')}</button>
    <h2>${esc(tnName(s))}</h2>
    <p class="ic-sub"><i style="background:${COLORS[s.cls].toCssColorString()}"></i>${t('o_' + s.cls)}${tnName(s) !== s.name ? ' · ' + esc(s.name) : ''}</p>
    <div class="sat-key">
      <div class="ic-lead"><b id="lv-alt">–</b><em>${esc(tx('公里', 'km'))}</em><small>${esc(tx('離地面的高度', 'above the ground'))}</small></div>
      <div class="ic-three"><div><b id="lv-spd">–</b><small>${esc(tx('公里 / 秒', 'km per second'))}</small></div>
      <div><b>${esc(satLap(s))}</b><small>${esc(tx('繞地球一圈', 'per orbit'))}</small></div>
      ${nextPassTile(s)}</div>
    </div>
    ${age > 30 ? `<div class="warn">${ic('warn', 'tiny')} ${t('tle_old')}</div>` : ''}
    <div class="row sat-acts">
      <button class="btn${following ? ' on' : ''}" id="followBtn">${following ? t('unfollow') : t('follow')}</button>
      <button class="btn" id="flyBtn">${t('fly')}</button>
    </div>
    ${satMissionHtml()}
    ${passSectionHtml(s)}
    ${dockHtml(s)}
    <div class="sec"><h3>${t('p_live')}</h3>
      <dl>
        <dt>${t('p_lat')}</dt><dd id="lv-lat">–</dd>
        <dt>${t('p_lon')}</dt><dd id="lv-lon">–</dd>
        ${obsLiveRowsHtml()}
      </dl>
      <div class="srcnote">${ic('info', 'tiny')} ${esc(tx(`依 CelesTrak 軌道資料(${age < 1 ? Math.round(age * 24) + ' 小時' : age.toFixed(1) + ' 天'}前)以 SGP4 推算;資料越舊誤差越大,一般每天增加數公里`, `Computed with SGP4 from CelesTrak orbital data (${age < 1 ? Math.round(age * 24) + ' h' : age.toFixed(1) + ' d'} old); error grows by a few km per day`))}</div>
    </div>
    <details class="sat-tech"${satTechOpen ? ' open' : ''}><summary>${esc(tx('軌道與識別資料', 'Orbit & identification'))}</summary>
    <dl>
      ${row('p_norad', esc(s.id))}
      ${row('p_intl', esc(s.intl))}
      ${metaRows}
      ${row('p_purpose', esc(purposes.join(' / ') || '–'))}
      ${row('p_incl', (s.rec.inclo / D2R).toFixed(2) + '°', inclNote(s.rec.inclo / D2R))}
      ${row('p_period', ((2 * Math.PI) / s.rec.no).toFixed(1) + ' ' + t('min'), periodNote(s.rec.no, a))}
      ${row('p_pa', peri.toFixed(0) + ' / ' + apo.toFixed(0) + ' km', altNote((peri + apo) / 2))}
      ${row('p_ecc', s.rec.ecco.toFixed(5))}
      ${row('p_tle', s.epoch.toISOString().slice(0, 10))}
    </dl>
    </details>
    ${typeof emNoteHtml === 'function' ? emNoteHtml(s) : ''}
    ${near.length ? `<div class="sec"><h3>${t('colocated', { n: near.length })}</h3><div class="chips">${near.map((o) => `<button class="chip" data-id="${esc(o.id)}">${esc(o.name)}</button>`).join('')}</div><small class="muted">${t('colocated_hint')}</small></div>` : ''}
    <button class="btn" id="cmpBtn">${t('cmp_add')}</button>
    <div class="links">
      <a target="_blank" rel="noopener" href="https://celestrak.org/satcat/records.php?CATNR=${encodeURIComponent(s.id)}">${t('link_cel')}</a>
      <a target="_blank" rel="noopener" href="https://www.n2yo.com/satellite/?s=${encodeURIComponent(s.id)}">N2YO</a>
    </div>`;
  $('#info').classList.remove('hidden');
  $('#closeInfo').onclick = () => { select(null); restoreView(); };
  $('#info').querySelectorAll('.chip').forEach((c) => (c.onclick = () => { const o = satMap.get(c.dataset.id); if (o) select(o); }));
  $('#flyBtn').onclick = () => flyToSat(s);
  $('#followBtn').onclick = () => setFollow(!following);
  $('#cmpBtn').onclick = () => cmpAdd(s);
  $('#info .sat-tech').ontoggle = (e) => { satTechOpen = e.target.open; };
  fillSatMission(s);
  bindSatPasses(s);
}

/* ---------------- 圖片(Wikipedia)與示意圖 ---------------- */
// 常見衛星/太空船 → Wikipedia 條目(精確對應,找不到再以名稱搜尋)
const SAT_WIKI = [
  [/^ISS\b|ZARYA|UNITY|ZVEZDA|POISK|NAUKA/i, 'International Space Station'],
  [/^CSS\b|TIANHE|WENTIAN|MENGTIAN/i, 'Tiangong space station'],
  [/SHENZHOU|^SZ-\d/i, 'Shenzhou (spacecraft)'], [/TIANZHOU/i, 'Tianzhou (spacecraft)'],
  [/PROGRESS/i, 'Progress (spacecraft)'], [/SOYUZ/i, 'Soyuz (spacecraft)'],
  [/CREW DRAGON|CREW-\d|ENDEAVOUR|RESILIENCE|ENDURANCE|FREEDOM|GRACE/i, 'SpaceX Dragon 2'],
  [/CARGO DRAGON|CRS-\d/i, 'SpaceX Dragon 2'], [/CYGNUS/i, 'Cygnus (spacecraft)'],
  [/^HST\b/i, 'Hubble Space Telescope'], [/STARLINK/i, 'Starlink'], [/ONEWEB/i, 'OneWeb satellite constellation'],
  [/IRIDIUM/i, 'Iridium satellite constellation'], [/NAVSTAR|GPS BIIR|GPS BIIF|GPS III/i, 'Global Positioning System'],
  [/GALILEO/i, 'Galileo (satellite navigation)'], [/BEIDOU/i, 'BeiDou'], [/GLONASS/i, 'GLONASS'],
  [/GOES/i, 'Geostationary Operational Environmental Satellite'], [/HIMAWARI/i, 'Himawari (satellite)'],
  [/FENGYUN|^FY-/i, 'Fengyun'], [/LANDSAT/i, 'Landsat program'], [/^TERRA$/i, 'Terra (satellite)'], [/^AQUA$/i, 'Aqua (satellite)'],
  [/^NOAA \d/i, 'Polar Operational Environmental Satellites'], [/FORMOSAT|FORMOSA|FUWEI/i, 'FORMOSAT-5'],
  [/TIANGONG/i, 'Tiangong space station'], [/SENTINEL/i, 'Copernicus Programme'],
];
const wikiCache = new Map();
async function wikiLookup(key, direct, match) {
  const ck = (direct ? 'd:' : 's:') + key;
  if (wikiCache.has(ck)) return wikiCache.get(ck);
  let res = null;
  try {
    if (direct) {
      const r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(key.replace(/ /g, '_')));
      if (r.ok) {
        const j = await r.json();
        if (j.thumbnail) res = { src: j.thumbnail.source, title: j.title, url: j.content_urls?.desktop?.page, extract: j.extract };
      }
    } else {
      const r = await fetch('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5&prop=pageimages%7Cextracts%7Cinfo&inprop=url&piprop=thumbnail&pithumbsize=640&exintro=1&explaintext=1&exsentences=2&gsrsearch=' + encodeURIComponent(key));
      const j = await r.json();
      const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
      const hit = pages.find((p) => p.thumbnail && match(p));
      if (hit) res = { src: hit.thumbnail.source, title: hit.title, url: hit.fullurl, extract: hit.extract };
    }
  } catch {}
  wikiCache.set(ck, res);
  return res;
}
const bigToken = (name) => (name.replace(/\(.*?\)/g, ' ').match(/[A-Za-z]{4,}/g) || []).sort((a, b) => b.length - a.length)[0]?.toLowerCase();

function showPhoto(r, ctxCheck) {
  const box = $('#photo');
  if (!r || !box || !ctxCheck()) return;
  box.innerHTML = `<img src="${esc(r.src)}" alt="${esc(r.title)}" referrerpolicy="no-referrer">
    <div class="cap">${esc(r.title)} · <a target="_blank" rel="noopener" href="${esc(r.url || '#')}">Wikipedia</a></div>` +
    (lang === 'en' && r.extract ? `<div class="ext">${esc(r.extract)}</div>` : '');
  box.querySelector('img').onerror = () => { if (ctxCheck()) { $('#photo').innerHTML = ''; } };
  if (lang === 'zh' && r.title) {
    wikiZhExtract(r.title).then((z) => {
      if (!z || !ctxCheck() || lang !== 'zh' || !$('#photo')) return;
      $('#photo').insertAdjacentHTML('beforeend', `<div class="ext">${esc(z.text)} <a target="_blank" rel="noopener" href="${esc(z.url)}">${t('wiki_zh_src')}</a></div>`);
    });
  }
}
async function loadSatPhoto(s) {
  const rule = SAT_WIKI.find(([re]) => re.test(s.name));
  let r = null;
  if (rule) r = await wikiLookup(rule[1], true);
  else if (!['R/B', 'DEB'].includes(s.meta?.OBJECT_TYPE)) {
    const tok = bigToken(s.name);
    if (tok) r = await wikiLookup(s.name.replace(/\(.*?\)/g, ' ').trim() + ' satellite', false, (p) => ((p.title || '') + ' ' + (p.extract || '')).toLowerCase().includes(tok));
  }
  showPhoto(r, () => infoCtx?.kind === 'sat' && infoCtx.s === s);
}
async function loadSitePhoto(s) {
  const tok = bigToken(s.nameEn || s.name);
  if (!tok) return;
  const r = await wikiLookup((s.nameEn || s.name) + ' launch site', false, (p) => (p.title || '').toLowerCase().includes(tok));
  showPhoto(r, () => infoCtx?.kind === 'site' && infoCtx.s === s);
}

function satIcon(s) {
  const g = s.groups, ty = s.meta?.OBJECT_TYPE;
  const kind = /^ISS\b|ZARYA|^CSS\b|TIANHE|WENTIAN|MENGTIAN/i.test(s.name) || g.has('stations') ? 'station'
    : ty === 'R/B' ? 'rocket' : ty === 'DEB' ? 'debris'
    : ['gps-ops', 'galileo', 'beidou', 'glo-ops'].some((k) => g.has(k)) ? 'nav'
    : ['weather', 'resource', 'science'].some((k) => g.has(k)) ? 'eo'
    : ['starlink', 'oneweb', 'kuiper', 'qianfan', 'hulianwang', 'geo'].some((k) => g.has(k)) ? 'comms' : 'generic';
  const panel = (x, y, w = 62, h = 34) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1e3a8a" stroke="#60a5fa"/>` +
    [1, 2, 3].map((i) => `<line x1="${x + (w * i) / 4}" y1="${y}" x2="${x + (w * i) / 4}" y2="${y + h}" stroke="#60a5fa" stroke-width=".6"/>`).join('');
  const stars = [[20, 20], [60, 150], [110, 30], [250, 24], [290, 140], [210, 160], [160, 12], [300, 70], [30, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#cbd5e1"/>`).join('');
  let art = '';
  const gold = '#d4a017', gray = '#94a3b8';
  if (kind === 'station') {
    art = `<line x1="40" y1="90" x2="280" y2="90" stroke="${gray}" stroke-width="3"/>` +
      panel(48, 40, 40, 30) + panel(48, 110, 40, 30) + panel(232, 40, 40, 30) + panel(232, 110, 40, 30) +
      `<rect x="112" y="76" width="96" height="28" rx="12" fill="#e2e8f0" stroke="${gray}"/>` +
      `<rect x="150" y="56" width="20" height="20" fill="#cbd5e1"/><rect x="150" y="104" width="20" height="20" fill="#cbd5e1"/>`;
  } else if (kind === 'rocket') {
    art = `<rect x="80" y="72" width="140" height="36" rx="4" fill="#e2e8f0" stroke="${gray}"/><rect x="80" y="72" width="30" height="36" fill="#f97316"/>` +
      `<polygon points="220,78 250,68 250,112 220,102" fill="#475569"/><circle cx="196" cy="90" r="6" fill="${gray}"/>`;
  } else if (kind === 'debris') {
    art = [[90, 70, 30], [160, 110, 22], [210, 60, 18], [130, 40, 14], [240, 105, 26]].map(([x, y, r], i) =>
      `<polygon points="${x},${y - r} ${x + r},${y + r / 2} ${x - r * 0.6},${y + r}" fill="${i % 2 ? '#64748b' : '#94a3b8'}" transform="rotate(${i * 37} ${x} ${y})"/>`).join('');
  } else {
    const dish = kind === 'comms' ? `<line x1="160" y1="62" x2="160" y2="46" stroke="${gray}" stroke-width="2"/><path d="M135 46 Q160 24 185 46 Z" fill="#e2e8f0" stroke="${gray}"/>` : '';
    const lens = kind === 'eo' ? `<circle cx="160" cy="90" r="13" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/><circle cx="160" cy="90" r="5" fill="#38bdf8"/>` : '';
    const ants = kind === 'nav' ? [140, 152, 164, 176].map((x) => `<rect x="${x}" y="112" width="8" height="10" fill="#e2e8f0"/>`).join('') : '';
    art = `<line x1="108" y1="90" x2="60" y2="90" stroke="${gray}" stroke-width="3"/><line x1="212" y1="90" x2="260" y2="90" stroke="${gray}" stroke-width="3"/>` +
      panel(8, 70, 54, 40) + panel(258, 70, 54, 40) +
      `<rect x="108" y="62" width="104" height="56" rx="4" fill="${gold}" stroke="#a16207"/>` + dish + lens + ants;
  }
  return `<svg viewBox="0 0 320 180" class="icon" xmlns="http://www.w3.org/2000/svg"><rect width="320" height="180" fill="#0b1226"/>${stars}${art}</svg>`;
}

function updateSelected(date, gmst) {
  const s = selected;
  const pv = satellite.propagate(s.rec, date);
  if (!pv.position) return;
  const g = satellite.eciToGeodetic(pv.position, gmst);
  const v = pv.velocity;
  eciToCart(pv.position, gmst, s.cart);
  s.point.position = s.cart;
  s.alt = g.height;
  const lat = satellite.degreesLat(g.latitude), lon = satellite.degreesLong(g.longitude);
  const set = (id, tx) => { const e = $(id); if (e) e.textContent = tx; };
  set('#lv-lat', Math.abs(lat).toFixed(3) + '° ' + (lat >= 0 ? 'N' : 'S'));
  set('#lv-lon', Math.abs(lon).toFixed(3) + '° ' + (lon >= 0 ? 'E' : 'W'));
  set('#lv-alt', (g.height < 1e4 ? g.height.toFixed(1) : Math.round(g.height).toLocaleString(locale())));
  set('#lv-spd', Math.hypot(v.x, v.y, v.z).toFixed(2));
  selLabel.position = s.cart;
  observerSelected(s, g, satellite.eciToEcf(pv.position, gmst));
}

/* ---------------- 鏡頭 ---------------- */
function applyFollow() {
  // 鏡頭以衛星為中心(東北天座標系),保留使用者目前的相對位置,所以仍可拖曳旋轉、滾輪縮放
  const cam = viewer.camera;
  const off = C.Cartesian3.clone(cam.position);
  cam.lookAtTransform(C.Transforms.eastNorthUpToFixedFrame(selected.cart), off);
}
// 記住進入衛星/發射場視角前的鏡頭,按右上角 × 時飛回去
let savedView = null, flyingTo = null, flyingT = 0;
function saveView() {
  if (!savedView && flyingTo && performance.now() - flyingT < 1700) { savedView = flyingTo; return; }   // 正在飛回去的途中又進別的視角:記目的地,不要記半路的姿勢(會對著外太空)
  if (savedView || !C.Matrix4.equals(viewer.camera.transform, C.Matrix4.IDENTITY)) return;
  const c = viewer.camera;
  savedView = { pos: C.Cartesian3.clone(c.positionWC), heading: c.heading, pitch: c.pitch, roll: c.roll };
}
function restoreView() {
  setFollow(false);
  viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);
  if (!savedView) return;
  const v = savedView; savedView = null; flyingTo = v; flyingT = performance.now();
  viewer.camera.flyTo({ destination: v.pos, orientation: { heading: v.heading, pitch: v.pitch, roll: v.roll }, duration: 1.5 });
}
function setFollow(on, keepView) {
  if (on && !selected) return;
  if (on === following) return;
  const cam = viewer.camera;
  if (on && !keepView) saveView();
  cam.cancelFlight();
  if (on && keepView) {      // 從目前鏡頭位置接手跟隨,畫面不跳
    const enu = C.Transforms.eastNorthUpToFixedFrame(selected.cart);
    const off = C.Matrix4.multiplyByPoint(C.Matrix4.inverseTransformation(enu, new C.Matrix4()), cam.positionWC, new C.Cartesian3());
    cam.lookAtTransform(enu, off);
  } else if (on) {
    const range = Math.max(2e6, (selected.alt || 500) * 1e3 * 0.5);
    cam.lookAtTransform(C.Transforms.eastNorthUpToFixedFrame(selected.cart), new C.HeadingPitchRange(0, -0.7, range));
  } else cam.lookAtTransform(C.Matrix4.IDENTITY);
  following = on;
  document.body.classList.toggle('following', on);
  if (typeof uxFollowSync === 'function') uxFollowSync();
  viewer.scene.screenSpaceCameraController.minimumZoomDistance = on ? 3 : 500;   // 跟隨衛星時可以一路拉近到 3 公尺,看得到真實大小的 3D 模型
  const b = $('#followBtn');
  if (b) { b.textContent = on ? t('unfollow') : t('follow'); b.classList.toggle('on', on); }
  scheduleHash();
}
function flyToSat(s) {
  if (following) setFollow(false);
  saveView();
  const range = Math.max(3e6, (s.alt || 500) * 1e3 * 0.8);
  viewer.camera.flyToBoundingSphere(new C.BoundingSphere(s.cart.clone(), 1), {
    offset: new C.HeadingPitchRange(0, -0.6, range), duration: 1.6,
    complete: () => { viewer.camera.lookAtTransform(C.Matrix4.IDENTITY); if (selected === s) setFollow(true, true); },   // 飛到後自動跟隨
    cancel: () => viewer.camera.lookAtTransform(C.Matrix4.IDENTITY),
  });
}

/* ---------------- 發射場 ---------------- */
function addSite(d) {
  const id = 'site-' + sites.length;
  d.launches = d.launches || [];
  d.id = id;
  d.entity = viewer.entities.add({
    id, position: C.Cartesian3.fromDegrees(d.lon, d.lat), show: !sitesHidden,
    point: { pixelSize: 6, color: C.Color.fromCssColorString('#ffd9a0'), outlineColor: C.Color.ORANGE.withAlpha(0.45), outlineWidth: 4, scaleByDistance: new C.NearFarScalar(1e6, 1.3, 4e7, 0.7) },
    label: {
      text: pick(d, 'name'), font: '13px sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK, outlineWidth: 3,
      style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, -20),
      distanceDisplayCondition: new C.DistanceDisplayCondition(0, 7e6),
    },
  });
  siteById[id] = d;
  sites.push(d);
  return d;
}
function addSites() { SITES.forEach((s) => addSite({ ...s })); }

function distKm(la1, lo1, la2, lo2) {
  const p = Math.PI / 180, dLa = (la2 - la1) * p, dLo = (lo2 - lo1) * p;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * p) * Math.cos(la2 * p) * Math.sin(dLo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
function matchSite(l) {
  const pad = l.pad || {};
  const lat = parseFloat(pad.latitude ?? pad.location?.latitude), lon = parseFloat(pad.longitude ?? pad.location?.longitude);
  if (isNaN(lat) || isNaN(lon)) return null;
  let best = null, bd = 1e9;
  for (const s of sites) { const d = distKm(lat, lon, s.lat, s.lon); if (d < bd) { bd = d; best = s; } }
  if (bd <= 60) return best;
  const sea = /\b(sea|ocean|platform|launch location)\b/i.test(pad.name || '');   // 海上發射:位置是資料庫的示意座標,不能和附近的港口基地混在一起
  if (sea) {
    const base = pad.location?.name || '';
    return addSite({ name: pad.name + ' · 海上發射', nameEn: pad.name + ' · sea launch', country: pad.location?.country_code || '', countryEn: pad.location?.country_code || '', lat, lon,
      desc: `隸屬${base}。海上發射的實際位置依每次任務而定,此為資料庫提供的示意座標`, descEn: `Operated from ${base}. Sea-launch positions vary by mission; this is the nominal position from the database` });
  }
  const nm = pad.location?.name || pad.name || t('unknown_site');
  return addSite({ name: nm, nameEn: nm, country: pad.location?.country_code || '', countryEn: pad.location?.country_code || '', lat, lon, desc: pad.name || '', descEn: pad.name || '' });
}

function flyToSite(s, noPanel) {
  setFollow(false);
  saveView();
  viewer.camera.flyTo({
    destination: C.Cartesian3.fromDegrees(s.lon, s.lat, 40000),
    orientation: { heading: 0, pitch: -C.Math.PI_OVER_TWO, roll: 0 }, duration: 2,
  });
  if (!noPanel) showSitePanel(s);
}

function launchCard(l) {
  const net = l.net ? new Date(l.net) : null;
  const when = net ? net.toLocaleString(locale(), { hour12: false, timeZoneName: 'short' }) + ' (' + net.toISOString().slice(0, 16).replace('T', ' ') + ' UTC)' : t('l_tbd');
  let cd = '';
  if (net && net > Date.now()) {
    const m = Math.floor((net - Date.now()) / 60000);
    cd = ` · T-${Math.floor(m / 1440)}${t('d')} ${Math.floor((m % 1440) / 60)}${t('h')} ${m % 60}${t('m')}`;
  }
  const rocket = l.rocket?.configuration?.full_name || l.rocket?.configuration?.name || '';
  const prov = l.launch_service_provider?.name || '';
  const mi = l.mission;
  return `<div class="card click" data-lid="${esc(l.id)}"><b>${esc(l.name)}</b>
    <small>${esc(when)}${cd}</small>
    <small>${t('l_status')}: ${esc(llStatus(l.status))}${prov ? ' · ' + esc(prov) : ''}${rocket ? ' · ' + esc(rocket) : ''}</small>
    ${mi?.type ? `<small>${t('ld_purpose')}: ${esc(llMType(mi.type))}</small>` : ''}
    ${mi?.orbit ? `<small>${t('l_orbit')}: ${esc(llOrbit(mi.orbit))}</small>` : ''}</div>`;
}

function showSitePanel(s, keepCtx) {
  const up = s.launches.filter((l) => l._kind === 'upcoming'), pre = s.launches.filter((l) => l._kind === 'previous');
  $('#info').innerHTML = `
    <button class="close" id="closeInfo" aria-label="${esc(tx('關閉', 'Close'))}">${ic('close')}</button>
    <h2>${esc(pick(s, 'name'))}</h2>
    <span class="tag" style="background:#ffa726">${t('site_tag')}</span>
    <div class="ic-lead"><b>${up.length}</b><em>${esc(tx('次', up.length === 1 ? 'launch' : 'launches'))}</em><small>${esc(tx('已排定的發射', 'scheduled'))}</small></div>
    <div id="photo" class="photo"></div>
    <dl><dt>${t('country')}</dt><dd>${esc(pick(s, 'country'))}</dd>
        <dt>${t('coords')}</dt><dd>${s.lat.toFixed(3)}°, ${s.lon.toFixed(3)}°</dd></dl>
    <div>${esc(pick(s, 'desc'))}</div>
    <div id="siteExtra"></div>
    <div class="sec"><h3>${t('up_n', { n: up.length })}</h3>${up.map(launchCard).join('') || `<div class="empty">${t('none_up')}</div>`}</div>
    <div class="sec"><h3>${t('pre_n', { n: pre.length })}</h3>${pre.map(launchCard).join('') || `<div class="empty">${t('none_pre')}</div>`}</div>`;
  $('#info').classList.remove('hidden');
  $('#closeInfo').onclick = () => { infoCtx = null; $('#info').classList.add('hidden'); restoreView(); };
  if (!keepCtx) infoCtx = { kind: 'site', s };
  $$('#info .card[data-lid]').forEach((c) => (c.onclick = () => showLaunchPanel(launchById[c.dataset.lid])));
  loadSitePhoto(s);
  siteExtras(s);
  if (!keepCtx) {
    setFollow(false);
    if (selected) {
      const was = selected; selected = null; satDot(was); selLabel.show = false;
      dropOrbit();
    }
    infoCtx = { kind: 'site', s };
    scheduleHash();
  }
}

/* ---------------- 發射資訊 (Launch Library 2) ---------------- */
async function fetchLL(kind) {
  const key = 'll_' + kind;
  try {
    const c = JSON.parse(localStorage.getItem(key));
    if (c && Date.now() - c.t < 20 * 60e3) return c.d; // 免費 API 每小時 15 次,快取 20 分鐘
  } catch {}
  const tries = [
    `https://ll.thespacedevs.com/2.3.0/launches/${kind}/?limit=25&mode=normal`,
    `https://ll.thespacedevs.com/2.2.0/launch/${kind}/?limit=25&mode=normal`,
  ];
  for (const u of tries) {
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const d = (await r.json()).results || [];
      try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch {}
      return d;
    } catch {}
  }
  throw new Error('LL');
}

async function loadLaunches() {
  try {
    // 優先讀預先抓取的 data/launches.json(不吃 Launch Library 的每小時 15 次限制);太舊才改打 API
    const st = await loadData('launches');
    const hasData = st && (st.upcoming?.length || st.previous?.length);
    const fresh = hasData && Date.now() - Date.parse(st.updated) < 6 * 3600e3;
    let up, pre, from = 'static';
    if (fresh) { up = st.upcoming; pre = st.previous; }
    else {
      try { [up, pre] = await Promise.all([fetchLL('upcoming'), fetchLL('previous')]); from = 'live'; }
      catch (e) { if (hasData) { up = st.upcoming; pre = st.previous; } else throw e; }
    }
    PC.launchSrc = { from, updated: st?.updated };
    for (const [kind, arr] of [['upcoming', up], ['previous', pre]]) {
      launches[kind] = arr;
      for (const l of arr) {
        l._kind = kind;
        launchById[l.id] = l;
        l._site = matchSite(l);
        if (l._site) l._site.launches.push(l);
      }
    }
  } catch (e) { launches.error = true; }
  renderTab();
}

/* ---------------- UI 繪製 ---------------- */
function renderLayers() {
  const el = $('#layerList');
  if (!el) return;
  el.classList.toggle('bygroup', colorMode === 'group');
  el.innerHTML = GROUPS.map((g) => {
    const st = layerState[g.k];
    return `<label class="lrow"><input type="checkbox" data-g="${g.k}" ${st.on ? 'checked' : ''}>
      <i style="background:${g.color}"></i><span>${esc(pick(g, 'name'))}</span><small>${st.loading ? '…' : st.loaded ? st.n : ''}</small></label>`;
  }).join('');
  el.querySelectorAll('input').forEach((i) => (i.onchange = () => toggleLayer(i.dataset.g, i.checked)));
}

function renderLegend() {
  const typeLg = colorMode === 'type'
    ? `<div class="typelg">${['PAY', 'R/B', 'DEB'].map((k) => `<span><i style="background:${TYPE_COLORS[k].toCssColorString()}"></i>${esc(pair(OBJTYPES, k))}</span>`).join('')}</div>` : '';
  $('#legend').innerHTML = typeLg + ['LEO', 'MEO', 'GEO', 'HEO'].map((c) =>
    `<div class="lg ${filters.orbits[c] ? '' : 'off'}" data-o="${c}"><i style="background:${COLORS[c].toCssColorString()}"></i><span>${t('o_' + c)}</span><small>${stats.cc[c]}</small></div>`
  ).join('') + `<div class="total">${t('shown', { n: active.length })}</div>`;
  $('#legend').querySelectorAll('.lg').forEach((d) => (d.onclick = () => { filters.orbits[d.dataset.o] = !filters.orbits[d.dataset.o]; applyVisibility(); }));

  const top = Object.entries(stats.owners).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const max = top.length ? top[0][1] : 1;
  $('#owners').innerHTML = top.length ? `<div class="owners-title">${t('top_owners')}</div>` +
    top.map(([o, n]) => `<div class="bar" data-o="${esc(o)}" style="--w:${(n / max * 100).toFixed(0)}%"><span>${esc(pair(OWNERS, o))}</span><small>${n}</small></div>`).join('') : '';
  $('#owners').querySelectorAll('.bar').forEach((d) => (d.onclick = () => {
    if (d.dataset.o === 'UNK') return;
    filters.country = d.dataset.o; applyVisibility();
  }));
}

function renderFilterOptions() {
  const sel = $('#fCountry');
  const arr = Object.entries(stats.pool).sort((a, b) => b[1] - a[1]);
  if (filters.country && !stats.pool[filters.country]) arr.push([filters.country, 0]);
  sel.innerHTML = `<option value="">${t('f_all')}</option>` +
    arr.map(([c, n]) => `<option value="${esc(c)}">${esc(pair(OWNERS, c))} (${n})</option>`).join('');
  sel.value = filters.country;
}

function renderTab() {
  const el = $('#tabBody');
  if (activeTab === 'astro') { el.innerHTML = astroTabHtml(); bindAstro(el); return; }
  if (activeTab === 'sites') {
    el.innerHTML = sites.map((s) => `<div class="item" data-site="${s.id}"><b>${esc(pick(s, 'name'))}</b><small>${esc(pick(s, 'country'))}${s.launches.length ? ' · ' + t('n_launches', { n: s.launches.length }) : ''}</small></div>`).join('');
  } else {
    const arr = launches[activeTab];
    if (!arr.length) { el.innerHTML = `<div class="empty">${launches.error ? t('err_ll') : t('loading')}</div>`; return; }
    const now = Date.now(), src = PC.launchSrc || {}, upd = src.from === 'live' ? now : Date.parse(src.updated || '');
    // 「即將發射」裡預定時間已過的:排到最後並標示「已過預定時間」(資料尚未更新,可能已發射或延期)
    const order = arr.map((l, i) => ({ l, i, past: activeTab === 'upcoming' && l.net && Date.parse(l.net) < now - 30 * 60e3 }));
    if (activeTab === 'upcoming') order.sort((a, b) => a.past - b.past);
    const st = (l) => { const ab = (l.status?.abbrev || '').toUpperCase(); return ab === 'GO' ? ['ok', tx('時間確定', 'Go')] : ab === 'TBC' ? ['warn', tx('待確認', 'TBC')] : ab === 'TBD' ? ['warn', tx('未定', 'TBD')] : ab === 'SUCCESS' ? ['ok', tx('成功', 'Success')] : ab.includes('FAIL') ? ['bad', tx('失敗', 'Failure')] : ab ? ['', esc(llStatus(l.status))] : null; };
    el.innerHTML = `<div class="lhint">${ic('clock', 'tiny')} ${esc(tx('時間為你的當地時間', 'Times are local'))} (${esc(uxTzLabel())})${isFinite(upd) ? ' · ' + esc(tx('資料更新於 ', 'updated ')) + esc(new Date(upd).toLocaleString(locale(), { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : ''}</div>`
      + order.map(({ l, i, past }) => {
        const d = l.net ? new Date(l.net) : null;
        const net = d ? d.toLocaleString(locale(), { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : t('l_tbd_short');
        const s = st(l);
        return `<div class="item${past ? ' past' : ''}" data-l="${i}"><b>${esc(l.name)}</b><small>${net}${d ? ' <span class="utc">' + d.toISOString().slice(11, 16) + ' UTC</span>' : ''} · ${esc(l._site ? pick(l._site, 'name') : (l.pad?.name || ''))}</small>
          <small>${past ? `<span class="pill warn">${esc(tx('已過預定時間 · 等待資料更新', 'Past scheduled time · awaiting update'))}</span>` : s ? `<span class="pill ${s[0]}">${s[1]}</span>` : ''}</small></div>`;
      }).join('');
  }
  el.querySelectorAll('.item').forEach((it) => (it.onclick = () => {
    if (it.dataset.site) { flyToSite(siteById[it.dataset.site]); return; }
    const l = launches[activeTab][+it.dataset.l];
    if (l._site) flyToSite(l._site, true);
    showLaunchPanel(l);
  }));
}

function setLang(l) {
  lang = l;
  try { localStorage.setItem('lang', l); } catch {}
  applyLang();
  renderLayers(); renderLegend(); renderFilterOptions(); renderTab(); renderInfo();
  sites.forEach((s) => (s.entity.label.text = pick(s, 'name')));
  observerLangChanged();
  phaseCLangChanged();
  phaseDLangChanged();
  phaseELangChanged();
  dashLangChanged();
  solarLangChanged();
  bodyLangChanged();
  uxLabels();
  scheduleHash();
}

function showPane(k) {
  $$('#ptabs .ptab').forEach((b) => b.classList.toggle('active', b.dataset.pane === k));
  $$('#left .pane').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== k));
  try { localStorage.setItem('pane', k); } catch {}
  $('#left .lbody').scrollTop = 0;
  if (k === 'sky' && typeof skyRefresh === 'function') skyRefresh();
  if (k === 'launch') renderStats();     // 統計圖在隱藏時量不到寬度,顯示後重畫
  if (k === 'more' && typeof renderStar === 'function') { renderStar(); renderTw(); renderConj(); }
}
function initPanes() {
  $$('#ptabs .ptab').forEach((b) => (b.onclick = () => showPane(b.dataset.pane)));
  let k = 'sat';
  try { k = localStorage.getItem('pane') || 'sat'; } catch {}
  if (!$(`#ptabs .ptab[data-pane="${k}"]`)) k = 'sat';
  showPane(k);
}

function buildUI() {
  initPanes();
  $('#langBtn').onclick = () => setLang(lang === 'zh' ? 'en' : 'zh');
  $('#basemap').onchange = (e) => setBaseMap(e.target.value);
  $('#speed').onchange = (e) => { viewer.clock.multiplier = +e.target.value; scheduleHash(); };
  $('#homeBtn').onclick = () => {
    if (typeof lookStop === 'function' && typeof LOOK !== 'undefined' && LOOK.on) lookStop(false);
    if (typeof windowStop === 'function' && typeof WIN !== 'undefined' && WIN.on) windowStop();
    setFollow(false); savedView = null; viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);
    const h = opHome(); viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(h.lon, h.lat, h.h), duration: 1.5 });
  };
  $('#nowBtn').onclick = () => { viewer.clock.currentTime = C.JulianDate.now(); viewer.clock.multiplier = 1; $('#speed').value = '1'; update(true); scheduleHash(); };
  $('#optLight').onchange = (e) => { viewer.scene.globe.enableLighting = e.target.checked; if (nightLayer) nightLayer.show = e.target.checked; };
  $('#optSites').onchange = () => updateFarVisibility();
  $('#optTrails').onchange = () => update(true);
  const tmSel = $('#trailMode');
  if (tmSel) { tmSel.value = trailMode; tmSel.onchange = () => { trailMode = tmSel.value; try { localStorage.setItem('trailMode', trailMode); } catch {} update(true); }; }
  $('#colorMode').onchange = (e) => { colorMode = e.target.value; applyVisibility(); };
  $('#fCountry').onchange = (e) => { filters.country = e.target.value; applyVisibility(); };
  $('#fType').onchange = (e) => { filters.type = e.target.value; applyVisibility(); };
  $('#fFrom').onchange = (e) => { filters.from = +e.target.value || 0; applyVisibility(); };
  $('#fTo').onchange = (e) => { filters.to = +e.target.value || 0; applyVisibility(); };
  $('#fReset').onclick = () => {
    Object.assign(filters, { country: '', type: '', from: 0, to: 0 });
    Object.keys(filters.orbits).forEach((o) => (filters.orbits[o] = true));
    $('#fType').value = ''; $('#fFrom').value = ''; $('#fTo').value = '';
    applyVisibility();
  };
  $('#shareBtn').onclick = async () => {
    writeHash();
    try { await navigator.clipboard.writeText(location.href); } catch { prompt('Copy:', location.href); }
    setStatus(t('copied'), 2500);
  };
  $$('.tab').forEach((b) => (b.onclick = () => {
    $$('.tab').forEach((x) => x.classList.remove('active'));
    b.classList.add('active'); activeTab = b.dataset.tab; renderTab();
  }));

  const input = $('#search'), box = $('#results');
  let solMs = null;
  let comL = null, rkL = null, nmL = null;
  input.oninput = () => {
    const q = input.value.trim().toLowerCase();
    if (q.length < 2) { box.classList.add('hidden'); return; }
    // 排序:完全相符 > 開頭相符 > 單字開頭 > 其他(短字串只接受單字開頭,避免「iss」配到 Mission)
    const reEsc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), wordRe = new RegExp('(^|[^a-z0-9])' + reEsc);
    const score = (txt) => { const s = String(txt || '').toLowerCase(); if (!s) return 0; if (s === q) return 100; if (s.startsWith(q)) return 80;
      if (wordRe.test(s)) return 60; if (/[^\x00-\x7f]/.test(q) && s.includes(q)) return 55; if (q.length >= 4 && s.includes(q)) return 30; return 0; };
    const m = active.map((s) => ({ s, sc: s.id === q ? 100 : score(s.name), why: s.id === q ? tx('NORAD 編號', 'NORAD ID') : tx('名稱', 'name') }))
      .filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc || a.s.name.length - b.s.name.length).slice(0, 8).map((x) => Object.assign(x.s, { _why: x.why }));
    if (!nmL) satNamesP().then((l) => { nmL = l; if (input.value.trim().toLowerCase() === q) input.oninput(); });
    // 還沒載入的衛星:中文俗名(SAT_ALIAS)與全部運作中衛星的名稱索引;圖層名稱也能直接搜
    const have = new Set(m.map((s) => s.id)), more = [];
    for (const s of satMap.values()) if (s.dock) { const sc = s.id === q ? 100 : Math.max(score(s.name), score(dockName(s))); if (sc > 0) { have.add(s.id); more.push({ id: s.id, n: dockName(s), sc: sc + 2 }); } }
    for (const [id, zh, en] of SAT_ALIAS) { const sc = Math.max(...(zh + '|' + en).split('|').map(score)); if (sc > 0 && !have.has(id)) { have.add(id); more.push({ id, n: tx(zh, en).split('|')[0], sc: sc + 1 }); } }
    for (const [id, n] of nmL || []) { const k = String(+id || id); if (have.has(k)) continue; const sc = score(n); if (sc > 0) { have.add(k); more.push({ id: k, n, sc }); } }
    more.sort((a, b) => b.sc - a.sc || a.n.length - b.n.length).splice(Math.max(3, 8 - m.length));
    const lay = GROUPS.filter((g) => !layerState[g.k].on && score(g.name) + score(g.nameEn) > 0).slice(0, 3);
    if (!solMs && typeof solMissionsP === 'function') solMissionsP().then((ms) => { solMs = ms; if (input.value.trim().toLowerCase() === q) input.oninput(); });
    if (!comL && typeof cometDataP === 'function') cometDataP().then((l) => { comL = l; if (input.value.trim().toLowerCase() === q) input.oninput(); });
    if (!rkL && typeof rocketsDataP === 'function') rocketsDataP().then((l) => { rkL = l; if (input.value.trim().toLowerCase() === q) input.oninput(); });
    const qk = q.replace(/土星/, '農神').replace(/阿利安|亞利安/, '阿麗安').replace(/擎天神/, '宇宙神');   // 火箭的常見別名
    const rk = (rkL || []).filter((r) => (r.name + ' ' + r.name_zh).toLowerCase().includes(qk)).slice(0, 4);
    const cm = (comL || []).map((c) => ({ c, sc: Math.max(score(c.name), score(c.name_zh), c.id.toLowerCase() === q ? 100 : 0, c.id.toLowerCase().startsWith(q) && /^\d/.test(q) ? 70 : 0) })).filter((o) => o.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 4).map((o) => o.c);
    const dm = (solMs || []).map((x) => {
      const c = [[score(x.name), tx('名稱', 'name')], [score(x.name_zh), tx('中文名', 'Chinese name')], [Math.max(0, ...(x.aliases || []).map(score)), tx('別名', 'alias')], [x.launch_tag.toLowerCase() === q ? 100 : 0, tx('發射編號', 'launch ID')]].sort((a, b) => b[0] - a[0])[0];
      return { x, sc: c[0], why: c[1] };
    }).filter((o) => o.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 6).map((o) => Object.assign(o.x, { _why: o.why }));
    const why = (w) => `<em class="why">${esc(tx('符合', 'matches'))}${esc(w)}</em>`;
    let html = m.length ? `<div class="rh">${esc(tx('衛星', 'Satellites'))} · ${m.length}</div>` + m.map((s, i) => `<div data-i="${i}">${ic('sat', 'tiny')}<span class="rn">${esc(s.name)}</span><small>#${esc(s.id)}</small>${why(s._why)}</div>`).join('') : '';
    if (more.length) html += `<div class="rh">${esc(tx('其他衛星(點了才載入)', 'More satellites (loads on tap)'))} · ${more.length}</div>` + more.map((x) => `<div data-load="${esc(x.id)}">${ic('sat', 'tiny')}<span class="rn">${esc(x.n)}</span><small>${dockHostId(x.id) ? esc(tx('在', 'at ') + tx(...DOCK_HOST[dockHostId(x.id)]) + tx('上', '')) : '#' + esc(x.id)}</small></div>`).join('');
    if (lay.length) html += `<div class="rh">${esc(tx('整組顯示', 'Show a whole group'))}</div>` + lay.map((g) => `<div data-lay="${g.k}">${ic('orbit', 'tiny')}<span class="rn">${esc(pick(g, 'name'))}</span></div>`).join('');
    if (dm.length) html += `<div class="rh">${esc(tx('深空任務(太陽系模式)', 'Deep-space missions (solar system)'))} · ${dm.length}</div>` + dm.map((x) => `<div data-dm="${esc(x.launch_tag)}">${ic('planet', 'tiny')}<span class="rn">${esc(lang === 'zh' ? x.name_zh || x.name : x.name)}</span><small>${esc(x.launch.slice(0, 4))}</small>${why(x._why)}</div>`).join('');
    if (rk.length) html += `<div class="rh">${esc(tx('火箭圖鑑', 'Rockets'))} · ${rk.length}</div>` + rk.map((r) => `<div data-rk="${esc(r.id)}">${ic('rocket', 'tiny')}<span class="rn">${esc(lang === 'zh' ? r.name_zh : r.name)}</span><small>${r.first}</small></div>`).join('');
    if (cm.length) html += `<div class="rh">${esc(tx('彗星(太陽系模式)', 'Comets (solar system)'))} · ${cm.length}</div>` + cm.map((c) => `<div data-cm="${esc(c.id)}">${ic('comet', 'tiny')}<span class="rn">${esc(lang === 'zh' ? c.name_zh || c.name : c.name)}</span><small>${esc(c.id.split('_')[0])}</small></div>`).join('');
    if (!solMs) html += `<div class="rh muted">${esc(tx('深空任務載入中…', 'Loading deep-space missions…'))}</div>`;
    if (/^\d{1,6}$/.test(q) && !have.has(String(+q))) html += `<div data-load="${+q}">${t('load_norad', { id: +q })}</div>`;
    box.innerHTML = html || `<div><small>${t('no_match')}</small></div>`;
    box.classList.remove('hidden');
    box.querySelectorAll('[data-i]').forEach((d) => (d.onclick = () => {
      const s = m[+d.dataset.i]; box.classList.add('hidden'); input.value = ''; select(s);
    }));
    box.querySelectorAll('[data-rk]').forEach((d) => (d.onclick = () => { box.classList.add('hidden'); input.value = ''; rocketsOpen(d.dataset.rk); }));
    box.querySelectorAll('[data-cm]').forEach((d) => (d.onclick = () => { box.classList.add('hidden'); input.value = ''; solOpenComet(d.dataset.cm); }));
    box.querySelectorAll('[data-dm]').forEach((d) => (d.onclick = () => { box.classList.add('hidden'); input.value = ''; solOpenMission(d.dataset.dm); }));
    box.querySelectorAll('[data-lay]').forEach((d) => (d.onclick = () => { box.classList.add('hidden'); input.value = ''; showPane('sat'); toggleLayer(d.dataset.lay, true); renderLayers(); }));
    box.querySelectorAll('[data-load]').forEach((d) => (d.onclick = async () => {
      box.classList.add('hidden'); input.value = '';
      try { const s = await loadSingle(d.dataset.load); if (s) select(s); } catch (e) { setStatus(t('err_celestrak', { m: e.message }), 6000); }
    }));
  };
}

let _satNames = null;                    // [[NORAD, 名稱]…]:所有運作中衛星(不含星鏈、OneWeb 個別編號),由 prefetch.py 產生,搜尋時才下載
const satNamesP = () => (_satNames ||= fetch(GP_BASE + 'names.json').then((r) => (r.ok ? r.json() : [])).catch(() => []));

function bindPicking() {
  const h = new C.ScreenSpaceEventHandler(viewer.scene.canvas);
  const pickAt = (pos, drill) => {
    if (drill) {
      // 多個物件重疊時(例如對接在 ISS 上的太空船),優先選 NORAD 編號最小者(通常是主體)
      let all = viewer.scene.drillPick(pos, 12, 8, 8);
      if (!all.length && (innerWidth <= 760 || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches))) {
        all = viewer.scene.drillPick(pos, 12, 28, 28);
      }
      const ss = all.filter((p) => p.id && p.id.rec).map((p) => p.id).sort((a, b) => +a.id - +b.id);
      if (ss.length) return { sat: ss[0] };
      const e = all.find((p) => p.id instanceof C.Entity && siteFromEntity(p.id));
      return e ? siteFromEntity(e.id) : null;
    }
    const p = viewer.scene.pick(pos, 8, 8);
    if (!p) return null;
    if (p.id instanceof C.Entity) return siteFromEntity(p.id);
    if (p.id && p.id.rec) return { sat: p.id };
    return null;
  };
  h.setInputAction((e) => {
    if (observerPick(e.position)) return;
    const o = pickAt(e.position, true);
    if (!o) return;
    if (o.sat) select(o.sat); else if (o.site) showSitePanel(o.site);
  }, C.ScreenSpaceEventType.LEFT_CLICK);

  // 拉遠時地球周圍都是黑色太空:Cesium 預設點在地球外滑動不會轉,這裡補上「太空黑底單指旋轉地球」
  {
    const cv = viewer.scene.canvas, sp = new Map(); let activeSpin = false;
    cv.addEventListener('pointerdown', (e) => {
      sp.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (sp.size !== 1 || following || pickMode || (typeof WIN !== 'undefined' && WIN.on) || (typeof LOOK !== 'undefined' && LOOK.on)) { activeSpin = false; return; }
      const rect = cv.getBoundingClientRect();
      const hit = viewer.camera.pickEllipsoid(new C.Cartesian2(e.clientX - rect.left, e.clientY - rect.top));
      activeSpin = !hit;
    });
    cv.addEventListener('pointermove', (e) => {
      if (!sp.has(e.pointerId)) return;
      const prev = sp.get(e.pointerId);
      sp.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!activeSpin || sp.size !== 1 || following) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      viewer.camera.rotate(C.Cartesian3.UNIT_Z, -dx * 0.0045);
      viewer.camera.rotateUp(-dy * 0.0035);
    });
    const end = (e) => { sp.delete(e.pointerId); if (sp.size !== 1) activeSpin = false; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  }

  let tm = 0;
  const tip = $('#tip');
  h.setInputAction((e) => {
    const now = performance.now();
    if (now - tm < 80) return; tm = now;
    const o = pickAt(e.endPosition);
    if (!o) { tip.classList.add('hidden'); viewer.canvas.style.cursor = ''; return; }
    tip.textContent = o.sat ? o.sat.name : o.pad ? o.pad.name + ' · ' + pick(o.site, 'name') : pick(o.site, 'name');
    tip.style.left = e.endPosition.x + 14 + 'px'; tip.style.top = e.endPosition.y + 8 + 'px';
    tip.classList.remove('hidden'); viewer.canvas.style.cursor = 'pointer';
  }, C.ScreenSpaceEventType.MOUSE_MOVE);
}

/* ---------------- 狀態列 ---------------- */
let statusMsg = '', statusTimer;
function setStatus(m, ms) {
  statusMsg = m || '';
  clearTimeout(statusTimer);
  if (m && ms) statusTimer = setTimeout(() => { statusMsg = ''; }, ms);
  $('#status').textContent = m || statusText();
}
function statusText(date) {
  if (statusMsg) return statusMsg;
  date = date || C.JulianDate.toDate(viewer.clock.currentTime);
  return `${t('n_sats', { n: active.length })} · UTC ${date.toISOString().slice(0, 19).replace('T', ' ')} · ${t('credits')}`;
}

init().catch((e) => { console.error(e); opDrop(); $('#loading').classList.remove('hidden'); $('#loading').textContent = t('err_init', { m: e.message }); });
