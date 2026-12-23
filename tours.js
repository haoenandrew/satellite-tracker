/* 太空故事劇場(互動導覽)與太空觀測護照(成就徽章) */
'use strict';

/* ================= 護照 ================= */
const BADGES = [
  { id: 'crew', e: 'astro', zh: '初見太空人', en: 'Meet the crew', hz: '選取載有太空人的太空站(國際太空站或天宮)', he: 'Select a crewed space station (ISS or Tiangong)' },
  { id: 'tw', e: 'flag', zh: '寶島守望者', en: 'Island watcher', hz: '選取一顆台灣的衛星(例如福衛五號)', he: 'Select a Taiwanese satellite (e.g. FORMOSAT-5)' },
  { id: 'pass', e: 'telescope', zh: '追光者', en: 'Light chaser', hz: '看到一次「肉眼可見」的過境預報', he: 'See a naked-eye visible pass forecast' },
  { id: 'cmp', e: 'scale', zh: '軌道極限', en: 'Orbit extremes', hz: '在「衛星比較」同時放一顆低軌與一顆同步軌道衛星', he: 'Compare a LEO and a GEO satellite side by side' },
  { id: 'dsn', e: 'dish', zh: '深空接線生', en: 'Deep-space operator', hz: '在太陽系模式打開 DSN 深空網路畫面', he: 'Open the DSN view in solar-system mode' },
  { id: 'dice', e: 'dice', zh: '好奇寶寶', en: 'Curious mind', hz: '按一次「隨機探索」骰子', he: 'Press the random-explore dice once' },
  { id: 'win', e: 'window', zh: '太空人視角', en: 'Astronaut view', hz: '使用一次衛星「窗外視角」', he: 'Use the satellite window view once' },
  { id: 'card', e: 'camera', zh: '明信片收藏家', en: 'Postcard collector', hz: '匯出一張太空明信片', he: 'Export a space postcard' },
  { id: 'rocket', e: 'rocket', zh: '火箭迷', en: 'Rocket fan', hz: '在火箭圖鑑存一張火箭明信片', he: 'Save a rocket postcard in the encyclopedia' },
  { id: 'tour', e: 'theatre', zh: '故事迷', en: 'Story lover', hz: '完整看完一個太空故事劇場', he: 'Finish one Space Story' },
];
let PP = [];
try { PP = JSON.parse(localStorage.getItem('passport') || '[]'); } catch {}
function earnBadge(id) {
  if (PP.includes(id)) return;
  const b = BADGES.find((x) => x.id === id); if (!b) return;
  PP.push(id);
  try { localStorage.setItem('passport', JSON.stringify(PP)); } catch {}
  const el = document.createElement('div'); el.className = 'pp-toast';
  el.innerHTML = `<span class="pp-e">${ic(b.e)}</span><div><b>${esc(tx('獲得徽章', 'Badge earned'))}: ${esc(tx(b.zh, b.en))}</b><small>${esc(tx(b.hz, b.he))}</small></div>`;
  document.body.appendChild(el); setTimeout(() => el.classList.add('show'), 20);
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 500); }, 4800);
  ppRedraw();
}
function ppRedraw() {
  const n = $('#uxPassN'); if (n) n.textContent = PP.length;
  const m = $('#ppModal'); if (m && !m.classList.contains('hidden')) ppOpen(true);
}
function ppOpen(keep) {
  let m = $('#ppModal');
  if (!m) { document.body.insertAdjacentHTML('beforeend', '<div id="ppModal" class="pp-modal hidden"></div>'); m = $('#ppModal'); }
  m.classList.remove('hidden');
  m.innerHTML = `<div class="pp-card"><button class="close" id="ppClose" aria-label="${esc(tx('關閉', 'Close'))}">${ic('close')}</button><h2>${ic('medal')} ${esc(tx('太空觀測護照', 'Space Passport'))} <small>${PP.length} / ${BADGES.length}</small></h2>
    <div class="pp-grid">${BADGES.map((b) => `<div class="pp-b ${PP.includes(b.id) ? 'on' : ''}"><span class="pp-e">${ic(PP.includes(b.id) ? b.e : 'lock')}</span><b>${esc(tx(b.zh, b.en))}</b><small>${esc(tx(b.hz, b.he))}</small></div>`).join('')}</div>
    <div class="muted small">${esc(tx('徽章只存在這台裝置的瀏覽器裡,不會上傳。', 'Badges are stored only in this browser and never uploaded.'))}</div></div>`;
  $('#ppClose').onclick = () => m.classList.add('hidden');
  if (!keep) { m.onclick = (e) => { if (e.target === m) m.classList.add('hidden'); }; $('#ppClose').focus(); }
}
function ppPoll() {
  try {
    if (typeof selected !== 'undefined' && selected) {
      if (selected.id === '25544' || selected.id === '48274') earnBadge('crew');
      if (selected.groups && selected.groups.has('taiwan')) earnBadge('tw');
    }
    if (document.querySelector('#info .pass .vis.ok')) earnBadge('pass');
    const c = typeof PE !== 'undefined' && PE.cmp;
    if (c && c.a && c.b && new Set([c.a.cls, c.b.cls]).has('LEO') && new Set([c.a.cls, c.b.cls]).has('GEO')) earnBadge('cmp');
    if (typeof SOL !== 'undefined' && SOL.open && typeof S5 !== 'undefined' && S5.tool === 'dsn') earnBadge('dsn');
  } catch {}
}

/* ================= 導覽 ================= */
const TOUR = { cur: null, i: 0, timer: null, paused: false, usedSolar: false };
const tourWait = (ms) => new Promise((r) => setTimeout(r, ms));
const flyHere = (lon, lat, h, dur = 2.2) => viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(lon, lat, h), duration: dur });
async function tourSelect(id) {
  let s = satMap.get(String(id)); if (!s) { try { s = await loadSingle(id); } catch {} }
  if (s) select(s);
  return s;
}
const TOURS = [
  { id: 'collision', ic: 'impact', zh: '2009 美俄衛星大相撞', en: '2009 satellite collision',
    dz: '兩顆衛星在太空相撞,留下上千片碎片', de: 'Two satellites collide and leave thousands of fragments',
    steps: [
      { zh: '2009 年 2 月 10 日,美國的銥 33(Iridium 33)通訊衛星,與已報廢的俄羅斯衛星宇宙 2251(Cosmos 2251),在西伯利亞北部上空約 790 公里處,以每秒約 11.7 公里的相對速度相撞。',
        en: 'On 10 February 2009 the US Iridium 33 communications satellite and the defunct Russian Cosmos 2251 collided about 790 km above northern Siberia, closing at roughly 11.7 km/s.',
        run: async () => { await applyPreset({ groups: ['cosmos-2251-debris', 'iridium-33-debris'] }); } },
      { zh: '碰撞讓兩顆衛星瞬間粉碎成兩千多片可追蹤的碎片。畫面上每個點都是其中一片,沿著各自的軌道面慢慢散開。',
        en: 'The impact shattered both satellites into more than two thousand trackable fragments. Each dot is one piece, slowly spreading along its own orbit plane.',
        run: async () => { flyHere(97.9, 72.5, 5.5e6, 2.8); } },
      { zh: '拉遠看,碎片已經包住整個地球。碎片會在軌道上停留數十年;它們若再撞上別的衛星,又會產生更多碎片,這個連鎖反應叫做「凱斯勒效應」。',
        en: 'Zoomed out, the debris now wraps the Earth. It stays for decades, and each new impact creates more debris — a chain reaction known as the Kessler syndrome.',
        run: async () => { flyHere(121, 24, 2.4e7, 2.8); } },
      { zh: '想知道現在有哪些物體會靠得很近?打開左側「更多」→「相撞預警」,可以看到用白話分級的風險。',
        en: 'Want to see what is passing close right now? Open "More" → "Close approaches" on the left for plain-language risk levels.',
        run: async () => { uxSetLeft(true); showPane('more'); openSection('secConj'); } },
    ] },
  { id: 'taiwan', ic: 'flag', zh: '台灣的太空足跡', en: "Taiwan's space footprint",
    dz: '從福衛五號到福衛八號,看台灣的衛星家族', de: 'From FORMOSAT-5 to FORMOSAT-8A',
    steps: [
      { zh: '這是「台灣的衛星」圖層,包含福衛系列等在軌道上的台灣衛星。',
        en: 'This is the "Taiwan satellites" layer: FORMOSAT-series and other Taiwanese satellites in orbit.',
        run: async () => { await applyPreset({ groups: ['taiwan'], view: [121, 24, 5.5e6] }); } },
      { zh: '福衛五號(2017 年發射)是台灣第一顆自主研製的光學遙測衛星,在太陽同步軌道上,每天在差不多的當地時間飛過同一地點。',
        en: 'FORMOSAT-5 (2017) is Taiwan\'s first home-built optical remote-sensing satellite, in a sun-synchronous orbit that passes each place at about the same local time every day.',
        run: async () => { await tourSelect(42920); } },
      { zh: '福衛八號 A(2025 年底發射)是福衛八號系列的第一顆,從美國加州范登堡由 SpaceX 的火箭送上太空。',
        en: 'FORMOSAT-8A (late 2025) is the first of the FORMOSAT-8 series, launched by SpaceX from Vandenberg in California.',
        run: async () => { await tourSelect(66666); } },
      { zh: '台灣自己的發射場在屏東九鵬基地,用來發射探空火箭。',
        en: 'Taiwan\'s own launch site is Jiupeng base in Pingtung, used for sounding rockets.',
        run: async () => { flyHere(120.88, 22.25, 1.2e5, 2.6); } },
    ] },
  { id: 'iss', ic: 'eye', zh: '今晚抓到國際太空站', en: 'Spot the ISS tonight',
    dz: '看下一次肉眼可見的過境,和為什麼天黑才看得到', de: 'The next naked-eye pass and why you need darkness',
    steps: [
      { zh: '先把觀測點設在台北(你也可以在「位置」分頁改成自己的位置)。接著選取國際太空站。',
        en: 'First the observer is set to Taipei (you can change it in the "Location" tab). Then the ISS is selected.',
        run: async () => { if (!obs) setObserver(CITIES[0].lat, CITIES[0].lon, { city: CITIES[0] }, false); await tourSelect(25544); await tourWait(800); } },
      { zh: null, en: null, dyn: 'pass', run: async () => {} },
      { zh: '這是站在地面「仰望」的畫面:鏡頭放在你的位置,朝太空站會飛過的方向看。',
        en: 'This is the "look up" view: the camera sits at your location, looking where the station will pass.',
        run: async () => { TOUR.lookPass && TOUR.lookPass(); } },
      { zh: '為什麼要天黑才看得到?太空站自己不發光,是反射陽光。只有地面已經天黑、但高空的太空站還照得到陽光時,我們才看得見它,所以最好的時機是日落後或日出前。',
        en: 'Why does it need to be dark? The station is lit by sunlight, not its own. You only see it when the ground is dark but the station, high up, is still in sunlight — shortly after sunset or before sunrise.',
        run: async () => {} },
    ] },
  { id: 'voyager', ic: 'planet', zh: '人類最遠的信使', en: "Humanity's farthest messenger",
    dz: '旅行者 1 號與 NASA 深空網路', de: 'Voyager 1 and NASA\'s Deep Space Network',
    steps: [
      { zh: '我們進入太陽系模式。旅行者 1 號(1977 年發射)是離地球最遠的人造物體,已經飛出太陽風層,進入星際空間。',
        en: 'We enter solar-system mode. Voyager 1 (launched 1977) is the most distant human-made object, now beyond the heliosphere in interstellar space.',
        run: async () => { TOUR.usedSolar = true; await solOpen(); let n = 0; while (!(SOL.ready && SOL.byTag) && n++ < 60) await tourWait(300); const e = [...SOL.byTag.entries()].find(([, v]) => v.m && v.m.name === 'Voyager 1'); if (e) solSelectMission(e[0]); } },
      { zh: 'NASA 深空網路(DSN)在加州、馬德里、坎培拉的大型天線,輪流接收它微弱的訊號。這是 DSN 畫面。',
        en: 'NASA\'s Deep Space Network antennas in California, Madrid and Canberra take turns receiving its faint signal. This is the DSN view.',
        run: async () => { document.getElementById('solDsnBtn')?.click(); } },
      { zh: '訊號以光速傳播,單程仍要二十多個小時。你按一次指令、等到回覆,中間隔了將近兩天。右側資訊卡可以看到它此刻離我們多遠。',
        en: 'Signals travel at the speed of light, yet one way still takes over twenty hours — a command and its reply are almost two days apart. The info card shows how far it is right now.',
        run: async () => { const e = [...SOL.byTag.entries()].find(([, v]) => v.m && v.m.name === 'Voyager 1'); if (e) solSelectMission(e[0]); } },
    ] },
];
function tourCaption(st) {
  if (st.dyn === 'pass') {
    const s = selected; if (!s) return { zh: '找不到太空站資料,請稍後再試。', en: 'Could not load the station. Try again later.' };
    const ps = getPasses(s) || [], p = ps.find((x) => x.vis) || ps[0];
    TOUR.lookPass = null;
    if (!p) return { zh: '接下來 48 小時內,太空站不會飛過你的天空。', en: 'The station will not pass over you in the next 48 hours.' };
    const pts = passPath(s, p);
    TOUR.lookPass = () => {
      const peak = pts.reduce((m, q) => (q[1] > m[1] ? q : m), pts[0]);
      lookStart(obs.lon, obs.lat, peak[0], Math.max(8, peak[1] * 0.85), peak[2], s);   // 用正式的仰望模式:會先停止跟隨,不然鏡頭還黏在太空站上
    };
    const when = fmtT(p.rise), mx = Math.round(p.maxEl);
    return p.vis
      ? { zh: `下一次「肉眼可見」的過境:${when} 升起,最高仰角 ${mx}°,從${compass(p.riseAz)}飛向${compass(p.setAz)}。這時候抬頭,就能看到它像一顆很亮的星星快速劃過天空。`,
          en: `Next naked-eye visible pass: rises ${when}, peaks at ${mx}°, from ${compass(p.riseAz)} to ${compass(p.setAz)}. Look up and you will see a very bright star gliding across the sky.` }
      : { zh: `48 小時內沒有「肉眼可見」的過境;最近一次是 ${when}(最高 ${mx}°),但那時天還沒黑或太空站不在陽光下。先用它示範。`,
          en: `No naked-eye visible pass in the next 48 hours; the nearest is ${when} (peak ${mx}°), but the sky is bright or the station is in shadow. We use it as an example.` };
  }
  return { zh: st.zh, en: st.en };
}
const theatreGo = () => lateLoad().then(() => thOpen());
function tourStart(t0) {
  tourExit(true);
  TOUR.cur = t0; TOUR.i = -1; TOUR.paused = false; TOUR.usedSolar = false;
  if (typeof windowStop === 'function') windowStop();
  if (typeof saveView === 'function') saveView();
  TOUR.layers = GROUPS.filter((g) => layerState[g.k].on).map((g) => g.k);   // 離開時還原圖層
  document.body.classList.add('touring');
  if (innerWidth <= 760) uxSetLeft(false);
  document.body.insertAdjacentHTML('beforeend', `<div id="tourCard" class="tour-card"><div class="tc-top"><b id="tcTitle"></b><span class="tc-btns"><button class="btn" id="tcPrev" aria-label="${esc(tx('上一段', 'Previous'))}">${ic('prev')}</button><button class="btn" id="tcPause" aria-label="${esc(tx('暫停 / 繼續', 'Pause / resume'))}">${ic('pause')}</button><button class="btn" id="tcNext" aria-label="${esc(tx('下一段', 'Next'))}">${ic('next')}</button><button class="btn" id="tcExit" aria-label="${esc(tx('離開', 'Exit'))}">${ic('close')}</button></span></div><div id="tcText" class="tc-text"></div><div id="tcDots" class="tc-dots"></div><i id="tcBar" class="tc-bar"></i></div>`);
  $('#tcTitle').textContent = tx(t0.zh, t0.en);
  $('#tcPrev').onclick = () => tourGo(TOUR.i - 1);
  $('#tcNext').onclick = () => tourGo(TOUR.i + 1);
  $('#tcExit').onclick = () => tourExit(false);
  $('#tcPause').onclick = () => { TOUR.paused = !TOUR.paused; icPlay($('#tcPause'), TOUR.paused); if (!TOUR.paused) tourSchedule(); else clearTimeout(TOUR.timer); $('#tcBar').style.animationPlayState = TOUR.paused ? 'paused' : 'running'; };
  tourGo(0);
}
async function tourGo(i) {
  const t0 = TOUR.cur; if (!t0) return;
  if (i < 0) i = 0;
  if (i >= t0.steps.length) { earnBadge('tour'); tourExit(false); return; }
  TOUR.i = i; clearTimeout(TOUR.timer);
  const st = t0.steps[i], mine = t0;
  if (st.dyn && typeof LOOK !== 'undefined' && LOOK.on) lookStop(false);   // 按「上一段」退回去
  $('#tcDots').innerHTML = t0.steps.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'done' : ''}"></i>`).join('');
  $('#tcText').textContent = tx('載入中…', 'Loading…');
  try { await st.run(); } catch (e) { console.warn(e); }
  if (TOUR.cur !== mine || TOUR.i !== i) return;
  const cap = tourCaption(st);
  $('#tcText').textContent = tx(cap.zh, cap.en);
  const len = (tx(cap.zh, cap.en) || '').length, ms = Math.max(7000, Math.min(16000, len * (lang === 'zh' ? 120 : 60)));
  const bar = $('#tcBar'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = `tcbar ${ms}ms linear forwards`; bar.style.animationPlayState = TOUR.paused ? 'paused' : 'running';
  TOUR.ms = ms; if (!TOUR.paused) TOUR.timer = setTimeout(() => tourGo(i + 1), ms);
}
function tourSchedule() { clearTimeout(TOUR.timer); TOUR.timer = setTimeout(() => tourGo(TOUR.i + 1), TOUR.ms || 8000); }
function tourExit(silent) {
  clearTimeout(TOUR.timer);
  const was = TOUR.cur; TOUR.cur = null;
  $('#tourCard')?.remove(); document.body.classList.remove('touring');
  if (!was) return;
  if (typeof LOOK !== 'undefined' && LOOK.on) { lookStop(false); viewer.clock.currentTime = C.JulianDate.now(); }   // 仰望那一段把時間跳到過境時刻,結束要回到現在
  if (TOUR.usedSolar && typeof SOL !== 'undefined' && SOL.open) { try { solClose(); } catch {} }
  TOUR.usedSolar = false;
  if (!silent && typeof restoreView === 'function') restoreView();
  if (!silent && TOUR.layers) { try { for (const g of GROUPS) layerState[g.k].on = TOUR.layers.includes(g.k); renderLayers(); applyVisibility(); update(true); } catch {} TOUR.layers = null; }
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && TOUR.cur) { e.stopImmediatePropagation(); tourExit(false); } }, true);

/* ================= 介面 ================= */
Object.assign(I18N.zh, { tour_btn: '故事劇場', pass_btn: '太空觀測護照' });
Object.assign(I18N.en, { tour_btn: 'Space Stories', pass_btn: 'Space Passport' });
/* 劇場入口:左欄橫幅(桌機)、面板收起時的按鈕(手機首頁)。太陽系工具列的在 solar.js */
function toursInit() {
  const help = $('#uxHelp'); if (!help || $('#uxTour')) return;
  help.insertAdjacentHTML('beforebegin', `<button id="uxPass" class="icon pp-btn" title="${esc(t('pass_btn'))}" aria-label="${esc(t('pass_btn'))}">${ic('medal')}<sup id="uxPassN">${PP.length}</sup></button>`);
  $('#left .quick').insertAdjacentHTML('beforeend', '<button type="button" id="uxTour" class="th-banner"></button>');
  document.body.insertAdjacentHTML('beforeend', '<button type="button" id="thPill" class="th-pillbtn"></button>');
  $('#uxTour').onclick = $('#thPill').onclick = theatreGo; $('#uxPass').onclick = () => ppOpen(false);
  tourEntry();
  setInterval(ppPoll, 1500);
}
function tourEntry() {
  const b = $('#uxTour'), p = $('#thPill'); if (!b) return;
  b.innerHTML = `<i class="thb-i">${ic('play')}</i><span><b>${esc(t('tour_btn'))}</b><small>${esc(tx('看登月、火星降落、飛出太陽系', 'Moon, Mars and deep space'))}</small></span>`;
  p.innerHTML = `${ic('play')}<span>${esc(t('tour_btn'))}</span>`;
}
document.addEventListener('keydown', (e) => { const m = document.getElementById('ppModal'); if (e.key === 'Escape' && m && !m.classList.contains('hidden')) { e.stopImmediatePropagation(); m.classList.add('hidden'); } }, true);
