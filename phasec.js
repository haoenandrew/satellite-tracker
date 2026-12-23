/* 階段 C:發射場與發射深度內容
 * C1 發射場擴充(發射台、累計發射次數)  C2 發射詳細頁  C3 歷年發射統計圖
 * C4 示意發射軌跡動畫  C5 發射台天氣(Open-Meteo)  C6 維基百科中文簡介  C7 太空中的人
 * 資料來源:預先抓取的 data/*.json(scripts/prefetch.py 產生),抓不到時才直接呼叫 Launch Library 2。
 */
'use strict';

/* ---------------- 文字 ---------------- */
Object.assign(I18N.zh, {
  stats_title: '發射統計(歷年入軌發射次數)', stat_all: '全球', stat_g_owner: '依發射國家', stat_g_site: '依發射場',
  stat_30: '近 30 年', stat_full: '全部(1957 起)',
  stat_total: '共 {n} 次入軌發射({a}–{b});單年最多 {py} 年,{pn} 次', stat_none: '沒有資料',
  stat_note: '依 CelesTrak SATCAT 統計:同一次發射只算一次,未進入軌道的失敗發射不在內;今年尚未結束。',
  stat_codes_note: '(此統計包含同一發射場代碼下的所有發射台)',
  astro_tab: '太空人', astro_title: '目前在太空的人:{n} 位', astro_days: '在太空 {n} 天', astro_flights: '{n} 次飛行',
  astro_src: '資料:Launch Library 2、Open Notify(預先抓取)', astro_none: '目前沒有資料', astro_other: '其他 / 不明',
  craft_ISS: '國際太空站 (ISS)', craft_Tiangong: '天宮太空站', astro_click: '點一位看他是誰、搭哪艘船上去',
  astro_updated: '更新於 {t}',
  ld_back: '← {n}', ld_net: '預定發射(NET)', ld_window: '發射窗口', ld_provider: '發射服務商', ld_rocket: '火箭', ld_mission: '任務',
  ld_purpose: '用途', ld_orbit: '目標軌道', ld_pad: '發射台', ld_prob: '發射機率', ld_program: '計畫', ld_fail: '失敗原因',
  ld_spec: '火箭規格', sp_height: '全長', sp_dia: '直徑', sp_mass: '起飛質量', sp_leo: '低軌運載量', sp_gto: 'GTO 運載量',
  sp_sso: 'SSO 運載量', sp_thrust: '起飛推力', sp_stages: '節數', sp_reuse: '可重複使用', sp_flights: '累計發射', sp_first: '首飛',
  yes: '是', no: '否', ld_desc: '任務說明', ld_mt: '機器翻譯,原文為英文', ld_orig: '看原文', ld_trans: '看翻譯',
  ld_translating: '翻譯中…', ld_tr_fail: '無法自動翻譯,以下為英文原文:', ld_links: '直播與連結', ld_live: '直播中', ld_webcast: '直播',
  ld_fly_pad: '飛到發射台', ld_ascent: '播放示意軌跡', ld_ascent_note: '示意動畫:方位依目標軌道推算,時間表依該型火箭的典型飛行(級間分離、入軌時刻),高度與速度為估算,不是即時遙測。',
  ld_wx: '發射台天氣', ld_wx_note: '預報僅供參考,不是官方的發射氣象判斷。', ld_cd: '倒數', ld_launched: '已於 {t}前發射', ld_tbd: '時間未定',
  ld_ago_d: '{n} 天', ld_ago_h: '{n} 小時', ld_ago_m: '{n} 分鐘', ld_src_static: '資料更新於 {t}(預先抓取)', ld_src_live: '資料來自 Launch Library 2(即時)',
  wx_temp: '氣溫', wx_wind: '風速', wx_gust: '陣風', wx_cloud: '雲量', wx_rain: '降水', wx_now: '現在', wx_at: '預定時間',
  wx_out: '超出可查詢的天氣範圍(過去約 3 個月到未來 16 天)', wx_fail: '無法取得天氣', wx_warn_wind: '風偏大', wx_warn_rain: '可能降水', wx_ok: '天氣大致平穩',
  pads_title: '發射台({n})', pad_active: '使用中', pad_retired: '已退役', pad_launches: '{n} 次發射', loc_total: 'Launch Library 累計 {n} 次發射',
  pads_more: '顯示全部 {n} 個', pads_less: '收合', site_hist: '歷年入軌發射(此發射場)', site_wx: '目前天氣', site_extra_src: '發射台資料:Launch Library 2',
  wiki_zh_src: '維基百科(中文)', unit_days: '天',
});
Object.assign(I18N.en, {
  stats_title: 'Launch statistics (orbital launches per year)', stat_all: 'World', stat_g_owner: 'By launching country', stat_g_site: 'By launch site',
  stat_30: 'Last 30 years', stat_full: 'All (since 1957)',
  stat_total: '{n} orbital launches ({a}–{b}); peak {py} with {pn}', stat_none: 'No data',
  stat_note: 'From CelesTrak SATCAT: one count per launch; failed launches that never reached orbit are not included; this year is not over yet.',
  stat_codes_note: '(Includes every pad under this launch-site code)',
  astro_tab: 'Astronauts', astro_title: 'People in space now: {n}', astro_days: '{n} days in space', astro_flights: '{n} flights',
  astro_src: 'Data: Launch Library 2, Open Notify (prefetched)', astro_none: 'No data available', astro_other: 'Other / unknown',
  craft_ISS: 'International Space Station (ISS)', craft_Tiangong: 'Tiangong space station', astro_click: 'Tap a person to see who they are and how they got there',
  astro_updated: 'Updated {t}',
  ld_back: '← {n}', ld_net: 'Launch time (NET)', ld_window: 'Launch window', ld_provider: 'Provider', ld_rocket: 'Rocket', ld_mission: 'Mission',
  ld_purpose: 'Purpose', ld_orbit: 'Target orbit', ld_pad: 'Pad', ld_prob: 'Launch probability', ld_program: 'Program', ld_fail: 'Failure reason',
  ld_spec: 'Rocket specs', sp_height: 'Length', sp_dia: 'Diameter', sp_mass: 'Liftoff mass', sp_leo: 'LEO capacity', sp_gto: 'GTO capacity',
  sp_sso: 'SSO capacity', sp_thrust: 'Liftoff thrust', sp_stages: 'Stages', sp_reuse: 'Reusable', sp_flights: 'Total launches', sp_first: 'Maiden flight',
  yes: 'Yes', no: 'No', ld_desc: 'Mission description', ld_mt: 'machine translated', ld_orig: 'Show original', ld_trans: 'Show translation',
  ld_translating: 'Translating…', ld_tr_fail: 'Could not translate; showing the original:', ld_links: 'Webcast & links', ld_live: 'LIVE', ld_webcast: 'Webcast',
  ld_fly_pad: 'Fly to pad', ld_ascent: 'Play ascent', ld_ascent_note: 'Illustration: azimuth from the target orbit, timeline from the typical flight of this rocket type (stage separation, orbit insertion); altitude and speed are estimates, not live telemetry.',
  ld_wx: 'Weather at the pad', ld_wx_note: 'Forecast for reference only; not an official launch-weather assessment.', ld_cd: 'Countdown', ld_launched: 'Launched {t} ago', ld_tbd: 'Time TBD',
  ld_ago_d: '{n} d', ld_ago_h: '{n} h', ld_ago_m: '{n} min', ld_src_static: 'Data updated {t} (prefetched)', ld_src_live: 'Data from Launch Library 2 (live)',
  wx_temp: 'Temperature', wx_wind: 'Wind', wx_gust: 'Gusts', wx_cloud: 'Cloud cover', wx_rain: 'Precipitation', wx_now: 'Now', wx_at: 'At launch time',
  wx_out: 'Outside the weather data range (about 3 months back to 16 days ahead)', wx_fail: 'Could not get weather', wx_warn_wind: 'Strong wind', wx_warn_rain: 'Possible rain', wx_ok: 'Weather looks calm',
  pads_title: 'Pads ({n})', pad_active: 'Active', pad_retired: 'Retired', pad_launches: '{n} launches', loc_total: 'Launch Library total: {n} launches',
  pads_more: 'Show all {n}', pads_less: 'Show less', site_hist: 'Orbital launches per year (this site)', site_wx: 'Current weather', site_extra_src: 'Pad data: Launch Library 2',
  wiki_zh_src: 'Wikipedia (Chinese)', unit_days: 'd',
});

/* LL2 英文名稱 → 中文 */
const LL_STATUS_ZH = { Go: '確定發射', TBC: '待確認', TBD: '時間未定', Success: '發射成功', Failure: '發射失敗', 'Partial Failure': '部分失敗', 'In Flight': '飛行中', Hold: '暫停', 'Payload Deployed': '酬載已釋放' };
const LL_MTYPE_ZH = {
  'Earth Science': '地球科學', 'Planetary Science': '行星科學', Astrophysics: '天文物理', Heliophysics: '太陽物理', 'Human Exploration': '載人探索',
  'Robotic Exploration': '無人探索', Communications: '通訊', Navigation: '導航', 'Test Flight': '測試飛行', Tourism: '太空旅遊', Resupply: '補給任務',
  'Dedicated Rideshare': '共乘發射', 'Technology Development': '技術開發', Technology: '技術驗證', 'Space Situational Awareness': '太空態勢感知', Biology: '生物', 'Lunar Lander': '月球著陸', 'Mission Extension': '衛星延壽', 'Materials Science': '材料科學', 'Lunar Orbit': '環月', 'Government/Top Secret': '政府 / 機密', Observatory: '太空望遠鏡',
  'Lunar Exploration': '月球探索', 'Space Station': '太空站', Suborbital: '次軌道', Military: '軍事', Reconnaissance: '偵察', Unknown: '未知',
  'Satellite Deployment': '衛星部署', Meteorology: '氣象', 'Solar Observation': '太陽觀測', 'Technology Demonstration': '技術驗證', Education: '教育',
};
const LL_ORBIT_ZH = {
  LEO: '低地球軌道 (LEO)', SSO: '太陽同步軌道 (SSO)', GTO: '地球同步轉移軌道 (GTO)', GEO: '地球同步軌道 (GEO)', MEO: '中地球軌道 (MEO)',
  Polar: '極軌道', ISS: '國際太空站軌道', HEO: '高橢圓軌道 (HEO)', TLI: '地月轉移軌道', Sub: '次軌道', SO: '次軌道', Helio: '日心軌道',
  Lunar: '月球軌道', LLO: '低月球軌道', L1: '日地 L1 點', L2: '日地 L2 點', 'GTO-2': '地球同步轉移軌道 (GTO)', 'LEO-P': '低地球極軌道',
};
const LL_PTYPE_ZH = { Government: '政府', Commercial: '商業公司', Multinational: '多國', Military: '軍方', Academic: '學術', Private: '民營', 'Private Individuals': '個人' };
const LL_COUNTRY_ZH = {
  'United States of America': '美國', 'United States': '美國', China: '中國', Russia: '俄羅斯', 'Russian Federation': '俄羅斯', India: '印度', Japan: '日本',
  France: '法國', Germany: '德國', 'United Kingdom': '英國', Italy: '義大利', 'New Zealand': '紐西蘭', 'South Korea': '南韓', 'North Korea': '北韓',
  Iran: '伊朗', Israel: '以色列', Canada: '加拿大', Brazil: '巴西', Australia: '澳洲', Kazakhstan: '哈薩克', Ukraine: '烏克蘭', Taiwan: '台灣',
  Spain: '西班牙', Norway: '挪威', Sweden: '瑞典', Pakistan: '巴基斯坦', 'United Arab Emirates': '阿聯', Switzerland: '瑞士', Luxembourg: '盧森堡',
  Netherlands: '荷蘭', Belgium: '比利時', Austria: '奧地利', Poland: '波蘭', Turkey: '土耳其', Mexico: '墨西哥', Indonesia: '印尼', Thailand: '泰國',
  Malaysia: '馬來西亞', Singapore: '新加坡', Kenya: '肯亞', Algeria: '阿爾及利亞', Australia_: '澳洲',
};
const WX_CODE_ZH = {
  0: '晴', 1: '大致晴朗', 2: '局部多雲', 3: '陰', 45: '霧', 48: '霧凇', 51: '小毛毛雨', 53: '毛毛雨', 55: '大毛毛雨', 56: '凍毛毛雨', 57: '凍毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨', 66: '凍雨', 67: '凍雨', 71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒', 80: '陣雨', 81: '較強陣雨', 82: '強陣雨',
  85: '陣雪', 86: '強陣雪', 95: '雷雨', 96: '雷雨夾冰雹', 99: '強雷雨夾冰雹',
};
const WX_CODE_EN = {
  0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle',
  57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
  80: 'Showers', 81: 'Moderate showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Severe thunderstorm with hail',
};
const tr = (tbl, key) => (lang === 'zh' && key != null && tbl[key]) || key || '–';
const llStatus = (s) => (lang === 'zh' ? (LL_STATUS_ZH[s?.abbrev] || s?.name) : s?.name) || '–';
const llMType = (x) => tr(LL_MTYPE_ZH, x);
const llOrbit = (o) => (lang === 'zh' && o?.abbrev && LL_ORBIT_ZH[o.abbrev]) || o?.name || o?.abbrev || '–';
const wxText = (c) => (lang === 'zh' ? WX_CODE_ZH : WX_CODE_EN)[c] || '–';

/* 發射場 → CelesTrak SATCAT 發射場代碼 */
const SITE_CODES = [
  [/LC-39A|SLC-40|Kennedy|Cape Canaveral/i, ['AFETR']], [/Vandenberg/i, ['AFWTR']], [/Starbase/i, ['STARB']], [/Wallops/i, ['WLPIS']],
  [/Kodiak/i, ['KODAK']], [/Baikonur/i, ['TYMSC']], [/Plesetsk/i, ['PLMSC']], [/Vostochny/i, ['VOSTO']], [/Guiana|Kourou/i, ['FRGUI']],
  [/Jiuquan/i, ['JSC']], [/Taiyuan/i, ['TAISC']], [/Xichang/i, ['XICLF']], [/Wenchang/i, ['WSC']], [/Satish|Sriharikota/i, ['SRILR']],
  [/Tanegashima/i, ['TANSC']], [/Uchinoura/i, ['KSCUT']], [/Naro/i, ['NSC']], [/Semnan/i, ['SEMLS']], [/Palmachim/i, ['YAVNE']],
  [/Mahia|Rocket Lab/i, ['RLLB']], [/And[øo]ya/i, ['ANDSP']], [/Kapustin/i, ['KYMSC']], [/Svobodny/i, ['SVOBO']],
];
const siteCodes = (s) => { const n = s.nameEn || s.name; const hit = SITE_CODES.find(([re]) => re.test(n)); return hit ? hit[1] : []; };

/* ---------------- 資料載入 ---------------- */
const PC = { locs: null, stats: null, astro: null, padById: {}, padEntities: [], launchSrc: null };
const launchById = {};

async function loadData(name) {
  try {
    const r = await fetch(`data/${name}.json?v=${Math.floor(Date.now() / 600000)}`);
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

async function phaseCInit() {
  const [locs, stats, astro] = await Promise.all([loadData('locations'), loadData('launch_stats'), loadData('astronauts')]);
  PC.stats = stats; PC.astro = astro;
  if (locs?.locations?.length) applyLocations(locs.locations);
  initStatsUI();
  if (activeTab === 'astro') renderTab();
  if (infoCtx?.kind === 'site') showSitePanel(infoCtx.s, true);
}

/* ---------------- C1:發射場 / 發射台 ---------------- */
function applyLocations(locs) {
  PC.locs = locs;
  const ok = (l) => l.lat != null && l.lon != null && !isNaN(+l.lat) && !isNaN(+l.lon);
  for (const L of locs.filter(ok)) {
    let best = null, bd = 1e9;
    for (const s of sites) { const d = distKm(+L.lat, +L.lon, s.lat, s.lon); if (d < bd) { bd = d; best = s; } }
    if (best && bd <= 120) {
      if (!best.loc || bd < best._locD) { best.loc = L; best._locD = bd; }
      L.site = best;
    } else if (L.active && (L.total_launch_count || 0) >= 1) {
      const nm = L.name.replace(/,\s*[A-Z]{2},\s*USA$/, '');
      const ns = addSite({ name: nm, nameEn: nm, country: L.country || '', countryEn: L.country || '', lat: +L.lat, lon: +L.lon, desc: '', descEn: '', loc: L });
      ns._locD = 0; L.site = ns;
    }
  }
  // 同一個發射場綜合體裡有多個據點(例如甘迺迪與卡納維爾角)時,沒分到資料的據點借用最近的 LL2 發射場
  for (const st of sites.filter((x) => !x.loc)) {
    let best = null, bd = 1e9;
    for (const L of locs.filter(ok)) { const d = distKm(+L.lat, +L.lon, st.lat, st.lon); if (d < bd) { bd = d; best = L; } }
    if (best && bd <= 120) st.loc = best;
  }
  for (const L of locs) {
    for (const p of L.pads || []) {
      if (p.lat == null || p.lon == null || !L.site) continue;
      const id = 'pad-' + p.id;
      if (PC.padById[id]) continue;
      const e = viewer.entities.add({
        id, position: C.Cartesian3.fromDegrees(+p.lon, +p.lat), show: !sitesHidden,
        point: { pixelSize: 6, color: p.active ? C.Color.fromCssColorString('#ffd54f') : C.Color.fromCssColorString('#9e9e9e'), outlineColor: C.Color.BLACK, outlineWidth: 1,
          distanceDisplayCondition: new C.DistanceDisplayCondition(0, 1.5e6) },
        label: { text: p.name, font: '11px sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new C.Cartesian2(0, -12), distanceDisplayCondition: new C.DistanceDisplayCondition(0, 2.5e4) },
      });
      PC.padById[id] = { p, loc: L, site: L.site, entity: e };
      PC.padEntities.push(e);
      if (L.site.entity?.label) L.site.entity.label.distanceDisplayCondition = new C.DistanceDisplayCondition(2.5e4, 7e6);   // 靠近後換成各發射台的名字,不要疊在一起
    }
  }
  renderTab();
}
function padsShow(on) { PC.padEntities.forEach((e) => (e.show = on)); }
// 點擊 / 滑過實體時:回傳 {site, pad}
function siteFromEntity(ent) {
  if (!ent) return null;
  if (siteById[ent.id]) return { site: siteById[ent.id] };
  const p = PC.padById[ent.id];
  return p ? { site: p.site, pad: p.p } : null;
}
function flyToPad(p) {
  setFollow(false); saveView();
  viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(+p.lon, +p.lat, 2500), orientation: { heading: 0, pitch: -C.Math.PI_OVER_TWO, roll: 0 }, duration: 1.8 });
}

/* ---------------- C3:長條圖 ---------------- */
function niceStep(x) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1e-9)))), m = x / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}
function drawBars(cv, series, y0, y1) {
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 300, H = cv.clientHeight || 130;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const n = y1 - y0 + 1, vals = [];
  for (let y = y0; y <= y1; y++) vals.push((series && series[y]) || 0);
  const max = Math.max(1, ...vals), step = niceStep(max / 3), top = Math.ceil(max / step) * step;
  const pl = 30, pb = 16, pt = 6, pr = 4, iw = W - pl - pr, ih = H - pt - pb, bw = iw / n;
  const th = chartTheme();
  g.font = '12px sans-serif'; g.textBaseline = 'middle'; g.fillStyle = th.text; g.strokeStyle = th.grid; g.lineWidth = 1;
  for (let v = 0; v <= top; v += step) {
    const y = pt + ih - (v / top) * ih;
    g.beginPath(); g.moveTo(pl, y); g.lineTo(W - pr, y); g.stroke();
    g.textAlign = 'right'; g.fillText(String(v), pl - 4, y);
  }
  const cur = new Date().getUTCFullYear();
  vals.forEach((v, i) => {
    const h = (v / top) * ih;
    g.globalAlpha = y0 + i === cur ? 0.5 : 1; g.fillStyle = th.bar;
    g.fillRect(pl + i * bw + 0.5, pt + ih - h, Math.max(1, bw - 1), h);
  });
  g.globalAlpha = 1; g.fillStyle = th.text; g.textAlign = 'center'; g.textBaseline = 'top';
  const every = n > 45 ? 10 : n > 20 ? 5 : 2;
  for (let y = y0; y <= y1; y++) if (y % every === 0) g.fillText(String(y), pl + (y - y0 + 0.5) * bw, pt + ih + 3);
  chartHover(cv, { pl, bw, n, pt, ih }, (k) => ({ title: String(y0 + k) + (y0 + k === cur ? L('(進行中)', ' (in progress)') : ''), rows: [{ color: th.bar, label: L('入軌發射', 'Orbital launches'), value: fmt(vals[k]) }] }));
}
function sumSeries(list) {
  const out = {};
  for (const s of list) for (const y in s || {}) out[y] = (out[y] || 0) + s[y];
  return out;
}
function seriesSummary(series, y0, y1) {
  let n = 0, py = y0, pn = 0;
  for (let y = y0; y <= y1; y++) { const v = series[y] || 0; n += v; if (v > pn) { pn = v; py = y; } }
  return { n, py, pn };
}

function initStatsUI() {
  const sel = $('#statSel'), rg = $('#statRange');
  if (!sel || !rg || !PC.stats) return;
  const S = PC.stats, keep = sel.value || 'all';
  const tot = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const owners = Object.entries(launchNations(S)).sort((a, b) => tot(b[1]) - tot(a[1])).slice(0, 14);
  const stes = Object.entries(S.bySite).filter(([k]) => k !== 'UNK').sort((a, b) => tot(b[1]) - tot(a[1])).slice(0, 16);
  sel.innerHTML = `<option value="all">${t('stat_all')}</option>` +
    `<optgroup label="${esc(t('stat_g_owner'))}">${owners.map(([k]) => `<option value="o:${esc(k)}">${esc(pair(OWNERS, k))}</option>`).join('')}</optgroup>` +
    `<optgroup label="${esc(t('stat_g_site'))}">${stes.map(([k]) => `<option value="s:${esc(k)}">${esc(pair(LSITES, k))}</option>`).join('')}</optgroup>`;
  sel.value = [...sel.options].some((o) => o.value === keep) ? keep : 'all';
  rg.innerHTML = `<option value="30">${t('stat_30')}</option><option value="0">${t('stat_full')}</option>`;
  if (!rg.dataset.v) rg.dataset.v = '30';
  rg.value = rg.dataset.v;
  sel.onchange = renderStats;
  rg.onchange = () => { rg.dataset.v = rg.value; renderStats(); };
  $('#secStats').ontoggle = () => { if ($('#secStats').open) renderStats(); };
  renderStats();
}
function renderStats() {
  const S = PC.stats, cv = $('#statCv'), info = $('#statInfo');
  if (!S || !cv) { if (info) info.textContent = t('stat_none'); return; }
  const v = $('#statSel').value, ser = v === 'all' ? S.total : v.startsWith('o:') ? launchNations(S)[v.slice(2)] : S.bySite[v.slice(2)];
  const y1 = new Date().getUTCFullYear(), full = $('#statRange').value === '0', y0 = full ? 1957 : y1 - 29;
  drawBars(cv, ser || {}, y0, y1);
  const sm = seriesSummary(ser || {}, y0, y1);
  info.innerHTML = `${esc(t('stat_total', { n: sm.n, a: y0, b: y1, py: sm.py, pn: sm.pn }))}<br><small>${esc(t('stat_note'))}</small>`;
}

/* ---------------- 發射場面板的額外內容 ---------------- */
async function siteExtras(s) {
  const box = $('#siteExtra');
  if (!box) return;
  const alive = () => infoCtx?.kind === 'site' && infoCtx.s === s && $('#siteExtra');
  let html = '';
  const loc = s.loc;
  if (loc) {
    const pads = (loc.pads || []).filter((p) => p.lat != null);
    const show = box.dataset.all === s.id ? pads : pads.slice(0, 6);
    html += `<div class="sec"><h3>${esc(t('pads_title', { n: pads.length }))}</h3>
      <div class="muted">${esc(t('loc_total', { n: loc.total_launch_count ?? 0 }))}</div>
      ${show.map((p) => `<div class="padrow" data-pad="${p.id}"><b>${esc(p.name)}</b>
        <small>${esc(t('pad_launches', { n: p.launches ?? 0 }))} · ${esc(t(p.active ? 'pad_active' : 'pad_retired'))}</small></div>`).join('')}
      ${pads.length > 6 ? `<button class="btn" id="padsMore">${esc(box.dataset.all === s.id ? t('pads_less') : t('pads_more', { n: pads.length }))}</button>` : ''}
      <div class="muted small">${esc(t('site_extra_src'))}</div></div>`;
  }
  const codes = siteCodes(s);
  if (PC.stats && codes.length) {
    html += `<div class="sec"><h3>${esc(t('site_hist'))}</h3><canvas class="chart" id="siteCv"></canvas><div class="muted small">${esc(t('stat_codes_note'))}</div></div>`;
  }
  html += `<div class="sec"><h3>${esc(t('site_wx'))}</h3><div id="siteWx" class="wx">…</div></div>`;
  box.innerHTML = html;
  box.querySelectorAll('.padrow').forEach((r) => (r.onclick = () => {
    const p = (loc.pads || []).find((x) => String(x.id) === r.dataset.pad); if (p) flyToPad(p);
  }));
  const more = $('#padsMore');
  if (more) more.onclick = () => { box.dataset.all = box.dataset.all === s.id ? '' : s.id; siteExtras(s); };
  if (codes.length && PC.stats && $('#siteCv')) {
    const y1 = new Date().getUTCFullYear();
    drawBars($('#siteCv'), sumSeries(codes.map((c) => PC.stats.bySite[c])), Math.max(1957, y1 - 29), y1);
  }
  const wx = await fetchWeather(s.lat, s.lon, null);
  if (!alive()) return;
  $('#siteWx').innerHTML = wx ? wxHtml(wx, false) : esc(t('wx_fail'));
}

/* ---------------- C5:天氣 (Open-Meteo) ---------------- */
const wxCache = new Map();
async function fetchWeather(lat, lon, when) {
  const q = `latitude=${(+lat).toFixed(2)}&longitude=${(+lon).toFixed(2)}&wind_speed_unit=ms&timezone=UTC`;
  const key = q + '|' + (when ? when.toISOString().slice(0, 13) : 'now' + Math.floor(Date.now() / 600000));
  if (wxCache.has(key)) return wxCache.get(key);
  let res = null;
  try {
    if (!when) {
      const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,wind_speed_10m,wind_gusts_10m,cloud_cover,precipitation,weather_code`)).json();
      const c = j.current;
      if (c) res = { temp: c.temperature_2m, wind: c.wind_speed_10m, gust: c.wind_gusts_10m, cloud: c.cloud_cover, rain: c.precipitation, code: c.weather_code };
    } else {
      const d = when.toISOString().slice(0, 10);
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,cloud_cover,precipitation_probability,precipitation,weather_code&start_date=${d}&end_date=${d}`);
      if (r.status === 400) res = 'out';
      else {
        const j = await r.json(), h = j.hourly;
        let i = when.getUTCHours() + (when.getUTCMinutes() >= 30 ? 1 : 0);
        i = Math.min(i, (h?.time?.length || 1) - 1);
        if (h?.time) res = { temp: h.temperature_2m[i], wind: h.wind_speed_10m[i], gust: h.wind_gusts_10m[i], cloud: h.cloud_cover[i], rain: h.precipitation[i], prob: h.precipitation_probability[i], code: h.weather_code[i] };
      }
    }
  } catch {}
  if (res) wxCache.set(key, res);
  return res;
}
function wxHtml(w, withWarn) {
  if (w === 'out') return esc(t('wx_out'));
  const f = (v, u, d = 0) => (v == null ? '–' : (+v).toFixed(d) + u);
  const warn = [];
  if (withWarn) {
    if ((w.gust ?? 0) >= 15 || (w.wind ?? 0) >= 10) warn.push(t('wx_warn_wind'));
    if ((w.prob ?? 0) >= 40 || (w.rain ?? 0) >= 0.5) warn.push(t('wx_warn_rain'));
  }
  return `<b>${esc(wxText(w.code))}</b> · ${esc(t('wx_temp'))} ${f(w.temp, '°C')} · ${esc(t('wx_wind'))} ${f(w.wind, ' m/s', 1)} (${esc(t('wx_gust'))} ${f(w.gust, ' m/s', 1)})
    · ${esc(t('wx_cloud'))} ${f(w.cloud, '%')} · ${esc(t('wx_rain'))} ${f(w.rain, ' mm', 1)}${w.prob != null ? ` (${w.prob}%)` : ''}
    ${withWarn ? `<div class="wxwarn">${warn.length ? ic('warn', 'tiny') + ' ' + esc(warn.join(' / ')) : ic('check', 'tiny') + ' ' + esc(t('wx_ok'))}</div>` : ''}`;
}

/* ---------------- 翻譯(任務說明) ---------------- */
async function translateToZh(text) {
  const key = 'trc_' + text.length + '_' + [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
  try { const c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.t < 30 * 864e5) return c.v; } catch {}
  let out = null;
  const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  try { // 瀏覽器內建翻譯(Chrome 的 Translator API,在本機執行,不會把文字送出去)
    if (self.Translator) {
      const opt = { sourceLanguage: 'en', targetLanguage: 'zh-Hant' };
      // 只在語言包已下載好時使用(尚未下載會等使用者授權而卡住),每一步都設時間上限
      if ((await within(Translator.availability(opt), 1500)) === 'available') {
        const tr0 = await within(Translator.create(opt), 3000);
        out = await within(tr0.translate(text), 5000);
      }
    }
  } catch {}
  if (!out) { // 備援:MyMemory 免費翻譯(每次 ≤500 字元;任務說明本來就是公開文字)
    const parts = [];
    let cur = '';
    for (const sent of text.split(/(?<=[.!?])\s+/)) {
      if ((cur + ' ' + sent).length > 450 && cur) { parts.push(cur); cur = sent; } else cur = cur ? cur + ' ' + sent : sent;
    }
    if (cur) parts.push(cur);
    const res = [];
    for (const p of parts.slice(0, 6)) {
      const j = await (await fetch('https://api.mymemory.translated.net/get?langpair=en|zh-TW&q=' + encodeURIComponent(p))).json();
      const v = j?.responseData?.translatedText;
      if (j.responseStatus != 200 || !v || /MYMEMORY WARNING/i.test(v)) throw new Error('translate');
      res.push(v);
    }
    out = res.join('');
  }
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v: out })); } catch {}
  return out;
}

/* ---------------- C6:維基百科中文簡介 ---------------- */
const wikiZhCache = new Map();
async function wikiZhExtract(enTitle) {
  if (wikiZhCache.has(enTitle)) return wikiZhCache.get(enTitle);
  let res = null;
  try {
    const a = await (await fetch('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=langlinks&lllang=zh&redirects=1&titles=' + encodeURIComponent(enTitle))).json();
    const zt = Object.values(a.query?.pages || {})[0]?.langlinks?.[0]?.['*'];
    if (zt) {
      const b = await (await fetch('https://zh.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&exintro=1&explaintext=1&exsentences=3&redirects=1&variant=zh-tw&titles=' + encodeURIComponent(zt))).json();
      const p = Object.values(b.query?.pages || {})[0];
      if (p?.extract) res = { text: p.extract, url: 'https://zh.wikipedia.org/wiki/' + encodeURIComponent(zt.replace(/ /g, '_')) };
    }
  } catch {}
  wikiZhCache.set(enTitle, res);
  return res;
}

/* ---------------- C2:發射詳細頁 ---------------- */
function prepInfoSwitch() {
  setFollow(false);
  if (selected) {
    selected.point.pixelSize = 3; selected.point.color = satColor(selected); selected = null; selLabel.show = false;
    if (orbit) { lines.remove(orbit.line); orbit = null; }
  }
}
const fmtN = (v, u, d = 1) => (v == null || v === '' ? null : `${(+v).toLocaleString(locale(), { maximumFractionDigits: d })} ${u}`);
function statusClass(st) {
  const a = st?.abbrev;
  return a === 'Success' ? 'ok' : a === 'Failure' || a === 'Partial Failure' ? 'bad' : a === 'Go' || a === 'In Flight' ? 'go' : 'tbd';
}
function durText(ms) {
  const m = Math.floor(ms / 60000);
  if (m >= 2880) return t('ld_ago_d', { n: Math.floor(m / 1440) });
  if (m >= 120) return t('ld_ago_h', { n: Math.floor(m / 60) });
  return t('ld_ago_m', { n: Math.max(0, m) });
}

let cdTimer = null;
function startCountdown(l) {
  clearInterval(cdTimer);
  const net = l.net ? new Date(l.net) : null;
  const tick = () => {
    const el = $('#cd');
    if (!el || infoCtx?.kind !== 'launch' || infoCtx.l !== l) { clearInterval(cdTimer); return; }
    const show = (a, b, c) => (el.innerHTML = `<b${a.length > 8 ? ' class="long"' : ''}>${esc(a)}</b><em>${esc(b)}</em><small>${esc(c)}</small>`);
    if (!net) { show(t('ld_tbd'), '', t('ld_cd')); return; }
    const d = net - Date.now();
    if (d > 0) {
      const sec = Math.floor(d / 1000), dd = Math.floor(sec / 86400), hh = Math.floor((sec % 86400) / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
      const z = (x) => String(x).padStart(2, '0');
      if (dd > 0) show(String(dd), tx(`天 ${z(hh)}:${z(mm)}:${z(ss)}`, `d ${z(hh)}:${z(mm)}:${z(ss)}`), tx('距離升空', 'to liftoff')); else show(`${z(hh)}:${z(mm)}:${z(ss)}`, '', tx('距離升空', 'to liftoff'));
    } else {
      el.innerHTML = `<b class="long">${esc(t('ld_launched', { t: durText(-d) }))}</b>`;
      // 倒數結束 → 自動播放示意動畫(1 倍速,和真實時間同步);發射後飛行時間內才打開面板也會從對應的 T+ 開始
      const pad = l.pad;
      if (ascent && ascent.l !== l) stopAscent();
      if (!l._autoAsc && !ascent && pad && pad.latitude != null && -d < ascProfile(l).seco * 1000 && !/fail/i.test((typeof l.status === 'object' ? l.status?.name : l.status) || '')) {
        l._autoAsc = true;
        playAscent(l, { speed: 1, offset: -d / 1000 });
      }
    }
  };
  tick(); cdTimer = setInterval(tick, 1000);
}

function showLaunchPanel(l, keepCtx) {
  if (!l) return;
  const s = l._site;
  if (!keepCtx) { prepInfoSwitch(); infoCtx = { kind: 'launch', l, s }; scheduleHash(); }
  const cfg = l.rocket?.configuration || {}, mi = l.mission, pad = l.pad || {}, prov = l.launch_service_provider || {};
  const net = l.net ? new Date(l.net) : null, ws = l.window_start ? new Date(l.window_start) : null, we = l.window_end ? new Date(l.window_end) : null;
  const nameOf = (x) => (x && typeof x === 'object' ? x.name : x);
  const precision = typeof l.net_precision === 'object' ? l.net_precision?.abbrev : l.net_precision; // 即時 API 與預抓檔格式不同
  const dt = (d) => d.toLocaleString(locale(), { hour12: false, timeZoneName: 'short' });
  const kv = (k, v) => (v == null || v === '' || v === '–' ? '' : `<dt>${esc(t(k))}</dt><dd>${v}</dd>`);
  const countries = (Array.isArray(prov.country) ? prov.country : [prov.country]).filter(Boolean).map((c) => tr(LL_COUNTRY_ZH, nameOf(c))).join(' / ');
  const provTxt = prov.name ? `${esc(prov.name)}${prov.type ? ' · ' + esc(tr(LL_PTYPE_ZH, nameOf(prov.type))) : ''}${countries ? ' · ' + esc(countries) : ''}` : '';
  const spec = [
    kv('sp_height', fmtN(cfg.length, 'm')), kv('sp_dia', fmtN(cfg.diameter, 'm', 2)), kv('sp_mass', fmtN(cfg.launch_mass, 't', 0)),
    kv('sp_leo', fmtN(cfg.leo_capacity, 'kg', 0)), kv('sp_gto', fmtN(cfg.gto_capacity, 'kg', 0)), kv('sp_sso', fmtN(cfg.sso_capacity, 'kg', 0)),
    kv('sp_thrust', fmtN(cfg.to_thrust, 'kN', 0)), kv('sp_stages', cfg.max_stage ? esc(cfg.max_stage) : ''),
    kv('sp_reuse', cfg.reusable == null ? '' : esc(t(cfg.reusable ? 'yes' : 'no'))),
    kv('sp_flights', cfg.total_launch_count != null ? `${cfg.total_launch_count}${cfg.successful_launches != null ? ` (${tx('成功', 'success')} ${cfg.successful_launches} / ${tx('失敗', 'failed')} ${cfg.failed_launches ?? 0})` : ''}` : ''),
    kv('sp_first', cfg.maiden_flight ? esc(cfg.maiden_flight) : ''),
  ].join('');
  const links = [
    ...(l.vid_urls || []).map((v) => [v.title || t('ld_webcast'), v.url]), ...(l.info_urls || []).map((v) => [v.title || 'Info', v.url]),
    ...(cfg.wiki_url ? [['Wikipedia · ' + (cfg.name || ''), cfg.wiki_url]] : []), ...(pad.wiki_url ? [['Wikipedia · ' + (pad.name || ''), pad.wiki_url]] : []),
  ].filter(([, u]) => /^https?:\/\//.test(u || ''));
  const imgUrl = (x) => (typeof x === 'string' ? x : x?.image_url); // 即時 API 的圖片是物件,預抓檔是網址字串
  const img = imgUrl(l.image) || imgUrl(cfg.image);
  const srcNote = PC.launchSrc?.from === 'static' ? t('ld_src_static', { t: new Date(PC.launchSrc.updated).toLocaleString(locale(), { hour12: false }) }) : t('ld_src_live');
  $('#info').innerHTML = `
    <button class="close" id="closeInfo" aria-label="${esc(tx('關閉', 'Close'))}">${ic('close')}</button>
    ${s ? `<button class="back" id="ldBack">${esc(t('ld_back', { n: pick(s, 'name') }))}</button>` : ''}
    <h2>${esc(String(l.name).split(' | ')[1] || l.name)}</h2>
    <p class="ic-sub">${esc([cfg.full_name || cfg.name, prov.name].filter(Boolean).join(' · '))}</p>
    <span class="tag st-${statusClass(l.status)}">${esc(llStatus(l.status))}</span>${l.webcast_live ? ` <span class="tag st-bad">● ${esc(t('ld_live'))}</span>` : ''}
    <div class="ic-lead" id="cd"></div>
    ${infoThree([[net ? net.toLocaleDateString(locale(), { month: 'numeric', day: 'numeric' }) : '', tx('日期', 'date')], [net && !/DAY|WEEK|MONTH|QUARTER|YEAR|H[12]$/i.test(precision || '') ? net.toLocaleTimeString(locale(), { hour12: false, hour: '2-digit', minute: '2-digit' }) : '', tx('你的當地時間', 'your local time')], [l.probability != null ? l.probability + '%' : '', tx('天氣適合機率', 'weather go')], [mi?.orbit ? (typeof mi.orbit === 'object' ? mi.orbit.abbrev : '') || '' : '', tx('目標軌道', 'orbit')]])}
    <div class="btnrow ic-btns">
      ${pad.latitude != null ? `<button class="btn" id="ldAscent">${ic('play', 'tiny')} ${esc(t('ld_ascent'))}</button><button class="btn" id="ldFly">${esc(t('ld_fly_pad'))}</button>` : ''}
    </div>
    <div class="ld-spd muted small">${esc(t('ld_ascent_note'))} <select id="ldAscSpd"><option value="1">1×</option><option value="10">10×</option><option value="30" selected>30×</option></select></div>
    <div id="ldHud" class="ld-hud hidden"></div>
    ${mi?.description ? `<div class="sec"><h3>${esc(t('ld_desc'))}</h3><div id="ldDesc" class="ldesc"></div></div>` : ''}
    ${img ? `<div class="photo"><img src="${esc(img)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
    <div class="sec"><h3>${esc(tx('詳細資料', 'Details'))}</h3><dl>
      ${kv('ld_net', net ? esc(dt(net)) + (precision && precision !== 'MIN' ? ` <small>(${esc(precision)})</small>` : '') : esc(t('ld_tbd')))}
      ${ws && we && +ws !== +we ? kv('ld_window', esc(dt(ws)) + ' → ' + esc(we.toLocaleTimeString(locale(), { hour12: false }))) : ''}
      ${kv('ld_provider', provTxt)}
      ${kv('ld_rocket', cfg.full_name || cfg.name ? esc(cfg.full_name || cfg.name) + ` <a href="#" class="rk-inl" data-rkname="${esc(cfg.full_name || cfg.name)}">${ic('book', 'tiny')} ${esc(lang === 'zh' ? '火箭圖鑑' : 'Encyclopedia')}</a>` : '')}
      ${kv('ld_mission', mi?.name ? esc(mi.name) : '')}
      ${kv('ld_purpose', mi?.type ? esc(llMType(mi.type)) : '')}
      ${kv('ld_orbit', mi?.orbit ? esc(llOrbit(mi.orbit)) : '')}
      ${kv('ld_pad', pad.name ? esc(pad.name) + (pad.location?.name ? '<br><small>' + esc(pad.location.name) + '</small>' : '') : '')}
      ${kv('ld_prob', l.probability != null ? esc(l.probability + '%') : '')}
      ${kv('ld_program', (l.program || []).length ? esc(l.program.map(nameOf).join(' / ')) : '')}
      ${kv('ld_fail', l.failreason ? esc(l.failreason) : '')}
    </dl></div>
    ${ytId(l) ? `<div class="sec"><h3>${esc(t('lw_title'))}</h3><div id="ldWeb"><button class="btn" id="ldWebBtn">${ic('play', 'tiny')} ${esc(t('lw_play'))}</button></div></div>` : ''}
    ${net && Date.now() > +net - 3 * 86400e3 && Date.now() < +net + 30 * 86400e3 && pad.latitude != null ? `<div class="sec"><h3>${esc(t('lo_title'))}</h3><div id="ldOrb" class="muted small">…</div></div>` : ''}
    ${pad.latitude != null ? `<div class="sec"><h3>${esc(t('ld_wx'))}</h3><div id="ldWx" class="wx">…</div><div class="muted small">${esc(t('ld_wx_note'))}</div></div>` : ''}
    ${spec ? `<div class="sec"><h3>${esc(t('ld_spec'))}</h3><dl>${spec}</dl></div>` : ''}
    ${links.length ? `<div class="sec"><h3>${esc(t('ld_links'))}</h3>${links.map(([n, u]) => `<a class="lnk" target="_blank" rel="noopener" href="${esc(u)}">${esc(n)}</a>`).join('')}</div>` : ''}
    <div class="muted small">${esc(srcNote)}</div>`;
  $('#info').classList.remove('hidden');
  $('#closeInfo').onclick = () => { infoCtx = null; $('#info').classList.add('hidden'); stopAscent(); restoreView(); };
  const back = $('#ldBack');
  if (back) back.onclick = () => { stopAscent(); showSitePanel(s); };
  const fly = $('#ldFly');
  if (fly) fly.onclick = () => flyToPad({ lat: pad.latitude, lon: pad.longitude });
  const asc = $('#ldAscent');
  if (asc) asc.onclick = () => playAscent(l);
  startCountdown(l);
  const wb = $('#ldWebBtn');
  if (wb) wb.onclick = () => { $('#ldWeb').innerHTML = `<div class="ld-vid"><iframe src="https://www.youtube-nocookie.com/embed/${ytId(l)}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><small class="muted">${esc(t('lw_note'))}</small>`; };
  if ($('#ldOrb')) fillLiveOrbit(l, pad, net);
  if (mi?.description) fillDescription(l, mi.description);
  if (pad.latitude != null) fillLaunchWeather(l, pad, net);
}

async function fillDescription(l, text) {
  const box = $('#ldDesc');
  const alive = () => infoCtx?.kind === 'launch' && infoCtx.l === l && $('#ldDesc');
  if (!box) return;
  if (lang !== 'zh') { box.textContent = text; return; }
  box.innerHTML = `<i>${esc(t('ld_translating'))}</i>`;
  let zh = null;
  try { zh = await translateToZh(text); } catch {}
  if (!alive()) return;
  const bx = $('#ldDesc'); if (!bx) return;
  if (!zh) { bx.innerHTML = `<i>${esc(t('ld_tr_fail'))}</i><div>${esc(text)}</div>`; return; }
  bx.innerHTML = `<div id="ldTxt">${esc(zh)}</div><small class="muted">${esc(t('ld_mt'))} · <a href="#" id="ldTog">${esc(t('ld_orig'))}</a></small>`;
  let orig = false;
  const tg = $('#ldTog'); if (!tg) return;
  tg.onclick = (e) => {
    e.preventDefault(); orig = !orig;
    $('#ldTxt').textContent = orig ? text : zh; e.target.textContent = t(orig ? 'ld_trans' : 'ld_orig');
  };
}
async function fillLaunchWeather(l, pad, net) {
  const alive = () => infoCtx?.kind === 'launch' && infoCtx.l === l && $('#ldWx');
  const w = await fetchWeather(pad.latitude, pad.longitude, net);
  if (!alive()) return;
  $('#ldWx').innerHTML = !w ? esc(t('wx_fail')) : `<small>${esc(net ? t('wx_at') : '')}</small><br>` + wxHtml(w, true);
  if (!net) $('#ldWx').innerHTML = esc(t('ld_tbd'));
}

/* ---------------- C4:示意發射軌跡 ---------------- */
let ascent = null;
function destPoint(lat, lon, bearing, km) {
  const R = 6371, d = km / R, th = bearing * D2R, p1 = lat * D2R, l1 = lon * D2R;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(th));
  const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [p2 / D2R, ((l2 / D2R + 540) % 360) - 180];
}
function guessOrbit(l, lat) {
  const ab = (l.mission?.orbit?.abbrev || '').toUpperCase(), a = Math.abs(lat);
  if (ab === 'SSO') return { alt: 600, inc: 97.8 };
  if (ab === 'POLAR' || ab === 'LEO-P') return { alt: 700, inc: 90 };
  if (ab === 'ISS') return { alt: 420, inc: 51.6 };
  if (ab === 'GTO' || ab === 'GEO' || ab === 'TLI' || ab === 'HELIO' || ab === 'LLO' || ab === 'LUNAR') return { alt: 300, inc: a };
  return { alt: 450, inc: Math.max(a, 53) };
}
function launchBearing(lat, inc) {
  const c = Math.cos(inc * D2R) / Math.cos(lat * D2R);
  if (!isFinite(c) || Math.abs(c) >= 1) return 90;
  const az = Math.asin(c) / D2R;
  return inc >= 90 ? 180 - az : az; // 逆行/極軌道一律往南發射(示意)
}
/* 各型火箭的典型飛行時間表(秒):[一級關機/分離, 入軌(二級關機)]。查不到的型號用二節式預設值。 */
const ASC_PROFILES = [
  [/falcon heavy/i, 154, 500], [/falcon 9/i, 162, 520], [/electron/i, 153, 540],
  [/soyuz/i, 118, 530], [/long march|changzheng|cz-/i, 150, 540], [/ariane 6/i, 130, 560],
  [/ariane 5/i, 140, 540], [/atlas v/i, 270, 1000], [/vulcan/i, 105, 600], [/h-?iia|h3|h-iii/i, 120, 530],
  [/pslv/i, 110, 640], [/gslv/i, 140, 1000], [/new glenn/i, 200, 570], [/starship/i, 160, 520],
];
function ascProfile(l) {
  const n = l.rocket?.configuration?.full_name || l.rocket?.configuration?.name || l.name || '';
  for (const [re, m, e] of ASC_PROFILES) if (re.test(n)) return { meco: m, seco: e, known: true };
  return { meco: 160, seco: 540, known: false };
}
/* 時間 → 距離發射台的地面距離(km)與高度(km):一級燃燒陡升,分離後二級加速平飛入軌 */
function ascState(t, P, alt) {
  const tm = P.meco, ts = P.seco, A = Math.min(alt, 300);
  if (t <= tm) { const u = t / tm; return { dr: 90 * Math.pow(u, 2.2), h: 68 * Math.pow(u, 1.6) }; }
  const u = Math.min(1, (t - tm) / (ts - tm));
  return { dr: 90 + 2000 * Math.pow(u, 1.3), h: 68 + (A - 68) * (1 - Math.pow(1 - u, 2.2)) };
}
function stopAscent() {
  if (!ascent) return;
  viewer.scene.preRender.removeEventListener(ascentTick);
  ascent.ents.forEach((e) => viewer.entities.remove(e));
  ascent = null;
  const h = $('#ldHud'); if (h) h.classList.add('hidden');
}
function ascentTick() {
  if (!ascent) return;
  if (infoCtx?.kind !== 'launch' || infoCtx.l !== ascent.l) { stopAscent(); return; }
  const A = ascent, k = Math.min(1, (performance.now() - A.t0) / A.dur), N = A.pts.length - 1, f = k * N, i = Math.min(N - 1, Math.floor(f));
  A.head = C.Cartesian3.lerp(A.pts[i], A.pts[i + 1], f - i, new C.Cartesian3());
  A.cur = A.pts.slice(0, i + 1).concat([A.head]);
  A.done = k >= 1;
  const T = k * A.P.seco, st = A.st[Math.min(N, Math.round(f))], hud = $('#ldHud');
  if (hud && performance.now() - (A.lastHud || 0) > 120) {
    A.lastHud = performance.now();
    const mm = (x) => String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(Math.floor(x % 60)).padStart(2, '0');
    const ev = T >= A.P.seco ? t('as_orbit') : T >= A.P.meco ? t('as_stage2') : t('as_stage1');
    hud.classList.remove('hidden');
    hud.innerHTML = `<b>T+${mm(T)}</b> · ${esc(ev)}<br>${esc(t('as_alt'))} <b>${st.h.toFixed(0)} km</b> · ${esc(t('as_spd'))} <b>${st.v.toFixed(1)} km/s</b> <small>${esc(t('as_est'))}</small>`;
  }
}
function playAscent(l, opt = {}) {
  stopAscent();
  const pad = l.pad; if (!pad || pad.latitude == null) return;
  const lat = +pad.latitude, lon = +pad.longitude, o = guessOrbit(l, lat), az = launchBearing(lat, o.inc), N = 120, pts = [], st = [];
  const P = ascProfile(l), spd = opt.speed || +($('#ldAscSpd')?.value || 30);
  if (opt.speed && $('#ldAscSpd')) $('#ldAscSpd').value = String(opt.speed);
  let prev = null;
  for (let i = 0; i <= N; i++) {
    const T = (i / N) * P.seco, g = ascState(T, P, o.alt), [la, lo] = destPoint(lat, lon, az, g.dr);
    pts.push(C.Cartesian3.fromDegrees(lo, la, g.h * 1000));
    const dt = P.seco / N, v = prev ? Math.hypot(g.dr - prev.dr, g.h - prev.h) / dt : 0;
    st.push({ h: g.h, v }); prev = g;
  }
  ascent = { l, pts, st, P, t0: performance.now() - ((opt.offset || 0) * 1000) / spd, dur: (P.seco / spd) * 1000, cur: [pts[0], pts[1]], head: pts[0], done: false, ents: [] };
  const A = ascent;
  A.ents.push(viewer.entities.add({ polyline: { positions: pts, width: 2, material: new C.PolylineDashMaterialProperty({ color: C.Color.WHITE.withAlpha(0.35), dashLength: 16 }) } }));
  A.ents.push(viewer.entities.add({ polyline: { positions: new C.CallbackProperty(() => A.cur, false), width: 5, material: new C.PolylineGlowMaterialProperty({ glowPower: 0.25, color: C.Color.ORANGE }) } }));
  const mecoIdx = Math.round((P.meco / P.seco) * N);
  A.ents.push(viewer.entities.add({ position: pts[mecoIdx], point: { pixelSize: 7, color: C.Color.YELLOW, outlineColor: C.Color.BLACK, outlineWidth: 1 },
    label: { text: t('as_sep'), font: '12px sans-serif', fillColor: C.Color.YELLOW, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(10, -10), horizontalOrigin: C.HorizontalOrigin.LEFT } }));
  A.ents.push(viewer.entities.add({
    position: new C.CallbackProperty(() => A.head, false),
    point: { pixelSize: 11, color: C.Color.WHITE, outlineColor: C.Color.ORANGE, outlineWidth: 3 },
    label: { text: new C.CallbackProperty(() => (A.done ? `${Math.round(o.alt)} km · ${o.inc.toFixed(0)}°` : ''), false), font: '13px sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(14, -14) },
  }));
  viewer.scene.preRender.addEventListener(ascentTick);
  saveView(); setFollow(false);
  const sph = C.BoundingSphere.fromPoints(pts);
  viewer.camera.flyToBoundingSphere(sph, {
    offset: new C.HeadingPitchRange(az * D2R, -0.55, Math.max(1.8e6, sph.radius * 3.2)), duration: 1.8,
    complete: () => viewer.camera.lookAtTransform(C.Matrix4.IDENTITY), cancel: () => viewer.camera.lookAtTransform(C.Matrix4.IDENTITY),
  });
}

/* ---------------- 直播(YouTube 嵌入) ---------------- */
function ytId(l) {
  for (const v of l.vid_urls || []) {
    const m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|live\/|embed\/))([\w-]{11})/.exec(v.url || '');
    if (m) return m[1];
  }
  return null;
}

/* ---------------- 發射後的真實軌道(CelesTrak 近 30 天發射) ---------------- */
function hav(la1, lo1, la2, lo2) {
  const dp = (la2 - la1) * D2R, dl = (lo2 - lo1) * D2R, a = Math.sin(dp / 2) ** 2 + Math.cos(la1 * D2R) * Math.cos(la2 * D2R) * Math.sin(dl / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/* 步驟 1:SATCAT 近 30 天有「發射日期」,先用日期挑出當天的發射組(國際編號 YYYY-NNN)。
 * 步驟 2:當天有多組時,把各組軌道倒推回發射時刻,選軌跡通過發射台的那組。 */
function trackMinDist(rec, pad, netMs) {
  let min = 1e9;
  for (let m = -5; m <= 25; m += 0.5) {
    const d = new Date(netMs + m * 60e3), pv = satellite.propagate(rec, d);
    if (!pv.position) continue;
    const g = satellite.eciToGeodetic(pv.position, satellite.gstime(d));
    min = Math.min(min, hav(+pad.latitude, +pad.longitude, g.latitude / D2R, g.longitude / D2R));
  }
  return min;
}
/* 編號超過 99999 的新物體沒有 TLE,只有 OMM(JSON)。轉成 TLE 格式(編號用 Alpha-5:101527 → A1527)讓 satellite.js 與地圖使用。 */
function a5(n) { if (n < 100000) return String(n).padStart(5, '0'); return 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(n / 10000) - 10] + String(n % 10000).padStart(4, '0'); }
function tleCk(l) { let c = 0; for (const ch of l) { if (ch >= '0' && ch <= '9') c += +ch; else if (ch === '-') c++; } return l + (c % 10); }
function expFmt(b) {
  if (!b) return ' 00000-0';
  let e = Math.floor(Math.log10(Math.abs(b))) + 1, m = Math.round(Math.abs(b) / Math.pow(10, e) * 1e5);
  if (m >= 100000) { m = 10000; e++; }
  return (b < 0 ? '-' : ' ') + String(m).padStart(5, '0') + (e < 0 ? '-' : '+') + Math.abs(e);
}
function ommToTle(o) {
  const d = new Date(o.EPOCH.endsWith('Z') ? o.EPOCH : o.EPOCH + 'Z'), y0 = Date.UTC(d.getUTCFullYear(), 0, 1), doy = (d - y0) / 86400000 + 1;
  const ep = String(d.getUTCFullYear() % 100).padStart(2, '0') + doy.toFixed(8).padStart(12, '0');
  const num = a5(+o.NORAD_CAT_ID), id = String(o.OBJECT_ID || ''), im = /^(\d{4})-(\d{3})([A-Z]*)/.exec(id);
  const intl = im ? (im[1].slice(2) + im[2] + im[3]).padEnd(8, ' ') : '        ';
  const nd = +o.MEAN_MOTION_DOT || 0, ndS = (nd < 0 ? '-' : ' ') + Math.abs(nd).toFixed(8).slice(1);
  const f4 = (v) => (+v).toFixed(4).padStart(8, ' ');
  const l1 = tleCk(`1 ${num}U ${intl} ${ep} ${ndS} ${' 00000-0'} ${expFmt(+o.BSTAR)} 0 ${String(+o.ELEMENT_SET_NO || 0).padStart(4, ' ')}`);
  const l2 = tleCk(`2 ${num} ${f4(o.INCLINATION)} ${f4(o.RA_OF_ASC_NODE)} ${Math.round(+o.ECCENTRICITY * 1e7).toString().padStart(7, '0')} ${f4(o.ARG_OF_PERICENTER)} ${f4(o.MEAN_ANOMALY)} ${(+o.MEAN_MOTION).toFixed(8).padStart(11, ' ')}${String(+o.REV_AT_EPOCH || 0).padStart(5, ' ')}`);
  return [String(o.OBJECT_NAME || num).trim(), l1, l2];
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
async function findLaunchSats(pad, netMs) {
  const sc = await withTimeout(fetchCached('sc_last30', 'https://celestrak.org/satcat/records.php?GROUP=last-30-days&FORMAT=json', true, 3 * 3600e3), 15000);
  const day = (ms) => new Date(ms).toISOString().slice(0, 10), days = new Set([day(netMs), day(netMs - 86400e3), day(netMs + 86400e3)]);
  const groups = new Map();
  for (const r of sc || []) {
    if (!days.has(r.LAUNCH_DATE) || !r.OBJECT_ID) continue;
    const k = r.OBJECT_ID.slice(0, 8);
    if (!groups.has(k)) groups.set(k, r.LAUNCH_DATE);
  }
  const cands = [];
  for (const [k, ld] of groups) {
    let js; try { js = await withTimeout(fetchCached('omm_i' + k, `https://celestrak.org/NORAD/elements/gp.php?INTDES=${k}&FORMAT=json`, true, 3600e3), 15000); } catch { continue; }
    const arr = (Array.isArray(js) ? js : []).map(ommToTle);
    if (!arr.length) continue;
    const rec = satellite.twoline2satrec(arr[0][1], arr[0][2]); if (rec.error) continue;
    cands.push({ key: k, ld, arr, rec, min: trackMinDist(rec, pad, netMs) });
  }
  if (!cands.length) return null;
  cands.sort((x, y) => x.min - y.min);
  const best = cands[0];
  return cands.length === 1 || best.min < 400 ? best : null;     // 只有一組就採用;多組時要軌跡真的通過發射台才採用
}
async function fillLiveOrbit(l, pad, net) {
  const box = $('#ldOrb'), alive = () => infoCtx?.kind === 'launch' && infoCtx.l === l && $('#ldOrb');
  if (!box) return;
  const stName = typeof l.status === 'object' ? l.status?.name : l.status;
  if (+net > Date.now()) { box.textContent = t('lo_wait'); return; }
  if (/fail/i.test(stName || '')) { box.textContent = t('lo_failed'); return; }
  box.textContent = t('loading');
  let m;
  try { m = await findLaunchSats(pad, +net); }
  catch (e) { if (alive()) box.textContent = t('lo_fail'); return; }
  if (!alive()) return;
  if (!m) { box.textContent = t('lo_none'); return; }
  const rec = m.rec, per = (2 * Math.PI) / rec.no, a = Math.cbrt(398600.4418 * Math.pow(per * 60 / (2 * Math.PI), 2));
  const perig = a * (1 - rec.ecco) - 6378.137, apog = a * (1 + rec.ecco) - 6378.137;
  box.innerHTML = `<div>${esc(t('lo_found', { n: m.arr.length, id: m.key }))}</div>
    <dl><dt>${esc(t('lo_inc'))}</dt><dd>${(rec.inclo / D2R).toFixed(1)}°</dd><dt>${esc(t('lo_alt'))}</dt><dd>${perig.toFixed(0)} × ${apog.toFixed(0)} km</dd><dt>${esc(t('lo_per'))}</dt><dd>${per.toFixed(1)} min</dd></dl>
    <button class="btn" id="ldOrbShow">${esc(t('lo_show'))}</button><div class="muted small">${esc(t('lo_note'))}</div>`;
  $('#ldOrbShow').onclick = () => {
    const text = m.arr.map((r) => r.join('\n')).join('\n');
    addSats('custom', text); applyVisibility();
    const raw = m.arr[0][1].substring(2, 7).trim(), first = satMap.get(isNaN(+raw) ? raw : String(+raw));
    if (first) { stopAscent(); select(first); }
  };
}

/* ---------------- C7:太空中的人 ---------------- */
function isoDays(d) { const m = /P(?:(\d+)D)?/.exec(d || ''); return m && m[1] ? +m[1] : 0; }
const CRAFT_SAT = { ISS: '25544', Tiangong: '48274' };
function astroTabHtml() {
  const A = PC.astro;
  if (!A) return `<div class="empty">${t('loading')}</div>`;
  const ppl = (A.people || []).filter((p) => !/^(Starman|Laika)$/i.test(p.name) && p.agency_abbrev !== 'CCCP');
  if (!ppl.length) return `<div class="empty">${t('astro_none')}</div>`;
  const groups = {};
  // 預抓檔沒有所在太空船時,依機構粗略歸類(中國航天員 → 天宮,其餘 → 國際太空站)
  ppl.forEach((p) => { (groups[p.craft || (/^(CNSA|CMSA)$/.test(p.agency_abbrev) ? 'Tiangong' : 'ISS')] ||= []).push(p); });
  const names = Object.keys(groups).sort((a, b) => (a === '_') - (b === '_') || groups[b].length - groups[a].length);
  const upd = A.updated ? new Date(A.updated).toLocaleString(locale(), { hour12: false }) : '';
  return `<div class="muted small">${esc(t('astro_title', { n: ppl.length }))} · ${esc(t('astro_click'))}</div>` + names.map((c) => `
    <div class="astro-g"><h4>${esc(c === '_' ? t('astro_other') : (I18N[lang]['craft_' + c] || c))} (${groups[c].length})</h4>
    ${groups[c].map((p) => `<div class="item astro" data-id="${esc(String(p.id))}">
      ${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '<span class="ph"></span>'}
      <div><b>${esc(p.name)}</b><small>${esc([p.agency_abbrev || p.agency, tr(LL_COUNTRY_ZH, p.nationality)].filter(Boolean).join(' · '))}</small>
      <small>${esc(t('astro_days', { n: isoDays(p.time_in_space) }))}${p.flights_count ? ' · ' + esc(t('astro_flights', { n: p.flights_count })) : ''}</small></div></div>`).join('')}</div>`).join('') +
    `<div class="muted small">${esc(t('astro_src'))}${upd ? ' · ' + esc(t('astro_updated', { t: upd })) : ''}</div>`;
}
function bindAstro(el) {
  el.querySelectorAll('.astro').forEach((it) => (it.onclick = () => { const p = (PC.astro.people || []).find((x) => String(x.id) === it.dataset.id); if (p) showAstro(p); }));
}
/* 太空人資訊卡:照片、這次的任務、搭哪艘船、經歷;資料由 prefetch.py 每小時從 Launch Library 更新 */
function showAstro(p, keep) {
  const info = $('#info'), craft = p.craft || (/^(CNSA|CMSA)$/.test(p.agency_abbrev) ? 'Tiangong' : 'ISS'), day = (x) => (x ? new Date(x).toLocaleDateString(locale(), { year: 'numeric', month: 'numeric', day: 'numeric' }) : '');
  const [rk, ms] = String(p.mission || '').split(' | '), since = p.mission_net ? Math.max(0, Math.floor((Date.now() - Date.parse(p.mission_net)) / 864e5)) : null, same = !p.ship || !ms || ms.includes(p.ship) || !/^(Shenzhou|Soyuz)/.test(p.ship);
  const row = (k, v) => (v || v === 0 ? `<dt>${esc(k)}</dt><dd>${esc(String(v))}</dd>` : '');
  if (!keep) prepInfoSwitch();
  infoCtx = { kind: 'astro', p };
  info.innerHTML = `
    <button class="close" id="closeInfo" aria-label="${esc(tx('關閉', 'Close'))}">${ic('close')}</button>
    <h2>${esc(p.name)}</h2>
    <span class="tag" style="background:#f48fb1">${esc([p.agency_abbrev || p.agency, tr(LL_COUNTRY_ZH, p.nationality)].filter(Boolean).join(' · '))}</span>
    ${since != null ? `<div class="ic-lead"><b>${since}</b><em>${esc(tx('天', 'days'))}</em><small>${esc(tx('這次已經在太空', 'in space on this mission'))}</small></div>` : ''}
    ${infoThree([[isoDays(p.time_in_space) ? isoDays(p.time_in_space) + tx(' 天', ' d') : '', tx('累計在太空', 'total in space')], [p.flights_count || '', tx('飛行次數', 'flights')], [p.spacewalks ?? '', tx('太空漫步', 'spacewalks')]])}
    ${p.photo || p.image ? `<div class="photo as-ph"><img src="${esc(p.photo || p.image)}" alt="${esc(p.name)}" referrerpolicy="no-referrer" onerror="this.parentElement.remove()">${p.credit ? `<div class="cap">${esc(p.credit)}</div>` : ''}</div>` : ''}
    <div class="sec"><h3>${esc(tx('現在的任務', 'Current mission'))}</h3>
      <dl>${row(tx('人在', 'Where'), I18N[lang]['craft_' + craft] || craft)}${row(tx('任務', 'Mission'), ms || p.mission)}${row(tx('升空', 'Launched'), p.mission_net && day(p.mission_net) + (since != null ? tx(`(已經 ${since} 天)`, ` (${since} days ago)`) : ''))}${row(tx('火箭', 'Rocket'), ms && rk)}${row(same ? tx('太空船', 'Spacecraft') : tx('預定搭乘返回', 'Return craft'), p.ship)}</dl>
      <button type="button" class="btn" id="asGo">${esc(tx('飛到' + (I18N.zh['craft_' + craft] || craft).replace(/ \(.*/, ''), 'Fly to the ' + (I18N.en['craft_' + craft] || craft).replace(/ \(.*/, '')))}</button></div>
    <div class="sec"><h3>${esc(tx('經歷', 'Career'))}</h3>
      <dl>${row(tx('累計在太空', 'Total time in space'), t('astro_days', { n: isoDays(p.time_in_space) }).replace(/^在太空 /, ''))}${row(tx('飛行次數', 'Flights'), p.flights_count)}${row(tx('太空漫步', 'Spacewalks'), p.spacewalks ? tx(p.spacewalks + ' 次', p.spacewalks) : tx('還沒有', 'none yet'))}${row(tx('第一次上太空', 'First flight'), day(p.first_flight))}${row(tx('年齡', 'Age'), p.age)}</dl>
      ${p.bio ? '<div class="ldesc" id="asBio"></div>' : ''}${p.wiki ? `<a class="lnk" target="_blank" rel="noopener" href="${esc(p.wiki)}">Wikipedia</a>` : ''}</div>
    <div class="muted small">${esc(tx('資料與照片:Launch Library 2', 'Data and photo: Launch Library 2'))}</div>`;
  info.classList.remove('hidden');
  $('#closeInfo').onclick = () => { infoCtx = null; info.classList.add('hidden'); };
  $('#asGo').onclick = async () => {
    const id = CRAFT_SAT[craft]; let s = id && satMap.get(id); if (id && !s) { try { s = await loadSingle(id); } catch { } }
    if (s) { if (!s.vis) { layerState.stations.on = true; await loadLayer('stations'); applyVisibility(); } select(s); }
  };
  const bio = $('#asBio'); if (!bio) return; bio.textContent = p.bio;
  if (lang === 'zh') translateToZh(p.bio).then((z) => { if (z && z !== p.bio && infoCtx?.kind === 'astro' && infoCtx.p === p && bio.isConnected) { bio.textContent = z; bio.insertAdjacentHTML('afterend', `<div class="muted small">${esc(t('sm_mt'))}</div>`); } }).catch(() => {});
}

function phaseCLangChanged() {
  initStatsUI();
  if (infoCtx?.kind === 'launch') showLaunchPanel(infoCtx.l, true); else if (infoCtx?.kind === 'astro') showAstro(infoCtx.p, true);
}

Object.assign(I18N.zh, {
  lw_title: '直播', lw_play: '在此觀看直播(YouTube)', lw_note: '直播由發射服務商提供,可能因版權或地區無法播放;完整連結在下方。',
  lo_title: '入軌後的真實位置', lo_wait: '發射後數小時內,CelesTrak 會公布新衛星的軌道,屆時這裡會自動出現真實位置。', lo_failed: '這次發射沒有成功入軌,沒有軌道資料。',
  lo_fail: '暫時抓不到 CelesTrak 的軌道資料(同一份資料 2 小時內只能下載一次),稍後再試。', lo_none: 'CelesTrak 尚未公布這次發射的軌道(通常要等發射後數小時)。',
  lo_found: '找到 {n} 個物體(國際編號 {id})', lo_inc: '軌道傾角', lo_alt: '近地點 × 遠地點', lo_per: '週期', lo_show: '在地圖上顯示並追蹤',
  lo_note: '比對方式:用 CelesTrak 的發射日期找出當天的發射組;當天有多組時,把軌道倒推回發射時刻,選軌跡通過發射台的那組。軌道為 CelesTrak 的最新公布值。',
  as_stage1: '一級燃燒', as_stage2: '二級燃燒', as_orbit: '入軌', as_alt: '高度', as_spd: '速度', as_est: '(估算)', as_sep: '一二級分離',
});
Object.assign(I18N.en, {
  lw_title: 'Webcast', lw_play: 'Watch the webcast here (YouTube)', lw_note: 'Provided by the launch provider; may be blocked by copyright or region. Full links are below.',
  lo_title: 'Real orbit after launch', lo_wait: 'Within hours after launch CelesTrak publishes the new orbit; the real position will appear here.', lo_failed: 'This launch did not reach orbit, so there is no orbit data.',
  lo_fail: 'Could not fetch CelesTrak data right now (the same file can be downloaded once every 2 hours). Try again later.', lo_none: 'CelesTrak has not published this launch yet (usually a few hours after launch).',
  lo_found: 'Found {n} object(s) (designator {id})', lo_inc: 'Inclination', lo_alt: 'Perigee × apogee', lo_per: 'Period', lo_show: 'Show on map and follow',
  lo_note: 'Matching: CelesTrak launch date picks the launch group of that day; if several, orbits are propagated back to launch time and the one whose track passes the pad is chosen. Orbit = latest CelesTrak values.',
  as_stage1: 'First stage burn', as_stage2: 'Second stage burn', as_orbit: 'Orbit insertion', as_alt: 'Altitude', as_spd: 'Speed', as_est: '(estimated)', as_sep: 'Stage separation',
});
