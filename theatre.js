/* theatre.js — 故事劇場:把散在各處的動畫集中成一頁(故事導覽、登月旅程、著陸過程、深空任務全程)。
 * 只負責選片與播放前後的切換,動畫本身在 tours.js / voyage_*.js(航程導覽)/ ffwd.js / events.js。
 * 入口:左欄橫幅、收起面板時的按鈕、太陽系工具列(都呼叫 thOpen,本檔晚載,先 await lateLoad())。
 * 播完或按離開會回到劇場;關掉劇場時,如果太陽系是劇場打開的就一起關掉,回到原本的畫面。 */
const TH = { open: false, el: null, sol: false, watch: 0, focus: null };
const TH_MOON = [
  ['1969-059', '人類第一次登月', 'First crewed landing'], ['1968-118', '第一次有人繞月飛行', 'First crew around the Moon'], ['1970-029', '氧氣槽爆炸,平安返航', 'Explosion and safe return'],
  ['1972-096', '最後一次登月', 'The last crewed landing'], ['2026-069', '載人繞月', 'Crew around the Moon'], ['2022-156', '獵戶座無人繞月測試', 'Uncrewed Orion test'],
  ['1969-043', '登月前的總預演', 'Dress rehearsal'], ['1969-099', '降落在風暴洋', 'Ocean of Storms'], ['1971-008', '降落在弗拉毛羅', 'Fra Mauro'], ['1971-063', '第一次開月球車', 'First lunar rover'], ['1972-031', '降落在笛卡兒高地', 'Descartes Highlands'],
];
/* 標籤、降落年份、名稱、地點 */
const TH_LAND = [
  ['2011-070', '2012', '好奇號', 'Curiosity', '蓋爾撞擊坑', 'Gale crater'],
  ['2020-052', '2021', '毅力號', 'Perseverance', '傑澤羅撞擊坑', 'Jezero crater'],
  ['1996-068', '1997', '火星探路者號', 'Mars Pathfinder', '阿瑞斯谷', 'Ares Vallis'],
  ['2003-027', '2004', '勇氣號', 'Spirit', '古謝夫撞擊坑', 'Gusev crater'],
  ['2003-032', '2004', '機會號', 'Opportunity', '子午線高原', 'Meridiani Planum'],
  ['2007-034', '2008', '鳳凰號', 'Phoenix', '火星北極平原', 'Martian northern plains'],
  ['2018-042', '2018', '洞察號', 'InSight', '伊利西姆平原', 'Elysium Planitia'],
  ['2020-049', '2021', '天問一號(祝融號)', 'Tianwen-1 (Zhurong)', '烏托邦平原', 'Utopia Planitia'],
  ['1997-061', '2005', '惠更斯號', 'Huygens', '土衛六', 'Titan'],
  ['2004-006', '2014', '菲萊著陸器(羅塞塔號)', 'Philae (Rosetta)', '67P/楚留莫夫-格拉希門克彗核', 'Comet 67P/Churyumov-Gerasimenko'],
  ['1996-008', '2001', 'NEAR Shoemaker', 'NEAR Shoemaker', '愛神星', '433 Eros'],
];
const TH_DEEP = [
  ['1977-076', '在太陽系裡跟著它走:四顆巨行星,一路到今天', 'Ride along through the solar system: four giants, all the way to today'],
  ['1977-084', '飛出太陽圈,至今仍在通訊', 'Beyond the heliosphere, still in contact'], ['2006-001', '九年半飛到冥王星', 'Nine and a half years to Pluto'], ['2018-065', '一次次衝進太陽外圍', 'Diving toward the Sun'],
  ['1997-061', '在土星度過的十三年', 'Thirteen years at Saturn'], ['2011-040', '繞著木星兩極飛', 'Polar orbits of Jupiter'], ['2023-053', '前往木星的冰衛星', 'To the icy moons of Jupiter'],
  ['2021-130', '停在 150 萬公里外看宇宙', 'Watching from 1.5 million km away'], ['2016-055', '從小行星帶回樣本', 'Bringing home asteroid samples'], ['2021-110', '撞上小行星改變它的軌道', 'Hitting an asteroid to move it'], ['2014-076', '日本的小行星採樣', 'Japan samples an asteroid'],
];
/* 海報只用公有領域的照片(維基共享資源縮圖);沒有的用線條圖示 */
function thPoster(tag, w) {
  const p = SOL.photos && SOL.photos[tag]; if (!p || !/public domain|CC0/i.test(p.credit || '')) return '';
  const b = p.url.split('?')[0], u = b.includes('/960px-') ? b.replace('/960px-', `/${w}px-`) : b.replace(/\/commons\/(\w\/\w\w\/)([^/]+)$/, `/commons/thumb/$1$2/${w}px-$2`);
  return u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
}
function thPhotos() {
  if (SOL.photos) return Promise.resolve();
  return fetch('data/mission_photos.json').then((r) => r.json()).then((j) => { SOL.photos = SOL.photos || j.photos || {}; }).catch(() => { SOL.photos = SOL.photos || {}; });
}
const thCard = (kind, k, icon, title, sub, w) => `<button type="button" class="thc${w ? ' thc-hero' : ''}" data-kind="${kind}" data-k="${esc(k)}"><span class="thc-p">${ic(icon)}${kind === 'story' ? '' : thPoster(k, w || 330)}<i class="thc-play">${ic('play')}</i></span><span class="thc-t"><b>${esc(title)}</b><small>${esc(sub)}</small></span></button>`;
function thHtml() {
  const by = new Map((SOL.missions0 || []).map((m) => [m.launch_tag, m])), y = (tag) => tag.slice(0, 4), nm = (tag) => { const m = by.get(tag); return m ? tx(m.name_zh || m.name, m.name) : tag; };
  const jn = (tag) => tx(...FILM.films[tag].name);
  const sec = (id, h, p, cards) => `<section id="thS-${id}"><h2>${esc(h)}</h2><p>${esc(p)}</p><div class="th-grid">${cards.join('')}</div></section>`;
  const deep = TH_DEEP.filter(([t]) => by.has(t));
  const S = [['moon', tx('登月旅程', 'To the Moon')], ['land', tx('降落瞬間', 'Landings')], ['deep', tx('深空遠征', 'Deep space')], ['story', tx('互動故事', 'Guided stories')]];
  return `<header class="thh"><h1>${ic('theatre')}<span>${esc(t('tour_btn'))}</span></h1><nav>${S.map(([k, n]) => `<button type="button" data-go="${k}">${esc(n)}</button>`).join('')}</nav><button type="button" class="th-x" id="thX" aria-label="${esc(tx('關閉', 'Close'))}">${ic('close')}</button></header>
  <div class="th-body"><div class="th-top">${thCard('moon', '1969-059', 'moon', tx('阿波羅 11 號:從發射到登月', 'Apollo 11: launch to landing'), tx('從佛羅里達升空、降落寧靜海,再回到地球。', 'Lift off from Florida, land on the Sea of Tranquility and come home.'), 500)}
    <div class="th-side">${thCard('land', '2011-070', 'land', tx('好奇號:天空起重機', 'Curiosity: the sky crane'), tx('用纜繩把車子放到火星上', 'Lowered to Mars on cables'), 500)}${thCard('deep', '1977-084', 'planet', tx('旅行者 1 號:飛得最遠', 'Voyager 1: the farthest'), tx('從 1977 年發射一路跟到現在', 'From the 1977 launch to today'), 500)}</div></div>
  ${sec('moon', S[0][1], tx('從發射台一路飛到月球,再回到地球。', 'From the launch pad to the Moon and back.'), TH_MOON.map(([k, zh, en]) => thCard('moon', k, 'moon', jn(k), `${y(k)} · ${tx(zh, en)}`)))}
  ${sec('land', S[1][1], tx('穿過大氣、減速,最後碰到地面。', 'Through the atmosphere, slowing down, touching the ground.'), TH_LAND.map(([k, yr, zh, en, sz, se]) => thCard('land', k, 'land', tx(zh, en), `${yr} · ${tx(sz, se)}`)))}
  ${sec('deep', S[2][1], tx('跟著探測器走一趟,軌跡與距離來自真實星曆。', 'Follow the spacecraft. Trajectories and distances come from real ephemerides.'), deep.map(([k, zh, en]) => thCard('deep', k, 'planet', nm(k), `${y(k)} · ${tx(zh, en)}`)))}
  ${sec('story', S[3][1], tx('約 1 分鐘,鏡頭自動移動並配上解說。', 'About a minute each; the camera moves on its own with captions.'), TOURS.map((s, i) => thCard('story', String(i), s.ic, tx(s.zh, s.en), tx(s.dz, s.de))))}
  <p class="th-foot">${esc(tx('場景是依公開照片與紀錄重建的示意;深空軌跡來自 JPL Horizons,登月與降落依公開時刻、高度與速度計算。海報為公有領域影像(維基共享資源)。', 'Scenes are reconstructions based on published photos and records. Deep-space trajectories come from JPL Horizons; lunar and landing data are computed from published times, altitudes and speeds. Posters are public-domain images from Wikimedia Commons.'))}</p></div>`;
}
async function thOpen() {
  if (TH.open) return;
  clearInterval(TH.watch); TH.open = true; TH.focus = document.activeElement;
  const el = TH.el = document.createElement('div'); el.id = 'theatre'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t('tour_btn'));
  document.body.appendChild(el); document.body.classList.add('th-open');
  const [ms] = await Promise.all([solMissionsP(), thPhotos()]); SOL.missions0 = Array.isArray(ms) ? ms : (ms && ms.missions) || [];
  if (TH.el !== el) return;
  thDraw();
}
function thDraw() {
  const el = TH.el; if (!el) return; el.innerHTML = thHtml();
  el.querySelector('#thX').onclick = () => thClose();
  el.querySelectorAll('.thc').forEach((b) => (b.onclick = () => thPlay(b.dataset.kind, b.dataset.k)));
  el.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => el.querySelector('#thS-' + b.dataset.go).scrollIntoView({ behavior: UX.reduced ? 'auto' : 'smooth', block: 'start' })));
  if (TH.y) el.querySelector('.th-body').scrollTop = TH.y;
  (TH.last && el.querySelector(TH.last) || el.querySelector('.thc')).focus({ preventScroll: true });
}
/* keep:要去播動畫,不還原畫面 */
function thClose(keep) {
  if (!TH.open) return;
  TH.y = keep ? TH.el.querySelector('.th-body')?.scrollTop || 0 : 0; TH.open = false; TH.el.remove(); TH.el = null; document.body.classList.remove('th-open');
  if (keep) return;
  TH.last = null; if (TH.sol && SOL.open) solClose(); TH.sol = false;
  if (TH.focus && TH.focus.isConnected) TH.focus.focus({ preventScroll: true });
}
const thBusy = () => !!(FILM.on || TOUR.cur || FF.on || EV.rp);
async function thPlay(kind, k) {
  TH.last = `.thc[data-kind="${kind}"][data-k="${k}"]`; thClose(true);
  if (kind === 'story') { if (SOL.open) { solClose(); TH.sol = false; } tourStart(TOURS[+k]); thWatch(); return; }
  if (!SOL.open) { TH.sol = true; solOpen(); }
  for (let i = 0; i < 1200 && SOL.open && !SOL.ready; i++) await new Promise((r) => setTimeout(r, 100));
  if (!SOL.open || !SOL.ready || TH.open) return;          // 等待時使用者自己離開了
  solSelectMission(k); solTheatrePlay(k, kind === 'land' ? 'lnd' : 'full'); thWatch();
}
/* 等動畫開始,再等它結束(段落銜接會短暫空檔,連續 1.2 秒沒在播才算),然後回到劇場 */
function thWatch() {
  clearInterval(TH.watch); let on = false, n = 0; const solo = SOL.open;
  TH.watch = setInterval(() => {
    if (thBusy()) { on = true; n = 0; return; }
    if (solo && !SOL.open) { clearInterval(TH.watch); TH.sol = false; return; }   // 使用者直接回地球了
    if (++n > (on ? 3 : 25)) { clearInterval(TH.watch); if (on) thOpen(); }
  }, 300);
}
document.addEventListener('keydown', (e) => {
  if (!TH.open) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); thClose(); return; }
  if (e.key === 'Tab') { const f = [...TH.el.querySelectorAll('button')]; if (!f.length) return; const a = document.activeElement, i = f.indexOf(a); if (i < 0 || (!e.shiftKey && i === f.length - 1) || (e.shiftKey && i === 0)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
}, true);
