/* 火箭參數化 SVG 引擎:依 data/rockets.json 的尺寸(公尺)畫出同一比例的火箭剖面示意圖。
   形狀是「示意」,不是工程圖;高度與直徑依資料等比例縮放。 */
const RKS = {
  shade(hex, k) { // k>0 變亮,k<0 變暗
    const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
    const n = parseInt(m[1], 16); const f = (v) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
  },
  STAGE_COLORS: ['#e8edf4', '#b9c4d6', '#8fa3c0', '#d8b04a'],
};

/* 回傳 {svg, w, h}。s = 每公尺像素;opt: hi(要強調的節 index,booster=stages.length;-1 全亮)、labelless */
function rocketSvg(r, s, opt = {}) {
  const hi = opt.hi == null ? -1 : opt.hi, nb = r.stages.length;
  const [c0, c1, c2] = r.colors;
  const bs = r.boosters, bN = bs ? bs.n : 0;
  const mainD = Math.max(...r.stages.map((x) => x.d));
  const top = r.stages[r.stages.length - 1];
  const bodyH = r.stages.reduce((a, x) => a + x.h, 0), noseH = r.nose_h || 0;
  const bw = bs ? bs.d : 0;
  const vis = bs ? Math.min(bN, bN <= 2 ? 2 : 4) : 0;       // 畫出的助推器數
  const span = bs ? mainD + 2 * bw * Math.ceil(vis / 2) * (vis > 2 ? 0.85 : 1) : mainD;
  const pad = 6, W = Math.max(span * s + pad * 2, 14), H = r.h * s + pad * 2, cx = W / 2, base = H - pad;
  const op = (i) => (hi < 0 || hi === i ? 1 : 0.28);
  let g = '';
  const rect = (x, y, w, h, fill, o, extra = '') => `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(w, 0.6).toFixed(2)}" height="${Math.max(h, 0.6).toFixed(2)}" fill="${fill}" opacity="${o}" ${extra}/>`;
  const grad = (id, col) => `<linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${RKS.shade(col, -0.22)}"/><stop offset=".45" stop-color="${RKS.shade(col, 0.18)}"/><stop offset="1" stop-color="${RKS.shade(col, -0.3)}"/></linearGradient>`;
  const uid = 'g' + r.id.replace(/[^a-z0-9]/gi, '') + (opt.uid || '');
  let defs = '';
  // ── 助推器(畫在主體後面)
  if (bs) {
    const bh = bs.h * s, bd = bs.d * s, bn = (bs.nose || 1) * s;
    const gi = nb; defs += grad(uid + 'b', c1 === K_DARK ? c0 : c0);
    const pos = [];
    if (vis === 2) pos.push(-(mainD / 2 + bs.d / 2), mainD / 2 + bs.d / 2);
    else { const side = vis / 2; for (let i = 0; i < side; i++) { const o = mainD / 2 + bs.d / 2 + i * bs.d * 0.85; pos.push(-o, o); } }
    pos.sort((a, b) => Math.abs(b) - Math.abs(a));          // 外側先畫
    for (const px of pos) {
      const x = cx + px * s - bd / 2, o = op(gi);
      g += `<g opacity="${o}">${rect(x, base - bh, bd, bh, `url(#${uid}b)`, 1)}<path d="M${x.toFixed(2)} ${(base - bh).toFixed(2)} Q${(x + bd / 2).toFixed(2)} ${(base - bh - bn * 1.5).toFixed(2)} ${(x + bd).toFixed(2)} ${(base - bh).toFixed(2)}Z" fill="${RKS.shade(c0, -0.08)}"/><path d="M${(x + bd * .25).toFixed(2)} ${base} l${(bd * .25).toFixed(2)} ${(bd * .6).toFixed(2)} h${(bd * .0).toFixed(2)} l${(bd * .25).toFixed(2)} ${(-bd * .6).toFixed(2)}Z" fill="#333"/></g>`;
    }
    if (opt.hi === gi) g += `<text x="${cx}" y="${(base - bh - bn * 1.6 - 4).toFixed(1)}" text-anchor="middle" font-size="9" fill="#ffd54f">▼</text>`;
  }
  // ── 主體各節
  let y = base;
  r.stages.forEach((st, i) => {
    const w = st.d * s, h = st.h * s, x = cx - w / 2;
    const col = i === 0 ? c0 : i === 1 ? RKS.shade(c0, -0.06) : RKS.shade(c0, -0.12);
    defs += grad(uid + 's' + i, col);
    g += `<g opacity="${op(i)}">${rect(x, y - h, w, h, `url(#${uid}s${i})`, 1)}`;
    if (c1 && h > 6) g += rect(x, y - h, w, Math.min(Math.max(h * 0.05, 1.2), 4), c1, 0.9);           // 節間帶
    if (i === 0 && w > 3) g += `<path d="M${(cx - w * .38).toFixed(2)} ${base} l${(w * .08).toFixed(2)} ${(Math.min(w * .5, 14)).toFixed(2)} h${(w * .6).toFixed(2)} l${(w * .08).toFixed(2)} ${(-Math.min(w * .5, 14)).toFixed(2)}Z" fill="#2b2f38"/>`; // 引擎鐘形噴管
    g += '</g>';
    if (opt.hi === i) g += `<rect x="${(x - 2).toFixed(1)}" y="${(y - h - 1).toFixed(1)}" width="${(w + 4).toFixed(1)}" height="${(h + 2).toFixed(1)}" fill="none" stroke="#ffd54f" stroke-width="1.6" rx="1.5"/>`;
    y -= h;
  });
  // ── 鼻錐/整流罩/逃生塔
  const nw = top.d * s, nh = noseH * s, nx = cx - nw / 2, ny = y, nc = r.nose === 'shuttle' ? '#e8edf4' : c0;
  const nOp = hi < 0 ? 1 : op(nb - 1) * 0.95;
  defs += grad(uid + 'n', nc);
  const fill = `url(#${uid}n)`;
  if (nh > 0) {
    let d = '';
    if (r.nose === 'fairing') { d = `M${nx} ${ny}h${nw}c0 ${-nh * .45} ${-nw * .1} ${-nh * .8} ${-nw / 2} ${-nh}c${-nw * .4} ${nh * .2} ${-nw / 2} ${nh * .55} ${-nw / 2} ${nh}z`; }
    else if (r.nose === 'ogive') { d = `M${nx} ${ny}c0 ${-nh * .55} ${nw * .3} ${-nh * .9} ${nw / 2} ${-nh}c${nw * .2} ${nh * .1} ${nw / 2} ${nh * .45} ${nw / 2} ${nh}z`; }
    else if (r.nose === 'starship') { d = `M${nx} ${ny}c0 ${-nh * .7} ${nw * .22} ${-nh} ${nw / 2} ${-nh}c${nw * .28} 0 ${nw / 2} ${nh * .3} ${nw / 2} ${nh}z`; }
    else if (r.nose === 'capsule') { d = `M${nx} ${ny}l${nw * .18} ${-nh * .45}h${nw * .64}l${nw * .18} ${nh * .45}z`; }
    else if (r.nose === 'les') { d = `M${nx} ${ny}l${nw * .12} ${-nh * .22}h${nw * .76}l${nw * .12} ${nh * .22}z`; }
    else if (r.nose === 'shuttle') { d = `M${nx} ${ny}c0 ${-nh * .4} ${nw * .25} ${-nh * .75} ${nw / 2} ${-nh * .75}c${nw * .25} 0 ${nw / 2} ${nh * .35} ${nw / 2} ${nh * .75}z`; }
    else { d = `M${nx} ${ny}L${cx} ${ny - nh}L${nx + nw} ${ny}z`; }
    g += `<path d="${d.replace(/(\d)-/g, '$1 -')}" fill="${fill}" opacity="${nOp}"/>`;
    if (r.nose === 'les') { // 逃生塔:細桿 + 錐
      const th = nh * .78, tx = cx;
      g += `<path d="M${(cx - nw * .1).toFixed(2)} ${(ny - nh * .22).toFixed(2)}h${(nw * .2).toFixed(2)}l${(-nw * .07).toFixed(2)} ${(-th * .55).toFixed(2)}h${(-nw * .06).toFixed(2)}z" fill="${RKS.shade(c0, -0.1)}" opacity="${nOp}"/><path d="M${(tx - nw * .035).toFixed(2)} ${(ny - nh * .22 - th * .55).toFixed(2)}h${(nw * .07).toFixed(2)}l${(-nw * .035).toFixed(2)} ${(-th * .45).toFixed(2)}z" fill="${c2 || '#c0392b'}" opacity="${nOp}"/>`;
    }
    if (r.nose === 'shuttle') { // 軌道器:白機身 + 三角翼
      const ow = nw * .52, oh = Math.min(nh * 3.6, (r.h - noseH) * s * .55), ox = cx + nw * .5 + 1;
      g += `<g opacity="${nOp}"><path d="M${ox.toFixed(1)} ${(base - 2 - oh * .22).toFixed(1)}h${ow.toFixed(1)}v${(-oh * .78).toFixed(1)}c0 ${(-oh * .1).toFixed(1)} ${(-ow * .3).toFixed(1)} ${(-oh * .2).toFixed(1)} ${(-ow * .5).toFixed(1)} ${(-oh * .2).toFixed(1)}z" fill="#f4f6f9" stroke="#8a93a3" stroke-width=".6"/><path d="M${ox.toFixed(1)} ${(base - 2).toFixed(1)}l${(-ow * 1.0).toFixed(1)} ${(0).toFixed(1)}l${(ow * 0.9).toFixed(1)} ${(-oh * .3).toFixed(1)}z" fill="#d6dbe3"/></g>`;
    }
  }
  const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" width="${W.toFixed(1)}" height="${H.toFixed(1)}" role="img" aria-label="${(r.name || '').replace(/"/g, '')}"><defs>${defs}</defs>${g}</svg>`;
  return { svg: body, w: W, h: H };
}
const K_DARK = '#15181f';
