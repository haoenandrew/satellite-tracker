/* 火箭圖鑑原創 SVG 側視圖。輪廓依同一套公尺比例繪製,機身細節按各型構型與塗裝區分。 */
const RKS = {
  shade(hex, k) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
    const n = parseInt(m[1], 16), f = (v) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
  },
  STAGE_COLORS: ['#e8edf4', '#b9c4d6', '#8fa3c0', '#d8b04a'],
};

/* 型號塗裝與結構線索;幾何外形仍由每款火箭的直徑、分節及助推器尺寸決定。 */
const RK_SKIN = {
  'juno-1': { scheme: 'juno', bands: [0.08, 0.20, 0.29], nose: 'stack' },
  redstone: { scheme: 'redstone', bands: [0.22, 0.25], nose: 'capsule' },
  'atlas-lv3b': { scheme: 'atlas', bands: [0.22, 0.27], nose: 'capsule' },
  'titan-ii-glv': { scheme: 'titan', bands: [0.31, 0.34, 0.73], nose: 'capsule' },
  'saturn-ib': { scheme: 'apollo', bands: [0.32, 0.36, 0.70, 0.74], nose: 'les' },
  'saturn-v': { scheme: 'apollo', bands: [0.39, 0.42, 0.67, 0.70], nose: 'les' },
  'space-shuttle': { scheme: 'shuttle', bands: [], nose: 'shuttle' },
  'delta-ii': { scheme: 'delta', bands: [0.17, 0.20, 0.75], nose: 'fairing' },
  'atlas-v': { scheme: 'atlasv', bands: [0.36, 0.39], nose: 'fairing' },
  'delta-iv-heavy': { scheme: 'deltaiv', bands: [0.34, 0.38], nose: 'fairing' },
  'falcon-1': { scheme: 'falcon', bands: [0.32, 0.36], nose: 'fairing' },
  antares: { scheme: 'antares', bands: [0.55, 0.59], nose: 'fairing' },
  'falcon-9': { scheme: 'falcon', bands: [0.58, 0.61], nose: 'fairing' },
  'falcon-heavy': { scheme: 'falcon', bands: [0.58, 0.61], nose: 'fairing' },
  electron: { scheme: 'electron', bands: [0.18, 0.21, 0.66], nose: 'fairing' },
  sls: { scheme: 'sls', bands: [0.40, 0.43], nose: 'las' },
  vulcan: { scheme: 'vulcan', bands: [0.54, 0.58], nose: 'fairing' },
  'new-glenn': { scheme: 'newglenn', bands: [0.56, 0.60], nose: 'fairing' },
  starship: { scheme: 'starship', bands: [0.46, 0.49], nose: 'starship' },
  'minotaur-i': { scheme: 'minotaur', bands: [0.27, 0.30, 0.56], nose: 'fairing' },
  'athena-i': { scheme: 'athena', bands: [0.33, 0.37, 0.71], nose: 'fairing' },
  'taurus-xl': { scheme: 'taurus', bands: [0.32, 0.35, 0.70], nose: 'fairing' },
  'sputnik-8k71ps': { scheme: 'r7', bands: [0.70], nose: 'r7' },
  'vostok-k': { scheme: 'r7', bands: [0.70], nose: 'vostok' },
  voskhod: { scheme: 'r7', bands: [0.70], nose: 'vostok' },
  n1: { scheme: 'n1', bands: [0.40, 0.44, 0.68], nose: 'n1' },
  'proton-k': { scheme: 'proton', bands: [0.39, 0.43], nose: 'proton' },
  'soyuz-u': { scheme: 'r7', bands: [0.71], nose: 'soyuz' },
  energia: { scheme: 'energia', bands: [0.60, 0.64], nose: 'energia' },
  'zenit-2': { scheme: 'zenit', bands: [0.32, 0.36, 0.71], nose: 'fairing' },
  'soyuz-fg': { scheme: 'r7', bands: [0.71], nose: 'soyuz' },
  'proton-m': { scheme: 'proton', bands: [0.39, 0.43], nose: 'proton' },
  'soyuz-2-1b': { scheme: 'r7', bands: [0.71], nose: 'soyuz' },
  'angara-a5': { scheme: 'angara', bands: [0.38, 0.42, 0.73], nose: 'fairing' },
  'diamant-a': { scheme: 'diamant', bands: [0.34, 0.38, 0.69], nose: 'fairing' },
  europa: { scheme: 'europa', bands: [0.36, 0.40, 0.70], nose: 'fairing' },
  'ariane-1': { scheme: 'ariane', bands: [0.33, 0.37, 0.71], nose: 'fairing' },
  'ariane-4': { scheme: 'ariane', bands: [0.34, 0.38, 0.69], nose: 'fairing' },
  'ariane-5': { scheme: 'ariane5', bands: [0.50, 0.54], nose: 'ariane5' },
  vega: { scheme: 'vega', bands: [0.30, 0.34, 0.65], nose: 'fairing' },
  'vega-c': { scheme: 'vega', bands: [0.30, 0.34, 0.66], nose: 'fairing' },
  'ariane-6': { scheme: 'ariane6', bands: [0.51, 0.55], nose: 'fairing' },
  'cz-1': { scheme: 'longmarch', bands: [0.29, 0.33, 0.69], nose: 'fairing' },
  'cz-2c': { scheme: 'longmarch', bands: [0.36, 0.40, 0.72], nose: 'fairing' },
  'cz-4c': { scheme: 'longmarch', bands: [0.36, 0.40, 0.72], nose: 'fairing' },
  'cz-3b': { scheme: 'longmarch', bands: [0.39, 0.43, 0.71], nose: 'fairing' },
  'cz-2f': { scheme: 'cz2f', bands: [0.39, 0.43, 0.73], nose: 'shenzhou' },
  'cz-5': { scheme: 'cz5', bands: [0.55, 0.59], nose: 'fairing' },
  'cz-7': { scheme: 'longmarch', bands: [0.52, 0.56], nose: 'fairing' },
  'cz-8': { scheme: 'longmarch', bands: [0.52, 0.56], nose: 'fairing' },
  'zhuque-2': { scheme: 'zhuque', bands: [0.42, 0.46, 0.72], nose: 'fairing' },
  'lambda-4s': { scheme: 'lambda', bands: [0.30, 0.34, 0.63], nose: 'cone' },
  'm-v': { scheme: 'mv', bands: [0.29, 0.33, 0.64], nose: 'cone' },
  'h-ii': { scheme: 'japan', bands: [0.36, 0.40, 0.70], nose: 'fairing' },
  'h-iia': { scheme: 'japan', bands: [0.37, 0.41, 0.71], nose: 'fairing' },
  'h-iib': { scheme: 'japan', bands: [0.55, 0.59], nose: 'fairing' },
  epsilon: { scheme: 'epsilon', bands: [0.31, 0.35, 0.68], nose: 'fairing' },
  h3: { scheme: 'japan', bands: [0.54, 0.58], nose: 'fairing' },
  'slv-3': { scheme: 'isro', bands: [0.28, 0.32, 0.64], nose: 'cone' },
  pslv: { scheme: 'pslv', bands: [0.42, 0.46, 0.73], nose: 'fairing' },
  lvm3: { scheme: 'isro', bands: [0.55, 0.59], nose: 'fairing' },
  sslv: { scheme: 'isro', bands: [0.38, 0.42, 0.69], nose: 'fairing' },
  'black-arrow': { scheme: 'blackarrow', bands: [0.34, 0.38, 0.70], nose: 'cone' },
  shavit: { scheme: 'shavit', bands: [0.32, 0.36, 0.68], nose: 'fairing' },
  safir: { scheme: 'safir', bands: [0.67, 0.71], nose: 'cone' },
  'unha-3': { scheme: 'unha', bands: [0.39, 0.43, 0.69], nose: 'fairing' },
  'naro-1': { scheme: 'naro', bands: [0.71], nose: 'fairing' },
  nuri: { scheme: 'nuri', bands: [0.51, 0.55, 0.73], nose: 'fairing' },
  'tw-sr': { scheme: 'taiwan', bands: [0.38, 0.42, 0.68], nose: 'cone' },
  'tw-http3a': { scheme: 'taiwan', bands: [0.62, 0.66], nose: 'cone' },
};

// 各級與助推器獨立塗裝;僅加入公開照片/構型圖能明確辨認的配色。
for (const [rocketId, paint] of Object.entries({
  'space-shuttle': { stageColors: ['#d9772d'], boosterColor: '#e9edf0', material: 'matte', intertank: true },
  sls: { stageColors: ['#d9772d', '#edf0f2'], boosterColor: '#e9edf0', material: 'matte', intertank: true },
  'falcon-heavy': { stageColors: ['#eef0f2', '#eef0f2'], boosterColor: '#eef0f2', material: 'matte', blackInterstage: true, landingGear: true, gridFins: true },
  'falcon-9': { stageColors: ['#eef0f2', '#eef0f2'], material: 'matte', blackInterstage: true, landingGear: true, gridFins: true },
  'delta-iv-heavy': { stageColors: ['#e7782f', '#edf0f2'], boosterColor: '#e7782f', fairingColor: '#f0f3f7', material: 'matte', darkSkirt: true },
  'atlas-v': { stageColors: ['#b56938', '#eef0f2'], fairingColor: '#f2f4f7', material: 'metal', fairingD: 5.4 },
  'new-glenn': { stageColors: ['#f1f3f5', '#f1f3f5'], fairingColor: '#f1f3f5', skirtColor: '#123262', material: 'matte' },
  'ariane-5': { stageColors: ['#edf0f2', '#edf0f2'], boosterColor: '#edf0f2', boosterType: 'slanted' },
  'ariane-6': { stageColors: ['#edf0f2', '#edf0f2'], boosterColor: '#edf0f2', boosterType: 'slanted', fairingD: 5.4 },
  'cz-2f': { boosterType: 'slanted', fairingD: 4.2, escapeGridFins: true },
  'cz-3b': { boosterType: 'slanted' }, 'cz-5': { stageColors: ['#f1f3f5', '#f1f3f5'], boosterColor: '#f1f3f5', boosterType: 'slanted', fairingD: 5.2 },
  'cz-7': { boosterType: 'slanted' }, 'cz-8': { boosterType: 'slanted' },
  lvm3: { boosterType: 'slanted', stageColors: ['#f0f2f4', '#34383d'], material: 'metal' },
  'h-ii': { stageColors: ['#d97828', '#edf0f2'], boosterColor: '#edf0f2', fairingColor: '#f2f4f7' },
  'h-iia': { stageColors: ['#d97828', '#edf0f2'], boosterColor: '#edf0f2', fairingColor: '#f2f4f7', fairingD: 4.0 },
  'h-iib': { stageColors: ['#d97828', '#edf0f2'], boosterColor: '#edf0f2', fairingColor: '#f2f4f7', fairingD: 5.2 },
  h3: { stageColors: ['#d97828', '#d97828'], boosterColor: '#edf0f2', fairingColor: '#f2f4f7' },
  'delta-ii': { stageColors: ['#25639b', '#e8edf2'], boosterColor: '#e8edf2' },
  'atlas-lv3b': { stageColors: ['#aeb8bd'], material: 'metal', fairingColor: '#f2f4f7' },
  'juno-1': { bandsVerified: true }, redstone: { bandsVerified: true },
  'saturn-v': { bandsVerified: true, material: 'matte', saturnV: true, fairingColor: '#d9dde0' },
  'saturn-ib': { bandsVerified: true, material: 'matte', saturnIB: true, clusteredStage: 0, fairingColor: '#d9dde0' },
  starship: { stageColors: ['#aeb5bc', '#aeb5bc'], stageHeights: [69, 52], material: 'metal', boosterType: 'starship', fairingColor: '#b8bec3', fairingD: 9 },
  n1: { stageColors: ['#d6d9d8', '#d6d9d8', '#d6d9d8', '#d6d9d8'], taper: true, material: 'matte' },
  'proton-k': { clusteredStage: 0, fairingColor: '#e7e8eb', material: 'metal' },
  'proton-m': { clusteredStage: 0, fairingColor: '#e7e8eb', material: 'metal' },
  'sputnik-8k71ps': { boosterColor: '#68736d', stageColors: ['#5c6660'], boosterType: 'korolev', bandsVerified: true },
  'vostok-k': { boosterColor: '#68736d', stageColors: ['#5c6660', '#5c6660'], boosterType: 'korolev', fairingColor: '#e9edf0' },
  voskhod: { boosterColor: '#68736d', stageColors: ['#5c6660', '#5c6660'], boosterType: 'korolev', fairingColor: '#e9edf0' },
  'soyuz-u': { boosterColor: '#68736d', stageColors: ['#5c6660', '#5c6660'], boosterType: 'korolev' },
  'soyuz-fg': { boosterColor: '#68736d', stageColors: ['#5c6660', '#5c6660'], boosterType: 'korolev' },
  'soyuz-2-1b': { boosterColor: '#68736d', stageColors: ['#5c6660', '#5c6660'], boosterType: 'korolev' },
  energia: { stageColors: ['#e8edf2'], boosterColor: '#e8edf2', boosterType: 'slanted', fairingColor: '#cbd1d4' },
  pslv: { stageColors: ['#a94c36', '#a77b50', '#edf0f2', '#edf0f2'], fairingColor: '#f1f3f5', fairingD: 3.2, material: 'metal' },
  vega: { fairingD: 3.3, fairingColor: '#f2f4f7' }, 'vega-c': { fairingD: 3.3, fairingColor: '#f2f4f7' },
  'naro-1': { fairingD: 2.9, fairingColor: '#f2f4f7' }, 'minotaur-i': { fairingD: 2.34, fairingColor: '#f2f4f7' },
  'zhuque-2': { stageColors: ['#f2f4f7', '#f2f4f7'], fairingColor: '#f2f4f7', material: 'metal' },
  'tw-sr': { bandsVerified: true, tailFinCount: 2 }, 'tw-http3a': { bandsVerified: true, tailFinCount: 1 },
})) Object.assign(RK_SKIN[rocketId], paint);

const RK_PAL = {
  juno: ['#c8d0d9', '#16191e', '#b5342c'], redstone: ['#e9edf2', '#20242b', '#11151a'], atlas: ['#c9ced4', '#171b20', '#a52c2d'],
  titan: ['#f0f2f5', '#171b20', '#244a80'], apollo: ['#f5f6f7', '#15191e', '#d7dce3'], shuttle: ['#ed7e2c', '#eeeeec', '#191d22'],
  delta: ['#eceff2', '#171a1f', '#344d78'], atlasv: ['#e9edf1', '#1a2028', '#ba5a30'], deltaiv: ['#e7782f', '#191d23', '#e6e9ed'],
  falcon: ['#eef0f2', '#17191c', '#b9c1cb'], antares: ['#eceff1', '#1c2025', '#4b5c72'], electron: ['#252a30', '#df442c', '#11151a'],
  sls: ['#d56c2b', '#eceff3', '#1a1d22'], vulcan: ['#e9edf2', '#294f79', '#21252a'], newglenn: ['#123d78', '#e8edf5', '#2d5c99'],
  starship: ['#aeb5bc', '#25292e', '#0e1115'], minotaur: ['#dedfe0', '#17191c', '#a52d31'], athena: ['#dfe3e8', '#20242a', '#b94133'],
  taurus: ['#e7e9ed', '#1c2025', '#c84135'], r7: ['#eceff1', '#b9c1ca', '#2d5684'], n1: ['#d6d9d8', '#25282b', '#b6423a'],
  proton: ['#e7e8eb', '#323943', '#b54135'], energia: ['#eceff2', '#b93632', '#2d5684'], zenit: ['#eef0f1', '#252a30', '#314c73'],
  angara: ['#eceff3', '#c33732', '#272b30'], diamant: ['#e4e8ed', '#262a30', '#bf3e35'], europa: ['#e8ebef', '#20242a', '#466183'],
  ariane: ['#e9edf1', '#27344a', '#d1a65a'], ariane5: ['#e8ebef', '#21252b', '#db642d'], vega: ['#e7eaf0', '#244e83', '#bb3c37'],
  ariane6: ['#e7ebf0', '#253d5c', '#b8c0cb'], longmarch: ['#eceff2', '#c43131', '#20242a'], cz2f: ['#eceff2', '#c52e31', '#a7afb8'],
  cz5: ['#edf0f2', '#bd3433', '#22272c'], zhuque: ['#f2f4f7', '#163e71', '#2762a8'], lambda: ['#e8ebef', '#20242a', '#c43932'],
  mv: ['#31363b', '#e8edf2', '#bd4038'], japan: ['#eff1f2', '#c83632', '#bdc5ce'], epsilon: ['#ecf0f4', '#d03134', '#203b64'],
  isro: ['#e9edf2', '#c64436', '#273d61'], pslv: ['#eceff2', '#cc302f', '#a9b5c4'], blackarrow: ['#181b1e', '#a83b36', '#d5d8dc'],
  shavit: ['#e9edf1', '#1a1e23', '#244988'], safir: ['#eceff1', '#1c2025', '#bc3334'], unha: ['#eceff1', '#c33335', '#1c2024'],
  naro: ['#e9edf2', '#27538b', '#1b2026'], nuri: ['#edf0f2', '#275494', '#cf3936'], taiwan: ['#eef1f3', '#c83d3b', '#252a30'],
};

const RK_DARK = '#15181f';

/* 回傳 {svg,w,h};s 為每公尺像素。所有外輪廓以 r.h 為基準,避免分節加總造成火箭超高或被裁切。 */
function rocketSvg(r, s, opt = {}) {
  const hi = opt.hi == null ? -1 : opt.hi, stages = r.stages || [], nb = stages.length;
  const skin = RK_SKIN[r.id] || { scheme: 'longmarch', bands: [], nose: r.nose || 'fairing' };
  const palette = RK_PAL[skin.scheme] || [r.colors?.[0] || '#e8edf4', r.colors?.[1] || '#20242a', r.colors?.[2] || '#c0392b'];
  const [bodyColor, ink, accent] = palette, booster = r.boosters;
  // r.d 有些資料記的是整枚火箭含側掛助推器的總寬(例如 Falcon Heavy),主芯級直徑需獨立取級段值。
  const mainD = stages[0]?.d || r.d || 0.4;
  const totalH = Math.max(r.h || stages.reduce((a, x) => a + x.h, 0), 1), noseH = Math.max(0, Math.min(r.nose_h || totalH * 0.1, totalH * 0.28));
  const stageValues = skin.stageHeights || stages.map((st) => st.h || 0);
  const stageBase = Math.min(totalH * .06, Math.max(.65, Math.min(1.35, mainD * .16)));
  const stageTotal = stageValues.reduce((a, h) => a + h, 0) || totalH - noseH, bodyH = totalH - noseH;
  const stageHeights = stageValues.map((h) => h * Math.max(.1, bodyH - stageBase) / stageTotal);
  const boosterSpan = booster ? mainD + (booster.d || mainD * .3) * 2 : mainD;
  const span = Math.max(r.d || 0, mainD, boosterSpan, r.id === 'space-shuttle' ? 23.8 : 0, r.id === 'starship' ? 17 : 0);
  const pad = Math.max(0.5, 0.35 / s), W = Math.max(span * s + pad * 2, 12), H = totalH * s + pad * 2, cx = W / 2, base = H - pad;
  const X = (m) => cx + m * s, Y = (m) => base - m * s, opacity = (i) => (hi < 0 || hi === i ? 1 : 0.24);
  const uid = 'rk' + String(r.id).replace(/[^a-z0-9]/gi, '') + (opt.uid || ''), defs = [], shapes = [];
  const grad = (id, color, material=skin.material||'matte') => {
    const stops=material==='metal'?[['0',-.45],['.13',-.15],['.23',.42],['.34',-.18],['.58',.12],['.73',.5],['.83',-.12],['1',-.48]]:material==='carbon'?[['0',-.54],['.18',-.3],['.32',-.08],['.44',.13],['.58',-.1],['.78',-.25],['1',-.55]]:[['0',-.3],['.2',-.1],['.38',.17],['.52',.22],['.68',.05],['.84',-.12],['1',-.34]];
    defs.push(`<linearGradient id="${id}" x1="0" x2="1">${stops.map(([at,k])=>`<stop offset="${at}" stop-color="${RKS.shade(color,k)}"/>`).join('')}</linearGradient>`);
  };
  const path = (d, fill, extra = '') => shapes.push(`<path d="${d}" fill="${fill}" ${extra}/>`);
  const rect = (x, y, w, h, fill, extra = '') => shapes.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(.25,w).toFixed(2)}" height="${Math.max(.25,h).toFixed(2)}" fill="${fill}" ${extra}/>`);
  const line = (x1,y1,x2,y2,color,width=.45,extra='') => shapes.push(`<path d="M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${Math.max(.25,width).toFixed(2)}" ${extra}/>`);
  const shell = (x, yTop, yBot, topD, botD, fill, groupOpacity=1) => {
    const wt=topD*s, wb=botD*s, xt=x-wt/2, xb=x-wb/2;
    path(`M${xt.toFixed(2)} ${yTop.toFixed(2)}L${(xt+wt).toFixed(2)} ${yTop.toFixed(2)}L${(xb+wb).toFixed(2)} ${yBot.toFixed(2)}L${xb.toFixed(2)} ${yBot.toFixed(2)}Z`,fill,`opacity="${groupOpacity}" stroke="${RKS.shade(ink,.22)}" stroke-width="${Math.max(.22,s*.025).toFixed(2)}"`);
  };
  const addCylinder = (id, color) => grad(id, color);

  // 側邊助推器:輪廓、鼻錐、尾裙與噴嘴分開繪製,視圖呈現左右兩枚可見助推器。
  if (booster && skin.scheme !== 'shuttle') {
    const fullH=Math.min(booster.h||totalH*.35,totalH), bd=booster.d||mainD*.3, noseM=Math.min(booster.nose||fullH*.08,fullH*.18), tubeH=Math.max(.1,fullH-noseM),
      color=skin.boosterColor||bodyColor, id=uid+'b', n=Math.max(1,Math.round(booster.n||2)), radial=mainD/2+bd/2;
    addCylinder(id,color);
    // 以環形座標投影每一枚助推器;主芯級稍後繪製,會自然遮住投影到機身後方的筒體。
    const positions=Array.from({length:n},(_,i)=>radial*Math.cos(2*Math.PI*i/n)).sort((a,b)=>Math.abs(a)-Math.abs(b));
    for(const xM of positions){
      const lean=skin.boosterType==='korolev'?Math.min(3.1,bd*.72):skin.boosterType==='slanted'?Math.min(.8,bd*.16):0;
      const xBot=X(xM), xTop=X(xM-(xM<0?-1:1)*lean), top=Y(fullH), bodyTop=Y(tubeH), bot=Y(0), half=bd*s/2, o=opacity(nb), gradId=id;
      if(lean){
        path(`M${(xTop-half*.94).toFixed(2)} ${bodyTop.toFixed(2)}L${(xTop+half*.94).toFixed(2)} ${bodyTop.toFixed(2)}L${(xBot+half).toFixed(2)} ${bot.toFixed(2)}L${(xBot-half).toFixed(2)} ${bot.toFixed(2)}Z`,`url(#${gradId})`,`opacity="${o}" stroke="${RKS.shade(ink,.22)}" stroke-width="${Math.max(.22,s*.025).toFixed(2)}"`);
      } else shell(xBot,bodyTop,bot,bd*.94,bd,`url(#${gradId})`,o);
      const tipX=xTop;
      path(`M${(xTop-half*.94).toFixed(2)} ${bodyTop.toFixed(2)}Q${(xTop-half*.84).toFixed(2)} ${(top+noseM*s*.42).toFixed(2)} ${tipX.toFixed(2)} ${top.toFixed(2)}Q${(xTop+half*.84).toFixed(2)} ${(top+noseM*s*.42).toFixed(2)} ${(xTop+half*.94).toFixed(2)} ${bodyTop.toFixed(2)}Z`,`url(#${gradId})`,`opacity="${o}" stroke="${RKS.shade(ink,.22)}" stroke-width="${Math.max(.2,s*.02).toFixed(2)}"`);
      if(skin.boosterBand){const bandY=Y(tubeH*.21);rect(xBot-half*.94,bandY,half*1.88,Math.max(1,s*.24),skin.boosterBand,`opacity="${o}"`);}
      if(r.id==='sls'){
        for(const m of [12,22,32,42]) if(m<tubeH)line(xBot-half*.91,Y(m),xBot+half*.91,Y(m),'#59616a',Math.max(.28,s*.028),`opacity="${o*.72}"`);
        const checkM=Math.min(tubeH-1,39), cy=Y(checkM), ch=Math.max(1,s*.72), cells=10;
        for(let k=0;k<cells;k++)rect(xBot-half*.94+k*(half*1.88/cells),cy,half*1.88/cells,ch,k%2?'#f1f3f5':'#171a1e',`opacity="${o*.9}"`);
        rect(xBot-half*.94,Y(Math.min(tubeH-1,36)),half*1.88,Math.max(.8,s*.22),'#b33b35',`opacity="${o}"`);
      }
      // 尾裙與噴嘴置於基線下方少許,不額外延長資料標示的火箭高度。
      for(let q=-1;q<=1;q++){
        const nx=xBot+q*half*.48, w=half*.27, y=Y(stageBase), yBot=Y(0);
        path(`M${(nx-w*.55).toFixed(2)} ${y.toFixed(2)}L${(nx-w).toFixed(2)} ${(yBot+s*.2).toFixed(2)}Q${nx.toFixed(2)} ${(yBot+s*.34).toFixed(2)} ${(nx+w).toFixed(2)} ${(yBot+s*.2).toFixed(2)}L${(nx+w*.55).toFixed(2)} ${y.toFixed(2)}Z`,ink,`opacity="${o}"`);
      }
      if(hi===nb) rect(Math.min(xBot,xTop)-half*1.08,top,Math.abs(xTop-xBot)+half*2.16,fullH*s,'none',`stroke="#ffd54f" stroke-width="1.2" rx="1"`);
    }
  }

  // 主體級段:外徑依資料按比例;各級由錐形級間段連接,不是單一方柱。
  let bottomM=stageBase; const centers=[];
  for(let i=0;i<nb;i++){
    const st=stages[i], sh=stageHeights[i], topM=bottomM+sh, width=st.d||mainD, nextD=i<nb-1?(stages[i+1].d||width):width;
    const topY=Y(topM), botY=Y(bottomM), col=skin.stageColors?.[i]|| (i===0?bodyColor:RKS.shade(bodyColor,i*.035-.04)), id=uid+'s'+i;
    addCylinder(id,col);
    const adapter=Math.min(sh*.16,Math.max(0,(width-nextD)*.45));
    const topD=skin.taper?nextD:width, shellTopD=skin.taper?topD:width;
    if(skin.clusteredStage===i){
      const coreD=skin.saturnIB?2.67:4.15, tankD=skin.saturnIB?1.78:1.6, offset=(coreD+tankD)/2;
      for(const side of [-1,1])shell(X(side*offset),topY+adapter*s,botY,tankD*.96,tankD,`url(#${id})`,opacity(i));
      shell(cx,topY+adapter*s,botY,coreD,coreD,`url(#${id})`,opacity(i));
      // The annular tank cluster narrows into a shoulder at the next stage.
      if(adapter>.04)shell(cx,topY,topY+adapter*s,nextD,width,RKS.shade(ink,.65),opacity(i));
    }else{
      shell(cx,topY+adapter*s,botY,shellTopD,width,`url(#${id})`,opacity(i));
      if(!skin.taper && adapter>.04 && i>0) shell(cx,topY,topY+adapter*s,nextD,width,RKS.shade(ink,.65),opacity(i));
    }
    // 外殼縱向高光與細小接縫。
    line(X(-width*.27),topY+adapter*s,X(-width*.27),botY,RKS.shade(col,.36),Math.max(.28,s*.045),`opacity="${opacity(i)*.75}"`);
    line(X(width*.39),topY+adapter*s,X(width*.39),botY,RKS.shade(ink,.35),Math.max(.22,s*.025),`opacity="${opacity(i)*.65}"`);
    const band= Math.max(1.1*s,Math.min(sh*.035*s,3.1));
    if(i>0) rect(cx-width*s*.51,topY,width*s*1.02,band,accent,`opacity="${opacity(i)}"`);
    // 級間黑帶/結構環。
    rect(cx-width*s*.51,botY-band*.55,width*s*1.02,band*.52,RKS.shade(ink,.03),`opacity="${opacity(i)}"`);
    // 不再把每級都畫成等距格線;只保留真實接縫與少量可核對的塗裝標記。
    if(hi===i) rect(cx-width*s*.53,topY-1,width*s*1.06,(topM-bottomM)*s+2,'none',`stroke="#ffd54f" stroke-width="1.7" rx="1.5"`);
    centers.push({topM,bottomM,width,st}); bottomM=topM;
  }

  if(skin.saturnV||skin.saturnIB){
    const first=centers[0], w=first.width*s;
    if(skin.saturnV){
      const sc=first.bottomM, st=first.topM;
      rect(cx-w*.5,Y(Math.min(sc+2,st)),w,Math.max(.8,s*1.25),'#181b1e');
      for(const h of [sc+5.4,sc+9.5,st-2.8]) if(h<st) for(const side of [-1,1]) rect(cx+side*w*.34,Y(h+.7),w*.055,s*1.35,'#171a1d');
      if(centers[1]){
        const seam=centers[0].topM, sw=centers[1].width*s;
        for(let k=0;k<8;k++)rect(cx-sw*.5+k*sw/8,Y(seam),sw/8,Math.max(1,s*.55),k%2?'#eceff2':'#171a1d');
        const secondTop=centers[1].bottomM+(centers[1].topM-centers[1].bottomM)*.82;
        rect(cx-sw*.5,Y(secondTop),sw,Math.max(1,s*.8),'#171a1d');
      }
      if(centers[2])rect(cx-centers[2].width*s*.5,Y(centers[2].bottomM+1.4),centers[2].width*s,Math.max(1,s*.8),'#171a1d');
      line(cx+w*.38,Y(sc+3),cx+w*.38,Y(st-1),'#b9c0c5',Math.max(.35,s*.045),`opacity="${opacity(0)}"`);
    }
    if(skin.saturnIB){
      for(let k=-3;k<=3;k++)line(cx+w*k/8,Y(first.topM),cx+w*k/8,Y(first.bottomM),'#65707a',Math.max(.3,s*.035),`opacity="${opacity(0)*.75}"`);
      for(const side of [-1,1])path(`M${(cx+side*w*.34).toFixed(2)} ${Y(first.bottomM+5).toFixed(2)}L${(cx+side*w*.64).toFixed(2)} ${Y(first.bottomM+1).toFixed(2)}L${(cx+side*w*.52).toFixed(2)} ${Y(first.bottomM).toFixed(2)}L${(cx+side*w*.32).toFixed(2)} ${Y(first.bottomM).toFixed(2)}Z`,'#1b1e22',`opacity="${opacity(0)}"`);
    }
  }
  if(skin.intertank&&centers[0]){
    const first=centers[0],w=first.width*s;
    for(const m of [15,48]) if(m>first.bottomM&&m<first.topM) rect(cx-w*.5,Y(m+.45),w,Math.max(1,s*.8),'#9f5126',`opacity="${opacity(0)}"`);
  }

  // 已知的外觀特徵條帶/黑白棋盤或彩色帶;條帶按機身高度定位,不改變整體比例。
  for(const ratio of (skin.bands||[])){
    const m=bodyH*ratio, seg=centers.find((x)=>m>=x.bottomM&&m<=x.topM); if(!seg) continue;
    const w=seg.width*s, yy=Y(m), h=Math.max(1.2,s*.42), color=(Math.round(ratio*100)%2)?ink:accent;
    rect(cx-w*.505,yy-h/2,w*1.01,h,color,`opacity="${opacity(centers.indexOf(seg))*.94}"`);
    if(w>9) for(let j=0;j<8;j++) rect(cx-w*.5+j*w/8,yy-h/2,w/8,h,(j%2)?bodyColor:ink,`opacity="${opacity(centers.indexOf(seg))*.82}"`);
  }

  // 鼻錐/整流罩/載人返回艙的專屬側面輪廓。
  const top=Y(bodyH), nosePx=noseH*s, tip=Y(totalH), topStage=stages[nb-1]||{d:mainD}, topW=(topStage.d||mainD)*s, nx=cx-topW/2, right=cx+topW/2;
  const fairing=RK_SKIN[r.id]?.nose||r.nose||'fairing', fairingColor=skin.fairingColor||((fairing==='apollo'||fairing==='les'||fairing==='las')?'#d9dde0':fairing==='starship'?'#aeb5bc':bodyColor);
  const fairingD=(skin.fairingD||r.fairing_d||topStage.d||mainD)*s, fairingX1=cx-fairingD/2, fairingX2=cx+fairingD/2;
  addCylinder(uid+'n',fairingColor);
  if(fairing==='capsule'||fairing==='apollo'||fairing==='les'||fairing==='las'||fairing==='vostok'||fairing==='soyuz'||fairing==='shenzhou'){
    const hasTower=['les','las','soyuz','shenzhou'].includes(fairing), shoulder=top+nosePx*.2, capsuleTip=hasTower?top+nosePx*.48:tip;
    path(`M${nx.toFixed(2)} ${top.toFixed(2)}Q${(nx-topW*.03).toFixed(2)} ${shoulder.toFixed(2)} ${(cx-topW*.31).toFixed(2)} ${(top+nosePx*.67).toFixed(2)}Q${cx.toFixed(2)} ${(capsuleTip+nosePx*.08).toFixed(2)} ${(cx+topW*.31).toFixed(2)} ${(top+nosePx*.67).toFixed(2)}Q${right.toFixed(2)} ${shoulder.toFixed(2)} ${right.toFixed(2)} ${top.toFixed(2)}Z`,`url(#${uid}n)`,`stroke="${RKS.shade(ink,.2)}" stroke-width="${Math.max(.25,s*.025).toFixed(2)}"`);
    if(s*topW>5){rect(cx-topW*.30,top+nosePx*.53,topW*.60,Math.max(1,s*.35),ink); if(fairing==='apollo'||fairing==='les') rect(cx-topW*.18,top+nosePx*.3,topW*.36,Math.max(1,s*.2),'#22272d');}
    if(fairing==='vostok'){
      // Vostok's spherical crew cabin is covered by a rounded nose shroud; no exposed escape-tower mast.
    } else if(fairing==='soyuz'||fairing==='shenzhou'||fairing==='les'||fairing==='las'){
      const isApollo=fairing==='les', isOrion=fairing==='las';
      const crownY=tip+s*.8, baseY=top+nosePx*(isOrion?.5:isApollo?.52:.48);
      const baseW=topW*(isOrion?.48:isApollo?.40:.46), headW=topW*(isOrion?.38:.34);
      const rail=Math.max(.65,s*(isOrion?.115:.105)), towerFill=fairing==='shenzhou'?'#d6d9dc':'#c4c9ce';
      // 加寬的四柱桁架與交叉撐，讓逃逸塔在縮圖仍像塔架，不會縮成一根天線。
      path(`M${(cx-baseW/2).toFixed(2)} ${baseY.toFixed(2)}L${(cx-headW/2).toFixed(2)} ${(crownY+s*1.1).toFixed(2)}L${(cx+headW/2).toFixed(2)} ${(crownY+s*1.1).toFixed(2)}L${(cx+baseW/2).toFixed(2)} ${baseY.toFixed(2)}Z`,towerFill,`stroke="${ink}" stroke-width="${rail.toFixed(2)}"`);
      for(const f of [.28,.56,.82]){
        const yy=baseY-(baseY-crownY)*f, half=baseW*(1-f)*.5+headW*f*.5;
        line(cx-half,yy,cx+half,yy,ink,rail);
      }
      const innerY=baseY-(baseY-crownY)*.28, innerHalf=baseW*.36;
      line(cx-baseW*.43,baseY,cx+innerHalf,innerY,ink,rail*.78);line(cx+baseW*.43,baseY,cx-innerHalf,innerY,ink,rail*.78);
      const headColor=fairing==='shenzhou'?accent:ink, headTop=tip, motorW=headW*.78;
      path(`M${(cx-motorW/2).toFixed(2)} ${(crownY+s*.8).toFixed(2)}L${(cx-motorW*.42).toFixed(2)} ${headTop.toFixed(2)}L${(cx+motorW*.42).toFixed(2)} ${headTop.toFixed(2)}L${(cx+motorW/2).toFixed(2)} ${(crownY+s*.8).toFixed(2)}Z`,headColor,`stroke="${ink}" stroke-width="${Math.max(.5,rail*.7).toFixed(2)}"`);
      if(skin.escapeGridFins)for(const side of [-1,1]){
        const y=top+nosePx*.36, fw=Math.max(s*.16,topW*.095), fh=Math.max(s*.42,1);
        path(`M${(cx+side*baseW*.43).toFixed(2)} ${y.toFixed(2)}L${(cx+side*(baseW*.43+fw)).toFixed(2)} ${(y+fh*.3).toFixed(2)}L${(cx+side*(baseW*.43+fw)).toFixed(2)} ${(y+fh).toFixed(2)}L${(cx+side*baseW*.43).toFixed(2)} ${(y+fh).toFixed(2)}Z`,'#d5d9dc',`stroke="${ink}" stroke-width="${Math.max(.25,s*.02)}"`);
      }
    } else if(fairing==='apollo'){
      const th=nosePx*.7, crownY=top-th, baseY=top+nosePx*.2, baseW=topW*.28, headW=topW*.32, rail=Math.max(.55,s*.085);
      path(`M${(cx-baseW/2).toFixed(2)} ${baseY.toFixed(2)}L${(cx-headW/2).toFixed(2)} ${(crownY+s*.8).toFixed(2)}L${cx.toFixed(2)} ${crownY.toFixed(2)}L${(cx+headW/2).toFixed(2)} ${(crownY+s*.8).toFixed(2)}L${(cx+baseW/2).toFixed(2)} ${baseY.toFixed(2)}Z`,RKS.shade(bodyColor,-.08),`stroke="${ink}" stroke-width="${rail.toFixed(2)}"`);
      for(const f of [.32,.58])line(cx-baseW*(1-f)*.5,baseY-(baseY-crownY)*f,cx+baseW*(1-f)*.5,baseY-(baseY-crownY)*f,ink,rail);
      path(`M${(cx-headW*.62).toFixed(2)} ${(crownY+s*.8).toFixed(2)}L${cx.toFixed(2)} ${(crownY-s*1.2).toFixed(2)}L${(cx+headW*.62).toFixed(2)} ${(crownY+s*.8).toFixed(2)}Z`,ink);
    }
  } else if(fairing==='stack'){
    path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${(cx-topW*.25).toFixed(2)} ${(top+nosePx*.3).toFixed(2)}L${(cx-topW*.2).toFixed(2)} ${(top+nosePx*.3).toFixed(2)}L${(cx-topW*.16).toFixed(2)} ${(top+nosePx*.56).toFixed(2)}L${(cx+topW*.16).toFixed(2)} ${(top+nosePx*.56).toFixed(2)}L${(cx+topW*.2).toFixed(2)} ${(top+nosePx*.3).toFixed(2)}L${(cx+topW*.25).toFixed(2)} ${(top+nosePx*.3).toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`,`url(#${uid}n)`,`stroke="${ink}" stroke-width=".5"`);
  } else if(fairing==='shuttle'){
    // 太空梭採正面發射構型:中央橘色外燃料箱、兩枚白色 SRB、前方白色軌道器。
    const etW=mainD*s, orbH=Math.min(37.1,totalH*.72), orbW=4.2*s, wingW=23.8*s;
    const tankTop=Y(bodyH), tankTip=Y(totalH), tankHalf=etW*.5;
    path(`M${(cx-tankHalf).toFixed(2)} ${tankTop.toFixed(2)}Q${(cx-tankHalf*.94).toFixed(2)} ${(tankTop-nosePx*.45).toFixed(2)} ${cx.toFixed(2)} ${tankTip.toFixed(2)}Q${(cx+tankHalf*.94).toFixed(2)} ${(tankTop-nosePx*.45).toFixed(2)} ${(cx+tankHalf).toFixed(2)} ${tankTop.toFixed(2)}Z`,bodyColor,`stroke="${RKS.shade(ink,.3)}" stroke-width="${Math.max(.3,s*.025).toFixed(2)}"`);
    const srbD=3.7, srbH=45.5, srbX=mainD*.5+srbD*.5+.42;
    for(const sign of [-1,1]){
      const x=X(sign*srbX), half=srbD*s*.5, sbTop=Y(srbH), sbBodyTop=Y(srbH-3.1), sbBot=Y(0);
      shell(x,sbBodyTop,sbBot,srbD*.94,srbD,'#e9edf0');
      path(`M${(x-half*.94).toFixed(2)} ${sbBodyTop.toFixed(2)}Q${(x-half*.86).toFixed(2)} ${(sbTop+s*1.7).toFixed(2)} ${x.toFixed(2)} ${sbTop.toFixed(2)}Q${(x+half*.86).toFixed(2)} ${(sbTop+s*1.7).toFixed(2)} ${(x+half*.94).toFixed(2)} ${sbBodyTop.toFixed(2)}Z`,'#f0f2f4',`stroke="#41464b" stroke-width="${Math.max(.25,s*.02).toFixed(2)}"`);
      for(const m of [8.2,9.1,10.0]) rect(x-half*.94,Y(m),half*1.88,Math.max(.8,s*.24),m===9.1?'#171a1e':'#b33b35');
      for(const m of [13,23,33]) line(x-half*.9,Y(m),x+half*.9,Y(m),'#aeb5bb',Math.max(.25,s*.025));
      const y=Y(0)+s*.16;path(`M${(x-half*.72).toFixed(2)} ${y.toFixed(2)}L${(x-half*.9).toFixed(2)} ${(y+s*1.1).toFixed(2)}Q${x.toFixed(2)} ${(y+s*1.45).toFixed(2)} ${(x+half*.9).toFixed(2)} ${(y+s*1.1).toFixed(2)}L${(x+half*.72).toFixed(2)} ${y.toFixed(2)}Z`,'#22272c');
    }
    // 依參考圖採正面發射構型:軌道器與外燃料箱共中線,先畫分開的左右三角翼。
    const orbCx=cx, bodyHalf=3.4*s, wingTip=wingW*.5;
    const orbiterShapeStart=shapes.length;
    // 連續、寬厚的後掠三角翼：翼尖拉高，翼根延伸到機身後段，避免看成兩片小折翼。
    path(`M${(orbCx-bodyHalf*.66).toFixed(2)} ${Y(16.0).toFixed(2)}Q${(cx-wingW*.24).toFixed(2)} ${Y(15.1).toFixed(2)} ${(cx-wingTip).toFixed(2)} ${Y(10.6).toFixed(2)}Q${(cx-wingW*.39).toFixed(2)} ${Y(7.2).toFixed(2)} ${(cx-wingW*.30).toFixed(2)} ${Y(3.3).toFixed(2)}Q${(orbCx-bodyHalf*.70).toFixed(2)} ${Y(4.5).toFixed(2)} ${(orbCx-bodyHalf*.66).toFixed(2)} ${Y(16.0).toFixed(2)}Z`,'#eef0f2',`stroke="#41474c" stroke-width="${Math.max(.3,s*.025).toFixed(2)}"`);
    path(`M${(orbCx+bodyHalf*.66).toFixed(2)} ${Y(16.0).toFixed(2)}Q${(cx+wingW*.24).toFixed(2)} ${Y(15.1).toFixed(2)} ${(cx+wingTip).toFixed(2)} ${Y(10.6).toFixed(2)}Q${(cx+wingW*.39).toFixed(2)} ${Y(7.2).toFixed(2)} ${(cx+wingW*.30).toFixed(2)} ${Y(3.3).toFixed(2)}Q${(orbCx+bodyHalf*.70).toFixed(2)} ${Y(4.5).toFixed(2)} ${(orbCx+bodyHalf*.66).toFixed(2)} ${Y(16.0).toFixed(2)}Z`,'#eef0f2',`stroke="#41474c" stroke-width="${Math.max(.3,s*.025).toFixed(2)}"`);
    // 太空梭雙三角翼的碳碳前緣;翼面保留白色隔熱瓦區域。
    for(const side of [-1,1])path(`M${(orbCx+side*bodyHalf*.66).toFixed(2)} ${Y(16).toFixed(2)}Q${(cx+side*wingW*.24).toFixed(2)} ${Y(15.1).toFixed(2)} ${(cx+side*wingTip).toFixed(2)} ${Y(10.6).toFixed(2)}L${(cx+side*wingW*.39).toFixed(2)} ${Y(7.2).toFixed(2)}Q${(cx+side*wingW*.36).toFixed(2)} ${Y(9.1).toFixed(2)} ${(cx+side*wingW*.25).toFixed(2)} ${Y(12.6).toFixed(2)}Z`,'#202327');
    // 細長的白色機身與尖鼻保持完整可辨;機身長約 37 m,翼展約 24 m。
    path(`M${orbCx.toFixed(2)} ${Y(37.1).toFixed(2)}Q${(orbCx-bodyHalf*.18).toFixed(2)} ${Y(36.5).toFixed(2)} ${(orbCx-bodyHalf*.58).toFixed(2)} ${Y(34.8).toFixed(2)}Q${(orbCx-bodyHalf*.75).toFixed(2)} ${Y(33.0).toFixed(2)} ${(orbCx-bodyHalf*.73).toFixed(2)} ${Y(30.5).toFixed(2)}L${(orbCx-bodyHalf*.78).toFixed(2)} ${Y(17.0).toFixed(2)}Q${(orbCx-bodyHalf*.82).toFixed(2)} ${Y(12.0).toFixed(2)} ${orbCx.toFixed(2)} ${Y(7.6).toFixed(2)}Q${(orbCx+bodyHalf*.82).toFixed(2)} ${Y(12.0).toFixed(2)} ${(orbCx+bodyHalf*.78).toFixed(2)} ${Y(17.0).toFixed(2)}L${(orbCx+bodyHalf*.73).toFixed(2)} ${Y(30.5).toFixed(2)}Q${(orbCx+bodyHalf*.75).toFixed(2)} ${Y(33.0).toFixed(2)} ${(orbCx+bodyHalf*.58).toFixed(2)} ${Y(34.8).toFixed(2)}Q${(orbCx+bodyHalf*.18).toFixed(2)} ${Y(36.5).toFixed(2)} ${orbCx.toFixed(2)} ${Y(37.1).toFixed(2)}Z`,'#f5f6f7',`stroke="#43484d" stroke-width="${Math.max(.3,s*.025).toFixed(2)}"`);
    // 駕駛艙、黑色腹面與三具主引擎均留在軌道器輪廓內。
    path(`M${(orbCx-bodyHalf*.48).toFixed(2)} ${Y(33.5).toFixed(2)}L${(orbCx-bodyHalf*.28).toFixed(2)} ${Y(34.5).toFixed(2)}L${(orbCx+bodyHalf*.28).toFixed(2)} ${Y(34.5).toFixed(2)}L${(orbCx+bodyHalf*.48).toFixed(2)} ${Y(33.5).toFixed(2)}L${orbCx.toFixed(2)} ${Y(32.9).toFixed(2)}Z`,'#202a36');
    for(const side of [-1,1]){
      const x=orbCx+side*bodyHalf*.63;
      path(`M${(x-side*orbW*.08).toFixed(2)} ${Y(9.2).toFixed(2)}Q${(x-side*orbW*.17).toFixed(2)} ${Y(8.5).toFixed(2)} ${(x-side*orbW*.2).toFixed(2)} ${Y(6.2).toFixed(2)}L${(x+side*orbW*.1).toFixed(2)} ${Y(6.2).toFixed(2)}L${(x+side*orbW*.13).toFixed(2)} ${Y(8.6).toFixed(2)}Z`,'#d5d9dc',`stroke="#4a5055" stroke-width="${Math.max(.3,s*.025)}"`);
      line(x+side*orbW*.02,Y(6.4),x+side*orbW*.02,Y(5.5),'#171b1f',Math.max(.5,s*.08));
    }
    path(`M${(orbCx-bodyHalf*.35).toFixed(2)} ${Y(7.5).toFixed(2)}L${(orbCx-bodyHalf*.58).toFixed(2)} ${Y(4.5).toFixed(2)}L${(orbCx-bodyHalf*.42).toFixed(2)} ${Y(2.5).toFixed(2)}L${(orbCx+bodyHalf*.42).toFixed(2)} ${Y(2.5).toFixed(2)}L${(orbCx+bodyHalf*.58).toFixed(2)} ${Y(4.5).toFixed(2)}L${(orbCx+bodyHalf*.35).toFixed(2)} ${Y(7.5).toFixed(2)}Z`,'#252a30');
    for(let j=-1;j<=1;j++){const x=orbCx+j*orbW*.18,y=Y(1.8);path(`M${(x-orbW*.06).toFixed(2)} ${y.toFixed(2)}L${(x-orbW*.09).toFixed(2)} ${(y+s*1.2).toFixed(2)}Q${x.toFixed(2)} ${(y+s*1.6).toFixed(2)} ${(x+orbW*.09).toFixed(2)} ${(y+s*1.2).toFixed(2)}L${(x+orbW*.06).toFixed(2)} ${y.toFixed(2)}Z`,'#171b20');}
    if(hi>=0&&hi!==nb+(booster?1:0)) for(let q=orbiterShapeStart;q<shapes.length;q++) shapes[q]=shapes[q].replace(/\/>$/,' opacity=".24"/>');
  } else {
    const neckY=top+nosePx*.16, shoulderY=top+nosePx*.3, domeY=tip+nosePx*.05;
    let d=`M${nx.toFixed(2)} ${top.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}L${fairingX2.toFixed(2)} ${neckY.toFixed(2)}L${fairingX2.toFixed(2)} ${shoulderY.toFixed(2)}C${fairingX2.toFixed(2)} ${(shoulderY-nosePx*.4).toFixed(2)} ${(cx+fairingD*.2).toFixed(2)} ${domeY.toFixed(2)} ${cx.toFixed(2)} ${tip.toFixed(2)}C${(cx-fairingD*.2).toFixed(2)} ${domeY.toFixed(2)} ${fairingX1.toFixed(2)} ${(shoulderY-nosePx*.4).toFixed(2)} ${fairingX1.toFixed(2)} ${shoulderY.toFixed(2)}L${fairingX1.toFixed(2)} ${neckY.toFixed(2)}Z`;
    path(d,`url(#${uid}n)`,`stroke="${RKS.shade(ink,.16)}" stroke-width="${Math.max(.24,s*.025).toFixed(2)}"`);
    if(fairing==='starship'){
      // 不鏽鋼艙體保留連續高光；隔熱瓦畫在艙體背風側的局部面板，不加突兀橫黑帶。
      path(`M${(cx+mainD*s*.14).toFixed(2)} ${Y(108).toFixed(2)}L${(cx+mainD*s*.5).toFixed(2)} ${Y(105).toFixed(2)}L${(cx+mainD*s*.5).toFixed(2)} ${Y(72).toFixed(2)}L${(cx+mainD*s*.18).toFixed(2)} ${Y(72).toFixed(2)}Z`,'#343a40',`opacity=".72"`);
      for(let k=0;k<8;k++)line(cx+mainD*s*.18,Y(74+k*4),cx+mainD*s*.49,Y(74+k*4),'#717980',Math.max(.25,s*.025),`opacity=".42"`);
    }
  }

  // 噴嘴簇:從級段引擎資料讀取數量,並把單一三角形改成鐘形噴管組。
  const engineText=String(stages[0]?.engines||''), matches=[...engineText.matchAll(/[×x]\s*(\d+)/gi)], engineN=matches.length?Math.max(...matches.map((m)=>+m[1])):1;
  const nozzleN=skin.scheme==='shuttle'?0:Math.max(1,Math.min(engineN,9)), d0=stages[0]?.d||mainD, nozzleW=Math.min(d0*.18,Math.max(.34,d0/nozzleN*.68));
  for(let i=0;i<nozzleN;i++){
    const ox=(i-(nozzleN-1)/2)*Math.min(nozzleW*1.12,d0*.16), yTop=Y(stageBase), yBot=Y(0), bell=Math.min(nozzleW*s*.52,(yBot-yTop)*.88), x=X(ox);
    path(`M${(x-nozzleW*s*.31).toFixed(2)} ${yTop.toFixed(2)}L${(x-nozzleW*s*.43).toFixed(2)} ${(yBot-bell*.18).toFixed(2)}Q${(x-nozzleW*s*.48).toFixed(2)} ${yBot.toFixed(2)} ${x.toFixed(2)} ${yBot.toFixed(2)}Q${(x+nozzleW*s*.48).toFixed(2)} ${yBot.toFixed(2)} ${(x+nozzleW*s*.43).toFixed(2)} ${(yBot-bell*.18).toFixed(2)}L${(x+nozzleW*s*.31).toFixed(2)} ${yTop.toFixed(2)}Z`,RKS.shade(ink,-.02),`opacity="${opacity(0)}" stroke="#080a0d" stroke-width=".35"`);
    line(x-nozzleW*s*.28,yBot-bell*.3,x+nozzleW*s*.28,yBot-bell*.3,'#565c62',Math.max(.25,s*.025));
  }
  if(s*d0>9){const skirtW=d0*s*.96, yy=Y(stageBase);rect(cx-skirtW/2,yy,skirtW,Math.max(.8,s*.24),skin.darkSkirt?'#171b20':RKS.shade(ink,.1),`opacity="${opacity(0)}"`);}
  if(skin.blackInterstage){
    const joint=centers[0]?.topM||bodyH, low=Math.max(stageBase,joint-4.8), w=mainD*s;
    rect(cx-w*.5,Y(joint),w,Y(low)-Y(joint),'#171a1e',`stroke="#30353a" stroke-width="${Math.max(.3,s*.025)}"`);
    if(skin.gridFins){const yy=Y(joint-.8), gw=w*.17, gh=Math.max(s*.85,1.2);for(const side of [-1,1]){
      const x=side<0?cx-w*.59:cx+w*.42;rect(x,yy,gw,gh,'#333940',`stroke="#7d858c" stroke-width="${Math.max(.25,s*.025)}"`);
      for(let g=1;g<4;g++)line(x+gw*g/4,yy,x+gw*g/4,yy+gh,'#9ba3a9',Math.max(.2,s*.018));
      for(let g=1;g<4;g++)line(x,yy+gh*g/4,x+gw,yy+gh*g/4,'#9ba3a9',Math.max(.2,s*.018));
    }}
    if(r.id==='falcon-heavy') for(const m of [9.5,37.2]) for(const side of [-1,1]){
      const x=cx+side*(mainD*.5+((booster?.d||mainD*.3)*.5))*s;
      line(cx+side*mainD*s*.5,Y(m),x,Y(m+1.1),'#666e75',Math.max(.55,s*.07));
    }
  }
  if(skin.skirtColor){
    const w=mainD*s, y=Y(Math.min(9,bodyH));
    rect(cx-w*.54,y,w*1.08,Math.max(1,s*9),skin.skirtColor,`opacity=".88"`);
    for(const side of [-1,1])line(cx+side*w*.48,Y(12),cx+side*w*.48,Y(20),'#2b4d76',Math.max(.35,s*.035));
  }
  if(skin.landingGear||skin.scheme==='electron'){
    const w=mainD*s, y1=Y(Math.min(8.5,bodyH*.18)), y2=Y(Math.max(stageBase,.55));
    // 收折的四支著陸腿緊貼箭體；正投影只顯示兩側外緣與中央一片。
    for(const side of [-1,1]){
      const x=side<0?cx-w*.47:cx+w*.35, footX=side<0?cx-w*.55:cx+w*.43;
      path(`M${x.toFixed(2)} ${y1.toFixed(2)}L${footX.toFixed(2)} ${y2.toFixed(2)}L${(footX+side*w*.035).toFixed(2)} ${y2.toFixed(2)}L${(x+w*.025).toFixed(2)} ${y1.toFixed(2)}Z`,'#181c21',`stroke="#626a70" stroke-width="${Math.max(.25,s*.022)}"`);
    }
    rect(cx-w*.035,Y(8.2),w*.07,Y(.55)-Y(8.2),'#252a2f');
  }
  if(skin.scheme==='starship'){
    const w=mainD*s;
    // Aft flaps at the ship/base junction (~72–82 m); forward flaps sit near the nose (~109–117 m).
    for(const side of [-1,1]){
      path(`M${(cx+side*w*.43).toFixed(2)} ${Y(82).toFixed(2)}L${(cx+side*w*.78).toFixed(2)} ${Y(77).toFixed(2)}L${(cx+side*w*.91).toFixed(2)} ${Y(70).toFixed(2)}L${(cx+side*w*.56).toFixed(2)} ${Y(70).toFixed(2)}Z`,'#666e75',`stroke="#252a30" stroke-width="${Math.max(.35,s*.025)}"`);
      path(`M${(cx+side*w*.32).toFixed(2)} ${Y(117).toFixed(2)}L${(cx+side*w*.66).toFixed(2)} ${Y(116).toFixed(2)}L${(cx+side*w*.62).toFixed(2)} ${Y(109).toFixed(2)}L${(cx+side*w*.36).toFixed(2)} ${Y(109).toFixed(2)}Z`,'#aeb5bc',`stroke="#363c41" stroke-width="${Math.max(.3,s*.022)}"`);
    }
    const ringTop=Y(71),ringBot=Y(69),rw=w*1.02;rect(cx-rw/2,ringTop,rw,ringBot-ringTop,'#778087',`opacity=".9"`);
    for(let q=0;q<7;q++)line(cx-rw*.48+rw*q/7,ringTop,cx-rw*.48+rw*q/7,ringBot,'#d0d5d8',Math.max(.3,s*.025));
    // Four Super Heavy grid fins are reduced to the two visible side projections.
    for(const side of [-1,1]){const gx=cx+side*w*.49,gy=Y(68);rect(gx-(side<0?w*.12:0),gy,w*.12,s*2.5,'#24292e',`stroke="#9ba2a7" stroke-width="${Math.max(.25,s*.02)}"`);}
  }
  if(skin.scheme==='blackarrow'||skin.scheme==='lambda'||skin.scheme==='mv'||skin.scheme==='shavit'||skin.scheme==='taiwan'){
    const fw=mainD*s*.7, finRows=skin.tailFinCount||1, ys=finRows===2?[Y(Math.min(totalH*.25,bodyH*.72)),Y(Math.min(totalH*.13,bodyH*.38))]:[Y(Math.min(totalH*.13,bodyH*.3))];
    for(const fy of ys){
      path(`M${(cx-fw*.5).toFixed(2)} ${fy.toFixed(2)}L${(cx-fw*1.28).toFixed(2)} ${(fy+s*1.8).toFixed(2)}L${(cx-fw*.52).toFixed(2)} ${(fy+s*1.35).toFixed(2)}Z`,accent,`opacity="${opacity(0)}"`);
      path(`M${(cx+fw*.5).toFixed(2)} ${fy.toFixed(2)}L${(cx+fw*1.28).toFixed(2)} ${(fy+s*1.8).toFixed(2)}L${(cx+fw*.52).toFixed(2)} ${(fy+s*1.35).toFixed(2)}Z`,accent,`opacity="${opacity(0)}"`);
    }
  }

  if(hi===nb && booster){const yy=Y(bodyH-booster.h);line(cx,yy,cx,Y(bodyH-booster.h+2),'#ffd54f',2);}
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}" width="${W.toFixed(2)}" height="${H.toFixed(2)}" role="img" aria-label="${String(r.name||'Rocket').replace(/[&<>\"]/g,'')}, side elevation">`+
    `<defs>${defs.join('')}</defs><g shape-rendering="geometricPrecision">${shapes.join('')}</g></svg>`;
  return {svg,w:W,h:H};
}
