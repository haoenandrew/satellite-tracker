/* 行星 / 天體著陸示意動畫(太陽系模式,任務資訊卡的「著陸過程動畫」)
 * 涵蓋 data/mission_events.json 的 11 個著陸任務,依真實機制分成 5 套模板:
 *   skycrane  天空起重機(好奇號、毅力號)      airbag  氣囊彈跳(火星探路者、勇氣號、機會號)
 *   retro     動力反推著陸腳(鳳凰號、洞察號、天問一號) titan   濃霧傘降(惠更斯號 → 土衛六)
 *   small     無大氣微重力接觸(NEAR → 愛神星、菲萊 → 67P 彗核)
 * 誠實原則:各階段的「高度 / 速度」是任務公開資料的關鍵節點值(約略值),節點之間為內插;外形、動作、時間皆為示意,畫面有標示。
 * 渲染:借用太陽系的 WebGLRenderer(與旅程劇場相同做法,solRender() 開頭攔截 LND.on);單位 = 公尺,+Y 向上,著陸點在原點。 */
'use strict';

const LND = { on: false, S: null, bar: null };
const LND_BODY = {
  mars: { zh: '火星', en: 'Mars', sky: [0.78, 0.58, 0.42], ground: '#8d5a3b', rock: 0x6b4430, fogH: 11000, fog0: 9e-6, atm: 100000, g: 3.71 },
  titan: { zh: '土衛六', en: 'Titan', sky: [0.66, 0.42, 0.14], ground: '#5a4026', rock: 0x7a5c3a, fogH: 22000, fog0: 1.1e-4, atm: 160000, g: 1.35, round: true },
  eros: { zh: '愛神星', en: 'Eros', sky: null, ground: '#76716a', rock: 0x8a857c, g: 0.0059 },
  c67p: { zh: '67P 彗核', en: 'Comet 67P', sky: null, ground: '#3a3835', rock: 0x4a4743, g: 0.00001 },
};
const LND_CFG = {
  '2011-070': { tpl: 'skycrane', body: 'mars', name: ['好奇號', 'Curiosity'], site: ['蓋爾撞擊坑', 'Gale crater'], date: '2012-08-06 05:17 UTC', src: 'https://mars.nasa.gov/msl/mission/timeline/' },
  '2020-052': { tpl: 'skycrane', body: 'mars', name: ['毅力號', 'Perseverance'], site: ['傑澤羅撞擊坑', 'Jezero crater'], date: '2021-02-18 20:55 UTC', trn: true, src: 'https://mars.nasa.gov/mars2020/timeline/landing/' },
  '1996-068': { tpl: 'airbag', body: 'mars', name: ['火星探路者號', 'Mars Pathfinder'], site: ['阿瑞斯谷', 'Ares Vallis'], date: '1997-07-04', big: 15, src: 'https://mars.nasa.gov/MPF/' },
  '2003-027': { tpl: 'airbag', body: 'mars', name: ['勇氣號', 'Spirit'], site: ['古謝夫撞擊坑', 'Gusev crater'], date: '2004-01-04', big: 8, src: 'https://mars.nasa.gov/mer/' },
  '2003-032': { tpl: 'airbag', body: 'mars', name: ['機會號', 'Opportunity'], site: ['子午線高原', 'Meridiani Planum'], date: '2004-01-25', big: 8, src: 'https://mars.nasa.gov/mer/' },
  '2007-034': { tpl: 'retro', body: 'mars', name: ['鳳凰號', 'Phoenix'], site: ['火星北極平原', 'Martian northern plains'], date: '2008-05-25', src: 'https://mars.nasa.gov/phoenix/' },
  '2018-042': { tpl: 'retro', body: 'mars', name: ['洞察號', 'InSight'], site: ['伊利西姆平原', 'Elysium Planitia'], date: '2018-11-26 19:53 UTC', src: 'https://mars.nasa.gov/insight/' },
  '2020-049': { tpl: 'retro', body: 'mars', name: ['天問一號(祝融號)', 'Tianwen-1 (Zhurong)'], site: ['烏托邦平原', 'Utopia Planitia'], date: '2021-05-14/15', simple: true, src: 'https://www.nasa.gov/' },
  '1997-061': { tpl: 'titan', body: 'titan', name: ['惠更斯號', 'Huygens'], site: ['土衛六', 'Titan'], date: '2005-01-14', src: 'https://www.esa.int/Science_Exploration/Space_Science/Cassini-Huygens' },
  '1996-008': { tpl: 'eros', body: 'eros', name: ['NEAR Shoemaker', 'NEAR Shoemaker'], site: ['愛神星', '433 Eros'], date: '2001-02-12', src: 'https://near.jhuapl.edu/' },
  '2004-006': { tpl: 'philae', body: 'c67p', name: ['菲萊著陸器(羅塞塔號)', 'Philae (Rosetta)'], site: ['67P/楚留莫夫-格拉希門克彗核', 'Comet 67P/Churyumov–Gerasimenko'], date: '2014-11-12', src: 'https://www.esa.int/Science_Exploration/Space_Science/Rosetta' },
};
/* 各階段:d = 動畫秒數,h = [起,止] 高度(m),v = [起,止] 速度(m/s),cam = [距離 m, 仰角],show = 可見部件 */
const LND_TPL = {
  skycrane: [
    { zh: '進入火星大氣(約 125 公里,約 5.9 公里/秒):隔熱罩外的電漿把它燒得通紅,減速可達十幾個重力', en: 'Atmospheric entry (~125 km, ~5.9 km/s): plasma glows around the heat shield, decelerating at over 10 g', d: 6.5, h: [125000, 14000], v: [5900, 450], cam: [16, 0.05], show: 'shell,glow' },
    { zh: '降落傘展開(約 11 公里、約 405 公尺/秒,約 1.7 倍音速)', en: 'Parachute opens (~11 km, ~405 m/s, about Mach 1.7)', d: 4.2, h: [11500, 8200], v: [405, 120], cam: [45, 0.15], show: 'shell,chute', chute: 1 },
    { zh: '拋棄隔熱罩(約 8 公里),雷達開始量測離地高度', en: 'Heat shield jettisoned (~8 km); the radar begins measuring altitude', d: 4.5, h: [8200, 1700], v: [120, 80], cam: [45, 0.15], show: 'back,chute,hs,rover0', chute: 1, hsSep: true },
    { zh: '拋棄降落傘與後殼(約 1.6 公里),天空起重機點燃八具反推引擎,橫向避開傘與後殼', en: 'Parachute and backshell cut away (~1.6 km); the sky crane lights its eight thrusters and veers clear', d: 5.5, h: [1700, 22], v: [80, 3], cam: [32, 0.2], show: 'stage,rover0,flames', pow: true },
    { zh: '天空起重機懸停在約 20 公尺,用三條纜繩把探測車緩緩放到地面(觸地速度約 0.75 公尺/秒)', en: 'The sky crane hovers at ~20 m and lowers the rover on cables (touchdown ~0.75 m/s)', d: 6, h: [22, 20], v: [3, 0.75], cam: [28, 0.18], show: 'stage,rover,cables,flames', pow: true, lower: true },
    { zh: '觸地後切斷纜繩,起重機向一旁飛離墜毀,探測車開始火星任務', en: 'After touchdown the cables are cut; the crane flies off to crash a safe distance away and the rover begins its mission', d: 5, h: [20, 20], v: [0.75, 0], cam: [30, 0.2], show: 'stage,rover,flames,done', pow: true, fly: true },
  ],
  airbag: [
    { zh: '進入火星大氣(約 125 公里,約 5.4~7.3 公里/秒)', en: 'Atmospheric entry (~125 km, ~5.4–7.3 km/s)', d: 6, h: [125000, 11000], v: [6000, 450], cam: [14, 0.05], show: 'shell,glow' },
    { zh: '降落傘展開(約 9~10 公里),隨後拋棄隔熱罩', en: 'Parachute opens (~9–10 km), then the heat shield is released', d: 5, h: [10000, 3000], v: [400, 70], cam: [40, 0.15], show: 'back,chute,hs,lander0', chute: 1, hsSep: true },
    { zh: '著陸器沿繩索垂降到後殼下方,氣囊在約 300 公尺高處瞬間充氣', en: 'The lander is lowered on a bridle below the backshell; airbags inflate at ~300 m', d: 4.5, h: [3000, 300], v: [70, 60], cam: [26, 0.12], show: 'back,chute,lander,bag', chute: 1, bagIn: true },
    { zh: '約 100 公尺高處,三具火箭向下噴氣把垂直速度降到接近零,繩索在約 20 公尺處切斷,氣囊球自由落下', en: 'Rockets fire at ~100 m to cancel vertical speed; the bridle is cut at ~20 m and the airbag ball drops', d: 3.2, h: [300, 20], v: [60, 14], cam: [20, 0.15], show: 'back,lander,bag,flames', chute: 0, cut: true },
    { zh: '氣囊球著地後彈跳、翻滾多次(實際彈跳了數十次、滾了數百公尺)', en: 'The airbag ball bounces and rolls many times (dozens of bounces, hundreds of metres in reality)', d: 7, h: [20, 0], v: [14, 0], cam: [22, 0.2], show: 'lander,bag', bounce: true },
    { zh: '氣囊洩氣收回,三片「花瓣」放平,探測車站起來——著陸完成', en: 'The airbags deflate and retract, the three petals open flat and the rover stands up — landing complete', d: 5.5, h: [0, 0], v: [0, 0], cam: [10, 0.25], show: 'lander,petals,done', petals: true },
  ],
  retro: [
    { zh: '進入火星大氣(約 125 公里,約 5~5.6 公里/秒)', en: 'Atmospheric entry (~125 km, ~5–5.6 km/s)', d: 6, h: [125000, 13000], v: [5600, 450], cam: [14, 0.05], show: 'shell,glow' },
    { zh: '降落傘展開(約 11~13 公里),拋棄隔熱罩', en: 'Parachute opens (~11–13 km); the heat shield is released', d: 5, h: [12600, 5000], v: [430, 100], cam: [42, 0.15], show: 'back,chute,hs,lander0', chute: 1, hsSep: true },
    { zh: '著陸器腳架展開,雷達鎖定地面', en: 'Landing legs deploy and the radar locks on to the ground', d: 4, h: [5000, 1000], v: [100, 60], cam: [30, 0.15], show: 'back,chute,lander,legs', chute: 1 },
    { zh: '約 1 公里:著陸器與後殼分離,點燃一組脈衝反推引擎,自己減速下降', en: 'At ~1 km the lander separates from the backshell and fires its thrusters to slow itself', d: 6, h: [1000, 3], v: [60, 2.4], cam: [18, 0.2], show: 'lander,legs,flames,backfall', pow: true, sep: true },
    { zh: '觸地(約 2.4 公尺/秒),引擎熄火,塵土飄散', en: 'Touchdown at ~2.4 m/s; the engines cut off and dust settles', d: 3.5, h: [3, 0], v: [2.4, 0], cam: [14, 0.2], show: 'lander,legs,dust', touch: true },
    { zh: '展開太陽能板與科學儀器,開始火星任務', en: 'Solar arrays and instruments unfold and the mission begins', d: 5, h: [0, 0], v: [0, 0], cam: [12, 0.3], show: 'lander,legs,panels,done', panels: true },
  ],
  titan: [
    { zh: '進入土衛六大氣(約 1,270 公里,約 6 公里/秒):隔熱罩把速度降到約 400 公尺/秒', en: 'Entering Titan\'s atmosphere (~1,270 km, ~6 km/s): the heat shield slows it to ~400 m/s', d: 6, h: [1270000, 170000], v: [6000, 400], cam: [14, 0.05], show: 'shell,glow' },
    { zh: '主降落傘展開(約 160 公里),拋棄隔熱罩並換成較小的穩定傘', en: 'Main parachute opens (~160 km); the heat shield is released and a smaller drogue takes over', d: 5, h: [160000, 110000], v: [400, 100], cam: [36, 0.15], show: 'back,chute,hs,disc0', chute: 1, hsSep: true },
    { zh: '穿過橙色濃霧緩緩下降約 2 個半小時(動畫壓縮);沿途量測大氣成分、風與溫度', en: 'A ~2.5-hour descent through orange haze (compressed here), measuring composition, winds and temperature', d: 8, h: [110000, 25000], v: [100, 15], cam: [26, 0.2], show: 'disc,drogue', drogue: true },
    { zh: '雲霧退去,首次看見外太陽系天體的地表:河道與圓滾滾的冰卵石', en: 'The haze thins and, for the first time, the surface of an outer-solar-system world appears: channels and rounded ice cobbles', d: 6, h: [25000, 100], v: [15, 5], cam: [22, 0.25], show: 'disc,drogue' },
    { zh: '觸地(約 4.5 公尺/秒),落在像濕沙的地面上;之後傳回約 72 分鐘地表資料', en: 'Touchdown at ~4.5 m/s on damp-sand-like ground; it transmitted from the surface for about 72 minutes', d: 6, h: [100, 0], v: [5, 0], cam: [10, 0.3], show: 'disc,drogue,done', touch: true },
  ],
  eros: [
    { zh: '接近愛神星:NEAR 原本只是繞行的探測器(圖為示意高度約 3 公里)', en: 'Approaching Eros: NEAR was only meant to orbit (shown here from ~3 km up)', d: 7, h: [3000, 800], v: [4, 2.5], cam: [30, 0.3], show: 'near' },
    { zh: '四次點火減速下降,拍攝下降影像(最後一張影像離地約 120 公尺)', en: 'Four braking burns during the descent, imaging all the way (the last image was taken ~120 m up)', d: 7, h: [800, 6], v: [2.5, 1.6], cam: [14, 0.25], show: 'near,flames' },
    { zh: '輕觸地面(約 1.6~1.8 公尺/秒):這次降落並不在原計畫內,探測器是為軌道設計的', en: 'Soft contact at ~1.6–1.8 m/s — an unplanned landing by a probe built only to orbit', d: 5, h: [6, 0], v: [1.6, 0], cam: [9, 0.3], show: 'near,dust', touch: true },
    { zh: '著陸後還持續傳回訊號約 16 天——史上第一次登陸小行星', en: 'It kept transmitting for about 16 days — the first landing on an asteroid', d: 4, h: [0, 0], v: [0, 0], cam: [10, 0.3], show: 'near,done' },
  ],
  philae: [
    { zh: '與羅塞塔號分離(離彗核約 22.5 公里),菲萊自由下降約 7 小時(動畫壓縮)', en: 'Separation from Rosetta (~22.5 km from the nucleus); Philae falls freely for about 7 hours (compressed)', d: 7, h: [22500, 600], v: [1, 1], cam: [14, 0.3], show: 'philae', big: true },
    { zh: '第一次接觸彗核(約 1 公尺/秒):預定固定地面的魚叉與向下推力器都沒有動作', en: 'First touchdown (~1 m/s): neither the harpoons nor the cold-gas thruster fired to anchor it', d: 4, h: [600, 0], v: [1, 0.2], cam: [10, 0.3], show: 'philae,dust', touch1: true },
    { zh: '彈起約 100 公尺高,在微弱重力下飄了近 2 個小時(動畫壓縮)', en: 'It rebounded to ~100 m and drifted for almost two hours in the faint gravity (compressed)', d: 6, h: [0, 0], v: [0.4, 0.4], cam: [18, 0.35], show: 'philae', bounce1: true },
    { zh: '第二次接觸後再彈約 20 公尺,最後停在崖壁陰影下、傾斜的位置', en: 'A second touchdown and a ~20 m hop later, it came to rest tilted in the shadow of a cliff', d: 5, h: [0, 0], v: [0.1, 0], cam: [12, 0.3], show: 'philae,done', bounce2: true },
  ],
};
LND_TPL.eros.big = LND_TPL.philae.big = true;

/* ---------- 入口 ---------- */
function lndInfoHtml(m) {
  const c = LND_CFG[m.launch_tag]; if (!c) return '';
  return `<div class="sol-sub">${L('著陸過程動畫', 'Landing sequence')}</div><button class="sol-cta" id="lndPlay">${ic('play')}${L('著陸過程:從進入到觸地', 'Landing: entry to touchdown')}</button><div class="sol-src">${L('依公開資料繪製的示意動畫:各階段的高度與速度是任務公布的關鍵節點(約略值),節點之間為內插;外形、動作與時間為示意。', 'Illustrative animation from public mission data: altitudes and speeds are published key milestones (approximate) with interpolation in between; shapes, motions and timing are schematic.')}</div>`;
}
function lndBind(ex, s) { const b = ex.querySelector('#lndPlay'); if (b) b.onclick = () => lndStart(s.k); }

/* ---------- 模型零件(單位:公尺)---------- */
const lndMat = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.6, metalness: 0.2 }, o));
function lndShell(r) {   // 進入艙:隔熱罩(朝下,深色)+ 後殼(朝上,白色)
  const g = new THREE.Group(), hs = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.12, r * 0.55, 32), lndMat({ color: 0x2b2420, roughness: 0.9, emissive: 0x000000 })), bs = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.32, r * 0.95, r * 0.95, 32), lndMat({ color: 0xe8e6df }));
  hs.rotation.x = Math.PI; hs.position.y = -r * 0.275; bs.position.y = r * 0.475; g.add(hs, bs); g.userData = { hs, bs, r }; return g;
}
function lndParachute(R, lineLen) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(R, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), tex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#f2f0ea' : '#e8672a'; x.fillRect(i * 8, 0, 8, 8); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t; })();
  const cn = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9, metalness: 0, emissive: 0x201008 })); cn.position.y = lineLen; g.add(cn);
  const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = R * Math.sin(Math.PI * 0.46), yy = lineLen + R * Math.cos(Math.PI * 0.46); pts.push(0, 0, 0, Math.cos(a) * rr, yy, Math.sin(a) * rr); }
  const ln = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.8 })); g.add(ln);
  g.userData = { cn, R, lineLen }; return g;
}
function lndRover(s) {   // 探測車(示意):車體 + 六輪 + 桅桿
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(2.8 * s, 0.9 * s, 2.0 * s), lndMat({ color: 0xcfd2d6 })); body.position.y = 1.1 * s; g.add(body);
  const wm = lndMat({ color: 0x2a2a2c, roughness: 0.9 });
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.26 * s, 0.4 * s, 16), wm); w.rotation.x = Math.PI / 2; w.position.set(sx * 1.05 * s, 0.26 * s, sz * 1.15 * s); g.add(w); }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 1.2 * s, 8), lndMat({ color: 0x999999 })); mast.position.set(0.9 * s, 2.0 * s, 0.3 * s); g.add(mast);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4 * s, 0.2 * s, 0.3 * s), lndMat({ color: 0x777777 })); head.position.set(0.9 * s, 2.7 * s, 0.3 * s); g.add(head);
  const sp = new THREE.Mesh(new THREE.BoxGeometry(2.2 * s, 0.06 * s, 1.5 * s), lndMat({ color: 0x1b2a4a, emissive: 0x0a1020 })); sp.position.set(-0.2 * s, 1.62 * s, 0); g.add(sp); return g;
}
function lndTripod(solar) {   // 固定式著陸器(鳳凰號 / 洞察號):甲板 + 三腳 + 圓形太陽能板
  const g = new THREE.Group(), deck = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.2, 6), lndMat({ color: 0xcfd0d2 })); deck.position.y = 1.0; g.add(deck);
  const legs = new THREE.Group();
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), lndMat({ color: 0x555555 })), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 12), lndMat({ color: 0x444444 })); leg.position.set(Math.cos(a) * 1.0, 0.55, Math.sin(a) * 1.0); leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); foot.position.set(Math.cos(a) * 1.35, 0.03, Math.sin(a) * 1.35); legs.add(leg, foot); }
  const pan = new THREE.Group(); for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.04, 28), lndMat({ color: 0x1b2a4a, emissive: 0x0a1226 })); p.position.set(sx * 2.0, 1.15, 0); p.userData.sx = sx; pan.add(p); }
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 1.2), lndMat({ color: 0x8a8d92 })); arm.position.set(0, 1.2, 0.9); g.add(arm, legs, pan); g.userData = { legs, pan }; return g;
}
function lndHuygens() {
  const g = new THREE.Group(), d = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.35, 40), lndMat({ color: 0xd9d5cc, emissive: 0x15120e })), top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 0.3, 24), lndMat({ color: 0xbfc3c8 })); top.position.y = 0.3; g.add(d, top); return g;
}
function lndNear() {
  const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.5), lndMat({ color: 0xc8a638, emissive: 0x2a2204 })); g.add(b);
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 1.6), lndMat({ color: 0x1b2a4a, emissive: 0x0a1226 })); p.position.set(sx * 2.2, 0, 0); g.add(p); }
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.05, 0.25, 20), lndMat({ color: 0xdddddd })); dish.position.y = 1.0; g.add(dish); return g;
}
function lndPhilae() {
  const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 1.0), lndMat({ color: 0x8a8d91, emissive: 0x0e0f10 })); b.position.y = 0.95; g.add(b);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 6), lndMat({ color: 0x1b2a4a })); top.position.y = 1.38; g.add(top);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3, l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), lndMat({ color: 0x555555 })); l.position.set(Math.cos(a) * 0.65, 0.45, Math.sin(a) * 0.65); l.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); g.add(l); }
  return g;
}
function lndFlame() {
  const g = new THREE.Group();
  for (const [r, op, col] of [[1, 0.35, 0xff9a3c], [0.6, 0.6, 0xffd08a], [0.3, 0.9, 0xffffff]]) { const geo = new THREE.ConeGeometry(r, 1, 14, 1, true); geo.translate(0, -0.5, 0); g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))); }
  g.frustumCulled = false; return g;
}
function lndGroundTex(kind) {
  const B = LND_BODY[kind], c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = B.ground; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) { const v = (Math.random() - 0.5) * 60; g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 400})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  const n = B.round ? 160 : 60; for (let i = 0; i < n; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 3 + Math.random() * (B.round ? 14 : 10); const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.38)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

/* ---------- 啟動 ---------- */
function lndStart(tag) {
  const c = LND_CFG[tag]; if (!c || typeof THREE === 'undefined' || !SOL.ready) return; LND.tag = tag;
  if (typeof evStop === 'function') evStop(false);
  if (typeof JRN !== 'undefined' && JRN.on) jrnStop();
  if (typeof S5 !== 'undefined' && S5.hist) solHistStop(false);
  if (typeof FREE !== 'undefined' && FREE.on && typeof solFreeToggle === 'function') solFreeToggle(false);
  if (LND.on) lndStop(true);
  const B = LND_BODY[c.body], scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, c.body === 'titan' ? 1.4 : 3.0), amb = new THREE.AmbientLight(B.sky ? 0xb59a8a : 0x30343c, B.sky ? 0.7 : 0.25);
  sun.position.set(-0.45, 0.5, 0.55).multiplyScalar(1e5); scene.add(sun, amb);
  const gt1 = lndGroundTex(c.body), gt2 = lndGroundTex(c.body); gt1.repeat.set(2e4, 2e4); gt2.repeat.set(2e3, 2e3);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4e6, 64), new THREE.MeshStandardMaterial({ map: gt1, roughness: 1, metalness: 0 })); ground.rotation.x = -Math.PI / 2;
  const ground2 = new THREE.Mesh(new THREE.CircleGeometry(4e5, 64), new THREE.MeshStandardMaterial({ map: gt2, roughness: 1, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false })); ground2.rotation.x = -Math.PI / 2; ground2.position.y = 0.02;
  scene.add(ground, ground2);
  const rockGeo = new THREE.IcosahedronGeometry(1, 0), rockMat = lndMat({ color: B.rock, roughness: 1, metalness: 0, flatShading: true }), rocks = new THREE.Group();
  for (let i = 0; i < 260; i++) { const r = new THREE.Mesh(rockGeo, rockMat), s = Math.pow(Math.random(), 3) * (c.body === 'c67p' || c.body === 'eros' ? 1.3 : 1.1) + 0.06, a = Math.random() * 6.283, d = (c.body === 'c67p' || c.body === 'eros' ? 14 : 6) + Math.pow(Math.random(), 1.6) * 260; r.scale.set(s * (0.8 + Math.random() * 0.6), s * (0.5 + Math.random() * 0.4), s * (0.8 + Math.random() * 0.6)); r.position.set(Math.cos(a) * d, s * 0.25, Math.sin(a) * d); r.rotation.y = Math.random() * 6; rocks.add(r); }
  scene.add(rocks);
  const stars = B.sky ? null : (() => { const gm = new THREE.BufferGeometry(), a = new Float32Array(2400 * 3); for (let i = 0; i < 2400; i++) { const u = Math.random() * 2 - 1, p = Math.random() * 6.283, r = Math.sqrt(1 - u * u); a[i * 3] = r * Math.cos(p) * 1e7; a[i * 3 + 1] = Math.abs(u) * 1e7; a[i * 3 + 2] = r * Math.sin(p) * 1e7; } gm.setAttribute('position', new THREE.BufferAttribute(a, 3)); const s = new THREE.Points(gm, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })); s.frustumCulled = false; scene.add(s); return s; })();
  const V = new THREE.Group(); scene.add(V);
  const tpl = c.tpl, rS = tpl === 'skycrane' ? 2.25 : tpl === 'titan' ? 1.35 : 1.32;
  const P = { shell: lndShell(rS), glow: null, chute: lndParachute(tpl === 'skycrane' ? 10.7 : tpl === 'titan' ? 4.2 : 7.0, tpl === 'skycrane' ? 45 : 32), flame: lndFlame(), flames: [], hs: lndShell(rS), rover: lndRover(tpl === 'skycrane' ? 1.4 : 1.0), tripod: lndTripod(), bag: null, disc: lndHuygens(), near: lndNear(), philae: lndPhilae() };
  P.glow = new THREE.Mesh(new THREE.ConeGeometry(rS * 1.6, rS * 4.2, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa24a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); P.glow.geometry.translate(0, rS * 2.1, 0); P.glow.rotation.x = 0; P.glow.position.y = -rS * 0.55;
  // 天空起重機下降段
  const stage = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 2.4), lndMat({ color: 0xd9d3c4 })); b.position.y = 0; stage.add(b); for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.8, 12), lndMat({ color: 0x555555 })); t.position.set((i % 2 ? 1 : -1) * 1.6, -0.5, (i < 2 ? 1 : -1) * 1.0); stage.add(t); const f = lndFlame(); f.position.set(t.position.x, -0.9, t.position.z); f.scale.set(0.4, 5, 0.4); stage.add(f); P.flames.push(f); } }
  P.stage = stage; P.stage.userData.cables = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3)), new THREE.LineBasicMaterial({ color: 0xeeeeee })); P.stage.userData.cables.frustumCulled = false;
  // 氣囊球
  P.bag = new THREE.Mesh(new THREE.IcosahedronGeometry(3.0, 1), new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: 0.9, metalness: 0, flatShading: true, transparent: true, opacity: 0.93 })); P.petals = new THREE.Group(); for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 1.5), lndMat({ color: 0xd8d4c8 })); p.position.set(0, 0, 0); p.userData.a = i * Math.PI * 2 / 3; P.petals.add(p); }
  // 加入 V 的零件(用 userData 控制可見)
  const hang = new THREE.Group(); V.add(P.shell, P.glow, P.chute, hang, P.stage, P.disc, P.near, P.philae, P.bag, P.petals, P.tripod, P.rover, P.flame, P.stage.userData.cables); P.hang = hang;
  const hsF = new THREE.Group(); scene.add(hsF); hsF.add(P.hs); P.hsF = hsF;
  const bsF = lndShell(rS); bsF.visible = false; scene.add(bsF); P.bsF = bsF;   // 後殼分離後單獨墜落
  const dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xcfc0a8, size: 0.18, transparent: true, opacity: 0.0, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
  const dp = new Float32Array(240 * 3); dust.geometry.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const str = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.5, depthWrite: false })); str.frustumCulled = false; scene.add(str);
  const sp = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) { sp[i * 3] = (Math.random() - 0.5) * 2; sp[i * 3 + 1] = (Math.random() - 0.5) * 2; sp[i * 3 + 2] = (Math.random() - 0.5) * 2; } str.geometry.setAttribute('position', new THREE.BufferAttribute(sp, 3)); str.userData.base = Float32Array.from(sp);
  const labs = document.createElement('div'); labs.className = 'jrn-labs jrn-ui';
  const phases = LND_TPL[tpl]; let total = 0; phases.forEach((p) => { p.t0 = total; total += p.d; p.t1 = total; });
  LND.S = { c, B, tpl, scene, sun, amb, ground, ground2, rocks, stars, V, P, dust, str, phases, total, t: 0, i: -1, paused: false, user: { az: 0, el: 0, zoom: 1, until: 0 }, az: 0.6, cam: { x: 0, y: 3e4, z: 0, d: 20 }, fog: B.sky ? new THREE.FogExp2(new THREE.Color().setRGB(...B.sky), 1e-6) : null, cam0: { fov: SOL.cam.fov, up: SOL.cam.up.clone() }, bounceSeed: Math.random() };
  scene.fog = LND.S.fog;
  LND.on = true; SOL.el.classList.add('jrn-on'); SOL.scene.visible = false; SOL.cam.up.set(0, 1, 0); SOL.cam.fov = 50; SOL.cam.updateProjectionMatrix();
  lndBar(); LND.bar.classList.remove('hidden'); LND.bar.querySelector('#lndTitle').textContent = L(c.name[0], c.name[1]) + ' · ' + L(c.site[0], c.site[1]); LND.bar.querySelector('#lndPause').textContent = '⏸';
  LND.bar.querySelector('#lndProg').querySelectorAll('u').forEach((u) => u.remove()); phases.forEach((p) => { const u = document.createElement('u'); u.style.left = (p.t0 / total) * 100 + '%'; u.className = 'ev-special'; u.onclick = () => lndSeek(p.t0 + 0.01); LND.bar.querySelector('#lndProg').appendChild(u); });
  LND.bar.querySelector('#lndNote').textContent = L(`${c.date} · 依公開資料繪製的示意動畫:高度與速度為任務公布的關鍵節點(約略值),節點之間內插;外形、動作與時間為示意。` + (c.simple ? '(天問一號的階段細節依公開資料簡化。)' : '') + (c.trn ? '(毅力號另用「地形相對導航」自動避開危險地形,動畫未呈現。)' : ''), `${c.date} · Illustrative animation from public data: altitudes and speeds are published milestones (approximate) with interpolation between them; shapes, motions and timing are schematic.`);
  lndHooks();
  setStatus(L('▶ 著陸動畫:拖曳旋轉視角、滾輪縮放;⏭ 下一階段,✕ 離開', '▶ Landing animation — drag to orbit, wheel to zoom; ⏭ next phase, ✕ exit'), 6000);
}
function lndBar() {
  if (LND.bar) return LND.bar;
  const d = document.createElement('div'); d.className = 'jrn-bar jrn-ui'; d.id = 'lndBar';
  d.innerHTML = `<div class="ev-top"><b id="lndTitle"></b><span class="ev-ctl"><button id="lndRe" title="${esc(L('從頭重播', 'Restart'))}">⟲</button><button id="lndPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">⏸</button><button id="lndNext" title="${esc(L('下一階段', 'Next phase'))}">⏭</button><button id="lndX" title="${esc(L('離開', 'Exit'))}">✕</button></span></div>
    <div class="ev-now" id="lndNow"></div><div class="ev-hud" id="lndHud"></div><div class="ev-prog" id="lndProg"><i id="lndFill"></i></div><div class="jrn-note" id="lndNote"></div>`;
  SOL.el.appendChild(d); LND.bar = d;
  d.querySelector('#lndX').onclick = () => lndStop(false);
  d.querySelector('#lndPause').onclick = () => { const S = LND.S; S.paused = !S.paused; d.querySelector('#lndPause').textContent = S.paused ? '▶' : '⏸'; };
  d.querySelector('#lndNext').onclick = () => { const S = LND.S, i = Math.min(S.phases.length - 1, Math.max(0, S.i) + 1); lndSeek(S.phases[i].t0 + 0.01); };
  d.querySelector('#lndRe').onclick = () => lndStart(LND.tag);
  return d;
}
function lndSeek(t) { const S = LND.S; if (!S) return; S.t = Math.min(S.total - 0.001, t); S.paused = false; LND.bar.querySelector('#lndPause').textContent = '⏸'; }
function lndStop(silent) {
  if (!LND.on) return; LND.on = false; const S = LND.S;
  SOL.el.classList.remove('jrn-on'); SOL.scene.visible = true; SOL.cam.up.copy(S.cam0.up); SOL.cam.fov = S.cam0.fov; SOL.cam.near = 1e-9; SOL.cam.far = 1e5; SOL.cam.updateProjectionMatrix();
  if (LND.bar) LND.bar.classList.add('hidden'); SOL.view.snap = true; if (!silent && SOL.sel) solInfoRender();
}
let _lh = false, _ldrag = null;
function lndHooks() {
  if (_lh) return; _lh = true;
  const f = (e) => { if (!LND.on || e.target !== SOL.r.domElement) return; e.stopImmediatePropagation(); const U = LND.S.user;
    if (e.type === 'wheel') { e.preventDefault(); U.zoom = Math.min(30, Math.max(0.05, U.zoom * Math.exp(e.deltaY * 0.0012))); U.until = performance.now() + 5000; return; }
    if (e.type === 'pointerdown') { _ldrag = { x: e.clientX, y: e.clientY }; try { e.target.setPointerCapture(e.pointerId); } catch (_) {} }
    else if (e.type === 'pointerup') _ldrag = null;
    else if (e.type === 'pointermove' && _ldrag) { U.az -= (e.clientX - _ldrag.x) * 0.006; U.el = Math.min(1.2, Math.max(-0.3, U.el + (e.clientY - _ldrag.y) * 0.005)); _ldrag.x = e.clientX; _ldrag.y = e.clientY; U.until = performance.now() + 5000; } };
  for (const k of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) SOL.el.addEventListener(k, f, { capture: true, passive: false });
  document.addEventListener('keydown', (e) => { if (LND.on && e.key === 'Escape') { e.stopImmediatePropagation(); lndStop(false); } }, true);
}

/* ---------- 每幀 ---------- */
const lndLerp = (a, b, u) => a + (b - a) * u, lndSm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function lndFmtH(h) { return h >= 1000 ? (h / 1000).toFixed(h >= 10000 ? 0 : 1) + ' km' : (h >= 100 ? Math.round(h) : h.toFixed(1)) + ' m'; }
function lndBouncePos(S, ph, u) {   // 氣囊彈跳:y = 一串遞減拋物線,x = 邊彈邊滾
  const heights = [14, 9, 5.5, 3.2, 1.8, 0.9, 0.35], durs = [1, 0.85, 0.7, 0.55, 0.42, 0.3, 0.2], tot = durs.reduce((a, b) => a + b, 0); let acc = 0, y = 0;
  for (let k = 0; k < heights.length; k++) { const w = durs[k] / tot; if (u < acc + w) { const s = (u - acc) / w; y = 4 * heights[k] * s * (1 - s); break; } acc += w; }
  const x = 180 * (1 - Math.pow(1 - Math.min(1, u), 2.2)); return { x, y: y + 3.0 * (u > 0.97 ? 1 : 1) };
}
function lndFrame(dt) {
  const S = LND.S; if (!S || !LND.on) return; dt = Math.min(dt, 0.08);
  if (!S.paused) S.t = Math.min(S.total, S.t + dt);
  const t = S.t, i = Math.max(0, S.phases.findIndex((p) => t < p.t1)), ph = S.phases[t >= S.total ? S.phases.length - 1 : i], u = t >= S.total ? 1 : (t - ph.t0) / (ph.t1 - ph.t0), P = S.P, c = S.c, tpl = S.tpl;
  const idx = S.phases.indexOf(ph); if (S.i !== idx) { S.i = idx; const now = LND.bar.querySelector('#lndNow'); now.innerHTML = `<b>${esc(L(`階段 ${idx + 1} / ${S.phases.length}`, `Phase ${idx + 1} / ${S.phases.length}`))}</b> ${esc(L(ph.zh, ph.en))}${c.src && idx === S.phases.length - 1 ? ` <a class="ev-bd" href="${esc(c.src)}" target="_blank" rel="noopener">${esc(L('來源', 'Source'))}↗</a>` : ''}`; now.classList.remove('flash'); void now.offsetWidth; now.classList.add('flash'); }
  const show = new Set(ph.show.split(',')); const e = u * u * (3 - 2 * u);
  // 高度 / 速度:大跨度用對數插值,近地用線性
  let h = ph.h[0] > 0 && ph.h[1] > 0 && ph.h[0] / ph.h[1] > 6 ? Math.exp(lndLerp(Math.log(ph.h[0]), Math.log(ph.h[1]), u)) : lndLerp(ph.h[0], ph.h[1], u), v = ph.v[0] > 0 && ph.v[1] > 0 ? Math.exp(lndLerp(Math.log(ph.v[0]), Math.log(ph.v[1]), u)) : lndLerp(ph.v[0], ph.v[1], u);
  const grav = LND_BODY[c.body].g; let x = 0, y = h, rotZ = 0;
  // 部件可見度與姿態
  for (const k of ['shell', 'glow', 'chute', 'stage', 'disc', 'near', 'philae', 'bag', 'petals', 'tripod', 'rover', 'flame']) P[k].visible = false; P.stage.userData.cables.visible = false; P.bsF.visible = false;
  P.hsF.visible = false; P.flames.forEach((f) => (f.visible = false));
  P.V = S.V; S.V.rotation.set(0, 0, 0);
  let base = 0;   // 零件的地面偏移(讓腳踩地)
  const heat = show.has('glow') ? Math.min(1, Math.sin(Math.min(1, u * 1.15) * Math.PI) * 1.4 + 0.15) : 0;
  if (tpl === 'skycrane') {
    if (show.has('shell')) { P.shell.visible = true; P.shell.position.set(0, 0, 0); P.shell.rotation.z = 0; }
    if (show.has('back')) { P.bsF.visible = false; P.shell.visible = true; P.shell.userData.hs.visible = false; }
    else P.shell.userData.hs.visible = true;
    if (show.has('rover0')) { P.rover.visible = true; P.rover.position.set(0, -2.8, 0); P.rover.scale.setScalar(0.9); }
    if (show.has('stage') && !show.has('shell')) {
      P.stage.visible = true; P.stage.position.set(0, 0, 0); const k = show.has('flames'); P.flames.forEach((f) => { f.visible = k; f.scale.set(0.4, (4 + Math.random() * 2) * (ph.fly ? 0.7 : 1), 0.4); });
      if (ph.fly) { const f = lndSm(u); P.stage.position.set(f * 38, f * 10, f * 6); P.stage.rotation.z = -f * 0.5; P.flames.forEach((fl) => (fl.visible = true)); }
      else { P.stage.rotation.z = 0; }
      if (show.has('rover') && !ph.fly) { P.rover.visible = true; const L0 = ph.lower ? lndLerp(7.5, 11.5, e) : 7.5; P.rover.position.set(0, -L0 - 0.6, 0); P.rover.scale.setScalar(1); const cb = P.stage.userData.cables; cb.visible = true; const a = cb.geometry.attributes.position.array; for (let j = 0; j < 3; j++) { const aa = j * 2.094; a.set([Math.cos(aa) * 1.2, -0.6, Math.sin(aa) * 0.9, Math.cos(aa) * 0.5, -L0, Math.sin(aa) * 0.4], j * 6); } cb.geometry.attributes.position.needsUpdate = true; cb.position.copy(P.stage.position); y = h + (ph.lower ? 0 : 0); base = L0 + 0.6; y = Math.max(h, base) ; if (ph.lower) y = 20 + 0; }
      else if (show.has('rover') && ph.fly) { P.rover.visible = true; P.rover.position.set(0, 0, 0); P.rover.scale.setScalar(1); }
      if (show.has('rover0')) { P.rover.visible = true; P.rover.position.set(0, -5, 0); }
    }
    if (show.has('done') && ph.fly) { P.rover.visible = true; P.rover.position.set(0, 0, 0); S.V.position.set(0, 0, 0); P.rover.scale.setScalar(1); }
    if (show.has('stage') && ph.lower === undefined && !ph.fly) { P.rover.position.set(0, -4.5, 0); }
    if (ph.fly) { y = 0; P.stage.position.y = 20 + lndSm(u) * 12; P.stage.position.x = lndSm(u) * 40; P.stage.position.z = lndSm(u) * 7; P.stage.rotation.z = -lndSm(u) * 0.6; }
  } else if (tpl === 'airbag') {
    if (show.has('back')) { P.shell.visible = true; P.shell.userData.hs.visible = false; } else if (show.has('shell')) { P.shell.visible = true; P.shell.userData.hs.visible = true; }
    if (show.has('lander0')) { P.petals.visible = true; P.petals.position.set(0, -3.4, 0); P.petals.children.forEach((p) => { p.rotation.set(0, p.userData.a, 0); p.rotation.x = 0; p.position.y = 0; }); }
    if (show.has('lander') || show.has('bag')) { const drop = ph.cut ? 0 : (ph.bagIn ? lndLerp(4, 18, e) : 18); if (show.has('lander')) { P.petals.visible = true; P.petals.position.set(0, -drop, 0); } if (show.has('bag')) { P.bag.visible = true; P.bag.position.set(0, -drop, 0); P.bag.scale.setScalar(ph.bagIn ? 0.15 + 0.85 * lndSm(u * 3) : 1); } }
    if (ph.cut) { const f = u; P.shell.visible = false; P.chute.visible = false; P.petals.visible = true; P.bag.visible = true; P.bag.scale.setScalar(1); P.petals.position.set(0, 0, 0); P.bag.position.set(0, 0, 0); x = 0; y = lndLerp(24, 3, f * f); S.V.position.set(0, y, 0); P.flame.visible = u < 0.7; P.flame.position.set(0, 0, 0); P.flame.scale.set(1.2, 9 * (0.8 + Math.random() * 0.4), 1.2); P.bsF.visible = true; P.bsF.position.set(lndLerp(0, 8, f), lndLerp(40, 22, f), 0); }
    if (ph.bounce) { const b = lndBouncePos(S, ph, u); x = b.x; y = b.y; P.bag.visible = true; P.bag.scale.setScalar(1); P.bag.position.set(0, 0, 0); P.bag.rotation.z = -x / 3.0; P.petals.visible = true; P.petals.position.set(0, 0, 0); }
    if (ph.petals) { P.bag.visible = u < 0.4; P.bag.scale.setScalar(1 - lndSm(u * 2.5) * 0.85); P.bag.position.set(0, 3 * (1 - lndSm(u * 2.5) * 0.9), 0); P.petals.visible = true; P.petals.position.set(0, 0.1, 0); P.petals.children.forEach((p) => { p.rotation.set(0, p.userData.a, 0); p.rotation.z = -(1 - lndSm((u - 0.25) / 0.5)) * 1.1; p.position.set(Math.cos(p.userData.a) * 0.8 * lndSm((u - 0.25) / 0.5), 0.1, Math.sin(p.userData.a) * 0.8 * lndSm((u - 0.25) / 0.5)); }); P.rover.visible = u > 0.55; P.rover.position.set(0, 0.2, 0); P.rover.scale.setScalar(0.8 + 0.2 * lndSm((u - 0.55) / 0.4)); y = 0; x = 180; }
    if (ph.bounce || ph.petals) { S.V.position.set(x, 0, 0); }
  } else if (tpl === 'retro') {
    if (show.has('back')) { P.shell.visible = true; P.shell.userData.hs.visible = false; } else if (show.has('shell')) { P.shell.visible = true; P.shell.userData.hs.visible = true; }
    if (show.has('lander0') || show.has('lander')) { P.tripod.visible = true; P.tripod.position.set(0, -3.6, 0); P.tripod.userData.legs.visible = show.has('legs'); P.tripod.userData.pan.visible = false; }
    if (ph.sep) { P.shell.visible = false; P.chute.visible = false; P.bsF.visible = true; P.bsF.userData.hs.visible = false; P.bsF.position.set(lndLerp(0, 24, u), lndLerp(8, 220, u * 0.5 + 0.5 * u * u) - 0, lndLerp(0, -10, u)); P.tripod.position.set(0, 0, 0); P.flame.visible = true; P.flame.position.set(0, 0.3, 0); P.flame.scale.set(1.2, (3 + Math.random() * 2) * (h > 15 ? 1 : h / 15 + 0.3), 1.2); }
    if (ph.touch) { P.tripod.visible = true; P.tripod.position.set(0, 0, 0); P.tripod.userData.legs.visible = true; P.tripod.userData.pan.visible = false; P.flame.visible = u < 0.25; P.flame.scale.set(1.2, 2.5 * (1 - u * 4), 1.2); P.flame.position.set(0, 0.3, 0); y = 0; }
    if (ph.panels) { P.tripod.visible = true; P.tripod.position.set(0, 0, 0); P.tripod.userData.legs.visible = true; P.tripod.userData.pan.visible = true; P.tripod.userData.pan.children.forEach((p) => { p.position.x = p.userData.sx * lndLerp(0.2, 2.0, lndSm(u * 1.4)); p.rotation.z = (1 - lndSm(u * 1.4)) * 0.9 * p.userData.sx; }); y = 0; }
    if (ph.sep || ph.touch || ph.panels) { S.V.position.set(0, ph.sep ? h : 0, 0); y = ph.sep ? h : 0; }
  } else if (tpl === 'titan') {
    if (show.has('shell')) { P.shell.visible = true; P.shell.userData.hs.visible = true; }
    if (show.has('back')) { P.shell.visible = true; P.shell.userData.hs.visible = false; }
    if (show.has('disc0')) { P.disc.visible = true; P.disc.position.set(0, -3.2, 0); }
    if (show.has('disc')) { P.disc.visible = true; P.disc.position.set(0, ph.touch ? 0.2 : -3.2, 0); P.chute.visible = true; P.chute.scale.setScalar(show.has('drogue') ? 0.5 : 1); }
    if (ph.touch) { P.chute.visible = u < 0.5; P.chute.position.set(lndSm(u * 1.5) * 9, 0, 0); P.chute.rotation.z = -lndSm(u * 1.5) * 1.2; y = 0; }
  } else if (tpl === 'eros') {
    P.near.visible = true; P.near.position.set(0, 0, 0); P.near.rotation.set(0.15 * Math.sin(t * 0.7), t * 0.15, 0); if (show.has('flames')) { P.flame.visible = (u * 7 % 1) < 0.4; P.flame.position.set(0, -0.8, 0); P.flame.scale.set(0.5, 2.5, 0.5); }
    if (ph.touch || show.has('done')) { P.near.position.set(0, 0, 0); P.near.rotation.set(0.12, 0.4, 0.2); y = 0; base = 0.85; }
  } else if (tpl === 'philae') {
    P.philae.visible = true; P.philae.position.set(0, 0, 0);
    if (ph.bounce1) { const f = u; y = 4 * 100 * f * (1 - f); x = 140 * f; P.philae.rotation.set(f * 4, f * 3, f * 2); h = y; }
    else if (ph.bounce2) { const a = Math.min(1, u * 1.7), b = Math.max(0, (u - 0.5) * 2); y = u < 0.55 ? 4 * 20 * (u / 0.55) * (1 - u / 0.55) : 0; x = 140 + 30 * Math.min(1, u * 1.6); P.philae.rotation.set(u * 1.4, u * 2.2, lndLerp(2, 0.35, lndSm(u))); h = y; }
    else if (ph.touch1) { y = h; x = 0; P.philae.rotation.set(0, 0.3, 0); }
    else { y = h; P.philae.rotation.set(0.2, t * 0.2, 0); }
  }
  // 位置(分階段):這些階段以 y 為高度,V 置於 (x, y, 0)
  if (!ph.cut && !(tpl === 'airbag' && (ph.bounce || ph.petals)) && !(tpl === 'retro' && (ph.sep || ph.touch || ph.panels))) S.V.position.set(x, tpl === 'skycrane' && show.has('stage') && !ph.fly ? Math.max(h, 0) + (ph.lower ? 0 : 0) : (tpl === 'skycrane' && ph.fly ? 0 : y), 0);
  if (tpl === 'skycrane' && ph.lower) { S.V.position.y = 20; }
  if (tpl === 'skycrane' && show.has('shell') && !show.has('back') && ph.h[1] > 100) { /* 進入 / 傘降 */ }
  // 底部不穿地:大型天體上的各階段貼地(以零件底部為準)
  if ((tpl === 'eros' || tpl === 'philae') && (ph.touch || show.has('done') || ph.bounce2 || ph.touch1)) S.V.position.y = Math.max(S.V.position.y, tpl === 'eros' ? 0.85 : 0);
  // 光暈 / 降落傘 / 隔熱罩分離
  if (heat > 0 && show.has('shell')) { P.glow.visible = true; P.glow.material.opacity = 0.35 + 0.5 * heat * (0.85 + Math.random() * 0.3); P.glow.scale.set(1 + 0.15 * Math.random(), 0.6 + heat * 0.9, 1 + 0.15 * Math.random()); P.shell.userData.hs.material.emissive.setRGB(0.9 * heat, 0.32 * heat, 0.05 * heat); }
  else P.shell.userData.hs.material.emissive.setRGB(0, 0, 0);
  if (ph.chute !== undefined || show.has('chute')) { if (!(tpl === 'airbag' && ph.cut)) { P.chute.visible = show.has('chute') || (tpl === 'titan' && show.has('disc')); const grow = ph.chute ? lndSm(u * (show.has('hs') ? 8 : 3.2)) : 1; if (show.has('chute')) { const inf = ph === S.phases[1] ? lndSm(u * 4) : 1; P.chute.scale.setScalar(tpl === 'titan' && show.has('drogue') ? 0.5 : (0.15 + 0.85 * inf)); } P.chute.position.set(0, tpl === 'airbag' && show.has('lander') ? 2.0 : 0.4, 0); } }
  if (ph.hsSep) { P.hsF.visible = true; const f = u; P.hsF.position.set(lndLerp(0, 12, f), lndLerp(0, -(60 + 40 * f), f), lndLerp(0, 5, f)); P.hs.userData.hs.visible = true; P.hs.userData.bs.visible = false; P.hsF.position.add(S.V.position); P.hsF.rotation.set(f * 0.8, 0, f * 1.4); P.hsF.visible = f < 0.95; if (S.V.position.y + P.hsF.position.y - S.V.position.y < 0) P.hsF.position.y = Math.max(0.1, P.hsF.position.y); }
  // 煙塵(觸地)
  const dusty = show.has('dust') || ph.touch || ph.touch1 || (tpl === 'skycrane' && ph.fly) || (tpl === 'skycrane' && ph.lower);
  const dg = S.dust.geometry.attributes.position.array; const near = tpl === 'skycrane' ? (S.V.position.y < 60) : true;
  S.dust.material.opacity = dusty && near ? 0.35 : 0; if (S.dust.material.opacity > 0) { for (let j = 0; j < 240; j++) { const a = (j * 2.399 + t * 0.2) % 6.283, r = ((j * 0.037 + t * 0.9) % 1) * (tpl === 'skycrane' ? 14 : 5), hh = ((j * 0.071 + t * 0.5) % 1) * (tpl === 'skycrane' ? 2.5 : 1.2); dg[j * 3] = S.V.position.x + Math.cos(a) * r; dg[j * 3 + 1] = hh; dg[j * 3 + 2] = Math.sin(a) * r; } S.dust.geometry.attributes.position.needsUpdate = true; }
  // 背景 / 霧:依高度淡入太空
  const B = S.B, alt = Math.max(h, S.V.position.y);
  if (B.sky) { const k = Math.min(1, Math.max(0, alt / B.atm)), kk = Math.pow(k, 0.45); const col = new THREE.Color().setRGB(B.sky[0] * (1 - kk), B.sky[1] * (1 - kk), B.sky[2] * (1 - kk)); lndBg(S, col); S.fog.color.copy(col); S.fog.density = B.fog0 * Math.exp(-alt / B.fogH) * (c.body === 'titan' ? 1 : 1) + 1e-9; }
  else { lndBg(S, null); }
  // 氣流 / 撞擊感粒子(高速時)
  const air = !!B.sky, fast = air && v > 25 && alt > 30; S.str.visible = fast; if (fast) { const sa = S.str.geometry.attributes.position.array, bs = S.str.userData.base, box = Math.max(10, S.cam.d * 3), vy = Math.min(box * 1.6, box * 0.4 + v * 0.01) * dt; for (let j = 0; j < 260; j++) { let py = (sa[j * 3 + 1] || 0) + vy / box; if (py > 1) py -= 2; sa[j * 3] = bs[j * 3]; sa[j * 3 + 1] = py; sa[j * 3 + 2] = bs[j * 3 + 2]; } S.str.geometry.attributes.position.needsUpdate = true; S.str.scale.setScalar(box); S.str.position.copy(S.V.position); }
  // 鏡頭
  const U = S.user, now = performance.now(), wz = now < U.until ? U.zoom : 1;
  const vp = S.V.position, wantD = ph.cam[0] * (tpl === 'airbag' && ph.bounce ? 1.5 : 1), wantEl = ph.cam[1];
  S.cam.d = Math.exp(Math.log(S.cam.d) + (Math.log(wantD) - Math.log(S.cam.d)) * (1 - Math.exp(-dt * 2.2)));
  const tgtY = vp.y + (tpl === 'skycrane' && show.has('rover') && !ph.fly ? -5 : 0);
  const k = 1 - Math.exp(-dt * 6); S.cam.x += (vp.x - S.cam.x) * k; S.cam.y += (tgtY - S.cam.y) * k; S.cam.z += (vp.z - S.cam.z) * k;
  S.az += dt * 0.12; const az = S.az + U.az, el = Math.min(1.35, Math.max(0.02, wantEl + U.el)), D = S.cam.d * wz;
  S.camPos = new THREE.Vector3(S.cam.x + D * Math.cos(el) * Math.cos(az), Math.max(0.4, S.cam.y + D * Math.sin(el)), S.cam.z + D * Math.cos(el) * Math.sin(az)); S.camT = new THREE.Vector3(S.cam.x, S.cam.y, S.cam.z);
  if (S.stars) S.stars.position.set(S.camPos.x, 0, S.camPos.z);
  // 抬頭顯示
  LND.bar.querySelector('#lndHud').textContent = L(LND_BODY[c.body].zh, LND_BODY[c.body].en) + ' · ' + L('高度 ', 'altitude ') + lndFmtH(Math.max(0, S.V.position.y > 0.6 && tpl !== 'airbag' ? Math.max(h, S.V.position.y) : h)) + ' · ' + L('速度(關鍵節點內插)', 'speed (interpolated) ') + (v >= 1000 ? (v / 1000).toFixed(2) + ' km/s' : v >= 10 ? Math.round(v) + ' m/s' : v.toFixed(1) + ' m/s') + ' · ' + L('動畫 ', 'phase ') + (S.i + 1) + '/' + S.phases.length;
  LND.bar.querySelector('#lndFill').style.width = (S.t / S.total) * 100 + '%';
  if (S.t >= S.total && !S.paused) { S.paused = true; LND.bar.querySelector('#lndPause').textContent = '▶'; }
}
function lndBg(S, col) { S.scene.background = col; }
function lndRender() {
  const S = LND.S, cam = SOL.cam; if (!S || !S.camPos) return;
  const D = S.camPos.distanceTo(S.camT);
  cam.position.copy(S.camPos); cam.up.set(0, 1, 0); cam.near = Math.max(0.01, D * 0.003); cam.far = 1e7; cam.fov = 50; cam.updateProjectionMatrix(); cam.lookAt(S.camT); cam.updateMatrixWorld(true);
  SOL.r.render(S.scene, cam);
}
