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
  'space-shuttle': { stageColors: ['#d9772d'], boosterColor: '#e9edf0' },
  sls: { stageColors: ['#d9772d', '#edf0f2'], boosterColor: '#e9edf0' },
  'falcon-heavy': { stageColors: ['#eef0f2', '#eef0f2'], boosterColor: '#eef0f2' },
  'falcon-9': { stageColors: ['#eef0f2', '#eef0f2'] },
  'delta-iv-heavy': { stageColors: ['#e7782f', '#edf0f2'], boosterColor: '#e7782f' },
  'ariane-5': { stageColors: ['#edf0f2', '#edf0f2'], boosterColor: '#edf0f2' },
  'ariane-6': { stageColors: ['#edf0f2', '#edf0f2'], boosterColor: '#edf0f2' },
  'cz-5': { stageColors: ['#edf0f2', '#edf0f2'], boosterColor: '#edf0f2' },
  'h3': { stageColors: ['#edf0f2', '#edf0f2'], boosterColor: '#edf0f2' },
  starship: { stageColors: ['#aeb5bc', '#9da5ac'], stageHeights: [72, 37] },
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
  cz5: ['#edf0f2', '#bd3433', '#22272c'], zhuque: ['#9ea6ad', '#1e2329', '#b8c0c6'], lambda: ['#e8ebef', '#20242a', '#c43932'],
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
  const stageTotal = stageValues.reduce((a, h) => a + h, 0) || totalH - noseH, bodyH = totalH - noseH;
  const stageHeights = stageValues.map((h) => h * bodyH / stageTotal);
  const boosterSpan = booster ? mainD + (booster.d || mainD * .3) * 2 : mainD;
  const span = Math.max(r.d || 0, mainD, boosterSpan, r.id === 'space-shuttle' ? 23.8 : 0, r.id === 'starship' ? 17 : 0);
  const pad = Math.max(0.5, 0.35 / s), W = Math.max(span * s + pad * 2, 12), H = totalH * s + pad * 2, cx = W / 2, base = H - pad;
  const X = (m) => cx + m * s, Y = (m) => base - m * s, opacity = (i) => (hi < 0 || hi === i ? 1 : 0.24);
  const uid = 'rk' + String(r.id).replace(/[^a-z0-9]/gi, '') + (opt.uid || ''), defs = [], shapes = [];
  const grad = (id, color) => defs.push(`<linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${RKS.shade(color,-.27)}"/><stop offset=".22" stop-color="${RKS.shade(color,-.08)}"/><stop offset=".52" stop-color="${RKS.shade(color,.16)}"/><stop offset=".78" stop-color="${RKS.shade(color,-.03)}"/><stop offset="1" stop-color="${RKS.shade(color,-.32)}"/></linearGradient>`);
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
      const x=X(xM), top=Y(fullH), bodyTop=Y(tubeH), bot=Y(0), half=bd*s/2, o=opacity(nb);
      shell(x,bodyTop,bot,bd*.94,bd,color,o);
      path(`M${(x-half*.94).toFixed(2)} ${bodyTop.toFixed(2)}Q${(x-half*.84).toFixed(2)} ${(top+noseM*s*.42).toFixed(2)} ${x.toFixed(2)} ${top.toFixed(2)}Q${(x+half*.84).toFixed(2)} ${(top+noseM*s*.42).toFixed(2)} ${(x+half*.94).toFixed(2)} ${bodyTop.toFixed(2)}Z`,RKS.shade(color,.05),`opacity="${o}" stroke="${RKS.shade(ink,.22)}" stroke-width="${Math.max(.2,s*.02).toFixed(2)}"`);
      if(skin.boosterBand){const bandY=Y(tubeH*.21);rect(x-half*.94,bandY,half*1.88,Math.max(1,s*.24),skin.boosterBand,`opacity="${o}"`);}
      // 尾裙與噴嘴置於基線下方少許,不額外延長資料標示的火箭高度。
      for(let q=-1;q<=1;q++){
        const nx=x+q*half*.48, w=half*.27, y=Y(0)+s*.08;
        path(`M${(nx-w).toFixed(2)} ${y.toFixed(2)}L${(nx-w*1.25).toFixed(2)} ${(y+s*.78).toFixed(2)}Q${nx.toFixed(2)} ${(y+s*1.03).toFixed(2)} ${(nx+w*1.25).toFixed(2)} ${(y+s*.78).toFixed(2)}L${(nx+w).toFixed(2)} ${y.toFixed(2)}Z`,ink,`opacity="${o}"`);
      }
      if(hi===nb) rect(x-half*1.08,top,half*2.16,fullH*s,'none',`stroke="#ffd54f" stroke-width="1.2" rx="1"`);
    }
  }

  // 主體級段:外徑依資料按比例;各級由錐形級間段連接,不是單一方柱。
  let bottomM=0; const centers=[];
  for(let i=0;i<nb;i++){
    const st=stages[i], sh=stageHeights[i], topM=bottomM+sh, width=st.d||mainD, nextD=i<nb-1?(stages[i+1].d||width):width;
    const topY=Y(topM), botY=Y(bottomM), col=skin.stageColors?.[i]|| (i===0?bodyColor:RKS.shade(bodyColor,i*.035-.04)), id=uid+'s'+i;
    addCylinder(id,col);
    const adapter=Math.min(sh*.16,Math.max(0,(width-nextD)*.45));
    shell(cx,topY+adapter*s,botY,width,width,col,opacity(i));
    if(adapter>.04 && i>0) shell(cx,topY,topY+adapter*s,nextD,width,RKS.shade(ink,.65),opacity(i));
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

  // 已知的外觀特徵條帶/黑白棋盤或彩色帶;條帶按機身高度定位,不改變整體比例。
  for(const ratio of (skin.bandsVerified ? skin.bands||[] : [])){
    const m=bodyH*ratio, seg=centers.find((x)=>m>=x.bottomM&&m<=x.topM); if(!seg) continue;
    const w=seg.width*s, yy=Y(m), h=Math.max(1.2,s*.42), color=(Math.round(ratio*100)%2)?ink:accent;
    rect(cx-w*.505,yy-h/2,w*1.01,h,color,`opacity="${opacity(centers.indexOf(seg))*.94}"`);
    if(w*s>9) for(let j=0;j<5;j++) rect(cx-w*.48+j*w*.19,yy-h*.45,w*.09,h*.9,(j%2)?bodyColor:ink,`opacity="${opacity(centers.indexOf(seg))*.72}"`);
  }

  // 鼻錐/整流罩/載人返回艙的專屬側面輪廓。
  const top=Y(bodyH), nosePx=noseH*s, tip=Y(totalH), topStage=stages[nb-1]||{d:mainD}, topW=(topStage.d||mainD)*s, nx=cx-topW/2, right=cx+topW/2;
  const fairing=RK_SKIN[r.id]?.nose||r.nose||'fairing';
  addCylinder(uid+'n',(fairing==='apollo'||fairing==='les'||fairing==='las')?'#d9dde0':fairing==='starship'?'#aeb5bc':bodyColor);
  if(fairing==='capsule'||fairing==='apollo'||fairing==='les'||fairing==='las'||fairing==='vostok'||fairing==='soyuz'||fairing==='shenzhou'){
    const shoulder=top+nosePx*.2, capTop=top+nosePx*.06;
    path(`M${nx.toFixed(2)} ${top.toFixed(2)}Q${(nx-topW*.03).toFixed(2)} ${shoulder.toFixed(2)} ${(cx-topW*.31).toFixed(2)} ${(top+nosePx*.67).toFixed(2)}Q${cx.toFixed(2)} ${(tip+nosePx*.08).toFixed(2)} ${(cx+topW*.31).toFixed(2)} ${(top+nosePx*.67).toFixed(2)}Q${right.toFixed(2)} ${shoulder.toFixed(2)} ${right.toFixed(2)} ${top.toFixed(2)}Z`,`url(#${uid}n)`,`stroke="${RKS.shade(ink,.2)}" stroke-width="${Math.max(.25,s*.025).toFixed(2)}"`);
    if(s*topW>5){rect(cx-topW*.30,top+nosePx*.53,topW*.60,Math.max(1,s*.35),ink); if(fairing==='apollo'||fairing==='les') rect(cx-topW*.18,top+nosePx*.3,topW*.36,Math.max(1,s*.2),'#22272d');}
    if(fairing==='vostok'){
      // Vostok's spherical crew cabin is covered by a rounded nose shroud; no exposed escape-tower mast.
    } else if(fairing==='soyuz'||fairing==='shenzhou'||fairing==='les'||fairing==='las'){
      const isApollo=fairing==='les', isOrion=fairing==='las';
      const towerH=nosePx*(isOrion?.62:isApollo?.66:fairing==='shenzhou'?.66:.56);
      const baseY=top+nosePx*(isOrion?.12:.24), crownY=top-towerH;
      const baseW=topW*(isOrion?.48:isApollo?.40:.46), headW=topW*(isOrion?.38:.42);
      const rail=Math.max(.65,s*(isOrion?.115:.105)), towerFill=fairing==='shenzhou'?'#d6d9dc':'#c4c9ce';
      // 加寬的四柱桁架與交叉撐，讓逃逸塔在縮圖仍像塔架，不會縮成一根天線。
      path(`M${(cx-baseW/2).toFixed(2)} ${baseY.toFixed(2)}L${(cx-headW/2).toFixed(2)} ${(crownY+s*1.1).toFixed(2)}L${(cx+headW/2).toFixed(2)} ${(crownY+s*1.1).toFixed(2)}L${(cx+baseW/2).toFixed(2)} ${baseY.toFixed(2)}Z`,towerFill,`stroke="${ink}" stroke-width="${rail.toFixed(2)}"`);
      for(const f of [.28,.56,.82]){
        const yy=baseY-(baseY-crownY)*f, half=baseW*(1-f)*.5+headW*f*.5;
        line(cx-half,yy,cx+half,yy,ink,rail);
      }
      const innerY=baseY-(baseY-crownY)*.28, innerHalf=baseW*.36;
      line(cx-baseW*.43,baseY,cx+innerHalf,innerY,ink,rail*.78);line(cx+baseW*.43,baseY,cx-innerHalf,innerY,ink,rail*.78);
      const headColor=fairing==='shenzhou'?accent:ink, headTop=crownY-s*(isApollo?1.15:.9), motorW=headW*.72;
      path(`M${(cx-motorW/2).toFixed(2)} ${(crownY+s*1.1).toFixed(2)}L${(cx-motorW*.42).toFixed(2)} ${headTop.toFixed(2)}L${(cx+motorW*.42).toFixed(2)} ${headTop.toFixed(2)}L${(cx+motorW/2).toFixed(2)} ${(crownY+s*1.1).toFixed(2)}Z`,headColor,`stroke="${ink}" stroke-width="${Math.max(.5,rail*.7).toFixed(2)}"`);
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
    // 連續、寬厚的後掠三角翼：翼尖拉高，翼根延伸到機身後段，避免看成兩片小折翼。
    path(`M${(orbCx-bodyHalf*.66).toFixed(2)} ${Y(16.0).toFixed(2)}Q${(cx-wingW*.24).toFixed(2)} ${Y(15.1).toFixed(2)} ${(cx-wingTip).toFixed(2)} ${Y(10.6).toFixed(2)}Q${(cx-wingW*.39).toFixed(2)} ${Y(7.2).toFixed(2)} ${(cx-wingW*.30).toFixed(2)} ${Y(3.3).toFixed(2)}Q${(orbCx-bodyHalf*.70).toFixed(2)} ${Y(4.5).toFixed(2)} ${(orbCx-bodyHalf*.66).toFixed(2)} ${Y(16.0).toFixed(2)}Z`,'#eef0f2',`stroke="#41474c" stroke-width="${Math.max(.3,s*.025).toFixed(2)}"`);
    path(`M${(orbCx+bodyHalf*.66).toFixed(2)} ${Y(16.0).toFixed(2)}Q${(cx+wingW*.24).toFixed(2)} ${Y(15.1).toFixed(2)} ${(cx+wingTip).toFixed(2)} ${Y(10.6).toFixed(2)}Q${(cx+wingW*.39).toFixed(2)} ${Y(7.2).toFixed(2)} ${(cx+wingW*.30).toFixed(2)} ${Y(3.3).toFixed(2)}Q${(orbCx+bodyHalf*.70).toFixed(2)} ${Y(4.5).toFixed(2)} ${(orbCx+bodyHalf*.66).toFixed(2)} ${Y(16.0).toFixed(2)}Z`,'#eef0f2',`stroke="#41474c" stroke-width="${Math.max(.3,s*.025).toFixed(2)}"`);
    // 細長的白色機身與尖鼻保持完整可辨;機身長約 37 m,翼展約 24 m。
    path(`M${orbCx.toFixed(2)} ${Y(37.1).toFixed(2)}Q${(orbCx-bodyHalf*.18).toFixed(2)} ${Y(36.5).toFixed(2)} ${(orbCx-bodyHalf*.58).toFixed(2)} ${Y(34.8).toFixed(2)}Q${(orbCx-bodyHalf*.75).toFixed(2)} ${Y(33.0).toFixed(2)} ${(orbCx-bodyHalf*.73).toFixed(2)} ${Y(30.5).toFixed(2)}L${(orbCx-bodyHalf*.78).toFixed(2)} ${Y(17.0).toFixed(2)}Q${(orbCx-bodyHalf*.82).toFixed(2)} ${Y(12.0).toFixed(2)} ${orbCx.toFixed(2)} ${Y(7.6).toFixed(2)}Q${(orbCx+bodyHalf*.82).toFixed(2)} ${Y(12.0).toFixed(2)} ${(orbCx+bodyHalf*.78).toFixed(2)} ${Y(17.0).toFixed(2)}L${(orbCx+bodyHalf*.73).toFixed(2)} ${Y(30.5).toFixed(2)}Q${(orbCx+bodyHalf*.75).toFixed(2)} ${Y(33.0).toFixed(2)} ${(orbCx+bodyHalf*.58).toFixed(2)} ${Y(34.8).toFixed(2)}Q${(orbCx+bodyHalf*.18).toFixed(2)} ${Y(36.5).toFixed(2)} ${orbCx.toFixed(2)} ${Y(37.1).toFixed(2)}Z`,'#f5f6f7',`stroke="#43484d" stroke-width="${Math.max(.3,s*.025).toFixed(2)}"`);
    // 駕駛艙、黑色腹面與三具主引擎均留在軌道器輪廓內。
    path(`M${(orbCx-bodyHalf*.48).toFixed(2)} ${Y(33.5).toFixed(2)}L${(orbCx-bodyHalf*.28).toFixed(2)} ${Y(34.5).toFixed(2)}L${(orbCx+bodyHalf*.28).toFixed(2)} ${Y(34.5).toFixed(2)}L${(orbCx+bodyHalf*.48).toFixed(2)} ${Y(33.5).toFixed(2)}L${orbCx.toFixed(2)} ${Y(32.9).toFixed(2)}Z`,'#202a36');
    path(`M${(orbCx-bodyHalf*.35).toFixed(2)} ${Y(7.5).toFixed(2)}L${(orbCx-bodyHalf*.58).toFixed(2)} ${Y(4.5).toFixed(2)}L${(orbCx-bodyHalf*.42).toFixed(2)} ${Y(2.5).toFixed(2)}L${(orbCx+bodyHalf*.42).toFixed(2)} ${Y(2.5).toFixed(2)}L${(orbCx+bodyHalf*.58).toFixed(2)} ${Y(4.5).toFixed(2)}L${(orbCx+bodyHalf*.35).toFixed(2)} ${Y(7.5).toFixed(2)}Z`,'#252a30');
    for(let j=-1;j<=1;j++){const x=orbCx+j*orbW*.18,y=Y(1.8);path(`M${(x-orbW*.06).toFixed(2)} ${y.toFixed(2)}L${(x-orbW*.09).toFixed(2)} ${(y+s*1.2).toFixed(2)}Q${x.toFixed(2)} ${(y+s*1.6).toFixed(2)} ${(x+orbW*.09).toFixed(2)} ${(y+s*1.2).toFixed(2)}L${(x+orbW*.06).toFixed(2)} ${y.toFixed(2)}Z`,'#171b20');}
  } else {
    let d;
    if(fairing==='ogive'||fairing==='fairing'||fairing==='starship'||fairing==='n1') d=`M${nx.toFixed(2)} ${top.toFixed(2)}C${nx.toFixed(2)} ${(top-nosePx*.5).toFixed(2)} ${(cx-topW*.2).toFixed(2)} ${(tip+nosePx*.05).toFixed(2)} ${cx.toFixed(2)} ${tip.toFixed(2)}C${(cx+topW*.2).toFixed(2)} ${(tip+nosePx*.05).toFixed(2)} ${right.toFixed(2)} ${(top-nosePx*.5).toFixed(2)} ${right.toFixed(2)} ${top.toFixed(2)}Z`;
    else d=`M${nx.toFixed(2)} ${top.toFixed(2)}L${cx.toFixed(2)} ${tip.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`;
    path(d,`url(#${uid}n)`,`stroke="${RKS.shade(ink,.16)}" stroke-width="${Math.max(.24,s*.025).toFixed(2)}"`);
    if(fairing==='starship'){
      const tileY=Y(bodyH-noseH*.28);rect(cx-topW*.5,tileY,topW,Math.max(1,s*noseH*.15),'#202428',`opacity=".9"`);
      line(cx-topW*.48,tileY,cx-topW*.48,Y(bodyH*.76),'#24282c',Math.max(.6,s*.06));
    }
  }

  // 噴嘴簇:從級段引擎資料讀取數量,並把單一三角形改成鐘形噴管組。
  const engineText=String(stages[0]?.engines||''), matches=[...engineText.matchAll(/[×x]\s*(\d+)/gi)], engineN=matches.length?Math.max(...matches.map((m)=>+m[1])):1;
  const nozzleN=skin.scheme==='shuttle'?0:Math.max(1,Math.min(engineN,5)), d0=stages[0]?.d||mainD, nozzleW=Math.min(d0*.18,Math.max(.34,d0/nozzleN*.68));
  for(let i=0;i<nozzleN;i++){
    const ox=(i-(nozzleN-1)/2)*Math.min(nozzleW*1.12,d0*.16), yy=Y(0)+s*.18, hh=Math.max(s*.55,Math.min(s*1.3,nozzleW*s*.55));
    path(`M${(X(ox)-nozzleW*s*.38).toFixed(2)} ${yy.toFixed(2)}L${(X(ox)-nozzleW*s*.5).toFixed(2)} ${(yy+hh*.68).toFixed(2)}Q${X(ox).toFixed(2)} ${(yy+hh).toFixed(2)} ${(X(ox)+nozzleW*s*.5).toFixed(2)} ${(yy+hh*.68).toFixed(2)}L${(X(ox)+nozzleW*s*.38).toFixed(2)} ${yy.toFixed(2)}Z`,RKS.shade(ink,-.02),`opacity="${opacity(0)}" stroke="#080a0d" stroke-width=".35"`);
  }
  if(s*d0>9){
    const skirtW=d0*s*.96, yy=Y(0)+s*.12;rect(cx-skirtW/2,yy,skirtW,Math.max(.8,s*.48),RKS.shade(ink,.1),`opacity="${opacity(0)}"`);
  }
  if(skin.scheme==='falcon'||skin.scheme==='electron'||skin.scheme==='starship'){
    // 可回收級的落地支架/格柵以收起狀態描繪,不把展開著陸姿態誤當發射構型。
    const y=Y(bodyH*.18), w=mainD*s;line(cx-w*.49,y,cx-w*.63,y+s*1.2,ink,Math.max(.55,s*.07));line(cx+w*.49,y,cx+w*.63,y+s*1.2,ink,Math.max(.55,s*.07));
    if(skin.scheme==='falcon'){rect(cx-w*.52,Y(bodyH*.82),w*.12,Math.max(1,s*.7),ink);rect(cx+w*.40,Y(bodyH*.82),w*.12,Math.max(1,s*.7),ink);}
  }
  if(skin.scheme==='starship'){
    // 星艦兩組前/後襟翼的平面投影。
    const y1=Y(totalH*.39), y2=Y(totalH*.23), w=mainD*s;
    path(`M${(cx-w*.45).toFixed(2)} ${y1.toFixed(2)}L${(cx-w*.77).toFixed(2)} ${(y1+s*2.5).toFixed(2)}L${(cx-w*.42).toFixed(2)} ${(y1+s*3.5).toFixed(2)}Z`,ink);
    path(`M${(cx+w*.45).toFixed(2)} ${y1.toFixed(2)}L${(cx+w*.77).toFixed(2)} ${(y1+s*2.5).toFixed(2)}L${(cx+w*.42).toFixed(2)} ${(y1+s*3.5).toFixed(2)}Z`,ink);
    line(cx-w*.44,y2,cx-w*.69,y2+s*2,ink,Math.max(.7,s*.08));line(cx+w*.44,y2,cx+w*.69,y2+s*2,ink,Math.max(.7,s*.08));
  }
  if(skin.scheme==='blackarrow'||skin.scheme==='lambda'||skin.scheme==='mv'||skin.scheme==='shavit'||skin.scheme==='taiwan'){
    const fw=mainD*s*.7, fy=Y(totalH*.13);
    path(`M${(cx-fw*.5).toFixed(2)} ${fy.toFixed(2)}L${(cx-fw*1.25).toFixed(2)} ${(fy+s*1.8).toFixed(2)}L${(cx-fw*.52).toFixed(2)} ${(fy+s*1.35).toFixed(2)}Z`,accent,`opacity="${opacity(0)}"`);
    path(`M${(cx+fw*.5).toFixed(2)} ${fy.toFixed(2)}L${(cx+fw*1.25).toFixed(2)} ${(fy+s*1.8).toFixed(2)}L${(cx+fw*.52).toFixed(2)} ${(fy+s*1.35).toFixed(2)}Z`,accent,`opacity="${opacity(0)}"`);
  }

  if(hi===nb && booster){const yy=Y(bodyH-booster.h);line(cx,yy,cx,Y(bodyH-booster.h+2),'#ffd54f',2);}
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}" width="${W.toFixed(2)}" height="${H.toFixed(2)}" role="img" aria-label="${String(r.name||'Rocket').replace(/[&<>\"]/g,'')}, side elevation">`+
    `<defs>${defs.join('')}</defs><g shape-rendering="geometricPrecision">${shapes.join('')}</g></svg>`;
  return {svg,w:W,h:H};
}
