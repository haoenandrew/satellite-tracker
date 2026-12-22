/* voyage_rockets.js — 航程導覽的火箭清單。每款只列零件、噴口位置與時刻名稱,分離 / 火焰 / 煙 / 聲音 / 數據條都由 lvGen 產生。
 * 零件在 scripts/models/rockets.py(座標共用:y = 0 在噴口、助推器在 ±X,公尺)。時刻 T 是該款火箭的典型值,各任務用 VOY.site[標籤].T 覆寫成實際值。
 * side:綁在旁邊的助推器群 { f 零件, a 角度們, R 中心距離, sep 分離, b [點火, 熄火], fl [半徑, 長, 顏色鍵, 高度] }
 * st:由下往上的各節 { n, f, sep, fl [[x,y,z]...], r, l, c 顏色鍵, b [[起, 迄]...], w 音量, y 分離高度 };shr:整流罩 { f, n 片數, sep, y }
 * spin:自旋的第三節名稱;up:往上飛走的逃生塔。kv:[秒, 高度 km, 速度 km/s] 的典型上升剖面,航程由積分得到。 */
const LV_FC = {   // 火焰:固態 / 煤油 / 液氫(大氣中) / 真空液氫 / 真空四氧化二氮 / 真空固態 / 真空煤油
  S: { ex: 1.9, k: 2.5, a: 0xfff4da, b: 0xff9a3a }, K: { ex: 1.7, k: 2.1, a: 0xfff0d0, b: 0xffa04a }, H: { ex: 1.35, k: 0.95, a: 0xfff3e6, b: 0xd9a27a }, N: { ex: 1.7, k: 1.2, a: 0xfff2dc, b: 0xffb070 },
  h: { ex: 2.4, k: 1.7, vac: true, a: 0xffffff, b: 0x9cc0ff }, n: { ex: 2.4, k: 1.7, vac: true, a: 0xffffff, b: 0xffcf9a }, s: { ex: 2.6, k: 2.2, vac: true, a: 0xffffff, b: 0xffb46a }, k: { ex: 2.6, k: 1.6, vac: true, a: 0xffffff, b: 0xffc8a0 },
};
const lvKey = (kv) => { const K = [[0, 0, 0]]; let x = 0; const end = kv[kv.length - 1][0], n = Math.ceil(end / 2), f = (c, t) => lvMono(kv, c, t); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * end, h = f(1, t), v = Math.max(0, f(2, t)), dh = (f(1, Math.min(end, t + 0.5)) - f(1, Math.max(0, t - 0.5))); x += Math.sqrt(Math.max(0, v * v - dh * dh)) * V_RE / (V_RE + h) * end / n; if ((i + 1) % Math.max(1, Math.round(n / 26)) === 0 || i === n - 1) K.push([(i + 1) / n * end, f(1, (i + 1) / n * end), x]); } return K; };
const lvTv = (k) => (typeof k === 'number' ? k : typeof k === 'function' ? k(LV_T) : LV_T[k]);
const lvGen = (o) => {
  const side = o.side || [], st = o.st, B = [...side.map((s) => ({ b: [s.b], w: s.w ?? 1 })), ...st.filter((s) => s.b).map((s) => ({ b: s.b, w: s.w ?? 0.4 }))], last = st[st.length - 1 - (o.spin ? 1 : 0)], per = () => B.flatMap((q) => q.b.map(([p, e]) => [lvTv(p), lvTv(e), q.w])).filter((q) => q[0] != null && q[1] != null);
  return { inst: true, trail: null, ...o, key: lvKey(o.kv),
    build(G, part, fire, veh) {
      this.sd = side.flatMap((s, k) => s.a.map((a, i) => ({ s, a: a * D2R, n: `b${k}_${i}` }))); for (const q of this.sd) { part(q.n, [[q.s.f, q.a]]); const [r, l, c, y = 0.1] = q.s.fl; fire('fl' + side.indexOf(q.s), r, l, q.s.R * Math.cos(q.a), y, -q.s.R * Math.sin(q.a), LV_FC[c]); veh.add(G['fl' + side.indexOf(q.s)].slice(-1)[0]); }
      for (const s of st) { part(s.n, [].concat(s.f || []).map((f) => [f, 0])); for (const [x, y, z, k = 1] of s.fl || []) G[s.n].add(fire('f_' + s.n, s.r * k, s.l * k, x, y, z, LV_FC[s.c])); }
      const sh = o.shr; for (let i = 0; sh && i < sh.n; i++) part('sh' + i, [[sh.f, i * 2 * Math.PI / sh.n]]); if (o.up) { part('up', [[o.up.f, 0]]); for (const p of o.up.fl) G.up.add(fire('fU', 0.24, 9, ...p, LV_FC.S)); }
      const fold = VOY.lv.site.fold; if (fold) part('sc', [[fold, 0]]); if (o.make) o.make(G, part, fire, veh);
    },
    anim(T, X) {
      const { G, F, off, pl, up, thin, inst } = X, Tv = LV_T;
      for (const q of this.sd) off(G[q.n], lvTv(q.s.sep), 40, (x, d) => { const u = V3(Math.cos(q.a), 0, -Math.sin(q.a)), v = q.s.v || 1; x.position.copy(u).multiplyScalar((3.0 * d + 0.9 * d * d) * v).setY((-2.0 * d - 3.4 * d * d) * (q.s.dy || 1)); const w = Math.min(1.7, 0.055 * d + 0.012 * d * d), p = u.clone().multiplyScalar(q.s.R).setY(14); x.quaternion.setFromAxisAngle(V3(0, 1, 0).cross(u), w); x.position.add(p.clone().sub(p.clone().applyQuaternion(x.quaternion))); });
      for (const s of st) { if (s === last || (o.spin && s === st[st.length - 1])) continue; const t0 = lvTv(s.sep); off(G[s.n], t0, 70, (x, d) => { const v = s.dv || 2.5; x.position.y = -v * d - (d > 9 ? 2.6 * (d - 9) ** 2 : 0); x.rotation.set(0.005 * d * d, 0, 0.0025 * d * d); }); }
      const sh = o.shr; for (let i = 0; sh && i < sh.n; i++) { const m = LV_SDIR(sh.n, i); off(G['sh' + i], lvTv(sh.sep), 26, (x, d) => { const w = Math.min(1.5, 0.22 * d + 0.05 * d * d); x.position.copy(m).multiplyScalar(2.6 * d + 0.4 * d * d).setY(-1.0 * d - 2.6 * d * d); x.quaternion.setFromAxisAngle(V3(0, 1, 0).cross(m), w); const p = V3(0, sh.y || 45, 0); x.position.add(p.clone().sub(p.clone().applyQuaternion(x.quaternion))); }); }
      if (o.up) { off(G.up, lvTv(o.up.sep), 14, (x, d) => { x.position.set(3.5 * d * d, 24 * d + 30 * d * d, 0); x.rotation.z = -0.05 * d * d; }); pl(G.fU, up(lvTv(o.up.sep) - 0.2, lvTv(o.up.sep) + 5, T)); }
      { const g = G[last.n], d = T - Tv.sep; g.visible = d < 400; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); if (d > 0) { const b = Tv.pm ? Math.max(0, T - Tv.pm) : 0; g.position.y = -(last.dv || 0.6) * d - 14 * b * b; if (!Tv.pm) g.rotation.set(0.0004 * d * d, 0, 0); } }
      let a = 0; if (o.spin) { const w = 6.4, sp = (t) => (t < 0 ? 0 : t < 8 ? w * t * t / 16 : w * (t - 4)), t1 = Tv.sep + (Tv.sp0 || 4), t2 = Tv.pmj - 14, dj = T - Tv.pmj, g = G[o.spin]; a = T < t2 ? sp(T - t1) : sp(t2 - t1) + w * (Math.min(T - t2, 10) - Math.min(T - t2, 10) ** 2 / 20); g.visible = dj < 60; g.rotation.set(0, a, 0); g.position.set(0, dj > 0 ? -0.8 * dj : 0, 0); }
      const dep = VOY.lv.site.dep ?? 1e9, folded = !!G.sc; if (G.sc) { G.sc.visible = T < dep; G.sc.rotation.set(0, a, 0); }
      if (inst && T < Tv.pmj + 100) { const st0 = folded ? T >= dep : true; inst.visible = st0; if (st0) { const q = F.Q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), a)).multiply(new THREE.Quaternion().setFromUnitVectors(inst.userData.axis, V3(...(VOY.lv.site.ax || [0, 1, 0])))); inst.position.copy(F.at(0, this.scY, 0)); inst.quaternion.copy(q.slerp(inst.quaternion, folded ? 1 : F_st(Tv.pmj + 8, Tv.pmj + 95, T))); } }
      for (const [i, s] of side.entries()) { const t0 = lvTv(s.b[0]), e = lvTv(s.b[1]); pl(G['fl' + i], up(t0, e, T)); this.fx(G['fl' + i], s.fl[2], thin); }
      for (const s of st) if (s.fl) { pl(G['f_' + s.n], Math.max(0, ...s.b.map(([p, e]) => (lvTv(p) == null ? 0 : up(lvTv(p), lvTv(e), T))))); this.fx(G['f_' + s.n], s.c, thin); }
      if (o.more) o.more.call(this, T, X, a);
    },
    fx(a, c, thin) { const q = LV_FC[c]; if (!q.vac) a.forEach((z) => { z.u.ex.value = F_mix(q.ex, 6.5, thin); z.u.k.value = F_mix(q.k, q.k * 0.62, thin); }); },
    stg: () => o.hud.filter((h) => lvTv(h[0]) != null).map((h) => [lvTv(h[0]), h.slice(1)]), cur: (T, i) => i, burn: () => per(), power: (T) => Math.max(0, ...per().map(([p, e, w]) => lvU(p, e, w, T))),
    ev: () => [...side.map((s) => [lvTv(s.sep), 1.1, 12]), ...st.filter((s) => s.sep).map((s) => [lvTv(s.sep), s === last ? 0.6 : 1, s.y]), ...(o.shr ? [[lvTv(o.shr.sep), 0.8, o.shr.y || 45]] : []), ...(o.up ? [[lvTv(o.up.sep), 0.9, o.up.y]] : []), ...(o.spin ? [[LV_T.pmj, 0.5, o.scY - 1]] : [])].filter((q) => q[0] != null),
  };
};
const LV_SDIR = (n, i) => { const a = Math.PI / n - Math.PI / 2 + i * 2 * Math.PI / n; return V3(Math.cos(a), 0, -Math.sin(a)); };   // 整流罩第 i 片的朝外方向

Object.assign(LV_CFG, {
  titan4b: () => lvGen({
    name: ['泰坦 4B · 半人馬座', 'Titan IVB · Centaur'], rp: 170, scY: 51.2, hs: 5.1, padY: 26, pad: 'f_t4_pad', trail: [1.5, 128, -22, 4.0],
    T: { s1on: 132, srb: 142.5, shr: 211, s1: 321, s2off: 550, s2: 553, mes1: 563, meco1: 694, mes2: 1720, meco2: 2175, sep: 2560, pmj: 2570 }, kv: [[0, 0, 0], [30, 2.6, 0.18], [60, 11.5, 0.5], [90, 27, 1.0], [132, 58, 1.8], [142, 66, 1.86], [211, 111, 2.6], [321, 162, 4.6], [440, 190, 5.7], [555, 200, 6.9], [698, 172, 7.42]],
    side: [{ f: 'f_t4_srb', a: [0, 180], R: 3.22, sep: 'srb', b: [-0.2, (t) => t.srb - 6], fl: [1.35, 38, 'S'] }],
    st: [{ n: 's1', f: 'f_t4_s1', sep: 's1', y: 30.4, r: 0.66, l: 18, c: 'n', fl: [[0, 1.4, 0.76], [0, 1.4, -0.76]], b: [['s1on', (t) => t.s1 - 0.5]], w: 0.7 }, { n: 's2', f: 'f_t4_s2', sep: 's2', y: 39.2, r: 0.88, l: 20, c: 'n', fl: [[0, 28.9, 0]], b: [[(t) => t.s1 + 0.6, 's2off']], w: 0.55 }, { n: 'cen', f: 'f_t4_cen', sep: 'sep', y: 48.2, r: 0.55, l: 16, c: 'h', fl: [[0, 38, 0.62], [0, 38, -0.62]], b: [['mes1', 'meco1'], ['mes2', 'meco2']] }],
    shr: { f: 'f_t4_shr', n: 3, sep: 'shr', y: 48 }, hud: [['srb', '助推器', 'Boosters'], ['s1', '第一節', 'Stage 1'], ['s2', '第二節', 'Stage 2'], ['sep', '半人馬座', 'Centaur']],
  }),
  delta4h: () => lvGen({
    name: ['三角洲 4 號重型', 'Delta IV Heavy'], rp: 185, scY: 58.2, hs: 5.5, padY: 34, pad: 'f_d4_pad', spin: null,
    T: { srb: 237.6, s1off: 335.9, s1: 342.4, mes1: 355.4, shr: 365.4, meco1: 637.1, mes2: 1345.4, meco2: 2198.9, sep: 2229, pm: 2249, inj: 2338, pmj: 2598 }, kv: [[0, 0, 0], [40, 2.2, 0.11], [80, 11, 0.38], [120, 26, 0.85], [180, 55, 1.9], [236, 88, 3.3], [336, 150, 5.6], [360, 160, 5.7], [500, 190, 6.6], [637, 187, 7.45]],
    side: [{ f: 'f_d4_srb', a: [0, 180], R: 5.3, sep: 'srb', b: [-5, (t) => t.srb - 2], fl: [1.25, 34, 'H'], v: 0.8 }],
    st: [{ n: 's1', f: 'f_d4_s1', sep: 's1', y: 47.6, r: 1.25, l: 34, c: 'H', fl: [[0, 0.1, 0]], b: [[-7, 's1off']], w: 0.7 }, { n: 'cen', f: 'f_d4_cen', sep: 'sep', y: 54.8, r: 1.0, l: 22, c: 'h', fl: [[0, 40, 0]], b: [['mes1', 'meco1'], ['mes2', 'meco2']] }, { n: 's3', f: 'f_d4_s48', r: 0.38, l: 14, c: 's', fl: [[0, 54.7, 0]], b: [['pm', 'inj']], w: 0.45 }],
    more(T, { G }) { const d = T - LV_T.sep, j = T - LV_T.pmj, c = G.cen; if (d > 0) { c.visible = d < 400; const b = Math.max(0, T - LV_T.pm); c.position.y = -0.7 * d - 14 * b * b; } G.s3.visible = j < 60; G.s3.position.set(0, j > 0 ? -0.8 * j : 0, 0); G.s3.rotation.set(0, 0, 0); },
    shr: { f: 'f_d4_shr', n: 2, sep: 'shr', y: 62 }, hud: [['srb', '兩側核心', 'Side cores'], ['s1', '中央核心', 'Centre core'], ['sep', '第二節', 'Stage 2'], ['pmj', '第三節', 'Stage 3']],
  }),
  delta2: () => LV_D2('f_d2_srb', 13.0, 0.33), delta2h: () => LV_D2('f_d2_srbh', 14.7, 0.4),
  ariane5: () => lvGen({
    name: ['亞利安 5 號 ECA', 'Ariane 5 ECA'], rp: 215, scY: 39.4, hs: 6, padY: 26, pad: 'f_ar_pad', trail: [1.2, 126, -20, 4.4],
    T: { srb: 142, shr: 206, s1off: 526, s1: 532, mes1: null, meco1: 536, mes2: 536, meco2: 1505, sep: 1627, pmj: 1640 }, kv: [[0, 0, 0], [24, 2.6, 0.2], [54, 13, 0.55], [94, 36, 1.3], [135, 69, 2.0], [199, 112, 2.3], [330, 172, 3.6], [440, 200, 5.2], [536, 212, 6.95]],
    side: [{ f: 'f_ar_srb', a: [0, 180], R: 4.3, sep: 'srb', b: [0, (t) => t.srb - 5], fl: [1.45, 42, 'S'] }],
    st: [{ n: 's1', f: 'f_ar_s1', sep: 's1', y: 30.6, r: 1.0, l: 26, c: 'H', fl: [[0, 0.3, 0]], b: [[-7, 's1off']], w: 0.6 }, { n: 'cen', f: 'f_ar_cen', sep: 'sep', y: 36.6, r: 0.5, l: 16, c: 'h', fl: [[0, 29.5, 0]], b: [['mes2', 'meco2']] }],
    shr: { f: 'f_ar_shr52', n: 2, sep: 'shr', y: 43 }, hud: [['srb', '助推器', 'Boosters'], ['s1', '主級', 'Main stage'], ['sep', '上面級', 'Upper stage']],
  }),
  ariane5g: () => lvGen({
    name: ['亞利安 5 號 G+', 'Ariane 5 G+'], rp: 220, scY: 37.2, hs: 6, padY: 24, pad: 'f_ar_pad', trail: [1.2, 126, -20, 4.4],
    T: { srb: 141, shr: 189, s1off: 592, s1: 598, mes1: null, meco1: 600, mes2: 7000, meco2: 8016, sep: 8135, pmj: 8150 }, kv: [[0, 0, 0], [24, 2.6, 0.2], [54, 13, 0.55], [94, 36, 1.3], [134, 67, 2.05], [182, 100, 2.3], [330, 165, 3.8], [470, 200, 6.0], [600, 215, 7.6]],
    side: [{ f: 'f_ar_srb', a: [0, 180], R: 4.3, sep: 'srb', b: [0, (t) => t.srb - 5], fl: [1.45, 42, 'S'] }],
    st: [{ n: 's1', f: 'f_ar_s1', sep: 's1', y: 30.6, r: 1.0, l: 26, c: 'H', fl: [[0, 0.3, 0]], b: [[-7, 's1off']], w: 0.6 }, { n: 'cen', f: 'f_ar_eps', sep: 'sep', y: 34.6, r: 0.6, l: 14, c: 'n', fl: [[0, 30.4, 0]], b: [['mes2', 'meco2']], w: 0.3 }],
    shr: { f: 'f_ar_shr47', n: 2, sep: 'shr', y: 40 }, hud: [['srb', '助推器', 'Boosters'], ['s1', '主級', 'Main stage'], ['sep', '上面級', 'Upper stage']],
  }),
  falcon9: () => lvGen({
    name: ['獵鷹 9 號', 'Falcon 9'], rp: 190, scY: 60.2, hs: 3.4, padY: 34, smk: 0.8, pad: 'f_f9_pad',
    T: { s1off: 153, s1: 157, mes1: 164, shr: 180, meco1: 494, mes2: 1730, meco2: 1785, sep: 3330, pmj: 3340 }, kv: [[0, 0, 0], [30, 1.9, 0.13], [60, 8, 0.33], [90, 21, 0.72], [120, 41, 1.3], [153, 68, 2.25], [180, 92, 2.35], [280, 160, 3.4], [400, 192, 5.4], [494, 190, 7.5]],
    st: [{ n: 's1', f: 'f_f9_s1', sep: 's1', y: 47.6, r: 1.5, l: 38, c: 'K', fl: [[0, 0.1, 0]], b: [[-2.5, 's1off']], w: 0.8 }, { n: 'cen', f: 'f_f9_cen', sep: 'sep', y: 58, r: 1.4, l: 26, c: 'k', fl: [[0, 43.2, 0]], b: [['mes1', 'meco1'], ['mes2', 'meco2']], w: 0.45 }],
    shr: { f: 'f_f9_shr', n: 2, sep: 'shr', y: 63 }, hud: [['s1', '第一節', 'Stage 1'], ['sep', '第二節', 'Stage 2']], make: f9Make, more: f9More,
  }),
  h2a: () => lvGen({
    name: ['H-IIA 202 型', 'H-IIA 202'], rp: 250, scY: 44.2, hs: 5.7, padY: 26, pad: 'f_h2_pad', trail: [1.5, 88, -18, 3.4],
    T: { srboff: 90, srb: 108, shr: 250, s1off: 396, s1: 404, mes1: 410, meco1: 678, mes2: 5962, meco2: 6203, sep: 6436, pmj: 6446 }, kv: [[0, 0, 0], [30, 3.2, 0.22], [60, 13, 0.6], [99, 40, 1.45], [108, 47, 1.5], [180, 95, 2.0], [250, 135, 2.75], [396, 205, 5.4], [500, 236, 6.0], [678, 250, 7.4]],
    side: [{ f: 'f_h2_srb', a: [0, 180], R: 3.35, sep: 'srb', b: [0, 'srboff'], fl: [0.95, 32, 'S'] }],
    st: [{ n: 's1', f: 'f_h2_s1', sep: 's1', y: 37, r: 0.95, l: 26, c: 'H', fl: [[0, 0, 0]], b: [[-4, 's1off']], w: 0.6 }, { n: 'cen', f: 'f_h2_cen', sep: 'sep', y: 42.6, r: 0.8, l: 18, c: 'h', fl: [[0, 31.7, 0]], b: [['mes1', 'meco1'], ['mes2', 'meco2']] }],
    shr: { f: 'f_h2_shr', n: 2, sep: 'shr', y: 47 }, hud: [['srb', '助推器', 'Boosters'], ['s1', '第一節', 'Stage 1'], ['sep', '第二節', 'Stage 2']],
  }),
  cz5: () => lvGen({
    name: ['長征 5 號', 'Long March 5'], rp: 185, scY: 47.6, hs: 6, padY: 28, pad: 'f_c5_pad',
    T: { srb: 174, shr: 285, s1off: 480, s1: 490, mes1: 495, meco1: 730, mes2: 1530, meco2: 1990, sep: 2167, pmj: 2180 }, kv: [[0, 0, 0], [40, 2.6, 0.14], [80, 13, 0.46], [120, 32, 1.05], [174, 68, 2.35], [285, 130, 3.6], [480, 182, 6.0], [600, 188, 6.8], [730, 185, 7.45]],
    side: [{ f: 'f_c5_srb', a: [45, 135, 225, 315], R: 4.25, sep: 'srb', b: [-3, (t) => t.srb - 1], fl: [1.25, 34, 'K'], w: 0.88 }],
    st: [{ n: 's1', f: 'f_c5_s1', sep: 's1', y: 37, r: 0.8, l: 24, c: 'H', fl: [[0, 0.3, 1], [0, 0.3, -1]], b: [[-6, 's1off']], w: 0.55 }, { n: 'cen', f: 'f_c5_cen', sep: 'sep', y: 45.6, r: 0.6, l: 16, c: 'h', fl: [[0, 33.4, 0.8], [0, 33.4, -0.8]], b: [['mes1', 'meco1'], ['mes2', 'meco2']] }],
    shr: { f: 'f_c5_shr', n: 2, sep: 'shr', y: 50 }, hud: [['srb', '助推器 ×4', '4 boosters'], ['s1', '第一節', 'Stage 1'], ['sep', '第二節', 'Stage 2']],
  }),
  /* 擎天神 5 號:只差助推器數量與整流罩 */
  atlas551n: () => LV_A5([-34, 0, 33, 163.5, 198.5], true, ['擎天神 5 號 551 型', 'Atlas V 551']), atlas541: () => LV_A5([-17, 17, 163, 197], true, ['擎天神 5 號 541 型', 'Atlas V 541']), atlas411: () => LV_A5([0], false, ['擎天神 5 號 411 型', 'Atlas V 411']), atlas401: () => LV_A5([], false, ['擎天神 5 號 401 型', 'Atlas V 401'], 'f_a5_pad3e', 7.6),
});
/* 三角洲 2 號 7925:九支助推器,六支在地面點火、三支在空中點火 */
function LV_D2(f, L1, r) {
  return lvGen({
    name: ['三角洲 2 號', 'Delta II'], rp: 185, scY: 33.2, hs: 3.5, padY: 19, smk: 0.5, pad: 'f_d2_pad', trail: [1.5, 60, -14, 2.4], spin: 's3',
    T: { goff: 63, aon: 65.5, srb: 66, srb1: 67, aoff: 129, srb2: 131.5, s1off: 263, s1: 271, mes1: 277, shr: 281, meco1: 576, mes2: 1200, meco2: 1330, sep: 1383, sp0: -3, pm: 1420, inj: 1507, pmj: 1800 }, kv: [[0, 0, 0], [20, 1.6, 0.16], [40, 7.2, 0.45], [66, 21, 1.0], [100, 42, 1.75], [131, 63, 2.75], [200, 97, 4.0], [263, 117, 5.95], [300, 130, 6.0], [450, 178, 6.7], [576, 187, 7.45]],
    side: [{ f, a: [0, 120, 240], R: 1.75, sep: 'srb', b: [0, 'goff'], fl: [r, 17, 'S'] }, { f, a: [40, 160, 280], R: 1.75, sep: 'srb1', b: [0, 'goff'], fl: [r, 17, 'S'] }, { f, a: [80, 200, 320], R: 1.75, sep: 'srb2', b: ['aon', 'aoff'], fl: [r, 19, 'S'], w: 0.75 }],
    st: [{ n: 's1', f: 'f_d2_s1', sep: 's1', y: 28.6, r: 0.72, l: 20, c: 'K', fl: [[0, 0.1, 0]], b: [[-2, 's1off']], w: 0.62 }, { n: 'cen', f: 'f_d2_s2', sep: 'sep', y: 30, r: 0.7, l: 15, c: 'n', fl: [[0, 24.4, 0]], b: [['mes1', 'meco1'], ['mes2', 'meco2']], w: 0.35 }, { n: 's3', f: 'f_d2_s3', r: 0.36, l: 13, c: 's', fl: [[0, 29.7, 0]], b: [['pm', 'inj']], w: 0.45 }],
    shr: { f: 'f_d2_shr', n: 2, sep: 'shr', y: 34 }, hud: [['srb2', '助推器 ×9', '9 boosters'], ['s1', '第一節', 'Stage 1'], ['sep', '第二節', 'Stage 2'], ['pmj', '第三節', 'Stage 3']],
  });
}
function LV_A5(ang, big, name, pad = 'f_a5_pad', hs = 9.5) {
  return lvGen({
    name, rp: 185, scY: big ? 51.2 : 50.2, hs, padY: 27, smk: ang.length ? 1 : 0.7, pad, trail: ang.length ? [1.5, 98, -20, 4.2] : null,
    T: { srboff: 92, srb1: 112, srb: 114, shr: big ? 205 : 265, s1off: ang.length > 1 ? 262 : 243, s1: ang.length > 1 ? 268 : 249, mes1: ang.length > 1 ? 278 : 259, meco1: 700, mes2: 1900, meco2: 2380, sep: 2660, pmj: 2670 }, kv: ang.length > 1 ? [[0, 0, 0], [20, 1.2, 0.13], [40, 6, 0.36], [60, 14.5, 0.6], [80, 27, 1.05], [112, 50, 1.65], [150, 82, 2.4], [205, 122, 3.6], [262, 155, 5.3], [300, 168, 5.45], [450, 187, 6.3], [700, 185, 7.45]] : [[0, 0, 0], [30, 2.2, 0.13], [60, 9.6, 0.38], [90, 23, 0.8], [130, 48, 1.6], [180, 84, 2.9], [243, 128, 4.9], [280, 146, 5.0], [450, 187, 6.0], [700, 185, 7.45]],
    side: ang.length ? [{ f: 'f_a5_srb', a: ang.filter((a) => a > 90), R: 2.82, sep: 'srb1', b: [0, 'srboff'], fl: [0.62, 27, 'S'] }, { f: 'f_a5_srb', a: ang.filter((a) => a <= 90), R: 2.82, sep: 'srb', b: [0, 'srboff'], fl: [0.62, 27, 'S'] }].filter((s) => s.a.length) : [],
    st: [{ n: 's1', f: 'f_a5_s1', sep: 's1', y: 37.6, r: 0.7, l: 24, c: 'K', fl: [[0, 0.25, 0.78], [0, 0.25, -0.78]], b: [[-2.7, 's1off']], w: 0.72 }, { n: 'cen', f: big ? 'f_a5_cen' : 'f_a5_cen4', sep: 'sep', y: big ? 49.3 : 47.9, r: 0.66, l: 17, c: 'h', fl: [[0, 35.4, 0]], b: [['mes1', 'meco1'], ['mes2', 'meco2']] }],
    shr: { f: big ? 'f_a5_shr' : 'f_a5_shr4', n: 2, sep: 'shr', y: big ? 48 : 51 }, hud: [...(ang.length ? [['srb', ang.length > 1 ? `助推器 ×${ang.length}` : '助推器', ang.length > 1 ? `${ang.length} boosters` : 'Booster']] : []), ['s1', '第一節', 'Stage 1'], ['sep', '半人馬座', 'Centaur']],
  });
}

/* 獵鷹 9 號第一節回收:時刻依 SpaceX 時序(再入點火 400–430 秒、著陸點火 506 秒、落地 532 秒);高度與航程為推算 */
const F9_B = [[157, 71, 95], [260, 128, 330], [330, 112, 480], [400, 62, 588], [430, 38, 622], [470, 14, 643], [506, 3.3, 648.6], [520, 0.75, 649.6], [532, 0.0165, 650], [900, 0.0165, 650]];
function f9At(T) { const L0 = VOY.lv, ms = Math.round(L0.t0 + T * 1000), q = lvSpin(ms), f = (t) => L0.gt(lvMono(F9_B, 2, t)).multiplyScalar(V_RE + lvMono(F9_B, 1, t)), p = f(T), E = vBody('Earth', ms), up = p.clone().normalize().applyQuaternion(q), v = f(T + 1).sub(f(T - 1)).applyQuaternion(q).normalize(), k = F_st(505, 520, T), Y = v.negate().lerp(up, T > 531 ? 1 : k).normalize(); return { O: E.addScaledVector(p.applyQuaternion(q), VKM), up, Y }; }
function f9Make(G) { const b = new THREE.Group(), leg = fProp('f_f9_legs', 0.55, false); b.add(fProp('f_f9_s1', 0.55, false), leg); b.leg = leg; b.fl = fPlume(1.1, 30, LV_FC.K); b.fl.position.y = 0.1; b.gl = fGlow(0xffa04a, 14, 0.8); b.gl.position.y = -3; b.add(b.fl, b.gl); b.traverse((x) => { if (x.isMesh) x.frustumCulled = false; }); const sh = fProp('f_f9_ship', 0.5, false); for (const x of [b, sh]) { SOL.scene.add(x); G.all.push(x); } G.bst = b; G.ship = sh; b.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) if (m.isMeshStandardMaterial) G.f9m = (G.f9m || []).concat([m]); }); }
function f9More(T, { G }) { const on = T > 240 && T < 900, b = G.bst; b.visible = on; if (!on) return; const p = f9At(T), wt = performance.now() / 1000, fire = Math.max(lvU(400, 430, 1, T), lvU(506, 532.2, 1, T)); b.position.copy(p.O); b.quaternion.setFromUnitVectors(V3(0, 1, 0), p.Y); b.scale.setScalar(VLM); b.leg.visible = T > 522; b.fl.at(wt, fire * (T > 500 ? Math.min(1, (lvMono(F9_B, 1, T) * 1000 - 12) / 26 + 0.12) : 1)); b.gl.visible = fire > 0.02; b.gl.material.opacity = 0.8 * fire; const L0 = VOY.lv, ms = Math.round(L0.t0 + T * 1000), g = L0.gt(650), q = lvSpin(ms), up = g.clone().normalize().applyQuaternion(q); G.ship.visible = T > 480; G.ship.position.copy(vBody('Earth', ms)).addScaledVector(up, (V_RE * 1000 + 13.5) * VLM); G.ship.quaternion.setFromUnitVectors(V3(0, 1, 0), up); G.ship.scale.setScalar(VLM); if (T > 380) { const l = G.lt[1]; l.intensity = Math.max(0.25, fire * 1.3); l.position.copy(p.O).addScaledVector(p.up, 30 * VLM); G.lt[0].intensity = 0.35; G.lt[0].position.copy(p.O).addScaledVector(p.up, 80 * VLM); } }
