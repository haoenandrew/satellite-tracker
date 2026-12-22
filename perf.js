/* 效能:畫面沒在動的時候降低更新頻率,讓顯示卡與 CPU 休息(電腦變燙、風扇大聲的主因是每秒重畫 60~144 次)。
 *  - 有操作(拖曳、滾輪、按鍵、觸控)或鏡頭正在飛行時:全速(和原本一樣)
 *  - 時間快轉(> 60×)、上升段動畫:全速
 *  - 其他時候(畫面靜止,只有衛星以真實速度緩慢移動):地球模式每秒 20 張、跟隨衛星時 30 張
 *  衛星在真實速度下每秒只移動不到 1 個像素,20 張已經看不出差別;一有操作就立刻恢復全速。
 *  太陽系模式在 solar.js 內用同樣規則(靜止時每秒 30 張);月球 / 火星近距離模式同地球。
 */
'use strict';
const PERF = { lastInput: 0, moving: false, IDLE_FPS: 20, FOLLOW_FPS: 30, GRACE: 1500 };
function perfWake() {
  PERF.lastInput = performance.now();
  if (typeof viewer !== 'undefined' && viewer && viewer.targetFrameRate !== undefined) viewer.targetFrameRate = undefined;
  if (typeof BV !== 'undefined' && BV.viewer && BV.viewer.targetFrameRate !== undefined) BV.viewer.targetFrameRate = undefined;
}
['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'touchmove'].forEach((ev) =>
  addEventListener(ev, (e) => { if (ev === 'pointermove' && !e.buttons) return; perfWake(); }, { capture: true, passive: true }));
const perfIdle = () => performance.now() - PERF.lastInput > PERF.GRACE;
function perfTick() {
  if (typeof viewer === 'undefined' || !viewer) return;
  const fol = typeof following !== 'undefined' && following;
  const fast = Math.abs(viewer.clock.multiplier) > 60 || (PERF.moving && !fol) || (typeof ascent !== 'undefined' && ascent && !ascent.done) || (typeof WIN !== 'undefined' && WIN.on);
  viewer.targetFrameRate = !fast && perfIdle() ? (typeof following !== 'undefined' && following ? PERF.FOLLOW_FPS : PERF.IDLE_FPS) : undefined;
  if (typeof BV !== 'undefined' && BV.viewer) BV.viewer.targetFrameRate = perfIdle() && Math.abs(BV.viewer.clock.multiplier) <= 60 ? 30 : undefined;
}
function perfInit() {
  viewer.camera.moveStart.addEventListener(() => { PERF.moving = true; perfWake(); });
  viewer.camera.moveEnd.addEventListener(() => { PERF.moving = false; PERF.lastInput = performance.now(); });
  setInterval(perfTick, 250);
}

/* 畫質:Cesium 預設用 CSS 像素算圖再放大(螢幕縮放 125%~200% 時文字與圓點會糊),改成用實際像素,上限 2 倍(手機 1.5 倍,省記憶體) */
function perfHiDpi(v) {
  if (!v) return;
  const dpr = window.devicePixelRatio || 1, cap = innerWidth < 760 ? 1.5 : 2;
  if (dpr <= 1) return;
  v.useBrowserRecommendedResolution = false;
  v.resolutionScale = Math.min(dpr, cap) / dpr;
}

/* ---------- 晚一點才載入的程式 ----------
 * 旅程劇場、著陸、快轉、火箭圖鑑、系外行星佔全部程式碼的四成多,首頁用不到:等地球出來後才載入,
 * 或在需要的當下(點按鈕、分享連結、進太陽系)立刻載入。用到這幾支裡的函式前先 await lateLoad()。 */
const LATE = ['journey', 'landing', 'ffwd', 'rockets-svg', 'rockets', 'exo', 'film', 'film_map', 'film_sets', 'film_moon', 'film_land', 'film_deep', 'voyage', 'voyage_launch', 'voyage_rockets', 'voyage_deep', 'voyage_land', 'voyage_mars', 'voyage_small', 'voyage_moon', 'theatre'];
const LATE_V = ((document.currentScript && document.currentScript.src) || '').split('?')[1] || '';
let _late = null;
function lateLoad() {
  return (_late = _late || Promise.all(LATE.map((n) => new Promise((ok) => {      // async=false:同時下載、依序執行
    const s = document.createElement('script'); s.async = false; s.src = `${n}.js?${LATE_V}`; s.onload = ok; s.onerror = () => { console.warn('載入失敗', n); ok(); }; document.head.appendChild(s);
  }))));
}
if (/[#&](rockets|exo|solar)=/.test(window.HASH0 || '')) lateLoad();
/* 首頁都就緒後:先補上晚載的程式;桌機、網路夠快、沒開省流量時,再於背景把太陽系資源抓好 */
function perfAfterHome() {
  setTimeout(lateLoad, 1200);
  const c = navigator.connection || {}, ok = !c.saveData && !/2g|3g/.test(c.effectiveType || '') && (c.downlink || 10) >= 4;
  if (ok && innerWidth > 760) setTimeout(() => { if (!document.hidden && typeof solPreload === 'function') solPreload(true); }, 9000);
}
/* 第二次以後的開啟速度:版本化的程式、貼圖、模型由 sw.js 存在本機(見該檔)。本機開發預設不啟用,網址加 ?sw=1 可測試 */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw=1/.test(location.search))) addEventListener('load', () => setTimeout(() => navigator.serviceWorker.register('sw.js').catch(() => {}), 3000));

