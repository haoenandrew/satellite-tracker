/* S5:太陽系模式的「歷史與敘事」
 *  ▶ 探索史:從 1957 年開始快轉,依發射年份把任務一一點亮(顯示年份、累計數量、剛發射的任務)。
 *  📏 距離:地球到各天體與運作中探測器的距離、光走多久(對數長條)。
 *  📡 DSN:NASA 深太空網路即時狀態(eyes.nasa.gov/dsn,有 CORS,瀏覽器直接讀),
 *          列出三座地面站的天線正在和誰通訊,並在畫面上畫出地球 → 探測器的通訊線。
 */
'use strict';

const S5 = { tool: null, dsn: null, dsnAt: 0, dsnTimer: 0, cfg: null, hist: null, lineGeo: null, lines: null, toolAt: 0 };
const DSN_URL = 'https://eyes.nasa.gov/dsn/data/dsn.xml', DSN_CFG = 'https://eyes.nasa.gov/dsn/config.xml';
const DSN_ACT_ZH = { 'engineering upgrades': '工程升級', 'antenna corrective maintenance': '天線故障維修', 'antenna preventative maintenance': '天線例行保養',
  'spacecraft telemetry, tracking, and command': '遙測、追蹤與指令', 'radio science': '無線電科學', 'testing': '測試', 'calibration': '校正', 'dsn test': 'DSN 測試' };
const dsnAct = (a) => (lang === 'zh' ? DSN_ACT_ZH[String(a || '').toLowerCase()] || a : a);
const DSN_SITE_ZH = { gdscc: '金石(美國加州)', mdscc: '馬德里(西班牙)', cdscc: '坎培拉(澳洲)' };

function solS5Init() {
  const el = SOL.el;
  el.querySelector('#solHistBtn').onclick = () => (S5.hist ? solHistStop(false) : solHistStart());
  el.querySelector('#solDistBtn').onclick = () => solTool(S5.tool === 'dist' ? null : 'dist');
  el.querySelector('#solDsnBtn').onclick = () => solTool(S5.tool === 'dsn' ? null : 'dsn');
  S5.lineGeo = new THREE.BufferGeometry();
  S5.lines = new THREE.LineSegments(S5.lineGeo, new THREE.LineBasicMaterial({ color: 0x5fd4ff, transparent: true, opacity: 0.7, depthTest: false }));
  S5.lines.frustumCulled = false; SOL.scene.add(S5.lines);
}
function solS5Ui() {
  const el = SOL.el; if (!el.querySelector('#solHistBtn')) return;
  const hTxt = S5.hist ? L('停止', 'Stop') : L('探索史', 'History');
  const dTxt = L('距離', 'Distances');
  const hb = el.querySelector('#solHistBtn'), db = el.querySelector('#solDistBtn'), nb = el.querySelector('#solDsnBtn');
  hb.innerHTML = ic('history') + `<span>${esc(hTxt)}</span>`; hb.title = hTxt; hb.setAttribute('aria-label', hTxt);
  hb.classList.toggle('on', !!S5.hist);
  db.innerHTML = ic('ruler') + `<span>${esc(dTxt)}</span>`; db.title = dTxt; db.setAttribute('aria-label', dTxt);
  const dsnTip = L('DSN 深太空網路', 'Deep Space Network (DSN)');
  nb.innerHTML = ic('dish') + '<span>DSN</span>'; nb.title = dsnTip; nb.setAttribute('aria-label', dsnTip);
  db.classList.toggle('on', S5.tool === 'dist');
  nb.classList.toggle('on', S5.tool === 'dsn');
  if (S5.tool) solToolRender();
}
function solTool(t) {
  if (t && S5.hist) solHistStop(false);
  if (t) {
    SOL.el.querySelector('#solHist')?.classList.add('hidden');
    if (innerWidth <= 760) SOL.el.querySelector('#solList')?.classList.remove('open');
  }
  S5.tool = t;
  const box = SOL.el.querySelector('#solTool');
  box.classList.toggle('hidden', !t);
  SOL.el.querySelector('#solInfo').classList.toggle('sol-under', !!t);   // 工具面板開著時,資訊面板先讓位
  if (t === 'dsn') dsnFetch(true);
  solS5Ui();
}

/* ---------- DSN ---------- */
async function dsnFetch(force) {
  if (!force && Date.now() - S5.dsnAt < 20000) return;
  S5.dsnAt = Date.now();
  try {
    if (!S5.cfg) {
      const c = new DOMParser().parseFromString(await (await fetch(DSN_CFG)).text(), 'text/xml');
      S5.cfg = {};
      c.querySelectorAll('spacecraft').forEach((s) => (S5.cfg[(s.getAttribute('name') || '').toLowerCase()] = s.getAttribute('friendlyName')));
    }
    const x = new DOMParser().parseFromString(await (await fetch(DSN_URL + '?r=' + Math.floor(Date.now() / 5000))).text(), 'text/xml');
    const out = { time: 0, sites: [] }; let site = null;
    for (const n of x.documentElement.children) {
      if (n.tagName === 'station') { site = { name: n.getAttribute('name'), friendly: n.getAttribute('friendlyName'), dishes: [] }; out.sites.push(site); out.time = +n.getAttribute('timeUTC') || out.time; }
      else if (n.tagName === 'dish' && site) {
        const d = { name: n.getAttribute('name'), az: +n.getAttribute('azimuthAngle'), el: +n.getAttribute('elevationAngle'), activity: n.getAttribute('activity') || '', targets: [] };
        const down = [...n.querySelectorAll('downSignal')].find((s) => s.getAttribute('active') === 'true');
        const up = [...n.querySelectorAll('upSignal')].find((s) => s.getAttribute('active') === 'true');
        d.down = down ? { rate: +down.getAttribute('dataRate'), band: down.getAttribute('band') } : null;
        d.up = up ? { band: up.getAttribute('band'), power: +up.getAttribute('power') } : null;
        n.querySelectorAll('target').forEach((t) => {
          const id = +t.getAttribute('id'), nm = t.getAttribute('name') || '';
          if (!id || id === 99 || /^(DSN|TEST|DSS)/i.test(nm)) return;
          d.targets.push({ name: nm, naif: -id, rtlt: +t.getAttribute('rtlt'), range: +t.getAttribute('downlegRange') });
        });
        site.dishes.push(d);
      }
    }
    S5.dsn = out;
  } catch (e) { console.warn('DSN 讀取失敗', e); if (!S5.dsn) S5.dsn = { error: true, sites: [] }; }
  if (S5.tool === 'dsn') solToolRender();
  if (SOL.sel) solInfoRender();
}
const dsnMission = (naif) => (SOL.all || []).find((x) => x.m.naif_id === naif) || null;
function dsnName(t) {
  const x = dsnMission(t.naif);
  if (x) return L(x.m.name_zh || x.m.name, x.m.name);
  return (S5.cfg && S5.cfg[t.name.toLowerCase()]) || t.name;
}
const dsnRate = (r) => (!r || !isFinite(r) ? '–' : r >= 1e6 ? `${(r / 1e6).toFixed(1)} Mbps` : r >= 1e3 ? `${(r / 1e3).toFixed(1)} kbps` : `${Math.round(r)} bps`);
function dsnLinks() {     // [{site, dish, t}] 目前有實際下行或上行訊號的連線
  const L2 = [];
  for (const s of (S5.dsn && S5.dsn.sites) || []) for (const d of s.dishes) if (d.down || d.up) for (const t of d.targets) L2.push({ s, d, t });
  return L2;
}
/* 資訊面板用:這個任務現在有沒有在跟 DSN 通訊 */
function solDsnRow(m, row) {
  if (!S5.dsn || m.naif_id == null) return '';
  const hit = dsnLinks().filter((x) => x.t.naif === m.naif_id);
  if (!hit.length) return '';
  const h = hit[0], site = L(DSN_SITE_ZH[h.s.name] || h.s.friendly, h.s.friendly);
  return row(L('DSN 通訊中', 'DSN link'), `${esc(site)} ${esc(h.d.name)}${h.d.down ? ' · ↓' + dsnRate(h.d.down.rate) : ''}`);
}

/* ---------- 工具面板內容 ---------- */
function solToolRender() {
  const box = SOL.el.querySelector('#solTool'); if (!box || !S5.tool) return;
  S5.toolAt = performance.now();
  const head = (t, sub) => `<div class="sol-ih"><b>${t}</b><a id="solToolX" role="button" aria-label="${esc(L('關閉', 'Close'))}">${ic('close')}</a></div>${sub ? `<div class="sol-sub" style="margin-top:0">${sub}</div>` : ''}`;
  if (S5.tool === 'dist') {
    const date = new Date(SOL.t), jd = solJD(SOL.t), e = solPos('Earth', date), rows = [];
    const mv = Astronomy.GeoMoon(date);
    rows.push({ n: L('月球', 'Moon'), km: Math.hypot(mv.x, mv.y, mv.z) * AU_KM, b: 'Moon', c: '#b8b5af' });
    rows.push({ n: L('太陽', 'Sun'), km: Math.hypot(e.x, e.y, e.z) * AU_KM, b: 'Sun', c: '#ffd36a' });
    for (const b of SOL_BODIES) {
      if (b[2] === 'Earth') continue;
      const p = solPos(b[2], date); rows.push({ n: solName(b), km: Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) * AU_KM, b: b[2], c: '#' + new THREE.Color(b[3]).getHexString() });
    }
    for (const p of SOL.probes) {
      if (p.m.status !== 'active') continue;
      const a = solProbeAt(p, jd, [0, 0, 0]); if (!a) continue;
      rows.push({ n: L(p.m.name_zh || p.m.name, p.m.name), km: Math.hypot(a[0] - e.x, a[1] - e.y, a[2] - e.z) * AU_KM, tag: p.m.launch_tag, c: '#73ff99' });
    }
    rows.sort((a, b) => a.km - b.km);
    const lo = 5, hi = 10.5, pct = (km) => Math.max(2, Math.min(100, ((Math.log10(km) - lo) / (hi - lo)) * 100));
    box.innerHTML = head(L('離地球的距離與光時', 'Distance & light time from Earth'), L('長條為對數尺度;光時 = 無線電訊號單程要走多久', 'Log-scale bars; light time = one-way radio delay'))
      + rows.map((r) => `<div class="s5-d" ${r.tag ? `data-tag="${esc(r.tag)}"` : `data-body="${r.b}"`}><div class="s5-dt"><span>${esc(r.n)}</span><b>${solLight(r.km)}</b></div>
        <div class="s5-bar"><i style="width:${pct(r.km).toFixed(1)}%;background:${r.c}"></i></div><small>${r.km < 2e6 ? fmt(Math.round(r.km)) + ' km' : (r.km / AU_KM).toFixed(r.km < AU_KM * 10 ? 3 : 1) + ' AU'}</small></div>`).join('');
  } else {
    const D = S5.dsn;
    let html = head(L('深太空網路(DSN)即時狀態', 'Deep Space Network — now'), L('NASA 三座地面站的天線此刻在和誰通訊(每 20 秒更新)', 'Who NASA’s antennas are talking to right now (updates every 20 s)'));
    if (!D) html += `<div class="sol-sub">${L('載入中…', 'Loading…')}</div>`;
    else if (D.error) html += `<div class="sol-sub">${L('無法讀取 DSN 資料(網路?)', 'Could not load DSN data (network?)')}</div>`;
    else {
      for (const s of D.sites) {
        html += `<div class="s5-site">${esc(L(DSN_SITE_ZH[s.name] || s.friendly, s.friendly))}</div>`;
        for (const d of s.dishes) {
          const live = !!(d.down || d.up), t = d.targets[0];
          html += `<div class="s5-dish${live ? ' live' : ''}"${t && dsnMission(t.naif) ? ` data-tag="${esc(dsnMission(t.naif).m.launch_tag)}"` : ''}>
            <div class="s5-dt"><span>${esc(d.name)} ${t ? '→ <b>' + esc(dsnName(t)) + '</b>' : ''}</span><small>${live ? '●' : ''}</small></div>
            <small>${t ? [d.down && `↓ ${dsnRate(d.down.rate)} ${esc(d.down.band || '')}`, t.rtlt > 0 && L('來回光時 ', 'RTLT ') + solLight(t.rtlt * C_KMS)].filter(Boolean).join(' · ') : esc(dsnAct(d.activity) || L('待命', 'Idle'))}</small></div>`;
        }
      }
      html += `<div class="sol-src">${L('資料:NASA DSN Now(eyes.nasa.gov/dsn)· 更新於 ', 'Data: NASA DSN Now · updated ')}${new Date(D.time || S5.dsnAt).toISOString().slice(11, 19)} UTC</div>`;
    }
    box.innerHTML = html;
  }
  box.querySelector('#solToolX').onclick = () => solTool(null);
  box.querySelectorAll('[data-tag]').forEach((d) => (d.onclick = () => { solTool(null); solSelectMission(d.dataset.tag); }));
  box.querySelectorAll('[data-body]').forEach((d) => (d.onclick = () => { solTool(null); solSelect({ t: 'b', k: d.dataset.body }); }));
}

/* ---------- 探索史動畫 ---------- */
function solHistStart() {
  solTool(null); solSelect(null);
  SOL.el.querySelector('#solList')?.classList.remove('open');
  const all = (SOL.all || []).map((x) => ({ x, t: Date.parse(String(x.m.launch).length === 4 ? x.m.launch + '-07-01' : x.m.launch) })).filter((o) => isFinite(o.t)).sort((a, b) => a.t - b.t);
  S5.hist = { list: all, i: 0, recent: [], end: Date.now(), byState: {} };
  SOL.t = Date.UTC(1957, 9, 4); SOL.speed = (365.25 * 86400) / 2; SOL.playing = true;   // 速度在每一幀依「這一年有幾個發射」調整
  Object.assign(SOL.view, { az: 0.6, el: 0.75, dist: 26 });
  SOL.el.querySelector('#solHist').classList.remove('hidden');
  solRebuildOrbits(); solUi();
}
function solHistStop(finished) {
  if (!S5.hist) return;
  S5.hist = null; SOL.speed = 1;
  if (!finished) SOL.t = Date.now();
  const h = SOL.el.querySelector('#solHist');
  if (finished) setTimeout(() => { if (!S5.hist) h.classList.add('hidden'); }, 4000); else h.classList.add('hidden');
  solRebuildOrbits(); solUi();
}
function solHistFrame() {
  const H = S5.hist; if (!H) return;
  const now = performance.now(), YEAR = 365.25 * 86400e3;
  // 速度:接下來一年內的發射越多走越慢(每秒最多約 2 個任務),沒有發射的年份快速帶過
  let n = 0; for (let k = H.i; k < H.list.length && H.list[k].t < SOL.t + YEAR; k++) n++;
  const secPerYear = Math.min(5, Math.max(1.2, n / 2));
  SOL.speed = YEAR / 1000 / secPerYear;
  while (H.i < H.list.length && H.list[H.i].t <= SOL.t) {
    const m = H.list[H.i].x.m; H.recent.unshift({ m, at: now }); H.byState[m.state] = (H.byState[m.state] || 0) + 1; H.i++;
  }
  H.recent = H.recent.slice(0, 14);                                   // 最新的在最上面,保留 14 筆
  const done = SOL.t >= H.end;
  if (done) SOL.t = H.end;
  const y = new Date(SOL.t).getUTCFullYear(), top = Object.entries(H.byState).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const box = SOL.el.querySelector('#solHist');
  const key = `${done}|${y}|${H.i}`;                                   // 有變化才重畫,避免每幀改 DOM
  if (box.dataset.k === key) return;
  box.dataset.k = key;
  box.innerHTML = `<div class="s5-hh"><div class="s5-year">${done ? L('現在', 'Now') : y}</div>
      <div class="s5-cnt">${L(`已發射 ${H.i} 個深空任務`, `${H.i} deep-space missions launched`)}</div>
      ${top.length ? `<div class="s5-cnt2">${top.map(([k, c]) => `${esc(L(SOL_STATE_ZH[k] || k, k))} ${c}`).join(' · ')}</div>` : ''}</div>
    <div class="s5-rec">${H.recent.map((r, idx) => `<div class="${idx === 0 && now - r.at < 1500 ? 'new' : ''}" style="opacity:${Math.max(0.35, 1 - idx * 0.06).toFixed(2)}"><span>${esc(L(r.m.name_zh || r.m.name, r.m.name))}</span><small>${esc(r.m.launch.slice(0, 7))} · ${esc(L(SOL_STATE_ZH[r.m.state] || r.m.state, r.m.state))}</small></div>`).join('') || `<div><small>${L('第一個深空任務即將發射…', 'Waiting for the first deep-space launch…')}</small></div>`}</div>`;
  if (done) solHistStop(true);
}

/* ---------- 每一幀 ---------- */
function solS5Frame() {
  solHistFrame();
  if (S5.tool === 'dist' && performance.now() - S5.toolAt > 1000) solToolRender();
  if (SOL.open && Date.now() - S5.dsnAt > 20000) dsnFetch(false);
  // 地球 → 正在和 DSN 通訊的探測器(只有在「現在」附近才畫,倒轉時間時不畫)
  const pts = [];
  if (false && S5.dsn && Math.abs(SOL.t - Date.now()) < 3600e3) {   // 已停用:連到地球的藍線(使用者覺得干擾);DSN 通訊狀態仍顯示在資訊卡
    const E = SOL.bodies[2].pos, seen = new Set();
    for (const { t } of dsnLinks()) {
      if (seen.has(t.naif)) continue; seen.add(t.naif);
      const x = dsnMission(t.naif); let P = null;
      if (x && x.p && x.p.on) P = x.p.pos;
      else if (x && (x.m.targets || []).some((q) => q.body === 'Moon')) P = SOL.moon.pos;
      if (P) pts.push(E.x, E.y, E.z, P.x, P.y, P.z);
    }
  }
  S5.lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  S5.lines.material.opacity = 0.45 + 0.3 * Math.sin(performance.now() / 300);
}
