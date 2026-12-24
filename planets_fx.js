/* 太陽系模式的星球質感升級:
 *  1. 主要天然衛星(木衛一~四、土衛二/五/六、天衛三、海衛一、冥衛一、火衛一/二):依真實半長軸與週期沿母行星赤道面繞行,
 *     只在鏡頭靠近母行星時出現(全景下隱藏以免擠成一團)。軌道取圓形近似,忽略傾角與離心率;表面顏色是示意,不是實景貼圖。
 *  2. 大氣邊緣光暈(Fresnel):地球、金星、火星與四顆巨行星;向陽面較亮、背光面變暗。
 *  3. 土星環與土星本體的互相投影(只在 fragment shader 以幾何求交計算,沒有額外貼圖)。
 *  4. 地球夜側城市燈光、水星/火星/月球的地形凹凸(用既有貼圖當高度)、太陽表面米粒流動(shader)。
 * 衛星可點選(t:'b', k:英文名),有資訊卡與「以它為目標的任務」;軌道含傾角與離心率,貼圖多為 NASA/USGS 公有領域全球鑲嵌圖(來源見資訊卡)。
 * 低效能時(SOL.fxLow)自動關閉光暈、環投影、夜燈與太陽 shader。 */
'use strict';

const FX = { ready: false, moons: [], shells: [], ringU: null, byKey: new Map(), uT: { value: 0 }, nightU: null };
// [中文, English, 母行星, 半徑 km, 半長軸 km, 週期 天, 顏色, 傾角°(對母行星赤道), 離心率, 貼圖檔, 貼圖來源(空=示意), 中文簡介, English blurb]
const FX_MOONS = [
  ['木衛一', 'Io', 'Jupiter', 1821.6, 421800, 1.769138, 0xe3cf6a, 0.04, 0.0041, 'io_usgs.webp', 'NASA/JPL/USGS(Galileo + Voyager)', '太陽系火山活動最劇烈的天體,有上百座活火山;木星的潮汐力把它內部揉得發熱。', 'The most volcanically active body in the solar system, with hundreds of active volcanoes heated by Jupiter tides.'],
  ['木衛二', 'Europa', 'Jupiter', 1560.8, 671100, 3.551181, 0xd9d0c2, 0.47, 0.0094, 'europa.webp', 'USGS(Voyager + Galileo)', '冰殼下可能藏著液態海洋,是尋找外星生命的熱門目標;歐羅巴快艇預計 2030 年抵達木星系。', 'A subsurface ocean may lie under its ice shell — a prime target in the search for life. Europa Clipper is due at Jupiter in 2030.'],
  ['木衛三', 'Ganymede', 'Jupiter', 2634.1, 1070400, 7.154553, 0x9d9384, 0.2, 0.0011, 'ganymede.webp', 'USGS(Voyager + Galileo 彩色鑲嵌圖)', '太陽系最大的衛星,比水星還大,也是唯一有自己磁場的衛星。', 'The largest moon in the solar system — bigger than Mercury — and the only moon with its own magnetic field.'],
  ['木衛四', 'Callisto', 'Jupiter', 2410.3, 1882700, 16.689017, 0x625a52, 0.19, 0.0074, 'callisto.webp', 'USGS(Voyager + Galileo,緯度 ±70° 以外以平均色填補)', '表面是太陽系中隕石坑最密集、最古老的地方之一。', 'One of the most heavily cratered and oldest surfaces in the solar system.'],
  ['土衛一', 'Mimas', 'Saturn', 198.2, 186037, 0.947, 0xb9b6b0, 1.58, 0.022, '', '', '有一個佔直徑三分之一的大隕石坑「赫雪爾」,看起來像電影裡的死星。', 'Its giant crater Herschel is a third as wide as the moon itself, giving it a Death Star look.'],
  ['土衛三', 'Tethys', 'Saturn', 531.1, 294976, 1.892, 0xd6d3cc, 1.09, 0.001, '', '', '幾乎全是水冰;一條大峽谷繞了它四分之三圈。', 'Almost pure water ice, with a canyon that runs three quarters of the way around it.'],
  ['土衛四', 'Dione', 'Saturn', 561.4, 377646, 2.74, 0xc9c5be, 0.03, 0.002, '', '', '冰質衛星,背面有大片明亮的冰崖。', 'An icy moon with bright ice cliffs across its trailing side.'],
  ['土衛八', 'Iapetus', 'Saturn', 734.3, 3558612, 79.27, 0x8d7f6d, 15.8, 0.029, '', '', '一半黑、一半白,赤道上還有一道高達 20 公里的山脊。', 'One half is dark and the other bright, and a ridge up to 20 km high follows its equator.'],
  ['土衛六', 'Titan', 'Saturn', 2574.7, 1221870, 15.945421, 0xdba84e, 0.33, 0.0288, 'titan.webp', 'NASA/JPL(Cassini ISS 全球鑲嵌圖;實際從太空看被橙色霧霾遮住)', '唯一有濃厚大氣與液態甲烷湖的衛星;2005 年惠更斯號著陸,蜻蜓號預計 2034 年抵達。', 'The only moon with a thick atmosphere and methane lakes; Huygens landed in 2005 and Dragonfly is due in 2034.'],
  ['土衛二', 'Enceladus', 'Saturn', 252.1, 238020, 1.370218, 0xf1f4f7, 0.02, 0.0047, 'enceladus.webp', 'NASA/JPL-Caltech/SSI(Cassini)', '南極的裂縫噴出冰粒水柱,地底有海洋;卡西尼號曾穿過它的噴流。', 'Geysers at its south pole vent ice from a subsurface ocean; Cassini flew through the plumes.'],
  ['土衛五', 'Rhea', 'Saturn', 763.8, 527108, 4.5175, 0xbcb7af, 0.35, 0.001, 'rhea.webp', 'NASA/JPL-Caltech/SSI(Cassini)', '土星第二大衛星,表面佈滿隕石坑。', 'Saturn second-largest moon, heavily cratered.'],
  ['天衛五', 'Miranda', 'Uranus', 235.8, 129872, 1.414, 0xb4b1ac, 4.4, 0.001, '', '', '表面像拼湊起來的,有一座高約 20 公里的懸崖「維羅納」。', 'A patchwork surface with Verona Rupes, a cliff about 20 km high.'],
  ['天衛一', 'Ariel', 'Uranus', 578.9, 190941, 2.521, 0xbfbab4, 0.02, 0.0005, '', '', '天王星最亮的衛星,表面佈滿峽谷。', 'The brightest moon of Uranus, crossed by canyons.'],
  ['天衛二', 'Umbriel', 'Uranus', 584.7, 266010, 4.145, 0x6b6865, 0.08, 0.003, '', '', '天王星五大衛星中最暗的一顆。', 'The darkest of the five large moons of Uranus.'],
  ['天衛四', 'Oberon', 'Uranus', 761.4, 583434, 13.46, 0x9b8f87, 0.19, 0.002, '', '', '天王星第二大衛星,離天王星最遠的大衛星。', 'The second largest moon of Uranus and the outermost of the large ones.'],
  ['天衛三', 'Titania', 'Uranus', 788.4, 435910, 8.705872, 0xa59c93, 0.08, 0.0011, 'titania.webp', 'NASA/JPL/USGS(Voyager 2,只拍到約一半表面,其餘以平均色填補)', '天王星最大的衛星;1986 年航海家 2 號飛掠時只有朝陽的半邊被拍到。', 'Uranus largest moon; Voyager 2 imaged only the sunlit half in 1986.'],
  ['海衛一', 'Triton', 'Neptune', 1353.4, 354759, 5.876854, 0xcfc2b4, 157.3, 0.00002, 'triton.webp', 'NASA/JPL/LPI(Voyager 2,Paul Schenk 製圖;無影像區以平均色填補)', '海王星最大的衛星,逆著海王星自轉方向繞行(可能是被捕獲的柯伊伯帶天體),有氮冰噴泉。', 'Neptune largest moon orbits backwards — likely a captured Kuiper-belt object — and has nitrogen geysers.'],
  ['冥衛一', 'Charon', 'Pluto', 606, 19596, 6.38723, 0x8d8379, 0, 0.0002, 'charon.webp', 'NASA/JHUAPL/SwRI/USGS(New Horizons;無日照的南半球以平均色填補)', '冥王星最大的衛星,直徑約冥王星的一半;兩者互相潮汐鎖定,永遠以同一面相對。', 'Pluto largest moon, about half its diameter; the two are mutually tidally locked.'],
  ['火衛一', 'Phobos', 'Mars', 11.1, 9376, 0.31891, 0x7f7469, 1.08, 0.0151, '', '', '火星較大的衛星,離火星只有約 6000 公里,正慢慢靠近,幾千萬年後會被潮汐力撕碎。', 'The larger Martian moon, orbiting just ~6,000 km above the surface and slowly spiralling in; tides will tear it apart in tens of millions of years.'],
  ['火衛二', 'Deimos', 'Mars', 6.2, 23463, 1.26244, 0x8e8377, 1.79, 0.0002, '', '', '火星較小的衛星,形狀不規則。', 'The smaller, irregular Martian moon.'],
];
const FX_RETRO = new Set(['Triton']);   // 傾角 > 90° 已表示逆行,週期維持正值
// 大氣光暈參數:[顏色, 厚度(相對半徑), 強度]
const FX_ATM = {
  Earth: [0x5aa8ff, 0.032, 1.0], Venus: [0xffd48a, 0.04, 0.9], Mars: [0xe8a37a, 0.016, 0.45], Jupiter: [0xe9d3ae, 0.012, 0.25],
  Saturn: [0xf0e0b0, 0.012, 0.25], Uranus: [0x9be8ec, 0.022, 0.55], Neptune: [0x5f86ff, 0.022, 0.65], Pluto: [0x8aa6ff, 0.012, 0.25],
};
const fxKm = (km) => (km / AU_KM) * SOL_UNIT;

function fxShell(col, h, k) {
  const u = { uCol: { value: new THREE.Color(col) }, uRs: { value: 1 + h }, uK: { value: k }, uSun: { value: new THREE.Vector3(1, 0, 0) } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN; varying vec3 vV;
void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vN; varying vec3 vV; uniform vec3 uCol; uniform float uRs; uniform float uK; uniform vec3 uSun;
void main(){
#include <logdepthbuf_fragment>
vec3 n = normalize(vN); float nv = clamp(dot(n, normalize(vV)), 0.0, 1.0); float b = sqrt(1.0 - nv * nv) * uRs;
float I = b >= 1.0 ? pow(clamp((uRs - b) / (uRs - 1.0), 0.0, 1.0), 2.0) : pow(clamp(b, 0.0, 1.0), 6.0);
float day = smoothstep(-0.3, 0.5, dot(n, uSun)); I *= uK * mix(0.10, 1.0, day); gl_FragColor = vec4(uCol, clamp(I, 0.0, 1.0)); }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); mesh.renderOrder = 3; return mesh;
}

function fxRingShadow(mat, forRing) {
  const U = FX.ringU;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRel = (modelMatrix * vec4(position, 0.0)).xyz;');
    const decl = 'varying vec3 vRel; uniform vec3 uL; uniform vec3 uN; uniform float uRin; uniform float uRout; uniform float uR; uniform float uOn;';
    const body = forRing
      ? 'float tt = -dot(vRel, uL); float d2 = dot(vRel, vRel) - tt * tt; float shd = tt > 0.0 ? 1.0 - smoothstep(uR * 0.985, uR * 1.015, sqrt(max(d2, 0.0))) : 0.0; outgoingLight *= 1.0 - 0.82 * shd * uOn;'
      : 'float dl = dot(uN, uL); float ts = abs(dl) > 1e-4 ? -dot(uN, vRel) / dl : -1.0; float inr = 0.0; if (ts > 0.0) { float rr = length(vRel + uL * ts); inr = smoothstep(uRin, uRin * 1.02, rr) * (1.0 - smoothstep(uRout * 0.98, uRout, rr)); } outgoingLight *= 1.0 - 0.55 * inr * uOn;';
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + decl)
      .replace('#include <opaque_fragment>', body + '\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'fxring' + (forRing ? 'R' : 'P');
  mat.needsUpdate = true;
}

/* ---------- 標記點與軌道線的樣式 ----------
 * fxDot(種類):標記點貼圖(白色,顏色由頂點色決定)。planet = 實心圓加光暈、probe = 菱形、comet = 柔光點。
 * fxFade(材質, 底亮度, 陡度):軌道線在天體後方最亮、越往前越淡。幾何要有 k 屬性(沿線 0~1),uHead = 天體現在的位置,uWrap = 1 表示頭尾相接。 */
const FX_DOT = {};
function fxDot(kind) {
  if (FX_DOT[kind]) return FX_DOT[kind];
  const c = document.createElement('canvas'), g = c.getContext('2d'), N = 128, m = N / 2; c.width = c.height = N;
  const halo = (r, a) => { const h = g.createRadialGradient(m, m, 0, m, m, r); h.addColorStop(0, `rgba(255,255,255,${a})`); h.addColorStop(0.45, `rgba(255,255,255,${a * 0.35})`); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(0, 0, N, N); };
  if (kind === 'planet') { halo(m, 0.55); g.fillStyle = '#fff'; g.beginPath(); g.arc(m, m, 21, 0, 2 * Math.PI); g.fill(); }
  else if (kind === 'probe') { halo(m, 0.3); g.beginPath(); g.moveTo(m, m - 30); g.lineTo(m + 30, m); g.lineTo(m, m + 30); g.lineTo(m - 30, m); g.closePath(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke(); }
  else { halo(m, 0.8); g.fillStyle = '#fff'; g.beginPath(); g.arc(m, m, 12, 0, 2 * Math.PI); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 1; return (FX_DOT[kind] = t);
}
function fxFade(mat, floor, pow, wrap) {
  const u = (mat.userData.fade = { uHead: { value: 0 }, uFloor: { value: floor }, uPow: { value: pow }, uWrap: { value: wrap ? 1 : 0 } });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float k; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = k;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK; uniform float uHead, uFloor, uPow, uWrap;')
      .replace('#include <opaque_fragment>', 'float bh = uHead - vK; bh = uWrap > 0.5 ? fract(bh) : (bh < 0.0 ? 1.0 : bh); diffuseColor.a *= mix(uFloor, 1.0, pow(1.0 - bh, uPow));\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'fxfade'; return u;
}
const fxK = (geo, n) => { if (!geo.attributes.k || geo.attributes.k.count !== n) geo.setAttribute('k', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => i / (n - 1)), 1)); };

/* 背景:真實恆星(data/stars.json,耶魯亮星星表 5,080 顆,到 6.0 等)與真實銀河(NASA SVS Deep Star Maps 2020,scripts/solar/build_sky.py)。
 * 兩者都是 J2000 赤道座標,在著色器裡轉成場景座標(黃道,y 向上);深度寫成最遠,永遠在天體後面;renderOrder 要比任何天空、地面都小(-100),而且不能放進透明那一批(會畫在藍天和地面之後)。亮度跟著 SOL.stars 的透明度(升空、降落的白天天空會調暗它)。 */
function fxSky() {
  const E = 23.4392911 * Math.PI / 180, c = Math.cos(E).toFixed(8), s = Math.sin(E).toFixed(8), uK = { value: 1 }, G = new THREE.Group();
  const conv = `vec3 eq2sc(vec3 q){ return vec3(q.x, -${s} * q.y + ${c} * q.z, -(${c} * q.y + ${s} * q.z)); } vec3 sc2eq(vec3 p){ vec3 e = vec3(p.x, -p.z, p.y); return vec3(e.x, ${c} * e.y - ${s} * e.z, ${s} * e.y + ${c} * e.z); }`;
  const mk = (o) => new THREE.ShaderMaterial({ depthWrite: false, ...o });
  new THREE.TextureLoader().load('assets/planets/milkyway_2k.webp', (tx) => {
    tx.colorSpace = THREE.NoColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
    const m = mk({ side: THREE.BackSide, uniforms: { t: { value: tx }, uK }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.9999, p.w); }',
      fragmentShader: `uniform sampler2D t; uniform float uK; varying vec3 d; ${conv} void main(){ vec3 e = sc2eq(normalize(d)); vec3 q = texture2D(t, vec2(0.5 - atan(e.y, e.x) / 6.2831853, 0.5 + asin(clamp(e.z, -1.0, 1.0)) / 3.14159265)).rgb; gl_FragColor = vec4(q * 0.27 * uK, 1.0); gl_FragDepth = 1.0; }` });
    const sky = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); sky.frustumCulled = false; sky.renderOrder = -100; G.add(sky);
  });
  fetch('data/stars.json').then((r) => r.json()).then((j) => {
    const n = j.n, P = new Float32Array(n * 3), A = new Float32Array(n * 4), D = Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const [ra, de, mg, bv] = j.d.slice(i * 4, i * 4 + 4).map((x) => x / 100), cd = Math.cos(de * D), f = Math.pow(10, -0.4 * (mg - 1)), t = Math.max(-0.3, Math.min(1.8, bv));
      P.set([cd * Math.cos(ra * D), cd * Math.sin(ra * D), Math.sin(de * D)], i * 3);
      A.set([t < 0.4 ? 0.72 + 0.4 * (t + 0.3) : 1, t < 0.4 ? 0.84 + 0.2 * (t + 0.3) : 1 - 0.22 * (t - 0.4), t < 0.4 ? 1 : 1 - 0.42 * (t - 0.4), f], i * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 4));
    const m = mk({ transparent: false, blending: THREE.AdditiveBlending, uniforms: { uK, px: { value: 1 } }, vertexShader: `attribute vec4 a; uniform float px; varying vec4 c; ${conv} void main(){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * eq2sc(position), 1.0); gl_Position = vec4(p.xy, p.w * 0.9999, p.w); float s = 1.5 + 2.6 * pow(a.w, 0.28); gl_PointSize = s * px; c = vec4(a.rgb, clamp(0.30 + 1.1 * pow(a.w, 0.42), 0.0, 1.0)); }`,
      fragmentShader: 'uniform float uK; varying vec4 c; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(c.rgb, c.a * smoothstep(1.0, 0.15, r) * uK); gl_FragDepth = 1.0; }' });
    const pt = new THREE.Points(g, m); pt.frustumCulled = false; pt.renderOrder = -99; pt.onBeforeRender = (r) => { m.uniforms.px.value = r.getPixelRatio(); }; G.add(pt);
    SOL.stars.visible = false;
  }).catch((e) => console.warn('星表載入失敗,改用示意星點', e));
  SOL.scene.add(G); FX.sky = { G, uK };
}
function solFxInit() {
  if (FX.ready || !SOL.bodies) return;
  FX.ready = true; fxSky(); fxZones();
  // 大氣光暈
  SOL.bodies.forEach((b) => {
    const p = FX_ATM[b.def[2]]; if (!p) return;
    const s = fxShell(p[0], p[1], p[2]); b.tilt.add(s); b.fxShell = s; FX.shells.push(b);
    if (b.def[2] === 'Earth' && b.atm) b.atm.visible = false;   // 取代舊的均勻光暈
  });
  // 土星環互相投影
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  FX.ringU = { uL: { value: V(1, 0, 0) }, uN: { value: V(0, 1, 0) }, uRin: { value: 1 }, uRout: { value: 2 }, uR: { value: 1 }, uOn: { value: 1 } };
  FX.saturn = SOL.bodies.find((b) => b.def[2] === 'Saturn');
  fxRingShadow(FX.saturn.mesh.material, false); fxRingShadow(SOL.ring.material, true);
  // 衛星
  const labs = SOL.el.querySelector('#solLabels');
  FX.root = new THREE.Group(); SOL.scene.add(FX.root);
  const circ = []; for (let i = 0; i < 360; i++) { const a = (i / 360) * 6.2832; circ.push(Math.cos(a), 0, Math.sin(a)); }
  const rotY = (v, a) => { const c = Math.cos(a), sn = Math.sin(a); return [c * v[0] + sn * v[2], v[1], -sn * v[0] + c * v[2]]; };
  const rotX = (v, a) => { const c = Math.cos(a), sn = Math.sin(a); return [v[0], c * v[1] - sn * v[2], sn * v[1] + c * v[2]]; };
  FX_MOONS.forEach((d, i) => {
    const parent = SOL.bodies.find((b) => b.def[2] === d[2]); if (!parent) return;
    const mat = new THREE.MeshStandardMaterial({ map: solTexture('rock', d[6]), roughness: 0.95, metalness: 0 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), mat);
    const inc = (d[7] * Math.PI) / 180, node = (i * 1.7 + 0.4) % 6.2832, e = d[8], pts = [];
    const orient = (v) => rotY(rotX(v, inc), node);
    for (let k = 0; k < 360; k++) { const E = (k / 360) * 6.2832; pts.push(...orient([Math.cos(E) - e, 0, Math.sqrt(1 - e * e) * Math.sin(E)])); }
    const line = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x8fa0c4, transparent: true, opacity: 0.28 }));
    line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lab = document.createElement('div'); lab.className = 'sol-lab fx-moon-lab'; labs.appendChild(lab);
    lab.onclick = () => solSelect({ t: 'b', k: d[1] });
    mesh.visible = line.visible = false; FX.root.add(mesh); FX.root.add(line);
    const def = [d[0], d[1], d[1], d[6], d[3], d[5], d[5] * 24, 0, 'rock'];
    const mo = { d, def, parent, mesh, line, lab, pos: new THREE.Vector3(), on: false, ph: (i * 2.399) % 6.2832, aU: fxKm(d[4]), inc, node, e, orient, tex: false };
    if (d[1] === 'Titan') { mat.color.set(0xe3b562); mo.haze = fxShell(0xe9a64a, 0.035, 0.95); mo.mesh.add(mo.haze); mo.haze.scale.setScalar(1); }
    FX.moons.push(mo); FX.byKey.set(d[1], mo); SOL_BODY_KEYS.add(d[1]);
  });
  fetch('data/moon_elems.json').then((r) => r.json()).then((j) => { FX.el = j.moons; }).catch(() => console.warn('衛星軌道要素載入失敗,改用示意位置'));
  fxInitEarthNight(); fxInitBump(); fxInitSun();
}
const FX_JM = { Io: 'io', Europa: 'europa', Ganymede: 'ganymede', Callisto: 'callisto' };
const FX_K = SOL_UNIT / AU_KM;
function fxEclPos(row, M) {   // 黃道 J2000 的衛星相對位置(km)→ Three 座標(場景單位)
  const [a, e, i, om, w] = row, R = Math.PI / 180, E = comSolveE(M * R, e), X = a * (Math.cos(E) - e), Y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const co = Math.cos(om * R), so = Math.sin(om * R), cw = Math.cos(w * R), sw = Math.sin(w * R), ci = Math.cos(i * R), si = Math.sin(i * R);
  const x = (co * cw - so * sw * ci) * X + (-co * sw - so * cw * ci) * Y, y = (so * cw + co * sw * ci) * X + (-so * sw + co * cw * ci) * Y, z = sw * si * X + cw * si * Y;
  return [x * FX_K, z * FX_K, -y * FX_K];
}
function fxAccurate(m, jd, date) {
  const k = m.d[1];
  if (FX_JM[k]) {   // 木衛一~四:astronomy-engine(L1.2 理論),相對木星的精確位置
    if (FX.jmT !== date.getTime()) { FX.jm = Astronomy.JupiterMoons(date); FX.jmT = date.getTime(); }
    const s = FX.jm[FX_JM[k]], v = solEcl(s); return { kind: 'ephem', v: new THREE.Vector3(v.x * SOL_UNIT, v.y * SOL_UNIT, v.z * SOL_UNIT), M: Math.atan2(s.y, s.x) };
  }
  const ab = FX.abs && FX.abs[k]; if (ab && jd > ab.j0 && jd < ab.j1) { const q = [0, 0, 0]; voyHerm(ab, jd, q); return { kind: 'ephem', v: new THREE.Vector3(q[0] * SOL_UNIT, q[1] * SOL_UNIT, q[2] * SOL_UNIT), M: Math.atan2(-q[2], q[0]) }; }   // 航程導覽補抓的 JPL 位置(例如 2005 年的土衛六)
  const t = FX.el && FX.el[k]; if (!t) return null;
  const f0 = (jd - t.j0) / t.dt, i0 = Math.floor(f0), i1 = i0 + 1; if (i0 < 0 || i1 >= t.rows.length) return null;
  const w1 = f0 - i0, r0 = t.rows[i0], r1 = t.rows[i1];
  // 前後兩組要素各自推進到現在,再依距離加權:消除單組要素的平均運動誤差
  const M0 = r0[5] + r0[6] * (jd - (t.j0 + i0 * t.dt)), M1 = r1[5] + r1[6] * (jd - (t.j0 + i1 * t.dt)), p0 = fxEclPos(r0, M0), p1 = fxEclPos(r1, M1);
  const v = new THREE.Vector3(p0[0] * (1 - w1) + p1[0] * w1, p0[1] * (1 - w1) + p1[1] * w1, p0[2] * (1 - w1) + p1[2] * w1);
  const row = w1 < 0.5 ? r0 : r1;
  return { kind: 'elem', v, M: (w1 < 0.5 ? M0 : M1) * Math.PI / 180, row };
}
function fxEllipse(m, row) {
  if (m.lineIdx === row) return; m.lineIdx = row;
  if (!m.lineSchem) m.lineSchem = m.line.geometry.getAttribute('position');
  const pts = [], [a, e, i, om, w] = row;
  for (let k = 0; k < 360; k++) { const M = (k / 360) * 360, E = comSolveE(M * Math.PI / 180, e); const r = fxEclPos([a, e, i, om, w], M); pts.push(...r); }
  m.line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); m.lineElem = true; m.line.geometry.computeBoundingSphere();
}
const fxMoonDef = (k) => (FX.byKey.get(k) || {}).def || null;
const fxMoonPos = (k) => { const m = FX.byKey.get(k); return m ? (SOL.mode === 'log' ? m.parent.pos : m.pos) : null; };
const fxPickList = () => FX.moons.filter((m) => m.on).map((m) => ({ s: { t: 'b', k: m.d[1] }, v: m.pos }));
const fxNearest = (c) => { let d = Infinity; for (const m of FX.moons) if (m.on) d = Math.min(d, Math.max(1e-14, c.distanceTo(m.pos) - fxKm(m.d[3]))); return d; };
function fxLoadMoonTex(m) {
  if (m.tex || !m.d[9]) return; m.tex = true;
  new THREE.TextureLoader().load('assets/planets/moons/' + m.d[9], (tx) => {
    tx.anisotropy = 8; tx.wrapS = THREE.RepeatWrapping; if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace;
    const mt = m.clear || m.mesh.material; m.img = 1; mt.map = tx; if (m.d[1] !== 'Titan') mt.color.set(0xffffff); mt.needsUpdate = true;
    if (!/^(Titan|Io)$/.test(m.d[1])) { mt.bumpMap = tx; mt.bumpScale = 0.6; }
  }, undefined, () => { m.img = -1; console.warn('衛星貼圖載入失敗', m.d[9]); });
}
/* 資訊卡快取鍵用:選取的衛星目前的位置精度種類(改日期跨出資料範圍時,卡片文字要跟著換) */
function fxAccKey(s) {
  if (!s || s.t !== 'b' || !FX.byKey) return '';
  const m = FX.byKey.get(s.k); if (!m) return '';
  const a = fxAccurate(m, solJD(SOL.t), new Date(SOL.t)); return a ? a.kind : 'x';
}
function fxMoonInfo(k, row, km, date) {
  const m = FX.byKey.get(k), d = m.d, par = SOL.bodies.find((b) => b.def[2] === d[2]), earth = SOL.bodies[2].pos;
  const re = m.pos.distanceTo(earth) / SOL_UNIT;   // AU(場景單位 → AU)
  const retro = d[7] > 90, ecc = d[8];
  const rows = row(L('母行星', 'Parent'), solName(par.def)) + row(L('離地球', 'From Earth'), km(re)) + row(L('光時(到地球)', 'Light time (to Earth)'), solLight(re * AU_KM))
    + row(L('繞母行星半長軸', 'Orbit radius'), `${fmt(d[4])} km`) + row(L('公轉週期', 'Orbital period'), `${d[5] < 100 ? d[5].toFixed(2) : d[5].toFixed(1)} ${L('天', 'd')}${retro ? L('(逆行)', ' (retrograde)') : ''}`)
    + row(L('軌道傾角 / 離心率', 'Inclination / eccentricity'), `${d[7]}° / ${ecc}`);
  let extra = `<p class="sol-sum">${esc(L(d[11], d[12]))}</p>`;
  const ac = fxAccurate(m, solJD(SOL.t), date), acK = ac ? ac.kind : null;
  const accTxt = acK === 'ephem' ? L('位置:astronomy-engine 木星衛星星曆(相對木星的精確位置)。', 'Position: astronomy-engine Jovian-moon ephemeris (accurate position relative to Jupiter).') : acK === 'elem' ? L('位置:JPL Horizons 軌道要素(每 10 天一組,再用克卜勒推進,誤差通常在 1 度內,視覺用)。', 'Position: JPL Horizons osculating elements (one set per 10 days, Kepler-propagated; typically under 1° of error — for visualisation).') : L('位置:這個日期超出資料範圍,相位為示意(不是真實位置)。', 'Position: outside the data window — the phase is schematic, not its real position.');
  extra += `<div class="sol-src">${d[10] ? L('表面貼圖:' + d[10] + '(公有領域,經 Wikimedia Commons)', 'Surface map: ' + d[10] + ' (public domain, via Wikimedia Commons)') : L('目前沒有可用的全球影像貼圖,表面顏色為示意', 'No usable global map here — surface colour is schematic')}${L('。', '. ')}${accTxt}</div>`;
  return { rows, extra };
}
const _fxq = (typeof THREE !== 'undefined') ? new THREE.Quaternion() : null;
let _fxv, _fxs;
function solFxSync(date, jd) {
  if (!FX.ready) return;
  _fxv = _fxv || new THREE.Vector3(); _fxs = _fxs || new THREE.Vector3();
  const log = SOL.mode === 'log', low = !!SOL.fxLow;
  // 光暈
  SOL.cam.updateMatrixWorld();
  for (const b of FX.shells) {
    const s = b.fxShell, R = solBodyR(b.def);
    // 鏡頭極貼近行星地表(如看低空/著陸點)時自動關閉大氣外殼,避免穿越 1.016R 球殼閃爍
    s.visible = !low && SOL.cam.position.distanceTo(b.pos) > R * 1.12; if (!s.visible) continue;
    s.scale.setScalar(R * s.material.uniforms.uRs.value); { const o = SOL_OB[b.def[2]]; if (o) { s.scale.x *= o[0]; s.scale.y *= o[1]; s.scale.z *= o[0]; } }
    _fxs.copy(b.pos).negate().normalize().transformDirection(SOL.cam.matrixWorldInverse);   // 從行星指向太陽(視圖座標)
    s.material.uniforms.uSun.value.copy(_fxs);
  }
  // 土星環投影
  if (FX.saturn) {
    const R = solBodyR(FX.saturn.def), U = FX.ringU;
    U.uR.value = R; U.uRin.value = R * 1.28; U.uRout.value = R * 2.349; U.uOn.value = low ? 0 : 1;
    U.uL.value.copy(FX.saturn.pos).negate().normalize();
    SOL.ring.updateWorldMatrix(true, false); SOL.ring.getWorldDirection(U.uN.value);
  }
  // 衛星
  const selK = SOL.sel && SOL.sel.t === 'b' ? SOL.sel.k : null, folK = SOL.view.follow && SOL.view.follow.t === 'b' ? SOL.view.follow.k : null;
  for (const m of FX.moons) {
    const p = m.parent, dcam = SOL.cam.position.distanceTo(p.pos), maxA = m.aU;
    const want = m.d[1] === selK || m.d[1] === folK;
    const near = !log && (want || dcam < Math.max(maxA * 30, 1e-5));
    m.on = near; m.mesh.visible = near; m.line.visible = near; if (!near) continue;
    fxLoadMoonTex(m);
    let q; try { q = solOrient(p.def[2], date, false); } catch (e) { q = _fxq.identity(); }
    const acc = fxAccurate(m, jd, date);
    let M, a = m.aU;
    if (acc) { _fxv.copy(acc.v); M = acc.M; m.acc = acc.kind; }
    else {
      m.acc = null; M = (jd / m.d[5]) * 6.2832 + m.ph; const E = comSolveE(M, m.e);
      _fxv.set(...m.orient([a * (Math.cos(E) - m.e), 0, a * Math.sqrt(1 - m.e * m.e) * Math.sin(E)])).applyQuaternion(q);
    }
    if (typeof voyMoon === 'function') voyMoon(m.d[1], date.getTime(), _fxv);   // 航程導覽:近距離飛掠的衛星改用 JPL 相對位置
    m.pos.copy(p.pos).add(_fxv); m.mesh.position.copy(m.pos);
    if (m.d[1] === 'Titan') { const fog = SOL.voyMix != null && date.getTime() < 1.0886e12; if (!m.fog) { m.clear = m.mesh.material; m.fog = new THREE.MeshStandardMaterial({ color: 0xd98f3c, roughness: 1, metalness: 0 }); } m.mesh.material = fog ? m.fog : m.clear; }   // 航程導覽:2004 年卡西尼號抵達之前,沒有人看過土衛六的地表,只畫霧
    m.mesh.scale.setScalar(fxKm(m.d[3])); m.mesh.rotation.set(0, -M, 0);
    if (m.d[1] === 'Charon') { const x = _fxv.clone().negate().normalize(), y = new THREE.Vector3(0, 1, 0).applyQuaternion(solOrient('Pluto', date, false)); y.addScaledVector(x, -x.dot(y)).normalize(); m.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); }   // 潮汐鎖定:經度 0 一直面向冥王星
    if (m.haze) { m.haze.visible = !low; m.haze.scale.setScalar(m.haze.material.uniforms.uRs.value); _fxs.copy(m.pos).negate().normalize().transformDirection(SOL.cam.matrixWorldInverse); m.haze.material.uniforms.uSun.value.copy(_fxs); }
    m.line.position.copy(p.pos);
    if (acc && acc.kind === 'elem') { fxEllipse(m, acc.row); m.line.quaternion.identity(); m.line.scale.setScalar(1); }
    else { if (m.lineElem) { m.line.geometry.setAttribute('position', m.lineSchem); m.lineElem = null; } m.line.quaternion.copy(q); m.line.scale.setScalar(a); }
  }
  FX.uT.value = performance.now() / 1000;
  if (FX.nightU) {
    const e = SOL.bodies[2]; FX.nightU.uOn.value = low ? 0 : 1;
    FX.nightU.uSunV.value.copy(e.pos).negate().normalize().transformDirection(SOL.cam.matrixWorldInverse);
  }
  if (FX.sunU) FX.sunU.uOn.value = low ? 0 : 1;
}
/* 柯伊伯帶(30–50 AU,示意點)與日球層頂(約 120 AU,示意圓;旅行者 1 號 2012 年在約 122 AU、2 號 2018 年在約 119 AU 穿過)。拉遠才出現,播動畫時不畫 */
function fxZones() {
  const P = []; for (let i = 0; i < 2600; i++) { const r = (39 + (Math.random() + Math.random() - 1) * 10) * SOL_UNIT, a = Math.random() * 6.2832; P.push(r * Math.cos(a), (Math.random() + Math.random() - 1) * 7 * SOL_UNIT, r * Math.sin(a)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8fa6c8, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false }));
  const c = []; for (let i = 0; i < 256; i++) { const a = (i / 256) * 6.2832; c.push(120 * SOL_UNIT * Math.cos(a), 0, 120 * SOL_UNIT * Math.sin(a)); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(c, 3));
  const ring = new THREE.LineLoop(rg, new THREE.LineBasicMaterial({ color: 0x6f86b4, transparent: true, opacity: 0, depthWrite: false })); SOL.scene.add(pts, ring);
  const lab = () => { const d = document.createElement('div'); d.className = 'sol-lab fx-zone'; SOL.el.querySelector('#solLabels').appendChild(d); return d; };
  FX.zones = { pts, ring, k: lab(), h: lab(), kp: new THREE.Vector3(-41 * SOL_UNIT * 0.77, 0, 41 * SOL_UNIT * 0.64), hp: new THREE.Vector3(-120 * SOL_UNIT * 0.77, 0, 120 * SOL_UNIT * 0.64) };
}
function fxZonesFrame(put) {
  const Z = FX.zones, d = SOL.cam.position.length(), on = !navIs(() => FILM.on) && SOL.mode === 'real', f = (a, b) => (on ? Math.min(1, Math.max(0, (d - a) / (b - a))) : 0), kk = f(45, 95), hh = f(170, 300);
  Z.pts.material.opacity = 0.42 * kk; Z.pts.visible = kk > 0.01; Z.ring.material.opacity = 0.5 * hh; Z.ring.visible = hh > 0.01;
  if (kk > 0.5) { Z.k.textContent = L('柯伊伯帶(示意)', 'Kuiper Belt (illustrative)'); put(Z.k, Z.kp); } else Z.k.style.display = 'none';
  if (hh > 0.5) { Z.h.textContent = L('日球層頂 約 120 AU(示意)', 'Heliopause ~120 AU (illustrative)'); put(Z.h, Z.hp); } else Z.h.style.display = 'none';
}
function solFxFrame(put) {
  if (!FX.ready) return;
  fxZonesFrame(put);
  for (const m of FX.moons) {
    if (!m.on) { m.lab.style.display = 'none'; continue; }
    const isSel = !!SOL.sel && SOL.sel.t === 'b' && SOL.sel.k === m.d[1];
    m.lab.textContent = L(m.d[0], m.d[1]); m.lab.classList.toggle('sel', isSel); put(m.lab, m.pos, isSel);
  }
}

/* ---------- 地球夜側城市燈光 ---------- */
function fxInitEarthNight() {
  const e = SOL.bodies[2], mat = e.mesh.material;
  FX.nightU = { uNight: { value: null }, uSunV: { value: new THREE.Vector3(1, 0, 0) }, uOn: { value: 1 } };
  new THREE.TextureLoader().load('assets/planets/earth_night_4k.webp', (tx) => {
    tx.anisotropy = 4; tx.wrapS = THREE.RepeatWrapping; if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace;
    FX.nightU.uNight.value = tx; mat.needsUpdate = true;
  }, undefined, () => console.warn('夜景貼圖載入失敗'));
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FX.nightU);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNight; uniform vec3 uSunV; uniform float uOn;')
      .replace('#include <opaque_fragment>', '#ifdef USE_MAP\n float ns = smoothstep(0.08, -0.18, dot(normal, uSunV)); vec3 nl = texture2D(uNight, vMapUv).rgb; outgoingLight += uOn * ns * nl * vec3(3.2, 2.5, 1.75);\n#endif\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'fxearth';
  mat.needsUpdate = true;
}

/* ---------- 地形凹凸:用既有彩色貼圖的明暗當高度,晨昏線附近隕石坑看起來有立體感 ---------- */
function fxInitBump() {
  const go = () => { for (const b of [SOL.moon, ...SOL.bodies.filter((x) => /^(Mercury|Mars)$/.test(x.def[2]))]) { const m = b.mesh.material; if (m.map && !m.bumpMap) { m.bumpMap = m.map; m.bumpScale = 0.7; m.needsUpdate = true; } } };
  if (SOL.texPromise) SOL.texPromise.then(go); else go();
}

/* ---------- 太陽表面米粒流動 ---------- */
function fxInitSun() {
  const mat = SOL.sun.material, prev = mat.onBeforeCompile;
  FX.sunU = { uOn: { value: 1 } };
  mat.onBeforeCompile = (sh) => {
    prev(sh); sh.uniforms.uT = FX.uT; sh.uniforms.uOn = FX.sunU.uOn;
    sh.vertexShader = sh.vertexShader.replace('varying vec3 vN;', 'varying vec3 vN; varying vec3 vP;').replace('vN = normalize(normalMatrix * normal);', 'vN = normalize(normalMatrix * normal); vP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vN;', 'varying vec3 vN; varying vec3 vP; uniform float uT; uniform float uOn;'
      + 'float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }'
      + 'float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }')
      .replace('float mu = clamp(vN.z, 0.0, 1.0);', 'float mu = clamp(vN.z, 0.0, 1.0); float g = n3(vP * 14.0 + vec3(0.0, uT * 0.12, 0.0)) * 0.6 + n3(vP * 34.0 - vec3(uT * 0.08, 0.0, 0.0)) * 0.4; float pole = smoothstep(0.90, 0.995, abs(vP.y)); outgoingLight = mix(outgoingLight, vec3(1.0, 0.68, 0.22), uOn * pole); outgoingLight *= 1.0 + uOn * (g - 0.5) * 0.34;');
  };
  mat.customProgramCacheKey = () => 'fxsun'; mat.needsUpdate = true;
}
