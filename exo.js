/* 系外行星:#exo=1 全螢幕頁。資料 data/exo.json(scripts/exo/fetch_exo.py 從 NASA Exoplanet Archive 預抓)。
   EX.tab:home 精選行星(開頭)· pl 行星介紹(白話)· how 怎麼找到的(凌日動畫)· sky 星空圖、time 發現年表(這兩個在「進階」)。
   行星外觀是依半徑與平衡溫度推測的示意渲染,不是實拍;宜居帶是依主星光度估算。 */
const EXL = (zh, en) => (lang === 'zh' ? zh : en);
const exEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const EX = { open: false, root: null, data: null, loading: null, hosts: [], byHost: new Map(), tab: 'home', from: 'home', homeY: 0, sel: null, pl: null, q: '', flt: 'all', sort: 'dist', lim: 150, log: true, year: 0, fac: null, play: false, three: null, raf: 0, orbPlay: true, orbSpd: 1, orbZoom: 1, orbPh: 0, orbLast: 0, cmpJup: false, sideOpen: false, pv: null, hint: true };
/* 單位白話:點(或滑過)單位會跳出說明 */
const EX_UNIT = { 'R⊕': ['1 R⊕ = 地球的半徑(約 6,371 公里)', '1 R⊕ = Earth radius (about 6,371 km)'], 'M⊕': ['1 M⊕ = 地球的質量', '1 M⊕ = one Earth mass'], AU: ['1 AU ≈ 地球到太陽的距離(約 1.5 億公里)', '1 AU ≈ Earth–Sun distance (about 150 million km)'], 'L☉': ['1 L☉ = 太陽的亮度', '1 L☉ = the Sun\'s luminosity'], 'R☉': ['1 R☉ = 太陽的半徑(約 69.6 萬公里)', '1 R☉ = Sun radius (about 696,000 km)'], Teq: ['平衡溫度:只算主星照射、不計大氣溫室效應的理論溫度', 'Equilibrium temperature: from starlight alone, ignoring any greenhouse effect'], ly: ['1 光年 = 光走一年的距離(約 9.46 兆公里)', '1 light-year = distance light travels in a year (about 9.46 trillion km)'] };
const exUn = (s, label) => `<abbr class="ex-u" tabindex="0" data-tip="${exEsc(EXL(EX_UNIT[s][0], EX_UNIT[s][1]))}">${exEsc(label || s)}</abbr>`;
const EX_ZH = { 'Proxima Cen': '比鄰星', 'TRAPPIST-1': 'TRAPPIST-1', '51 Peg': '飛馬座 51', '55 Cnc': '巨蟹座 55', 'eps Eri': '天苑四', 'tau Cet': '天倉五', 'Kepler-452': '克卜勒-452', 'Kepler-22': '克卜勒-22', 'Kepler-186': '克卜勒-186', 'Kepler-62': '克卜勒-62', 'Kepler-442': '克卜勒-442', 'Kepler-16': '克卜勒-16(雙太陽行星)', 'Kepler-1649': '克卜勒-1649', 'LHS 1140': 'LHS 1140', "Teegarden's Star": '提加登星', "Barnard's star": '巴納德星', 'eps Ind A': '印第安座 ε', 'YZ Cet': '鯨魚座 YZ', Kapteyn: '卡普坦星', 'Wolf 1061': '沃爾夫 1061', 'GJ 273': '魯坦星', 'GJ 411': '拉蘭德 21185', 'GJ 887': '拉卡伊 9352', '61 Vir': '室女座 61', 'AU Mic': '顯微鏡座 AU', 'HD 62509': '北河三', 'HD 20794': '波江座 82', 'GJ 667 C': '格利澤 667 C', 'GJ 581': '格利澤 581', 'GJ 876': '格利澤 876', 'GJ 1214': '格利澤 1214', 'K2-18': 'K2-18', 'TOI-700': 'TOI-700', 'HD 209458': 'HD 209458(第一顆凌日行星)', 'HD 189733': 'HD 189733', 'HR 8799': 'HR 8799(直接成像四行星)', 'bet Pic': '繪架座 β', 'Fomalhaut': '北落師門', 'PSR B1257+12': '脈衝星 PSR B1257+12', '51 Eri': '波江座 51', '47 UMa': '大熊座 47', '70 Vir': '室女座 70', '14 Her': '武仙座 14', 'WASP-12': 'WASP-12', 'WASP-121': 'WASP-121', 'LTT 1445 A': 'LTT 1445 A', 'Ross 128': '羅斯 128', 'YZ Ceti': '鯨魚座 YZ', 'Wolf 1069': '沃爾夫 1069', 'GJ 3323': '格利澤 3323', 'HD 40307': 'HD 40307', 'CoRoT-7': 'CoRoT-7', 'Kepler-10': '克卜勒-10', 'Kepler-11': '克卜勒-11', 'Kepler-90': '克卜勒-90', 'Kepler-37': '克卜勒-37', 'Kepler-69': '克卜勒-69', 'upsilon And': '仙女座 υ', 'HD 10180': 'HD 10180', 'HD 219134': 'HD 219134', 'L 98-59': 'L 98-59' };
const EX_METHOD = { Transit: ['凌日', 'Transit', '#58a6ff'], 'Radial Velocity': ['徑向速度', 'Radial velocity', '#f0883e'], Microlensing: ['微重力透鏡', 'Microlensing', '#3fb950'], Imaging: ['直接成像', 'Imaging', '#f778ba'], 'Transit Timing Variations': ['凌日時間變化', 'Transit timing', '#a371f7'], 'Eclipse Timing Variations': ['食時間變化', 'Eclipse timing', '#d29922'], 'Orbital Brightness Modulation': ['軌道亮度調變', 'Brightness modulation', '#79c0ff'], 'Pulsar Timing': ['脈衝星計時', 'Pulsar timing', '#ff7b72'], Astrometry: ['天體測量', 'Astrometry', '#56d364'] };
const exMeth = (m) => EX_METHOD[m] || [m || '?', m || '?', '#8b949e'];
const EX_KINDS = { rock: ['岩質行星', 'Rocky planet', 0], lava: ['熔岩行星', 'Lava world', 1], gas: ['氣態巨行星', 'Gas giant', 2], hotjup: ['熱木星', 'Hot Jupiter', 2], ice: ['冰巨星 / 迷你海王星', 'Ice giant / mini-Neptune', 3], ocean: ['溫帶(宜居帶)類地行星', 'Temperate terrestrial', 4], eyeball: ['潮汐鎖定眼球行星(推測)', 'Tidally locked eyeball (inferred)', 5], frozen: ['冰封岩質行星', 'Frozen rocky world', 6], none: ['半徑未知', 'Radius unknown', -1] };
const EX0 = /exo=([^&]*)/.exec(window.HASH0 || location.hash);   // 這支檔案較晚載入,用頁面一開始的網址(app 之後會改寫 hash)
/* 發現設施 ↔ 太陽系模式裡的任務(launch_tag) */
const EX_MIS = { '2009-011': { fac: ['Kepler', 'K2'], zh: '克卜勒 / K2', en: 'Kepler / K2' }, '2018-038': { fac: ['Transiting Exoplanet Survey Satellite (TESS)'], zh: 'TESS', en: 'TESS' }, '2003-038': { fac: ['Spitzer Space Telescope'], zh: '史匹哲', en: 'Spitzer' }, '2021-130': { fac: ['James Webb Space Telescope (JWST)'], zh: '韋伯', en: 'JWST' }, '2013-074': { fac: ['European Space Agency (ESA) Gaia Satellite'], zh: '蓋亞', en: 'Gaia' } };
const exMisOf = (fac) => { for (const t in EX_MIS) if (EX_MIS[t].fac.includes(fac)) return t; return null; };
const EX_I = ['pl', 'h', 'yr', 'm', 'np', 'ra', 'dec', 'd', 'v', 'per', 'a', 'e', 'r', 'mass', 'teq', 'ins', 'teff', 'srad', 'smass', 'lum', 'sp', 'fac', 'est'];

/* ---------- 資料 ---------- */
function exLoad() {
  if (EX.data) return Promise.resolve(EX.data);
  return EX.loading || (EX.loading = fetch('data/exo.json').then((r) => r.json()).then((j) => {
    EX.data = j; const hosts = new Map();
    for (const row of j.rows) {
      const p = {}; EX_I.forEach((k, i) => (p[k] = row[i]));
      let h = hosts.get(p.h); if (!h) { h = { name: p.h, pl: [], ra: p.ra, dec: p.dec, d: p.d, v: p.v, teff: p.teff, srad: p.srad, smass: p.smass, lum: p.lum, sp: p.sp, yr: p.yr, np: p.np }; hosts.set(p.h, h); }
      h.pl.push(p); if (p.yr && (!h.yr || p.yr < h.yr)) h.yr = p.yr;
      for (const k of ['d', 'teff', 'srad', 'smass', 'lum', 'sp', 'v']) if (h[k] == null && p[k] != null) h[k] = p[k];
    }
    for (const h of hosts.values()) { h.L = exLum(h); h.hz = h.L ? [0.95 * Math.sqrt(h.L), 1.67 * Math.sqrt(h.L)] : null; h.pl.sort((a, b) => (a.a || a.per || 9e9) - (b.a || b.per || 9e9)); for (const p of h.pl) { p.kind = exKind(p, h); p.inHz = !!(h.hz && p.a != null && p.a >= h.hz[0] && p.a <= h.hz[1]); } h.hab = h.pl.some((p) => p.inHz && p.r != null && p.r <= 1.8); h.earthSz = h.pl.some((p) => p.r != null && p.r >= 0.5 && p.r <= 1.6); h.nm = h.pl.length; }
    EX.hosts = [...hosts.values()]; EX.byHost = hosts; EX.maxYear = Math.max(...j.rows.map((r) => r[2] || 0)); EX.year = EX.maxYear;
    return j;
  }).catch((e) => { EX.loading = null; throw e; }));
}
function exLum(h) { if (h.lum != null) return Math.pow(10, h.lum); if (h.srad && h.teff) return h.srad * h.srad * Math.pow(h.teff / 5772, 4); return null; }
function exKind(p, h) {
  if (p.r == null) return 'none';
  const T = p.teq, mdw = h.teff && h.teff < 4200;
  if (p.r >= 4) return T != null && T > 1000 ? 'hotjup' : 'gas';
  if (T != null && T > 1500 && p.r < 2.5) return 'lava';
  if (p.r >= 1.8) return 'ice';
  const hz = h.hz && p.a != null && p.a >= h.hz[0] && p.a <= h.hz[1];
  if (hz) return mdw && p.per && p.per < 40 ? 'eyeball' : 'ocean';
  if (T != null && T < 190) return 'frozen';
  return 'rock';
}
const EX_ALIAS = { 'KOI-351': 'Kepler-90' };   // 資料庫用的名稱比較少人知道,畫面上換成常用的
const exName = (h) => (EX_ZH[h.name] && lang === 'zh' ? EX_ZH[h.name] : EX_ALIAS[h.name] || h.name);
const exFmt = (v, d = 2) => (v == null ? '—' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : +v.toFixed(d) + '');
const exLy = (pc) => pc * 3.26156;
const exStarRGB = (t) => { t = (t || 5500) / 100; let r, g, b; r = t <= 66 ? 255 : Math.max(0, Math.min(255, 329.7 * Math.pow(t - 60, -0.1332))); g = t <= 66 ? Math.max(0, Math.min(255, 99.47 * Math.log(t) - 161.1)) : Math.max(0, Math.min(255, 288.1 * Math.pow(t - 60, -0.0755))); b = t >= 66 ? 255 : t <= 19 ? 0 : Math.max(0, Math.min(255, 138.5 * Math.log(t - 10) - 305)); return [r / 255, g / 255, b / 255]; };

/* ---------- 開關與版面 ---------- */
function exHash(v) {
  const parts = location.hash.replace(/^#/, '').split('&').filter((p) => p && !/^(rockets|exo)=/.test(p)).map((p) => (/^lang=/.test(p) ? 'lang=' + lang : p));
  if (v != null) parts.push('exo=' + v);
  history.replaceState(history.state, '', location.pathname + location.search + (parts.length ? '#' + parts.join('&') : ''));
}
async function exoOpen(host) {
  if (EX.open && !host) return;
  if (typeof SOL !== 'undefined' && SOL.open && typeof solClose === 'function') solClose();
  try { await exLoad(); } catch (e) { if (typeof setStatus === 'function') setStatus(EXL('系外行星資料載入失敗', 'Failed to load exoplanet data'), 4000); return; }
  if (host && EX.byHost.has(host)) { EX.sel = host; EX.pl = exMain(EX.byHost.get(host)); EX.tab = 'pl'; EX.from = 'home'; }
  if (!EX.root) { EX.root = document.createElement('div'); EX.root.id = 'exPage'; EX.root.className = 'ex-page'; document.body.appendChild(EX.root); }
  EX.open = true; document.body.classList.add('ex-open'); exRender();
}
function exoClose() {
  if (!EX.open) return; EX.open = false; document.body.classList.remove('ex-open'); cancelAnimationFrame(EX.raf); EX.raf = 0; exDispose(); EX.root?.remove(); EX.root = null; EX.tab = 'home'; EX.sel = null; EX.pv = null; exHash(null);
  if (typeof writeHash === 'function') writeHash();
}
const exTag = () => (EX.tab === 'pl' && EX.sel) || '1';   // 網址只記行星介紹頁是哪個系統
function exRender() {
  const R = EX.root; if (!R) return; exHash(exTag());
  const adv = EX.tab === 'sky' || EX.tab === 'time', top = [['home', EXL('精選行星', 'Highlights'), EX.tab === 'home' || EX.tab === 'pl'], ['how', EXL('怎麼找到的', 'How we find them'), EX.tab === 'how'], ['sky', EXL('進階', 'Advanced'), adv]];
  const seg = (t, zh, en) => `<button data-tab="${t}" class="${EX.tab === t ? 'on' : ''}">${exEsc(EXL(zh, en))}</button>`;
  R.innerHTML = `<div class="ex-top"><h1>${ic('telescope')}<span>${exEsc(EXL('系外行星', 'Exoplanets'))}</span></h1>
    <div class="ex-tabs">${top.map((t) => `<button class="ex-tab ${t[2] ? 'on' : ''}" data-tab="${t[0]}">${exEsc(t[1])}</button>`).join('')}</div>
    ${adv ? `<span class="ex-seg">${seg('sky', '星空圖', 'Star map')}${seg('time', '發現年表', 'Timeline')}</span>` : ''}
    <button class="ex-x" aria-label="${exEsc(EXL('關閉', 'Close'))}">${exEsc(EXL('關閉', 'Close'))} ${ic('close')}</button></div>
  <div class="ex-main">${adv ? `<aside class="ex-side ${EX.sideOpen ? 'open' : ''}"><button class="ex-pill" id="exPill" aria-expanded="${EX.sideOpen}"></button><div class="ex-fl"><input id="exQ" type="search" class="ex-q" placeholder="${exEsc(EXL('搜尋恆星或行星…(TRAPPIST、比鄰星)', 'Search star or planet…'))}" value="${exEsc(EX.q)}">
      <select id="exF" aria-label="${exEsc(EXL('篩選', 'Filter'))}">${[['all', '全部恆星', 'All stars'], ['hab', '可能不冷不熱的小行星系統', 'Habitable-zone small planets'], ['earth', '有地球大小的行星', 'Earth-sized planets'], ['multi', '有 4 顆以上的行星', '4+ planets'], ['near', '離我們 30 光年內', 'Within 30 light-years']].map((o) => `<option value="${o[0]}" ${EX.flt === o[0] ? 'selected' : ''}>${exEsc(EXL(o[1], o[2]))}</option>`).join('')}</select>
      <select id="exS" aria-label="${exEsc(EXL('排序', 'Sort'))}">${[['dist', '由近到遠', 'Nearest first'], ['np', '行星數多到少', 'Most planets'], ['yr', '最新發現', 'Newest'], ['name', '名稱', 'Name']].map((o) => `<option value="${o[0]}" ${EX.sort === o[0] ? 'selected' : ''}>${exEsc(EXL(o[1], o[2]))}</option>`).join('')}</select></div>
    <div class="ex-list" id="exList"></div></aside>` : ''}
  <section class="ex-stage" id="exStage"></section></div>
  <div class="ex-foot">${exEsc(EXL('資料:NASA 系外行星資料庫,每週更新。行星的樣子是依大小和溫度畫的示意圖,不是照片。', 'Data: NASA Exoplanet Archive, updated weekly. Planet looks are illustrations based on size and temperature, not photos.'))}</div>`;
  R.querySelector('.ex-x').onclick = exoClose;
  R.querySelectorAll('.ex-top [data-tab]').forEach((b) => (b.onclick = () => exTab(b.dataset.tab)));
  R.onclick = (e) => { const u = e.target.closest && e.target.closest('.ex-u'); exTip(u); };
  if (adv) {
    R.querySelector('#exPill').onclick = () => exSide(!EX.sideOpen);
    const q = R.querySelector('#exQ'); q.oninput = () => { EX.q = q.value; EX.lim = 150; exList(); };
    R.querySelector('#exF').onchange = (e) => { EX.flt = e.target.value; EX.lim = 150; exList(); exStar(); };
    R.querySelector('#exS').onchange = (e) => { EX.sort = e.target.value; EX.lim = 150; exList(); };
    exList();
  }
  exStage();
}
function exTab(t) { if (EX.tab === 'home' && t !== 'home') EX.homeY = EX.root.querySelector('.ex-home')?.scrollTop || 0; EX.tab = t; if (t !== 'pl') { EX.sel = null; EX.pv = null; } EX.sideOpen = false; exRender(); }
function exBack() { exTab(EX.from || 'home'); }   // 行星介紹 → 回到剛才的地方
function exSide(on) { EX.sideOpen = on; const a = EX.root && EX.root.querySelector('.ex-side'); if (a) a.classList.toggle('open', on); const p = EX.root && EX.root.querySelector('#exPill'); if (p) p.setAttribute('aria-expanded', on); exPill(); }
function exPill() {
  const p = EX.root && EX.root.querySelector('#exPill'); if (!p) return; const h = EX.sel && EX.byHost.get(EX.sel);
  p.innerHTML = `<span>${ic('menu', 'tiny')} ${exEsc(EXL('系統清單', 'Systems'))} (${exFiltered().length.toLocaleString()})${h ? ' · ' + exEsc(EXL('目前:', 'now: ')) + '<b>' + exEsc(exName(h)) + '</b>' : ''}</span><i>${EX.sideOpen ? '▴' : '▾'}</i>`;
}
function exTip(u) {   // 單位說明小浮層
  let t = document.getElementById('exTip'); if (t) t.remove(); if (!u) return;
  t = document.createElement('div'); t.id = 'exTip'; t.className = 'ex-tip'; t.textContent = u.dataset.tip; EX.root.appendChild(t);
  const r = u.getBoundingClientRect(), hd = u.closest('.ex-hd'), topRef = hd ? hd.getBoundingClientRect().bottom + 4 : r.bottom + 6;
  t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, r.left)) + 'px';
  t.style.top = Math.min(innerHeight - t.offsetHeight - 8, topRef) + 'px';
  clearTimeout(exTip._t); exTip._t = setTimeout(() => t.remove(), 5000);
}
function exSelect(host, pl) {
  const h = EX.byHost.get(host); if (!h) return; if (EX.tab !== 'pl') EX.from = EX.tab;
  if (EX.tab === 'home') EX.homeY = EX.root.querySelector('.ex-home')?.scrollTop || 0;
  EX.tab = 'pl'; EX.sideOpen = false; EX.sel = host; EX.pl = pl || exMain(h); exRender();
}
const exQn = (v) => v.trim().toLowerCase().replace(/克卜勒[- ]?/, 'kepler-');   // 中文名也找得到
const exMatch = (h, q) => (h.name + ' ' + (EX_ALIAS[h.name] || '')).toLowerCase().includes(q) || (EX_ZH[h.name] || '').toLowerCase().includes(q) || h.pl.some((p) => p.pl.toLowerCase().includes(q));
function exFiltered() {
  const q = exQn(EX.q);
  let a = EX.hosts.filter((h) => {
    if (EX.flt === 'hab' && !h.hab) return false; if (EX.flt === 'earth' && !h.earthSz) return false; if (EX.flt === 'multi' && h.nm < 4) return false; if (EX.flt === 'near' && !(h.d != null && exLy(h.d) <= 30)) return false;
    if (EX.fac && !h.pl.some((p) => EX_MIS[EX.fac].fac.includes(p.fac))) return false;
    return !q || exMatch(h, q);
  });
  const S = { dist: (x, y) => (x.d ?? 9e9) - (y.d ?? 9e9), np: (x, y) => y.nm - x.nm, yr: (x, y) => (y.yr || 0) - (x.yr || 0), name: (x, y) => x.name.localeCompare(y.name) };
  return a.sort(S[EX.sort]);
}
function exList() {
  const el = EX.root && EX.root.querySelector('#exList'); if (!el) return;
  const a = exFiltered(), shown = a.slice(0, EX.lim);
  const chip = EX.fac ? `<div class="ex-facchip"><span>${exEsc(EXL('只看 ' + EX_MIS[EX.fac].zh + ' 發現的', 'Found by ' + EX_MIS[EX.fac].en + ' only'))} · ${a.length.toLocaleString()}</span><button id="exFacX" aria-label="${exEsc(EXL('清除', 'Clear'))}">${ic('close')}</button></div>` : '';
  el.innerHTML = chip + (a.length ? shown.map((h) => `<button class="ex-it ${EX.sel === h.name ? 'sel' : ''}" data-h="${exEsc(h.name)}"><b>${exEsc(exName(h))}</b><small>${h.nm} ${exEsc(EXL('顆行星', h.nm > 1 ? 'planets' : 'planet'))} · ${h.d != null ? exFmt(exLy(h.d), 1) + ' ' + exEsc(EXL('光年', 'ly')) : '—'}${h.hab ? ' · <i class="ex-hz">' + exEsc(EXL('可能不冷不熱', 'HZ')) + '</i>' : ''}</small></button>`).join('') : `<p class="ex-none">${exEsc(EXL('沒有符合的系統', 'No matching systems'))}</p>`)
    + (a.length > shown.length ? `<button class="ex-more" id="exMore">${exEsc(EXL(`再顯示 150 個(共 ${a.length.toLocaleString()})`, `Show 150 more (${a.length.toLocaleString()} total)`))}</button>` : '');
  el.querySelectorAll('.ex-it').forEach((b) => (b.onclick = () => exSelect(b.dataset.h)));
  const fx = el.querySelector('#exFacX'); if (fx) fx.onclick = () => { EX.fac = null; EX.lim = 150; exList(); exStar(); };
  const m = el.querySelector('#exMore'); if (m) m.onclick = () => { EX.lim += 150; exList(); };
  exPill();
}

/* ---------- 舞台:依分頁切換 ---------- */
function exStage() {
  const st = EX.root.querySelector('#exStage'); cancelAnimationFrame(EX.raf); EX.raf = 0; exDetach();
  EX.ro?.disconnect(); ({ home: exHome, pl: exPlanet, how: exHow, sky: exSky, time: exTimeline })[EX.tab](st);
}
function exDetach() { if (EX.three && EX.three.r.domElement.parentNode) EX.three.r.domElement.parentNode.removeChild(EX.three.r.domElement); }
function exDispose() {
  const T = EX.three; if (!T) return;
  for (const s of [T.sky, T.cmp, T.home]) if (s) s.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  T.r.dispose(); if (T.r.forceContextLoss) T.r.forceContextLoss(); EX.three = null;
}
async function exThree() {
  if (!window.THREE) window.THREE = await import('three');
  if (!EX.three) { const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); EX.three = { r, sky: null, cmp: null }; }
  return EX.three;
}
const exLoop = (fn) => { cancelAnimationFrame(EX.raf); const f = (t) => { if (!EX.open) return; fn(t / 1000); EX.raf = requestAnimationFrame(f); }; EX.raf = requestAnimationFrame(f); };

/* ----- 星空 ----- */
const exRingR = (ly, log) => { const pc = ly / 3.26156; return log ? Math.log10(1 + pc) * 60 : Math.min(pc, 1500) * 0.5; };
const exHostPos = (h, log) => { const ra = (h.ra || 0) * Math.PI / 180, de = (h.dec || 0) * Math.PI / 180, d = h.d || 1000, r = log ? Math.log10(1 + d) * 60 : Math.min(d, 1500) * 0.5; return [Math.cos(de) * Math.cos(ra) * r, Math.sin(de) * r, -Math.cos(de) * Math.sin(ra) * r]; };
async function exSky(st) {
  st.innerHTML = `<div class="ex-cv" id="exSkyBox"><div class="ex-lbls" id="exLbls"></div>
      <div class="ex-hint" id="exHint" ${EX.hint ? '' : 'hidden'}><span>${exEsc(EXL(`中間的黃點是<b>太陽(我們在這)</b>。周圍每個亮點是一顆「已確認有行星繞著它」的恆星,共 ${EX.hosts.length.toLocaleString()} 顆;顏色越藍越燙、越紅越冷。點亮點看細節。`, `The yellow dot is the <b>Sun (we are here)</b>. Each point is a star with confirmed planets (${EX.hosts.length.toLocaleString()} total); bluer = hotter, redder = cooler. Click a point.`).replace(/<\/?b>/g, ''))}</span><button id="exHintX" aria-label="${exEsc(EXL('關閉', 'Close'))}">${ic('close')}</button></div>
      <div class="ex-hud" id="exHud"></div><div class="ex-pv" id="exPv" hidden></div></div>
    <div class="ex-ctl"><span class="ex-seg" role="group"><button data-log="1" class="${EX.log ? 'on' : ''}">${exEsc(EXL('展開近處(好找)', 'Spread the near (easy)'))}</button><button data-log="0" class="${EX.log ? '' : 'on'}">${exEsc(EXL('真實太空距離', 'True distance'))}</button></span><button class="ex-chip" id="exHome">${ic('sun', 'tiny')} ${exEsc(EXL('回到太陽中心', 'Back to the Sun'))}</button><span id="exSkyN"></span></div>`;
  const T = await exThree(); if (!EX.open || !st.isConnected || EX.tab !== 'sky') return;   // 載入途中可能已經切走
  const box = st.querySelector('#exSkyBox'); box.insertBefore(T.r.domElement, box.firstChild);
  if (!T.sky) T.sky = exBuildSky();
  const S = T.sky; exStar(); const resize = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; T.r.setSize(w, h, false); T.r.domElement.style.width = w + 'px'; T.r.domElement.style.height = h + 'px'; S.cam.aspect = w / h; S.cam.updateProjectionMatrix(); S.w = w; S.h = h; };
  resize(); if (EX.ro) EX.ro.disconnect(); EX.ro = new ResizeObserver(resize); EX.ro.observe(box);
  st.querySelectorAll('[data-log]').forEach((b) => (b.onclick = () => { const v = b.dataset.log === '1'; if (v === EX.log) return; EX.log = v; st.querySelectorAll('[data-log]').forEach((x) => x.classList.toggle('on', x === b)); exSkyPos(true); exStar(); }));
  st.querySelector('#exHome').onclick = () => { EX.sel = null; EX.pv = null; exPv(); exList(); S.goal = S.rMax * 1.5; S.el = 0.45; };
  const hx = st.querySelector('#exHintX'); if (hx) hx.onclick = () => { EX.hint = false; st.querySelector('#exHint').hidden = true; };
  exPv(); exSkyInput(T.r.domElement, S);
  const lbls = st.querySelector('#exLbls'); S.lbl = null;
  exLoop(() => { exSkyCam(S); exSkyLabels(S, lbls); T.r.setClearColor(0x000000, 0); T.r.render(S.scene, S.cam); });
}
function exSkyPos(anim) {
  const S = EX.three.sky, hs = EX.hosts, pos = S.pts.geometry.attributes.position.array;
  S.from = anim ? { pos: Float32Array.from(pos), ring: S.rings.map((c) => c.scale.x) } : null; S.t0 = performance.now();
  S.to = new Float32Array(pos.length);
  hs.forEach((h, i) => { h._p1 = exHostPos(h, EX.log); S.to[i * 3] = h._p1[0]; S.to[i * 3 + 1] = h._p1[1]; S.to[i * 3 + 2] = h._p1[2]; });
  if (!anim) { hs.forEach((h, i) => { h._p = h._p1; pos[i * 3] = S.to[i * 3]; pos[i * 3 + 1] = S.to[i * 3 + 1]; pos[i * 3 + 2] = S.to[i * 3 + 2]; }); S.pts.geometry.attributes.position.needsUpdate = true; S.pts.geometry.computeBoundingSphere(); S.rings.forEach((c) => c.scale.setScalar(exRingR(c.userData.ly, EX.log))); }
  const mx = EX.log ? 60 * Math.log10(1 + 3000) : 700; S.rMax = mx; if (!S.init) { S.dist = mx * 1.5; S.init = true; } else if (anim) S.goal = mx * 1.5;
}
function exSkyTween(S) {   // 距離模式切換:星點與環平滑移動
  if (!S.from) return; const k = Math.min(1, (performance.now() - S.t0) / 700), e = k * k * (3 - 2 * k), pos = S.pts.geometry.attributes.position.array, n = EX.hosts.length;
  for (let i = 0; i < n * 3; i++) pos[i] = S.from.pos[i] + (S.to[i] - S.from.pos[i]) * e;
  EX.hosts.forEach((h, i) => { h._p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; });
  S.rings.forEach((c, i) => c.scale.setScalar(S.from.ring[i] + (exRingR(c.userData.ly, EX.log) - S.from.ring[i]) * e));
  S.pts.geometry.attributes.position.needsUpdate = true; if (k >= 1) { S.from = null; S.pts.geometry.computeBoundingSphere(); EX.hosts.forEach((h) => (h._p = h._p1)); }
}
function exSpriteTex(ring) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  if (ring) {
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.26, 'rgba(255,255,255,0)');
    gr.addColorStop(0.68, 'rgba(255,255,255,0)'); gr.addColorStop(0.82, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  }
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function exBuildSky() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, 0.1, 20000), n = EX.hosts.length;
  const geo = new THREE.BufferGeometry(), col = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  EX.hosts.forEach((h, i) => { const c = exStarRGB(h.teff); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; });
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const texDot = exSpriteTex(false), texRing = exSpriteTex(true);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 4.2, sizeAttenuation: false, vertexColors: true, map: texDot, transparent: true, alphaTest: 0.01, depthWrite: false, opacity: 0.92 })); scene.add(pts);
  const hl = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.PointsMaterial({ size: 22, sizeAttenuation: false, map: texRing, color: 0xffd866, transparent: true, alphaTest: 0.01, depthWrite: false, opacity: 0.0 })); scene.add(hl);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffdd55 })); scene.add(sun);
  const halo = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.PointsMaterial({ size: 34, sizeAttenuation: false, map: texDot, color: 0xffcc44, transparent: true, alphaTest: 0.01, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35 })); scene.add(halo);
  const grid = new THREE.Group(), rings = [], cp = []; for (let i = 0; i <= 96; i++) cp.push(new THREE.Vector3(Math.cos(i / 96 * Math.PI * 2), 0, Math.sin(i / 96 * Math.PI * 2)));
  for (const ly of [10, 100, 1000]) { const c = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(cp), new THREE.LineBasicMaterial({ color: 0x4d6086, transparent: true, opacity: 0.7 })); c.userData.ly = ly; grid.add(c); rings.push(c); } scene.add(grid);
  const S = { scene, cam, pts, hl, sun, grid, rings, az: 0.6, el: 0.45, dist: 200, w: 1, h: 1, init: false };
  EX.three.sky = S; exSkyPos(false); return S;
}
function exStar() {   // 篩選或距離模式變動時,重畫星點亮暗
  const S = EX.three && EX.three.sky; if (!S) return;
  const ok = new Set(exFiltered().map((h) => h.name)), col = S.pts.geometry.attributes.color.array;
  EX.hosts.forEach((h, i) => { const c = exStarRGB(h.teff), on = ok.has(h.name), k = on ? (EX.flt !== 'all' ? 1.6 : 1) : 0.18; col[i * 3] = Math.min(1, c[0] * k); col[i * 3 + 1] = Math.min(1, c[1] * k); col[i * 3 + 2] = Math.min(1, c[2] * k); if (EX.flt === 'hab' && on) { col[i * 3] = 0.3; col[i * 3 + 1] = 1; col[i * 3 + 2] = 0.5; } });
  S.pts.geometry.attributes.color.needsUpdate = true;
  const n = EX.root.querySelector('#exSkyN'); if (n) n.textContent = ok.size.toLocaleString() + EXL(' 個系統亮起 · 拖曳旋轉、滾輪縮放', ' systems lit · drag to rotate, scroll to zoom');
}
const exFocus = () => EX.byHost.get(EX.pv || EX.sel);
function exSkyCam(S) {
  exSkyTween(S);
  const sel = exFocus(), tgt = sel && sel._p ? sel._p : [0, 0, 0];
  S.tg = S.tg || [0, 0, 0]; for (let i = 0; i < 3; i++) S.tg[i] += (tgt[i] - S.tg[i]) * 0.08;
  if (S.zg != null) { if (S.zl !== S.dist || S.goal != null) S.zg = null; else { const lg = Math.log(S.zg / S.dist); if (Math.abs(lg) < 0.002) { S.dist = S.zg; S.zg = null; } else S.dist *= Math.exp(lg * 0.16); S.zl = S.dist; } }
  if (S.goal != null) { S.dist += (S.goal - S.dist) * 0.07; if (Math.abs(S.goal - S.dist) < S.goal * 0.01) S.goal = null; }
  const ce = Math.cos(S.el); S.cam.position.set(S.tg[0] + S.dist * ce * Math.cos(S.az), S.tg[1] + S.dist * Math.sin(S.el), S.tg[2] + S.dist * ce * Math.sin(S.az)); S.cam.lookAt(S.tg[0], S.tg[1], S.tg[2]);
  const hlHost = sel || (EX.hv && EX.byHost.get(EX.hv));
  if (hlHost && hlHost._p) { const a = S.hl.geometry.attributes.position.array; a[0] = hlHost._p[0]; a[1] = hlHost._p[1]; a[2] = hlHost._p[2]; S.hl.geometry.attributes.position.needsUpdate = true; S.hl.material.opacity = sel ? 0.95 : 0.7; } else S.hl.material.opacity = 0;
  S.pts.material.size = 3.8 + Math.min(2.6, 120 / S.dist * 1.4);
}
function exSkyLabels(S, box) {   // 太陽與光年環的文字標籤(HTML 疊在 3D 上,不裁切邊緣)
  if (!S.lbl) {
    const mk = (cls, txt) => { const s = document.createElement('span'); s.className = cls; s.textContent = txt; box.appendChild(s); return s; };
    S.lbl = { sun: mk('ex-lb ex-lb-sun', EXL('太陽(我們在這)', 'Sun (we are here)')), rings: S.rings.map((c) => mk('ex-lb ex-lb-ring', exFmt(c.userData.ly, 0) + ' ' + EXL('光年', 'ly'))) };
  }
  const w = S.w, h = S.h, v = new THREE.Vector3(), put = (el, x, y, z, dx, dy) => { v.set(x, y, z).project(S.cam); const ok = v.z < 1 && Math.abs(v.x) < 1.12 && Math.abs(v.y) < 1.12; el.style.display = ok ? '' : 'none'; if (ok) { const ew = el.offsetWidth || 64, eh = el.offsetHeight || 18; const px = Math.max(8, Math.min(w - ew - 8, (v.x * 0.5 + 0.5) * w + dx)), py = Math.max(8, Math.min(h - eh - 8, (-v.y * 0.5 + 0.5) * h + dy)); el.style.transform = `translate(${px}px,${py}px)`; } };
  put(S.lbl.sun, 0, 0, 0, 10, -22);
  S.rings.forEach((c, i) => { const r = c.scale.x, a = -0.6; put(S.lbl.rings[i], Math.cos(a) * r, 0, Math.sin(a) * r, 4, -4); });
}
function exPv() {   // 點星點後的迷你預覽卡
  const box = EX.root && EX.root.querySelector('#exPv'); if (!box) return; const h = EX.pv && EX.byHost.get(EX.pv);
  if (!h) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = `<div><b>${exEsc(exName(h))}</b><small>${h.d != null ? exFmt(exLy(h.d), 1) + ' ' + exEsc(EXL('光年', 'ly')) : '—'} · ${h.nm} ${exEsc(EXL('顆行星', h.nm > 1 ? 'planets' : 'planet'))}${h.hab ? ' · <i class="ex-hz">' + exEsc(EXL('可能有不冷不熱的行星', 'HZ small planet')) + '</i>' : ''}</small></div><button class="sol-cta" id="exGo">${exEsc(EXL('看它的行星 →', 'See its planets →'))}</button><button class="ex-pvx" aria-label="${exEsc(EXL('關閉', 'Close'))}">${ic('close')}</button>`;
  box.querySelector('#exGo').onclick = () => exSelect(h.name); box.querySelector('.ex-pvx').onclick = () => { EX.pv = null; exPv(); };
}
function exSkyInput(cv, S) {
  let drag = null, moved = 0; const hud = EX.root.querySelector('#exHud');
  cv.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY }; moved = 0; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => {
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; S.az += dx * 0.006; S.el = Math.max(-1.4, Math.min(1.4, S.el + dy * 0.006)); }
    else { const h = exPick(S, e, cv); EX.hv = h ? h.name : null; hud.textContent = h ? exName(h) + ' · ' + exFmt(exLy(h.d), 1) + ' ' + EXL('光年', 'ly') + ' · ' + h.nm + EXL(' 顆行星', ' planets') : ''; cv.style.cursor = h ? 'pointer' : 'grab'; }
  };
  cv.onpointerup = (e) => { drag = null; if (moved < 10) { const h = exPick(S, e, cv); if (h) { EX.pv = h.name; S.goal = Math.min(S.dist, Math.max(14, S.rMax * 0.12)); if (innerWidth <= 760) { const hn = EX.root.querySelector('#exHint'); if (hn) hn.hidden = true; EX.hint = false; } exPv(); } else if (EX.pv) { EX.pv = null; exPv(); } } };
  cv.onwheel = (e) => { e.preventDefault(); S.goal = null; if (S.zg == null || S.zl !== S.dist) S.zg = S.dist; S.zg = Math.max(3, Math.min(S.rMax * 4, S.zg * Math.exp(e.deltaY * 0.0012))); S.zl = S.dist; };
}
function exPick(S, e, cv) {
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let best = null, bd = (innerWidth <= 760 ? 26 : 20) ** 2;
  const ok = EX.flt === 'all' ? null : new Set(exFiltered().map((h) => h.name));
  for (const h of EX.hosts) { if (!h._p || (ok && !ok.has(h.name))) continue; v.set(h._p[0], h._p[1], h._p[2]).project(S.cam); if (v.z > 1) continue; const dx = (v.x * 0.5 + 0.5) * r.width - x, dy = (-v.y * 0.5 + 0.5) * r.height - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = h; } }
  return best;
}

/* ----- 精選行星(開頭) ----- */
/* pl 行星、hook 一句話、story 故事(內容都查過出處 src);數字盡量用資料庫現算,不寫死 */
const EX_PICK = [
  { pl: 'Proxima Cen b', zh: ['離我們最近的一顆', '它繞著比鄰星轉,那是離太陽最近的恆星。說是最近,以旅行者 1 號的速度也要飛七萬多年。它的位置可能不冷不熱,但還沒有人知道它有沒有空氣。'], en: ['The nearest one of all', 'It circles Proxima Centauri, the star closest to the Sun. Even so, at Voyager 1’s speed the trip would take more than 70,000 years. It may be neither too hot nor too cold, but nobody knows yet whether it has air.'], src: ['ESO', 'https://www.eso.org/public/news/eso1629/'] },
  { pl: 'TRAPPIST-1 e', all: true, zh: ['七顆岩石行星擠在一起', '這裡有七顆和地球差不多大的行星,全部擠在比水星軌道還小的範圍裡。e 是最受注意的一顆:位置剛好不冷不熱。韋伯望遠鏡正在找它的大氣,目前還沒有確定的答案。'], en: ['Seven rocky worlds, side by side', 'Seven planets about the size of Earth, all packed inside an area smaller than Mercury’s orbit. Planet e gets the most attention because it is neither too hot nor too cold. Webb is looking for its atmosphere; there is no firm answer yet.'], src: ['NASA', 'https://science.nasa.gov/missions/webb/nasa-webb-looks-at-earth-sized-habitable-zone-exoplanet-trappist-1-e'] },
  { pl: '51 Peg b', zh: ['第一顆繞著「像太陽的恆星」的行星', '1995 年,兩位天文學家發現它,證明像太陽這樣的恆星也有行星。他們在 2019 年因此得到諾貝爾物理獎。它像木星一樣巨大,卻只要四天多就繞完一圈。'], en: ['The first found around a Sun-like star', 'Its discovery in 1995 proved that stars like our Sun have planets too, and won two astronomers the 2019 Nobel Prize in Physics. It is a giant like Jupiter, yet circles its star in just over four days.'], src: ['Nobel Prize', 'https://www.nobelprize.org/prizes/physics/2019/press-release/'] },
  { pl: 'HD 189733 b', zh: ['藍得像地球,卻可能下玻璃雨', '它的藍色不是海,而是高空裡含有玻璃成分的雲霧。那裡的風速可能超過每小時 8,000 公里,玻璃雨會被吹成橫的。'], en: ['Blue like Earth, but it may rain glass', 'The blue is not an ocean. It comes from high clouds laced with the stuff glass is made of. Winds may top 8,000 km/h, so the glass rain would fly sideways.'], src: ['NASA', 'https://www.nasa.gov/image-article/rains-of-terror-exoplanet-hd-189733b/'] },
  { pl: '55 Cnc e', zh: ['一年不到一天,地面可能是岩漿', '它離恆星太近,不到 18 小時就過完一年,地面很可能是融化的。2024 年韋伯望遠鏡發現,它外面可能包著從岩漿冒出來的氣體。'], en: ['A year shorter than a day, over a sea of lava', 'It hugs its star so closely that a year lasts under 18 hours, and its surface is probably molten. In 2024 Webb found hints of gas around it that may have bubbled up from the lava.'], src: ['NASA/JPL', 'https://www.jpl.nasa.gov/news/nasas-webb-hints-at-possible-atmosphere-surrounding-rocky-exoplanet/'] },
  { pl: 'Kepler-16 b', zh: ['天空有兩個太陽', '它同時繞著兩顆恆星轉,傍晚會看到兩個夕陽,就像《星際大戰》裡的塔圖因。它是第一顆確認繞著兩顆恆星的行星,不過很冷,也沒有可以站的地面。'], en: ['Two suns in its sky', 'It orbits two stars at once, so every evening has a double sunset, like Tatooine in Star Wars. It was the first planet confirmed to circle two stars, though it is cold and has no ground to stand on.'], src: ['NASA/JPL', 'https://www.jpl.nasa.gov/news/nasas-kepler-discovery-confirms-first-planet-orbiting-two-stars/'] },
  { pl: 'KELT-9 b', zh: ['比很多恆星還燙的行星', '它被恆星照著的那一面約 4,300°C,比大多數恆星的表面還燙,連氫氣分子都可能被拆開。'], en: ['Hotter than many stars', 'The side facing its star reaches about 4,300°C, hotter than the surface of most stars. It is so hot that hydrogen molecules are probably torn apart.'], src: ['NASA/JPL', 'https://www.jpl.nasa.gov/news/astronomers-find-planet-hotter-than-most-stars/'] },
  { pl: 'K2-18 b', zh: ['科學家還在爭論它有沒有海', '有團隊說在它的空氣裡看到可能和生命有關的氣體,其他團隊重新分析後認為證據不夠。它到底有沒有海洋,現在還沒有定論。'], en: ['Scientists still argue about its ocean', 'One team reported a gas in its air that might be linked to life. Others re-analysed the data and found the evidence too weak. Whether it has an ocean is still an open question.'], src: ['arXiv 2603.19803', 'https://arxiv.org/abs/2603.19803'] },
];
const exPick1 = (p) => EX_PICK.find((k) => k.pl === p.pl);
const exMain = (h) => h.pl.find(exPick1) || h.pl[0];
const exFind1 = (n) => { for (const h of EX.hosts) for (const p of h.pl) if (p.pl === n) return [p, h]; return null; };
const exSeed = (p) => (p.pl.length % 7) + 1.3;
const exLetter = (p, h) => p.pl.replace(h.name, '').replace(EX_ALIAS[h.name] || h.name, '').trim() || p.pl;
const exPName = (p, h) => (exLetter(p, h) !== p.pl ? exName(h).replace(/\(.*\)/, '') + ' ' + exLetter(p, h) : p.pl);
const exX = (r) => (r >= 9.95 ? Math.round(r) + '' : +r.toFixed(1) + '');   // 「幾倍」
const exNum = (n) => Math.round(n).toLocaleString('en-US');
const exYear = (d) => (d < 2 ? [exNum(d * 24), EXL('小時', 'hours')] : d < 730 ? [d < 10 ? +d.toFixed(1) + '' : exNum(d), EXL('天', 'days')] : [d < 3650 ? +(d / 365.25).toFixed(1) + '' : exNum(d / 365.25), EXL('年', 'years')]);
const exLyT = (h) => { const ly = exLy(h.d); return ly < 10 ? ly.toFixed(1) : exNum(ly); };
const exC = (p) => exNum(p.teq - 273) .replace('-', '−') + '°C';
const EX_SAY = { rock: ['可能是岩石行星', 'Probably a rocky planet'], lava: ['地面可能是岩漿的行星', 'A world that may be covered in lava'], gas: ['像木星一樣的巨大氣體行星', 'A giant ball of gas, like Jupiter'], hotjup: ['被烤得很燙的巨大氣體行星', 'A giant ball of gas, roasted by its star'], ice: ['比地球大、比海王星小的行星', 'Bigger than Earth, smaller than Neptune'], ocean: ['可能不冷不熱的小行星', 'A small planet that may be neither too hot nor too cold'], eyeball: ['可能不冷不熱的岩石行星', 'A rocky planet that may be neither too hot nor too cold'], frozen: ['冰冷的岩石行星', 'A frozen rocky planet'], none: ['還不知道有多大的行星', 'A planet of unknown size'] };
EX_SAY.ocean = EX_SAY.eyeball;
const exFarHot = (p) => p.m === 'Imaging' && p.teq > 500 && (p.a == null || p.a > 3);   // 直接拍到的年輕行星:熱是形成時留下的,不是恆星照的
const exSay = (p) => (exFarHot(p) ? EXL('又燙又年輕的巨大氣體行星', 'A young giant ball of gas, still hot') : EXL(EX_SAY[p.kind][0], EX_SAY[p.kind][1]));

function exHome(st) {
  const list = EX_PICK.map((k) => [k, exFind1(k.pl)]).filter((x) => x[1]);
  st.innerHTML = `<div class="ex-home"><div class="ex-in">
    <h2>${exEsc(EXL('系外行星,就是繞著別的太陽轉的行星', 'An exoplanet is a planet that circles another sun'))}</h2>
    <p>${exEsc(EXL(`夜空裡的星星幾乎都是別的太陽,很多旁邊也有自己的行星。到現在已經確認 ${EX.data.rows.length.toLocaleString()} 顆,先從這 ${list.length} 顆看起。`, `Almost every star in the night sky is another sun, and many have planets of their own. ${EX.data.rows.length.toLocaleString()} are confirmed so far. Start with these ${list.length}.`))}</p>
    <div class="ex-cards">${list.map(([k, [p, h]], i) => `<button class="ex-card" data-i="${i}"><canvas aria-hidden="true"></canvas><b>${exEsc(EXL(k.zh[0], k.en[0]))}</b><small>${exEsc(exPName(p, h))} · ${exLyT(h)} ${exEsc(EXL('光年', 'light-years'))}</small></button>`).join('')}</div>
    <div class="ex-find"><label for="exHQ">${exEsc(EXL('想找別的行星?', 'Looking for another one?'))}</label><input id="exHQ" type="search" autocomplete="off" placeholder="${exEsc(EXL('輸入名稱,例如 克卜勒-452', 'Type a name, e.g. Kepler-452'))}"><div id="exHR"></div></div>
  </div></div>`;
  const el = st.querySelector('.ex-home'), q = st.querySelector('#exHQ'), out = st.querySelector('#exHR'); el.scrollTop = EX.homeY;
  st.querySelectorAll('.ex-card').forEach((b) => (b.onclick = () => { const [p, h] = list[+b.dataset.i][1]; exSelect(h.name, p); }));
  q.oninput = () => {
    const v = exQn(q.value), rank = (h) => (h.name.toLowerCase() === v || EX_ALIAS[h.name]?.toLowerCase() === v || h.pl.some((p) => p.pl.toLowerCase() === v) ? 0 : h.name.toLowerCase().startsWith(v) ? 1 : 2); if (!v) { out.innerHTML = ''; return; }
    const a = EX.hosts.filter((h) => exMatch(h, v)).sort((x, y) => rank(x) - rank(y) || (x.d ?? 9e9) - (y.d ?? 9e9)).slice(0, 6);
    out.innerHTML = a.length ? a.map((h) => `<button class="ex-it" data-h="${exEsc(h.name)}"><b>${exEsc(exName(h))}</b><small>${h.nm} ${exEsc(EXL('顆行星', h.nm > 1 ? 'planets' : 'planet'))}${h.d != null ? ' · ' + exLyT(h) + ' ' + exEsc(EXL('光年', 'light-years')) : ''}</small></button>`).join('') : `<p class="ex-none">${exEsc(EXL('找不到這個名字', 'No match'))}</p>`;
    out.querySelectorAll('.ex-it').forEach((b) => (b.onclick = () => exSelect(b.dataset.h)));
    out.scrollIntoView({ block: 'nearest' });
  };
  exThree().then((T) => { if (EX.tab === 'home' && st.isConnected) exCards(T, st, list); });
}
/* 卡片上的行星:共用同一個 3D 畫布,一次畫一張再貼過去(每格只更新一張,不吃效能) */
function exCards(T, st, list) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -900, 900), geo = new THREE.SphereGeometry(1, 48, 32), cvs = [...st.querySelectorAll('.ex-card canvas')];
  const balls = list.map(([k, [p, h]]) => (k.all ? h.pl : [p]).map((o) => { const m = new THREE.Mesh(geo, exMat(EX_KINDS[o.kind][2], o.teq, exSeed(o))); m.visible = false; m.userData.r = o.r; m.userData.on = o === p; scene.add(m); return m; }));
  T.home?.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); T.home = { scene }; let w = 0, h = 0, i = 0;
  const size = () => { w = cvs[0].clientWidth; h = cvs[0].clientHeight; if (!w || !h) return; T.r.setSize(w, h, false); cam.left = -w / 2; cam.right = w / 2; cam.top = h / 2; cam.bottom = -h / 2; cam.updateProjectionMatrix(); cvs.forEach((c) => { c.width = T.r.domElement.width; c.height = T.r.domElement.height; }); };
  const one = (n, t) => {
    if (!w) return; const c = cvs[n], x = c.getContext('2d'), W = c.width, H = c.height, host = list[n][1][1], rgb = exStarRGB(host.teff).map((v) => Math.round(v * 255)).join(','), B = balls[n];
    x.clearRect(0, 0, W, H); const suns = list[n][1][0].est & 8 ? [[0.13, 0.26, 0.11], [0.25, 0.17, 0.055]] : [[0, 0.1, 0.16]];
    for (const [sx, sy, sr] of suns) { const g = x.createRadialGradient(W * sx, H * sy, 0, W * sx, H * sy, W * (0.25 + sr * 1.8)); g.addColorStop(0, `rgba(${rgb},.75)`); g.addColorStop(0.25, `rgba(${rgb},.22)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, W, H); x.beginPath(); x.arc(W * sx, H * sy, H * sr, 0, 7); x.fillStyle = `rgb(${rgb})`; x.fill(); }
    const many = B.length > 1, max = Math.max(...B.map((b) => b.userData.r)), k = many ? w * 0.052 / max : h * 0.36; let px = -w * 0.33;
    B.forEach((b) => { const r = many ? b.userData.r * k : k; b.visible = true; b.scale.setScalar(r); b.position.set(many ? px : w * 0.1, many ? -h * 0.06 : -h * 0.04, 0); px += w * 0.122; b.material.uniforms.uTime.value = t; });
    T.r.setClearColor(0x000000, 0); T.r.render(scene, cam); x.drawImage(T.r.domElement, 0, 0); B.forEach((b) => (b.visible = false));
  };
  const all = () => { size(); cvs.forEach((c, n) => one(n, performance.now() / 1000)); };
  all(); EX.ro?.disconnect(); EX.ro = new ResizeObserver(all); EX.ro.observe(cvs[0]);
  if (!UX.reduced) exLoop((t) => { one(i, t); i = (i + 1) % cvs.length; });
}

/* ----- 行星介紹(白話) ----- */
function exRows(p, h) {   // [小標, 說明]:全部用一句話講完;推算的要說是推算
  const L = [], add = (zh, en, a, b) => L.push([EXL(zh, en), EXL(a, b)]), r = p.r, c = p.teq == null ? null : p.teq - 273, d = p.per;
  if (r != null) {
    const est = p.est & 1 ? ['(沒有直接量到,是用重量推算的)', ' (not measured; estimated from its mass)'] : ['', ''], v = r ** 3, vt = v >= 10 ? exNum(v >= 100 ? Math.round(v / 10) * 10 : v) : v.toFixed(1);
    if (r >= 0.9 && r <= 1.1) add('大小', 'Size', '幾乎和地球一樣大' + est[0] + '。', 'Almost the same size as Earth' + est[1] + '.');
    else if (r < 1) add('大小', 'Size', `比地球小,寬度只有地球的 ${Math.round(r * 100)}%${est[0]}。`, `Smaller than Earth: ${Math.round(r * 100)}% as wide${est[1]}.`);
    else add('大小', 'Size', `要 ${exX(r)} 顆地球排成一排才跟它一樣寬,肚子裡裝得下約 ${vt} 顆地球${est[0]}。`, `${exX(r)} Earths in a row would match its width, and about ${vt} would fit inside${est[1]}.`);
  } else add('大小', 'Size', '還不知道,目前的觀測量不到。', 'Unknown; current observations cannot measure it.');
  if (d != null) { const [n, u] = exYear(d), k = 365.25 / d; if (k >= 1.5) add('一年', 'Year', `${n} ${u}就繞完一圈。地球過一年,它已經過了 ${k < 10 ? k.toFixed(1) : exNum(k)} 年。`, `One lap takes ${n} ${u}. In one Earth year it has had ${k < 10 ? k.toFixed(1) : exNum(k)} of its own.`); else if (k > 0.67) add('一年', 'Year', `${n} ${u}繞一圈,和地球的一年差不多。`, `One lap takes ${n} ${u}, about the same as an Earth year.`); else add('一年', 'Year', `${n} ${u}才繞完一圈。`, `One lap takes ${n} ${u}.`); }
  if (c != null) {
    const w = c > 2862 ? ['連鐵都會變成氣體', 'hot enough to boil iron'] : c > 1538 ? ['鐵會融化', 'hot enough to melt iron'] : c > 1200 ? ['比岩漿還燙', 'hotter than lava'] : c > 465 ? ['比金星的表面還燙', 'hotter than the surface of Venus'] : c > 100 ? ['水會直接燒乾', 'water would boil away'] : c > 45 ? ['比地球熱得多', 'far hotter than Earth'] : c > -35 ? ['和地球差不多', 'much like Earth'] : c > -60 ? ['比地球冷一些', 'somewhat colder than Earth'] : c > -90 ? ['像南極的冬天', 'like an Antarctic winter'] : ['比南極最冷的時候還冷', 'colder than the coldest day in Antarctica'];
    if (exFarHot(p)) add('溫度', 'Temperature', `約 ${exC(p)},${w[0]}。它離恆星很遠還這麼燙,是因為剛形成不久,熱還沒散掉。`, `About ${exC(p)}, ${w[1]}. It is far from its star; the heat is left over from its recent birth.`);
    else add('溫度', 'Temperature', `約 ${exC(p)},${w[0]}。這是推算的,沒算空氣的保暖效果;用同樣算法,地球是 −18°C。`, `About ${exC(p)}, ${w[1]}. This is an estimate that ignores any warming by air; by the same maths, Earth would be −18°C.`);
  }
  if (p.a != null) { const k = p.a < 1 ? 1 / p.a : p.a, t = k < 1.15 ? null : k < 10 ? +k.toFixed(1) + '' : exNum(k); add('位置', 'Place', t == null ? '離自己的恆星,和地球離太陽差不多遠。' : p.a < 1 ? `離自己的恆星很近,距離只有地球到太陽的 ${t} 分之 1。` : `離自己的恆星,是地球到太陽的 ${t} 倍遠。`, t == null ? 'About as far from its star as Earth is from the Sun.' : p.a < 1 ? `${t} times closer to its star than Earth is to the Sun.` : `${t} times farther from its star than Earth is from the Sun.`); if (p.a < 1 && p.a > 0.5 && t) L[L.length - 1][1] = EXL('比地球離太陽近一點。', 'A bit closer to its star than Earth is to the Sun.'); }
  if (h.d != null) { const ly = exLy(h.d), y = Math.round(new Date().getFullYear() - ly), ys = y > 0 ? EXL(`西元 ${y} 年`, `the year ${y}`) : EXL(`西元前 ${exNum(1 - y)} 年`, `${exNum(1 - y)} BC`); add('距離', 'Distance', `光要走 ${exLyT(h)} 年。現在看到的光,大約是${ys}出發的。`, `Light takes ${exLyT(h)} years to reach us. What we see now left around ${ys}.`); }
  const mz = { Transit: ['行星從恆星前面經過,星光變暗了一點', 'it passed in front of its star and dimmed the light'], 'Radial Velocity': ['恆星被行星拉得微微晃動', 'its pull makes the star wobble'], Microlensing: ['恆星和行星像放大鏡,讓後面的星星短暫變亮', 'star and planet acted like a lens and briefly brightened a star behind them'], Imaging: ['直接拍到它的影像', 'it was photographed directly'] }[p.m] || ['觀察恆星的細微變化', 'tiny changes in its star gave it away'];
  if (p.yr) add('怎麼找到', 'How', `${p.yr} 年發現:${mz[0]}。`, `Found in ${p.yr}: ${mz[1]}.`);
  return L;
}
function exPlanet(st) {
  const h = EX.byHost.get(EX.sel); if (!h) { EX.tab = 'home'; exRender(); return; }
  if (!EX.pl || !h.pl.includes(EX.pl)) EX.pl = exMain(h);
  const rgb = exStarRGB(h.teff).map((v) => Math.round(v * 255)).join(',');
  st.innerHTML = `<div class="ex-pg" style="--st:${rgb}"><div class="ex-ph" id="exPh"></div>
    <div class="ex-cmpbox" id="exCmp"><h3>${exEsc(EXL('跟地球比大小', 'Size next to Earth'))}</h3><div class="ex-cmplab" id="exCmpLab"></div><button class="ex-chip ex-cmptog" id="exJup"></button></div>
    <div class="ex-info" id="exInfo"></div>
    <div class="ex-orbbox"><h3>${exEsc(EXL('它怎麼繞自己的恆星', 'How it circles its star'))}</h3><canvas id="exOrb"></canvas><div class="ex-orbctl"><button id="exOpp" aria-label="${exEsc(EXL('暫停 / 播放', 'Pause / play'))}">${ic(EX.orbPlay ? 'pause' : 'play')}</button><button id="exOsp" aria-label="${exEsc(EXL('速度', 'Speed'))}">${EX.orbSpd}×</button><button id="exOzo" aria-label="${exEsc(EXL('縮小', 'Zoom out'))}">−</button><button id="exOzi" aria-label="${exEsc(EXL('放大', 'Zoom in'))}">+</button></div><div class="ex-cap" id="exOrbCap"></div></div></div>`;
  const cv = st.querySelector('#exOrb'), box = st.querySelector('.ex-orbbox'), draw = () => exOrbit(cv, box, h);
  const pick = (p, first) => { EX.pl = p; EX.cmpJup = false; exInfo(h, pick); EX.orbZg = exZoomFor(h, p); if (first) { EX.orbZoom = EX.orbZg; EX.orbZg = null; } if (!first) exCmpBuild(h); };
  pick(EX.pl, true); h.pl.forEach((p, i) => (p.exPh = i * 2.1 + 0.6)); EX.orbLast = 0;
  st.querySelector('#exOpp').onclick = (e) => { EX.orbPlay = !EX.orbPlay; icPlay(e.currentTarget, !EX.orbPlay); };
  st.querySelector('#exOsp').onclick = (e) => { EX.orbSpd = EX.orbSpd === 1 ? 3 : EX.orbSpd === 3 ? 0.5 : 1; e.target.textContent = EX.orbSpd + '×'; };
  const zoom = (k) => { EX.orbZg = Math.max(0.3, Math.min(2000, (EX.orbZg == null ? EX.orbZoom : EX.orbZg) * k)); };
  st.querySelector('#exOzi').onclick = () => zoom(1.5); st.querySelector('#exOzo').onclick = () => zoom(1 / 1.5);
  cv.onwheel = (e) => { if (innerWidth <= 760) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015)); };
  cv.onclick = (e) => { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let b = null, bd = 26 ** 2; for (const p of h.pl) if (p._sx != null) { const d = (p._sx - mx) ** 2 + (p._sy - my) ** 2; if (d < bd) { bd = d; b = p; } } if (b) pick(b); };
  exThree().then((T) => { if (EX.tab !== 'pl' || !st.isConnected) return; const c = st.querySelector('#exCmp'); c.insertBefore(T.r.domElement, c.firstChild); exCmpInput(c); exCmpBuild(h); const resize = () => { const w = c.clientWidth, hh = c.clientHeight; if (!w || !hh || !T.cmp) return; T.r.setSize(w, hh, false); T.r.domElement.style.width = w + 'px'; T.r.domElement.style.height = hh + 'px'; T.cmp.w = w; T.cmp.h = hh; exCmpLayout(); }; resize(); EX.ro?.disconnect(); EX.ro = new ResizeObserver(resize); EX.ro.observe(c); });
  exLoop((t) => { draw(); const T = EX.three; if (T && T.cmp && T.r.domElement.isConnected) { for (const m of T.cmp.mats) m.uniforms.uTime.value = UX.reduced ? 0 : t; T.r.setClearColor(0x000000, 0); T.r.render(T.cmp.scene, T.cmp.cam); } });
}
function exInfo(h, pick) {   // 右邊的文字:名稱、一句話、大數字、三個數字、逐項說明、其他行星、專業數據
  const p = EX.pl, k = exPick1(p), R = EX.root, three = [], yr = p.per != null ? exYear(p.per) : null, nm = exPName(p, h);
  if (yr) three.push([yr.join(' '), EXL('繞一圈(它的一年)', 'one lap (its year)')]); if (p.teq != null) three.push([exC(p), exFarHot(p) ? EXL('溫度', 'temperature') : EXL('溫度(推算)', 'temperature (est.)')]); if (h.d != null) three.push([exLyT(h) + EXL(' 光年', ' ly'), EXL('離我們多遠', 'from us')]);
  const lead = p.r != null ? [exX(p.r), EXL('倍', '×'), EXL('跟地球比有多寬', 'as wide as Earth') + (p.est & 1 ? EXL('(推算)', ' (est.)') : '')] : ['?', '', EXL('還不知道有多大', 'size still unknown')];
  R.querySelector('#exPh').innerHTML = `<button class="ex-back" id="exBk">${ic('chevleft')}${exEsc(EXL('返回', 'Back'))}</button><h2>${exEsc(k ? EXL(k.zh[0], k.en[0]) : nm)}</h2><p>${exEsc(k ? nm + (nm !== p.pl ? ` · ${p.pl}` : '') : exSay(p) + (nm !== p.pl ? ` · ${p.pl}` : ''))}</p>`;
  const i = EX_PICK.indexOf(k); let nx = null; if (k) for (let j = 1; j < EX_PICK.length && !nx; j++) { const c = EX_PICK[(i + j) % EX_PICK.length], f = exFind1(c.pl); if (f) nx = [c, f]; }
  const v = (x, u, d) => (x != null ? exFmt(x, d) + ' ' + (u ? exUn(u) : '') : '—'), mis = exMisOf(p.fac), row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`, T = (zh, en) => exEsc(EXL(zh, en));
  R.querySelector('#exInfo').innerHTML = `${k ? `<p class="ex-story">${exEsc(EXL(k.zh[1], k.en[1]))} <a href="${k.src[1]}" target="_blank" rel="noopener">${T('出處:', 'Source: ')}${exEsc(k.src[0])}</a></p>` : ''}
    <div class="ic-lead"><b>${lead[0]}</b>${lead[1] ? `<em>${lead[1]}</em>` : ''}<small>${exEsc(lead[2])}</small></div>${infoThree(three)}
    <dl class="ex-say">${exRows(p, h).map(([a, b]) => `<dt>${exEsc(a)}</dt><dd>${exEsc(b)}</dd>`).join('')}</dl>
    ${h.pl.length > 1 ? `<div class="ex-sib"><h3>${T(`同一個恆星旁有 ${h.pl.length} 顆行星`, `${h.pl.length} planets around this star`)}</h3><div>${h.pl.map((o, j) => `<button class="ex-chip ${o === p ? 'on' : ''}" data-i="${j}" aria-pressed="${o === p}">${exEsc(exLetter(o, h))}</button>`).join('')}</div><small>${T('字母大致照發現的順序,從 b 開始。', 'Letters roughly follow the order of discovery, starting at b.')}</small></div>` : ''}
    <div id="exMore2"></div>
    ${nx ? `<button class="ex-next">${T('下一顆:' + nx[0].zh[0], 'Next: ' + nx[0].en[0])}</button>` : ''}`;
  const dl = document.createElement('dl'); dl.className = 'ex-dl';
  dl.innerHTML = row(T('半徑', 'Radius'), v(p.r, 'R⊕') + (p.est & 1 ? T('(推算)', ' (est.)') : '')) + row(T('質量', 'Mass'), (p.est & 4 ? '≥ ' : '') + v(p.mass, 'M⊕') + (p.est & 2 ? T('(推算)', ' (est.)') : '')) + row(T('公轉週期', 'Period'), p.per != null ? exFmt(p.per, 3) + ' ' + T('天', 'd') : '—') + row(T('軌道半長軸', 'Semi-major axis'), v(p.a, 'AU', 4)) + row(T('離心率', 'Eccentricity'), exFmt(p.e, 3)) + row(exUn('Teq', EXL('平衡溫度', 'Equilibrium temp.')), p.teq != null ? p.teq + ' K' : '—') + row(T('受光量(地球 = 1)', 'Insolation (Earth = 1)'), exFmt(p.ins)) + row(T('宜居帶內(估算)', 'In habitable zone (est.)'), p.inHz ? T('是', 'Yes') : T('否', 'No')) + row(T('發現', 'Discovery'), `${p.yr || '—'} · ${T(exMeth(p.m)[0], exMeth(p.m)[1])}`) + row(T('發現設施', 'Facility'), exEsc(p.fac || '—') + (mis ? `<br><span class="ex-mis" role="link" tabindex="0" data-mis="${mis}">${T('看 ' + EX_MIS[mis].zh + ' 任務', 'View ' + EX_MIS[mis].en + ' mission')}</span>` : ''))
    + row(T('恆星', 'Star'), exEsc(h.name + (h.sp ? ' · ' + h.sp : ''))) + row(T('恆星溫度', 'Star temp.'), h.teff ? Math.round(h.teff) + ' K' : '—') + row(T('恆星半徑', 'Star radius'), v(h.srad, 'R☉')) + row(T('恆星光度', 'Star luminosity'), v(h.L, 'L☉', 3)) + row(T('距離', 'Distance'), h.d != null ? exFmt(exLy(h.d), 1) + ' ' + exUn('ly', EXL('光年', 'ly')) : '—');
  const a = document.createElement('p'); a.innerHTML = `<a class="ex-mis" href="https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(p.pl)}" target="_blank" rel="noopener">${T('在 NASA 資料庫看這顆', 'Open in the NASA archive')}</a>`;
  foldMake(R.querySelector('#exMore2'), EXL('專業數據', 'Technical data'), [dl, a], false);
  R.querySelector('#exBk').onclick = exBack; R.querySelectorAll('.ex-sib [data-i]').forEach((b) => (b.onclick = () => pick(h.pl[+b.dataset.i])));
  const n = R.querySelector('.ex-next'); if (n) n.onclick = () => exSelect(nx[1][1].name, nx[1][0]); R.querySelector('#exInfo').scrollTop = 0;
}
const EX_REF = [['水星', 'Mercury', 0.387], ['金星', 'Venus', 0.723], ['地球', 'Earth', 1], ['火星', 'Mars', 1.524], ['木星', 'Jupiter', 5.203], ['土星', 'Saturn', 9.537], ['天王星', 'Uranus', 19.19], ['海王星', 'Neptune', 30.07]];
const EX_DOT = { rock: '#c8a07c', lava: '#ff8a4a', gas: '#e0b98a', hotjup: '#7f9ce0', ice: '#8fc4ec', ocean: '#6db1ff', eyeball: '#6db1ff', frozen: '#e4eef8', none: '#aab4c6' };
const exA = (p, h) => (p.a != null ? p.a : p.per != null && h.smass ? Math.cbrt(h.smass * (p.per / 365.25) ** 2) : null);
const exAmax = (h) => Math.max(0.001, ...h.pl.map((p) => (exA(p, h) || 0) * (1 + (p.e || 0))));
const exZoomFor = (h, p) => { const a = exA(p, h); return a ? Math.max(1, 0.5 * exAmax(h) / a) : 1; };   // 內側的行星:放大到看得清楚
function exOrbit(cv, box, h) {   // 斜看的軌道圖:行星、恆星、不冷不熱的範圍(綠)、一條太陽系行星軌道當比例尺(虛線)
  const w = box.clientWidth, hh = box.clientHeight; if (!w || !hh) return; const dpr = Math.min(devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); cv.style.width = w + 'px'; cv.style.height = hh + 'px'; }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, hh);
  if (EX.orbZg != null) { const lg = Math.log(EX.orbZg / EX.orbZoom); if (Math.abs(lg) < 0.002) { EX.orbZoom = EX.orbZg; EX.orbZg = null; } else EX.orbZoom *= Math.exp(lg * 0.12); }
  const top = 40, bot = 46, cx = w / 2, cy = top + (hh - top - bot) / 2, k = Math.max(0.34, Math.min(0.8, (hh - top - bot) / (w * 0.9))), R = Math.min(w * 0.45, (hh - top - bot) / 2 / k), sc = R / (exAmax(h) * 1.03) * EX.orbZoom, far = Math.max(w, hh) * 1.5;
  const ell = (a, e = 0) => x.ellipse(cx - a * e, cy, a, a * Math.sqrt(1 - e * e) * k, 0, 0, 7), rgb = exStarRGB(h.teff).map((v) => Math.round(v * 255)).join(',');
  const pls = h.pl.filter((p) => exA(p, h)), hz = h.hz && h.hz[0] * sc < w * 0.6 && h.hz[1] * sc > 12;
  if (hz) { x.beginPath(); ell(h.hz[1] * sc); x.moveTo(cx + h.hz[0] * sc, cy); ell(h.hz[0] * sc); x.fillStyle = 'rgba(61,220,132,.17)'; x.fill('evenodd'); }
  const ref = EX_REF.filter((r) => r[2] * sc < R * 1.02 && r[2] * sc > R * 0.2).pop();
  if (ref) { x.setLineDash([4, 5]); x.strokeStyle = 'rgba(230,236,248,.42)'; x.lineWidth = 1; x.beginPath(); ell(ref[2] * sc); x.stroke(); x.setLineDash([]); }
  const nw = performance.now() / 1000, dt = EX.orbLast && EX.orbPlay && !UX.reduced ? Math.min(0.1, nw - EX.orbLast) * EX.orbSpd : 0; EX.orbLast = nw; EX.orbPh += dt;
  const fast = Math.min(...pls.filter((p) => exA(p, h) * sc > 14).map((p) => p.per || 365), 1e9), pos = [];
  for (const p of pls) {
    const a = exA(p, h) * sc, e = Math.min(p.e || 0, 0.9), sel = p === EX.pl; p._sx = null; p.exPh = (p.exPh || 0) + dt * 2 * Math.PI / 8 * fast / (p.per || 365); if (a < 6 || a > far) continue;
    x.beginPath(); ell(a, e); x.strokeStyle = sel ? 'rgba(88,166,255,.95)' : 'rgba(200,210,230,.3)'; x.lineWidth = sel ? 2 : 1; x.stroke();
    p._sx = cx - a * e + a * Math.cos(p.exPh); p._sy = cy + a * Math.sqrt(1 - e * e) * k * Math.sin(p.exPh); pos.push(p);
  }
  const sr = Math.max(5, Math.min(13, 9 * Math.sqrt(h.srad || 1))), sun = (sx, sy, r) => { const g = x.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 4.5); g.addColorStop(0, `rgba(${rgb},.6)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.beginPath(); x.arc(sx, sy, r * 4.5, 0, 7); x.fill(); x.fillStyle = `rgb(${rgb})`; x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill(); };
  const planet = (p) => {
    const sel = p === EX.pl, r = Math.max(4, Math.min(9, 3.5 + 1.6 * Math.log2(1 + (p.r || 1)))) + (sel ? 1.5 : 0), dx = cx - p._sx, dy = cy - p._sy, d = Math.hypot(dx, dy) || 1, g = x.createRadialGradient(p._sx + dx / d * r * 0.6, p._sy + dy / d * r * 0.6, 0, p._sx, p._sy, r * 1.5);
    g.addColorStop(0, EX_DOT[p.kind]); g.addColorStop(1, '#0e1320'); x.fillStyle = g; x.beginPath(); x.arc(p._sx, p._sy, r, 0, 7); x.fill(); if (sel) { x.strokeStyle = '#58a6ff'; x.lineWidth = 1.5; x.beginPath(); x.arc(p._sx, p._sy, r + 4, 0, 7); x.stroke(); }
    x.font = `${sel ? 600 : 400} 13px Inter,"Noto Sans TC",sans-serif`; x.fillStyle = sel ? '#ffffff' : 'rgba(201,212,232,.85)'; x.fillText(exLetter(p, h), p._sx + r + 7, p._sy - r - 1);
  };
  pos.filter((p) => p._sy < cy).forEach(planet);
  if (EX.pl.est & 8) { const u = EX.orbPh * 2.2, d = sr * 1.5; const A = [cx + d * Math.cos(u), cy + d * k * Math.sin(u), sr * 0.8], B = [cx - d * Math.cos(u), cy - d * k * Math.sin(u), sr * 0.5]; (A[1] < B[1] ? [A, B] : [B, A]).forEach((o) => sun(...o)); } else sun(cx, cy, sr);
  pos.filter((p) => p._sy >= cy).forEach(planet);
  const cap = box.querySelector('#exOrbCap'), key = `${ref ? ref[1] : ''}|${hz}|${pos.length}`;
  if (cap && cap.dataset.k !== key) { cap.dataset.k = key; cap.innerHTML = [ref ? `<span><i class="dash"></i>${exEsc(EXL(`${ref[0]}繞太陽的圈,當比例尺`, `${ref[1]}’s path around the Sun, for scale`))}</span>` : R / sc < 0.387 ? `<span>${exEsc(EXL('整張圖比水星繞太陽的圈還小', 'This whole view is smaller than Mercury’s orbit'))}</span>` : '', hz ? `<span><i class="hz"></i>${exEsc(EXL('可能不冷不熱的範圍(估算)', 'May be neither too hot nor too cold (est.)'))}</span>` : '', `<span>${exEsc(EXL('轉動已加快', 'Sped up'))}</span>`].join(''); }
}

/* ----- 怎麼找到的:凌日動畫 + 其他方法 ----- */
const EX_TR = [['木星', 'Jupiter', 11.2], ['海王星', 'Neptune', 3.88], ['地球', 'Earth', 1]], EX_SUNR = 109.1;   // 太陽半徑 = 109.1 個地球半徑
const exDip = (d, rs, rp) => { if (d >= rs + rp) return 0; if (d <= rs - rp) return (rp / rs) ** 2; const a = Math.acos((d * d + rp * rp - rs * rs) / (2 * d * rp)), b = Math.acos((d * d + rs * rs - rp * rp) / (2 * d * rs)); return (rp * rp * (a - Math.sin(2 * a) / 2) + rs * rs * (b - Math.sin(2 * b) / 2)) / (Math.PI * rs * rs); };   // 兩圓重疊佔恆星的比例
function exHow(st) {
  const n = {}; EX.data.rows.forEach((r) => (n[r[3]] = (n[r[3]] || 0) + 1)); const tot = EX.data.rows.length, M = [['Transit', '擋住星光', 'Blocking starlight', '行星從恆星前面經過,星光規律地變暗。', 'The planet passes in front of its star and the light dips on schedule.'], ['Radial Velocity', '拉動恆星', 'Tugging the star', '行星把恆星拉得微微晃動,星光的顏色也跟著變一點點。', 'The planet’s pull makes the star wobble, shifting the colour of its light very slightly.'], ['Microlensing', '當放大鏡', 'Acting as a lens', '前面的恆星和行星像放大鏡,讓後面的星星短暫變亮。', 'A star and its planet bend light like a lens and briefly brighten a star behind them.'], ['Imaging', '直接拍到', 'Taking a picture', '遮住恆星的強光,把旁邊的行星拍下來。', 'Block the star’s glare and photograph the planet beside it.']], rest = tot - M.reduce((s, m) => s + (n[m[0]] || 0), 0);
  const pct = (v) => { const q = v / tot * 100; return q < 1 ? q.toFixed(1) : Math.round(q); }, bar = (a, b, v, ex) => `<div class="ex-mt"><b>${exEsc(a)}</b><span>${v.toLocaleString()} ${exEsc(EXL('顆', 'planets'))} · ${pct(v)}%</span><i><u style="width:${Math.max(0.5, v / tot * 100)}%"></u></i>${b ? `<small>${exEsc(b)}${ex || ''}</small>` : ''}</div>`;
  st.innerHTML = `<div class="ex-home"><div class="ex-in">
    <h2>${exEsc(EXL('看不到行星,怎麼知道它在那裡?', 'If we can’t see the planet, how do we know it’s there?'))}</h2>
    <p>${exEsc(EXL('行星又小又暗,旁邊的恆星又太亮,幾乎拍不到。最常用的辦法是:一直盯著恆星,等它變暗。', 'Planets are small and dim next to their dazzling stars. The most common trick is to keep watching a star and wait for it to dim.'))}</p>
    <div class="ex-tr"><canvas id="exTr" role="img" aria-label="${exEsc(EXL('動畫:行星從恆星前面經過時,下方的亮度線往下掉', 'Animation: as the planet crosses its star, the brightness line below drops'))}"></canvas><button class="ex-chip" id="exTrP" aria-label="${exEsc(EXL('暫停 / 播放', 'Pause / play'))}">${ic('pause')}</button></div>
    <p class="ex-now" id="exNow" aria-live="off"></p>
    <div class="ex-trs"><span>${exEsc(EXL('換一顆行星試試:', 'Try another planet:'))}</span>${EX_TR.map((t, i) => `<button class="ex-chip" data-t="${i}">${exEsc(EXL(t[0] + '大小', t[1] + '-sized'))}</button>`).join('')}</div>
    <p class="ex-trn" id="exTrN"></p>
    <div class="ex-two"><div><b>${exEsc(EXL('隔多久暗一次', 'How often it dims'))}</b><p>${exEsc(EXL('就是行星繞一圈的時間,也就是它的一年。', 'That is one lap: the length of its year.'))}</p></div><div><b>${exEsc(EXL('暗掉多少', 'How much it dims'))}</b><p>${exEsc(EXL('行星越大,擋住的光越多,所以能算出它有多大。', 'Bigger planets block more light, so we can work out the size.'))}</p></div></div>
    <h2 class="ex-h2b">${exEsc(EXL('還有別的找法', 'Other ways to find them'))}</h2>
    ${M.map((m) => bar(EXL(m[1], m[2]), EXL(m[3], m[4]), n[m[0]] || 0, m[0] === 'Imaging' && EX.byHost.has('HR 8799') ? ` <a href="#" class="ex-mis" id="exHR8">${exEsc(EXL('看拍到四顆行星的 HR 8799', 'See HR 8799, with four photographed planets'))}</a>` : '')).join('')}${bar(EXL('其他方法', 'Other methods'), '', rest)}
  </div></div>`;
  const cv = st.querySelector('#exTr'), now = st.querySelector('#exNow'), pb = st.querySelector('#exTrP'), a = st.querySelector('#exHR8'); let kind = 0, play = !UX.reduced, u = 0.25, last = 0, say = '';
  if (a) a.onclick = (e) => { e.preventDefault(); exSelect('HR 8799'); };
  const setK = (i) => { kind = i; const t = EX_TR[i], d = (t[2] / EX_SUNR) ** 2 * 100, mag = Math.round((11.2 / t[2]) ** 2); st.querySelectorAll('[data-t]').forEach((b) => { b.classList.toggle('on', +b.dataset.t === i); b.setAttribute('aria-pressed', +b.dataset.t === i); }); st.querySelector('#exTrN').textContent = EXL(`像${t[0]}這麼大的行星,只會讓太陽變暗 ${d < 0.1 ? d.toFixed(3) : d.toFixed(1)}%。圖中恆星和行星的大小是照真實比例畫的${mag > 1 ? `;亮度線多放大了 ${mag} 倍,不然看不出來` : ''}。`, `A ${t[1]}-sized planet dims a star like the Sun by just ${d < 0.1 ? d.toFixed(3) : d.toFixed(1)}%. Star and planet are drawn to true scale${mag > 1 ? `; the brightness line is stretched ${mag}× more so you can see it` : ''}.`); };
  st.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => setK(+b.dataset.t))); setK(0);
  pb.onclick = () => { play = !play; icPlay(pb, !play); }; icPlay(pb, !play);
  exLoop((t) => {
    const w = cv.clientWidth, hh = cv.clientHeight; if (!w || !hh) return; const dpr = Math.min(devicePixelRatio || 1, 2); if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); }
    if (play && last) u = (u + Math.min(0.1, t - last) / 14) % 1; last = t;   // 14 秒 = 兩圈
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, hh);
    const rs = Math.min(hh * 0.27, w * 0.24), cx = w / 2, cy = rs + 18, rp = rs * EX_TR[kind][2] / EX_SUNR, span = rs * 2.4, X = (q) => ((q * 2) % 1 - 0.5) * 2 * span, dip = exDip(Math.abs(X(u)), rs, rp), full = (rp / rs) ** 2;
    const g0 = x.createRadialGradient(cx, cy, rs * 0.9, cx, cy, rs * 1.7); g0.addColorStop(0, 'rgba(255,205,110,.4)'); g0.addColorStop(1, 'rgba(255,205,110,0)'); x.fillStyle = g0; x.fillRect(0, 0, w, cy + rs * 1.7);
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rs); g.addColorStop(0, '#fff3cf'); g.addColorStop(0.7, '#ffd27a'); g.addColorStop(1, '#f0a94a'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rs, 0, 7); x.fill();
    const px = cx + X(u), hid = Math.max(0, Math.min(1, (Math.abs(X(u)) - span * 0.8) / (span * 0.2))); x.globalAlpha = 1 - hid; x.fillStyle = Math.abs(X(u)) < rs ? '#0e1320' : '#8090ab'; x.beginPath(); x.arc(px, cy, Math.max(rp, 0.8), 0, 7); x.fill(); if (rp < 6) { x.strokeStyle = '#58a6ff'; x.lineWidth = 1.5; x.beginPath(); x.arc(px, cy, rp + 8, 0, 7); x.stroke(); } x.globalAlpha = 1;
    const x0 = 18, x1 = w - 18, y0 = cy + rs + 46, dh = hh - y0 - 34, Y = (q) => y0 + exDip(Math.abs(X(q)), rs, rp) / full * dh, P = (q) => x0 + (x1 - x0) * q; x.font = '13px Inter,"Noto Sans TC",sans-serif';
    x.fillStyle = 'rgba(159,173,198,1)'; x.fillText(EXL('恆星的亮度', 'Brightness of the star'), x0, y0 - 14);
    x.lineJoin = 'round'; x.lineWidth = 2; for (const [to, c] of [[1, 'rgba(159,173,198,.3)'], [u, '#58a6ff']]) { x.beginPath(); for (let i = 0; i <= 400; i++) { const q = i / 400 * to; x[i ? 'lineTo' : 'moveTo'](P(q), Y(q)); } x.strokeStyle = c; x.stroke(); }
    x.beginPath(); x.arc(P(u), Y(u), 5, 0, 7); x.fillStyle = '#ffffff'; x.fill();
    const yb = y0 + dh + 18, xa = P(0.25), xb = P(0.75); x.strokeStyle = 'rgba(159,173,198,.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(xa, yb - 5); x.lineTo(xa, yb + 5); x.moveTo(xb, yb - 5); x.lineTo(xb, yb + 5); x.moveTo(xa, yb); x.lineTo(xb, yb); x.stroke(); const lb = EXL('繞一圈的時間', 'one lap'), tw = x.measureText(lb).width; x.clearRect(cx - tw / 2 - 8, yb - 9, tw + 16, 18); x.fillStyle = 'rgba(201,212,232,1)'; x.fillText(lb, cx - tw / 2, yb + 4);
    const s = dip > 0 ? EXL('行星擋在前面,星光變暗了。', 'The planet is in front: the star dims.') : X(u) < 0 ? EXL('行星還沒走到前面,星光不變。', 'The planet is not in front yet: steady light.') : EXL('行星走過去了,星光恢復原樣。', 'The planet has moved on: the light recovers.'); if (s !== say) now.textContent = say = s;
  });
}


/* 行星外觀 GLSL(依 kind / 平衡溫度),以及與地球、木星同比例並排 */
const EX_VS = 'varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
const EX_FS = `precision highp float; varying vec3 vP; varying vec3 vN; uniform float uKind, uT, uTime, uSeed, uRot; uniform vec3 uLight; uniform sampler2D uMap; uniform float uHas;
float h31(vec3 p){ p = fract(p*0.3183099 + vec3(.1,.2,.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y), mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
void main(){
  vec3 n = normalize(vP); float lock = (uKind > 4.5 && uKind < 5.5) ? 1.0 : 0.0;
  float sp = -uTime * 0.12 * (1.0 - lock) + uRot; float cs = cos(sp), sn = sin(sp); vec3 q = vec3(n.x*cs + n.z*sn, n.y, -n.x*sn + n.z*cs);
  vec3 L = normalize(uLight); float ndl = dot(normalize(vN), L); float day = smoothstep(-0.12, 0.28, ndl);
  vec3 col; vec3 glow = vec3(0.0); float spec = 0.0;
  if (uHas > 0.5) { // 地球、木星:真實貼圖(textureLod 避免經度接縫)
    col = textureLod(uMap, vec2(fract(atan(q.z, -q.x) / 6.2831853), 0.5 + asin(clamp(q.y, -1.0, 1.0)) / 3.1415927), 0.5).rgb;
    if (uKind > 3.5) { spec = smoothstep(0.02, 0.12, col.b - col.r); col = mix(col * 1.25, vec3(1.0), smoothstep(0.55, 0.8, fbm(q*4.0 + uTime*0.03 + uSeed*2.0))*0.7); } }
  else if (uKind < 0.5) { // 岩質
    float t = fbm(q*3.0 + uSeed), c = fbm(q*9.0 + uSeed); col = mix(vec3(0.42,0.33,0.26), vec3(0.66,0.52,0.38), t); col *= 0.7 + 0.5*c; }
  else if (uKind < 1.5) { // 熔岩
    float t = fbm(q*3.5 + uSeed), r = abs(fbm(q*6.0 + uSeed*1.7) - 0.5); float crack = smoothstep(0.07, 0.0, r);
    col = mix(vec3(0.07,0.05,0.045), vec3(0.2,0.12,0.09), t); glow = vec3(1.0,0.38,0.06)*crack*1.6 + vec3(0.9,0.2,0.0)*smoothstep(0.55,0.8,t)*0.35; }
  else if (uKind < 2.5) { // 氣態巨行星(依溫度換色)
    float lat = q.y, turb = fbm(vec3(q.x*2.0, q.y*7.0, q.z*2.0) + uSeed)*0.9; float band = sin(lat*(11.0+uSeed) + turb*5.0)*0.5 + 0.5; float fine = fbm(vec3(q.x*3.0, q.y*26.0, q.z*3.0) + uSeed);
    vec3 a = vec3(0.85,0.72,0.55), b = vec3(0.58,0.38,0.24); if (uT < 250.0) { a = vec3(0.86,0.9,0.93); b = vec3(0.6,0.7,0.82); } else if (uT > 1500.0) { a = vec3(0.32,0.12,0.08); b = vec3(0.08,0.05,0.07); } else if (uT > 1000.0) { a = vec3(0.2,0.33,0.68); b = vec3(0.05,0.09,0.28); } else if (uT > 600.0) { a = vec3(0.45,0.5,0.62); b = vec3(0.2,0.24,0.38); }
    col = mix(b, a, band*0.8 + fine*0.25); if (uT > 1000.0) glow = vec3(1.0,0.25,0.05)*smoothstep(0.1,-0.35,ndl)*0.55; }
  else if (uKind < 3.5) { // 冰巨星 / 迷你海王星
    float band = fbm(vec3(q.x*1.5, q.y*5.0, q.z*1.5) + uSeed); col = mix(vec3(0.3,0.55,0.78), vec3(0.62,0.78,0.9), band); col = mix(col, vec3(0.58,0.55,0.8), smoothstep(0.55,0.9,fbm(q*2.0+uSeed))*0.35); }
  else if (uKind < 5.5) { // 海洋 / 眼球
    float land = fbm(q*2.6 + uSeed), cl = fbm(q*4.0 + uTime*0.03 + uSeed*2.0); bool isLand = land > 0.56;
    vec3 sea = vec3(0.05,0.2,0.5), ground = mix(vec3(0.2,0.42,0.18), vec3(0.55,0.45,0.3), fbm(q*7.0));
    col = isLand ? ground : sea; spec = isLand ? 0.0 : 1.0;
    if (lock > 0.5) { float nightIce = smoothstep(0.12, -0.35, ndl); col = mix(col, vec3(0.86,0.92,0.97), nightIce); spec *= (1.0 - nightIce); cl *= smoothstep(-0.1, 0.5, ndl); }
    col = mix(col, vec3(1.0), smoothstep(0.52, 0.72, cl)*0.85); }
  else { // 冰封
    float t = fbm(q*4.0 + uSeed), c = fbm(q*14.0+uSeed); col = mix(vec3(0.72,0.83,0.92), vec3(0.95,0.97,1.0), t); col -= vec3(0.0,0.02,0.05)*smoothstep(0.55,0.8,c); }
  float shade = mix(0.06, 1.0, clamp(ndl*1.1 + 0.08, 0.0, 1.0));
  vec3 vd = vec3(0.0,0.0,1.0); vec3 hv = normalize(L + vd); float sp2 = spec * pow(max(dot(normalize(vN), hv), 0.0), 60.0) * 0.6 * day;
  vec3 c = col * shade + glow * (uKind < 1.5 ? 1.0 : (1.0 - day)) + vec3(sp2);
  float rim = pow(1.0 - max(dot(normalize(vN), vd), 0.0), 3.0); vec3 atm = uKind > 1.5 && uKind < 5.5 ? (uKind < 2.5 ? vec3(0.8,0.7,0.5) : (uKind < 3.5 ? vec3(0.5,0.75,1.0) : vec3(0.4,0.65,1.0))) : vec3(0.0);
  c += atm * rim * 0.55 * (0.25 + 0.75*day);
  gl_FragColor = vec4(c, 1.0); }`;
const EX_TEX = {};
function exTex(f) { return (EX_TEX[f] ||= new THREE.TextureLoader().load('assets/planets/' + f, (t) => { t.userData.ok = true; })); }
function exMat(kind, T, seed, tex) { return new THREE.ShaderMaterial({ vertexShader: EX_VS, fragmentShader: EX_FS, uniforms: { uMap: { value: tex ? exTex(tex) : null }, uHas: { value: tex ? 1 : 0 }, uKind: { value: kind }, uT: { value: T == null ? 300 : T }, uTime: { value: 0 }, uSeed: { value: seed }, uRot: { value: 0 }, uLight: { value: new THREE.Vector3(-0.7, 0.35, 0.65) } } }); }
function exCmpBuild(h) {
  const T = EX.three; if (!T) return;
  if (T.cmp) T.cmp.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  const scene = new THREE.Scene(), p = EX.pl, mats = [], items = [];
  const add = (r, kind, temp, seed, name, sub, tex) => { const m = exMat(kind, temp, seed, tex), g = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), m); g.userData.r = r; scene.add(g); mats.push(m); items.push({ mesh: g, r, name, sub, rot: 0 }); };
  add(1, 4, 288, 3.1, EXL('地球', 'Earth'), '', 'earth_2k.webp');
  if (p.r != null) add(p.r, EX_KINDS[p.kind][2], p.teq, exSeed(p), exPName(p, h), EXL(`寬 ${exX(p.r)} 倍 · 示意圖`, `${exX(p.r)}× as wide · illustration`));
  if (EX.cmpJup) add(11.2, 2, 300, 4.2, EXL('木星', 'Jupiter'), EXL('寬 11 倍', '11× as wide'), 'jupitermap.webp');
  items.sort((a, b) => a.r - b.r);
  T.cmp = { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, -900, 900), mats, items, zoom: null, w: T.cmp ? T.cmp.w : 600, h: T.cmp ? T.cmp.h : 200 };
  const jb = EX.root && EX.root.querySelector('#exJup'); if (jb) { jb.textContent = EX.cmpJup ? EXL('拿掉木星', 'Remove Jupiter') : EXL('加上木星一起比', 'Add Jupiter'); jb.onclick = () => { EX.cmpJup = !EX.cmpJup; exCmpBuild(h); }; }
  exCmpLayout();
}
function exCmpHit(e, c) {
  const C = EX.three && EX.three.cmp; if (!C) return null; const r = c.getBoundingClientRect(), mx = e.clientX - r.left, my = r.height - (e.clientY - r.top);
  for (const it of C.items) { if (!it.mesh.visible) continue; const q = it.mesh.position; if ((q.x - mx) ** 2 + (q.y - my) ** 2 <= (it.mesh.scale.x + 6) ** 2) return it; }
  return null;
}
function exCmpInput(c) {   // 拖曳旋轉行星、點一下放大 / 還原
  let d = null, mv = 0;
  c.onpointerdown = (e) => { if (e.target.closest('button')) return; d = { x: e.clientX, it: exCmpHit(e, c) }; mv = 0; if (d.it) c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => { const C = EX.three && EX.three.cmp; if (!d) { c.style.cursor = exCmpHit(e, c) ? 'grab' : ''; return; } if (!d.it) return; const dx = e.clientX - d.x; mv += Math.abs(dx); d.x = e.clientX; d.it.rot += dx * 0.012; d.it.mesh.material.uniforms.uRot.value = d.it.rot; };
  c.onpointerup = () => { const C = EX.three && EX.three.cmp; if (d && d.it && mv < 5 && C) { C.zoom = C.zoom === d.it ? null : d.it; exCmpLayout(); } d = null; };
}
function exCmpLayout() {
  const C = EX.three && EX.three.cmp; if (!C) return; const list = C.zoom ? [C.zoom] : C.items; C.items.forEach((i) => (i.mesh.visible = list.includes(i)));
  const gap = 28, tot = list.reduce((s, i) => s + i.r * 2, 0), pad = 24, labH = 78, availW = Math.max(100, C.w - pad * 2 - gap * (list.length - 1)), availH = Math.max(40, C.h - labH - 60);
  const k = Math.min(availW / tot, availH / (Math.max(...list.map((i) => i.r)) * 2));   // 同一比例尺
  C.cam.left = 0; C.cam.right = C.w; C.cam.top = C.h; C.cam.bottom = 0; C.cam.updateProjectionMatrix();
  const used = tot * k + gap * (list.length - 1); let x = (C.w - used) / 2; const base = labH + (C.h - labH - 48) / 2;
  const lab = EX.root && EX.root.querySelector('#exCmpLab'); let html = '';
  let li = 0, lastX = -999; for (const it of list) { const rr = it.r * k; it.mesh.scale.setScalar(Math.max(rr, 0.6)); it.mesh.position.set(x + rr, base, 0); const cxm = x + rr; li = cxm - lastX < 110 ? li + 1 : 0; lastX = cxm; html += `<span style="left:${cxm}px;bottom:${(li % 2) * 24 + 8}px"><b>${exEsc(it.name)}</b>${it.sub ? `<small>${exEsc(it.sub)}</small>` : ''}</span>`; x += rr * 2 + gap; }
  if (lab) lab.innerHTML = html;
  const missing = EX.pl && EX.pl.r == null; if (lab && missing) lab.innerHTML += `<em>${exEsc(EXL('還不知道這顆行星有多大,所以沒有畫出來', 'Its size is still unknown, so it is not drawn'))}</em>`;
}

/* ----- 發現年表 ----- */
function exTimeline(st) {
  st.innerHTML = `<div class="ex-tl"><div class="ex-leg" id="exLeg"></div><div class="ex-tlcv" id="exTlCv"><canvas id="exTl"></canvas></div><div class="ex-tlbar"><button id="exPlay" class="ex-chip">${exEsc(EX.play ? EXL('暫停', 'Pause') : EXL('播放', 'Play'))}</button><input id="exYr" aria-label="${exEsc(EXL('年份','Year'))}" type="range" min="1992" max="${EX.maxYear}" value="${EX.year}"><b id="exYrT">${EX.year}</b></div></div>`;
  const cv = st.querySelector('#exTl'), box = st.querySelector('#exTlCv'), yr = st.querySelector('#exYr'), pb = st.querySelector('#exPlay'), pts = EX.data.rows.filter((r) => r[12] != null && r[9] != null && r[2]).map((r) => ({ h: r[1], n: r[0], yr: r[2], per: r[9], r: r[12], m: r[3] }));
  const years = {}; pts.forEach((p) => (years[p.yr] = (years[p.yr] || 0) + 1));
  let cur = [], hover = null;
  const X = (p, w) => 56 + (Math.log10(p) + 1) / 7.2 * (w - 76), Y = (r, hh) => hh - 44 - (Math.log10(r) + 0.5) / 2.1 * (hh - 80);
  const draw = () => {
    const w = box.clientWidth, hh = box.clientHeight; if (!w || hh < 50) return; const dpr = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== w * dpr || cv.height !== hh * dpr) { cv.width = w * dpr; cv.height = hh * dpr; cv.style.width = w + 'px'; cv.style.height = hh + 'px'; }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, hh); x.font = '12px system-ui'; x.strokeStyle = 'rgba(160,175,200,.14)'; x.fillStyle = 'rgba(160,175,200,.7)';
    for (const p of [0.1, 1, 10, 100, 1000, 1e4, 1e5]) { const px = X(p, w); x.beginPath(); x.moveTo(px, 10); x.lineTo(px, hh - 44); x.stroke(); x.fillText(p >= 1000 ? p / 1000 + 'k' : p, px - 6, hh - 28); }
    for (const r of [0.5, 1, 2, 5, 10, 20]) { const py = Y(r, hh); x.beginPath(); x.moveTo(56, py); x.lineTo(w - 20, py); x.stroke(); x.fillText(r, 24, py + 4); }
    x.fillText(EXL('公轉週期(天,對數)→', 'Orbital period (days, log) →'), w / 2 - 70, hh - 10); x.save(); x.translate(10, hh / 2 + 60); x.rotate(-Math.PI / 2); x.fillText(EXL('行星半徑(地球 = 1,對數)→', 'Planet radius (Earth = 1, log) →'), 0, 0); x.restore();
    cur = []; for (const p of pts) { if (p.yr > EX.year) continue; const px = X(p.per, w), py = Y(p.r, hh); if (px < 50 || px > w - 10 || py < 6 || py > hh - 40) continue; p.px = px; p.py = py; cur.push(p); x.beginPath(); x.arc(px, py, p.yr === EX.year ? 4.2 : 2.5, 0, 7); x.fillStyle = exMeth(p.m)[2]; x.globalAlpha = p.yr === EX.year ? 1 : 0.62; x.fill(); }
    x.globalAlpha = 1;
    for (const [n, per, r] of [[EXL('地球', 'Earth'), 365.25, 1], [EXL('木星', 'Jupiter'), 4333, 11.2], [EXL('海王星', 'Neptune'), 60190, 3.88], [EXL('水星', 'Mercury'), 88, 0.383]]) { const px = X(per, w), py = Y(r, hh); x.beginPath(); x.arc(px, py, 7, 0, 7); x.strokeStyle = '#fff'; x.lineWidth = 1.2; x.stroke(); x.fillStyle = '#fff'; x.fillText(n, px + 10, py + 4); }
    const fsz = w < 480 ? 36 : 64; x.fillStyle = 'rgba(255,255,255,.08)'; x.font = `700 ${fsz}px system-ui`; x.textAlign = 'right'; x.fillText(EX.year, w - 12, fsz + 6); x.textAlign = 'left';
    if (hover) { x.font = '12px system-ui'; const t = `${hover.n} · ${hover.yr} · ${exMeth(hover.m)[EXL(0, 1)]}`, tw = x.measureText(t).width; x.fillStyle = 'rgba(10,12,18,.92)'; x.fillRect(Math.min(hover.px + 10, w - tw - 20), hover.py - 28, tw + 12, 22); x.fillStyle = '#fff'; x.fillText(t, Math.min(hover.px + 16, w - tw - 14), hover.py - 12); }
    st.querySelector('#exLeg').innerHTML = Object.keys(EX_METHOD).map((k) => `<span><i style="background:${EX_METHOD[k][2]}"></i>${exEsc(EXL(EX_METHOD[k][0], EX_METHOD[k][1]))}</span>`).join('') + `<span class="ex-cnt">${exEsc(EXL('到 ' + EX.year + ' 年已發現', 'Found by ' + EX.year + ': '))} ${EX.data.rows.filter((r) => r[2] && r[2] <= EX.year).length.toLocaleString()}${exEsc(EXL(' 顆(圖中只畫有半徑與週期的)', ' (only those with radius and period plotted)'))}</span>`;
  };
  yr.oninput = () => { EX.year = +yr.value; EX.play = false; pb.textContent = EXL('播放', 'Play'); st.querySelector('#exYrT').textContent = EX.year; };
  pb.onclick = () => { EX.play = !EX.play; pb.textContent = EX.play ? EXL('暫停', 'Pause') : EXL('播放', 'Play'); if (EX.play && EX.year >= EX.maxYear) EX.year = 1992; };
  const pick = (e) => { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let b = null, bd = (innerWidth <= 760 ? 18 : 14) ** 2; for (const p of cur) { const d = (p.px - mx) ** 2 + (p.py - my) ** 2; if (d < bd) { bd = d; b = p; } } return b; };
  cv.onpointermove = (e) => { hover = pick(e); cv.style.cursor = hover ? 'pointer' : 'default'; };
  cv.onclick = (e) => { const p = pick(e); if (p && EX.byHost.has(p.h)) { EX.q = ''; const h = EX.byHost.get(p.h); exSelect(p.h, h.pl.find((x) => x.pl === p.n)); } };
  let last = 0; exLoop((t) => { if (EX.play && t - last > 0.45) { last = t; if (EX.year < EX.maxYear) EX.year++; else EX.play = false; yr.value = EX.year; st.querySelector('#exYrT').textContent = EX.year; if (!EX.play) pb.textContent = EXL('播放', 'Play'); } draw(); });
}

/* ---------- 與太陽系模式任務互相跳轉 ---------- */
function exMissionBtn(m) {   // 供 solar.js 的任務資訊卡呼叫
  const t = m && m.launch_tag, e = EX_MIS[t]; if (!e) return '';
  let n = ''; if (EX.data) { const i = EX.data.cols.indexOf('disc_facility'); n = ' (' + EX.data.rows.filter((r) => e.fac.includes(r[i])).length.toLocaleString() + ')'; }
  return `<button class="sol-cta" data-exofac="${t}">${ic('telescope')}${exEsc(EXL('看它發現的系外行星', 'See exoplanets it found'))}${n}</button>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('[data-exofac]');
  if (b) { e.preventDefault(); EX.fac = b.dataset.exofac; EX.q = ''; EX.flt = 'all'; EX.lim = 150; EX.tab = 'sky'; EX.sel = null; if (EX.open) { exRender(); } else await exoOpen(); if (EX.open && EX.root) { const qEl = EX.root.querySelector('#exQ'); if (qEl) qEl.value = ''; const fEl = EX.root.querySelector('#exF'); if (fEl) fEl.value = 'all'; exList(); exStar(); } return; }
  const l = e.target.closest && e.target.closest('[data-mis]');
  if (l) { e.preventDefault(); e.stopPropagation(); const t = l.dataset.mis; exoClose(); if (typeof solOpenMission === 'function') solOpenMission(t); }
}, true);
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.mis) { e.preventDefault(); e.target.click(); } });

/* ---------- 入口 ---------- */
function exEntry() {
  const bar = document.querySelector('.quick'); if (!bar || document.querySelector('#exoBtn')) return;
  const b = document.createElement('button'); b.id = 'exoBtn'; b.className = 'qbtn'; b.title = EXL('系外行星', 'Exoplanets'); b.innerHTML = `<i data-ic="telescope"></i><span>${exEsc(EXL('系外行星', 'Exoplanets'))}</span>`;
  b.onclick = () => exoOpen(); const a = document.querySelector('#rocketsBtn') || document.querySelector('#solarBtn'); a ? a.after(b) : bar.appendChild(b); if (typeof applyIcons === 'function') applyIcons(b);
}
function exoInit() {
  exEntry();
  if (typeof setLang === 'function' && !setLang._ex) { const o = setLang; window.setLang = function (l) { const r = o.apply(this, arguments); const b = document.querySelector('#exoBtn'); if (b) { b.title = EXL('系外行星', 'Exoplanets'); const s = b.querySelector('span'); if (s) s.textContent = EXL('系外行星', 'Exoplanets'); } if (EX.open) exRender(); return r; }; window.setLang._ex = true; }
  const chk = () => { const m = /exo=([^&]*)/.exec(location.hash); if (m && !EX.open) exoOpen(m[1] && m[1] !== '1' ? decodeURIComponent(m[1]) : null); };
  addEventListener('hashchange', chk); if (EX0 && !EX.open) exoOpen(EX0[1] && EX0[1] !== '1' ? decodeURIComponent(EX0[1]) : null);
  addEventListener('keydown', (e) => { if (EX.open && e.key === 'Escape') { if (document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName)) document.activeElement.blur(); else if (EX.tab === 'pl') exBack(); else exoClose(); } }, true);
}
if (document.readyState !== 'loading') setTimeout(exoInit, 700); else addEventListener('DOMContentLoaded', () => setTimeout(exoInit, 700));
