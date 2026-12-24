/* back.js — 返回鍵:關掉目前最上面那一層,而不是離開網站。
 * 不去改各模組的開關函式,只看「現在開著哪些層」:層數變多就 pushState 補紀錄,使用者自己按關閉鈕就 history.go 退掉多的紀錄,
 * 按返回時(popstate)關掉最上層。紀錄裡的 state.lay = 這一筆對應的層數;其他地方 replaceState 時要保留 history.state。 */
(function () {
  const has = (f) => { try { return !!f(); } catch { return false; } };   // 模組可能還沒載入
  const el = (s) => document.querySelector(s);
  const mob = () => innerWidth <= 760;
  // 由下到上;on = 是否開著,off = 怎麼關
  const LAYERS = [
    { on: () => mob() && el('#info:not(.hidden)'), off: () => el('#closeInfo').click() },
    { on: () => mob() && !document.body.classList.contains('left-closed'), off: () => uxSetLeft(false) },
    { on: () => mob() && NAV.el.classList.contains('more-on'), off: () => navMore(false) },
    { on: () => mob() && NAV.el.classList.contains('find-on'), off: () => navFind(false) },
    { on: () => DB.open, off: () => closeDash() },
    { on: () => SOL.open, off: () => solClose() },
    { on: () => mob() && SOL.open && SOL.sel, off: () => solSelect(null) },
    { on: () => mob() && SOL.open && el('#solList.open'), off: () => el('#solList').classList.remove('open') },
    { on: () => BV.open, off: () => bodyClose(false) },
    { on: () => FILM.on || FF.on || EV.rp, off: () => el(FILM.on ? '#fX' : FF.on ? '#ffX' : '#evX').click() },
    { on: () => EX.open, off: () => exoClose() },
    { on: () => EX.open && EX.tab === 'pl', off: () => exBack() },
    { on: () => RK.open, off: () => rocketsClose() },
    { on: () => mob() && RK.open && RK.sel, off: () => rkSelect(null) },
    { on: () => RK.lb, off: () => rkLightboxClose() },
    { on: () => el('#mv'), off: () => closeModelViewer() },
    { on: () => SKY.map, off: () => skyMapStop(true) },
    { on: () => TH.open, off: () => thClose() },
    { on: () => el('#ppModal:not(.hidden)'), off: () => el('#ppClose').click() },
    { on: () => WIN.on, off: () => windowStop() },
    { on: () => LOOK.on, off: () => lookStop(true) },
  ];
  const TOUR_LAYER = { on: () => TOUR.cur, off: () => tourExit(false) };   // 導覽自己會開關太陽系等畫面,整段當成一層
  const GUIDE_LAYER = { on: () => GUIDE.on, off: () => guideEnd() };       // 互動導覽同理
  const open = () => (has(GUIDE_LAYER.on) ? [GUIDE_LAYER] : has(TOUR_LAYER.on) ? [TOUR_LAYER] : LAYERS.filter((l) => has(l.on)));
  const lay = () => (history.state && history.state.lay) || 0;
  let pending = 0, shrink = 0;

  // 退回去的那一筆網址是舊的(可能還寫著已關閉的頁面),依現況重寫,避免 hashchange 又把它打開
  function fixUrl() {
    if (has(() => EX.open)) exHash(exTag());
    else if (has(() => RK.open)) rkHash(RK.sel || '1');
    else if (typeof writeHash === 'function') writeHash();
  }
  // 紀錄到達瀏覽器上限(50 筆)後舊的會被裁掉,再用 history.go 可能退過頭而離開網站:這時只改寫目前這筆(頂多多按一次返回)
  function sync() {
    // 退回是非同步的,主執行緒忙的時候可能等好幾秒:絕不重退(會退出網站),真的沒回應就只改寫目前這筆
    if (pending) { if (Date.now() - pending < 8000) return; pending = 0; history.replaceState({ lay: open().length }, '', location.href); return; }
    const want = open().length, have = lay();
    if (want > have) { shrink = 0; for (let i = have + 1; i <= want; i++) history.pushState({ lay: i }, '', location.href); }
    else if (want < have) { if (++shrink < 3) return; shrink = 0; if (history.length >= 50) { history.replaceState({ lay: want }, '', location.href); return; } pending = Date.now(); history.go(want - have); }   // 等一下再退:動畫銜接時會短暫少一層
    else shrink = 0;
  }
  addEventListener('popstate', (e) => {
    if (pending) { pending = 0; fixUrl(); return; }
    if (!e.state || e.state.lay == null) { history.replaceState({ lay: open().length }, '', location.href); return; }   // 使用者自己改了網址
    const target = e.state.lay; let l = open();
    if (l.length < target) { if (history.length >= 50) { history.replaceState({ lay: l.length }, '', location.href); return; } pending = Date.now(); history.go(l.length - target); return; }   // 按了「下一頁」:已關閉的層不重開
    while (l.length > target) { const n = l.length; try { l[n - 1].off(); } catch (err) { console.warn('back', err); } l = open(); if (l.length >= n) break; }
    fixUrl();
  });
  history.replaceState({ lay: 0 }, '', location.href);
  setInterval(sync, 200);
})();
