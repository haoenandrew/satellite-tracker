/* 數據儀表板:點標題旁的 📊 打開,整個畫面換成圖表頁(地球與衛星追蹤畫面暫停並隱藏),Esc 或「回到地球」關閉。
 * 資料:data/catalog_stats.json(整個 SATCAT 目錄的統計)、launch_stats.json、launches.json、astronauts.json、
 *      以及 gpdata 分支的相撞預警、台灣衛星,和 NOAA Kp 指數。全部來自已經載入的資料,不另外打 API。
 */
'use strict';

const DB = { open: false, el: null, cat: null, timer: null, yearSel: 'all', yearRange: 40 };
const L = (zh, en) => (lang === 'zh' ? zh : en);
const fmt = (n) => (n == null || isNaN(n) ? '–' : Number(n).toLocaleString(locale()));
const TYPE_ZH = { PAY: '酬載(衛星)', 'R/B': '火箭本體', DEB: '碎片', UNK: '未知' };
const CENTER_NAME = {
  SU: ['繞太陽(行星際)', 'Sun (interplanetary)'], MO: ['繞月球', 'Moon'], EM: ['地月系統', 'Earth–Moon system'], MA: ['繞火星', 'Mars'], VE: ['繞金星', 'Venus'],
  EL1: ['日地 L1 點', 'Sun–Earth L1'], EL2: ['日地 L2 點', 'Sun–Earth L2'], SS: ['逃出太陽系軌道', 'Solar-system escape'], JU: ['繞木星', 'Jupiter'], ME: ['繞水星', 'Mercury'],
};

async function loadDashData() {
  if (!DB.cat) DB.cat = await loadData('catalog_stats');
  if (!PC.stats) PC.stats = await loadData('launch_stats');
}

/* ---------- 小圖表工具 ---------- */
function hbars(rows, opt = {}) {
  const max = Math.max(1e-9, ...rows.map((r) => r.value));
  return `<div class="hbs">${rows.map((r) => `<div class="hb"><span class="l" title="${esc(r.label)}">${esc(r.label)}</span><span class="b"><i style="width:${Math.max(1, (r.value / max) * 100).toFixed(1)}%;background:${r.color || 'var(--acc)'}"></i></span><span class="v">${esc(r.text ?? fmt(r.value))}</span></div>`).join('')}</div>`;
}
function setupCanvas(cv) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 360, H = cv.clientHeight || 190;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  return { g, W, H };
}
function drawStack(cv, labels, series, colors, names, xl) {
  if (!cv) return;
  const { g, W, H } = setupCanvas(cv), n = labels.length;
  const tot = labels.map((_, i) => series.reduce((a, s) => a + (s[i] || 0), 0));
  const max = Math.max(1, ...tot), step = niceStep(max / 4), top = Math.ceil(max / step) * step;
  const pl = 42, pb = 20, pt = 8, pr = 6, iw = W - pl - pr, ih = H - pt - pb, bw = iw / n;
  g.font = '11px sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#8fa0c0'; g.strokeStyle = 'rgba(255,255,255,.08)';
  for (let v = 0; v <= top + 1e-9; v += step) {
    const y = pt + ih - (v / top) * ih; g.beginPath(); g.moveTo(pl, y); g.lineTo(W - pr, y); g.stroke(); g.textAlign = 'right'; g.fillText(fmt(v), pl - 5, y);
  }
  for (let i = 0; i < n; i++) {
    let y = pt + ih;
    series.forEach((s, k) => { const h = ((s[i] || 0) / top) * ih; g.fillStyle = colors[k]; g.fillRect(pl + i * bw + 0.3, y - h, Math.max(1, bw - 0.6), h); y -= h; });
  }
  g.fillStyle = '#8fa0c0'; g.textAlign = 'center'; g.textBaseline = 'top';
  let lastX = -99;
  for (let i = 0; i < n; i++) { const s = xl(i); if (s) { const x = pl + (i + 0.5) * bw; if (x - lastX > 34) { g.fillText(s, x, pt + ih + 4); lastX = x; } } }
  cv.onmousemove = (e) => { const i = Math.floor((e.clientX - cv.getBoundingClientRect().left - pl) / bw); cv.title = i >= 0 && i < n ? `${labels[i]}\n` + series.map((s, k) => `${names[k]}: ${fmt(s[i] || 0)}`).join('\n') : ''; };
}
function drawDonut(cv, parts, center) {
  if (!cv) return;
  const { g, W, H } = setupCanvas(cv), tot = parts.reduce((a, p) => a + p.value, 0) || 1, r = Math.min(W, H) / 2 - 6, cx = W / 2, cy = H / 2;
  let a0 = -Math.PI / 2;
  parts.forEach((p) => { const a1 = a0 + (p.value / tot) * Math.PI * 2; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.arc(cx, cy, r * 0.62, a1, a0, true); g.closePath(); g.fillStyle = p.color; g.fill(); a0 = a1; });
  g.fillStyle = '#e8ecf4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 20px sans-serif'; g.fillText(center.big, cx, cy - 6);
  g.fillStyle = '#8fa0c0'; g.font = '11px sans-serif'; g.fillText(center.small, cx, cy + 14);
}
const legend = (parts) => `<div class="dlg">${parts.map((p) => `<span><i style="background:${p.color}"></i>${esc(p.label)} <b>${fmt(p.value)}</b></span>`).join('')}</div>`;
const kpi = (label, value, sub, cls = '') => `<div class="kpi ${cls}"><small>${esc(label)}</small><b>${value}</b><i>${sub || ''}</i></div>`;
const dcard = (title, body, cls = '', note = '') => `<section class="dc ${cls}"><h3>${esc(title)}</h3>${body}${note ? `<p class="dn">${esc(note)}</p>` : ''}</section>`;

/* ---------- 內容 ---------- */
function dashHtml() {
  const C0 = DB.cat, S = PC.stats, Y = new Date().getUTCFullYear(), cards = [];
  const now = Date.now();
  const nextL = launches.upcoming.filter((l) => l.net && Date.parse(l.net) > now).sort((a, b) => Date.parse(a.net) - Date.parse(b.net));
  const ppl = (PC.astro?.people || []).filter((p) => !/^(Starman|Laika)$/i.test(p.name) && p.agency_abbrev !== 'CCCP');
  const conj = (PE.conj?.events || []).filter((e) => Date.parse(e.tca) > now && +e.id1 < 100000 && +e.id2 < 100000);
  const cd = (ms) => { const m = Math.floor(ms / 60000); return `${Math.floor(m / 1440)}${t('d')} ${Math.floor((m % 1440) / 60)}${t('h')} ${m % 60}${t('m')}`; };

  // KPI
  const ky = [];
  if (C0) {
    ky.push(kpi(L('在軌追蹤物件', 'Tracked objects in orbit'), fmt(C0.total_live), L(`目錄共 ${fmt(C0.total_catalog)} 筆(含已再入)`, `${fmt(C0.total_catalog)} in catalog incl. decayed`)));
    ky.push(kpi(L('運作中的衛星', 'Operational satellites'), fmt(C0.activePay), L(`酬載共 ${fmt(C0.byType.PAY)} 顆`, `${fmt(C0.byType.PAY)} payloads total`)));
    ky.push(kpi(L('碎片 + 火箭殘骸', 'Debris + rocket bodies'), fmt((C0.byType.DEB || 0) + (C0.byType['R/B'] || 0)), L(`碎片 ${fmt(C0.byType.DEB)} · 火箭 ${fmt(C0.byType['R/B'])}`, `debris ${fmt(C0.byType.DEB)} · rockets ${fmt(C0.byType['R/B'])}`), 'warn'));
    ky.push(kpi('Starlink', fmt(C0.constellations.Starlink), L('在軌顆數', 'in orbit')));
  }
  if (S) {
    const a = S.total[Y] || 0, b = S.total[Y - 1] || 0;
    ky.push(kpi(L(`${Y} 年入軌發射`, `${Y} orbital launches`), fmt(a), L(`${Y - 1} 年全年 ${fmt(b)} 次`, `${Y - 1}: ${fmt(b)} for the full year`)));
  }
  ky.push(kpi(L('在太空的人', 'People in space'), fmt(ppl.length), L('依 Launch Library', 'per Launch Library')));
  ky.push(kpi(L('下一次發射', 'Next launch'), nextL[0] ? 'T-' + cd(Date.parse(nextL[0].net) - now) : '–', nextL[0] ? esc(nextL[0].name) : ''));
  ky.push(kpi(L('Kp 地磁指數', 'Kp index'), PD.kp ? PD.kp.kp.toFixed(1) : '–', PD.kp ? esc(kpText(PD.kp.kp)) : ''));
  ky.push(kpi(L('台灣的衛星', 'Taiwan satellites'), fmt(PE.taiwan?.sats?.length), L(`運作中 ${fmt((PE.taiwan?.sats || []).filter((s) => s.ops === '+').length)} 顆`, `${fmt((PE.taiwan?.sats || []).filter((s) => s.ops === '+').length)} operational`)));
  if (conj[0]) ky.push(kpi(L('最近的接近事件', 'Closest approach'), conj[0].range.toFixed(3) + ' km', esc(`${cleanName(conj[0].n1)} × ${cleanName(conj[0].n2)}`), 'warn'));

  // 歷年入軌發射
  if (S) {
    const owners = Object.entries(S.byOwner).filter(([k]) => k !== 'UNK').sort((a, b) => Object.values(b[1]).reduce((x, y) => x + y, 0) - Object.values(a[1]).reduce((x, y) => x + y, 0)).slice(0, 12);
    cards.push(dcard(L('歷年入軌發射次數', 'Orbital launches per year'),
      `<div class="drow"><select id="dYsel"><option value="all">${L('全球', 'World')}</option>${owners.map(([k]) => `<option value="${esc(k)}" ${DB.yearSel === k ? 'selected' : ''}>${esc(pair(OWNERS, k))}</option>`).join('')}</select>
        <select id="dYrng"><option value="40">${L('近 40 年', 'Last 40 years')}</option><option value="0">${L('全部(1957 起)', 'All (since 1957)')}</option></select></div>
       <canvas class="dcv" id="dcYear"></canvas>`, 'w2', L('依 CelesTrak SATCAT:同一次發射只算一次,不含沒進入軌道的失敗發射;今年尚未結束。', 'From CelesTrak SATCAT: one count per launch; failures that never reached orbit are excluded; this year is not over.')));
  }
  if (C0) {
    cards.push(dcard(L('歷年新增的人造物件(依類型)', 'New objects per year (by type)'), '<canvas class="dcv" id="dcNew"></canvas>' + legend([
      { label: TYPE_ZH.PAY, value: C0.byType.PAY, color: '#4fc3f7' }, { label: TYPE_ZH['R/B'], value: C0.byType['R/B'], color: '#ffb74d' }, { label: TYPE_ZH.DEB, value: C0.byType.DEB, color: '#ef5350' }].map((p) => ({ ...p, label: lang === 'zh' ? p.label : ({ PAY: 'Payload', 'R/B': 'Rocket body', DEB: 'Debris' })[Object.keys(TYPE_ZH).find((k) => TYPE_ZH[k] === p.label)] }))),
      'w2', L('依物件的發射年份統計(含已再入的);圖例數字為目前仍在軌的數量。紅色尖峰多半是反衛星試驗或相撞的碎片,歸在原衛星的發射年份(例如 1999 風雲一號 C、1993 宇宙 2251、1982 宇宙 1408)。', 'By launch year of the object (incl. decayed); legend numbers are objects still in orbit. Red spikes are mostly debris from ASAT tests or collisions, counted under the parent satellite\'s launch year (e.g. 1999 Fengyun-1C, 1993 Cosmos 2251, 1982 Cosmos 1408).')));
    cards.push(dcard(L('在軌物件的組成', 'What is in orbit'), '<canvas class="dcv sm" id="dcType"></canvas><div id="dTypeLg"></div>'));
    cards.push(dcard(L('在軌物件的平均高度分布', 'Altitude distribution of objects in orbit'), '<canvas class="dcv" id="dcAlt"></canvas><div class="dlg"><span><i style="background:#4fc3f7"></i>' + L('酬載', 'Payloads') + '</span><span><i style="background:#ef5350"></i>' + L('碎片與火箭', 'Debris & rockets') + '</span></div>', 'w2',
      L('橫軸是對數刻度。可以看到 550 km 附近的星鏈、約 800 km 的太陽同步軌道、20,200 km 的導航衛星、35,786 km 的同步軌道。', 'Log x-axis. Peaks: Starlink near 550 km, sun-synchronous near 800 km, navigation satellites at 20,200 km, geostationary at 35,786 km.')));
    cards.push(dcard(L('軌道傾角分布', 'Inclination distribution'), '<canvas class="dcv" id="dcInc"></canvas>', '', L('0° 附近是同步軌道;約 53° 是星鏈;約 98° 是太陽同步軌道。', '0° ≈ geostationary; ~53° Starlink; ~98° sun-synchronous.')));
    const owners = Object.entries(C0.byOwner).filter(([k]) => k !== 'UNK').sort((a, b) => b[1][0] - a[1][0]).slice(0, 14);
    cards.push(dcard(L('各國 / 組織運作中的衛星', 'Operational satellites by country / owner'), hbars(owners.map(([k, v]) => ({ label: pair(OWNERS, k), value: v[0], text: `${fmt(v[0])} / ${fmt(v[1])}` }))), '', L('數字:運作中 / 在軌酬載總數。', 'Numbers: operational / payloads in orbit.')));
    cards.push(dcard(L('巨型星座在軌顆數', 'Mega-constellations in orbit'), hbars(Object.entries(C0.constellations).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v })))));
    const center = Object.entries(C0.byCenter).filter(([k]) => k !== 'EA').sort((a, b) => b[1] - a[1]);
    cards.push(dcard(L('不在地球軌道上的人造物件', 'Human-made objects not orbiting Earth'),
      hbars(center.map(([k, v]) => ({ label: (CENTER_NAME[k] || [k, k])[lang === 'zh' ? 0 : 1], value: v, color: '#ba68c8' }))) +
      `<p class="dn">${L(`共 ${fmt(center.reduce((a, [, v]) => a + v, 0))} 個(含探測器、火箭末級與其他殘骸)。完整太陽系視覺化的規劃在 PLAN-SOLAR.md。`, `${fmt(center.reduce((a, [, v]) => a + v, 0))} objects (probes, upper stages and other debris). The solar-system view is planned in PLAN-SOLAR.md.`)}</p>`));
  }
  if (S) {
    const sites = Object.entries(S.bySite).filter(([k]) => k !== 'UNK').map(([k, v]) => [k, Object.values(v).reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]).slice(0, 12);
    cards.push(dcard(L('各發射場累計入軌發射', 'All-time orbital launches by site'), hbars(sites.map(([k, v]) => ({ label: pair(LSITES, k), value: v, color: '#ffa726' })))));
    const thisY = Object.entries(S.byOwner).map(([k, v]) => [k, v[Y] || 0]).filter(([k, v]) => v && k !== 'UNK').sort((a, b) => b[1] - a[1]).slice(0, 10);
    cards.push(dcard(L(`${Y} 年各國 / 組織入軌發射`, `${Y} orbital launches by country / owner`), hbars(thisY.map(([k, v]) => ({ label: pair(OWNERS, k), value: v, color: '#81c784' })))));
  }
  // 發射資料
  const prev = launches.previous;
  if (prev.length) {
    const st = {}; prev.forEach((l) => { const k = llStatus(l.status); st[k] = (st[k] || 0) + 1; });
    const ok = prev.filter((l) => l.status?.abbrev === 'Success').length;
    const provs = {}; launches.upcoming.forEach((l) => { const k = l.launch_service_provider?.abbrev || l.launch_service_provider?.name || '?'; provs[k] = (provs[k] || 0) + 1; });
    cards.push(dcard(L('近期發射結果', 'Recent launch outcomes'), `<div class="big">${Math.round((ok / prev.length) * 100)}%<small> ${L(`成功(最近 ${prev.length} 次)`, `success (last ${prev.length})`)}</small></div>` +
      hbars(Object.entries(st).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, color: k === llStatus({ abbrev: 'Success', name: 'Success' }) ? '#66bb6a' : '#ef5350' })))));
    cards.push(dcard(L('即將發射:各發射服務商', 'Upcoming launches by provider'), hbars(Object.entries(provs).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k, value: v, color: '#4dd0e1' })))));
    cards.push(dcard(L('發射時間表', 'Launch schedule'), `<table class="dt">${nextL.slice(0, 8).map((l) => `<tr data-l="${esc(l.id)}"><td>${esc(new Date(l.net).toLocaleString(locale(), { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td><td>${esc(l.name)}</td><td>${esc(l._site ? pick(l._site, 'name') : (l.pad?.name || ''))}</td></tr>`).join('')}</table>`, 'w2'));
  }
  if (ppl.length) {
    const ag = {}; ppl.forEach((p) => { const k = p.agency_abbrev || p.agency || '?'; ag[k] = (ag[k] || 0) + 1; });
    const top = ppl.slice().sort((a, b) => isoDays(b.time_in_space) - isoDays(a.time_in_space)).slice(0, 5);
    cards.push(dcard(L('在太空的人', 'People in space'), hbars(Object.entries(ag).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, color: '#f48fb1' }))) +
      `<table class="dt">${top.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.agency_abbrev || '')}</td><td>${esc(t('astro_days', { n: isoDays(p.time_in_space) }))}</td></tr>`).join('')}</table>`, '', L('下方:這趟累計在太空最久的五位。', 'Below: the five with the most time in space.')));
  }
  if (PD.kpRows?.length) {
    cards.push(dcard(L('Kp 地磁指數(近幾天)', 'Kp index (recent days)'), '<canvas class="dcv" id="dcKp"></canvas>', '', L('每 3 小時一筆;≥ 5 表示磁暴,極光會往低緯度擴大。', 'One value per 3 hours; ≥ 5 is a geomagnetic storm, aurora extends to lower latitudes.')));
  }
  if (conj.length) {
    cards.push(dcard(L('相撞預警(最近的接近)', 'Closest predicted approaches'), `<table class="dt">${conj.slice(0, 7).map((e) => `<tr><td>${esc(cleanName(e.n1))} × ${esc(cleanName(e.n2))}</td><td>${e.range.toFixed(3)} km</td><td>${esc(new Date(e.tca).toLocaleString(locale(), { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td></tr>`).join('')}</table>`, 'w2', L('SOCRATES 只用公開 TLE 估算,誤差很大,僅供參考。', 'SOCRATES uses only public TLEs; large uncertainty, for reference only.')));
  }
  const upd = DB.cat?.updated ? new Date(DB.cat.updated).toLocaleString(locale(), { hour12: false }) : '–';
  return `<header class="dh"><button class="btn dback" id="dBack">← ${L('回到地球', 'Back to the globe')}</button><h1>📊 ${L('數據儀表板', 'Data dashboard')}</h1>
      <span class="dupd">${L('目錄統計更新於', 'Catalog stats updated')} ${esc(upd)} · ${L('資料:CelesTrak、Launch Library 2、NOAA SWPC', 'Data: CelesTrak, Launch Library 2, NOAA SWPC')}</span></header>
    <div class="kpis">${ky.join('')}</div><div class="dgrid">${cards.join('')}</div>`;
}

function dashDraw() {
  const C0 = DB.cat, S = PC.stats, Y = new Date().getUTCFullYear();
  if (S && $('#dcYear')) {
    const sel = $('#dYsel'), rg = $('#dYrng');
    rg.value = String(DB.yearRange);
    const draw = () => {
      DB.yearSel = sel.value; DB.yearRange = +rg.value;
      const ser = DB.yearSel === 'all' ? S.total : S.byOwner[DB.yearSel] || {};
      drawBars($('#dcYear'), ser, DB.yearRange ? Y - DB.yearRange + 1 : 1957, Y);
    };
    sel.onchange = draw; rg.onchange = draw; draw();
  }
  if (C0) {
    const years = []; for (let y = 1957; y <= Y; y++) years.push(y);
    drawStack($('#dcNew'), years, [0, 1, 2].map((k) => years.map((y) => C0.byYear[y]?.[k] || 0)), ['#4fc3f7', '#ffb74d', '#ef5350'], [L('酬載', 'Payload'), L('火箭本體', 'Rocket body'), L('碎片', 'Debris')], (i) => (years[i] % 10 === 0 ? String(years[i]) : ''));
    const lab = C0.altEdges.slice(0, -1).map((e, i) => `${fmt(e)}–${fmt(C0.altEdges[i + 1])} km`);
    const marks = [200, 500, 1000, 2000, 5000, 20000, 36000, 100000];
    drawStack($('#dcAlt'), lab, [C0.altPay, C0.altOther], ['#4fc3f7', '#ef5350'], [L('酬載', 'Payloads'), L('碎片與火箭', 'Debris & rockets')], (i) => {
      const m = marks.find((v) => C0.altEdges[i] <= v && v < C0.altEdges[i + 1]); return m ? (m >= 1000 ? m / 1000 + 'k' : String(m)) : '';
    });
    const inc = C0.incPay.map((_, i) => `${i * 2}–${i * 2 + 2}°`);
    drawStack($('#dcInc'), inc, [C0.incPay, C0.incOther], ['#4fc3f7', '#ef5350'], [L('酬載', 'Payloads'), L('碎片與火箭', 'Debris & rockets')], (i) => (i % 15 === 0 ? i * 2 + '°' : ''));
    const parts = [{ label: L('運作中酬載', 'Operational payloads'), value: C0.activePay, color: '#66bb6a' }, { label: L('已停止的酬載', 'Inactive payloads'), value: Math.max(0, C0.byType.PAY - C0.activePay), color: '#4fc3f7' },
      { label: L('火箭本體', 'Rocket bodies'), value: C0.byType['R/B'], color: '#ffb74d' }, { label: L('碎片', 'Debris'), value: C0.byType.DEB, color: '#ef5350' }];
    drawDonut($('#dcType'), parts, { big: fmt(C0.total_live), small: L('在軌物件', 'objects') });
    $('#dTypeLg').innerHTML = legend(parts);
  }
  if ($('#dcKp') && PD.kpRows) {
    const rows = PD.kpRows.slice(-40);
    const cv = $('#dcKp'), { g, W, H } = setupCanvas(cv), n = rows.length, pl = 28, pb = 20, pt = 8, bw = (W - pl - 6) / n, ih = H - pt - pb;
    g.font = '11px sans-serif'; g.fillStyle = '#8fa0c0'; g.strokeStyle = 'rgba(255,255,255,.08)'; g.textBaseline = 'middle';
    for (let v = 0; v <= 9; v += 3) { const y = pt + ih - (v / 9) * ih; g.beginPath(); g.moveTo(pl, y); g.lineTo(W - 6, y); g.stroke(); g.textAlign = 'right'; g.fillText(String(v), pl - 5, y); }
    rows.forEach((r, i) => { const k = +r.Kp, h = (k / 9) * ih; g.fillStyle = k >= 5 ? '#ef5350' : k >= 4 ? '#ffb74d' : '#66bb6a'; g.fillRect(pl + i * bw + 0.5, pt + ih - h, Math.max(1, bw - 1.5), h); });
    g.fillStyle = '#8fa0c0'; g.textAlign = 'center'; g.textBaseline = 'top';
    rows.forEach((r, i) => { if (r.time_tag.slice(11, 13) === '00' && i % 2 === 0) g.fillText(r.time_tag.slice(5, 10), pl + (i + 0.5) * bw, pt + ih + 4); });
    cv.onmousemove = (e) => { const i = Math.floor((e.clientX - cv.getBoundingClientRect().left - pl) / bw); cv.title = i >= 0 && i < n ? `${rows[i].time_tag.replace('T', ' ')} UTC: Kp ${(+rows[i].Kp).toFixed(1)}` : ''; };
  }
  $$('#dash .dt tr[data-l]').forEach((tr) => (tr.onclick = () => { const l = launchById[tr.dataset.l]; if (l) { closeDash(); if (l._site) flyToSite(l._site, true); showLaunchPanel(l); } }));
  $('#dBack').onclick = closeDash;
}

function renderDash(keepScroll) {
  const el = DB.el, sc = el.scrollTop;
  el.innerHTML = dashHtml();
  dashDraw();
  if (keepScroll) el.scrollTop = sc;
}
async function openDash() {
  if (!DB.el) { DB.el = document.createElement('div'); DB.el.id = 'dash'; document.body.appendChild(DB.el); }
  DB.open = true;
  DB.el.classList.remove('hidden');
  DB.el.innerHTML = `<div class="dloading">${esc(t('loading'))}</div>`;
  $('#cesiumContainer').style.visibility = 'hidden';
  viewer.useDefaultRenderLoop = false;        // 儀表板開著時不用渲染地球,省效能
  await loadDashData();
  if (!DB.open) return;
  renderDash(false);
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
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && DB.open) closeDash(); });
  loadDashData();
}
