/* 線條圖示(自行繪製,24×24、描邊 1.7,顏色跟著文字)。取代介面上的 emoji,讓各平台看起來一致。
 * 用法:HTML 寫 <i data-ic="名稱"></i> 會在載入時自動換成圖示;JS 字串用 ic('名稱')。 */
'use strict';
const ICONS = {
  dash: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  planet: '<circle cx="12" cy="12" r="5.2"/><path d="M3.2 15.8c-1.3-1.9 2.2-5 7.8-7s10.4-1.6 11.8.3c.9 1.4-.8 3.5-4 5.3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L11.6 6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.6-1.6"/>',
  sat: '<path d="M8.5 8.5l7 7M6 11l5-5 3 3-5 5zM13 18l5-5M4.5 9.5 2 12l2.5 2.5M19.5 14.5 22 12l-2.5-2.5"/><path d="M14.5 17.5a3 3 0 0 0 3-3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
  meteor: '<circle cx="8" cy="16" r="4"/><path d="M11.5 12.5 20 4M9.5 9.5 14 5M14.5 14.5 19 10"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 1.5V13z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  rocket: '<path d="M12 2.5c3.5 2.2 5 5.8 5 9.5l-2 4H9l-2-4c0-3.7 1.5-7.3 5-9.5z"/><circle cx="12" cy="9" r="1.8"/><path d="M9 16l-2.5 3.5M15 16l2.5 3.5M12 16v5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  rew: '<path d="M11 6l-7 6 7 6zM20 6l-7 6 7 6z"/>',
  ff: '<path d="M13 6l7 6-7 6zM4 6l7 6-7 6z"/>',
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" stroke="none"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 4v4h4M12 7.5V12l3 2"/>',
  ruler: '<path d="M3 16.5 16.5 3 21 7.5 7.5 21z"/><path d="M7 13l2 2M10 10l1.5 1.5M13 7l2 2"/>',
  dish: '<path d="M4 10a10 10 0 0 0 10 10L4 10z"/><path d="M9 15l4-4M13 11l2-2M16 5a3 3 0 0 1 3 3M16 1.8A6.2 6.2 0 0 1 22.2 8M10 20l-2 2h6"/>',
  flight: '<circle cx="12" cy="12" r="3"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  telescope: '<path d="M3 13l12.5-6.5 2 4L5 17zM15.5 6.5 18 5l2 4-2.5 1.5"/><path d="M10 15.5 7 21M11.5 15l3 6"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  mars: '<circle cx="12" cy="12" r="8.5"/><path d="M6 9c2 1 4 0 6 1.5s3.5 3 6 2.5M8 16c1.5-.5 3 .2 4 1"/>',
  dot: '<circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.6v.6"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  collapse: '<path d="M15 6l-6 6 6 6"/><path d="M20 4v16"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  camera: '<path d="M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  chevdown: '<path d="M6 9l6 6 6-6"/>',
  chevup: '<path d="M6 15l6-6 6 6"/>',
  minus: '<path d="M6 12h12"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
};
const ic = (n, cls = '') => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
function applyIcons(root) {
  (root || document).querySelectorAll('[data-ic]').forEach((el) => { if (el.dataset.icDone !== el.dataset.ic) { el.innerHTML = ic(el.dataset.ic); el.dataset.icDone = el.dataset.ic; } });
}
document.addEventListener('DOMContentLoaded', () => applyIcons());
