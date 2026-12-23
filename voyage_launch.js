/* voyage_launch.js — 航程導覽的發射段:在太陽系模式的同一顆地球上,從真實的發射台、真實的日期與日照開始。
 * 軌跡:由 JPL 最早的星曆反推入射雙曲線與停泊軌道,再接回發射台(高度、航程用典型值內插,畫面標「推算」);
 *      之後與 JPL 星曆連成同一條路。時序:NASA Press Kit 77-136〈Typical Voyager Launch Sequence〉(依 1977-08-20 發射編寫)。
 * 近處一切以「公尺 × VLM」畫在 SOL.scene 裡;所有位置都和同一毫秒的地球位置相加,才不會抖。
 * 影像:Esri World Imagery(近年拍攝),以發射台為中心分 7 層貼在地表,越外圈越粗,邊緣淡入地球原本的貼圖。 */
const VLM = SOL_UNIT / (AU_KM * 1000), VKM = VLM * 1000, V_RE = 6371.0;
let LV_T = {}, LV_C = null;   // 目前這支的時序(秒)與火箭設定
const lvMono = (K, c, x) => { let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; const s = (j) => (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]), m = (j) => (j <= 0 ? s(0) * (j < 0 ? 1 : 0) : j >= K.length - 1 ? s(K.length - 2) : s(j - 1) * s(j) <= 0 ? 0 : 2 * s(j - 1) * s(j) / (s(j - 1) + s(j))), h = K[i + 1][0] - K[i][0], u = F_cl((x - K[i][0]) / h), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i][c] + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * K[i + 1][c] + (u3 - u2) * h * m(i + 1); };

/* ---------- 火箭設定 ---------- */
/* T:典型時序(秒);key:[秒, 高度 km, 航程 km] 的典型上升剖面;rp:停泊軌道高度;scY:太空船中心在箭身座標的高度;hs:噴口離地高度;padY:發射台鏡頭看向的高度。
 * 各任務用 VOY.site[標籤] = { veh, launch, lat, lon, T:{覆寫}, auto:true(上面級時刻依 JPL 反推的近地點平移), post(近地點後幾秒入射完成) }。
 * 新火箭:在 LV_CFG 加一筆 build(組裝與噴口)、anim(每格的分離與火焰)、stg/burn/power/ev(數據條、燃燒區間、音量、分離時刻與位置)。 */
const LV_SHR = (G, off, t) => { for (const [g, s] of [[G.shL, 1], [G.shR, -1]]) off(g, t, 26, (x, d) => { const w = Math.min(1.5, 0.22 * d + 0.05 * d * d); x.position.set(s * (2.6 * d + 0.4 * d * d), -1.0 * d - 2.6 * d * d, 0); x.rotation.z = -s * w; }); };
const lvU = (a, b, w, T) => w * F_st(a, a + 0.9, T) * (1 - F_st(b - 0.6, b + 0.3, T));
const LV_CFG = {
  titan3e: {
    name: ['泰坦 3E · 半人馬座', 'Titan IIIE · Centaur'], rp: 167, scY: 43.1, hs: 1.5, padY: 16, trail: [1.5, 112, -22, 3.6], pad: 'tower',
    T: { s1on: 111, srb: 122, s1: 261, shr: 271, s2off: 471, s2: 477, mes1: 488, meco1: 590, mes2: 3072, meco2: 3415, sep: 3600, pm: 3615, inj: 3660, rtg: 3722, pmj: 4337 },
    key: [[0, 0, 0], [10, 0.25, 0], [20, 1.1, 0.05], [40, 5.2, 1], [60, 12.5, 5], [80, 22.5, 14], [100, 34, 28], [122, 48, 51], [160, 70, 125], [200, 90, 230], [261, 113, 415], [340, 137, 740], [400, 150, 1040], [471, 161, 1440], [488, 163, 1545], [540, 166, 1880], [590, 167, 2215]],
    build(G, part, fire, veh) {
      part('srbL', [['f_t3_srb', 0]]); part('srbR', [['f_t3_srb', Math.PI]]); part('s1', [['f_t3_s1', 0]]); part('s2', [['f_t3_s2', 0]]); part('shL', [['f_t3_shr', 0]]); part('shR', [['f_t3_shr', Math.PI]]); part('cen', [['f_t3_cen', 0]]); part('pm', [['f_t3_pm', 0]]);
      for (const x of [3.3, -3.3]) veh.add(fire('fB', 1.3, 34, x, 0.2, 0, { ex: 1.9, k: 2.6, a: 0xfff4da, b: 0xff9a3a })); for (const z of [0.74, -0.74]) G.s1.add(fire('f1', 0.62, 17, 0, 1.3, z, { ex: 2.2, k: 2.2, vac: true, a: 0xffffff, b: 0xffc080 })); G.s2.add(fire('f2', 0.85, 20, 0, 19.1, 0, { ex: 2.6, k: 1.7, vac: true, a: 0xffffff, b: 0xffcf9a })); for (const z of [0.62, -0.62]) G.cen.add(fire('fC', 0.5, 15, 0, 30.6, z, { ex: 2.4, k: 1.6, vac: true, a: 0xffffff, b: 0x9cc0ff })); G.pm.add(fire('fP', 0.36, 13, 0, 41.1, 0, { ex: 2.6, k: 2.2, vac: true, a: 0xffffff, b: 0xffb46a }));
    },
    anim(T, { G, F, E, off, pl, up, thin }) {
      for (const [g, s] of [[G.srbL, 1], [G.srbR, -1]]) off(g, LV_T.srb, 40, (x, d) => { x.position.set(s * (3.2 * d + 0.9 * d * d), -2.2 * d - 3.6 * d * d, 0.4 * d); x.rotation.set(0.02 * d * d, 0, -s * (0.055 * d + 0.012 * d * d)); });
      off(G.s1, LV_T.s1, 60, (x, d) => { x.position.y = -3.2 * d - 2.1 * d * d; x.rotation.set(0.012 * d * d, 0, 0.004 * d * d); }); off(G.s2, LV_T.s2, 60, (x, d) => { x.position.y = -2.6 * d - (d > 11 ? 3.4 * (d - 11) ** 2 : 0); x.rotation.set(0.004 * d * d, 0, 0.002 * d * d); }); LV_SHR(G, off, LV_T.shr);
      G.cen.visible = T < LV_T.sep + 400; G.cen.position.set(0, 0, 0); G.cen.rotation.set(0, 0, 0); if (T > LV_T.sep) { const d = T - LV_T.sep, b = Math.max(0, T - LV_T.pm); G.cen.position.y = -0.7 * d - 16 * b * b; }
      G.pm.visible = T < LV_T.pmj; G.pm.position.set(0, 0, 0); G.pm.rotation.set(0, 0, 0); if (T > LV_T.inj + 12) { const ea = E.clone().sub(F.at(0, 43.1, 0)).normalize().applyQuaternion(F.Q.clone().invert()), q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), ea), F_st(LV_T.inj + 12, LV_T.inj + 120, T)); G.pm.quaternion.copy(q); G.pm.position.set(0, 43.1, 0).sub(V3(0, 43.1, 0).applyQuaternion(q)); }   // 入射後轉身,天線對準地球
      pl(G.fB, T < LV_T.srb ? up(-0.3, 111, T) : 0); G.fB.forEach((q) => { q.u.ex.value = F_mix(1.9, 6, thin); q.u.k.value = F_mix(2.6, 1.7, thin); }); pl(G.f1, up(LV_T.s1on, LV_T.s1, T)); pl(G.f2, up(LV_T.s1 + 0.6, LV_T.s2off, T)); pl(G.fC, Math.max(up(LV_T.mes1, LV_T.meco1, T), up(LV_T.mes2, LV_T.meco2, T))); pl(G.fP, up(LV_T.pm, LV_T.inj, T));
    },
    stg: () => [[LV_T.srb, ['助推器', 'Boosters']], [LV_T.s1, ['第一節', 'Stage 1']], [LV_T.s2, ['第二節', 'Stage 2']], [LV_T.sep, ['半人馬座', 'Centaur']], [LV_T.pmj, ['推進艙', 'Kick motor']]],
    cur: (T, i) => (T >= LV_T.s1on && T < LV_T.srb ? 1 : i),
    burn: () => [[-0.2, 109], [LV_T.s1on, LV_T.s1 - 1], [LV_T.s1, LV_T.s2off], [LV_T.mes1, LV_T.meco1], [LV_T.mes2, LV_T.meco2], [LV_T.pm, LV_T.inj]],
    power: (T) => Math.max(lvU(-0.3, 111, 1, T), lvU(LV_T.s1on, LV_T.s1, 0.7, T), lvU(LV_T.s1 + 0.6, LV_T.s2off, 0.55, T), lvU(LV_T.mes1, LV_T.meco1, 0.38, T), lvU(LV_T.mes2, LV_T.meco2, 0.38, T), lvU(LV_T.pm, LV_T.inj, 0.42, T)),
    ev: () => [[LV_T.srb, 1.1, 12], [LV_T.s1, 1, 20.4], [LV_T.shr, 0.7, 38], [LV_T.s2, 0.8, 30.5], [LV_T.sep, 0.6, 41], [LV_T.pmj, 0.5, 41]],
  },
  /* 擎天神 5 號 551 型 + STAR 48B 第三節。時序:NASA《New Horizons Launch Press Kit》(2005-12)第 27–28 頁 */
  atlas551: {
    name: ['擎天神 5 號 551 型', 'Atlas V 551'], rp: 185, scY: 51.98, hs: 9.5, padY: 27, trail: [1.5, 98, -20, 4.2], pad: 'f_a5_pad', inst: true,
    T: { srb1: 105, srb: 107, shr: 203, s1off: 267, s1: 273, mes1: 283, meco1: 608, mes2: 1920, meco2: 2505, sep: 2520, pm: 2557, inj: 2645, pmj: 2852 },
    key: [[0, 0, 0], [10, 0.25, 0], [20, 1.2, 0.04], [40, 6, 0.9], [60, 14.5, 4.6], [80, 27, 14], [107, 48, 40], [150, 82, 125], [203, 119, 290], [267, 153, 590], [283, 159, 680], [400, 181, 1420], [500, 185, 2090], [608, 185, 2840]],
    ang: [[-45, 'srb'], [0, 'srb'], [45, 'srb'], [157, 'srb1'], [203, 'srb1']],
    build(G, part, fire, veh) {
      G.srb = this.ang.map(([a], i) => part('b' + i, [['f_a5_srb', a * D2R]])); part('s1', [['f_a5_s1', 0]]); part('shL', [['f_a5_shr', 0]]); part('shR', [['f_a5_shr', Math.PI]]); part('cen', [['f_a5_cen', 0]]); part('s3', [['f_a5_s48', 0]]);
      this.ang.forEach(([a]) => veh.add(fire('fB', 0.62, 27, 2.82 * Math.cos(a * D2R), 0.1, -2.82 * Math.sin(a * D2R), { ex: 1.9, k: 2.4, a: 0xfff4da, b: 0xff9a3a }))); for (const z of [0.78, -0.78]) G.s1.add(fire('f1', 0.7, 24, 0, 0.25, z, { ex: 1.7, k: 2.0, a: 0xfff0d0, b: 0xffa04a })); G.cen.add(fire('fC', 0.66, 17, 0, 35.5, 0, { ex: 2.4, k: 1.7, vac: true, a: 0xffffff, b: 0x9cc0ff })); G.s3.add(fire('fP', 0.36, 14, 0, 49.25, 0, { ex: 2.6, k: 2.2, vac: true, a: 0xffffff, b: 0xffb46a }));
    },
    anim(T, { G, F, off, pl, up, thin, inst }) {
      this.ang.forEach(([a, t], i) => off(G.srb[i], LV_T[t], 40, (x, d) => { const o = V3(Math.cos(a * D2R), 0, -Math.sin(a * D2R)); x.position.copy(o).multiplyScalar(3.0 * d + 0.9 * d * d).setY(-2.0 * d - 3.4 * d * d); x.quaternion.setFromAxisAngle(V3(0, 1, 0).cross(o), 0.055 * d + 0.012 * d * d); }));
      off(G.s1, LV_T.s1, 60, (x, d) => { x.position.y = -2.4 * d - (d > 10 ? 2.6 * (d - 10) ** 2 : 0); x.rotation.set(0.006 * d * d, 0, 0.003 * d * d); }); LV_SHR(G, off, LV_T.shr);
      G.cen.visible = T < LV_T.sep + 400; G.cen.position.set(0, 0, 0); if (T > LV_T.sep) { const d = T - LV_T.sep, b = Math.max(0, T - LV_T.pm); G.cen.position.y = -0.55 * d - 14 * b * b; }
      /* 第三節自旋穩定(每分鐘約 60 轉);燒完後停轉,太空船再脫離 */
      const w = 6.4, sp = (t) => (t < 0 ? 0 : t < 8 ? w * t * t / 16 : w * (t - 4)), t1 = LV_T.sep + 4, t2 = LV_T.pmj - 14, a = T < t2 ? sp(T - t1) : sp(t2 - t1) + w * (Math.min(T - t2, 10) - Math.min(T - t2, 10) ** 2 / 20), dj = T - LV_T.pmj; G.s3.visible = dj < 60; G.s3.rotation.set(0, a, 0); G.s3.position.set(0, dj > 0 ? -0.8 * dj : 0, 0);
      if (inst && T < LV_T.pmj + 100) { const q = F.Q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), a)).multiply(new THREE.Quaternion().setFromUnitVectors(inst.userData.axis, V3(0, 1, 0))); inst.visible = true; inst.position.copy(F.at(0, this.scY, 0)); inst.quaternion.copy(q.slerp(inst.quaternion, F_st(LV_T.pmj + 8, LV_T.pmj + 95, T))); }   // 太空船就是網站原本的模型:一路裝在頂端,脫離後慢慢轉向地球
      pl(G.fB, up(0, 92, T)); G.fB.forEach((q) => { q.u.ex.value = F_mix(1.9, 6, thin); q.u.k.value = F_mix(2.4, 1.6, thin); }); pl(G.f1, up(-2.7, LV_T.s1off, T)); G.f1.forEach((q) => { q.u.ex.value = F_mix(1.7, 7, thin); q.u.k.value = F_mix(2.0, 1.1, thin); }); pl(G.fC, Math.max(up(LV_T.mes1, LV_T.meco1, T), up(LV_T.mes2, LV_T.meco2, T))); pl(G.fP, up(LV_T.pm, LV_T.inj, T));
    },
    stg: () => [[LV_T.srb, ['助推器 ×5', '5 boosters']], [LV_T.s1, ['第一節', 'Stage 1']], [LV_T.sep, ['半人馬座', 'Centaur']], [LV_T.pmj, ['第三節', 'Stage 3']]], cur: (T, i) => i,
    burn: () => [[-0.2, 92], [-2.5, LV_T.s1off], [LV_T.mes1, LV_T.meco1], [LV_T.mes2, LV_T.meco2], [LV_T.pm, LV_T.inj]],
    power: (T) => Math.max(lvU(0, 94, 1, T), lvU(-2.7, LV_T.s1off, 0.72, T), lvU(LV_T.mes1, LV_T.meco1, 0.36, T), lvU(LV_T.mes2, LV_T.meco2, 0.36, T), lvU(LV_T.pm, LV_T.inj, 0.46, T)),
    ev: () => [[LV_T.srb1, 0.9, 10], [LV_T.srb, 1.1, 10], [LV_T.shr, 0.8, 48], [LV_T.s1, 1, 37.5], [LV_T.sep, 0.7, 49.4], [LV_T.pmj, 0.5, 51.5]],
  },
};

/* ---------- 幾何:地球自轉、軌道 ---------- */
const lvSpin = (ms) => { const b = SOL.bodies[2]; return new THREE.Quaternion().setFromEuler(new THREE.Euler(-b.def[7] * Math.PI / 180, 0, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Astronomy.SiderealTime(new Date(ms)) * 15 * Math.PI / 180)); };
const lvLL = (lat, lon) => { const a = lat * D2R, o = lon * D2R; return V3(Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)); };
/* 由位置、速度(km、km/s)求軌道;at(毫秒) → [半徑, 從近地點起的角度]。e < 1 也適用(韋伯、阿波羅、阿提米絲) */
function lvKep(r, v, ms, mu) {
  const H = r.clone().cross(v), a = -mu / (v.lengthSq() - 2 * mu / r.length()), ev = v.clone().cross(H).multiplyScalar(1 / mu).sub(r.clone().normalize()), e = ev.length(), rv = r.dot(v), hy = e > 1, n = Math.sqrt(mu / Math.abs(a) ** 3), N = H.normalize(), P = ev.normalize(), W = N.clone().cross(P);
  const E0 = hy ? Math.asinh(rv / (e * Math.sqrt(-mu * a) || 1)) * 1 : Math.atan2(rv / Math.sqrt(mu * a), 1 - r.length() / a), M0 = hy ? e * Math.sinh(E0) - E0 : E0 - e * Math.sin(E0), tp = ms - M0 / n * 1000;
  return { e, a, n, tp, N, P, W, at: (t) => { const M = n * (t - tp) / 1000; let E; if (hy) { E = Math.asinh(M / e); for (let k = 0; k < 30; k++) E -= (e * Math.sinh(E) - E - M) / (e * Math.cosh(E) - 1); return [-a * (e * Math.cosh(E) - 1), 2 * Math.atan(Math.sqrt((e + 1) / (e - 1)) * Math.tanh(E / 2))]; } E = M + e * Math.sin(M); for (let k = 0; k < 40; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return [a * (1 - e * Math.cos(E)), 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2))]; }, pos(t) { const [q, th] = this.at(t); return P.clone().multiplyScalar(q * Math.cos(th)).addScaledVector(W, q * Math.sin(th)); } };
}
function lvBuild(o, rel) {
  const C0 = LV_CFG[o.veh || 'titan3e'], C = (LV_C = typeof C0 === 'function' ? C0() : C0); LV_T = { ...C.T, ...(o.T || {}) }; { const K = C.key, e = K[K.length - 1]; if (Math.abs(e[0] - LV_T.meco1) > 0.01 || Math.abs(e[1] - (o.rp || C.rp)) > 0.01) { const k = LV_T.meco1 / e[0], h = (o.rp || C.rp) / e[1]; C.key = K.map(([t, a, x]) => [t * k, a * (1 + (h - 1) * F_sm(t / e[0])), x * k]); } }
  const key = C.key, kN = key[key.length - 1];
  if (!LV_T.inj) LV_T.inj = LV_T.meco2; if (!LV_T.pmj) LV_T.pmj = LV_T.sep;
  const L0 = (VOY.lv = { C, site: o, t0: Date.parse(o.launch), pad: lvLL(o.lat, o.lon), lat: o.lat, lon: o.lon }), mu = 398600.44, s = rel.b, j1 = (L0.t0 + (LV_T.pmj + (o.pad2 ?? 130)) * 1000) / 864e5 + 2440587.5, i = s.K ? 0 : Math.max(2, Math.ceil((vMs(j1) - vMs(s.j0)) / (s.dt * 864e5))), g = (k) => { const q = voyRel(s, s.j0 + k * s.dt, [0, 0, 0]); return V3(q[0], q[1], q[2]).multiplyScalar(AU_KM); }, h = s.dt * 86400, tj = s.K ? Math.max(j1, s.j0 + 5e-5) : s.j0 + i * s.dt, gt = (j) => { const q = voyRel(s, j, [0, 0, 0]); return V3(q[0], q[1], q[2]).multiplyScalar(AU_KM); };
  const r = s.K ? gt(tj) : g(i), v = s.K ? gt(tj + 2 / 86400).sub(gt(tj - 2 / 86400)).multiplyScalar(1 / 4) : g(i - 2).sub(g(i + 2)).add(g(i + 1).sub(g(i - 1)).multiplyScalar(8)).multiplyScalar(1 / (12 * h));
  /* 入射軌道(雙曲線或很扁的橢圓):由這一點的位置與速度反推 */
  const O = lvKep(r, v, vMs(tj), mu), { e, a, tp, P, W, N } = O, polar = (r0, t) => P.clone().multiplyScalar(r0 * Math.cos(t)).addScaledVector(W, r0 * Math.sin(t)), hyp = (T) => O.at(L0.t0 + T * 1000);
  if (o.auto) { const d = Math.round((tp - L0.t0) / 1000 + (o.post ?? 119) - LV_T.inj); for (const k of ['mes2', 'meco2', 'sep', 'pm', 'inj', 'rtg', 'pmj']) if (LV_T[k]) LV_T[k] += d; }
  const rp = V_RE + (o.rp || C.rp), padAt = (T) => L0.pad.clone().applyQuaternion(lvSpin(L0.t0 + T * 1000)), p0 = padAt(0); let tpad = Math.atan2(p0.dot(W), p0.dot(P)); if (tpad > 0) tpad -= 2 * Math.PI;
  /* 滑行與上面級點火:角速度從停泊軌道平順加到入射後的值,半徑單調上升 */
  let th1 = tpad + kN[2] / V_RE + 0.03; const A = LV_T.mes2, B = LV_T.inj, D = B - A, hB = hyp(B), hd = hyp(B + 1), rB = hd[1] - hB[1]; let pe = 1; const wd = o.direct && (C.kv[C.kv.length - 1][2] + 0.465 * Math.cos(o.lat * D2R)) / rp; if (o.direct) { th1 = tpad + kN[2] / V_RE + LV_T.meco1 * 7.29e-5; let need = hB[1] - th1 - wd * (A - LV_T.meco1); while (need < 0) need += 2 * Math.PI; pe = F_cl((rB - wd) * D / Math.max(1e-3, need - wd * D) - 1, 0.25, 6); th1 = hB[1] - wd * (A - LV_T.meco1) - D * (wd + (rB - wd) / (pe + 1)); if (th1 < tpad) th1 += 2 * Math.PI; } const w0 = Math.sqrt(mu / rp ** 3), wn = (k) => (hB[1] + k * 2 * Math.PI - th1 - 0.5 * rB * D) / (A - LV_T.meco1 + 0.5 * D), rev = o.direct ? 0 : [0, 1, 2, 3].reduce((q, k) => (Math.abs(wn(k) - w0) < Math.abs(wn(q) - w0) ? k : q), 0), wc = o.direct ? wd : wn(rev), thC = (T) => th1 + wc * (T - LV_T.meco1), pw = Math.max(1.5, (hd[0] - hB[0]) * D / (hB[0] - rp)), burn = (T) => { const x = (T - A) / D; return [rp + (hB[0] - rp) * Math.pow(x, pw), thC(A) + D * (wc * x + (rB - wc) * Math.pow(x, pe + 1) / (pe + 1))]; };
  /* 上升段:固定在地球上的大圓,從發射台走到入軌點 */
  const end = polar(1, th1).applyQuaternion(lvSpin(L0.t0 + LV_T.meco1 * 1000).invert()), ax = L0.pad.clone().cross(end).normalize(), arc = L0.pad.angleTo(end), smax = kN[2];
  L0.O = O; L0.gt = (km) => L0.pad.clone().applyAxisAngle(ax, km / V_RE);
  /* 橢圓形的滑行軌道(羅塞塔號):o.coast = [[秒, 高度公里]…] 從入軌到入射,角速度依面積定律 */
  let cst = null; if (o.coast) { const K = [[LV_T.meco1, kN[1]], ...o.coast, [B, hB[0] - V_RE]], alt = (T) => lvMono(K, 1, T), n = 500, H = [0]; for (let i = 0; i < n; i++) { const T = LV_T.meco1 + (i + 0.5) / n * (B - LV_T.meco1); H.push(H[i] + (B - LV_T.meco1) / n / (V_RE + alt(T)) ** 2); } const nat = 56055 * H[n]; let need = hB[1] - th1; while (need < nat - Math.PI) need += 2 * Math.PI; while (need > nat + Math.PI) need -= 2 * Math.PI; L0.nat = [nat / D2R, need / D2R]; cst = (T) => { const x = F_cl((T - LV_T.meco1) / (B - LV_T.meco1)) * n, i = Math.min(n - 1, Math.floor(x)); return [V_RE + alt(T), th1 + need * F_mix(H[i], H[i + 1], x - i) / H[n]]; }; }
  L0.pos = (T) => { if (T <= LV_T.meco1) { const u = Math.max(0, T); return L0.pad.clone().applyAxisAngle(ax, arc * lvMono(key, 2, u) / smax).applyQuaternion(lvSpin(L0.t0 + T * 1000)).multiplyScalar(V_RE + Math.max(0, lvMono(key, 1, u))); } const q = cst && T < B ? cst(T) : T < A ? [rp, thC(T)] : T < B ? burn(T) : hyp(T); return polar(q[0], q[1]); };   // 地心,km,場景軸向
  L0.join = vMs(tj); L0.rev = rev;   // 從這一點起改用 JPL 星曆(兩邊在此完全相同;選在推進艙脫離那一幕之後)
  L0.N = N; L0.info = { off: Math.asin(p0.dot(N)) / D2R, e: +e.toFixed(4), rev, rp: a * (1 - e) - V_RE, tp: (tp - L0.t0) / 60000, wc: wc / D2R * 60, pw, pe, arc: arc / D2R };
  L0.alt = (T) => L0.pos(T).length() - V_RE;
  /* 顯示用的速度:入軌前相對地面;入軌後相對地心,由軌道能量算 */
  const vG = (T) => { const d = 0.5, a1 = L0.pos(T - d), b1 = L0.pos(T + d); a1.applyQuaternion(lvSpin(L0.t0 + (T - d) * 1000).invert()); b1.applyQuaternion(lvSpin(L0.t0 + (T + d) * 1000).invert()); return b1.distanceTo(a1) / (2 * d); }, vC = Math.sqrt(mu / rp), vH = (T) => Math.sqrt(mu * (2 / L0.pos(T).length() - 1 / a)); const vE = vG(LV_T.meco1 - 2);
  L0.vel = (T) => (T <= 0 ? 0 : T < LV_T.meco1 - 2 ? vG(T) : T < A ? F_mix(vE, vC, F_st(LV_T.meco1 - 2, LV_T.meco1 + 60, T)) : T >= B ? vH(T) : F_mix(vC, vH(T), !LV_T.pm ? F_cl((T - A) / D) : T < LV_T.meco2 ? 0.73 * (T - A) / (LV_T.meco2 - A) : F_mix(0.73, 1, F_cl((T - LV_T.pm) / (B - LV_T.pm)))));
  L0.path = Array.from({ length: 900 }, (_, k) => { const T = k < 300 ? k * 2 : 600 + (k - 300) * Math.max(6.3, (LV_T.pmj - 560) / 600), q = L0.pos(T).multiplyScalar(VKM); return [L0.t0 + T * 1000, q.x, q.y, q.z]; });
}
/* 火箭座標系:O 底部(世界座標)、Y 箭頭方向、X 助推器方向(軌道面法線)、Z 背向地球那側 */
function lvFrame(T) {
  const L0 = VOY.lv, ms = Math.round(L0.t0 + T * 1000), E = vBody('Earth', ms), p = L0.pos(T), up = p.clone().normalize(), hs = LV_C.hs * (1 - F_st(4, 30, T)), sh = LV_C.scY * F_st(LV_T.meco1 + 30, LV_T.mes2 - 300, T), d = T < LV_T.meco1 ? 1.2 : 4, vel = L0.pos(T + d).sub(L0.pos(T - d)); if (T < LV_T.meco1) { const q = lvSpin(ms), q1 = lvSpin(ms + d * 1000), q0 = lvSpin(ms - d * 1000); vel.copy(L0.pos(T + d).applyQuaternion(q1.invert()).sub(L0.pos(T - d).applyQuaternion(q0.invert())).applyQuaternion(q)); }
  const k = F_st(8, 34, T), Y = up.clone().lerp(vel.normalize(), k).normalize(), X = L0.N.clone().addScaledVector(Y, -L0.N.dot(Y)).normalize(), Z = X.clone().cross(Y), O = E.clone().addScaledVector(p, VKM).addScaledVector(up, hs * VLM).addScaledVector(Y, -sh * VLM);   // 起飛時底部在發射台面;滑行後改以太空船為基準,和星曆裡的探測器位置一致
  return { ms, E, O, X, Y, Z, up, T, at: (x, y, z) => O.clone().addScaledVector(X, x * VLM).addScaledVector(Y, y * VLM).addScaledVector(Z, z * VLM), Q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)) };
}
/* 發射台座標系:東、上、南(公尺) */
function lvPad(ms) { const q = lvSpin(ms), up = VOY.lv.pad.clone().applyQuaternion(q), pole = V3(0, 1, 0).applyQuaternion(q), E = pole.cross(up).normalize(), S = E.clone().cross(up), O = vBody('Earth', ms).addScaledVector(up, V_RE * VKM); return { O, E, up, S, Q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(E, up, S)), at: (e, u, s) => O.clone().addScaledVector(E, e * VLM).addScaledVector(up, u * VLM).addScaledVector(S, s * VLM) }; }
/* 由「鏡頭位置、看向、上」組成 voyMix 用的姿態 */
const lvLook = (p, l, up, fov, ref) => { const d = ref || p.distanceTo(l), Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, up)); return { A: p.clone().addScaledVector(l.clone().sub(p).normalize(), d), Q, q: [0, 0], dist: d, fov: vAsp() < 1 ? Math.min(80, fov * 1.5) : fov }; };

/* ---------- 舞台 ---------- */
const LV_ESRI = (z, y, x) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, LV_NIGHT = (z, y, x) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/${z}/${y}/${x}.png`;   // 夜景:NASA Black Marble 2016
const lvTiles = async (z, lat, lon, n = 4, url = LV_ESRI) => {      // n×n 張圖磚拼成一張;回傳貼圖與四角經緯度
  const N = 2 ** z, xf = (lon + 180) / 360 * N, yf = (1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2 * N, x0 = Math.round(xf) - n / 2, y0 = Math.round(yf) - n / 2, c = document.createElement('canvas'); c.width = c.height = n * 256; const g = c.getContext('2d'); let ok = 0;
  await Promise.all(Array.from({ length: n * n }, (_, i) => new Promise((r) => { const im = new Image(), x = x0 + i % n, y = y0 + Math.floor(i / n), to = setTimeout(r, 9000); im.crossOrigin = 'anonymous'; im.onload = () => { g.drawImage(im, (i % n) * 256, Math.floor(i / n) * 256); ok++; clearTimeout(to); r(); }; im.onerror = () => { clearTimeout(to); r(); }; im.src = url(z, y, ((x % N) + N) % N); })));
  if (!ok) return null; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, u: (q) => ((q + 180) / 360 * N - x0) / n, v: (q) => ((1 - Math.asinh(Math.tan(q * D2R)) / Math.PI) / 2 * N - y0) / n, lon: (u) => (x0 + u * n) / N * 360 - 180, lat: (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * (y0 + v * n) / N))) / D2R };
};
async function lvStage(o) {
  const L0 = VOY.lv, G = (L0.G = { all: [] }), add = (x) => { SOL.scene.add(x); G.all.push(x); return x; }; if (L0.dead) return;
  /* 天空:鏡頭在大氣裡時才有顏色 */
  const u = { up: { value: V3(0, 1, 0) }, k: { value: 0 }, sd: { value: V3(1, 0, 0) }, hz: { value: 0 }, rr: { value: 1 }, lim: { value: 0 } }; G.sky = add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false, transparent: false, blending: THREE.CustomBlending, vertexShader: F_LD.vp + 'varying vec3 d;void main(){d=mat3(modelMatrix)*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);' + F_LD.v + '}', fragmentShader: F_LD.fp + 'varying vec3 d;uniform vec3 up,sd;uniform float k,hz,rr,lim;void main(){' + F_LD.f + 'vec3 n=normalize(d);float h=dot(n,up)-hz,s=max(dot(n,sd),0.);vec3 c=mix(vec3(.50,.68,.92),vec3(.045,.17,.48),pow(clamp(h*1.5,0.,1.),.5));c+=vec3(1.,.9,.72)*(pow(s,14.)*.22+pow(s,400.)*.8);float a=k*mix(1.,smoothstep(.16,-.02,h),1.-k);c=linearToOutputTexel(vec4(c,1.)).rgb*a;if(lim>0.){float mu=dot(n,up);{float ht=mu<0.?(rr*sqrt(1.-mu*mu)-1.)*6371.:(rr-1.)*6371.+mu*70.;vec3 tn=normalize(up*rr-n*rr*min(mu,0.));float dy=smoothstep(-.12,.22,dot(tn,sd));c+=(vec3(.62,.82,1.)*exp(-max(ht,0.)/5.)*.8+vec3(.10,.32,.95)*exp(-max(ht,0.)/17.)*.75)*dy*lim*(1.-a);}}gl_FragColor=vec4(c,a);}' }))); G.sky.material.blendSrc = THREE.OneFactor; G.sky.material.blendDst = THREE.OneMinusSrcAlphaFactor; G.sky.renderOrder = -30; G.sky.frustumCulled = false; G.sky.u = u;
  /* 地面影像 */
  G.gnd = add(new THREE.Group()); const lv = [[19, 8, 0.12], [17, 4, 0.2], [15, 4, 0.3], [13, 4, 0.34], [11, 4, 0.36], [9, 4, 0.4], [7, 4, 0.42], [5, 4, 0.42]];
  /* 夜間發射才載夜景:近的幾層共用第 8 級(每像素約 500 公尺) */
  const sunEl = L0.pad.clone().applyQuaternion(lvSpin(L0.t0)).dot(vBody('Earth', L0.t0).negate().normalize()), nt = sunEl < 0.16 ? { 8: lvTiles(8, o.lat, o.lon, 4, LV_NIGHT), 5: lvTiles(5, o.lat, o.lon, 4, LV_NIGHT) } : null;
  const load = Promise.all(lv.map(async ([z, tn, fe], i) => { const T = await lvTiles(z, o.lat, o.lon, tn), NT = nt && z <= 13 ? await nt[z >= 9 ? 8 : 5] : null; if (!T || L0.dead) return; const n = 64, P = [], U = [], U2 = [], I = [], up = L0.pad, pole = V3(0, 1, 0), E = pole.clone().cross(up).normalize(), S = E.clone().cross(up); for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const q = lvLL(T.lat(b / n), T.lon(a / n)).multiplyScalar(V_RE * 1000).addScaledVector(up, -V_RE * 1000); P.push(q.dot(E), q.dot(up), q.dot(S)); U.push(a / n, 1 - b / n); if (NT) U2.push(NT.u(T.lon(a / n)), 1 - NT.v(T.lat(b / n))); if (a < n && b < n) { const k = b * (n + 1) + a; I.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('uvn', new THREE.Float32BufferAttribute(NT ? U2 : new Float32Array(U.length), 2)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: T.t }, tn: { value: NT ? NT.t : null }, nk: G.nk || (G.nk = { value: 0 }), hk: G.hk || (G.hk = { value: 0 }), op: { value: 1 }, fe: { value: fe }, day: G.day || (G.day = { value: 1 }), ms: G.ms || (G.ms = { value: 1 }), nl: G.nl || (G.nl = { value: new THREE.Vector2(0, 0) }), fh: G.fh || (G.fh = { value: 30 }) }, depthTest: false, depthWrite: false, transparent: false, blending: THREE.CustomBlending, defines: NT ? { NT: 1 } : {}, vertexShader: F_LD.vp + 'attribute vec2 uvn;varying vec2 v,w;varying float d,pr;uniform float ms;void main(){v=uv;w=uvn;pr=length(position.xz);vec4 p=modelViewMatrix*vec4(position,1.);d=length(p.xyz)/ms;gl_Position=projectionMatrix*p;' + F_LD.v + '}', fragmentShader: F_LD.fp + 'varying vec2 v,w;varying float d,pr;uniform sampler2D t,tn;uniform float nk;uniform vec2 nl;uniform float hk,op,day,fe,fh;void main(){' + F_LD.f + 'vec2 e=min(v,1.-v);float a=smoothstep(0.,fe,min(e.x,e.y))*op;vec3 c=texture2D(t,v).rgb;float fl=fh*fh/(pr*pr+fh*fh);c*=vec3(day)+vec3(1.,.96,.88)*nl.x*exp(-pr*pr/52000.)+vec3(1.,.62,.3)*nl.y*fl;\n#ifdef NT\nvec3 nc=texture2D(tn,w).rgb;c+=pow(nc,vec3(1.35))*nk;\n#endif\nfloat f=1.-exp(-d*hk);c=mix(c,vec3(.46,.63,.86)*min(day,1.),f);gl_FragColor=vec4(linearToOutputTexel(vec4(c,1.)).rgb*a,a);}' })); m.material.blendSrc = THREE.OneFactor; m.material.blendDst = THREE.OneMinusSrcAlphaFactor; m.renderOrder = -10 - i; m.frustumCulled = false; m.userData = { i, T, fe, n }; G.gnd.add(m); })).then(() => {   // 外層被內層完全蓋住的格子不畫:鏡頭貼近地面時省掉一層層重疊
    const M = [...G.gnd.children].sort((a, b) => a.userData.i - b.userData.i); for (let q = 1; q < M.length; q++) { const o = M[q].userData, c = M[q - 1].userData, f = c.fe + 0.02, w = c.T.lon(f), e = c.T.lon(1 - f), nn = c.T.lat(f), ss = c.T.lat(1 - f), I = [], N = o.n; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { if (o.T.lon(a / N) > w && o.T.lon((a + 1) / N) < e && o.T.lat(b / N) < nn && o.T.lat((b + 1) / N) > ss) continue; const k = b * (N + 1) + a; I.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } M[q].geometry.setIndex(I); } });
  /* 地球本體換成細一點的球(原本的面離真實球面有 3 公里) */
  const eb = SOL.bodies[2]; G.eg = eb.mesh.geometry; eb.mesh.geometry = new THREE.SphereGeometry(1, 360, 180); G.ro = eb.mesh.renderOrder; eb.mesh.renderOrder = -25;
  /* 發射台 */
  const C = L0.C; if (C.pad !== 'tower') { G.pad = add(fProp(C.pad, 0.3, false)); G.padS = VLM; } else {
  const pc = (G.pad = add(jrnPadComplex({}, null))); pc.children.slice(0, 2).concat(pc.children.slice(-4)).forEach((x) => (x.visible = false));   // 只留發射台、導流槽、勤務塔;地面用衛星影像
  pc.traverse((x) => { if (x.isMesh) { x.frustumCulled = false; if (x.material.metalness > 0.3) { x.material.metalness = 0.1; x.material.roughness = 0.8; x.material.color.set(0x7d4a34); } if (x.material.envMapIntensity != null) x.material.envMapIntensity = 0.25; } }); G.padS = VKM; }
  /* 火箭:每節一個群組,原點都在底部中心 */
  const veh = (G.veh = add(new THREE.Group())), part = (n, f) => { const g = new THREE.Group(); for (const [k, r] of f) { const q = fProp(k, 0.55, false); q.rotation.y = r; q.traverse((x) => { if (x.isMesh) { x.material.envMap = JRN.env; } }); g.add(q); } veh.add(g); return (G[n] = g); };
  const fire = (n, r, l, x, y, z, op) => { const p = fPlume(r, l, op); p.position.set(x, y, z); const w = fGlow(op.b, r * (op.vac ? 7 : 11), op.vac ? 0.5 : 0.75); w.position.y = op.vac ? -r : -r * 2.4; w.renderOrder = 7; p.add(w); (G[n] = G[n] || []).push(p); return p; };   // 噴口的光暈:直接出圖沒有後製光暈,用一片柔光代替
  C.build(G, part, fire, veh);
  if (C.trail) { G.tr = fPuff({ tex: true, n: 210, mode: 'cone', axis: [0, -1, 0], life: 3.4, v: 190, spread: 0.05, drag: 0.25, s0: 5, s1: 30, c0: 0xffe2bd, c1: 0xdedbd6, a: 0.7, k0: 1.1, rad: C.trail[3] }); G.tr.position.y = C.trail[2]; veh.add(G.tr); }
  G.sm = add(fPuff({ tex: true, n: 480, mode: 'ring', life: 11, v: 34, spread: 0.24, drag: 0.36, g: 0.9, s0: 8, s1: 36, c0: 0xfff3e2, c1: 0xd9d4cd, a: 0.95, grow: true, gnd: true, k0: 1.05, rad: 8 })); G.cl = add(fPuff({ tex: true, n: 120, mode: 'cone', axis: [0, 1, 0], life: 16, v: 7, spread: 0.7, drag: 0.1, s0: 10, s1: 40, c0: 0xffffff, c1: 0xd8d4ce, a: 0.28, grow: true, rad: 22 }));
  G.mats = []; veh.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) if (m.isMeshStandardMaterial) G.mats.push([m, m.color.clone()]); });
  G.bit = fPuff({ tex: true, n: 150, mode: 'ball', dur: 0.12, life: 2.6, v: 15, drag: 0.3, s0: 0.3, s1: 1.6, c0: 0xffffff, c1: 0xb9c0c8, a: 0.55, rad: 1.7 }); G.bit.position.y = 20; veh.add(G.bit);
  G.lt = [new THREE.PointLight(0xfff2dc, 0, 0, 0), new THREE.PointLight(0xffa458, 0, 0, 0)]; G.lt.forEach((l) => { SOL.scene.add(l); }); G.puf = [G.sm, G.cl, G.tr].filter(Boolean).map((p) => [p, p.u.c0.value.clone(), p.u.c1.value.clone()]);
  G.line = add(voyLine(L0.path, 3)); G.line.material.depthTest = false; for (const x of G.all) x.visible = false; await load;
}
function lvClear() { const L0 = VOY.lv; if (!L0) return; L0.dead = true; const G = L0.G; if (G) { (G.lt || []).forEach((l) => SOL.scene.remove(l)); for (const x of G.all) { SOL.scene.remove(x); x.traverse((q) => { if (q.isMesh || q.isPoints) { q.geometry.dispose(); for (const m of [].concat(q.material)) { if (m.uniforms && m.uniforms.t && m.uniforms.t.value && m.uniforms.t.value.isTexture) m.uniforms.t.value.dispose(); m.dispose(); } } }); } if (G.eg) { const eb = SOL.bodies[2]; eb.mesh.geometry.dispose(); eb.mesh.geometry = G.eg; eb.mesh.renderOrder = G.ro; if (eb.clouds) { eb.clouds.visible = true; eb.clouds.material.opacity = 0.72; } if (eb.fxShell) eb.fxShell.visible = true; if (eb.atm) eb.atm.visible = true; SOL.stars.material.opacity = 0.7; } } L0.G = null; }
/* 等待載入時:地球維持原樣 */
function lvRest() { const eb = SOL.bodies[2]; if (eb.clouds) { eb.clouds.visible = true; eb.clouds.material.opacity = 0.72; } if (eb.fxShell) eb.fxShell.visible = true; SOL.stars.material.opacity = 0.7; }

/* 每格:把各節、火焰、煙、天空擺到位。k = 鏡頭縮放倍率(voyDraw 的 1/距離) */
function lvUpdate(ms, cam, k) {
  const L0 = VOY.lv, G = L0 && L0.G; if (!G || !G.sky) return; const T = (ms - L0.t0) / 1000, inst = SOLM.inst[VOY.tag]; const C = L0.C; if (inst && T < LV_T.pmj) inst.visible = false; const on = T > -3600 && T < LV_T.pmj + 1500, E = vBody('Earth', ms), eb = SOL.bodies[2]; for (const x of G.all) x.visible = false; const cd = cam.position.clone().sub(E), h = cd.length() / VKM - V_RE;
  /* 地球附近:影像、天空、雲(只在鏡頭高度適合時) */
  const near = h < 6000 && Math.abs(T) < 40 * 86400, P = lvPad(ms), sun = E.clone().negate().normalize(), el = P.up.dot(sun), air = Math.exp(-Math.max(0, h) / 11); if (eb.clouds) { const c = near ? F_st(170, 700, h) : 1; eb.clouds.visible = c > 0.01; eb.clouds.material.opacity = 0.72 * c; } if (eb.fxShell) eb.fxShell.visible = h > 2600; if (eb.atm) eb.atm.visible = h > 2600; SOL.stars.material.opacity = 0.7 * (1 - (near ? air * 0.97 * F_st(-0.1, 0.12, el) : 0));
  if (!near && G.lt) G.lt[0].intensity = 0;
  if (near) { G.gnd.visible = true; G.gnd.position.copy(P.O); G.gnd.quaternion.copy(P.Q); G.gnd.scale.setScalar(VLM); G.day.value = F_st(-0.05, 0.3, el) * 1.35 + 0.03; G.hk.value = 1 / F_mix(42000, 900000, F_st(0, 40, h)) * (0.35 + 0.65 * air); G.ms.value = VLM * k; const nt = 1 - F_st(-0.06, 0.16, el), pwr = LV_C.power(T); G.night = nt; G.nl.value.set(nt * 0.85, nt * 3.2 * pwr / (1 + (Math.max(0, L0.alt(Math.max(0, T))) / 0.5) ** 2)); if (G.nk) G.nk.value = nt * 1.15 * F_st(0.4, 12, h); G.fh.value = 40 + Math.max(0, L0.alt(Math.max(0, T))) * 1000; for (const m of G.gnd.children) m.material.uniforms.op.value = (1 - F_st(1500, 5000, h));
    { const nr = F_cl(1 - L0.alt(Math.max(0, T)) / 1.2), O = P.at(60, 40, 120); G.lt[0].intensity = nt * 1.5 * nr * (h < 30 ? 1 : 0); G.lt[0].position.copy(O); for (const [p, a, b] of G.puf) { const k = 1 - 0.93 * nt, w = nt * pwr * 0.75, m = (z, q) => z.value.setRGB(q.r * k + w, q.g * k + w * 0.62, q.b * k + w * 0.32); m(p.u.c0, a); m(p.u.c1, b); } }
    { const lm = F_st(6, 26, h) * (1 - F_st(1800, 3600, h)); G.sky.visible = air > 0.004 || lm > 0; G.sky.u.lim.value = lm; G.sky.u.rr.value = 1 + h / V_RE; G.sky.position.copy(cam.position); G.sky.scale.setScalar(cam.position.distanceTo(E) * 0.02 + 1e-6); G.sky.u.up.value.copy(cd).normalize(); G.sky.u.sd.value.copy(sun); G.sky.u.k.value = Math.min(1, Math.pow(air, 0.6) * 1.05) * F_st(-0.08, 0.2, el); G.sky.u.hz.value = -Math.sqrt(2 * Math.max(0, h) / V_RE); } }
  if (h < (G.padS === VLM ? 25 : 80) && Math.abs(T) < 3 * 3600) { G.pad.visible = true; G.pad.position.copy(P.O); G.pad.quaternion.copy(P.Q); G.pad.scale.setScalar(G.padS); G.pad.userData.arms && G.pad.userData.arms.forEach((a) => { a.rotation.y = F_st(-2, 0.4, T) * 1.3; }); }
  if (!on || cam.position.distanceTo(E) / VKM > 60000) { if (G.lt) G.lt[1].intensity = 0; return; } const F = lvFrame(T), t = Math.max(0, T); G.veh.visible = T < LV_T.pmj + (L0.site.cr ? 900 : 60) && (!VOY.cur || VOY.cur.k === 'lv'); G.veh.position.copy(F.O); G.veh.quaternion.copy(F.Q); G.veh.scale.setScalar(VLM); { const s = E.clone().negate().normalize(), p = F.O.clone().sub(E), b = p.dot(s), dk = b < 0 ? 1 - F_st(V_RE * VKM * 0.985, V_RE * VKM * 1.02, Math.sqrt(p.lengthSq() - b * b)) : 0, q = 1 - 0.68 * dk; if (G.dk !== q) { G.dk = q; for (const [m, c] of G.mats) m.color.copy(c).multiplyScalar(q); } }   // 進入地球影子時變暗(實際上會全黑,留一點亮度才看得到)
 
  /* 火焰的光照在箭身上(夜間與地球影子裡才明顯) */
  { const p = LV_C.power(T), dk = Math.max(G.night || 0, G.dk != null ? (1 - G.dk) / 0.68 : 0); G.lt[1].intensity = p * dk * 1.1; G.lt[1].position.copy(F.at(6, -14, 9)); }
  /* 分離:d 秒前脫離,沿箭身往後落並翻滾 */
  const off = (g, t0, max, fn) => { const d = T - t0; g.visible = d < max; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); if (d > 0) fn(g, d); };
  const gl = L0.alt(t) < 0.4 ? L0.alt(t) * 1000 + C.hs + 2 : 1e9, wt = performance.now() / 1000, pl = (a, p) => a.forEach((q) => q.at(wt, Math.min(p, gl / q.u.L.value))), up = (a, b, x) => F_st(a, a + 1.1, x) * (1 - F_st(b - 0.8, b, x)), thin = F_st(15, 60, L0.alt(t)); C.anim(T, { G, F, E, off, pl, up, thin, inst });
  if (G.tr) G.tr.visible = T > C.trail[0] && T < C.trail[1]; if (G.tr && G.tr.visible) { G.tr.at(wt, F_st(1.5, 6, T) * (1 - F_st(C.trail[1] - 27, C.trail[1] - 2, T))); G.tr.u.a.value = 0.7 * (1 - 0.6 * thin); }
  if (T > -0.3 && T < 60) { for (const [g, y] of [[G.sm, 1.5], [G.cl, 4]]) { g.visible = true; g.position.copy(P.O).addScaledVector(P.up, y * VLM); g.quaternion.copy(P.Q); g.scale.setScalar(VLM * (C.smk || 1)); } G.sm.u.dur.value = 0; G.sm.at(Math.max(0, T + 0.3), F_st(-0.3, 1.2, T) * (1 - F_st(14, 30, T))); G.cl.at(Math.max(0, T - 1), F_st(1, 5, T) * (1 - F_st(25, 55, T))); }
  const ev = C.ev().find(([q]) => T > q && T < q + 2.8); G.bit.visible = !!ev; if (ev) { G.bit.position.y = ev[2]; G.bit.at(T - ev[0]); }
  /* 停泊軌道:拉遠看時畫出繞地球的路 */
  const far = F_st(300, 2500, cam.position.distanceTo(F.O) / VKM); G.line.visible = far > 0.01 && T > LV_T.mes1 - 8; if (G.line.visible) { G.line.position.copy(E); G.line.u.op.value = far; G.line.u.pc.value.set(0, 0, 0); G.line.u.nr.value = SOL.view.dist * k * 0.01; { const o = E.clone().sub(SOL.view.target).multiplyScalar(k), c = cam.position.clone().sub(SOL.view.target).multiplyScalar(k), q = o.sub(c).applyQuaternion(cam.quaternion.clone().invert()); G.line.u.oc.value.set(q.x, q.y, q.z, V_RE * VKM * k); } G.line.at(ms); }
}

/* ---------- 發射段的鏡頭 ---------- */
const LV_PAD = [[138, 5, 150], [122, 9, 160]];   // 發射台鏡頭的起訖位置(東、高、南,公尺)
/* 每一幕:[起, 迄] 秒、長度、鏡頭函數 (T, u) → 姿態 */
/* 停泊軌道的遠景方向:N = 軌道面法線。拉近、拉遠時鏡頭在火箭正上方(不會穿過地球),中間慢慢轉到下一次拉近的位置 */
const lvCoastW = (u) => F_sm(u / 0.36) * (1 - F_sm((u - 0.64) / 0.36));
function lvCoastD(s, T, u) {
  const L0 = VOY.lv; if (!s.co) { const N = L0.N.clone().normalize(); if (N.y < 0) N.negate(); const X = L0.pos(s.T[0]).normalize(); X.addScaledVector(N, -X.dot(N)).normalize(); const Y = N.clone().cross(X), n = 400, A = []; let p = 0; for (let i = 0; i <= n; i++) { const q = L0.pos(F_mix(s.T[0], s.T[1], i / n)), a = Math.atan2(q.dot(Y), q.dot(X)); p += i ? ((a - p + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI : a - p; A.push(p); } const ang = (t) => { const x = F_cl((t - s.T[0]) / (s.T[1] - s.T[0])) * n, i = Math.min(n - 1, Math.floor(x)); return F_mix(A[i], A[i + 1], x - i); }, at = (q) => ang((Math.round(s.tm(q * s.d)) - L0.t0) / 1000), a0 = at(0.3), a1 = at(0.7); let da = (a1 - a0) % (2 * Math.PI); if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; s.co = { N, X, Y, ang, a0, a1, da }; }
  const c = s.co, th = c.ang(T), f = F_st(0.5, 0.98, lvCoastW(u)), mid = c.a0 + c.da * F_sm((u - 0.24) / 0.52), k = u < 0.5 ? mid : mid - c.a0 - c.da + c.a1, a = F_mix(th, k, f), sun = vBody('Earth', Math.round(L0.t0 + T * 1000)).negate().normalize();
  return c.X.clone().multiplyScalar(Math.cos(a) * 0.72).addScaledVector(c.Y, Math.sin(a) * 0.72).addScaledVector(c.N, 0.72).addScaledVector(sun, 0.4 * f).normalize();
}
/* 飛行平面的法線(升空頭幾秒箭身幾乎垂直,用它當側面方向才不會亂跳) */
const lvSide = () => { const L0 = VOY.lv; if (!L0.sdV) { const F = lvFrame(200), n = L0.N.clone().normalize(); L0.sdV = n.dot(F.up.clone().cross(F.Y)) < 0 ? n.negate() : n; } return L0.sdV; };
const LVS = {
  /* 從使用者現在的畫面飛向地球;時間同時倒轉回發射前 */
  dive: (o) => ({ k: 'lv', d: 10, dive: true, pose: lvDive, ...o }),
  /* 地面望遠鏡頭 */
  pad: (o) => ({ k: 'lv', mic: 'pad', T: [-7, 10], d: 15, cam: (T, u) => { const P = lvPad(Math.round(VOY.lv.t0 + T * 1000)), h = T > 0 && T < 600 ? VOY.lv.alt(T) * 1000 : 0; return lvLook(P.at(...[0, 1, 2].map((i) => F_mix((o.pos || LV_PAD)[0][i], (o.pos || LV_PAD)[1][i], u))), P.at(0, LV_C.padY + h * 0.96 + 8 * F_st(20, 140, h), 0), P.up, ...[o.fov || [35, 32]].map(([p, q]) => F_mix(p, q, u))); }, shake: (T) => 0.8 * F_st(0, 2, T), ...o }),
  /* 箭身鏡頭:裝在箭身外側,朝噴口方向看,看得到箭身、助推器和下方的地球。y = 高度(公尺)。一律裝在背向地球那側(−Z):火箭放平後地球在下、太空在上,畫面不會顛倒 */
  body: (o) => ({ k: 'lv', mic: 'body', cam: (T, u) => { const F = lvFrame(T), z = -1, y = o.y || 29, r = o.r || 2.5; return lvLook(F.at(o.x || 0.9, y, z * r), F.at((o.x || 0.9) * 0.5 + (o.lx || 0), y - 30, z * (r + (o.out ?? 4.2))), F.Z.clone().multiplyScalar(z), o.fov || 74, 12 * VLM); }, shake: () => o.sh ?? 0.35, ...o }),
  /* 停泊軌道:從箭身旁拉遠到看見整顆地球與軌道,再回來 */
  coast: (o) => ({ k: 'lv', coast: true, rates: [9000, 12000], ...o, pose: (T, x, s) => { const u = x / s.d, F = lvFrame(T), a = LVS.chase({ az: 1.9, el: 0.2, r: 62, y: LV_C.scY - 7 }).cam(T, 0.5), w = lvCoastW(u), far = (T2, u2) => { const F2 = T2 === T ? F : lvFrame(T2), b = lvLook(F2.E.clone().addScaledVector(lvCoastD(s, T2, u2), 34000 * VKM), F2.E, s.co.N, 40); b.q = [0, 0.08]; return b; }; if (!s.rf) s.rf = voyRefs((u2) => { const T2 = (Math.round(s.tm(u2 * s.d)) - VOY.lv.t0) / 1000; return [LVS.chase({ az: 1.9, el: 0.2, r: 62, y: LV_C.scY - 7 }).cam(T2, 0.5).Q, far(T2, u2).Q]; }, 0, 1, 200); return voyMix(a, far(T, u), w, 3000 * VKM, s.rf(u)); } }),
  /* 離開:從跟拍慢慢轉成「探測器在前、地球在後」 */
  free: (o) => ({ k: 'lv', rates: [2500, 90000], ...o, pose: (T, x, s, ms) => { const a = LVS.chase({ az: [0.8, 0.5], el: [0.1, 0.25], r: o.r || [34, 26], y: LV_C.scY - 0.4 }).cam(T, x / s.d); const z = Math.round(VOY.lv.t0 + s.T[1] * 1000); return voyBlend(a, voyClose(s.nx.E, ms, 1), F_st(0.3, 0.95, x / s.d), s.rf || (s.rf = voyRef(LVS.chase({ az: [0.8, 0.5], el: [0.1, 0.25], r: o.r || [34, 26], y: LV_C.scY - 0.4 }).cam(s.T[1], 1).Q, voyClose(s.nx.E, z, 1).Q))); } }),
  /* 並肩跟拍:az 繞箭身的角度、el 仰角、r 距離(公尺)、y 看向的高度 */
  chase: (o) => ({ k: 'lv', cam: (T, u) => { const F = lvFrame(T), g = (v) => (Array.isArray(v) ? F_mix(v[0], v[1], F_sm(u)) : v), az = g(o.az), el = g(o.el ?? 0.1), r = Math.exp(Array.isArray(o.r) ? F_mix(Math.log(o.r[0]), Math.log(o.r[1]), F_sm(u))   : Math.log(o.r)) * (vAsp() < 1 ? 1.6 : 1), l = F.at(0, g(o.y ?? 24), 0), side = F.up.clone().cross(F.Y).addScaledVector(lvSide(), 0.12).normalize(); const fw = side.clone().cross(F.up).negate().normalize(), d = side.multiplyScalar(Math.cos(az) * Math.cos(el)).addScaledVector(fw, Math.sin(az) * Math.cos(el)).addScaledVector(F.up, Math.sin(el)); return lvLook(l.clone().addScaledVector(d, r * VLM), l, F.up, o.fov || 40, r * VLM); }, shake: () => o.sh ?? 0.12, ...o }),
};
/* 時間:每一幕的 T 起訖(秒)→ 毫秒 */
function lvTime(s, L0) {
  const i = L0.indexOf(s), z = VOY.lv.t0; s.nx = L0[i + 1];
  if (s.dive) { const a = z + s.nx.T[0] * 1000, h = s.d * 0.58, b = a - (s.d - h) * 1000; s.tm = (x) => { const f = VOY.from ? VOY.from.t : Date.now(); return x < h ? F_mix(f, b, F_sm((x - 0.4) / (h - 0.4))) : b + (x - h) * 1000; }; return; }
  const a = z + s.T[0] * 1000, b = z + s.T[1] * 1000; s.tm = s.rates ? voyRamp(a, b, s.d, s.rates[0], s.rates[1], ...(s.coast ? [0.5, 0.6] : [])) /* 停泊軌道:拉遠之後時間才加快,不然貼著地球時會一直轉 */ : (x) => F_mix(a, b, F_cl(x / s.d));
}
function lvPose(s, x, ms) { const T = (ms - VOY.lv.t0) / 1000; return s.pose ? s.pose(T, x, s, ms) : s.cam(T, F_cl(x / s.d)); }
/* 開場:使用者眼前的畫面 → 拉高看整個太陽系、時間倒轉 → 俯衝到發射台 */
function lvDive(T, x, s, ms) {
  const u = x / s.d, z = VOY.lv.t0, up0 = VOY.lv.pad.clone().applyQuaternion(lvSpin(z)), D = up0.clone().multiplyScalar(0.55).add(V3(0, 0.8, 0)).normalize(), R = 36, W = { A: V3(0, 0, 0), Q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(D, V3(0, 0, 0), V3(0, 1, 0))), q: [0, 0.04], dist: R * (vAsp() < 1 ? 1.7 : 1), fov: 42 };
  if (u < 0.5) { const f = VOY.from; if (!f) return W; const a = { ...f }, k = F_sm(u / 0.46); if (f.dist < 1e-3 && VOY.keep && VOY.keep.follow && VOY.keep.follow.t === 'p' && VOY.keep.follow.k === VOY.tag) a.A = vProbe(Math.max(ms, z)); return a.dist < W.dist * 0.6 ? voyMix(a, W, k, 0.4) : voyBlend(a, W, k); }
  const g = s.nx.cam(T, 0), P = lvPad(ms), km = VKM, l = lvMono([[0, Math.log(W.dist), 0], [0.1, Math.log(W.dist * 0.8), 0], [0.34, Math.log(4e5 * km), 0], [0.52, Math.log(17000 * km), 0], [0.72, Math.log(150 * km), 0], [0.88, Math.log(3 * km), 0], [1, Math.log(g.dist), 0]], 1, (u - 0.5) / 0.5), dist = Math.exp(l), f = F_cl((dist - g.dist) / (W.dist - g.dist)), Q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(P.up.clone().multiplyScalar(0.86).addScaledVector(P.S, 0.5), V3(0, 0, 0), P.S.clone().negate())), k1 = F_st(l0(g.dist), l0(300 * km), l), k2 = F_st(l0(3e4 * km), l0(1e7 * km), l);
  return { A: g.A.clone().lerp(W.A, f), Q: g.Q.clone().slerp(Q1, k1).slerp(W.Q, k2), q: [F_mix(0, W.q[0], k2), F_mix(0, W.q[1], k2)], dist, fov: F_mix(g.fov, 42, k1) };
}
const l0 = Math.log;
/* ---------- 數據條(速度、高度、T+、目前這一節) ---------- */
function lvHud(on, ms) {
  let el = document.getElementById('lvHud'); if (!on) { if (el) el.classList.add('hidden'); return; } if (!el) { el = document.createElement('div'); el.id = 'lvHud'; FILM.el.appendChild(el); } el.classList.remove('hidden'); const L0 = VOY.lv, T = (ms - L0.t0) / 1000, a = Math.abs(T), c = [a / 3600, (a / 60) % 60, a % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':'), hv = VOY.cur && VOY.cur.hv && VOY.cur.hv(T) /* 這一幕拍的是別的東西(回收中的第一節):[速度 km/s, 高度 km, 第幾節] */, i = hv ? hv[2] : Math.max(0, LV_C.stg().findIndex((s) => T < s[0])), cur = hv ? i : LV_C.cur(T, i), fire = LV_C.burn().some(([p, q]) => T >= p && T < q), v = hv ? hv[0] : L0.vel(T), h = Math.max(0, hv ? hv[1] : L0.alt(T));
  const k = `${Math.floor(T)}|${i}|${cur}|${fire}|${Math.round(v * 20)}`; if (el.dataset.k === k) return; el.dataset.k = k;
  el.innerHTML = `<div class="r"><div><small>${L('速度', 'Speed')}</small><b>${fmt(Math.round(v * 3600))}</b><i>km/h</i></div><b class="t">T${T < 0 ? '−' : '+'}${c}</b><div><small>${L('高度', 'Altitude')}</small><b>${hv && h < 1 ? fmt(Math.round(h * 1000)) : h < 10 ? h.toFixed(1) : fmt(Math.round(h))}</b><i>${hv && h < 1 ? 'm' : 'km'}</i></div></div><ol>${LV_C.stg().map((s, q) => `<li class="${q < i ? 'x' : q === cur ? 'o' + (fire ? ' f' : '') : ''}">${esc(L(...s[1]))}</li>`).join('')}<li class="n">${L('速度、高度、路徑為推算 · 地面影像為近年 Esri 衛星圖', 'Speed, altitude and path are estimates · recent Esri imagery')}</li></ol>`;
}

/* ---------- 火箭音效(即時合成,沒有音檔) ---------- */
/* 四層雜訊:低頻轟鳴(加諧波,小喇叭也聽得到)、中頻咆哮、劈啪爆裂聲(隨機的短促震波,大型火箭的特徵)、高頻氣流;另加高速氣流聲與分離的悶響。
 * 音量與悶不悶由引擎狀態、鏡頭位置(mic)和空氣密度決定:lvSndState 只算數字,lvSndMake 只接線,方便離線檢查。 */
function lvSndMake(c, out) {
  const sr = c.sampleRate, buf = (sec, fill) => { const n = Math.floor(sr * sec), x = Math.floor(sr * 0.06), t = new Float32Array(n + x); fill(t, n + x); const b = c.createBuffer(1, n, sr), d = b.getChannelData(0); let pk = 0; for (let i = 0; i < n; i++) { d[i] = i < x ? t[i] * (i / x) + t[n + i] * (1 - i / x) : t[i]; pk += d[i] * d[i]; } pk = Math.sqrt(pk / n) || 1; for (let i = 0; i < n; i++) d[i] *= 0.25 / pk; return b; };
  const brown = (d, n) => { let b = 0; for (let i = 0; i < n; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.15; d[i] = b; } }, white = (d, n) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; };
  const crack = (d, n) => { const m = Math.floor(n / sr * 95); for (let k = 0; k < m; k++) { const p = Math.floor(Math.random() * n), a = 0.15 + Math.pow(Math.random(), 4) * 2.6, w = sr * (0.0012 + Math.random() * 0.005), L1 = Math.floor(w * 5); for (let i = 0; i < L1 && p + i < n; i++) d[p + i] += a * Math.exp(-i / w) * (1 - i / (w * 1.6)); } };
  const src = (b, r = 1) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = r; s.start(0, Math.random() * b.duration); return s; }, fl = (type, f, q = 0.6) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, gn = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
  const master = gn(0), air = fl('lowpass', 9000, 0.4), flut = gn(1), N = { c, master, air, low: gn(), mid: gn(), crk: gn(), hi: gn(), wind: gn(), nodes: [] }; const lm = c.createDynamicsCompressor(), lo = gn(0.8); lm.threshold.value = -9; lm.knee.value = 6; lm.ratio.value = 12; lm.attack.value = 0.001; lm.release.value = 0.12; flut.connect(air).connect(master).connect(lm).connect(lo).connect(out);   // 自己先壓一次,最大聲時也不破音
  const sh = c.createWaveShaper(), cv = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(x * 2.6); } sh.curve = cv; const B = buf(5.3, brown), W1 = buf(4.1, white), W2 = buf(3.7, white), K1 = buf(4.7, crack), K2 = buf(5.9, crack);
  const chain = (b, r, nodes, g, pan) => { let x = src(b, r); N.nodes.push(x); for (const n of nodes) x = x.connect(n); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; x = x.connect(p); } x.connect(g); };
  chain(B, 0.8, [fl('lowpass', 170, 0.7), gn(3.2), sh, fl('highpass', 45, 0.5)], N.low); for (const [b, p] of [[W1, -0.6], [W2, 0.6]]) { chain(b, 1, [fl('bandpass', 340, 0.45)], N.mid, p); chain(b, 0.9, [fl('bandpass', 2600, 0.5)], N.hi, p); chain(b, 1.1, [fl('bandpass', 750, 0.7)], N.wind, p); } chain(K1, 1, [fl('highpass', 260, 0.5)], N.crk, -0.45); chain(K2, 0.86, [fl('highpass', 220, 0.5)], N.crk, 0.45);
  for (const k of ['low', 'mid', 'crk', 'hi']) N[k].connect(flut); N.wind.connect(air);
  /* 噴流的不規則起伏 */
  const lf = src(buf(6.1, (d, n) => { let v = 0, t = 0; for (let i = 0; i < n; i++) { if (i % 1800 === 0) t = Math.random() * 2 - 1; v += (t - v) * 0.0009; d[i] = v; } })), lg = gn(0.55); N.nodes.push(lf); lf.connect(lg).connect(flut.gain); return N;
}
/* 引擎出力 0–1:助推器最大,越上面的節越小 */
const lvPower = (T) => LV_C.power(T);
function lvSndState(mic, T, dist) {
  const L0 = VOY.lv, h = Math.max(0, L0.alt(T)), rho = Math.exp(-h / 8), v = T > 0 ? L0.vel(T) : 0, far = mic === 'pad' ? dist : 0, p = lvPower(T - far / 340), q = F_cl(rho * v * v / 0.055), at = mic === 'pad' ? 1 / (1 + far / 1500) : 1;   // 發射台旁:聲音晚一點才到,越遠越小
  const lv = p * (mic === 'pad' ? at : mic === 'body' ? 0.5 + 0.4 * rho : 0.34 + 0.6 * rho), cut = mic === 'pad' ? 9000 / (1 + far / 500) + 500 : mic === 'body' ? F_mix(800, 6500, rho) : F_mix(620, 9000, rho);   // 真空中只剩結構傳來的悶響
  return { master: 0.9, cut, low: lv * 0.2, mid: lv * 1.25, crk: lv * (mic === 'body' ? 0.8 : 1.5) * (0.35 + 0.65 * rho), hi: lv * 0.5 * rho, wind: q * (mic === 'body' ? 0.55 : 0.18), duck: F_cl(lv * 1.1) };
}
/* 分離:爆炸螺栓的「喀」一聲 + 金屬餘音,低頻只留一點點(使用者要求清脆) */
function lvThud(c, out, t, rho, big = 1) {
  const o = c.createOscillator(), g = c.createGain(), b = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.05));
  o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.16); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3 * big, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
  const k = F_mix(0.8, 1, rho), hit = (t1, v, hp) => { const n2 = c.createBufferSource(), f2 = c.createBiquadFilter(), e = c.createGain(); n2.buffer = b; f2.type = 'highpass'; f2.frequency.value = hp; e.gain.setValueAtTime(0.0001, t1); e.gain.linearRampToValueAtTime(v, t1 + 0.001); e.gain.exponentialRampToValueAtTime(0.0008, t1 + 0.07); n2.connect(f2).connect(e).connect(out); n2.start(t1); n2.stop(t1 + 0.09); }; hit(t, 1.15 * big * k, 1700); hit(t + 0.034, 0.5 * big * k, 2300); hit(t + 0.085, 0.3 * big * k, 2900);
  for (const [q, v, d2] of [[1240, 0.24, 0.36], [2070, 0.21, 0.28], [3350, 0.15, 0.2], [5120, 0.09, 0.12]]) { const s = c.createOscillator(), e = c.createGain(); s.type = 'sine'; s.frequency.value = q * (0.97 + 0.06 * Math.random()); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(v * big * k, t + 0.002); e.gain.exponentialRampToValueAtTime(0.0005, t + d2); s.connect(e).connect(out); s.start(t); s.stop(t + d2 + 0.02); }
}
const lvSndEv = () => LV_C.ev();
/* 降落途中的分離(巡航級、隔熱盾、後殼、開傘、割繩、登月艙起飛):時間經過那一刻響一聲 */
const LD_EV = [['csep', 1], ['chute', 0.8], ['dro', 0.6], ['mn', 0.7], ['hs', 1], ['bs', 1], ['cut', 0.9]];
const ldEvs = (D) => [...LD_EV.filter(([k]) => D.ev[k] != null && !(k === 'chute' && D.ev.dro != null) && !(k === 'bs' && D.o.fin === 'bag')).map(([k, b]) => [D.ev[k], b]), ...(D.o.fin === 'sky' ? [[1.2, 0.9]] : []), ...(D.tu ? [[D.tu, 1]] : [])];
function ldSep(s, v, S, now) { if (!v || v.k !== 'ld') { s.ldT = null; return; } const t = (v.tm(F_cl(S.t, 0, v.d)) - v.D.td) / 1000; if (s.ldT != null && t > s.ldT && t - s.ldT < 20) for (const [q, b] of ldEvs(v.D)) if (s.ldT < q && t >= q) lvThud(s.c, s.out, now + 0.01, 0.6, b); if (s.ldT != null && s.ldT < 0 && t >= 0 && t < 20) filmBoom(s, now + 0.01); s.ldT = t; }
/* 每格呼叫(filmSndTick):把狀態送進混音 */
function lvSnd() {
  const s = FILM.snd, S = FILM.S, v = S.shots[S.i].voy, on = v && v.k === 'lv' && VOY.lv && VOY.lv.G, now = s.c.currentTime; ldSep(s, v, S, now); if (!on) { if (s.lv) { s.lv.master.gain.setTargetAtTime(0, now, 0.25); s.mus.gain.setTargetAtTime(0.55, now, 0.8); s.lvT = null; } return; }
  const T = (SOL.t - VOY.lv.t0) / 1000; if (T < -30 || (v.dive && S.t < v.d * 0.9)) return; if (!s.lv) s.lv = lvSndMake(s.c, s.out); const N = s.lv, d = v.mic === 'pad' ? SOL.cam.position.distanceTo(lvFrame(T).O) / VLM : 0, st = lvSndState(v.mic, T, d), set = (p, x, k = 0.07) => p.setTargetAtTime(x, now, k);
  set(N.master.gain, st.master); set(N.air.frequency, st.cut); for (const k of ['low', 'mid', 'crk', 'hi', 'wind']) set(N[k].gain, st[k]); set(s.mus.gain, 0.55 * (1 - 0.65 * st.duck), 0.4);
  if (s.lvT != null && T > s.lvT && T - s.lvT < 60) for (const [t, b] of lvSndEv()) if (s.lvT < t && T >= t) lvThud(s.c, s.out, now + 0.01, Math.exp(-VOY.lv.alt(T) / 8), b); s.lvT = T;
}
