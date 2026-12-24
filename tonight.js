/* tonight.js — 「今晚看什麼」首頁卡:從太空站與約 150 顆肉眼可見亮星裡,找出今晚在使用者頭上看得到的。
 * 看得到 = 天夠黑(太陽低於 −6°)+ 衛星還被太陽照到(不在地影)+ 夠高(最高點 ≥ 20°)。只報「看得見的那一段」,不是整次過境。
 * 全部在瀏覽器算(satellite.js),分段執行不卡畫面;雲量沿用 observer.js 的 Open-Meteo。位置只存在瀏覽器。
 * CelesTrak 沒有提供亮度,所以不寫星等;只有太空站是公認很亮的,才標「很亮」。 */
const TN = { box: null, pill: null, key: '', state: 'idle', list: [], sel: null, all: false, run: 0, cloud: null, win: null };
const TN_DARK = -6, TN_MIN = 10, TN_PEAK = 20;
const TN_NAMES = { 25544: ['國際太空站', 'International Space Station', 3], 48274: ['天宮太空站', 'Tiangong space station', 2.5], 20580: ['哈伯太空望遠鏡', 'Hubble Space Telescope', 1] };
const tnName = (s) => (TN_NAMES[s.id] ? tx(TN_NAMES[s.id][0], TN_NAMES[s.id][1]) : /R\/B/.test(s.name) ? tx(`火箭末節 ${s.name.replace(/\s*R\/B.*/, '')}`, `Rocket body ${s.name.replace(/\s*R\/B.*/, '')}`) : s.name);
/* 選了城市就用當地時間;用目前位置或在地圖上點選時,用裝置的時區 */
const TN_TZ = { Taipei: 'Asia/Taipei', Taichung: 'Asia/Taipei', Kaohsiung: 'Asia/Taipei', Tokyo: 'Asia/Tokyo', Seoul: 'Asia/Seoul', Beijing: 'Asia/Shanghai', Shanghai: 'Asia/Shanghai', 'Hong Kong': 'Asia/Hong_Kong', Singapore: 'Asia/Singapore', Bangkok: 'Asia/Bangkok', Mumbai: 'Asia/Kolkata', Dubai: 'Asia/Dubai', Moscow: 'Europe/Moscow', London: 'Europe/London', Paris: 'Europe/Paris', Berlin: 'Europe/Berlin', 'Cape Town': 'Africa/Johannesburg', Sydney: 'Australia/Sydney', 'New York': 'America/New_York', Toronto: 'America/Toronto', 'Los Angeles': 'America/Los_Angeles', 'São Paulo': 'America/Sao_Paulo', 'Sao Paulo': 'America/Sao_Paulo' };
const tnTz = () => (obs && obs.city && TN_TZ[obs.city.nameEn]) || undefined;
const tnHM = (ms) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tnTz() });
const tnDay = (ms) => { const [y, m, d] = new Date(ms).toLocaleDateString('sv-SE', { timeZone: tnTz() }).split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };   // 當地日期的序號
/* 時間和使用者手錶不一樣時要說明 */
function tnTzNote() {
  const h = (tz) => new Date().toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit', timeZone: tz });
  if (tnTz()) return h(tnTz()) === h(undefined) ? '' : ' ' + tx(`時間是${obsName()}當地時間。`, `Times are local to ${obsName()}.`);
  return Math.abs(((-new Date().getTimezoneOffset() / 60 - obs.lon / 15 + 36) % 24) - 12) > 2.5 ? ' ' + tx(`時間是你裝置的時區(${uxTzLabel()})。`, `Times use your device time zone (${uxTzLabel()}).`) : '';
}
const TN_DIR = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const tnDir = (az) => tx(compass(az) + '方', TN_DIR[Math.round((((az % 360) + 360) % 360) / 45) % 8]);
const tnHigh = (el) => (el >= 70 ? tx('幾乎在頭頂', 'almost overhead') : el >= 45 ? tx('抬頭很高', 'high up') : el >= 28 ? tx('半空中', 'mid-sky') : tx('偏低,找空曠的地方', 'low, find an open view'));
const tnYield = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });   // 不受背景分頁計時器限速

/* ---------- 今晚的黑夜時段 ---------- */
function tnNight(from) {
  const el = (ms) => { const d = new Date(ms); return sunAltAz(d, satellite.gstime(d), obs.gd.latitude, obs.gd.longitude).el / D2R; };
  const M = 60000; let a = from;
  if (el(a) >= TN_DARK) { const lim = from + 24 * 3600e3; while (a < lim && el(a) >= TN_DARK) a += 5 * M; if (a >= lim) return null; while (el(a - M) < TN_DARK) a -= M; }
  let dusk = a; while (dusk > a - 18 * 3600e3 && el(dusk - 5 * M) < TN_DARK) dusk -= 5 * M;      // 從半夜開始看時,往回找天黑的時刻
  let b = a; const cap = a + 18 * 3600e3; while (b < cap && el(b) < TN_DARK) b += 5 * M; while (b > a && el(b) >= TN_DARK && b < cap) b -= M;
  return { a, b, dusk, dawn: b };
}

/* ---------- 衛星清單:已載入的直接用;使用者關掉圖層時另外讀資料,不動他的圖層設定 ---------- */
async function tnSats() {
  const out = new Map();
  for (const g of ['stations', 'visual']) {
    for (let i = 0; i < 40 && layerState[g].loading; i++) await new Promise((r) => setTimeout(r, 250));
    if (layerState[g].loaded) { for (const s of satMap.values()) if (s.groups.has(g)) out.set(s.id, s); continue; }
    const L = (await fetchGroup(g)).tle.split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean);
    for (let i = 0; i + 2 < L.length; i += 3) {
      const id = String(+L[i + 1].substring(2, 7)); if (out.has(id) || !L[i + 1].startsWith('1 ')) continue;
      out.set(id, satMap.get(id) || { id, name: L[i].trim(), rec: satellite.twoline2satrec(L[i + 1], L[i + 2]), tle: L.slice(i, i + 3).join('\n') });
    }
  }
  return [...out.values()].filter((s) => !dockHostId(s.id) && s.rec && !s.rec.error && !/DEB\b/.test(s.name));
}

/* ---------- 找出看得見的時段 ---------- */
function tnSample(s, ms) {
  const d = new Date(ms), pv = satellite.propagate(s.rec, d); if (!pv.position) return null;
  const gm = satellite.gstime(d), la = satellite.ecfToLookAngles(obs.gd, satellite.eciToEcf(pv.position, gm)), sun = sunAltAz(d, gm, obs.gd.latitude, obs.gd.longitude);
  return { t: ms, r: la.rangeSat, el: la.elevation / D2R, az: la.azimuth / D2R, dark: sun.el / D2R < TN_DARK, lit: isSunlit(pv.position, sun.v) };
}
/* 一次過境 [t0,t1] 每 10 秒細看,取最長的一段可見 */
function tnRefine(s, t0, t1) {
  let cur = null, best = null, prev = null;
  const close = (next) => { if (!cur) return; cur.endShadow = !!next && next.el >= TN_MIN && !next.lit; if (!best || cur.pts.length > best.pts.length) best = cur; cur = null; };
  for (let ms = t0; ms <= t1; ms += 10000) {
    const q = tnSample(s, ms); if (!q) continue;
    if (q.el >= TN_MIN && q.dark && q.lit) { if (!cur) cur = { pts: [], startShadow: !!prev && prev.el >= TN_MIN && !prev.lit }; cur.pts.push([q.az, q.el, ms, q.r]); } else close(q);
    prev = q;
  }
  close(null);
  if (!best) return null;
  const P = best.pts, pk = P.reduce((m, q) => (q[1] > m[1] ? q : m), P[0]);
  if (pk[1] < TN_PEAK || P.length < 7) return null;                      // 至少看得見一分鐘
  return { s, id: s.id, pts: P, a: P[0][2], b: P[P.length - 1][2], azA: P[0][0], elA: P[0][1], azB: P[P.length - 1][0], pk: { az: pk[0], el: pk[1], t: pk[2], r: pk[3] }, startShadow: best.startShadow, endShadow: best.endShadow };
}
async function tnScan(sats, win, alive) {
  const T = []; for (let ms = win.a; ms <= win.b; ms += 60000) T.push([ms, new Date(ms), satellite.gstime(new Date(ms))]);
  const out = []; let t0 = performance.now();
  for (const s of sats) {
    let from = 0;
    for (const [ms, d, gm] of T) {
      const pv = satellite.propagate(s.rec, d); if (!pv.position) break;
      const up = satellite.ecfToLookAngles(obs.gd, satellite.eciToEcf(pv.position, gm)).elevation > 5 * D2R;
      if (up && !from) from = ms;
      if ((!up || ms === T[T.length - 1][0]) && from) { const p = tnRefine(s, Math.max(win.a, from - 60000), Math.min(win.b, ms + 60000)); if (p) out.push(p); from = 0; }
    }
    if (performance.now() - t0 > 14) { await tnYield(); if (!alive()) return null; t0 = performance.now(); }
  }
  // 對接在太空站上的艙段與太空船會算出同一條軌跡:只留代表的那一顆
  const pr = (p) => (TN_NAMES[p.id] ? TN_NAMES[p.id][2] : 0);
  out.sort((x, y) => pr(y) - pr(x) || +x.id - +y.id);
  const keep = [];
  for (const p of out) if (!keep.some((k) => Math.abs(k.pk.t - p.pk.t) < 90000 && Math.abs(k.pk.el - p.pk.el) < 4 && Math.abs(k.azA - p.azA) < 10)) keep.push(p);
  return keep;
}
/* 推薦順序:太空站優先,再看高度、距離(越近越亮)、時間長短、時段方不方便、雲量。SL-16 末節體積大,通常比其他火箭末節亮 */
const tnPart = (p) => ((p.a - p.dusk) / 3600e3 < 5 ? 'eve' : (p.dawn - p.b) / 3600e3 < 2.2 ? 'dawn' : 'mid');
function tnWhen(p) {
  const n = tnDay(p.a) - tnDay(Date.now()), k = tnPart(p);
  if (k === 'eve') return n < 1 ? tx('今晚', 'Tonight') : tx('明天傍晚', 'Tomorrow evening');
  if (k === 'dawn') return n < 1 ? tx('今天清晨', 'Before dawn') : tx('明天清晨', 'Tomorrow before dawn');
  return tx('半夜', 'Late night');
}
function tnScore(p) {
  const c = cloudAt(TN.cloud, p.pk.t), k = tnPart(p);
  return (TN_NAMES[p.id] ? TN_NAMES[p.id][2] * 40 : 0) + (/^SL-16/.test(p.s.name) ? 10 : 0) + p.pk.el * 0.6 + Math.min(6, (p.b - p.a) / 60000) * 3 - 30 * Math.log10(p.pk.r / 700)
    - (k === 'mid' ? 32 : k === 'dawn' ? 18 : 0) - (p.a - Date.now() > 14 * 3600e3 ? 8 : 0) - (c == null ? 0 : c * 0.25);
}

/* ---------- 主流程 ---------- */
async function tonightRefresh(force) {
  if (!TN.box) return;
  if (!obs) { TN.run++; TN.key = ''; TN.state = 'noloc'; TN.list = []; tnDraw(); return; }
  const key = `${obs.lat.toFixed(2)},${obs.lon.toFixed(2)}|${Math.floor(Date.now() / 1800e3)}`;
  if (key === TN.key && !force) { tnDraw(); return; }
  const same = TN.key.split('|')[0] === key.split('|')[0], run = ++TN.run, alive = () => run === TN.run && !!obs;
  TN.key = key; if (!same || TN.state === 'err') { TN.state = 'busy'; TN.sel = null; TN.all = false; } tnDraw();
  try {
    const [sats, cloud] = await Promise.all([tnSats(), loadCloud()]); if (!alive()) return;
    TN.cloud = cloud;
    let win = tnNight(Date.now()), list = null;
    if (!win) { TN.state = 'nodark'; TN.list = []; tnDraw(); return; }
    list = await tnScan(sats, win, alive); if (!list) return;
    if (!list.length && win.a - Date.now() < 60000) { const w2 = tnNight(win.b + 3600e3); if (w2) { win = w2; list = await tnScan(sats, win, alive); if (!list) return; } }   // 快天亮了:改看下一個晚上
    const tag = (l, w) => l.forEach((p) => { p.dusk = w.dusk; p.dawn = w.dawn; });
    tag(list, win);
    if (!list.some((p) => tnPart(p) === 'eve')) {      // 傍晚那一批已經過了:加上明天傍晚的,給人好安排的選擇
      const w3 = tnNight(win.b + 3 * 3600e3);
      if (w3) { const l3 = await tnScan(sats, { a: w3.a, b: Math.min(w3.b, w3.a + 4 * 3600e3) }, alive); if (!l3) return; tag(l3, w3); list = list.concat(l3); }
    }
    TN.win = win; TN.list = list.sort((a, b) => a.a - b.a); TN.state = list.length ? 'ok' : 'none';
  } catch (e) { if (!alive()) return; console.warn('tonight', e); TN.state = 'err'; TN.key = ''; }
  tnDraw();
}

/* ---------- 畫面 ---------- */
function tnCloudTxt(v) { return v == null ? '' : v < 30 ? tx(`雲量 ${v}%,適合看`, `Cloud ${v}%, good`) : v < 70 ? tx(`雲量 ${v}%,碰運氣`, `Cloud ${v}%, maybe`) : tx(`雲量 ${v}%,可能被遮住`, `Cloud ${v}%, likely hidden`); }
const tnCls = (v) => (v == null ? '' : v < 30 ? 'good' : v < 70 ? 'mid' : 'bad');
function tnIn(p) {
  const m = Math.round((p.a - Date.now()) / 60000);
  if (m <= 0) return tx('現在看得到', 'Visible now');
  if (m >= 300) return tx(`約 ${Math.round(m / 60)} 小時後`, `in about ${Math.round(m / 60)} h`);
  return m < 60 ? tx(`${m} 分鐘後`, `in ${m} min`) : tx(`${Math.floor(m / 60)} 小時 ${m % 60} 分後`, `in ${Math.floor(m / 60)} h ${m % 60} min`);
}
function tnPath(p) {
  const d = Math.max(1, Math.round((p.b - p.a) / 60000)), over = p.pk.el >= 75;
  const s1 = p.startShadow ? tx(`在${tnDir(p.azA)}的半空中突然亮起`, `Lights up part-way up in the ${tnDir(p.azA)}`) : tx(`從${tnDir(p.azA)}出現`, `Appears in the ${tnDir(p.azA)}`);
  const s2 = tx(`最高 ${Math.round(p.pk.el)}°${over ? '' : `,在${tnDir(p.pk.az)}`}(${tnHigh(p.pk.el)})`, `peaks at ${Math.round(p.pk.el)}°${over ? '' : ` in the ${tnDir(p.pk.az)}`} (${tnHigh(p.pk.el)})`);
  const s3 = p.endShadow ? tx(`${tnHM(p.b)} 在${tnDir(p.azB)}進入地球影子,慢慢消失`, `fades into Earth's shadow in the ${tnDir(p.azB)} at ${tnHM(p.b)}`) : tx(`${tnHM(p.b)} 往${tnDir(p.azB)}落下`, `sets toward the ${tnDir(p.azB)} at ${tnHM(p.b)}`);
  return [s1, s2, s3, tx(`看得到約 ${d} 分鐘`, `visible for about ${d} min`)];
}
function tnLive() { const now = Date.now(); return TN.list.filter((p) => p.b > now); }
function tnBest(l) { return l.reduce((m, p) => (!m || tnScore(p) > tnScore(m) ? p : m), null); }
function tnDraw() {
  const b = TN.box; if (!b) return;
  const head = `<div class="tn-h"><h3>${esc(tx('今晚看什麼', 'What to see tonight'))}</h3>${obs ? `<button type="button" class="tn-loc" id="tnLoc" title="${esc(tx('更換位置', 'Change location'))}">${ic('pin', 'tiny')}<span>${esc(obsName())}</span></button>` : ''}</div>`;
  const msg = (h, p, btn = '') => `${head}<p class="tn-msg"><b>${esc(h)}</b>${esc(p)}</p>${btn}`;
  let l = [], hero = null;
  if (TN.state === 'ok') { l = tnLive(); hero = l.find((p) => p.id + p.a === TN.sel) || tnBest(l); if (!hero) TN.state = 'none'; }
  if (TN.state === 'noloc') {
    b.innerHTML = `${head}<p class="tn-msg">${esc(tx('告訴我你在哪裡,就能算出今晚幾點、往哪個方向抬頭會看到太空站和衛星。', 'Set your location to see when and where to look up for the space station and satellites tonight.'))}</p>
      <div class="tn-set"><button type="button" class="tn-b main" id="tnGeo">${ic('pin', 'tiny')} ${esc(tx('用目前位置', 'Use my location'))}</button><select id="tnCity" aria-label="${esc(tx('選擇城市', 'Choose a city'))}"><option value="">${esc(tx('或選擇城市…', 'Or choose a city…'))}</option>${CITIES.map((c, i) => `<option value="${i}">${esc(pick(c, 'name'))}</option>`).join('')}</select></div>
      <small class="tn-f">${esc(tx('位置只存在你的瀏覽器。', 'Your location stays in your browser.'))}</small>`;
  } else if (TN.state === 'busy' || TN.state === 'idle') b.innerHTML = `${head}<p class="tn-msg" role="status">${esc(tx('正在計算今晚會飛過你頭上的衛星…', 'Working out what passes over you tonight…'))}</p>`;
  else if (TN.state === 'nodark') b.innerHTML = msg(tx('今晚天不會全黑', 'It does not get dark tonight'), tx('你的位置現在接近永晝,衛星會被天光蓋過。', 'Near the midnight sun, satellites are lost in the bright sky.'));
  else if (TN.state === 'err') b.innerHTML = msg(tx('抓不到軌道資料', 'Could not load orbit data'), tx('請確認網路後再試一次。', 'Check your connection and try again.'), `<button type="button" class="tn-b" id="tnRetry">${esc(tx('再試一次', 'Try again'))}</button>`);
  else if (TN.state === 'none') b.innerHTML = msg(tx('今晚沒有適合看的過境', 'No good passes tonight'), tx('沒有夠亮又夠高的衛星經過,明晚再來看看。', 'Nothing bright passes high enough. Check back tomorrow.'));
  else {
    const c = cloudAt(TN.cloud, hero.pk.t), [s1, s2, s3, s4] = tnPath(hero), star = TN_NAMES[hero.id] && TN_NAMES[hero.id][2] >= 2;
    const top = TN.all ? l : l.slice().sort((x, y) => tnScore(y) - tnScore(x)).slice(0, 5).sort((x, y) => x.a - y.a);
    if (!top.includes(hero)) { top.push(hero); top.sort((x, y) => x.a - y.a); }
    b.innerHTML = `${head}
      <div class="tn-hero"><div class="tn-main"><span class="tn-in"><b>${esc(tnWhen(hero))}</b> · ${esc(tnIn(hero))}</span><b class="tn-t">${esc(tnHM(hero.a))}</b><b class="tn-n">${esc(tnName(hero.s))}</b>${star ? `<span class="tn-star">${esc(tx('很亮,一眼就看得到', 'Very bright, easy to spot'))}</span>` : ''}</div>${skyArcSvg(hero.pts, hero)}</div>
      <ol class="tn-path"><li>${esc(s1)}</li><li>${esc(s2)}</li><li>${esc(s3)}</li></ol>
      <p class="tn-c"><span class="${tnCls(c)}">${esc(tnCloudTxt(c))}</span><span>${esc(s4)}</span></p>
      <div class="tn-acts"><button type="button" class="tn-b main" id="tnLook">${ic('eye', 'tiny')} ${esc(tx('預覽天空', 'Preview the sky'))}</button><button type="button" class="tn-b" id="tnCal">${ic('clock', 'tiny')} ${esc(tx('加到行事曆', 'Add to calendar'))}</button></div>
      ${top.length > 1 ? `<div class="tn-list">${top.map((p, i) => { const v = cloudAt(TN.cloud, p.pk.t), w = tnWhen(p); return `${!i || tnWhen(top[i - 1]) !== w ? `<h4>${esc(w)}</h4>` : ''}<button type="button" class="tn-row${p === hero ? ' on' : ''}" data-k="${esc(p.id + p.a)}" aria-pressed="${p === hero}"><b>${esc(tnHM(p.a))}</b><span>${esc(tnName(p.s))}</span><small>${esc(`${compass(p.azA)}→${compass(p.azB)} · ${Math.round(p.pk.el)}°`)}</small><i class="${tnCls(v)}" title="${esc(tnCloudTxt(v))}"></i></button>`; }).join('')}</div>` : ''}
      ${l.length > top.length || TN.all ? `<button type="button" class="tn-more" id="tnMore">${esc(TN.all ? tx('只看推薦的', 'Show the best only') : tx(`看全部 ${l.length} 筆`, `Show all ${l.length}`))}</button>` : ''}
      <small class="tn-f">${esc(tx('衛星像一顆穩定移動、不閃爍的星星;會閃紅綠燈的是飛機。', 'A satellite looks like a steadily moving star; blinking red and green lights are aircraft.'))}${star ? '' : ' ' + esc(tx('多數和普通星星差不多亮,城市裡最好找暗一點的地方。', 'Most are about as bright as an ordinary star; find a darker spot if you are in a city.'))}${esc(tnTzNote())}</small>`;
  }
  if (typeof skyLineHtml === 'function') b.insertAdjacentHTML('beforeend', skyLineHtml());
  if (typeof metLineHtml === 'function') b.insertAdjacentHTML('beforeend', metLineHtml());
  tnBind(b, hero); tnPill(hero);
  if (typeof metRefresh === 'function') metRefresh();
}
function tnBind(b, hero) {
  const on = (s, f) => { const e = b.querySelector(s); if (e) e.onclick = f; };
  on('#tnLoc', () => showPane('obs')); on('#tnGeo', () => $('#geoBtn').click()); on('#tnRetry', () => tonightRefresh(true));
  on('#tnSky', () => { showPane('sky'); });
  on('#tnMet', (e) => metOpen(e.currentTarget.dataset.c)); on('#tnMore', () => { TN.all = !TN.all; tnDraw(); }); on('#tnLook', () => tnLook(hero)); on('#tnCal', () => tnCal(hero));
  const c = b.querySelector('#tnCity'); if (c) c.onchange = () => { if (c.value !== '') { const q = CITIES[+c.value]; setObserver(q.lat, q.lon, { city: q }); } };
  b.querySelectorAll('.tn-row').forEach((r) => (r.onclick = () => { TN.sel = r.dataset.k; tnDraw(); b.querySelector('.tn-row.on')?.focus({ preventScroll: true }); if (b.getBoundingClientRect().top < b.closest('.lbody').getBoundingClientRect().top) b.scrollIntoView({ block: 'start' }); }));
}
/* 面板收起來時(手機預設),地球畫面左上角的一行提示 */
function tnPill(hero) {
  const p = TN.pill; if (!p) return;
  p.innerHTML = hero ? `${ic('eye', 'tiny')}<span>${esc(tnWhen(hero))} <b>${esc(tnHM(hero.a))}</b> ${esc(tnName(hero.s))}</span>` : `${ic('eye', 'tiny')}<span>${esc(tx('今晚看什麼?', 'What to see tonight?'))}</span>`;
}

/* ---------- 動作 ---------- */
function tnLook(p) {
  let s = satMap.get(p.id);
  if (!s && p.s.tle) { addSats('custom', p.s.tle); s = satMap.get(p.id); }
  if (s && !s.vis) s.groups.add('custom');            // 圖層被關掉時也要看得到這一顆
  applyVisibility();
  lookStart(obs.lon, obs.lat, p.pk.az, Math.max(8, p.pk.el * 0.85), p.pk.t, p.s);
  LOOK.after = () => $('#nowBtn').click();              // 離開預覽時回到現在,不把使用者留在今晚的時間
}
/* 產生行事曆檔(.ics)。lead = 提前多久提醒(ISO 8601 時間長度) */
function tnIcs(uid, a, b, title, desc, lead, leadTxt) {
  const z = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), e = (x) => String(x).replace(/([\\;,])/g, '\\$1');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//satellite-tracker//tonight//EN', 'BEGIN:VEVENT', `UID:${uid}@satellite-tracker`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(a)}`, `DTEND:${z(b)}`,
    `SUMMARY:${e(title)}`, `DESCRIPTION:${e(desc)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(title)}`, `TRIGGER:-${lead}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })); el.download = `${uid}.ics`;
  el.click(); setTimeout(() => URL.revokeObjectURL(el.href), 10000);
  setStatus(tx(`已產生行事曆檔,打開就會加入(${leadTxt})`, `Calendar file ready; open it to add the event (${leadTxt})`), 5000);
}
function tnCal(p) {
  const name = tnName(p.s);
  tnIcs(`pass-${p.id}-${p.a}`, p.a, Math.max(p.b, p.a + 60000), tx(`看${name}`, `Look up: ${name}`), tnPath(p).join(tx(';', '; ')), 'PT10M', tx('開始前 10 分鐘提醒', '10-minute reminder'));
}

function tonightInit() {
  const pane = document.querySelector('.pane[data-pane="sat"]'); if (!pane || TN.box) return;
  TN.box = document.createElement('section'); TN.box.id = 'tonight'; TN.box.className = 'tn'; pane.insertBefore(TN.box, pane.firstChild);
  TN.pill = document.createElement('button'); TN.pill.type = 'button'; TN.pill.id = 'tnPill'; TN.pill.className = 'tn-pill'; document.body.appendChild(TN.pill);
  TN.pill.onclick = () => { uxSetLeft(true); showPane('sat'); TN.box.querySelector('button,select')?.focus({ preventScroll: true }); };
  if (typeof metInit === 'function') metInit();
  if (typeof skyInit === 'function') skyInit();
  tonightRefresh();
  setInterval(() => { if (document.hidden || !TN.box) return; const a = document.activeElement; if (TN.box.contains(a) && a.tagName === 'SELECT') return; if (obs) { const h = TN.box.contains(a) ? a.id : ''; tonightRefresh(); if (h) document.getElementById(h)?.focus({ preventScroll: true }); } }, 60000);
}
