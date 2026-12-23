/* 階段 E:進階內容(E3 再入預報先不做)
 * E1 太空碎片(圖層在 catalog.js、著色方式「物件類型」在 app.js)  E2 相撞預警(SOCRATES)
 * E4 衛星比較  E5 星鏈專區(殼層、軌道面、覆蓋)  E6 台灣專區
 * 資料由 GitHub Actions 預抓到 gpdata 分支(scripts/prefetch.py)。
 */
'use strict';

Object.assign(I18N.zh, {
  pt_more: '更多', cm_type: '物件類型', cmp_add: '加入衛星比較',
  conj_title: '相撞預警(近距離接近)', conj_hint: '資料:CelesTrak SOCRATES。列出未來幾天預測會最靠近的物件;SOCRATES 只用公開的 TLE 估算,誤差很大,機率常被高估,僅供參考,不代表一定會相撞。星鏈與星鏈之間的接近不列入。點一筆可跳到那個時刻。',
  conj_none: '目前沒有資料', conj_tca: '最接近', conj_range: '最小距離', conj_speed: '相對速度', conj_prob: '碰撞機率', conj_going: '正在跳到最接近的時刻…',
  conj_fail: '無法載入這兩個物件的軌道資料', conj_updated: '更新於 {t}', conj_link: '連線距離',
  cmp_title: '衛星比較', cmp_hint: '在衛星面板按「加入衛星比較」,或用下面的按鈕把目前選取的衛星放進 A / B。', cmp_a: '目前選取 → A', cmp_b: '目前選取 → B', cmp_clear: '清除',
  cmp_alt: '平均高度', cmp_spd: '目前速度', cmp_vc: '圓軌道速度', cmp_orbit: '軌道類型', cmp_empty: '還沒有選任何衛星',
  star_title: '星鏈專區', star_hint: '依軌道傾角與高度把 Starlink 分成幾個「殼層」,看各層有幾顆、軌道面怎麼分布,以及地面上各緯度同時看得到幾顆。',
  star_load: '載入 Starlink(約 10,000 顆)', star_loading: '載入中…', star_total: '共 {n} 顆(目前顯示 {m} 顆)', star_shells: '軌道殼層(依軌道傾角分)', star_alt_med: '高度中位數約 {a} km', star_clear: '顯示全部殼層',
  star_other: '其他(升軌中或特殊軌道)', star_planes: '軌道面分布(升交點赤經,每 10° 一格)', star_cov: '同時可見顆數(仰角 ≥ 25°,依緯度)', star_cov_note: '依目前位置計算的平均值;只算目前顯示的 Starlink。',
  tw_title: '台灣專區', tw_sats: '台灣的衛星({n})', tw_show_all: '在地球上顯示全部台灣衛星', tw_hide: '隱藏台灣衛星', tw_series: '福衛與國家太空中心', tw_launches: '相關發射',
  tw_none_launch: '近期的發射清單中沒有找到台灣相關的任務', tw_site: '飛到九鵬基地', tw_obs: '以台北為觀測點(看過境)', tw_ops: '運作中', tw_nonops: '已停止運作',
  tw_nodata: '台灣衛星資料尚未載入', tw_updated: '衛星清單依 CelesTrak SATCAT(擁有者為台灣)',
  tw_info: '<li><b>福衛二號</b>(2004):遙測衛星,於 2016 年結束任務。</li><li><b>福衛三號</b>(2006):六顆一組的星系,觀測氣象與電離層,已逐步退役。</li><li><b>福衛五號</b>(2017):國家太空中心自主研發的光學遙測衛星。</li><li><b>福衛七號</b>(2019):六顆低傾角的無線電掩星衛星,觀測大氣與電離層。</li><li><b>福衛八號</b>系列:新一代遙測衛星,首批於 2025 年底發射。</li><li>以上為簡述,細節請見國家太空中心(TASA)官網。</li>',
});
Object.assign(I18N.en, {
  pt_more: 'More', cm_type: 'Object type', cmp_add: 'Add to comparison',
  conj_title: 'Close approaches (conjunctions)', conj_hint: 'Data: CelesTrak SOCRATES. Objects predicted to pass closest in the next few days; SOCRATES uses only public TLEs, so errors are large and probabilities are often overestimated — for reference only, not a predicted collision. Starlink-to-Starlink approaches are left out. Click one to jump to that moment.',
  conj_none: 'No data', conj_tca: 'Closest approach', conj_range: 'Min distance', conj_speed: 'Relative speed', conj_prob: 'Collision probability', conj_going: 'Jumping to the closest approach…',
  conj_fail: 'Could not load orbit data for these objects', conj_updated: 'Updated {t}', conj_link: 'Distance',
  cmp_title: 'Compare satellites', cmp_hint: 'Press "Add to comparison" in a satellite panel, or use the buttons below to put the selected satellite into A / B.', cmp_a: 'Selected → A', cmp_b: 'Selected → B', cmp_clear: 'Clear',
  cmp_alt: 'Mean altitude', cmp_spd: 'Current speed', cmp_vc: 'Circular-orbit speed', cmp_orbit: 'Orbit class', cmp_empty: 'No satellite chosen yet',
  star_title: 'Starlink', star_hint: 'Groups Starlink into "shells" by inclination and altitude: how many satellites per shell, how the orbital planes are spread, and how many are in view at each latitude.',
  star_load: 'Load Starlink (~10,000 satellites)', star_loading: 'Loading…', star_total: '{n} satellites ({m} shown)', star_shells: 'Orbital shells (by inclination)', star_alt_med: 'median altitude ~{a} km', star_clear: 'Show all shells',
  star_other: 'Other (raising orbit or special)', star_planes: 'Orbital planes (RAAN, 10° bins)', star_cov: 'Satellites in view (elevation ≥ 25°) by latitude', star_cov_note: 'Average from current positions; only the Starlink satellites currently shown.',
  tw_title: 'Taiwan', tw_sats: 'Taiwan satellites ({n})', tw_show_all: 'Show all Taiwan satellites on the globe', tw_hide: 'Hide Taiwan satellites', tw_series: 'FORMOSAT & TASA', tw_launches: 'Related launches',
  tw_none_launch: 'No Taiwan-related missions in the current launch lists', tw_site: 'Fly to Jiupeng Base', tw_obs: 'Use Taipei as my location (passes)', tw_ops: 'Operational', tw_nonops: 'Not operational',
  tw_nodata: 'Taiwan satellite data not loaded yet', tw_updated: 'Satellite list from CelesTrak SATCAT (owner: Taiwan)',
  tw_info: '<li><b>FORMOSAT-2</b> (2004): remote-sensing satellite, mission ended in 2016.</li><li><b>FORMOSAT-3</b> (2006): constellation of six for weather and ionosphere sensing; gradually retired.</li><li><b>FORMOSAT-5</b> (2017): optical remote-sensing satellite developed by the national space agency.</li><li><b>FORMOSAT-7</b> (2019): six low-inclination radio-occultation satellites observing the atmosphere and ionosphere.</li><li><b>FORMOSAT-8</b> series: next-generation remote sensing; first batch launched in late 2025.</li><li>Brief summary only — see TASA\'s website for details.</li>',
});

const PE = { conj: null, taiwan: null, cmp: { a: null, b: null }, conjAct: null };
const cleanName = (n) => String(n || '').replace(/\s*\[[^\]]*\]\s*$/, '').trim();
async function loadEJson(name) {
  try { const r = await fetch(GP_BASE + name + '.json'); return r.ok ? await r.json() : null; } catch { return null; }
}
function openSection(id) { $('#' + id).open = true; showPane('more'); }

/* ================= E2:相撞預警 ================= */
function renderConj() {
  const el = $('#conjList');
  if (!el) return;
  const ev = (PE.conj?.events || []).filter((e) => Date.parse(e.tca) > Date.now() && +e.id1 < 100000 && +e.id2 < 100000);
  if (!ev.length) { el.innerHTML = `<div class="empty">${esc(t('conj_none'))}</div>`; return; }
  el.innerHTML = `<div class="cj-note">${ic('info', 'tiny')} ${esc(tx('以下是依公開軌道資料(TLE)估算的「最接近距離」,不代表會相撞。距離與機率的誤差可達數公里,僅供參考。', 'Estimated closest approaches from public orbital data (TLE). They do not mean a collision will happen; uncertainty can be several km.'))}</div>` + ev.slice(0, 30).map((e, i) => {
    const ms = Date.parse(e.tca) - Date.now(), h = Math.floor(ms / 3600e3), d = Math.floor(h / 24);
    return `<div class="cj" data-i="${i}"><span class="pr ${e.prob >= 1e-4 ? 'hi' : ''}" title="${esc(t('conj_prob'))}: ${e.prob.toExponential(1)}">${esc(riskLabel(e.prob))}</span>
      <b>${esc(cleanName(e.n1))} × ${esc(cleanName(e.n2))}</b>
      <small>${esc(t('conj_tca'))}: ${esc(new Date(e.tca).toLocaleString(locale(), { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))} · T-${d > 0 ? d + t('d') + ' ' : ''}${h % 24}${t('h')}</small>
      <small>${esc(t('conj_range'))} ${e.range.toFixed(3)} km · ${esc(t('conj_speed'))} ${e.speed.toFixed(1)} km/s · <span class="est">${esc(tx('估算值', 'estimate'))}</span></small></div>`;
  }).join('') + (PE.conj?.updated ? `<div class="muted small">${esc(t('conj_updated', { t: new Date(PE.conj.updated).toLocaleString(locale(), { hour12: false }) }))}</div>` : '');
  el.querySelectorAll('.cj').forEach((c) => (c.onclick = () => showConj(ev[+c.dataset.i])));
}
function stopConj() {
  const A = PE.conjAct;
  if (!A) return;
  viewer.entities.remove(A.ent);
  A.s2.point.pixelSize = 3; A.s2.point.color = satColor(A.s2);
  PE.conjAct = null;
}
async function showConj(ev) {
  setStatus(t('conj_going'));
  const get = async (id) => satMap.get(String(+id)) || loadSingle(id).catch(() => null);
  const [s1, s2] = await Promise.all([get(ev.id1), get(ev.id2)]);
  if (!s1 || !s2) { setStatus(t('conj_fail'), 5000); return; }
  stopConj();
  viewer.clock.currentTime = C.JulianDate.fromDate(new Date(Date.parse(ev.tca) - 60e3));
  viewer.clock.multiplier = 1; viewer.clock.shouldAnimate = true; $('#speed').value = '1';
  lastUpd = 0; update(true);
  select(s1, { noFollow: true });
  s2.point.pixelSize = 9; s2.point.color = C.Color.YELLOW;
  const ent = viewer.entities.add({
    position: new C.CallbackProperty(() => C.Cartesian3.midpoint(s1.cart, s2.cart, new C.Cartesian3()), false),
    polyline: { positions: new C.CallbackProperty(() => [s1.cart, s2.cart], false), width: 2, material: C.Color.YELLOW },
    label: { text: new C.CallbackProperty(() => `${t('conj_link')} ${(C.Cartesian3.distance(s1.cart, s2.cart) / 1000).toFixed(2)} km`, false), font: '13px sans-serif', fillColor: C.Color.YELLOW, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, -18) },
  });
  PE.conjAct = { s1, s2, ent };
  setFollow(true);
  viewer.camera.lookAtTransform(C.Transforms.eastNorthUpToFixedFrame(s1.cart), new C.HeadingPitchRange(0.4, -0.5, Math.max(8000, ev.speed * 1000 * 45))); // 鏡頭距離 ≈ 相對速度 × 45 秒,看得到兩個物件互相靠近
  setStatus('');
  renderTimeLabel();
}

/* ================= E4:衛星比較 ================= */
function orbitStats(s) {
  const n = s.rec.no / 60, a = Math.cbrt(MU / (n * n)), e = s.rec.ecco;
  return { inc: s.rec.inclo / D2R, ecc: e, period: (2 * Math.PI) / s.rec.no, alt: a - RE, peri: a * (1 - e) - RE, apo: a * (1 + e) - RE, vc: Math.sqrt(MU / a) };
}
function liveSpeed(s) {
  const pv = satellite.propagate(s.rec, C.JulianDate.toDate(viewer.clock.currentTime));
  return pv.velocity ? Math.hypot(pv.velocity.x, pv.velocity.y, pv.velocity.z) : NaN;
}
function cmpAdd(s) {
  const c = PE.cmp;
  if (!c.a) c.a = s; else if (!c.b && s !== c.a) c.b = s; else if (s !== c.a && s !== c.b) { c.a = c.b; c.b = s; }
  openSection('secCmp'); renderCmp();
}
function renderCmp() {
  const el = $('#cmpBody');
  if (!el) return;
  const { a, b } = PE.cmp;
  const slots = `<div class="slotrow"><button class="btn" id="cmpA">${esc(t('cmp_a'))}</button><button class="btn" id="cmpB">${esc(t('cmp_b'))}</button><button class="btn" id="cmpX">${esc(t('cmp_clear'))}</button></div>`;
  if (!a && !b) { el.innerHTML = `<div class="muted small">${esc(t('cmp_hint'))}</div>${slots}<div class="empty">${esc(t('cmp_empty'))}</div>`; bindCmp(); return; }
  const list = [a, b];
  const st = list.map((s) => (s ? orbitStats(s) : null));
  const num = (f) => list.map((s, i) => (s ? f(s, st[i]) : null));
  const row = (label, vals, fmt, bars) => {
    const mx = Math.max(...vals.filter((v) => v != null && !isNaN(v)), 1e-9);
    return `<tr><th>${esc(label)}</th>${vals.map((v, i) => `<td${list[i] ? '' : ''}>${v == null || isNaN(v) ? '–' : fmt(v)}${bars && v != null && !isNaN(v) ? `<span class="bar" style="width:${Math.max(3, (v / mx) * 100).toFixed(0)}%"></span>` : ''}</td>`).join('')}</tr>`;
  };
  const txt = (label, vals) => `<tr><th>${esc(label)}</th>${vals.map((v) => `<td>${v == null ? '–' : esc(v)}</td>`).join('')}</tr>`;
  const m = (s) => s?.meta || {};
  el.innerHTML = `<div class="muted small">${esc(t('cmp_hint'))}</div>${slots}
    <table class="cmpt">
      <tr><th></th>${list.map((s, i) => `<td class="nm" data-s="${i}">${s ? esc(s.name) : '–'}</td>`).join('')}</tr>
      ${txt(t('cmp_orbit'), list.map((s) => (s ? t('o_' + s.cls) : null)))}
      ${row(t('cmp_alt'), num((s, o) => o.alt), (v) => v.toFixed(0) + ' km', true)}
      <tr><th>${esc(t('p_pa'))}</th>${list.map((s, i) => `<td>${s ? st[i].peri.toFixed(0) + ' / ' + st[i].apo.toFixed(0) + ' km' : '–'}</td>`).join('')}</tr>
      ${row(t('p_incl'), num((s, o) => o.inc), (v) => v.toFixed(2) + '°', true)}
      ${row(t('p_period'), num((s, o) => o.period), (v) => v.toFixed(1) + ' ' + t('min'), true)}
      ${row(t('p_ecc'), num((s, o) => o.ecc), (v) => v.toFixed(5), false)}
      <tr><th>${esc(t('cmp_spd'))}</th>${list.map((s, i) => `<td id="cmpSpd${i}">${s ? liveSpeed(s).toFixed(2) + ' km/s' : '–'}</td>`).join('')}</tr>
      ${row(t('cmp_vc'), num((s, o) => o.vc), (v) => v.toFixed(2) + ' km/s', false)}
      ${txt(t('p_owner'), list.map((s) => (s ? pair(OWNERS, m(s).OWNER) : null)))}
      ${txt(t('p_type'), list.map((s) => (s ? pair(OBJTYPES, m(s).OBJECT_TYPE) : null)))}
      ${txt(t('p_launch'), list.map((s) => (s ? m(s).LAUNCH_DATE || '–' : null)))}
      ${txt(t('p_size'), list.map((s) => (s ? (m(s).RCS != null && m(s).RCS !== '' ? (+m(s).RCS).toFixed(2) + ' m²' : '–') : null)))}
      ${txt(t('p_tle'), list.map((s) => (s ? s.epoch.toISOString().slice(0, 10) : null)))}
    </table>`;
  el.querySelectorAll('.nm').forEach((c) => (c.onclick = () => { const s = list[+c.dataset.s]; if (s) select(s); }));
  bindCmp();
}
function bindCmp() {
  const set = (k) => { if (selected) { PE.cmp[k] = selected; renderCmp(); } };
  $('#cmpA').onclick = () => set('a'); $('#cmpB').onclick = () => set('b');
  $('#cmpX').onclick = () => { PE.cmp.a = PE.cmp.b = null; renderCmp(); };
}
function cmpTick() {
  if (!$('#secCmp')?.open || $('#left .pane[data-pane="more"]')?.classList.contains('hidden')) return;
  [PE.cmp.a, PE.cmp.b].forEach((s, i) => { const el = $('#cmpSpd' + i); if (s && el) el.textContent = liveSpeed(s).toFixed(2) + ' km/s'; });
}

/* ================= E5:星鏈專區 ================= */
const starList = () => [...satMap.values()].filter((s) => s.name.startsWith('STARLINK'));
// 殼層以軌道傾角分(53°、43°、70°、97°…);高度在殼層內會因升軌、降軌略有不同,所以只顯示中位數
function starShellKey(s) {
  if (s._shell) return s._shell;
  const n = s.rec.no / 60;
  s._alt = Math.cbrt(MU / (n * n)) - RE;
  return (s._shell = String(Math.round(s.rec.inclo / D2R)));
}
const median = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
function drawSimpleBars(cv, labels, vals, fmtTick, tip) {
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 300, H = cv.clientHeight || 130;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const n = vals.length, max = Math.max(1e-9, ...vals), step = niceStep(max / 3), top = Math.ceil(max / step) * step;
  const pl = 30, pb = 16, pt = 6, pr = 4, iw = W - pl - pr, ih = H - pt - pb, bw = iw / n;
  const th = chartTheme();
  g.font = '12px sans-serif'; g.fillStyle = th.text; g.strokeStyle = th.grid; g.textBaseline = 'middle';
  for (let v = 0; v <= top + 1e-9; v += step) {
    const y = pt + ih - (v / top) * ih; g.beginPath(); g.moveTo(pl, y); g.lineTo(W - pr, y); g.stroke(); g.textAlign = 'right'; g.fillText(fmtTick ? fmtTick(v) : String(+v.toFixed(1)), pl - 4, y);
  }
  vals.forEach((v, i) => { const h = (v / top) * ih; g.fillStyle = th.bar; g.fillRect(pl + i * bw + 0.5, pt + ih - h, Math.max(1, bw - 1), h); });
  g.fillStyle = th.text; g.textAlign = 'center'; g.textBaseline = 'top';
  const every = Math.ceil(n / 8);
  labels.forEach((l, i) => { if (i % every === 0) g.fillText(l, pl + (i + 0.5) * bw, pt + ih + 3); });
  chartHover(cv, { pl, bw, n, pt, ih }, (k) => ({ title: (tip && tip.title ? tip.title(k) : String(labels[k])), rows: [{ color: th.bar, label: (tip && tip.label) || L('數量', 'Count'), value: String(+vals[k].toFixed(1)) }] }));
}
function renderStar() {
  const el = $('#starBody');
  if (!el) return;
  const all = starList();
  if (!all.length) {
    el.innerHTML = `<div class="muted small">${esc(t('star_hint'))}</div><button class="btn" id="starLoad">${esc(layerState.starlink.loading ? t('star_loading') : t('star_load'))}</button>`;
    $('#starLoad').onclick = async () => { await toggleLayer('starlink', true); renderStar(); };
    return;
  }
  const shown = all.filter((s) => s.vis);
  const counts = {}, alts = {};
  all.forEach((s) => { const k = starShellKey(s); counts[k] = (counts[k] || 0) + 1; (alts[k] ||= []).push(s._alt); });
  const main = Object.entries(counts).filter(([, n]) => n >= 30).sort((a, b) => b[1] - a[1]);
  const other = all.length - main.reduce((a, [, n]) => a + n, 0);
  el.innerHTML = `<div class="muted small">${esc(t('star_hint'))}</div>
    <div class="muted small">${esc(t('star_total', { n: all.length, m: shown.length }))}</div>
    <h3 class="ph">${esc(t('star_shells'))}</h3>
    ${main.map(([k, n]) => `<div class="shell ${filters.starShell === k ? 'on' : ''}" data-k="${esc(k)}"><span>${esc(k)}° <small>${esc(t('star_alt_med', { a: Math.round(median(alts[k])) }))}</small></span><small>${n}</small></div>`).join('')}
    ${other > 0 ? `<div class="shell" style="cursor:default"><span>${esc(t('star_other'))}</span><small>${other}</small></div>` : ''}
    ${filters.starShell ? `<button class="btn" id="starClr">${esc(t('star_clear'))}</button>` : ''}
    <h3 class="ph">${esc(t('star_planes'))}</h3><canvas class="chart" id="starPl"></canvas>
    <h3 class="ph">${esc(t('star_cov'))}</h3><canvas class="chart" id="starCov"></canvas><div class="muted small">${esc(t('star_cov_note'))}</div>`;
  el.querySelectorAll('.shell[data-k]').forEach((d) => (d.onclick = () => { filters.starShell = filters.starShell === d.dataset.k ? '' : d.dataset.k; applyVisibility(); renderStar(); }));
  if ($('#starClr')) $('#starClr').onclick = () => { filters.starShell = ''; applyVisibility(); renderStar(); };
  // 軌道面:升交點赤經直方圖(只算目前選的殼層,沒選就全部)
  const bins = new Array(36).fill(0);
  all.filter((s) => !filters.starShell || starShellKey(s) === filters.starShell).forEach((s) => { bins[Math.floor((((s.rec.nodeo / D2R) % 360) + 360) % 360 / 10) % 36]++; });
  drawSimpleBars($('#starPl'), bins.map((_, i) => String(i * 10)), bins, null, { title: (k) => L(`升交點赤經 ${k * 10}°–${k * 10 + 10}°`, `RAAN ${k * 10}°–${k * 10 + 10}°`), label: L('衛星數', 'Satellites') });
  // 覆蓋:各緯度平均同時可見顆數
  const sats = shown.filter((s) => s.ok), lats = [], vals = [];
  const sinMin = Math.sin(25 * D2R);
  for (let lat = -80; lat <= 80; lat += 10) {
    let sum = 0;
    for (let lon = 0; lon < 360; lon += 30) {
      const cp = Math.cos(lat * D2R), ux = cp * Math.cos(lon * D2R), uy = cp * Math.sin(lon * D2R), uz = Math.sin(lat * D2R), R = RE * 1e3;
      const gx = R * ux, gy = R * uy, gz = R * uz;
      for (let k = 0; k < sats.length; k++) {
        const p = sats[k].cart, dx = p.x - gx, dy = p.y - gy, dz = p.z - gz;
        if ((dx * ux + dy * uy + dz * uz) / Math.sqrt(dx * dx + dy * dy + dz * dz) >= sinMin) sum++;
      }
    }
    lats.push(String(lat)); vals.push(sum / 12);
  }
  drawSimpleBars($('#starCov'), lats, vals, (v) => String(Math.round(v)), { title: (k) => L(`緯度 ${lats[k]}°`, `Latitude ${lats[k]}°`), label: L('平均同時可見', 'Avg. in view') });
}

/* ================= E6:台灣專區 ================= */
async function taiwanGroup() {
  if (!PE.taiwan) PE.taiwan = await loadEJson('taiwan');
  const sats = PE.taiwan?.sats;
  if (!sats?.length) throw new Error(t('tw_nodata'));
  return {
    tle: sats.map((s) => s.tle).join('\n'),
    cat: sats.map((s) => ({ NORAD_CAT_ID: s.id, OWNER: 'ROC', OBJECT_TYPE: 'PAY', OPS_STATUS_CODE: s.ops, LAUNCH_DATE: s.launch, LAUNCH_SITE: s.site, RCS: null })),
  };
}
const TW_RE = /formosat|taiwan|tasa|nspo|福衛|ROC\b/i;
function renderTw() {
  const el = $('#twBody');
  if (!el) return;
  const sats = (PE.taiwan?.sats || []).slice().sort((a, b) => (b.ops === '+') - (a.ops === '+') || b.launch.localeCompare(a.launch));
  const rel = [...launches.upcoming, ...launches.previous].filter((l) => TW_RE.test(`${l.name} ${l.mission?.name || ''} ${l.mission?.description || ''} ${l.pad?.location?.country_code || ''}`)).slice(0, 8);
  const on = layerState.taiwan?.on;
  el.innerHTML = `
    <div class="btnrow"><button class="btn" id="twAll">${esc(t(on ? 'tw_hide' : 'tw_show_all'))}</button></div>
    <div class="btnrow"><button class="btn" id="twSite">${esc(t('tw_site'))}</button><button class="btn" id="twObs">${esc(t('tw_obs'))}</button></div>
    <h3 class="ph">${esc(t('tw_sats', { n: sats.length }))}</h3>
    ${sats.length ? sats.map((s) => `<div class="twsat" data-id="${esc(s.id)}"><span>${esc(s.name)}<br><small>${esc(s.launch)}</small></span><small>${esc(t(s.ops === '+' ? 'tw_ops' : 'tw_nonops'))}</small></div>`).join('') : `<div class="empty">${esc(t('tw_nodata'))}</div>`}
    <div class="muted small">${esc(t('tw_updated'))}</div>
    <h3 class="ph">${esc(t('tw_series'))}</h3><ul class="twinfo">${t('tw_info')}</ul>
    <a class="lnk" target="_blank" rel="noopener" href="https://www.tasa.org.tw/">TASA 國家太空中心 / Taiwan Space Agency</a>
    <h3 class="ph">${esc(t('tw_launches'))}</h3>
    ${rel.length ? rel.map((l) => `<div class="cj" data-l="${esc(l.id)}"><b>${esc(l.name)}</b><small>${esc(l.net ? new Date(l.net).toLocaleString(locale(), { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : t('l_tbd'))} · ${esc(llStatus(l.status))}</small></div>`).join('') : `<div class="empty">${esc(t('tw_none_launch'))}</div>`}`;
  $('#twAll').onclick = async () => { const on = !layerState.taiwan.on; if (on) { setFollow(false); viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(121, 24, 2.2e7), duration: 1.6 }); } await toggleLayer('taiwan', on); renderTw(); };
  $('#twSite').onclick = () => { const s = sites.find((x) => /Jiupeng/i.test(x.nameEn || '')); if (s) flyToSite(s); };
  $('#twObs').onclick = () => { setObserver(25.033, 121.565, { city: CITIES[0] }); showPane('obs'); };
  el.querySelectorAll('.twsat').forEach((d) => (d.onclick = async () => {
    if (!layerState.taiwan.on) await toggleLayer('taiwan', true);
    const s = satMap.get(String(+d.dataset.id));
    if (s) { select(s); renderTw(); }
  }));
  el.querySelectorAll('.cj[data-l]').forEach((d) => (d.onclick = () => { const l = launchById[d.dataset.l]; if (l) { if (l._site) flyToSite(l._site, true); showLaunchPanel(l); } }));
}

/* ================= 初始化 ================= */
function phaseETick() {
  const A = PE.conjAct;
  if (A && selected !== A.s1) stopConj();
}
async function initPhaseE() {
  renderCmp(); renderStar(); renderTw(); renderConj();
  $('#secStar').ontoggle = () => { if ($('#secStar').open) renderStar(); };
  viewer.clock.onTick.addEventListener(phaseETick);
  setInterval(cmpTick, 1000);
  setInterval(renderConj, 60e3);
  const [conj, tw] = await Promise.all([loadEJson('conjunctions'), loadEJson('taiwan')]);
  PE.conj = conj; PE.taiwan = tw;
  renderConj(); renderTw();
  // 載入完圖層、發射資料後再補畫(Starlink、台灣專區會用到)
  setTimeout(() => { renderStar(); renderTw(); }, 4000);
}
function phaseELangChanged() { renderConj(); renderCmp(); renderStar(); renderTw(); }
