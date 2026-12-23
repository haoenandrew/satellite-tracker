/* film_sets.js — 航程導覽(voyage_*.js)共用的道具、材質與特效:載入模型、粒子、引擎火焰、再入電漿、太空人、國旗、岩石、返回艙、發射台。 */
const F_V = (...a) => new THREE.Vector3(...a), F_LD = { vp: '#include <common>\n#include <logdepthbuf_pars_vertex>\n', v: '\n#include <logdepthbuf_vertex>\n', fp: '#include <common>\n#include <logdepthbuf_pars_fragment>\n', f: '\n#include <logdepthbuf_fragment>\n' };
const FA = { glb: {}, tex: {} };
function fTex(n, srgb = true) { return (FA.tex[n] = FA.tex[n] || (() => { const t = new THREE.TextureLoader().load('assets/planets/' + n); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.userData._shared = true; return t; })()); }
const fBig = (n) => n + (innerWidth <= 760 || SOL.lowTex ? '_2k.webp' : '_4k.webp');
async function filmAssets(L0) {
  const { loader } = await mdlLibs(); await Promise.all(L0.map(async (n) => {
    if (/\.webp$|_4k$/.test(n)) { const t = fTex(n.endsWith('_4k') ? fBig(n.slice(0, -3)) : n); if (!t.image) await new Promise((r) => { const iv = setInterval(() => { if (t.image) { clearInterval(iv); r(); } }, 40); setTimeout(() => { clearInterval(iv); r(); }, 15000); }); return; }
    if (!FA.glb[n]) FA.glb[n] = (await loader.loadAsync('assets/models/' + (/^(f_|g_)/.test(n) ? 'gen/' + n.replace(/^g_/, '') : n) + '.glb')).scene;
  }));
}
/* 取一份道具;env = 環境反射強度(太空裡要低,亮暗才分明) */
function fProp(n, env = 0.4, sh = true) {
  const g = FA.glb[n].clone(true); g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = sh; const f = (m) => { m = m.clone(); m.envMapIntensity = env; return m; }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); o.frustumCulled = false; } });
  const w = new THREE.Group(); w.add(g); w.inner = g; return w;
}
const fStd = (c, r = 0.8, m = 0, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m, envMapIntensity: 0.4 }, o));
const fMesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
/* 柔邊圓點(光暈、粒子共用) */
function fSoft() {
  if (FA.soft) return FA.soft; const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 31); for (const [k, o] of [[0, 1], [0.28, 0.72], [0.65, 0.18], [1, 0]]) gr.addColorStop(k, `rgba(255,255,255,${o})`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.userData._shared = true; return (FA.soft = t);
}
/* 發射台與勤務塔(單位:公里;地面由 voyage_launch.js 的衛星影像負責) */
function fPadTower() {
  const m = 0.001, g = new THREE.Group(), mt = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.55, metalness: 0.2 }, o)), darkMetal = mt({ color: 0x26292e, roughness: 0.65, metalness: 0.35 });
  const trench = new THREE.Mesh(new THREE.BoxGeometry(84 * m, 3.2 * m, 16 * m), mt({ color: 0x16181a, roughness: 0.95 })); trench.position.set(10 * m, -0.4 * m, 0);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(28 * m, 2.0 * m, 26 * m), mt({ color: 0x62665f, roughness: 0.92, metalness: 0.05 })); deck.position.set(-4 * m, 0.2 * m, 0);
  g.add(trench, deck);
  const twH = 66;
  const twCol = mt({ color: 0x67727e, roughness: 0.55, metalness: 0.45 });
  const tower = new THREE.Group();
  tower.position.set(-19 * m, 0, 0);
  const w2 = 5.5 * m, tiers = Math.round(twH / 10);
  for (const sx of [-w2, w2]) for (const sz of [-w2, w2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.95 * m, twH * m, 0.95 * m), twCol);
    col.position.set(sx, (twH * 0.5) * m, sz); tower.add(col);
  }
  for (let i = 1; i <= tiers; i++) {
    const yy = (i / tiers) * twH * m;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(w2 * 2.25, 0.7 * m, w2 * 2.25), darkMetal);
    plat.position.y = yy; tower.add(plat);
    if (i < tiers) {
      const diagLen = Math.hypot(w2 * 2, (twH / tiers) * m);
      const ang = Math.atan2((twH / tiers) * m, w2 * 2);
      for (const sz of [-w2, w2]) {
        const br = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.42 * m, 0.42 * m), twCol);
        br.position.set(0, yy + ((twH / tiers) * 0.5) * m, sz);
        br.rotation.z = (i % 2 ? 1 : -1) * ang; tower.add(br);
      }
    }
  }
  const crane = new THREE.Mesh(new THREE.BoxGeometry(16 * m, 1.4 * m, 2.2 * m), twCol);
  crane.position.set(4 * m, (twH + 1.5) * m, 0); tower.add(crane);
  g.add(tower);

  const armHeights = [0.45, 0.74];
  for (const f of armHeights) {
    const piv = new THREE.Group();
    piv.position.set(-13.5 * m, twH * f * m, 2.5 * m);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(12.5 * m, 0.9 * m, 1.1 * m), darkMetal);
    arm.position.set(6.25 * m, 0, -2.5 * m);
    piv.add(arm); g.add(piv);
  }

  g.visible = false; return g;
}
function fGlow(color, size, k = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fSoft(), color: new THREE.Color(color).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; }

/* ---------- 粒子:公式算位置(可倒帶)。o:{n, mode:'cone|ring|ball', life, dur(一次性的發射時間,0=循環), v, spread, drag, g, s0, s1, c0, c1, a, add} ---------- */
/* 可重複拼接的雜訊貼圖(512²,一次算好):煙霧用它代替逐像素 fbm,快好幾倍 */
let F_NT = null;
function fNoiseTex() {
  if (F_NT) return F_NT; const n = 512, d = new Uint8Array(n * n * 4), L0 = [[13, 0.5], [26, 0.25], [52, 0.125], [104, 0.0625]].map(([g, a]) => { const r = new Float32Array(g * g); for (let i = 0; i < g * g; i++) r[i] = F_hash(i * 1.31 + g * 7.7); return { g, a, r }; });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (const { g, a, r } of L0) { const u = x / n * g, w = y / n * g, i = Math.floor(u), j = Math.floor(w), p = F_sm(u - i), q = F_sm(w - j), i1 = (i + 1) % g, j1 = (j + 1) % g; v += a * F_mix(F_mix(r[j * g + i], r[j * g + i1], p), F_mix(r[j1 * g + i], r[j1 * g + i1], p), q); } const o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = Math.min(255, v * 255); d[o + 3] = 255; }
  F_NT = new THREE.DataTexture(d, n, n); F_NT.wrapS = F_NT.wrapT = THREE.RepeatWrapping; F_NT.magFilter = THREE.LinearFilter; F_NT.minFilter = THREE.LinearMipmapLinearFilter; F_NT.generateMipmaps = true; F_NT.needsUpdate = true; return F_NT;
}
function fPuff(o) {
  const G = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); G.index = q.index; G.setAttribute('position', q.attributes.position); G.setAttribute('uv', q.attributes.uv); const sd = new Float32Array(o.n * 4); for (let i = 0; i < o.n * 4; i++) sd[i] = F_hash(i * 1.37 + 5.1 + o.n); G.setAttribute('sd', new THREE.InstancedBufferAttribute(sd, 4)); G.instanceCount = o.n;
  const u = { t: { value: 0 }, life: { value: o.life || 3 }, dur: { value: o.dur || 0 }, v: { value: o.v || 5 }, spread: { value: o.spread ?? 0.4 }, drag: { value: o.drag || 0.001 }, g: { value: o.g || 0 }, s: { value: new THREE.Vector2(o.s0 || 0.5, o.s1 || 3) }, c0: { value: new THREE.Color(o.c0 ?? 0xffffff) }, c1: { value: new THREE.Color(o.c1 ?? 0x888888) }, a: { value: o.a ?? 0.5 }, ax: { value: F_V(...(o.axis || [0, 1, 0])).normalize() }, k0: { value: o.k0 || 1 }, on: { value: 1 }, rad: { value: o.rad || 0 }, gnd: { value: o.gnd ? 1 : 0 }, add: { value: o.add ? 1 : 0 }, stre: { value: o.stretch || 0 }, gw: { value: o.grow ? 1 : 0 } }; if (o.tex) u.nt = { value: fNoiseTex() };
  const m = new THREE.ShaderMaterial({ uniforms: u, defines: { MODE: { cone: 0, ring: 1, ball: 2 }[o.mode || 'cone'], ...(o.tex ? { NTEX: 1 } : {}) }, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: F_LD.vp + `attribute vec4 sd;varying vec2 vu;varying float va,vk,vs;uniform float gw,t,life,dur,v,spread,drag,g,on,rad,gnd,stre;uniform vec2 s;uniform vec3 ax;
      void main(){vu=uv;vs=sd.x*91.;float L=life*(.65+.7*sd.w),a;if(dur>0.)a=t-sd.x*dur;else a=mod(t+sd.x*L*7.,L);float x=a/L;va=(a<0.||x>1.)?0.:smoothstep(0.,.09,x)*(1.-smoothstep(.35,1.,x))*step(sd.y*.999,on);if(gw>.5&&a>t)va=0.;vk=x;
      float th=sd.y*6.2831,z=sd.z*2.-1.;vec3 T=normalize(abs(ax.y)<.9?cross(ax,vec3(0.,1.,0.)):cross(ax,vec3(1.,0.,0.))),B=cross(ax,T),d;
      #if MODE==0
      d=normalize(ax+(T*cos(th)+B*sin(th))*spread*sqrt(sd.z));vec3 p=(T*cos(th)+B*sin(th))*rad*sqrt(sd.w);
      #elif MODE==1
      d=normalize((T*cos(th)+B*sin(th))+ax*spread*sd.z);vec3 p=(T*cos(th)+B*sin(th))*rad;
      #else
      float r=sqrt(1.-z*z);d=vec3(cos(th)*r,z,sin(th)*r);vec3 p=d*rad;
      #endif
      float V=v*(.45+.9*sd.w);p+=d*V*(1.-exp(-drag*max(a,0.)))/drag;p.y+=g*a*a*.5;p+=vec3(sin(a*1.7+vs),sin(a*1.3+vs*2.),cos(a*1.5+vs*3.))*s.y*.06*x;float S=mix(s.x,s.y,pow(clamp(x,0.,1.),.62))*(.7+.6*sd.w);if(gnd>0.)p.y=max(p.y,S*.16);
      vec4 mv=modelViewMatrix*vec4(p,1.);float ro=vs+a*.25*(sd.y-.5);vec2 q=position.xy;if(stre>0.){vec3 dv=mat3(modelViewMatrix)*d;vec2 n=normalize(dv.xy+1e-5);q=vec2(q.x*n.y+q.y*n.x*(1.+stre),-q.x*n.x+q.y*n.y*(1.+stre));}else q=mat2(cos(ro),-sin(ro),sin(ro),cos(ro))*q;mv.xy+=q*S*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*mv;${F_LD.v}}`,
    fragmentShader: F_LD.fp + F_GLSL_NOISE + `varying vec2 vu;varying float va,vk,vs;uniform vec3 c0,c1;uniform float a,k0,add,stre;
#ifdef NTEX
uniform sampler2D nt;
#endif
void main(){${F_LD.f} if(va<=0.)discard;vec2 p=vu-.5;float d=length(p)*2.;if(d>1.)discard;
#ifdef NTEX
float n=stre>0.?1.:texture2D(nt,vu*.246+vec2(fract(vs*.137),fract(vs*.731))).r*1.55;
#else
float n=stre>0.?1.:fbm(vec3(vu*3.2,vs))*1.55;
#endif
float A=smoothstep(1.,.15,d)*n;vec3 c=mix(c0*k0,c1,smoothstep(0.,.5,vk));c*=add>.5?1.:.72+.5*(vu.y-.2)*n;gl_FragColor=linearToOutputTexel(vec4(c,clamp(A*A*1.7*va*a,0.,1.)));}` });
  const M = new THREE.Mesh(G, m); M.frustumCulled = false; M.renderOrder = 5; M.u = u; M.at = (t, on = 1) => { u.t.value = t; u.on.value = on; return M; }; return M;
}
/* 引擎火焰:朝 −Y 噴,r = 噴嘴半徑,len = 長度;vac = 真空中張開且近乎透明 */
function fPlume(r, len, o = {}) {
  const G = new THREE.CylinderGeometry(1, 1, 1, 40, 24, true); G.translate(0, -0.5, 0); const u = { t: { value: 0 }, p: { value: 1 }, r: { value: r }, L: { value: len }, ex: { value: o.ex ?? 1.8 }, a: { value: new THREE.Color(o.a ?? 0xfff2d8) }, b: { value: new THREE.Color(o.b ?? 0xff7a22) }, k: { value: o.k ?? 7 }, vac: { value: o.vac ? 1 : 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: F_LD.vp + F_GLSL_NOISE + 'uniform float t,r,L,ex,p,vac;varying float y;varying vec3 n,vv,o;void main(){y=-position.y;float R=r*(vac>.5?1.+ex*y*2.4:mix(.85,ex,smoothstep(0.,.5,y))*(1.-.35*y));float w=vn(vec3(position.xz*2.,y*5.-t*9.))-.5;R*=1.+w*.5*y;vec3 q=vec3(position.x*R,-y*L*p,position.z*R);o=vec3(position.x,y,position.z);vec4 mv=modelViewMatrix*vec4(q,1.);n=normalize(normalMatrix*vec3(position.x,0.,position.z));vv=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;' + F_LD.v + '}',
    fragmentShader: F_LD.fp + F_GLSL_NOISE + 'uniform float t,p,k,vac;uniform vec3 a,b;varying float y;varying vec3 n,vv,o;void main(){' + F_LD.f + 'float q=clamp(1.-y,0.,1.);float e=abs(dot(normalize(n),normalize(vv)));e=pow(e,vac>.5?1.2:1.7);float s=fbm(vec3(o.xz*3.,y*7.-t*13.));float f=pow(q,vac>.5?2.2:1.35)*(vac>.5?1.:.55+.9*s);float m=vac>.5?1.:.75+.5*pow(max(0.,cos(y*38.-t*20.)),3.)*q;vec3 c=mix(b,a,clamp(pow(q,2.6)*e*1.3,0.,1.));gl_FragColor=vec4(c*k*f*e*m*p*(vac>.5?.16*smoothstep(0.,.06,y):1.),1.);gl_FragColor=linearToOutputTexel(gl_FragColor);}' });
  const M = new THREE.Mesh(G, m); M.frustumCulled = false; M.renderOrder = 6; M.u = u; M.at = (t, p = 1) => { u.t.value = t; u.p.value = p; M.visible = p > 0.01; return M; }; return M;
}
/* 再入電漿:包住鈍頭(朝 −Y),r = 物體半徑 */
/* 外形 = 貼著隔熱盾的一層(nd = 盾面往前突出的深度 / 半徑)+ 往後拖的尾流;原點在隔熱盾邊緣 */
function fPlasma(r, nd = 0.45) {
  const pts = []; for (let i = 0; i <= 14; i++) { const p = i / 14; pts.push(new THREE.Vector2(r * (0.005 + 1.065 * p), r * (-nd - 0.05 + (nd + 0.11) * Math.pow(p, 1.7)))); } for (let i = 1; i <= 40; i++) { const x = i / 40; pts.push(new THREE.Vector2(r * (1.07 + 0.3 * Math.sqrt(x) + x * x), r * (0.06 + 0.5 * x + x * x * 6))); } const G = new THREE.LatheGeometry(pts, 64), u = { t: { value: 0 }, h: { value: 1 }, R: { value: r } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: F_LD.vp + 'varying vec2 vu;varying vec3 n,vv,o;void main(){vu=uv;o=position;vec4 mv=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);vv=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;' + F_LD.v + '}',
    fragmentShader: F_LD.fp + F_GLSL_NOISE + `uniform float t,h,R;varying vec2 vu;varying vec3 n,vv,o;void main(){${F_LD.f} float y=clamp(vu.y,0.,1.),e=abs(dot(normalize(n),normalize(vv)));float a=atan(o.z,o.x);float s=fbm(vec3(cos(a)*2.4,sin(a)*2.4,y*9.-t*11.)),s2=fbm(vec3(cos(a)*7.,sin(a)*7.,y*24.-t*26.));float Y=o.y/R,cap=1.-smoothstep(-.32,.75,Y),wk=exp(-max(Y,0.)/1.7)*(1.-smoothstep(3.5,6.6,Y));float f=(cap*.24+wk*.5*smoothstep(-.2,.45,Y))*(.3+1.1*s*s2*2.2);float rim=smoothstep(0.,.55,e);vec3 c=mix(vec3(1.,.2,.05),mix(vec3(1.,.5,.15),vec3(1.,.74,.42),cap*cap),clamp(wk*1.1,0.,1.));gl_FragColor=vec4(c*f*rim*h*2.7,1.);}` });
  const M = new THREE.Mesh(G, m); M.frustumCulled = false; M.renderOrder = 6; M.u = u; M.at = (t, h) => { u.t.value = t; u.h.value = h; M.visible = h > 0.01; return M; }; return M;
}

/* ---------- 太空人:關節可動。pose({腿,手…}) 單位為弧度 ---------- */
function fAstro(o = {}) {
  const g = new THREE.Group(), W = fStd(o.col || 0xe9e7e0, 0.92), GR = fStd(0x9a9da2, 0.8), DK = fStd(0x33363b, 0.8), VS = new THREE.MeshStandardMaterial({ color: 0xffb23a, metalness: 1, roughness: 0.08, envMapIntensity: 1.1 }), RD = fStd(0xb3202a, 0.8);
  const cap = (r, l, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m), hip = new THREE.Group(); hip.position.y = 0.98; g.add(hip);
  const tor = new THREE.Group(); hip.add(tor); const ch = cap(0.235, 0.34, W); ch.position.y = 0.34; ch.scale.set(1.12, 1, 0.88); const pel = cap(0.2, 0.08, W); pel.scale.set(1.1, 1, 0.9); const pk = fMesh(new THREE.BoxGeometry(0.5, 0.68, 0.26), W, 0, 0.42, -0.3), pt = fMesh(new THREE.BoxGeometry(0.48, 0.18, 0.24), W, 0, 0.86, -0.29), cu = fMesh(new THREE.BoxGeometry(0.27, 0.17, 0.12), GR, 0, 0.36, 0.23); tor.add(ch, pel, pk, pt, cu);
  for (const x of [-0.08, 0.08]) { const h = fMesh(new THREE.TorusGeometry(0.11, 0.022, 6, 14, Math.PI), DK, x, 0.4, 0.2); h.rotation.y = Math.PI / 2 * (x > 0 ? 1 : -1); tor.add(h); }
  const head = new THREE.Group(); head.position.y = 0.8; tor.add(head); const hl = fMesh(new THREE.SphereGeometry(0.182, 28, 20), W); hl.position.z = -0.012; const vs = fMesh(new THREE.SphereGeometry(0.176, 28, 20, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.26, Math.PI * 0.42), VS, 0, 0.004, 0.022); head.add(hl, vs, fMesh(new THREE.TorusGeometry(0.15, 0.025, 8, 24).rotateX(Math.PI / 2), GR, 0, -0.14, 0)); if (o.stripe) head.add(fMesh(new THREE.BoxGeometry(0.05, 0.012, 0.3), RD, 0, 0.181, -0.03));
  const limb = (r1, l1, r2, l2, end) => { const a = new THREE.Group(), s = cap(r1, l1, W); s.position.y = -l1 / 2 - r1 * 0.4; const b = new THREE.Group(); b.position.y = -l1 - r1 * 0.9; const q = cap(r2, l2, W); q.position.y = -l2 / 2 - r2 * 0.3; b.add(q); end.position.y = -l2 - r2 * 1.1; b.add(end); a.add(s, b); a.b = b; if (o.stripe) { const t = new THREE.Mesh(new THREE.CylinderGeometry(r1 * 1.06, r1 * 1.06, 0.045, 18), RD); t.position.y = -l1 * 0.55; a.add(t); } return a; };
  const hand = () => { const h = new THREE.Group(); h.add(fMesh(new THREE.SphereGeometry(0.066, 12, 10), GR), fMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), RD, 0, 0.075, 0)); return h; }, boot = () => { const h = new THREE.Group(); const b = fMesh(new THREE.BoxGeometry(0.165, 0.13, 0.33), GR, 0, 0.0, 0.055); h.add(b, fMesh(new THREE.BoxGeometry(0.175, 0.04, 0.345), DK, 0, -0.075, 0.055)); return h; };
  const P = { aL: limb(0.088, 0.24, 0.08, 0.2, hand()), aR: limb(0.088, 0.24, 0.08, 0.2, hand()), lL: limb(0.125, 0.28, 0.11, 0.28, boot()), lR: limb(0.125, 0.28, 0.11, 0.28, boot()) };
  P.aL.position.set(0.31, 0.6, 0); P.aR.position.set(-0.31, 0.6, 0); tor.add(P.aL, P.aR); P.lL.position.set(0.135, -0.05, 0); P.lR.position.set(-0.135, -0.05, 0); hip.add(P.lL, P.lR); g.traverse((x) => { if (x.isMesh) x.castShadow = x.receiveShadow = true; });
  /* a=[左右腿, 膝, 左肩, 左肘, 右肩, 右肘, 肩外張, 軀幹前傾, 頭俯仰, 頭轉] */
  g.pose = (a) => { P.lL.rotation.x = -a[0]; P.lR.rotation.x = a[0]; P.lL.b.rotation.x = a[1]; P.lR.b.rotation.x = a[1]; P.aL.rotation.set(-a[2], 0, a[6] || 0.22); P.aL.b.rotation.x = -a[3]; P.aR.rotation.set(-a[4], 0, -(a[6] || 0.22)); P.aR.b.rotation.x = -a[5]; tor.rotation.x = a[7] || 0; head.rotation.set(a[8] || 0, a[9] || 0, 0); hip.position.y = 0.98 - (1 - Math.cos(a[1] * 0.5)) * 0.5; return g; };
  g.walk = (t, k = 1) => { const s = Math.sin(t * 3.4); g.pose([s * 0.42 * k, 0.32 + 0.2 * Math.abs(s), 0.35 - s * 0.3, 0.7, 0.35 + s * 0.3, 0.7, 0.3, 0.14, 0, 0]); hip.position.y += Math.abs(Math.cos(t * 3.4)) * 0.13 * k; return g; };
  g.legs = (h, k) => { for (const l of [P.lL, P.lR]) { l.rotation.x = -h; l.b.rotation.x = k; } hip.position.y = 0.88; };   // 坐姿
  g.idle = (t) => g.pose([0.05, 0.1, 0.25 + Math.sin(t) * 0.03, 0.5, 0.25, 0.55, 0.3, 0.06, 0, Math.sin(t * 0.5) * 0.2]); g.idle(0); return g;
}
function fFlag(us = true) {
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d'); for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#fff' : '#b22234'; x.fillRect(0, i * 160 / 13, 256, 13); } x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, 104, 86); x.fillStyle = '#fff'; for (let i = 0; i < 9; i++) for (let j = 0; j < (i % 2 ? 5 : 6); j++) { x.beginPath(); x.arc(9 + j * 17.3 + (i % 2 ? 8.6 : 0), 8 + i * 8.8, 2.6, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const G = new THREE.PlaneGeometry(1.4, 0.86, 28, 12), P = G.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 9 + P.getY(i) * 3) * 0.035 + Math.sin(P.getX(i) * 17) * 0.012); G.computeVertexNormals();
  g.add(fMesh(new THREE.CylinderGeometry(0.014, 0.014, 2.3, 8), fStd(0xc9ccd0, 0.35, 0.9), 0, 1.15, 0), fMesh(new THREE.CylinderGeometry(0.01, 0.01, 1.42, 8).rotateZ(Math.PI / 2), fStd(0xc9ccd0, 0.35, 0.9), 0.71, 2.28, 0), fMesh(G, fStd(0xffffff, 0.85, 0, { map: t, side: THREE.DoubleSide }), 0.71, 1.84, 0)); return g;
}

/* ---------- 地表 ---------- */
const fN2 = (x, z, s) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => F_hash(a * 1.71 + b * 113.3 + s); return F_mix(F_mix(h(i, j), h(i + 1, j), u), F_mix(h(i, j + 1), h(i + 1, j + 1), u), v) - 0.5; };
const fFb = (x, z, s, n = 5) => { let a = 1, r = 0; for (let i = 0; i < n; i++) { r += a * fN2(x, z, s + i * 17); x *= 2.03; z *= 2.03; a *= 0.5; } return r; };
function fGrain(kind) {      // 可拼接的地表細節:顏色 + 法線(小坑、碎石)
  const N = 512, h = new Float32Array(N * N), put = (cx, cy, r, d) => { const R = Math.ceil(r * 1.5); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const l = Math.hypot(x, y) / r; if (l > 1.5) continue; const k = ((cy + y + N * 4) % N) * N + ((cx + x + N * 4) % N); h[k] += d > 0 ? (l < 1 ? d * Math.sqrt(1 - l * l) : 0) : l < 1 ? d * (1 - l * l) : -d * 0.35 * Math.exp(-Math.pow((l - 1) / 0.16, 2)); } };
  for (let i = 0; i < (kind === 'moon' ? 150 : 90); i++) put(Math.floor(F_hash(i) * N), Math.floor(F_hash(i + 0.4) * N), 1.5 + 26 * Math.pow(F_hash(i + 0.7), 8), -(0.35 + 5 * Math.pow(F_hash(i + 0.7), 8))); for (let i = 0; i < (kind === 'moon' ? 900 : 1500); i++) put(Math.floor(F_hash(i + 9.1) * N), Math.floor(F_hash(i + 9.4) * N), 1 + 5 * Math.pow(F_hash(i + 9.7), 6), 0.7 + 2.5 * Math.pow(F_hash(i + 9.7), 6)); for (let i = 0; i < N * N; i++) h[i] += F_hash(i * 0.731) * (kind === 'moon' ? 0.55 : 0.35);
  const mk = (f) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = f(i, j), k = (j * N + i) * 4; d.data[k] = q[0]; d.data[k + 1] = q[1]; d.data[k + 2] = q[2]; d.data[k + 3] = 255; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t; }, H = (i, j) => h[((j + N) % N) * N + ((i + N) % N)];
  const nm = mk((i, j) => { const a = (H(i - 1, j) - H(i + 1, j)) * 0.8, b = (H(i, j - 1) - H(i, j + 1)) * 0.8, l = Math.hypot(a, b, 1); return [(a / l * 0.5 + 0.5) * 255, (-b / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; }), cm = mk((i, j) => { const v = F_cl(215 + H(i, j) * 7 + F_hash(i * 3.1 + j * 7.7) * 22, 120, 255); return [v, v, v]; }); cm.colorSpace = THREE.SRGBColorSpace; return { nm, cm };
}
function fRocks(H, n, col, o = {}) {        // 大石頭用細模型並投影,遠處與小石頭用低面數(數量多,這裡最吃效能)
  const g = new THREE.Group(), geo = (k, a, b) => { const G = new THREE.SphereGeometry(1, a, b), P = G.attributes.position; for (let i = 0; i < P.count; i++) { const v = F_V().fromBufferAttribute(P, i), q = 1 + 0.55 * fFb(v.x * 1.4 + k * 9, v.y * 1.4 + v.z * 1.9, 5 + k, 4); v.multiplyScalar(q); P.setXYZ(i, v.x, v.y * 0.72, v.z); } G.computeVertexNormals(); return G; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color(), mat = fStd(0xffffff, 1, 0, { envMapIntensity: 0, flatShading: !!o.flat });
  for (let k = 0; k < 3; k++) {
    const m = Math.ceil(n / 3), L0 = [[], []]; for (let i = 0; i < m; i++) { const s0 = i * 3 + k + (o.seed || 0), a = F_hash(s0) * 6.283, r = (o.r0 || 6) + Math.pow(F_hash(s0 + 0.3), 2.2) * (o.r1 || 160), x = Math.cos(a) * r, z = Math.sin(a) * r, s = (o.s0 || 0.05) + (o.s1 || 0.7) * Math.pow(F_hash(s0 + 0.6), 7) * F_st(o.clear ?? 7, (o.clear ?? 7) * 3.2, r); L0[s / Math.max(6, r) > 0.011 ? 0 : 1].push([s0, x, z, s]); }
    L0.forEach((L1, big) => { if (!L1.length) return; const I = new THREE.InstancedMesh(big ? geo(k, 7, 5) : geo(k, 18, 13), mat, L1.length); L1.forEach(([s0, x, z, s], i) => { Q.setFromEuler(new THREE.Euler(F_hash(s0 + 1) * 6, F_hash(s0 + 2) * 6, F_hash(s0 + 3) * 6)); M.compose(F_V(x, H(x, z) + s * 0.25, z), Q, F_V(s * (0.8 + F_hash(s0 + 4) * 0.6), s, s * (0.8 + F_hash(s0 + 5) * 0.5))); I.setMatrixAt(i, M); I.setColorAt(i, c.set(col).multiplyScalar(0.7 + 0.5 * F_hash(s0 + 6))); }); I.castShadow = true; I.receiveShadow = true; I.frustumCulled = false; g.add(I); });
  }
  return g;
}

/* ---------- 共用的小零件(航程導覽 voyage_*.js 使用) ---------- */
/* 沒有完整形狀資料的小天體(示意):k 種類、R 平均半徑公里 */
function fRock(k, R) {
  const S = { eros: { a: [[0.36, 0.06, 0, 0.66, 0.36, 0.36], [-0.4, -0.03, 0.03, 0.62, 0.33, 0.34]], c: 0x9a8568, n: 60, cr: 0.55 }, c67p: { a: [[0.3, -0.05, 0, 0.62, 0.42, 0.5], [-0.42, 0.24, 0.02, 0.4, 0.36, 0.36]], c: 0x4e4a44, n: 16, cr: 0.35 }, bennu: { top: 0.2, c: 0x4e4c4a, n: 14, cr: 0.3, bld: 1 }, ryugu: { top: 0.24, c: 0x453f3b, n: 12, cr: 0.35, bld: 1 }, didymos: { top: 0.16, c: 0x8d8375, n: 20, cr: 0.35, bld: 0.5 }, dimorphos: { a: [[0, 0, 0, 1, 0.84, 0.86]], c: 0x857b6e, n: 8, cr: 0.25, bld: 1.4 }, arrokoth: { a: [[0.36, 0, 0, 0.62, 0.3, 0.58], [-0.52, 0, 0, 0.44, 0.34, 0.42]], c: 0x6e4a3c, n: 10, cr: 0.35, soft: 0.28 } }[k], C = []; for (let i = 0; i < S.n; i++) { const z = F_hash(i + 0.3) * 2 - 1, a = F_hash(i + 0.6) * 6.283, q = Math.sqrt(1 - z * z); C.push([Math.cos(a) * q, z, Math.sin(a) * q, 0.05 + 0.24 * Math.pow(F_hash(i + 0.9), 4)]); }
  const f = (x, y, z) => { let r = S.top ? 0.93 - S.top * Math.pow(Math.abs(y), 1.25) + 0.035 * Math.exp(-((y / 0.24) ** 2)) : 0; for (const [a, b, c, p, q, w] of S.a || []) { const A = (x / p) ** 2 + (y / q) ** 2 + (z / w) ** 2, B = -2 * (x * a / p / p + y * b / q / q + z * c / w / w), D = (a / p) ** 2 + (b / q) ** 2 + (c / w) ** 2 - 1, d = B * B - 4 * A * D; if (d > 0) r = Math.max(r, (-B + Math.sqrt(d)) / (2 * A)); } r = Math.max(r, 0.12); let h = (S.soft || (S.top ? 0.35 : 1)) * 0.13 * fFb(x * 2.2 + z * 1.3 + 4, y * 2.2 - z * 1.7, 3, 5) + 0.05 * fFb(x * 9 + z * 5, y * 9 - z * 7, 8, 4); for (const c of C) { const d = Math.acos(F_cl(x * c[0] + y * c[1] + z * c[2], -1, 1)) / c[3]; if (d < 1.5) h += (d < 1 ? -(1 - d * d) * c[3] * S.cr : 0) + c[3] * 0.1 * Math.exp(-(((d - 1) / 0.2) ** 2)); } return r * (1 + h) * R; };
  const G = new THREE.SphereGeometry(1, 260, 180), P = G.attributes.position, K = new Float32Array(P.count * 3), c = new THREE.Color(); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = f(x, y, z); P.setXYZ(i, x * r, y * r, z * r); c.set(S.c).multiplyScalar(0.8 + 0.5 * fFb(x * 5 + z * 3, y * 5 - z * 4, 6, 4)); K.set([c.r, c.g, c.b], i * 3); } G.setAttribute('color', new THREE.BufferAttribute(K, 3)); G.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0 }); m.onBeforeCompile = (q) => { q.uniforms.uR = { value: R }; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 op;').replace('#include <begin_vertex>', '#include <begin_vertex>\nop=position;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 op;uniform float uR;' + F_GLSL_NOISE).replace('#include <normal_fragment_maps>', 'vec3 q0=op/uR*34.;float hh=fbm(q0)+.45*fbm(q0*5.);vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 gg=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2)*uR*.011;normal=normalize(abs(dt)*normal-gg);').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.75+.5*fbm(op/uR*22.);'); };
  const o = new THREE.Mesh(G, m); o.frustumCulled = false; if (S.bld) { const n = 520, B = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: S.c, roughness: 1, envMapIntensity: 0, flatShading: true }), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { const z = F_hash(i + 3.3) * 2 - 1, a = F_hash(i + 5.6) * 6.283, q = Math.sqrt(1 - z * z), d = F_V(Math.cos(a) * q, z, Math.sin(a) * q), k = R * (0.008 + 0.07 * S.bld * Math.pow(F_hash(i + 7.9), 7)); Q.setFromEuler(new THREE.Euler(F_hash(i) * 6, F_hash(i + 1.5) * 6, 0)); M.compose(d.clone().multiplyScalar(f(d.x, d.y, d.z) + k * 0.15), Q, F_V(k, k * (0.6 + F_hash(i + 2.2) * 0.6), k * 0.9)); B.setMatrixAt(i, M); } B.frustumCulled = false; o.add(B); } o.surf = (d) => f(d.x, d.y, d.z); const g = new THREE.Group(); g.add(o); g.surf = o.surf; return g;
}
/* 火星探路者式的四面體氣囊 */
function fBag(c) { const g = new THREE.Group(), m = fStd(c || 0xcabfa8, 0.75, 0), N = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => F_V(...v).normalize()); for (const n of N) { const T = new THREE.Vector3().crossVectors(n, Math.abs(n.y) < 0.9 ? F_V(0, 1, 0) : F_V(1, 0, 0)).normalize(), B = new THREE.Vector3().crossVectors(n, T); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, p = n.clone().multiplyScalar(1.35).addScaledVector(T, Math.cos(a) * 1.0).addScaledVector(B, Math.sin(a) * 1.0); g.add(fMesh(new THREE.SphereGeometry(0.86, 24, 18), m, p.x, p.y, p.z)); } } for (const n of N) g.add(fMesh(new THREE.SphereGeometry(0.9, 20, 16), m, n.x * 1.4, n.y * 1.4, n.z * 1.4)); return g; }
/* 樣本返回艙 */
function fCapsule() { const g = new THREE.Group(), a = fMesh(new THREE.LatheGeometry([[0, -0.12], [0.3, -0.03], [0.405, 0.08], [0.36, 0.2], [0.12, 0.42], [0, 0.44]].map((p) => new THREE.Vector2(...p)), 40), fStd(0x2c2622, 0.9, 0, { side: THREE.DoubleSide })), b = fMesh(new THREE.LatheGeometry([[0.37, 0.19], [0.13, 0.425], [0, 0.45]].map((p) => new THREE.Vector2(...p)), 40), fStd(0xd8d2c4, 0.7)); g.add(a, b); return g; }
