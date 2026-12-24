/* 天體近距離模式(S4):月球、火星。
 * 用第二個 Cesium Viewer,把地球橢球換成月球 / 火星,底圖接 NASA Trek WMTS(公有領域)。
 * 內容:著陸點(固定在地表)、環繞的軌道器(由 data/orbits.json 的狀態向量做二體傳播,轉到天體本體座標)。
 * 從太陽系模式點月球或火星 → 「🔭 近距離模式」進入;「← 太陽系」回去,時間互相交接。
 */
'use strict';

const BV = { open: false, body: null, viewer: null, ents: [], orbitCache: {}, list: [] };
const BODY_DEF = {
  Moon: {
    zh: '月球', en: 'Moon', ellipsoid: () => C.Ellipsoid.MOON, radius: 1737400, alt: 4.2e6,
    trek: 'https://trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm', maxLevel: 7,
    credit: 'NASA Trek · LRO WAC Global Mosaic',
  },
  Mars: {
    zh: '火星', en: 'Mars', ellipsoid: () => new C.Ellipsoid(3396190, 3396190, 3376200), radius: 3396190, alt: 9e6,
    trek: 'https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm', maxLevel: 7,
    credit: 'NASA Trek · Viking MDIM 2.1 Color Mosaic',
  },
};
/* 著陸點:[英文名(要對得到任務), 中文名, 緯度 °N, 經度 °E, 降落日期, 地面這台的停止日期, 英文顯示名, 1 = 任務庫沒有獨立一筆]。坐標取自公開資料,為近似值(誤差約數公里內);撞擊與墜毀寫在名稱裡。 */
const BODY_SITES = {
  Moon: [
    ['Luna 9', '月球9號', 7.08, -64.37, '1966-02-03'], ['Surveyor 1', '測量員1號', -2.47, -43.34, '1966-06-02'],
    ['Surveyor 3', '測量員3號', -3.02, -23.42, '1967-04-20'], ['Surveyor 5', '測量員5號', 1.46, 23.20, '1967-09-11'],
    ['Surveyor 6', '測量員6號', 0.47, -1.43, '1967-11-10'], ['Surveyor 7', '測量員7號', -40.98, -11.51, '1968-01-10'],
    ['Apollo 11', '阿波羅11號', 0.674, 23.473, '1969-07-20'], ['Apollo 12', '阿波羅12號', -3.012, -23.422, '1969-11-19'],
    ['Apollo 14', '阿波羅14號', -3.645, -17.471, '1971-02-05'], ['Apollo 15', '阿波羅15號', 26.132, 3.634, '1971-07-30'],
    ['Apollo 16', '阿波羅16號', -8.973, 15.500, '1972-04-21'], ['Apollo 17', '阿波羅17號', 20.191, 30.772, '1972-12-11'],
    ['Luna 16', '月球16號', -0.51, 56.36, '1970-09-20'], ['Luna 17', '月球17號(月球車1號)', 38.24, -35.00, '1970-11-17'],
    ['Luna 20', '月球20號', 3.79, 56.62, '1972-02-21'], ['Luna 21', '月球21號(月球車2號)', 25.85, 30.45, '1973-01-15'],
    ['Luna 24', '月球24號', 12.71, 62.21, '1976-08-18'], ["Chang'e-3", '嫦娥三號', 44.12, -19.51, '2013-12-14'],
    ["Chang'e-4", '嫦娥四號', -45.44, 177.60, '2019-01-03'], ["Chang'e-5", '嫦娥五號', 43.06, -51.92, '2020-12-01'],
    ['Chandrayaan-3', '月船3號', -69.37, 32.32, '2023-08-23'], ['SLIM', 'SLIM', -13.32, 25.25, '2024-01-19'],
    ['IM-1 (Odysseus)', '奧德修斯號(IM-1)', -80.13, 1.44, '2024-02-22'], ["Chang'e 6", '嫦娥六號', -41.64, -153.99, '2024-06-01'],
    ['Blue Ghost Mission 1', '藍幽靈1號', 18.56, 61.81, '2025-03-02'], ['IM-2 Athena', '雅典娜號(IM-2)', -84.79, 29.19, '2025-03-06'],
    ['Luna 13', '月球13號', 18.87, -62.05, '1966-12-24'], ['Luna 2', '月球2號(撞擊)', 29.1, 0, '1959-09-13', '', 'Luna 2 (impact)'],
    ['Beresheet', '創世紀號(墜毀)', 32.60, 19.35, '2019-04-11', '', 'Beresheet (crashed)'], ['Chandrayaan-2', '月船2號維克拉姆(墜毀)', -70.88, 22.78, '2019-09-06', '2019-09-06', 'Chandrayaan-2 Vikram (crashed)'],
    ['Hakuto-R Mission 1', '白兔-R 1號(墜毀)', 47.58, 44.09, '2023-04-25', '', 'Hakuto-R M1 (crashed)'], ['Luna 25', '月球25號(墜毀)', -57.87, 61.36, '2023-08-19', '', 'Luna 25 (crashed)'],
    ['Resilience', '白兔-R 2號堅毅號(墜毀)', 60.5, -4.6, '2025-06-05', '', 'Hakuto-R M2 Resilience (crashed)', 1],
  ],
  Mars: [
    ['Mars 3', '火星3號', -45.0, -158.0, '1971-12-02'], ['Viking 1', '維京1號', 22.27, -47.95, '1976-07-20'],
    ['Viking 2', '維京2號', 47.64, 134.29, '1976-09-03'], ['Mars Pathfinder', '火星探路者', 19.13, -33.25, '1997-07-04'],
    ['Spirit', '勇氣號', -14.57, 175.47, '2004-01-04'], ['Opportunity', '機會號', -1.95, -5.53, '2004-01-25'],
    ['Phoenix', '鳳凰號', 68.22, -125.75, '2008-05-25'], ['Curiosity', '好奇號', -4.59, 137.44, '2012-08-06'],
    ['InSight', '洞察號', 4.50, 135.62, '2018-11-26'], ['Perseverance', '毅力號', 18.44, 77.45, '2021-02-18'],
    ['Zhurong', '祝融號', 25.07, 109.93, '2021-05-14', '2022-05'],
    ['Mars 2', '火星2號(墜毀)', -45, -30, '1971-11-27', '', 'Mars 2 (crashed)'], ['Mars 6', '火星6號(墜毀)', -23.9, -19.42, '1974-03-12', '', 'Mars 6 (crashed)'],
    ['Mars Express', '小獵犬2號(失聯)', 11.53, 90.43, '2003-12-25', '2003-12-25', 'Beagle 2 (lost)'], ['ExoMars 2016', '斯基亞帕雷利(墜毀)', -2.07, -6.22, '2016-10-19', '2016-10-19', 'Schiaparelli (crashed)'],
  ],
};
const bL = (zh, en) => (lang === 'zh' ? zh : en);
const bNorm = (s) => String(s || '').toLowerCase().replace(/[^0-9a-z]+/g, '');
function bodyMission(name) {            // 用名稱找 missions.json 的任務(前綴相符,且後面不是數字,避免 Apollo 1 對到 Apollo 11)
  const k = bNorm(name); if (!SOL.all) return null;
  let best = null, bs = 9, bt = '';   // 名稱完全相同 > 別名相同 > 名稱開頭 > 別名開頭;同分取最早發射的(上升段、返回艙另有條目,發射日期是離開月面那天)
  for (const { m } of SOL.all) {
    [m.name, ...(m.aliases || [])].forEach((n, i) => {
      const v = bNorm(n), s = v === k ? (i ? 1 : 0) : v.startsWith(k) && !/[0-9]/.test(v[k.length]) ? (i ? 3 : 2) : 9;
      if (s < bs || (s === bs && s < 9 && m.launch < bt)) { best = m; bs = s; bt = m.launch; }
    });
  }
  return best;
}

/* 黃道 J2000(km)→ 天體本體固定座標(m),用 IAU 轉軸 */
function bodyFixed(body, date) {
  const ax = Astronomy.RotationAxis(Astronomy.Body[body], date);
  const al = (ax.ra * 15 * Math.PI) / 180, W = (ax.spin * Math.PI) / 180;
  const z = [ax.north.x, ax.north.y, ax.north.z], N = [-Math.sin(al), Math.cos(al), 0];
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const zN = cr(z, N), x = [0, 1, 2].map((i) => Math.cos(W) * N[i] + Math.sin(W) * zN[i]), y = cr(z, x);
  const rot = Astronomy.Rotation_ECL_EQJ();
  return (v) => {
    const e = Astronomy.RotateVector(rot, new Astronomy.Vector(v[0], v[1], v[2], date));
    const q = [e.x, e.y, e.z], d = (a) => (q[0] * a[0] + q[1] * a[1] + q[2] * a[2]) * 1000;
    return new C.Cartesian3(d(x), d(y), d(z));
  };
}

function bodyBuildUi() {
  let el = document.getElementById('bodyView');
  if (!el) { el = document.createElement('div'); el.id = 'bodyView'; document.body.appendChild(el); }
  el.innerHTML = `
    <div id="bvCesium"></div>
    <div class="dtop sol-top bv-top">
      <div class="dtitle"><h1 id="bvH"></h1><p id="bvSub"></p></div>
      <div class="dnav"><button class="dbtn" id="bvBack"></button></div>
    </div>
    <div class="sol-list bv-list"><div class="sol-n" id="bvN"></div><div id="bvItems"></div></div>
    <div id="bvInfo" class="sol-info hidden"></div>
    <div class="sol-bar">
      <span id="bvClock"></span>
      <select id="bvSpeed"><option value="1">1×</option><option value="60">60×</option><option value="600">600×</option><option value="3600">3600×</option></select>
      <button class="mini" id="bvNow"></button>
    </div>
    <div class="sol-credit" id="bvCredit"></div>
    <button class="m-listbtn" id="bvListBtn"></button>`;
  mobileListBtn(el, '.bv-list');
  el.classList.remove('hidden');
  return el;
}

function bodyOpen(body) {
  const D = BODY_DEF[body]; if (!D) return;
  if (BV.open) bodyClose(true);
  modeFade();
  BV.open = true; BV.body = body;
  cancelAnimationFrame(SOL.raf);
  solReleaseGpu();                                       // 先釋放太陽系的貼圖記憶體,避免手機同時開兩個 WebGL 而爆掉                         // 太陽系畫面先暫停
  const el = bodyBuildUi(), ell = D.ellipsoid();
  const v = (BV.viewer = new C.Viewer('bvCesium', {
    globe: new C.Globe(ell), mapProjection: new C.GeographicProjection(ell), baseLayer: false,   // 投影也要用同一個橢球,否則相機高度用地球算,拉近就被當成「在地底」而整顆變黑
    baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false,
    navigationHelpButton: false, animation: false, timeline: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
    skyAtmosphere: false, shouldAnimate: true, showRenderLoopErrors: false,
  }));
  v.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({
    url: D.trek + '/{z}/{y}/{x}.jpg', tilingScheme: new C.GeographicTilingScheme({ ellipsoid: ell }), maximumLevel: D.maxLevel, credit: D.credit,
  }));
  perfHiDpi(v);
  const sc = v.scene;
  v.scene.renderError.addEventListener((_, err) => { console.error(err); bvFail(); });
  sc.globe.showGroundAtmosphere = false; sc.globe.enableLighting = false; sc.fog.enabled = false;
  // Cesium 1.114 的「深度平面」寫死用地球橢球(半徑 6378 km),比火星大 → 會把火星上的點和軌道擋掉。改成直接用地表深度測試,深度平面就不會啟用
  sc.globe.depthTestAgainstTerrain = true;
  if (sc.sun) sc.sun.show = false; if (sc.moon) sc.moon.show = false;
  sc.globe.baseColor = C.Color.fromCssColorString('#3a3a3a');
  sc.screenSpaceCameraController.minimumZoomDistance = 15;   // 可以拉近到看得到著陸器模型
  sc.screenSpaceCameraController.maximumZoomDistance = D.radius * 30;
  v.clock.currentTime = C.JulianDate.fromDate(new Date(SOL.t)); v.clock.multiplier = 1; v.clock.shouldAnimate = true;
  v.camera.setView({ destination: C.Cartesian3.fromDegrees(body === 'Moon' ? 10 : 100, 10, D.alt, ell) });

  BV.list = [];
  // 著陸點
  for (const [en, zh, lat, lon, date, end, show, solo] of BODY_SITES[body]) {
    let m = solo ? null : bodyMission(en); if (m && end) m = { ...m, status: 'ended', end_date: end };   // 軌道器還在運作,但地面這台已經停止(祝融號 2022 年 5 月休眠後沒有再醒來)
    const e = v.entities.add({
      position: C.Cartesian3.fromDegrees(lon, lat, 0.3, ell),
      point: { pixelSize: 6, color: C.Color.fromCssColorString('#ffe3a3'), outlineColor: C.Color.fromCssColorString('#f0a94a').withAlpha(0.5), outlineWidth: 4, disableDepthTestDistance: Number.POSITIVE_INFINITY },
      label: { text: bL(zh, show || en), font: '13px "Noto Sans TC", sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK, outlineWidth: 3,
        style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(10, -10), horizontalOrigin: C.HorizontalOrigin.LEFT,
        disableDepthTestDistance: Number.POSITIVE_INFINITY },   // 往鏡頭方向推一點,文字才不會被附近地表切掉
    });
    e.bv = { kind: 'site', en: show || en, zh, lat, lon, date, m };
    BV.list.push(e);
  }
  // 軌道器(二體傳播,只在狀態向量時刻前後 20 天內畫)
  for (const [tag, st] of Object.entries(SOL.orbitsRaw || {})) {
    if (st.center !== body) continue;
    const k = solKepler(st), ent = SOL.byTag && SOL.byTag.get(tag); if (!k || !ent) continue;
    const m = ent.m;
    const posAt = (time) => {
      const d = C.JulianDate.toDate(time), jd = solJD(d.getTime());
      if (Math.abs(jd - k.t0) > 20) return undefined;
      return bodyFixed(body, d)(solKeplerAt(k, jd));
    };
    let cacheT = 0, cache = [];
    const ring = (time) => {                               // 軌道橢圓(當下的方向);每 5 秒(模擬時間)重算一次
      const d = C.JulianDate.toDate(time);
      if (Math.abs(d - cacheT) > 5000 || !cache.length) {
        cacheT = d.getTime(); const f = bodyFixed(body, d); cache = [];
        for (let i = 0; i <= 160; i++) cache.push(f(solKeplerAt(k, 0, (i / 160) * 2 * Math.PI)));
      }
      return cache;
    };
    const e = v.entities.add({
      position: new C.CallbackProperty(posAt, false),
      point: { pixelSize: 7, color: C.Color.WHITE, outlineColor: C.Color.fromCssColorString('#3ddc84').withAlpha(0.6), outlineWidth: 4, disableDepthTestDistance: Number.POSITIVE_INFINITY },
      label: { text: bL(m.name_zh || m.name, m.name), font: '13px "Noto Sans TC", sans-serif', fillColor: C.Color.fromCssColorString('#b6ffc9'), outlineColor: C.Color.BLACK,
        outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(10, -10), horizontalOrigin: C.HorizontalOrigin.LEFT, disableDepthTestDistance: Number.POSITIVE_INFINITY },
      polyline: { positions: new C.CallbackProperty(ring, false), width: 1.5, arcType: C.ArcType.NONE, material: C.Color.fromCssColorString('#73ff99').withAlpha(0.55) },
    });
    e.viewFrom = new C.Cartesian3(-40, -40, 25);   // 被追蹤時鏡頭的起始位置(相對它幾十公尺,看得到模型)
    e.bv = { kind: 'orbiter', m, k };
    BV.list.push(e);
  }
  v.selectedEntityChanged.addEventListener((e) => bodyInfo(e));
  // 有 NASA 模型的軌道器與著陸器:直接放 glTF(Cesium 內建 Draco 解碼);遠看時保持最小像素大小,著陸器只在拉近時出現
  mdlLoadList().then(() => {
    if (BV.viewer !== v) return;
    for (const e of BV.list) {
      const m = e.bv.m, fn = m && (e.bv.kind === 'site' ? modelSiteFor : modelFor)(m.launch_tag); if (!fn) continue;
      e.model = new C.ModelGraphics({ uri: modelUrl(fn), scale: modelScale(fn), customShader: emFill(), minimumPixelSize: e.bv.kind === 'site' ? 56 : 44, maximumScale: 5e4,
        distanceDisplayCondition: new C.DistanceDisplayCondition(0, D.radius * (e.bv.kind === 'site' ? 0.9 : 2.2)) });
    }
  });
  // 每一幀:被天體擋住的(在背面)整個隱藏;文字互相重疊時只留一個(選取中的優先),避免字疊在一起或被地表切掉
  const occ = new C.EllipsoidalOccluder(ell, C.Cartesian3.ZERO), wpos = new C.Cartesian2();
  v.scene.preRender.addEventListener(() => {
    const t = v.clock.currentTime, cam = v.camera.positionWC, placed = [], sel = v.selectedEntity;
    occ.cameraPosition = cam;
    const order = [...BV.list].sort((a, b) => (b === sel) - (a === sel) || (b.bv.kind === 'orbiter') - (a.bv.kind === 'orbiter'));
    for (const e of order) {
      const p = e.position.getValue(t);
      const vis = !!p && occ.isPointVisible(p);
      e.point.show = vis;
      let lab = vis;
      if (vis && C.SceneTransforms.wgs84ToWindowCoordinates(v.scene, p, wpos)) {
        const w = (e.label.text.getValue(t) || '').length * 13 + 14;
        if (placed.some((q) => wpos.x < q[0] + q[2] && wpos.x + w > q[0] && Math.abs(wpos.y - q[1]) < 17)) lab = e === sel;
        if (lab) placed.push([wpos.x, wpos.y, w]);
      }
      e.label.show = lab;
    }
  });
  el.querySelector('#bvBack').onclick = () => bodyClose(false);
  el.querySelector('#bvSpeed').onchange = (e) => { v.clock.multiplier = +e.target.value; };
  el.querySelector('#bvNow').onclick = () => { v.clock.currentTime = C.JulianDate.now(); v.clock.multiplier = 1; el.querySelector('#bvSpeed').value = '1'; };
  v.clock.onTick.addEventListener((c) => { const iso = C.JulianDate.toDate(c.currentTime).toISOString(); const ck = el.querySelector('#bvClock'); if (ck) { ck.textContent = (innerWidth <= 420 ? iso.slice(5, 19) : iso.slice(0, 19) + ' UTC').replace('T', ' '); ck.title = iso.slice(0, 19).replace('T', ' ') + ' UTC'; } });
  bodyUi();
  scheduleHash();
}

function bodyUi() {
  if (!BV.open) return;
  const el = document.getElementById('bodyView'), D = BODY_DEF[BV.body];
  el.querySelector('#bvH').innerHTML = ic(BV.body === 'Moon' ? 'moon' : 'mars') + esc(bL(`${D.zh}近距離`, `${D.en} close-up`));
  el.querySelector('#bvSub').textContent = bL('著陸點為公開資料整理的近似坐標;軌道器位置由 JPL Horizons 狀態向量推算', 'Landing sites are approximate public coordinates; orbiters propagated from JPL Horizons state vectors');
  const bkTxt = bL('太陽系', 'Solar system');
  const bk = el.querySelector('#bvBack');
  bk.innerHTML = ic('planet') + `<span>${esc(bkTxt)}</span>`; bk.title = bkTxt; bk.setAttribute('aria-label', bkTxt);
  el.querySelector('#bvNow').textContent = bL('現在', 'Now');
  const mlb = el.querySelector('#bvListBtn span'); if (mlb) mlb.textContent = bL('清單', 'List');
  el.querySelector('#bvCredit').textContent = bL(`底圖:${D.credit}(NASA,公有領域)· 3D 模型:NASA 3D Resources,部分由本站自製`, `Imagery: ${D.credit} (NASA, public domain) · 3D models: NASA 3D Resources, some built by us`);
  const sites = BV.list.filter((e) => e.bv.kind === 'site'), orbs = BV.list.filter((e) => e.bv.kind === 'orbiter');
  el.querySelector('#bvN').textContent = bL(`${orbs.length} 個軌道器 · ${sites.length} 個著陸點`, `${orbs.length} orbiters · ${sites.length} landing sites`);
  const item = (e, i) => {
    const b = e.bv, name = b.kind === 'site' ? bL(b.zh, b.en) : bL(b.m.name_zh || b.m.name, b.m.name);
    return `<div class="sol-it" data-i="${i}"><i class="${b.kind === 'site' ? 'd-site' : 'd-active'}"></i><span>${esc(name)}</span><small>${b.kind === 'site' ? esc(b.date.slice(0, 4)) : ic('sat', 'tiny')}</small></div>`;
  };
  el.querySelector('#bvItems').innerHTML = `<div class="sol-sub">${bL('軌道器', 'Orbiters')}</div>` + (orbs.map((e) => item(e, BV.list.indexOf(e))).join('') || `<div class="sol-it off">${bL('沒有資料', 'None')}</div>`)
    + `<div class="sol-sub">${bL('著陸點', 'Landing sites')}</div>` + sites.map((e) => item(e, BV.list.indexOf(e))).join('');
  el.querySelectorAll('#bvItems [data-i]').forEach((d) => (d.onclick = () => {
    const e = BV.list[+d.dataset.i], v = BV.viewer, D2 = BODY_DEF[BV.body];
    v.selectedEntity = e;
    if (e.bv.kind === 'site') { v.trackedEntity = undefined; v.camera.flyTo({ destination: C.Cartesian3.fromDegrees(e.bv.lon, e.bv.lat, D2.radius * 0.35, v.scene.globe.ellipsoid), duration: 1.6 }); }
    else { v.trackedEntity = undefined; v.trackedEntity = e; }   // 軌道器:鏡頭跟著它(看得到模型),拉遠或點著陸點就解除
  }));
}

function bodyInfo(e) {
  const box = document.getElementById('bvInfo'); if (!box) return;
  if (!e || !e.bv) { box.classList.add('hidden'); return; }
  const b = e.bv, row = (a, x) => `<div class="sol-r"><span>${a}</span><b>${x}</b></div>`;
  let title, rows = '', m = b.m;
  if (b.kind === 'site') {
    title = bL(b.zh, b.en);
    rows = row(/墜毀|撞擊/.test(b.zh) ? bL('撞上地表', 'Impact') : bL('降落日期', 'Landed'), esc(b.date)) + row(bL('位置', 'Location'), `${Math.abs(b.lat).toFixed(2)}°${b.lat >= 0 ? 'N' : 'S'}, ${Math.abs(b.lon).toFixed(2)}°${b.lon >= 0 ? 'E' : 'W'}`);
  } else {
    title = bL(m.name_zh || m.name, m.name);
    const T = b.k.period / 3600, rp = b.k.a * (1 - b.k.e) - BODY_DEF[BV.body].radius / 1000, ra = b.k.a * (1 + b.k.e) - BODY_DEF[BV.body].radius / 1000;
    rows = row(bL('軌道週期', 'Period'), T < 48 ? `${T.toFixed(2)} ${bL('小時', 'h')}` : `${(T / 24).toFixed(1)} ${bL('天', 'd')}`)
      + row(bL('近點高度', 'Periapsis alt.'), `${fmt(Math.round(rp))} km`) + row(bL('遠點高度', 'Apoapsis alt.'), `${fmt(Math.round(ra))} km`);
  }
  let extra = '';
  if (m) {
    const st = { active: bL('運作中', 'Active'), ended: bL('已結束', 'Ended'), unknown: bL('狀態未知', 'Unknown') }[m.status];
    rows = row(bL('機構', 'Agency'), esc(m.agency || '–')) + row(bL('發射', 'Launched'), esc(m.launch)) + row(bL('狀態', 'Status'), st + (m.end_date ? ` · ${esc(m.end_date)}` : '')) + rows;
    const sum = lang === 'zh' ? m.summary_zh || m.summary_en : m.summary_en || m.summary_zh, Lk = m.links || {};
    const wl = (lang === 'zh' ? Lk.wikipedia_zh : Lk.wikipedia_en) || Lk.wikipedia_en || Lk.official;
    const mfn = (e.bv.kind === 'site' ? modelSiteFor : modelFor)(m.launch_tag);
    extra = (mfn && (MDL.list[mfn] || {}).gen ? `<div class="sol-src">${esc(modelGenText(MDL.list[mfn]))}</div>` : mfn && !modelVerified(mfn) ? `<div class="sol-src">${bL('場景中的 3D 模型比例未核對(NASA 原始檔沒有可靠單位)', 'The 3D model in the scene is not to verified scale (NASA source file has no reliable units)')}</div>` : '') + (sum ? `<p class="sol-sum">${esc(sum)}</p>` : '') + (wl ? `<a class="sol-link" target="_blank" rel="noopener" href="${esc(wl)}">${bL('延伸閱讀 ↗', 'Read more ↗')}</a>` : '');
  }
  const syncMin = () => {
    const mb = box.querySelector('#bvMin'); if (!mb) return;
    const mini = box.classList.contains('sol-min');
    mb.innerHTML = ic(mini ? 'chevup' : 'chevdown');
    const lbl = mini ? bL('展開資訊卡', 'Expand card') : bL('收合資訊卡', 'Collapse card');
    mb.title = lbl; mb.setAttribute('aria-label', lbl);
  };
  if (innerWidth <= 760 && box.dataset.t !== title) box.classList.add('sol-min');
  box.dataset.t = title;
  box.innerHTML = `<div class="sol-ih"><b>${esc(title)}</b><span class="sol-ibtns"><button type="button" class="sol-imin" id="bvMin"></button><a id="bvX" role="button">${ic('close')}</a></span></div><div id="bvIBody">${rows}${extra}</div>`;
  box.classList.remove('hidden');
  const xLbl = bL('關閉', 'Close'), xb = box.querySelector('#bvX'); xb.title = xLbl; xb.setAttribute('aria-label', xLbl);
  xb.onclick = (ev) => { ev.stopPropagation(); BV.viewer.selectedEntity = undefined; };
  const tog = (ev) => { if (ev) ev.stopPropagation(); box.classList.toggle('sol-min'); syncMin(); };
  box.querySelector('#bvMin').onclick = tog;
  box.querySelector('.sol-ih').onclick = (ev) => { if (innerWidth <= 760 && !ev.target.closest('#bvX,#bvMin')) tog(ev); };
  syncMin();
  bindModelButtons(box, title);
}

function bvFail() {
  const el = document.getElementById('bodyView'); if (!el || el.querySelector('.bv-fail')) return;
  el.insertAdjacentHTML('beforeend', `<div class="bv-fail" style="position:absolute;left:12px;right:12px;top:30%;z-index:90;background:#0e1320f2;border:1px solid #ffffff30;border-radius:12px;padding:16px;text-align:center;font-size:14px">${bL('這台裝置的顯示記憶體不足,無法顯示近距離畫面。請按「返回」,或重新整理頁面再試。', 'This device ran out of graphics memory for the close-up view. Press Back, or reload the page and try again.')}</div>`);
}
function solReleaseGpu() {                               // 釋放太陽系場景的貼圖(進入近距離前);回來時 solApplyTextures() 會重新載入
  try {
    const ms = [...SOL.bodies, SOL.moon].flatMap((b) => [b.mesh, b.clouds]).concat([SOL.sun, SOL.ring]).filter(Boolean);
    for (const o of ms) for (const mm of [].concat(o.material)) for (const k of ['map', 'alphaMap']) if (mm[k]) { mm[k].dispose(); mm[k] = null; mm.needsUpdate = true; }
    SOL.texReleased = true;
  } catch (e) { console.warn(e); }
}
function bodyClose(switching) {
  if (!BV.open) return;
  if (!switching) modeFade();
  const v = BV.viewer;
  if (v) { SOL.t = C.JulianDate.toDate(v.clock.currentTime).getTime(); v.destroy(); }
  BV.viewer = null; BV.open = false; BV.list = [];
  const el = document.getElementById('bodyView'); if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
  if (!switching && SOL.open) { if (SOL.texReleased) { SOL.texReleased = false; solApplyTextures(); } SOL.last = 0; SOL.raf = requestAnimationFrame(solFrame); solRebuildOrbits(); }
  scheduleHash();
}
const bodyViewOpen = () => (BV.open ? BV.body : null);
function bodyLangChanged() { if (BV.open) { bodyUi(); bodyInfo(BV.viewer && BV.viewer.selectedEntity); } }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && BV.open) { e.stopImmediatePropagation(); bodyClose(false); } }, true);
