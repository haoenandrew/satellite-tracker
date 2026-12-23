/* 火箭圖鑑原創 SVG 側視立面圖引擎。
   所有輪廓嚴格依同一公尺比例尺 s (px/m) 繪製於 [0, totalH] 公尺區間內：
   - Y(0) 對齊發射台 0 m 地平線，Y(totalH) 對齊全高頂點，絕不超出 viewBox。
   - 支援前後雙層助推器 3D 深度投影、船尾錐槌頭整流罩、鏤空交叉桁架級間段、一節半尾裙、科羅廖夫尖錐助推器與真實歷史塗裝。 */
const RKS = {
  shade(hex, k) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
  },
  STAGE_COLORS: ['#e8edf4', '#b9c4d6', '#8fa3c0', '#d8b04a'],
};

/* 74 款火箭個別構型、真實整流罩直徑、尾翼、級間桁架與已驗證塗裝特徵。
   不再給全場塞虛構棋盤格；僅真實照片可核對的環帶 (stripes) 與測距滾轉棋盤格 (checks) 才會繪製。 */
const RK_SKIN = {
  // ── 美國 ──
  'juno-1': {
    scheme: 'juno', nose: 'stack', material: 'metal',
    stageColors: ['#d7dde4', '#afb7c0'], fairingColor: '#c4cbd4',
    fins: { span: 0.72, h: 2.3, drop: 0.55, color: '#1b1f24' },
    checks: [[0.76, 0.7]], stripes: [[0.10, 0.5, '#181c21']],
  },
  redstone: {
    scheme: 'redstone', nose: 'mercury',
    stageColors: ['#eef1f5'], fairingColor: '#232830',
    fins: { span: 0.75, h: 2.4, drop: 0.55, color: '#1a1e24' },
    checks: [[0.82, 0.85]], stripes: [[0.12, 0.65, '#1a1e24'], [0.46, 0.45, '#b6312c']],
  },
  'atlas-lv3b': {
    scheme: 'atlas', nose: 'mercury', material: 'metal',
    stageColors: ['#c2c9d1'], fairingColor: '#22272f', atlasSkirt: true,
    stripes: [[0.86, 0.5, '#9d2c2c']],
  },
  'titan-ii-glv': {
    scheme: 'titan', nose: 'gemini', material: 'metal',
    stageColors: ['#cfd5dc', '#c5ccd4'], fairingColor: '#22272f', openTruss: [1],
    stripes: [[0.06, 0.9, '#1c2026'], [0.69, 0.55, '#1c2026']],
  },
  'saturn-ib': {
    scheme: 'apollo', nose: 'les', material: 'matte', saturnIB: true, clusteredStage: 0, topIsCraft: true,
    stageColors: ['#f2f4f7', '#f2f4f7', '#eef1f4'], fairingColor: '#dfe4ea',
    checks: [[0.43, 0.95], [0.73, 0.8]],
  },
  'saturn-v': {
    scheme: 'apollo', nose: 'les', material: 'matte', saturnV: true, topIsCraft: true,
    stageColors: ['#f3f5f8', '#f3f5f8', '#f3f5f8', '#eef1f5'], fairingColor: '#e2e6ec',
  },
  'space-shuttle': {
    scheme: 'shuttle', nose: 'shuttle', material: 'matte',
    stageColors: ['#d8742b'], boosterColor: '#eceff3', intertank: true,
  },
  'delta-ii': {
    scheme: 'delta', nose: 'fairing', fairingD: 2.9,
    stageColors: ['#137a8c', '#137a8c'], boosterColor: '#eef1f5', fairingColor: '#f1f4f8',
    stripes: [[0.96, 0.55, '#137a8c']],
  },
  'atlas-v': {
    scheme: 'atlasv', nose: 'fairing', material: 'metal', fairingD: 5.4,
    stageColors: ['#b56938', '#eef1f5'], boosterColor: '#f0f3f6', fairingColor: '#f2f5f8',
    stripes: [[0.71, 0.7, '#27313d']],
  },
  'delta-iv-heavy': {
    scheme: 'deltaiv', nose: 'fairing', material: 'matte', darkSkirt: true,
    stageColors: ['#e5762d', '#eff2f6'], boosterColor: '#e5762d', fairingColor: '#f1f4f8',
    stripes: [[0.76, 1.1, '#d8722c']],
  },
  'falcon-1': {
    scheme: 'falcon', nose: 'fairing', fairingD: 1.75,
    stageColors: ['#eff2f6', '#eff2f6'], fairingColor: '#f2f5f8',
    stripes: [[0.79, 0.45, '#1c2026']],
  },
  antares: {
    scheme: 'antares', nose: 'fairing', fairingD: 3.9,
    stageColors: ['#e7ebf0', '#eef1f5'], fairingColor: '#f2f5f8',
    stripes: [[0.79, 0.7, '#2a3442'], [0.15, 0.4, '#b63833']],
  },
  'falcon-9': {
    scheme: 'falcon', nose: 'fairing', material: 'matte', fairingD: 5.2,
    stageColors: ['#f0f2f5', '#f0f2f5'], fairingColor: '#f2f4f7',
    blackInterstage: true, landingGear: true, gridFins: true,
  },
  'falcon-heavy': {
    scheme: 'falcon', nose: 'fairing', material: 'matte', fairingD: 5.2,
    stageColors: ['#f0f2f5', '#f0f2f5'], boosterColor: '#f0f2f5', fairingColor: '#f2f4f7',
    blackInterstage: true, landingGear: true, gridFins: true, boosterLegs: true,
  },
  electron: {
    scheme: 'electron', nose: 'fairing', material: 'carbon',
    stageColors: ['#20252c', '#20252c'], fairingColor: '#22272f',
    stripes: [[0.42, 0.9, '#cfd6df'], [0.80, 0.35, '#d63e2a']],
  },
  sls: {
    scheme: 'sls', nose: 'las', material: 'matte', intertank: true,
    stageColors: ['#d9752b', '#eef1f5'], boosterColor: '#edf0f4', fairingColor: '#eef1f5',
    stripes: [[0.84, 0.8, '#d9752b']],
  },
  vulcan: {
    scheme: 'vulcan', nose: 'fairing', fairingD: 5.4,
    stageColors: ['#eef1f5', '#f2f5f8'], boosterColor: '#eff2f6', fairingColor: '#f3f5f8',
    stripes: [[0.05, 1.3, '#1e4b85'], [0.71, 0.75, '#1e4b85']],
  },
  'new-glenn': {
    scheme: 'newglenn', nose: 'fairing', material: 'matte', fairingD: 7.0,
    stageColors: ['#f2f4f8', '#f2f4f8'], fairingColor: '#f3f5f9', skirtColor: '#102d5c',
    stripes: [[0.75, 1.1, '#102d5c'], [0.77, 0.35, '#c69a45']],
  },
  starship: {
    scheme: 'starship', nose: 'starship', material: 'metal', fairingD: 9.0, topIsCraft: true,
    stageColors: ['#b5bcc4', '#bcc3cb'], stageHeights: [71, 38], fairingColor: '#c0c7cf',
  },
  'minotaur-i': {
    scheme: 'minotaur', nose: 'fairing', fairingD: 1.58, extD: [1.67, 1.32],
    stageColors: ['#d9dde2', '#e8ecf0'], fairingColor: '#f2f5f8',
    stripes: [[0.48, 0.45, '#b8372f'], [0.78, 0.4, '#20252d']],
  },
  'athena-i': {
    scheme: 'athena', nose: 'fairing', fairingD: 2.36,
    stageColors: ['#eef1f5', '#e6ebf0'], fairingColor: '#f2f5f8',
    stripes: [[0.72, 0.5, '#1f4a82']],
  },
  'pegasus-xl': {
    scheme: 'pegasus', nose: 'cone', fairingD: 1.28,
    stageColors: ['#f0f2f6', '#f0f2f6', '#f3f5f8'], fairingColor: '#f5f7fa',
    stripes: [[0.30, 0.3, '#1d4f91']], fins: { span: 1.5, h: 2.6, drop: 0, color: '#d9dee6' },
  },
  alpha: {
    scheme: 'alpha', nose: 'fairing', material: 'carbon', fairingD: 2.2,
    stageColors: ['#1d2126', '#1d2126'], fairingColor: '#f2f4f7',
    stripes: [[0.60, 0.4, '#e2662b']],
  },
  'taurus-xl': {
    scheme: 'taurus', nose: 'fairing', fairingD: 2.36,
    stageColors: ['#eceff4', '#eff2f6'], fairingColor: '#f3f5f8',
    stripes: [[0.58, 0.55, '#c23b32']],
  },

  // ── 蘇聯 / 俄羅斯 ──
  'sputnik-8k71ps': {
    scheme: 'r7', nose: 'r7', boosterType: 'korolev',
    stageColors: ['#5c665f'], boosterColor: '#67726b', fairingColor: '#cfd5da',
    stripes: [[0.92, 0.5, '#b63730']],
  },
  'vostok-k': {
    scheme: 'r7', nose: 'vostok', boosterType: 'korolev', openTruss: [1],
    stageColors: ['#5c665f', '#636d66'], boosterColor: '#67726b', fairingColor: '#EAEFF3',
  },
  voskhod: {
    scheme: 'r7', nose: 'vostok', boosterType: 'korolev', openTruss: [1],
    stageColors: ['#5c665f', '#636d66'], boosterColor: '#67726b', fairingColor: '#eaeff3',
  },
  n1: {
    scheme: 'n1', nose: 'n1', material: 'matte', taper: true, openTruss: [1, 2], topIsCraft: true,
    stageColors: ['#cfd5d3', '#d5dbd9', '#dce1df', '#e4e8e7'], fairingColor: '#e6eaeb',
  },
  'proton-k': {
    scheme: 'proton', nose: 'fairing', material: 'metal', clusteredStage: 0, openTruss: [1, 2], fairingD: 4.15,
    stageColors: ['#e6eaef', '#dfe4ea', '#e8ecf1'], fairingColor: '#eef1f5',
    stripes: [[0.49, 0.6, '#2e3540'], [0.83, 0.5, '#b33830']],
  },
  'soyuz-u': {
    scheme: 'r7', nose: 'soyuz', boosterType: 'korolev', openTruss: [1],
    stageColors: ['#5c665f', '#646e68'], boosterColor: '#68736c', fairingColor: '#f0f3f6',
    boosterTipColor: '#df6d27', fairingBand: '#df6d27',
  },
  energia: {
    scheme: 'energia', nose: 'dome', boosterType: 'slanted', energiaPairs: true,
    stageColors: ['#eaedf2'], boosterColor: '#e3e7ed', fairingColor: '#d9dfe6',
    stripes: [[0.14, 0.9, '#39414b'], [0.66, 0.9, '#39414b'], [0.91, 0.6, '#b83832']],
  },
  'zenit-2': {
    scheme: 'zenit', nose: 'fairing', fairingD: 3.9,
    stageColors: ['#eceff4', '#eef1f6'], fairingColor: '#f3f5f8',
    stripes: [[0.75, 0.6, '#b83630'], [0.95, 0.45, '#254a7c']],
  },
  'soyuz-fg': {
    scheme: 'r7', nose: 'soyuz', boosterType: 'korolev', openTruss: [1],
    stageColors: ['#5c665f', '#646e68'], boosterColor: '#68736c', fairingColor: '#f0f3f6',
    boosterTipColor: '#df6d27', fairingBand: '#df6d27',
  },
  'proton-m': {
    scheme: 'proton', nose: 'fairing', material: 'metal', clusteredStage: 0, openTruss: [1, 2], fairingD: 4.35,
    stageColors: ['#eaedf2', '#e2e6ec', '#eceff4'], fairingColor: '#f2f4f8',
    stripes: [[0.50, 0.6, '#2e3540'], [0.84, 0.5, '#234a80']],
  },
  'soyuz-2-1b': {
    scheme: 'r7', nose: 'fairing', boosterType: 'korolev', openTruss: [1], fairingD: 4.11,
    stageColors: ['#5c665f', '#df6d27'], boosterColor: '#68736c', fairingColor: '#f1f4f8',
    boosterTipColor: '#df6d27',
  },
  'angara-a5': {
    scheme: 'angara', nose: 'fairing', fairingD: 4.35, boosterType: 'slanted',
    stageColors: ['#eef1f5', '#e7ebf0'], boosterColor: '#eef1f5', fairingColor: '#f3f5f9',
    stripes: [[0.74, 0.7, '#29323d'], [0.96, 0.45, '#244b82']],
  },

  // ── 歐洲 ──
  'diamant-a': {
    scheme: 'diamant', nose: 'cone',
    stageColors: ['#e7ecf2', '#eff2f6', '#eff2f6'], fairingColor: '#f2f5f8',
    fins: { span: 0.62, h: 1.9, drop: 0.35, color: '#24354f' },
    stripes: [[0.67, 0.45, '#bf3830'], [0.90, 0.35, '#1f4b85']],
  },
  europa: {
    scheme: 'europa', nose: 'fairing', material: 'metal',
    stageColors: ['#c8cfd7', '#eceff4', '#dee3ea'], fairingColor: '#f2f5f8',
    stripes: [[0.65, 0.5, '#1e3f6e'], [0.85, 0.4, '#b83730']],
  },
  'ariane-1': {
    scheme: 'ariane', nose: 'fairing', fairingD: 3.2,
    stageColors: ['#edf0f5', '#f1f4f8', '#f1f4f8'], fairingColor: '#f3f6f9',
    stripes: [[0.46, 0.65, '#1f3f70'], [0.75, 0.5, '#1f3f70']],
  },
  'ariane-4': {
    scheme: 'ariane', nose: 'fairing', fairingD: 4.0, boosterType: 'slanted',
    stageColors: ['#edf0f5', '#f1f4f8', '#f1f4f8'], boosterColor: '#eef1f6', fairingColor: '#f3f6f9',
    stripes: [[0.51, 0.7, '#1f3f70'], [0.76, 0.55, '#1f3f70']],
  },
  'ariane-5': {
    scheme: 'ariane5', nose: 'fairing', fairingD: 5.4, boosterType: 'slanted',
    stageColors: ['#eaedf2', '#f1f4f8'], boosterColor: '#eff2f6', fairingColor: '#f3f6f9',
    stripes: [[0.86, 0.9, '#233b63']],
  },
  vega: {
    scheme: 'vega', nose: 'fairing', fairingD: 2.6,
    stageColors: ['#eef1f5', '#eff2f6', '#eff2f6', '#dfe4ec'], fairingColor: '#f3f6f9',
    stripes: [[0.44, 0.45, '#1f477d']],
  },
  'vega-c': {
    scheme: 'vega', nose: 'fairing', fairingD: 3.3,
    stageColors: ['#eef1f5', '#eff2f6', '#eff2f6', '#dfe4ec'], fairingColor: '#f3f6f9',
    stripes: [[0.48, 0.5, '#1f477d']],
  },
  'ariane-6': {
    scheme: 'ariane6', nose: 'fairing', fairingD: 5.4, boosterType: 'slanted',
    stageColors: ['#edf0f5', '#f2f5f8'], boosterColor: '#eff2f6', fairingColor: '#f4f6fa',
    stripes: [[0.75, 0.8, '#203a60']],
  },

  // ── 德國(歐洲)──
  spectrum: {
    scheme: 'spectrum', nose: 'fairing', fairingD: 2,
    stageColors: ['#f2f4f7', '#f2f4f7'], fairingColor: '#f6f7f9',
    stripes: [[0.62, 0.45, '#15181d']],
  },

  // ── 中國 ──
  'cz-1': {
    scheme: 'longmarch', nose: 'cone',
    stageColors: ['#edf0f5', '#f1f4f8', '#dfe4ec'], fairingColor: '#f3f6f9',
    stripes: [[0.64, 0.5, '#c4312e'], [0.89, 0.4, '#c4312e']],
  },
  'cz-2c': {
    scheme: 'longmarch', nose: 'fairing', fairingD: 3.35, openTruss: [1],
    stageColors: ['#eff2f6', '#f2f5f8'], fairingColor: '#f4f6fa',
    stripes: [[0.63, 0.55, '#1f569c'], [0.96, 0.45, '#1f569c']],
  },
  'cz-4c': {
    scheme: 'longmarch', nose: 'fairing', fairingD: 3.35,
    stageColors: ['#eff2f6', '#f2f5f8', '#eef1f6'], fairingColor: '#f4f6fa',
    stripes: [[0.62, 0.55, '#1f569c'], [0.88, 0.45, '#c4312e']],
  },
  'cz-3b': {
    scheme: 'longmarch', nose: 'fairing', fairingD: 4.0, boosterType: 'slanted',
    stageColors: ['#eff2f6', '#f2f5f8', '#eef1f6'], boosterColor: '#f1f4f8', fairingColor: '#f4f6fa',
    stripes: [[0.49, 0.55, '#1f569c'], [0.74, 0.55, '#1f569c']],
  },
  'cz-2f': {
    scheme: 'cz2f', nose: 'shenzhou', fairingD: 3.8, boosterType: 'slanted', escapeGridFins: true,
    stageColors: ['#eff2f6', '#f2f5f8'], boosterColor: '#f1f4f8', fairingColor: '#f4f6fa',
    stripes: [[0.63, 0.6, '#1f569c'], [0.95, 0.5, '#1f569c']],
  },
  'cz-5': {
    scheme: 'cz5', nose: 'fairing', fairingD: 5.2, boosterType: 'slanted',
    stageColors: ['#f1f4f8', '#f3f6fa'], boosterColor: '#f2f5f9', fairingColor: '#f5f7fb',
    stripes: [[0.76, 0.65, '#c4312e']],
  },
  'cz-7': {
    scheme: 'longmarch', nose: 'fairing', fairingD: 4.2, boosterType: 'slanted',
    stageColors: ['#f1f4f8', '#f3f6fa'], boosterColor: '#f2f5f9', fairingColor: '#f5f7fb',
    stripes: [[0.73, 0.55, '#1f569c']],
  },
  'cz-8': {
    scheme: 'longmarch', nose: 'fairing', fairingD: 4.2, boosterType: 'slanted',
    stageColors: ['#f1f4f8', '#f3f6fa'], boosterColor: '#f2f5f9', fairingColor: '#f5f7fb',
    stripes: [[0.70, 0.55, '#1f569c']],
  },
  'zhuque-3': {
    scheme: 'zhuque', nose: 'fairing', fairingD: 5.2, material: 'metal',
    stageColors: ['#c3c9d2', '#c3c9d2'], fairingColor: '#eef1f5',
    landingGear: true, gridFins: true,
  },
  'zhuque-2': {
    scheme: 'zhuque', nose: 'fairing', fairingD: 3.35,
    stageColors: ['#f2f5f8', '#f2f5f8'], fairingColor: '#f4f7fa',
    stripes: [[0.74, 0.6, '#1d4f91'], [0.12, 0.45, '#1d4f91']],
  },

  // ── 日本 ──
  'lambda-4s': {
    scheme: 'lambda', nose: 'cone',
    stageColors: ['#eaedf2', '#eff2f6', '#dfe4ec'], boosterColor: '#e4e8ef', fairingColor: '#f3f6f9',
    fins: { span: 0.58, h: 1.8, drop: 0.3, color: '#c4352f', upper: true },
    stripes: [[0.54, 0.35, '#c4352f'], [0.82, 0.3, '#c4352f']],
  },
  'm-v': {
    scheme: 'mv', nose: 'cone',
    stageColors: ['#46423e', '#4c4843', '#e6ebf0'], fairingColor: '#f1f4f8',
    stripes: [[0.58, 0.65, '#eceff4'], [0.85, 0.5, '#c23a32']],
  },
  'h-ii': {
    // 1994 初代 H-II 全箭純白配紅色 NASDA 環帶（2001 H-IIA 才改為裸露橘色隔熱泡棉）
    scheme: 'japan', nose: 'fairing', fairingD: 4.1,
    stageColors: ['#f0f3f7', '#f2f5f9'], boosterColor: '#f0f3f7', fairingColor: '#f4f6fa',
    stripes: [[0.06, 0.7, '#c9332e'], [0.73, 0.75, '#c9332e']],
  },
  'h-iia': {
    scheme: 'japan', nose: 'fairing', fairingD: 4.07,
    stageColors: ['#d97828', '#f0f3f7'], boosterColor: '#eff2f6', fairingColor: '#f4f6fa',
    whiteSkirts: true, boosterBand: '#d97828',
  },
  'h-iib': {
    scheme: 'japan', nose: 'fairing', fairingD: 5.1,
    stageColors: ['#d97828', '#f0f3f7'], boosterColor: '#eff2f6', fairingColor: '#f4f6fa',
    whiteSkirts: true, boosterBand: '#d97828',
  },
  epsilon: {
    scheme: 'epsilon', nose: 'fairing', fairingD: 2.5, extD: [2.6, 2.5, 2.5],
    stageColors: ['#eff2f6', '#eff2f6', '#eff2f6'], fairingColor: '#f3f6fa',
    stripes: [[0.06, 0.65, '#c92f32'], [0.65, 0.7, '#c92f32']],
  },
  h3: {
    // H3 第一節中段為橘色隔熱泡棉（頭尾白色裙段），第二節與整流罩外露皆為白色
    scheme: 'japan', nose: 'fairing', fairingD: 5.2,
    stageColors: ['#d97828', '#f0f3f7'], boosterColor: '#eff2f6', fairingColor: '#f4f6fa',
    whiteSkirts: true, stripes: [[0.77, 0.85, '#20262e']],
  },

  // ── 印度 ──
  'slv-3': {
    scheme: 'isro', nose: 'cone',
    stageColors: ['#eef1f5', '#f1f4f8', '#e6ebf0'], fairingColor: '#f3f6f9',
    fins: { span: 0.65, h: 1.75, drop: 0.35, color: '#c43a30' },
    stripes: [[0.49, 0.45, '#d96b27'], [0.79, 0.35, '#d96b27']],
  },
  pslv: {
    scheme: 'pslv', nose: 'fairing', fairingD: 3.2, extD: [2.8, 2.8, 2.8, 2.65],
    stageColors: ['#9f4732', '#b99974', '#eef1f6', '#eef1f6'], boosterColor: '#f0f3f7', fairingColor: '#f3f6fa',
    boosterBand: '#c63b32', stripes: [[0.51, 0.6, '#eceff4'], [0.83, 0.55, '#c63b32']],
  },
  lvm3: {
    // 對照實拍照：S200 斜錐助推器、白色 L110 芯級、黑色級間領口、白色 C25 低溫節與 5.0m 槌頭整流罩
    scheme: 'isro', nose: 'fairing', fairingD: 5.0, boosterType: 'slanted',
    stageColors: ['#eef1f5', '#f1f4f8'], boosterColor: '#f1f4f8', fairingColor: '#f4f6fa',
    boosterBand: '#d96926', stripes: [[0.61, 1.9, '#232830'], [0.96, 1.4, '#232830']],
  },
  sslv: {
    scheme: 'isro', nose: 'fairing', fairingD: 2.0,
    stageColors: ['#f0f3f7', '#f0f3f7', '#f0f3f7', '#dfe4ec'], fairingColor: '#f4f6fa',
    stripes: [[0.50, 0.5, '#d96926'], [0.79, 0.45, '#1f3b63']],
  },

  // ── 其他國家 & 台灣 ──
  'black-arrow': {
    scheme: 'blackarrow', nose: 'cone',
    stageColors: ['#eceff4', '#22272f', '#dfe4ec'], fairingColor: '#c93832',
    stripes: [[0.06, 0.55, '#22272f']],
  },
  shavit: {
    scheme: 'shavit', nose: 'fairing', fairingD: 1.35,
    stageColors: ['#eef1f5', '#f1f4f8', '#eef1f5'], fairingColor: '#f3f6fa',
    stripes: [[0.45, 0.4, '#1f4987'], [0.81, 0.4, '#1f4987']],
  },
  safir: {
    scheme: 'safir', nose: 'cone',
    stageColors: ['#eef1f5', '#e7ebf0'], fairingColor: '#f2f5f8',
    fins: { span: 0.45, h: 1.4, drop: 0.25, color: '#262b33' },
    stripes: [[0.78, 0.45, '#1f5a9e']],
  },
  'unha-3': {
    scheme: 'unha', nose: 'cone',
    stageColors: ['#edf0f5', '#f0f3f7', '#e7ebf0'], fairingColor: '#f3f6fa',
    stripes: [[0.59, 0.55, '#1f4d8a'], [0.90, 0.4, '#c23333']],
  },
  'naro-1': {
    scheme: 'naro', nose: 'fairing', fairingD: 2.0, extD: [2.9, 2.0],
    stageColors: ['#e5e9ef', '#f0f3f7'], fairingColor: '#f4f6fa',
    stripes: [[0.82, 0.55, '#244f8a']],
  },
  nuri: {
    scheme: 'nuri', nose: 'fairing', fairingD: 2.6,
    stageColors: ['#eef1f5', '#f1f4f8', '#f1f4f8'], fairingColor: '#f4f6fa',
    stripes: [[0.59, 0.6, '#232932'], [0.87, 0.5, '#24508f']],
  },
  'tw-sr': {
    scheme: 'taiwan', nose: 'cone',
    stageColors: ['#eef1f5', '#f2f5f8'], fairingColor: '#c83a36',
    fins: { span: 0.36, h: 0.95, drop: 0.15, color: '#c83a36', upper: true },
    stripes: [[0.53, 0.28, '#1e4a8a'], [0.92, 0.22, '#c83a36']],
  },
  'tw-http3a': {
    scheme: 'taiwan', nose: 'cone',
    stageColors: ['#f0f3f7'], fairingColor: '#c83a36',
    fins: { span: 0.42, h: 0.85, drop: 0.12, color: '#20252d' },
    stripes: [[0.18, 0.24, '#c83a36'], [0.78, 0.24, '#20252d']],
  },
};

const RK_PAL = {
  juno: ['#c8d0d9', '#16191e', '#b5342c'], redstone: ['#e9edf2', '#20242b', '#11151a'], atlas: ['#c9ced4', '#171b20', '#a52c2d'],
  titan: ['#dfe4ea', '#171b20', '#244a80'], apollo: ['#f4f6f8', '#15191e', '#c83530'], shuttle: ['#d8742b', '#eeeeec', '#191d22'],
  delta: ['#137a8c', '#171a1f', '#eef1f5'], atlasv: ['#b56938', '#1a2028', '#eef1f5'], deltaiv: ['#e5762d', '#191d23', '#eef1f5'],
  falcon: ['#f0f2f5', '#17191c', '#b9c1cb'], antares: ['#eceff1', '#1c2025', '#4b5c72'], electron: ['#20252c', '#df442c', '#cfd6df'],
  sls: ['#d9752b', '#eceff3', '#1a1d22'], vulcan: ['#eef1f5', '#1e4b85', '#21252a'], newglenn: ['#f2f4f8', '#102d5c', '#c69a45'],
  starship: ['#b5bcc4', '#25292e', '#0e1115'], minotaur: ['#dedfe0', '#17191c', '#a52d31'], athena: ['#dfe3e8', '#20242a', '#b94133'],
  taurus: ['#e7e9ed', '#1c2025', '#c84135'], r7: ['#5c665f', '#1c2120', '#df6d27'], n1: ['#d4dad8', '#23272a', '#b6423a'],
  proton: ['#e7eaef', '#2c333d', '#b54135'], energia: ['#eaedf2', '#282e36', '#b93632'], zenit: ['#eef0f4', '#252a30', '#314c73'],
  angara: ['#eef1f5', '#262b32', '#c33732'], diamant: ['#e7ecf2', '#242930', '#bf3e35'], europa: ['#e8ebef', '#20242a', '#466183'],
  ariane: ['#edf0f5', '#22334d', '#d1a65a'], ariane5: ['#eaedf2', '#21252b', '#db642d'], vega: ['#eef1f5', '#244e83', '#bb3c37'],
  ariane6: ['#edf0f5', '#203a60', '#b8c0cb'], longmarch: ['#eff2f6', '#22272f', '#c43131'], cz2f: ['#eff2f6', '#22272f', '#c52e31'],
  cz5: ['#f1f4f8', '#22272c', '#bd3433'], zhuque: ['#f2f5f8', '#1a3863', '#2762a8'], lambda: ['#eaedf2', '#20242a', '#c43932'],
  mv: ['#46423e', '#1d1c1b', '#c23a32'], japan: ['#f0f3f7', '#22272f', '#c83632'], epsilon: ['#eff2f6', '#202630', '#d03134'],
  isro: ['#eef1f5', '#21262e', '#d96926'], pslv: ['#eef1f5', '#232830', '#c63b32'], blackarrow: ['#eceff4', '#181b1e', '#c93832'],
  shavit: ['#eef1f5', '#1a1e23', '#1f4987'], safir: ['#eef1f5', '#1c2025', '#1f5a9e'], unha: ['#edf0f5', '#1c2024', '#c33335'],
  naro: ['#e8ecf2', '#1b2026', '#244f8a'], nuri: ['#eef1f5', '#1f242c', '#24508f'], taiwan: ['#eef1f5', '#20252d', '#c83a36'],
};

/* 回傳 {svg,w,h};s 為每公尺像素。 */
function rocketSvg(r, s, opt = {}) {
  const hi = opt.hi == null ? -1 : opt.hi;
  const stages = r.stages || [];
  const nb = stages.length;
  const skin = RK_SKIN[r.id] || { scheme: 'longmarch', nose: r.nose || 'fairing' };
  const palette = RK_PAL[skin.scheme] || [r.colors?.[0] || '#e8edf4', r.colors?.[1] || '#20242a', r.colors?.[2] || '#c0392b'];
  const [bodyColor, ink, accent] = palette;
  const booster = r.boosters;

  const mainD = stages[0]?.d || r.d || 0.4;
  const maxStageD = Math.max(...stages.map((st) => st.d || 0), mainD);
  const totalH = Math.max(r.h || stages.reduce((a, x) => a + x.h, 0), 1);
  const noseH = Math.max(0, Math.min(r.nose_h || totalH * 0.1, totalH * 0.34));
  const topStage = stages[nb - 1] || { d: mainD };
  const fairingMeters = skin.fairingD || r.fairing_d || topStage.d || mainD;

  const stageValues = skin.stageHeights || stages.map((st) => st.h || 0);
  const stageBase = skin.scheme === 'shuttle' ? 0 : Math.min(totalH * 0.055, Math.max(0.45, Math.min(1.4, mainD * 0.17)));
  const bodyH = skin.stageHeights ? stageValues.reduce((a, h) => a + h, 0) : Math.max(0.2, totalH - noseH);
  const effNoseH = Math.max(0.2, totalH - bodyH);
  const stageTotal = stageValues.reduce((a, h) => a + h, 0) || bodyH;
  const stageHeights = stageValues.map((h) => (h * Math.max(0.1, bodyH - stageBase)) / stageTotal);

  // 預先精確計算所有橫向突出物跨度（公尺），保證任何尾翼、助推器、槌頭整流罩、柵格翼與高亮框 0% 裁切
  const bdM = booster ? booster.d || mainD * 0.3 : 0;
  const boosterSpan = booster && skin.scheme !== 'shuttle'
    ? mainD + bdM * (skin.energiaPairs ? 3.2 : skin.boosterType === 'korolev' ? 2.25 : 2.12)
    : 0;
  const clusterSpan = skin.clusteredStage != null ? (skin.saturnIB ? 2.67 + 1.78 * 2 : 4.15 + 1.6 * 2) * 1.05 : 0;
  const finSpan = skin.fins ? mainD + skin.fins.span * 2.15 : 0;
  const extraSpan = Math.max(
    skin.saturnIB ? mainD * 1.44 : 0,
    skin.saturnV ? mainD * 1.24 : 0,
    skin.atlasSkirt ? mainD * 1.56 : 0,
    skin.gridFins || skin.landingGear ? mainD * 1.32 : 0,
    skin.skirtColor ? mainD * 1.20 : 0,
    r.id === 'space-shuttle' ? 24.4 : 0,
    r.id === 'starship' ? 18.6 : 0
  );
  const span = Math.max(maxStageD * 1.06, fairingMeters * 1.06, boosterSpan, clusterSpan, finSpan, extraSpan);

  // padTop=3, padBot=9 (合計 12px) 讓排排站最高火箭與 .rk-fig (maxH*s+12) 嚴絲合縫，且 Y(0) 精準落在 .rk-ground (0 m) 線！
  const padX = Math.max(2.6, s * 0.22);
  const padTop = 3;
  const padBot = 9;
  const W = Math.max(span * s + padX * 2, 16);
  const H = totalH * s + padTop + padBot;
  const cx = W / 2;
  const base = H - padBot;
  const X = (m) => cx + m * s;
  const Y = (m) => base - m * s;
  const opOf = (idx) => (hi < 0 || hi === idx ? 1 : 0.22);
  // 可點擊熱區(px,畫面座標)與各部位代表色:給圖鑑做「點火箭本體 ⇄ 分節卡」雙向連動
  const hits = [];
  const hit = (i, x1, y1, x2, y2) => hits.push({ i, x1: Math.min(x1, x2), y1: Math.min(y1, y2), x2: Math.max(x1, x2), y2: Math.max(y1, y2) });
  const FAIR = nb + 1;

  const uid = 'rk' + String(r.id).replace(/[^a-z0-9]/gi, '') + (opt.uid || '');
  const defs = [];
  const shapes = [];
  let curOp = 1;

  const grad = (id, color, material = skin.material || 'matte') => {
    const stops = material === 'metal'
      ? [['0', -0.44], ['.14', -0.14], ['.26', 0.44], ['.38', -0.15], ['.60', 0.14], ['.74', 0.48], ['.85', -0.14], ['1', -0.46]]
      : material === 'carbon'
        ? [['0', -0.52], ['.18', -0.28], ['.34', -0.04], ['.46', 0.16], ['.60', -0.08], ['.80', -0.26], ['1', -0.54]]
        : [['0', -0.30], ['.18', -0.09], ['.36', 0.18], ['.50', 0.24], ['.68', 0.06], ['.84', -0.13], ['1', -0.34]];
    defs.push(`<linearGradient id="${id}" x1="0" x2="1">${stops.map(([at, k]) => `<stop offset="${at}" stop-color="${RKS.shade(color, k)}"/>`).join('')}</linearGradient>`);
  };
  const withOp = (extra, mult = 1) => {
    const o = +(curOp * mult).toFixed(3);
    return o >= 0.999 ? extra : `opacity="${o}" ${extra}`.trim();
  };
  const path = (d, fill, extra = '', mult = 1) => shapes.push(`<path d="${d}" fill="${fill}" ${withOp(extra, mult)}/>`);
  const rect = (x, y, w, h, fill, extra = '', mult = 1) => shapes.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(0.25, w).toFixed(2)}" height="${Math.max(0.25, h).toFixed(2)}" fill="${fill}" ${withOp(extra, mult)}/>`);
  const line = (x1, y1, x2, y2, color, width = 0.45, extra = '', mult = 1) => shapes.push(`<path d="M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${Math.max(0.24, width).toFixed(2)}" ${withOp(extra, mult)}/>`);
  const shell = (x, yTop, yBot, topD, botD, fill, strokeCol = RKS.shade(ink, 0.24)) => {
    const wt = topD * s, wb = botD * s, xt = x - wt / 2, xb = x - wb / 2;
    path(`M${xt.toFixed(2)} ${yTop.toFixed(2)}L${(xt + wt).toFixed(2)} ${yTop.toFixed(2)}L${(xb + wb).toFixed(2)} ${yBot.toFixed(2)}L${xb.toFixed(2)} ${yBot.toFixed(2)}Z`, fill, `stroke="${strokeCol}" stroke-width="${Math.max(0.22, s * 0.024).toFixed(2)}"`);
  };
  const drawTruss = (yTop, yBot, topW, botW, bars = 4, col = '#7b848f') => {
    const h = yBot - yTop;
    if (h < 1.1) return;
    rect(cx - (topW + botW) * 0.25, yTop, (topW + botW) * 0.5, h, '#10141b', '', 0.72);
    const sw = Math.max(0.28, s * 0.036);
    for (let k = 0; k < bars; k++) {
      const x1t = cx - topW / 2 + (topW * k) / bars, x2t = cx - topW / 2 + (topW * (k + 1)) / bars;
      const x1b = cx - botW / 2 + (botW * k) / bars, x2b = cx - botW / 2 + (botW * (k + 1)) / bars;
      line(x1t, yTop, x2b, yBot, col, sw);
      line(x2t, yTop, x1b, yBot, col, sw);
    }
    line(cx - topW / 2, yTop, cx + topW / 2, yTop, RKS.shade(col, -0.2), sw * 1.1);
    line(cx - botW / 2, yBot, cx + botW / 2, yBot, RKS.shade(col, -0.2), sw * 1.1);
  };
  const drawBell = (x, yTop, yBot, wPx, fillCol = RKS.shade(ink, -0.04), rimCol = '#5c636b') => {
    const h = Math.max(0.6, yBot - yTop);
    path(`M${(x - wPx * 0.29).toFixed(2)} ${yTop.toFixed(2)}Q${(x - wPx * 0.48).toFixed(2)} ${(yTop + h * 0.55).toFixed(2)} ${(x - wPx * 0.5).toFixed(2)} ${yBot.toFixed(2)}L${(x + wPx * 0.5).toFixed(2)} ${yBot.toFixed(2)}Q${(x + wPx * 0.48).toFixed(2)} ${(yTop + h * 0.55).toFixed(2)} ${(x + wPx * 0.29).toFixed(2)} ${yTop.toFixed(2)}Z`, fillCol, `stroke="#090b0f" stroke-width="${Math.max(0.25, s * 0.022).toFixed(2)}"`);
    if (wPx > 2.4) line(x - wPx * 0.42, yTop + h * 0.68, x + wPx * 0.42, yTop + h * 0.68, rimCol, Math.max(0.24, s * 0.022));
  };

  // ── 1. 計算側掛助推器 3D 對稱環形座標，拆分為「芯級後方 (z <= 0)」與「芯級前方 (z > 0)」兩層 ──
  const backBoosters = [], frontBoosters = [];
  let bCfg = null;
  if (booster && skin.scheme !== 'shuttle') {
    const fullH = Math.min(booster.h || totalH * 0.35, totalH * 0.92);
    const bd = booster.d || mainD * 0.3;
    const noseM = Math.min(booster.nose || fullH * 0.1, fullH * 0.22);
    const bBase = Math.min(stageBase * 0.78, fullH * 0.06);
    const tubeH = Math.max(bBase + 0.2, fullH - noseM);
    const color = skin.boosterColor || bodyColor;
    const n = Math.max(1, Math.round(booster.n || 2));
    const radial = mainD / 2 + bd / 2;
    grad(uid + 'b', color);
    if (skin.boosterTipColor) grad(uid + 'bt', skin.boosterTipColor);
    bCfg = { fullH, bd, noseM, bBase, tubeH, color, n, radial, id: uid + 'b' };

    const pts = [];
    if (skin.energiaPairs) {
      // 能源號：左右各兩具天頂號助推器成對並排掛載 (2+2 Pairs)
      for (const sgn of [-1, 1]) {
        pts.push({ xM: sgn * (radial + bd * 0.42), z: -0.25, side: sgn });
        pts.push({ xM: sgn * (radial - bd * 0.12), z: 0.65, side: sgn });
      }
    } else if (n === 2) {
      pts.push({ xM: -radial, z: 0, side: -1 }, { xM: radial, z: 0, side: 1 });
    } else if (n === 4) {
      // 十字四助推器：左右兩枚 + 正後方一枚(被遮擋) + 正前方一枚(疊於芯級正中！)
      pts.push({ xM: -radial, z: 0, side: -1 }, { xM: radial, z: 0, side: 1 }, { xM: 0, z: 1, side: 0 });
    } else {
      // 奇數或 6 / 9 枚助推器：以視線正前方 θ=0 為對稱軸 (x = sin θ, z = cos θ)，保證左右 100% 鏡像對稱！
      for (let i = 0; i < n; i++) {
        const th = (2 * Math.PI * i) / n;
        const xM = radial * Math.sin(th), z = Math.cos(th);
        if (z < -0.75 && Math.abs(xM) < mainD * 0.36) continue; // 完全躲在芯級正後方不需重複繪製
        pts.push({ xM, z, side: Math.abs(xM) < 0.04 ? 0 : Math.sign(xM) });
      }
    }
    for (const p of pts) (p.z > 0.15 ? frontBoosters : backBoosters).push(p);
    backBoosters.sort((a, b) => a.z - b.z);
    frontBoosters.sort((a, b) => a.z - b.z);
  }

  const renderBooster = (p) => {
    const { fullH, bd, bBase, tubeH, radial, id } = bCfg;
    curOp = opOf(nb);
    const half = (bd * s) / 2;
    const topY = Y(fullH), bodyTopY = Y(tubeH), botY = Y(bBase), y0 = Y(0);
    const strokeC = p.z > 0.15 ? RKS.shade(ink, -0.08) : RKS.shade(ink, 0.22);
    const sw = Math.max(0.24, s * (p.z > 0.15 ? 0.03 : 0.024));
    let boxX1, boxX2;

    if (skin.boosterType === 'korolev') {
      // 科羅廖夫 R-7 圓錐楔形助推器：內牆緊貼芯級，外牆斜切收斂至尖點！
      if (p.side === 0) {
        // 正前方第 3 枚可見助推器：對稱尖錐立於芯級正中央
        const tipW = half * 0.16;
        path(`M${(cx - tipW).toFixed(2)} ${bodyTopY.toFixed(2)}L${cx.toFixed(2)} ${topY.toFixed(2)}L${(cx + tipW).toFixed(2)} ${bodyTopY.toFixed(2)}Z`, skin.boosterTipColor ? `url(#${uid}bt)` : `url(#${id})`, `stroke="${strokeC}" stroke-width="${sw.toFixed(2)}"`);
        path(`M${(cx - tipW).toFixed(2)} ${bodyTopY.toFixed(2)}L${(cx + tipW).toFixed(2)} ${bodyTopY.toFixed(2)}L${(cx + half * 0.94).toFixed(2)} ${botY.toFixed(2)}L${(cx - half * 0.94).toFixed(2)} ${botY.toFixed(2)}Z`, `url(#${id})`, `stroke="${strokeC}" stroke-width="${sw.toFixed(2)}"`);
        boxX1 = cx - half; boxX2 = cx + half;
      } else {
        const sgn = p.side;
        const inTop = X(sgn * mainD * 0.45), inBot = X(sgn * mainD * 0.41);
        const outBot = X(sgn * (mainD * 0.44 + bd)), outMid = X(sgn * (mainD * 0.45 + bd * 0.22));
        const tipX = X(sgn * (mainD * 0.46 + bd * 0.05));
        path(`M${inTop.toFixed(2)} ${topY.toFixed(2)}L${tipX.toFixed(2)} ${topY.toFixed(2)}L${outMid.toFixed(2)} ${bodyTopY.toFixed(2)}L${inTop.toFixed(2)} ${bodyTopY.toFixed(2)}Z`, skin.boosterTipColor ? `url(#${uid}bt)` : `url(#${id})`, `stroke="${strokeC}" stroke-width="${sw.toFixed(2)}"`);
        path(`M${inTop.toFixed(2)} ${bodyTopY.toFixed(2)}L${outMid.toFixed(2)} ${bodyTopY.toFixed(2)}L${outBot.toFixed(2)} ${botY.toFixed(2)}L${inBot.toFixed(2)} ${botY.toFixed(2)}Z`, `url(#${id})`, `stroke="${strokeC}" stroke-width="${sw.toFixed(2)}"`);
        // R-7 助推器底部外側小三角形氣動穩定翼
        const finOut = outBot + sgn * Math.max(0.9, bd * s * 0.2);
        path(`M${outBot.toFixed(2)} ${Y(bBase + 2.4).toFixed(2)}L${finOut.toFixed(2)} ${Y(bBase + 0.15).toFixed(2)}L${outBot.toFixed(2)} ${botY.toFixed(2)}Z`, skin.boosterTipColor || '#c84b31', `stroke="${strokeC}" stroke-width="${(sw * 0.8).toFixed(2)}"`);
        boxX1 = Math.min(inBot, finOut); boxX2 = Math.max(inBot, finOut);
      }
      const nCx = p.side === 0 ? cx : X(p.side * (mainD * 0.43 + bd * 0.48));
      for (const q of [-0.45, 0.45]) drawBell(nCx + q * half * 0.55, botY, y0, half * 0.44);
    } else {
      // 垂直圓柱助推器（slanted 為非對稱向內斜切鼻錐，筒身仍保持垂直並掛接連桿！）
      const xC = X(p.xM);
      shell(xC, bodyTopY, botY, bd * 0.98, bd, `url(#${id})`, strokeC);
      const tipShift = skin.boosterType === 'slanted' && p.side !== 0 ? -p.side * half * 0.62 : 0;
      const tipX = xC + tipShift;
      path(`M${(xC - half * 0.98).toFixed(2)} ${bodyTopY.toFixed(2)}Q${(xC - half * 0.92).toFixed(2)} ${(topY + (bodyTopY - topY) * 0.34).toFixed(2)} ${tipX.toFixed(2)} ${topY.toFixed(2)}Q${(xC + half * 0.92).toFixed(2)} ${(topY + (bodyTopY - topY) * 0.34).toFixed(2)} ${(xC + half * 0.98).toFixed(2)} ${bodyTopY.toFixed(2)}Z`, `url(#${id})`, `stroke="${strokeC}" stroke-width="${sw.toFixed(2)}"`);
      // 連接主芯級的結構連桿
      if (p.side !== 0 && Math.abs(p.xM) >= radial * 0.7 && fullH > 8) {
        const xCore = X(p.side * mainD * 0.49), xIn = xC - p.side * half * 0.96;
        for (const f of [0.22, 0.78]) line(xCore, Y(bBase + (tubeH - bBase) * f), xIn, Y(bBase + (tubeH - bBase) * f), '#6e7680', Math.max(0.4, s * 0.055));
      }
      if (skin.boosterBand) {
        rect(xC - half * 0.97, Y(bBase + (tubeH - bBase) * 0.86), half * 1.94, Math.max(0.9, s * 0.35), skin.boosterBand);
        rect(xC - half * 0.97, Y(bBase + (tubeH - bBase) * 0.14), half * 1.94, Math.max(0.8, s * 0.28), skin.boosterBand);
      }
      if (r.id === 'sls') {
        for (const m of [12, 22, 32, 42]) if (m < tubeH) line(xC - half * 0.94, Y(m), xC + half * 0.94, Y(m), '#59616a', Math.max(0.28, s * 0.028), '', 0.75);
        const checkM = Math.min(tubeH - 1, 39), cy = Y(checkM), ch = Math.max(1, s * 0.72), cells = 8;
        for (let k = 0; k < cells; k++) rect(xC - half * 0.96 + k * ((half * 1.92) / cells), cy, (half * 1.92) / cells, ch, k % 2 ? '#f1f3f5' : '#171a1e', '', 0.9);
        rect(xC - half * 0.96, Y(Math.min(tubeH - 1, 36)), half * 1.92, Math.max(0.8, s * 0.24), '#b33b35');
      }
      if (skin.boosterLegs && p.side !== 0) {
        const lx = xC + p.side * half * 0.55;
        path(`M${(xC + p.side * half * 0.2).toFixed(2)} ${Y(8.2).toFixed(2)}L${(lx + p.side * half * 0.35).toFixed(2)} ${botY.toFixed(2)}L${(lx + p.side * half * 0.12).toFixed(2)} ${botY.toFixed(2)}L${xC.toFixed(2)} ${Y(8.2).toFixed(2)}Z`, '#181c22');
      }
      // 助推器噴嘴嚴格收於 [botY, Y(0)] 內，絕不超出基線！
      const bNoz = bd >= 3.3 && r.id !== 'sls' && r.id !== 'ariane-5' && r.id !== 'ariane-6' && r.id !== 'lvm3' ? 2 : 1;
      if (bNoz === 2) {
        for (const q of [-0.44, 0.44]) drawBell(xC + q * half * 0.52, botY, y0, half * 0.52);
      } else {
        drawBell(xC, botY, y0, half * 0.92);
      }
      boxX1 = xC - half * 1.06; boxX2 = xC + half * 1.06;
    }
    if (hi === nb) rect(boxX1, topY, boxX2 - boxX1, y0 - topY, 'none', `stroke="#ffd54f" stroke-width="1.35" rx="1.2"`);
    hit(nb, boxX1, topY, boxX2, y0);
  };

  for (const p of backBoosters) renderBooster(p);

  // ── 2. 主芯級各節繪製（含並聯燃料槽、錐形轉接段、鏤空交叉桁架、真實焊縫線） ──
  let bottomM = stageBase;
  const centers = [];
  const openSet = new Set(skin.openTruss || []);

  for (let i = 0; i < nb; i++) {
    curOp = opOf(i);
    const st = stages[i];
    const sh = stageHeights[i];
    const topM = bottomM + sh;
    const width = skin.extD?.[i] || st.d || mainD;
    const prevD = i > 0 ? skin.extD?.[i - 1] || stages[i - 1].d || mainD : width;
    const nextD = i < nb - 1 ? skin.extD?.[i + 1] || stages[i + 1].d || width : (skin.taper ? Math.min(width * 0.62, 2.6) : width);
    const topY = Y(topM), botY = Y(bottomM);
    const col = skin.stageColors?.[i] || (i === 0 ? bodyColor : RKS.shade(bodyColor, i * 0.03 - 0.03));
    const id = uid + 's' + i;
    grad(id, col);

    // 若本節底部設有鏤空級間桁架 (openTruss)，將本節底部留出桁架高度
    const trussM = openSet.has(i) ? Math.min(sh * 0.24, Math.max(1.2, prevD * 0.38)) : 0;
    const bodyBotY = Y(bottomM + trussM);
    if (trussM > 0) drawTruss(bodyBotY, botY, width * s, prevD * s, Math.max(3, Math.round(prevD * 1.2)));

    const adapterM = !skin.taper && i < nb - 1 && width > nextD * 1.02 ? Math.min(sh * 0.18, Math.max(0.7, (width - nextD) * 0.55)) : 0;
    const cylTopY = topY + adapterM * s;

    if (skin.clusteredStage === i) {
      // 質子號（6 外掛槽圍繞 4.15m 芯級）與農神一B號（8 具紅石/朱比特槽並聯）
      const coreD = skin.saturnIB ? 2.67 : 4.15;
      const tankD = skin.saturnIB ? 1.78 : 1.6;
      const offset = (coreD + tankD) / 2;
      const tid = id + 't';
      grad(tid, skin.saturnIB ? '#1c2026' : RKS.shade(col, -0.04));
      for (const side of [-1, 1]) {
        shell(X(side * offset), cylTopY, bodyBotY, tankD * 0.96, tankD, skin.saturnIB ? `url(#${tid})` : `url(#${id})`);
        if (skin.saturnIB) shell(X(side * offset * 0.52), cylTopY, bodyBotY, tankD * 0.92, tankD * 0.94, `url(#${id})`);
      }
      shell(cx, cylTopY, bodyBotY, coreD, coreD, `url(#${id})`);
      if (adapterM > 0.05) {
        const aid = id + 'a';
        grad(aid, RKS.shade(col, -0.14));
        shell(cx, topY, cylTopY, nextD, coreD + tankD * 2, `url(#${aid})`);
      }
    } else {
      const topShellD = skin.taper ? nextD : width;
      shell(cx, cylTopY, bodyBotY, topShellD, width, `url(#${id})`);
      if (adapterM > 0.05) {
        const aid = id + 'a';
        grad(aid, RKS.shade(col, -0.12));
        shell(cx, topY, cylTopY, nextD, width, `url(#${aid})`);
      }
    }

    // 日本 H-IIA / H-IIB / H3 橘色泡棉燃料槽頭尾的白色結構裙段
    if (skin.whiteSkirts && i === 0) {
      const wid = id + 'w';
      grad(wid, '#eef1f6');
      const skTop = Math.min(sh * 0.11, 3.2), skBot = Math.min(sh * 0.09, 2.6);
      shell(cx, cylTopY, cylTopY + skTop * s, width, width, `url(#${wid})`);
      shell(cx, bodyBotY - skBot * s, bodyBotY, width, width, `url(#${wid})`);
    }

    // 細緻航太金屬縱向高光線與圓周結構焊縫線（取代舊版突兀的粗色假領口）
    const midD = skin.taper ? (width + nextD) * 0.5 : width;
    line(X(-midD * 0.26), cylTopY, X(-width * 0.26), bodyBotY, RKS.shade(col, 0.38), Math.max(0.28, s * 0.04), '', 0.7);
    line(cx - width * s * 0.49, bodyBotY, cx + width * s * 0.49, bodyBotY, RKS.shade(ink, 0.25), Math.max(0.3, s * 0.03), '', 0.75);

    {
      const ownsNose = (skin.topIsCraft || ['starship', 'dome', 'energia'].includes(skin.nose || r.nose)) && i === nb - 1;
      const hiTopY = ownsNose ? Y(totalH) : topY;
      const boxW = Math.max(width, skin.clusteredStage === i ? (skin.saturnIB ? 6.3 : 7.4) : width, r.id === 'starship' && i === 1 ? 17.8 : 0) * s * 1.07;
      if (hi === i && skin.scheme !== 'shuttle') rect(cx - boxW / 2, hiTopY - 0.8, boxW, botY - hiTopY + 1.6, 'none', `stroke="#ffd54f" stroke-width="1.5" rx="1.4"`);
      if (skin.scheme !== 'shuttle') hit(i, cx - boxW / 2, hiTopY, cx + boxW / 2, i === 0 ? Y(0) : botY);
    }
    centers.push({ topM, bottomM, width, nextD, st });
    bottomM = topM;
  }

  // ── 3. 主芯級專屬歷史結構細節（全部綁定對應節數 curOp） ──
  if (centers[0]) {
    const first = centers[0], w0 = first.width * s;
    curOp = opOf(0);

    // 水星-宇宙神 (Atlas LV-3B) 經典「一節半」氣球燃料槽底部雙助推引擎流線寬尾裙
    if (skin.atlasSkirt) {
      const skTopY = Y(first.bottomM + Math.min(5.6, (first.topM - first.bottomM) * 0.24));
      const skBotY = Y(first.bottomM);
      const skId = uid + 'ask';
      grad(skId, '#b9c1ca', 'metal');
      path(`M${(cx - w0 * 0.5).toFixed(2)} ${skTopY.toFixed(2)}Q${(cx - w0 * 0.74).toFixed(2)} ${(skTopY + (skBotY - skTopY) * 0.45).toFixed(2)} ${(cx - w0 * 0.72).toFixed(2)} ${skBotY.toFixed(2)}L${(cx + w0 * 0.72).toFixed(2)} ${skBotY.toFixed(2)}Q${(cx + w0 * 0.74).toFixed(2)} ${(skTopY + (skBotY - skTopY) * 0.45).toFixed(2)} ${(cx + w0 * 0.5).toFixed(2)} ${skTopY.toFixed(2)}Z`, `url(#${skId})`, `stroke="${RKS.shade(ink, 0.22)}" stroke-width="${Math.max(0.25, s * 0.025).toFixed(2)}"`);
      line(cx - w0 * 0.24, skTopY + (skBotY - skTopY) * 0.18, cx - w0 * 0.28, skBotY, '#5b636c', Math.max(0.3, s * 0.03));
      line(cx + w0 * 0.24, skTopY + (skBotY - skTopY) * 0.18, cx + w0 * 0.28, skBotY, '#5b636c', Math.max(0.3, s * 0.03));
    }

    // 農神五號 (Saturn V)：S-IC 黑色翼罩/十字條紋、USA 紅字縱線、S-IC/S-II 與 S-II/S-IVB 經典黑白環
    if (skin.saturnV) {
      const sc = first.bottomM, st = first.topM;
      rect(cx - w0 * 0.5, Y(Math.min(sc + 3.2, st)), w0, Math.max(1, s * 3.2), '#171a1f');
      for (const side of [-1, 1]) {
        // S-IC 底部四片小型梯形穩定翼整流罩
        path(`M${(cx + side * w0 * 0.49).toFixed(2)} ${Y(sc + 4.4).toFixed(2)}L${(cx + side * w0 * 0.60).toFixed(2)} ${Y(sc + 1.4).toFixed(2)}L${(cx + side * w0 * 0.60).toFixed(2)} ${Y(sc).toFixed(2)}L${(cx + side * w0 * 0.49).toFixed(2)} ${Y(sc).toFixed(2)}Z`, '#1b1f25');
        for (const h of [sc + 7.5, sc + 13.5]) if (h < st - 3) rect(cx + (side < 0 ? -w0 * 0.44 : w0 * 0.22), Y(h + 4.5), w0 * 0.22, s * 4.5, '#171a1f');
      }
      // S-IC 頂部黑白級間環與中央紅色 USA 標誌線
      rect(cx - w0 * 0.5, Y(st), w0, Math.max(1, s * 3.8), '#171a1f');
      line(cx, Y(sc + 16), cx, Y(sc + 27), '#c6332f', Math.max(0.5, s * 0.22));
      if (centers[1]) {
        curOp = opOf(1);
        const sw = centers[1].width * s, s2b = centers[1].bottomM, s2t = centers[1].topM;
        for (let k = 0; k < 8; k++) rect(cx - sw * 0.5 + (k * sw) / 8, Y(s2b + 2.2), sw / 8, Math.max(1, s * 2.2), k % 2 ? '#f3f5f8' : '#171a1f');
        rect(cx - sw * 0.5, Y(s2t), sw, Math.max(0.9, s * 2.4), '#171a1f');
      }
      if (centers[2]) {
        curOp = opOf(2);
        const tw = centers[2].width * s;
        rect(cx - tw * 0.5, Y(centers[2].topM), tw, Math.max(0.8, s * 1.1), '#171a1f');
      }
    }

    // 農神一B號 (Saturn IB)：S-IB 底部八片黑色梯形穩定翼（完全收在 span 內不裁切）
    if (skin.saturnIB) {
      curOp = opOf(0);
      const bM = first.bottomM;
      for (const side of [-1, 1]) {
        path(`M${(cx + side * w0 * 0.47).toFixed(2)} ${Y(bM + 4.8).toFixed(2)}L${(cx + side * w0 * 0.69).toFixed(2)} ${Y(bM + 1.1).toFixed(2)}L${(cx + side * w0 * 0.67).toFixed(2)} ${Y(bM).toFixed(2)}L${(cx + side * w0 * 0.46).toFixed(2)} ${Y(bM).toFixed(2)}Z`, '#181c22');
      }
    }

    // SLS 外儲箱級間縱肋紋 (Intertank ribbing)
    if (skin.intertank && skin.scheme !== 'shuttle') {
      curOp = opOf(0);
      for (const m of [22, 51]) {
        if (m > first.bottomM + 2 && m < first.topM - 2) {
          rect(cx - w0 * 0.5, Y(m + 2.4), w0, Math.max(1, s * 2.4), '#b65b20');
          for (let g = -3; g <= 3; g++) line(cx + (w0 * g) / 8, Y(m + 2.4), cx + (w0 * g) / 8, Y(m), '#8c4316', Math.max(0.24, s * 0.025));
        }
      }
    }

    // New Glenn 深藍可回收尾裙與邊條翼 (Strakes)
    if (skin.skirtColor) {
      curOp = opOf(0);
      const skH = Math.min(10.5, first.topM - first.bottomM);
      const skId = uid + 'ng';
      grad(skId, skin.skirtColor);
      shell(cx, Y(first.bottomM + skH), Y(first.bottomM), first.width * 1.0, first.width * 1.08, `url(#${skId})`);
      for (const side of [-1, 1]) {
        path(`M${(cx + side * w0 * 0.5).toFixed(2)} ${Y(first.bottomM + 26).toFixed(2)}L${(cx + side * w0 * 0.58).toFixed(2)} ${Y(first.bottomM + 22).toFixed(2)}L${(cx + side * w0 * 0.58).toFixed(2)} ${Y(first.bottomM + 12).toFixed(2)}L${(cx + side * w0 * 0.5).toFixed(2)} ${Y(first.bottomM + 10).toFixed(2)}Z`, skin.skirtColor);
      }
    }

    // Falcon 9 / Falcon Heavy 黑色碳纖維級間段、鈦合金柵格翼與緊貼收折著陸腿
    if (skin.blackInterstage) {
      curOp = opOf(0);
      const joint = first.topM, low = Math.max(first.bottomM + 2, joint - 4.6);
      const bid = uid + 'bi';
      grad(bid, '#1c2026', 'carbon');
      shell(cx, Y(joint), Y(low), first.width, first.width, `url(#${bid})`);
      if (skin.gridFins) {
        const yy = Y(joint - 0.7), gw = Math.max(1.1, w0 * 0.14), gh = Math.max(1.1, s * 1.15);
        for (const side of [-1, 1]) {
          const gx = side < 0 ? cx - w0 * 0.5 - gw : cx + w0 * 0.5;
          rect(gx, yy, gw, gh, '#2e343c', `stroke="#8c949e" stroke-width="${Math.max(0.24, s * 0.024).toFixed(2)}"`);
          line(gx + gw * 0.5, yy, gx + gw * 0.5, yy + gh, '#9ba3ad', Math.max(0.2, s * 0.018));
          line(gx, yy + gh * 0.5, gx + gw, yy + gh * 0.5, '#9ba3ad', Math.max(0.2, s * 0.018));
        }
      }
    }
    if (skin.landingGear) {
      curOp = opOf(0);
      const yTopL = Y(first.bottomM + Math.min(8.4, (first.topM - first.bottomM) * 0.22));
      const yBotL = Y(first.bottomM);
      for (const side of [-1, 1]) {
        path(`M${(cx + side * w0 * 0.34).toFixed(2)} ${yTopL.toFixed(2)}L${(cx + side * w0 * 0.50).toFixed(2)} ${(yTopL + (yBotL - yTopL) * 0.18).toFixed(2)}L${(cx + side * w0 * 0.56).toFixed(2)} ${yBotL.toFixed(2)}L${(cx + side * w0 * 0.36).toFixed(2)} ${yBotL.toFixed(2)}Z`, '#181c22', `stroke="#4d555e" stroke-width="${Math.max(0.24, s * 0.02).toFixed(2)}"`);
      }
      path(`M${(cx - w0 * 0.05).toFixed(2)} ${yTopL.toFixed(2)}L${(cx + w0 * 0.05).toFixed(2)} ${yTopL.toFixed(2)}L${(cx + w0 * 0.08).toFixed(2)} ${yBotL.toFixed(2)}L${(cx - w0 * 0.08).toFixed(2)} ${yBotL.toFixed(2)}Z`, '#1e232a');
    }

    // 真實有穩定尾翼的 8 款火箭（紅石、朱諾一號、鑽石 A、Lambda-4S、SLV-3、使者號、台灣探空、HTTP-3A）
    if (skin.fins) {
      curOp = opOf(0);
      const { span: fSpan, h: fH, drop, color: fCol, upper } = skin.fins;
      const drawFinPair = (baseM, bodyW, scale = 1) => {
        const yRootTop = Y(baseM + fH * scale);
        const yRootBot = Y(Math.max(0.08, baseM));
        const yTipTop = Y(Math.max(0.18, baseM + fH * scale * 0.42));
        const yTipBot = Y(Math.max(0.04, baseM - Math.min(drop * scale, baseM - 0.04)));
        const xRoot = (bodyW * s) / 2;
        const xTip = xRoot + fSpan * scale * s;
        for (const side of [-1, 1]) {
          path(`M${(cx + side * xRoot).toFixed(2)} ${yRootTop.toFixed(2)}L${(cx + side * xTip).toFixed(2)} ${yTipTop.toFixed(2)}L${(cx + side * xTip).toFixed(2)} ${yTipBot.toFixed(2)}L${(cx + side * xRoot).toFixed(2)} ${yRootBot.toFixed(2)}Z`, fCol, `stroke="${RKS.shade(ink, 0.15)}" stroke-width="${Math.max(0.24, s * 0.022).toFixed(2)}"`);
        }
      };
      drawFinPair(first.bottomM, first.width, 1);
      if (upper && centers[1]) {
        curOp = opOf(1);
        drawFinPair(centers[1].bottomM, centers[1].width, 0.65);
      }
    }
  }

  // ── 4. 已核對的真實塗裝色帶 (stripes) 與測距滾轉棋盤格 (checks) ──
  for (const [ratio, thickM, col] of skin.stripes || []) {
    const m = stageBase + (bodyH - stageBase) * ratio;
    const idx = centers.findIndex((c) => m >= c.bottomM - 0.05 && m <= c.topM + 0.05);
    const seg = centers[idx >= 0 ? idx : 0];
    if (!seg) continue;
    curOp = opOf(idx >= 0 ? idx : 0);
    const t = (m - seg.bottomM) / Math.max(0.1, seg.topM - seg.bottomM);
    const curW = (skin.taper ? seg.width * (1 - t) + seg.nextD * t : seg.width) * s;
    const hPx = Math.max(0.9, thickM * s);
    rect(cx - curW * 0.495, Y(m) - hPx / 2, curW * 0.99, hPx, col, '', 0.92);
  }
  for (const [ratio, thickM] of skin.checks || []) {
    const m = stageBase + (bodyH - stageBase) * ratio;
    const idx = centers.findIndex((c) => m >= c.bottomM && m <= c.topM);
    const seg = centers[idx >= 0 ? idx : 0];
    if (!seg) continue;
    curOp = opOf(idx >= 0 ? idx : 0);
    const curW = seg.width * s, hPx = Math.max(1.2, thickM * s), cells = 8;
    for (let j = 0; j < cells; j++) {
      rect(cx - curW * 0.495 + (j * curW * 0.99) / cells, Y(m) - hPx / 2, (curW * 0.99) / cells, hPx, j % 2 ? '#f2f4f7' : '#181b20');
    }
  }

  // ── 5. 主芯級底部噴嘴簇（依圓形引擎陣列的真實 2D 側視重疊投影繪製，嚴格位於 [Y(stageBase), Y(0)] 內） ──
  if (skin.scheme !== 'shuttle' && centers[0]) {
    curOp = opOf(0);
    const rawEng = String(stages[0]?.engines || '').replace(/[×x]\s*\d+\s*(節|stages)/gi, '');
    const matches = [...rawEng.matchAll(/[×x]\s*(\d+)/gi)];
    const engineN = skin.atlasSkirt ? 3 : matches.length ? Math.max(...matches.map((m) => +m[1])) : 1;
    const d0 = skin.clusteredStage === 0 ? (skin.saturnIB ? 5.8 : 6.8) : skin.atlasSkirt ? mainD * 1.35 : stages[0]?.d || mainD;
    // 圓形陣列側視可見噴嘴數：5 具十字見 3、8~9 具環列見 5、30~33 具雙環見 7
    const visN = engineN <= 3 ? engineN : engineN <= 5 ? 3 : engineN <= 12 ? 5 : 7;
    const yTop = Y(stageBase), yBot = Y(0);
    const skirtW = d0 * s * 0.92;
    if (skirtW > 5) rect(cx - skirtW / 2, yTop - Math.max(0.4, s * 0.14), skirtW, Math.max(0.6, s * 0.24), skin.darkSkirt ? '#161a20' : RKS.shade(ink, 0.08));

    const bellW = Math.min(d0 * 0.42, Math.max(0.32, (d0 / visN) * (visN === 1 ? 0.48 : 0.88))) * s;
    const spanPx = visN === 1 ? 0 : Math.min(d0 * s * 0.76, bellW * (visN - 1) * 0.82);
    // 先畫後排/兩側較暗噴嘴，再畫前排中央噴嘴，營造真實立體景深
    const order = Array.from({ length: visN }, (_, i) => i).sort((a, b) => Math.abs(b - (visN - 1) / 2) - Math.abs(a - (visN - 1) / 2));
    for (const i of order) {
      const frac = visN === 1 ? 0 : i / (visN - 1) - 0.5;
      const isFront = Math.abs(frac) < 0.28;
      drawBell(cx + frac * spanPx, yTop, yBot, bellW * (isFront ? 1.04 : 0.94), isFront ? '#2c323b' : '#181c22', isFront ? '#737c86' : '#4a5058');
    }
  }

  // ── 6. 前排助推器（z > 0，繪於主芯級前方，呈現真實 4 / 5 / 6 / 9 助推器環抱立體感！） ──
  for (const p of frontBoosters) renderBooster(p);

  // ── 7. 鼻錐 / 船尾錐槌頭整流罩 / 載人太空船 / 逃逸塔 / 太空梭軌道器 ──
  const top = Y(bodyH), nosePx = effNoseH * s, tip = Y(totalH);
  const topStageD = skin.extD?.[nb - 1] || topStage.d || mainD;
  const topW = (skin.taper ? Math.min(topStageD * 0.62, 2.6) : topStageD) * s;
  const nx = cx - topW / 2, right = cx + topW / 2;
  const fairing = skin.nose || r.nose || 'fairing';
  const fairingColor = skin.fairingColor || (['apollo', 'les', 'las'].includes(fairing) ? '#dfe4ea' : fairing === 'starship' ? '#c0c7cf' : bodyColor);
  const fairingD = fairingMeters * s, fairingX1 = cx - fairingD / 2, fairingX2 = cx + fairingD / 2;
  grad(uid + 'n', fairingColor);

  // 分節高亮時：若最上節本身就是「儀器艙與太空船/登月組合」(topIsCraft)，點最上節時整流罩/逃逸塔同步高亮；否則變暗以清楚區分上節頂端邊界
  const noseOwned = skin.topIsCraft || ['starship', 'dome', 'energia'].includes(fairing);
  curOp = hi < 0 ? 1 : (noseOwned ? hi === nb - 1 : hi === FAIR) ? 1 : 0.22;

  if (fairing === 'mercury' || fairing === 'gemini') {
    // 水星號 / 雙子星號：黑色鎳基合金瓦錐形返回艙（雙子星下方含白色設備轉接段；水星號頂端含小型紅色逃逸塔）
    const isMercury = fairing === 'mercury';
    if (!isMercury) {
      const adId = uid + 'ga';
      grad(adId, '#f0f3f7');
      const adTop = top - nosePx * 0.42;
      path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${(cx - topW * 0.40).toFixed(2)} ${adTop.toFixed(2)}L${(cx + topW * 0.40).toFixed(2)} ${adTop.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`, `url(#${adId})`, `stroke="${RKS.shade(ink, 0.2)}" stroke-width="${Math.max(0.25, s * 0.025).toFixed(2)}"`);
      path(`M${(cx - topW * 0.40).toFixed(2)} ${adTop.toFixed(2)}L${(cx - topW * 0.16).toFixed(2)} ${(tip + nosePx * 0.14).toFixed(2)}L${(cx - topW * 0.14).toFixed(2)} ${tip.toFixed(2)}L${(cx + topW * 0.14).toFixed(2)} ${tip.toFixed(2)}L${(cx + topW * 0.16).toFixed(2)} ${(tip + nosePx * 0.14).toFixed(2)}L${(cx + topW * 0.40).toFixed(2)} ${adTop.toFixed(2)}Z`, `url(#${uid}n)`, `stroke="#111419" stroke-width="${Math.max(0.25, s * 0.025).toFixed(2)}"`);
    } else {
      const capTop = top - nosePx * 0.46, cylTop = top - nosePx * 0.62;
      path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${(cx - topW * 0.19).toFixed(2)} ${capTop.toFixed(2)}L${(cx - topW * 0.19).toFixed(2)} ${cylTop.toFixed(2)}L${(cx + topW * 0.19).toFixed(2)} ${cylTop.toFixed(2)}L${(cx + topW * 0.19).toFixed(2)} ${capTop.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`, `url(#${uid}n)`, `stroke="#111419" stroke-width="${Math.max(0.25, s * 0.025).toFixed(2)}"`);
      // 水星號紅色桁架逃逸塔（嚴格收在 tip 內）
      const tw = Math.max(0.7, topW * 0.18), motorY = tip + nosePx * 0.16;
      line(cx - tw * 0.5, cylTop, cx - tw * 0.28, motorY, '#b6342e', Math.max(0.35, s * 0.05));
      line(cx + tw * 0.5, cylTop, cx + tw * 0.28, motorY, '#b6342e', Math.max(0.35, s * 0.05));
      line(cx - tw * 0.4, (cylTop + motorY) * 0.5, cx + tw * 0.4, (cylTop + motorY) * 0.5, '#b6342e', Math.max(0.3, s * 0.04));
      rect(cx - tw * 0.34, tip, tw * 0.68, Math.max(0.8, motorY - tip), '#c63830');
    }
  } else if (['capsule', 'apollo', 'les', 'las', 'vostok', 'soyuz', 'shenzhou', 'n1'].includes(fairing)) {
    const hasTower = ['les', 'las', 'soyuz', 'shenzhou', 'n1'].includes(fairing);
    const shroudW = ['soyuz', 'shenzhou'].includes(fairing) ? Math.max(topW * 1.18, fairingD) : topW;
    const sx1 = cx - shroudW / 2, sx2 = cx + shroudW / 2;
    const capTop = hasTower ? top - nosePx * 0.52 : tip;
    const neck = top - nosePx * 0.12;

    if (['soyuz', 'shenzhou'].includes(fairing)) {
      // 聯盟號 / 神舟載人整流罩：底部船尾斜切接上節、中段圓柱護罩（含橘色特徵環帶與折疊柵格翼）+ 頂部逃逸塔
      const barrelTop = top - nosePx * 0.44;
      path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${sx1.toFixed(2)} ${neck.toFixed(2)}L${sx1.toFixed(2)} ${barrelTop.toFixed(2)}L${(cx - shroudW * 0.22).toFixed(2)} ${capTop.toFixed(2)}L${(cx + shroudW * 0.22).toFixed(2)} ${capTop.toFixed(2)}L${sx2.toFixed(2)} ${barrelTop.toFixed(2)}L${sx2.toFixed(2)} ${neck.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`, `url(#${uid}n)`, `stroke="${RKS.shade(ink, 0.2)}" stroke-width="${Math.max(0.25, s * 0.025).toFixed(2)}"`);
      if (skin.fairingBand) rect(sx1, neck - Math.max(0.9, nosePx * 0.11), shroudW, Math.max(0.9, nosePx * 0.11), skin.fairingBand);
      for (const side of [-1, 1]) {
        const fw = Math.max(0.8, shroudW * 0.12), fh = Math.max(1, nosePx * 0.12);
        rect(side < 0 ? sx1 - fw : sx2, barrelTop + fh * 0.3, fw, fh, '#d4d9df', `stroke="${RKS.shade(ink, 0.2)}" stroke-width="0.3"`);
      }
    } else if (fairing === 'vostok') {
      // 東方號 / 上升號圓頂整流罩（無外露逃逸塔）
      const barrelTop = top - nosePx * 0.54;
      path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${nx.toFixed(2)} ${barrelTop.toFixed(2)}Q${nx.toFixed(2)} ${(tip + nosePx * 0.08).toFixed(2)} ${cx.toFixed(2)} ${tip.toFixed(2)}Q${right.toFixed(2)} ${(tip + nosePx * 0.08).toFixed(2)} ${right.toFixed(2)} ${barrelTop.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`, `url(#${uid}n)`, `stroke="${RKS.shade(ink, 0.2)}" stroke-width="${Math.max(0.25, s * 0.025).toFixed(2)}"`);
    } else {
      // 阿波羅 / 獵戶座 / N1 L3 錐形太空船護罩
      path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${(cx - topW * 0.22).toFixed(2)} ${capTop.toFixed(2)}L${(cx + topW * 0.22).toFixed(2)} ${capTop.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`, `url(#${uid}n)`, `stroke="${RKS.shade(ink, 0.2)}" stroke-width="${Math.max(0.25, s * 0.025).toFixed(2)}"`);
      if (topW > 5) rect(cx - topW * 0.34, top - nosePx * 0.26, topW * 0.68, Math.max(0.8, s * 0.35), '#252a32');
    }

    if (hasTower) {
      const motorBot = tip + nosePx * 0.26;
      const baseW = Math.max(1.1, topW * 0.30), headW = Math.max(0.9, topW * 0.20);
      const rail = Math.max(0.38, s * 0.075);
      line(cx - baseW / 2, capTop, cx - headW / 2, motorBot, '#6d757f', rail);
      line(cx + baseW / 2, capTop, cx + headW / 2, motorBot, '#6d757f', rail);
      line(cx - baseW * 0.42, capTop, cx + headW * 0.42, (capTop + motorBot) * 0.5, '#6d757f', rail * 0.75);
      line(cx + baseW * 0.42, capTop, cx - headW * 0.42, (capTop + motorBot) * 0.5, '#6d757f', rail * 0.75);
      path(`M${(cx - headW * 0.55).toFixed(2)} ${motorBot.toFixed(2)}L${(cx - headW * 0.24).toFixed(2)} ${(tip + nosePx * 0.08).toFixed(2)}L${cx.toFixed(2)} ${tip.toFixed(2)}L${(cx + headW * 0.24).toFixed(2)} ${(tip + nosePx * 0.08).toFixed(2)}L${(cx + headW * 0.55).toFixed(2)} ${motorBot.toFixed(2)}Z`, fairing === 'shenzhou' || fairing === 'soyuz' ? '#d8dde3' : '#e4e8ee', `stroke="${RKS.shade(ink, 0.15)}" stroke-width="${(rail * 0.75).toFixed(2)}"`);
    }
  } else if (fairing === 'stack') {
    // 朱諾一號頂端高速旋轉固體火箭桶與探險者一號細長鉛筆衛星（向上生長至 tip！）
    const tubTop = top - nosePx * 0.45;
    path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${(cx - topW * 0.34).toFixed(2)} ${tubTop.toFixed(2)}L${(cx - topW * 0.12).toFixed(2)} ${tubTop.toFixed(2)}L${(cx - topW * 0.10).toFixed(2)} ${(tip + nosePx * 0.06).toFixed(2)}L${cx.toFixed(2)} ${tip.toFixed(2)}L${(cx + topW * 0.10).toFixed(2)} ${(tip + nosePx * 0.06).toFixed(2)}L${(cx + topW * 0.12).toFixed(2)} ${tubTop.toFixed(2)}L${(cx + topW * 0.34).toFixed(2)} ${tubTop.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`, `url(#${uid}n)`, `stroke="${ink}" stroke-width="${Math.max(0.28, s * 0.025).toFixed(2)}"`);
  } else if (fairing === 'dome' || fairing === 'energia') {
    // 能源號 (Energia) 液氫大芯級鈍圓頂帽（酬載為側掛，芯級頂部為圓滑球冠而非衛星整流罩）
    path(`M${nx.toFixed(2)} ${top.toFixed(2)}C${nx.toFixed(2)} ${(top - nosePx * 0.72).toFixed(2)} ${(cx - topW * 0.24).toFixed(2)} ${tip.toFixed(2)} ${cx.toFixed(2)} ${tip.toFixed(2)}C${(cx + topW * 0.24).toFixed(2)} ${tip.toFixed(2)} ${right.toFixed(2)} ${(top - nosePx * 0.72).toFixed(2)} ${right.toFixed(2)} ${top.toFixed(2)}Z`, `url(#${uid}n)`, `stroke="${RKS.shade(ink, 0.2)}" stroke-width="${Math.max(0.26, s * 0.025).toFixed(2)}"`);
  } else if (fairing === 'cone' || fairing === 'r7') {
    // 早期火箭與探空火箭尖錐鼻錐
    const shY = top - nosePx * 0.18;
    path(`M${nx.toFixed(2)} ${top.toFixed(2)}L${nx.toFixed(2)} ${shY.toFixed(2)}L${cx.toFixed(2)} ${tip.toFixed(2)}L${right.toFixed(2)} ${shY.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`, `url(#${uid}n)`, `stroke="${RKS.shade(ink, 0.2)}" stroke-width="${Math.max(0.24, s * 0.024).toFixed(2)}"`);
  } else if (fairing === 'shuttle') {
    // ── 太空梭完整立體正面發射構型（ET 離地 8.6m、兩具立體漸層 SRB 站於 Y(0)、軌道器含垂直尾翼與完整分節高亮！） ──
    const etD = 8.4, etW = etD * s, etHalf = etW * 0.5;
    const etBotY = Y(8.6), etCylTopY = Y(46.9), etTipY = Y(totalH);
    grad(uid + 'et', '#d8742b');
    grad(uid + 'srb', '#eceff3');
    grad(uid + 'orb', '#f4f6f9');

    // [Group 0] 中央橘色外儲箱 (External Tank: 8.6 m -> 56.1 m)
    curOp = opOf(0);
    path(`M${(cx - etHalf * 0.92).toFixed(2)} ${etBotY.toFixed(2)}Q${cx.toFixed(2)} ${(etBotY + s * 1.4).toFixed(2)} ${(cx + etHalf * 0.92).toFixed(2)} ${etBotY.toFixed(2)}L${(cx + etHalf).toFixed(2)} ${(etBotY - s * 1.2).toFixed(2)}L${(cx + etHalf).toFixed(2)} ${etCylTopY.toFixed(2)}L${(cx - etHalf).toFixed(2)} ${etCylTopY.toFixed(2)}L${(cx - etHalf).toFixed(2)} ${(etBotY - s * 1.2).toFixed(2)}Z`, `url(#${uid}et)`, `stroke="#6e3814" stroke-width="${Math.max(0.28, s * 0.026).toFixed(2)}"`);
    // 外儲箱級間深棕肋環 (Intertank)
    rect(cx - etHalf, Y(40.2), etW, s * 6.4, '#a6511c');
    for (let g = -4; g <= 4; g++) line(cx + (etW * g) / 10, Y(40.2), cx + (etW * g) / 10, Y(33.8), '#7a3911', Math.max(0.24, s * 0.024));
    // 外儲箱尖拱頂部鼻錐
    path(`M${(cx - etHalf).toFixed(2)} ${etCylTopY.toFixed(2)}C${(cx - etHalf).toFixed(2)} ${(etCylTopY - (etCylTopY - etTipY) * 0.46).toFixed(2)} ${(cx - etHalf * 0.24).toFixed(2)} ${(etTipY + s * 0.5).toFixed(2)} ${cx.toFixed(2)} ${etTipY.toFixed(2)}C${(cx + etHalf * 0.24).toFixed(2)} ${(etTipY + s * 0.5).toFixed(2)} ${(cx + etHalf).toFixed(2)} ${(etCylTopY - (etCylTopY - etTipY) * 0.46).toFixed(2)} ${(cx + etHalf).toFixed(2)} ${etCylTopY.toFixed(2)}Z`, `url(#${uid}et)`, `stroke="#6e3814" stroke-width="${Math.max(0.28, s * 0.026).toFixed(2)}"`);
    if (hi === 0) rect(cx - etHalf * 1.05, etTipY, etW * 1.05, etBotY - etTipY + s * 0.8, 'none', `stroke="#ffd54f" stroke-width="1.5" rx="1.5"`);

    // [Group 1] 兩側白色固體助推器 (SRB: 0 m -> 45.5 m，含尾裙與噴嘴完全收於 Y(0) 之上，零裁切！)
    curOp = opOf(1);
    const srbD = 3.71, srbX = etD * 0.5 + srbD * 0.5 + 0.45;
    for (const sign of [-1, 1]) {
      const sx = X(sign * srbX), shalf = (srbD * s) / 2;
      const sbTip = Y(45.5), sbCylTop = Y(41.2), sbSkirtTop = Y(2.5), sbNozTop = Y(0.75), sbBot = Y(0);
      // SRB 與外儲箱連接連桿
      line(cx + sign * etHalf, Y(36.2), sx - sign * shalf, Y(36.2), '#767e87', Math.max(0.45, s * 0.06));
      line(cx + sign * etHalf, Y(11.0), sx - sign * shalf, Y(11.0), '#767e87', Math.max(0.45, s * 0.06));
      shell(sx, sbCylTop, sbSkirtTop, srbD * 0.98, srbD, `url(#${uid}srb)`, '#4b525a');
      path(`M${(sx - shalf * 0.98).toFixed(2)} ${sbCylTop.toFixed(2)}Q${(sx - shalf * 0.88).toFixed(2)} ${(sbTip + (sbCylTop - sbTip) * 0.36).toFixed(2)} ${sx.toFixed(2)} ${sbTip.toFixed(2)}Q${(sx + shalf * 0.88).toFixed(2)} ${(sbTip + (sbCylTop - sbTip) * 0.36).toFixed(2)} ${(sx + shalf * 0.98).toFixed(2)} ${sbCylTop.toFixed(2)}Z`, `url(#${uid}srb)`, `stroke="#4b525a" stroke-width="${Math.max(0.25, s * 0.024).toFixed(2)}"`);
      // SRB 梯形寬尾裙與噴嘴
      path(`M${(sx - shalf).toFixed(2)} ${sbSkirtTop.toFixed(2)}L${(sx + shalf).toFixed(2)} ${sbSkirtTop.toFixed(2)}L${(sx + shalf * 1.24).toFixed(2)} ${sbNozTop.toFixed(2)}L${(sx - shalf * 1.24).toFixed(2)} ${sbNozTop.toFixed(2)}Z`, `url(#${uid}srb)`, `stroke="#4b525a" stroke-width="${Math.max(0.24, s * 0.024).toFixed(2)}"`);
      drawBell(sx, sbNozTop, sbBot, shalf * 1.45, '#232830');
      for (const m of [13.5, 22.5, 31.5, 39.5]) line(sx - shalf * 0.94, Y(m), sx + shalf * 0.94, Y(m), '#8f97a1', Math.max(0.24, s * 0.024));
      rect(sx - shalf * 0.96, Y(40.4), shalf * 1.92, Math.max(0.7, s * 0.35), '#b63832');
      if (hi === 1) rect(sx - shalf * 1.32, sbTip, shalf * 2.64, sbBot - sbTip, 'none', `stroke="#ffd54f" stroke-width="1.4" rx="1.2"`);
    }

    // [Group 2] 白色軌道器 (Orbiter: SSME 2.4m -> 機鼻 39.8m，翼展 23.8m，含雙後掠三角翼、黑色碳碳前緣、OMS 莢艙與垂直尾翼！)
    curOp = opOf(2);
    const wingW = 23.8 * s, wingHalf = wingW * 0.5, bodyHalf = 2.6 * s;
    // 雙曲率後掠三角翼 (Strake + Main Delta Wing)
    for (const side of [-1, 1]) {
      path(`M${(cx + side * bodyHalf * 0.88).toFixed(2)} ${Y(27.5).toFixed(2)}C${(cx + side * wingW * 0.14).toFixed(2)} ${Y(21.5).toFixed(2)} ${(cx + side * wingW * 0.28).toFixed(2)} ${Y(16.8).toFixed(2)} ${(cx + side * wingHalf).toFixed(2)} ${Y(9.8).toFixed(2)}L${(cx + side * wingHalf * 0.98).toFixed(2)} ${Y(6.6).toFixed(2)}Q${(cx + side * wingW * 0.25).toFixed(2)} ${Y(5.6).toFixed(2)} ${(cx + side * bodyHalf * 0.92).toFixed(2)} ${Y(6.0).toFixed(2)}Z`, '#f0f3f7', `stroke="#3b4148" stroke-width="${Math.max(0.28, s * 0.026).toFixed(2)}"`);
      // 黑色強化碳碳 (RCC) 機翼前緣與副翼分界線
      path(`M${(cx + side * bodyHalf * 0.88).toFixed(2)} ${Y(27.5).toFixed(2)}C${(cx + side * wingW * 0.14).toFixed(2)} ${Y(21.5).toFixed(2)} ${(cx + side * wingW * 0.28).toFixed(2)} ${Y(16.8).toFixed(2)} ${(cx + side * wingHalf).toFixed(2)} ${Y(9.8).toFixed(2)}L${(cx + side * wingHalf * 0.92).toFixed(2)} ${Y(8.6).toFixed(2)}C${(cx + side * wingW * 0.26).toFixed(2)} ${Y(15.2).toFixed(2)} ${(cx + side * wingW * 0.13).toFixed(2)} ${Y(20.2).toFixed(2)} ${(cx + side * bodyHalf * 0.88).toFixed(2)} ${Y(25.8).toFixed(2)}Z`, '#1d2127');
      line(cx + side * bodyHalf, Y(7.3), cx + side * wingHalf * 0.94, Y(7.5), '#8c95a0', Math.max(0.24, s * 0.022));
    }
    // 軌道器機身與黑色機鼻熱防護帽
    path(`M${cx.toFixed(2)} ${Y(39.8).toFixed(2)}C${(cx - bodyHalf * 0.58).toFixed(2)} ${Y(39.2).toFixed(2)} ${(cx - bodyHalf * 0.96).toFixed(2)} ${Y(35.2).toFixed(2)} ${(cx - bodyHalf).toFixed(2)} ${Y(30.5).toFixed(2)}L${(cx - bodyHalf * 1.04).toFixed(2)} ${Y(6.0).toFixed(2)}L${(cx + bodyHalf * 1.04).toFixed(2)} ${Y(6.0).toFixed(2)}L${(cx + bodyHalf).toFixed(2)} ${Y(30.5).toFixed(2)}C${(cx + bodyHalf * 0.96).toFixed(2)} ${Y(35.2).toFixed(2)} ${(cx + bodyHalf * 0.58).toFixed(2)} ${Y(39.2).toFixed(2)} ${cx.toFixed(2)} ${Y(39.8).toFixed(2)}Z`, `url(#${uid}orb)`, `stroke="#3b4148" stroke-width="${Math.max(0.28, s * 0.026).toFixed(2)}"`);
    path(`M${cx.toFixed(2)} ${Y(39.8).toFixed(2)}Q${(cx - bodyHalf * 0.45).toFixed(2)} ${Y(39.4).toFixed(2)} ${(cx - bodyHalf * 0.62).toFixed(2)} ${Y(37.9).toFixed(2)}Q${cx.toFixed(2)} ${Y(37.4).toFixed(2)} ${(cx + bodyHalf * 0.62).toFixed(2)} ${Y(37.9).toFixed(2)}Q${(cx + bodyHalf * 0.45).toFixed(2)} ${Y(39.4).toFixed(2)} ${cx.toFixed(2)} ${Y(39.8).toFixed(2)}Z`, '#1d2127');
    // 貨艙門縱向折線與六角駕駛艙風擋
    line(cx - bodyHalf * 0.66, Y(31.2), cx - bodyHalf * 0.66, Y(12.2), '#adb5bf', Math.max(0.24, s * 0.022));
    line(cx + bodyHalf * 0.66, Y(31.2), cx + bodyHalf * 0.66, Y(12.2), '#adb5bf', Math.max(0.24, s * 0.022));
    path(`M${(cx - bodyHalf * 0.56).toFixed(2)} ${Y(34.6).toFixed(2)}L${(cx - bodyHalf * 0.28).toFixed(2)} ${Y(35.6).toFixed(2)}L${(cx + bodyHalf * 0.28).toFixed(2)} ${Y(35.6).toFixed(2)}L${(cx + bodyHalf * 0.56).toFixed(2)} ${Y(34.6).toFixed(2)}L${(cx + bodyHalf * 0.42).toFixed(2)} ${Y(33.9).toFixed(2)}L${(cx - bodyHalf * 0.42).toFixed(2)} ${Y(33.9).toFixed(2)}Z`, '#1c2530');
    // 兩側 OMS 軌道機動系統莢艙
    for (const side of [-1, 1]) {
      path(`M${(cx + side * bodyHalf * 0.55).toFixed(2)} ${Y(11.6).toFixed(2)}Q${(cx + side * bodyHalf * 1.12).toFixed(2)} ${Y(11.0).toFixed(2)} ${(cx + side * bodyHalf * 1.08).toFixed(2)} ${Y(6.4).toFixed(2)}L${(cx + side * bodyHalf * 0.52).toFixed(2)} ${Y(6.4).toFixed(2)}Z`, '#dfe4eb', `stroke="#4a5159" stroke-width="${Math.max(0.24, s * 0.022).toFixed(2)}"`);
    }
    // 機尾黑色體襟翼、三具 RS-25 主引擎與中央高聳的垂直尾翼 (Vertical Stabilizer)！
    rect(cx - bodyHalf * 0.85, Y(6.0), bodyHalf * 1.7, s * 1.3, '#1f242b');
    drawBell(cx - bodyHalf * 0.48, Y(5.0), Y(2.5), bodyHalf * 0.58, '#1a1e24');
    drawBell(cx + bodyHalf * 0.48, Y(5.0), Y(2.5), bodyHalf * 0.58, '#1a1e24');
    drawBell(cx, Y(6.2), Y(3.6), bodyHalf * 0.62, '#252b33');
    path(`M${(cx - bodyHalf * 0.16).toFixed(2)} ${Y(6.8).toFixed(2)}L${(cx - bodyHalf * 0.09).toFixed(2)} ${Y(17.8).toFixed(2)}L${(cx + bodyHalf * 0.09).toFixed(2)} ${Y(17.8).toFixed(2)}L${(cx + bodyHalf * 0.16).toFixed(2)} ${Y(6.8).toFixed(2)}Z`, '#eef2f6', `stroke="#20252c" stroke-width="${Math.max(0.28, s * 0.026).toFixed(2)}"`);
    line(cx, Y(17.8), cx, Y(7.2), '#1d2127', Math.max(0.32, s * 0.032));
    if (hi === 2) rect(cx - wingHalf * 1.02, Y(40.2), wingW * 1.02, Y(2.2) - Y(40.2), 'none', `stroke="#ffd54f" stroke-width="1.5" rx="1.5"`);
    // 熱區由後往前:外儲箱 → 助推器 → 軌道器(軌道器在最前面,最後判定先命中)
    hit(0, cx - etHalf, etTipY, cx + etHalf, etBotY);
    for (const sign of [-1, 1]) { const sx = X(sign * srbX), shalf = (srbD * s) / 2; hit(1, sx - shalf * 1.3, Y(45.5), sx + shalf * 1.3, Y(0)); }
    hit(2, cx - bodyHalf * 1.1, Y(39.8), cx + bodyHalf * 1.1, Y(2.2));
    for (const side of [-1, 1]) hit(2, side < 0 ? cx - wingHalf : cx + bodyHalf, Y(20), side < 0 ? cx - bodyHalf : cx + wingHalf, Y(6));
  } else {
    // ── 標準尖拱整流罩 & 槌頭型船尾錐整流罩（向上生長：neckY = top - ...，徹底修復倒刺翻折 Bug！） ──
    const isHammer = fairingD > topW * 1.035;
    const neckY = isHammer ? top - nosePx * 0.16 : top;
    const shoulderY = top - nosePx * (fairing === 'starship' ? 0.12 : isHammer ? 0.48 : 0.36);
    const d = isHammer
      ? `M${nx.toFixed(2)} ${top.toFixed(2)}L${fairingX1.toFixed(2)} ${neckY.toFixed(2)}L${fairingX1.toFixed(2)} ${shoulderY.toFixed(2)}C${fairingX1.toFixed(2)} ${(shoulderY - (shoulderY - tip) * 0.52).toFixed(2)} ${(cx - fairingD * 0.18).toFixed(2)} ${(tip + nosePx * 0.03).toFixed(2)} ${cx.toFixed(2)} ${tip.toFixed(2)}C${(cx + fairingD * 0.18).toFixed(2)} ${(tip + nosePx * 0.03).toFixed(2)} ${fairingX2.toFixed(2)} ${(shoulderY - (shoulderY - tip) * 0.52).toFixed(2)} ${fairingX2.toFixed(2)} ${shoulderY.toFixed(2)}L${fairingX2.toFixed(2)} ${neckY.toFixed(2)}L${right.toFixed(2)} ${top.toFixed(2)}Z`
      : `M${fairingX1.toFixed(2)} ${top.toFixed(2)}L${fairingX1.toFixed(2)} ${shoulderY.toFixed(2)}C${fairingX1.toFixed(2)} ${(shoulderY - (shoulderY - tip) * 0.54).toFixed(2)} ${(cx - fairingD * 0.18).toFixed(2)} ${(tip + nosePx * 0.03).toFixed(2)} ${cx.toFixed(2)} ${tip.toFixed(2)}C${(cx + fairingD * 0.18).toFixed(2)} ${(tip + nosePx * 0.03).toFixed(2)} ${fairingX2.toFixed(2)} ${(shoulderY - (shoulderY - tip) * 0.54).toFixed(2)} ${fairingX2.toFixed(2)} ${shoulderY.toFixed(2)}L${fairingX2.toFixed(2)} ${top.toFixed(2)}Z`;
    path(d, `url(#${uid}n)`, `stroke="${RKS.shade(ink, 0.18)}" stroke-width="${Math.max(0.24, s * 0.025).toFixed(2)}"`);
    if (isHammer && fairingD > 6) line(fairingX1, neckY, fairingX2, neckY, RKS.shade(ink, 0.35), Math.max(0.24, s * 0.022), '', 0.65);
    if (fairingD > 7 && fairing !== 'starship') line(cx, tip + nosePx * 0.08, cx, neckY, RKS.shade(ink, 0.35), Math.max(0.22, s * 0.018), '', 0.42);
  }

  // 頂部整流罩 / 太空船 / 逃逸塔:獨立成一個可點選部位(屬於最上節的機型則併入最上節熱區)
  if (fairing !== 'shuttle') {
    const nw = Math.max(fairingD, topW * 1.2, 4);
    if (noseOwned) hit(nb - 1, cx - nw / 2, tip, cx + nw / 2, top);
    else {
      hit(FAIR, cx - nw / 2, tip, cx + nw / 2, top);
      if (hi === FAIR) rect(cx - nw * 0.54, tip - 0.8, nw * 1.08, top - tip + 1.6, 'none', `stroke="#ffd54f" stroke-width="1.5" rx="1.4"`);
    }
  }

  // ── 8. 星艦 (Starship) 前後氣動襟翼、熱分離排氣環、Super Heavy 柵格翼與背風側隔熱瓦（精確綁定第 1 / 2 節！） ──
  if (skin.scheme === 'starship') {
    const w = mainD * s;
    // [Stage 1 = Starship 上節] 背風側黑色六角隔熱瓦護盾 + 後襟翼 (71~84m) + 鼻錐前襟翼 (109~118m)
    curOp = opOf(1);
    path(`M${(cx + w * 0.12).toFixed(2)} ${Y(118).toFixed(2)}Q${(cx + w * 0.46).toFixed(2)} ${Y(112).toFixed(2)} ${(cx + w * 0.49).toFixed(2)} ${Y(107).toFixed(2)}L${(cx + w * 0.49).toFixed(2)} ${Y(71.2).toFixed(2)}L${(cx + w * 0.14).toFixed(2)} ${Y(71.2).toFixed(2)}Z`, '#242930', '', 0.82);
    for (const side of [-1, 1]) {
      const fCol = side > 0 ? '#2b3038' : '#9aa2ab';
      path(`M${(cx + side * w * 0.49).toFixed(2)} ${Y(84).toFixed(2)}L${(cx + side * w * 0.98).toFixed(2)} ${Y(78.5).toFixed(2)}L${(cx + side * w * 0.98).toFixed(2)} ${Y(71.5).toFixed(2)}L${(cx + side * w * 0.49).toFixed(2)} ${Y(71.5).toFixed(2)}Z`, fCol, `stroke="#262b32" stroke-width="${Math.max(0.3, s * 0.025).toFixed(2)}"`);
      path(`M${(cx + side * w * 0.28).toFixed(2)} ${Y(117.8).toFixed(2)}L${(cx + side * w * 0.70).toFixed(2)} ${Y(114.5).toFixed(2)}L${(cx + side * w * 0.68).toFixed(2)} ${Y(109.2).toFixed(2)}L${(cx + side * w * 0.45).toFixed(2)} ${Y(109.2).toFixed(2)}Z`, fCol, `stroke="#262b32" stroke-width="${Math.max(0.28, s * 0.022).toFixed(2)}"`);
    }
    // [Stage 0 = Super Heavy 助推器] 熱分離透氣網環 (69~71m) + 4 片黑鋼柵格翼
    curOp = opOf(0);
    const rTop = Y(71), rBot = Y(69.2);
    rect(cx - w * 0.505, rTop, w * 1.01, rBot - rTop, '#5e666f');
    for (let q = -3; q <= 3; q++) line(cx + (w * q) / 8, rTop, cx + (w * q) / 8, rBot, '#1e2228', Math.max(0.26, s * 0.025));
    for (const side of [-1, 1]) {
      const gw = Math.max(1.1, w * 0.16), gh = Math.max(1.1, s * 1.9);
      const gx = side < 0 ? cx - w * 0.5 - gw : cx + w * 0.5;
      rect(gx, Y(68.4), gw, gh, '#23282f', `stroke="#8d959e" stroke-width="${Math.max(0.25, s * 0.022).toFixed(2)}"`);
    }
  }

  // 高亮框一律最後畫(太空梭外儲箱的框不再被軌道器壓住),並標上 class 供圖鑑淡入
  const hiShapes = shapes.filter((x) => x.includes('stroke="#ffd54f"')).map((x) => x.replace('<rect ', '<rect class="rk-hib" '));
  shapes.splice(0, shapes.length, ...shapes.filter((x) => !x.includes('stroke="#ffd54f"')), ...hiShapes);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}" width="${W.toFixed(2)}" height="${H.toFixed(2)}" role="img" aria-label="${String(r.name || 'Rocket').replace(/[&<>"]/g, '')}, side elevation"><defs>${defs.join('')}</defs><g shape-rendering="geometricPrecision">${shapes.join('')}</g></svg>`;
  const isShuttle = fairing === 'shuttle';
  const cols = {
    stages: isShuttle ? ['#d8742b'] : stages.map((_, i) => skin.stageColors?.[i] || (i === 0 ? bodyColor : RKS.shade(bodyColor, i * 0.03 - 0.03))),
    booster: isShuttle ? '#eceff3' : skin.boosterColor || bodyColor,
    fairing: isShuttle ? '#f4f6f9' : fairingColor,
  };
  const nose = isShuttle || noseOwned ? null : { kind: fairing, h: +effNoseH.toFixed(1), d: +(Math.max(fairingMeters, fairing === 'fairing' ? 0 : topStageD)).toFixed(2) };
  return { svg, w: W, h: H, hits, cols, nose, fair: FAIR };
}
