/* voyage.js — 航程導覽:直接在太陽系模式裡走一趟任務。
 * 時間(SOL.t)與鏡頭都由播放進度算出來,整段是同一個連續鏡頭:離開地球 → 拉遠看太陽系 → 拉近飛掠行星 → 拉遠 …… → 今天。
 * 行星、衛星、軌道、探測器位置全部是太陽系模式原本的東西(JPL Horizons 星曆);film.js 提供字幕、數據、聲音、進度條,
 * 少數太陽系裡看不到的畫面(升空、金唱片)以一般鏡頭穿插。使用者隨時可以拖曳、縮放,放手後慢慢接回。
 *
 * 鏡頭用「焦點 A、朝向 Q、焦點在畫面的位置 q、距離、視角」描述,任兩個鏡頭之間都能連續內插(voyMix),距離跨 11 個數量級也不跳。
 *   近:voyClose — 探測器在前景,面向某個天體;遠:voyWide — 從外側往太陽看,看得到軌跡、目前位置與下一站。
 * 新增任務:先跑 scripts/solar/build_voyage_ephem.py <標籤>,再用 voyFilm() 寫一份行程。 */
const VOY = { tag: null, p: null, big: null, arcs: {}, E: {}, keep: null, site: {} }, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const vMs = (jd) => (jd - 2440587.5) * 864e5, VU = SOL_UNIT;

/* ---------- 合併星曆 ---------- */
/* 主星曆(數天一點)與密集片段(數十分鐘一點)合成一串不等距節點,再用 Hermite 內插:近距離準確,兩者交接處也平滑 */
function voyKnots(p, segs) {
  const K = [], jump = p.dt * 0.35; for (const s of segs) for (let i = 0; i < s.P.length / 3; i++) K.push([s.j0 + i * s.dt, s.P[i * 3], s.P[i * 3 + 2], -s.P[i * 3 + 1]]);
  for (let i = 0; i < p.n; i++) { const j = p.j0 + i * p.dt; if (segs.some((s) => j > s.j0 - jump && j < s.j0 + s.dt * (s.P.length / 3 - 1) + jump)) continue; K.push([j, p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]]); }
  K.sort((a, b) => a[0] - b[0]); const n = K.length, V = K.map((k, i) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)], h0 = k[0] - a[0], h1 = b[0] - k[0]; return [1, 2, 3].map((q) => (!h0 ? (b[q] - k[q]) / h1 : !h1 ? (k[q] - a[q]) / h0 : ((k[q] - a[q]) / h0 * h1 + (b[q] - k[q]) / h1 * h0) / (h0 + h1))); });
  return { K, V, n, last: 0 };
}
/* 等距片段的 Catmull-Rom 內插(黃道 → 場景軸向) */
function voyRel(s, jd, out) { const P = s.P, n = P.length / 3, f = (jd - s.j0) / s.dt; if (f < 0 || f > n - 1) return null; const i = Math.min(n - 2, Math.floor(f)), u = f - i, u2 = u * u, u3 = u2 * u, g = (j, k) => (j < 0 ? 2 * P[k] - P[3 + k] : j > n - 1 ? 2 * P[(n - 1) * 3 + k] - P[(n - 2) * 3 + k] : P[j * 3 + k]), q = [0, 1, 2].map((k) => { const a = g(i - 1, k), b = g(i, k), c = g(i + 1, k), d = g(i + 2, k); return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3); }); out[0] = q[0]; out[1] = q[2]; out[2] = -q[1]; return out; }
/* solProbeAt 先問這裡。行星附近 = 網站的行星位置 + JPL 的相對位置,飛掠距離才正確;離開後 0.9 天內平順接回日心星曆 */
function voyAt(p, jd, out) {
  const lv = VOY.lv; if (lv && p === VOY.p) { const ms = Math.round(vMs(jd)); if (ms >= lv.t0 - 6e5 && ms < lv.join) { const q = lv.pos((ms - lv.t0) / 1000), e = solPos('Earth', new Date(ms)); for (let k = 0; k < 3; k++) out[k] = q.getComponent(k) / AU_KM; out[0] += e.x; out[1] += e.y; out[2] += e.z; return out; } }   // 星曆開始之前:發射段的推算路徑
  for (const r of p.rel) { const a = r.a, end = a.j0 + a.dt * (a.P.length / 3 - 1); if (jd < a.j0 || jd > end) continue; if (!voyRel(r.b, jd, out)) voyRel(a, jd, out); const b = solPos(r.body, new Date(Math.round(vMs(jd)))); out[0] += b.x; out[1] += b.y; out[2] += b.z; const w = F_sm(Math.min(r.body === 'Earth' ? 1 : (jd - a.j0) / 0.9, (end - jd) / 0.9)); if (w < 1) { const q = voyHelio(p, jd, [0, 0, 0]); if (q) for (let k = 0; k < 3; k++) out[k] = F_mix(q[k], out[k], w); } return out; }
  return voyHelio(p, jd, out);
}
function voyHelio(p, jd, out) {
  const { K, V, n } = p.pre; if (jd < K[0][0] || jd > K[n - 1][0]) return null; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (K[m][0] <= jd) a = m; else b = m; }
  const h = K[b][0] - K[a][0], u = (jd - K[a][0]) / h, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = (u3 - 2 * u2 + u) * h, h01 = 3 * u2 - 2 * u3, h11 = (u3 - u2) * h; for (let q = 0; q < 3; q++) out[q] = h00 * K[a][q + 1] + h10 * V[a][q] + h01 * K[b][q + 1] + h11 * V[b][q]; return out;
}
async function voyLoad(tag) {
  const ent = SOL.byTag.get(tag), p = ent.p; if (!p.pre) { const j = await fetch(`data/voyage/${tag}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }); p.rel = j.rel; p.moons = j.moons || []; p.extra = j.extra || []; p.pre = voyKnots(p, j.segs); p.preSegs = j.segs.map((s) => [vMs(s.j0), vMs(s.j0 + s.dt * (s.P.length / 3 - 1))]); }
  if (!SOL.sel || SOL.sel.k !== tag) solSelectMission(tag); solEnsureModel(tag); for (let i = 0; i < 120 && !SOLM.inst[tag]; i++) await new Promise((r) => setTimeout(r, 100));
  /* 近距離飛掠的衛星:貼圖先載好 */
  const mo = (p.moons || []).map((m) => FX.byKey && FX.byKey.get(m.body)).filter(Boolean); mo.forEach(fxLoadMoonTex); for (let i = 0; i < 80 && mo.some((m) => !m.img); i++) await new Promise((r) => setTimeout(r, 100));
  VOY.tag = tag; VOY.p = p; VOY.lv = null; const o = VOY.site[tag], e = p.rel.find((r) => r.body === 'Earth'); if (o && e) lvBuild(o, e);
}
const vProbe = (ms) => { const q = solProbeAt(VOY.p, solJD(ms), [0, 0, 0]); return q ? V3(q[0] * VU, q[1] * VU, q[2] * VU) : V3(0, 0, 0); };
/* 衛星相對母行星的位置(場景單位)。有近距離飛掠資料的時段:探測器對行星 − 探測器對衛星,飛掠距離才正確;時段邊緣平順接回一般位置 */
function voyMoon(k, ms, out) {
  const p = VOY.p, m = p && p.moons && p.moons.find((x) => x.body === k); if (!m) return out; const jd = solJD(ms), a = m.a, end = a.j0 + a.dt * (a.P.length / 3 - 1); if (jd <= a.j0 || jd >= end) return out;
  const r = p.rel.find((x) => x.body === m.parent && jd >= x.a.j0 && jd <= x.a.j0 + x.a.dt * (x.a.P.length / 3 - 1)); if (!r) return out; const c = [0, 0, 0], q = [0, 0, 0]; if (!voyRel(r.b, jd, c)) voyRel(r.a, jd, c); if (!voyRel(m.b, jd, q)) voyRel(a, jd, q);
  return out.lerp(V3((c[0] - q[0]) * VU, (c[1] - q[1]) * VU, (c[2] - q[2]) * VU), F_sm(Math.min(jd - a.j0, end - jd) / 0.3));
}
const vLight = () => (vProbe(Date.now()).distanceTo(vBody('Earth', Date.now())) / VU * AU_KM / 299792.458 / 3600).toFixed(0);   // 訊號單程幾小時
/* 網站行星清單以外的小天體:位置 = 探測器 − JPL 相對位置(只在飛掠前後 8 天有資料,超出時停在邊界) */
const VOY_X = { Arrokoth: { zh: '阿羅科斯', en: 'Arrokoth', r: 17.5, make: () => voyArrokoth(), turn: 15.938 } };
const voyXRel = (k, ms) => { const x = VOY.p && (VOY.p.extra || []).find((e) => e.body === k); if (!x) return null; const jd = solJD(ms), a = x.a, end = a.j0 + a.dt * (a.P.length / 3 - 1), q = [0, 0, 0]; if (!voyRel(x.b, jd, q)) voyRel(a, F_cl(jd, a.j0 + 1e-6, end - 1e-6), q); return V3(q[0] * VU, q[1] * VU, q[2] * VU); };
const vDef = (k) => (VOY_X[k] ? [VOY_X[k].zh, VOY_X[k].en, k, 0, VOY_X[k].r] : solDef(k));
const vBody = (k, ms) => { if (k === 'Sun') return V3(0, 0, 0); if (VOY_X[k]) return vProbe(ms).sub(voyXRel(k, ms)); const mo = FX.byKey && FX.byKey.get(k); if (mo) { const d = new Date(ms), a = fxAccurate(mo, solJD(ms), d), r = a ? a.v.clone() : V3(0, 0, 0); return voyMoon(k, ms, r).add(vBody(mo.d[2], ms)); } const q = solPos(k, new Date(ms)); return V3(q.x * VU, q.y * VU, q.z * VU); };

/* 阿羅科斯:兩塊壓扁的天體輕輕黏在一起。大小依公開值(全長約 36 公里;大塊 21.6 × 20.1 × 9.4、小塊 15.4 × 13.8 × 9.8 公里),表面起伏與自轉相位為示意 */
function voyArrokoth() {
  const lobe = (a, b, c, x, seed, dent) => {
    const g = new THREE.SphereGeometry(1, 220, 140), P = g.attributes.position, C = [], v = V3(0, 0, 0), H = (x, y, z) => F_hash(x * 1.13 + y * 57.7 + z * 113.3 + seed), vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = F_sm(x - i), b = F_sm(y - j), c = F_sm(z - k), e = (q, r) => F_mix(H(i, j + q, k + r), H(i + 1, j + q, k + r), a); return F_mix(F_mix(e(0, 0), e(1, 0), b), F_mix(e(0, 1), e(1, 1), b), c) - 0.5; }, n = (p, f) => { let s = 0, w = 1; for (let o = 0; o < 4; o++) { s += w * vn(p.x * f + 31 + o * 7.3, p.y * f + 17, p.z * f + 53); f *= 2.13; w *= 0.5; } return s; };
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const d = v.clone(), k = 1 / Math.pow(Math.pow(Math.abs(d.x / 1), 2.3) + Math.pow(Math.abs(d.y / 1), 2.3) + Math.pow(Math.abs(d.z / 1), 2.3), 1 / 2.3); let h = 1 + n(d, 2.2) * 0.07 + n(d, 9) * 0.022, s = 0; for (const [dx, dy, dz, r, e] of dent) { const q = d.distanceTo(V3(dx, dy, dz).normalize()); if (q < r * 1.3) { const t = q / r; h -= e * (t < 1 ? 1 - t * t : 0) - e * 0.25 * Math.exp(-(((t - 1.05) / 0.12) ** 2)); s += t < 1 ? 0.16 * (1 - t) : 0; } } P.setXYZ(i, d.x * k * a * h + x, d.y * k * c * h, d.z * k * b * h); const m = 0.78 + n(d, 3.3) * 0.34 + n(d, 14) * 0.2 + s; const nk = Math.exp(-(((d.x * k * a + x - 1.9) / 1.7) ** 2)) * 0.55; C.push(0.3 * m + nk * 0.2, 0.138 * m + nk * 0.15, 0.08 * m + nk * 0.115); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  };
  const G = new THREE.Group(); G.add(lobe(10.8, 10.05, 4.7, -7.4, 2.3, [[-0.5, 1, 0.4, 0.2, 0.05], [0.1, 1, -0.6, 0.24, 0.05], [-0.3, 1, -0.2, 0.13, 0.04]]), lobe(7.7, 6.9, 4.9, 9.7, 6.1, [[0.35, 1, 0.25, 0.52, 0.16], [-0.45, 1, -0.5, 0.16, 0.05]])); return G;
}
/* 每格:小天體的位置、自轉與名稱標籤 */
function voyXDraw(ms, c) {
  const p = VOY.p; for (const x of p.extra || []) { const D = VOY_X[x.body]; let o = VOY.x && VOY.x[x.body]; if (!o) { VOY.x = VOY.x || {}; o = VOY.x[x.body] = D.make(); SOL.scene.add(o); o.lab = document.createElement('div'); o.lab.className = 'sol-lab'; SOL.el.querySelector('#solLabels').appendChild(o.lab); }
    const jd = solJD(ms), a = x.a, on = jd > a.j0 && jd < a.j0 + a.dt * (a.P.length / 3 - 1); o.visible = on; if (!on) { o.lab.style.display = 'none'; continue; } const b = vBody(x.body, ms); o.position.copy(b); o.scale.setScalar(VKM);
    /* 自轉軸 赤經 317.5°、赤緯 −24.9°;相位取飛掠時長軸橫向 */ const e = 23.4393 * D2R, ra = 317.5 * D2R, de = -24.9 * D2R, q = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], Y = V3(q[0], -q[1] * Math.sin(e) + q[2] * Math.cos(e), -(q[1] * Math.cos(e) + q[2] * Math.sin(e))).normalize(), r = voyXRel(x.body, vMs(x.tc) - 9e5).normalize(), X = Y.clone().cross(r).normalize(), Z = X.clone().cross(Y); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), (ms - vMs(x.tc)) / 36e5 / D.turn * 2 * Math.PI + 0.35));
    const s = b.clone().project(c), ok = s.z < 1 && Math.abs(s.x) < 1 && Math.abs(s.y) < 1; o.lab.style.display = ok ? '' : 'none'; if (ok) { o.lab.textContent = L(D.zh, D.en); o.lab.style.transform = `translate(${((s.x * 0.5 + 0.5) * innerWidth + 14).toFixed(1)}px,${((-s.y * 0.5 + 0.5) * innerHeight - 26).toFixed(1)}px)`; } }
}
const voyXClear = () => { for (const o of Object.values(VOY.x || {})) { SOL.scene.remove(o); o.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); o.lab.remove(); } VOY.x = null; };

/* ---------- 每次遭遇的固定參數 ---------- */
function voyEnc(k, tc, fmin = 15) {
  const h = 216e5, R = (vDef(k)[4] / AU_KM) * VU, rel = (t) => vBody(k, t).sub(vProbe(t)); let up = V3(0, 1, 0), sg = 1, fov = 24;
  if (tc) { up = rel(tc - h).cross(rel(tc + h)).normalize(); if (up.y < 0) { up.negate(); sg = -1; } const a = Math.asin(Math.min(0.98, (k === 'Saturn' ? 1.5 : 1) * R / rel(tc).length())); fov = F_cl(a * 2 * 57.3 / 0.6, fmin, 58); }
  return (VOY.E[k] = { k, tc, up, sg, fov, R });
}

/* ---------- 兩種基本鏡頭 ---------- */
const vFrame = (a, b) => { const r = a.clone().cross(b).normalize(), w = r.clone().cross(a); return new THREE.Matrix4().makeBasis(r, w, a.clone().negate()); };
const vAsp = () => innerWidth / innerHeight;
/* s:−1 接近、0 最近、+1 遠離。行星從一側滑到另一側,探測器往反方向走,交會時疊在行星前面 */
function voyClose(E, ms, s) {
  const pp = vProbe(ms), u = vBody(E.k, ms).sub(pp).normalize(), asp = vAsp(), fov = asp < 1 ? Math.min(66, E.fov * 1.35) : E.fov, ty = Math.tan(fov * Math.PI / 360), tx = ty * asp, X = asp < 1 ? 0.3 : 0.27, c = F_sm(1 - Math.abs(s));
  const px = E.tc ? -E.sg * s * X : E.k === 'Sun' ? 0.2 : 0.16, py = asp < 1 ? 0.06 : 0.1 - 0.06 * c, qx = E.tc ? E.sg * s * X * 0.85 : E.k === 'Sun' ? -0.22 : -0.2, qy = -0.16 - 0.1 * c;
  /* 行星大到塞滿畫面時,鏡頭抬向它的地平線:下方是星球表面,上方留一點天空 */
  const al = Math.asin(Math.min(0.999, E.R / vBody(E.k, ms).sub(pp).length())), th = E.k === 'Sun' ? 0 : F_st(0.55, 1.25, al / (fov * Math.PI / 360)) * Math.max(0, al - Math.atan(0.34 * ty));
  /* 遭遇時段以外:從邊界時刻的姿態做最小旋轉,避免行星方向剛好和「上」平行時畫面翻轉 */
  const edge = E.lim && (ms < E.lim[0] ? E.lim[0] : ms > E.lim[1] ? E.lim[1] : 0), ub = edge ? vBody(E.k, edge).sub(vProbe(edge)).normalize() : u, up = Math.abs(ub.dot(E.up)) > 0.995 ? V3(0, 0, 1) : E.up, Q = new THREE.Quaternion().setFromRotationMatrix(vFrame(ub, up).multiply(vFrame(V3(px * tx * Math.cos(th), py * ty * Math.cos(th) - Math.sin(th), -Math.cos(th)).normalize(), V3(0, 1, 0)).transpose())); if (edge) Q.premultiply(new THREE.Quaternion().setFromUnitVectors(ub, u));
  return { A: pp, Q, q: [qx, qy], dist: (solModelR(VOY.tag) || 6e-11) * ((VOY.site[VOY.tag] || {}).rs || 1) / (Math.min(ty, tx * 1.1) * (E.k === 'Sun' ? 0.42 : 0.34)), fov };
}
/* 從外側往太陽看:D = 方位,Rf = 要裝進畫面的半徑 */
function voyWide(o, ms) {
  const pp = vProbe(ms), asp = vAsp(), R = o.R(ms, pp), A = pp.clone().multiplyScalar(o.a ?? 0.38), D = o.D(ms, pp), dist = R * (o.z || 2.2) * (asp < 1 ? 1.75 : asp < 1.4 ? 1.2 : 1), m = new THREE.Matrix4().lookAt(D, V3(0, 0, 0), V3(0, 1, 0));
  return { A, Q: new THREE.Quaternion().setFromRotationMatrix(m), q: [0, asp < 1 ? 0.02 : 0.15], dist, fov: 42 };
}
/* 兩鏡頭內插。w:0 = a(近)、1 = b(遠)。中間有一大段距離什麼都不會變(行星太遠、探測器太小),快速帶過 */
function voyMix(a, b, w, near) {
  if (w <= 0) return a; if (w >= 1) return b; const x0 = Math.log(a.dist), x3 = Math.log(b.dist), x1 = Math.min(x0 + 4.2, x3), x2 = F_cl(Math.log(Math.max(1e-12, near * 0.12)), x1, x3), K = [[0, x0], [0.3, x1], [0.42, x2], [1, x3]];
  let i = 0; while (i < 2 && w > K[i + 1][0]) i++; const x = F_mix(K[i][1], K[i + 1][1], (w - K[i][0]) / (K[i + 1][0] - K[i][0])), dist = Math.exp(x), f = F_cl((dist - a.dist) / (b.dist - a.dist)), r = F_sm((w - 0.2) / 0.78);
  return { A: a.A.clone().lerp(b.A, f), Q: a.Q.clone().slerp(b.Q, r), q: [F_mix(a.q[0], b.q[0], r), F_mix(a.q[1], b.q[1], r)], dist, fov: F_mix(a.fov, b.fov, r) };
}

/* ---------- 行程 → 鏡頭清單 ---------- */
/* 字幕讀得完:依目前語言的字數(中文每秒 7 字、英文每秒 19 個字母,再加 0.8 秒),時間不夠的幕自動放慢,最多 1.5 倍 */
const voyNeed = (c, zh) => { const n = [c[2], c[4]].reduce((s, x) => s + (x ? x[zh ? 0 : 1].length : 0), 0); return n / (zh ? 7 : 19) + 0.8; };
const voyPace = (s) => { let k = 1; for (const c of s.caps || []) k = Math.max(k, voyNeed(c, lang !== 'en') / ((c[1] - c[0]) * s.d)); return { ...s, d: +(s.d * Math.min(1.5, k)).toFixed(2) }; };
/* 時間曲線:兩端是慢速 r0 / r1(毫秒/秒),中間加速到剛好走完 */
function voyRamp(t0, t1, d, r0, r1, a = 0.14, b = 0.2) {
  const n = 240, F = [0], g = (u) => F_sm((u - a * 0.4) / 0.26) * F_sm((1 - b * 0.35 - u) / 0.3), base = (u) => F_mix(r0, r1, u); let W = 0, B = 0; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; W += g(u); B += base(u); } W *= d / n; B *= d / n; const P = Math.max(0, (t1 - t0 - B) / W);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; F.push(F[i] + (base(u) + P * g(u)) * d / n); } const k = (t1 - t0) / F[n]; return (t) => { const x = F_cl(t / d) * n, i = Math.min(n - 1, Math.floor(x)); return t0 + F_mix(F[i], F[i + 1], x - i) * k; };
}
function voyShots(tag, plan) {
  VOY.E = {}; const ev = evList(tag), find = (k, near) => { const e = ev.find((x) => x.body === k && x.type === 'flyby'), t0 = near ? Date.parse(near) : evMs(e); let b = t0, bd = 1e9; for (let h = -240; h <= 240; h += 4) { const t = t0 + h * 6e4, d = vBody(k, t).distanceTo(vProbe(t)); if (d < bd) { bd = d; b = t; } } return b; };
  const L0 = plan.map((s) => (s.k ? voyPace(s) : s)), start = VOY.lv ? VOY.lv.t0 + (LV_T.pmj + 90) * 1000 : VOY.p.preSegs[0][0] + 24e5, now = Date.now(); let t = start;
  /* 先決定每段的起訖時間 */
  for (const s of L0) { if (!s.k) continue; if (s.k === 'out') { s.E = voyEnc(s.body, 0); s.t0 = t; s.t1 = t = start + s.days * 864e5; s.E.lim = [s.t0, s.t1]; } else if (s.k === 'fly') { s.tc = find(s.body, s.near); s.E = voyEnc(s.body, s.tc, s.fmin); const [h0, h1] = [].concat(s.H, s.H); s.t0 = s.tc - h0 * 36e5; s.t1 = t = s.tc + h1 * 36e5; s.E.lim = [s.t0, s.t1]; } else if (s.k === 'rec' || s.k === 'look') { s.E = voyEnc(s.k === 'look' ? 'Earth' : 'Sun', 0); s.t0 = t = Date.parse(s.date); s.t1 = s.t0 + s.d * 1000; } else if (s.k === 'now') { s.E = voyEnc('Sun', 0); s.t0 = s.t1 = s.date ? Date.parse(s.date) : now; } }
  L0.forEach((s, i) => { if (s.k !== 'cruise' && s.k !== 'leave' && s.k !== 'hop') return; const a = L0.slice(0, i).reverse().find((x) => x.k), b = L0.slice(i + 1).find((x) => x.k); s.A = a; s.B = b; s.t0 = s.from ? Date.parse(s.from) : a.t1; s.t1 = s.to ? Date.parse(s.to) : b.t0; });
  /* 時間曲線 */
  for (const s of L0) { if (!s.k) continue; const d = s.d; if (s.k === 'out') { const a = s.lead * 36e5, k = Math.log((s.t1 - s.t0 + a) / a) / d; s.tm = (x) => s.t0 - a + a * Math.exp(k * F_cl(x, 0, d)); s.r1 = k * (s.t1 - s.t0 + a); } else if (s.k === 'fly' && Array.isArray(s.H)) {   // 前後不等長:時間 = 最近時刻 + τ·sinh(κx),天體方向的轉速全程差不多,最近點自然變慢
      const rl = (t) => vProbe(t).sub(vBody(s.body, t)), dm = rl(s.tc).length(), ta = dm / (rl(s.tc + 3e4).sub(rl(s.tc - 3e4)).length() / 6e4), a0 = Math.asinh((s.tc - s.t0) / ta), a1 = Math.asinh((s.t1 - s.tc) / ta), kp = (a0 + a1) / d, am = Math.max(a0, a1); s.tm = (x) => s.tc + ta * Math.sinh(kp * F_cl(x, 0, d) - a0); s.r0 = kp * Math.hypot(s.tc - s.t0, ta); s.r1 = kp * Math.hypot(s.t1 - s.tc, ta); s.q = (x) => (kp * F_cl(x, 0, d) - a0) / am;
    } else if (s.k === 'fly') { const rel = vProbe(s.tc + 6e5).sub(vBody(s.body, s.tc + 6e5)).normalize(), rel0 = vProbe(s.tc - 6e5).sub(vBody(s.body, s.tc - 6e5)).normalize(), wmax = rel.angleTo(rel0) / 20 * 60, c = F_cl(0.42 / (wmax * 2 * s.H / d) * 1.0, 0.07, 0.42), H = s.H * 36e5;   // 最近點時行星方向每秒最多轉約 24 度
     s.tm = (x) => { const q = F_cl(x / d) * 2 - 1; return s.tc + H * (c * q + (1 - c) * q * q * q); }; s.r0 = s.r1 = H * (3 - 2 * c) * 2 / d; } else if (s.k === 'rec' || s.k === 'look') { s.r0 = s.r1 = 1000; s.tm = (x) => s.t0 + x * 1000; } else if (s.k === 'now') { s.r0 = 1000; s.tm = s.date ? (x) => s.t0 + x * 1000 : () => Date.now(); } else if (s.k === 'lv') lvTime(s, L0); }
  const still = (x) => x.k === 'now' || x.k === 'rec' || x.k === 'look'; for (const s of L0) if (s.k === 'hop') s.tm = voyRamp(s.t0, s.t1, s.d, s.A.r1, s.B.r0, 0, 0);
  for (const s of L0) if (s.k === 'cruise' || s.k === 'leave') { const r0 = s.from ? s.rate : still(s.A) ? 864e5 : s.A.r1, r1 = s.to ? s.rate : still(s.B) ? 864e5 : s.B.r0; s.tm = voyRamp(s.t0, s.t1, s.d, r0, r1, s.from ? 0 : 0.14, s.to ? 0 : 0.2); }
  /* 遠景取景:看得到太陽、探測器、下一站 */
  const out = (p) => { const v = p.clone(); v.y = 0; return v.normalize(); };
  for (const s of L0) if (s.k === 'cruise' || s.k === 'leave') {
    if (s.k === 'cruise') { const P0 = vProbe(s.t0), P1 = vProbe(s.t1), mid = out(P0.clone().normalize().add(P1.clone().normalize())), R0 = P0.length(), R1 = P1.length(), el = s.el ?? 0.62; s.W = { R: (ms) => Math.max(R0, R1, 0) * 1.0 + 0.6, D: (ms) => { const a = ((ms - s.t0) / (s.t1 - s.t0) - 0.5) * 0.5, v = mid.clone().applyAxisAngle(V3(0, 1, 0), a); return V3(v.x * Math.cos(el), Math.sin(el), v.z * Math.cos(el)); }, z: s.z || 1.7 }; }
    else { const P1 = vProbe(Math.min(now, L0[L0.length - 1].t1 || now)).normalize(), side = V3(0, 1, 0).cross(P1).normalize(); s.W = { R: (ms, pp) => pp.length() * 1.02 + 2, a: 0.46, D: (ms) => { const u = F_cl((ms - s.t0) / (L0[L0.length - 1].t1 - s.t0)); return P1.clone().multiplyScalar(0.62).addScaledVector(side, 0.95 - 0.25 * u).addScaledVector(V3(0, 1, 0), 0.62).normalize(); }, z: 1.55 }; }
  }
  /* 飛掠時的「上」可以是軌道面法線的任一側:選拉近、拉遠時轉動較少的那一側 */
  L0.forEach((s, i) => { if (s.k !== 'fly') return; const a0 = L0[i - 1], b0 = L0[i + 1], near = a0 && a0.k === 'hop' ? null : L0.slice(0, i).reverse().find((x) => x.W), far = b0 && b0.k === 'hop' ? null : L0.slice(i + 1).find((x) => x.W), pv = a0 && a0.k === 'hop' ? voyNear(a0.A, s.t0, 1).Q : near ? voyWide(near.W, s.t0 - 3e9).Q : null, cost = () => Math.max(pv ? voyNear(s, s.t0, -1).Q.angleTo(pv) : 0, far ? voyNear(s, s.t1, 1).Q.angleTo(voyWide(far.W, s.t1 + 3e9).Q) : 0), a = cost(); s.E.up.negate(); s.E.sg *= -1; if (cost() > a) { s.E.up.negate(); s.E.sg *= -1; } });
  voyTracks(L0);
  return L0.map((s) => { if (!s.k) return s; const sh = { set: 'solar', d: s.d, via: s.via || 'cut', vd: s.vd, tm: s.tm, m: [s.tm(0), s.tm(s.d)], caps: s.caps, ch: s.ch, at: s.at, title: s.title, endcard: s.endcard, mus: s.mus, snd: s.snd, voy: s, body: s.body }; return sh; });
}
/* 某一幕第 x 秒的鏡頭 */
const voyNear = (s, ms, sd) => (s.k === 'rec' ? voyRec(s, ms, sd < 0 ? 0 : s.d) : voyClose(s.E, ms, s.q ? s.q(sd < 0 ? 0 : s.d) : sd));
function voyPose(s, x, ms = Math.round(s.tm(x))) {   // ms 由 voyDraw 傳入:一格之內只能讀一次時間,「現在」那幕讀兩次會差 1 毫秒 = 探測器跳 15 公尺
  if (s.k === 'lv') return lvPose(s, x, ms);
  if (s.k === 'fly') return voyClose(s.E, ms, s.q ? s.q(x) : F_cl(x / s.d) * 2 - 1); if (s.k === 'hop') return voyBlend(voyNear(s.A, ms, 1), voyNear(s.B, ms, -1), F_sm(x / s.d)); if (s.k === 'look') return voyLook(s, ms, x); if (s.k === 'out') return voyClose(s.E, ms, 1); if (s.k === 'rec') return voyRec(s, ms, x);
  if (s.k === 'now') { const P = voyClose(s.E, ms, -1), k = F_sm((x - s.d * 0.42) / (s.d * 0.5)); return k ? voyBlend(P, voyNative(P), k) : P; }
  const W = voyWide(s.W, ms), a = s.dOut ?? 5.6, b = s.dIn ?? 6.4, near = (k) => vBody(k, ms).distanceTo(vProbe(ms));
  if (!s.from && x < a) return voyMix(voyNear(s.A, ms, 1), W, F_sm(x / a), near(s.A.E.k));
  if (!s.to && x > s.d - b) return voyMix(voyNear(s.B, ms, -1), W, F_sm((s.d - x) / b), Math.min(near(s.B.E.k), 0.4));
  return W;
}
/* 兩個遠近差不多的姿態之間直接內插 */
const voyBlend = (a, b, k) => ({ A: a.A.clone().lerp(b.A, k), Q: a.Q.clone().slerp(b.Q, k), q: [F_mix(a.q[0], b.q[0], k), F_mix(a.q[1], b.q[1], k)], dist: Math.exp(F_mix(Math.log(a.dist), Math.log(b.dist), k)), fov: F_mix(a.fov, b.fov, k) });
/* 回頭看:先看到探測器,再像望遠鏡一樣慢慢放大到地球,最後退回來(z = 放大後的視角) */
function voyLook(s, ms, x) {
  const u = x / s.d, P = voyClose(s.E, ms, 1), k = F_st(0.16, 0.5, u) * (1 - F_st(0.84, 1, u)); if (!k) return P; const f = Math.exp(F_mix(Math.log(P.fov), Math.log(s.z || 3), k)), g = Math.tan(P.fov * Math.PI / 360) / Math.tan(f * Math.PI / 360), up = V3(0, 1, 0).applyQuaternion(P.Q), Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(vProbe(ms), vBody('Earth', ms), up));
  return { A: P.A, Q: P.Q.clone().slerp(Q, k), q: P.q.map((z) => z * g), dist: P.dist, fov: f };
}
/* 太陽系模式自己的取景(目標置中、上方 = 黃道北、45 度視角):結尾停在這個姿態,交還控制時畫面完全一樣 */
function voyNative(P) { const f = V3(0, 0, -1).applyQuaternion(P.Q), el = Math.asin(F_cl(-f.y, -1, 1)), az = Math.atan2(-f.z, -f.x), e = F_cl(el, -1.2, 1.2), d = V3(Math.cos(e) * Math.cos(az), Math.sin(e), Math.cos(e) * Math.sin(az)); return { A: P.A, Q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(d, V3(0, 0, 0), V3(0, 1, 0))), q: [0, 0], dist: P.dist * Math.tan(P.fov * Math.PI / 360) / Math.tan(Math.PI / 8) * 1.15, fov: 45 }; }
/* 靠近探測器側面的金唱片:R = 模型上唱片的位置與朝向(模型座標,公尺) */
function voyRec(s, ms, x) {
  const u = F_cl(x / s.d), pp = vProbe(ms), root = SOLM.inst[VOY.tag], ea = vBody('Earth', ms).sub(pp).normalize(), q = new THREE.Quaternion().setFromUnitVectors(root ? root.userData.axis : V3(0, 1, 0), ea), R = VOY.rec, n = V3(...R.n).applyQuaternion(q), c = pp.clone().addScaledVector(V3(...R.p).applyQuaternion(q), VLM), up = ea.clone().negate(), side = up.clone().cross(n).normalize(), a = F_mix(0.75, -0.25, F_sm(u)), d = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).addScaledVector(up, 0.12).normalize();
  return { A: c, Q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(d, V3(0, 0, 0), up)), q: [0, 0.04], dist: F_mix(R.d * 1.9, R.d, F_sm(u)) * VLM * (vAsp() < 1 ? 1.7 : 1), fov: 34 };
}

/* ---------- 軌跡線 ---------- */
/* 固定像素寬的線:每段一個四邊形,在 shader 裡先切掉鏡頭後面的部分,所以線從鏡頭旁邊經過也不會變形 */
function voyLine(P, w) {
  const n = P.length - 1, G = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 3), m = new Float32Array(n * 2), m0 = P[0][0], m1 = P[n][0] - m0; for (let i = 0; i < n; i++) { a.set(P[i].slice(1), i * 3); b.set(P[i + 1].slice(1), i * 3); m[i * 2] = (P[i][0] - m0) / m1; m[i * 2 + 1] = (P[i + 1][0] - m0) / m1; }
  G.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); G.setIndex([0, 1, 2, 1, 3, 2]); G.setAttribute('a', new THREE.InstancedBufferAttribute(a, 3)); G.setAttribute('b', new THREE.InstancedBufferAttribute(b, 3)); G.setAttribute('mm', new THREE.InstancedBufferAttribute(m, 2)); G.instanceCount = n;
  const u = { w: { value: w }, res: { value: new THREE.Vector2(1, 1) }, m: { value: 0 }, op: { value: 1 }, nr: { value: 1e-6 }, pc: { value: V3(0, 0, 0) }, oc: { value: new THREE.Vector4(0, 0, 0, 0) }, c0: { value: new THREE.Color(1.5, 0.86, 0.26) }, c1: { value: new THREE.Color(0.10, 0.17, 0.36) } };
  const M = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: F_LD.vp + 'attribute vec3 a,b;attribute vec2 mm;uniform float w,nr;uniform vec2 res;varying float vm;varying vec3 vp;void main(){vec4 A=modelViewMatrix*vec4(a,1.),B=modelViewMatrix*vec4(b,1.);vec2 t=mm;if(A.z>-nr&&B.z>-nr){gl_Position=vec4(2.,2.,2.,1.);return;}if(A.z>-nr){float k=(-nr-A.z)/(B.z-A.z);A=mix(A,B,k);t.x=mix(t.x,t.y,k);}else if(B.z>-nr){float k=(-nr-B.z)/(A.z-B.z);B=mix(B,A,k);t.y=mix(t.y,t.x,k);}vec4 p=projectionMatrix*A,q=projectionMatrix*B;vec2 d=(q.xy/q.w-p.xy/p.w)*res;d=length(d)>1e-5?normalize(d):vec2(1.,0.);vec4 g=mix(p,q,position.x);g.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.5)*w/res*g.w;gl_Position=g;vm=mix(t.x,t.y,position.x);vp=mix(A.xyz,B.xyz,position.x);' + F_LD.v + '}', fragmentShader: F_LD.fp + 'uniform float m,op;uniform vec4 oc;uniform vec3 c0,c1,pc;varying float vm;varying vec3 vp;void main(){' + F_LD.f + 'if(oc.w>0.){vec3 d=normalize(vp);float b=dot(d,oc.xyz);if(dot(oc.xyz,oc.xyz)-b*b<oc.w*oc.w&&length(vp)>b)discard;}float p=step(vm,m),h=smoothstep(pc.z*.7,pc.z*1.2+.001,distance(gl_FragCoord.xy,pc.xy));gl_FragColor=vec4(mix(c1,c0,p),mix(.75,1.,p)*op*h);gl_FragColor=linearToOutputTexel(gl_FragColor);}' }));
  M.frustumCulled = false; M.renderOrder = 3; M.u = u; M.at = (x) => { u.m.value = (x - m0) / m1; u.res.value.set(innerWidth, innerHeight); }; return M;
}
function voyTracks(L0) {
  voyClear(); const pre = VOY.p.pre, end = Date.now(), P = [], add = (ms) => { const a = vProbe(ms); P.push([ms, a.x, a.y, a.z]); }; for (let i = 0; i < pre.n - 1; i++) { const a = pre.K[i][0], h = pre.K[i + 1][0] - a; if (vMs(a) > end) break; if (h < 0.5) { if (i % 8 === 0) add(vMs(a)); } else for (let k = 0; k < 4; k++) if (vMs(a + h * k / 4) < end) add(vMs(a + h * k / 4)); } add(end);
  VOY.big = voyLine(P, 2.4); SOL.scene.add(VOY.big);
}
const vLineSet = (t, op, pc, nr) => { t.visible = op > 0.01; t.u.op.value = op; t.u.pc.value.copy(pc); t.u.nr.value = nr; };
function voyClear() { voyXClear(); if (VOY.hz) { const b = SOL.bodies.find((x) => x.def[2] === 'Pluto'); if (b && b.fxShell) { b.fxShell.material.uniforms.uRs.value = VOY.hz[0]; b.fxShell.material.uniforms.uK.value = VOY.hz[1]; } VOY.hz = null; } for (const t of [VOY.big, ...Object.values(VOY.arcs).map((a) => a.t)]) if (t) { SOL.scene.remove(t); t.geometry.dispose(); t.material.dispose(); } VOY.big = null; VOY.arcs = {}; if (VOY.blue) { SOL.scene.remove(VOY.blue); VOY.blue.material.dispose(); VOY.blue = null; } if (VOY.pip) { SOL.scene.remove(VOY.pip); VOY.pip.material.dispose(); VOY.pip = null; } }

/* ---------- 畫一格 ---------- */
FILM.defs.solar = () => ({ scene: SOL.scene, solar: true, noEnv: true, reset() {}, all: [], M: {} });
function voyDraw(sh, x) {
  const S = FILM.S, s = sh.voy, c = SOL.cam, v = SOL.view, X = F_cl(x, 0, s.d), ms = Math.round(s.tm(X)), P = voyPose(s, X, ms), W = SOL.r.domElement.width, H = SOL.r.domElement.height, L1 = s.k === 'lv', T = L1 ? (ms - VOY.lv.t0) / 1000 : 0;
  /* nat = 1:和太陽系模式原本的畫面完全相同(開頭從使用者的畫面接手、結尾交還) */
  const nat = s.dive ? 1 - F_st(0.1, 1.8, x) : s.k === 'now' ? F_st(s.d - 3.4, s.d - 0.5, x) : 0; S.nat = nat;
  /* 使用者的旋轉與縮放:繞著焦點 */
  if (S.look[0] || S.look[1] || S.zoom !== 1) { const up = V3(0, 1, 0).applyQuaternion(P.Q), ri = V3(1, 0, 0).applyQuaternion(P.Q); P.Q = new THREE.Quaternion().setFromAxisAngle(up, S.look[0] * 3).multiply(new THREE.Quaternion().setFromAxisAngle(ri, S.look[1] * 2.2)).multiply(P.Q); P.dist *= S.zoom; }
  const sk = L1 && s.shake ? (typeof s.shake === 'function' ? s.shake(T) : s.shake) : 0, wob = (L1 ? 0.0012 : P.dist < 1e-9 ? 0.004 : 0.0015) * (1 - nat), j = (n) => F_wob(S.T * 0.3, n) * wob + (sk ? (F_wob(S.T * 9, n * 3) * 0.0011 + (F_hash(Math.floor(S.T * 24) + n) - 0.5) * 0.0011) * sk : 0); if (wob || sk) P.Q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(j(1), j(2), j(3) * 0.6)));
  const asp = vAsp(), ty = Math.tan(P.fov * Math.PI / 360), tx = ty * asp, off = V3(P.q[0] * tx, P.q[1] * ty, -1).applyQuaternion(P.Q).multiplyScalar(P.dist);
  SOL.t = ms; v.target.copy(P.A); v.dist = P.dist; c.fov = P.fov; c.aspect = asp; c.up.set(0, 1, 0); c.position.copy(P.A).sub(off); c.quaternion.copy(P.Q); c.near = P.dist * 0.002; c.far = 1e5; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  const wide = F_st(-5.5, -1.2, Math.log(P.dist)), low = L1 && !s.coast && c.position.distanceTo(vBody('Earth', ms)) / VKM - V_RE < 3000;   // 大氣裡看不到其他天體
  if (typeof COM !== 'undefined' && COM.root) COM.root.visible = nat > 0;
  SOL.voyMix = nat; SOL.cinema = low ? { on: true, noCom: true, tag: VOY.tag, noLab: true, orb: 0, belt: 0 } : { on: false, noCom: nat === 0 }; if (VOY.lastT !== ms || VOY.lastD !== P.dist) solSync(false); VOY.lastT = ms; VOY.lastD = P.dist; solModelsFrame(); solFadeLines(); SOL.stars.position.copy(c.position);
  /* 遠景:太陽要是最亮的點,探測器用光點標出 */
  if (wide > 0.01) SOL.glow.scale.setScalar(Math.max(SOL.glow.scale.x, c.position.length() * ty * 0.1 * wide * (1 - nat)));
  if (!VOY.pip) { VOY.pip = fGlow(0xffd9a0, 1, 2.4); VOY.pip.renderOrder = 5; SOL.scene.add(VOY.pip); } VOY.pip.visible = wide > 0.02 && nat < 1 && VOY.p.on; VOY.pip.material.opacity = wide * (1 - nat); VOY.pip.position.copy(VOY.p.pos); VOY.pip.scale.setScalar(c.position.distanceTo(VOY.p.pos) * ty * 0.05);
  if (wide < 0.03 && nat < 0.5) SOL.trails.visible = false;   // 近景不畫任何探測器的軌跡線
  /* 逆光回看冥王星:陽光穿過大氣,薄霧亮成一圈(新視野號離開時拍到的樣子) */
  { const b = SOL.bodies.find((x) => x.def[2] === 'Pluto'), sh2 = b && b.fxShell; if (sh2) { const U = sh2.material.uniforms, z = VOY.hz || (VOY.hz = [U.uRs.value, U.uK.value]), f = s.body === 'Pluto' ? F_st(0.35, 0.92, b.pos.clone().sub(c.position).normalize().dot(b.pos.clone().negate().normalize())) * (1 - nat) : 0; U.uRs.value = F_mix(z[0], 1.075, f); U.uK.value = F_mix(z[1], 2.6, f); sh2.scale.setScalar(solBodyR(b.def) * U.uRs.value); } }
  /* 回頭看地球:放大之後替那個點加一圈淡藍光,才認得出來 */
  if (s.k === 'look') { if (!VOY.blue) { VOY.blue = fGlow(0x7fb2ff, 1, 1.6); VOY.blue.renderOrder = 5; SOL.scene.add(VOY.blue); } const e = vBody('Earth', ms); VOY.blue.position.copy(e); VOY.blue.scale.setScalar(c.position.distanceTo(e) * ty * 0.05); VOY.blue.material.opacity = 0.9 * F_st(12, 5, P.fov); } if (VOY.blue) VOY.blue.visible = s.k === 'look' && P.fov < 12;
  /* 自己的軌跡只在拉遠時畫 */
  const pr = VOY.p.pos.clone().project(c), pc = V3((pr.x * 0.5 + 0.5) * W, (pr.y * 0.5 + 0.5) * H, H * 0.008), kz = P.dist < 1e-2 ? 1 / P.dist : 1; vLineSet(VOY.big, wide * (1 - nat), pc, P.dist * kz * 0.01); VOY.big.at(ms);
  if (VOY.lv && VOY.lv.G) lvUpdate(ms, c, kz); voyXDraw(ms, c);
  /* 近距離時整個場景放大再畫(理由見 solRender) */
  const k = kz, A = P.A, pos = c.position.clone(); if (k !== 1) { SOL.scene.position.copy(A).multiplyScalar(-k); SOL.scene.scale.setScalar(k); c.position.sub(A).multiplyScalar(k); c.near *= k; c.far *= k; c.updateProjectionMatrix(); c.updateMatrixWorld(true); } SOL.scene.updateMatrixWorld(true);
  const am = VOY.amb || (VOY.amb = SOL.scene.children.find((o) => o.isAmbientLight)), a0 = am.intensity; if (s.k === 'rec') am.intensity = a0 + 0.9 * F_sm(x / 1.5) * F_sm((s.d - x) / 1.5);   // 金唱片特寫:補一點光才看得清刻紋
  SOL.r.setRenderTarget(null); SOL.r.setClearColor(0, 1); SOL.r.render(SOL.scene, c); am.intensity = a0;
  if (k !== 1) { SOL.scene.position.set(0, 0, 0); SOL.scene.scale.setScalar(1); SOL.scene.updateMatrixWorld(true); c.position.copy(pos); c.near = P.dist * 0.002; c.far = 1e5; c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
}
/* 預先試畫一格(編譯 shader、上傳貼圖):只畫左下角一小塊,畫完放回原狀態並立刻重畫眼前的畫面,使用者看不到 */
function voyWarm(i) {
  const S = FILM.S, v = SOL.view, c = SOL.cam, r = SOL.r, k = { t: SOL.t, d: v.dist, g: v.target.clone(), p: c.position.clone(), q: c.quaternion.clone(), f: c.fov, n: c.near, r: c.far };
  r.setScissorTest(true); r.setScissor(0, 0, 48, 32); voyDraw(S.shots[i], S.shots[i].d * 0.55); r.setScissorTest(false);
  SOL.t = k.t; v.dist = k.d; v.target.copy(k.g); c.position.copy(k.p); c.quaternion.copy(k.q); c.fov = k.f; c.near = k.n; c.far = k.r; c.updateProjectionMatrix(); c.updateMatrixWorld(true); VOY.lastT = null; if (S.wait) voyIdle(); solRender();
}
/* 等待載入時:太陽系模式照常運作 */
function voyIdle() { for (const o of Object.values(VOY.x || {})) { o.visible = false; o.lab.style.display = 'none'; } SOL.cinema = null; SOL.voyMix = null; for (const x of [VOY.big, VOY.pip, VOY.blue, ...((VOY.lv && VOY.lv.G && VOY.lv.G.all) || [])]) if (x) x.visible = false; if (typeof COM !== 'undefined' && COM.root) COM.root.visible = true; if (VOY.lv && VOY.lv.G) lvRest(); solSync(true); }
/* 目前是不是在太陽系裡(solFrame 用來決定要不要排標籤) */
const voyOn = () => { const S = FILM.S; return !!(FILM.on && S && !S.wait && S.def.solar && S.shots[S.i].set === 'solar'); };
function voyEnter() { VOY.keep = { t: SOL.t, playing: SOL.playing, speed: SOL.speed, az: SOL.view.az, el: SOL.view.el, dist: SOL.view.dist, target: SOL.view.target.clone(), follow: SOL.view.follow }; }
/* 正式開始前一刻:記下使用者眼前的鏡頭,第一幕從這裡出發 */
function voyFrom() { const c = SOL.cam, v = SOL.view; Object.assign(VOY.keep, { t: SOL.t, az: v.az, el: v.el, dist: v.dist, target: v.target.clone() }); VOY.from = { A: v.target.clone(), Q: c.quaternion.clone(), q: [0, 0], dist: v.dist, fov: 45, t: SOL.t }; SOL.playing = false; }
/* 離開:stay = 停在現在這個時間與角度,交還給使用者 */
function voyLeave(stay) {
  const v = SOL.view, k = VOY.keep, c = SOL.cam; voyClear(); lvClear(); SOL.cinema = null; SOL.voyMix = null; VOY.lastT = null; if (typeof COM !== 'undefined' && COM.root) COM.root.visible = true; if (!k) return; VOY.keep = null; c.up.set(0, 1, 0);
  if (stay) { const near = v.dist < 1e-3, p = near ? VOY.p.pos : v.target, d = c.position.clone().sub(p), r = d.length(); v.follow = near ? { t: 'p', k: VOY.tag } : { t: 'custom', custom: v.target.clone() }; v.target.copy(p); v.dist = r; v.el = Math.asin(F_cl(d.y / r, -1, 1)); v.az = Math.atan2(d.z, d.x); v.prevKey = ''; v.zGoal = null; v.fly = null; v.spin = false; v.snap = near; SOL.playing = true; SOL.speed = stay === 'end' || Math.abs(SOL.t - Date.now()) < 864e5 ? 1 : near ? 3600 : 864000; }
  else { SOL.t = Date.now(); SOL.playing = true; SOL.speed = 1; Object.assign(v, { az: k.az, el: k.el, dist: k.dist, follow: k.follow, fly: null, spin: false, zGoal: null }); v.target.copy(k.target); v.snap = true; }
  SOL.last = 0; solRebuildOrbits(); solUi(); solSync(true);
}
/* 停在這裡(按鈕、播完、或使用者去點別的東西):不回劇場、不還原畫面 */
function voyQuit(silent) { const S = FILM.S; if (!S || !S.def.solar) return; if (typeof TH !== 'undefined') { clearInterval(TH.watch); TH.sol = false; } solTheatreCancel(); if (S.wait || (S.shots[S.i].voy || {}).k === 'lv') { filmStop(silent); return; } S.stay = (S.shots[S.i].voy || {}).k === 'now' ? 'end' : true; filmStop(silent); }   // 已結束的任務停在結束那一刻,時間照 1 倍速走
/* 播放列上的文字:日期與時間流速 */
function voyNow() {
  const S = FILM.S, s = S.shots[S.i].voy; if (!s) return ''; const ms = s.tm(F_cl(S.t, 0, s.d)), d = new Date(ms), r = s.k === 'now' && !s.date ? 1 : Math.abs(s.tm(Math.min(s.d, S.t + 0.2)) - s.tm(Math.max(0, S.t - 0.2))) / (Math.min(s.d, S.t + 0.2) - Math.max(0, S.t - 0.2)) / 1000, z = (n) => String(n).padStart(2, '0');
  const day = `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())}`, hm = r < 40000 ? ` ${z(d.getUTCHours())}:${z(d.getUTCMinutes())}` + (r < 400 ? ':' + z(d.getUTCSeconds()) : '') + ' UTC' : '';
  const sp = s.k === 'now' && !s.date ? L('即時', 'Live') : r < 1.5 ? L('實際速度', 'Real time') : r < 90 ? L(`${Math.round(r)} 倍速`, `${Math.round(r)}× speed`) : r < 5400 ? L(`每秒 ${Math.round(r / 60)} 分鐘`, `${Math.round(r / 60)} min per second`) : r < 1.3e5 ? L(`每秒 ${(r / 3600).toFixed(r < 36000 ? 1 : 0)} 小時`, `${(r / 3600).toFixed(r < 36000 ? 1 : 0)} h per second`) : r < 86400 * 400 ? L(`每秒 ${Math.round(r / 86400)} 天`, `${Math.round(r / 86400)} days per second`) : L(`每秒 ${(r / 31557600).toFixed(1)} 年`, `${(r / 31557600).toFixed(1)} years per second`); return `${day}${hm} · ${sp}`;
}
const voyFilm = (tag, zh, en, need, plan) => { FILM.films[tag] = { name: [zh, en], solar: true, need, pre: () => voyLoad(tag), make: () => voyShots(tag, plan()), ready: () => (VOY.site[tag] ? lvStage(VOY.site[tag]) : null) }; };

/* ---------- 旅行者 2 號 ---------- */
VOY.rec = { p: [0.94, -3.44, -4.25], n: [1, 0, 0], d: 1.35 };   // NASA 模型側面的金唱片(公尺)
VOY.site['1977-076'] = { launch: '1977-08-20T14:29:00Z', lat: 28.5833, lon: -80.5829 };   // 卡納維爾角 41 號發射台
voyFilm('1977-076', '旅行者 2 號', 'Voyager 2', ['f_t3_srb', 'f_t3_s1', 'f_t3_s2', 'f_t3_shr', 'f_t3_cen', 'f_t3_pm'], () => [
  LVS.dive({ d: 11.5, ch: ['回到 1977 年', 'Back to 1977'], mus: 'lone', caps: [[0.08, 0.46, ['把時間倒回 1977 年 8 月 20 日。', 'Turn time back to 20 August 1977.'], null, ['它的旅程從那一天開始。', 'That is the day its journey began.']], [0.62, 0.98, ['美國佛羅里達州,卡納維爾角 41 號發射台。', 'Launch Complex 41, Cape Canaveral, Florida.']]] }),
  LVS.pad({ ch: ['發射', 'Launch'], caps: [[0.05, 0.45, ['泰坦 3E 火箭,頂端裝著旅行者 2 號。', 'A Titan IIIE rocket, with Voyager 2 at the top.'], null, ['任務:近看木星、土星,還有它們的衛星。', 'Its job: a close look at Jupiter, Saturn and their moons.']], [0.54, 0.98, ['兩支固態助推器點火,離開發射台。', 'Two solid boosters light, and it leaves the pad.'], null, ['旅行者 1 號 16 天後才出發,但走的路線比較快。', 'Voyager 1 leaves 16 days later, on a faster route.']]] }),
  LVS.body({ T: [10, 44], d: 9, y: 27, r: 3.0, sh: 1, caps: [[0.14, 0.9, ['從箭身往下看:海岸線正在遠離。', 'Looking down the rocket: the coastline falls away.'], null, ['前兩分鐘,全靠兩支固態助推器把它推上去。', 'For the first two minutes the solid boosters do all the work.']]] }),
  LVS.chase({ T: [44, 107], d: 9, az: [0.5, 1.2], el: [-0.12, 0.1], r: [120, 170], y: [18, 10], caps: [[0.12, 0.86, ['一分多鐘後,天空已經變黑。', 'A minute or so later the sky has gone black.'], null, ['空氣太稀薄,不再把陽光散射成藍色。', 'The air is now too thin to scatter sunlight into blue.']]] }),
  LVS.body({ T: [108, 131], d: 11, ch: ['逐節分離', 'Staging'], y: 29.5, r: 3.2, sh: 0.6, caps: [[0.05, 0.42, ['第一節在空中點火。', 'The first stage lights in flight.']], [0.46, 0.97, ['兩支助推器燒完,往兩側脫離。', 'The spent boosters fall away to each side.'], null, ['丟掉空殼,火箭變輕,才能繼續加速。', 'Dropping dead weight lets the rocket keep speeding up.']]] }),
  LVS.chase({ T: [131, 256], d: 7, az: [2.3, 1.7], el: [0.05, 0.14], r: [90, 150], y: [22, 20] }),
  LVS.body({ T: [257, 269], d: 9, y: 29.6, r: 3.6, x: 2.1, out: 1.5, sh: 0.4, caps: [[0.18, 0.94, ['第一節脫離,第二節接著點火。', 'The first stage drops off and the second takes over.'], null, ['每一節燒完就丟,只把最輕的部分送上去。', 'Each stage is thrown away once empty, so only the lightest part goes on.']]] }),
  LVS.chase({ T: [269, 283], d: 9, az: [0.9, 1.35], el: [0.22, 0.16], r: [46, 40], y: [37, 39], caps: [[0.1, 0.92, ['整流罩打開。旅行者 2 號第一次見到太空。', 'The shroud opens. Voyager 2 sees space for the first time.'], null, ['外殼只在大氣裡保護它,離開大氣就成了多餘的重量。', 'The shell only protects it from the air. Out here it is just extra weight.']]] }),
  LVS.chase({ T: [283, 468], d: 6, az: [2.0, 1.4], el: [0.1, 0.3], r: [60, 260], y: [34, 34] }),
  LVS.body({ T: [469, 498], d: 10, y: 37.8, r: 2.6, sh: 0.25, caps: [[0.1, 0.92, ['第二節也用完了。換半人馬座上面級點火。', 'The second stage is spent. The Centaur upper stage lights.'], null, ['它燒液態氫和液態氧,而且可以關掉之後再點一次。', 'It burns liquid hydrogen and oxygen, and can be shut down and lit again.']]] }),
  LVS.coast({ T: [498, 3064], d: 15, ch: ['停泊軌道', 'Parking orbit'], mus: 'calm', caps: [[0.25, 0.8, ['先繞地球大半圈,等待對準木星的那一刻。', 'It coasts most of the way around the Earth, waiting for the moment that lines up with Jupiter.'], null, ['從哪一點離開、往哪個方向,差一點都到不了木星。', 'Leave at the wrong point or the wrong angle, and it would miss Jupiter.']]] }),
  LVS.chase({ T: [3064, 3420], d: 9, az: [2.6, 1.9], el: [0.1, 0.2], r: [42, 70], y: [35, 36], mus: 'rise', caps: [[0.1, 0.92, ['半人馬座再次點火,把它推離地球軌道。', 'The Centaur fires again and pushes it out of Earth orbit.'], null, ['這一次要快到地球的重力再也拉不回來。', 'This time it must go too fast for Earth’s gravity to pull it back.']]] }),
  LVS.chase({ T: [3596, 3634], d: 10, az: [1.2, 0.8], el: [0.14, 0.1], r: [26, 34], y: [41, 41], caps: [[0.05, 0.45, ['旅行者 2 號離開半人馬座。', 'Voyager 2 separates from the Centaur.']], [0.5, 0.95, ['最後一具固態馬達點火。', 'One last solid motor fires.']]] }),
  LVS.free({ T: [3634, LV_T.pmj + 90], d: 11, caps: [[0.08, 0.86, ['發射後一小時,時速大約 5 萬公里。', 'An hour after launch it is moving at about 50,000 kilometres an hour.'], null, ['之後不會再有這麼大的推力。接下來的加速,全靠行星的重力。', 'It will never get a push like this again. From here on, planets do the work.']]] }),
  { k: 'out', body: 'Earth', d: 15, lead: 0.12, days: 5.5, ch: ['離開地球', 'Leaving Earth'], mus: 'lone', caps: [[0.05, 0.46, ['船上有相機、磁力計和粒子偵測器,用核電池發電。', 'It carries cameras, a magnetometer and particle detectors, and runs on nuclear batteries.'], null, ['它要去的地方離太陽太遠,太陽能板派不上用場。', 'Where it is going, solar panels would be useless.']], [0.52, 0.96, ['地球和月球越來越小。它不會再回來了。', 'The Earth and the Moon shrink away. It will never come back.']]] },
  { k: 'cruise', d: 20, mus: 'awe', caps: [[0.22, 0.46, ['往木星要飛將近兩年。', 'Jupiter is almost two years away.'], null, ['路上先測試儀器、校正航向。', 'On the way it tests its instruments and trims its course.']], [0.49, 0.86, ['外行星每 176 年才會這樣排開,讓一艘船順路經過四顆。', 'Only once every 176 years do the outer planets line up so that one ship can pass four of them.'], null, ['每經過一顆,就借它的重力飛往下一顆。', 'At each one it borrows the planet’s gravity to reach the next.']]] },
  { k: 'fly', body: 'Jupiter', d: 24, H: 58, ch: ['木星', 'Jupiter'], at: ['1979 年 7 月', 'July 1979'], mus: 'awe', caps: [[0.03, 0.32, ['木星。它從雲頂上空 65 萬公里掠過。', 'Jupiter. It passes 650,000 kilometres above the clouds.'], null, ['來這裡拍雲層、光環和衛星,接續旅行者 1 號四個月前的觀測。', 'It is here to study the clouds, the rings and the moons, following up on Voyager 1.']], [0.35, 0.69, ['它花了 10 小時緊盯木衛一,等火山噴發。', 'It spends ten hours watching the moon Io for volcanoes.'], null, ['兩艘旅行者在這裡發現地球以外的活火山,噴得超過 300 公里高。', 'The Voyagers found the first active volcanoes beyond Earth, with plumes over 300 kilometres high.']], [0.73, 0.97, ['木星的重力抓住它,再把它甩向土星。', 'Jupiter’s gravity catches it and flings it on toward Saturn.']]] },
  { k: 'cruise', d: 18, mus: 'lone', caps: [[0.18, 0.52, ['一滴燃料都沒多花,速度快了將近一倍。', 'Without spending any fuel, it is now going almost twice as fast.'], null, ['這叫重力助推。不靠它,飛到海王星要 30 年。', 'This is a gravity assist. Without it, Neptune would take 30 years.']], [0.55, 0.88, ['它也近拍了木衛二:冰面平滑,布滿長長的紋路。', 'It also photographed Europa up close: smooth ice, crossed by long lines.'], null, ['科學家認為,冰層底下可能有一片海洋。', 'Scientists think there may be an ocean under that ice.']]] },
  { k: 'fly', body: 'Saturn', d: 24, H: 34, ch: ['土星', 'Saturn'], at: ['1981 年 8 月', 'August 1981'], mus: 'awe', caps: [[0.03, 0.31, ['土星。它貼著光環的外側飛過去。', 'Saturn. It flies just outside the rings.'], null, ['來這裡看清楚光環的結構,並近拍冰凍的衛星。', 'It is here to see how the rings are built, and to photograph the icy moons.']], [0.34, 0.68, ['光環是無數的碎塊,大的有一棟房子那麼大。', 'The rings are countless fragments, some as big as a house.'], null, ['它的資料顯示,寬廣的 A 環可能只有 300 公尺厚。', 'Its data suggest the broad A ring may be only about 300 metres thick.']], [0.71, 0.98, ['剛飛過,相機的轉台就卡住了。工程師後來學會轉動整艘船來拍照。', 'Just past the planet its camera platform jams. Engineers learn to turn the whole ship instead.']]] },
  { k: 'cruise', d: 16, mus: 'lone', caps: [[0.2, 0.72, ['任務本來到這裡就結束。但它還活著,於是大家決定:再往前飛。', 'The mission was meant to end here. But it is still alive, so they decide to keep going.'], null, ['當初只設計用 5 年。下一站:從來沒有探測器去過的天王星。', 'It was built to last five years. Next stop: Uranus, where nothing has ever been.']]] },
  { k: 'fly', body: 'Uranus', d: 22, H: 26, ch: ['天王星', 'Uranus'], at: ['1986 年 1 月', 'January 1986'], mus: 'lone', caps: [[0.03, 0.33, ['天王星,一顆躺著轉的行星。', 'Uranus, a planet lying on its side.'], null, ['在這之前,人類只從望遠鏡裡看過它。', 'Until now, people had only ever seen it through telescopes.']], [0.36, 0.66, ['它找到 10 顆新衛星、2 道新光環。', 'It finds 10 new moons and 2 new rings.'], null, ['還發現磁場歪得很厲害,中心也不在行星正中央。', 'It also finds a magnetic field that is badly tilted and off-centre.']], [0.69, 0.98, ['到今天,只有它來過這裡。', 'To this day, nothing else has been here.'], null, ['衛星天衛五有 20 公里深的峽谷,像碎掉後又拼起來。', 'The moon Miranda has canyons 20 kilometres deep, as if broken and put back together.']]] },
  { k: 'cruise', d: 15, mus: 'lone', caps: [[0.2, 0.76, ['離太陽越來越遠,陽光只剩地球上的千分之一。', 'So far out, sunlight is a thousandth of what it is on Earth.'], null, ['拍照得曝光很久。工程師教它邊飛邊轉,照片才不會糊。', 'Photos need long exposures, so engineers teach it to turn as it flies to keep them sharp.']]] },
  { k: 'fly', body: 'Neptune', d: 24, H: 17, ch: ['海王星', 'Neptune'], at: ['1989 年 8 月', 'August 1989'], mus: 'awe', caps: [[0.03, 0.31, ['海王星。飛了十二年,最後一顆行星。', 'Neptune. Twelve years out, the last planet.'], null, ['同樣是第一次有探測器來訪,至今也沒有第二艘。', 'Again it is the first visitor, and still the only one.']], [0.34, 0.68, ['它從北極上空不到 5,000 公里掠過,一生中最近的一次。', 'It skims less than 5,000 kilometres above the north pole, the closest pass of its life.'], null, ['發現 5 顆新衛星、4 道光環,和一個地球大小的黑色風暴。', 'It finds 5 new moons, 4 rings and a dark storm the size of Earth.']], [0.71, 0.98, ['接著飛過海衛一:攝氏零下 235 度,卻有噴泉。', 'Then it passes Triton: minus 235 degrees Celsius, and yet it has geysers.'], null, ['噴出氮氣和黑色塵埃,高達好幾公里。', 'They throw nitrogen and dark dust several kilometres up.']]] },
  { k: 'leave', d: 18, dIn: 6, ch: ['離開太陽系', 'Leaving the solar system'], mus: 'lone', caps: [[0.28, 0.7, ['前面沒有行星了。它往南邊飛,離開所有行星的軌道面。', 'There are no more planets ahead. It heads south, out of the plane they all share.'], null, ['相機在 1989 年底關掉,把電留給其他儀器。', 'Its cameras are switched off in late 1989 to save power for other instruments.']]] },
  { k: 'rec', date: '2006-01-01', d: 10, mus: 'calm', caps: [[0.04, 0.95, ['船身上固定著一張金唱片:55 種語言的問候、90 分鐘的音樂,還有一張回家的地圖。', 'Bolted to its side is a golden record: greetings in 55 languages, 90 minutes of music, and a map to where we live.'], null, ['如果有一天被誰撿到,這就是我們的自我介紹。', 'If anyone ever finds it, this is how we introduce ourselves.']]] },
  { k: 'leave', d: 19, dIn: 6.5, mus: 'lone', caps: [[0.26, 0.68, ['2018 年 11 月,它飛出太陽風的邊界,進入星際空間。', 'In November 2018 it crosses the edge of the solar wind and enters interstellar space.'], null, ['它的電漿儀器直接量到:太陽風在這裡突然慢下來。', 'Its plasma instrument measures it directly: here, the solar wind suddenly slows.']]] },
  { k: 'now', d: 16, ch: ['現在', 'Right now'], mus: 'calm', caps: [[0.03, 0.46, ['這是它此刻的位置。遠處那一小撮光點,就是太陽、地球和所有行星。', 'This is where it is at this moment. That small cluster of lights is the Sun, the Earth and all the planets.'], null, ['它的訊號以光速前進,要 ' + vLight() + ' 小時才到得了地球。', 'Travelling at the speed of light, its signal takes ' + vLight() + ' hours to reach us.']], [0.5, 0.9, ['四十多年了,它還在往外飛。', 'After more than forty years, it is still going.'], null, ['到 2026 年 4 月,還有 3 具儀器在傳回星際空間的資料。', 'As of April 2026, three instruments were still sending back data from interstellar space.']]] },
]);

/* ---------- 旅行者 1 號 ---------- */
VOY.site['1977-084'] = { launch: '1977-09-05T12:56:01Z', lat: 28.5833, lon: -80.5829, auto: true };
voyFilm('1977-084', '旅行者 1 號', 'Voyager 1', ['f_t3_srb', 'f_t3_s1', 'f_t3_s2', 'f_t3_shr', 'f_t3_cen', 'f_t3_pm'], () => [
  LVS.dive({ d: 11.5, ch: ['回到 1977 年', 'Back to 1977'], mus: 'lone', caps: [[0.06, 0.48, ['把時間倒回 1977 年 9 月 5 日。', 'Turn time back to 5 September 1977.'], null, ['飛得最遠的人造物,就是這天出發的。', 'The day the most distant thing we ever made set off.']], [0.62, 0.98, ['美國佛羅里達州,卡納維爾角 41 號發射台。', 'Launch Complex 41, Cape Canaveral, Florida.']]] }),
  LVS.pad({ d: 15, pos: [[96, 3, -150], [120, 14, -128]], ch: ['發射', 'Launch'], caps: [[0.05, 0.45, ['火箭頂端裝著旅行者 1 號。', 'At the top of this rocket is Voyager 1.'], null, ['它比 2 號晚 16 天出發,但走的路比較短,會先到木星。', 'It leaves 16 days after its twin, but on a shorter path, and will reach Jupiter first.']], [0.54, 0.98, ['點火,升空。', 'Ignition, and liftoff.'], null, ['目標:木星、土星,還有土星最大的衛星,土衛六。', 'Its targets: Jupiter, Saturn, and Saturn’s largest moon, Titan.']]] }),
  LVS.chase({ T: [10, 48], d: 9, az: [-0.7, -1.2], el: [-0.3, -0.12], r: [88, 118], y: [14, 16], sh: 0.5, caps: [[0.12, 0.92, ['固態助推器一點著,就停不下來。', 'Once lit, solid boosters cannot be shut down.'], null, ['它們負責最費力的一段:把整枝火箭推出濃厚的空氣。', 'They do the hardest part: lifting the whole rocket out of the thick air.']]] }),
  LVS.body({ T: [48, 107], d: 9, y: 25.5, r: 3.1, x: -0.9, sh: 1, caps: [[0.14, 0.92, ['從箭身往下看,佛羅里達海岸越來越遠。', 'Looking down the rocket, the Florida coast falls away.'], null, ['火箭往東飛,可以借到地球自轉的速度。', 'Flying east lets it borrow speed from the Earth’s own spin.']]] }),
  LVS.chase({ T: [109, 131], d: 11, ch: ['逐節分離', 'Staging'], az: [2.0, 1.5], el: [0.16, 0.24], r: [78, 104], y: [5, 2], caps: [[0.08, 0.94, ['助推器燒完,往兩旁脫離。第一節接手。', 'The spent boosters fall away on both sides. The first stage takes over.'], null, ['每丟掉一節,剩下的就更輕、更快。', 'With every stage it drops, the rest gets lighter and faster.']]] }),
  LVS.chase({ T: [131, 256], d: 6, az: [-1.9, -1.4], el: [0.3, 0.12], r: [70, 130], y: [22, 22] }),
  LVS.body({ T: [257, 269], d: 9, y: 29.6, r: 3.4, x: -2.2, out: 1.8, sh: 0.4, caps: [[0.12, 0.94, ['第一節脫離,第二節點火。', 'The first stage separates and the second lights.'], null, ['從這裡開始,幾乎已經沒有空氣了。', 'From here on there is almost no air left.']]] }),
  LVS.chase({ T: [268.5, 284], d: 10, az: [-0.8, -1.3], el: [0.34, 0.2], r: [48, 38], y: [38, 40], caps: [[0.1, 0.94, ['整流罩打開,旅行者 1 號露出來了。', 'The shroud opens and Voyager 1 is uncovered.'], null, ['最上面的大碟子是天線,之後會一路對準地球。', 'The big dish on top is its antenna. It will stay pointed at the Earth from now on.']]] }),
  LVS.chase({ T: [284, 466], d: 6, az: [-2.1, -1.5], el: [0.12, 0.28], r: [70, 220], y: [32, 32] }),
  LVS.body({ T: [467, 499], d: 11, ch: ['差點失敗', 'A close call'], mus: 'tense', y: 37.8, r: 2.7, x: -0.8, sh: 0.25, caps: [[0.08, 0.94, ['這時出事了:第二節提早熄火。', 'Then trouble: the second stage shuts down early.'], null, ['還剩 540 公斤推進劑沒燒完。速度不夠,就到不了木星。', 'It leaves 540 kilograms of propellant unburned. Too slow, and it will never reach Jupiter.']]] }),
  LVS.coast({ T: [499, LV_T.mes2 - 8], d: 16, ch: ['停泊軌道', 'Parking orbit'], mus: 'tense', caps: [[0.2, 0.8, ['半人馬座的電腦發現速度不足,自己決定多燒一段時間來補。', 'The Centaur’s computer notices the shortfall and decides on its own to burn for longer.'], null, ['進入軌道後,先滑行到對準木星的位置。', 'Once in orbit, it coasts to the point that lines up with Jupiter.']]] }),
  LVS.chase({ T: [LV_T.mes2 - 6, LV_T.meco2 + 4], d: 10, az: [-2.5, -1.8], el: [0.14, 0.26], r: [40, 74], y: [35, 36], mus: 'rise', caps: [[0.1, 0.94, ['第二次點火。熄火時,燃料只夠再燒 3.4 秒。', 'The second burn. When it ends, there is fuel left for just 3.4 seconds.'], null, ['速度補回來了。差一點,就沒有後面的一切。', 'It has made up the speed, but only just. Everything that follows nearly never happened.']]] }),
  LVS.chase({ T: [LV_T.sep - 4, LV_T.pm + 20], d: 10, az: [-1.1, -0.7], el: [0.2, 0.12], r: [25, 33], y: [41, 41], caps: [[0.08, 0.94, ['旅行者 1 號脫離火箭,最後一具馬達點火。', 'Voyager 1 leaves the rocket and its last motor fires.'], null, ['只燒 45 秒,把它送上往木星的路。', 'It burns for just 45 seconds and sets it on course for Jupiter.']]] }),
  LVS.free({ T: [LV_T.pm + 20, LV_T.pmj + 90], d: 11, caps: [[0.08, 0.9, ['它正在離開地球,而且不會再回來。', 'It is leaving the Earth, and it will not be back.'], null, ['之後的加速,全靠木星和土星的重力。', 'From now on, its speed comes from the gravity of Jupiter and Saturn.']]] }),
  { k: 'out', body: 'Earth', d: 15, lead: 0.12, days: 5.5, ch: ['離開地球', 'Leaving Earth'], mus: 'lone', caps: [[0.05, 0.47, ['地球和月球,越來越小。', 'The Earth and the Moon grow smaller.'], null, ['兩個星期後,它會回頭拍下第一張地球和月球的合照。', 'In two weeks it will look back and take the first picture of the two together.']], [0.53, 0.97, ['12 月,它就會追過先出發的旅行者 2 號。', 'In December it will overtake Voyager 2, which left first.']]] },
  { k: 'cruise', d: 19, mus: 'awe', caps: [[0.2, 0.5, ['走近路,18 個月就到木星。', 'On the short route, Jupiter is 18 months away.'], null, ['代價是:它不像 2 號,沒辦法再去天王星和海王星。', 'The price: unlike its twin, it cannot go on to Uranus and Neptune.']], [0.53, 0.86, ['接近時,它每 96 秒拍一張木星。', 'On approach it photographs Jupiter every 96 seconds.'], null, ['連起來播,就能看到雲在流動。', 'Played in sequence, the pictures show the clouds moving.']]] },
  { k: 'fly', body: 'Jupiter', d: 20, H: [50, 2.2], ch: ['木星', 'Jupiter'], mus: 'awe', caps: [[0.04, 0.46, ['木星。它從雲頂上空 28 萬公里掠過。', 'Jupiter. It passes 280,000 kilometres above the clouds.'], null, ['它發現木星也有光環,只是暗到從地球看不見。', 'It discovers that Jupiter has a ring too, too faint to see from Earth.']], [0.5, 0.96, ['它還找到兩顆沒人知道的小衛星。', 'It also finds two small moons nobody knew about.'], null, ['接下來三個小時,它要去看最靠近木星的大衛星:木衛一。', 'Three hours from now it reaches the innermost large moon: Io.']]] },
  { k: 'hop', d: 4 },
  { k: 'fly', body: 'Io', near: '1979-03-05T15:14:00Z', d: 20, H: [0.55, 3], ch: ['木衛一', 'Io'], mus: 'awe', caps: [[0.02, 0.42, ['木衛一。距離不到 2 萬公里。', 'Io, less than 20,000 kilometres away.'], null, ['表面黃一塊、橘一塊,幾乎找不到隕石坑。', 'Its surface is patched with yellow and orange, with hardly a crater in sight.']], [0.46, 0.97, ['三天後,工程師在照片邊緣發現一團傘狀的煙。', 'Three days later, an engineer spots an umbrella-shaped cloud at the edge of a photo.'], null, ['那是火山正在噴發。人類第一次在地球以外看到活火山。', 'It is a volcano erupting: the first active volcano ever seen beyond the Earth.']]] },
  { k: 'cruise', d: 16, mus: 'lone', caps: [[0.22, 0.74, ['木星的重力把它加速,甩向土星。', 'Jupiter’s gravity speeds it up and flings it toward Saturn.'], null, ['還要再飛 20 個月。', 'That is another 20 months of flying.']]] },
  { k: 'fly', body: 'Titan', near: '1980-11-12T05:41:00Z', d: 22, H: [16, 1.6], ch: ['土衛六', 'Titan'], mus: 'awe', caps: [[0.03, 0.46, ['土衛六,太陽系裡唯一有濃厚大氣的衛星。', 'Titan, the only moon in the solar system with a thick atmosphere.'], null, ['為了近看它,旅行者 1 號放棄了改飛冥王星的機會。', 'To see it up close, Voyager 1 gave up the chance to go to Pluto.']], [0.5, 0.97, ['它從 4,000 公里上空掠過,卻看不到地面。', 'It passes 4,000 kilometres above, yet cannot see the ground.'], null, ['整顆衛星包在橘色的霧裡。大氣主要是氮氣,和地球一樣。', 'The whole moon is wrapped in orange haze. Its air is mostly nitrogen, like the Earth’s.']]] },
  { k: 'hop', d: 4.5 },
  { k: 'fly', body: 'Saturn', d: 24, H: [16, 34], ch: ['土星', 'Saturn'], mus: 'awe', caps: [[0.02, 0.32, ['土星。離雲頂 12 萬 6 千公里。', 'Saturn, from 126,000 kilometres above the clouds.'], null, ['它找到 5 顆新衛星,還有一道新光環。', 'It finds five new moons and a new ring.']], [0.35, 0.67, ['兩顆小衛星像牧羊犬,一左一右夾著一道細環。', 'Two small moons flank one thin ring like sheepdogs.'], null, ['是它們的重力,讓這道環不會散開。', 'Their gravity is what keeps that ring from spreading out.']], [0.7, 0.98, ['土衛六那次飛掠,把它的路線轉向了北方。', 'The Titan flyby has bent its path to the north.'], null, ['行星之旅到這裡結束。', 'Its tour of the planets ends here.']]] },
  { k: 'leave', d: 17, dIn: 6, ch: ['離開行星', 'Leaving the planets'], mus: 'lone', caps: [[0.3, 0.68, ['它往上飛,離開所有行星的軌道面。', 'It climbs out of the plane that all the planets share.'], null, ['從這裡回頭,可以一次看到整個太陽系。', 'Looking back from here, it can see the whole solar system at once.']]] },
  { k: 'look', date: '1990-02-14T04:48:00Z', d: 20, z: 3, ch: ['暗淡藍點', 'Pale Blue Dot'], mus: 'calm', caps: [[0.02, 0.38, ['1990 年 2 月 14 日,它最後一次打開相機,回頭看。', '14 February 1990. It turns its cameras on one last time and looks back.'], null, ['60 億公里外,它替太陽系拍了一張全家福。', 'From six billion kilometres away, it takes a family portrait of the solar system.']], [0.43, 0.84, ['地球在照片裡,還不到一個像素。', 'In the picture, the Earth is smaller than a single pixel.'], null, ['後來大家叫它「暗淡藍點」。拍完之後,相機就永遠關掉了。', 'It became known as the Pale Blue Dot. After that, the cameras were switched off for good.']]] },
  { k: 'leave', d: 16, dIn: 6, ch: ['最遠的人造物', 'The most distant object'], mus: 'lone', caps: [[0.32, 0.72, ['1998 年 2 月,它超過先驅者 10 號。', 'In February 1998 it overtakes Pioneer 10.'], null, ['從此,它是離我們最遠的人造物。', 'It has been the most distant thing we ever made ever since.']]] },
  { k: 'rec', date: '2012-08-25T00:00:00Z', d: 11, ch: ['星際空間', 'Interstellar space'], mus: 'calm', caps: [[0.04, 0.96, ['2012 年 8 月 25 日,它成為第一個進入星際空間的人造物。', 'On 25 August 2012 it becomes the first human-made object in interstellar space.'], null, ['船身上的金唱片,帶著 115 張圖片、55 種語言的問候,和地球的聲音。', 'The golden record on its side carries 115 images, greetings in 55 languages, and the sounds of the Earth.']]] },
  { k: 'leave', d: 17, dIn: 6.5, mus: 'lone', caps: [[0.28, 0.62, ['2026 年 11 月 18 日,它離地球整整一光日。', 'On 18 November 2026 it is exactly one light-day from the Earth.'], null, ['連光都要走 24 小時。沒有別的東西飛過這麼遠。', 'Even light needs 24 hours to get there. Nothing else we made has gone this far.']]] },
  { k: 'now', d: 16, ch: ['現在', 'Right now'], mus: 'calm', caps: [[0.03, 0.46, ['這是它此刻的位置。遠處那一小撮光點,就是太陽和所有行星。', 'This is where it is at this moment. That small cluster of lights is the Sun and all the planets.'], null, ['現在對它說一句話,它要 ' + vLight() + ' 小時後才收得到。', 'Say something to it now, and it will hear you in ' + vLight() + ' hours.']], [0.5, 0.9, ['將近五十年了,它還在往外飛。', 'After almost fifty years, it is still going.'], null, ['到 2026 年 4 月,還有 2 具儀器在傳回星際空間的資料。', 'As of April 2026, two instruments were still sending back data from interstellar space.']]] },
]);

/* ---------- 新視野號 ---------- */
VOY.site['2006-001'] = { veh: 'atlas551', rs: 2.1, launch: '2006-01-19T19:00:00Z', lat: 28.5833, lon: -80.5829 };   // 上面級點火與第三節點火的實際時刻(19:32、19:42:37)和資料冊一致,不需平移
voyFilm('2006-001', '新視野號', 'New Horizons', ['f_a5_srb', 'f_a5_s1', 'f_a5_shr', 'f_a5_cen', 'f_a5_s48', 'f_a5_pad'], () => [
  LVS.dive({ d: 11.5, ch: ['回到 2006 年', 'Back to 2006'], mus: 'lone', caps: [[0.06, 0.48, ['把時間倒回 2006 年 1 月 19 日。', 'Turn time back to 19 January 2006.'], null, ['那時,冥王星還是第九顆行星。', 'Pluto was still the ninth planet then.']], [0.62, 0.98, ['美國佛羅里達州,卡納維爾角 41 號發射台。', 'Launch Complex 41, Cape Canaveral, Florida.']]] }),
  LVS.pad({ d: 15, pos: [[34, 5, 212], [18, 16, 190]], fov: [36, 35], ch: ['發射', 'Launch'], caps: [[0.05, 0.45, ['擎天神 5 號火箭,頂端裝著新視野號。', 'An Atlas V rocket, with New Horizons at the top.'], null, ['任務:去看冥王星。它是當時唯一沒有探測器去過的行星。', 'Its mission: Pluto, the only planet no spacecraft had ever visited.']], [0.54, 0.98, ['五支助推器一起點火。', 'All five boosters light together.'], null, ['火箭用最強的一型,太空船卻只有一台鋼琴大小。', 'This is the most powerful version of the rocket, yet the spacecraft is only the size of a piano.']]] }),
  LVS.chase({ T: [10, 48], d: 9, az: [0.7, 1.3], el: [-0.26, -0.06], r: [98, 128], y: [16, 18], sh: 0.5, caps: [[0.1, 0.92, ['越輕、推力越大,就飛得越快。', 'Light payload, huge thrust: that is how you go fast.'], null, ['冥王星太遠了。不夠快,要飛好幾十年。', 'Pluto is so far away that anything slower would take decades.']]] }),
  LVS.body({ T: [48, 88], d: 8, y: 31, r: 3.4, x: 0.7, sh: 1, caps: [[0.1, 0.94, ['從箭身往下看,佛羅里達海岸越來越遠。', 'Looking down the rocket, the Florida coast falls away.']]] }),
  LVS.body({ T: [95, 115], d: 11, ch: ['逐節分離', 'Staging'], y: 32, r: 3.7, x: -0.6, sh: 0.6, caps: [[0.06, 0.94, ['助推器燒完了。先丟兩支,再丟三支。', 'The boosters are spent. Two drop away first, then the other three.'], null, ['每一支都有六層樓那麼高。', 'Each one is as tall as a six-storey building.']]] }),
  LVS.chase({ T: [115, 199], d: 6, az: [2.2, 1.6], el: [0.1, 0.16], r: [92, 130], y: [26, 26] }),
  LVS.chase({ T: [200.5, 217], d: 11, az: [0.8, 1.35], el: [0.26, 0.18], r: [58, 44], y: [46, 48], caps: [[0.1, 0.94, ['整流罩打開,新視野號露出來了。', 'The fairing opens and New Horizons is uncovered.'], null, ['它沒有太陽能板:冥王星的陽光太弱,只能用核電池。', 'It has no solar panels. Sunlight at Pluto is too weak, so it runs on a nuclear battery.']]] }),
  LVS.chase({ T: [217, 262], d: 5, az: [-1.9, -1.5], el: [0.14, 0.24], r: [70, 120], y: [36, 36] }),
  LVS.body({ T: [264, 292], d: 11, y: 46.4, r: 2.9, x: 0.7, out: 2.6, sh: 0.35, caps: [[0.1, 0.94, ['第一節脫離,半人馬座接著點火。', 'The first stage separates and the Centaur takes over.'], null, ['它要點火兩次:一次進入軌道,一次離開地球。', 'It will burn twice: once to reach orbit, once to leave the Earth.']]] }),
  LVS.coast({ T: [292, LV_T.mes2 - 8], d: 15, ch: ['停泊軌道', 'Parking orbit'], mus: 'calm', caps: [[0.24, 0.8, ['先在軌道上滑行一小段。', 'First it coasts in orbit for a while.'], null, ['等轉到對準木星的位置,再全力加速。', 'When it lines up with Jupiter, it will accelerate with everything it has.']]] }),
  LVS.chase({ T: [LV_T.mes2 - 6, LV_T.meco2 + 6], d: 10, az: [2.6, 1.9], el: [0.12, 0.24], r: [42, 70], y: [43, 44], mus: 'rise', caps: [[0.1, 0.94, ['半人馬座第二次點火,燒了將近十分鐘。', 'The Centaur lights again and burns for almost ten minutes.'], null, ['一般任務到這裡就夠快了。新視野號還有第三節。', 'For most missions that would be enough. New Horizons has a third stage.']]] }),
  LVS.chase({ T: [LV_T.sep - 4, LV_T.pm + 24], d: 13, ch: ['史上最快的出發', 'The fastest departure ever'], az: [1.15, 0.75], el: [0.16, 0.1], r: [19, 26], y: [51, 51], mus: 'rise', caps: [[0.06, 0.5, ['第三節帶著太空船開始自轉。', 'The third stage and the spacecraft begin to spin.'], null, ['像陀螺一樣轉,方向才不會偏。', 'Spinning like a top keeps them pointed the right way.']], [0.56, 0.97, ['最後一具固態馬達點火。', 'One last solid motor fires.']]] }),
  LVS.free({ T: [LV_T.pm + 24, LV_T.pmj + 90], d: 14, caps: [[0.06, 0.88, ['時速將近 5 萬 9 千公里。', 'It is moving at nearly 59,000 kilometres an hour.'], null, ['從來沒有任何東西以這麼快的速度離開地球。', 'Nothing had ever left the Earth this fast.']]] }),
  { k: 'out', body: 'Earth', d: 15, lead: 0.1, days: 4.5, ch: ['離開地球', 'Leaving Earth'], mus: 'lone', caps: [[0.05, 0.48, ['9 個小時,它就越過月球的軌道。', 'In nine hours it crosses the orbit of the Moon.'], null, ['阿波羅的太空人飛到月球,要花三天。', 'The Apollo astronauts took three days to get that far.']], [0.54, 0.97, ['發射七個月後,冥王星改列為矮行星。', 'Seven months after launch, Pluto is reclassified as a dwarf planet.'], null, ['目的地沒有變,變的只是名稱。', 'The destination is the same. Only the name has changed.']]] },
  { k: 'cruise', d: 16, mus: 'awe', caps: [[0.22, 0.74, ['13 個月就到木星。', 'Jupiter is just 13 months away.'], null, ['它要借木星的重力加速,把行程縮短三年。', 'It will borrow Jupiter’s gravity and cut three years off the trip.']]] },
  { k: 'fly', body: 'Jupiter', d: 22, H: [150, 90], fmin: 7, ch: ['木星', 'Jupiter'], mus: 'awe', caps: [[0.03, 0.46, ['木星。它從 230 萬公里外掠過。', 'Jupiter, from 2.3 million kilometres away.'], null, ['正好拿來練習:相機和儀器都先在這裡試用一遍。', 'A good place to practise: every camera and instrument gets a test run here.']], [0.52, 0.97, ['它拍到木衛一的火山正在噴發。', 'It catches a volcano erupting on the moon Io.'], null, ['煙柱衝到 300 多公里高,還能看出它在動。', 'The plume rises more than 300 kilometres, and the pictures show it moving.']]] },
  { k: 'cruise', d: 20, mus: 'lone', caps: [[0.2, 0.5, ['接下來八年,它大部分時間都在睡覺。', 'For most of the next eight years, it sleeps.'], null, ['關掉大多數系統可以省電、減少耗損,每年只醒來兩個月左右做檢查。', 'Shutting most systems down saves wear and tear. It wakes for about two months a year to be checked.']], [0.54, 0.86, ['2015 年 7 月 4 日,抵達前十天,電腦當機了。', '4 July 2015: ten days before arrival, the computer crashes.'], null, ['團隊連夜搶救,三天內恢復正常。', 'The team works around the clock and brings it back within three days.']]] },
  { k: 'fly', body: 'Pluto', d: 34, H: [34, 0.75], ch: ['冥王星', 'Pluto'], mus: 'awe', caps: [[0.02, 0.25, ['飛了九年半,終於看清楚冥王星。', 'After nine and a half years, Pluto comes into focus.'], null, ['在這之前,最好的照片也只是一團模糊的光點。', 'Until now, even the best picture was only a blur.']], [0.28, 0.52, ['旁邊是冥衛一,有冥王星的一半大。', 'Beside it is Charon, half as wide as Pluto itself.'], null, ['兩顆星永遠用同一面看著對方,像手牽手轉圈。', 'The two always show each other the same face, like dancers holding hands.']], [0.55, 0.76, ['它的臉上有一顆心。', 'It has a heart on its face.'], null, ['那是一片氮冰平原,表面乾淨得像剛鋪好:冥王星還活著。', 'It is a plain of nitrogen ice, so fresh and smooth that Pluto must still be active.']], [0.79, 0.98, ['回頭看,冥王星裹著一圈藍色的薄霧。', 'Looking back, Pluto is ringed by a thin blue haze.'], null, ['最近時只有 1 萬 2,500 公里。', 'At its closest it was only 12,500 kilometres away.']]] },
  { k: 'cruise', d: 19, mus: 'lone', caps: [[0.2, 0.5, ['照片太多、距離太遠,花了 15 個月才傳完。', 'So many pictures, so far away: it takes 15 months to send them all home.'], null, ['船上還帶著發現冥王星的人,湯博的一點骨灰。', 'On board are some of the ashes of Clyde Tombaugh, who discovered Pluto.']], [0.54, 0.86, ['任務還沒結束。它要去更遠的地方。', 'The mission is not over. It is going farther still.'], null, ['下一個目標是飛行途中,才用哈伯望遠鏡找到的。', 'Its next target was found by the Hubble telescope while it was already on its way.']]] },
  { k: 'fly', body: 'Arrokoth', near: '2019-01-01T05:33:00Z', d: 24, H: [5, 0.5], fmin: 1.3, ch: ['阿羅科斯', 'Arrokoth'], mus: 'awe', caps: [[0.03, 0.47, ['2019 年元旦,它遇見阿羅科斯。', 'New Year’s Day 2019: it meets Arrokoth.'], null, ['這是人類近看過最遠的天體,比冥王星還遠 16 億公里。', 'It is the most distant object ever seen up close, 1.6 billion kilometres beyond Pluto.']], [0.52, 0.97, ['兩塊石頭輕輕靠在一起,像一個壓扁的雪人。', 'Two bodies resting gently together, like a flattened snowman.'], null, ['45 億年來幾乎沒變過,保留著行星剛誕生時的樣子。', 'Almost untouched for 4.5 billion years, it shows how planets began.']]] },
  { k: 'leave', d: 18, dIn: 6.5, ch: ['繼續往外飛', 'Still outbound'], mus: 'lone', caps: [[0.3, 0.68, ['前面沒有預定的目標了,但它沒有停下來。', 'There is no next target yet, but it does not stop.'], null, ['它一邊往外飛,一邊量古柏帶的塵埃和太陽風。', 'On its way out it measures the dust of the Kuiper Belt and the solar wind.']]] },
  { k: 'now', d: 16, ch: ['現在', 'Right now'], mus: 'calm', caps: [[0.03, 0.46, ['這是它此刻的位置。遠處的光點,就是太陽和行星。', 'This is where it is at this moment. The lights in the distance are the Sun and the planets.'], null, ['它的訊號以光速前進,要 ' + vLight() + ' 小時才到得了地球。', 'Travelling at the speed of light, its signal takes ' + vLight() + ' hours to reach us.']], [0.5, 0.9, ['出發二十多年了,它還在往外飛。', 'More than twenty years after launch, it is still going.'], null, ['它是第五個飛向太陽系外的探測器。', 'It is the fifth spacecraft on its way out of the solar system.']]] },
]);
