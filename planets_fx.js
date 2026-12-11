/* 太陽系模式的星球質感升級:
 *  1. 主要天然衛星(木衛一~四、土衛二/五/六、天衛三、海衛一、冥衛一、火衛一/二):依真實半長軸與週期沿母行星赤道面繞行,
 *     只在鏡頭靠近母行星時出現(全景下隱藏以免擠成一團)。軌道取圓形近似,忽略傾角與離心率;表面顏色是示意,不是實景貼圖。
 *  2. 大氣邊緣光暈(Fresnel):地球、金星、火星與四顆巨行星;向陽面較亮、背光面變暗。
 *  3. 土星環與土星本體的互相投影(只在 fragment shader 以幾何求交計算,沒有額外貼圖)。
 * 低效能時(SOL.fxLow)自動關閉 2、3。 */
'use strict';

const FX = { ready: false, moons: [], shells: [], ringU: null };
// [中文, English, 母行星, 半徑 km, 半長軸 km, 週期 天(負=逆行), 顏色]
const FX_MOONS = [
  ['木衛一', 'Io', 'Jupiter', 1821.6, 421800, 1.769138, 0xe3cf6a], ['木衛二', 'Europa', 'Jupiter', 1560.8, 671100, 3.551181, 0xd9d0c2],
  ['木衛三', 'Ganymede', 'Jupiter', 2634.1, 1070400, 7.154553, 0x9d9384], ['木衛四', 'Callisto', 'Jupiter', 2410.3, 1882700, 16.689017, 0x625a52],
  ['土衛六', 'Titan', 'Saturn', 2574.7, 1221870, 15.945421, 0xdba84e], ['土衛二', 'Enceladus', 'Saturn', 252.1, 238020, 1.370218, 0xf1f4f7],
  ['土衛五', 'Rhea', 'Saturn', 763.8, 527108, 4.5175, 0xbcb7af], ['天衛三', 'Titania', 'Uranus', 788.4, 435910, 8.705872, 0xa59c93],
  ['海衛一', 'Triton', 'Neptune', 1353.4, 354759, -5.876854, 0xcfc2b4], ['冥衛一', 'Charon', 'Pluto', 606, 19596, 6.38723, 0x8d8379],
  ['火衛一', 'Phobos', 'Mars', 11.1, 9376, 0.31891, 0x7f7469], ['火衛二', 'Deimos', 'Mars', 6.2, 23463, 1.26244, 0x8e8377],
];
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
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 uCol; uniform float uRs; uniform float uK; uniform vec3 uSun;'
      + 'void main(){ vec3 n = normalize(vN); float nv = clamp(dot(n, normalize(vV)), 0.0, 1.0); float b = sqrt(1.0 - nv * nv) * uRs;'
      + ' float I = b >= 1.0 ? pow(clamp((uRs - b) / (uRs - 1.0), 0.0, 1.0), 2.0) : pow(clamp(b, 0.0, 1.0), 6.0);'
      + ' float day = smoothstep(-0.3, 0.5, dot(n, uSun)); I *= uK * mix(0.10, 1.0, day); gl_FragColor = vec4(uCol, clamp(I, 0.0, 1.0)); }',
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

function solFxInit() {
  if (FX.ready || !SOL.bodies) return;
  FX.ready = true;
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
  const circ = []; for (let i = 0; i < 128; i++) { const a = (i / 128) * 6.2832; circ.push(Math.cos(a), 0, Math.sin(a)); }
  FX_MOONS.forEach((d, i) => {
    const parent = SOL.bodies.find((b) => b.def[2] === d[2]); if (!parent) return;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshStandardMaterial({ map: solTexture('rock', d[6]), roughness: 0.95, metalness: 0 }));
    const line = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x8fa0c4, transparent: true, opacity: 0.28 }));
    line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(circ, 3));
    const lab = document.createElement('div'); lab.className = 'sol-lab fx-moon-lab'; lab.title = L('衛星顏色為示意', 'Moon colours are schematic'); labs.appendChild(lab);
    lab.onclick = () => solSelect({ t: 'b', k: d[2] });
    mesh.visible = line.visible = false; FX.root.add(mesh); FX.root.add(line);
    FX.moons.push({ d, parent, mesh, line, lab, pos: new THREE.Vector3(), on: false, ph: (i * 2.399) % 6.2832, aU: fxKm(d[4]) });
  });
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
    s.visible = !low; if (low) continue;
    s.scale.setScalar(R * s.material.uniforms.uRs.value);
    _fxs.copy(b.pos).negate().normalize().transformDirection(SOL.cam.matrixWorldInverse);   // 從行星指向太陽(視圖座標)
    s.material.uniforms.uSun.value.copy(_fxs);
  }
  // 土星環投影
  if (FX.saturn) {
    const R = solBodyR(FX.saturn.def), U = FX.ringU;
    U.uR.value = R; U.uRin.value = R * 1.28; U.uRout.value = R * 2.41; U.uOn.value = low ? 0 : 1;
    U.uL.value.copy(FX.saturn.pos).negate().normalize();
    SOL.ring.updateWorldMatrix(true, false); SOL.ring.getWorldDirection(U.uN.value);
  }
  // 衛星
  for (const m of FX.moons) {
    const p = m.parent, dcam = SOL.cam.position.distanceTo(p.pos), maxA = m.aU;
    const near = !log && dcam < Math.max(maxA * 30, 1e-5);
    m.on = near; m.mesh.visible = m.line.visible = near; if (!near) continue;
    let q; try { q = solOrient(p.def[2], date, false); } catch (e) { q = _fxq.identity(); }
    const th = (jd / m.d[5]) * 6.2832 + m.ph;
    _fxv.set(Math.cos(th) * m.aU, 0, Math.sin(th) * m.aU).applyQuaternion(q);
    m.pos.copy(p.pos).add(_fxv); m.mesh.position.copy(m.pos);
    m.mesh.scale.setScalar(fxKm(m.d[3])); m.mesh.rotation.set(0, -th, 0);
    m.line.position.copy(p.pos); m.line.quaternion.copy(q); m.line.scale.setScalar(m.aU);
  }
}
function solFxFrame(put) {
  if (!FX.ready) return;
  for (const m of FX.moons) {
    if (!m.on) { m.lab.style.display = 'none'; continue; }
    m.lab.textContent = L(m.d[0], m.d[1]); put(m.lab, m.pos, false);
  }
}
