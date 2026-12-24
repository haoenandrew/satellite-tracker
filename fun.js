/* 趣味功能:隨機探索傳奇衛星(附冷知識)、衛星窗外視角、太空明信片、ISS 直播 */
'use strict';

/* ================= 隨機探索 ================= */
// [NORAD, 中文冷知識, English trivia]
const LEGENDS = [
  [25544, '自 2000 年 11 月起一直有人居住,約 92 分鐘繞地球一圈,太空人一天能看到 16 次日出。', 'Continuously inhabited since November 2000; one orbit takes about 92 minutes, so the crew sees 16 sunrises a day.'],
  [20580, '1990 年發射,三十多年來拍下無數深空影像;太空人曾多次搭太空梭上去維修它。', 'Launched in 1990 and still imaging the deep universe; astronauts serviced it several times from the Space Shuttle.'],
  [5, '1958 年發射,是目前還在軌道上最老的人造衛星,只有葡萄柚大小(約 1.5 公斤)。', 'Launched in 1958, the oldest human-made satellite still in orbit — about the size of a grapefruit (~1.5 kg).'],
  [8820, '1976 年發射的雷射反射球,地面用雷射測它的距離,精準量出地球形狀與板塊移動;它會在軌道上待幾百萬年。', 'A laser-reflector sphere from 1976 used to measure Earth\'s shape and plate motion; it will stay in orbit for millions of years.'],
  [27386, '歐洲史上最大的民用地球觀測衛星(約 8 噸),2012 年突然失聯,如今成了繞地球的大型太空垃圾。', 'Europe\'s largest civil Earth-observation satellite (~8 t); contact was lost in 2012 and it is now a big piece of orbital debris.'],
  [900, '1964 年發射的金屬圓球,沒有任何電子零件,專門讓雷達校準用,至今還在軌道上。', 'A metal sphere launched in 1964 with no electronics, used to calibrate radars — still in orbit.'],
  [634, '1963 年發射,是第一顆同步軌道衛星,讓電視轉播橫跨大洋成為可能。', 'Launched in 1963, the first geosynchronous satellite, making transoceanic TV relays possible.'],
  [25867, '錢卓拉 X 射線望遠鏡,軌道最遠離地球約 13 萬公里,約 2.7 天才繞一圈,用來看黑洞與超新星殘骸。', 'Chandra X-ray Observatory: its orbit reaches about 130,000 km out and takes ~2.7 days, used to study black holes and supernova remnants.'],
  [43435, 'TESS 系外行星巡天衛星,走一條和月球共振的軌道,專門在星星前面找行星經過的微小遮蔽。', 'TESS hunts for exoplanets from an orbit in resonance with the Moon, watching for tiny dips as planets cross their stars.'],
  [33053, '費米伽瑪射線太空望遠鏡,每約 3 小時掃描整片天空一次。', 'Fermi Gamma-ray Space Telescope scans the whole sky roughly every three hours.'],
  [25994, '1999 年發射的 NASA 地球觀測旗艦,至今仍在記錄森林、冰雪與雲的變化。', 'NASA\'s Earth-observing flagship from 1999, still tracking forests, ice and clouds.'],
  [27424, 'NASA 的 Aqua,名字是拉丁文的「水」,專門觀察地球的水循環(雲、海冰、降雨)。', 'NASA\'s Aqua (Latin for water) studies Earth\'s water cycle: clouds, sea ice and rainfall.'],
  [49260, 'Landsat 9:延續 1972 年開始的 Landsat 系列,連續五十多年用同樣方式拍攝地球表面。', 'Landsat 9 continues the Landsat record that has imaged Earth\'s surface since 1972.'],
  [43613, 'ICESat-2 每秒發射上萬發雷射脈衝,量測冰蓋、海冰與森林的高度,精度到公分。', 'ICESat-2 fires thousands of laser pulses per second to measure ice sheets, sea ice and forests to centimetre precision.'],
  [46984, 'Sentinel-6 Michael Freilich:用雷達量測全球海平面高度,是海平面上升的長期紀錄者。', 'Sentinel-6 Michael Freilich measures global sea-level height with radar, a long-term record of sea-level rise.'],
  [41836, '日本的向日葵 9 號氣象衛星,每 10 分鐘就拍一張整個地球的全圓盤雲圖。', 'Japan\'s Himawari-9 weather satellite images the whole Earth disc every 10 minutes.'],
  [41866, '美國 GOES-16 氣象衛星停在赤道上空約 3.6 萬公里,持續盯著美洲的天氣與閃電。', 'GOES-16 hovers above the equator ~36,000 km up, watching the Americas\' weather and lightning.'],
  [42920, '福衛五號:台灣第一顆自主研製的光學遙測衛星,2017 年發射,在太陽同步軌道上拍照。', 'FORMOSAT-5, Taiwan\'s first home-built optical remote-sensing satellite (2017), images Earth from a sun-synchronous orbit.'],
  [66666, '福衛八號 A:台灣福衛八號系列的第一顆,2025 年底由 SpaceX 從加州范登堡發射。', 'FORMOSAT-8A: the first of Taiwan\'s FORMOSAT-8 series, launched by SpaceX from Vandenberg in late 2025.'],
  [48274, '中國天宮太空站的天和核心艙,2021 年發射,是太空站的生活與控制中心。', 'Tianhe, the core module of China\'s Tiangong space station (2021), serves as its living and control centre.'],
  [37849, 'Suomi NPP 極軌氣象衛星,每天兩次經過同一地點,為天氣預報提供關鍵觀測。', 'Suomi NPP is a polar-orbiting weather satellite that passes each place twice a day, feeding weather forecasts.'],
];
let lastLegend = -1;
async function legendRandom() {
  let i; do { i = Math.floor(Math.random() * LEGENDS.length); } while (i === lastLegend && LEGENDS.length > 1);
  lastLegend = i;
  const [id, zh, en] = LEGENDS[i];
  let s = satMap.get(String(id));
  if (!s) { try { s = await loadSingle(id); } catch { s = null; } }
  if (!s) { setStatus(tx('這顆衛星目前抓不到資料,再試一次', 'Could not load this satellite, try again'), 3500); return; }
  uxSetLeft && innerWidth < 760 && uxSetLeft(false);
  select(s);
  if (typeof earnBadge === 'function') earnBadge('dice');
  setStatus(tx(zh, en), 12000);
  funTrivia(tx(zh, en));
}
function funTrivia(text) {      // 冷知識小卡:放在資訊卡最上方
  const info = $('#info'), put = () => {
    if (!info || info.classList.contains('hidden')) return;
    info.querySelector('.trivia')?.remove();
    const h = info.querySelector('h2');
    if (h) h.insertAdjacentHTML('afterend', `<div class="trivia"><b>${ic('dice', 'tiny')} ${esc(tx('冷知識', 'Did you know?'))}</b> ${esc(text)}</div>`);
  };
  setTimeout(put, 250); setTimeout(put, 1200);
}

/* ================= 衛星窗外視角 ================= */
const WIN = { on: false, tilt: 38, yaw: 0, fov: null, sat: null, last: null, pts: new Map(), pinch: 0 };
function nearestPlace(lat, lon) {
  let best = null, bd = 1e9;
  for (const c of CITIES) { const d = hav(lat, lon, c.lat, c.lon); if (d < bd) { bd = d; best = c; } }
  if (best && bd < 900) return tx(`${best.name}附近`, `near ${best.nameEn}`);
  const a = Math.abs(lat);
  if (a > 66) return lat > 0 ? tx('北極圈', 'the Arctic') : tx('南極洲一帶', 'Antarctica');
  const L = ((lon + 540) % 360) - 180;
  if (L > 20 && L < 120 && lat < 30) return tx('印度洋', 'the Indian Ocean');
  if (L >= -70 && L <= 20) return lat < 0 || lat > 10 ? tx('大西洋', 'the Atlantic') : tx('大西洋 / 非洲', 'Atlantic / Africa');
  if (L > 120 || L < -70) return tx('太平洋', 'the Pacific');
  return tx('歐亞大陸上空', 'over Eurasia');
}
function windowStart(s) {
  if (typeof lookStop === 'function' && typeof LOOK !== 'undefined' && LOOK.on) lookStop(false);
  if (WIN.on) windowStop();
  WIN.on = true; WIN.sat = s; WIN.last = null; WIN.yaw = 0; WIN.tilt = 38;
  WIN.fov = viewer.camera.frustum.fov;
  viewer.scene.screenSpaceCameraController.enableInputs = false;
  if (typeof earnBadge === 'function') earnBadge('win');
  if (typeof setFollow === 'function') setFollow(false);
  if (typeof saveView === 'function') saveView();
  const om = $('#optModel'); WIN.model = om ? om.checked : false;
  if (om && om.checked) { om.checked = false; om.dispatchEvent(new Event('change')); }   // 隱藏自己的 3D 模型,免得鏡頭卡在模型裡
  document.body.classList.add('win-view');
  document.body.insertAdjacentHTML('beforeend', `<div id="winHud" class="win-hud"><div class="win-where" id="winWhere"></div><div class="win-btns"><button class="btn" id="winTilt">${esc(tx('換角度', 'Change angle'))}</button><button class="btn" id="winExit">${esc(tx('離開窗外視角', 'Exit'))}</button></div><div class="win-vig"></div></div>`);
  $('#winExit').onclick = windowStop;
  $('#winTilt').onclick = () => { WIN.yaw = 0; WIN.tilt = WIN.tilt < 20 ? 38 : WIN.tilt < 55 ? 75 : 0; };
  viewer.scene.preRender.addEventListener(windowTick);
  windowTick();
}
function windowTick() {
  const s = WIN.sat; if (!WIN.on || !s || !s.ok) return;
  const p = s.cart, pl = C.Cartesian3.magnitude(p);
  const up = C.Cartesian3.normalize(p, new C.Cartesian3()), nadir = C.Cartesian3.negate(up, new C.Cartesian3());
  // 前進方向:和上一個位置的差;第一次用軌道面近似
  let fwd;
  if (WIN.last && C.Cartesian3.distance(WIN.last, p) > 0.5) fwd = C.Cartesian3.subtract(p, WIN.last, new C.Cartesian3());
  else { const z = new C.Cartesian3(0, 0, 1); fwd = C.Cartesian3.cross(z, up, new C.Cartesian3()); }
  if (C.Cartesian3.distance(WIN.last || p, p) > 0.5 || !WIN.last) WIN.last = C.Cartesian3.clone(p, WIN.last || new C.Cartesian3());
  // 去掉徑向分量,只留水平前進方向
  const rad = C.Cartesian3.multiplyByScalar(up, C.Cartesian3.dot(fwd, up), new C.Cartesian3());
  fwd = C.Cartesian3.normalize(C.Cartesian3.subtract(fwd, rad, new C.Cartesian3()), new C.Cartesian3());
  const side = C.Cartesian3.normalize(C.Cartesian3.cross(fwd, up, new C.Cartesian3()), new C.Cartesian3());
  const yw = C.Math.toRadians(WIN.yaw);
  const lookH = C.Cartesian3.normalize(C.Cartesian3.add(C.Cartesian3.multiplyByScalar(fwd, Math.cos(yw), new C.Cartesian3()), C.Cartesian3.multiplyByScalar(side, Math.sin(yw), new C.Cartesian3()), new C.Cartesian3()), new C.Cartesian3());
  const th = C.Math.toRadians(WIN.tilt);
  const dir = C.Cartesian3.normalize(C.Cartesian3.add(C.Cartesian3.multiplyByScalar(nadir, Math.cos(th), new C.Cartesian3()), C.Cartesian3.multiplyByScalar(lookH, Math.sin(th), new C.Cartesian3()), new C.Cartesian3()), new C.Cartesian3());
  const right = C.Cartesian3.normalize(C.Cartesian3.cross(dir, up, new C.Cartesian3()), new C.Cartesian3());
  const camUp = C.Cartesian3.normalize(C.Cartesian3.cross(right, dir, new C.Cartesian3()), new C.Cartesian3());
  const pos = C.Cartesian3.add(p, C.Cartesian3.multiplyByScalar(up, 4, new C.Cartesian3()), new C.Cartesian3());
  viewer.camera.setView({ destination: pos, orientation: { direction: dir, up: camUp } });
  // 正下方是哪裡(每 30 幀更新一次文字)
  if ((WIN.n = (WIN.n || 0) + 1) % 30 === 1) {
    const g = C.Cartographic.fromCartesian(p);
    const lat = C.Math.toDegrees(g.latitude), lon = C.Math.toDegrees(g.longitude);
    const el = $('#winWhere'); if (el) el.innerHTML = `${esc(s.name)} · ${Math.round(g.height / 1000)} km<br><b>${esc(tx('目前正飛越:', 'Now passing over: '))}${esc(nearestPlace(lat, lon))}</b>`;
  }
}
function windowStop() {
  if (!WIN.on) return;
  WIN.on = false; WIN.sat = null; WIN.pts.clear(); WIN.pinch = 0;
  if (WIN.fov) viewer.camera.frustum.fov = WIN.fov;
  viewer.scene.screenSpaceCameraController.enableInputs = true;
  viewer.scene.preRender.removeEventListener(windowTick);
  document.body.classList.remove('win-view'); $('#winHud')?.remove();
  const om = $('#optModel'); if (om && WIN.model && !om.checked) { om.checked = true; om.dispatchEvent(new Event('change')); }
  if (typeof restoreView === 'function') restoreView();
}
(function initWinControls() {
  const getCv = () => typeof viewer !== 'undefined' && viewer && viewer.canvas;
  document.addEventListener('pointerdown', (e) => {
    if (!WIN.on || e.target !== getCv()) return;
    WIN.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  document.addEventListener('pointermove', (e) => {
    if (!WIN.on || !WIN.pts.has(e.pointerId)) return;
    const prev = WIN.pts.get(e.pointerId);
    WIN.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (WIN.pts.size === 2) {
      const [a, b] = [...WIN.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (WIN.pinch > 0 && d > 0) viewer.camera.frustum.fov = C.Math.clamp(viewer.camera.frustum.fov * (WIN.pinch / d), C.Math.toRadians(25), C.Math.toRadians(95));
      WIN.pinch = d; return;
    }
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    WIN.yaw = Math.max(-75, Math.min(75, WIN.yaw - dx * 0.22));
    WIN.tilt = Math.max(2, Math.min(82, WIN.tilt + dy * 0.22));
  });
  const up = (e) => { WIN.pts.delete(e.pointerId); WIN.pinch = 0; };
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
  document.addEventListener('wheel', (e) => {
    if (!WIN.on || e.target !== getCv()) return;
    e.preventDefault();
    viewer.camera.frustum.fov = C.Math.clamp(viewer.camera.frustum.fov * Math.exp(e.deltaY * 0.001), C.Math.toRadians(25), C.Math.toRadians(95));
  }, { passive: false });
})();
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && WIN.on) { e.stopImmediatePropagation(); windowStop(); } }, true);

/* ================= 太空明信片 ================= */
async function postcard() {
  const inSolar = typeof SOL !== 'undefined' && SOL.open && SOL.r, inBody = typeof BV !== 'undefined' && BV.open && BV.viewer;
  let cv;
  if (inBody) { BV.viewer.render(); cv = BV.viewer.canvas; }
  else if (inSolar) { SOL.r.render(SOL.scene, SOL.cam); cv = SOL.r.domElement; }
  else { viewer.render(); cv = viewer.canvas; }
  const W = 1280, H = 720, out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const r = Math.max(W / cv.width, H / cv.height), dw = cv.width * r, dh = cv.height * r;
  try { g.drawImage(cv, (W - dw) / 2, (H - dh) / 2, dw, dh); } catch (e) { setStatus(tx('這個畫面無法截圖', 'Cannot capture this view'), 3000); return; }
  const gr = g.createLinearGradient(0, H * 0.58, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.82)');
  g.fillStyle = gr; g.fillRect(0, H * 0.58, W, H * 0.42);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.strokeRect(14, 14, W - 28, H - 28);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const font = (px, w = 500) => `${w} ${px}px "Noto Sans TC", "Segoe UI", sans-serif`;
  let title = tx('全球衛星追蹤系統', 'Global Satellite Tracking System'), line2 = '', line3 = '';
  const now = new Date(inSolar ? SOL.t : C.JulianDate.toDate(viewer.clock.currentTime));
  const utc = now.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  if (inBody) { title = $('#bvH')?.textContent || title; line2 = utc; }
  else if (inSolar) { title = tx('太陽系', 'Solar system'); line2 = utc; }
  else if (selected && selected.ok) {
    const gd = C.Cartographic.fromCartesian(selected.cart);
    title = selected.name; line2 = `${Math.round(gd.height / 1000)} km · ${tx('緯度', 'lat')} ${C.Math.toDegrees(gd.latitude).toFixed(1)}° · ${tx('經度', 'lon')} ${C.Math.toDegrees(gd.longitude).toFixed(1)}°`; line3 = utc;
  } else line2 = utc;
  g.font = font(46, 700); g.fillText(title, 44, H - 100);
  g.font = font(26); g.fillStyle = 'rgba(255,255,255,.92)'; g.fillText(line2, 44, H - 62);
  if (line3) { g.font = font(22); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(line3, 44, H - 32); }
  g.textAlign = 'right'; g.font = font(22); g.fillStyle = 'rgba(255,255,255,.85)';
  g.fillText(location.host + location.pathname.replace(/index\.html$/, ''), W - 44, H - 62);
  g.font = font(16); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText(tx('資料:CelesTrak · NASA · Esri', 'Data: CelesTrak · NASA · Esri'), W - 44, H - 34);
  out.toBlob((b) => {
    if (!b) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(b);
    a.download = `satellite-postcard-${now.toISOString().slice(0, 16).replace(/[:T]/g, '')}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    if (typeof earnBadge === 'function') earnBadge('card');
    setStatus(tx('明信片已儲存(下載資料夾)', 'Postcard saved to your downloads'), 3500);
  }, 'image/png');
}

/* ================= ISS 直播 =================
 * 清單 data/iss_live.json 由 scripts/prefetch.py(isslive)每小時更新:Sen(太空站外的 4K 攝影機)與 NASA 官方頻道正在播、而且允許嵌入的直播。
 * 直播結束時 YouTube 會換新的影片編號,所以不能寫死;播放器回報錯誤就自動換下一個,都不行時給頻道連結。 */
const ISSL = { frame: null, list: [], i: 0, tried: 0 };
const ISSL_NAME = { sen: ['4K 看地球', 'Earth in 4K'], earth: ['艙外看地球', 'Earth from outside'], station: ['艙內與通話', 'Inside the station'], event: ['特別直播', 'Special event'] };
const ISSL_URL = 'https://www.youtube.com/@NASA/streams';
function issLive() {
  const info = $('#info'); if (!info || info.querySelector('.iss-live')) return;
  const box = document.createElement('div'); box.className = 'sec iss-live';
  box.innerHTML = `<h3>${esc(tx('太空站直播', 'Space station live'))}</h3><div id="issWeb"><button class="btn" id="issBtn">${ic('play', 'tiny')} ${esc(tx('觀看太空站直播(YouTube)', 'Watch the station live (YouTube)'))}</button></div>`;
  const h = info.querySelector('.photo') || info.querySelector('h2');
  (info.querySelector('.sec.msn') || h).insertAdjacentElement('beforebegin', box);
  $('#issBtn').onclick = issLiveOpen;
}
async function issLiveOpen() {
  const web = $('#issWeb'); if (!web) return;
  web.innerHTML = `<div class="ld-vid"></div><div class="iss-tabs" role="group"></div><small class="muted"></small>`;
  try { ISSL.list = (await (await fetch('data/iss_live.json', { cache: 'no-cache' })).json()).live || []; } catch { ISSL.list = []; }
  if (!web.isConnected) return; ISSL.tried = 0; issLivePlay(0);
}
function issLivePlay(i) {
  const web = $('#issWeb'), v = ISSL.list[i]; if (!web) return; ISSL.i = i; ISSL.live = false;
  const link = `<a href="${v ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.id) : ISSL_URL}" target="_blank" rel="noopener">${esc(tx('在 YouTube 開啟', 'Open on YouTube'))}</a>`;
  if (!v) { ISSL.frame = null; web.innerHTML = `<p class="muted">${esc(tx('現在沒有可以播放的太空站直播,可以到 NASA 頻道看看。', 'No station stream can be played right now. Try NASA’s channel.'))}</p>${link}`; return; }
  web.querySelector('.ld-vid').innerHTML = `<iframe title="${esc(v.title)}" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  const f = (ISSL.frame = web.querySelector('iframe')); f.onload = () => f.contentWindow.postMessage('{"event":"listening","id":1}', 'https://www.youtube-nocookie.com');
  web.querySelector('.iss-tabs').innerHTML = ISSL.list.map((x, k) => `<button type="button" class="chip${k === i ? ' on' : ''}" aria-pressed="${k === i}" data-k="${k}" title="${esc(x.title)}">${esc(x.kind === 'event' ? x.title.slice(0, 32) : tx(...ISSL_NAME[x.kind]))}</button>`).join('');
  web.querySelectorAll('.iss-tabs button').forEach((b) => (b.onclick = () => { ISSL.tried = 0; issLivePlay(+b.dataset.k); }));
  web.querySelector('small').innerHTML = `${esc((v.by === 'Sen' ? tx('畫面來自 Sen 公司裝在太空站外的 4K 攝影機。', 'From Sen’s 4K cameras mounted outside the station. ') : tx('NASA 官方直播。', 'Official NASA stream. ')) + tx('太空站在夜側或訊號中斷時會是黑畫面或靜態圖。', 'The picture goes black or still on the night side or when the signal drops.'))} ${link}`;
}
addEventListener('message', (e) => {   // 播放器回報不能播(直播已結束、被移除、不允許嵌入)
  if (!ISSL.frame || e.source !== ISSL.frame.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
  let d; try { d = JSON.parse(e.data); } catch { return; }
  const ps = d.event === 'infoDelivery' && d.info && d.info.progressState;   // 偶爾會從 12 小時前開始播:開始播之後若落後超過 2 分鐘,跳到最新(只跳一次;一開就跳會卡住)
  if (ps && !ISSL.live && ps.current > 0) { ISSL.live = true; if (ps.seekableEnd - ps.current > 120) ISSL.frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [ps.seekableEnd, true] }), e.origin); }
  if (d.event === 'onError') { ISSL.tried++; if (ISSL.tried < ISSL.list.length) issLivePlay((ISSL.i + 1) % ISSL.list.length); else issLivePlay(-1); }
});

/* ================= 介面:按鈕與資訊卡掛勾 ================= */
Object.assign(I18N.zh, { fun_dice: '隨機探索一顆傳奇衛星', fun_shot: '匯出太空明信片', fun_win: '窗外視角' });
Object.assign(I18N.en, { fun_dice: 'Random legendary satellite', fun_shot: 'Export a space postcard', fun_win: 'Window view' });
/* ================= 太空歷史上的今天 ================= */
async function todayInit() {
  const pane = document.querySelector('.pane[data-pane="sat"]'); if (!pane || $('#todayCard')) return;
  let ms = [];
  try { ms = await solMissionsP(); } catch { return; }
  const now = new Date(), doy = (m, d) => (Date.UTC(2001, m - 1, d) / 864e5);
  const today = doy(now.getMonth() + 1, now.getDate());
  let best = null;
  for (const m of ms) {
    if (!m.launch || m.launch.length < 10 || !m.name_zh) continue;
    const [y, mo, d] = m.launch.split('-').map(Number);
    let diff = Math.abs(doy(mo, d) - today); diff = Math.min(diff, 365 - diff);
    const score = diff * 100 - (m.status === 'active' ? 0 : 0) - (y < 2000 ? 0 : 0) + (m.confidence === 'high' ? 0 : 5);
    if (!best || score < best.score || (score === best.score && y < best.y)) best = { m, y, diff, score };
  }
  if (!best || best.diff > 6) return;
  const { m, y, diff } = best, yrs = now.getFullYear() - y;
  const when = diff === 0 ? tx('今天', 'Today') : tx('這幾天', 'This week');
  const sum = (lang === 'zh' ? m.summary_zh : m.summary_en) || '';
  const short = sum.length > 70 ? sum.slice(0, 70).replace(/[,，、 ]+\S*$/, '') + '…' : sum;
  const card = document.createElement('button'); card.id = 'todayCard'; card.className = 'today-card';
  card.innerHTML = `<span class="td-k">${ic('cal', 'tiny')} ${esc(tx('太空歷史上的今天', 'This week in space history'))}</span><b>${esc(when)} · ${y} ${esc(tx('年', ''))} · ${esc(lang === 'zh' ? m.name_zh : m.name)}</b><small>${esc(tx(`距今 ${yrs} 年 · `, `${yrs} years ago · `) + short)}</small>`;
  card.onclick = async () => {
    await solOpen(); let n = 0; while (!(SOL.ready && SOL.byTag) && n++ < 80) await new Promise((r) => setTimeout(r, 300));
    solSelectMission(m.launch_tag);
  };
  const ref = $('#presets'); if (ref) ref.after(card); else pane.insertBefore(card, pane.firstChild);
}

function funInit() {
  todayInit();
  const box = $('.searchbox'); if (box && !$('#uxDice')) {
    box.insertAdjacentHTML('beforeend', `<button id="uxDice" class="ux-dice" title="${esc(t('fun_dice'))}" aria-label="${esc(t('fun_dice'))}">${ic('dice')}</button>`);
    $('#uxDice').onclick = legendRandom;
  }
  const tools = $('#uxTools'); if (tools && !$('#uxShot')) {
    tools.insertAdjacentHTML('beforeend', `<button id="uxShot" class="ux-tool" data-ic="camera" title="${esc(t('fun_shot'))}" aria-label="${esc(t('fun_shot'))}"></button>`);
    applyIcons(tools); $('#uxShot').onclick = postcard;
  }
  // 太陽系 / 近距離畫面有自己的上方按鈕列:也放一顆明信片鈕
  new MutationObserver(() => {
    document.querySelectorAll('#solar .dnav, #bodyView .dnav').forEach((nav) => {
      if (nav.querySelector('.fun-shot')) return;
      nav.insertAdjacentHTML('afterbegin', `<button class="dbtn fun-shot" title="${esc(t('fun_shot'))}" aria-label="${esc(t('fun_shot'))}">${ic('camera')}<span>${esc(tx('明信片', 'Postcard'))}</span></button>`);
      nav.querySelector('.fun-shot').onclick = postcard;
    });
  }).observe(document.body, { childList: true, subtree: true });
  const info = $('#info'); if (!info) return;
  new MutationObserver(() => {
    if (info.classList.contains('hidden') || !info.querySelector('#flyBtn')) return;
    if (!info.querySelector('#winBtn')) {
      const row = info.querySelector('#flyBtn').parentElement;
      row.insertAdjacentHTML('beforeend', `<button class="btn" id="winBtn">${esc(t('fun_win'))}</button>`);
      $('#winBtn').onclick = () => selected && windowStart(selected);
    }
    if (selected && selected.id === '25544') issLive();
  }).observe(info, { childList: true });
  document.addEventListener('langchange', () => { $('#uxDice')?.setAttribute('title', t('fun_dice')); });
}
