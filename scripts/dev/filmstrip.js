/* 開發工具:把劇場動畫逐格推進並印成分鏡表(不必真的等它播完,分頁在背景也能跑)。
 * 用法(瀏覽器主控台):await import('/scripts/dev/filmstrip.js'); await strip(() => jrnStart('1969-059'), { every: 2 }); stripShow(0) 看第幾張。 */
window.stripOn = () => !!(JRN.on || LND.on || FF.on || EV.rp || SOL.theatre || (typeof CINE !== 'undefined' && CINE.on));
window.strip = async (start, o = {}) => {
  const every = o.every || 2, step = o.step || 1 / 15, max = o.max || 240, cols = o.cols || 5, rows = o.rows || 5, W = Math.floor(innerWidth / cols), H = Math.floor(innerHeight / rows), sheets = [], log = [];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  cancelAnimationFrame(SOL.raf); const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => (f === solFrame ? 0 : raf(f));
  try {
    start(); for (let i = 0; i < 100 && !stripOn(); i++) await wait(100);
    if (o.seek) { o.seek(); }
    await wait(o.warm || 1500);
    let now = performance.now() + 1e6, t = 0, next = 0, n = 0, cv, g, last = '';
    SOL.last = now;
    while (t <= max && (stripOn() || t < 1)) {
      now += step * 1000; t += step; SOL.lastDraw = 0; solFrame(now);
      if (t >= next) {
        next += every; const earth = JRN.on && JRN.S && JRN.S.ce;
        if (earth) { viewer.scene.requestRender(); viewer.render(); }
        SOL.lastDraw = 0; solRender();
        const i = n % (cols * rows); if (!i) { cv = document.createElement('canvas'); cv.width = innerWidth; cv.height = innerHeight; g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height); sheets.push(cv); }
        const x = (i % cols) * W, y = Math.floor(i / cols) * H; if (earth) g.drawImage(viewer.scene.canvas, x, y, W - 3, H - 3); g.drawImage(SOL.r.domElement, x, y, W - 3, H - 3);
        const fade = document.querySelector('#modeFade,.mode-fade'), cap = (o.cap ? o.cap() : (document.querySelector('#cineCap')?.innerText || document.querySelector('#jrnNow:not(:empty)')?.innerText || '')).replace(/\s+/g, ' ').slice(0, 60);
        g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, y, W - 3, 15); g.fillStyle = '#fd6'; g.font = '11px sans-serif'; g.fillText(t.toFixed(0) + 's ' + (cap === last ? '' : cap), x + 3, y + 11); if (cap !== last) log.push(t.toFixed(1) + 's ' + cap); last = cap; n++;
        await wait(0);
      }
      if (n % 3 === 0) await wait(0);
      if (o.stop && o.stop(t)) break;
    }
    window._sheets = sheets; return { sheets: sheets.length, cells: n, t: +t.toFixed(1), log };
  } finally { window.requestAnimationFrame = raf; SOL.raf = raf(solFrame); }
};
window.stripShow = (i) => { document.getElementById('stripV')?.remove(); if (i == null) return; const c = _sheets[i]; if (!c) return 'none'; c.id = 'stripV'; c.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh'; document.body.appendChild(c); return i; };
