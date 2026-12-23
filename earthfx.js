/* earthfx.js — 地球模式的畫面質感:海面反光、即時雲層與雲影。
 * 海面反光與雲影畫在 globe.material(Cesium 的 GlobeFS 會在日夜光照之前疊上去;原始碼裡只要出現 slope 或 normal+EC 字樣,Cesium 就要求地形法向量而整個不套用,所以全用世界座標算);海陸分布 = assets/planets/earth_sea.webp。
 * 雲也畫在這裡(原本的影像圖層會在夜側變成一片灰,藏起來只當作開關);雲圖是 phased.js 的即時雲圖:桌機、網路夠快時在開場結束後自動打開,使用者自己開關過就照他的選擇(localStorage clouds)。鏡頭靠近地面時雲會淡掉,不擋城市。
 * 太慢的裝置:連續 3 秒低於 24 格就全部關掉並記住(localStorage efxLow)。 */
'use strict';
const EFX = { mat: null, low: false, n: 0, t0: 0, last: 0, cloud: '' };
try { EFX.low = localStorage.getItem('efxLow') === '1'; } catch {}
const EFX_SRC = `czm_material czm_getMaterial(czm_materialInput m) {
  czm_material o = czm_getDefaultMaterial(m);
  vec3 wc = (czm_inverseView * vec4(-m.positionToEyeEC, 1.0)).xyz, n = normalize(wc * vec3(1.0, 1.0, 1.0067395));
  vec2 st = vec2(atan(n.y, n.x) / 6.2831853 + 0.5, asin(clamp(n.z, -1.0, 1.0)) / 3.14159265 + 0.5);
  vec3 L = czm_sunDirectionWC, H = normalize(L + normalize(czm_viewerPositionWC - wc));
  float nl = dot(n, L), day = smoothstep(0.0, 0.22, nl), nh = max(dot(n, H), 0.0), sh = 0.0, cl = 0.0;
  if (cloudK > 0.01) {
    vec3 c = normalize(n * 6371.0 + L * (42.0 / max(nl, 0.12)));
    sh = texture(cloud, vec2(atan(c.y, c.x) / 6.2831853 + 0.5, asin(clamp(c.z, -1.0, 1.0)) / 3.14159265 + 0.5)).a; sh = smoothstep(0.25, 0.9, sh) * 0.55 * day * cloudK;
    cl = smoothstep(0.2, 1.0, texture(cloud, st).a) * 0.9 * cloudK * mix(0.10, 1.0, smoothstep(-0.08, 0.2, nl));
  }
  float g = texture(sea, st).r * day * (pow(nh, 60.0) * 0.32 + pow(nh, 12.0) * 0.15) * glint, b = g + sh * (1.0 - g);   // 由下到上:雲影、海面反光、雲
  o.alpha = cl + b * (1.0 - cl); o.diffuse = (vec3(cl) + vec3(1.0, 0.93, 0.8) * g * (1.0 - cl)) / max(o.alpha, 1e-4);
  return o;
}`;
function efxInit() {
  if (EFX.low || EFX.mat || !viewer.scene.context.webgl2) return;
  EFX.mat = new C.Material({ fabric: { uniforms: { sea: 'assets/planets/earth_sea.webp', cloud: C.Material.DefaultImageId, cloudK: 0, glint: 1 }, source: EFX_SRC } });
  viewer.scene.globe.material = EFX.mat;
  viewer.scene.postRender.addEventListener(efxFrame);
  // 開場的靜態圖沒有雲:等進到地球全景才打開
  const c = navigator.connection || {}; let pref = null; try { pref = localStorage.getItem('clouds'); } catch {}
  if (pref === '1' || (pref !== '0' && innerWidth > 760 && (navigator.deviceMemory || 8) >= 4 && !c.saveData && !/2g|3g/.test(c.effectiveType || ''))) {
    const iv = setInterval(() => { if (!OP.ready || OP.on) return; clearInterval(iv); setTimeout(() => { const cb = $('#optClouds'); if (EFX.low || cb.checked) return; cb.checked = true; setClouds(true); }, 1500); }, 400);
  }
}
/* 每一格:雲的濃淡(離地 8,000 公里以上最清楚,1,200 公里以下完全淡掉)與效能監測 */
function efxFrame() {
  const h = viewer.camera.positionCartographic.height, k = Math.min(1, Math.max(0, (h - 1.2e6) / 6.8e6)), L = PD.cloudLayer, now = performance.now();
  if (L) { EFX.k = Math.min(1, (EFX.k || 0) + 0.02); L.show = !EFX.mat; L.alpha = 0.85 * k * EFX.k; } else EFX.k = 0;
  if (EFX.mat) { EFX.mat.uniforms.cloudK = L ? k * EFX.k : 0; if (L && EFX.cloud !== PD.cloudUrl) { EFX.cloud = PD.cloudUrl; EFX.mat.uniforms.cloud = PD.cloudUrl; } }
  if (viewer.targetFrameRate === undefined && !document.hidden && now - EFX.last < 400) {   // 只在全速時量
    if (!EFX.n) EFX.t0 = now; EFX.n++;
    if (now - EFX.t0 > 3000) { if (EFX.n / 3 < 24 && EFX.slow) efxOff(); EFX.slow = EFX.n / 3 < 24; EFX.n = 0; }
  } else EFX.n = 0;
  EFX.last = now;
}
function efxOff() {
  EFX.low = true; try { localStorage.setItem('efxLow', '1'); } catch {}
  viewer.scene.globe.material = undefined; EFX.mat = null; const cb = $('#optClouds'); if (cb.checked) { cb.checked = false; setClouds(false); }
}
