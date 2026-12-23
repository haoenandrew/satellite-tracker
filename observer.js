'use strict';
/* 階段 B:我的位置、天空圖、過境預報、可見範圍、過境提醒、觀測條件(雲量)
 * 純前端計算(satellite.js);雲量來自 Open-Meteo(免費、免金鑰)。
 * 位置只存在瀏覽器 localStorage,不會寫進分享連結。
 * 注意:此檔先於 app.js 載入,只定義函式;執行時才會用到 app.js 的全域變數。
 */
let obs = null;               // {lat, lon, city, nameKey, gd, ecef, entity}
let pickMode = false;
let footA = null, footB = null, losLine = null;
let skyList = [], skyHits = [], skyCount = 0;
let sunInfo = null;           // {el, az}(弧度)
let issRec = null, issPasses = [], issPassT = 0;
const reminders = new Map();
const passCache = new Map();
let cloudCache = null, cloudNow = null;

const MIN_EL = 10;            // 過境最低仰角(度)
const PASS_HOURS = 48;

/* ---------------- 工具 ---------------- */
function compass(az) {
  const d = lang === 'en' ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] : ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
  return d[Math.round((((az % 360) + 360) % 360) / 45) % 8];
}
const fmtT = (ms) => new Date(ms).toLocaleString(locale(), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const obsName = () => (!obs ? '' : obs.city ? pick(obs.city, 'name') : t(obs.nameKey || 'my_loc'));

/* ---------------- 太陽與陰影 ---------------- */
function sunVector(date) {
  const jd = date.getTime() / 86400000 + 2440587.5, n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * D2R;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R;
  const eps = (23.439 - 0.0000004 * n) * D2R;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  return { ra, dec, v: [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)] };
}
function sunAltAz(date, gmst, latR, lonR) {
  const s = sunVector(date);
  const H = gmst + lonR - s.ra;
  const el = Math.asin(Math.sin(latR) * Math.sin(s.dec) + Math.cos(latR) * Math.cos(s.dec) * Math.cos(H));
  const az = Math.atan2(-Math.cos(s.dec) * Math.sin(H), Math.sin(s.dec) * Math.cos(latR) - Math.cos(s.dec) * Math.sin(latR) * Math.cos(H));
  return { el, az: (az + 2 * Math.PI) % (2 * Math.PI), v: s.v };
}
// pos: 衛星 ECI 位置(km);圓柱地影模型
function isSunlit(pos, sv) {
  const dot = pos.x * sv[0] + pos.y * sv[1] + pos.z * sv[2];
  if (dot >= 0) return true;
  return Math.hypot(pos.x - dot * sv[0], pos.y - dot * sv[1], pos.z - dot * sv[2]) > RE;
}

/* ---------------- 過境預報 ---------------- */
function computePasses(sat, startMs) {
  const out = [], step = 30000, end = startMs + PASS_HOURS * 3600e3;
  // 有照到太陽不代表看得到:距離 3000 km 以上、或雷達截面積不到 1 m² 的小衛星,都要用望遠鏡(CelesTrak 亮星清單裡的除外)
  const dim = !sat.groups?.has('visual') && sat.id !== '25544' && sat.meta?.RCS != null && sat.meta.RCS !== '' && +sat.meta.RCS < 1;
  let cur = null;
  for (let tm = startMs; tm <= end; tm += step) {
    const d = new Date(tm);
    const pv = satellite.propagate(sat.rec, d);
    if (!pv.position) continue;
    const gmst = satellite.gstime(d);
    const la = satellite.ecfToLookAngles(obs.gd, satellite.eciToEcf(pv.position, gmst));
    const el = la.elevation / D2R, az = la.azimuth / D2R;
    if (el >= MIN_EL) {
      const sun = sunAltAz(d, gmst, obs.gd.latitude, obs.gd.longitude);
      const dark = sun.el < -6 * D2R, lit = isSunlit(pv.position, sun.v);
      if (!cur) cur = { rise: tm, riseAz: az, maxEl: el, maxT: tm, set: tm, setAz: az, vis: false, darkMax: dark, ongoing: tm === startMs };
      if (el > cur.maxEl) { cur.maxEl = el; cur.maxT = tm; cur.darkMax = dark; }
      if (dark && lit) { if (la.rangeSat > 3000) cur.far = true; else if (dim) cur.dim = true; else cur.vis = true; }
      cur.set = tm; cur.setAz = az;
    } else if (cur) {
      out.push(cur); cur = null;
      if (out.length >= 10) break;
    }
  }
  if (cur) out.push(cur);
  return out;
}
function getPasses(sat) {
  const key = `${sat.id}|${obs.lat.toFixed(3)},${obs.lon.toFixed(3)}|${Math.floor(Date.now() / 600000)}`;
  if (!passCache.has(key)) { if (passCache.size > 40) passCache.clear(); passCache.set(key, computePasses(sat, Date.now())); }
  return passCache.get(key);
}

function passesHtml(passes) {
  if (!passes.length) return `<div class="empty">${t('no_pass')}</div>`;
  return passes.map((p, i) => {
    const dur = Math.max(1, Math.round((p.set - p.rise + 30000) / 60000));
    const always = p.set - p.rise > 20 * 3600e3;
    const when = p.ongoing ? t('pass_up_now') : fmtT(p.rise);
    const why = p.far ? tx('太遠,要用望遠鏡', 'too far; needs a telescope') : p.dim ? tx('衛星太小,要用望遠鏡', 'too small; needs a telescope') : p.darkMax ? t('why_shadow') : t('why_day');
    const vis = p.vis ? `<span class="vis ok">${t('pass_vis')}</span>` : `<span class="vis no" title="${esc(why)}">${t('pass_novis')} · ${esc(why)}</span>`;
    const detail = always ? t('pass_always') : `${dur < 120 ? dur + ' ' + t('min') : tx(`約 ${Math.round(dur / 60)} 小時`, `about ${Math.round(dur / 60)} h`)} · ${t('max_el')} ${Math.round(p.maxEl)}° · ${compass(p.riseAz)}→${compass(p.setAz)}`;
    return `<div class="pass" data-i="${i}" data-t="${p.maxT}"><div class="ph"><b>${esc(when)}</b><span class="pd">${esc(detail)}</span></div>
      <div class="pf">${vis}<span class="cloud" data-t="${p.maxT}"></span><button class="bell" data-i="${i}" title="${t('bell_tip')}">${ic(reminders.has(remKey(p)) ? 'belloff' : 'bell')}</button></div></div>`;
  }).join('');
}
let remSat = null;
const remKey = (p) => `${remSat?.id}|${p.rise}`;

function bindPassRows(root, sat, passes) {
  remSat = sat;
  root.querySelectorAll('.pass').forEach((row) => {
    const p = passes[+row.dataset.i];
    row.onclick = (e) => {
      if (e.target.closest('.bell')) return;
      viewer.clock.currentTime = C.JulianDate.fromDate(new Date(p.maxT));
      const real = satMap.get(sat.id);
      if (real && real.vis && selected !== real) select(real, { noFollow: true });
      setStatus(t('jumped', { t: fmtT(p.maxT) }), 3000);
      update(true);
    };
    row.querySelector('.bell').onclick = (e) => { e.stopPropagation(); remind(sat, p, e.currentTarget); };
  });
  fillClouds(root);
}

async function remind(sat, p, btn) {
  remSat = sat;
  const key = remKey(p);
  if (reminders.has(key)) { clearTimeout(reminders.get(key)); reminders.delete(key); btn.innerHTML = ic('bell'); setStatus(t('notif_cancel'), 2500); return; }
  if (!('Notification' in window)) { setStatus(t('notif_unsupported'), 5000); return; }
  if (Notification.permission !== 'granted') {
    const r = await Notification.requestPermission();
    if (r !== 'granted') { setStatus(t('notif_denied'), 5000); return; }
  }
  const delay = p.rise - 10 * 60000 - Date.now();
  if (delay <= 0) { setStatus(t('notif_too_late'), 4000); return; }
  const body = `${sat.name}: ${fmtT(p.rise)} · ${t('max_el')} ${Math.round(p.maxEl)}° · ${compass(p.riseAz)}→${compass(p.setAz)}`;
  reminders.set(key, setTimeout(() => { reminders.delete(key); try { new Notification(t('notif_title'), { body }); } catch {} }, delay));
  btn.innerHTML = ic('belloff');
  setStatus(t('notif_set'), 3000);
}

/* ---------------- 雲量(Open-Meteo) ---------------- */
function loadCloud() {
  if (!obs) return Promise.resolve(null);
  const key = obs.lat.toFixed(1) + ',' + obs.lon.toFixed(1);
  if (cloudCache && cloudCache.key === key && Date.now() - cloudCache.t < 30 * 60e3) return cloudCache.promise;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${obs.lat.toFixed(1)}&longitude=${obs.lon.toFixed(1)}&hourly=cloud_cover&forecast_days=3&timeformat=unixtime`;
  const promise = fetch(url).then((r) => r.json()).then((j) => ({ times: j.hourly.time, cover: j.hourly.cloud_cover })).catch(() => null);
  cloudCache = { key, t: Date.now(), promise };
  promise.then((c) => { cloudNow = cloudAt(c, Date.now()); });
  return promise;
}
function cloudAt(c, ms) {
  if (!c) return null;
  const i = Math.round((ms / 1000 - c.times[0]) / 3600);
  return i >= 0 && i < c.cover.length ? c.cover[i] : null;
}
async function fillClouds(root) {
  const c = await loadCloud();
  root.querySelectorAll('.cloud').forEach((e) => {
    const v = cloudAt(c, +e.dataset.t);
    e.innerHTML = v == null ? '' : `${ic('cloud', 'tiny')} ${v}%`;
    e.className = 'cloud ' + (v == null ? '' : v < 30 ? 'good' : v < 70 ? 'mid' : 'bad');
  });
}

/* ---------------- 觀測點 ---------------- */
function initObserver() {
  $('#citySel').innerHTML = `<option value="">${t('city_none')}</option>` + CITIES.map((c, i) => `<option value="${i}">${esc(pick(c, 'name'))}</option>`).join('');
  $('#citySel').onchange = (e) => { if (e.target.value !== '') { const c = CITIES[+e.target.value]; setObserver(c.lat, c.lon, { city: c }); } };
  $('#geoBtn').onclick = () => {
    if (!navigator.geolocation) { setStatus(t('geo_unsupported'), 5000); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => setObserver(pos.coords.latitude, pos.coords.longitude, { nameKey: 'my_loc' }),
      () => setStatus(t('geo_denied'), 7000), { timeout: 10000 });
  };
  $('#pickBtn').onclick = () => { pickMode = !pickMode; $('#pickBtn').classList.toggle('on', pickMode); if (pickMode) setStatus(t('picking')); else setStatus(); };
  $('#obsClear').onclick = clearObserver;
  $('#sky').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), k = e.currentTarget.width / r.width;
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    let best = null, bd = 14 * 14;
    for (const h of skyHits) { const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < bd) { bd = d; best = h.s; } }
    if (best) select(best);
  };
  try {
    const sv = JSON.parse(localStorage.getItem('observer'));
    if (sv && isFinite(sv.lat) && isFinite(sv.lon)) setObserver(sv.lat, sv.lon, { city: sv.city != null ? CITIES[sv.city] : null, nameKey: 'my_loc' }, false);
  } catch {}
  renderObserver();
}

function setObserver(lat, lon, opt = {}, save = true) {
  if (obs?.entity) viewer.entities.remove(obs.entity);
  const gd = { latitude: lat * D2R, longitude: lon * D2R, height: 0 };
  const e = satellite.geodeticToEcf(gd);
  obs = { lat, lon, city: opt.city || null, nameKey: opt.nameKey || null, gd, ecef: new C.Cartesian3(e.x * 1e3, e.y * 1e3, e.z * 1e3) };
  obs.entity = viewer.entities.add({
    id: 'observer', position: C.Cartesian3.fromDegrees(lon, lat),
    point: { pixelSize: 11, color: C.Color.fromCssColorString('#22d3ee'), outlineColor: C.Color.WHITE, outlineWidth: 2 },
    label: { text: obsName(), font: '13px sans-serif', fillColor: C.Color.fromCssColorString('#22d3ee'), outlineColor: C.Color.BLACK, outlineWidth: 3,
      style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, -20), distanceDisplayCondition: new C.DistanceDisplayCondition(0, 8e6) },
  });
  if (save) { try { localStorage.setItem('observer', JSON.stringify({ lat, lon, city: opt.city ? CITIES.indexOf(opt.city) : null })); } catch {} }
  cloudCache = null; cloudNow = null; passCache.clear(); issPassT = 0;
  pickMode = false; $('#pickBtn').classList.remove('on');
  renderObserver();
  loadCloud();
  if (typeof renderInfo === 'function' && infoCtx) renderInfo();
  if (save) { if (typeof setFollow === 'function') setFollow(false); viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(Math.round(lon), Math.round(lat) - 8, 4.0e6), duration: 1.6 }); }
}

function clearObserver() {
  if (obs?.entity) viewer.entities.remove(obs.entity);
  obs = null; skyList = []; skyHits = [];
  try { localStorage.removeItem('observer'); } catch {}
  if (losLine) losLine.show = false;
  renderObserver();
  if (infoCtx) renderInfo();
}

function renderObserver() {
  if (typeof tonightRefresh === 'function') tonightRefresh();
  if (typeof skyRefresh === 'function' && (SKY.data || SKY.busy)) skyRefresh();
  const has = !!obs;
  $('#sky').classList.toggle('hidden', !has);
  $('#obsClear').classList.toggle('hidden', !has);
  $('#obsPass').innerHTML = '';
  if (!has) { $('#obsInfo').innerHTML = `<small class="muted">${t('obs_hint')}</small>`; $('#citySel').value = ''; return; }
  $('#obsInfo').innerHTML = `<div><b>${esc(obsName())}</b> <small class="muted">${obs.lat.toFixed(3)}°, ${obs.lon.toFixed(3)}°</small></div>
    <div id="obsLive" class="obslive"></div><small class="muted">${t('obs_privacy')}</small>`;
  refreshIssPasses();
}

async function refreshIssPasses() {
  if (!obs) return;
  issPassT = Date.now(); // 先標記,避免載入期間被重複觸發
  const box = $('#obsPass');
  box.innerHTML = `<h3 class="pt">${t('iss_next')}</h3><div class="empty">${t('loading')}</div>`;
  try {
    if (!issRec) {
      const s = satMap.get('25544');
      if (s) issRec = s.rec;
      else {
        const tx = await fetchCached('tle_c25544', 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle', false, 3600e3);
        const L = tx.split(/\r?\n/).filter(Boolean);
        issRec = satellite.twoline2satrec(L[1], L[2]);
      }
    }
    const pseudo = { id: '25544', name: 'ISS (ZARYA)', rec: issRec };
    issPasses = getPasses(pseudo).slice(0, 5);
    issPassT = Date.now();
    box.innerHTML = `<h3 class="pt">${t('iss_next')}</h3><div id="issPasses">${passesHtml(issPasses)}</div><small class="muted">${t('pass_note')}</small>`;
    bindPassRows($('#issPasses'), pseudo, issPasses);
  } catch (e) { box.innerHTML = `<div class="empty">${t('err_celestrak', { m: e.message })}</div>`; }
}

/* ---------------- 每個更新週期:天空圖 ---------------- */
function observerTick(date, gmst) {
  if (!obs) return;
  sunInfo = sunAltAz(date, gmst, obs.gd.latitude, obs.gd.longitude);
  skyList = [];
  for (const s of active) {
    if (!s.ok) continue;
    const la = satellite.ecfToLookAngles(obs.gd, { x: s.cart.x / 1e3, y: s.cart.y / 1e3, z: s.cart.z / 1e3 });
    if (la.elevation > 0) skyList.push({ s, el: la.elevation, az: la.azimuth });
  }
  skyCount = skyList.length;
  drawSky();
  const live = $('#obsLive');
  if (live) {
    const e = sunInfo.el / D2R;
    const st = e > 0 ? 'sun_day' : e > -6 ? 'sun_civil' : e > -12 ? 'sun_naut' : e > -18 ? 'sun_astro' : 'sun_night';
    live.textContent = `${t(st)} (${t('sun_el')} ${e.toFixed(0)}°) · ${t('sky_now', { n: skyCount })}` + (cloudNow != null ? ' · ' + tx('雲量', 'cloud') + ` ${cloudNow}%` : '');
  }
  if (Date.now() - issPassT > 10 * 60e3 && issRec) refreshIssPasses();
}

function drawSky() {
  const cv = $('#sky');
  if (!cv || !obs) return;
  const ctx = cv.getContext('2d'), W = cv.width, cx = W / 2, cy = W / 2, R = W / 2 - 22;
  ctx.clearRect(0, 0, W, W);
  ctx.fillStyle = '#0b1226'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1;
  for (const f of [1, 2 / 3, 1 / 3]) { ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, 7); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
  ctx.fillStyle = '#94a3b8'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lbl = lang === 'en' ? ['N', 'E', 'S', 'W'] : ['北', '東', '南', '西'];
  ctx.fillText(lbl[0], cx, cy - R - 11); ctx.fillText(lbl[1], cx - R - 12, cy); ctx.fillText(lbl[2], cx, cy + R + 11); ctx.fillText(lbl[3], cx + R + 12, cy);
  const pos = (az, el) => { const r = R * (1 - el / (Math.PI / 2)); return [cx - r * Math.sin(az), cy - r * Math.cos(az)]; };
  if (sunInfo && sunInfo.el > 0) { const [x, y] = pos(sunInfo.az, sunInfo.el); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
  skyHits = [];
  for (const o of skyList) {
    const [x, y] = pos(o.az, o.el);
    skyHits.push({ x, y, s: o.s });
    if (o.s === selected) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(o.s.name, x + 10, y - 8);
    }
    ctx.fillStyle = o.s.color.toCssColorString(); ctx.beginPath(); ctx.arc(x, y, o.s === selected ? 4 : 2.6, 0, 7); ctx.fill();
  }
}

/* ---------------- 選取衛星時:可見範圍圈、視線、仰角/方位 ---------------- */
function circlePositions(latR, lonR, lam) {
  const cl = Math.cos(latR), sl = Math.sin(latR), co = Math.cos(lonR), so = Math.sin(lonR);
  const u = [cl * co, cl * so, sl], e1 = [-so, co, 0], e2 = [-sl * co, -sl * so, cl];
  const R = 6378137 * 1.001, pts = [];
  for (let i = 0; i <= 72; i++) {
    const f = (i / 72) * 2 * Math.PI, c = Math.cos(f), s = Math.sin(f), cL = Math.cos(lam), sL = Math.sin(lam);
    pts.push(new C.Cartesian3(R * (cL * u[0] + sL * (c * e1[0] + s * e2[0])), R * (cL * u[1] + sL * (c * e1[1] + s * e2[1])), R * (cL * u[2] + sL * (c * e1[2] + s * e2[2]))));
  }
  return pts;
}
function observerSelected(s, g, ecfKm) {
  // 可見範圍圈
  const on = $('#optFootprint')?.checked;
  if (on) {
    const h = g.height, lam0 = Math.acos(RE / (RE + h)), e = MIN_EL * D2R, lam10 = Math.max(0.0001, Math.acos((RE * Math.cos(e)) / (RE + h)) - e);
    const mat = (a) => C.Material.fromType('Color', { color: C.Color.WHITE.withAlpha(a) });
    if (!footA) { footA = lines.add({ width: 1.5, material: mat(0.7), positions: circlePositions(g.latitude, g.longitude, lam0) }); footB = lines.add({ width: 1.2, material: mat(0.35), positions: circlePositions(g.latitude, g.longitude, lam10) }); }
    footA.positions = circlePositions(g.latitude, g.longitude, lam0);
    footB.positions = circlePositions(g.latitude, g.longitude, lam10);
    footA.show = footB.show = true;
  } else if (footA) footA.show = footB.show = false;
  // 觀測者視角
  if (!obs) return;
  const la = satellite.ecfToLookAngles(obs.gd, ecfKm);
  const el = la.elevation / D2R, set = (id, tx) => { const x = $(id); if (x) x.textContent = tx; };
  set('#lv-el', el.toFixed(1) + '° ' + (el > 0 ? '' : '(' + t('sat_below') + ')'));
  set('#lv-az', (la.azimuth / D2R).toFixed(0) + '° ' + compass(la.azimuth / D2R));
  set('#lv-rng', la.rangeSat.toFixed(0) + ' km');
  if (!losLine) losLine = lines.add({ width: 1.5, material: C.Material.fromType('Color', { color: C.Color.fromCssColorString('#22d3ee').withAlpha(0.9) }), positions: [obs.ecef, s.cart] });
  losLine.show = el > 0;
  if (el > 0) losLine.positions = [obs.ecef, C.Cartesian3.clone(s.cart)];
}
function observerSelectionChanged(s) {
  if (!s) { if (footA) footA.show = footB.show = false; if (losLine) losLine.show = false; }
}

/* ---------------- 資訊面板片段 ---------------- */
function obsLiveRowsHtml() {
  return obs ? `<dt>${t('p_el')}</dt><dd id="lv-el">–</dd><dt>${t('p_az')}</dt><dd id="lv-az">–</dd><dt>${t('p_rng')}</dt><dd id="lv-rng">–</dd>` : '';
}
// 資訊卡最上方的「下次過境」:沒設位置時改成設定位置的捷徑;點一下捲到完整過境列表
function nextPassTile(s) {
  const lbl = `<small>${esc(tx('下次過境', 'Next pass'))}</small>`;
  if (!obs) return `<button type="button" id="keyPass">${lbl}<b>${esc(tx('設定位置', 'Set location'))}</b></button>`;
  const p = getPasses(s).find((x) => x.set > Date.now());
  if (!p) return `<button type="button" id="keyPass">${lbl}<b>${esc(tx('48 小時內無', 'None in 48 h'))}</b></button>`;
  const always = p.set - p.rise > 20 * 3600e3;
  return `<button type="button" id="keyPass"${p.vis ? ' class="ok"' : ''}>${lbl}<b>${esc(always ? tx('一直在天上', 'Always up') : p.ongoing ? t('pass_up_now') : fmtT(p.rise))}</b>${p.vis ? `<em>${esc(t('pass_vis'))}</em>` : ''}</button>`;
}
function passSectionHtml(s) {
  if (!obs) return `<div class="sec" id="satPassSec"><h3>${t('passes_title')}</h3><div class="muted">${t('need_obs')}</div>
    <div class="obs-quick"><select id="qCity"><option value="">${esc(tx('選擇城市…', 'Choose a city…'))}</option>${CITIES.map((c, i) => `<option value="${i}">${esc(pick(c, 'name'))}</option>`).join('')}</select>
    <button class="btn" id="qPick">${ic('pin', 'tiny')} ${esc(tx('在地圖上選點', 'Pick on map'))}</button><button class="btn" id="qGeo">${esc(tx('用目前位置', 'Use my location'))}</button></div>
    <small class="muted">${esc(tx('位置只存在你的瀏覽器,用來計算過境;設定後會留在這顆衛星。', 'Your location stays in your browser and is only used to compute passes.'))}</small></div>`;
  return `<div class="sec" id="satPassSec"><h3>${t('passes_title')}</h3><div id="satPasses">${passesHtml(getPasses(s))}</div><small class="muted">${t('pass_note')}</small></div>`;
}
function bindSatPasses(s) {
  $('#keyPass').onclick = () => {
    const info = $('#info'); info.classList.remove('mini-card'); if (typeof uxSyncMin === 'function') uxSyncMin(info);
    $('#satPassSec').scrollIntoView({ block: 'start', behavior: typeof UX !== 'undefined' && UX.reduced ? 'auto' : 'smooth' }); $('#qCity')?.focus({ preventScroll: true });
  };
  const qc = $('#qCity');
  if (qc) {   // 在衛星卡裡直接設定位置,設定後仍停在這顆衛星
    qc.onchange = () => { if (qc.value !== '') { const c = CITIES[+qc.value]; setObserver(c.lat, c.lon, { city: c }); } };
    $('#qPick').onclick = () => { $('#pickBtn').click(); setStatus(tx('請在地球上點一下你的位置', 'Click your location on the globe')); };
    $('#qGeo').onclick = () => $('#geoBtn').click();
  }
  const el = $('#satPasses');
  if (el && obs) bindPassRows(el, s, getPasses(s));
}
function observerLangChanged() {
  if (obs) obs.entity.label.text = obsName();
  $('#citySel').innerHTML = `<option value="">${t('city_none')}</option>` + CITIES.map((c, i) => `<option value="${i}">${esc(pick(c, 'name'))}</option>`).join('');
  renderObserver();
}
function observerPick(pos) {
  if (!pickMode) return false;
  const cart = viewer.camera.pickEllipsoid(pos, viewer.scene.globe.ellipsoid);
  pickMode = false; $('#pickBtn').classList.remove('on'); setStatus();
  if (!cart) return true;
  const c = C.Cartographic.fromCartesian(cart);
  setObserver(C.Math.toDegrees(c.latitude), C.Math.toDegrees(c.longitude), { nameKey: 'my_loc' });
  return true;
}
