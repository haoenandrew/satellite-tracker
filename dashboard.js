/* 數據儀表板:點標題旁的 📊 打開,整個畫面換成圖表頁(地球與衛星追蹤畫面暫停並隱藏),Esc 或「回到地球」關閉。
 * 資料:data/catalog_stats.json(整個 SATCAT 目錄的統計)、launch_stats.json、launches.json、astronauts.json、
 *      以及 gpdata 分支的相撞預警、台灣衛星,和 NOAA Kp 指數。全部來自已經載入的資料,不另外打 API。
 * 另外這個檔案也負責淺色 / 深色主題(◐ 按鈕)與圖表配色。
 */
'use strict';

const LSP_NAME = { SpX: ['SpaceX', 'SpaceX'], RL: ['Rocket Lab', 'Rocket Lab'], CASC: ['中國航天科技集團', 'CASC (China)'], CHNR: ['中國火箭公司', 'China Rocket'], CAS: ['中科宇航', 'CAS Space'], EP: ['航天科工火箭(ExPace)', 'ExPace'], VKS: ['俄羅斯太空軍', 'Russian Space Forces'], RFSA: ['俄羅斯航太', 'Roscosmos'],
  ULA: ['聯合發射聯盟 ULA', 'ULA'], MHI: ['三菱重工', 'Mitsubishi Heavy Industries'], ISRO: ['印度太空研究組織', 'ISRO'], ASA: ['亞利安太空', 'Arianespace'] };
const DB = { open: false, el: null, cat: null, timer: null, yearSel: 'all', yearRange: 40, spy: null, tab: 'overview' };
const dashMob = () => innerWidth <= 760;      // 手機:一次只顯示一個分類(DB.tab),桌機維持整頁捲動
const L = (zh, en) => (lang === 'zh' ? zh : en);
const fmt = (n) => (n == null || isNaN(n) ? '–' : Number(n).toLocaleString(locale()));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const CENTER_NAME = {
  SU: ['繞太陽(行星際)', 'Sun (interplanetary)'], MO: ['繞月球', 'Moon'], EM: ['地月系統', 'Earth–Moon system'], MA: ['繞火星', 'Mars'], VE: ['繞金星', 'Venus'],
  EL1: ['日地 L1 點', 'Sun–Earth L1'], EL2: ['日地 L2 點', 'Sun–Earth L2'], SS: ['逃出太陽系軌道', 'Solar-system escape'], JU: ['繞木星', 'Jupiter'], ME: ['繞水星', 'Mercury'],
};

/* ================= 主題(深色 / 淺色) ================= */
function chartTheme() {
  const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue(n).trim();
  return { text: g('--chart-text'), grid: g('--chart-grid'), bar: g('--chart-bar'), bar2: g('--chart-bar2'), fg: g('--fg') };
}
function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('theme', next); } catch {}
  // 用 canvas 畫的圖要重畫
  try { renderStats(); } catch {}
  try { renderStar(); } catch {}
  if (DB.open && DB.cat) renderDash(true);
}

async function loadDashData() {
  if (!DB.cat) DB.cat = await loadData('catalog_stats');
  if (!PC.stats) PC.stats = await loadData('launch_stats');
  if (!DB.ms) { try { DB.ms = await solMissionsP(); } catch { DB.ms = []; } }
  if (!DB.eph) { try { DB.eph = await solJson('ephem'); } catch { DB.eph = {}; } }
}
/* 深空:由 ephem.json 算「現在」離太陽的距離(取最近的取樣點就夠,只是排名用) */
function dashFar() {
  const jd = Date.now() / 86400000 + 2440587.5, out = [];
  for (const m of DB.ms || []) {
    const e = DB.eph && DB.eph[m.launch_tag]; if (!e) continue;
    const i = Math.floor((jd - e.j0) / e.dt); if (i < 0 || i >= e.n) continue;
    let x = 0, y = 0, z = 0; for (let k = 0; k <= i; k++) { x += e.d[k * 3]; y += e.d[k * 3 + 1]; z += e.d[k * 3 + 2]; }
    out.push({ m, au: Math.hypot(x, y, z) / 1e6 });
  }
  return out.sort((a, b) => b.au - a.au);
}


/* ================= 圖表提示框(滑鼠移上去的卡片 + 該欄的底色高亮) ================= */
let _tip = null, _tipSrc = '';
function showTip(x, y, info, src) {
  if (!_tip) { _tip = document.createElement('div'); _tip.id = 'ctip'; document.body.appendChild(_tip); }
  _tipSrc = src || 'chart';
  _tip.innerHTML = `<div class="tt">${esc(info.title)}</div>` + info.rows.map((r) => `<div class="tr"><i style="background:${r.color}"></i><span>${esc(r.label)}</span><b>${esc(r.value)}</b></div>`).join('');
  _tip.style.display = 'block';
  const w = _tip.offsetWidth, h = _tip.offsetHeight;
  let left = x + 16, top = y - h / 2;
  if (left + w > window.innerWidth - 8) left = x - w - 16;
  top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
  _tip.style.left = left + 'px'; _tip.style.top = top + 'px';
}
function hideTip() { if (_tip) _tip.style.display = 'none'; _tipSrc = ''; }
// 讓長條圖(canvas)有高亮底色與提示卡。geo:{pl,bw,n,pt,ih}(CSS 像素);info(i) → {title, rows:[{color,label,value}]}
function chartHover(cv, geo, info) {
  let wrap = cv.parentNode;
  if (!wrap.classList.contains('cwrap')) {
    const cs = getComputedStyle(cv), w = document.createElement('div');
    w.className = 'cwrap'; w.style.background = cs.backgroundColor; w.style.margin = cs.margin; w.style.borderRadius = cs.borderRadius;
    cv.parentNode.insertBefore(w, cv); w.appendChild(cv); cv.style.background = 'transparent'; cv.style.margin = '0'; wrap = w;
  }
  let band = wrap.querySelector('.chl');
  if (!band) { band = document.createElement('div'); band.className = 'chl'; wrap.insertBefore(band, cv); }
  band.style.display = 'none';
  cv.title = '';
  cv.onmousemove = (e) => {
    const r = cv.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - geo.pl) / geo.bw);
    const d = i >= 0 && i < geo.n ? info(i) : null;
    if (!d) { band.style.display = 'none'; hideTip(); return; }
    band.style.cssText = `display:block;left:${geo.pl + i * geo.bw}px;width:${geo.bw}px;top:${geo.pt}px;height:${geo.ih}px`;
    showTip(e.clientX, e.clientY, d);
  };
  cv.onmouseleave = () => { band.style.display = 'none'; hideTip(); };
}
// 沒有座標軸的圖(甜甜圈):依角度找出滑到哪一塊
function donutHover(cv, parts) {
  const tot = parts.reduce((a, p) => a + p.value, 0) || 1;
  cv.title = '';
  cv.onmousemove = (e) => {
    const r = cv.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, rad = Math.hypot(dx, dy), R = Math.min(r.width, r.height) / 2 - 8;
    if (rad > R || rad < R * 0.64) { hideTip(); return; }
    let a = Math.atan2(dy, dx) + Math.PI / 2; if (a < 0) a += Math.PI * 2;
    let acc = 0;
    for (const p of parts) {
      acc += (p.value / tot) * Math.PI * 2;
      if (a <= acc) { showTip(e.clientX, e.clientY, { title: p.label, rows: [{ color: p.color, label: L('數量', 'Count'), value: fmt(p.value) }, { color: p.color, label: L('占比', 'Share'), value: ((p.value / tot) * 100).toFixed(1) + '%' }] }); return; }
    }
  };
  cv.onmouseleave = hideTip;
}
// 橫條清單(HTML):帶 data-tt 的元素滑過時顯示提示卡
document.addEventListener('mousemove', (e) => {
  const el = e.target.closest ? e.target.closest('[data-tt]') : null;
  if (el) showTip(e.clientX, e.clientY, { title: el.dataset.tt, rows: [{ color: el.dataset.tc || 'var(--acc)', label: el.dataset.tl, value: el.dataset.tv }] }, 'dom');
  else if (_tipSrc === 'dom') hideTip();
});

/* ================= 小圖表工具 ================= */
function hbars(rows) {
  const max = Math.max(1e-9, ...rows.map((r) => r.value));
  return `<div class="hbs">${rows.map((r) => `<div class="hb" data-tt="${esc(r.label)}" data-tl="${esc(r.tl || L('數量', 'Count'))}" data-tv="${esc(r.text ?? fmt(r.value))}" data-tc="${esc(r.color || 'var(--acc)')}"><span class="l">${esc(r.label)}</span><span class="b"><i style="width:${Math.max(1, (r.value / max) * 100).toFixed(1)}%;background:${r.color || 'var(--acc)'}"></i></span><span class="v">${esc(r.text ?? fmt(r.value))}</span></div>`).join('')}</div>`;
}
function setupCanvas(cv) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 360, H = cv.clientHeight || 200;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  return { g, W, H };
}
function drawStack(cv, labels, series, colors, names, xl) {
  if (!cv) return;
  const th = chartTheme(), { g, W, H } = setupCanvas(cv), n = labels.length;
  const tot = labels.map((_, i) => series.reduce((a, s) => a + (s[i] || 0), 0));
  const max = Math.max(1, ...tot), step = niceStep(max / 4), top = Math.ceil(max / step) * step;
  const pl = 46, pb = 22, pt = 10, pr = 6, iw = W - pl - pr, ih = H - pt - pb, bw = iw / n;
  g.font = '12px Inter,"Noto Sans TC",sans-serif'; g.textBaseline = 'middle'; g.fillStyle = th.text; g.strokeStyle = th.grid;
  for (let v = 0; v <= top + 1e-9; v += step) {
    const y = pt + ih - (v / top) * ih; g.beginPath(); g.moveTo(pl, y); g.lineTo(W - pr, y); g.stroke(); g.textAlign = 'right'; g.fillText(fmt(v), pl - 8, y);
  }
  for (let i = 0; i < n; i++) {
    let y = pt + ih;
    series.forEach((s, k) => { const h = ((s[i] || 0) / top) * ih; g.fillStyle = colors[k]; g.fillRect(pl + i * bw + 0.3, y - h, Math.max(1, bw - 0.6), h); y -= h; });
  }
  g.fillStyle = th.text; g.textAlign = 'center'; g.textBaseline = 'top';
  let lastX = -99;
  for (let i = 0; i < n; i++) { const s = xl(i); if (s) { const x = pl + (i + 0.5) * bw; if (x - lastX > 38) { g.fillText(s, x, pt + ih + 6); lastX = x; } } }
  chartHover(cv, { pl, bw, n, pt, ih }, (k) => ({ title: String(labels[k]), rows: series.map((sr, q) => ({ color: colors[q], label: names[q], value: fmt(sr[k] || 0) })) }));
}
function drawDonut(cv, parts, center) {
  if (!cv) return;
  const th = chartTheme(), { g, W, H } = setupCanvas(cv), tot = parts.reduce((a, p) => a + p.value, 0) || 1, r = Math.min(W, H) / 2 - 8, cx = W / 2, cy = H / 2;
  let a0 = -Math.PI / 2;
  parts.forEach((p) => { const a1 = a0 + (p.value / tot) * Math.PI * 2; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.arc(cx, cy, r * 0.64, a1, a0, true); g.closePath(); g.fillStyle = p.color; g.fill(); a0 = a1; });
  g.fillStyle = th.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 26px Inter,"Noto Sans TC",sans-serif'; g.fillText(center.big, cx, cy - 8);
  g.fillStyle = th.text; g.font = '12.5px Inter,"Noto Sans TC",sans-serif'; g.fillText(center.small, cx, cy + 16);
  donutHover(cv, parts);
}
const legend = (parts) => `<div class="dlg">${parts.map((p) => `<span><i style="background:${p.color}"></i>${esc(p.label)} <b>${fmt(p.value)}</b></span>`).join('')}</div>`;
const kpi = (label, value, sub, cls = '') => `<div class="kpi ${cls}"><small>${esc(label)}</small><b>${value}</b><i>${sub || ''}</i></div>`;
const dcard = (title, sub, body, cls = '', note = '') => `<section class="dc ${cls}"><h3>${esc(title)}</h3>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}${body}${note ? `<p class="dn">${esc(note)}</p>` : ''}</section>`;

/* ================= 重點整理 ================= */
function insights() {
  const C0 = DB.cat, S = PC.stats, Y = new Date().getUTCFullYear(), out = [];
  if (C0) {
    const live = C0.total_live, act = C0.activePay, junk = (C0.byType.DEB || 0) + (C0.byType['R/B'] || 0);
    out.push({ t: L(`運作中的衛星占 ${pct(act, live)}%,碎片與殘骸占 ${pct(junk, live)}%`, `${pct(act, live)}% are working satellites, ${pct(junk, live)}% debris and rocket bodies`),
      b: L(`目前在軌追蹤 ${fmt(live)} 個物件,其中 ${fmt(act)} 顆還在運作;碎片 ${fmt(C0.byType.DEB)} 個、火箭本體 ${fmt(C0.byType['R/B'])} 個。`, `${fmt(live)} tracked objects are in orbit; ${fmt(act)} satellites are still working. Debris ${fmt(C0.byType.DEB)}, rocket bodies ${fmt(C0.byType['R/B'])}.`) });
    const star = C0.constellations.Starlink, mega = Object.values(C0.constellations).reduce((a, b) => a + b, 0);
    out.push({ t: L(`Starlink 占在軌酬載的 ${pct(star, C0.byType.PAY)}%`, `Starlink is ${pct(star, C0.byType.PAY)}% of payloads in orbit`),
      b: L(`Starlink ${fmt(star)} 顆;連同 Kuiper、OneWeb、千帆等,巨型星座合計約 ${fmt(mega)} 顆,占在軌酬載的 ${pct(mega, C0.byType.PAY)}%。`, `Starlink has ${fmt(star)}; with Kuiper, OneWeb, Qianfan and others the mega-constellations total about ${fmt(mega)} (${pct(mega, C0.byType.PAY)}% of payloads).`) });
    const bins = C0.altPay.map((v, i) => v + C0.altOther[i]), pk = bins.indexOf(Math.max(...bins)), lo = C0.altEdges[pk], hi = C0.altEdges[pk + 1];
    out.push({ t: L(`最擁擠的高度在 ${fmt(lo)}–${fmt(hi)} km`, `Most crowded altitude: ${fmt(lo)}–${fmt(hi)} km`),
      b: L(`這個高度帶有 ${fmt(bins[pk])} 個物件,約占在軌物件的 ${pct(bins[pk], live)}%;低軌(2,000 km 以下)是主要的活動範圍。`, `That band holds ${fmt(bins[pk])} objects (~${pct(bins[pk], live)}% of all); low Earth orbit (below 2,000 km) is where most activity happens.`) });
    const own = Object.entries(C0.byOwner).filter(([k]) => k !== 'UNK').sort((a, b) => b[1][0] - a[1][0]);
    if (own.length > 2) out.push({ t: L(`${pair(OWNERS, own[0][0])}擁有運作中衛星的 ${pct(own[0][1][0], act)}%`, `${pair(OWNERS, own[0][0])} owns ${pct(own[0][1][0], act)}% of working satellites`),
      b: L(`${pair(OWNERS, own[0][0])} ${fmt(own[0][1][0])} 顆;其次是${pair(OWNERS, own[1][0])} ${fmt(own[1][1][0])} 顆、${pair(OWNERS, own[2][0])} ${fmt(own[2][1][0])} 顆。`, `${pair(OWNERS, own[0][0])} ${fmt(own[0][1][0])}; next ${pair(OWNERS, own[1][0])} ${fmt(own[1][1][0])} and ${pair(OWNERS, own[2][0])} ${fmt(own[2][1][0])}.`) });
  }
  if (S) {
    const a = S.total[Y] || 0, b = S.total[Y - 1] || 0, doy = (Date.now() - Date.UTC(Y, 0, 1)) / 864e5, proj = Math.round((a / Math.max(doy, 1)) * 365);
    out.push({ t: L(`${Y} 年已有 ${fmt(a)} 次入軌發射`, `${fmt(a)} orbital launches so far in ${Y}`),
      b: L(`去年全年 ${fmt(b)} 次;依目前進度,今年約會到 ${fmt(proj)} 次(${proj >= b ? '比去年多' : '比去年少'} ${Math.abs(pct(proj - b, b))}%)。`, `Last year had ${fmt(b)}; at the current pace this year reaches about ${fmt(proj)} (${proj >= b ? 'up' : 'down'} ${Math.abs(pct(proj - b, b))}%).`) });
  }
  const ppl = (PC.astro?.people || []).filter((p) => !/^(Starman|Laika)$/i.test(p.name) && p.agency_abbrev !== 'CCCP');
  if (ppl.length) out.push({ t: L(`此刻有 ${ppl.length} 人在太空`, `${ppl.length} people are in space right now`), b: L('依 Launch Library 的資料;下方可以看他們所屬的機構與在太空的天數。', 'Per Launch Library; the astronaut card below shows agencies and days in space.') });
  return out.slice(0, 6);
}

/* ================= 內容 ================= */
function dashSections() {
  const C0 = DB.cat, S = PC.stats, Y = new Date().getUTCFullYear(), now = Date.now(), sec = [];
  const nextL = launches.upcoming.filter((l) => l.net && Date.parse(l.net) > now).sort((a, b) => Date.parse(a.net) - Date.parse(b.net));
  const ppl = (PC.astro?.people || []).filter((p) => !/^(Starman|Laika)$/i.test(p.name) && p.agency_abbrev !== 'CCCP');
  const conj = (PE.conj?.events || []).filter((e) => Date.parse(e.tca) > now && +e.id1 < 100000 && +e.id2 < 100000);
  const cd = (ms) => { const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return d ? `${d}${t('d')} ${h}${t('h')}` : `${h}${t('h')} ${m % 60}${t('m')}`; };
  const twOps = (PE.taiwan?.sats || []).filter((s) => s.ops === '+').length;

  /* 總覽 */
  const ky = [];
  if (C0) {
    ky.push(kpi(L('在軌追蹤物件', 'Tracked objects in orbit'), fmt(C0.total_live), L(`目錄共 ${fmt(C0.total_catalog)} 筆(含已再入)`, `${fmt(C0.total_catalog)} in catalog incl. decayed`)));
    ky.push(kpi(L('運作中的衛星', 'Operational satellites'), fmt(C0.activePay), L(`酬載共 ${fmt(C0.byType.PAY)} 顆`, `${fmt(C0.byType.PAY)} payloads total`)));
    ky.push(kpi(L('碎片 + 火箭殘骸', 'Debris + rocket bodies'), fmt((C0.byType.DEB || 0) + (C0.byType['R/B'] || 0)), L(`碎片 ${fmt(C0.byType.DEB)} · 火箭 ${fmt(C0.byType['R/B'])}`, `debris ${fmt(C0.byType.DEB)} · rockets ${fmt(C0.byType['R/B'])}`), 'warn'));
    ky.push(kpi('Starlink', fmt(C0.constellations.Starlink), L('在軌顆數', 'in orbit')));
  }
  if (S) ky.push(kpi(L(`${Y} 年入軌發射`, `${Y} orbital launches`), fmt(S.total[Y] || 0), L(`${Y - 1} 年全年 ${fmt(S.total[Y - 1] || 0)} 次`, `${Y - 1}: ${fmt(S.total[Y - 1] || 0)} for the full year`)));
  ky.push(kpi(L('在太空的人', 'People in space'), fmt(ppl.length), L('依 Launch Library', 'per Launch Library')));
  ky.push(kpi(L('下一次發射', 'Next launch'), nextL[0] ? 'T-' + cd(Date.parse(nextL[0].net) - now) : '–', nextL[0] ? esc(nextL[0].name) : ''));
  ky.push(kpi(L('Kp 地磁指數', 'Kp index'), PD.kp ? PD.kp.kp.toFixed(1) : '–', PD.kp ? esc(kpText(PD.kp.kp)) : ''));
  ky.push(kpi(L('台灣的衛星', 'Taiwan satellites'), fmt(PE.taiwan?.sats?.length), L(`運作中 ${fmt(twOps)} 顆`, `${fmt(twOps)} operational`)));
  if (conj[0]) ky.push(kpi(L('最近的接近事件', 'Closest approach'), conj[0].range.toFixed(3) + ' km', esc(`${cleanName(conj[0].n1)} × ${cleanName(conj[0].n2)}`), 'warn'));
  const ins = insights();
  sec.push({ id: 'overview', nav: L('總覽', 'Overview'), h: L('總覽', 'Overview'), html:
    (ins.length ? `<section class="insbox"><h3>${L('重點整理', 'Highlights')}</h3><p class="sub">${L('依目前資料自動產生的幾個觀察', 'Observations generated from the current data')}</p><div class="insgrid">${ins.map((x, i) => `<div class="ins"><span class="n">${i + 1}</span><b>${esc(x.t)}</b><p>${esc(x.b)}</p></div>`).join('')}</div></section>` : '') +
    `<div class="kpis">${ky.join('')}</div>` });

  /* 發射 */
  const lc = [];
  if (S) {
    const owners = Object.entries(launchNations(S)).sort((a, b) => Object.values(b[1]).reduce((x, y) => x + y, 0) - Object.values(a[1]).reduce((x, y) => x + y, 0)).slice(0, 12);
    lc.push(dcard(L('歷年入軌發射次數', 'Orbital launches per year'), L('每年有多少次發射把東西送進軌道', 'How many launches put something into orbit each year'),
      `<div class="drow"><select id="dYsel"><option value="all">${L('全球', 'World')}</option>${owners.map(([k]) => `<option value="${esc(k)}" ${DB.yearSel === k ? 'selected' : ''}>${esc(pair(OWNERS, k))}</option>`).join('')}</select>
        <select id="dYrng"><option value="40">${L('近 40 年', 'Last 40 years')}</option><option value="0">${L('全部(1957 起)', 'All (since 1957)')}</option></select></div><canvas class="dcv" id="dcYear"></canvas>`, 'w2',
      L('依 CelesTrak SATCAT:同一次發射只算一次,不含沒進入軌道的失敗發射;今年尚未結束。', 'From CelesTrak SATCAT: one count per launch; failures that never reached orbit are excluded; this year is not over.')));
  }
  if (C0) lc.push(dcard(L('歷年新增的人造物件', 'New objects per year'), L('依類型堆疊,含已再入的物件', 'Stacked by type, including decayed objects'),
    '<canvas class="dcv" id="dcNew"></canvas>' + legend([{ label: L('酬載', 'Payload'), value: C0.byType.PAY, color: '#4c9bff' }, { label: L('火箭本體', 'Rocket body'), value: C0.byType['R/B'], color: '#f5a524' }, { label: L('碎片', 'Debris'), value: C0.byType.DEB, color: '#ef5350' }]), 'w2',
    L('圖例數字為目前仍在軌的數量。紅色尖峰多半是反衛星試驗或相撞的碎片,歸在原衛星的發射年份(例如 1999 風雲一號 C、1993 宇宙 2251、1982 宇宙 1408)。', 'Legend numbers are objects still in orbit. Red spikes are mostly debris from ASAT tests or collisions, counted under the parent satellite\'s launch year (e.g. 1999 Fengyun-1C, 1993 Cosmos 2251, 1982 Cosmos 1408).')));
  if (S) {
    const sites = Object.entries(S.bySite).filter(([k]) => k !== 'UNK').map(([k, v]) => [k, Object.values(v).reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]).slice(0, 12);
    lc.push(dcard(L('各發射場累計入軌發射', 'All-time orbital launches by site'), L('1957 年至今', 'Since 1957'), hbars(sites.map(([k, v]) => ({ label: pair(LSITES, k), value: v, color: 'var(--warn)' })))));
    const thisY = Object.entries(launchNations(S)).map(([k, v]) => [k, v[Y] || 0]).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).slice(0, 10);
    lc.push(dcard(L(`${Y} 年各國入軌發射`, `${Y} orbital launches by country`), L('今年到目前為止,依發射場所屬國家計算', 'Year to date, by the country running the launch site'), hbars(thisY.map(([k, v]) => ({ label: pair(OWNERS, k), value: v, color: 'var(--good)' })))));
  }
  const prev = launches.previous.filter((l) => !/^(Go|TBC|TBD|Hold|In Flight)$/i.test(l.status?.abbrev || ''));   // 還沒有結果的不列入成功率
  if (prev.length) {
    const st = {}; prev.forEach((l) => { const k = llStatus(l.status); st[k] = (st[k] || 0) + 1; });
    const ok = prev.filter((l) => l.status?.abbrev === 'Success').length, okName = llStatus({ abbrev: 'Success', name: 'Launch Successful' });
    const provs = {}; launches.upcoming.forEach((l) => { const p = l.launch_service_provider || {}, k = LSP_NAME[p.abbrev] ? tx(...LSP_NAME[p.abbrev]) : p.name || p.abbrev || '?'; provs[k] = (provs[k] || 0) + 1; });
    lc.push(dcard(L('近期發射結果', 'Recent launch outcomes'), L(`最近 ${prev.length} 次發射`, `Last ${prev.length} launches`), `<div class="big">${pct(ok, prev.length)}%<small> ${L('成功', 'success')}</small></div>` +
      hbars(Object.entries(st).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, color: k === okName ? 'var(--good)' : 'var(--bad)' })))));
    lc.push(dcard(L('即將發射:各發射服務商', 'Upcoming launches by provider'), L('目前排程中的發射', 'Currently scheduled launches'), hbars(Object.entries(provs).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k, value: v, color: '#4dd0e1' })))));
    lc.push(dcard(L('發射時間表', 'Launch schedule'), L('點一列可回到地球並開啟該次發射', 'Click a row to return to the globe and open that launch'),
      `<table class="dt">${nextL.slice(0, 8).map((l) => `<tr data-l="${esc(l.id)}"><td>${esc(new Date(l.net).toLocaleString(locale(), { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td><td>${esc(l.name)}</td><td>${esc(l._site ? pick(l._site, 'name') : (l.pad?.name || ''))}</td></tr>`).join('')}</table>`, 'w2'));
  }
  if (lc.length) sec.push({ id: 'launch', nav: L('發射', 'Launches'), h: L('發射', 'Launches'), html: `<div class="dgrid">${lc.join('')}</div>` });

  /* 軌道 */
  const oc = [];
  if (C0) {
    oc.push(dcard(L('在軌物件的組成', 'What is in orbit'), L('運作中、已停止、火箭本體與碎片', 'Working, inactive, rocket bodies and debris'), '<canvas class="dcv sm" id="dcType"></canvas><div id="dTypeLg"></div>'));
    oc.push(dcard(L('巨型星座', 'Mega-constellations'), L('各星座目前在軌的顆數', 'Satellites currently in orbit'), hbars(Object.entries(C0.constellations).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v })))));
    oc.push(dcard(L('在軌物件的平均高度分布', 'Altitude distribution'), L('橫軸是對數刻度', 'Log-scaled x-axis'),
      '<canvas class="dcv" id="dcAlt"></canvas><div class="dlg"><span><i style="background:#4c9bff"></i>' + L('酬載', 'Payloads') + '</span><span><i style="background:#ef5350"></i>' + L('碎片與火箭', 'Debris & rockets') + '</span></div>', 'w2',
      L('可以看到 550 km 附近的星鏈、約 800 km 的太陽同步軌道、20,200 km 的導航衛星、35,786 km 的同步軌道。', 'Peaks: Starlink near 550 km, sun-synchronous near 800 km, navigation satellites at 20,200 km, geostationary at 35,786 km.')));
    oc.push(dcard(L('軌道傾角分布', 'Inclination distribution'), L('每 2° 一格', 'Per 2° bin'), '<canvas class="dcv" id="dcInc"></canvas>', 'w2', L('0° 附近是同步軌道;約 53° 是星鏈;約 98° 是太陽同步軌道。', '0° ≈ geostationary; ~53° Starlink; ~98° sun-synchronous.')));
    const center = Object.entries(C0.byCenter).filter(([k]) => k !== 'EA').sort((a, b) => b[1] - a[1]);
    oc.push(dcard(L('不在地球軌道上的人造物件', 'Human-made objects not orbiting Earth'), L('探測器、火箭末級與其他殘骸', 'Probes, upper stages and other debris'),
      hbars(center.map(([k, v]) => ({ label: (CENTER_NAME[k] || [k, k])[lang === 'zh' ? 0 : 1], value: v, color: '#b388ff' }))),
      'w2', L(`共 ${fmt(center.reduce((a, [, v]) => a + v, 0))} 個。可在「太陽系」模式中查看。`, `${fmt(center.reduce((a, [, v]) => a + v, 0))} objects. See them in the solar system mode.`)));
  }
  if (oc.length) sec.push({ id: 'orbit', nav: L('軌道', 'Orbit'), h: L('軌道', 'Orbit'), html: `<div class="dgrid">${oc.join('')}</div>` });

  /* 國家 */
  if (C0) {
    const owners = Object.entries(C0.byOwner).filter(([k]) => k !== 'UNK').sort((a, b) => b[1][0] - a[1][0]).slice(0, 16);
    sec.push({ id: 'country', nav: L('國家', 'Countries'), h: L('國家', 'Countries'), html: `<div class="dgrid">${dcard(L('各國 / 組織運作中的衛星', 'Operational satellites by country / owner'), L('數字為「運作中 / 在軌酬載總數」', 'Numbers: operational / payloads in orbit'),
      hbars(owners.map(([k, v]) => ({ label: pair(OWNERS, k), value: v[0], text: `${fmt(v[0])} / ${fmt(v[1])}` }))), 'w2')}</div>` });
  }

  /* 太空 */
  const sc = [];
  if (PD.kpRows?.length) sc.push(dcard(L('Kp 地磁指數', 'Kp index'), L('近幾天,每 3 小時一筆', 'Recent days, one value every 3 hours'), '<canvas class="dcv sm" id="dcKp"></canvas>', '', L('≥ 5 表示磁暴,極光會往低緯度擴大。', '≥ 5 is a geomagnetic storm; aurora extends to lower latitudes.')));
  if (ppl.length) {
    const ag = {}; ppl.forEach((p) => { const k = p.agency_abbrev || p.agency || '?'; ag[k] = (ag[k] || 0) + 1; });
    const top = ppl.slice().sort((a, b) => isoDays(b.time_in_space) - isoDays(a.time_in_space)).slice(0, 5);
    sc.push(dcard(L('在太空的人', 'People in space'), L('依所屬機構,以及累計在太空最久的五位', 'By agency, and the five with the most time in space'), hbars(Object.entries(ag).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, color: '#f48fb1' }))) +
      `<table class="dt">${top.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.agency_abbrev || '')}</td><td>${esc(t('astro_days', { n: isoDays(p.time_in_space) }))}</td></tr>`).join('')}</table>`));
  }
  if (conj.length) sc.push(dcard(L('相撞預警', 'Close approaches'), L('預測最靠近的物件(不含星鏈互相接近)', 'Predicted closest pairs (Starlink-to-Starlink excluded)'),
    `<table class="dt">${conj.slice(0, 7).map((e) => `<tr><td>${esc(cleanName(e.n1))} × ${esc(cleanName(e.n2))}</td><td>${e.range.toFixed(3)} km</td><td>${esc(new Date(e.tca).toLocaleString(locale(), { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td></tr>`).join('')}</table>`, 'w2',
    L('SOCRATES 只用公開 TLE 估算,誤差很大,僅供參考。', 'SOCRATES uses only public TLEs; large uncertainty, for reference only.')));
  if (sc.length) sec.push({ id: 'space', nav: L('太空', 'Space'), h: L('太空', 'Space'), html: `<div class="dgrid">${sc.join('')}</div>` });

  /* 深空(太陽系模式的任務資料) */
  const ms = DB.ms || [];
  if (ms.length) {
    const cnt = (fn) => { const c = {}; ms.forEach((m) => fn(m).forEach((k) => (c[k] = (c[k] || 0) + 1))); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
    const act = ms.filter((m) => m.status === 'active').length, far = dashFar();
    const st = cnt((m) => [m.state]).slice(0, 10), stAct = {}; ms.forEach((m) => { if (m.status === 'active') stAct[m.state] = (stAct[m.state] || 0) + 1; });
    const tg = cnt((m) => [...new Set((m.targets || []).map((t) => t.body))]).slice(0, 10);
    const dec = {}; ms.forEach((m) => { const d = Math.floor(+m.launch.slice(0, 4) / 10) * 10; dec[d] = (dec[d] || 0) + 1; });
    const dc = [];
    dc.push(`<div class="kpis" style="grid-column:1/-1">${kpi(L('深空任務', 'Deep-space missions'), fmt(ms.length), L('離開地球軌道的任務', 'Beyond Earth orbit'))}${kpi(L('仍在運作', 'Still active'), fmt(act), L('依查證結果', 'per verification'))}${kpi(L('有即時位置', 'Live position'), fmt(Object.keys(DB.eph || {}).length), 'JPL Horizons')}${far[0] ? kpi(L('最遠的人造物', 'Farthest object'), far[0].au.toFixed(1) + ' AU', esc(L(far[0].m.name_zh || far[0].m.name, far[0].m.name))) : ''}</div>`);
    dc.push(dcard(L('各國 / 組織的深空任務', 'Deep-space missions by country'), L('數字為「運作中 / 全部」', 'operational / total'),
      hbars(st.map(([k, n]) => ({ label: L(SOL_STATE_ZH[k] || k, k), value: n, text: `${stAct[k] || 0} / ${n}`, color: '#7c8cff' })))));
    dc.push(dcard(L('目標天體', 'Targets'), L('一個任務可能有多個目標', 'A mission may have several targets'), hbars(tg.map(([k, n]) => ({ label: solTgtName(k), value: n, color: '#f5a524' })))));
    dc.push(dcard(L('各年代發射的深空任務', 'Deep-space launches by decade'), '', hbars(Object.keys(dec).sort().map((d) => ({ label: d + 's', value: dec[d], color: '#3ecf8e' })))));
    if (far.length) dc.push(dcard(L('離太陽最遠的人造物(現在)', 'Farthest from the Sun (now)'), L('點一下在太陽系中查看', 'Click to view in the solar system'),
      `<table class="dt">${far.slice(0, 8).map((f) => `<tr data-sol="${esc(f.m.launch_tag)}"><td>${esc(L(f.m.name_zh || f.m.name, f.m.name))}</td><td>${f.au.toFixed(1)} AU</td><td>${solLight(f.au * AU_KM)}</td></tr>`).join('')}</table>`, 'w2',
      L('右欄為光從太陽走到那裡的時間。', 'Last column: light travel time from the Sun.')));
    sec.push({ id: 'deep', nav: L('深空', 'Deep space'), h: L('深空任務', 'Deep space'), html: `<div class="dgrid">${dc.join('')}</div><p style="margin-top:12px"><button class="dbtn" id="dSolar">${ic('planet')} ${L('打開太陽系模式', 'Open the solar system')}</button></p>` });
  }

  /* 台灣 */
  const tw = (PE.taiwan?.sats || []).slice().sort((a, b) => b.launch.localeCompare(a.launch));
  if (tw.length) sec.push({ id: 'taiwan', nav: L('台灣', 'Taiwan'), h: L('台灣', 'Taiwan'), html: `<div class="dgrid">${dcard(L('台灣的衛星', 'Taiwan satellites'), L(`共 ${tw.length} 顆在軌,其中 ${twOps} 顆運作中`, `${tw.length} in orbit, ${twOps} operational`),
    `<table class="dt">${tw.slice(0, 10).map((s) => `<tr><td>${esc(s.name)}</td><td>${esc(s.launch)}</td><td>${esc(t(s.ops === '+' ? 'tw_ops' : 'tw_nonops'))}</td></tr>`).join('')}</table>`, 'w2', L('依 CelesTrak SATCAT(擁有者為台灣);完整清單與在地球上顯示,請看左側「更多 → 台灣專區」。', 'From CelesTrak SATCAT (owner: Taiwan); see More → Taiwan on the left for the full list.'))}</div>` });
  return sec;
}

const DASH_NOTES = {
  overview: ['重點整理由下方數據自動產生。在軌物件來自 CelesTrak SATCAT(每天更新);年份以 UTC 計。', 'Highlights are generated from the data below. Objects in orbit come from CelesTrak SATCAT (daily); years are UTC.'],
  launch: ['一次發射不管帶幾顆衛星都只算一次;沒進入軌道的失敗發射不在 CelesTrak 目錄裡,所以不計入。', 'One count per launch however many satellites it carried; launches that failed to reach orbit are not in the CelesTrak catalog and are not counted.'],
  orbit: ['在軌物件 = 目錄中尚未再入大氣的物件;高度為近地點與遠地點的平均。', 'In orbit = catalogued objects that have not re-entered; altitude is the mean of perigee and apogee.'],
  country: ['依目錄的「擁有者」代碼分類;國際組織(例如歐洲太空總署)單獨列出。', 'Grouped by the catalog owner code; international organisations are listed separately.'],
  space: ['Kp 指數來自 NOAA SWPC;接近事件是 CelesTrak SOCRATES 依公開軌道資料的估算,不代表會相撞。', 'Kp from NOAA SWPC; close approaches are SOCRATES estimates from public orbit data, not collision predictions.'],
  deep: ['277 個深空任務;運作狀態依查證報告(65 筆有網頁引文驗證);距離來自 JPL Horizons 星曆。', '277 deep-space missions; status per the verification report (65 verified by quoted sources); distances from JPL Horizons.'],
  taiwan: ['目錄中擁有者為台灣的物件。', 'Catalog objects whose owner is Taiwan.'],
};
function dashHtml() {
  const sec = dashSections(), mob = dashMob();
  if (!sec.some((s) => s.id === DB.tab)) DB.tab = 'overview';
  const cur = sec.findIndex((s) => s.id === DB.tab), nx = sec[(cur + 1) % sec.length], upd = DB.cat?.updated ? new Date(DB.cat.updated).toLocaleString(locale(), { hour12: false }) : '–';
  return `<header class="dtop"><div class="dtitle"><h1>${L('衛星與太空數據儀表板', 'Satellite & space data dashboard')}</h1>
      <p>${L('目錄統計更新於', 'Catalog stats updated')} ${esc(upd)} · ${L('資料:CelesTrak、Launch Library 2、NOAA SWPC', 'Data: CelesTrak, Launch Library 2, NOAA SWPC')}</p></div>
    <nav class="dnav">${sec.map((s) => `<a data-go="${s.id}">${esc(s.nav)}</a>`).join('')}</nav>
    <div class="dacts"><button class="dbtn" id="dTheme" title="${esc(t('theme_title'))}">${ic('theme')}</button><button class="dbtn" id="dBack">${ic('globe')}<span>${L('回到地球', 'Back to globe')}</span></button></div></header>
    <main class="dwrap">${sec.map((s) => `<section class="dsec${mob && s.id !== DB.tab ? ' hidden' : ''}" id="d-${s.id}"><h2>${esc(s.h)}</h2>${DASH_NOTES[s.id] ? `<p class="dnote">${ic('info', 'tiny')} ${esc(L(...DASH_NOTES[s.id]))}</p>` : ''}${s.html}</section>`).join('')}${mob ? `<button type="button" class="dnext" id="dNext" data-go="${nx.id}"><small>${L('下一類', 'Next')}</small><b>${esc(nx.h)}</b></button>` : ''}</main>`;
}
/* 切換分類(手機)。整頁重畫:canvas 要在看得見時才量得到寬度 */
function dashTab(id) {
  DB.tab = id; hideTip(); renderDash(false); DB.el.scrollTop = 0; scheduleHash();
}

function dashDraw() {
  const C0 = DB.cat, S = PC.stats, Y = new Date().getUTCFullYear(), th = chartTheme();
  if (S && $('#dcYear')) {
    const sel = $('#dYsel'), rg = $('#dYrng');
    rg.value = String(DB.yearRange);
    const draw = () => {
      DB.yearSel = sel.value; DB.yearRange = +rg.value;
      drawBars($('#dcYear'), DB.yearSel === 'all' ? S.total : launchNations(S)[DB.yearSel] || {}, DB.yearRange ? Y - DB.yearRange + 1 : 1957, Y);
    };
    sel.onchange = draw; rg.onchange = draw; draw();
  }
  if (C0) {
    const years = []; for (let y = 1957; y <= Y; y++) years.push(y);
    drawStack($('#dcNew'), years, [0, 1, 2].map((k) => years.map((y) => C0.byYear[y]?.[k] || 0)), ['#4c9bff', '#f5a524', '#ef5350'], [L('酬載', 'Payload'), L('火箭本體', 'Rocket body'), L('碎片', 'Debris')], (i) => (years[i] % 10 === 0 ? String(years[i]) : ''));
    const lab = C0.altEdges.slice(0, -1).map((e, i) => `${fmt(e)}–${fmt(C0.altEdges[i + 1])} km`), marks = [200, 500, 1000, 2000, 5000, 20000, 36000, 100000];
    drawStack($('#dcAlt'), lab, [C0.altPay, C0.altOther], ['#4c9bff', '#ef5350'], [L('酬載', 'Payloads'), L('碎片與火箭', 'Debris & rockets')], (i) => {
      const m = marks.find((v) => C0.altEdges[i] <= v && v < C0.altEdges[i + 1]); return m ? (m >= 1000 ? m / 1000 + 'k' : String(m)) : '';
    });
    drawStack($('#dcInc'), C0.incPay.map((_, i) => `${i * 2}–${i * 2 + 2}°`), [C0.incPay, C0.incOther], ['#4c9bff', '#ef5350'], [L('酬載', 'Payloads'), L('碎片與火箭', 'Debris & rockets')], (i) => (i % 15 === 0 ? i * 2 + '°' : ''));
    const parts = [{ label: L('運作中酬載', 'Operational payloads'), value: C0.activePay, color: '#3ecf8e' }, { label: L('已停止的酬載', 'Inactive payloads'), value: Math.max(0, C0.byType.PAY - C0.activePay), color: '#4c9bff' },
      { label: L('火箭本體', 'Rocket bodies'), value: C0.byType['R/B'], color: '#f5a524' }, { label: L('碎片', 'Debris'), value: C0.byType.DEB, color: '#ef5350' }];
    drawDonut($('#dcType'), parts, { big: fmt(C0.total_live), small: L('在軌物件', 'objects') });
    if ($('#dTypeLg')) $('#dTypeLg').innerHTML = legend(parts);
  }
  if ($('#dcKp') && PD.kpRows) {
    const rows = PD.kpRows.slice(-40), cv = $('#dcKp'), { g, W, H } = setupCanvas(cv), n = rows.length, pl = 30, pb = 22, pt = 10, bw = (W - pl - 6) / n, ih = H - pt - pb;
    g.font = '12px Inter,"Noto Sans TC",sans-serif'; g.fillStyle = th.text; g.strokeStyle = th.grid; g.textBaseline = 'middle';
    for (let v = 0; v <= 9; v += 3) { const y = pt + ih - (v / 9) * ih; g.beginPath(); g.moveTo(pl, y); g.lineTo(W - 6, y); g.stroke(); g.textAlign = 'right'; g.fillText(String(v), pl - 7, y); }
    rows.forEach((r, i) => { const k = +r.Kp, h = (k / 9) * ih; g.fillStyle = k >= 5 ? '#ef5350' : k >= 4 ? '#f5a524' : '#3ecf8e'; g.fillRect(pl + i * bw + 0.5, pt + ih - Math.max(h, 1), Math.max(1, bw - 1.5), Math.max(h, 1)); });
    g.fillStyle = th.text; g.textAlign = 'center'; g.textBaseline = 'top';
    rows.forEach((r, i) => { if (r.time_tag.slice(11, 13) === '00' && i % 2 === 0) g.fillText(r.time_tag.slice(5, 10), pl + (i + 0.5) * bw, pt + ih + 6); });
    chartHover(cv, { pl, bw, n, pt, ih }, (k) => { const v = +rows[k].Kp; return { title: rows[k].time_tag.replace('T', ' ') + ' UTC', rows: [{ color: v >= 5 ? '#ef5350' : v >= 4 ? '#f5a524' : '#3ecf8e', label: 'Kp', value: v.toFixed(2) + ' · ' + kpText(v) }] }; });
  }
  $$('#dash .dt tr[data-l]').forEach((tr) => (tr.onclick = () => { const l = launchById[tr.dataset.l]; if (l) { closeDash(); if (l._site) flyToSite(l._site, true); showLaunchPanel(l); } }));
  $('#dBack').onclick = closeDash;
  $$('#dash .dt tr[data-sol]').forEach((tr) => (tr.onclick = () => { closeDash(); solOpenMission(tr.dataset.sol); }));
  if ($('#dSolar')) $('#dSolar').onclick = () => { closeDash(); solOpen(); };
  $('#dTheme').onclick = toggleTheme;
  $$('#dash .dnav a').forEach((a) => (a.onclick = () => { if (dashMob()) { dashTab(a.dataset.go); return; } const el = $('#d-' + a.dataset.go); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  if ($('#dNext')) $('#dNext').onclick = (e) => dashTab(e.currentTarget.dataset.go);
  spy();
}
function spy() {
  const el = DB.el, secs = Array.from($$('#dash .dsec')), links = Array.from($$('#dash .dnav a'));
  if (dashMob()) {
    el.onscroll = null;
    links.forEach((a) => { const on = a.dataset.go === DB.tab; a.classList.toggle('active', on); if (on) { a.setAttribute('aria-current', 'true'); const n = a.parentElement; n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; } });
    return;
  }
  const upd = () => {
    let cur = secs[0]?.id;
    secs.forEach((s) => { if (s.getBoundingClientRect().top < 140) cur = s.id; });
    links.forEach((a) => a.classList.toggle('active', 'd-' + a.dataset.go === cur));
  };
  el.onscroll = upd; upd();
}

function renderDash(keepScroll) {
  const el = DB.el, sc = el.scrollTop;
  el.innerHTML = dashHtml();
  dashDraw();
  if (keepScroll) el.scrollTop = sc;
}
async function openDash(tab) {
  DB.tab = tab || 'overview';
  if (!DB.el) { DB.el = document.createElement('div'); DB.el.id = 'dash'; document.body.appendChild(DB.el); }
  DB.open = true;
  DB.el.classList.remove('hidden');
  DB.el.innerHTML = `<div class="dloading">${esc(t('loading'))}</div>`;
  $('#cesiumContainer').style.visibility = 'hidden';
  viewer.useDefaultRenderLoop = false;        // 儀表板開著時不用渲染地球,省效能
  await loadDashData();
  if (!DB.open) return;
  renderDash(false);
  if (!dashMob() && DB.tab !== 'overview') $('#d-' + DB.tab)?.scrollIntoView({ block: 'start' });
  clearInterval(DB.timer);
  DB.timer = setInterval(() => { if (DB.open) renderDash(true); }, 60e3);
  scheduleHash();
}
function closeDash() {
  if (!DB.open) return;
  DB.open = false;
  clearInterval(DB.timer);
  DB.el.classList.add('hidden');
  $('#cesiumContainer').style.visibility = '';
  viewer.useDefaultRenderLoop = true;
  viewer.resize();
  scheduleHash();
}
const dashOpen = () => DB.open;
function dashLangChanged() { if (DB.open && DB.cat) renderDash(true); }
function initDash() {
  $('#dashBtn').onclick = () => (DB.open ? closeDash() : openDash());
  $('#themeBtn').onclick = toggleTheme;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && DB.open) closeDash(); });
  let w0 = innerWidth, rt = 0;      // 視窗變寬變窄或手機轉向:圖表是依寬度畫的,要重畫才不會被拉伸(只看寬度,手機網址列收放不算)
  addEventListener('resize', () => { if (innerWidth === w0) return; w0 = innerWidth; clearTimeout(rt); rt = setTimeout(() => { if (DB.open && DB.cat) renderDash(true); }, 200); });
}
