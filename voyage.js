/* voyage.js — 航程導覽:直接在太陽系模式裡走一趟任務。
 * 時間(SOL.t)與鏡頭都由播放進度算出來,整段是同一個連續鏡頭:離開地球 → 拉遠看太陽系 → 拉近飛掠行星 → 拉遠 …… → 今天。
 * 行星、衛星、軌道、探測器位置全部是太陽系模式原本的東西(JPL Horizons 星曆);film.js 提供字幕、數據、聲音、進度條,
 * 少數太陽系裡看不到的畫面(升空、金唱片)以一般鏡頭穿插。使用者隨時可以拖曳、縮放,放手後慢慢接回。
 *
 * 鏡頭用「焦點 A、朝向 Q、焦點在畫面的位置 q、距離、視角」描述,任兩個鏡頭之間都能連續內插(voyMix),距離跨 11 個數量級也不跳。
 *   近:voyClose — 探測器在前景,面向某個天體;遠:voyWide — 從外側往太陽看,看得到軌跡、目前位置與下一站。
 * 新增任務:先跑 scripts/solar/build_voyage_ephem.py <標籤>,再用 voyFilm() 寫一份行程。 */
const VOY = { tag: null, p: null, big: null, arcs: {}, E: {}, keep: null }, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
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
  for (const r of p.rel) { const a = r.a, end = a.j0 + a.dt * (a.P.length / 3 - 1); if (jd < a.j0 || jd > end) continue; if (!voyRel(r.b, jd, out)) voyRel(a, jd, out); const b = solPos(r.body, new Date(vMs(jd))); out[0] += b.x; out[1] += b.y; out[2] += b.z; const w = F_sm(Math.min(r.body === 'Earth' ? 1 : (jd - a.j0) / 0.9, (end - jd) / 0.9)); if (w < 1) { const q = voyHelio(p, jd, [0, 0, 0]); if (q) for (let k = 0; k < 3; k++) out[k] = F_mix(q[k], out[k], w); } return out; }
  return voyHelio(p, jd, out);
}
function voyHelio(p, jd, out) {
  const { K, V, n } = p.pre; if (jd < K[0][0] || jd > K[n - 1][0]) return null; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (K[m][0] <= jd) a = m; else b = m; }
  const h = K[b][0] - K[a][0], u = (jd - K[a][0]) / h, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = (u3 - 2 * u2 + u) * h, h01 = 3 * u2 - 2 * u3, h11 = (u3 - u2) * h; for (let q = 0; q < 3; q++) out[q] = h00 * K[a][q + 1] + h10 * V[a][q] + h01 * K[b][q + 1] + h11 * V[b][q]; return out;
}
async function voyLoad(tag) {
  const ent = SOL.byTag.get(tag), p = ent.p; if (!p.pre) { const j = await fetch(`data/voyage/${tag}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }); p.rel = j.rel; p.pre = voyKnots(p, j.segs); p.preSegs = j.segs.map((s) => [vMs(s.j0), vMs(s.j0 + s.dt * (s.P.length / 3 - 1))]); }
  if (!SOL.sel || SOL.sel.k !== tag) solSelectMission(tag); solEnsureModel(tag); for (let i = 0; i < 120 && !SOLM.inst[tag]; i++) await new Promise((r) => setTimeout(r, 100));
  VOY.tag = tag; VOY.p = p;
}
const vProbe = (ms) => { const q = solProbeAt(VOY.p, solJD(ms), [0, 0, 0]); return q ? V3(q[0] * VU, q[1] * VU, q[2] * VU) : V3(0, 0, 0); };
const vBody = (k, ms) => { if (k === 'Sun') return V3(0, 0, 0); const q = solPos(k, new Date(ms)); return V3(q.x * VU, q.y * VU, q.z * VU); };

/* ---------- 每次遭遇的固定參數 ---------- */
function voyEnc(k, tc) {
  const h = 216e5, R = (solDef(k)[4] / AU_KM) * VU, rel = (t) => vBody(k, t).sub(vProbe(t)); let up = V3(0, 1, 0), sg = 1, fov = 24;
  if (tc) { up = rel(tc - h).cross(rel(tc + h)).normalize(); if (up.y < 0) { up.negate(); sg = -1; } const a = Math.asin(Math.min(0.98, (k === 'Saturn' ? 1.5 : 1) * R / rel(tc).length())); fov = F_cl(a * 2 * 57.3 / 0.6, 15, 58); }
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
  return { A: pp, Q, q: [qx, qy], dist: (solModelR(VOY.tag) || 6e-11) / (Math.min(ty, tx * 1.1) * (E.k === 'Sun' ? 0.42 : 0.34)), fov };
}
/* 從外側往太陽看:D = 方位,Rf = 要裝進畫面的半徑 */
function voyWide(o, ms) {
  const pp = vProbe(ms), asp = vAsp(), R = o.R(ms, pp), A = pp.clone().multiplyScalar(o.a ?? 0.38), D = o.D(ms, pp), dist = R * (o.z || 2.2) * (asp < 1 ? 1.75 : asp < 1.4 ? 1.2 : 1), m = new THREE.Matrix4().lookAt(D, V3(0, 0, 0), V3(0, 1, 0));
  return { A, Q: new THREE.Quaternion().setFromRotationMatrix(m), q: [innerWidth > 900 ? -0.08 : 0, asp < 1 ? 0.02 : 0.15], dist, fov: 42 };
}
/* 兩鏡頭內插。w:0 = a(近)、1 = b(遠)。中間有一大段距離什麼都不會變(行星太遠、探測器太小),快速帶過 */
function voyMix(a, b, w, near) {
  if (w <= 0) return a; if (w >= 1) return b; const x0 = Math.log(a.dist), x3 = Math.log(b.dist), x1 = Math.min(x0 + 4.2, x3), x2 = F_cl(Math.log(Math.max(1e-12, near * 0.12)), x1, x3), K = [[0, x0], [0.3, x1], [0.42, x2], [1, x3]];
  let i = 0; while (i < 2 && w > K[i + 1][0]) i++; const x = F_mix(K[i][1], K[i + 1][1], (w - K[i][0]) / (K[i + 1][0] - K[i][0])), dist = Math.exp(x), f = F_cl((dist - a.dist) / (b.dist - a.dist)), r = F_sm((w - 0.2) / 0.78);
  return { A: a.A.clone().lerp(b.A, f), Q: a.Q.clone().slerp(b.Q, r), q: [F_mix(a.q[0], b.q[0], r), F_mix(a.q[1], b.q[1], r)], dist, fov: F_mix(a.fov, b.fov, r) };
}

/* ---------- 行程 → 鏡頭清單 ---------- */
/* 時間曲線:兩端是慢速 r0 / r1(毫秒/秒),中間加速到剛好走完 */
function voyRamp(t0, t1, d, r0, r1, a = 0.14, b = 0.2) {
  const n = 240, F = [0], g = (u) => F_sm((u - a * 0.4) / 0.26) * F_sm((1 - b * 0.35 - u) / 0.3), base = (u) => F_mix(r0, r1, u); let W = 0, B = 0; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; W += g(u); B += base(u); } W *= d / n; B *= d / n; const P = Math.max(0, (t1 - t0 - B) / W);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; F.push(F[i] + (base(u) + P * g(u)) * d / n); } const k = (t1 - t0) / F[n]; return (t) => { const x = F_cl(t / d) * n, i = Math.min(n - 1, Math.floor(x)); return t0 + F_mix(F[i], F[i + 1], x - i) * k; };
}
function voyShots(tag, plan) {
  VOY.E = {}; const ev = evList(tag), find = (k) => { const e = ev.find((x) => x.body === k && x.type === 'flyby'), t0 = evMs(e); let b = t0, bd = 1e9; for (let h = -240; h <= 240; h += 4) { const t = t0 + h * 6e4, d = vBody(k, t).distanceTo(vProbe(t)); if (d < bd) { bd = d; b = t; } } return b; };
  const L0 = plan.map((s) => (s.k ? { ...s } : s)), start = VOY.p.preSegs[0][0] + 24e5, now = Date.now(); let t = start;
  /* 先決定每段的起訖時間 */
  for (const s of L0) { if (!s.k) continue; if (s.k === 'out') { s.E = voyEnc(s.body, 0); s.t0 = t; s.t1 = t = start + s.days * 864e5; s.E.lim = [s.t0, s.t1]; } else if (s.k === 'fly') { s.tc = find(s.body); s.E = voyEnc(s.body, s.tc); s.t0 = s.tc - s.H * 36e5; s.t1 = t = s.tc + s.H * 36e5; s.E.lim = [s.t0, s.t1]; } else if (s.k === 'now') { s.E = voyEnc('Sun', 0); s.t0 = s.t1 = now; } }
  L0.forEach((s, i) => { if (s.k !== 'cruise' && s.k !== 'leave') return; const a = L0.slice(0, i).reverse().find((x) => x.k), b = L0.slice(i + 1).find((x) => x.k); s.A = a; s.B = b; s.t0 = s.from ? Date.parse(s.from) : a.t1; s.t1 = s.to ? Date.parse(s.to) : b.t0; });
  /* 時間曲線 */
  for (const s of L0) { if (!s.k) continue; const d = s.d; if (s.k === 'out') { const a = s.lead * 36e5, k = Math.log((s.t1 - s.t0 + a) / a) / d; s.tm = (x) => s.t0 - a + a * Math.exp(k * F_cl(x, 0, d)); s.r1 = k * (s.t1 - s.t0 + a); } else if (s.k === 'fly') { const rel = vProbe(s.tc + 6e5).sub(vBody(s.body, s.tc + 6e5)).normalize(), rel0 = vProbe(s.tc - 6e5).sub(vBody(s.body, s.tc - 6e5)).normalize(), wmax = rel.angleTo(rel0) / 20 * 60, c = F_cl(0.42 / (wmax * 2 * s.H / d) * 1.0, 0.07, 0.42), H = s.H * 36e5;   // 最近點時行星方向每秒最多轉約 24 度
     s.tm = (x) => { const q = F_cl(x / d) * 2 - 1; return s.tc + H * (c * q + (1 - c) * q * q * q); }; s.r0 = s.r1 = H * (3 - 2 * c) * 2 / d; } else if (s.k === 'now') { s.r0 = 1000; s.tm = () => Date.now(); } }
  for (const s of L0) if (s.k === 'cruise' || s.k === 'leave') { const r0 = s.from ? s.rate : s.A.r1, r1 = s.to ? s.rate : s.B.k === 'now' ? 864e5 : s.B.r0; s.tm = voyRamp(s.t0, s.t1, s.d, r0, r1, s.from ? 0 : 0.14, s.to ? 0 : 0.2); }
  /* 遠景取景:看得到太陽、探測器、下一站 */
  const out = (p) => { const v = p.clone(); v.y = 0; return v.normalize(); };
  for (const s of L0) if (s.k === 'cruise' || s.k === 'leave') {
    if (s.k === 'cruise') { const P0 = vProbe(s.t0), P1 = vProbe(s.t1), mid = out(P0.clone().normalize().add(P1.clone().normalize())), R0 = P0.length(), R1 = P1.length(), el = s.el ?? 0.62; s.W = { R: (ms) => Math.max(R0, R1, 0) * 1.0 + 0.6, D: (ms) => { const a = ((ms - s.t0) / (s.t1 - s.t0) - 0.5) * 0.5, v = mid.clone().applyAxisAngle(V3(0, 1, 0), a); return V3(v.x * Math.cos(el), Math.sin(el), v.z * Math.cos(el)); }, z: s.z || 1.7 }; }
    else { const P1 = vProbe(now).normalize(), side = V3(0, 1, 0).cross(P1).normalize(); s.W = { R: (ms, pp) => pp.length() * 1.02 + 2, a: 0.46, D: (ms) => { const u = F_cl((ms - s.t0) / (now - s.t0)); return P1.clone().multiplyScalar(0.62).addScaledVector(side, 0.95 - 0.25 * u).addScaledVector(V3(0, 1, 0), 0.62).normalize(); }, z: 1.55 }; }
  }
  /* 飛掠時的「上」可以是軌道面法線的任一側:選拉近、拉遠時轉動較少的那一側 */
  L0.forEach((s, i) => { if (s.k !== 'fly') return; const near = L0.slice(0, i).reverse().find((x) => x.W), far = L0.slice(i + 1).find((x) => x.W), cost = () => Math.max(near ? voyClose(s.E, s.t0, -1).Q.angleTo(voyWide(near.W, s.t0 - 3e9).Q) : 0, far ? voyClose(s.E, s.t1, 1).Q.angleTo(voyWide(far.W, s.t1 + 3e9).Q) : 0), a = cost(); s.E.up.negate(); s.E.sg *= -1; if (cost() > a) { s.E.up.negate(); s.E.sg *= -1; } });
  voyTracks(L0);
  return L0.map((s) => { if (!s.k) return s; const sh = { set: 'solar', d: s.d, via: s.via || 'cut', vd: s.vd, tm: s.tm, m: [s.tm(0), s.tm(s.d)], caps: s.caps, ch: s.ch, at: s.at, title: s.title, endcard: s.endcard, mus: s.mus, snd: s.snd, exp: s.exp ?? 1.25, bloom: s.bloom ?? 0.55, voy: s, body: s.body }; return sh; });
}
/* 某一幕第 x 秒的鏡頭 */
function voyPose(s, x) {
  const ms = s.tm(x);
  if (s.k === 'fly') return voyClose(s.E, ms, F_cl(x / s.d) * 2 - 1); if (s.k === 'out') return voyClose(s.E, ms, 1); if (s.k === 'now') return voyClose(s.E, ms, -1);
  const W = voyWide(s.W, ms), a = s.dOut ?? 5.6, b = s.dIn ?? 6.4, near = (k) => vBody(k, ms).distanceTo(vProbe(ms));
  if (!s.from && x < a) return voyMix(voyClose(s.A.E, ms, 1), W, F_sm(x / a), near(s.A.E.k));
  if (!s.to && x > s.d - b) return voyMix(voyClose(s.B.E, ms, -1), W, F_sm((s.d - x) / b), Math.min(near(s.B.E.k), 0.4));
  return W;
}

/* ---------- 軌跡線 ---------- */
/* 固定像素寬的線:每段一個四邊形,在 shader 裡先切掉鏡頭後面的部分,所以線從鏡頭旁邊經過也不會變形 */
function voyLine(P, w) {
  const n = P.length - 1, G = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 3), m = new Float32Array(n * 2), m0 = P[0][0], m1 = P[n][0] - m0; for (let i = 0; i < n; i++) { a.set(P[i].slice(1), i * 3); b.set(P[i + 1].slice(1), i * 3); m[i * 2] = (P[i][0] - m0) / m1; m[i * 2 + 1] = (P[i + 1][0] - m0) / m1; }
  G.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); G.setIndex([0, 1, 2, 1, 3, 2]); G.setAttribute('a', new THREE.InstancedBufferAttribute(a, 3)); G.setAttribute('b', new THREE.InstancedBufferAttribute(b, 3)); G.setAttribute('mm', new THREE.InstancedBufferAttribute(m, 2)); G.instanceCount = n;
  const u = { w: { value: w }, res: { value: new THREE.Vector2(1, 1) }, m: { value: 0 }, op: { value: 1 }, nr: { value: 1e-6 }, pc: { value: V3(0, 0, 0) }, c0: { value: new THREE.Color(1.5, 0.86, 0.26) }, c1: { value: new THREE.Color(0.10, 0.17, 0.36) } };
  const M = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: F_LD.vp + 'attribute vec3 a,b;attribute vec2 mm;uniform float w,nr;uniform vec2 res;varying float vm;void main(){vec4 A=modelViewMatrix*vec4(a,1.),B=modelViewMatrix*vec4(b,1.);vec2 t=mm;if(A.z>-nr&&B.z>-nr){gl_Position=vec4(2.,2.,2.,1.);return;}if(A.z>-nr){float k=(-nr-A.z)/(B.z-A.z);A=mix(A,B,k);t.x=mix(t.x,t.y,k);}else if(B.z>-nr){float k=(-nr-B.z)/(A.z-B.z);B=mix(B,A,k);t.y=mix(t.y,t.x,k);}vec4 p=projectionMatrix*A,q=projectionMatrix*B;vec2 d=(q.xy/q.w-p.xy/p.w)*res;d=length(d)>1e-5?normalize(d):vec2(1.,0.);vec4 g=mix(p,q,position.x);g.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.5)*w/res*g.w;gl_Position=g;vm=mix(t.x,t.y,position.x);' + F_LD.v + '}', fragmentShader: F_LD.fp + 'uniform float m,op;uniform vec3 c0,c1,pc;varying float vm;void main(){' + F_LD.f + 'float p=step(vm,m),h=smoothstep(pc.z*.7,pc.z*1.2+.001,distance(gl_FragCoord.xy,pc.xy));gl_FragColor=vec4(mix(c1,c0,p),mix(.75,1.,p)*op*h);}' }));
  M.frustumCulled = false; M.renderOrder = 3; M.u = u; M.at = (x) => { u.m.value = (x - m0) / m1; u.res.value.set(innerWidth, innerHeight); }; return M;
}
function voyTracks(L0) {
  voyClear(); const pre = VOY.p.pre, end = Date.now(), P = [], add = (ms) => { const a = vProbe(ms); P.push([ms, a.x, a.y, a.z]); }; for (let i = 0; i < pre.n - 1; i++) { const a = pre.K[i][0], h = pre.K[i + 1][0] - a; if (vMs(a) > end) break; if (h < 0.5) { if (i % 8 === 0) add(vMs(a)); } else for (let k = 0; k < 4; k++) if (vMs(a + h * k / 4) < end) add(vMs(a + h * k / 4)); } add(end);
  VOY.big = voyLine(P, 2.4); SOL.scene.add(VOY.big);
  for (const s of L0) if (s.k === 'fly' || s.k === 'out') { const g = VOY.p.preSegs.find(([a, b]) => (s.tc || s.t0) >= a && (s.tc || s.t0) <= b), Q = [], n = 700; for (let i = 0; i <= n; i++) { const x = i / n * 2 - 1, ms = s.tc ? s.tc + (g[1] - g[0]) / 2 * 0.999 * Math.sign(x) * Math.pow(Math.abs(x), 1.8) : g[0] + (g[1] - g[0]) * Math.pow(i / n, 1.8), a = vProbe(ms).sub(vBody(s.body, ms)); Q.push([ms, a.x, a.y, a.z]); } const t = voyLine(Q, 2.2); SOL.scene.add(t); VOY.arcs[s.body] = { t, a: Q[0][0], b: Q[n][0] }; }
}
const vLineSet = (t, op, pc, nr) => { t.visible = op > 0.01; t.u.op.value = op; t.u.pc.value.copy(pc); t.u.nr.value = nr; };
function voyClear() { for (const t of [VOY.big, ...Object.values(VOY.arcs).map((a) => a.t)]) if (t) { SOL.scene.remove(t); t.geometry.dispose(); t.material.dispose(); } VOY.big = null; VOY.arcs = {}; if (VOY.pip) { SOL.scene.remove(VOY.pip); VOY.pip.material.dispose(); VOY.pip = null; } }

/* ---------- 畫一格 ---------- */
FILM.defs.solar = () => ({ scene: SOL.scene, solar: true, noEnv: true, reset() {}, all: [], M: {} });
function voyDraw(sh, x, target) {
  const S = FILM.S, s = sh.voy, c = SOL.cam, v = SOL.view, ms = s.tm(F_cl(x, 0, s.d)), P = voyPose(s, F_cl(x, 0, s.d)), W = target ? target.width : innerWidth, H = target ? target.height : innerHeight;
  /* 使用者的旋轉與縮放:繞著焦點 */
  if (S.look[0] || S.look[1] || S.zoom !== 1) { const up = V3(0, 1, 0).applyQuaternion(P.Q), ri = V3(1, 0, 0).applyQuaternion(P.Q); P.Q = new THREE.Quaternion().setFromAxisAngle(up, S.look[0] * 3).multiply(new THREE.Quaternion().setFromAxisAngle(ri, S.look[1] * 2.2)).multiply(P.Q); P.dist *= S.zoom; }
  const wob = Math.min(1, P.dist / 1e-9) < 1 ? 0.004 : 0.0015; P.Q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(F_wob(S.T * 0.3, 1) * wob, F_wob(S.T * 0.3, 2) * wob, F_wob(S.T * 0.22, 3) * wob * 0.6)));
  const asp = vAsp(), ty = Math.tan(P.fov * Math.PI / 360), tx = ty * asp, off = V3(P.q[0] * tx, P.q[1] * ty, -1).applyQuaternion(P.Q).multiplyScalar(P.dist);
  SOL.t = ms; v.target.copy(P.A); v.dist = P.dist; c.fov = P.fov; c.aspect = asp; c.up.set(0, 1, 0); c.position.copy(P.A).sub(off); c.quaternion.copy(P.Q); c.near = P.dist * 0.002; c.far = 1e5; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  const wide = F_st(-5.5, -1.2, Math.log(P.dist)); /* 近處只標主角行星(畫面上還小的時候)與它的衛星;遠處與結尾標出所有行星 */
  const bk = s.body || (x > s.d / 2 ? s.B && s.B.body : s.A && s.A.body), bd = bk && SOL.bodies.find((b) => b.def[2] === bk), nowK = s.k === 'now' ? 1 : s.B && s.B.k === 'now' ? F_st(s.d - 2.6, s.d, x) : 0, ang = bd ? solBodyR(bd.def) / Math.max(1e-12, vBody(bk, ms).distanceTo(c.position)) / ty : 0;
  if (typeof COM !== 'undefined' && COM.root) COM.root.visible = false;
  SOL.cinema = { on: true, noCom: true, tag: VOY.tag, onlyHighlight: wide < 0.35 && !nowK, highlightBodies: bk && ang < 0.09 ? [bk] : [], orb: Math.max(0.95 * wide, 0.55 * nowK), showOrbits: wide > 0.3, belt: 0.5 * wide, targetBody: wide > 0.35 ? (s.B && s.B.body) || null : null, wide }; if (VOY.lastT !== ms || VOY.lastD !== P.dist) solSync(false); VOY.lastT = ms; VOY.lastD = P.dist; solModelsFrame(); solFadeLines(); SOL.stars.position.copy(c.position);
  /* 遠景:太陽要是最亮的點,探測器用光點標出 */
  const far = Math.max(wide, nowK * 0.6); if (far > 0.01) SOL.glow.scale.setScalar(Math.max(SOL.glow.scale.x, c.position.length() * ty * (0.1 * wide + 0.07 * nowK)));
  if (!VOY.pip) { VOY.pip = fGlow(0xffd9a0, 1, 2.4); VOY.pip.renderOrder = 5; SOL.scene.add(VOY.pip); } VOY.pip.visible = wide > 0.02; VOY.pip.material.opacity = wide; VOY.pip.position.copy(VOY.p.pos); VOY.pip.scale.setScalar(c.position.distanceTo(VOY.p.pos) * ty * 0.05);
  /* 線 */
  const pr = VOY.p.pos.clone().project(c), pc = V3((pr.x * 0.5 + 0.5) * W, (pr.y * 0.5 + 0.5) * H, Math.max(H * 0.008, H * 0.5 * Math.min(0.6, (solModelR(VOY.tag) || 6e-11) / (P.dist * ty) * 1.1))); const kz = P.dist < 1e-2 ? 1 / P.dist : 1, nr = P.dist * kz * 0.01; vLineSet(VOY.big, wide, pc, nr); VOY.big.at(ms);
  for (const [k, a] of Object.entries(VOY.arcs)) { const b = vBody(k, ms), d = c.position.distanceTo(b); a.t.position.copy(b); vLineSet(a.t, ms >= a.a && ms <= a.b ? (1 - F_st(0.12, 0.5, d)) * 0.8 * (1 - wide) : 0, pc, nr); if (a.t.visible) a.t.at(ms); }
  /* 近距離時整個場景放大再畫(理由見 solRender) */
  const k = P.dist < 1e-2 ? 1 / P.dist : 1, T = P.A, pos = c.position.clone(); if (k !== 1) { SOL.scene.position.copy(T).multiplyScalar(-k); SOL.scene.scale.setScalar(k); c.position.sub(T).multiplyScalar(k); c.near *= k; c.far *= k; c.updateProjectionMatrix(); c.updateMatrixWorld(true); } SOL.scene.updateMatrixWorld(true);
  SOL.r.setRenderTarget(target); SOL.r.setClearColor(0, 1); SOL.r.clear(); SOL.r.render(SOL.scene, c);
  if (k !== 1) { SOL.scene.position.set(0, 0, 0); SOL.scene.scale.setScalar(1); SOL.scene.updateMatrixWorld(true); c.position.copy(pos); c.near = P.dist * 0.002; c.far = 1e5; c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
  return typeof sh.exp === 'function' ? sh.exp(x / s.d, x) : sh.exp;
}
/* 目前是不是在太陽系裡(solFrame 用來決定要不要排標籤) */
const voyOn = () => { const S = FILM.S; return !!(FILM.on && S && !S.wait && S.def.solar && S.shots[S.i].set === 'solar'); };
function voyEnter() { VOY.keep = { t: SOL.t, playing: SOL.playing, speed: SOL.speed, az: SOL.view.az, el: SOL.view.el, dist: SOL.view.dist, target: SOL.view.target.clone(), follow: SOL.view.follow }; SOL.playing = false; }
/* 離開:stay = 停在現在這個時間與角度,交還給使用者 */
function voyLeave(stay) {
  const v = SOL.view, k = VOY.keep, c = SOL.cam; voyClear(); SOL.cinema = null; VOY.lastT = null; if (typeof COM !== 'undefined' && COM.root) COM.root.visible = true; if (!k) return; VOY.keep = null; c.up.set(0, 1, 0);
  if (stay) { const near = v.dist < 1e-3, p = near ? VOY.p.pos : v.target, d = c.position.clone().sub(p), r = d.length(); v.follow = near ? { t: 'p', k: VOY.tag } : { t: 'custom', custom: v.target.clone() }; v.target.copy(p); v.dist = r; v.el = Math.asin(F_cl(d.y / r, -1, 1)); v.az = Math.atan2(d.z, d.x); v.prevKey = ''; v.zGoal = null; v.fly = null; v.spin = false; SOL.playing = true; SOL.speed = Math.abs(SOL.t - Date.now()) < 864e5 ? 1 : near ? 3600 : 864000; }
  else { SOL.t = Date.now(); SOL.playing = true; SOL.speed = 1; Object.assign(v, { az: k.az, el: k.el, dist: k.dist, follow: k.follow, fly: null, spin: false, zGoal: null }); v.target.copy(k.target); v.snap = true; }
  SOL.last = 0; solRebuildOrbits(); solUi(); solSync(true);
}
/* 數據面板多加:離目前行星多遠、現在的時間流速 */
function voyTel(R, sh) {
  const s = sh.voy; if (!s) return R; const S = FILM.S, ms = s.tm(S.t), k = s.body && s.body !== 'Earth' ? s.body : null; if (k) { const d = vBody(k, ms).distanceTo(vProbe(ms)) / VU * AU_KM - solDef(k)[4]; R.splice(1, 0, [L('離' + solTgtName(k), 'From ' + k), fKm(d)]); }
  const r = s.k === 'now' ? 1 : (s.tm(Math.min(s.d, S.t + 0.25)) - s.tm(Math.max(0, S.t - 0.25))) / 500; R.push([L('時間流速', 'Time speed'), s.k === 'now' ? L('即時', 'Live') : r < 86400 ? L(`每秒 ${(r / 3600).toFixed(1)} 小時`, `${(r / 3600).toFixed(1)} h per s`) : L(`每秒 ${Math.round(r / 86400)} 天`, `${Math.round(r / 86400)} days per s`)]); return R;
}
const voyFilm = (tag, zh, en, need, plan) => { FILM.films[tag] = { name: [zh, en], solar: true, need, pre: () => voyLoad(tag), nav: () => filmNavSun(tag, VOY.p.preSegs[0][0], Date.now() + 72e5, plan.evn), make: () => voyShots(tag, plan()) }; };

/* ---------- 旅行者 2 號 ---------- */
voyFilm('1977-076', '旅行者 2 號', 'Voyager 2', ['voyager'], () => [
  DS.lift({ tag: '1977-076', d: 8, ch: ['離開地球', 'Leaving Earth'], m: fD('1977-08-20T14:29:00Z', '1977-08-20T14:30:00Z'), title: [['旅行者 2 號', 'Voyager 2'], ['唯一拜訪過四顆巨行星的探測器', 'The only visitor to all four giant planets']], at: ['1977 年 8 月 20 日', '20 August 1977'] }), DS.up({ tag: '1977-076', d: 5.5, m: fD('1977-08-20T14:31:00Z', '1977-08-20T14:36:00Z') }),
  { k: 'out', body: 'Earth', d: 14, lead: 0.55, days: 5.5, via: 'dis', vd: 1.6, mus: 'lone', caps: [[0.08, 0.5, ['升空一個多小時,它已經離開地球。', 'Little more than an hour after launch, it is already leaving Earth.']], [0.56, 0.98, ['地球和月球越來越小。它不會再回來了。', 'The Earth and the Moon shrink away. It will never come back.']]] },
  { k: 'cruise', d: 17, mus: 'awe', caps: [[0.3, 0.52, ['往木星要飛將近兩年。', 'Jupiter is almost two years away.']], [0.55, 0.78, ['外行星每 176 年才會這樣排開,讓一艘船順路經過四顆。', 'Only once every 176 years do the outer planets line up so that one ship can pass four of them.']]] },
  { k: 'fly', body: 'Jupiter', d: 18, H: 58, ch: ['木星', 'Jupiter'], at: ['1979 年 7 月', 'July 1979'], mus: 'awe', caps: [[0.08, 0.4, ['木星。它從雲頂上空 65 萬公里掠過。', 'Jupiter. It passes 650,000 kilometres above the clouds.']], [0.55, 0.92, ['木星的重力抓住它,再把它甩向土星。', 'Jupiter’s gravity catches it and flings it on toward Saturn.']]] },
  { k: 'cruise', d: 13, mus: 'lone', caps: [[0.36, 0.72, ['一滴燃料都沒多花,速度快了將近一倍。', 'Without spending any fuel, it is now going almost twice as fast.']]] },
  { k: 'fly', body: 'Saturn', d: 18, H: 34, ch: ['土星', 'Saturn'], at: ['1981 年 8 月', 'August 1981'], mus: 'awe', caps: [[0.08, 0.4, ['土星。它貼著光環的外側飛過去。', 'Saturn. It flies just outside the rings.']], [0.58, 0.95, ['剛飛過,相機的轉台就卡住了。工程師後來學會轉動整艘船來拍照。', 'Just past the planet its camera platform jams. Engineers learn to turn the whole ship instead.']]] },
  { k: 'cruise', d: 13, mus: 'lone', caps: [[0.36, 0.74, ['任務本來到這裡就結束。但它還活著,於是大家決定:再往前飛。', 'The mission was meant to end here. But it is still alive, so they decide to keep going.']]] },
  { k: 'fly', body: 'Uranus', d: 16, H: 26, ch: ['天王星', 'Uranus'], at: ['1986 年 1 月', 'January 1986'], mus: 'lone', caps: [[0.08, 0.42, ['天王星,一顆躺著轉的行星。', 'Uranus, a planet lying on its side.']], [0.56, 0.94, ['到今天,只有它來過這裡。', 'To this day, nothing else has been here.']]] },
  { k: 'cruise', d: 12, mus: 'lone', caps: [[0.36, 0.72, ['離太陽越來越遠,陽光只剩地球上的千分之一。', 'So far out, sunlight is a thousandth of what it is on Earth.']]] },
  { k: 'fly', body: 'Neptune', d: 18, H: 17, ch: ['海王星', 'Neptune'], at: ['1989 年 8 月', 'August 1989'], mus: 'awe', caps: [[0.08, 0.4, ['海王星。飛了十二年,最後一顆行星。', 'Neptune. Twelve years out, the last planet.']], [0.48, 0.92, ['它從北極上空不到 5,000 公里掠過,一生中最近的一次。', 'It skims less than 5,000 kilometres above the north pole, the closest pass of its life.']]] },
  { k: 'leave', d: 12, to: '2006-01-01', rate: 864e5 * 900, ch: ['離開太陽系', 'Leaving the solar system'], mus: 'lone', caps: [[0.5, 0.96, ['前面沒有行星了。它往南邊飛,離開所有行星的軌道面。', 'There are no more planets ahead. It heads south, out of the plane they all share.']]] },
  fRec({ d: 7, via: 'dis', m: fD('2006-01-01'), cap: ['船上帶著一張金唱片:55 種語言的問候、90 分鐘的音樂,還有一張回家的地圖。', 'On board is a golden record: greetings in 55 languages, 90 minutes of music, and a map to where we live.'] }),
  { k: 'leave', d: 13, from: '2006-01-01', rate: 864e5 * 900, via: 'dis', dIn: 6, mus: 'lone', caps: [[0.12, 0.5, ['2018 年 11 月,它飛出太陽風的邊界,進入星際空間。', 'In November 2018 it crosses the edge of the solar wind and enters interstellar space.']]] },
  { k: 'now', d: 12, ch: ['現在', 'Right now'], mus: 'calm', endcard: false, caps: [[0.1, 0.52, ['這是它此刻的位置。那個亮點是太陽,地球就在旁邊。', 'This is where it is at this moment. The bright point is the Sun, with the Earth beside it.']], [0.58, 1, ['四十多年了,它還在往外飛。', 'After more than forty years, it is still going.']]] },
]);
