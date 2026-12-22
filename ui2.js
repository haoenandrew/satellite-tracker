/* ui2.js — 介面 v4:太陽系任務清單的篩選收合。
 * 太陽系 DOM 是進入太陽系模式時才建立,所以用輕量輪詢(只做一次包裝,之後僅更新徽章與搬移後來才加入的下拉選單)。 */
(function () {
  const T = (zh, en) => (typeof tx === 'function' ? tx(zh, en) : zh);
  function wrap(l) {
    const q = l.querySelector('#solQ'), flt = l.querySelector('.sol-flt');
    if (!q || !flt) return;
    l.dataset.ui2 = '1';
    const row = document.createElement('div'); row.className = 'sol-qrow';
    q.before(row); row.append(q);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sol-fbtn';
    btn.innerHTML = `${typeof ic === 'function' ? ic('filter') : '⚙'}<b class="n hidden"></b>`;
    btn.setAttribute('aria-expanded', 'false');
    btn.onclick = () => { const o = l.classList.toggle('flt-open'); btn.setAttribute('aria-expanded', String(o)); };
    row.append(btn);
    const rs = document.createElement('button'); rs.type = 'button'; rs.className = 'sol-freset';
    rs.onclick = () => {
      flt.querySelectorAll('select').forEach((s) => { if (s.selectedIndex !== 0) { s.selectedIndex = 0; s.dispatchEvent(new Event('change', { bubbles: true })); } });
      const c = flt.querySelector('input[type=checkbox]'); if (c && c.checked) { c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }
      badge(l);
    };
    flt.append(rs);
    flt.addEventListener('change', () => badge(l));
  }
  function badge(l) {
    const flt = l.querySelector('.sol-flt'), btn = l.querySelector('.sol-fbtn'); if (!flt || !btn) return;
    let n = 0;
    flt.querySelectorAll('select').forEach((s) => { if (s.selectedIndex > 0) n++; });
    const c = flt.querySelector('input[type=checkbox]'); if (c && c.checked) n++;
    const b = btn.querySelector('.n'); b.textContent = n; b.classList.toggle('hidden', !n);
    btn.title = T('篩選與排序', 'Filters & sort') + (n ? ` (${n})` : '');
    const rs = flt.querySelector('.sol-freset'); if (rs) rs.textContent = T('清除篩選', 'Clear filters');
  }
  // 左欄標題區用 CSS order 排版;DOM 順序也排成一樣,Tab 才會照畫面走
  function headOrder() {
    const lh = document.querySelector('#left .lhead'), bar = lh && lh.querySelector('.quick'), hb = lh && lh.querySelector('.hbtns');
    if (!bar || !hb || !document.getElementById('uxHelp') || lh.contains(document.activeElement)) return;
    [[hb, ['langBtn', 'themeBtn', 'uxCollapse']], [bar, ['homeBtn', 'solarBtn', 'exoBtn', 'rocketsBtn', 'dashBtn', 'nowBtn', 'shareBtn', 'uxTour', 'uxPass', 'uxHelp']]].forEach(([box, ids]) => {
      const want = ids.map((id) => document.getElementById(id)).filter(Boolean);
      if (want.some((e, i) => box.children[i] !== e)) want.forEach((e, i) => box.insertBefore(e, box.children[i] || null));
    });
  }
  function tick() {
    headOrder();
    const l = document.getElementById('solList'); if (!l) return;
    if (!l.dataset.ui2) wrap(l);
    const flt = l.querySelector('.sol-flt');
    if (flt) {
      // 彗星顯示模式的下拉選單是之後才附加在清單底下的,併入篩選區
      [...l.children].forEach((e) => { if (e.tagName === 'SELECT') flt.insertBefore(e, flt.querySelector('.sol-freset')); });
      badge(l);
    }
  }
  setInterval(tick, 700);
})();

/* 鍵盤操作:各模組用 div / span / 無 href 的 a 做可點項目(有 onclick),這裡統一補上 Tab 焦點與 Enter / 空白鍵。
 * 模組都是「先寫 innerHTML、再同步綁 onclick」,MutationObserver 的回呼在那之後才跑,所以能直接看 onclick 判斷,新增清單不必登記。 */
(function () {
  const TAGS = 'div,span,a:not([href]),u,i,b,li,tr,figure,.gl';
  // 不需要焦點的:整片背景 / 標題列(裡面另有按鈕)、數量多且清單裡已有的探測器與彗星標籤
  const SKIP = '.sol-ih,.sol-plab,.com-lab,.rk-fig2,.ex-page,.rk-page,#onb,[role=dialog]';
  const LONG = '#solItems,#bvItems,#results';      // 長清單只留第一項可 Tab,其餘用上下鍵
  const vis = (e) => !!e && e.getClientRects().length > 0;
  const kbs = (root) => [...root.querySelectorAll('[data-uikb]')].filter(vis);
  function mark(e) {
    if (e.dataset.uikb || e.matches(SKIP) || !(e.matches('.gl') || typeof e.onclick === 'function')) return;
    e.dataset.uikb = '1';
    const list = e.closest(LONG);
    e.tabIndex = list && list.querySelector('[data-uikb]') !== e ? -1 : 0;
    // 表格列維持 row;裡面還有按鈕或連結的列用 group,避免按鈕包按鈕
    if (!e.hasAttribute('role') && e.tagName !== 'TR') e.setAttribute('role', e.querySelector('button,a[href]') ? 'group' : 'button');
    if (e.title && !e.textContent.trim() && !e.hasAttribute('aria-label')) e.setAttribute('aria-label', e.title);
    if (e.matches('.lg')) e.setAttribute('aria-pressed', String(!e.classList.contains('off')));
    if (e.matches('.shell')) e.setAttribute('aria-pressed', String(e.classList.contains('on')));
  }
  function scan(n) { if (n.nodeType !== 1) return; if (n.matches(TAGS)) mark(n); n.querySelectorAll(TAGS).forEach(mark); }
  new MutationObserver((rs) => { for (const r of rs) r.addedNodes.forEach(scan); }).observe(document.body, { childList: true, subtree: true });
  scan(document.body);

  function activate(e) {
    const box = e.parentElement && e.parentElement.closest('[id]'), id = box && box.id, i = box ? kbs(box).indexOf(e) : -1;
    e.click();
    // 點完後清單常會重畫或收起:焦點回到同一項;沒有的話移到剛打開的資訊卡
    const lost = () => { const a = document.activeElement; return !a || a === document.body || !vis(a); };
    setTimeout(() => { if (!lost() || !id) return; const b = document.getElementById(id), t = vis(b) && kbs(b)[i]; if (t) t.focus(); }, 60);
    setTimeout(() => { if (!lost()) return; const t = ['#bvX', '#solX', '#info .close'].map((s) => document.querySelector(s)).find(vis); if (t) t.focus(); }, 700);
  }
  document.addEventListener('keydown', (ev) => {
    if (ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const e = ev.target, k = ev.key;
    if (!e || !e.matches) return;
    if (e.id === 'search') {
      const items = kbs(document.getElementById('results')); if (!items.length) return;
      if (k === 'ArrowDown') { ev.preventDefault(); items[0].focus(); } else if (k === 'Enter') { ev.preventDefault(); activate(items[0]); }
      return;
    }
    if (!e.dataset.uikb) return;
    if (k === 'Enter' || k === ' ') { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) activate(e); return; }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      const l = kbs(e.closest(LONG) || e.parentElement), t = l[l.indexOf(e) + (k === 'ArrowDown' ? 1 : -1)];
      if (t) { ev.preventDefault(); ev.stopPropagation(); t.focus(); } else if (k === 'ArrowUp' && e.closest('#results')) { ev.preventDefault(); document.getElementById('search').focus(); }
    } else if (k === 'Escape' && e.closest('#results')) { ev.stopPropagation(); document.getElementById('search').focus(); }
  }, true);
})();
