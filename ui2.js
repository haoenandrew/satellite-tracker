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
  function tick() {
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
