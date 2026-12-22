/* 行星 / 天體著陸示意動畫(太陽系模式,任務資訊卡與任務劇場的「著陸過程」)
 * 涵蓋 data/mission_events.json 的 11 個著陸任務,依真實機制分成 5 大類(6 套劇本):
 *   skycrane  天空起重機(好奇號、毅力號 + perseverance.glb)
 *   airbag    氣囊彈跳(火星探路者、勇氣號、機會號 + mer.glb)
 *   retro     動力反推著陸腳(鳳凰號、洞察號、天問一號/祝融號)
 *   titan     濃霧傘降(惠更斯號 → 土衛六)
 *   eros      微重力反推輕觸(NEAR Shoemaker → 愛神星 + near.glb)
 *   philae    無錨定二次彈跳(菲萊 → 67P 彗核 + rosetta.glb)
 * 誠實原則:各階段的「高度 / 速度」為任務公開關鍵節點(約略值),節點間平滑內插;外形、動作與時間為示意,畫面皆清楚標示。
 * 渲染:借用太陽系 WebGLRenderer(solRender() 開頭攔截 LND.on);單位 = 公尺,+Y 向上,著陸基準點在原點。 */
'use strict';

const LND = {
  on: false, S: null, bar: null, runId: 0,
  glbCache: {}, glbLoading: {}, env: null, softTex: null,
};

const LND_BODY = {
  mars: {
    zh: '火星', en: 'Mars',
    sky: [0.76, 0.50, 0.36], ground: '#8c5539', rock: 0x673e2b, rock2: 0x996548,
    dust: 0xd7956d, fogH: 12000, fog0: 1.4e-5, atm: 110000, g: 3.71,
    pRad: 950000, limb: [0.95, 0.56, 0.34], surfA: [0.74, 0.39, 0.24], surfB: [0.46, 0.25, 0.16],
  },
  titan: {
    zh: '土衛六', en: 'Titan',
    sky: [0.74, 0.45, 0.15], ground: '#5c4125', rock: 0x8a6d4b, rock2: 0xb29064,
    dust: 0x7e5a33, fogH: 22000, fog0: 9.5e-5, atm: 185000, g: 1.35, round: true,
    pRad: 4500000, limb: [0.96, 0.64, 0.22], surfA: [0.68, 0.42, 0.14], surfB: [0.42, 0.27, 0.11],
  },
  eros: {
    zh: '愛神星', en: '433 Eros',
    sky: null, ground: '#736c64', rock: 0x878077, rock2: 0x5c5750,
    dust: 0x999288, g: 0.0059,
  },
  c67p: {
    zh: '67P 彗核', en: 'Comet 67P',
    sky: null, ground: '#343230', rock: 0x45423f, rock2: 0x262422,
    dust: 0x625f5b, g: 0.00001,
  },
};

const LND_CFG = {
  '2011-070': { tpl: 'skycrane', body: 'mars', name: ['好奇號', 'Curiosity'], site: ['蓋爾撞擊坑', 'Gale crater'], date: '2012-08-06 05:17 UTC', src: 'https://mars.nasa.gov/msl/mission/timeline/' },
  '2020-052': { tpl: 'skycrane', body: 'mars', name: ['毅力號', 'Perseverance'], site: ['傑澤羅撞擊坑', 'Jezero crater'], date: '2021-02-18 20:55 UTC', trn: true, binaryChute: true, src: 'https://mars.nasa.gov/mars2020/timeline/landing/' },
  '1996-068': { tpl: 'airbag', body: 'mars', name: ['火星探路者號', 'Mars Pathfinder'], site: ['阿瑞斯谷', 'Ares Vallis'], date: '1997-07-04', pathfinder: true, src: 'https://mars.nasa.gov/MPF/' },
  '2003-027': { tpl: 'airbag', body: 'mars', name: ['勇氣號', 'Spirit'], site: ['古謝夫撞擊坑', 'Gusev crater'], date: '2004-01-04', src: 'https://mars.nasa.gov/mer/' },
  '2003-032': { tpl: 'airbag', body: 'mars', name: ['機會號', 'Opportunity'], site: ['子午線高原', 'Meridiani Planum'], date: '2004-01-25', src: 'https://mars.nasa.gov/mer/' },
  '2007-034': { tpl: 'retro', body: 'mars', name: ['鳳凰號', 'Phoenix'], site: ['火星北極平原', 'Martian northern plains'], date: '2008-05-25', src: 'https://mars.nasa.gov/phoenix/' },
  '2018-042': { tpl: 'retro', body: 'mars', name: ['洞察號', 'InSight'], site: ['伊利西姆平原', 'Elysium Planitia'], date: '2018-11-26 19:53 UTC', insight: true, src: 'https://mars.nasa.gov/insight/' },
  '2020-049': { tpl: 'retro', body: 'mars', name: ['天問一號(祝融號)', 'Tianwen-1 (Zhurong)'], site: ['烏托邦平原', 'Utopia Planitia'], date: '2021-05-14/15', simple: true, zhurong: true, src: 'https://www.nasa.gov/' },
  '1997-061': { tpl: 'titan', body: 'titan', name: ['惠更斯號', 'Huygens'], site: ['土衛六', 'Titan'], date: '2005-01-14', src: 'https://www.esa.int/Science_Exploration/Space_Science/Cassini-Huygens' },
  '1996-008': { tpl: 'eros', body: 'eros', name: ['NEAR Shoemaker', 'NEAR Shoemaker'], site: ['愛神星', '433 Eros'], date: '2001-02-12', src: 'https://near.jhuapl.edu/' },
  '2004-006': { tpl: 'philae', body: 'c67p', name: ['菲萊著陸器(羅塞塔號)', 'Philae (Rosetta)'], site: ['67P/楚留莫夫-格拉希門克彗核', 'Comet 67P/Churyumov-Gerasimenko'], date: '2014-11-12', src: 'https://www.esa.int/Science_Exploration/Space_Science/Rosetta' },
};

/* 各階段:d = 動畫秒數, h = [起,止] 高度(m), v = [起,止] 速度(m/s), el = 相機俯仰, az = 導演視角偏置, fill = 主角螢幕佔比 */
const LND_TPL = {
  skycrane: [
    { zh: '進入火星大氣(約 125 公里,約 5.9 公里/秒):隔熱罩前緣電漿燒得熾亮,減速超過 10 個重力', en: 'Atmospheric entry (~125 km, ~5.9 km/s): glowing plasma forms a bow shock around the heat shield above 10 g', d: 5.5, h: [125000, 14000], v: [5900, 450], el: 0.24, az: 0.55, fill: 0.30, show: 'shell,glow' },
    { zh: '超音速降落傘展開(約 11 公里、約 405 公尺/秒),速度急降至次音速', en: 'Supersonic parachute opens (~11 km, ~405 m/s), rapidly braking below the speed of sound', d: 4.2, h: [11500, 8200], v: [405, 120], el: 0.14, az: 0.45, fill: 0.44, show: 'shell,chute', chute: 1 },
    { zh: '拋棄隔熱罩(約 8 公里):露出的機腹雷達鎖定地面高度與速度', en: 'Heat shield jettisoned (~8 km): descent radar beneath the rover locks on to Mars', d: 4.5, h: [8200, 1700], v: [120, 80], el: 0.18, az: 0.35, fill: 0.42, show: 'back,chute,hs,rover0', chute: 1, hsSep: true },
    { zh: '拋棄後殼與降落傘(約 1.6 公里):天空起重機點燃 8 具反推引擎,橫向飛離傘具並貼近地表', en: 'Backshell & chute cut away (~1.6 km): the sky crane lights its 8 thrusters and dives clear toward the crater floor', d: 5.2, h: [1700, 22], v: [80, 3], el: 0.22, az: 0.25, fill: 0.34, show: 'stage,rover0,flames', pow: true },
    { zh: '天空起重機懸停在約 20 公尺,以 3 條纜繩把探測車緩緩垂放到火星地面(觸地約 0.75 公尺/秒)', en: 'Sky crane hovers at ~20 m and lowers the rover on 3 nylon tethers onto the crater floor (touchdown ~0.75 m/s)', d: 6.2, h: [22, 20], v: [3, 0.75], el: 0.18, az: 0.2, fill: 0.46, show: 'stage,rover,cables,flames', pow: true, lower: true },
    { zh: '觸地瞬間切斷纜繩,天空起重機斜向飛離墜毀,探測車留在地面展開任務', en: 'Tethers are cut on touchdown; the sky crane flies away safely while the rover stands ready on Mars', d: 5.5, h: [0, 0], v: [0.75, 0], el: 0.24, az: 0.2, fill: 0.38, show: 'stage,rover,flames,done', pow: true, fly: true },
  ],
  airbag: [
    { zh: '進入火星大氣(約 125 公里,約 5.4~7.3 公里/秒):前緣出現熾熱電漿弓形震波', en: 'Atmospheric entry (~125 km, ~5.4-7.3 km/s): fiery plasma bow shock envelops the heat shield', d: 5.2, h: [125000, 11000], v: [6000, 450], el: 0.24, az: 0.55, fill: 0.30, show: 'shell,glow' },
    { zh: '主降落傘張開(約 9~10 公里),隨後拋棄燒蝕後的隔熱罩', en: 'Main parachute opens (~9-10 km), followed by heat shield release', d: 4.5, h: [10000, 3000], v: [400, 70], el: 0.16, az: 0.4, fill: 0.44, show: 'back,chute,hs,lander0', chute: 1, hsSep: true },
    { zh: '著陸器沿 Zylon 繩索垂降到後殼下方,24 瓣防護氣囊在約 300 公尺充氣包覆', en: 'Lander reels down a 20 m bridle below the backshell while 24-lobe airbags inflate at ~300 m', d: 4.2, h: [3000, 300], v: [70, 60], el: 0.14, az: 0.35, fill: 0.44, show: 'back,chute,lander,bag', chute: 1, bagIn: true },
    { zh: '約 100 公尺高處後殼點燃 3 具 RAD 制動火箭減速至近乎懸停,在 20 公尺切斷繩索讓氣囊自由墜落', en: 'At ~100 m, 3 RAD retro-rockets fire to halt descent; at ~20 m the bridle cuts and the airbag ball drops', d: 4.0, h: [300, 20], v: [60, 14], el: 0.16, az: 0.25, fill: 0.44, show: 'back,lander,bag,flames', chute: 0, cut: true },
    { zh: '氣囊球觸地後沿著地形彈跳翻滾數百公尺,每次撞擊激起大片火星紅塵', en: 'The airbag sphere bounces and rolls across the Martian crater floor, kicking up red dust plumes on each impact', d: 6.8, h: [20, 0], v: [14, 0], el: 0.22, az: 0.1, fill: 0.25, show: 'lander,bag', bounce: true },
    { zh: '氣囊洩氣收回,3 片太陽能花瓣緩緩攤平,探測車直立啟動準備下坡探索', en: 'Airbags deflate and retract, 3 solar petals open flat onto Mars, and the rover stands up ready to explore', d: 5.5, h: [0, 0], v: [0, 0], el: 0.28, az: 0.3, fill: 0.36, show: 'lander,petals,done', petals: true },
  ],
  retro: [
    { zh: '進入火星大氣(約 125 公里,約 5~5.6 公里/秒):隔熱罩抗受上千度電漿高溫', en: 'Atmospheric entry (~125 km, ~5-5.6 km/s): heat shield endures blazing atmospheric plasma', d: 5.2, h: [125000, 13000], v: [5600, 450], el: 0.24, az: 0.55, fill: 0.30, show: 'shell,glow' },
    { zh: '降落傘展開(約 11~13 公里),拋棄隔熱罩露出著陸器底部', en: 'Parachute opens (~11-13 km) and the heat shield separates', d: 4.5, h: [12600, 5000], v: [430, 100], el: 0.16, az: 0.4, fill: 0.44, show: 'back,chute,hs,lander0', chute: 1, hsSep: true },
    { zh: '著陸器彈出支撐腳架,著陸雷達持續掃描下方火星地形', en: 'Landing legs deploy outward and the descent radar locks on to the approaching Martian surface', d: 3.8, h: [5000, 1000], v: [100, 60], el: 0.14, az: 0.35, fill: 0.44, show: 'back,chute,lander,legs', chute: 1 },
    { zh: '約 1 公里處與後殼傘具分離,著陸器點燃脈衝反推引擎控制姿態與減速下降', en: 'Separating from the backshell (~1 km), pulsed retro-thrusters fire cleanly down toward the landing plain', d: 5.6, h: [1000, 3], v: [60, 2.4], el: 0.22, az: 0.25, fill: 0.34, show: 'lander,legs,flames,backfall', pow: true, sep: true },
    { zh: '軟著陸觸地(約 2.4 公尺/秒),引擎瞬間熄火,火星沙塵向四周翻湧擴散', en: 'Soft touchdown at ~2.4 m/s; thrusters shut down as radial Martian dust billows across the plains', d: 3.6, h: [3, 0], v: [2.4, 0], el: 0.24, az: 0.2, fill: 0.36, show: 'lander,legs,dust', touch: true },
    { zh: '展開太陽能板(圓扇翼或蝶翼火星車)與科學儀器,開始火星地表作業', en: 'Solar arrays and surface instruments unfold cleanly to begin Mars operations', d: 5.0, h: [0, 0], v: [0, 0], el: 0.30, az: 0.35, fill: 0.36, show: 'lander,legs,panels,done', panels: true },
  ],
  titan: [
    { zh: '進入土衛六濃厚大氣(約 1,270 公里,約 6 公里/秒):外殼泛起金橘色高空電漿輝光', en: 'Entering Titan\'s dense upper atmosphere (~1,270 km, ~6 km/s): golden-amber plasma surrounds the entry shell', d: 5.5, h: [1270000, 170000], v: [6000, 400], el: 0.36, az: 0.55, fill: 0.30, show: 'shell,glow' },
    { zh: '主降落傘在約 160 公里展開,拋棄隔熱罩並暴露探測器科學儀器', en: 'Main parachute deploys (~160 km), releasing the charred heat shield into the orange haze', d: 4.6, h: [160000, 110000], v: [400, 100], el: 0.16, az: 0.4, fill: 0.44, show: 'back,chute,hs,disc0', chute: 1, hsSep: true },
    { zh: '換乘較小的穩定傘穿越濃厚橙色甲烷煙霧層下降約 2.5 小時(動畫壓縮)', en: 'Under a smaller drogue chute, Huygens drifts for ~2.5 hours through thick orange methane haze (compressed)', d: 6.5, h: [110000, 25000], v: [100, 15], el: 0.16, az: 0.3, fill: 0.40, show: 'disc,drogue', drogue: true },
    { zh: '穿過雲底(約 25 公里以下),首次清晰看見土衛六的液態甲烷沖刷河道與水冰卵石地表', en: 'Emerging below the haze deck (<25 km), methane drainage channels and rounded water-ice cobbles come into view', d: 5.5, h: [25000, 100], v: [15, 5], el: 0.28, az: 0.2, fill: 0.34, show: 'disc,drogue' },
    { zh: '以約 4.5 公尺/秒輕觸濕沙般的土衛六表面,穩定傘飄落一側並傳回人類首張外太陽系著陸影像', en: 'Touching down at ~4.5 m/s onto damp-sand ground as the drogue collapses beside it; first surface photos from the outer solar system', d: 5.5, h: [36, 0], v: [5, 0], el: 0.24, az: 0.25, fill: 0.38, show: 'disc,drogue,done', touch: true },
  ],
  eros: [
    { zh: '飛近 433 愛神星(示意約 3 公里高):原本只為繞行設計的 NEAR 探測器受控下降至崎嶇礫石地表上方', en: 'Approaching 433 Eros (~3 km): built only to orbit, NEAR Shoemaker descends toward cratered S-type regolith', d: 6.0, h: [3000, 800], v: [4, 2.5], el: 0.30, az: 0.5, fill: 0.34, show: 'near' },
    { zh: '執行 4 次脈衝制動點火減速下降,最後一張特寫照片在離地約 120 公尺拍下', en: 'Four braking burns slow the descent while imaging boulders up close (~120 m altitude on final frame)', d: 6.0, h: [800, 6], v: [2.5, 1.6], el: 0.25, az: 0.35, fill: 0.34, show: 'near,flames' },
    { zh: '以約 1.6 公尺/秒輕觸小行星碎石表面,微重力下細灰緩慢飄散', en: 'Gentle ~1.6 m/s contact with the asteroid regolith sends fine gray dust drifting in microgravity', d: 4.5, h: [6, 0], v: [1.6, 0], el: 0.24, az: 0.2, fill: 0.36, show: 'near,dust', touch: true },
    { zh: '太陽能翼尖端斜靠岩面穩定停留並持續發回訊號 16 天——史上首次登陸小行星', en: 'Resting tilted on solar panel tips among Eros boulders, transmitting for 16 days — history\'s first asteroid landing', d: 4.5, h: [0, 0], v: [0, 0], el: 0.28, az: 0.4, fill: 0.38, show: 'near,done' },
  ],
  philae: [
    { zh: '與羅塞塔號母船分離(離彗核約 22.5 公里):菲萊展開三腳起落架自由飄向雙葉 67P 彗核(動畫壓縮)', en: 'Releasing from Rosetta (~22.5 km): Philae glides in microgravity toward the bilobed 67P nucleus (compressed)', d: 6.2, h: [22500, 600], v: [1.0, 1.0], el: 0.26, az: 0.45, fill: 0.38, show: 'philae', big: true },
    { zh: '第一次觸及阿吉爾基亞著陸點(約 1 公尺/秒):固定魚叉與冷氣推力器失靈未擊發', en: 'First touchdown at Agilkia (~1 m/s): neither anchoring harpoons nor top cold-gas thruster fired', d: 4.2, h: [600, 0], v: [1.0, 0.2], el: 0.22, az: 0.3, fill: 0.34, show: 'philae,dust', touch1: true },
    { zh: '在僅地球十萬分之一的重力下彈高約 100 公尺,緩慢翻滾飛越崎嶇彗核峽谷近 2 小時', en: 'Rebounding ~100 m in microgravity, tumbling slowly across rugged comet ridges for nearly two hours', d: 6.2, h: [0, 100], v: [0.4, 0.4], el: 0.40, az: 0.15, fill: 0.26, show: 'philae', bounce1: true },
    { zh: '第二次觸地後再小跳 20 公尺,最終以大角度傾斜停在阿比多斯懸崖壁陰影內', en: 'A second contact and ~20 m hop leaves Philae tilted steeply in the deep shadow of Abydos cliffs', d: 5.5, h: [0, 0], v: [0.1, 0], el: 0.26, az: 0.35, fill: 0.26, show: 'philae,done', bounce2: true },
  ],
};

/* ---------- 入口(保留既有介面供 solar.js 任務劇場呼叫) ---------- */
function lndInfoHtml(m) {
  const c = LND_CFG[m.launch_tag]; if (!c) return '';
  return `<div class="sol-sub">${L('著陸過程動畫', 'Landing sequence')}</div><button class="sol-cta" id="lndPlay">${ic('play')}${L('著陸過程:從進入到觸地', 'Landing: entry to touchdown')}</button>`;
}
function lndBind(ex, s) { const b = ex.querySelector('#lndPlay'); if (b) b.onclick = () => lndStart(s.k); }

/* ---------- 共用貼圖 / 環境 / GLB 資產快取 ---------- */
function lndSoftTex() {
  if (LND.softTex) return LND.softTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  gr.addColorStop(0.65, 'rgba(255,255,255,0.18)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.userData._shared = true;
  return (LND.softTex = t);
}

async function lndEnsureEnv(scene, runId) {
  try {
    if (typeof SOLM !== 'undefined' && SOLM.env) LND.env = SOLM.env;
    if (!LND.env && typeof mdlLibs === 'function' && SOL.r) {
      const { RoomEnvironment } = await mdlLibs();
      if (!LND.env) {
        const pm = new THREE.PMREMGenerator(SOL.r);
        LND.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
        pm.dispose();
      }
    }
    if (LND.on && LND.S && LND.S.runId === runId && LND.env) {
      scene.environment = LND.env;
    }
  } catch (_) {}
}

async function lndLoadGlb(fn, opts, runId, onReady) {
  if (typeof mdlLibs !== 'function' || typeof modelUrl !== 'function') return;
  try {
    let base = LND.glbCache[fn];
    if (!base) {
      if (!LND.glbLoading[fn]) {
        LND.glbLoading[fn] = (async () => {
          const { loader } = await mdlLibs();
          const g = await loader.loadAsync(modelUrl(fn));
          LND.glbCache[fn] = g.scene;
          return g.scene;
        })();
      }
      base = await LND.glbLoading[fn];
    }
    if (!base || !LND.on || !LND.S || LND.S.runId !== runId) return;
    const inner = base.clone(true), grp = new THREE.Group();
    if (opts.scale) inner.scale.setScalar(opts.scale);
    inner.updateMatrixWorld(true);
    // SkinnedMesh 綁定姿勢包圍盒常偏低(例如 perseverance.glb 懸空約 1.1 m),優先只量測實體剛體網格或保留原 Y 基準
    const box = new THREE.Box3();
    let hasRigid = false;
    inner.traverse((o) => {
      if (o.isMesh && !o.isSkinnedMesh) { box.expandByObject(o); hasRigid = true; }
    });
    if (!hasRigid) box.setFromObject(inner);
    const ctr = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
    inner.position.set(-ctr.x, opts.keepY ? (opts.yOff || 0) : (box.isEmpty() ? 0 : -box.min.y), -ctr.z);
    inner.traverse((o) => {
      if (o.isMesh) {
        o.userData._shared = true;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => { if (m) { m.envMapIntensity = opts.envInt || 0.85; m.needsUpdate = true; } });
      }
    });
    grp.add(inner);
    if (opts.rotY) grp.rotation.y = opts.rotY;
    onReady(grp);
  } catch (e) {
    console.warn('landing GLB load failed:', fn, e);
  }
}

/* ---------- GLSL Shaders:大氣再入電漿與馬赫環反推噴焰 ---------- */
function lndPlasmaMesh(rS) {
  const geo = new THREE.SphereGeometry(rS * 1.18, 36, 20, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
  const wakeGeo = new THREE.ConeGeometry(rS * 1.38, rS * 4.8, 32, 14, true);
  wakeGeo.translate(0, rS * 2.1, 0);
  const makeMat = (isBow) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uHeat: { value: 0 }, uBow: { value: isBow ? 1.0 : 0.0 } },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vNorm, vView, vLocal;
      void main() {
        vLocal = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNorm = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime, uHeat, uBow;
      varying vec3 vNorm, vView, vLocal;
      void main() {
        #include <logdepthbuf_fragment>
        if (uHeat <= 0.01) discard;
        float ndv = abs(dot(normalize(vNorm), normalize(vView)));
        float ang = atan(vLocal.z, vLocal.x);
        float turb = 0.5 + 0.5 * sin(vLocal.y * 5.0 - uTime * 28.0 + ang * 3.0)
                          * cos(vLocal.y * 9.0 - uTime * 37.0 - ang * 2.0);
        float edge, axial;
        if (uBow > 0.5) {
          float cap = clamp((-vLocal.y) / ${ (rS * 1.18).toFixed(2) }, 0.0, 1.0);
          edge = pow(1.0 - ndv * 0.55, 1.5);
          axial = smoothstep(0.0, 0.85, cap) * (0.75 + 0.25 * turb);
        } else {
          float hNorm = clamp((vLocal.y + 0.3) / ${ (rS * 4.8).toFixed(2) }, 0.0, 1.0);
          edge = pow(max(0.0, 1.0 - pow(1.0 - ndv, 2.0) * 0.65), 1.3);
          axial = pow(1.0 - hNorm, 1.7) * (0.65 + 0.35 * turb);
        }
        vec3 core = vec3(1.0, 0.96, 0.78);
        vec3 mid = vec3(1.0, 0.45, 0.12);
        vec3 tail = vec3(0.85, 0.16, 0.04);
        vec3 col = mix(tail, mix(mid, core, clamp(axial * 1.15, 0.0, 1.0)), clamp(axial * uHeat, 0.0, 1.0));
        float a = clamp(axial * edge * uHeat * (uBow > 0.5 ? 0.95 : 0.72), 0.0, 0.95);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const g = new THREE.Group();
  const bow = new THREE.Mesh(geo, makeMat(true)); bow.position.y = -rS * 0.18;
  const wake = new THREE.Mesh(wakeGeo, makeMat(false));
  g.add(bow, wake);
  g.userData = { bow, wake };
  g.frustumCulled = false;
  return g;
}

function lndFlame(cA = 0xffffff, cB = 0xff5a16) {
  const geo = new THREE.CylinderGeometry(0.36, 1.15, 1.0, 20, 12, true);
  geo.translate(0, -0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uPower: { value: 1 },
      uColA: { value: new THREE.Color(cA) }, uColB: { value: new THREE.Color(cB) },
    },
    transparent: true, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv; varying vec3 vNorm, vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNorm = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime, uPower;
      uniform vec3 uColA, uColB;
      varying vec2 vUv; varying vec3 vNorm, vView;
      void main() {
        #include <logdepthbuf_fragment>
        float y = 1.0 - vUv.y;   // 0 at nozzle, 1 at tail
        float radial = pow(abs(dot(normalize(vNorm), normalize(vView))), 1.05);
        float mach = 0.62 + 0.38 * pow(max(0.0, cos(y * 24.0 - uTime * 36.0)), 2.5);
        float flick = 0.90 + 0.10 * sin(uTime * 53.0 + vUv.x * 12.56);
        float env = smoothstep(0.0, 0.06, y) * pow(max(0.0, 1.0 - y), 1.2);
        vec3 col = mix(uColB, uColA, pow(1.0 - y, 1.35) * (0.65 + 0.35 * mach)) * 1.18;
        float alpha = clamp(env * radial * mach * flick * uPower * 1.9, 0.0, 0.96);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

/* ---------- 3D 地形高度與四類天體世界 ---------- */
const lndLerp = (a, b, u) => a + (b - a) * u;
const lndSm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const lndFmtH = (h) => (h >= 1000 ? (h / 1000).toFixed(h >= 10000 ? 0 : 1) + ' km' : (h >= 100 ? Math.round(h) : h.toFixed(1)) + ' m');

const LND_MARS_CRATERS = [
  [-48, -36, 34, 4.2], [75, 58, 48, 5.8], [135, -42, 40, 4.6],
  [-110, 65, 58, 6.2], [235, 34, 45, 5.2], [22, 118, 62, 6.5],
];
const LND_EROS_CRATERS = [
  [-36, -28, 26, 4.4], [54, 42, 36, 5.6], [-85, 50, 44, 6.4], [92, -48, 32, 4.8],
];
const LND_C67P_CRATERS = [
  [-42, -32, 24, 3.8], [62, 46, 30, 4.5], [105, -24, 22, 3.2], [-70, 56, 36, 5.2],
];

function lndTerrainH(x, z, body) {
  const r2 = x * x + z * z, r = Math.sqrt(r2);
  let h = 0;
  if (body === 'mars') {
    h += Math.sin(x * 0.022 + z * 0.014) * 1.5 + Math.cos(z * 0.031 - x * 0.018) * 1.1;
    h += Math.sin(x * 0.085 - z * 0.06) * 0.32 + Math.cos(x * 0.19 + z * 0.17) * 0.11;
    for (const [cx, cz, cr, depth] of LND_MARS_CRATERS) {
      const d = Math.hypot(x - cx, z - cz) / cr;
      if (d < 1.35) {
        if (d < 0.92) h -= depth * (1 - (d / 0.92) ** 2);
        else h += depth * 0.28 * Math.exp(-(((d - 1.0) / 0.14) ** 2));
      }
    }
    // 平坦化中心著陸區 + 氣囊滾動廊道(保留微小自然紋理)
    const pad0 = lndSm(Math.max(0, (r - 12) / 18));
    const strip = (x >= -10 && x <= 198) ? lndSm(Math.max(0, (Math.abs(z) - 8) / 14)) : 1;
    const micro = (Math.sin(x * 0.25) * Math.cos(z * 0.27)) * 0.05;
    return h * Math.min(pad0, strip) + micro;
  }
  if (body === 'titan') {
    h += Math.sin(x * 0.019 + z * 0.015) * 1.2 + Math.cos(z * 0.028 - x * 0.02) * 0.9;
    // 蜿蜒液態甲烷古河道淺溝
    const river1 = Math.abs(z - Math.sin(x * 0.018) * 28 - 32);
    const river2 = Math.abs(x - Math.sin(z * 0.022) * 24 + 54);
    if (river1 < 18) h -= 2.4 * Math.exp(-((river1 / 9) ** 2));
    if (river2 < 14) h -= 1.8 * Math.exp(-((river2 / 7) ** 2));
    const pad = lndSm(Math.max(0, (r - 11) / 16));
    return h * pad + Math.sin(x * 0.31) * Math.cos(z * 0.29) * 0.04;
  }
  if (body === 'eros') {
    h += Math.sin(x * 0.032 + z * 0.021) * 1.8 + Math.cos(z * 0.045 - x * 0.029) * 1.4;
    h += Math.sin(x * 0.13 - z * 0.11) * 0.42;
    for (const [cx, cz, cr, depth] of LND_EROS_CRATERS) {
      const d = Math.hypot(x - cx, z - cz) / cr;
      if (d < 1.3) h += (d < 0.9 ? -depth * (1 - (d / 0.9) ** 2) : depth * 0.24 * Math.exp(-(((d - 1.0) / 0.14) ** 2)));
    }
    const pad = lndSm(Math.max(0, (r - 9) / 15));
    const curve = Math.min(28, r2 / 11000);   // 小行星緩曲弧度
    return h * pad - curve + Math.sin(x * 0.23) * Math.cos(z * 0.26) * 0.05;
  }
  // c67p:深色鋸齒狀陡峭地形 + x≈185 阿比多斯(Abydos)懸崖陰影壁
  h += Math.sin(x * 0.036 + z * 0.027) * 2.1 + Math.cos(z * 0.052 - x * 0.031) * 1.7;
  h += Math.sin(x * 0.16 - z * 0.14) * 0.55;
  for (const [cx, cz, cr, depth] of LND_C67P_CRATERS) {
    const d = Math.hypot(x - cx, z - cz) / cr;
    if (d < 1.3) h += (d < 0.9 ? -depth * (1 - (d / 0.9) ** 2) : depth * 0.28 * Math.exp(-(((d - 1.0) / 0.13) ** 2)));
  }
  // 阿比多斯高崖壁(菲萊第二次停下的陰影牆)
  const cliffX = Math.max(0, x - 174);
  const cliffZ = Math.exp(-(((z + 6) / 48) ** 2));
  const cliff = Math.min(28, cliffX * 1.25) * cliffZ;
  const pad0 = lndSm(Math.max(0, (r - 8) / 14));
  const pad2 = lndSm(Math.max(0, (Math.hypot(x - 168, z) - 7) / 10));
  const curve = Math.min(34, r2 / 8500);
  return h * Math.min(pad0, pad2) + cliff - curve + Math.sin(x * 0.28) * Math.cos(z * 0.3) * 0.05;
}

function lndGroundTex(kind) {
  const B = LND_BODY[kind], c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = B.ground; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const v = (Math.random() - 0.5) * 68;
    g.fillStyle = `rgba(${v > 0 ? 255 : 10},${v > 0 ? 235 : 5},${v > 0 ? 210 : 0},${Math.abs(v) / 360})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3.5, 1 + Math.random() * 3.5);
  }
  const n = B.round ? 150 : 70;
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 3 + Math.random() * (B.round ? 14 : 11);
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.08, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(0.65, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.34)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

function lndBuildTerrain(body) {
  const B = LND_BODY[body], tileMeters = 22, tex = lndGroundTex(body); tex.repeat.set(760 / tileMeters, 760 / tileMeters);
  const seg = 128, span = 760, geo = new THREE.PlaneGeometry(span, span, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    // 邊緣區域平滑收斂至 y=0(有大氣世界)或曲面基準,讓外圍 apron 零接縫融合
    const edge = B.sky ? lndSm((378 - Math.max(Math.abs(x), Math.abs(z))) / 48) : 1;
    const y = lndTerrainH(x, z, body) * edge;
    pos.setY(i, y);
    // 頂點色只做明暗微調(1.0 基準),避免重複乘上基底色造成與外圍 apron 色差
    const shade = Math.max(0.74, Math.min(1.16, 1.0 + y * 0.032 * edge));
    col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: tex, vertexColors: true, roughness: body === 'titan' ? 0.78 : 0.96, metalness: 0.02,
  }));
  // 遠景延伸地景圓盤:共用同一紋理與平面 UV 比例,消除亮度與接縫斷層
  const apronR = B.sky ? 180000 : 12000;
  const apronGeo = B.sky ? new THREE.RingGeometry(240, apronR, 72, 2) : new THREE.RingGeometry(240, apronR, 64, 16);
  apronGeo.rotateX(-Math.PI / 2);
  const ap = apronGeo.attributes.position, auv = apronGeo.attributes.uv, curveK = body === 'c67p' ? 8500 : 11000;
  for (let i = 0; i < ap.count; i++) {
    const ax = ap.getX(i), az = ap.getZ(i);
    auv.setXY(i, (ax + 380) / tileMeters, (az + 380) / tileMeters);
    if (!B.sky) ap.setY(i, -Math.min(2800, (ax * ax + az * az) / curveK));
  }
  if (!B.sky) apronGeo.computeVertexNormals();
  const apron = new THREE.Mesh(apronGeo, new THREE.MeshStandardMaterial({
    map: tex, roughness: body === 'titan' ? 0.78 : 0.96, metalness: 0.02,
  }));
  apron.position.y = -0.18;
  return { terrain, apron };
}

function lndBuildHorizon(body) {
  const B = LND_BODY[body]; if (!B.sky || !B.pRad) return null;
  const R = B.pRad;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColA: { value: new THREE.Color(...B.surfA) },
      uColB: { value: new THREE.Color(...B.surfB) },
      uLimb: { value: new THREE.Color(...B.limb) },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.55, 0.55).normalize() },
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWorldPos, vWorldNorm;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uColA, uColB, uLimb, uSunDir;
      varying vec3 vWorldPos, vWorldNorm;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 n = normalize(vWorldNorm), v = normalize(cameraPosition - vWorldPos);
        float ndl = clamp(dot(n, uSunDir) * 0.72 + 0.34, 0.08, 1.0);
        float pat = 0.5 + 0.5 * sin(n.x * 26.0 + n.z * 19.0) * cos(n.z * 31.0 - n.y * 14.0);
        vec3 base = mix(uColB, uColA, pat);
        float rim = pow(clamp(1.0 - max(0.0, dot(n, v)), 0.0, 1.0), 3.0);
        vec3 col = base * ndl + uLimb * rim * 0.95;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 48), mat);
  sphere.position.set(0, -R - 200, 0);
  const haloMat = new THREE.ShaderMaterial({
    uniforms: { uLimb: { value: new THREE.Color(...B.limb) } },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWN, vWP;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz; vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uLimb;
      varying vec3 vWN, vWP;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 n = normalize(vWN), v = normalize(cameraPosition - vWP);
        float rim = pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), 2.4);
        gl_FragColor = vec4(uLimb, rim * 0.55);
      }`,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.032, 64, 36), haloMat);
  halo.position.copy(sphere.position);
  const g = new THREE.Group(); g.add(sphere, halo);
  return g;
}

function lndBuildSmallBodyBackdrop(body) {
  if (body !== 'eros' && body !== 'c67p') return null;
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: body === 'eros' ? 0x766f66 : 0x383633, roughness: 0.96, metalness: 0.02, flatShading: true });
  if (body === 'c67p') {
    // 雙葉橡皮鴨形 67P 彗核遠景剪影(高空 >200m 時顯示在下方背景)
    const lobeA = new THREE.Mesh(new THREE.IcosahedronGeometry(1100, 2), mat); lobeA.scale.set(1.3, 0.85, 0.95); lobeA.position.set(-650, -1450, -260);
    const lobeB = new THREE.Mesh(new THREE.IcosahedronGeometry(760, 2), mat); lobeB.scale.set(1.1, 0.88, 0.92); lobeB.position.set(780, -1380, 180);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(360, 420, 750, 16), mat); neck.rotation.z = Math.PI / 2; neck.position.set(120, -1410, 0);
    // 微弱陽光氣體噴流扇(使用柔邊圓粒子)
    const jp = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) {
      const t = Math.random(); jp[i * 3] = (Math.random() - 0.5) * 400 + 80; jp[i * 3 + 1] = -1050 + t * 1100; jp[i * 3 + 2] = (Math.random() - 0.5) * 400;
    }
    const jet = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(jp, 3)),
      new THREE.PointsMaterial({ color: 0xaad4ff, size: 120, map: lndSoftTex(), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(lobeA, lobeB, neck, jet);
  } else {
    // 433 愛神星彎曲花生形地平線山脊遠景
    const mA = new THREE.Mesh(new THREE.IcosahedronGeometry(1400, 2), mat); mA.scale.set(1.8, 0.72, 0.95); mA.position.set(-900, -1750, -200);
    const mB = new THREE.Mesh(new THREE.IcosahedronGeometry(1250, 2), mat); mB.scale.set(1.6, 0.7, 0.92); mB.position.set(950, -1700, 180);
    g.add(mA, mB);
  }
  return g;
}

function lndBuildRocks(body) {
  const B = LND_BODY[body], g = new THREE.Group();
  const isIce = body === 'titan';
  const geo = isIce ? new THREE.IcosahedronGeometry(1, 2) : new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: B.rock, roughness: isIce ? 0.48 : 0.95, metalness: 0.02, flatShading: !isIce,
  });
  const count = body === 'mars' ? 280 : isIce ? 220 : 320;
  for (let i = 0; i < count; i++) {
    const r = new THREE.Mesh(geo, mat);
    const s = Math.pow(Math.random(), 2.8) * (body === 'c67p' || body === 'eros' ? 1.55 : isIce ? 0.52 : 1.15) + 0.08;
    const a = Math.random() * 6.283;
    const d = (body === 'c67p' || body === 'eros' ? 9 : 6) + Math.pow(Math.random(), 1.45) * 280;
    const rx = Math.cos(a) * d + (body === 'mars' && Math.random() < 0.35 ? 110 : 0);
    const rz = Math.sin(a) * d;
    const ry = lndTerrainH(rx, rz, body);
    if (isIce) r.scale.set(s * (0.9 + Math.random() * 0.5), s * (0.42 + Math.random() * 0.2), s * (0.85 + Math.random() * 0.4));
    else r.scale.set(s * (0.8 + Math.random() * 0.7), s * (0.55 + Math.random() * 0.55), s * (0.8 + Math.random() * 0.7));
    r.position.set(rx, ry + s * 0.28, rz);
    r.rotation.set(isIce ? 0.1 * Math.random() : Math.random() * 2, Math.random() * 6.28, isIce ? 0.1 * Math.random() : Math.random() * 2);
    g.add(r);
  }
  return g;
}

function lndBuildHazeClouds() {
  const N = 48, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.283, d = 8 + Math.random() * 48;
    pos[i * 3] = Math.cos(a) * d;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 80;
    pos[i * 3 + 2] = Math.sin(a) * d;
  }
  const p = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ color: 0xe69546, size: 18, sizeAttenuation: true, map: lndSoftTex(), transparent: true, opacity: 0.24, depthWrite: false })
  );
  p.userData.base = Float32Array.from(pos);
  p.frustumCulled = false;
  return p;
}

function lndBuildStreams(N = 150) {
  const pos = new Float32Array(N * 6), seed = [];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.283, r = 0.25 + Math.random() * 0.85;
    seed.push(Math.cos(a) * r, (Math.random() - 0.5) * 2, Math.sin(a) * r);
  }
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
    new THREE.LineBasicMaterial({ color: 0xffd29a, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  lines.userData = { seed, N };
  lines.frustumCulled = false;
  return lines;
}

/* ---------- 高精細探測器與著陸零件(單位:公尺) ---------- */
const lndMat = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.52, metalness: 0.25 }, o));

function lndShell(r) {
  const g = new THREE.Group();
  const hsMat = lndMat({ color: 0x352b24, roughness: 0.88, metalness: 0.1, emissive: 0x000000 });
  const hs = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.14, r * 0.56, 36), hsMat);
  hs.rotation.x = Math.PI; hs.position.y = -r * 0.28;
  const bs = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.34, r * 0.98, r * 0.96, 36), lndMat({ color: 0xe9e6de, roughness: 0.55, metalness: 0.12 }));
  bs.position.y = r * 0.48;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.34, r * 0.16, 24), lndMat({ color: 0xb0aca2, metalness: 0.5 }));
  cap.position.y = r * 1.02;
  g.add(hs, bs, cap);
  g.userData = { hs, bs, cap, r };
  return g;
}

function lndParaTex(binary) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  if (!binary) {
    for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? '#f4f1ea' : '#e66425'; x.fillRect(i * (256 / 24), 0, 256 / 24 + 0.5, 64); }
  } else {
    // 毅力號 "Dare Mighty Things" 紅白二進位同心圓環示意塗裝
    const rings = [[0, 14, true], [14, 28, false], [28, 44, true], [44, 64, false]];
    x.fillStyle = '#f5f2eb'; x.fillRect(0, 0, 256, 64);
    for (const [y0, y1, pat] of rings) {
      for (let i = 0; i < 32; i++) {
        const red = pat ? ((i * 7 + y0) % 5 !== 0) : (i % 3 === 0);
        x.fillStyle = red ? '#d9481f' : '#f5f2eb';
        x.fillRect(i * 8, y0, 8.2, y1 - y0);
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}

function lndParachute(R, lineLen, binary) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(R, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.47);
  const cn = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: lndParaTex(binary), side: THREE.DoubleSide, roughness: 0.85, metalness: 0, emissive: 0x221008,
  }));
  cn.position.y = lineLen; g.add(cn);
  const pts = [], N = 24;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, rr = R * Math.sin(Math.PI * 0.47), yy = lineLen + R * Math.cos(Math.PI * 0.47);
    pts.push(0, 0, 0, Math.cos(a) * rr, yy, Math.sin(a) * rr);
  }
  const ln = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)),
    new THREE.LineBasicMaterial({ color: 0xe6e4de, transparent: true, opacity: 0.82 })
  );
  g.add(ln); g.userData = { cn, R, lineLen }; return g;
}

function lndRoverStandin(s, warmGold) {
  const g = new THREE.Group();
  const bodyCol = warmGold ? 0xd9d2c4 : 0xd5d8dc;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6 * s, 0.78 * s, 1.85 * s), lndMat({ color: bodyCol, roughness: 0.45 }));
  deck.position.y = 0.92 * s;
  const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.28 * s, 0.85 * s, 12), lndMat({ color: 0x3b3d42, roughness: 0.6 }));
  rtg.rotation.z = -0.45; rtg.position.set(-1.35 * s, 1.05 * s, 0);
  const rtgFin = new THREE.Mesh(new THREE.BoxGeometry(0.7 * s, 0.55 * s, 0.65 * s), lndMat({ color: 0x23252a }));
  rtgFin.rotation.z = -0.45; rtgFin.position.set(-1.42 * s, 1.05 * s, 0);
  const wm = lndMat({ color: 0x252528, roughness: 0.88, metalness: 0.35 }), sm = lndMat({ color: 0x8f949e, metalness: 0.7 });
  for (const sx of [-1.05, 0.05, 1.05]) for (const sz of [-1.08, 1.08]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.26 * s, 0.36 * s, 18), wm);
    w.rotation.x = Math.PI / 2; w.position.set(sx * s, 0.26 * s, sz * s);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.65 * s, 6), sm);
    strut.position.set(sx * s * 0.9, 0.58 * s, sz * s * 0.85); strut.rotation.x = sz > 0 ? 0.35 : -0.35;
    g.add(w, strut);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * s, 0.065 * s, 1.05 * s, 10), lndMat({ color: 0xd0d4da }));
  mast.position.set(0.88 * s, 1.78 * s, 0.32 * s);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44 * s, 0.24 * s, 0.34 * s), lndMat({ color: 0xe6e8ec }));
  head.position.set(0.92 * s, 2.35 * s, 0.32 * s);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 0.1 * s, 12), lndMat({ color: 0x1a3860, metalness: 0.8 }));
  lens.rotation.z = Math.PI / 2; lens.position.set(1.16 * s, 2.35 * s, 0.32 * s);
  g.add(deck, rtg, rtgFin, mast, head, lens);
  return g;
}

function lndSkyCraneRig() {
  const g = new THREE.Group(), flames = [];
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.9, 8), lndMat({ color: 0xdcd6c6, roughness: 0.45, metalness: 0.4 }));
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.65, 0.25, 8), lndMat({ color: 0xb99748, metalness: 0.65 }));
  topCap.position.y = 0.56;
  g.add(frame, topCap);
  // 4 組雙聯外傾 25° 反推引擎(8 具 MLE)
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + i * Math.PI * 0.5, cx = Math.cos(a) * 1.9, cz = Math.sin(a) * 1.9;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.3, 0.45), lndMat({ color: 0x7a7e86, metalness: 0.6 }));
    arm.position.set(cx * 0.88, -0.05, cz * 0.88); arm.rotation.y = -a;
    const pod = new THREE.Group(); pod.position.set(cx, -0.2, cz); pod.rotation.order = 'YXZ'; pod.rotation.y = -a; pod.rotation.z = -0.32;
    for (const dz of [-0.22, 0.22]) {
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.20, 0.42, 12), lndMat({ color: 0x3b3d42, metalness: 0.8 }));
      noz.position.set(0, -0.2, dz);
      const fl = lndFlame(0xfff4d6, 0xff7e30); fl.position.set(0, -0.4, dz); fl.scale.set(0.28, 4.8, 0.28);
      pod.add(noz, fl); flames.push(fl);
    }
    g.add(arm, pod);
  }
  const cables = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24), 3)),
    new THREE.LineBasicMaterial({ color: 0xeae8e0 })
  );
  cables.frustumCulled = false;
  g.userData = { flames, cables };
  return { stage: g, flames, cables };
}

function lndAirbagRig(isPathfinder) {
  // 24 瓣真實立體氣囊球體
  const bag = new THREE.Group();
  const lobeMat = new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.82, metalness: 0.04 });
  const phi = (1 + Math.sqrt(5)) / 2;
  const dirs = [];
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
    dirs.push([0, s1, s2 * phi], [s1, s2 * phi, 0], [s2 * phi, 0, s1]);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI * 2 / 12;
    dirs.push([Math.cos(a) * 1.6, ((i % 2) ? 0.65 : -0.65), Math.sin(a) * 1.6]);
  }
  const lobeGeo = new THREE.SphereGeometry(1.05, 16, 12);
  for (const v of dirs) {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    const m = new THREE.Mesh(lobeGeo, lobeMat);
    m.position.set(v[0] / len * 1.35, v[1] / len * 1.35, v[2] / len * 1.35);
    bag.add(m);
  }
  // 3 片展開太陽能花瓣
  const petals = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.14, 3), lndMat({ color: 0xc29e4c, metalness: 0.6 }));
  basePlate.position.y = 0.08; petals.add(basePlate);
  const pGeo = new THREE.BoxGeometry(1.65, 0.06, 1.45);
  const cellMat = lndMat({ color: 0x16294a, emissive: 0x081326, roughness: 0.35, metalness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const piv = new THREE.Group(); piv.rotation.y = i * Math.PI * 2 / 3;
    const hinge = new THREE.Group(); hinge.position.set(0.85, 0.1, 0);
    const panel = new THREE.Mesh(pGeo, lndMat({ color: 0xd9d4c8 })); panel.position.set(0.82, 0, 0);
    const solar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 1.22), cellMat); solar.position.set(0.82, 0.015, 0);
    hinge.add(panel, solar); piv.add(hinge); piv.userData.hinge = hinge; petals.add(piv);
  }
  let sojourner = null;
  if (isPathfinder) {
    sojourner = lndRoverStandin(0.32, false);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.03, 0.48), cellMat);
    sp.position.set(0, 0.42, 0); sojourner.add(sp);
  }
  return { bag, petals, sojourner, bridle: new THREE.Line(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -1, 0], 3)),
    new THREE.LineBasicMaterial({ color: 0xe6e0d4 })
  ) };
}

function lndTripod(isInSight) {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 0.24, 8), lndMat({ color: 0xd5d2c9 }));
  deck.position.y = 1.0;
  const foil = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.15, 0.32, 8), lndMat({ color: 0xc89f3c, metalness: 0.72, roughness: 0.35 }));
  foil.position.y = 0.78;
  g.add(deck, foil);
  // 3 支可動展開腳架
  const legs = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const piv = new THREE.Group(); piv.rotation.y = i * Math.PI * 2 / 3;
    const arm = new THREE.Group(); arm.position.set(0.95, 0.78, 0);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.28, 8), lndMat({ color: 0x5c6068, metalness: 0.6 }));
    strut.position.set(0.32, -0.45, 0); strut.rotation.z = 0.56;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 14), lndMat({ color: 0x3b3d42, metalness: 0.7 }));
    foot.position.set(0.64, -0.82, 0);
    arm.add(strut, foot); piv.add(arm); piv.userData.arm = arm; legs.add(piv);
  }
  // 2 組 Ultraflex 圓扇太陽能板
  const pan = new THREE.Group();
  const fanMat = lndMat({ color: 0x162b52, emissive: 0x071329, roughness: 0.35, metalness: 0.45 });
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.035, 32), fanMat);
    wing.position.set(sx * 2.05, 1.08, 0);
    wing.userData.sx = sx;
    pan.add(wing);
  }
  // 甲板儀器 + 機械臂 (+ 洞察號 SEIS 金鐘罩)
  const inst = new THREE.Group();
  const armBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.15), lndMat({ color: 0x9aa0aa }));
  armBase.position.set(0.15, 1.2, 0.75); armBase.rotation.x = -0.18;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8), lndMat({ color: 0xd0d4da }));
  mast.position.set(-0.4, 1.45, -0.3);
  inst.add(armBase, mast);
  if (isInSight) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), lndMat({ color: 0xc89a38, metalness: 0.75 }));
    dome.position.set(-0.2, 1.12, 0.38); inst.add(dome);
  }
  g.add(legs, pan, inst);
  g.userData = { legs, pan };
  return g;
}

function lndZhurongRig() {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 2.4), lndMat({ color: 0xcfd3da, metalness: 0.4 }));
  deck.position.y = 1.15;
  const foil = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.1, 0.45, 8), lndMat({ color: 0xd6a844, metalness: 0.72 }));
  foil.position.y = 0.85;
  g.add(deck, foil);
  // 4 支着陸腳
  const legs = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const piv = new THREE.Group(); piv.rotation.y = Math.PI * 0.25 + i * Math.PI * 0.5;
    const arm = new THREE.Group(); arm.position.set(1.15, 0.88, 0);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.38, 8), lndMat({ color: 0x5c6068, metalness: 0.6 }));
    strut.position.set(0.35, -0.5, 0); strut.rotation.z = 0.55;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.05, 12), lndMat({ color: 0x3b3d42 }));
    foot.position.set(0.7, -0.9, 0);
    arm.add(strut, foot); piv.add(arm); piv.userData.arm = arm; legs.add(piv);
  }
  // 甲板上的祝融號(雙蝶翼太陽能板 + 展開軌道)
  const pan = new THREE.Group();
  const rover = lndRoverStandin(0.55, false); rover.position.y = 1.35;
  const wingMat = lndMat({ color: 0x18305e, emissive: 0x071530, roughness: 0.35, metalness: 0.45 });
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.92), wingMat);
    w.position.set(0, 1.9, sx * 0.9); w.userData.sx = sx; w.userData.isZhurong = true;
    pan.add(w);
  }
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.04, 0.9), lndMat({ color: 0x9aa0aa }));
  ramp.position.set(1.65, 0.72, 0); ramp.rotation.z = -0.68;
  pan.add(rover, ramp);
  g.add(legs, pan); g.userData = { legs, pan }; return g;
}

function lndHuygens() {
  const g = new THREE.Group();
  const d = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.24, 0.34, 40), lndMat({ color: 0xd9a742, metalness: 0.65, roughness: 0.38 }));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.96, 0.34, 28), lndMat({ color: 0xced2d9, metalness: 0.4 }));
  top.position.y = 0.32;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 8), lndMat({ color: 0xe6e8ec }));
  ant.position.set(0.25, 0.62, 0);
  // 外緣 36 片自旋翼片(清楚呈現自旋特徵)
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI * 2 / 36, fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.03), lndMat({ color: 0xe3dfd4 }));
    fin.position.set(Math.cos(a) * 1.32, 0.04, Math.sin(a) * 1.32); fin.rotation.y = -a + 0.35; g.add(fin);
  }
  g.add(d, top, ant); return g;
}

function lndNearStandin() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.65, 8), lndMat({ color: 0xc8a43b, metalness: 0.72, roughness: 0.34 }));
  b.position.y = 1.0; g.add(b);
  const sm = lndMat({ color: 0x162b52, emissive: 0x071329, roughness: 0.32, metalness: 0.45 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5, p = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 1.2), sm);
    p.position.set(Math.cos(a) * 1.9, 1.15, Math.sin(a) * 1.9); p.rotation.y = -a; g.add(p);
  }
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.08, 0.25, 24), lndMat({ color: 0xebe9e2, roughness: 0.4 }));
  dish.position.y = 1.95; g.add(dish);
  return g;
}

function lndRosettaStandin() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.0, 2.0), lndMat({ color: 0x333844, metalness: 0.6 }));
  const foil = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.05), lndMat({ color: 0xcfa43b, metalness: 0.72 }));
  const sm = lndMat({ color: 0x162b52, emissive: 0x07142b, roughness: 0.35, metalness: 0.45 });
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.06, 2.2), sm);
    w.position.set(sx * 5.2, 0, 0); g.add(w);
  }
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.1, 0.35, 24), lndMat({ color: 0xe9e7e0 }));
  dish.rotation.x = Math.PI * 0.5; dish.position.set(0, 0, 1.25);
  g.add(b, foil, dish); return g;
}

function lndPhilae() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.78, 6), lndMat({ color: 0x3b4d6e, metalness: 0.55 }));
  body.position.y = 0.92;
  const solar = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.68, 6), lndMat({ color: 0x1d3f7a, emissive: 0x0b1f44, roughness: 0.3 }));
  solar.position.y = 0.92;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 0.12, 6), lndMat({ color: 0xe6e8ee, metalness: 0.65 }));
  top.position.y = 1.35;
  const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.16, 6), lndMat({ color: 0xd9ad42, metalness: 0.75 }));
  foil.position.y = 0.62;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.65, 6), lndMat({ color: 0xf4f6fa }));
  ant.position.set(-0.22, 1.66, 0.15);
  g.add(body, solar, top, foil, ant);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 6), lndMat({ color: 0xc2c8d2, metalness: 0.7 }));
    leg.position.set(Math.cos(a) * 0.52, 0.45, Math.sin(a) * 0.52);
    leg.rotation.set(Math.sin(a) * 0.52, 0, -Math.cos(a) * 0.52);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.06, 8), lndMat({ color: 0x9aa0aa }));
    foot.position.set(Math.cos(a) * 0.8, 0.03, Math.sin(a) * 0.8);
    g.add(leg, foot);
  }
  return g;
}

/* ---------- 資源銷毀(防止多次切換導致 WebGL context lost) ---------- */
function lndDispose(S) {
  if (!S || !S.scene) return;
  const keep = new Set([LND.softTex]);
  S.scene.traverse((o) => {
    if (o.userData && o.userData._shared) return;
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (!m) continue;
      if (m.map && !keep.has(m.map) && !(m.map.userData && m.map.userData._shared)) m.map.dispose();
      m.dispose();
    }
  });
}

/* ---------- 啟動 ---------- */
function lndStart(tag) {
  const c = LND_CFG[tag]; if (!c || typeof THREE === 'undefined' || !SOL.ready) return;
  LND.tag = tag;
  const runId = ++LND.runId;
  if (typeof evStop === 'function') evStop(false);
  if (typeof JRN !== 'undefined' && JRN.on) jrnStop(true);
  if (typeof S5 !== 'undefined' && S5.hist) solHistStop(false);
  if (typeof FREE !== 'undefined' && FREE.on && typeof solFreeToggle === 'function') solFreeToggle(false);
  if (LND.on) lndStop(true);

  const B = LND_BODY[c.body], scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff8ee, c.body === 'titan' ? 1.55 : 2.95);
  const amb = new THREE.AmbientLight(B.sky ? 0xc29e8b : 0x454952, B.sky ? 0.82 : 0.42);
  sun.position.set(-0.45, 0.55, 0.55).multiplyScalar(1e5);
  scene.add(sun, amb);
  lndEnsureEnv(scene, runId);

  const { terrain, apron } = lndBuildTerrain(c.body);
  scene.add(terrain, apron);
  const horizon = lndBuildHorizon(c.body); if (horizon) scene.add(horizon);
  const smallBackdrop = lndBuildSmallBodyBackdrop(c.body); if (smallBackdrop) scene.add(smallBackdrop);
  const rocks = lndBuildRocks(c.body); scene.add(rocks);

  // 星空(所有世界在高空都能看見真實星空)
  const stars = (() => {
    const gm = new THREE.BufferGeometry(), a = new Float32Array(2400 * 3);
    for (let i = 0; i < 2400; i++) {
      const u = Math.random() * 2 - 1, p = Math.random() * 6.283, r = Math.sqrt(1 - u * u);
      a[i * 3] = r * Math.cos(p) * 9e6; a[i * 3 + 1] = u * 9e6; a[i * 3 + 2] = r * Math.sin(p) * 9e6;
    }
    gm.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const s = new THREE.Points(gm, new THREE.PointsMaterial({
      color: 0xffffff, size: 2.2, sizeAttenuation: false, map: lndSoftTex(),
      transparent: true, opacity: 0.95, depthWrite: false, fog: false,
    }));
    s.frustumCulled = false; scene.add(s); return s;
  })();

  const V = new THREE.Group(); scene.add(V);
  const tpl = c.tpl, rS = tpl === 'skycrane' ? 2.25 : tpl === 'titan' ? 1.35 : 1.32;
  const skycraneRig = lndSkyCraneRig();
  const abRig = lndAirbagRig(c.pathfinder);
  const tripod = c.zhurong ? lndZhurongRig() : lndTripod(c.insight);

  const P = {
    shell: lndShell(rS),
    glow: lndPlasmaMesh(rS),
    chute: lndParachute(tpl === 'skycrane' ? 10.7 : tpl === 'titan' ? 4.4 : 7.0, tpl === 'skycrane' ? 38 : 28, !!c.binaryChute),
    flame: lndFlame(0xfff5dc, 0xff6e24),
    flames: skycraneRig.flames,
    hs: lndShell(rS),
    rover: lndRoverStandin(tpl === 'skycrane' ? 1.2 : 1.0, tag === '2011-070'),
    tripod,
    stage: skycraneRig.stage,
    bag: abRig.bag,
    petals: abRig.petals,
    bridle: abRig.bridle,
    sojourner: abRig.sojourner,
    disc: lndHuygens(),
    near: lndNearStandin(),
    rosetta: lndRosettaStandin(),
    philae: lndPhilae(),
    shadow: new THREE.Mesh(
      new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: lndSoftTex(), color: 0x160e08, transparent: true, opacity: 0, depthWrite: false })
    ),
  };

  V.add(P.shell, P.glow, P.chute, P.stage, P.disc, P.near, P.philae, P.bag, P.petals, P.bridle, P.tripod, P.rover, P.flame, P.stage.userData.cables);
  if (P.sojourner) V.add(P.sojourner);
  scene.add(P.rosetta);
  scene.add(P.shadow);
  const hsF = new THREE.Group(); scene.add(hsF); hsF.add(P.hs); P.hsF = hsF;
  const bsF = lndShell(rS); bsF.visible = false; scene.add(bsF); P.bsF = bsF;

  // 圓形柔邊隨機表面揚塵(獨立隨機種子,徹底消除規則條紋感)
  const dustCount = 240, dustSeeds = [];
  for (let j = 0; j < dustCount; j++) {
    dustSeeds.push([Math.random() * 6.283, Math.random(), 0.55 + Math.random() * 0.9, Math.random() * 6.283]);
  }
  const dustSize = (c.body === 'c67p' || c.body === 'eros') ? 0.72 : 1.15;
  const dust = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustCount * 3), 3)),
    new THREE.PointsMaterial({ color: B.dust, size: dustSize, sizeAttenuation: true, map: lndSoftTex(), transparent: true, opacity: 0, depthWrite: false })
  );
  dust.userData.seeds = dustSeeds;
  dust.frustumCulled = false; scene.add(dust);
  const hazeClouds = c.body === 'titan' ? lndBuildHazeClouds() : null;
  if (hazeClouds) scene.add(hazeClouds);
  const str = lndBuildStreams(150); scene.add(str);

  const phases = LND_TPL[tpl].map((p) => Object.assign({}, p));
  let total = 0; phases.forEach((p) => { p.t0 = total; total += p.d; p.t1 = total; });

  LND.S = {
    runId, c, B, tpl, rS, scene, sun, amb, terrain, apron, horizon, smallBackdrop, rocks, stars,
    V, P, dust, hazeClouds, str, phases, total, t: 0, i: -1, paused: false,
    user: { az: 0, el: 0, zoom: 1, until: 0 },
    az: 0.45,
    cam: { d: 24, target: new THREE.Vector3(), localOff: new THREE.Vector3(), el: 0.2, azOff: 0.4, snap: true },
    fog: B.sky ? new THREE.FogExp2(new THREE.Color().setRGB(...B.sky), 1e-6) : null,
    cam0: { fov: SOL.cam.fov, up: SOL.cam.up.clone() },
  };
  scene.fog = LND.S.fog;

  LND.on = true; SOL.el.classList.add('jrn-on'); SOL.scene.visible = false;
  SOL.cam.up.set(0, 1, 0); SOL.cam.fov = 50; SOL.cam.updateProjectionMatrix();
  if (typeof solTheatreSync === 'function') solTheatreSync();

  // 在 LND.S 與 LND.on 建立完成後才啟動 GLB 替換(確保快取命中時仍同步生效)
  if (tpl === 'skycrane') {
    const cur = tag === '2011-070';      // 好奇號用本站自製的好奇號模型,毅力號用 NASA 模型
    lndLoadGlb(cur ? 'gen/curiosity.glb' : 'perseverance.glb', cur ? { scale: 1.15 } : { scale: 1.15, rotY: Math.PI * 0.5, keepY: true, yOff: 0 }, runId, (grp) => {
      grp.position.copy(P.rover.position); grp.rotation.copy(P.rover.rotation); grp.visible = P.rover.visible;
      P.rover.visible = false; V.remove(P.rover); V.add(grp); P.rover = grp;
    });
  } else if (tpl === 'airbag' && !c.pathfinder) {
    lndLoadGlb('mer.glb', { scale: 0.181, rotY: 0 }, runId, (grp) => {
      grp.position.copy(P.rover.position); grp.rotation.copy(P.rover.rotation); grp.visible = P.rover.visible;
      P.rover.visible = false; V.remove(P.rover); V.add(grp); P.rover = grp;
    });
  } else if (tpl === 'eros') {
    lndLoadGlb('near.glb', { scale: 0.72, rotY: 0 }, runId, (grp) => {
      grp.position.copy(P.near.position); grp.rotation.copy(P.near.rotation); grp.visible = P.near.visible;
      P.near.visible = false; V.remove(P.near); V.add(grp); P.near = grp;
    });
  } else if (tpl === 'philae') {
    lndLoadGlb('rosetta.glb', { scale: 0.85, keepY: true, yOff: 0, rotY: 0.4 }, runId, (grp) => {
      grp.position.copy(P.rosetta.position); grp.rotation.copy(P.rosetta.rotation); grp.visible = P.rosetta.visible;
      P.rosetta.visible = false; scene.remove(P.rosetta); scene.add(grp); P.rosetta = grp;
    });
  }

  lndBar(); LND.bar.classList.remove('hidden');
  LND.bar.querySelector('#lndTitle').textContent = L(c.name[0], c.name[1]) + ' · ' + L(c.site[0], c.site[1]);
  LND.bar.querySelector('#lndPause').textContent = '⏸';
  const prog = LND.bar.querySelector('#lndProg');
  prog.querySelectorAll('u').forEach((u) => u.remove());
  phases.forEach((p) => {
    const u = document.createElement('u'); u.style.left = (p.t0 / total) * 100 + '%';
    u.className = 'ev-special'; u.title = L(p.zh, p.en); u.onclick = () => lndSeek(p.t0 + 0.01);
    prog.appendChild(u);
  });
  LND.bar.querySelector('#lndNote').textContent = L(
    `${c.date} · 示意動畫:高度與速度為任務公開節點內插,外形與動作為示意。` + (c.simple ? '(天問一號依公開資料簡化)' : '') + (c.trn ? '(毅力號另具地形相對導航避障)' : ''),
    `${c.date} · Illustrative landing animation: milestones interpolated from public mission data; visuals & timing schematic.`
  );
  lndHooks();
  lndFrame(0);
  setStatus(L('▶ 著陸過程:自動導演運鏡(可拖曳旋轉、滾輪縮放);⏭ 下一階段,✕ 離開', '▶ Landing theatre — auto-framed camera (drag to orbit, scroll to zoom); ⏭ next phase, ✕ exit'), 6000);
}

function lndBar() {
  if (LND.bar) return LND.bar;
  const d = document.createElement('div'); d.className = 'jrn-bar jrn-ui'; d.id = 'lndBar';
  d.innerHTML = `<div class="ev-top"><b id="lndTitle"></b><span class="ev-ctl"><button id="lndRe" title="${esc(L('從頭重播', 'Restart'))}">⟲</button><button id="lndPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">⏸</button><button id="lndNext" title="${esc(L('下一階段', 'Next phase'))}">⏭</button><button id="lndX" title="${esc(L('離開', 'Exit'))}">✕</button></span></div>
    <div class="ev-now" id="lndNow"></div><div class="ev-hud" id="lndHud"></div><div class="ev-prog" id="lndProg"><i id="lndFill"></i></div><div class="jrn-note" id="lndNote"></div>`;
  SOL.el.appendChild(d); LND.bar = d;
  d.querySelector('#lndX').onclick = () => { if (typeof solTheatreCancel === 'function') solTheatreCancel(); lndStop(false); };
  d.querySelector('#lndPause').onclick = () => { const S = LND.S; if (!S) return; S.paused = !S.paused; d.querySelector('#lndPause').textContent = S.paused ? '▶' : '⏸'; };
  d.querySelector('#lndNext').onclick = () => { const S = LND.S; if (!S) return; const i = Math.min(S.phases.length - 1, Math.max(0, S.i) + 1); lndSeek(S.phases[i].t0 + 0.01); };
  d.querySelector('#lndRe').onclick = () => lndStart(LND.tag);
  return d;
}

function lndSeek(t) {
  const S = LND.S; if (!S) return;
  S.t = Math.min(S.total - 0.001, Math.max(0, t));
  S.paused = false; S.cam.snap = true;
  if (LND.bar) LND.bar.querySelector('#lndPause').textContent = '⏸';
  lndFrame(0);
}

function lndStop(silent) {
  if (!LND.on) return;
  LND.on = false;
  const S = LND.S; LND.S = null;
  lndDispose(S);
  SOL.el.classList.remove('jrn-on');
  SOL.scene.visible = true;
  if (S && S.cam0) { SOL.cam.up.copy(S.cam0.up); SOL.cam.fov = S.cam0.fov; }
  SOL.cam.near = 1e-9; SOL.cam.far = 1e5; SOL.cam.updateProjectionMatrix();
  if (LND.bar) LND.bar.classList.add('hidden');
  SOL.view.snap = true;
  if (!silent) { if (typeof solTheatreSync === 'function') solTheatreSync(); if (SOL.sel) solInfoRender(); }
}

let _lh = false, _ldrag = null;
function lndHooks() {
  if (_lh) return; _lh = true;
  const f = (e) => {
    if (!LND.on || !LND.S || e.target !== SOL.r.domElement) return;
    e.stopImmediatePropagation();
    const U = LND.S.user;
    if (e.type === 'wheel') { e.preventDefault(); U.zoom = Math.min(20, Math.max(0.2, U.zoom * Math.exp(e.deltaY * 0.0012))); U.until = performance.now() + 5000; return; }
    if (e.type === 'pointerdown') { _ldrag = { x: e.clientX, y: e.clientY }; try { e.target.setPointerCapture(e.pointerId); } catch (_) {} }
    else if (e.type === 'pointerup' || e.type === 'pointercancel') _ldrag = null;
    else if (e.type === 'pointermove' && _ldrag) {
      U.az -= (e.clientX - _ldrag.x) * 0.006;
      U.el = Math.min(1.1, Math.max(-0.35, U.el + (e.clientY - _ldrag.y) * 0.005));
      _ldrag.x = e.clientX; _ldrag.y = e.clientY;
      U.until = performance.now() + 5000;
    }
  };
  for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel']) SOL.el.addEventListener(k, f, { capture: true, passive: false });
  document.addEventListener('keydown', (e) => {
    if (LND.on && e.key === 'Escape') { e.stopImmediatePropagation(); if (typeof solTheatreCancel === 'function') solTheatreCancel(); lndStop(false); }
  }, true);
}

/* ---------- 物理曲線與雙體安全框輔助 ---------- */
function lndBouncePos(u, body) {
  const heights = [15, 9.5, 5.8, 3.3, 1.8, 0.9, 0.35];
  const durs = [1, 0.85, 0.72, 0.56, 0.42, 0.30, 0.20];
  const tot = durs.reduce((a, b) => a + b, 0);
  let acc = 0, yRel = 0, hit = false, kIdx = 0;
  for (let k = 0; k < heights.length; k++) {
    const w = durs[k] / tot;
    if (u < acc + w) {
      const s = (u - acc) / w;
      yRel = 4 * heights[k] * s * (1 - s);
      hit = s < 0.14 || s > 0.88;
      kIdx = k;
      break;
    }
    acc += w;
  }
  const x = 175 * (1 - Math.pow(1 - Math.min(1, u), 2.1));
  const gy = lndTerrainH(x, 0, body);
  return { x, gy, y: gy + yRel + 2.45, hit, bounceIdx: kIdx };
}

function lndDualFrame(ax, ay, az, rA, bx, by, bz, rB) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, dist = Math.hypot(dx, dy, dz);
  return {
    fx: (ax + bx) * 0.5, fy: (ay + by) * 0.5, fz: (az + bz) * 0.5,
    fitR: dist * 0.5 + Math.max(rA, rB),
  };
}

function lndSetPlume(flame, time, power) {
  if (!flame || !flame.material || !flame.material.uniforms) return;
  flame.material.uniforms.uTime.value = time;
  flame.material.uniforms.uPower.value = power;
}

/* ---------- 每幀動畫更新 ---------- */
function lndFrame(dt) {
  const S = LND.S; if (!S || !LND.on) return;
  dt = Math.min(dt, 0.08);
  if (!S.paused) S.t = Math.min(S.total, S.t + dt);

  const t = S.t, P = S.P, c = S.c, tpl = S.tpl, body = c.body, B = S.B;
  const iRaw = S.phases.findIndex((p) => t < p.t1);
  const idx = t >= S.total ? S.phases.length - 1 : Math.max(0, iRaw);
  const ph = S.phases[idx];
  const u = t >= S.total ? 1 : (t - ph.t0) / Math.max(1e-4, ph.t1 - ph.t0);
  const sm = lndSm(u), show = new Set(ph.show.split(','));

  if (S.i !== idx) {
    if (S.i >= 0) S.cam.localOff.copy(S.V.position).sub(S.cam.target).multiplyScalar(-0.35);
    S.i = idx;
    const now = LND.bar.querySelector('#lndNow');
    now.innerHTML = `<b>${esc(L(`階段 ${idx + 1} / ${S.phases.length}`, `Phase ${idx + 1} / ${S.phases.length}`))}</b> ${esc(L(ph.zh, ph.en))}${c.src && idx === S.phases.length - 1 ? ` <a class="ev-bd" href="${esc(c.src)}" target="_blank" rel="noopener">${esc(L('來源', 'Source'))}↗</a>` : ''}`;
    now.classList.remove('flash'); void now.offsetWidth; now.classList.add('flash');
  }

  let h = ph.h[0] > 0 && ph.h[1] > 0 && ph.h[0] / ph.h[1] > 6
    ? Math.exp(lndLerp(Math.log(ph.h[0]), Math.log(ph.h[1]), u))
    : lndLerp(ph.h[0], ph.h[1], u);
  const v = ph.v[0] > 0 && ph.v[1] > 0
    ? Math.exp(lndLerp(Math.log(ph.v[0]), Math.log(ph.v[1]), u))
    : lndLerp(ph.v[0], ph.v[1], u);

  for (const k of ['shell', 'glow', 'chute', 'stage', 'disc', 'near', 'rosetta', 'philae', 'bag', 'petals', 'bridle', 'tripod', 'rover', 'flame']) {
    if (P[k]) P[k].visible = false;
  }
  if (P.sojourner) P.sojourner.visible = false;
  P.stage.userData.cables.visible = false;
  P.bsF.visible = false; P.hsF.visible = false;
  P.flames.forEach((f) => (f.visible = false));
  S.V.rotation.set(0, 0, 0);

  let vx = 0, vy = h, vz = 0;
  let fx = 0, fy = 0, fz = 0, fitR = S.rS * 2.5, fillFrac = ph.fill || 0.36;
  let camEl = ph.el || 0.2, dusty = false, dustSpread = 8, dustX = 0, dustZ = 0, shadowR = 0, shadowA = 0;

  if (tpl === 'skycrane') {
    const gy0 = lndTerrainH(0, 0, body);
    if (show.has('shell')) {
      P.shell.visible = true; P.shell.position.set(0, 0, 0);
      P.shell.userData.hs.visible = true;
      if (show.has('glow')) P.shell.rotation.z = -0.26;
    }
    if (show.has('back')) {
      P.shell.visible = true; P.shell.position.set(0, 0, 0);
      P.shell.userData.hs.visible = false; P.shell.rotation.z = Math.sin(t * 2.2) * 0.03;
    }
    if (show.has('rover0')) { P.rover.visible = true; P.rover.position.set(0, -2.5, 0); P.rover.rotation.set(0, 0, 0); }
    if (show.has('stage') && !show.has('shell')) {
      P.stage.visible = true; P.stage.position.set(0, 0, 0); P.stage.rotation.set(0, 0, 0);
      P.flames.forEach((fl) => { fl.visible = true; fl.scale.set(0.42, (ph.fly ? 6.6 : 5.2) + Math.sin(t * 42) * 0.35, 0.42); lndSetPlume(fl, t, ph.fly ? 1.2 : 1.0); });
      if (ph.fly) {
        vy = gy0;
        const flyF = Math.pow(sm, 1.35);
        P.stage.position.set(flyF * 34, 20 + flyF * 18, flyF * 10);
        P.stage.rotation.z = -Math.min(0.65, flyF * 0.72);
        P.rover.visible = true; P.rover.position.set(0, 0, 0);
        shadowR = 2.6; shadowA = 0.42;
        if (u < 0.38) {
          const dual = lndDualFrame(0, gy0 + 0.9, 0, 2.0, P.stage.position.x, gy0 + P.stage.position.y, P.stage.position.z, 3.0);
          fx = dual.fx; fy = dual.fy; fz = dual.fz; fitR = dual.fitR * 1.05;
        } else {
          const k = lndSm((u - 0.38) / 0.38);
          const dual = lndDualFrame(0, gy0 + 0.9, 0, 2.0, P.stage.position.x, gy0 + P.stage.position.y, P.stage.position.z, 3.0);
          fx = lndLerp(dual.fx, 0, k); fy = lndLerp(dual.fy, gy0 + 0.7, k); fz = lndLerp(dual.fz, 0, k);
          fitR = lndLerp(dual.fitR * 1.05, 1.45, k);
        }
        dusty = u < 0.45; dustSpread = 14 * (1 - u * 1.2);
      } else if (show.has('rover')) {
        // Phase 5: 懸停 20 m,纜繩穩緩將探測車從 -6 m 放至 -20 m(地面 gy0)
        vy = gy0 + 20;
        const rLocalY = lndLerp(-5.5, -20.0, sm);
        P.rover.visible = true; P.rover.position.set(0, rLocalY, 0);
        const cb = P.stage.userData.cables; cb.visible = true; cb.position.copy(P.stage.position);
        const a = cb.geometry.attributes.position.array;
        for (let j = 0; j < 3; j++) {
          const aa = j * 2.094;
          a.set([Math.cos(aa) * 1.25, -0.35, Math.sin(aa) * 0.95, Math.cos(aa) * 0.48, rLocalY + 0.85, Math.sin(aa) * 0.42], j * 6);
        }
        a.set([0, -0.35, 0, 0, rLocalY + 0.9, 0], 18);   // 中央臍帶線
        cb.geometry.attributes.position.needsUpdate = true;
        const dual = lndDualFrame(0, vy, 0, 3.4, 0, vy + rLocalY + 0.8, 0, 2.4);
        fx = dual.fx; fy = dual.fy; fz = dual.fz; fitR = Math.max(8.5, dual.fitR);
        const roverAlt = vy + rLocalY - gy0;
        dusty = roverAlt < 16; dustSpread = 12 + (1 - Math.min(1, roverAlt / 16)) * 6;
        shadowR = 2.6; shadowA = Math.max(0.08, 0.42 * (1 - roverAlt / 22));
      } else {
        // Phase 4: 後殼拋離並與起重機同框轉場
        vy = Math.max(gy0 + 20, h);
        P.rover.visible = true; P.rover.position.set(0, -1.9, 0);
        if (u < 0.42) {
          P.bsF.visible = true; P.bsF.userData.hs.visible = false;
          P.bsF.position.set(-u * 26, vy + u * 55, -u * 12); P.bsF.rotation.z = u * 0.7;
        }
        fx = 0; fy = vy - 1.0; fz = 0; fitR = 5.4;
        dusty = vy - gy0 < 40; dustSpread = 14;
      }
    } else {
      vy = Math.max(gy0 + 20, h);
      const hasChute = show.has('chute');
      fx = 0; fy = vy + (hasChute ? 18 : 0); fz = 0;
      fitR = hasChute ? 26 : 4.2;
      if (ph.hsSep && u < 0.65) {
        const hsPosY = vy - (8 + 85 * u);
        const dual = lndDualFrame(0, vy + 14, 0, 18, u * 18, hsPosY, u * 6, S.rS);
        const k = lndSm(1 - u / 0.65);
        fx = lndLerp(0, dual.fx, k); fy = lndLerp(vy + 18, dual.fy, k); fitR = lndLerp(26, dual.fitR, k);
      }
    }
  } else if (tpl === 'airbag') {
    const gy0 = lndTerrainH(0, 0, body);
    if (show.has('shell') || show.has('back')) {
      P.shell.visible = true; P.shell.position.set(0, 0, 0);
      P.shell.userData.hs.visible = !show.has('back');
      P.shell.rotation.z = show.has('glow') ? -0.25 : 0;
    }
    if (show.has('lander0')) { P.petals.visible = true; P.petals.position.set(0, -2.5, 0); P.petals.children.forEach((ch) => { if (ch.userData.hinge) ch.userData.hinge.rotation.z = 1.15; }); }
    if (ph.bagIn) {
      const drop = lndLerp(3.5, 19.5, sm);
      P.bag.visible = true; P.bag.position.set(0, -drop, 0);
      P.bag.scale.setScalar(0.15 + 0.85 * lndSm(u * 2.6));
      P.bridle.visible = true; P.bridle.position.set(0, 0, 0); P.bridle.scale.set(1, Math.max(0.5, drop - 1.5), 1);
      const dual = lndDualFrame(0, vy + 14, 0, 14, 0, vy - drop, 0, 3.0);
      fx = dual.fx; fy = dual.fy; fitR = dual.fitR;
    } else if (ph.cut) {
      P.shell.visible = false; P.chute.visible = false;
      const cutU = u < 0.55 ? 0 : (u - 0.55) / 0.45;
      vy = gy0 + lndLerp(42, 16, cutU * cutU);
      P.bag.visible = true; P.bag.position.set(0, 0, 0); P.bag.scale.setScalar(1);
      P.bridle.visible = u < 0.55; P.bridle.position.set(0, 20, 0); P.bridle.scale.set(1, 18, 1);
      P.bsF.visible = true; P.bsF.userData.hs.visible = false;
      P.bsF.position.set(cutU * 10, vy + 20 + cutU * 26, cutU * 4);
      P.flame.visible = u < 0.62;
      if (P.flame.visible) { P.flame.position.set(0, 20.5, 0); P.flame.scale.set(1.1, 8.5, 1.1); lndSetPlume(P.flame, t, 1.0); }
      const dual = lndDualFrame(0, vy, 0, 3.2, P.bsF.position.x, P.bsF.position.y, P.bsF.position.z, 2.2);
      const k = 1 - cutU * 0.7;
      fx = lndLerp(0, dual.fx, k); fy = lndLerp(vy, dual.fy, k); fitR = lndLerp(6.2, dual.fitR, k);
    } else if (ph.bounce) {
      const b = lndBouncePos(u, body);
      vx = b.x; vy = b.y;
      P.bag.visible = true; P.bag.scale.setScalar(1); P.bag.position.set(0, 0, 0);
      P.bag.rotation.set(u * 3.1, u * 1.4, -vx / 2.4);
      fx = vx; fy = (b.gy + vy) * 0.52; fitR = 5.6 + (vy - b.gy) * 0.28;
      dusty = b.hit; dustX = vx; dustSpread = 8.5;
      shadowR = 2.8; shadowA = Math.max(0.08, 0.45 * (1 - (vy - b.gy) / 18));
    } else if (ph.petals) {
      const gx = 175, gy = lndTerrainH(gx, 0, body);
      vx = gx; vy = gy;
      const deflate = lndSm(u * 2.4);
      P.bag.visible = u < 0.42; P.bag.scale.set(1 - deflate * 0.6, 1 - deflate * 0.9, 1 - deflate * 0.6); P.bag.position.set(0, 2.2 * (1 - deflate), 0);
      P.petals.visible = true; P.petals.position.set(0, 0.08, 0);
      const openU = lndSm((u - 0.22) / 0.45);
      P.petals.children.forEach((ch) => { if (ch.userData.hinge) ch.userData.hinge.rotation.z = (1 - openU) * 1.15; });
      if (c.pathfinder && P.sojourner) {
        P.sojourner.visible = u > 0.48;
        const rU = lndSm((u - 0.48) / 0.45);
        P.sojourner.position.set(lndLerp(0, 1.4, rU), 0.14, 0);
      } else {
        P.rover.visible = u > 0.45; P.rover.position.set(0, 0.16 + 0.08 * lndSm((u - 0.45) / 0.4), 0);
        P.rover.rotation.y = Math.sin(Math.max(0, u - 0.6) * 4) * 0.35;
      }
      fx = vx; fy = gy + 0.85; fitR = 3.2; shadowR = 2.6; shadowA = 0.4;
    } else {
      vy = Math.max(gy0 + 20, h);
      fx = 0; fy = vy + (show.has('chute') ? 14 : 0); fitR = show.has('chute') ? 20 : 4.2;
    }
  } else if (tpl === 'retro') {
    const gy0 = lndTerrainH(0, 0, body);
    if (show.has('shell') || show.has('back')) {
      P.shell.visible = true; P.shell.position.set(0, 0, 0);
      P.shell.userData.hs.visible = !show.has('back'); P.shell.rotation.z = show.has('glow') ? -0.25 : 0;
    }
    const legOpen = show.has('legs') ? (ph.h[0] === 5000 ? lndSm(u * 2.2) : 1) : 0;
    P.tripod.userData.legs.children.forEach((piv) => { if (piv.userData.arm) piv.userData.arm.rotation.z = -(1 - legOpen) * 0.9; });
    P.tripod.userData.pan.visible = false;
    if (show.has('lander0') || show.has('lander')) {
      P.tripod.visible = true;
      P.tripod.position.set(0, (ph.sep || ph.touch || ph.panels) ? 0 : -2.8, 0);
    }
    if (ph.sep) {
      P.shell.visible = false; P.chute.visible = false;
      vy = gy0 + h;
      if (u < 0.48) {
        P.bsF.visible = true; P.bsF.userData.hs.visible = false;
        P.bsF.position.set(u * 24, vy + 10 + u * 90, -u * 10);
      }
      P.flame.visible = true; P.flame.position.set(0, 0.35, 0);
      P.flame.scale.set(1.25, 4.9 + Math.sin(t * 45) * 0.4, 1.25); lndSetPlume(P.flame, t, 1.15);
      fx = 0; fy = vy + 0.4; fitR = 4.5;
      dusty = h < 32; dustSpread = 12; shadowR = 2.0; shadowA = Math.max(0.05, 0.38 * (1 - h / 35));
    } else if (ph.touch) {
      vy = gy0 + h; P.flame.visible = u < 0.25;
      if (P.flame.visible) { P.flame.position.set(0, 0.35, 0); P.flame.scale.set(1.0, 2.8 * (1 - u * 4), 1.0); lndSetPlume(P.flame, t, 1 - u * 4); }
      fx = 0; fy = vy + 0.7; fitR = 3.2; dusty = true; dustSpread = 13; shadowR = 2.1; shadowA = 0.42;
    } else if (ph.panels) {
      vy = gy0; P.tripod.userData.pan.visible = true;
      const panU = lndSm(u * 1.45);
      P.tripod.userData.pan.children.forEach((p) => {
        if (p.userData.isZhurong) { p.position.z = p.userData.sx * lndLerp(0.25, 0.92, panU); p.rotation.x = (1 - panU) * 1.2 * p.userData.sx; }
        else if (p.userData.sx != null) { p.position.x = p.userData.sx * lndLerp(0.6, 2.05, panU); p.scale.set(Math.max(0.12, panU), 1, 1); }
      });
      fx = 0; fy = gy0 + 0.9; fitR = 3.6; shadowR = 2.2; shadowA = 0.42;
    } else {
      vy = Math.max(gy0 + 20, h);
      fx = 0; fy = vy + (show.has('chute') ? 15 : 0); fitR = show.has('chute') ? 21 : 4.2;
    }
  } else if (tpl === 'titan') {
    const gy0 = lndTerrainH(0, 0, body);
    vy = Math.max(gy0, h);
    if (show.has('shell') || show.has('back')) {
      P.shell.visible = true; P.shell.position.set(0, 0, 0); P.shell.userData.hs.visible = !show.has('back'); P.shell.rotation.z = show.has('glow') ? -0.25 : 0;
    }
    if (show.has('disc0') || show.has('disc')) {
      P.disc.visible = true; P.disc.position.set(0, show.has('back') ? -2.6 : 0.18, 0);
      P.disc.rotation.y = ph.touch ? 1.2 : t * 0.45;
      P.disc.rotation.z = ph.touch ? 0.14 * lndSm(u * 2) : Math.sin(t * 1.1) * 0.04;
    }
    if (ph.touch) {
      const altTit = vy - gy0;
      const onGnd = lndSm(Math.max(0, 1 - altTit / 6));
      P.chute.visible = u < 0.75; P.chute.scale.setScalar(0.28);
      P.chute.position.set(onGnd * 3.8, lndLerp(0.3, -0.2, onGnd), 0);
      P.chute.rotation.z = -onGnd * 1.42;
      fx = 0; fy = vy + 0.6; fitR = 2.8 + Math.min(2.4, altTit * 0.08);
      dusty = altTit < 12 && u < 0.85; dustSpread = 5.0; shadowR = 1.6; shadowA = Math.max(0.08, 0.40 * (1 - altTit / 28));
    } else {
      const hasChute = show.has('chute') || show.has('drogue');
      fx = 0; fy = vy + (show.has('chute') ? 10 : show.has('drogue') ? 5 : 0);
      fitR = show.has('chute') ? 14 : show.has('drogue') ? 8.5 : 3.6;
    }
  } else if (tpl === 'eros') {
    const gy0 = lndTerrainH(0, 0, body);
    vy = Math.max(gy0 + (ph.touch || show.has('done') ? 0.55 : h), h);
    P.near.visible = true; P.near.position.set(0, 0, 0);
    if (ph.touch || show.has('done')) {
      vy = gy0 + 0.55; P.near.rotation.set(0.14, 0.5, 0.24);
      fx = 0; fy = vy + 0.4; fitR = 4.0;
      dusty = !!ph.touch && u < 0.7; dustSpread = 6.5; shadowR = 2.6; shadowA = 0.35;
    } else {
      P.near.rotation.set(0.1 * Math.sin(t * 0.6), t * 0.14, 0.05 * Math.cos(t * 0.5));
      if (show.has('flames')) {
        const burn = (u * 7.5 % 1) < 0.42;
        P.flame.visible = burn; P.flame.position.set(0, -0.5, 0); P.flame.scale.set(0.45, 3.0, 0.45); lndSetPlume(P.flame, t, 0.95);
      }
      fx = 0; fy = vy + 0.6; fitR = 4.2; shadowR = 2.6; shadowA = Math.max(0.05, 0.3 * (1 - h / 80));
    }
  } else if (tpl === 'philae') {
    const gy0 = lndTerrainH(0, 0, body);
    P.philae.visible = true; P.philae.position.set(0, 0, 0);
    if (ph.big) {
      vy = Math.max(gy0, h);
      P.rosetta.visible = u < 0.6;
      const sepD = 5 + Math.pow(u, 1.35) * 45;
      P.rosetta.position.set(-sepD * 0.35, vy + sepD, sepD * 0.2);
      P.rosetta.rotation.set(0.18, 0.4 + t * 0.05, -0.1);
      P.philae.rotation.set(0.12, t * 0.22, 0.06);
      if (u < 0.42) {
        const dual = lndDualFrame(0, vy + 0.7, 0, 1.8, P.rosetta.position.x, P.rosetta.position.y, P.rosetta.position.z, 6.2);
        const k = 1 - Math.max(0, u - 0.18) / 0.24;
        fx = lndLerp(0, dual.fx, k); fy = lndLerp(vy + 0.7, dual.fy, k); fz = lndLerp(0, dual.fz, k);
        fitR = lndLerp(2.8, dual.fitR, k);
      } else { fx = 0; fy = vy + 0.7; fitR = 2.8; }
    } else if (ph.touch1) {
      vy = gy0 + h; P.philae.rotation.set(0, 0.4, 0);
      fx = 0; fy = vy + 0.7; fitR = 2.8;
      dusty = h < 18; dustSpread = 6.0; shadowR = 1.3; shadowA = Math.max(0.08, 0.45 * (1 - h / 20));
    } else if (ph.bounce1) {
      vx = 136 * u; const gy = lndTerrainH(vx, 0, body);
      vy = gy + 4 * 92 * u * (1 - u); h = vy - gy;
      P.philae.rotation.set(u * 4.4, u * 3.1, u * 2.2);
      fx = vx; fy = vy + 0.4; fitR = 2.5 + Math.min(4.2, (vy - gy) * 0.045);
      shadowR = 1.3; shadowA = Math.max(0.06, 0.35 * (1 - (vy - gy) / 60));
    } else {
      vx = 136 + 32 * Math.min(1, u * 1.55); const gy = lndTerrainH(vx, 0, body);
      const hopY = u < 0.56 ? 4 * 20 * (u / 0.56) * (1 - u / 0.56) : 0;
      vy = gy + hopY; h = hopY;
      P.philae.rotation.set(lndLerp(4.4, 5.1, sm), lndLerp(3.1, 4.0, sm), lndLerp(0.3, 0.92, sm));
      fx = vx; fy = vy + 0.7; fitR = 2.4; dusty = u > 0.54 && u < 0.76; dustX = vx; dustSpread = 3.0;
      shadowR = 1.4; shadowA = 0.42;
    }
  }

  S.V.position.set(vx, vy, vz);
  if (S.smallBackdrop) S.smallBackdrop.visible = (vy - lndTerrainH(vx, vz, body)) > 140;

  // 電漿 / 傘張開 / 隔熱罩分離
  const heat = show.has('glow') ? Math.min(1, Math.sin(Math.min(1, u * 1.12) * Math.PI) * 1.35 + 0.15) : 0;
  if (heat > 0 && show.has('shell')) {
    P.glow.visible = true;
    P.glow.userData.bow.material.uniforms.uTime.value = t;
    P.glow.userData.bow.material.uniforms.uHeat.value = heat;
    P.glow.userData.wake.material.uniforms.uTime.value = t;
    P.glow.userData.wake.material.uniforms.uHeat.value = heat;
    P.shell.userData.hs.material.emissive.setRGB(0.88 * heat, 0.30 * heat, 0.05 * heat);
  } else {
    P.shell.userData.hs.material.emissive.setRGB(0, 0, 0);
  }
  if (!ph.touch && (show.has('chute') || (tpl === 'titan' && show.has('disc')))) {
    P.chute.visible = true;
    const inf = (idx === 1) ? lndSm(u * 4.2) : 1;
    P.chute.scale.setScalar(tpl === 'titan' && show.has('drogue') ? 0.45 : (0.18 + 0.82 * inf));
    P.chute.position.set(0, tpl === 'airbag' && show.has('lander') ? 1.8 : 0.4, 0);
    P.chute.rotation.set(Math.sin(t * 2.1) * 0.03, 0, Math.cos(t * 1.7) * 0.03);
  }
  if (ph.hsSep) {
    P.hsF.visible = u < 0.92;
    P.hsF.position.set(vx + u * 16, Math.max(0.2, vy - (8 + 85 * u)), vz + u * 6);
    P.hs.userData.hs.visible = true; P.hs.userData.bs.visible = false; P.hs.userData.cap.visible = false;
    P.hsF.rotation.set(u * 1.1, u * 0.7, u * 1.6);
  }

  // 地面接觸陰影
  if (shadowA > 0.01) {
    P.shadow.visible = true; P.shadow.position.set(vx, lndTerrainH(vx, vz, body) + 0.05, vz);
    P.shadow.scale.setScalar(shadowR); P.shadow.material.opacity = shadowA;
  } else P.shadow.visible = false;

  // 圓形柔邊隨機表面揚塵
  const dg = S.dust.geometry.attributes.position.array, dSeeds = S.dust.userData.seeds;
  S.dust.material.opacity = dusty ? ((body === 'c67p' || body === 'eros') ? 0.24 : 0.40) : 0;
  if (dusty && dSeeds) {
    const gyD = lndTerrainH(dustX, dustZ, body);
    for (let j = 0; j < dSeeds.length; j++) {
      const [a0, p0, spd, swirl] = dSeeds[j];
      const life = (p0 + t * spd * 0.8) % 1;
      const rr = (1.1 + life * Math.max(2.0, dustSpread - 1.1));
      const ang = a0 + swirl * 0.15 + life * 0.35;
      const hh = Math.sin(life * Math.PI) * (dustSpread * 0.20);
      dg[j * 3] = dustX + Math.cos(ang) * rr;
      dg[j * 3 + 1] = gyD + hh + 0.14;
      dg[j * 3 + 2] = dustZ + Math.sin(ang) * rr;
    }
    S.dust.geometry.attributes.position.needsUpdate = true;
  }

  // 土衛六高空動態甲烷雲層
  if (S.hazeClouds) {
    const altT = vy - lndTerrainH(vx, vz, body);
    const showHaze = altT > 12000 && altT < 130000;
    S.hazeClouds.visible = showHaze;
    if (showHaze) {
      S.hazeClouds.material.opacity = 0.25 * Math.min(1, (altT - 12000) / 15000);
      const pa = S.hazeClouds.geometry.attributes.position.array, bs = S.hazeClouds.userData.base;
      for (let j = 0; j < bs.length / 3; j++) {
        let cy = bs[j * 3 + 1] + ((t * 14 + j * 3) % 80) - 40;
        if (cy > 40) cy -= 80;
        pa[j * 3] = vx + bs[j * 3]; pa[j * 3 + 1] = vy + cy; pa[j * 3 + 2] = vz + bs[j * 3 + 2];
      }
      S.hazeClouds.geometry.attributes.position.needsUpdate = true;
    }
  }

  // 背景天空 / 大氣散射 / 弧形地平線 / 星空淡出
  const alt = Math.max(0, vy - lndTerrainH(vx, vz, body));
  if (B.sky) {
    const k = Math.min(1, alt / B.atm), kk = Math.pow(k, 0.42);
    const col = new THREE.Color().setRGB(B.sky[0] * (1 - kk), B.sky[1] * (1 - kk), B.sky[2] * (1 - kk));
    S.scene.background = col; S.fog.color.copy(col);
    S.fog.density = B.fog0 * Math.exp(-alt / B.fogH) + 1e-9;
    S.stars.material.opacity = Math.min(0.95, Math.pow(k, 0.85) * 0.95);
    S.stars.visible = S.stars.material.opacity > 0.03;
    if (S.horizon) S.horizon.visible = alt > 2500;
    S.terrain.visible = alt < 25000; S.apron.visible = alt < 25000; S.rocks.visible = alt < 6000;
  } else {
    S.scene.background = new THREE.Color(0x020307);
    S.stars.visible = true; S.stars.material.opacity = 0.95;
  }

  // 高速氣流線段(LineSegments,零方形粒子)
  const fast = !!B.sky && v > 25 && alt > 30;
  S.str.visible = fast;
  if (fast) {
    const sa = S.str.geometry.attributes.position.array, sd = S.str.userData.seed, N = S.str.userData.N;
    const box = Math.max(12, S.cam.d * 2.2), segLen = Math.min(box * 0.45, 2.5 + v * 0.015);
    S.str.material.color.setHex(heat > 0.2 ? 0xffb86a : 0xdde5f0);
    S.str.material.opacity = heat > 0.2 ? 0.65 : 0.35;
    for (let j = 0; j < N; j++) {
      let sy = (sd[j * 3 + 1] + t * (0.9 + Math.min(2.4, v * 0.002)) + j * 0.031) % 2;
      if (sy > 1) sy -= 2;
      const sx = sd[j * 3] * box, py = sy * box, sz = sd[j * 3 + 2] * box;
      sa[j * 6] = sx; sa[j * 6 + 1] = py; sa[j * 6 + 2] = sz;
      sa[j * 6 + 3] = sx; sa[j * 6 + 4] = py - segLen; sa[j * 6 + 5] = sz;
    }
    S.str.geometry.attributes.position.needsUpdate = true;
    S.str.position.set(fx, fy, fz);
  }

  // ---------- 鐵律 A & B:載具本地座標零延遲攝影機 + 螢幕安全框 ----------
  const aspect = Math.max(0.35, SOL.cam.aspect || (innerWidth / Math.max(1, innerHeight)));
  const vTan = Math.tan(THREE.MathUtils.degToRad(50) * 0.5), hTan = vTan * aspect;
  const effTan = Math.min(vTan, hTan * 1.15);
  const wantD = Math.max(fitR / (effTan * fillFrac), 3.6);
  const wantAzOff = ph.az != null ? ph.az : 0.35;

  const U = S.user, nowMs = performance.now(), wz = nowMs < U.until ? U.zoom : 1;
  if (S.cam.snap) {
    S.cam.d = wantD; S.cam.el = camEl; S.cam.azOff = wantAzOff; S.cam.localOff.set(0, 0, 0); S.cam.snap = false;
  } else {
    const kd = 1 - Math.exp(-dt * 2.4), ko = 1 - Math.exp(-dt * 4.0);
    S.cam.d = Math.exp(Math.log(S.cam.d) + (Math.log(wantD) - Math.log(S.cam.d)) * kd);
    S.cam.el += (camEl - S.cam.el) * kd;
    let dAz = wantAzOff - S.cam.azOff; dAz = Math.atan2(Math.sin(dAz), Math.cos(dAz));
    S.cam.azOff += dAz * kd;
    S.cam.localOff.multiplyScalar(1 - ko);
  }
  S.cam.target.set(fx, fy, fz);
  S.az += dt * 0.045;
  const az = S.az + S.cam.azOff + U.az;
  const el = Math.min(1.25, Math.max(-0.22, S.cam.el + U.el));
  const D = S.cam.d * wz;

  const camT = new THREE.Vector3(fx, fy, fz).add(S.cam.localOff);
  camT.y -= D * vTan * 0.13;   // 將焦點上提至畫面垂直 43% 黃金區,避開底部控制列
  let cy = camT.y + D * Math.sin(el);
  const cx = camT.x + D * Math.cos(el) * Math.cos(az), cz = camT.z + D * Math.cos(el) * Math.sin(az);
  const minCamY = lndTerrainH(cx, cz, body) + 0.9;
  if (alt < 25000 && cy < minCamY) cy = minCamY;

  S.camPos = new THREE.Vector3(cx, cy, cz);
  S.camT = camT;
  S.stars.position.copy(S.camPos);

  LND.bar.querySelector('#lndHud').textContent = L(B.zh, B.en) + ' · ' + L('高度 ', 'altitude ') + lndFmtH(Math.max(0, alt)) + ' · ' + L('速度(節點內插) ', 'speed (interpolated) ') + (v >= 1000 ? (v / 1000).toFixed(2) + ' km/s' : v >= 10 ? Math.round(v) + ' m/s' : v.toFixed(1) + ' m/s') + ' · ' + L('動畫 ', 'phase ') + (idx + 1) + '/' + S.phases.length;
  LND.bar.querySelector('#lndFill').style.width = (S.t / S.total) * 100 + '%';
  if (S.t >= S.total && !S.paused) { S.paused = true; LND.bar.querySelector('#lndPause').textContent = '▶'; }
}

function lndRender() {
  const S = LND.S, cam = SOL.cam; if (!S || !S.camPos) return;
  const D = S.camPos.distanceTo(S.camT);
  cam.position.copy(S.camPos); cam.up.set(0, 1, 0);
  cam.near = Math.max(0.05, D * 0.005); cam.far = 2e7; cam.fov = 50;
  cam.updateProjectionMatrix(); cam.lookAt(S.camT); cam.updateMatrixWorld(true);
  SOL.r.render(S.scene, cam);
}
