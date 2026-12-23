/* 使用體驗改進(依《網站改進評估報告》):
 *  - 第一次進站的起步選項(之後可從「?」再打開)
 *  - 左側面板、資訊卡、時間列可收合;「沉浸模式」隱藏所有面板只看地球
 *  - 鍵盤:「/」聚焦搜尋、Esc 關閉、可見的焦點框;圖示按鈕補上 aria-label
 *  - 系統設定「減少動態效果」時,關掉轉場與自動旋轉
 */
'use strict';
const tx = (zh, en) => (typeof lang !== 'undefined' && lang === 'en' ? en : zh);
const UX = { reduced: false };
try { UX.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch {}
if (UX.reduced) document.documentElement.classList.add('reduce-motion');

/* ---------- 起步選項 ---------- */
function uxOnboard(force) {
  let seen = false; try { seen = localStorage.getItem('onboarded') === '1'; } catch {}
  if (seen && !force) return;
  if (!force) {      // 第一次進站:互動導覽。分享連結直接開到某顆衛星或某個頁面時不打斷,下次再問
    if (OP.mode === 'none' && !/[#&](sat|solar|dash|rockets|exo)=/.test(location.hash)) guideHint();      // 有開場時,離開開場後才出現(opening.js)
    return;
  }
  const old = document.getElementById('onb'); if (old) old.remove();
  const el = document.createElement('div'); el.id = 'onb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  const opt = (k, icon, t1, t2) => `<button class="onb-opt" data-k="${k}">${ic(icon)}<span><b>${t1}</b><small>${t2}</small></span></button>`;
  el.innerHTML = `<div class="onb-box">
      <div class="onb-h"><b>${tx('歡迎使用全球衛星追蹤系統', 'Welcome to the Global Satellite Tracking System')}</b><button class="onb-x" aria-label="${tx('關閉', 'Close')}">${ic('close')}</button></div>
      <p class="onb-p">${tx('即時追蹤地球軌道衛星,也能探索整個太陽系的探測器。想從哪裡開始?', 'Track satellites live, or explore spacecraft across the solar system. Where would you like to start?')}</p>
      <div class="onb-grid">
        <button class="onb-opt onb-tour" data-k="tour">${ic('compass')}<span><b>${tx('跟著做一次導覽', 'Take the guided tour')}</b><small>${tx('約一分鐘,一步一步按', 'About a minute, step by step')}</small></span></button>
        ${opt('search', 'search', tx('搜尋衛星', 'Find a satellite'), tx('例如 ISS、哈伯、福衛', 'e.g. ISS, Hubble'))}
        ${opt('pass', 'pin', tx('看我這裡的過境', 'Passes over me'), tx('設定位置,看何時能看到衛星', 'Set your location to see passes'))}
        ${opt('launch', 'rocket', tx('近期發射', 'Upcoming launches'), tx('倒數計時與發射場', 'Countdowns and launch sites'))}
        ${opt('solar', 'planet', tx('探索太陽系', 'Explore the solar system'), tx('真實比例的行星與 277 個深空任務', 'True-scale planets and 277 deep-space missions'))}
      </div>
      <div class="onb-tips">${tx('操作:拖曳旋轉 · 滾輪縮放 · 點衛星看資料 · 按 <kbd>/</kbd> 搜尋 · 面板上方的 <b>?</b> 可再打開這個說明', 'Drag to rotate · scroll to zoom · click a satellite for details · press <kbd>/</kbd> to search · the <b>?</b> at the top of the panel reopens this')}</div>
    </div>`;
  document.body.appendChild(el);
  if (matchMedia('(pointer:coarse)').matches) el.querySelector('.onb-tips').innerHTML = tx('操作:單指拖曳旋轉 · 雙指縮放 · 點衛星看資料 · 面板上方的 <b>?</b> 可再打開這個說明', 'One finger to rotate · pinch to zoom · tap a satellite for details · the <b>?</b> at the top of the panel reopens this');
  const done = () => { try { localStorage.setItem('onboarded', '1'); } catch {} el.remove(); };
  el.querySelector('.onb-x').onclick = done;
  el.onclick = (e) => { if (e.target === el) done(); };
  el.querySelectorAll('.onb-opt').forEach((b) => (b.onclick = () => {
    const k = b.dataset.k; done();
    if (k === 'tour') { guideStart(); return; }
    if (!(k === 'solar' && innerWidth <= 760)) uxSetLeft(true);
    if (k === 'search') { uxSetLeft(false); navFind(true); const s = $('#search'); s.value = 'ISS'; s.dispatchEvent(new Event('input')); }
    else if (k === 'pass') { showPane('obs'); $('#citySel').focus(); }
    else if (k === 'launch') showPane('launch');
    else if (k === 'solar') solOpen();
  }));
  setTimeout(() => el.querySelector('.onb-opt').focus(), 50);
}

/* ---------- 可收合的面板 ---------- */
function uxSetLeft(open) {
  document.body.classList.toggle('left-closed', !open);
  if (open && innerWidth <= 760) {
    const info = document.getElementById('info');
    if (info && !info.classList.contains('hidden')) info.classList.add('mini-card');
  }
  const f = document.getElementById('uxOpenLeft');
  if (f) { const want = open && innerWidth <= 760 ? 'close' : 'menu'; if (typeof ic === 'function' && (f.dataset.icDone !== want || !f.firstElementChild)) { f.dataset.ic = want; f.dataset.icDone = want; f.innerHTML = ic(want) + `<span>${esc(tx('圖層與工具', 'Layers & tools'))}</span>`; } }
}
function uxOpenLabel() { const e = document.querySelector('#uxOpenLeft span'); if (e) e.textContent = tx('圖層與工具', 'Layers & tools'); }
function uxFollowSync() {
  const b = document.getElementById('uxUnfollow'); if (!b) return;
  const on = typeof following !== 'undefined' && following && typeof selected !== 'undefined' && selected;
  b.classList.toggle('hidden', !on);
  if (on) {
    const nm = selected.name.length > 18 ? selected.name.slice(0, 17) + '…' : selected.name;
    b.innerHTML = `${ic('lock', 'tiny')} <span>${esc(tx(`跟隨 ${nm} · 點此自由移動`, `Following ${nm} · Tap to pan`))}</span>`;
  }
}
function uxSetImmersive(on) {
  document.body.classList.toggle('immersive', on);
  const b = document.getElementById('uxImm'); if (b) b.classList.toggle('on', on);
}
function uxInit() {
  // 左側面板標題列:說明、收合
  const hb = document.querySelector('#left .hbtns');
  if (hb && !document.getElementById('uxHelp')) {
    hb.insertAdjacentHTML('afterbegin', `<button id="uxHelp" class="icon" data-ic="help"></button>`);
    hb.insertAdjacentHTML('beforeend', `<button id="uxCollapse" class="icon" data-ic="collapse"></button>`);
  }
  // 收合後留在左上角的小按鈕
  if (!document.getElementById('uxOpenLeft')) document.body.insertAdjacentHTML('afterbegin', `<button id="uxOpenLeft" class="ux-fab" data-ic="menu"></button>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="uxTools" class="ux-tools">
      <button id="uxImm" class="ux-tool" data-ic="expand"></button>
      <button id="uxHome" class="ux-tool" data-ic="globe"></button>
      <button id="uxMe" class="ux-tool" data-ic="pin"></button>
    </div>
    <button id="uxTlToggle" class="ux-tltoggle" data-ic="chevdown"></button>
    <button id="uxUnfollow" class="ux-unfollow hidden"></button>`);
  applyIcons();
  $('#uxUnfollow').onclick = () => {
    if (typeof setFollow === 'function') setFollow(false);
    if (typeof setStatus === 'function') setStatus(tx('已解除跟隨，可自由拖曳與移動地球', 'Follow unlocked — drag freely to explore'), 2800);
  };
  $('#uxHelp').onclick = () => uxOnboard(true);
  $('#uxCollapse').onclick = () => uxSetLeft(false);
  $('#uxOpenLeft').onclick = () => {
    const B = document.body.classList;
    if (B.contains('immersive')) uxSetImmersive(false);
    if (B.contains('look-view') && typeof lookStop === 'function') lookStop(true);
    if (B.contains('win-view') && typeof windowStop === 'function') windowStop();
    // 手機:左上角是開關,面板開著再點一下就收起
    if (innerWidth <= 760 && !B.contains('left-closed')) uxSetLeft(false); else uxSetLeft(true);
  };
  $('#uxImm').onclick = () => uxSetImmersive(!document.body.classList.contains('immersive'));
  $('#uxHome').onclick = () => $('#homeBtn').click();
  $('#uxMe').onclick = () => {
    if (typeof obs !== 'undefined' && obs) viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(Math.round(obs.lon), Math.round(obs.lat) - 8, 4.0e6), duration: UX.reduced ? 0 : 1.6 });
    else { uxSetLeft(true); showPane('obs'); setStatus(tx('還沒設定位置:選城市、在地圖上選點,或用目前位置', 'No location yet: pick a city, click the map, or use your location'), 6000); }
  };
  $('#uxTlToggle').onclick = () => document.body.classList.toggle('tl-closed');
  uxSetLeft(false);                                  // 先看到地球;要用時按「圖層與工具」
  uxLabels();
  uxGroupView();
  // 資訊卡:加一個收合鈕(只留標題列)
  const info = $('#info');
  new MutationObserver(() => {
    if (innerWidth <= 760 && !info.classList.contains('hidden') && info.dataset.mseen !== info.textContent.slice(0, 30)) {   // 手機:選到衛星 → 收起左側面板,資訊卡先縮成標題列
      info.dataset.mseen = info.textContent.slice(0, 30); uxSetLeft(false); info.classList.add('mini-card');
    }
    if (!info.querySelector('.ux-min') && info.querySelector('.close')) {
      info.querySelector('.close').insertAdjacentHTML('beforebegin', `<button class="ux-min" data-ic="chevdown"></button>`);
      info.querySelector('.ux-min').onclick = (e) => {
        e.stopPropagation();
        const mini = info.classList.toggle('mini-card');
        if (!mini && innerWidth <= 760) uxSetLeft(false);
        uxSyncMin(info);
      };
      const h2 = info.querySelector('h2');
      if (h2 && !h2.dataset.uxTap) {
        h2.dataset.uxTap = '1';
        h2.onclick = () => {
          if (innerWidth > 760 && !info.classList.contains('mini-card')) return;
          const mini = info.classList.toggle('mini-card');
          if (!mini && innerWidth <= 760) uxSetLeft(false);
          uxSyncMin(info);
        };
      }
    }
    cardFold(info); uxSyncMin(info); const nk = infoCtx && (infoCtx.kind + (infoCtx.s ? infoCtx.s.id || infoCtx.s.name : '')); if (nk !== UX.cardK) { UX.cardK = nk; setTimeout(() => navCount(info.querySelector('.ic-lead b:not(.long)')), 60); }
    uxLabels();
  }).observe(info, { childList: true });
  new MutationObserver(() => { if (info.classList.contains('hidden')) delete info.dataset.mseen; }).observe(info, { attributes: true, attributeFilter: ['class'] });
  // 手機:橫放轉回直向時自動收起底部抽屜;點上方地球空白處也收起
  const mq = matchMedia('(max-width:760px)'); const onMq = () => uxSetLeft(false);
  mq.addEventListener ? mq.addEventListener('change', onMq) : mq.addListener(onMq);
  const cc = document.getElementById('cesiumContainer'); let dn = null;
  cc.addEventListener('pointerdown', (e) => { dn = { x: e.clientX, y: e.clientY }; }, true);
  cc.addEventListener('pointerup', (e) => { if (dn && innerWidth <= 760 && !document.body.classList.contains('left-closed') && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 8) uxSetLeft(false); dn = null; }, true);
  // 從面板跳去太陽系 / 儀表板 / 火箭圖鑑時先收起抽屜,回來才看得到地球與左上角按鈕
  document.addEventListener('click', (e) => { if (innerWidth <= 760 && e.target.closest && e.target.closest('#solarBtn,#dashBtn,#rocketsBtn,#rkCard,[data-rkname]')) uxSetLeft(false); }, true);
  // 手機:在左側抽屜標題列向下滑動即可收起抽屜
  const lh = document.querySelector('#left .head'); let ldn = null;
  if (lh) {
    lh.addEventListener('pointerdown', (e) => { if (innerWidth <= 760 && !e.target.closest('button,a,input,select')) ldn = { x: e.clientX, y: e.clientY }; });
    lh.addEventListener('pointerup', (e) => { if (ldn) { const dx = e.clientX - ldn.x, dy = e.clientY - ldn.y; ldn = null; if (dy > 44 && Math.abs(dx) < dy * 0.8) uxSetLeft(false); } });
    lh.addEventListener('pointercancel', () => { ldn = null; });
  }
  if (typeof presetsInit === 'function') presetsInit();
  if (typeof funInit === 'function') funInit();
  if (typeof toursInit === 'function') toursInit();
  if (typeof tonightInit === 'function') tonightInit();      // 最後做:要排在首頁分頁最上面
  uxOnboard(false);
}
function uxSyncMin(info) {
  const b = info && info.querySelector('.ux-min'); if (!b) return;
  const mini = info.classList.contains('mini-card');
  const want = mini ? 'chevup' : 'chevdown';
  if (b.dataset.ic !== want || !b.firstElementChild) { b.dataset.ic = want; b.dataset.icDone = ''; applyIcons(info); }
  const lbl = mini ? tx('展開資訊卡', 'Expand card') : tx('收合資訊卡', 'Collapse card');
  b.title = lbl; b.setAttribute('aria-label', lbl);
}
/* 圖示按鈕的文字標籤(螢幕閱讀器與滑鼠提示) */
function uxLabels() {
  const L2 = {
    uxHelp: tx('使用說明', 'Help'), uxCollapse: tx('收合面板', 'Collapse panel'), uxOpenLeft: tx('打開面板', 'Open panel'),
    uxImm: tx('沉浸模式(隱藏所有面板)', 'Immersive mode (hide panels)'), uxHome: tx('重設視角', 'Reset view'), uxMe: tx('回到我的位置', 'Go to my location'),
    uxTlToggle: tx('收合 / 展開時間列', 'Collapse / expand the time bar'), themeBtn: tx('切換深色 / 淺色', 'Toggle dark / light'),
    tlBack: tx('倒退 1 小時', 'Back 1 hour'), tlFwd: tx('前進 1 小時', 'Forward 1 hour'), tlPlay: tx('播放 / 暫停', 'Play / pause'),
    uxDice: tx('隨機探索一顆傳奇衛星', 'Random legendary satellite'), uxShot: tx('匯出太空明信片', 'Export a space postcard'),
    uxPass: tx('太空觀測護照', 'Space Passport'),
  };
  for (const [id, s] of Object.entries(L2)) { const e = document.getElementById(id); if (e) { e.title = s; e.setAttribute('aria-label', s); } }
  document.querySelectorAll('.fun-shot').forEach((b) => {
    const sp = b.querySelector('span'), tip = tx('匯出太空明信片', 'Export a space postcard');
    if (sp) sp.textContent = tx('明信片', 'Postcard');
    b.title = tip; b.setAttribute('aria-label', tip);
  });
  uxFollowSync(); if (typeof tourEntry === 'function') tourEntry();
  if (document.documentElement.lang !== UX.lang) { UX.lang = document.documentElement.lang; uxOpenLabel(); navDraw(); }
  const info = document.getElementById('info'); if (info) uxSyncMin(info);
  document.querySelectorAll('#info .close').forEach((b) => { b.title = tx('關閉', 'Close'); b.setAttribute('aria-label', b.title); });
  document.querySelectorAll('button[title]:not([aria-label])').forEach((b) => b.setAttribute('aria-label', b.title));
}
document.addEventListener('keydown', (e) => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');
  if (e.key === '/' && !typing && !(typeof SOL !== 'undefined' && SOL.open)) { e.preventDefault(); navFind(true); }
  if (e.key === 'Escape') {
    const o = document.getElementById('onb'); if (o) { try { localStorage.setItem('onboarded', '1'); } catch {} o.remove(); return; }
    if (document.body.classList.contains('immersive')) uxSetImmersive(false);
    if (typing) e.target.blur();
  }
});
/* 使用者時區標籤,例如「Asia/Taipei · UTC+8」 */
function uxTzLabel() {
  const off = -new Date().getTimezoneOffset(), h = Math.trunc(off / 60), m = Math.abs(off % 60);
  let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  return `${z ? z + ' · ' : ''}UTC${off >= 0 ? '+' : '−'}${Math.abs(h)}${m ? ':' + String(m).padStart(2, '0') : ''}`;
}
/* 「顯示」分頁:依「地圖外觀 / 圖層 / 時間播放」分組,每個開關加一行說明 */
function uxGroupView() {
  const pane = document.querySelector('#left .pane[data-pane="view"]'); if (!pane || pane.dataset.grouped) return;
  pane.dataset.grouped = '1';
  const lab = (id) => { const i = document.getElementById(id); return i && i.closest('label'); };
  const G = [
    ['map', tx('地圖外觀', 'Map'), [['optLight', tx('顯示白天與黑夜的分界,夜側有城市燈光', 'Day/night terminator with city lights at night')], ['optClouds', tx('衛星紅外線合成的即時雲圖', 'Live infrared cloud composite')], ['optAurora', tx('NOAA 預報的極光範圍與 Kp 地磁指數', 'NOAA aurora oval forecast and Kp index')]], ['spaceWx', 'basemap']],
    ['layers', tx('圖層', 'Layers'), [['optTrails', tx('衛星接下來一段時間的路徑', 'Upcoming ground path of satellites')], ['optSites', tx('全球發射場與發射台', 'Launch sites and pads')], ['optFootprint', tx('選取衛星時,地面上看得到它的範圍', 'Area on the ground that can see the selected satellite')], ['optModel', tx('拉近時用 3D 模型顯示太空站等', '3D models for stations when zoomed in')]], []],
    ['time', tx('時間播放', 'Time'), [], ['speed']],
  ];
  const old = pane.querySelector('.ph'); if (old) old.remove();
  const grid = pane.querySelector('.chkgrid'), row = pane.querySelector('.row');
  for (const [k, title, items, extras] of G) {
    const sec = document.createElement('div'); sec.className = 'vgroup'; sec.dataset.g = k;
    sec.innerHTML = `<h3 class="ph">${title}</h3>`;
    for (const [id, help] of items) { const l = lab(id); if (!l) continue; l.insertAdjacentHTML('beforeend', `<small class="vhelp">${help}</small>`); sec.appendChild(l); }
    for (const id of extras) { const e = document.getElementById(id); if (e) sec.appendChild(e.tagName === 'SELECT' ? e.closest('label') : e); }
    if (k === 'time') sec.insertAdjacentHTML('beforeend', `<small class="vhelp">${tx('也可以用畫面下方的時間列:拖曳調整時間、按「現在」回到此刻。太陽系模式會接手同一個時間。', 'Or use the time bar at the bottom; the solar-system mode continues from the same time.')}</small>`);
    pane.appendChild(sec);
  }
  if (grid && !grid.children.length) grid.remove();
  if (row && !row.querySelector('select')) row.remove();
}

/* 效能量測(只有網址帶 ?perf=秒數 時才執行;平常不會跑):
 * 量 Cesium / 太陽系每秒畫幾張,結果寫進 body 的 data-perf。act=idle|drag|follow|solar */
(function perfProbe() {
  const P = new URLSearchParams(location.search), sec = +(P.get('perf') || 0); if (!sec) return;
  const act = P.get('act') || 'idle';
  const wait = (ms) => new Promise((z) => setTimeout(z, ms));
  (async () => {
    while (!(typeof viewer !== 'undefined' && viewer && active.length)) await wait(300);
    document.getElementById('onb')?.remove();
    await wait(5000);
    if (act === 'follow') { select(satMap.get('25544')); await wait(4000); }
    if (act === 'solar' || act === 'solardrag') { solOpen(); while (!SOL.ready) await wait(300); await wait(3000); }
    let bn = 0; if (act === 'body') { solOpen(); while (!SOL.ready) await wait(300); bodyOpen('Moon'); await wait(6000); BV.viewer.scene.postRender.addEventListener(() => bn++); }
    let n = 0, sn = 0, iv = null;
    let busy = 0, t0 = 0; const pre = () => { t0 = performance.now(); }; viewer.scene.preUpdate.addEventListener(pre);
    const cb = () => { n++; busy += performance.now() - t0; }; viewer.scene.postRender.addEventListener(cb);
    let orig = null;
    if (act === 'solar' || act === 'solardrag') { orig = SOL.r.render.bind(SOL.r); SOL.r.render = (a, b) => { sn++; const t1 = performance.now(); orig(a, b); busy += performance.now() - t1; }; }
    if (act === 'solardrag') iv = setInterval(() => { perfWake(); SOL.view.az += 0.002; }, 16);
    if (act === 'drag') iv = setInterval(() => { perfWake && perfWake(); viewer.camera.rotateRight(0.002); }, 16);
    let updMs = 0; const ou = window.update; window.update = function (f) { const t1 = performance.now(); ou(f); updMs += performance.now() - t1; };
    const T0 = performance.now(); await wait(sec * 1000); const T = (performance.now() - T0) / 1000;
    window.update = ou;
    clearInterval(iv); viewer.scene.postRender.removeEventListener(cb); if (orig) SOL.r.render = orig;
    const res = JSON.stringify({ act, sats: active.length, earthFps: +(n / T).toFixed(1), solarFps: act.startsWith('solar') ? +(sn / T).toFixed(1) : null, bodyFps: act === 'body' ? +(bn / T).toFixed(1) : null, cpuMsPerSec: Math.round(busy / T), updateMsPerSec: Math.round(updMs / T) });
    document.body.setAttribute('data-perf', res); document.title = 'PERF ' + res;
  })();
})();

/* 手機:雙指縮放不要讓瀏覽器自己放大頁面(放開會彈回初始),也不要讓雙指誤觸按鈕 */
(function pinchGuard() {
  // 只有「真的發生雙指距離變化」才算縮放;單手握機時另一指碰到邊緣不會再吃掉按鈕點擊
  let pinchAt = 0, d0 = 0;
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchstart', (e) => { if (e.touches.length === 2) d0 = dist(e.touches); }, { passive: true, capture: true });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) {
      if (Math.abs(dist(e.touches) - d0) > 10) pinchAt = performance.now();
      if (!e.target.closest || !e.target.closest('.rk-page,.rk-lb,#left,#info,.sol-info,.sol-list,#bvInfo,.bv-list,#dash,.pp-card,.onb-box')) e.preventDefault();
    }
  }, { passive: false, capture: true });
  document.addEventListener('click', (e) => {
    if (performance.now() - pinchAt < 250 && e.target.closest && e.target.closest('.ux-tools,.ux-tltoggle,#timebar,.qbtn,.sol-bar')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
})();

/* 手機 / 觸控:擋掉文字選取(iOS 長按、雙擊選字);輸入框仍可選取 */
(function noSelectMobile() {
  const touch = () => matchMedia('(pointer:coarse)').matches || innerWidth <= 760;
  document.addEventListener('selectstart', (e) => {
    if (!touch()) return;
    const t = e.target && (e.target.nodeType === 1 ? e.target : e.target.parentElement);
    if (t && t.closest && t.closest('input,textarea,[contenteditable=true]')) return;
    e.preventDefault();
  }, true);
  // 保險:iOS 有時仍會長按選字(例如點在 canvas 上)→ 一出現選取就立刻清掉,選單也會跟著消失
  document.addEventListener('selectionchange', () => {
    if (!touch()) return; const s = getSelection(); if (!s || s.isCollapsed) return;
    const n = s.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement);
    if (el && el.closest && el.closest('input,textarea,[contenteditable=true]')) return;
    s.removeAllRanges();
  });
  document.addEventListener('contextmenu', (e) => { if (touch() && !(e.target.closest && e.target.closest('input,textarea,[contenteditable=true]'))) e.preventDefault(); }, true);
  // 長按畫面(地球 / 面板空白處)時不讓瀏覽器起選字手勢:在非輸入元素上對「長按不動」的觸控取消預設
  let lp = null;
  document.addEventListener('touchstart', (e) => { if (!touch() || e.touches.length !== 1) return; const t = e.target; if (t.closest && t.closest('input,textarea,select,[contenteditable=true],.rk-page')) return; lp = { x: e.touches[0].clientX, y: e.touches[0].clientY, tm: setTimeout(() => { const s = getSelection(); if (s && s.removeAllRanges) s.removeAllRanges(); }, 350) }; }, { passive: true, capture: true });
  const lpEnd = () => { if (lp) { clearTimeout(lp.tm); lp = null; } };
  document.addEventListener('touchend', lpEnd, true); document.addEventListener('touchcancel', lpEnd, true); document.addEventListener('touchmove', lpEnd, { passive: true, capture: true });
  document.addEventListener('dblclick', (e) => { if (touch() && !(e.target.closest && e.target.closest('input,textarea'))) { const s = getSelection(); if (s && s.removeAllRanges) s.removeAllRanges(); } }, true);
})();
