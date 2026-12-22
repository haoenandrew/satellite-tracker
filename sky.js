/* sky.js — 「天象」分頁:今晚的月亮與行星、三晚觀星條件、日食月食(含地球上的可見範圍圖)、一年天象行事曆。
 * 全部由 astronomy-engine 在瀏覽器算(和太陽系模式同一份,第一次用到才載入),不連外部 API;雲量沿用 observer.js 的 Open-Meteo。
 * 可見範圍圖:每 0.5° 一點,用太陽、月球的實際位置算「被遮住的面積」,不含月球邊緣地形,全食帶邊界可能差幾公里。
 * 時間一律用 tnHM / metMD(選了城市就是當地時間)。 */
const SKY = { box: null, lib: null, key: '', data: null, busy: false, all: false, open: new Set(), map: null, cal: null, calKey: '' };
const SKY_PL = [
  { b: 'Mercury', zh: '水星', en: 'Mercury', col: '#c9c4bd', min: 4, tz: '最難看到的一顆,只在日落後或日出前貼近地平線短暫出現。', te: 'The hardest one: low near the horizon just after sunset or before sunrise.' },
  { b: 'Venus', zh: '金星', en: 'Venus', col: '#fff1c4', min: 5, tz: '全天最亮的「星星」。用小望遠鏡看得到它像月亮一樣有圓缺。', te: 'The brightest “star” of all. A small telescope shows Moon-like phases.' },
  { b: 'Mars', zh: '火星', en: 'Mars', col: '#ff9466', min: 10, tz: '橘紅色、不閃爍的光點。', te: 'A steady orange-red point of light.' },
  { b: 'Jupiter', zh: '木星', en: 'Jupiter', col: '#f3d9b0', min: 10, tz: '很亮的白光。雙筒望遠鏡拿穩,就看得到旁邊排成一線的四顆衛星。', te: 'Brilliant white. Steady binoculars show its four big moons in a line.' },
  { b: 'Saturn', zh: '土星', en: 'Saturn', col: '#e8d49a', min: 10, tz: '淡黃色的穩定光點。看土星環要用放大約 30 倍的天文望遠鏡。', te: 'A steady pale-yellow point. A telescope at about 30x shows the rings.' },
];
const skyP = (b) => SKY_PL.find((p) => p.b === b);
function skyLib() {
  if (window.Astronomy) return Promise.resolve();
  if (!SKY.lib) SKY.lib = solLoadScript(SOL_LIBS[0]).catch((e) => { SKY.lib = null; throw e; });
  return SKY.lib;
}
const skyOb = () => new Astronomy.Observer(obs.lat, obs.lon, 0);
const skyHM = (ms) => tnHM(Math.round(ms / 60000) * 60000);      // 四捨五入到分
const skyNw = (x) => x.split(' · ').map((y) => `<span>${esc(y)}</span>`).join(' · ');      // 每一小段不要從中間斷行
const skyMs = (t) => (t.date || t).getTime();
function skyHor(body, ms, ob) {
  const t = Astronomy.MakeTime(new Date(ms)), e = Astronomy.Equator(body, t, ob, true, true), h = Astronomy.Horizon(t, ob, e.ra, e.dec, 'normal');
  return { alt: h.altitude, az: h.azimuth, v: e.vec };
}
const skySep = (a, b) => Astronomy.AngleBetween(a, b);
const skyDeg = (x) => (x < 1 ? x.toFixed(1) : String(Math.round(x * 10) / 10));

/* ---------- 月亮 ---------- */
const SKY_PH = [['新月', 'New Moon'], ['眉月', 'Waxing crescent'], ['上弦月', 'First quarter'], ['盈凸月', 'Waxing gibbous'], ['滿月', 'Full Moon'], ['虧凸月', 'Waning gibbous'], ['下弦月', 'Last quarter'], ['殘月', 'Waning crescent']];
/* 主相位(新、上弦、滿、下弦)只在前後約 12 小時內使用,其餘用中間的名稱 */
function skyPhName(d) { for (let q = 0; q < 4; q++) if (Math.abs(((d - q * 90 + 540) % 360) - 180) < 6.5) return SKY_PH[q * 2]; return SKY_PH[Math.floor(d / 90) * 2 + 1]; }
function skyMoonSvg(d, south) {
  const R = 30, k = Math.cos(d * D2R), wax = d < 180, rx = Math.abs(R * k), lit = `M0 ${-R}A${R} ${R} 0 0 1 0 ${R}A${rx.toFixed(2)} ${R} 0 0 ${k > 0 ? 0 : 1} 0 ${-R}Z`;
  const flip = (wax ? 1 : -1) * (south ? -1 : 1);
  return `<svg class="sk-moon" viewBox="-34 -34 68 68" width="68" height="68" aria-hidden="true"><circle r="${R}" fill="#2a3040" stroke="rgba(150,165,190,.45)"/><path transform="scale(${flip} 1)" d="${lit}" fill="#f2ecd8"/></svg>`;
}
function skyMoon(now) {
  const A = Astronomy, d = A.MoonPhase(new Date(now)), next = (x) => skyMs(A.SearchMoonPhase(x, new Date(now), 40)), full = next(180), o = { d, k: A.Illumination('Moon', new Date(now)).phase_fraction, full, nw: next(0), super: skyMoonDist(full) < 361000 };
  if (obs) {
    const ob = skyOb(), f = (dir) => { const t = A.SearchRiseSet('Moon', ob, dir, new Date(now), 2); return t ? skyMs(t) : null; }, h = skyHor('Moon', now, ob);
    Object.assign(o, { up: h.alt > 0, alt: h.alt, az: h.az, rise: f(1), set: f(-1) });
  }
  return o;
}
const skyMoonDist = (ms) => { const m = Astronomy.GeoMoon(new Date(ms)); return Math.hypot(m.x, m.y, m.z) * Astronomy.KM_PER_AU; };

/* ---------- 今晚的行星 ---------- */
function skyPlanets(win) {
  const ob = skyOb(), out = [];
  for (const p of SKY_PL) {
    const S = []; for (let ms = win.a; ms <= win.b; ms += 600e3) { const h = skyHor(p.b, ms, ob); if (h.alt >= p.min) S.push({ ms, ...h }); }
    if (S.length < 2) continue;
    const top = S.reduce((a, b) => (b.alt > a.alt ? b : a)), mag = Astronomy.Illumination(p.b, new Date(top.ms)).mag;
    if (mag > 3) continue;                       // 太貼近太陽時很暗
    out.push({ p, a: S[0].ms, b: S[S.length - 1].ms, top, mag });
  }
  return out;
}
const skyMag = (m) => (m < -3 ? tx('超級亮', 'dazzling') : m < -1 ? tx('非常亮', 'very bright') : m < 0.7 ? tx('很亮', 'bright') : tx('普通亮', 'moderate'));

/* ---------- 三晚觀星條件:雲量 + 月光 ---------- */
function skyNights(cloud) {
  const ob = skyOb(), out = []; let from = Date.now();
  for (let i = 0; i < 3; i++) {
    const w = tnNight(from); if (!w) break; from = w.b + 3600e3;
    const T = []; for (let ms = Math.ceil(w.a / 3600e3) * 3600e3; ms <= w.b; ms += 3600e3) {
      const c = cloudAt(cloud, ms); if (c == null) continue; const m = skyHor('Moon', ms, ob), k = Astronomy.Illumination('Moon', new Date(ms)).phase_fraction;
      T.push({ ms, c, m: m.alt > 0 ? k * Math.min(1, m.alt / 25) : 0 });
    }
    if (T.length < 3) continue;
    let best = null; for (let j = 0; j + 1 < T.length; j++) { const c = (T[j].c + T[j + 1].c) / 2, m = (T[j].m + T[j + 1].m) / 2, v = (1 - c / 100) * (1 - 0.45 * m); if (!best || v > best.v + 0.03) best = { v, c, m, a: T[j].ms, b: T[j + 1].ms + 3600e3 }; }
    out.push({ w, ...best, b: Math.min(best.b, w.b) });
  }
  return out;
}

/* ---------- 日食、月食 ---------- */
/* 太陽與月球的地固座標(公里) */
function skyEcef(ms) {
  const A = Astronomy, t = A.MakeTime(new Date(ms)), R = A.Rotation_EQJ_EQD(t), g = A.SiderealTime(t) * 15 * D2R, c = Math.cos(g), s = Math.sin(g);
  const f = (v) => { const q = A.RotateVector(R, v), k = A.KM_PER_AU; return [(q.x * c + q.y * s) * k, (-q.x * s + q.y * c) * k, q.z * k]; };
  return { ms, s: f(A.GeoVector('Sun', t, true)), m: f(A.GeoMoon(t)) };
}
const SKY_F = 1 / 298.257223563, SKY_E2 = SKY_F * (2 - SKY_F);
function skyGround(lat, lon) {
  const a = lat * D2R, o = lon * D2R, n = RE / Math.sqrt(1 - SKY_E2 * Math.sin(a) ** 2), u = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
  return { u, g: [n * u[0], n * u[1], n * (1 - SKY_E2) * u[2]] };
}
/* 太陽被遮住的面積比例(0–1);太陽在地平線下回傳 0 */
function skyObsc(P, q) {
  const { u, g } = P, sx = q.s[0] - g[0], sy = q.s[1] - g[1], sz = q.s[2] - g[2]; if (sx * u[0] + sy * u[1] + sz * u[2] < -1.3e6) return 0;      // 約 −0.5°(含大氣折射)
  const mx = q.m[0] - g[0], my = q.m[1] - g[1], mz = q.m[2] - g[2], ds = Math.sqrt(sx * sx + sy * sy + sz * sz), dm = Math.sqrt(mx * mx + my * my + mz * mz);
  const rs = 695700 / ds, rm = 1737.4 / dm, cs = (sx * mx + sy * my + sz * mz) / ds / dm; if (cs < 0.99994) return 0;
  const d = Math.acos(Math.min(1, cs)); if (d >= rs + rm) return 0; if (d <= Math.abs(rs - rm)) { P.core = true; return rm >= rs ? 1 : (rm / rs) ** 2; }
  const a = Math.acos((d * d + rs * rs - rm * rm) / (2 * d * rs)), b = Math.acos((d * d + rm * rm - rs * rs) / (2 * d * rm));
  return (rs * rs * (a - Math.sin(2 * a) / 2) + rm * rm * (b - Math.sin(2 * b) / 2)) / (Math.PI * rs * rs);
}
/* 某地看到的日食:用自己的遮蔽函式每分鐘取樣,日出日落中的帶食也算對 */
function skySolarAt(pk) {
  const P = skyGround(obs.lat, obs.lon); let a = 0, b = 0, m = { v: 0 };
  for (let ms = pk - 4 * 3600e3; ms <= pk + 4 * 3600e3; ms += 60000) { const v = skyObsc(P, skyEcef(ms)); if (v > 0) { if (!a) a = ms; b = ms; if (v > m.v) m = { v, ms }; } }
  if (!a || m.v < 0.002) return null;
  const ob = skyOb(), h = (x) => skyHor('Sun', x, ob); return { a, b, max: m.ms, v: m.v, core: !!P.core, hA: h(a), hM: h(m.ms), hB: h(b) };
}
function skyLunarAt(e) {
  const M = 60000, half = (e.kind === 'penumbral' ? e.sd_penum : e.sd_partial) * M, ob = skyOb(), S = [];
  for (let ms = e.pk - half; ms <= e.pk + half; ms += 2 * M) { const h = skyHor('Moon', ms, ob); if (h.alt > 0) S.push({ ms, ...h }); }
  if (S.length < 3) return null;
  const mid = S.reduce((x, y) => (Math.abs(y.ms - e.pk) < Math.abs(x.ms - e.pk) ? y : x)), atPk = Math.abs(mid.ms - e.pk) < 3 * M && mid.alt > 5;
  const near = atPk ? mid : S.reduce((x, y) => (y.alt > x.alt ? y : x));      // 食甚時月亮在地平線附近或以下:改用月亮最高的時刻
  return { a: S[0].ms, b: S[S.length - 1].ms, near, whole: S[0].ms - (e.pk - half) < 3 * M && e.pk + half - S[S.length - 1].ms < 3 * M, atPk };
}
async function skyEclipses() {
  const A = Astronomy, now = Date.now(), end = now + 8 * 365.25 * 864e5, out = []; let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 > 14) { await tnYield(); t0 = performance.now(); } };
  for (let e = A.SearchLunarEclipse(new Date(now - 6 * 3600e3)); skyMs(e.peak) < end; e = A.NextLunarEclipse(e.peak)) {
    const o = { t: 'L', kind: e.kind, pk: skyMs(e.peak), obsc: e.obscuration, sd_penum: e.sd_penum, sd_partial: e.sd_partial, sd_total: e.sd_total }; if (o.pk + e.sd_penum * 60000 < now) continue;
    if (obs) o.me = skyLunarAt(o); out.push(o); await rest();
  }
  for (let e = A.SearchGlobalSolarEclipse(new Date(now - 6 * 3600e3)); skyMs(e.peak) < end; e = A.NextGlobalSolarEclipse(e.peak)) {
    const o = { t: 'S', kind: e.kind, pk: skyMs(e.peak), lat: e.latitude, lon: e.longitude }; if (o.pk + 3.5 * 3600e3 < now) continue;
    if (obs) o.me = skySolarAt(o.pk); out.push(o); await rest();
  }
  return out.sort((a, b) => a.pk - b.pk);
}
const SKY_EN = { S: { partial: ['日偏食', 'Partial solar eclipse'], annular: ['日環食', 'Annular solar eclipse'], total: ['日全食', 'Total solar eclipse'], hybrid: ['全環食', 'Hybrid solar eclipse'] }, L: { penumbral: ['半影月食', 'Penumbral lunar eclipse'], partial: ['月偏食', 'Partial lunar eclipse'], total: ['月全食', 'Total lunar eclipse'] } };
const skyEName = (e) => tx(...SKY_EN[e.t][e.kind]);

/* ---------- 一年天象行事曆 ---------- */
/* 夜裡(太陽低於 −6°)目標都夠高的最好時刻;找不到回傳 null */
function skyBest(bodies, from, to, min) {
  const ob = skyOb(); let best = null;
  for (let ms = from; ms <= to; ms += 900e3) {
    if (skyHor('Sun', ms, ob).alt > (min < 8 ? -5 : TN_DARK)) continue;
    const H = bodies.map((b) => skyHor(b, ms, ob)), alt = Math.min(...H.map((h) => h.alt)); if (alt < min) continue;
    const sep = H.length > 1 ? skySep(H[0].v, H[1].v) : 0, v = H.length > 1 ? -sep * 20 + Math.min(alt, 35) : alt; if (!best || v > best.v) best = { v, ms, H, sep, alt };
  }
  return best;
}
async function skyCalendar(alive) {
  const A = Astronomy, now = Date.now(), end = now + 366 * 864e5, D = 864e5, out = []; let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 > 14) { await tnYield(); t0 = performance.now(); } return alive(); };
  const add = (o) => { if (o.t >= now - 12 * 3600e3 && o.t < end) out.push(o); }, noon = (ms) => { const off = (12 - (obs ? obs.lon : 120) / 15) * 3600e3; return Math.floor((ms - off) / D) * D + off; };
  // 二分二至
  for (const y of [new Date(now).getUTCFullYear(), new Date(now).getUTCFullYear() + 1]) { const s = A.Seasons(y); [['mar_equinox', '春分', 'March equinox', '太陽直射赤道,全球晝夜大約等長。', 'The Sun is over the equator; day and night are about equal.'], ['jun_solstice', '夏至', 'June solstice', '北半球白天最長的一天,太陽直射北回歸線(經過嘉義、花蓮)。', 'The longest day in the northern hemisphere.'], ['sep_equinox', '秋分', 'September equinox', '太陽再次直射赤道,之後北半球夜晚變長。', 'The Sun crosses the equator again; northern nights grow longer.'], ['dec_solstice', '冬至', 'December solstice', '北半球夜晚最長的一天。', 'The longest night in the northern hemisphere.']].forEach(([k, z, e, dz, de]) => add({ id: k + y, ic: 'sun', t: skyMs(s[k]), zh: z, en: e, dz, de })); }
  // 最大與最小的滿月
  const F = []; for (let f = A.SearchMoonPhase(180, new Date(now - 12 * 3600e3), 40); skyMs(f) < end; f = A.SearchMoonPhase(180, new Date(skyMs(f) + 5 * D), 40)) F.push([skyMs(f), skyMoonDist(skyMs(f))]);
  for (const [i, z, e] of [[F.reduce((a, b) => (b[1] < a[1] ? b : a)), '未來一年最大的滿月(超級月亮)', 'Largest full Moon of the coming year'], [F.reduce((a, b) => (b[1] > a[1] ? b : a)), '未來一年最小的滿月', 'Smallest full Moon of the coming year']]) {
    const n = Math.round(i[1] / 100) * 100; add({ id: 'fm' + i[0], ic: 'moon', big: z[5] === '大', t: i[0], zh: z, en: e, look: ['Moon'], win: 1, dz: `距離地球約 ${n.toLocaleString()} 公里。和平均相比大小差大約 7%,肉眼不容易察覺;月亮剛升起時和風景一起看最震撼。`, de: `About ${n.toLocaleString()} km away. The size differs from average by only about 7%; it looks most impressive near moonrise.` });
  }
  // 外行星衝日
  for (const p of ['Mars', 'Jupiter', 'Saturn']) {
    const t = skyMs(A.SearchRelativeLongitude(p, 0, new Date(now - D))), q = skyP(p); add({ id: 'op' + p, ic: 'planet', big: 1, t, zh: `${q.zh}衝`, en: `${q.en} at opposition`, look: [p], win: 1, dz: `${q.zh}、地球、太陽排成一線:今年離我們最近、最亮,而且整晚都看得到。前後一個月都適合觀賞。${q.tz}`, de: `${q.en}, Earth and the Sun line up: closest and brightest of the year, up all night. Good for a month either side. ${q.te}` });
  }
  // 內行星大距
  for (const p of ['Mercury', 'Venus']) {
    const q = skyP(p); let s = new Date(now - D);
    for (let i = 0; i < 8; i++) {
      const m = A.SearchMaxElongation(p, s), t = skyMs(m.time); if (t > end) break; s = new Date(t + 5 * D); const eve = m.visibility === 'evening';
      if (p === 'Mercury' && obs) { const b = skyBest([p], noon(t), noon(t) + D, 7); if (!b) { if (!await rest()) return null; continue; } }      // 水星太低的那幾次不列
      add({ id: 'el' + p + t, ic: 'planet', t, zh: `${q.zh}${eve ? '東' : '西'}大距`, en: `${q.en} at greatest elongation`, look: [p], win: 1, min: p === 'Mercury' ? 5 : 8,
        dz: `${q.zh}離太陽最遠(${m.elongation.toFixed(0)}°),是${eve ? '日落後在西方' : '日出前在東方'}找它的好時機。${q.tz}`, de: `${q.en} is farthest from the Sun (${m.elongation.toFixed(0)}°): look ${eve ? 'west after sunset' : 'east before sunrise'}. ${q.te}` });
    }
  }
  if (!await rest()) return null;
  // 行星互相靠近
  const N = SKY_PL.length, V = []; for (let ms = now - D; ms < end + D; ms += D) { V.push([ms, A.GeoVector('Sun', new Date(ms), true), ...SKY_PL.map((p) => A.GeoVector(p.b, new Date(ms), true))]); if (!await rest()) return null; }
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) for (let k = 1; k < V.length - 1; k++) {
    const f = (x) => skySep(V[x][i + 2], V[x][j + 2]), c = f(k); if (c > 2 || c > f(k - 1) || c >= f(k + 1) || skySep(V[k][1], V[k][i + 2]) < 14) continue;
    let b = obs ? null : { sep: c, ms: V[k][0] }; if (obs) for (const d of [-1, 0, 1]) { const q = skyBest([SKY_PL[i].b, SKY_PL[j].b], noon(V[k][0]) + d * D, noon(V[k][0]) + (d + 1) * D, 6); if (q && (!b || q.sep < b.sep)) b = q; }
    if (!b || b.sep > 1.6) continue; const [p, q] = [SKY_PL[i], SKY_PL[j]];
    add({ id: 'pp' + i + j + k, ic: 'planet', big: b.sep < 0.7, t: b.ms, at: obs ? b : null, look: [p.b, q.b], zh: `${p.zh}與${q.zh}靠在一起`, en: `${p.en} close to ${q.en}`, dz: `兩顆行星只相距 ${skyDeg(b.sep)}°(滿月寬 0.5°),肉眼一眼就能同時看到。`, de: `Only ${skyDeg(b.sep)}° apart (the full Moon is 0.5° wide): both in one glance.` });
  }
  // 月亮靠近亮行星
  if (obs) {
    const ob = skyOb();
    for (const p of SKY_PL.slice(1)) {
      let a = 99, c = 99, tm = 0;
      for (let ms = now - D / 2; ms < end; ms += D / 4) {
        const t = A.MakeTime(new Date(ms)), s = skySep(A.Equator('Moon', t, ob, true, true).vec, A.Equator(p.b, t, ob, true, true).vec);
        if (c < 5 && c <= a && c < s) { const q = skyBest(['Moon', p.b], tm - 10 * 3600e3, tm + 10 * 3600e3, 8); if (q && q.sep < 1.7) add({ id: 'mp' + p.b + tm, ic: 'moon', t: q.ms, at: q, look: ['Moon', p.b], zh: `月亮靠近${p.zh}`, en: `Moon close to ${p.en}`, dz: `月亮旁邊 ${skyDeg(q.sep)}° 的亮點就是${p.zh}。${p.tz}`, de: `The bright point ${skyDeg(q.sep)}° from the Moon is ${p.en}. ${p.te}` }); }
        a = c; c = s; tm = ms; if (!await rest()) return null;
      }
    }
  }
  // 三大流星雨:細節在流星雨區塊
  metUpcoming().filter((m) => m.s.big).forEach((m) => add({ id: 'met' + m.s.c, ic: 'meteor', big: 1, t: m.n ? m.n.t : m.pk, met: m.s.c, zh: m.s.zh, en: m.s.en }));
  // 需要「當晚最佳時刻」的項目
  if (obs) for (const o of out) if (o.win) { o.at = skyBest(o.look, noon(o.t), noon(o.t) + D, o.min || 10) || skyBest(o.look, noon(o.t) - D, noon(o.t), o.min || 10); if (!await rest()) return null; }
  return out.sort((x, y) => x.t - y.t);
}

/* ---------- 主流程 ---------- */
async function skyRefresh() {
  if (!SKY.box) return;
  const key = (obs ? `${obs.lat.toFixed(2)},${obs.lon.toFixed(2)}` : '-') + '|' + Math.floor(Date.now() / 1800e3), alive = () => SKY.key === key;
  if (SKY.key === key && (SKY.data || SKY.busy)) { skyDraw(); return; }
  if (SKY.key.split('|')[0] !== key.split('|')[0]) { SKY.data = null; SKY.cal = null; SKY.calKey = ''; }
  SKY.key = key; SKY.busy = true; SKY.err = false; skyDraw();
  try {
    await skyLib(); const now = Date.now(), d = { moon: skyMoon(now) };
    if (obs) {
      const win = tnNight(now); d.win = win; d.pl = win ? skyPlanets(win) : []; const ob = skyOb(), f = (dir, alt, from) => { const t = Astronomy.SearchAltitude('Sun', ob, dir, new Date(from), 1.2, alt); return t ? skyMs(t) : null; };
      const ss = Astronomy.SearchRiseSet('Sun', ob, -1, new Date(win ? win.dusk - 3 * 3600e3 : now), 1.2), sr = Astronomy.SearchRiseSet('Sun', ob, 1, new Date(win ? win.b : now), 1.2);
      d.sun = { set: ss && skyMs(ss), rise: sr && skyMs(sr), dark: win && f(-1, -18, win.dusk - 3600e3), light: win && f(1, -18, win.b - 5 * 3600e3) };
    }
    if (!alive()) return; SKY.data = Object.assign(d, SKY.data && { ecl: SKY.data.ecl, nights: SKY.data.nights }); skyDraw(); if (typeof tnDraw === 'function') tnDraw();
    if (obs) { const c = await loadCloud(); if (!alive()) return; d.nights = skyNights(c); skyDraw(); }
    const ecl = await skyEclipses(); if (!alive()) return; d.ecl = ecl; skyDraw(); if (typeof tnDraw === 'function') tnDraw();
    const ck = key.split('|')[0] + tnDay(now); if (SKY.calKey !== ck) { const cal = await skyCalendar(alive); if (!cal || !alive()) return; SKY.cal = cal; SKY.calKey = ck; }
  } catch (e) { if (!alive()) return; console.warn('sky', e); SKY.err = true; SKY.key = ''; }
  SKY.busy = false; skyDraw();
}

/* ---------- 文字 ---------- */
const skyYMD = (ms) => new Date(ms).toLocaleDateString(locale(), { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: tnTz() });
const skyWhen = (ms) => { const d = metDays(ms); return d <= 0 ? tx('今天', 'today') : d === 1 ? tx('明天', 'tomorrow') : d < 400 ? tx(`還有 ${d} 天`, `in ${d} days`) : tx(`還有 ${(d / 365.25).toFixed(1)} 年`, `in ${(d / 365.25).toFixed(1)} years`); };
/* 夜裡的時刻:過了半夜要標日期,避免跑錯天 */
const skyT = (ms, ref) => { const d = tnDay(ms) - tnDay(ref); return (!d ? '' : d === 1 && Math.abs(ref - Date.now()) < 6e4 ? tx('明天 ', 'tomorrow ') : `${metMD(ms)} `) + skyHM(ms); };
const skyPct = (v) => (v > 0.995 ? 100 : Math.max(1, Math.round(v * 100)));
const skyHow = (e) => (e.t === 'L'
  ? tx({ penumbral: '月亮只會稍微變暗,肉眼幾乎看不出來。', partial: '月亮有一部分被地球的影子咬掉,肉眼就能看,不用任何器材。', total: '整個月亮進入地球影子,變成暗紅色。肉眼就能看,不用任何器材。' }[e.kind], { penumbral: 'The Moon only dims slightly; hard to notice by eye.', partial: 'Earth’s shadow takes a bite out of the Moon. Safe to watch with the naked eye.', total: 'The whole Moon enters Earth’s shadow and turns dark red. Safe with the naked eye.' }[e.kind])
  : tx({ partial: '月亮遮住一部分太陽,像被咬了一口。', annular: '月亮離地球比較遠,遮不滿太陽,在環食帶上會看到一圈「火環」。', total: '在全食帶上,太陽會被完全遮住,白天突然變黑,看得到日冕。', hybrid: '路徑上有些地方是全食,有些是環食。' }[e.kind], { partial: 'The Moon covers part of the Sun.', annular: 'The Moon is too far away to cover the Sun fully, leaving a “ring of fire” along the path.', total: 'Along the path the Sun is fully covered, day turns dark and the corona appears.', hybrid: 'Total along part of the path, annular elsewhere.' }[e.kind]));

/* ---------- 「今晚看什麼」裡的一行 ---------- */
function skyLineHtml() {
  const d = SKY.data; if (!obs || !d || !d.moon) return '';
  const e = (d.ecl || []).find((x) => x.me && x.kind !== 'penumbral' && x.pk - Date.now() < 45 * 864e5), names = (d.pl || []).map((x) => tx(x.p.zh, x.p.en));
  const a = e ? tx(`${skyEName(e)}:${skyWhen(e.pk)}`, `${skyEName(e)} ${skyWhen(e.pk)}`) : names.length ? tx(`看得到${names.join('、')}`, `Planets up: ${names.join(', ')}`) : tx(...skyPhName(d.moon.d)), days = metDays(d.moon.full);
  const b = `${tx(...skyPhName(d.moon.d))} ${Math.round(d.moon.k * 100)}%${d.moon.super && days < 8 ? ' · ' + tx(`超級月亮${days <= 0 ? '就在今晚' : skyWhen(d.moon.full)}`, `supermoon ${skyWhen(d.moon.full)}`) : ''}`;
  return `<button type="button" class="tn-met" id="tnSky">${ic('moon')}<span><b>${esc(a)}</b><small>${esc(b)}</small></span></button>`;
}

/* ---------- 畫面 ---------- */
function skyTonightHtml() {
  const d = SKY.data, now = Date.now(), head = `<div class="tn-h"><h3>${esc(tx('今晚的天空', 'Tonight’s sky'))}</h3>${obs ? `<button type="button" class="tn-loc" data-s="loc">${ic('pin', 'tiny')}<span>${esc(obsName())}</span></button>` : ''}</div>`;
  if (!d) return `<section class="tn">${head}<p class="tn-msg" role="status">${esc(SKY.err ? tx('天文資料載入失敗,請確認網路。', 'Could not load. Check your connection.') : tx('正在計算…', 'Calculating…'))}</p>${SKY.err ? `<button type="button" class="tn-b" data-s="retry">${esc(tx('再試一次', 'Try again'))}</button>` : ''}</section>`;
  const m = d.moon, li = [];
  if (obs) { if (m.up) li.push(tx(`現在在${tnDir(m.az)},仰角 ${Math.round(m.alt)}°`, `Now in the ${tnDir(m.az)}, ${Math.round(m.alt)}° up`)); const ev = [['rise', '月出', 'rises'], ['set', '月落', 'sets']].filter(([k]) => m[k]).sort((a, b) => m[a[0]] - m[b[0]]); li.push(ev.map(([k, z, e]) => tx(`${z} ${skyT(m[k], now)}`, `${e} ${skyT(m[k], now)}`)).join(' · ')); }
  const nx = [[m.full, m.super ? tx('滿月(超級月亮)', 'Full Moon (supermoon)') : tx('滿月', 'Full Moon')], [m.nw, tx('新月', 'New Moon')]].sort((a, b) => a[0] - b[0]); li.push(nx.map(([t, n]) => `${n} ${metMD(t)}`).join(' · '));
  const moon = `<div class="sk-m">${skyMoonSvg(m.d, obs && obs.lat < 0)}<div><b>${esc(tx(...skyPhName(m.d)))}<span>${Math.round(m.k * 100)}%</span></b>${li.map((x) => `<small>${skyNw(x)}</small>`).join('')}</div></div>`;
  if (!obs) return `<section class="tn">${head}${moon}<p class="tn-msg">${esc(tx('設定位置,就能看到今晚有哪些行星、往哪裡看,以及你那裡看得到的日食和月食。', 'Set your location for planets, directions and the eclipses you can see.'))}</p><button type="button" class="tn-b main" data-s="loc">${ic('pin', 'tiny')} ${esc(tx('設定位置', 'Set location'))}</button></section>`;
  const s = d.sun || {}, sun = [s.set && tx(`日落 ${skyHM(s.set)}`, `Sunset ${skyHM(s.set)}`), s.dark && tx(`全黑 ${skyHM(s.dark)}`, `fully dark ${skyHM(s.dark)}`), s.light && s.light > s.dark && tx(`天開始亮 ${skyHM(s.light)}`, `dawn ${skyHM(s.light)}`), s.rise && tx(`日出 ${skyHM(s.rise)}`, `sunrise ${skyHM(s.rise)}`)].filter(Boolean).join(' · ');
  const pl = d.pl.length ? `<h4>${esc(tx('看得到的行星', 'Planets you can see'))}</h4>${d.pl.map((x) => `<details class="sk-p" data-k="${x.p.b}"${SKY.open.has(x.p.b) ? ' open' : ''}><summary><i style="background:${x.p.col}"></i><b>${esc(tx(x.p.zh, x.p.en))}</b><span>${esc(`${skyHM(x.a)}–${skyHM(x.b)}`)}</span><small>${esc(tnDir(x.top.az))}</small></summary>
      <p>${esc(tx(`最好的時間約 ${skyHM(x.top.ms)},在${tnDir(x.top.az)}、仰角 ${Math.round(x.top.alt)}°(${tnHigh(x.top.alt)})。${skyMag(x.mag)}(${x.mag.toFixed(1)} 等)。`, `Best around ${skyHM(x.top.ms)}, ${tnDir(x.top.az)}, ${Math.round(x.top.alt)}° up (${tnHigh(x.top.alt)}). ${skyMag(x.mag)} (mag ${x.mag.toFixed(1)}).`))} ${esc(tx(x.p.tz, x.p.te))}</p></details>`).join('')}
      <button type="button" class="tn-b main sk-w" data-s="planets">${ic('eye', 'tiny')} ${esc(tx('在天空中找到它們', 'Find them in the sky'))}</button>`
    : `<p class="tn-msg">${esc(d.win ? tx('今晚亮行星都太靠近太陽或地平線,看不到。', 'The bright planets are too close to the Sun or horizon tonight.') : tx('你的位置現在天不會全黑。', 'It does not get dark where you are.'))}</p>`;
  const nt = d.nights && d.nights.length ? `<h4>${esc(tx('這幾晚適合觀星嗎', 'Good nights for stargazing'))}</h4><div class="sk-n">${d.nights.map((n) => { const c = n.v > 0.62 ? 'good' : n.v > 0.35 ? 'mid' : 'bad'; return `<div class="${c}"><small>${esc(metDays(n.w.dusk) <= 0 ? tx('今晚', 'Tonight') : metDays(n.w.dusk) === 1 ? tx('明晚', 'Tomorrow') : metMD(n.w.dusk))}</small><b>${esc({ good: tx('適合', 'Good'), mid: tx('普通', 'Fair'), bad: tx('不太行', 'Poor') }[c])}</b><small>${esc(tx(`${skyHM(n.a)} 起最好`, `from ${skyHM(n.a)}`))}</small><small>${esc(tx(`雲量 ${Math.round(n.c)}%`, `cloud ${Math.round(n.c)}%`))}</small><small>${esc(n.m > 0.5 ? tx('月光強', 'bright Moon') : n.m > 0.12 ? tx('有月光', 'some Moon') : tx('沒有月光', 'no Moon'))}</small></div>`; }).join('')}</div>` : '';
  return `<section class="tn">${head}${moon}<p class="sk-sun">${skyNw(sun)}</p>${pl}${nt}</section>`;
}
function skyEclHtml(e) {
  const id = e.t + e.pk, q = e.me, L2 = (a, b) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`; let r = [];
  if (e.t === 'S' && q) {
    const low = (h) => h.alt < 1.5; r = [[tx('開始', 'Starts'), low(q.hA) ? tx(`${skyHM(q.a)}(日出時已經開始)`, `${skyHM(q.a)} (already under way at sunrise)`) : skyHM(q.a)], [tx('最大', 'Maximum'), tx(`${skyHM(q.max)},遮住 ${skyPct(q.v)}%`, `${skyHM(q.max)}, ${skyPct(q.v)}% covered`)], [tx('結束', 'Ends'), low(q.hB) ? tx(`${skyHM(q.b)}(日落時還沒結束)`, `${skyHM(q.b)} (still under way at sunset)`) : skyHM(q.b)], [tx('方向', 'Look'), tx(`${tnDir(q.hM.az)},仰角 ${Math.max(0, Math.round(q.hM.alt))}°`, `${tnDir(q.hM.az)}, ${Math.max(0, Math.round(q.hM.alt))}° up`)]];
  } else if (e.t === 'L' && q) {
    const M = 60000, p = e.sd_partial * M, w = e.sd_total * M, vis = (t) => t >= q.a - 3 * M && t <= q.b + 3 * M, night = tnDay(e.pk - p) !== tnDay(e.pk + p), row = (n, t) => [n, `${night ? metMD(t) + ' ' : ''}${skyHM(t)}${vis(t) ? '' : tx('(月亮在地平線下)', ' (Moon below horizon)')}`];
    if (e.kind === 'penumbral') r = [row(tx('最暗', 'Darkest'), e.pk)]; else r = [row(tx('初虧(開始缺角)', 'Partial begins'), e.pk - p), ...(w ? [row(tx('全食開始(變紅)', 'Totality begins'), e.pk - w)] : []), row(tx('食甚(最深)', 'Maximum'), e.pk), ...(w ? [row(tx('全食結束', 'Totality ends'), e.pk + w)] : []), row(tx('復圓(恢復)', 'Partial ends'), e.pk + p)];
    r.push([tx('方向', 'Look'), tx(`${tnDir(q.near.az)},仰角 ${Math.round(q.near.alt)}°${q.atPk ? '' : `(${skyHM(q.near.ms)})`}`, `${tnDir(q.near.az)}, ${Math.round(q.near.alt)}° up${q.atPk ? '' : ` (${skyHM(q.near.ms)})`}`)]);
  }
  const no = obs && !q ? `<p class="met-w">${esc(tx('你的位置看不到這一次。打開範圍圖,看哪裡看得到。', 'Not visible from your location. Open the map to see where it is.'))}</p>` : !obs ? `<p class="met-w">${esc(tx(`發生時間:${skyYMD(e.pk)} ${skyHM(e.pk)}(食甚)。設定位置後會算出你那裡看不看得到。`, `Maximum: ${skyYMD(e.pk)} ${skyHM(e.pk)}. Set your location to see whether you can watch it.`))}</p>` : '';
  const tag = e.kind === 'total' || e.kind === 'annular' ? `<em>${esc(!obs || !q ? tx('全球大事', 'Major') : e.t === 'S' && !q.core ? tx('你這裡是偏食', 'Partial for you') : e.t === 'L' && !q.atPk ? tx('只看得到一段', 'Partly visible') : tx('必看', 'Must see'))}</em>` : '';
  return `<details class="met-i" data-k="${id}"${SKY.open.has(id) ? ' open' : ''}><summary><span class="met-d sk-y">${esc(skyYMD(q ? (e.t === 'S' ? q.max : q.near.ms) : e.pk))}</span><span class="met-n"><b>${esc(skyEName(e))}</b>${tag}</span><small>${esc(skyWhen(e.pk))}</small></summary><div class="met-b"><p>${esc(skyHow(e))}</p>${r.length ? `<dl>${r.map((x) => L2(...x)).join('')}</dl>` : ''}${no}
    ${e.t === 'S' ? `<p class="sk-warn">${esc(tx('千萬不要直接看太陽,也不要用墨鏡、手機或相機代替。要用合格的日食眼鏡,或看投影。', 'Never look at the Sun directly, nor through sunglasses, a phone or a camera. Use certified eclipse glasses or projection.'))}</p>` : ''}
    <div class="tn-acts"><button type="button" class="tn-b main" data-s="map" data-e="${id}">${ic('globe', 'tiny')} ${esc(tx('哪裡看得到', 'Where it is visible'))}</button>${q ? `<button type="button" class="tn-b" data-s="ecal" data-e="${id}">${ic('clock', 'tiny')} ${esc(tx('加到行事曆', 'Add to calendar'))}</button>` : ''}${q ? `<button type="button" class="tn-b" data-s="elook" data-e="${id}">${ic('eye', 'tiny')} ${esc(tx('預覽天空', 'Preview the sky'))}</button>` : ''}</div></div></details>`;
}
function skyCalHtml(o) {
  if (o.met) return `<button type="button" class="sk-row" data-s="met" data-e="${o.met}"><span class="met-d">${esc(metMD(o.t))}</span>${ic(o.ic)}<b>${esc(tx(o.zh, o.en))}</b><small>${esc(skyWhen(o.t))}</small></button>`;
  const b = o.at, t = b ? b.ms : o.t; return `<details class="met-i sk-c" data-k="${o.id}"${SKY.open.has(o.id) ? ' open' : ''}><summary><span class="met-d">${esc(metMD(o.win && b ? b.ms : o.t))}</span>${ic(o.ic)}<span class="met-n"><b>${esc(tx(o.zh, o.en))}</b></span><small>${esc(skyWhen(t))}</small></summary><div class="met-b"><p>${esc(tx(o.dz, o.de))}</p>
    ${b ? `<p class="met-nt">${esc(tx(`${metMD(t)} ${skyHM(t)} 往${tnDir(b.H[0].az)}看,仰角 ${Math.round(b.H[0].alt)}°(${tnHigh(b.H[0].alt)})`, `${metMD(t)} ${skyHM(t)}: look ${tnDir(b.H[0].az)}, ${Math.round(b.H[0].alt)}° up (${tnHigh(b.H[0].alt)})`))}</p><div class="tn-acts"><button type="button" class="tn-b main" data-s="clook" data-e="${o.id}">${ic('eye', 'tiny')} ${esc(tx('預覽天空', 'Preview the sky'))}</button><button type="button" class="tn-b" data-s="ccal" data-e="${o.id}">${ic('clock', 'tiny')} ${esc(tx('加到行事曆', 'Add to calendar'))}</button></div>` : obs && o.look ? `<p class="met-w">${esc(tx('在你的位置太低,不容易看到。', 'Too low to see well from your location.'))}</p>` : ''}</div></details>`;
}
function skyDraw() {
  const b = SKY.box; if (!b || b.parentElement.classList.contains('hidden')) return;
  const f = document.activeElement, fk = b.contains(f) ? [f.dataset.s, f.dataset.e, f.closest('[data-k]')?.dataset.k, f.tagName] : null, d = SKY.data;
  const ecl = d && d.ecl, mine = ecl && obs ? ecl.filter((e) => e.me && e.kind !== 'penumbral') : [], list = !ecl ? null : obs && !SKY.all ? mine.slice(0, 6) : ecl.filter((e) => e.kind !== 'penumbral' || SKY.all === 2).slice(0, 16);
  const noSun = ecl && obs && !SKY.all && !mine.some((e) => e.t === 'S');
  b.innerHTML = `${skyTonightHtml()}
    <h3 class="sk-h">${esc(tx('日食與月食', 'Eclipses'))}</h3>
    ${obs ? `<div class="sk-seg" role="group">${[[false, tx('我這裡看得到', 'Visible here')], [true, tx('全世界', 'Worldwide')]].map(([v, t]) => `<button type="button" data-s="all" data-e="${v ? 1 : ''}" aria-pressed="${!!SKY.all === v}" class="${!!SKY.all === v ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>` : ''}
    ${!list ? `<p class="tn-msg" role="status">${esc(SKY.err ? tx('載入失敗。', 'Could not load.') : tx('正在計算未來 8 年…', 'Calculating the next 8 years…'))}</p>` : list.length ? `<div class="met-l">${list.map(skyEclHtml).join('')}</div>` : ''}${noSun ? `<p class="tn-msg">${esc(tx('未來 8 年你這裡看不到日食。', 'No solar eclipse is visible here in the next 8 years.'))}</p>` : ''}
    <small class="tn-f">${esc(tx('不列肉眼看不出來的半影月食。', 'Penumbral eclipses, hard to notice by eye, are left out.'))}</small>
    <h3 class="sk-h">${esc(tx('未來一年的天象', 'The year ahead'))}</h3>
    ${SKY.cal ? `<div class="met-l">${SKY.cal.filter((o) => (o.at ? o.at.ms : o.t) > Date.now() - 3 * 3600e3).map(skyCalHtml).join('')}</div>` : `<p class="tn-msg" role="status">${esc(SKY.err ? tx('載入失敗。', 'Could not load.') : tx('正在計算…', 'Calculating…'))}</p>`}
    <small class="tn-f">${esc(tx('由 astronomy-engine 計算,時間誤差通常在一分鐘內;看不看得到還要看天氣。', 'Computed with astronomy-engine, usually within a minute; weather permitting.'))}${obs ? esc(tnTzNote()) : ''}</small>`;
  b.querySelectorAll('details[data-k]').forEach((x) => (x.ontoggle = () => { x.open ? SKY.open.add(x.dataset.k) : SKY.open.delete(x.dataset.k); }));
  b.querySelectorAll('[data-s]').forEach((x) => (x.onclick = () => skyAct(x.dataset.s, x.dataset.e)));
  if (fk) { const t = [...b.querySelectorAll('button,summary')].find((x) => x.tagName === fk[3] && x.dataset.s === fk[0] && x.dataset.e === fk[1] && x.closest('[data-k]')?.dataset.k === fk[2]); t?.focus({ preventScroll: true }); }
}
function skyAct(s, id) {
  const d = SKY.data, e = d && d.ecl && d.ecl.find((x) => x.t + x.pk === id), c = SKY.cal && SKY.cal.find((x) => x.id === id);
  if (s === 'loc') showPane('obs'); else if (s === 'retry') skyRefresh(); else if (s === 'all') { SKY.all = !!id; skyDraw(); } else if (s === 'met') metOpen(id);
  else if (s === 'planets') skyLookPl(); else if (s === 'map') skyMap(e);
  else if (s === 'elook') { const q = e.me, h = e.t === 'S' ? q.hM : q.near, t = e.t === 'S' ? q.max : q.near.ms; skyLook(t, [{ ...h, n: e.t === 'S' ? tx('太陽', 'Sun') : tx('月亮', 'Moon'), col: '#ffd27a' }], skyEName(e)); }
  else if (s === 'clook') skyLook(c.at.ms, c.look.map((k, i) => ({ ...c.at.H[i], n: k === 'Moon' ? tx('月亮', 'Moon') : tx(skyP(k).zh, skyP(k).en), col: k === 'Moon' ? '#f2ecd8' : skyP(k).col })), tx(c.zh, c.en));
  else if (s === 'ccal') tnIcs(`sky-${c.id}`, c.at.ms - 900e3, c.at.ms + 1800e3, tx(c.zh, c.en), tx(`${c.dz}往${tnDir(c.at.H[0].az)}看,仰角 ${Math.round(c.at.H[0].alt)}°`, `${c.de} Look ${tnDir(c.at.H[0].az)}, ${Math.round(c.at.H[0].alt)}° up`), 'PT1H', tx('開始前 1 小時提醒', '1-hour reminder'));
  else if (s === 'ecal') tnIcs(`eclipse-${id}`, e.me.a, e.me.b, skyEName(e), `${skyHow(e)}${e.t === 'S' ? tx('一定要用日食眼鏡。', ' Always use eclipse glasses.') : ''}`, 'P1D', tx('前一天提醒', '1-day reminder'));
}

/* ---------- 仰望預覽:在天空標出目標 ---------- */
function skyLook(ms, items, title) {
  if (selected) select(null);
  lookStart(obs.lon, obs.lat, items[0].az, items[0].alt, ms, null); cometLookClear();
  const M = C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(obs.lon, obs.lat, 0)), D = 2e7, far = Number.POSITIVE_INFINITY;
  COM.lookEnts = items.map((q, i) => { const a = q.az * D2R, e = q.alt * D2R, pos = C.Matrix4.multiplyByPoint(M, new C.Cartesian3(D * Math.cos(e) * Math.sin(a), D * Math.cos(e) * Math.cos(a), D * Math.sin(e)), new C.Cartesian3());
    return viewer.entities.add({ position: pos, point: { pixelSize: 12, color: C.Color.fromCssColorString(q.col), outlineColor: C.Color.BLACK, outlineWidth: 2, disableDepthTestDistance: far }, label: { text: `${q.n}\n${tnDir(q.az)} ${Math.round(q.alt)}°`, font: '600 14px sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, i % 2 ? -34 : 34), disableDepthTestDistance: far } }); });
  satPoints.show = false; lines.show = false; LOOK.after = () => { satPoints.show = true; lines.show = true; $('#nowBtn').click(); };
  // 行星常散在天空各處:給一排按鈕,一按就轉過去
  if (items.length > 1) {
    const h = $('#lookHud'), w = document.createElement('span'); w.className = 'sk-to'; items.forEach((q, i) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn'; x.textContent = q.n; x.setAttribute('aria-pressed', !i);
      x.onclick = () => { LOOK.heading = q.az; LOOK.pitch = Math.min(85, q.alt); lookApply(); w.querySelectorAll('button').forEach((y) => y.setAttribute('aria-pressed', y === x)); }; w.append(x); }); h.insertBefore(w, h.lastElementChild);
  }
  setStatus(tx(`${title}:${metMD(ms)} ${skyHM(ms)} 的天空。拖曳可以環顧四周`, `${title}: the sky at ${metMD(ms)} ${skyHM(ms)}. Drag to look around`), 9000);
}
function skyLookPl() {
  const P = SKY.data.pl, w = SKY.data.win, ob = skyOb(); let best = null;      // 同時看得到最多顆的時刻
  for (let ms = Math.max(w.a, Date.now()); ms <= w.b; ms += 900e3) { const H = P.map((x) => ({ ...skyHor(x.p.b, ms, ob), n: tx(x.p.zh, x.p.en), col: x.p.col, min: x.p.min })).filter((h) => h.alt >= h.min), v = H.length * 100 + Math.min(...H.map((h) => h.alt)); if (H.length && (!best || v > best.v)) best = { v, ms, H }; }
  if (!best) return; const m = skyHor('Moon', best.ms, ob); if (m.alt > 3) best.H.push({ ...m, n: tx('月亮', 'Moon'), col: '#f2ecd8' });
  skyLook(best.ms, best.H, tx('今晚的行星', 'Tonight’s planets'));
}

/* ---------- 可見範圍圖(貼在地球上) ---------- */
/* 月球影子中心落在地面的位置 */
function skyAxis(q) {
  const d = q.m.map((v, i) => v - q.s[i]), n = Math.hypot(...d), u = d.map((v) => v / n), k = 1 / (1 - SKY_F), o = [q.m[0], q.m[1], q.m[2] * k], w = [u[0], u[1], u[2] * k], a = w[0] ** 2 + w[1] ** 2 + w[2] ** 2, b = o[0] * w[0] + o[1] * w[1] + o[2] * w[2], c = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - RE * RE, D = b * b - a * c; if (D < 0) return null;
  const t = (-b - Math.sqrt(D)) / a, p = q.m.map((v, i) => v + t * u[i]); return { ms: q.ms, lat: Math.atan2(p[2], Math.hypot(p[0], p[1]) * (1 - SKY_E2)) / D2R, lon: Math.atan2(p[1], p[0]) / D2R };
}
async function skyMapCanvas(e) {
  const W = 720, H = 360, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), px = im.data, Q = []; let t0 = performance.now();
  if (e.t === 'S') for (let ms = e.pk - 3.2 * 3600e3; ms <= e.pk + 3.2 * 3600e3; ms += 180e3) Q.push(skyEcef(ms));
  else { const h = (e.kind === 'penumbral' ? e.sd_penum : e.sd_partial) * 60000; for (let i = 0; i <= 12; i++) Q.push(skyEcef(e.pk - h + (h * i) / 6)); }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const P = skyGround(90 - (y + 0.5) / 2, (x + 0.5) / 2 - 180), i = (y * W + x) * 4; let c;
      if (e.t === 'S') { let v = 0; for (const q of Q) { const o = skyObsc(P, q); if (o > v) v = o; } c = v <= 0 ? [4, 7, 16, 172] : v > 0.9999 ? [255, 70, 60, 215] : [255, 205 - 95 * v, 90 - 60 * v, 45 + 150 * v]; }
      else { let n = 0; for (const q of Q) { const m = q.m, r = Math.hypot(m[0], m[1], m[2]); if ((m[0] * P.u[0] + m[1] * P.u[1] + m[2] * P.u[2]) / r > RE / r) n++; } c = n === 0 ? [4, 7, 16, 165] : n === Q.length ? [255, 150, 90, 120] : [255, 190, 130, 25 + (70 * n) / Q.length]; }
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3];
    }
    if (performance.now() - t0 > 24) { await tnYield(); t0 = performance.now(); }
  }
  g.putImageData(im, 0, 0);
  const big = document.createElement('canvas'); big.width = W * 3; big.height = H * 3; const b = big.getContext('2d'); b.imageSmoothingQuality = 'high'; b.drawImage(cv, 0, 0, W * 3, H * 3); return big;      // 放大平滑,邊界才不會有鋸齒
}
async function skyMap(e) {
  if (SKY.map) skyMapStop(); const M = (SKY.map = { e, ents: [], on: true }), G = viewer.scene.globe;
  if (selected) select(null); if (!savedView) saveView(); setStatus(tx('正在畫可見範圍…', 'Drawing the visibility map…'));
  const cv = await skyMapCanvas(e), prov = await C.SingleTileImageryProvider.fromUrl(cv.toDataURL(), { rectangle: C.Rectangle.MAX_VALUE }); if (SKY.map !== M) return;
  M.layer = viewer.imageryLayers.addImageryProvider(prov); M.light = G.enableLighting; M.night = nightLayer && nightLayer.show; G.enableLighting = false; if (nightLayer) nightLayer.show = false;
  satPoints.show = false; lines.show = false; M.sites = sites.map((s) => [s.entity, s.entity.show]); M.sites.forEach(([x]) => (x.show = false)); document.body.classList.add('sky-map');
  let lat = 15, lon = 0;
  if (e.t === 'S') {
    const T = []; for (let ms = Math.round(e.pk / 60000) * 60000 - 192 * 60000; ms <= e.pk + 3.2 * 3600e3; ms += 60000) { const p = skyAxis(skyEcef(ms)); if (p) T.push(p); }
    if (T.length > 3 && e.kind !== 'partial') {
      const col = C.Color.fromCssColorString(e.kind === 'total' ? '#ffffff' : '#ffe27a'); M.ents.push(viewer.entities.add({ polyline: { positions: C.Cartesian3.fromDegreesArray(T.flatMap((p) => [p.lon, p.lat])), width: 3, material: col, clampToGround: true } }));
      const lab = (p, big) => M.ents.push(viewer.entities.add({ position: C.Cartesian3.fromDegrees(p.lon, p.lat, 30000), point: { pixelSize: big ? 10 : 6, color: col, outlineColor: C.Color.BLACK, outlineWidth: 2 }, label: { text: skyHM(p.ms), font: '600 13px sans-serif', showBackground: true, backgroundColor: C.Color.fromCssColorString('#0b1220').withAlpha(0.8), pixelOffset: new C.Cartesian2(0, -18), distanceDisplayCondition: new C.DistanceDisplayCondition(0, big ? 1e9 : 2.2e7) } }));
      T.forEach((p) => { if (Math.round(p.ms / 60000) % 30 === 0) lab(p); });
      if (!UX.reduced) { const t1 = Date.now(), at = () => T[Math.floor(((Date.now() - t1) / 14000) % 1 * T.length)], pos = new C.CallbackProperty(() => { const p = at(); return C.Cartesian3.fromDegrees(p.lon, p.lat, 40000); }, false);
        M.ents.push(viewer.entities.add({ position: pos, point: { pixelSize: 18, color: C.Color.BLACK, outlineColor: C.Color.fromCssColorString('#ffd27a'), outlineWidth: 3 }, label: { text: tx('月球影子', 'Moon’s shadow'), font: '600 13px sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, 26) } })); }
      const m = T.reduce((a, b) => (Math.abs(b.ms - e.pk) < Math.abs(a.ms - e.pk) ? b : a)); lat = m.lat; lon = m.lon;
    } else { const q = skyEcef(e.pk), d = q.m.map((v, i) => v - q.s[i]), n = Math.hypot(...d), t = -(q.m[0] * d[0] + q.m[1] * d[1] + q.m[2] * d[2]) / n, p = q.m.map((v, i) => v + (t * d[i]) / n); lat = Math.atan2(p[2], Math.hypot(p[0], p[1])) / D2R; lon = Math.atan2(p[1], p[0]) / D2R; }      // 影子中心錯過地球:看最接近的地方
  } else { const m = skyEcef(e.pk).m; lat = Math.atan2(m[2], Math.hypot(m[0], m[1])) / D2R; lon = Math.atan2(m[1], m[0]) / D2R; }
  if (innerWidth <= 760) uxSetLeft(false); viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(lon, lat, innerWidth <= 760 ? 2.9e7 : 2.0e7), duration: UX.reduced ? 0 : 1.8 });
  const you = obs ? (e.me ? (e.t === 'S' ? tx(`${obsName()}:遮住 ${skyPct(e.me.v)}%`, `${obsName()}: ${skyPct(e.me.v)}% covered`) : e.me.whole ? tx(`${obsName()}:全程看得到`, `${obsName()}: all of it`) : tx(`${obsName()}:看得到一部分`, `${obsName()}: part of it`)) : tx(`${obsName()}:看不到`, `${obsName()}: not visible`)) : '';
  const lg = e.t === 'S' ? `<span class="sk-grad"></span><span>${esc(tx('顏色越深,太陽被遮住越多', 'Deeper colour: more of the Sun covered'))}</span>` : `<i style="background:#e58a55"></i><span>${esc(tx('全程看得到', 'All visible'))}</span><i style="background:#8d7a6a"></i><span>${esc(tx('看得到一部分', 'Part visible'))}</span><i style="background:#1a2030"></i><span>${esc(tx('看不到', 'Not visible'))}</span>`;
  document.body.insertAdjacentHTML('beforeend', `<div id="skyHud" class="sk-hud" role="region" aria-label="${esc(skyEName(e))}"><div><b>${esc(`${skyYMD(e.pk)} ${skyEName(e)}`)}</b>${you ? `<span>${esc(you)}</span>` : ''}</div><p>${lg}</p>${e.t === 'S' && e.kind !== 'partial' ? `<p>${esc(e.kind === 'total' ? tx('白線:全食帶中心,站在紅色帶上才看得到日全食', 'White line: centre of totality; only the red band sees it total') : tx('黃線:環食帶中心,附近看得到火環', 'Yellow line: centre of the annular path'))}</p>` : ''}<button type="button" class="tn-b main" id="skyMapX">${esc(tx('關閉範圍圖', 'Close map'))}</button></div>`);
  $('#skyMapX').onclick = () => skyMapStop(true); setStatus('');
}
function skyMapStop(back) {
  const M = SKY.map; if (!M) return; SKY.map = null; $('#skyHud')?.remove(); document.body.classList.remove('sky-map'); if (!M.layer) return;
  viewer.imageryLayers.remove(M.layer); M.ents.forEach((x) => viewer.entities.remove(x)); viewer.scene.globe.enableLighting = M.light; if (nightLayer) nightLayer.show = M.night; satPoints.show = true; lines.show = true; M.sites.forEach(([x, v]) => (x.show = v));
  if (back) { restoreView(); if (innerWidth <= 760) { uxSetLeft(true); showPane('sky'); } }
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && SKY.map) { e.stopImmediatePropagation(); skyMapStop(true); } }, true);

function skyInit() {
  const pane = document.querySelector('#left .pane[data-pane="sky"]'); if (!pane || SKY.box) return;
  SKY.box = document.createElement('div'); SKY.box.id = 'skyBox'; pane.insertBefore(SKY.box, pane.firstChild);
  if (!pane.classList.contains('hidden')) skyRefresh();
  // 首頁那一行也要用:等畫面穩定、使用者設過位置才在背景載入
  setTimeout(() => { if (obs && !SKY.data) skyRefresh(); }, 6000);
  setInterval(() => { if (!document.hidden && (SKY.data || !pane.classList.contains('hidden'))) skyRefresh(); }, 60000);
}
