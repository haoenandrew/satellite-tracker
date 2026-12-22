/* guide.js — 第一次進站的互動導覽:把要按的地方打亮,使用者真的按下去才進下一步。
 * 只打亮目標、其餘畫面用四塊遮罩擋住;每一步都能跳過,Esc 或「結束」隨時離開。重看:面板上的「?」。
 * 步驟欄位:
 *   when   要不要有這一步(例如只有手機需要先打開面板)
 *   el     目標元素的選擇器,或回傳元素的函式;等到看得見才開始
 *   done   已完成的條件(輪詢);  ev   或:在目標上發生這個事件就算完成
 *   info   true = 只看不按,顯示「下一步」按鈕
 *   enter / leave   進入、離開這一步時做的事;  wait   目標最久等多久(毫秒),等不到就自動跳過 */
const GUIDE = { on: false, i: -1, steps: [], hit: false, box: null, raf: 0, t0: 0, el: null };
const guideMob = () => innerWidth <= 760;
const guideVis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
const guideQ = (s) => [...document.querySelectorAll(s)].find(guideVis) || null;

const GUIDE_STEPS = [
  { when: () => document.body.classList.contains('left-closed'), el: '#uxOpenLeft', done: () => !document.body.classList.contains('left-closed'),
    zh: ['打開面板', '搜尋、模式切換和設定都收在這裡。點一下左上角的選單。'], en: ['Open the panel', 'Search, modes and settings live here. Tap the menu button.'] },
  { el: '#left .searchbox', ev: 'click', enter: () => showPane('sat'),
    zh: ['搜尋衛星', '點一下搜尋框,我們來找國際太空站。'], en: ['Search', 'Tap the search box — let us find the International Space Station.'],
    leave: () => { const q = $('#search'); q.value = 'ISS'; q.dispatchEvent(new Event('input')); if (guideMob()) q.blur(); } },
  { el: '#results [data-i]', done: () => typeof selected !== 'undefined' && !!selected,
    zh: ['選第一個結果', '已經幫你輸入「ISS」。點第一個結果,鏡頭會飛過去並跟著它。'], en: ['Pick the first result', '“ISS” is typed for you. Tap the first result and the camera flies to it.'] },
  { when: guideMob, el: () => guideQ('#info.mini-card .ux-min'), done: () => !$('#info').classList.contains('mini-card'),
    zh: ['展開資訊卡', '手機上資訊卡會先縮小。點箭頭把它展開。'], en: ['Expand the card', 'On phones the card starts small. Tap the arrow to expand it.'] },
  { el: '#info .sat-key', info: true,
    zh: ['看重點數字', '這裡是它現在的高度、速度,以及下次飛過你頭上的時間。之後按「設定位置」選你的城市,就會算出過境時間。'],
    en: ['Key numbers', 'Its altitude and speed right now, and when it next passes over you. Use “Set location” later to pick your city.'] },
  { el: '#tlSlider', ev: 'change',
    zh: ['拖動時間', '把圓點往右拖,看太空站未來會飛到哪裡。'], en: ['Move time', 'Drag the dot to the right to see where the station will go.'] },
  { el: '#tlNow', ev: 'click',
    zh: ['回到現在', '看完未來,按「現在」就回到即時位置。'], en: ['Back to now', 'Press “Now” to return to live positions.'] },
  { when: () => guideMob() && document.body.classList.contains('left-closed'), el: '#uxOpenLeft', done: () => !document.body.classList.contains('left-closed'),
    zh: ['再打開面板', '接下來去太陽系。先打開面板。'], en: ['Open the panel again', 'Next stop: the solar system. Open the panel first.'] },
  { el: '#solarBtn', done: () => SOL.open,
    zh: ['切換到太陽系', '這一排可以切換不同的世界。點「太陽系」。'], en: ['Switch to the solar system', 'This row switches between worlds. Tap “Solar”.'] },
  { when: guideMob, el: '#solListBtn', wait: 45000, done: () => !!document.querySelector('#solList.open'),
    zh: ['打開任務清單', '277 個深空任務都在清單裡。點「清單」。'], en: ['Open the mission list', 'All 277 deep-space missions are in this list. Tap “List”.'] },
  { el: '#solItems .sol-it[data-k="1977-084"]', wait: 45000, done: () => !!SOL.sel && SOL.sel.k === '1977-084',
    enter: () => guideSolQ('1977-084'), leave: () => setTimeout(() => guideSolQ(''), 300),
    zh: ['選旅行者 1 號', '它是離地球最遠的人造物體。點它,鏡頭會飛過去。'], en: ['Pick Voyager 1', 'The most distant human-made object. Tap it and the camera flies there.'] },
  { when: guideMob, el: () => guideQ('#solInfo.sol-min #solMin'), done: () => !!guideQ('#solInfo:not(.sol-min)'),
    zh: ['展開探測器資訊', '點箭頭,看它現在離我們多遠。'], en: ['Expand the details', 'Tap the arrow to see how far away it is.'] },
  { el: '#solInfo', info: true,
    zh: ['探測器資訊與動畫', '這裡有它現在的距離和光走過來要多久。很多任務還有「播放完整任務劇場」,可以從發射一路看到現在。'],
    en: ['Probe details and animations', 'See how far it is and how long its signal takes. Many missions also have a full mission theatre from launch to today.'] },
  { el: '#solBack', done: () => !SOL.open,
    zh: ['回到地球', '點「回到地球」。手機的返回鍵也能一層一層退回來。'], en: ['Back to Earth', 'Tap “Back to globe”. The Back button also closes one layer at a time.'] },
  { el: () => { const a = guideQ('#uxTour'), b = guideQ('#thPill'); return guideVis(a) ? a : b; }, info: true,
    zh: ['故事劇場', '登月、火星降落、飛出太陽系,所有動畫都集中在這裡。有空時點進來看。'], en: ['Space Stories', 'Moon landings, Mars touchdowns, deep-space flights: every animation is collected here.'] },
];
/* 導覽只示範旅行者 1 號:把清單先篩到它,離開這一步再還原 */
function guideSolQ(tag) {
  const q = document.getElementById('solQ'); if (!q) return false;
  const m = tag && SOL.byTag && SOL.byTag.get(tag); if (tag && !m) return false;
  q.value = m ? tx(m.m.name_zh || m.m.name, m.m.name) : ''; q.dispatchEvent(new Event('input', { bubbles: true })); return true;
}

function guideSeen() { try { localStorage.setItem('onboarded', '1'); } catch {} }
/* 開場與結束的卡片(置中) */
function guideModal(html, bind) {
  document.getElementById('onb')?.remove();
  const el = document.createElement('div'); el.id = 'onb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'gdH');
  el.innerHTML = `<div class="onb-box gd-box">${html}</div>`; document.body.appendChild(el); bind(el);
  setTimeout(() => el.querySelector('.gd-main')?.focus(), 50);
}
function guideWelcome() {
  guideModal(`<h2 id="gdH">${esc(tx('歡迎來到全球衛星追蹤系統', 'Welcome to the Global Satellite Tracking System'))}</h2>
    <p class="onb-p">${esc(tx('跟著提示按幾下,大約一分鐘就會用:找到國際太空站、快轉時間,再飛去太陽系看旅行者 1 號。', 'Follow the prompts for about a minute: find the International Space Station, move time, then fly to Voyager 1.'))}</p>
    <div class="gd-acts"><button type="button" class="gd-main" id="gdGo">${esc(tx('開始導覽', 'Start the tour'))}</button><button type="button" class="gd-sub" id="gdNo">${esc(tx('自己探索', 'Explore on my own'))}</button></div>
    <p class="gd-foot">${esc(tx('之後想再看,按面板上的「?」。', 'You can replay it any time from the “?” in the panel.'))}</p>`,
  (el) => { el.querySelector('#gdGo').onclick = () => { guideSeen(); el.remove(); guideStart(); }; el.querySelector('#gdNo').onclick = () => { guideSeen(); el.remove(); }; });
}
function guideFinish() {
  const it = (icon, a, b) => `<li>${ic(icon)}<span><b>${esc(a)}</b><small>${esc(b)}</small></span></li>`;
  guideModal(`<h2 id="gdH">${esc(tx('你已經會用了', 'You are all set'))}</h2>
    <p class="onb-p">${esc(tx('面板裡還有這些可以逛:', 'More to explore from the panel:'))}</p>
    <ul class="gd-list">${it('rocket', tx('火箭圖鑑', 'Rockets'), tx('70 款火箭同比例並排,點火箭看詳情', '70 rockets to scale; tap one for details'))}${it('telescope', tx('系外行星', 'Exoplanets'), tx('其他恆星旁的行星世界', 'Worlds around other stars'))}${it('dash', tx('儀表板', 'Dashboard'), tx('發射、軌道與各國衛星的統計', 'Launch, orbit and country statistics'))}${it('eye', tx('今晚看什麼', 'What to see tonight'), tx('在面板最上面設定城市,就知道今晚幾點、往哪裡看', 'Set your city at the top of the panel to see when and where to look'))}${it('moon', tx('天象', 'Sky'), tx('今晚的月亮與行星、日食月食、流星雨', 'Moon, planets, eclipses and meteor showers'))}</ul>
    <div class="gd-acts"><button type="button" class="gd-main" id="gdOk">${esc(tx('開始探索', 'Start exploring'))}</button></div>`,
  (el) => { const x = () => el.remove(); el.querySelector('#gdOk').onclick = x; el.onclick = (e) => { if (e.target === el) x(); }; });
}

function guideStart() {
  guideEnd(true);
  // 從乾淨的地球畫面開始
  if (typeof dashOpen === 'function' && dashOpen()) closeDash();
  if (SOL.open) solClose();
  if (typeof selected !== 'undefined' && selected) select(null);
  uxSetImmersive(false); if (guideMob()) uxSetLeft(false);
  const b = document.createElement('div'); b.id = 'guide';
  b.innerHTML = `<i class="gd-m"></i><i class="gd-m"></i><i class="gd-m"></i><i class="gd-m"></i><i class="gd-m gd-cover"></i><div class="gd-ring"></div>
    <div class="gd-card" role="dialog" aria-live="polite" tabindex="-1"><div class="gd-top"><span class="gd-n"></span><button type="button" class="gd-x"></button></div><b class="gd-t"></b><p class="gd-p"></p><div class="gd-row"><button type="button" class="gd-skip"></button><button type="button" class="gd-next"></button></div></div>`;
  document.body.appendChild(b); GUIDE.box = b; GUIDE.on = true; GUIDE.i = -1;
  b.querySelector('.gd-x').onclick = () => guideEnd();
  b.querySelector('.gd-skip').onclick = () => guideNext();
  b.querySelector('.gd-next').onclick = () => guideNext();
  b.querySelectorAll('.gd-m').forEach((m) => (m.onclick = () => { const r = b.querySelector('.gd-ring'); r.classList.remove('nudge'); void r.offsetWidth; r.classList.add('nudge'); }));
  guideNext();
}
function guideNext() {
  const old = GUIDE.steps[GUIDE.i]; if (old && old.leave && GUIDE.el) { try { old.leave(); } catch (e) { console.warn('guide', e); } }
  GUIDE.steps = GUIDE_STEPS;
  let i = GUIDE.i + 1; while (i < GUIDE_STEPS.length && GUIDE_STEPS[i].when && !GUIDE_STEPS[i].when()) i++;
  if (i >= GUIDE_STEPS.length) { guideEnd(true); guideFinish(); return; }
  GUIDE.i = i; GUIDE.hit = false; GUIDE.el = null; GUIDE.t0 = Date.now(); GUIDE.entered = false;
  clearTimeout(GUIDE.timer); guideTick();
}
function guideFind(st) { const e = typeof st.el === 'function' ? st.el() : guideQ(st.el); return guideVis(e) ? e : null; }
/* 每 100 毫秒:找目標、看完成了沒、把打亮框對準(面板有滑動動畫,位置會變) */
function guideTick() {
  if (!GUIDE.on) return;
  const st = GUIDE_STEPS[GUIDE.i], b = GUIDE.box;
  if (st.enter && !GUIDE.entered) { let ok = true; try { ok = st.enter() !== false; } catch { ok = false; } GUIDE.entered = ok; }
  let e = guideFind(st);
  if (e !== GUIDE.el) {
    if (GUIDE.el && GUIDE.off) GUIDE.off();
    GUIDE.off = null;
    if (e && st.ev) { const f = () => { GUIDE.hit = true; }; e.addEventListener(st.ev, f); GUIDE.off = () => e.removeEventListener(st.ev, f); }
    if (e && !GUIDE.el) { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); GUIDE.el = e; guideText(st); b.querySelector('.gd-card').focus({ preventScroll: true }); }
    if (e) GUIDE.el = e;
  }
  let fin = GUIDE.hit; if (!fin && st.done) { try { fin = st.done(); } catch { fin = false; } }
  if (fin) { if (GUIDE.off) { GUIDE.off(); GUIDE.off = null; } if (!GUIDE.el) GUIDE.el = document.body; guideNext(); return; }
  if (!e && Date.now() - GUIDE.t0 > (st.wait || 4000)) { guideNext(); return; }
  if (!e && !GUIDE.el) guideText(null);
  guidePlace(e, st);
  GUIDE.timer = setTimeout(guideTick, 100);
}
function guideText(st) {
  const b = GUIDE.box, q = (s) => b.querySelector(s), tot = GUIDE_STEPS.length;
  const t = st ? tx(st.zh, st.en) : [tx('載入中…', 'Loading…'), tx('正在準備下一步。', 'Getting the next step ready.')];
  if (q('.gd-t').textContent === t[0] && b.dataset.i === String(GUIDE.i) + !!st) return;
  b.dataset.i = String(GUIDE.i) + !!st;
  q('.gd-t').textContent = t[0]; q('.gd-p').textContent = t[1];
  q('.gd-n').innerHTML = `<i style="width:${Math.round(((GUIDE.i + 1) / tot) * 100)}%"></i>`;
  q('.gd-x').textContent = tx('結束導覽', 'End tour');
  q('.gd-skip').textContent = tx('跳過這步', 'Skip step'); q('.gd-skip').hidden = !!(st && st.info);
  q('.gd-next').textContent = tx('下一步', 'Next'); q('.gd-next').hidden = !(st && st.info);
}
function guidePlace(e, st) {
  const b = GUIDE.box, card = b.querySelector('.gd-card'), ring = b.querySelector('.gd-ring'), m = b.querySelectorAll('.gd-m'), W = innerWidth, H = innerHeight;
  const cw = card.offsetWidth, ch = card.offsetHeight, set = (n, l, t, w, h) => { n.style.cssText = `left:${l}px;top:${t}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px`; };
  if (!e) { ring.style.display = 'none'; set(m[0], 0, 0, W, H); for (let k = 1; k < 5; k++) set(m[k], 0, 0, 0, 0); card.style.left = (W - cw) / 2 + 'px'; card.style.top = (H - ch) / 2 + 'px'; return; }
  const r = e.getBoundingClientRect(), P = 6, x1 = Math.max(2, r.left - P), y1 = Math.max(2, r.top - P), x2 = Math.min(W - 2, r.right + P), y2 = Math.min(H - 2, r.bottom + P);
  set(m[0], 0, 0, W, y1); set(m[1], 0, y2, W, H - y2); set(m[2], 0, y1, x1, y2 - y1); set(m[3], x2, y1, W - x2, y2 - y1);
  if (st.info) set(m[4], x1, y1, x2 - x1, y2 - y1); else set(m[4], 0, 0, 0, 0);
  ring.style.cssText = `display:block;left:${x1}px;top:${y1}px;width:${x2 - x1}px;height:${y2 - y1}px`;
  // 卡片放在目標旁邊放得下的地方:右 → 下 → 上 → 左;都不行就貼底
  const G = 14, cx = Math.min(W - cw - 12, Math.max(12, (x1 + x2) / 2 - cw / 2)), cy = Math.min(H - ch - 12, Math.max(12, (y1 + y2) / 2 - ch / 2));
  let p = [cx, H - ch - 12];
  if (x2 + G + cw < W - 8) p = [x2 + G, cy]; else if (y2 + G + ch < H - 8) p = [cx, y2 + G]; else if (y1 - G - ch > 8) p = [cx, y1 - G - ch]; else if (x1 - G - cw > 8) p = [x1 - G - cw, cy];
  card.style.left = p[0] + 'px'; card.style.top = p[1] + 'px';
}
function guideEnd(silent) {
  clearTimeout(GUIDE.timer); if (GUIDE.off) GUIDE.off(); GUIDE.off = null;
  if (GUIDE.on && !silent) guideSolQ('');
  GUIDE.on = false; GUIDE.box?.remove(); GUIDE.box = null; GUIDE.el = null; GUIDE.i = -1;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && GUIDE.on) { e.preventDefault(); e.stopImmediatePropagation(); guideEnd(); } }, true);
