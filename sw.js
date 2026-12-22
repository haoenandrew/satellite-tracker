/* sw.js — 本機快取,讓第二次以後開得快。GitHub Pages 只讓瀏覽器快取 10 分鐘,之後每個檔都要重新問一次。
 *  - 網址帶 ?v= 的程式與樣式、CDN 上固定版本的函式庫:內容不會變 → 先用本機的
 *  - assets/(貼圖、3D 模型):先用本機的,背景檢查有沒有新版
 *  - 其他(index.html、data/ 的資料、圖磚、API):完全不經手,一律走網路
 * 換版本時舊的 ?v= 會自動清掉。單檔超過 12 MB 不存。 */
const NAME = 'st-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== NAME) await caches.delete(k); await self.clients.claim(); })()));
const small = (r) => +(r.headers.get('content-length') || 0) < 12e6;
async function put(req, res) {
  if (!res.ok || res.status !== 200 || !small(res)) return;
  const c = await caches.open(NAME), u = new URL(req.url); await c.put(req, res);
  if (u.searchParams.has('v')) for (const k of await c.keys()) { const q = new URL(k.url); if (q.origin === u.origin && q.pathname === u.pathname && q.search !== u.search) await c.delete(k); }
}
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || r.headers.has('range')) return;
  const own = u.origin === location.origin, fixed = own ? /\.(js|css)$/.test(u.pathname) && /^\?v=\d+$/.test(u.search) && !u.pathname.endsWith('/sw.js') : u.host === 'cdn.jsdelivr.net' && /@\d/.test(u.pathname), asset = own && u.pathname.includes('/assets/');
  if (!fixed && !asset) return;
  e.respondWith((async () => {
    const hit = await (await caches.open(NAME)).match(r);
    if (hit && fixed) return hit;
    const net = fetch(r).then((res) => { e.waitUntil(put(r, res.clone()).catch(() => {})); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
