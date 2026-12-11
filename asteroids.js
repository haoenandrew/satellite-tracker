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
  if (ap) extra += `<button class="sol-cta" id="astAppr" data-jd="${ap.jd}">${ic('clock')}${L('跳到最接近地球的那一刻', 'Jump to the closest approach')}</button>`;
  extra += cometLookBtn(c).replace(L('從地球夜空仰望此彗星', 'Look up at it from Earth'), L('從地球夜空仰望此小行星', 'Look up at it from Earth'))
    + `<div class="sol-src">${L('軌道:JPL 小天體資料庫(二體近似,離元期愈遠愈不準,屬示意軌道);視星等只用絕對星等 H 粗估;標示的是小行星中心位置,不是它的外形與大小', 'Orbit: JPL Small-Body Database (two-body approximation, schematic); magnitude is a rough estimate from H; the dot marks its centre, not its size or shape')}</div>`;
  return { title: comN(c), rows, extra };
}

/* 把時間跳到某個 JD(暫停),讓使用者看那一刻的軌道 */
function astJump(jd, msg) {
  SOL.t = (jd - 2440587.5) * 864e5; SOL.playing = false; SOL.speed = 1; solUi(); solRebuildOrbits(); solSync(true);
  if (msg) setStatus(msg, 7000);
}
function astBindInfo(ex, s) {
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
