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
  'saturn-ib': { scheme: 'apollo', bands: [0.32, 0.36, 0.70, 0.74], nose: 'apollo' },
  'saturn-v': { scheme: 'apollo', bands: [0.39, 0.42, 0.67, 0.70], nose: 'apollo' },
  'space-shuttle': { scheme: 'shuttle', bands: [0.80], nose: 'shuttle' },
  'delta-ii': { scheme: 'delta', bands: [0.17, 0.20, 0.75], nose: 'fairing' },
  'atlas-v': { scheme: 'atlasv', bands: [0.36, 0.39], nose: 'fairing' },
  'delta-iv-heavy': { scheme: 'deltaiv', bands: [0.34, 0.38], nose: 'fairing' },
  'falcon-1': { scheme: 'falcon', bands: [0.32, 0.36], nose: 'fairing' },
  antares: { scheme: 'antares', bands: [0.55, 0.59], nose: 'fairing' },
  'falcon-9': { scheme: 'falcon', bands: [0.58, 0.61], nose: 'fairing' },
  'falcon-heavy': { scheme: 'falcon', bands: [0.58, 0.61], nose: 'fairing' },
  electron: { scheme: 'electron', bands: [0.18, 0.21, 0.66], nose: 'fairing' },
  sls: { scheme: 'sls', bands: [0.40, 0.43], nose: 'apollo' },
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
  const [bodyColor, ink, accent] = palette, booster = r.boosters, mainD = Math.max(r.d || 0, ...stages.map((x) => x.d || 0), 0.4);
  const totalH = Math.max(r.h || stages.reduce((a, x) => a + x.h, 0), 1), noseH = Math.max(0, Math.min(r.nose_h || totalH * 0.1, totalH * 0.28));
  const stageTotal = stages.reduce((a, x) => a + (x.h || 0), 0) || totalH - noseH, bodyH = totalH - noseH;
  const stageHeights = stages.map((st) => (st.h || 0) * bodyH / stageTotal), drawnBoosters = booster ? 2 : 0;
  const span = Math.max(mainD, booster ? mainD + booster.d * 2 + mainD * 0.3 : mainD, r.id === 'space-shuttle' ? mainD * 1.9 : 0);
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
  if (booster && skin.scheme !== 'r7') {
    const bh = Math.min(booster.h || totalH*.35, totalH*.88), bd = booster.d || mainD*.3, spacing = mainD*.52 + bd*.48;
    for (const sign of [-1,1]) {
      const x=X(sign*spacing), top=Y(bodyH-bh), bot=Y(0), color=skin.scheme==='shuttle'?'#eeeeeb':bodyColor, id=uid+'b'+sign;
      addCylinder(id,color); shell(x,top,bot,bd*.88,bd,color,opacity(nb));
      const nose=(booster.nose||bh*.08)*s;
      path(`M${(x-bd*.44*s).toFixed(2)} ${(top+1).toFixed(2)}Q${(x-bd*.4*s).toFixed(2)} ${(top-nose*.8).toFixed(2)} ${x.toFixed(2)} ${(top-nose).toFixed(2)}Q${(x+bd*.4*s).toFixed(2)} ${(top-nose*.8).toFixed(2)} ${(x+bd*.44*s).toFixed(2)} ${top.toFixed(2)}Z`,RKS.shade(color,.08),`opacity="${opacity(nb)}" stroke="${RKS.shade(ink,.22)}" stroke-width="${Math.max(.2,s*.02).toFixed(2)}"`);
      const yBand=Y(bh*.18); rect(x-bd*s*.46,yBand,bd*s*.92,Math.max(1,s*.22),skin.scheme==='shuttle'?'#f0f0eb':ink,`opacity="${opacity(nb)}"`);
      for(let j=0;j<3;j++){const yy=bot-s*(1.4+j*.55);path(`M${(x-bd*s*.28).toFixed(2)} ${yy.toFixed(2)}L${(x-bd*s*.17).toFixed(2)} ${(yy+s*1.35).toFixed(2)}L${(x+bd*s*.17).toFixed(2)} ${(yy+s*1.35).toFixed(2)}L${(x+bd*s*.28).toFixed(2)} ${yy.toFixed(2)}Z`,ink,`opacity="${opacity(nb)}"`);}
      if (hi===nb) rect(x-bd*s*.55,top-nose,bd*s*1.1,bh*s+nose+3,'none',`stroke="#ffd54f" stroke-width="1.5" rx="2"`);
    }
  }

  // 主體級段:外徑依資料按比例;各級由錐形級間段連接,不是單一方柱。
  let bottomM=0; const centers=[];
  for(let i=0;i<nb;i++){
    const st=stages[i], sh=stageHeights[i], topM=bottomM+sh, width=st.d||mainD, nextD=i<nb-1?(stages[i+1].d||width):width;
    const topY=Y(topM), botY=Y(bottomM), col=i===0?bodyColor:RKS.shade(bodyColor,i*.035-.04), id=uid+'s'+i;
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
    if(s*width>8){ for(let k=0;k<5;k++){const yy=topY+(botY-topY)*(k+1)/6;line(X(-width*.47),yy,X(width*.47),yy,RKS.shade(ink,.48),Math.max(.2,s*.018),`opacity="${opacity(i)*.38}"`);} }
    if(hi===i) rect(cx-width*s*.53,topY-1,width*s*1.06,(topM-bottomM)*s+2,'none',`stroke="#ffd54f" stroke-width="1.7" rx="1.5"`);
    centers.push({topM,bottomM,width,st}); bottomM=topM;
  }

  // 已知的外觀特徵條帶/黑白棋盤或彩色帶;條帶按機身高度定位,不改變整體比例。
  for(const ratio of (skin.bands||[])){
    const m=bodyH*ratio, seg=centers.find((x)=>m>=x.bottomM&&m<=x.topM); if(!seg) continue;
    const w=seg.width*s, yy=Y(m), h=Math.max(1.2,s*.42), color=(Math.round(ratio*100)%2)?ink:accent;
    rect(cx-w*.505,yy-h/2,w*1.01,h,color,`opacity="${opacity(centers.indexOf(seg))*.94}"`);
    if(w*s>9) for(let j=0;j<5;j++) rect(cx-w*.48+j*w*.19,yy-h*.45,w*.09,h*.9,(j%2)?bodyColor:ink,`opacity="${opacity(centers.indexOf(seg))*.72}"`);
  }

  // 鼻錐/整流罩/載人返回艙的專屬側面輪廓。
  const top=Y(bodyH), nosePx=noseH*s, tip=Y(totalH), topStage=stages[nb-1]||{d:mainD}, topW=(topStage.d||mainD)*s, nx=cx-topW/2, right=cx+topW/2;
  const fairing=RK_SKIN[r.id]?.nose||r.nose||'fairing';
  addCylinder(uid+'n',fairing==='apollo'?'#d9dde0':fairing==='starship'?'#aeb5bc':bodyColor);
  if(fairing==='capsule'||fairing==='apollo'||fairing==='vostok'||fairing==='soyuz'||fairing==='shenzhou'){
    const shoulder=top+nosePx*.2, capTop=top+nosePx*.06;
    path(`M${nx.toFixed(2)} ${top.toFixed(2)}Q${(nx-topW*.03).toFixed(2)} ${shoulder.toFixed(2)} ${(cx-topW*.31).toFixed(2)} ${(top+nosePx*.67).toFixed(2)}Q${cx.toFixed(2)} ${(tip+nosePx*.08).toFixed(2)} ${(cx+topW*.31).toFixed(2)} ${(top+nosePx*.67).toFixed(2)}Q${right.toFixed(2)} ${shoulder.toFixed(2)} ${right.toFixed(2)} ${top.toFixed(2)}Z`,`url(#${uid}n)`,`stroke="${RKS.shade(ink,.2)}" stroke-width="${Math.max(.25,s*.025).toFixed(2)}"`);
    if(s*topW>5){rect(cx-topW*.30,top+nosePx*.53,topW*.60,Math.max(1,s*.35),ink); if(fairing==='apollo') rect(cx-topW*.18,top+nosePx*.3,topW*.36,Math.max(1,s*.2),'#22272d');}
    if(fairing==='vostok'||fairing==='soyuz'||fairing==='shenzhou'){
      const tower=nosePx*.86;line(cx,top+nosePx*.3,cx,top-tower,ink,Math.max(.65,s*.07));
      line(cx-topW*.16,top+nosePx*.32,cx,top-tower*.72,ink,Math.max(.55,s*.06));line(cx+topW*.16,top+nosePx*.32,cx,top-tower*.72,ink,Math.max(.55,s*.06));
      path(`M${(cx-topW*.055).toFixed(2)} ${(top-tower).toFixed(2)}L${cx.toFixed(2)} ${(top-tower-s*1.5).toFixed(2)}L${(cx+topW*.055).toFixed(2)} ${(top-tower).toFixed(2)}Z`,accent);
    } else if(fairing==='apollo'){
      const th=nosePx*.88;line(cx,top+nosePx*.12,cx,top-th,ink,Math.max(.7,s*.08));line(cx-topW*.13,top+nosePx*.2,cx,top-th*.78,ink,Math.max(.6,s*.07));line(cx+topW*.13,top+nosePx*.2,cx,top-th*.78,ink,Math.max(.6,s*.07));
    }
  } else if(fairing==='stack'){
    path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${(cx-topW*.25).toFixed(2)} ${(top+nosePx*.3).toFixed(2)}L${(cx-topW*.2).toFixed(2)} ${(top+nosePx*.3).toFixed(2)}L${(cx-topW*.16).toFixed(2)} ${(top+nosePx*.56).toFixed(2)}L${(cx+topW*.16).toFixed(2)} ${(top+nosePx*.56).toFixed(2)}L${(cx+topW*.2).toFixed(2)} ${(top+nosePx*.3).toFixed(2)}L${(cx+topW*.25).toFixed(2)} ${(top+nosePx*.3).toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`,`url(#${uid}n)`,`stroke="${ink}" stroke-width=".5"`);
  } else if(fairing==='shuttle'){
    const bodyX=cx+topW*.53, bodyY=Y(totalH*.77), wingY=Y(totalH*.47), noseX=cx+topW*1.1, shuttleFill='#f2f2ef';
    path(`M${bodyX.toFixed(2)} ${top.toFixed(2)}Q${(bodyX+topW*.12).toFixed(2)} ${(top-nosePx*.48).toFixed(2)} ${noseX.toFixed(2)} ${tip.toFixed(2)}Q${(noseX+topW*.08).toFixed(2)} ${(tip+nosePx*.18).toFixed(2)} ${(bodyX+topW*.12).toFixed(2)} ${(top+nosePx*.34).toFixed(2)}L${(bodyX+topW*.12).toFixed(2)} ${Y(totalH*.18).toFixed(2)}L${(bodyX-topW*.2).toFixed(2)} ${Y(totalH*.32).toFixed(2)}L${bodyX.toFixed(2)} ${Y(totalH*.55).toFixed(2)}Z`,shuttleFill,`stroke="#353a40" stroke-width="${Math.max(.35,s*.025).toFixed(2)}"`);
    path(`M${(bodyX+topW*.05).toFixed(2)} ${wingY.toFixed(2)}L${(cx+topW*1.35).toFixed(2)} ${Y(totalH*.25).toFixed(2)}L${(bodyX+topW*.12).toFixed(2)} ${Y(totalH*.22).toFixed(2)}Z`,'#d7dce1');
    for(let j=0;j<3;j++) rect(bodyX+topW*.06+j*topW*.07,top+nosePx*.23,topW*.045,Math.max(1,nosePx*.09),'#24282d');
    line(bodyX,top+nosePx*.42,bodyX+topW*.11,top+nosePx*.42,'#2e3338',Math.max(.5,s*.06));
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
  if(skin.scheme==='r7'){
    // R-7 家族四個錐形一級助推器:正側視能看到一對外置核心。
    const bD=mainD*.42, bH=totalH*.42, topY=Y(totalH*.79), botY=Y(totalH*.37);
    for(const sign of [-1,1]){const x=X(sign*(mainD*.63));path(`M${(x-bD*s*.46).toFixed(2)} ${botY.toFixed(2)}L${(x-bD*s*.42).toFixed(2)} ${(topY+s*2).toFixed(2)}Q${x.toFixed(2)} ${(topY-s*2).toFixed(2)} ${(x+bD*s*.42).toFixed(2)} ${(topY+s*2).toFixed(2)}L${(x+bD*s*.46).toFixed(2)} ${botY.toFixed(2)}Z`,`url(#${uid}n)`,`stroke="${ink}" stroke-width="${Math.max(.28,s*.02).toFixed(2)}"`);line(x,topY+s*2,x,Y(totalH*.84),ink,Math.max(.4,s*.03));}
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
