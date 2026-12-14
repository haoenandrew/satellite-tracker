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
  if (sh) extra += `<button class="sol-cta" id="astShape">${ic('telescope')}${L('飛近看它的真實外形(3D)', 'Fly in to see its real shape (3D)')}</button><div class="sol-src">${L('外形:', 'Shape: ')}${esc(sh.credit)}${L('。已壓成經緯度半徑格近似(抹掉懸垂與凹洞,保留整體輪廓與大型地形);自轉軸方向為示意,轉速取自小行星資料。', '. Reduced to a latitude-longitude radius grid (overhangs and pits are smoothed out; overall outline and large relief are kept); spin axis direction is illustrative, spin rate is from the asteroid data.')}</div>`;
  if (ap) extra += `<button class="sol-cta" id="astAppr" data-jd="${ap.jd}">${ic('clock')}${L('跳到最接近地球的那一刻', 'Jump to the closest approach')}</button>`;
  extra += cometLookBtn(c).replace(L('從地球夜空仰望此彗星', 'Look up at it from Earth'), L('從地球夜空仰望此小行星', 'Look up at it from Earth'))
    + `<div class="sol-src">${L('軌道:JPL 小天體資料庫(二體近似,離元期愈遠愈不準,屬示意軌道);視星等只用絕對星等 H 粗估;' + (sh ? '拉近時畫的是依真實形狀模型簡化的外形' : '標示的是小行星中心位置,不是它的外形與大小') + '', 'Orbit: JPL Small-Body Database (two-body approximation, schematic); magnitude is a rough estimate from H; ' + (sh ? 'zoomed in, the drawn body is simplified from a real shape model' : 'the dot marks its centre, not its size or shape') + '')}</div>`;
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
  return `<div class="sol-sub com-sub">${L('📅 未來十年近距離接近榜', '📅 Closest approaches, next 10 years')}</div>` + list.map((a) => {
    const k = astKm(a.dist_au), zh = (COM.list.find((c) => c.ast && c.des === a.des) || {}).name_zh;
    return `<div class="sol-it ast-ap" data-jd="${a.jd}" data-des="${esc(a.des)}"><i class="d-a"></i><span>${esc(zh || a.name.replace(/^\s*\d+\s+/, ''))}</span><small>${esc(astISO(a.jd))} · ${esc(astAltTxt(k))}</small></div>`;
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
const AST_SH = { idx: null, mesh: null, des: null, loading: null, k: SOL_UNIT / AU_KM };
fetch('data/shapes/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { AST_SH.idx = j; }).catch(() => {});
const astShapeOf = (c) => (c && c.ast && AST_SH.idx && AST_SH.idx.shapes[c.des]) || null;
function astShapeR(k) { const c = COM.byId && COM.byId.get(k), sh = astShapeOf(c); return sh ? sh.rmax_m / 1000 * AST_SH.k * 1.0 : 0; }   // 最大半徑(場景單位)
async function astShapeBuild(c, sh) {
  AST_SH.loading = c.des;
  try {
    const buf = await (await fetch('data/shapes/' + sh.file)).arrayBuffer(), r = new Uint16Array(buf), nla = AST_SH.idx.nlat, nlo = AST_SH.idx.nlon;
    const pos = new Float32Array(nla * nlo * 3), idx = [];
    for (let i = 0; i < nla; i++) {
      const la = -Math.PI / 2 + Math.PI * i / (nla - 1);
      for (let j = 0; j < nlo; j++) {
        const lo = 2 * Math.PI * j / (nlo - 1), rr = r[i * nlo + j] / 1000, o = (i * nlo + j) * 3;   // km
        const x = Math.cos(la) * Math.cos(lo) * rr, y = Math.cos(la) * Math.sin(lo) * rr, z = Math.sin(la) * rr;
        pos[o] = x; pos[o + 1] = z; pos[o + 2] = -y;   // 形狀座標 → Three(北極朝上)
      }
    }
    for (let i = 0; i < nla - 1; i++) for (let j = 0; j < nlo - 1; j++) { const a = i * nlo + j, b = a + 1, d = a + nlo, e = d + 1; idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 1, metalness: 0 }));
    m.scale.setScalar(AST_SH.k); m.frustumCulled = false; m.visible = false; SOL.scene.add(m);
    if (AST_SH.mesh) { SOL.scene.remove(AST_SH.mesh); AST_SH.mesh.geometry.dispose(); AST_SH.mesh.material.dispose(); }
    AST_SH.mesh = m; AST_SH.des = c.des;
  } catch (e) { console.warn('shape load failed', e); AST_SH.des = c.des; }
  AST_SH.loading = null;
}
function astShapeFrame() {
  const m = AST_SH.mesh, s = SOL.sel, c = s && s.t === 'c' && COM.byId ? COM.byId.get(s.k) : null, sh = astShapeOf(c);
  if (!sh || SOL.mode !== 'real') { if (m) m.visible = false; return; }
  if (AST_SH.des !== c.des) { if (!AST_SH.loading) astShapeBuild(c, sh); if (m) m.visible = false; return; }
  if (!m) return;
  const d = SOL.cam.position.distanceTo(c.pos);
  m.visible = d < 2e-4;   // 約 3 萬公里內才畫(再遠只是不到 1 像素)
  if (!m.visible) return;
  m.position.copy(c.pos);
  m.rotation.y = c.rot_h ? ((solJD(SOL.t) * 24 / c.rot_h) % 1) * 2 * Math.PI : 0;
}
