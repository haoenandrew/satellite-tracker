/* 小行星(太陽系模式):沿用 comets.js 的圓錐曲線求解、軌道線、清單、搜尋與「從地球仰望」,這裡只負責小行星專屬的資訊卡與近距離接近榜。
 * 資料:data/asteroids.json(JPL SBDB + CAD,scripts/solar/fetch_asteroids.py 產生)。軌道是二體近似,離元期愈遠誤差愈大;視星等只用 H 估算(忽略相位角)。 */
'use strict';

const AST_MOON_KM = 384400;
const astKm = (au) => au * AU_KM;
const astDistTxt = (km) => (km < 1e6 ? `${fmt(Math.round(km))} km` : `${(km / 1e6).toFixed(2)}M km`);
const astAltTxt = (km) => (km > 6371 ? L(`距地心 ${astDistTxt(km)}(離地表約 ${astDistTxt(km - 6371)})`, `${astDistTxt(km)} from Earth's center (~${astDistTxt(km - 6371)} above the surface)`) : L(`距地心 ${astDistTxt(km)}`, `${astDistTxt(km)} from Earth's center`));
const astMoonTxt = (km) => (km >= AST_MOON_KM * 0.1 ? `${(km / AST_MOON_KM).toFixed(km / AST_MOON_KM < 10 ? 1 : 0)} ${L('倍月距', '× Moon dist.')}` : L('比月球近得多', 'far inside the Moon orbit'));
const astDate = (a) => String(a.cd || '').slice(0, 11).replace(/-/g, ' ');
const astISO = (jd) => new Date((jd - 2440587.5) * 864e5).toISOString().slice(0, 10);

function astInfo(c, q, earth, row, km) {
  const o = c.orbit, jd = solJD(SOL.t), r = Math.hypot(q.x, q.y, q.z), re = Math.hypot(q.x - earth.x, q.y - earth.y, q.z - earth.z);
  let rows = row(L('離太陽', 'From Sun'), km(r)) + row(L('離地球', 'From Earth'), km(re)) + row(L('光時(到地球)', 'Light time (to Earth)'), solLight(re * AU_KM));
  const m = comMag(c, r, re);
  if (m != null) {
    const hint = m < 5.5 ? L('肉眼可見', 'naked eye') : m < 9 ? L('雙筒望遠鏡', 'binoculars') : m < 15 ? L('需要天文望遠鏡', 'telescope needed') : L('極暗,需要大型望遠鏡', 'very faint — large telescope');
    rows += row(L('預估視星等', 'Est. magnitude'), `≈ ${m.toFixed(1)} ${L('等', 'mag')} · ${hint}`);
  }
  if (c.cls) rows += row(L('軌道類別', 'Class'), esc(c.cls));
  if (c.diam_km) rows += row(L('直徑', 'Diameter'), c.diam_km < 1 ? `≈ ${Math.round(c.diam_km * 1000)} m` : `≈ ${c.diam_km >= 100 ? Math.round(c.diam_km) : c.diam_km.toFixed(1)} km`);
  if (c.rot_h) rows += row(L('自轉週期', 'Rotation'), `${c.rot_h < 100 ? c.rot_h.toFixed(2) : Math.round(c.rot_h)} ${L('小時', 'h')}`);
  if (c.spec) rows += row(L('光譜型', 'Spectral type'), esc(c.spec));
  const P = c.T; if (P) rows += row(L('公轉週期', 'Period'), `${(P / 365.25).toFixed(2)} ${L('年', 'yr')}`);
  rows += row(L('近日點 / 遠日點', 'Perihelion / aphelion'), `${o.q.toFixed(2)} / ${(c.a * (1 + o.e)).toFixed(2)} AU`) + row(L('軌道傾角', 'Inclination'), `${o.i.toFixed(1)}°`);
  if (c.moid_au != null) rows += row(L('與地球最小軌道交會距離', 'Earth MOID'), `${c.moid_au.toFixed(4)} AU (${astDistTxt(astKm(c.moid_au))})`);
  const ap = (COM.approaches || []).filter((a) => a.des === c.des && a.jd > jd - 1).sort((a, b) => a.jd - b.jd)[0];
  if (ap) rows += row(L('下次近距離接近地球', 'Next close approach'), `${astISO(ap.jd)} · ${astAltTxt(astKm(ap.dist_au))}(${astMoonTxt(astKm(ap.dist_au))})`);
  let extra = (c.desc_zh || c.desc_en) ? `<p class="sol-sum">${esc(L(c.desc_zh, c.desc_en))}</p>` : '';
  if (c.missions && c.missions.length) {
    extra += `<div class="sol-sub">${L('造訪它的探測器', 'Visited by')}</div><div class="sol-chips">${c.missions.map((tag) => { const x = SOL.byTag.get(tag); return x ? `<a data-tag="${esc(tag)}">${esc(L(x.m.name_zh || x.m.name, x.m.name))}</a>` : ''; }).join('')}</div>`;
  }
  const sh = astShapeOf(c);
  if (sh && sh.mesh) extra += `<button class="sol-cta" id="astShape">${ic('telescope')}${L('飛近看它的真實外形(3D)', 'Fly in to see its real shape (3D)')}</button><div class="sol-src">${L('外形:' + (sh.mesh === 'eros' ? 'NASA PDS(R. Gaskell,依尼爾號影像重建)' : 'JAXA 等(Watanabe 2019,依隼鳥 2 號影像重建)') + ';顏色為示意。', 'Shape: ' + (sh.mesh === 'eros' ? 'NASA PDS (R. Gaskell, from NEAR images)' : 'JAXA et al. (Watanabe 2019, from Hayabusa2 images)') + '; colour is illustrative.')}</div>`;
  else if (sh && sh.arro) extra += `<button class="sol-cta" id="astShape">${ic('telescope')}${L('飛近看它的外形(3D)', 'Fly in to see its shape (3D)')}</button><div class="sol-src">${L('外形依新視野號公布的尺寸製作(兩塊壓扁的天體,全長約 36 公里);表面起伏與自轉相位為示意。', 'Shape built from the dimensions published by New Horizons (two flattened lobes, about 36 km long); surface relief and rotation phase are illustrative.')}</div>`;
  else if (sh && sh.proc) extra += `<button class="sol-cta" id="astShape">${ic('telescope')}${L('飛近看示意外形(3D,非真實形狀)', 'Fly in to a schematic shape (3D, not real)')}</button><div class="sol-src">${L('這顆小行星沒有公開的形狀模型,畫面是依直徑與編號隨機產生的「示意形狀」:大小對,但凹凸、長短軸比例都是假的,不是它真實的樣子。自轉速度取自小行星資料。', 'No public shape model exists for this asteroid. The body shown is a procedurally generated schematic: the size is right, but lumps and axis ratios are made up. Spin rate is from the asteroid data.')}</div>`;
  else if (sh) extra += `<button class="sol-cta" id="astShape">${ic('telescope')}${L('飛近看它的真實外形(3D)', 'Fly in to see its real shape (3D)')}</button><div class="sol-src">${L('外形:', 'Shape: ')}${esc(sh.credit)}${L('。已壓成經緯度半徑格近似(抹掉懸垂與凹洞,保留整體輪廓與大型地形);自轉軸方向為示意,轉速取自小行星資料。', '. Reduced to a latitude-longitude radius grid (overhangs and pits are smoothed out; overall outline and large relief are kept); spin axis direction is illustrative, spin rate is from the asteroid data.')}</div>`;
  if (ap) extra += `<button class="sol-cta" id="astAppr" data-jd="${ap.jd}">${ic('clock')}${L('跳到最接近地球的那一刻', 'Jump to the closest approach')}</button>`;
  extra += cometLookBtn(c).replace(L('從地球夜空仰望此彗星', 'Look up at it from Earth'), L('從地球夜空仰望此小行星', 'Look up at it from Earth'))
    + `<div class="sol-src">${L('軌道:JPL 小天體資料庫(二體近似,離元期愈遠愈不準,屬示意軌道);視星等只用絕對星等 H 粗估;' + (sh && sh.proc ? '拉近時畫的是依直徑隨機產生的示意形狀,不是真實外形' : sh ? '拉近時畫的是依真實形狀模型簡化的外形' : '標示的是小行星中心位置,不是它的外形與大小') + '', 'Orbit: JPL Small-Body Database (two-body approximation, schematic); magnitude is a rough estimate from H; ' + (sh && sh.proc ? 'zoomed in, the body is a procedurally generated schematic, not its real shape' : sh ? 'zoomed in, the drawn body is simplified from a real shape model' : 'the dot marks its centre, not its size or shape') + '')}</div>`;
  return { title: comN(c), rows, extra };
}

/* 把時間跳到某個 JD(暫停),讓使用者看那一刻的軌道 */
function astJump(jd, msg) {
  SOL.t = (jd - 2440587.5) * 864e5; SOL.playing = false; SOL.speed = 1; solUi(); solRebuildOrbits(); solSync(true);
  if (msg) setStatus(msg, 7000);
}
function astBindInfo(ex, s) {
  const sb = ex.querySelector('#astShape');
  if (sb) sb.onclick = () => { const c = COM.byId.get(s.k), R = astShapeR(s.k); if (!c || !R) return; SOL.view.follow = { t: 'c', k: s.k }; SOL.view.snap = true; SOL.view.dist = R * 4; SOL.view.el = 0.35; setStatus(L('已飛近 ' + comN(c) + '(實際大小;拖曳旋轉、滾輪縮放)', 'Flew in to ' + comN(c) + ' (true size; drag to rotate, scroll to zoom)'), 6000); };
  const b = ex.querySelector('#astAppr'); if (!b) return;
  b.onclick = () => { const jd = +b.dataset.jd; astJump(jd, L('已跳到最接近地球的時刻:' + astISO(jd) + '(時間已暫停,按播放繼續)', 'Jumped to closest approach: ' + astISO(jd) + ' (paused — press play)')); SOL.view.dist = Math.max(0.05, Math.min(0.5, SOL.view.dist)); };
}

/* 清單裡的「近距離接近榜」 */
function astApproachHtml() {
  const jd = solJD(SOL.t), list = (COM.approaches || []).filter((a) => a.jd > jd - 1).slice(0, 12);
  if (!list.length) return '';
  return `<div class="sol-sub com-sub">${ic('cal', 'tiny')} ${L('未來十年近距離接近榜', 'Closest approaches, next 10 years')}</div>` + list.map((a) => {
    const k = astKm(a.dist_au), zh = (COM.list.find((c) => c.ast && c.des === a.des) || {}).name_zh;
    return `<div class="sol-it ast-ap" data-jd="${a.jd}" data-des="${esc(a.des)}"><i class="d-a"></i><span>${esc((lang === 'zh' && zh) || a.name.replace(/^\s*\d+\s+/, ''))}</span><small>${esc(astISO(a.jd))} · ${esc(astAltTxt(k))}</small></div>`;
  }).join('') + `<div class="sol-src">${L('榜單範圍:JPL 近距離接近資料庫(CAD)中,未來十年內距地心小於 0.02 AU(約 300 萬公里)、依距離排序的前 25 筆;不是完整的小行星風險名單。距離為「離地心」,離地表要再減約 6,371 公里。', 'Scope: the 25 closest approaches in the next 10 years within 0.02 AU of Earth center, from JPL CAD — not a complete risk list. Distances are measured to Earth center; subtract ~6,371 km for altitude.')}</div>`;
}
function astBindList(el) {
  el.querySelectorAll('.ast-ap').forEach((d) => (d.onclick = () => {
    const jd = +d.dataset.jd, c = COM.list.find((x) => x.ast && x.des === d.dataset.des);
    astJump(jd, L('已跳到最接近地球的時刻:' + astISO(jd) + '(時間已暫停)', 'Jumped to closest approach: ' + astISO(jd) + ' (paused)'));
    if (c) solSelect({ t: 'c', k: c.id }); else solSelect({ t: 'b', k: 'Earth' });
    SOL.view.dist = 0.3;
  }));
}


/* ---------- 3D 外形(真實形狀模型壓成經緯度半徑格;data/shapes/,由 scripts/solar/build_shapes.py 產生) ---------- */
const AST_SH = { real: false, idx: null, mesh: null, des: null, loading: null, k: SOL_UNIT / AU_KM };
fetch('data/shapes/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { AST_SH.idx = j; }).catch(() => {});
const AST_MESH = { 433: ['eros', 17000], 162173: ['ryugu', 500], '67P': ['c67p', 2600] }, COM_NUC = { '9P': 6, '81P': 4 };   // 真實三角網格 [檔名, 最大半徑公尺];沒有網格的彗核用公布的平均直徑(公里)畫示意外形
const astMeshOf = (c) => { const k = AST_MESH[c.des] || AST_MESH[c.id]; return k ? { mesh: k[0], rmax_m: k[1] } : null; };
const astShapeOf = (c) => (c && (astMeshOf(c) || (COM_NUC[c.id] && astProc(c)))) || (c && c.ast && ((AST_SH.real && AST_SH.idx && AST_SH.idx.shapes[c.des]) || (c.diam_km > 0 ? astProc(c) : null))) || null;
function astRng(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
function astProc(c) {   // 依直徑與編號產生固定的示意參數(同一顆每次都長一樣)
  if (c._proc) return c._proc; if (c.des === '486958') return (c._proc = { proc: true, arro: true, rmax_m: 18200 });   // 阿羅科斯:用航程導覽依公開尺寸做的雙葉外形(voyage.js)
  const rnd = astRng('ast' + c.des), D = c.diam_km || COM_NUC[c.id], big = D > 400, mid = D > 100;
  const el = big ? 1 + rnd() * 0.05 : mid ? 1.05 + rnd() * 0.2 : 1.1 + rnd() * 0.6, fl = big ? 1 + rnd() * 0.04 : 1 + rnd() * 0.3;
  const a = D / 2 * Math.cbrt(el * fl) , b = a / el, cc = b / fl;   // 體積約等於同直徑球
  const amp = big ? 0.015 : mid ? 0.05 : 0.09, waves = [], craters = [];
  for (let i = 0; i < 7; i++) { const v = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1], n = Math.hypot(...v) || 1, f = 1.5 + rnd() * 5; waves.push([v[0] / n * f, v[1] / n * f, v[2] / n * f, rnd() * 6.283, (0.4 + rnd()) / (1 + f * 0.25)]); }
  for (let i = 0; i < (big ? 6 : 10); i++) { const v = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1], n = Math.hypot(...v) || 1; craters.push([v[0] / n, v[1] / n, v[2] / n, 0.12 + rnd() * 0.3, 0.04 + rnd() * 0.08]); }
  return (c._proc = { proc: true, a, b, cc, amp, waves, craters, rmax_m: a * 1000 * (1 + amp * 1.6) });
}
function astProcR(P, x, y, z) {   // 單位方向 → 半徑(km)
  const re = 1 / Math.sqrt((x / P.a) ** 2 + (y / P.b) ** 2 + (z / P.cc) ** 2); let n = 0, w = 0;
  for (const q of P.waves) { n += Math.sin(q[0] * x * 3 + q[1] * y * 3 + q[2] * z * 3 + q[3]) * q[4]; w += q[4]; }
  let k = 1 + P.amp * (n / w);
  for (const q of P.craters) { const d = Math.acos(Math.max(-1, Math.min(1, x * q[0] + y * q[1] + z * q[2]))) / q[3]; if (d < 1.15) k -= q[4] * P.amp * 6 * (d < 1 ? 1 - d * d : 0) - (d >= 1 ? q[4] * P.amp * 2 * (1.15 - d) : 0); }
  return re * k;
}
function astShapeR(k) { const c = COM.byId && COM.byId.get(k), sh = astShapeOf(c); return sh ? sh.rmax_m / 1000 * AST_SH.k * 1.0 : 0; }   // 最大半徑(場景單位)
async function astShapeBuild(c, sh) {
  AST_SH.loading = c.des || c.id; const drop = () => { const o = AST_SH.mesh; if (o) { SOL.scene.remove(o); o.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); q.material.dispose(); } }); } };
  try {
    if (sh.mesh) { await lateLoad(); await smLoad([sh.mesh]); const g = new THREE.Mesh(SMG.geo[sh.mesh].clone(), new THREE.MeshStandardMaterial({ color: sh.mesh === 'eros' ? 0x9b8a72 : 0x6a655f, roughness: 1, metalness: 0 })); g.scale.setScalar(AST_SH.k / 1000); g.visible = false; g.frustumCulled = false; SOL.scene.add(g); drop(); AST_SH.mesh = g; AST_SH.des = c.des || c.id; AST_SH.loading = null; return; }
    if (sh.arro) { await lateLoad(); const g = voyArrokoth(); g.scale.setScalar(AST_SH.k); g.visible = false; g.traverse((q) => { q.frustumCulled = false; }); SOL.scene.add(g); drop(); AST_SH.mesh = g; AST_SH.des = c.des || c.id; AST_SH.loading = null; return; }
    const nla = sh.proc ? 60 : AST_SH.idx.nlat, nlo = sh.proc ? 120 : AST_SH.idx.nlon, r = sh.proc ? null : new Uint16Array(await (await fetch('data/shapes/' + sh.file)).arrayBuffer());
    const pos = new Float32Array(nla * nlo * 3), idx = [];
    for (let i = 0; i < nla; i++) {
      const la = -Math.PI / 2 + Math.PI * i / (nla - 1);
      for (let j = 0; j < nlo; j++) {
        const lo = 2 * Math.PI * j / (nlo - 1), o = (i * nlo + j) * 3, ux = Math.cos(la) * Math.cos(lo), uy = Math.cos(la) * Math.sin(lo), uz = Math.sin(la);
        const rr = sh.proc ? astProcR(sh, ux, uy, uz) : r[i * nlo + j] / 1000, x = ux * rr, y = uy * rr, z = uz * rr;   // km
        pos[o] = x; pos[o + 1] = z; pos[o + 2] = -y;   // 形狀座標 → Three(北極朝上)
      }
    }
    for (let i = 0; i < nla - 1; i++) for (let j = 0; j < nlo - 1; j++) { const a = i * nlo + j, b = a + 1, d = a + nlo, e = d + 1; idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 1, metalness: 0 }));
    m.scale.setScalar(AST_SH.k); m.frustumCulled = false; m.visible = false; SOL.scene.add(m);
    drop();
    AST_SH.mesh = m; AST_SH.des = c.des || c.id;
  } catch (e) { console.warn('shape load failed', e); AST_SH.des = c.des || c.id; }
  AST_SH.loading = null;
}
function astShapeFrame() {
  const m = AST_SH.mesh, s = SOL.sel;
  const tid = (typeof COM !== 'undefined' && COM.evTarget) ? COM.evTarget : (s && s.t === 'c' ? s.k : null);
  const c = tid && COM.byId ? COM.byId.get(tid) : null, sh = astShapeOf(c);
  if (!sh || SOL.mode !== 'real') { if (m) m.visible = false; return; }
  if (AST_SH.des !== (c.des || c.id)) { if (!AST_SH.loading) astShapeBuild(c, sh); if (m) m.visible = false; return; }
  if (!m) return;
  const d = SOL.cam.position.distanceTo(c.pos), rSh = astShapeR(c.id);
  m.visible = d < Math.max(2e-4, rSh * 600);
  if (!m.visible) return;
  m.position.copy(c.pos);
  m.rotation.y = c.rot_h ? ((solJD(SOL.t) * 24 / c.rot_h) % 1) * 2 * Math.PI : 0;
}
