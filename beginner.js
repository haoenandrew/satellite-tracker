/* 新手友善:專有名詞提示、生活化比喻、接近預警白話分級、一鍵情境預設包 */
'use strict';

Object.assign(I18N.zh, {
  trail_mode: '軌跡顯示', tm_faded: '未選取的淡化(預設)', tm_all: '全部完整顯示', tm_sel: '只顯示選取的',
  presets: '快速情境',
  ps_crew: '有人住的太空站', ps_tw: '台灣衛星家族', ps_gps: '頭頂上的定位衛星', ps_debris: '太空撞擊碎片現場', ps_wx: '氣象衛星 + 即時雲圖',
});
Object.assign(I18N.en, {
  trail_mode: 'Trail display', tm_faded: 'Faded when not selected (default)', tm_all: 'All in full', tm_sel: 'Selected only',
  presets: 'Quick scenes',
  ps_crew: 'Inhabited stations', ps_tw: 'Taiwan satellites', ps_gps: 'Navigation overhead', ps_debris: 'Debris fields', ps_wx: 'Weather + live clouds',
});

/* ---------- 名詞小字典(滑鼠停在名詞上會顯示) ---------- */
const GLOSS = {
  p_norad: ['美國太空司令部替每個在軌物體編的唯一號碼,可以用它精準搜尋。', 'A unique number assigned to every tracked object; handy for exact searches.'],
  p_intl: ['格式「發射年份-當年第幾次發射-同一次發射的第幾個物體」,例如 98067A = 1998 年第 67 次發射的主體。', 'Format: launch year – launch number that year – piece letter, e.g. 98067A = main body of the 67th launch of 1998.'],
  p_incl: ['軌道面和赤道的夾角。0° 繞著赤道飛,90° 飛過南北極;角度越大,能飛越的緯度越高。', 'Angle between the orbit plane and the equator. 0° circles the equator, 90° passes over the poles.'],
  p_period: ['繞地球一圈所需的時間。', 'Time to complete one orbit.'],
  p_pa: ['離地球表面最近(近地點)與最遠(遠地點)的高度。兩者接近代表軌道接近圓形。', 'Lowest and highest altitude above Earth. Similar values mean a near-circular orbit.'],
  p_ecc: ['軌道的扁平程度:0 是正圓,越接近 1 越扁長。', 'How stretched the orbit is: 0 is a circle, closer to 1 is more elongated.'],
  p_tle: ['這份軌道資料的測量時間。越接近現在,預測的位置越準。', 'When this orbital data was measured. The closer to now, the more accurate the predicted position.'],
  p_size: ['雷達看到的大小(Radar Cross-Section),不等於實際尺寸。', 'Size as seen by radar; not the physical size.'],
  p_status: ['+ 表示仍在運作;− 表示已停止運作但還在軌道上。', '+ means operational; − means no longer operating but still in orbit.'],
};
const glossAttr = (k) => (GLOSS[k] ? ` class="gl" title="${esc(GLOSS[k][lang === 'en' ? 1 : 0])}"` : '');

/* ---------- 生活化比喻 ---------- */
function altNote(km) {
  if (km < 2000) return tx(`≈ 台北到高雄直線距離(約 300 km)的 ${(km / 300).toFixed(1)} 倍`, `≈ ${(km / 300).toFixed(1)}× the Taipei–Kaohsiung distance (~300 km)`);
  const x = km / 12742;
  return x >= 1 ? tx(`≈ 地球直徑的 ${x.toFixed(1)} 倍`, `≈ ${x.toFixed(1)}× Earth's diameter`) : tx(`≈ 地球直徑的 ${(x * 100).toFixed(0)}%`, `≈ ${(x * 100).toFixed(0)}% of Earth's diameter`);
}
function periodNote(no, a) {
  const v = Math.sqrt(398600.4418 / a), per = (2 * Math.PI) / no;
  const geo = per > 1400 && per < 1480;
  return tx(`平均速度約 ${v.toFixed(1)} km/s(約子彈的 ${(v / 0.9).toFixed(0)} 倍)` + (geo ? ';和地球自轉同步,看起來停在天空同一處' : ''),
    `mean speed ≈ ${v.toFixed(1)} km/s (~${(v / 0.9).toFixed(0)}× a bullet)` + (geo ? '; matches Earth\'s rotation, so it seems to hover over one spot' : ''));
}
function inclNote(i) {
  if (i >= 96 && i <= 100) return tx('太陽同步軌道:每天在當地差不多同一時間飛過,適合拍照遙測', 'Sun-synchronous: passes at about the same local time every day, ideal for imaging');
  if (i >= 85 && i <= 95) return tx('極軌道:飛過南北兩極,最終能掃過整個地球', 'Polar orbit: crosses both poles and eventually scans the whole Earth');
  if (i < 5) return tx('赤道軌道:只在赤道上空飛', 'Equatorial orbit: stays above the equator');
  if (Math.abs(i - 51.6) < 0.5) return tx('和國際太空站同樣的傾角', 'Same inclination as the ISS');
  return '';
}

/* ---------- 接近預警:科學記號 → 白話分級 ---------- */
function riskLabel(p) {
  const odds = p > 0 ? Math.round(1 / p) : 0;
  const lv = p >= 1e-4 ? tx('高關注', 'High') : p >= 1e-5 ? tx('中', 'Medium') : tx('低風險', 'Low');
  return `${lv} · ${tx('約 1 / ' + odds.toLocaleString(locale()), '≈ 1 in ' + odds.toLocaleString(locale()))}`;
}

/* ---------- 一鍵情境預設包 ---------- */
const PRESETS = [
  { k: 'ps_crew', ic: 'sat', groups: ['stations'], sel: '25544' },
  { k: 'ps_tw', ic: 'pin', groups: ['taiwan'], view: [121, 24, 6.5e6] },
  { k: 'ps_gps', ic: 'compass', groups: ['gps-ops'] },
  { k: 'ps_debris', ic: 'close', groups: ['fengyun-1c-debris', 'cosmos-2251-debris', 'iridium-33-debris', 'cosmos-1408-debris'] },
  { k: 'ps_wx', ic: 'globe', groups: ['weather'], clouds: true },
];
async function applyPreset(p) {
  for (const g of GROUPS) layerState[g.k].on = p.groups.includes(g.k);
  renderLayers();
  for (const k of p.groups) if (!layerState[k].loaded) await loadLayer(k);
  const cl = $('#optClouds');
  if (cl && cl.checked !== !!p.clouds) { cl.checked = !!p.clouds; cl.dispatchEvent(new Event('change')); }
  applyVisibility(); update(true);
  if (p.view) viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(p.view[0], p.view[1], p.view[2]), duration: 1.6 });
  else if (!p.sel) viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(121, 24, 2.2e7), duration: 1.6 });
  if (p.sel) { const s = satMap.get(p.sel) || (await loadSingle(p.sel).catch(() => null)); if (s) select(s); }
}
function presetsInit() {
  const pane = document.querySelector('.pane[data-pane="sat"]'); if (!pane || $('#presets')) return;
  const box = document.createElement('div'); box.id = 'presets'; box.className = 'presets';
  pane.insertBefore(box, pane.firstChild);
  const draw = () => {
    box.innerHTML = `<h3 class="ph">${esc(t('presets'))}</h3><div class="pchips">${PRESETS.map((p, i) => `<button class="pchip" data-i="${i}">${ic(p.ic, 'tiny')}<span>${esc(t(p.k))}</span></button>`).join('')}</div>`;
    box.querySelectorAll('.pchip').forEach((b) => (b.onclick = () => applyPreset(PRESETS[+b.dataset.i])));
  };
  draw();
  window.presetsRedraw = draw;
}

/* ---------- 過境預報:每一筆加上「天空軌跡弧線」與「仰望預覽」 ---------- */
Object.assign(I18N.zh, { pass_look: '仰望預覽', pass_arc_tip: '天空圖:中心 = 頭頂,外圈 = 地平線;綠點升起、黃點最高、紅點落下' });
Object.assign(I18N.en, { pass_look: 'Look up', pass_arc_tip: 'Sky chart: center = zenith, edge = horizon; green = rise, yellow = peak, red = set' });
function passPath(sat, p) {
  const pts = [];
  for (let tm = p.rise; tm <= p.set + 1; tm += 30000) {
    const d = new Date(tm), pv = satellite.propagate(sat.rec, d); if (!pv.position) continue;
    const la = satellite.ecfToLookAngles(obs.gd, satellite.eciToEcf(pv.position, satellite.gstime(d)));
    pts.push([la.azimuth / D2R, la.elevation / D2R, tm]);
  }
  return pts;
}
function skyArcSvg(pts, p) {
  const S = 84, cx = S / 2, cy = S / 2, R = 34, pos = ([az, el]) => [cx + R * (1 - el / 90) * Math.sin(az * D2R), cy - R * (1 - el / 90) * Math.cos(az * D2R)];
  const xy = pts.map(pos), peak = pts.reduce((m, q) => (q[1] > m[1] ? q : m), pts[0]);
  const dot = (q, c, r) => { const [x, y] = pos(q); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c}"/>`; };
  const lab = [['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([n, a]) => `<text x="${(cx + (R + 7) * Math.sin(a * D2R)).toFixed(1)}" y="${(cy - (R + 7) * Math.cos(a * D2R) + 3).toFixed(1)}" text-anchor="middle" font-size="8" fill="currentColor" opacity=".6">${lang === 'zh' ? '北東南西'['NESW'.indexOf(n)] : n}</text>`).join('');
  return `<svg class="skyarc" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" aria-hidden="true"><circle cx="${cx}" cy="${cy}" r="${R}" fill="rgba(0,0,0,.25)" stroke="currentColor" stroke-opacity=".35"/><circle cx="${cx}" cy="${cy}" r="${R * 2 / 3}" fill="none" stroke="currentColor" stroke-opacity=".15"/><circle cx="${cx}" cy="${cy}" r="${R / 3}" fill="none" stroke="currentColor" stroke-opacity=".15"/>${lab}<polyline points="${xy.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#ffd54f" stroke-width="2" stroke-linecap="round"/>${dot(pts[0], '#66bb6a', 3)}${dot(peak, '#ffd54f', 3.2)}${dot(pts[pts.length - 1], '#ef5350', 3)}</svg>`;
}
const _bindPassRows = bindPassRows;
bindPassRows = function (root, sat, passes) {
  _bindPassRows(root, sat, passes);
  root.querySelectorAll('.pass').forEach((row) => {
    const p = passes[+row.dataset.i];
    if (!p || p.set - p.rise > 20 * 3600e3 || row.querySelector('.arc')) return;
    const pts = passPath(sat, p); if (pts.length < 2) return;
    row.querySelector('.ph').insertAdjacentHTML('afterend', `<div class="arc" title="${esc(t('pass_arc_tip'))}">${skyArcSvg(pts, p)}<button class="btn look">${ic('eye', 'tiny')} ${esc(t('pass_look'))}</button></div>`);
    row.querySelector('.look').onclick = (e) => {
      e.stopPropagation();
      const peak = pts.reduce((m, q) => (q[1] > m[1] ? q : m), pts[0]);
      if (typeof saveView === 'function') saveView();
      if (typeof setFollow === 'function') setFollow(false);
      viewer.clock.currentTime = C.JulianDate.fromDate(new Date(peak[2]));
      const real = satMap.get(sat.id); if (real && real.vis && selected !== real) select(real, { noFollow: true });
      viewer.camera.setView({ destination: C.Cartesian3.fromDegrees(obs.lon, obs.lat, 15), orientation: { heading: peak[0] * D2R, pitch: Math.max(5, peak[1] * 0.8) * D2R, roll: 0 } });
      setStatus(t('jumped', { t: fmtT(peak[2]) }), 3500);
      update(true);
    };
  });
};
