/* 太空旅程劇場(太陽系模式的獨立舞台):地月載人任務「從發射台到濺落」全旅程動畫
 * 第 0 幕 發射升空(發射塔架、馬赫環噴焰、0.25× 慢動作分離特寫) → 第 1 幕 入軌、TLI 奔月與沿途關鍵事件特寫
 * → 3D 環形山月面動力降落與登月艙上升段分離起飛 → 地球再入電漿火球與三主傘太平洋濺落。
 * 資料與誠實原則:
 *   - 事件時刻(MET)取自 NASA SP-4029《Apollo by the Numbers》、Apollo Flight Journal 與 NASA Artemis 公開時間表;
 *     阿提米絲 2 號依公開任務時程重構(標示 approx,細部時刻為約略值)。
 *   - 軌跡:scripts/journey/build_trajectories.py 以平面受限三體問題(CR3BP,旋轉座標系)數值積分求得的「自由返回」8 字形軌道
 *     (月球近點 111 km、回地球再入 50 km)與 DRO,再依事件時刻拉伸時間;不是任務實際星曆。環月圈數、LM 下降軌跡、DRO 進出銜接皆為示意。
 *   - 發射上升、太空船分離、3D 月面降落/起飛、再入電漿與濺落畫面皆為依公開資料重構的示意動畫。
 * 渲染:借用太陽系的 WebGLRenderer(logarithmicDepthBuffer: true),於 solRender() 開頭攔截。
 *   近距特寫事件自動切換以主角為原點的局部座標系(避免 384,400 km 遠處 Float32 抖動),並採同步耦合轉場與零黑屏策略。 */
'use strict';

const JRN = { on: false, data: null, loading: null, S: null, bar: null, env: null, softTex: null, hullTex: {} };
const J_RE = 6371, J_RM = 1737.4, J_LM = 384400, J_LEO = J_RE + 185, J_OMEGA = 2 * Math.PI / (27.321661 * 86400);
const J_SRC = { afj: 'https://history.nasa.gov/afj/', a1: 'https://www.nasa.gov/mission/artemis-i/', a2: 'https://www.nasa.gov/mission/artemis-ii/' };

const JRN_CFG = {
  '1968-118': {
    name: ['阿波羅 8 號', 'Apollo 8'], veh: 'saturn5',
    pad: [28.6083, -80.6041, '甘迺迪太空中心 39A', 'Kennedy LC-39A'],
    launch: '1968-12-21T12:51:00Z', mode: 'orbit', src: J_SRC.afj,
    tli: 0.1184, loi: 2.8806, tei: 3.7217, splash: 6.1254,
    ev: [
      { d: 0.1184, k: 'tli', view: 'earth', zh: 'TLI 點火(MET 2:50):第三節 S-IVB 再次點火約 5 分鐘,把太空船送上奔月軌道——人類第一次離開近地軌道', en: 'TLI burn (MET 2:50): the S-IVB fires again for ~5 min, sending the crew toward the Moon — the first humans to leave low Earth orbit' },
      { d: 2.8806, k: 'loi', view: 'moon', zh: 'LOI-1 入月軌道(MET 69:08):飛到月球背面點火減速,被月球重力捕獲', en: 'Lunar orbit insertion (MET 69:08): a braking burn behind the Moon lets lunar gravity capture the ship' },
      { d: 3.1458, k: 'earthrise', view: 'moon', zh: '第 4 圈:博曼、洛弗爾與安德斯從月球背面轉出,看見地球從月平線升起——著名的「地出」照片', en: 'Orbit 4: coming around the far side the crew sees Earth rise over the lunar horizon — the famous "Earthrise" photo' },
      { d: 3.7217, k: 'tei', view: 'moon', zh: 'TEI 返航點火(MET 89:19):繞月 10 圈後,在月球背面點火離開月球軌道', en: 'Trans-Earth injection (MET 89:19): after 10 orbits, a burn behind the Moon sends the ship home' },
      { d: 6.1254, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(MET 147:00):指揮艙以約 11 km/s 再入大氣形成電漿火球,三頂主傘展開後落海', en: 'Re-entry and Pacific splashdown (MET 147:00): the capsule hits the atmosphere at ~11 km/s in blazing plasma, then three main parachutes bring it down' },
    ],
  },
  '1969-059': {
    name: ['阿波羅 11 號', 'Apollo 11'], veh: 'saturn5',
    pad: [28.6083, -80.6041, '甘迺迪太空中心 39A', 'Kennedy LC-39A'],
    launch: '1969-07-16T13:32:00Z', mode: 'land', site: [0.674, 23.473, '寧靜海', 'Sea of Tranquility'], src: J_SRC.afj,
    tli: 0.1139, loi: 3.1596, undock: 4.1750, land: 4.2817, liftoff: 5.1819, dock: 5.3354, tei: 5.6525, splash: 8.1378,
    ev: [
      { d: 0.1139, k: 'tli', view: 'earth', zh: 'TLI 點火(MET 2:44):S-IVB 第二次點火,離開地球軌道奔向月球', en: 'TLI burn (MET 2:44): the S-IVB reignites and sends Apollo 11 toward the Moon' },
      { d: 3.1596, k: 'loi', view: 'moon', zh: 'LOI-1 入月軌道(MET 75:49):在月球背面點火減速入軌', en: 'Lunar orbit insertion (MET 75:49): braking burn on the far side' },
      { d: 4.1750, k: 'undock', view: 'moon', zh: '登月艙「老鷹號」與指揮艙「哥倫比亞號」分離(MET 100:12),科林斯留在軌道上', en: 'Eagle separates from Columbia (MET 100:12); Collins stays in orbit' },
      { d: 4.2817, k: 'land', view: 'site', zh: '著陸寧靜海(MET 102:45,7/20 20:17 UTC):下降引擎揚起月塵,阿姆斯壯:「老鷹已降落」(燃料僅剩約 25 秒)', en: 'Touchdown in the Sea of Tranquility (MET 102:45, 20 Jul 20:17 UTC): descent engine blows lunar dust — "The Eagle has landed" (~25 s of fuel left)' },
      { d: 4.5583, k: 'step', view: 'site', zh: '阿姆斯壯踏上月面(MET 109:24,7/21 02:56 UTC):「這是個人的一小步,卻是人類的一大步」', en: 'Armstrong steps onto the surface (MET 109:24, 21 Jul 02:56 UTC): "one small step for man, one giant leap for mankind"' },
      { d: 5.1819, k: 'liftoff', view: 'site', zh: '登月艙上升段點火離開月面(MET 124:22),金色下降段留在寧靜海作為發射台', en: 'The ascent stage ignites and lifts off (MET 124:22), leaving the gold descent stage behind on the Moon' },
      { d: 5.3354, k: 'dock', view: 'moon', zh: '在軌道上與指揮艙會合對接(MET 128:03),三人團圓', en: 'Rendezvous and docking in lunar orbit (MET 128:03)' },
      { d: 5.6525, k: 'tei', view: 'moon', zh: 'TEI 返航點火(MET 135:23)', en: 'Trans-Earth injection (MET 135:23)' },
      { d: 8.1378, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(MET 195:18,7/24 16:50 UTC):隔熱罩穿過熾熱電漿後展開三具主傘落海', en: 'Re-entry and Pacific splashdown (MET 195:18, 24 Jul 16:50 UTC): blazing plasma entry followed by three main parachutes' },
    ],
  },
  '1970-029': {
    name: ['阿波羅 13 號', 'Apollo 13'], veh: 'saturn5',
    pad: [28.6083, -80.6041, '甘迺迪太空中心 39A', 'Kennedy LC-39A'],
    launch: '1970-04-11T19:13:00Z', mode: 'fly', src: J_SRC.afj,
    tli: 0.1076, flyby: 3.2278, splash: 5.9547, peri: 254, far: 400171,
    ev: [
      { d: 0.1076, k: 'tli', view: 'earth', zh: 'TLI 點火(MET 2:35):依「自由返回軌道」飛向月球,即使引擎全壞,重力也會把太空船甩回地球', en: 'TLI burn (MET 2:35) onto a free-return trajectory: even with dead engines, gravity would swing the ship back to Earth' },
      { d: 2.3297, k: 'oxygen', view: 'wide', zh: '服務艙氧氣槽爆炸(MET 55:54):氣體噴洩太空,「休士頓,我們有麻煩了」。登月取消,登月艙成為救生艇', en: 'Service-module oxygen tank ruptures (MET 55:54): gas vents into space — "Houston, we have had a problem". Landing cancelled; the lunar module becomes a lifeboat' },
      { d: 3.2278, k: 'flyby', view: 'moon', zh: '繞過月球背面(MET 77:28):離月面最近約 254 公里(此處軌跡為示意的 111 公里),離地球約 40 萬公里,是當時人類到過最遠的地方,直到 2026 年才被阿提米絲 2 號打破', en: 'Swings behind the Moon (MET 77:28), ~254 km above the surface (shown schematically at 111 km) — at ~400,000 km from Earth, the farthest anyone had been until Artemis II in 2026' },
      { d: 5.9547, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(MET 142:54):四天驚險後,三人平安返回', en: 'Re-entry and Pacific splashdown (MET 142:54): all three crew return safely' },
    ],
  },
  '1972-096': {
    name: ['阿波羅 17 號', 'Apollo 17'], veh: 'saturn5',
    pad: [28.6083, -80.6041, '甘迺迪太空中心 39A(唯一一次夜間發射)', 'Kennedy LC-39A (the only night launch)'],
    launch: '1972-12-07T05:33:00Z', mode: 'land', site: [20.19, 30.77, '陶拉斯-利特羅谷', 'Taurus-Littrow valley'], src: J_SRC.afj,
    tli: 0.1333, loi: 3.5931, undock: 4.4271, land: 4.5979, liftoff: 7.7236, dock: 7.8715, tei: 9.7514, splash: 12.5777,
    ev: [
      { d: 0.1333, k: 'tli', view: 'earth', zh: 'TLI 點火(MET 3:12):最後一次載人奔月', en: 'TLI burn (MET 3:12): the last crewed departure for the Moon' },
      { d: 3.5931, k: 'loi', view: 'moon', zh: 'LOI 入月軌道(MET 86:14)', en: 'Lunar orbit insertion (MET 86:14)' },
      { d: 4.4271, k: 'undock', view: 'moon', zh: '登月艙「挑戰者號」與指揮艙「美國號」分離', en: 'Challenger separates from America' },
      { d: 4.5979, k: 'land', view: 'site', zh: '著陸陶拉斯-利特羅谷(MET 110:21,12/11 19:54 UTC):這是人類最後一次登月', en: 'Touchdown in Taurus-Littrow (MET 110:21, 11 Dec 19:54 UTC) — the last time humans landed on the Moon' },
      { d: 7.7236, k: 'liftoff', view: 'site', zh: '上升段點火離開月面(MET 185:22),在月面停留約 75 小時、三次出艙,下降段留於谷底', en: 'Ascent stage lifts off (MET 185:22) after ~75 h and three moonwalks, leaving the descent stage on the valley floor' },
      { d: 7.8715, k: 'dock', view: 'moon', zh: '軌道會合對接', en: 'Rendezvous and docking' },
      { d: 9.7514, k: 'tei', view: 'moon', zh: 'TEI 返航點火(MET 234:02)', en: 'Trans-Earth injection (MET 234:02)' },
      { d: 12.5777, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(MET 301:51,12/19 19:25 UTC)', en: 'Re-entry and Pacific splashdown (MET 301:51, 19 Dec 19:25 UTC)' },
    ],
  },
  '2022-156': {
    name: ['阿提米絲 1 號(無人)', 'Artemis I (uncrewed)'], veh: 'sls',
    pad: [28.6272, -80.6208, '甘迺迪太空中心 39B', 'Kennedy LC-39B'],
    launch: '2022-11-16T06:47:44Z', mode: 'dro', src: J_SRC.a1,
    tli: 0.0694, flyby: 5.2479, droIn: 9.6285, droOut: 15.6292, retFly: 19.4139, splash: 25.4538,
    ev: [
      { d: 0.0694, k: 'tli', view: 'earth', zh: '奔月點火:SLS 上節 ICPS 點火,獵戶座展開四片 X 型太陽能翼飛向月球', en: 'Translunar injection: ICPS fires while Orion deploys its four X-wing solar arrays toward the Moon' },
      { d: 5.2479, k: 'flyby', view: 'moon', zh: '第一次近月飛掠(11/21):離月面約 130 公里,利用月球重力改變軌道', en: 'Outbound lunar flyby (21 Nov): ~130 km above the surface, using lunar gravity to reshape the orbit' },
      { d: 9.6285, k: 'droin', view: 'moonwide', zh: '進入 DRO 遠距離逆行軌道(11/25):離月球最遠約 6.5 萬公里;獵戶座當時打破人類載人等級太空船離地最遠紀錄(約 43 萬公里)', en: 'Enters the distant retrograde orbit (25 Nov), up to ~65,000 km from the Moon; Orion set a distance record for a human-rated spacecraft (~430,000 km from Earth)' },
      { d: 15.6292, k: 'droout', view: 'moonwide', zh: '離開 DRO(12/01),準備返航', en: 'Departs the DRO (1 Dec) for home' },
      { d: 19.4139, k: 'flyby2', view: 'moon', zh: '第二次近月飛掠(12/05):離月面約 130 公里,把太空船甩向地球', en: 'Return lunar flyby (5 Dec), ~130 km above the surface, slinging Orion toward Earth' },
      { d: 25.4538, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(12/11):以「跳躍式再入」減速,隔熱罩承受約 2,800 °C 後展開三頂主傘落海', en: 'Re-entry and Pacific splashdown (11 Dec): a skip entry heats the shield to ~2,800 °C before three main parachutes lower Orion to the sea' },
    ],
  },
  '2026-069': {
    name: ['阿提米絲 2 號(載人)', 'Artemis II (crewed)'], veh: 'sls',
    pad: [28.6272, -80.6208, '甘迺迪太空中心 39B', 'Kennedy LC-39B'],
    launch: '2026-04-01T22:35:12Z', mode: 'fly', approx: true, src: J_SRC.a2, heo: 70377, peri: 6545, far: 406771,
    tli: 1.08, flyby: 5.0172, splash: 9.0641,
    ev: [
      { d: 1.08, k: 'tli', view: 'earth', zh: '奔月點火:先在最高約 7 萬公里的橢圓地球軌道測試太空船一天,再由歐洲服務艙主引擎點火約 5 分 49 秒奔月(時刻為約略值)', en: 'Translunar injection: after a day of checkouts in an Earth orbit reaching ~70,000 km, the European Service Module burns for 5 min 49 s toward the Moon (time approximate)' },
      { d: 5.0172, k: 'flyby', view: 'moon', zh: '繞過月球背面(4/6 23:00 UTC):離月面最近約 6,545 公里;兩分鐘後離地球 406,771 公里,打破阿波羅 13 號保持 56 年的載人最遠紀錄。通訊中斷約 40 分鐘', en: 'Around the far side (6 Apr 23:00 UTC), ~6,545 km from the surface; two minutes later 406,771 km from Earth, breaking the crewed distance record Apollo 13 had held for 56 years. Radio blackout ~40 min' },
      { d: 9.0641, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(4/11 00:07 UTC,聖地牙哥外海):四名太空人平安返回', en: 'Re-entry and splashdown in the Pacific off San Diego (11 Apr 00:07 UTC); all four astronauts home safely' },
    ],
  },
};

/* 阿波羅 10 / 12 / 14 / 15 / 16 事件時刻取自 NASA SP-4029《Apollo by the Numbers》:
 *   10: TLI 2:33:27, LOI 75:55:54, 分離 98:11:57, 對接 106:22, TEI 137:39:14, 濺落 192:03:23
 *   12: TLI 2:47:23, LOI 83:25:26, 分離 107:54:02, 登月 110:32:36, 起飛 143:03:48, 對接 145:36:20, TEI 172:27:17, 濺落 244:36:25
 *   14: TLI 2:28:32, LOI 81:56:41, 分離 103:47:41, 登月 108:15:09, 起飛 141:45:40, 對接 143:32:50, TEI 148:36:02, 濺落 217:01:58
 *   15: TLI 2:50:03, LOI 78:31:47, 分離 100:39:16, 登月 104:42:29, 起飛 171:37:23, 對接 173:36:25, TEI 223:48:45, 濺落 295:11:54
 *   16: TLI 2:33:37, LOI 74:28:27, 分離 96:13:31, 登月 104:29:35, 起飛 175:31:47, 對接 177:41:18, TEI 200:21:33, 濺落 265:51:05 */
(function () {
  const H = (h) => +(h / 24).toFixed(4);
  const pad = (n) => (n === 10
    ? [28.6272, -80.6208, '甘迺迪太空中心 39B', 'Kennedy LC-39B']
    : [28.6083, -80.6041, '甘迺迪太空中心 39A', 'Kennedy LC-39A']);
  const mk = (tag, n, nz, ne, launch, tliH, loiH, undH, landH, liftH, dockH, teiH, splH, site, extra) => {
    const c = {
      name: [nz, ne], veh: 'saturn5', pad: pad(n), launch,
      mode: landH ? 'land' : 'orbit', src: J_SRC.afj,
      tli: H(tliH), loi: H(loiH), tei: H(teiH), splash: H(splH), approx: false, ev: [],
    };
    if (landH) { c.undock = H(undH); c.land = H(landH); c.liftoff = H(liftH); c.dock = H(dockH); c.site = site; }
    const e = c.ev;
    const mt = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
    e.push({ d: H(tliH), k: 'tli', view: 'earth', zh: `TLI 點火(MET ${mt(tliH)}):S-IVB 第二次點火,把${nz}送上奔月軌道`, en: `TLI burn (MET ${mt(tliH)}): the S-IVB reignites and sends ${ne} toward the Moon` });
    e.push({ d: H(loiH), k: 'loi', view: 'moon', zh: `LOI 入月軌道(MET ${mt(loiH)}):在月球背面點火減速,被月球重力捕獲`, en: `Lunar orbit insertion (MET ${mt(loiH)}): a braking burn behind the Moon` });
    if (extra.undock) e.push({ d: H(undH), k: 'undock', view: 'moon', zh: extra.undock[0], en: extra.undock[1] });
    if (landH) {
      e.push({ d: H(landH), k: 'land', view: 'site', zh: extra.land[0], en: extra.land[1] });
      e.push({ d: H(liftH), k: 'liftoff', view: 'site', zh: extra.lift[0], en: extra.lift[1] });
      e.push({ d: H(dockH), k: 'dock', view: 'moon', zh: '登月艙上升段在軌道上與指揮艙會合對接', en: 'The ascent stage rendezvouses and docks with the command module in lunar orbit' });
    } else {
      e.push({ d: H(dockH), k: 'dock', view: 'moon', zh: extra.dock[0], en: extra.dock[1] });
    }
    e.push({ d: H(teiH), k: 'tei', view: 'moon', zh: `TEI 返航點火(MET ${mt(teiH)}):在月球背面點火離開月球軌道`, en: `Trans-Earth injection (MET ${mt(teiH)}): a burn behind the Moon sends the ship home` });
    e.push({ d: H(splH), k: 'splash', view: 'earth', zh: extra.splash[0], en: extra.splash[1] });
    JRN_CFG[tag] = c;
  };
  mk('1969-043', 10, '阿波羅 10 號', 'Apollo 10', '1969-05-18T16:49:00Z', 2.5575, 75.9317, 98.1992, 0, 0, 106.3667, 137.6539, 192.0564, null, {
    undock: ['登月艙「史努比」與指揮艙「查理布朗」分離(MET 98:12):史塔福與塞爾南駕登月艙下降到離月面約 14.4 公里,是登月前的完整「彩排」,但刻意不降落', 'Snoopy separates from Charlie Brown (MET 98:12): Stafford and Cernan fly the LM down to ~14.4 km above the surface — a full dress rehearsal that deliberately stops short of landing'],
    dock: ['登月艙上升段與指揮艙會合對接(MET 106:22)。這次演練驗證了登月艙在月球軌道的操作,為阿波羅 11 號鋪路', 'The ascent stage docks with the command module (MET 106:22), proving lunar-orbit LM operations for Apollo 11'],
    splash: ['再入與濺落太平洋(MET 192:03,5/26 16:52 UTC):再入速度約 11.1 公里/秒,是載人太空船至今的最高速度紀錄', 'Re-entry and Pacific splashdown (MET 192:03, 26 May 16:52 UTC): at ~11.1 km/s it set the speed record for a crewed vehicle'],
  });
  mk('1969-099', 39, '阿波羅 12 號', 'Apollo 12', '1969-11-14T16:22:00Z', 2.7897, 83.4239, 107.9006, 110.5434, 143.0633, 145.6056, 172.4547, 244.6070, [-3.0124, -23.4216, '風暴洋(近測量員 3 號)', 'Ocean of Storms (near Surveyor 3)'], {
    undock: ['登月艙「無畏號」與指揮艙「洋基快艇號」分離(MET 107:54),戈登留在軌道上', 'Intrepid separates from Yankee Clipper (MET 107:54); Gordon stays in orbit'],
    land: ['著陸風暴洋(MET 110:33,11/19 06:54 UTC):康拉德與比恩精準降落在測量員 3 號探測器約 180 公尺處,後來帶回它的零件檢查在月面待了兩年半的變化', 'Touchdown in the Ocean of Storms (MET 110:33, 19 Nov 06:54 UTC): Conrad and Bean land ~180 m from Surveyor 3 and later bring parts of it home'],
    lift: ['上升段點火離開月面(MET 143:04),金色下降段留於風暴洋;兩次出艙共約 7 小時 45 分', 'The ascent stage lifts off (MET 143:04) leaving the descent stage behind after two moonwalks totalling 7 h 45 min'],
    splash: ['再入與濺落太平洋(MET 244:36,11/24 20:58 UTC)', 'Re-entry and Pacific splashdown (MET 244:36, 24 Nov 20:58 UTC)'],
  });
  mk('1971-008', 39, '阿波羅 14 號', 'Apollo 14', '1971-01-31T21:03:02Z', 2.4756, 81.9447, 103.7947, 108.2525, 141.7611, 143.5472, 148.6006, 217.0328, [-3.6453, -17.4714, '弗拉毛羅高地', 'Fra Mauro highlands'], {
    undock: ['登月艙「安塔瑞斯號」與指揮艙「小鷹號」分離,魯薩留在軌道上', 'Antares separates from Kitty Hawk; Roosa stays in orbit'],
    land: ['著陸弗拉毛羅(MET 108:15,2/5 09:18 UTC):原本是阿波羅 13 號的目標。謝巴德與米契爾在此完成兩次出艙', 'Touchdown at Fra Mauro (MET 108:15, 5 Feb 09:18 UTC), the original Apollo 13 target; Shepard and Mitchell make two moonwalks'],
    lift: ['上升段點火離開月面(MET 141:46):謝巴德曾在月面揮了兩桿高爾夫球,下降段留於高地', 'The ascent stage lifts off (MET 141:46); Shepard had hit two golf balls on the surface, leaving the descent stage behind'],
    splash: ['再入與濺落太平洋(MET 217:02,2/9 21:05 UTC)', 'Re-entry and Pacific splashdown (MET 217:02, 9 Feb 21:05 UTC)'],
  });
  mk('1971-063', 39, '阿波羅 15 號', 'Apollo 15', '1971-07-26T13:34:00Z', 2.8341, 78.5297, 100.6545, 104.7081, 171.6231, 173.6070, 223.8125, 295.1983, [26.1322, 3.6339, '哈德利-亞平寧(哈德利溪谷旁)', 'Hadley–Apennine (beside Hadley Rille)'], {
    undock: ['登月艙「獵鷹號」與指揮艙「奮進號」分離,沃登留在軌道上', 'Falcon separates from Endeavour; Worden stays in orbit'],
    land: ['著陸哈德利平原(MET 104:42,7/30 22:16 UTC):斯科特與歐文第一次使用月球車,三次出艙共約 18.5 小時,帶回「創世紀石」', 'Touchdown on the Hadley plain (MET 104:42, 30 Jul 22:16 UTC): Scott and Irwin use the first lunar rover and bring back the "Genesis Rock"'],
    lift: ['上升段點火離開月面(MET 171:37):在月面停留約 67 小時,下降段永遠留駐於哈德利溪谷旁', 'The ascent stage lifts off (MET 171:37) after ~67 h on the surface, leaving the descent stage beside Hadley Rille'],
    splash: ['再入與濺落太平洋(MET 295:12,8/7 20:46 UTC)', 'Re-entry and Pacific splashdown (MET 295:12, 7 Aug 20:46 UTC)'],
  });
  mk('1972-031', 39, '阿波羅 16 號', 'Apollo 16', '1972-04-16T17:54:00Z', 2.5603, 74.4742, 96.2253, 104.4931, 175.5297, 177.6883, 200.3592, 265.8514, [-8.973, 15.5002, '笛卡兒高地', 'Descartes highlands'], {
    undock: ['登月艙「獵戶座號」與指揮艙「卡斯帕號」分離,馬丁利留在軌道上', 'Orion separates from Casper; Mattingly stays in orbit'],
    land: ['著陸笛卡兒高地(MET 104:30,4/21 02:23 UTC):約翰·楊與杜克是第一次降落在月球高地,三次出艙共約 20 小時', 'Touchdown in the Descartes highlands (MET 104:30, 21 Apr 02:23 UTC): Young and Duke make the first landing in the lunar highlands, with ~20 h of moonwalks'],
    lift: ['上升段點火離開月面(MET 175:32):在月面停留約 71 小時,下降段留於笛卡兒高地', 'The ascent stage lifts off (MET 175:32) after ~71 h on the surface, leaving the descent stage in the Descartes highlands'],
    splash: ['再入與濺落太平洋(MET 265:51,4/27 19:45 UTC)', 'Re-entry and Pacific splashdown (MET 265:51, 27 Apr 19:45 UTC)'],
  });
})();
Object.values(JRN_CFG).forEach((c) => { c.ev.sort((a, b) => a.d - b.d); });

/* ---------- 資料 ---------- */
function jrnLoad() {
  return (JRN.loading = JRN.loading || fetch('data/journey/lunar.json')
    .then((r) => r.json())
    .then((j) => { JRN.data = j; })
    .catch((e) => { console.warn('旅程資料載入失敗', e); JRN.loading = null; }));
}
const jrnHas = (tag) => !!JRN_CFG[tag];
function jrnInfoHtml(m) {
  const c = JRN_CFG[m.launch_tag]; if (!c) return '';
  return `<div class="sol-sub">${L('載人往返動畫', 'Crewed round-trip animation')}</div>`
    + `<button class="sol-cta" id="jrnPlay">${ic('play')}${L('從發射台到濺落:完整旅程', 'Pad to splashdown: full journey')}</button>`
    + `<div class="sol-src">${L('發射升空 → 奔月 → 月球 → 返航濺落;事件時刻取自 NASA 公開時間表,軌跡為物理推算的示意軌跡(非實際星曆),發射與登月畫面為示意動畫。', 'Launch → translunar coast → the Moon → return and splashdown. Event times come from NASA public timelines; trajectories are physics-based schematic reconstructions (not real ephemerides); launch and landing visuals are illustrative.')}${c.approx ? ' ' + L('部分事件時刻為約略值。', 'Some event times are approximate.') : ''}</div>`;
}
function jrnBind(ex, s) { const b = ex.querySelector('#jrnPlay'); if (b) b.onclick = () => jrnStart(s.k); }

/* ---------- 軌跡組裝(保留 CR3BP 數值推算) ---------- */
const J_ez = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
const J_sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function jrnBaseAt(t) {
  const P = JRN.data.freereturn.path; let lo = 0, hi = P.length - 1;
  if (t <= P[0][0]) return [P[0][1], P[0][2]];
  if (t >= P[hi][0]) return [P[hi][1], P[hi][2]];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][0] <= t) lo = m; else hi = m; }
  const f = (t - P[lo][0]) / (P[hi][0] - P[lo][0]);
  return [P[lo][1] + (P[hi][1] - P[lo][1]) * f, P[lo][2] + (P[hi][2] - P[lo][2]) * f];
}
function jrnBuild(tag) {
  const c = JRN_CFG[tag], F = JRN.data.freereturn, tP = F.peri_day, endBase = F.path[F.path.length - 1][0];
  const th = F.theta_rad, tIns = 0.0085;
  const sweep = 2 * Math.PI * Math.min(2.5, (c.tli - tIns) / 0.0615), thIns = th - sweep;
  const tPer = c.loi || c.flyby, so = (tPer - c.tli) / tP;
  const pm = jrnBaseAt(tP), pv = (() => { const a = jrnBaseAt(tP - 0.001), b = jrnBaseAt(tP + 0.001); return [b[0] - a[0], b[1] - a[1]]; })();
  const rel0 = [pm[0] - J_LM, pm[1]], rM = Math.hypot(rel0[0], rel0[1]), a0 = Math.atan2(rel0[1], rel0[0]), sense = Math.sign(rel0[0] * pv[1] - rel0[1] * pv[0]) || 1;
  const pieces = [];
  if (c.heo) {                                              // 先在高橢圓地球軌道待一圈(阿提米絲 2 號),近地點與奔月點火方向相同
    const sa = (J_LEO + J_RE + c.heo) / 2, e = 1 - J_LEO / sa, P = 2 * Math.PI * Math.sqrt(sa ** 3 / 398600.44) / 86400, th0 = c.tli - P;
    pieces.push({ t0: tIns, t1: th0, f: (t) => { const a = th - 2 * Math.PI * (1 - (t - tIns) / (th0 - tIns)); return [J_LEO * Math.cos(a), J_LEO * Math.sin(a)]; } });
    pieces.push({ t0: th0, t1: c.tli, f: (t) => { const M = 2 * Math.PI * (t - th0) / P; let E = M; for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); const x = sa * (Math.cos(E) - e), y = sa * Math.sqrt(1 - e * e) * Math.sin(E); return [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)]; } });
  } else pieces.push({ t0: tIns, t1: c.tli, f: (t) => { const a = thIns + sweep * (t - tIns) / (c.tli - tIns); return [J_LEO * Math.cos(a), J_LEO * Math.sin(a)]; } });
  pieces.push({ t0: c.tli, t1: tPer, f: (t) => jrnBaseAt((t - c.tli) / so) });
  let tRet = tPer, lmInfo = null;
  if (c.mode === 'orbit' || c.mode === 'land') {
    const N = Math.max(1, Math.round((c.tei - c.loi) * 24 / 2));
    pieces.push({ t0: c.loi, t1: c.tei, f: (t) => { const a = a0 + sense * 2 * Math.PI * N * (t - c.loi) / (c.tei - c.loi); return [J_LM + rM * Math.cos(a), rM * Math.sin(a)]; } });
    tRet = c.tei; c.nOrb = N;
    if (c.mode === 'land') {
      const lat = c.site[0] * Math.PI / 180, lon = c.site[1] * Math.PI / 180;
      lmInfo = { lat, lon, aSite: Math.atan2(-Math.sin(lon) * Math.cos(lat), -Math.cos(lon) * Math.cos(lat)) };
    }
  } else if (c.mode === 'dro') {
    const D = JRN.data.dro.path, per = JRN.data.dro.period_day, tIn = c.droIn, tOut = c.droOut;
    const bez = (p0, p1, p2, p3, u) => { const v = 1 - u; return [0, 1].map((k) => v * v * v * p0[k] + 3 * v * v * u * p1[k] + 3 * v * u * u * p2[k] + u * u * u * p3[k]); };
    const droAt = (ph) => { ph = ((ph % 1) + 1) % 1; const f = ph * (D.length - 1), i = Math.min(D.length - 2, Math.floor(f)), g = f - i; return [D[i][1] + (D[i + 1][1] - D[i][1]) * g, D[i][2] + (D[i + 1][2] - D[i][2]) * g]; };
    const pa = [pm[0] - J_LM, pm[1]];
    pieces.length = 2; pieces[1] = { t0: c.tli, t1: c.flyby, f: (t) => jrnBaseAt((t - c.tli) / so) };
    const d0 = droAt(0), dEnd = droAt((tOut - tIn) / per), vA = [pv[0] * 1.5, pv[1] * 1.5];
    pieces.push({ t0: c.flyby, t1: tIn, f: (t) => { const u = J_ez((t - c.flyby) / (tIn - c.flyby)), q = bez(pa, [pa[0] + vA[0] * 30, pa[1] + vA[1] * 30], [d0[0], d0[1] + 90000], d0, u); return [J_LM + q[0], q[1]]; } });
    pieces.push({ t0: tIn, t1: tOut, f: (t) => { const q = droAt((t - tIn) / per); return [J_LM + q[0], q[1]]; } });
    const r0 = [jrnBaseAt(tP + 0.12)[0] - J_LM, jrnBaseAt(tP + 0.12)[1]];
    pieces.push({ t0: tOut, t1: c.retFly, f: (t) => { const u = J_ez((t - tOut) / (c.retFly - tOut)), q = bez(dEnd, [dEnd[0], dEnd[1] - 90000], [r0[0] + 40000, r0[1] + 80000], [pm[0] - J_LM, pm[1]], u); return [J_LM + q[0], q[1]]; } });
    tRet = c.retFly;
  } else if (c.mode === 'fly') {
    tRet = c.flyby;
  }
  const sr = (c.splash - tRet) / (endBase - tP);
  pieces.push({ t0: tRet, t1: c.splash, f: (t) => jrnBaseAt(tP + (t - tRet) / sr) });
  return { c, pieces, th, thIns, tIns, sweep, lm: lmInfo, a0, sense, rM, endBase, tP };
}
function jrnPos(B, t) {
  const p = B.pieces; let q = p[p.length - 1];
  for (const x of p) if (t <= x.t1) { q = x; break; }
  return q.f(Math.min(Math.max(t, q.t0), q.t1));
}
function jrnLmPos(B, t) {
  const c = B.c; if (!B.lm || t < c.undock || t > c.dock) return null;
  const L = B.lm, M = [J_LM, 0, 0], orbR = B.rM, dirAt = (A, la) => [Math.cos(A) * Math.cos(la), Math.sin(A) * Math.cos(la), Math.sin(la)];
  const csmA = (tt) => { const p = jrnPos(B, tt); return Math.atan2(p[1], p[0] - J_LM); };
  const wrapTo = (d, s) => { d *= s; d = ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return d * s; };
  let A, la, r;
  if (t < c.land) {
    const u = (t - c.undock) / (c.land - c.undock), A0 = csmA(c.undock), dA = wrapTo(L.aSite - A0, B.sense) + B.sense * 2 * Math.PI;
    const e = J_ez(u); A = A0 + dA * e; la = L.lat * e; r = J_RM + (orbR - J_RM) * Math.pow(1 - e, 2.2);
  } else if (t < c.liftoff) {
    A = L.aSite; la = L.lat; r = J_RM;
  } else {
    const u = (t - c.liftoff) / (c.dock - c.liftoff), A1 = csmA(c.dock), dA = wrapTo(A1 - L.aSite, B.sense) + B.sense * 2 * Math.PI, e = J_ez(u);
    A = L.aSite + dA * e; la = L.lat * (1 - e); r = J_RM + (orbR - J_RM) * Math.pow(e, 0.6);
  }
  const d = dirAt(A, la); return [M[0] + d[0] * r, M[1] + d[1] * r, M[2] + d[2] * r];
}

/* ---------- 共用材質、環境貼圖與資源釋放 ---------- */
function jrnTex(file) { const t = new THREE.TextureLoader().load('assets/planets/' + file); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function jrnSoftTex() {
  if (JRN.softTex) return JRN.softTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  gr.addColorStop(0.65, 'rgba(255,255,255,0.18)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.userData._shared = true;
  return (JRN.softTex = t);
}
async function jrnEnsureEnv(scene) {
  try {
    if (typeof LND !== 'undefined' && LND.env) JRN.env = LND.env;
    else if (typeof SOLM !== 'undefined' && SOLM.env) JRN.env = SOLM.env;
    if (!JRN.env && typeof mdlLibs === 'function' && SOL.r) {
      const { RoomEnvironment } = await mdlLibs();
      if (!JRN.env && RoomEnvironment) {
        const pm = new THREE.PMREMGenerator(SOL.r);
        JRN.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
        pm.dispose();
      }
    }
    if (JRN.env && scene) scene.environment = JRN.env;
  } catch (_) {}
}
function jrnDisposeObj(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    ms.forEach((m) => {
      if (!m) return;
      if (m.map && !m.map.userData._shared) m.map.dispose();
      m.dispose();
    });
  });
}
function jrnSprite(color, size) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({
    map: jrnSoftTex(), color: new THREE.Color(color),
    transparent: true, depthWrite: false, depthTest: false,
    sizeAttenuation: false, blending: THREE.AdditiveBlending,
  }));
  m.scale.set(size, size, 1); m.renderOrder = 10; return m;
}
const jm = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.55, metalness: 0.2 }, o));

/* ---------- GLSL Shaders(均含 <logdepthbuf_*> 支援 logarithmicDepthBuffer) ---------- */
function jrnMachPlume(cA = 0xffffff, cB = 0xff7020) {
  const geo = new THREE.CylinderGeometry(0.42, 1.25, 1.0, 24, 14, true);
  geo.translate(0, -0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uPower: { value: 1 }, uExpand: { value: 1 },
      uColA: { value: new THREE.Color(cA) }, uColB: { value: new THREE.Color(cB) },
    },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float uExpand;
      varying vec2 vUv; varying vec3 vNorm, vView;
      void main() {
        vUv = uv;
        float y = 1.0 - uv.y;
        vec3 p = position;
        p.x *= mix(0.85, uExpand, y);
        p.z *= mix(0.85, uExpand, y);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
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
        float y = 1.0 - vUv.y;
        float radial = pow(abs(dot(normalize(vNorm), normalize(vView))), 1.05);
        float mach = 0.58 + 0.42 * pow(max(0.0, cos(y * 24.0 - uTime * 38.0)), 2.5);
        float flick = 0.90 + 0.10 * sin(uTime * 57.0 + vUv.x * 12.56);
        float env = smoothstep(0.0, 0.05, y) * pow(max(0.0, 1.0 - y), 1.15);
        vec3 col = mix(uColB, uColA, pow(1.0 - y, 1.35) * (0.65 + 0.35 * mach)) * 1.25;
        float alpha = clamp(env * radial * mach * flick * uPower * 1.85, 0.0, 0.96);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m;
}
function jrnPlasmaMesh(rS) {
  const bowGeo = new THREE.SphereGeometry(rS * 1.25, 36, 20, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58);
  const wakeGeo = new THREE.ConeGeometry(rS * 1.48, rS * 5.2, 32, 16, true);
  wakeGeo.translate(0, rS * 2.3, 0);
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
        float turb = 0.5 + 0.5 * sin(vLocal.y * 800.0 - uTime * 28.0 + ang * 3.0)
                          * cos(vLocal.y * 1400.0 - uTime * 37.0 - ang * 2.0);
        float edge, axial;
        if (uBow > 0.5) {
          float cap = clamp((-vLocal.y) / ${(rS * 1.25).toFixed(5)}, 0.0, 1.0);
          edge = pow(1.0 - ndv * 0.52, 1.45);
          axial = smoothstep(0.0, 0.85, cap) * (0.75 + 0.25 * turb);
        } else {
          float hNorm = clamp((vLocal.y + ${(rS * 0.2).toFixed(5)}) / ${(rS * 5.2).toFixed(5)}, 0.0, 1.0);
          edge = pow(max(0.0, 1.0 - pow(1.0 - ndv, 2.0) * 0.65), 1.3);
          axial = pow(1.0 - hNorm, 1.55) * (0.65 + 0.35 * turb);
        }
        vec3 core = vec3(1.0, 0.96, 0.82);
        vec3 mid = vec3(1.0, 0.48, 0.14);
        vec3 tail = vec3(0.88, 0.18, 0.04);
        vec3 col = mix(tail, mix(mid, core, clamp(axial * 1.15, 0.0, 1.0)), clamp(axial * uHeat, 0.0, 1.0));
        float a = clamp(axial * edge * uHeat * (uBow > 0.5 ? 0.96 : 0.78), 0.0, 0.96);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const g = new THREE.Group();
  const bow = new THREE.Mesh(bowGeo, makeMat(true)); bow.position.y = -rS * 0.15;
  const wake = new THREE.Mesh(wakeGeo, makeMat(false));
  g.add(bow, wake); g.userData = { bow, wake }; g.frustumCulled = false; return g;
}
function jrnOceanStage() {
  const m = 0.001, g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSplash: { value: 0 } },
    transparent: true, depthWrite: true,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vWorld = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime, uSplash;
      varying vec3 vWorld;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = vWorld.xz * 190.0;
        float w1 = sin(dot(p, vec2(1.0, 0.37)) + uTime * 2.1);
        float w2 = sin(dot(p, vec2(-0.62, 0.78)) * 1.45 - uTime * 1.7);
        float w3 = sin(dot(p, vec2(0.28, -0.96)) * 2.6 + uTime * 2.8) * 0.55;
        float w4 = cos(dot(p, vec2(-0.88, -0.46)) * 4.3 - uTime * 3.5) * 0.30;
        float wave = (w1 + w2 + w3 + w4) * 0.32;
        float crest = smoothstep(0.38, 0.92, wave);
        float glint = pow(max(0.0, 0.5 + 0.5 * wave), 6.0);
        float d = length(vWorld.xz);
        float distFade = clamp((d - 0.14) / 0.92, 0.0, 1.0);
        vec3 deepSea = vec3(0.025, 0.19, 0.39);
        vec3 litSea = vec3(0.09, 0.42, 0.66);
        vec3 horiz = vec3(0.50, 0.73, 0.93);
        vec3 col = mix(deepSea, litSea, 0.35 + 0.45 * clamp(wave * 0.5 + 0.5, 0.0, 1.0));
        col += vec3(0.75, 0.92, 1.0) * (crest * 0.16 + glint * 0.25) * (1.0 - distFade);
        if (uSplash > 0.01) {
          float rad = 0.004 + (1.0 - uSplash) * 0.036;
          float ring = exp(-pow((d - rad) / 0.0038, 2.0));
          float core = exp(-pow(d / 0.006, 2.0)) * uSplash;
          col = mix(col, vec3(0.95, 0.98, 1.0), clamp((ring * 0.85 + core * 0.7) * uSplash, 0.0, 0.95));
        }
        col = mix(col, horiz, distFade * 0.90);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1400 * m, 72), mat);
  disc.rotation.x = -Math.PI / 2;
  g.add(disc); g.userData.mat = mat; g.visible = false; return g;
}

/* ---------- 3D 天體地表:高精細發射台架 + 3D 環形山月面地形 ---------- */
function jrnPadTerrainTex(coastal) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  // 依真實發射場為「海岸(甘迺迪/卡角/范登堡/庫魯/種子島/文昌/印度)」或「內陸荒原(拜科努爾/西昌)」繪製高解析發射場周邊地景
  g.fillStyle = coastal ? '#354b35' : '#6c624d'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const v = Math.random();
    g.fillStyle = coastal
      ? (v < 0.5 ? 'rgba(42,66,42,0.35)' : 'rgba(72,94,56,0.28)')
      : (v < 0.5 ? 'rgba(92,82,63,0.35)' : 'rgba(130,118,92,0.28)');
    g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 5, 2 + Math.random() * 5);
  }
  if (coastal) {
    // 東側(右側 +X)大西洋 / 太平洋海岸線與沙灘
    const sg = g.createLinearGradient(295, 0, 355, 0);
    sg.addColorStop(0, 'rgba(53,75,53,0)'); sg.addColorStop(0.45, '#bfa97e'); sg.addColorStop(0.62, '#1d5688'); sg.addColorStop(1, '#133d68');
    g.fillStyle = sg; g.fillRect(295, 0, 217, 512);
    g.fillStyle = 'rgba(220,238,255,0.35)'; g.fillRect(327, 0, 2, 512);
  }
  // 混凝土發射坪與通往總裝大樓的履帶運輸道(爬蟲道)
  g.fillStyle = '#5a5f58'; g.beginPath(); g.arc(256, 256, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#73766f'; g.fillRect(140, 251, 116, 10);
  // 外緣平滑透明淡出,融入曲面地球地平線,消除深色環帶
  g.globalCompositeOperation = 'destination-out';
  const fade = g.createRadialGradient(256, 256, 145, 256, 256, 252);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fade; g.fillRect(0, 0, 512, 512);
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData._shared = false; return t;
}
function jrnPadComplex(kind, padInfo) {
  const m = 0.001, g = new THREE.Group();
  const coastal = !padInfo || padInfo[4] !== 'inland';
  const concrete = jm({ color: 0x62665f, roughness: 0.92, metalness: 0.05 });
  const darkMetal = jm({ color: 0x26292e, roughness: 0.65, metalness: 0.35 });
  const padMesh = new THREE.Mesh(new THREE.CylinderGeometry(88 * m, 98 * m, 1.6 * m, 48), concrete);
  padMesh.position.y = -0.8 * m;
  // 16 km 半徑柔邊地景盤,自然融入地球大氣
  const skirt = new THREE.Mesh(
    new THREE.CircleGeometry(16000 * m, 64),
    new THREE.MeshStandardMaterial({ map: jrnPadTerrainTex(coastal), roughness: 0.95, metalness: 0, transparent: true, depthWrite: false })
  );
  skirt.rotation.x = -Math.PI / 2; skirt.position.y = -0.95 * m;
  const trench = new THREE.Mesh(new THREE.BoxGeometry(84 * m, 3.2 * m, 16 * m), jm({ color: 0x16181a, roughness: 0.95 }));
  trench.position.set(10 * m, -0.4 * m, 0);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(28 * m, 2.0 * m, 26 * m), concrete);
  deck.position.set(-4 * m, 0.2 * m, 0);
  g.add(skirt, padMesh, trench, deck);

  const isNasa = kind === 'saturn5' || kind === 'sls';
  const isShuttle = typeof kind === 'object' && kind.shuttle;
  const twH = isNasa ? 108 : isShuttle ? 92 : 66;
  const twCol = jm({ color: (isNasa || isShuttle) ? 0xb54428 : 0x67727e, roughness: 0.55, metalness: 0.45 });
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

  const arms = [];
  const armHeights = isNasa ? [0.42, 0.66, 0.85] : [0.45, 0.74];
  for (const f of armHeights) {
    const piv = new THREE.Group();
    piv.position.set(-13.5 * m, twH * f * m, 2.5 * m);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(12.5 * m, 0.9 * m, 1.1 * m), darkMetal);
    arm.position.set(6.25 * m, 0, -2.5 * m);
    piv.add(arm); g.add(piv); arms.push(piv);
  }

  for (const [lx, lz] of [[-52, -46], [52, -46], [-52, 46], [52, 46]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * m, 1.4 * m, (twH + 16) * m, 8), jm({ color: 0x9aa2ad, metalness: 0.5 }));
    mast.position.set(lx * m, ((twH + 16) * 0.5) * m, lz * m); g.add(mast);
  }
  g.userData.arms = arms; g.visible = false; return g;
}

function jrnRegolithCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#8b8882'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8500; i++) {
    const v = 96 + (Math.random() * 94) | 0;
    g.fillStyle = `rgba(${v},${v - 2},${v - 6},0.34)`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 4 + Math.random() * 20;
    const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    gr.addColorStop(0, 'rgba(54,52,49,0.55)'); gr.addColorStop(0.8, 'rgba(54,52,49,0.2)'); gr.addColorStop(1, 'rgba(200,198,190,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(36, 36); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData._shared = true; return t;
}
const J_LUNAR_CRATERS = [
  [-0.036, -0.028, 0.022, 0.0028], [0.052, 0.038, 0.032, 0.0040], [0.092, -0.032, 0.028, 0.0034],
  [-0.088, 0.048, 0.040, 0.0045], [0.022, 0.095, 0.044, 0.0048], [-0.145, -0.085, 0.058, 0.0062],
  [0.165, 0.072, 0.062, 0.0068], [-0.042, 0.145, 0.048, 0.0050], [0.115, -0.135, 0.052, 0.0056],
  [-0.220, 0.030, 0.072, 0.0074], [0.240, -0.045, 0.068, 0.0070], [-0.018, -0.072, 0.018, 0.0022],
  [0.028, -0.048, 0.015, 0.0018], [-0.062, -0.015, 0.020, 0.0024], [0.068, 0.008, 0.019, 0.0022],
  [0.015, 0.032, 0.012, 0.0014], [-0.110, -0.155, 0.050, 0.0054], [0.145, 0.165, 0.055, 0.0058],
];
function jrnLunarH(x, z) {
  const r = Math.hypot(x, z);
  let h = Math.sin(x * 16 + z * 11) * 0.0018 + Math.cos(z * 21 - x * 13) * 0.0013
    + Math.sin(x * 55 - z * 42) * 0.00045;
  for (const [cx, cz, cr, dep] of J_LUNAR_CRATERS) {
    const d = Math.hypot(x - cx, z - cz) / cr;
    if (d < 1.38) {
      if (d < 0.92) h -= dep * (1 - (d / 0.92) * (d / 0.92));
      else h += dep * 0.30 * Math.exp(-(((d - 1.0) / 0.14) * ((d - 1.0) / 0.14)));
    }
  }
  const edgeFade = 1 - J_sm((r - 0.42) / 0.16);
  const padFlat = J_sm((r - 0.010) / 0.014);
  return (h * padFlat + Math.sin(x * 180) * Math.cos(z * 190) * 0.00004) * edgeFade;
}
function jrnLunarTerrain() {
  const g = new THREE.Group(), reg = jrnRegolithCanvas();
  const size = 1.2, seg = 96;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position.array, cols = new Float32Array((seg + 1) * (seg + 1) * 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const x = pos[i * 3], z = pos[i * 3 + 2], y = jrnLunarH(x, z);
    pos[i * 3 + 1] = y;
    const shade = Math.max(0.78, Math.min(1.12, 0.96 + y * 28));
    cols[i * 3] = shade; cols[i * 3 + 1] = shade; cols[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: reg, vertexColors: true, roughness: 0.96, metalness: 0.02 });
  const terr = new THREE.Mesh(geo, mat);

  // 無接縫外圍月面裙邊(從地形邊緣延伸到地平線)
  const apTex = reg.clone(); apTex.repeat.set(360, 360); apTex.needsUpdate = true; apTex.userData._shared = false;
  const apron = new THREE.Mesh(new THREE.RingGeometry(0.54, 16, 64), new THREE.MeshStandardMaterial({ map: apTex, roughness: 0.97, metalness: 0.01 }));
  apron.rotation.x = -Math.PI / 2; apron.position.y = -0.0003;
  g.add(terr, apron);

  // 散落 35 顆月岩塊(避開中心著陸平地 r < 0.008 km)
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = jm({ color: 0x6b6862, roughness: 0.95, metalness: 0.05 });
  for (let i = 0; i < 35; i++) {
    const a = i * 2.39996 + 0.4, rad = 0.009 + (i / 35) * 0.165;
    const rx = Math.cos(a) * rad, rz = Math.sin(a) * rad;
    const sc = (0.00035 + ((i * 7) % 11) * 0.00018);
    const rk = new THREE.Mesh(rockGeo, rockMat);
    rk.position.set(rx, jrnLunarH(rx, rz) + sc * 0.25, rz);
    rk.scale.set(sc * (1 + (i % 3) * 0.3), sc * 0.65, sc * (0.9 + (i % 2) * 0.35));
    rk.rotation.set(i * 0.7, i * 1.1, i * 0.5);
    g.add(rk);
  }
  g.visible = false; return g;
}

/* ---------- 載具(高細緻金屬蒙皮貼圖 / 網格翼 / 雙瓣整流罩分離 / 雙段登月艙) ---------- */
function jrnHullTex(baseHex, accentHex, style = 'std') {
  const key = baseHex + '_' + accentHex + '_' + style;
  if (JRN.hullTex[key]) return JRN.hullTex[key];
  const W = 512, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const b = document.createElement('canvas'); b.width = W; b.height = H;
  const g = c.getContext('2d'), bg = b.getContext('2d');
  const col = new THREE.Color(baseHex);
  const acc = new THREE.Color(accentHex);
  const baseCss = '#' + col.getHexString();
  const accCss = '#' + acc.getHexString();
  g.fillStyle = baseCss; g.fillRect(0, 0, W, H);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, W, H);

  // 金屬拉絲與柔和明暗漸變
  const sheen = g.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.08)');
  sheen.addColorStop(0.28, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.55, 'rgba(0,0,0,0.06)');
  sheen.addColorStop(0.82, 'rgba(255,255,255,0.09)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  g.fillStyle = sheen; g.fillRect(0, 0, W, H);

  // 縱向加強筋 / 泡沫絕熱紋理(橙色芯級)
  const ribN = style === 'orange' ? 64 : 32;
  for (let i = 0; i < ribN; i++) {
    const x = (i / ribN) * W;
    g.fillStyle = style === 'orange' ? 'rgba(65,24,4,0.16)' : 'rgba(20,24,32,0.07)';
    g.fillRect(x, 0, style === 'orange' ? 2.5 : 1.5, H);
    bg.fillStyle = '#9a9a9a'; bg.fillRect(x, 0, 2, H);
  }

  // 環向焊縫與鉚釘排
  const ringN = style === 'orange' ? 10 : 8;
  for (let r = 1; r < ringN; r++) {
    const y = Math.round((r / ringN) * H);
    g.fillStyle = style === 'orange' ? 'rgba(55,20,4,0.34)' : 'rgba(22,26,34,0.22)';
    g.fillRect(0, y - 1, W, 3);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(0, y + 2, W, 1);
    bg.fillStyle = '#4a4a4a'; bg.fillRect(0, y - 1, W, 2);
    bg.fillStyle = '#b8b8b8'; bg.fillRect(0, y + 1, W, 2);
    if (style !== 'orange') {
      for (let rx = 8; rx < W; rx += 16) {
        g.fillStyle = 'rgba(18,22,28,0.38)';
        g.fillRect(rx, y - 5, 2, 2); g.fillRect(rx, y + 5, 2, 2);
        bg.fillStyle = '#383838';
        bg.fillRect(rx, y - 5, 2, 2); bg.fillRect(rx, y + 5, 2, 2);
      }
    }
  }

  // 特色分色塗裝與檢修蓋板
  if (style === 'saturn') {
    g.fillStyle = accCss;
    g.fillRect(0, 0, W * 0.25, H * 0.42);
    g.fillRect(W * 0.50, 0, W * 0.25, H * 0.42);
    g.fillRect(0, H * 0.72, W, H * 0.14);
  } else if (style === 'falcon') {
    // 煤煙與低溫結霜漸層(機身側面細節對比)
    const soot = g.createLinearGradient(0, H * 0.62, 0, H);
    soot.addColorStop(0, 'rgba(30,28,26,0)');
    soot.addColorStop(1, 'rgba(24,22,20,0.32)');
    g.fillStyle = soot; g.fillRect(0, H * 0.62, W, H * 0.38);
    const frost = g.createLinearGradient(0, H * 0.18, 0, H * 0.58);
    frost.addColorStop(0, 'rgba(255,255,255,0)');
    frost.addColorStop(0.5, 'rgba(242,248,255,0.22)');
    frost.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = frost; g.fillRect(0, H * 0.18, W, H * 0.40);
  }

  // 檢修口 / 排氣孔面板
  for (let i = 0; i < 6; i++) {
    const px = ((i * 89 + 24) % (W - 44)), py = ((i * 73 + 36) % (H - 44));
    g.fillStyle = 'rgba(20,24,30,0.18)'; g.fillRect(px, py, 24, 18);
    g.strokeStyle = 'rgba(10,14,20,0.45)'; g.lineWidth = 1.5; g.strokeRect(px, py, 24, 18);
    bg.fillStyle = '#555555'; bg.fillRect(px, py, 24, 18);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.userData._shared = true;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.anisotropy = 4; bumpMap.userData._shared = true;
  return (JRN.hullTex[key] = { map, bumpMap });
}
function jrnGridFin(m) {
  const g = new THREE.Group();
  const mat = jm({ color: 0x3a4048, metalness: 0.72, roughness: 0.30 });
  const w = 1.35 * m, l = 1.65 * m, t = 0.09 * m, h = 0.32 * m;
  // 外框 + 交叉網格條(鈦合金華夫格翼)
  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(l, h, t), mat);
    bar.position.set(l * 0.5, 0, sx * w * 0.5); g.add(bar);
  }
  for (const f of [0.0, 0.25, 0.5, 0.75, 1.0]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(t, h, w), mat);
    rib.position.set(l * f, 0, 0); g.add(rib);
  }
  for (let i = -2; i <= 2; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(l * 1.12, h * 0.9, t * 0.55), mat);
    s.position.set(l * 0.5, 0, i * w * 0.16); s.rotation.y = 0.62; g.add(s);
    const s2 = s.clone(); s2.rotation.y = -0.62; g.add(s2);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * m, 0.28 * m, 0.65 * m, 10), jm({ color: 0x1d2126, metalness: 0.6, roughness: 0.4 }));
  hub.rotation.z = Math.PI / 2; hub.position.set(-0.15 * m, 0, 0); g.add(hub);
  return g;
}
function jrnAddRaceways(grp, r, h0, h1, mat, m, count = 2) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI * 0.5;
    const pipe = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12 * m, (h1 - h0) * m, r * 0.18 * m), mat);
    pipe.position.set(Math.cos(a) * r * 1.015 * m, (h0 + (h1 - h0) * 0.5) * m, Math.sin(a) * r * 1.015 * m);
    pipe.rotation.y = -a;
    grp.add(pipe);
  }
}
function jrnRocket(kind) {
  if (typeof kind === 'object') return jrnRocketGen(kind);
  const g = new THREE.Group(), parts = {}, m = 0.001;
  const cyl = (rt, rb, h, mat, y, seg = 28) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(rt * m, rb * m, h * m, seg), mat); x.position.y = (y + h / 2) * m; return x; };
  const satTx = jrnHullTex(0xf2f2ef, 0x18191d, 'saturn');
  const orgTx = jrnHullTex(0xc96f28, 0x7c3410, 'orange');
  const stdTx = jrnHullTex(0xf2f2ee, 0x20242c, 'std');
  const white = jm({ map: stdTx.map, bumpMap: stdTx.bumpMap, bumpScale: 0.00022, roughness: 0.40, metalness: 0.25 });
  const satWhite = jm({ map: satTx.map, bumpMap: satTx.bumpMap, bumpScale: 0.00025, roughness: 0.38, metalness: 0.28 });
  const black = jm({ color: 0x18191d, roughness: 0.48, metalness: 0.35 });
  const orange = jm({ map: orgTx.map, bumpMap: orgTx.bumpMap, bumpScale: 0.00032, roughness: 0.72, metalness: 0.08 });
  const silver = jm({ color: 0xc8ced6, metalness: 0.62, roughness: 0.30 });
  const darkMetal = jm({ color: 0x2a2f36, metalness: 0.68, roughness: 0.36 });
  if (kind === 'saturn5') {
    const s1 = new THREE.Group();
    s1.add(cyl(5.05, 5.05, 42, satWhite, 0), cyl(5.07, 5.07, 6.2, black, 5.5), cyl(5.07, 5.07, 5.5, black, 25));
    jrnAddRaceways(s1, 5.05, 3, 41, silver, m, 2);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45 * m, 7.5 * m, 4.4 * m), black);
      fin.position.set(Math.cos(a) * 6.0 * m, 4.2 * m, Math.sin(a) * 6.0 * m); fin.rotation.y = -a; s1.add(fin);
      const pod = new THREE.Mesh(new THREE.ConeGeometry(1.15 * m, 3.6 * m, 14), black);
      pod.position.set(Math.cos(a) * 4.5 * m, -0.5 * m, Math.sin(a) * 4.5 * m); s1.add(pod);
    }
    const f1 = new THREE.Mesh(new THREE.ConeGeometry(1.4 * m, 3.8 * m, 16), darkMetal); f1.position.y = -0.6 * m; s1.add(f1);
    const s2 = new THREE.Group();
    s2.add(cyl(5.05, 5.05, 24.8, white, 42), cyl(5.07, 5.07, 3.2, black, 42));
    jrnAddRaceways(s2, 5.05, 44, 65, silver, m, 2);
    for (let i = 0; i < 5; i++) {
      const a = i === 0 ? 0 : ((i - 1) / 4) * Math.PI * 2, r0 = i === 0 ? 0 : 2.9 * m;
      const bell = new THREE.Mesh(new THREE.ConeGeometry(1.0 * m, 2.6 * m, 14), darkMetal);
      bell.position.set(Math.cos(a) * r0, 41.2 * m, Math.sin(a) * r0); s2.add(bell);
    }
    const s3 = new THREE.Group();
    s3.add(cyl(3.3, 5.05, 4.6, black, 66.8), cyl(3.3, 3.3, 13.2, white, 71.4, 24), cyl(1.98, 3.3, 6.8, white, 84.6, 24));
    const csm = new THREE.Group();
    csm.add(cyl(1.95, 1.95, 4.4, silver, 91.4, 20));
    const cm = new THREE.Mesh(new THREE.ConeGeometry(1.95 * m, 3.2 * m, 20), jm({ color: 0x9aa0a8, metalness: 0.58, roughness: 0.34 }));
    cm.position.y = (95.8 + 1.6) * m; csm.add(cm);
    const tower = new THREE.Group();
    tower.add(cyl(0.32, 0.38, 7.6, black, 99.0, 10));
    const tc = new THREE.Mesh(new THREE.ConeGeometry(0.75 * m, 2.8 * m, 14), orange); tc.position.y = 107.8 * m; tower.add(tc);
    g.add(s1, s2, s3, csm, tower); Object.assign(parts, { s1, s2, s3, tower });
    return { g, parts, len: 110.6, coreR: 5.05, flame: [4.6, 38], coreBase: 0, s2Base: 42, s3Base: 66.8, srbCount: 0 };
  }
  const core = new THREE.Group();
  core.add(cyl(4.2, 4.2, 65, orange, 0, 32), cyl(4.25, 4.25, 5.5, white, 0, 28), cyl(4.25, 4.25, 4.0, black, 56, 28));
  jrnAddRaceways(core, 4.2, 5, 58, silver, m, 2);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const bell = new THREE.Mesh(new THREE.ConeGeometry(1.15 * m, 2.8 * m, 14), darkMetal);
    bell.position.set(Math.cos(a) * 2.2 * m, -0.7 * m, Math.sin(a) * 2.2 * m); core.add(bell);
  }
  for (const sx of [-1, 1]) {
    const b = new THREE.Group();
    b.add(cyl(1.85, 1.85, 47, white, 0, 22), cyl(1.9, 1.9, 2.4, black, 10, 20), cyl(1.9, 1.9, 2.4, black, 36, 20));
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.85 * m, 7 * m, 22), white); nose.position.y = 50.5 * m; b.add(nose);
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(2.3 * m, 3.0 * m, 20), darkMetal); skirt.position.y = -0.3 * m; b.add(skirt);
    b.position.x = sx * 6.2 * m; g.add(b); parts['srb' + (sx > 0 ? 'R' : 'L')] = b;
  }
  const icps = new THREE.Group();
  icps.add(cyl(2.6, 4.2, 5.0, black, 65, 22), cyl(2.5, 2.5, 9.0, white, 70, 22));
  const orion = new THREE.Group();
  orion.add(cyl(2.4, 2.4, 4.2, silver, 79, 20));
  const oc = new THREE.Mesh(new THREE.ConeGeometry(2.4 * m, 3.3 * m, 20), jm({ color: 0xdadce0, metalness: 0.35, roughness: 0.42 })); oc.position.y = (83.2 + 1.65) * m; orion.add(oc);
  const tower = new THREE.Group();
  tower.add(cyl(0.35, 0.35, 8.8, white, 86.5, 10));
  const tc = new THREE.Mesh(new THREE.ConeGeometry(0.75 * m, 3.0 * m, 14), white); tc.position.y = 96.8 * m; tower.add(tc);
  g.add(core, icps, orion, tower); Object.assign(parts, { core, icps, tower });
  return { g, parts, len: 98, coreR: 4.2, flame: [3.8, 34], coreBase: 0, s2Base: 65, srbCount: 2, srbX: 6.2 };
}
function jrnRocketGen(sp) {
  const g = new THREE.Group(), parts = {}, m = 0.001;
  const cyl = (rt, rb, h, mat, y, seg = 24) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(rt * m, rb * m, h * m, seg), mat); x.position.y = (y + h / 2) * m; return x; };
  const style = sp.falcon ? 'falcon' : (sp.col[0] === 0xc76424 || sp.shuttle ? 'orange' : 'std');
  const hTx = jrnHullTex(sp.col[0], sp.col[1], style);
  const bTx = jrnHullTex(sp.bCol || sp.col[1], sp.col[1], sp.col[1] === 0xc76628 ? 'orange' : 'std');
  const body = jm({ map: hTx.map, bumpMap: hTx.bumpMap, bumpScale: 0.00024, roughness: style === 'orange' ? 0.68 : 0.38, metalness: style === 'orange' ? 0.1 : 0.34 });
  const accent = jm({ color: sp.col[1], roughness: 0.50, metalness: 0.25 });
  const fairMat = jm({ color: sp.col[2], roughness: 0.36, metalness: 0.22, side: THREE.DoubleSide });
  const dark = jm({ color: 0x1e2228, metalness: 0.62, roughness: 0.38 });
  const silver = jm({ color: 0xc2c8d0, metalness: 0.66, roughness: 0.30 });
  if (sp.shuttle) {
    // 太空梭(STS):橘色外掛燃料箱 ET + 雙固態助推器 SRB + 帶機翼與尾翼的軌道器
    const core = new THREE.Group();
    const etTx = jrnHullTex(sp.col[1], 0x7c3410, 'orange');
    const etMat = jm({ map: etTx.map, bumpMap: etTx.bumpMap, bumpScale: 0.00032, roughness: 0.72, metalness: 0.08 });
    core.add(cyl(4.2, 4.2, 39, etMat, 4, 28));
    const etNose = new THREE.Mesh(new THREE.ConeGeometry(4.2 * m, 8.0 * m, 26), etMat); etNose.position.y = 47 * m; core.add(etNose);
    const L2 = new THREE.Group(), R2 = new THREE.Group(), bPos = [];
    for (const sx of [-1, 1]) {
      const b = new THREE.Group();
      b.add(cyl(1.85, 1.85, 39, body, 0, 22), cyl(1.9, 1.9, 2.0, dark, 12, 20), cyl(1.9, 1.9, 2.0, dark, 27, 20));
      const bn = new THREE.Mesh(new THREE.ConeGeometry(1.85 * m, 5.5 * m, 22), body); bn.position.y = 41.7 * m; b.add(bn);
      const bx = sx * 6.25 * m; b.position.set(bx, 0, 0);
      (sx < 0 ? L2 : R2).add(b); bPos.push([bx, 0, 1.85]);
    }
    const up = new THREE.Group();
    const fuselage = cyl(2.6, 2.8, 28, body, 6, 20); fuselage.position.z = 7.2 * m; up.add(fuselage);
    const orbNose = new THREE.Mesh(new THREE.ConeGeometry(2.6 * m, 6.2 * m, 20), dark); orbNose.position.set(0, 37.1 * m, 7.2 * m); up.add(orbNose);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(23.8 * m, 16 * m, 0.7 * m), body); wing.position.set(0, 14 * m, 8.8 * m); up.add(wing);
    const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(24.0 * m, 1.4 * m, 0.9 * m), dark); wingEdge.position.set(0, 22 * m, 8.8 * m); up.add(wingEdge);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.6 * m, 7.5 * m, 6.2 * m), body); tailFin.position.set(0, 10 * m, 11.8 * m); up.add(tailFin);
    const tower = new THREE.Group();
    g.add(core, up, tower, L2, R2); Object.assign(parts, { core, up, tower, srbL: L2, srbR: R2 });
    return { g, parts, len: 56, coreR: 4.2, flame: [3.2, 34], coreBase: 6, s2Base: 6, bPos };
  }
  const core = new THREE.Group();
  core.add(cyl(sp.coreR, sp.coreR, sp.coreH, body, 0), cyl(sp.coreR * 1.015, sp.coreR * 1.015, 3, accent, sp.coreH * 0.55), cyl(sp.coreR * 1.02, sp.coreR * 1.02, 2.2, dark, 2));
  jrnAddRaceways(core, sp.coreR, 3, sp.coreH - 1, silver, m, 2);
  // 級間分離環 + 姿態推進器整流罩
  const ring = cyl(sp.coreR * 1.025, sp.coreR * 1.025, 1.4, dark, sp.coreH - 1.2, 24); core.add(ring);
  // 多噴嘴引擎群(依箭徑配置 3~5 具可見噴口)
  const nEng = sp.coreR >= 2.0 || sp.falcon ? 5 : 3;
  const engR = sp.coreR * 0.30;
  for (let i = 0; i < nEng; i++) {
    const isCtr = nEng === 5 && i === 0;
    const a = isCtr ? 0 : ((i - (nEng === 5 ? 1 : 0)) / (nEng === 5 ? 4 : nEng)) * Math.PI * 2;
    const r0 = isCtr ? 0 : sp.coreR * 0.48 * m;
    const bell = new THREE.Mesh(new THREE.ConeGeometry(engR * m, engR * 2.4 * m, 14), dark);
    bell.position.set(Math.cos(a) * r0, -engR * 0.65 * m, Math.sin(a) * r0);
    core.add(bell);
  }
  // 獵鷹九號 / 重型:4 片鈦合金網格翼 + 4 支收折著陸腳
  if (sp.falcon) {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const fin = jrnGridFin(m);
      fin.position.set(Math.cos(a) * sp.coreR * 1.02 * m, (sp.coreH - 2.6) * m, Math.sin(a) * sp.coreR * 1.02 * m);
      fin.rotation.y = -a;
      core.add(fin);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45 * m, 9.2 * m, 1.1 * m), dark);
      leg.position.set(Math.cos(a) * sp.coreR * 1.08 * m, 5.2 * m, Math.sin(a) * sp.coreR * 1.08 * m);
      leg.rotation.y = -a; leg.rotation.z = -0.05;
      core.add(leg);
    }
  }
  const up = new THREE.Group(), uh = sp.coreH * 0.34;
  const upMat = jm({ map: jrnHullTex(sp.upCol || sp.col[0], sp.col[1], 'std').map, bumpMap: hTx.bumpMap, bumpScale: 0.00018, roughness: 0.36, metalness: 0.34 });
  up.add(cyl(sp.coreR * 0.80, sp.coreR * 0.98, 2.2, dark, sp.coreH), cyl(sp.coreR * 0.80, sp.coreR * 0.80, uh - 2.2, upMat, sp.coreH + 2.2));
  // 第二節真空引擎噴口(藏於級間段,分離後露出!)
  const vacBell = new THREE.Mesh(new THREE.ConeGeometry(sp.coreR * 0.42 * m, sp.coreR * 1.3 * m, 18), dark);
  vacBell.position.y = (sp.coreH - sp.coreR * 0.35) * m; up.add(vacBell);
  // 整流罩內的金色/銀色太空船酬載(雙瓣分離後清晰可見!)
  const fr = sp.fairR, fh = sp.fairH;
  const pBus = new THREE.Mesh(new THREE.BoxGeometry(fr * 0.72 * m, Math.max(2.2, fh * 0.42) * m, fr * 0.65 * m), jm({ color: 0xd4a428, emissive: 0x221602, metalness: 0.72, roughness: 0.28 }));
  const pY = sp.coreH + uh + 2.2 + fh * 0.34;
  pBus.position.y = pY * m; up.add(pBus);
  for (const sx of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(fr * 0.10 * m, fh * 0.36 * m, fr * 0.56 * m), jm({ color: 0x1a3f78, metalness: 0.45, roughness: 0.25 }));
    panel.position.set(sx * fr * 0.46 * m, pY * m, 0); up.add(panel);
  }
  // 雙瓣可分離整流罩(fairL + fairR)
  const makeHalf = (tStart) => {
    const hg = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(fr * m, sp.coreR * 0.80 * m, 2.2 * m, 20, 1, false, tStart, Math.PI), fairMat);
    tr.position.y = (sp.coreH + uh + 1.1) * m;
    const bd = new THREE.Mesh(new THREE.CylinderGeometry(fr * m, fr * m, fh * m, 20, 1, false, tStart, Math.PI), fairMat);
    bd.position.y = (sp.coreH + uh + 2.2 + fh * 0.5) * m;
    const ns = new THREE.Mesh(new THREE.ConeGeometry(fr * m, fr * 2.2 * m, 20, 1, false, tStart, Math.PI), fairMat);
    ns.position.y = (sp.coreH + uh + 2.2 + fh + fr * 1.1) * m;
    hg.add(tr, bd, ns);
    return hg;
  };
  const fairL = makeHalf(Math.PI), fairR = makeHalf(0), tower = new THREE.Group();
  const L2 = new THREE.Group(), R2 = new THREE.Group(), bPos = [];
  const boostMat = jm({ map: bTx.map, bumpMap: bTx.bumpMap, bumpScale: 0.0002, roughness: 0.42, metalness: 0.28 });
  if (sp.triple) {
    for (const sx of [-1, 1]) {
      const b = new THREE.Group();
      b.add(cyl(sp.bR, sp.bR, sp.bH, body, 0, 22), cyl(sp.bR * 1.02, sp.bR * 1.02, 2.2, dark, 2));
      const bn = new THREE.Mesh(new THREE.ConeGeometry(sp.bR * m, sp.bR * 2.6 * m, 22), accent); bn.position.y = (sp.bH + sp.bR * 1.3) * m; b.add(bn);
      if (sp.falcon) {
        const fin = jrnGridFin(m);
        fin.position.set(sx * sp.bR * 1.02 * m, (sp.bH - 2.6) * m, 0);
        if (sx < 0) fin.rotation.y = Math.PI;
        b.add(fin);
      }
      const bx = sx * (sp.coreR * 2.08) * m;
      b.position.set(bx, 0, 0); (sx < 0 ? L2 : R2).add(b); bPos.push([bx, 0, sp.bR]);
    }
  } else {
    for (let i = 0; i < sp.n; i++) {
      const a = (i / sp.n) * Math.PI * 2 + Math.PI / 4, b = new THREE.Group();
      b.add(cyl(sp.bR, sp.bR, sp.bH, boostMat, 0, 18));
      const bn = new THREE.Mesh(new THREE.ConeGeometry(sp.bR * m, sp.bR * 2.4 * m, 18), dark); bn.position.y = (sp.bH + sp.bR * 1.2) * m; b.add(bn);
      const bx = Math.cos(a) * (sp.coreR + sp.bR * 0.98) * m, bz = Math.sin(a) * (sp.coreR + sp.bR * 0.98) * m;
      b.position.set(bx, 0, bz); (i % 2 ? R2 : L2).add(b); bPos.push([bx, bz, sp.bR]);
    }
  }
  g.add(core, up, fairL, fairR, tower, L2, R2); Object.assign(parts, { core, up, fairL, fairR, tower, srbL: L2, srbR: R2 });
  return { g, parts, len: sp.coreH + uh + fh + fr * 2.2, coreR: sp.coreR, flame: [sp.coreR * 0.95, sp.coreH * 1.15], coreBase: 0, s2Base: sp.coreH, bPos };
}
const JRN_SITES = {
  US: [28.5729, -80.6490, '卡納維爾角(美國)', 'Cape Canaveral (USA)', 'coast'],
  KSC39A: [28.6083, -80.6041, '甘迺迪太空中心 LC-39A(美國)', 'Kennedy LC-39A (USA)', 'coast'],
  KSC39B: [28.6272, -80.6208, '甘迺迪太空中心 LC-39B(美國)', 'Kennedy LC-39B (USA)', 'coast'],
  CC12: [28.4858, -80.5425, '卡納維爾角 LC-12(美國)', 'Cape Canaveral LC-12 (USA)', 'coast'],
  CC17A: [28.4472, -80.5663, '卡納維爾角 SLC-17A(美國)', 'Cape Canaveral SLC-17A (USA)', 'coast'],
  CC17B: [28.4460, -80.5651, '卡納維爾角 SLC-17B(美國)', 'Cape Canaveral SLC-17B (USA)', 'coast'],
  CC36A: [28.4706, -80.5394, '卡納維爾角 LC-36A(美國)', 'Cape Canaveral LC-36A (USA)', 'coast'],
  CC36B: [28.4694, -80.5403, '卡納維爾角 LC-36B(美國)', 'Cape Canaveral LC-36B (USA)', 'coast'],
  CC37B: [28.5317, -80.5649, '卡納維爾角 SLC-37B(美國)', 'Cape Canaveral SLC-37B (USA)', 'coast'],
  CC40: [28.5619, -80.5772, '卡納維爾角 SLC-40(美國)', 'Cape Canaveral SLC-40 (USA)', 'coast'],
  CC41: [28.5834, -80.5830, '卡納維爾角 SLC-41(美國)', 'Cape Canaveral SLC-41 (USA)', 'coast'],
  VBG3E: [34.6400, -120.5890, '范登堡太空軍基地 SLC-3E(美國)', 'Vandenberg SLC-3E (USA)', 'coast'],
  VBG4E: [34.6320, -120.6107, '范登堡太空軍基地 SLC-4E(美國)', 'Vandenberg SLC-4E (USA)', 'coast'],
  KOU_ELA3: [5.2390, -52.7686, '庫魯太空中心 ELA-3(法屬圭亞那)', 'Guiana Space Centre ELA-3', 'coast'],
  KOU_ELS: [5.3017, -52.8344, '庫魯太空中心 ELS(法屬圭亞那)', 'Guiana Space Centre ELS', 'coast'],
  KOU_ELV: [5.2360, -52.7750, '庫魯太空中心 ELV(法屬圭亞那)', 'Guiana Space Centre ELV', 'coast'],
  SU: [45.9200, 63.3420, '拜科努爾(蘇聯 / 俄羅斯)', 'Baikonur (USSR / Russia)', 'inland'],
  RU: [45.9200, 63.3420, '拜科努爾(俄羅斯)', 'Baikonur (Russia)', 'inland'],
  BAIK31: [45.9960, 63.5640, '拜科努爾發射場 31/6 號台(哈薩克)', 'Baikonur Site 31/6', 'inland'],
  BAIK200: [46.0400, 63.0320, '拜科努爾發射場 200/39 號台(哈薩克)', 'Baikonur Site 200/39', 'inland'],
  CN: [28.2460, 102.0270, '西昌衛星發射中心(中國)', 'Xichang (China)', 'inland'],
  WEN101: [19.6140, 110.9510, '文昌航太發射場 LC-101(中國)', 'Wenchang LC-101 (China)', 'coast'],
  J: [30.4000, 130.9700, '種子島宇宙中心 Y1(日本)', 'Tanegashima LA-Y1 (Japan)', 'coast'],
  TAN_Y1: [30.4000, 130.9700, '種子島宇宙中心 Y1(日本)', 'Tanegashima LA-Y1 (Japan)', 'coast'],
  TAN_Y2: [30.4010, 130.9760, '種子島宇宙中心 Y2(日本)', 'Tanegashima LA-Y2 (Japan)', 'coast'],
  UCH_MU: [31.2510, 131.0820, '內之浦宇宙空間觀測所 M 台(日本)', 'Uchinoura M-V Pad (Japan)', 'coast'],
  IN: [13.7200, 80.2300, '斯里赫里戈達(印度)', 'Sriharikota (India)', 'coast'],
  SRI_FLP: [13.7330, 80.2350, '斯里赫里戈達 第一發射台 FLP(印度)', 'Sriharikota FLP (India)', 'coast'],
  SRI_SLP: [13.7199, 80.2304, '斯里赫里戈達 第二發射台 SLP(印度)', 'Sriharikota SLP (India)', 'coast'],
  EU: [5.2390, -52.7750, '庫魯(歐洲)', 'Kourou (Europe)', 'coast'],
};
// 依真實火箭規格建構(含名稱 zh/en、芯級/助推器外型/配色)
const JRN_VEH = {
  delta2_7925: { name: ['三角洲二號 7925', 'Delta II 7925'], sp: { coreR: 1.2, coreH: 26, n: 9, bR: 0.5, bH: 13, fairR: 1.5, fairH: 6.5, col: [0x3ea6d8, 0xf2f2ee, 0xf4f4f1], bCol: 0xf4f4f1 }, tmeco: 620 },
  delta2_7925h: { name: ['三角洲二號 7925H 重型', 'Delta II 7925H Heavy'], sp: { coreR: 1.2, coreH: 26, n: 9, bR: 0.58, bH: 14.5, fairR: 1.55, fairH: 6.8, col: [0x3ea6d8, 0xf2f2ee, 0xf4f4f1], bCol: 0xf4f4f1 }, tmeco: 620 },
  delta2_7920: { name: ['三角洲二號 7920', 'Delta II 7920'], sp: { coreR: 1.2, coreH: 26, n: 9, bR: 0.5, bH: 13, fairR: 1.5, fairH: 6.5, col: [0x3ea6d8, 0xf2f2ee, 0xf4f4f1], bCol: 0xf4f4f1 }, tmeco: 600 },
  delta2_7426: { name: ['三角洲二號 7426', 'Delta II 7426'], sp: { coreR: 1.2, coreH: 26, n: 4, bR: 0.5, bH: 13, fairR: 1.45, fairH: 6.2, col: [0x3ea6d8, 0xf2f2ee, 0xf4f4f1], bCol: 0xf4f4f1 }, tmeco: 590 },
  delta2_7326: { name: ['三角洲二號 7326', 'Delta II 7326'], sp: { coreR: 1.2, coreH: 26, n: 3, bR: 0.5, bH: 13, fairR: 1.45, fairH: 6.2, col: [0x3ea6d8, 0xf2f2ee, 0xf4f4f1], bCol: 0xf4f4f1 }, tmeco: 590 },
  delta2_7425: { name: ['三角洲二號 7425', 'Delta II 7425'], sp: { coreR: 1.2, coreH: 26, n: 4, bR: 0.5, bH: 13, fairR: 1.45, fairH: 6.2, col: [0x3ea6d8, 0xf2f2ee, 0xf4f4f1], bCol: 0xf4f4f1 }, tmeco: 600 },
  delta2_7920h: { name: ['三角洲二號 7920H 重型', 'Delta II 7920H Heavy'], sp: { coreR: 1.2, coreH: 26, n: 9, bR: 0.58, bH: 14.5, fairR: 1.55, fairH: 6.8, col: [0x3ea6d8, 0xf2f2ee, 0xf4f4f1], bCol: 0xf4f4f1 }, tmeco: 600 },
  delta_e: { name: ['三角洲 E 型火箭', 'Delta E'], sp: { coreR: 1.2, coreH: 20, n: 3, bR: 0.4, bH: 6, fairR: 1.1, fairH: 4.5, col: [0xf0efe9, 0x26548a, 0xf0efe9] }, tmeco: 540 },
  delta4h: { name: ['三角洲四號重型火箭', 'Delta IV Heavy'], sp: { coreR: 2.55, coreH: 41, n: 2, bR: 2.55, bH: 41, fairR: 2.55, fairH: 15, triple: true, col: [0xc76424, 0xf2ede4, 0xf4f4f1] }, tmeco: 640 },
  atlas5_541: { name: ['擎天神五號 541', 'Atlas V 541'], sp: { coreR: 1.9, coreH: 32.5, n: 4, bR: 0.78, bH: 20, fairR: 2.7, fairH: 14, col: [0xb8844c, 0xf2f2ee, 0xf4f4f1], bCol: 0xf2f2ee }, tmeco: 640 },
  atlas5_551: { name: ['擎天神五號 551', 'Atlas V 551'], sp: { coreR: 1.9, coreH: 32.5, n: 5, bR: 0.78, bH: 20, fairR: 2.7, fairH: 14, col: [0xb8844c, 0xf2f2ee, 0xf4f4f1], bCol: 0xf2f2ee }, tmeco: 640 },
  atlas5_401: { name: ['擎天神五號 401', 'Atlas V 401'], sp: { coreR: 1.9, coreH: 32.5, n: 0, bR: 0.78, bH: 18, fairR: 2.1, fairH: 11, col: [0xb8844c, 0xf2f2ee, 0xf4f4f1] }, tmeco: 640 },
  atlas5_411: { name: ['擎天神五號 411', 'Atlas V 411'], sp: { coreR: 1.9, coreH: 32.5, n: 1, bR: 0.78, bH: 20, fairR: 2.1, fairH: 11, col: [0xb8844c, 0xf2f2ee, 0xf4f4f1], bCol: 0xf2f2ee }, tmeco: 640 },
  atlas2as: { name: ['擎天神二號 AS', 'Atlas IIAS'], sp: { coreR: 1.5, coreH: 25, n: 4, bR: 0.5, bH: 12, fairR: 2.1, fairH: 9, col: [0xd2d6dc, 0x224c8a, 0xf4f4f1], bCol: 0xf4f4f1 }, tmeco: 560 },
  atlas_centaur: { name: ['擎天神-半人馬座', 'Atlas-Centaur'], sp: { coreR: 1.5, coreH: 22, n: 0, bR: 0, bH: 0, fairR: 1.6, fairH: 8, col: [0xd4d8de, 0x2a4872, 0xf2f2ee] }, tmeco: 580 },
  atlas_agena: { name: ['擎天神-愛琴娜 B', 'Atlas-Agena B'], sp: { coreR: 1.5, coreH: 21, n: 0, bR: 0, bH: 0, fairR: 1.1, fairH: 5.5, col: [0xd6dadf, 0x723828, 0xe8eaed] }, tmeco: 520 },
  titan3e: { name: ['泰坦三號 E-半人馬座', 'Titan IIIE-Centaur'], sp: { coreR: 1.52, coreH: 26, n: 2, bR: 1.52, bH: 26, fairR: 2.1, fairH: 12, col: [0xbab4a4, 0xf0efe9, 0xf4f4f1], bCol: 0xf2f2ee }, tmeco: 580 },
  titan4b: { name: ['泰坦四號 B-半人馬座', 'Titan IVB-Centaur'], sp: { coreR: 1.52, coreH: 28, n: 2, bR: 1.55, bH: 34, fairR: 2.54, fairH: 15, col: [0xb5aea0, 0xf0efe9, 0xf4f4f1], bCol: 0xf2f2ee }, tmeco: 600 },
  falcon9: { name: ['獵鷹九號 Block 5', 'Falcon 9 Block 5'], sp: { coreR: 1.83, coreH: 41, n: 0, bR: 0, bH: 0, fairR: 2.6, fairH: 11, falcon: true, col: [0xf4f4f1, 0x181a1f, 0xf4f4f1] }, tmeco: 520 },
  falcon_heavy: { name: ['獵鷹重型火箭', 'Falcon Heavy'], sp: { coreR: 1.83, coreH: 41, n: 2, bR: 1.83, bH: 41, fairR: 2.6, fairH: 11, triple: true, falcon: true, col: [0xf4f4f1, 0x181a1f, 0xf4f4f1] }, tmeco: 540 },
  shuttle: { name: ['NASA 太空梭', 'Space Shuttle'], sp: { coreR: 4.2, coreH: 39, n: 2, bR: 1.85, bH: 42, fairR: 2.8, fairH: 12, shuttle: true, col: [0xf3f3f0, 0xc76628, 0xf3f3f0] }, tmeco: 510 },
  ariane5: { name: ['亞利安五號火箭', 'Ariane 5'], sp: { coreR: 2.7, coreH: 30, n: 2, bR: 1.5, bH: 31, fairR: 2.7, fairH: 14, col: [0xf3f3f1, 0x2b5f9e, 0xf3f3f1], bCol: 0xf4f4f1 }, tmeco: 580 },
  soyuz: { name: ['聯合號-佛蓋特', 'Soyuz-Fregat'], sp: { coreR: 1.45, coreH: 27, n: 4, bR: 1.15, bH: 19.5, fairR: 1.8, fairH: 7.5, col: [0x6e786c, 0xc86e28, 0xf1f1ee], bCol: 0x6e786c }, tmeco: 530 },
  proton_m: { name: ['質子號 M', 'Proton-M / Breeze-M'], sp: { coreR: 2.05, coreH: 22, n: 6, bR: 0.8, bH: 20, fairR: 2.15, fairH: 10, col: [0xd8dcd5, 0x3b4d3e, 0xf1f1ee], bCol: 0xd8dcd5 }, tmeco: 580 },
  vega: { name: ['織女星火箭', 'Vega'], sp: { coreR: 1.5, coreH: 12, n: 0, bR: 0, bH: 0, fairR: 1.3, fairH: 6.5, col: [0xf3f3f1, 0x2b5f9e, 0xf3f3f1] }, tmeco: 480 },
  lm5: { name: ['長征五號遙四', 'Long March 5'], sp: { coreR: 2.5, coreH: 33, n: 4, bR: 1.65, bH: 26, fairR: 2.6, fairH: 11, col: [0xf3f3f1, 0x25589e, 0xf3f3f1], bCol: 0xf3f3f1 }, tmeco: 560 },
  h2a: { name: ['H-IIA 火箭', 'H-IIA'], sp: { coreR: 2.0, coreH: 37, n: 2, bR: 1.25, bH: 15, fairR: 2.05, fairH: 10, col: [0xf3f3f1, 0xc96828, 0xf3f3f1], bCol: 0xf4f4f1 }, tmeco: 580 },
  h3: { name: ['H3 火箭', 'H3'], sp: { coreR: 2.6, coreH: 37, n: 2, bR: 1.25, bH: 15, fairR: 2.6, fairH: 11, col: [0xf3f3f1, 0x284e82, 0xf3f3f1], bCol: 0xf4f4f1 }, tmeco: 560 },
  m5: { name: ['M-V 固態火箭', 'M-V'], sp: { coreR: 1.25, coreH: 14, n: 0, bR: 0, bH: 0, fairR: 1.25, fairH: 6.5, col: [0xf1ede4, 0x8e3524, 0xf1ede4] }, tmeco: 510 },
  pslv_xl: { name: ['極地衛星運載火箭 PSLV-XL', 'PSLV-XL'], sp: { coreR: 1.4, coreH: 20, n: 6, bR: 0.5, bH: 13, fairR: 1.6, fairH: 7.5, col: [0xf3f1ea, 0x8e3524, 0xf3f1ea], bCol: 0xdc4a26 }, tmeco: 600 },
};
// 65 個有星曆深空任務的真實發射火箭與真實發射台座標對照表
const JRN_MISSION_LAUNCH = {
  '1962 A RHO': ['atlas_agena', 'CC12'], '1965-105': ['delta_e', 'CC17A'], '1972-012': ['atlas_centaur', 'CC36A'], '1973-019': ['atlas_centaur', 'CC36B'],
  '1977-076': ['titan3e', 'CC41'], '1977-084': ['titan3e', 'CC41'], '1989-084': ['shuttle', 'KSC39B'], '1990-090': ['shuttle', 'KSC39B'],
  '1994-071': ['delta2_7925', 'CC17B'], '1995-065': ['atlas2as', 'CC36B'], '1996-008': ['delta2_7925', 'CC17B'], '1996-068': ['delta2_7925', 'CC17B'],
  '1997-045': ['delta2_7920', 'CC17A'], '1997-061': ['titan4b', 'CC40'], '1998-041': ['m5', 'UCH_MU'], '1998-061': ['delta2_7326', 'CC17A'],
  '1999-003': ['delta2_7426', 'CC17A'], '2001-013': ['delta2_7925', 'CC17A'], '2001-027': ['delta2_7425', 'CC17B'], '2001-034': ['delta2_7326', 'CC17A'],
  '2003-019': ['m5', 'UCH_MU'], '2003-022': ['soyuz', 'BAIK31'], '2003-027': ['delta2_7925', 'CC17A'], '2003-032': ['delta2_7925h', 'CC17B'],
  '2003-038': ['delta2_7920h', 'CC17B'], '2004-006': ['ariane5', 'KOU_ELA3'], '2004-030': ['delta2_7925h', 'CC17B'], '2005-001': ['delta2_7925', 'CC17B'],
  '2005-029': ['atlas5_401', 'CC41'], '2005-045': ['soyuz', 'BAIK31'], '2006-001': ['atlas5_551', 'CC41'], '2006-047': ['delta2_7925', 'CC17B'],
  '2007-034': ['delta2_7925', 'CC17A'], '2007-043': ['delta2_7925h', 'CC17B'], '2009-011': ['delta2_7925', 'CC17B'], '2009-026': ['ariane5', 'KOU_ELA3'],
  '2010-020': ['h2a', 'TAN_Y1'], '2011-040': ['atlas5_551', 'CC41'], '2011-070': ['atlas5_541', 'CC41'], '2013-060': ['pslv_xl', 'SRI_FLP'],
  '2013-063': ['atlas5_401', 'CC41'], '2013-074': ['soyuz', 'KOU_ELS'], '2014-076': ['h2a', 'TAN_Y1'], '2015-007': ['falcon9', 'CC40'],
  '2015-070': ['vega', 'KOU_ELV'], '2016-017': ['proton_m', 'BAIK200'], '2016-055': ['atlas5_411', 'CC41'], '2018-017': ['falcon_heavy', 'KSC39A'],
  '2018-042': ['atlas5_401', 'VBG3E'], '2018-065': ['delta4h', 'CC37B'], '2020-010': ['atlas5_411', 'CC41'], '2020-047': ['h2a', 'TAN_Y1'],
  '2020-049': ['lm5', 'WEN101'], '2020-052': ['atlas5_541', 'CC41'], '2021-093': ['atlas5_401', 'CC41'], '2021-110': ['falcon9', 'VBG4E'],
  '2021-130': ['ariane5', 'KOU_ELA3'], '2023-053': ['ariane5', 'KOU_ELA3'], '2023-092': ['falcon9', 'CC40'], '2023-132': ['pslv_xl', 'SRI_SLP'],
  '2023-157': ['falcon_heavy', 'KSC39A'], '2024-180': ['falcon9', 'CC40'], '2024-182': ['falcon_heavy', 'KSC39A'], '2026-199': ['falcon_heavy', 'KSC39A'],
  '2026-236': ['h3', 'TAN_Y2'],
};
function jrnProSpec(m) {
  const exact = JRN_MISSION_LAUNCH[m.launch_tag];
  if (exact && JRN_VEH[exact[0]] && JRN_SITES[exact[1]]) {
    const v = JRN_VEH[exact[0]], st = JRN_SITES[exact[1]];
    return { exact: true, vehName: v.name, site: st, sp: v.sp, tmeco: v.tmeco };
  }
  const st = m.state, y = +String(m.launch).slice(0, 4);
  if (st === 'SU' || st === 'RU') return { vehName: ['聯合號 / 質子號(示意)', 'Soyuz / Proton (representative)'], site: JRN_SITES[st], sp: JRN_VEH.soyuz.sp, tmeco: 530 };
  if (st === 'CN') return { vehName: ['長征系列火箭(示意)', 'Long March (representative)'], site: y < 2016 ? JRN_SITES.CN : JRN_SITES.WEN101, sp: JRN_VEH.lm5.sp, tmeco: 560 };
  if (st === 'J') return { vehName: ['日本運載火箭(示意)', 'JAXA launch vehicle'], site: y < 2000 ? JRN_SITES.UCH_MU : JRN_SITES.J, sp: JRN_VEH.h2a.sp, tmeco: 560 };
  if (st === 'IN') return { vehName: ['ISRO 運載火箭(示意)', 'ISRO launch vehicle'], site: JRN_SITES.IN, sp: JRN_VEH.pslv_xl.sp, tmeco: 600 };
  if (st === 'I-ESA' && y >= 1979) return { vehName: ['亞利安火箭(示意)', 'Ariane (representative)'], site: JRN_SITES.EU, sp: JRN_VEH.ariane5.sp, tmeco: 570 };
  return { vehName: ['美國運載火箭(示意)', 'US launch vehicle'], site: JRN_SITES.US, sp: (y >= 2000 ? JRN_VEH.atlas5_401 : JRN_VEH.delta2_7925).sp, tmeco: 600 };
}
function jrnProStart(m, after) {
  const ps = jrnProSpec(m), tag = 'pro:' + m.launch_tag, base = JRN_CFG['1969-059'];
  const latS = `${Math.abs(ps.site[0]).toFixed(2)}°${ps.site[0] >= 0 ? 'N' : 'S'}, ${Math.abs(ps.site[1]).toFixed(2)}°${ps.site[1] >= 0 ? 'E' : 'W'}`;
  JRN_CFG[tag] = {
    name: [(m.name_zh || m.name) + ' · ' + ps.vehName[0], m.name + ' · ' + ps.vehName[1]],
    veh: 'generic', vehName: ps.vehName, vehSpec: ps.sp, pad: ps.site, padCoords: latS,
    launch: m.launch,
    base: '1969-059', splash: base.splash, tli: base.tli, ev: [],
    mode: 'prologue', dur: 13.5, tmeco: ps.tmeco, after, src: null,
    note: ps.exact
      ? [`${m.launch} · 使用真實地球衛星影像與發射場「${ps.site[2]} (${latS})」；${ps.vehName[0]}上升弧線與分離時刻為公開資料簡化示意。`, `${m.launch} · Real Earth imagery & pad "${ps.site[3]} (${latS})"; ${ps.vehName[1]} ascent curve & staging times are illustrative.`]
      : ['示意動畫:' + m.launch + ' 發射。使用真實地球衛星影像;火箭、發射場與上升弧線為依國家與年代挑選的代表示意。', 'Illustrative: ' + m.launch + ' launch on real Earth imagery; vehicle, pad, and ascent curve are representative picks by country and era.'],
  };
  jrnStart(tag);
}

/* ---------- 高精細雙載人太空船(Apollo CSM + 可選對接 LM / Orion 四翼 ESM)與雙段登月艙 ---------- */
function jrnBuildCraft(kind) {
  const g = new THREE.Group(), m = 0.001;
  const silver = jm({ color: 0xcdd2d8, metalness: 0.55, roughness: 0.34 });
  const darkMetal = jm({ color: 0x3b4048, metalness: 0.5, roughness: 0.42 });
  const whiteTile = jm({ color: 0xf1f2ef, roughness: 0.5, metalness: 0.12 });
  const gold = jm({ color: 0xd4a428, emissive: 0x221602, metalness: 0.55, roughness: 0.38 });
  const bluePanel = jm({ color: 0x163868, metalness: 0.45, roughness: 0.25, emissive: 0x051024 });

  if (kind === 'sls') {
    // 獵戶座太空船(Orion CM + ESM + 4 片 X 型可展開太陽能翼)
    const sm = new THREE.Mesh(new THREE.CylinderGeometry(2.05 * m, 2.05 * m, 4.4 * m, 24), whiteTile);
    sm.position.y = 2.2 * m; g.add(sm);
    const smBand = new THREE.Mesh(new THREE.CylinderGeometry(2.08 * m, 2.08 * m, 0.9 * m, 24), darkMetal);
    smBand.position.y = 0.55 * m; g.add(smBand);
    const oms = new THREE.Mesh(new THREE.ConeGeometry(0.95 * m, 1.9 * m, 16, 1, true), darkMetal);
    oms.position.y = -0.7 * m; g.add(oms);
    const cm = new THREE.Mesh(new THREE.ConeGeometry(2.50 * m, 3.2 * m, 24), silver);
    cm.position.y = 6.0 * m; g.add(cm);
    const hs = new THREE.Mesh(new THREE.CylinderGeometry(2.50 * m, 2.52 * m, 0.45 * m, 24), darkMetal);
    hs.position.y = 4.45 * m; g.add(hs);
    const noseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * m, 1.15 * m, 0.6 * m, 16), whiteTile);
    noseCap.position.y = 7.7 * m; g.add(noseCap);

    // 4 片 X 型太陽能板(繞 SM 徑向軸旋轉展開)
    const wings = [];
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const mount = new THREE.Group();
      mount.position.set(Math.cos(a) * 2.08 * m, 2.1 * m, Math.sin(a) * 2.08 * m);
      mount.rotation.y = -a;
      const piv = new THREE.Group();
      const strut = new THREE.Mesh(new THREE.BoxGeometry(1.4 * m, 0.16 * m, 0.16 * m), darkMetal);
      strut.position.x = 0.7 * m;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(6.8 * m, 0.10 * m, 1.85 * m), bluePanel);
      wing.position.x = 4.6 * m;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(6.95 * m, 0.14 * m, 0.12 * m), gold);
      frame.position.x = 4.6 * m;
      piv.add(strut, wing, frame);
      piv.userData.yaw = (i % 2 === 0 ? 0.35 : -0.35);
      mount.add(piv); g.add(mount); wings.push(piv);
    }
    const plume = jrnMachPlume(0xdcf0ff, 0x5c9eff);
    plume.position.set(0, -1.6 * m, 0); plume.scale.set(1.25 * m, 12 * m, 1.25 * m); plume.visible = false; g.add(plume);
    g.userData = { kind: 'orion', wings, plume, nozzleY: -1.6 * m };
    return g;
  }

  // 阿波羅指服艙(Apollo CSM)
  const sm = new THREE.Mesh(new THREE.CylinderGeometry(1.95 * m, 1.95 * m, 4.9 * m, 24), silver);
  sm.position.y = 2.45 * m; g.add(sm);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.12 * m, 3.6 * m, 1.0 * m), whiteTile);
    rad.position.set(Math.cos(a) * 1.96 * m, 2.45 * m, Math.sin(a) * 1.96 * m); rad.rotation.y = -a; g.add(rad);
    const quad = new THREE.Mesh(new THREE.BoxGeometry(0.45 * m, 0.55 * m, 0.45 * m), darkMetal);
    quad.position.set(Math.cos(a + Math.PI / 4) * 2.08 * m, 4.0 * m, Math.sin(a + Math.PI / 4) * 2.08 * m);
    quad.rotation.y = -(a + Math.PI / 4); g.add(quad);
  }
  const bayGlow = new THREE.Mesh(new THREE.BoxGeometry(0.18 * m, 2.2 * m, 0.9 * m), jm({ color: 0x302620, emissive: 0x000000 }));
  bayGlow.position.set(1.96 * m, 2.4 * m, 0); g.add(bayGlow);
  const sps = new THREE.Mesh(new THREE.ConeGeometry(1.25 * m, 2.5 * m, 20, 1, true), darkMetal);
  sps.position.y = -1.1 * m; g.add(sps);
  // 高增益四碟天線
  const hga = new THREE.Group();
  hga.position.set(-1.9 * m, -0.2 * m, 1.2 * m);
  hga.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08 * m, 0.08 * m, 1.8 * m, 6), silver));
  for (let i = 0; i < 4; i++) {
    const da = i * Math.PI / 2, dish = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * m, 0.12 * m, 0.18 * m, 12), whiteTile);
    dish.position.set(Math.cos(da) * 0.45 * m, -0.95 * m, Math.sin(da) * 0.45 * m); hga.add(dish);
  }
  g.add(hga);
  const cm = new THREE.Mesh(new THREE.ConeGeometry(1.96 * m, 3.25 * m, 24), jm({ color: 0xaeb4bc, metalness: 0.58, roughness: 0.34 }));
  cm.position.y = 6.52 * m; g.add(cm);
  const hs = new THREE.Mesh(new THREE.CylinderGeometry(1.98 * m, 2.02 * m, 0.4 * m, 24), darkMetal);
  hs.position.y = 4.95 * m; g.add(hs);
  const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * m, 0.52 * m, 0.85 * m, 12), silver);
  probe.position.y = 8.4 * m; g.add(probe);

  // 可選「已對接的登月艙」(Apollo 13 救生艇 / TLI 換位展示)
  const dockedLm = jrnBuildLM(true);
  dockedLm.rotation.x = Math.PI;
  dockedLm.position.y = 14.3 * m;
  dockedLm.visible = false;
  g.add(dockedLm);

  const plume = jrnMachPlume(0xffeacc, 0xff8c2b);
  plume.position.set(0, -2.3 * m, 0); plume.scale.set(1.35 * m, 13 * m, 1.35 * m); plume.visible = false; g.add(plume);
  g.userData = { kind: 'apollo', bayGlow, dockedLm, plume, nozzleY: -2.3 * m };
  return g;
}
function jrnBuildCapsuleOnly(kind) {
  const g = new THREE.Group(), m = 0.001;
  const r = kind === 'sls' ? 2.5 : 1.96;
  const h = kind === 'sls' ? 3.3 : 3.25;
  const cm = new THREE.Mesh(
    new THREE.ConeGeometry(r * m, h * m, 28),
    jm({ color: kind === 'sls' ? 0xdadce0 : 0x9aa2ab, metalness: 0.48, roughness: 0.38 })
  );
  cm.position.y = h * 0.5 * m;
  const hs = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.15 * m, 24, 14, 0, Math.PI * 2, Math.PI * 0.68, Math.PI * 0.32),
    jm({ color: 0x26211e, roughness: 0.85, metalness: 0.15, emissive: 0x000000 })
  );
  hs.position.y = r * 0.65 * m;
  const apex = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * m, 0.72 * m, 0.45 * m, 16), jm({ color: 0x3b4048 }));
  apex.position.y = (h + 0.15) * m;
  g.add(cm, hs, apex); g.userData.hs = hs; return g;
}
function jrnBuildParachutes(mScale = 0.001) {
  const m = mScale, g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = (i % 2 === 0) ? '#d94826' : '#f4f4f0';
    ctx.fillRect(i * 16, 0, 16, 128);
  }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
  const canMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xe6eaf0, transparent: true, opacity: 0.8 });
  const anchors = [[0, 14 * m, -5.2 * m], [-4.6 * m, 13.8 * m, 3.0 * m], [4.6 * m, 13.8 * m, 3.0 * m]];
  for (const [cx, cy, cz] of anchors) {
    const cg = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.3 * m, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), canMat);
    dome.position.set(cx, cy, cz); cg.add(dome);
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      pts.push(0, 3.3 * m, 0, cx + Math.cos(a) * 4.2 * m, cy + 0.5 * m, cz + Math.sin(a) * 4.2 * m);
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    cg.add(new THREE.LineSegments(lg, lineMat));
    g.add(cg);
  }
  g.visible = false; return g;
}
function jrnBuildLM(combined) {
  const m = 0.001;
  const gold = jm({ color: 0xd4a428, emissive: 0x261a03, metalness: 0.55, roughness: 0.4 });
  const darkGold = jm({ color: 0x8f6b18, metalness: 0.45, roughness: 0.48 });
  const grey = jm({ color: 0xbac0c8, emissive: 0x101318, metalness: 0.42, roughness: 0.42 });
  const dark = jm({ color: 0x282b30, metalness: 0.45, roughness: 0.5 });

  const desc = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.15 * m, 2.15 * m, 1.7 * m, 8), gold);
  body.position.y = 2.25 * m; desc.add(body);
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.95 * m, 2.15 * m, 0.25 * m, 8), darkGold);
  topCap.position.y = 3.15 * m; desc.add(topCap);
  const dps = new THREE.Mesh(new THREE.ConeGeometry(0.68 * m, 1.25 * m, 14, 1, true), dark);
  dps.position.y = 0.85 * m; desc.add(dps);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * m, 0.09 * m, 3.25 * m, 8), gold);
    leg.position.set(Math.cos(a) * 2.55 * m, 1.52 * m, Math.sin(a) * 2.55 * m);
    leg.rotation.set(Math.sin(a) * 0.52, 0, -Math.cos(a) * 0.52);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * m, 0.055 * m, 2.2 * m, 6), grey);
    strut.position.set(Math.cos(a) * 2.2 * m, 2.1 * m, Math.sin(a) * 2.2 * m);
    strut.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.48 * m, 0.52 * m, 0.1 * m, 14), gold);
    pad.position.set(Math.cos(a) * 3.38 * m, 0.05 * m, Math.sin(a) * 3.38 * m);
    const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * m, 0.02 * m, 0.85 * m, 6), grey);
    probe.position.set(Math.cos(a) * 3.38 * m, 0.25 * m, Math.sin(a) * 3.38 * m);
    desc.add(leg, strut, pad, probe);
  }
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.38 * m, 2.1 * m, 0.08 * m), grey);
  ladder.position.set(0, 1.9 * m, 2.45 * m); ladder.rotation.x = -0.35; desc.add(ladder);

  const asc = new THREE.Group();
  const cabin = new THREE.Mesh(new THREE.CylinderGeometry(1.75 * m, 1.92 * m, 2.35 * m, 8), grey);
  cabin.position.y = 4.45 * m; asc.add(cabin);
  const fBay = new THREE.Mesh(new THREE.BoxGeometry(1.85 * m, 1.4 * m, 1.4 * m), darkGold);
  fBay.position.set(0, 4.35 * m, 1.35 * m); asc.add(fBay);
  const dockRing = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * m, 0.52 * m, 0.45 * m, 12), dark);
  dockRing.position.y = 5.82 * m; asc.add(dockRing);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * m, 0.1 * m, 0.2 * m, 12), jm({ color: 0xefefef }));
  dish.position.set(-0.9 * m, 5.95 * m, 1.1 * m); dish.rotation.x = 0.7; asc.add(dish);
  for (const sx of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45 * m, 0.35 * m), jm({ color: 0x0b1018, roughness: 0.1 }));
    win.position.set(sx * 0.55 * m, 4.75 * m, 2.07 * m); win.rotation.y = sx * 0.28; asc.add(win);
    const rcs = new THREE.Mesh(new THREE.BoxGeometry(0.32 * m, 0.38 * m, 0.32 * m), dark);
    rcs.position.set(sx * 1.95 * m, 4.8 * m, 0.5 * m); asc.add(rcs);
  }
  const aps = new THREE.Mesh(new THREE.ConeGeometry(0.42 * m, 0.72 * m, 12, 1, true), dark);
  aps.position.y = 2.95 * m; asc.add(aps);

  if (combined) { const c = new THREE.Group(); c.add(desc, asc); return c; }

  // 美國國旗與月面科學儀器(僅於著陸停留 / 上升段留駐時顯示)
  const props = new THREE.Group();
  const fc = document.createElement('canvas'); fc.width = 64; fc.height = 40;
  const fg = fc.getContext('2d');
  for (let i = 0; i < 13; i++) { fg.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff'; fg.fillRect(0, i * 3.1, 64, 3.1); }
  fg.fillStyle = '#3c3b6e'; fg.fillRect(0, 0, 28, 22);
  const fTex = new THREE.CanvasTexture(fc); fTex.colorSpace = THREE.SRGBColorSpace;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * m, 0.025 * m, 2.2 * m, 6), grey);
  pole.position.set(-5.2 * m, 1.1 * m, 4.2 * m);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3 * m, 0.82 * m), new THREE.MeshStandardMaterial({ map: fTex, side: THREE.DoubleSide, roughness: 0.7 }));
  flag.position.set(-4.55 * m, 1.78 * m, 4.2 * m);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * m, 0.018 * m, 1.32 * m, 6), grey);
  bar.rotation.z = Math.PI / 2; bar.position.set(-4.55 * m, 2.19 * m, 4.2 * m);
  const alsep = new THREE.Mesh(new THREE.BoxGeometry(0.8 * m, 0.55 * m, 0.8 * m), gold);
  alsep.position.set(5.6 * m, 0.32 * m, 3.8 * m);
  props.add(pole, flag, bar, alsep);
  return { desc, asc, props };
}

/* ---------- 粒子群工廠(圓形柔邊貼圖,絕無方形點) ---------- */
function jrnParticlePool(n, color, size, opacity, additive = false) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color, map: jrnSoftTex(), size, transparent: true, opacity,
    depthWrite: false, alphaTest: 0.01,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.visible = false;
  const seeds = Array.from({ length: n }, () => [Math.random() * Math.PI * 2, Math.random(), 0.6 + Math.random() * 0.9, Math.random() * 2 - 1]);
  pts.userData = { seeds, n };
  return pts;
}

/* ---------- 場景初始化 ---------- */
function jrnInit() {
  if (JRN.S && JRN.S.scene) return;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 3.2), amb = new THREE.AmbientLight(0x8fa4c8, 0.42);
  const rim = new THREE.DirectionalLight(0xa6c8ff, 0.65);
  const plumeLight = new THREE.PointLight(0xffa44c, 0, 0.32);
  sun.position.set(0.25, -0.8, 0.55).multiplyScalar(1e7);
  rim.position.set(-0.6, 0.5, -0.6).multiplyScalar(1e7);
  scene.add(sun, amb, rim, plumeLight);

  const earthMat = jm({ map: jrnTex('earth_4k.webp'), roughness: 0.95, metalness: 0.02, emissive: 0x050a14 });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(J_RE, 384, 192), earthMat);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(J_RE * 1.022, 96, 64), new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vN, vP;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vP = mv.xyz;
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vN, vP;
      void main() {
        #include <logdepthbuf_fragment>
        float k = pow(clamp(0.74 - dot(vN, normalize(-vP)), 0.0, 1.0), 3.1);
        gl_FragColor = vec4(0.36, 0.66, 1.0, 1.0) * k * 1.65;
      }`,
  }));

  const moon = new THREE.Mesh(new THREE.SphereGeometry(J_RM, 256, 128), jm({ map: jrnTex('moon_4k.webp'), roughness: 1, metalness: 0 }));
  moon.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI * 0.45).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));

  const patch = jrnLunarTerrain();
  const starGeo = new THREE.BufferGeometry(), sp = new Float32Array(3600 * 3);
  for (let i = 0; i < 3600; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * 6.2832, r = Math.sqrt(1 - u * u), R = 4e7;
    sp[i * 3] = r * Math.cos(a) * R; sp[i * 3 + 1] = r * Math.sin(a) * R; sp[i * 3 + 2] = u * R;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 1, depthWrite: false, fog: false }));
  stars.frustumCulled = false;

  const ghost = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x7fa6e0, transparent: true, opacity: 0.55, depthWrite: false }));
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, depthWrite: false }));
  ghost.frustumCulled = trail.frustumCulled = false;

  const craftApollo = jrnBuildCraft('saturn5'), craftOrion = jrnBuildCraft('sls');
  const capApollo = jrnBuildCapsuleOnly('saturn5'), capOrion = jrnBuildCapsuleOnly('sls');
  const lmParts = jrnBuildLM(false);
  const craftDot = jrnSprite('#ffeaa8', 0.028), lmDot = jrnSprite('#ffaa5a', 0.024);
  const lmBurn = jrnMachPlume(0xf6faff, 0xffaa44);
  const reentryPlasma = jrnPlasmaMesh(0.0024);
  const chutes = jrnBuildParachutes(0.001);
  const ocean = jrnOceanStage();
  [craftApollo, craftOrion, capApollo, capOrion, lmParts.desc, lmParts.asc, lmParts.props, lmBurn, reentryPlasma, chutes, ocean].forEach((x) => { x.visible = false; });

  const smoke = jrnParticlePool(180, 0xdde2ec, 0.045, 0.45, false);
  const steam = jrnParticlePool(120, 0xf6f8fc, 0.036, 0.68, false);
  const dust = jrnParticlePool(150, 0xc8c5bc, 0.0055, 0.52, false);
  const vent = jrnParticlePool(100, 0xbfe4ff, 0.0045, 0.72, true);
  const sparks = jrnParticlePool(90, 0xffc864, 0.0038, 0.85, true);
  const clouds = jrnParticlePool(90, 0xffffff, 0.85, 0.38, false);
  clouds.userData.localPts = Array.from({ length: 90 }, (_, i) => [
    -6 + Math.random() * 34,
    4.2 + (i / 90) * 8.5 + Math.random() * 1.5,
    (Math.random() - 0.5) * 24,
  ]);

  scene.add(earth, glow, moon, patch, stars, ghost, trail,
    craftApollo, craftOrion, capApollo, capOrion,
    lmParts.desc, lmParts.asc, lmParts.props,
    craftDot, lmDot, lmBurn, reentryPlasma, chutes, ocean,
    smoke, steam, dust, vent, sparks, clouds);

  const cam = SOL.cam;
  const labs = document.createElement('div'); labs.className = 'jrn-labs jrn-ui'; SOL.el.appendChild(labs);
  JRN.S = {
    scene, sun, amb, rim, plumeLight, earth, glow, moon, patch, stars, ghost, trail,
    craftApollo, craftOrion, capApollo, capOrion,
    craft: craftApollo, capOnly: capApollo,
    lmDesc: lmParts.desc, lmAsc: lmParts.asc, lmProps: lmParts.props,
    craftDot, lmDot, burn: lmBurn, reentryPlasma, chutes, ocean,
    smoke, steam, dust, vent, sparks, clouds, smokePts: [],
    labs, origin: new THREE.Vector3(),
    cam0: { fov: cam.fov, up: cam.up.clone() },
  };
  jrnEnsureEnv(scene);
}

/* ---------- 流程啟動 / 掛載火箭 / 清理 ---------- */
function jrnPlace(S, c, B) {
  const aS = B.thIns - 0.3, Sv = new THREE.Vector3(Math.cos(aS), Math.sin(aS), 0);
  const lat = c.pad[0] * Math.PI / 180, lon = c.pad[1] * Math.PI / 180;
  const loc = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
  const q1 = new THREE.Quaternion().setFromUnitVectors(loc, Sv);
  const n = new THREE.Vector3(0, 1, 0).applyQuaternion(q1); n.addScaledVector(Sv, -n.dot(Sv));
  const nt = new THREE.Vector3(0, 0, 1);
  const ang = Math.atan2(Sv.dot(new THREE.Vector3().crossVectors(n, nt)), n.dot(nt));
  const q2 = new THREE.Quaternion().setFromAxisAngle(Sv, ang);
  S.earthQ = q2.multiply(q1); S.earth.quaternion.copy(S.earthQ); S.glow.quaternion.copy(S.earthQ);
  S.aS = aS; S.site = Sv.clone().multiplyScalar(J_RE);
  S.up = Sv.clone(); S.east = new THREE.Vector3(-Math.sin(aS), Math.cos(aS), 0);
  // 右手座標系 det = +1: X=east, Y=up, Z=east × up
  S.padBasisQ = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(S.east, S.up, new THREE.Vector3().crossVectors(S.east, S.up).normalize())
  );
}
function jrnMountLaunchProps(S, c) {
  if (S.rocket) { S.scene.remove(S.rocket.g); jrnDisposeObj(S.rocket.g); S.rocket = null; }
  if (S.pad) { S.scene.remove(S.pad); jrnDisposeObj(S.pad); S.pad = null; }
  if (S.flame) { S.scene.remove(S.flame); jrnDisposeObj(S.flame); S.flame = null; }
  (S.srbFlames || []).forEach((f) => { S.scene.remove(f); jrnDisposeObj(f); }); S.srbFlames = [];
  (S.debris || []).forEach((d) => { S.scene.remove(d.m); jrnDisposeObj(d.m); }); S.debris = [];

  const R = jrnRocket(c.vehSpec || c.veh); S.rocket = R; S.scene.add(R.g);
  const pad = jrnPadComplex(c.vehSpec || c.veh, c.pad); S.pad = pad; S.scene.add(pad);

  const fl = jrnMachPlume(0xfff4d8, 0xff6b1a); S.scene.add(fl); S.flame = fl;
  const srbFl = [];
  if (c.veh === 'sls') {
    for (const sx of [-1, 1]) {
      const f = jrnMachPlume(0xffffea, 0xff9426); f.userData.off = new THREE.Vector3(sx * R.srbX * 0.001, 0, 0);
      S.scene.add(f); srbFl.push(f);
    }
  } else if (R.bPos && R.bPos.length) {
    for (const [bx, bz, br] of R.bPos) {
      const f = jrnMachPlume(0xffe8c4, 0xff7a22); f.userData.off = new THREE.Vector3(bx, 0, bz); f.userData.br = br;
      S.scene.add(f); srbFl.push(f);
    }
  }
  S.srbFlames = srbFl;
  S.stageFx = { sep1: false, sepT: false, sep2: false };
  S.sepShow = null;
}
/* ---------- 第 0 幕(優先):真實地球 CesiumJS 衛星影像 + 疊加 3D 多節火箭特寫與機身視角 ---------- */
function jrnCamBtnLabel(mode) {
  if (mode === 'onboard') return L('機身視角', 'Onboard');
  if (mode === 'chase') return L('近距跟拍', 'Chase');
  return L('導演自動', 'Auto');
}
function jrnSyncCamBtn(S) {
  const b = JRN.bar && JRN.bar.querySelector('#jrnCamBtn');
  if (!b) return;
  if (S && S.ce) { b.classList.remove('hidden'); b.textContent = jrnCamBtnLabel(S.ce.camMode); }
  else b.classList.add('hidden');
}
function jrnCesiumSunDir(time, eX, eY, eZ, Up) {
  try {
    if (C.Simon1994PlanetaryPositions && C.Transforms) {
      const sICRF = C.Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(time);
      const mtx = C.Transforms.computeIcrfToFixedMatrix(time) || C.Transforms.computeTemeToPseudoFixedMatrix(time);
      if (sICRF && mtx) {
        const sECEF = C.Matrix3.multiplyByVector(mtx, sICRF, new C.Cartesian3());
        C.Cartesian3.normalize(sECEF, sECEF);
        return new THREE.Vector3(C.Cartesian3.dot(sECEF, eX), C.Cartesian3.dot(sECEF, eY), C.Cartesian3.dot(sECEF, eZ)).normalize();
      }
    }
  } catch (_) {}
  const fb = new C.Cartesian3();
  C.Cartesian3.add(fb, C.Cartesian3.multiplyByScalar(Up, 0.55, new C.Cartesian3()), fb);
  C.Cartesian3.add(fb, C.Cartesian3.multiplyByScalar(eX, 0.65, new C.Cartesian3()), fb);
  C.Cartesian3.add(fb, C.Cartesian3.multiplyByScalar(eZ, 0.52, new C.Cartesian3()), fb);
  C.Cartesian3.normalize(fb, fb);
  return new THREE.Vector3(C.Cartesian3.dot(fb, eX), C.Cartesian3.dot(fb, eY), C.Cartesian3.dot(fb, eZ)).normalize();
}
function jrnEarthSetup(S, c) {
  if (typeof viewer === 'undefined' || !viewer || (viewer.isDestroyed && viewer.isDestroyed()) || typeof C === 'undefined' || typeof destPoint !== 'function' || !c.pad || c.pad[0] == null) return false;
  try {
    const lat = +c.pad[0], lon = +c.pad[1];
    const d2r = Math.PI / 180;
    const saved = {
      time: viewer.clock.currentTime.clone(),
      animate: viewer.clock.shouldAnimate,
      satShow: typeof satPoints !== 'undefined' && satPoints ? satPoints.show : true,
      lineShow: typeof lines !== 'undefined' && lines ? lines.show : true,
      selShow: typeof selLabel !== 'undefined' && selLabel ? selLabel.show : false,
      loop: viewer.useDefaultRenderLoop,
      fov: viewer.camera.frustum && viewer.camera.frustum.fov,
      enableInputs: viewer.scene.screenSpaceCameraController.enableInputs,
      camPos: viewer.camera.positionWC.clone(),
      camDir: viewer.camera.directionWC.clone(),
      camUp: viewer.camera.upWC.clone(),
    };
    if (typeof satPoints !== 'undefined' && satPoints) satPoints.show = false;
    if (typeof lines !== 'undefined' && lines) lines.show = false;
    if (typeof selLabel !== 'undefined' && selLabel) selLabel.show = false;
    const hiddenSites = [];
    if (typeof sites !== 'undefined' && Array.isArray(sites)) {
      for (const sd of sites) {
        if (!sd || !sd.entity || !sd.entity.show) continue;
        const dKm = typeof distKm === 'function' ? distKm(lat, lon, sd.lat, sd.lon) : (Math.hypot(lat - sd.lat, lon - sd.lon) * 111);
        if (dKm < 120) { sd.entity.show = false; hiddenSites.push(sd.entity); }
      }
    }
    if (typeof PC !== 'undefined' && PC && Array.isArray(PC.padEntities)) {
      for (const pe of PC.padEntities) {
        if (!pe || !pe.show) continue;
        pe.show = false; hiddenSites.push(pe);
      }
    }
    saved.hiddenSites = hiddenSites;
    const hiddenEls = [];
    for (const id of ['left', 'info', 'timebar', 'status', 'toSolar', 'uxTools', 'uxOpenLeft', 'uxTlToggle']) {
      const el = document.getElementById(id);
      if (el) { hiddenEls.push([el, el.style.visibility]); el.style.visibility = 'hidden'; }
    }
    saved.hiddenEls = hiddenEls;
    viewer.clock.shouldAnimate = false;

    const lStr = String(c.launch || '');
    let lDate;
    if (/T\d\d:\d\d/.test(lStr)) lDate = new Date(lStr);
    else {
      const baseMs = /^\d{4}-\d{2}-\d{2}/.test(lStr) ? Date.parse(lStr.slice(0, 10) + 'T00:00:00Z') : Date.now();
      // 午後黃金時段(約 16:30 地方太陽時),海岸線與金屬箭身細節皆最立體
      const utcH = (16.5 - lon / 15 + 48) % 24;
      lDate = new Date(baseMs + utcH * 3600e3);
    }
    if (isFinite(lDate.getTime())) viewer.clock.currentTime = C.JulianDate.fromDate(lDate);

    const az = lon < -115 ? 185 : (lat > 43 && lon > 50) ? 62 : (typeof launchBearing === 'function' ? launchBearing(lat, Math.max(Math.abs(lat) + 3, 28.5)) : 82);
    const N = 160, pts = [], sts = [];
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const h = 200 * Math.pow(u, 1.85) * (1.72 - 0.72 * u);
      const dr = 2100 * Math.pow(u, 3.4);
      const [la, lo] = destPoint(lat, lon, az, dr);
      pts.push(C.Cartesian3.fromDegrees(lo, la, h * 1000));
      const dtS = (S.tmeco || 560) / N;
      const v = prev ? Math.hypot(dr - prev.dr, h - prev.h) * 1000 / dtS : 0;
      sts.push({ h, v }); prev = { h, dr };
    }
    const mecoIdx = Math.round(0.30 * N), fairIdx = Math.round(0.60 * N);
    const ce = {
      saved, pts, sts, az, mecoIdx, fairIdx, cur: [pts[0], pts[1]], head: pts[0],
      ents: [], fx: {}, camMode: 'auto', hide3D: false,
      slowT: 0, burnCut: 0, ventT: 0, smokeLocal: [], camPose: null, lastShot: '',
      hdg0: (az - 30) * d2r,
    };
    const addE = (o) => { const e = viewer.entities.add(o); ce.ents.push(e); return e; };
    ce.dashEnt = addE({ show: false, polyline: { positions: pts, width: 2, material: new C.PolylineDashMaterialProperty({ color: C.Color.WHITE.withAlpha(0.42), dashLength: 16 }) } });
    ce.glowEnt = addE({ show: false, polyline: { positions: new C.CallbackProperty(() => ce.cur, false), width: 6, material: new C.PolylineGlowMaterialProperty({ glowPower: 0.28, color: C.Color.ORANGE }) } });
    ce.padEnt = addE({
      position: pts[0],
      point: { pixelSize: 12, color: C.Color.fromCssColorString('#ff9a2e'), outlineColor: C.Color.BLACK, outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY },
      label: { text: L(c.pad[2], c.pad[3]), font: '600 13px sans-serif', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, showBackground: true, backgroundColor: C.Color.fromCssColorString('rgba(11,18,34,0.88)'), backgroundPadding: new C.Cartesian2(6, 4), pixelOffset: new C.Cartesian2(-16, 24), horizontalOrigin: C.HorizontalOrigin.RIGHT, disableDepthTestDistance: Number.POSITIVE_INFINITY },
    });
    const mecoLabel = c.veh === 'saturn5' ? L('S-IC 一二級分離', 'S-IC separation') : L('一二級分離', 'Stage separation');
    ce.mecoEnt = addE({
      position: pts[mecoIdx],
      show: false,
      point: { pixelSize: 8, color: C.Color.YELLOW, outlineColor: C.Color.BLACK, outlineWidth: 2 },
      label: { text: mecoLabel, font: '600 12px sans-serif', fillColor: C.Color.YELLOW, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(12, -10), horizontalOrigin: C.HorizontalOrigin.LEFT, disableDepthTestDistance: Number.POSITIVE_INFINITY },
    });
    const fairText = (c.veh === 'saturn5' || c.veh === 'sls') ? L('逃生塔拋棄', 'LES jettison') : L('整流罩拋棄', 'Fairing jettison');
    ce.fairEnt = addE({
      position: pts[fairIdx],
      show: false,
      point: { pixelSize: 7, color: C.Color.fromCssColorString('#93c5fd'), outlineColor: C.Color.BLACK, outlineWidth: 2 },
      label: { text: fairText, font: '12px sans-serif', fillColor: C.Color.fromCssColorString('#bfdbfe'), outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(12, 12), horizontalOrigin: C.HorizontalOrigin.LEFT, disableDepthTestDistance: Number.POSITIVE_INFINITY },
    });
    ce.headEnt = addE({
      show: false,
      position: new C.CallbackProperty(() => ce.head, false),
      point: { pixelSize: 12, color: C.Color.WHITE, outlineColor: C.Color.ORANGE, outlineWidth: 3, disableDepthTestDistance: Number.POSITIVE_INFINITY },
    });
    S.ce = ce;
    S.dur = 16.0;
    document.body.classList.add('jrn-earth-on');
    SOL.el.classList.add('jrn-earth');
    const cc = document.getElementById('cesiumContainer');
    if (cc) cc.style.visibility = '';
    viewer.scene.screenSpaceCameraController.enableInputs = false;
    viewer.useDefaultRenderLoop = false;
    viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);
    viewer.resize();
    return true;
  } catch (e) {
    console.warn('jrnEarthSetup fallback to 3D launch', e);
    jrnEarthCleanup(S);
    return false;
  }
}
function jrnEarthCleanup(S) {
  const ce = S && S.ce; if (!ce) return;
  S.ce = null;
  try {
    if (typeof viewer !== 'undefined' && viewer && !(viewer.isDestroyed && viewer.isDestroyed())) {
      viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);
      ce.ents.forEach((e) => viewer.entities.remove(e));
      if (typeof satPoints !== 'undefined' && satPoints) satPoints.show = ce.saved.satShow;
      if (typeof lines !== 'undefined' && lines) lines.show = ce.saved.lineShow;
      if (typeof selLabel !== 'undefined' && selLabel) selLabel.show = ce.saved.selShow;
      if (ce.saved.hiddenSites) ce.saved.hiddenSites.forEach((en) => { try { en.show = true; } catch (_) {} });
      if (ce.saved.hiddenEls) ce.saved.hiddenEls.forEach(([el, vis]) => { try { el.style.visibility = vis; } catch (_) {} });
      if (ce.saved.fov && viewer.camera.frustum) viewer.camera.frustum.fov = ce.saved.fov;
      if (ce.saved.enableInputs !== undefined) viewer.scene.screenSpaceCameraController.enableInputs = ce.saved.enableInputs;
      viewer.clock.currentTime = ce.saved.time;
      viewer.clock.shouldAnimate = ce.saved.animate;
      viewer.camera.setView({ destination: ce.saved.camPos, orientation: { direction: ce.saved.camDir, up: ce.saved.camUp } });
      viewer.useDefaultRenderLoop = ce.saved.loop;
    }
  } catch (e) { console.warn('jrnEarthCleanup', e); }
  if (SOL && SOL.r) SOL.r.setClearColor(0x000000, 1);
  if (S) {
    if (S.plumeLight) S.plumeLight.intensity = 0;
    if (S.sun) S.sun.intensity = 3.2;
    if (S.amb) S.amb.intensity = 0.42;
    if (S.rim) S.rim.position.set(-0.6, 0.5, -0.6).multiplyScalar(1e7);
    if (S.rocket && S.rocket.g) S.rocket.g.visible = false;
    if (S.flame) S.flame.visible = false;
    (S.srbFlames || []).forEach((f) => { f.visible = false; });
    if (S.smoke) S.smoke.visible = false;
    if (S.vent) S.vent.visible = false;
    (S.debris || []).forEach((d) => { S.scene.remove(d.m); jrnDisposeObj(d.m); });
    S.debris = [];
  }
  jrnSyncCamBtn(S);
  document.body.classList.remove('jrn-earth-on');
  if (SOL.el) SOL.el.classList.remove('jrn-earth');
  const cc = document.getElementById('cesiumContainer');
  if (cc && SOL.open) cc.style.visibility = 'hidden';
}
function jrnEarthCamPose(S, ce, u, R, shot, isFiring) {
  const Lm = R.len, rC = R.coreR || 2.0, s2 = R.s2Base || Lm * 0.58;
  const aspect = Math.max(0.35, SOL.cam.aspect || (innerWidth / Math.max(1, innerHeight)));
  const portMul = aspect < 0.7 ? 1.42 : 1.0;
  const vib = (isFiring && shot === 'onboard') ? Math.sin(S.tSec * 67) * 0.055 : 0;
  const vib2 = (isFiring && shot === 'onboard') ? Math.cos(S.tSec * 53) * 0.045 : 0;
  if (shot === 'onboard') {
    const radOff = Math.max(rC * 2.45, 4.4) * portMul;
    const yCam = s2 + Lm * (u < 0.44 ? 0.14 : 0.18);
    const yTgt = u < 0.44 ? Lm * 0.04 : Math.max(0, s2 - Lm * 0.34);
    return {
      cam: new THREE.Vector3(-radOff * 0.95 + vib, yCam + vib2, -radOff * 0.15),
      tgt: new THREE.Vector3(-radOff * 0.18, yTgt, -radOff * 0.65),
      up: new THREE.Vector3(-0.45, 0.08, 0.89).normalize(),
      fov: 64,
      cut: true,
    };
  }
  if (shot === 'chase2') {
    const yFocus = s2 + Lm * 0.24;
    return {
      cam: new THREE.Vector3(Lm * 0.82 * portMul, yFocus + Lm * 0.12, Lm * 0.60 * portMul),
      tgt: new THREE.Vector3(0, yFocus, 0),
      up: new THREE.Vector3(0, 0.35, 0.94).normalize(),
      fov: 48,
      cut: false,
    };
  }
  // Beat 1 close-up 3/4 tracking shot (keeps full rocket + exhaust plume clear above #jrnBar)
  const u1 = Math.min(1, u / 0.22);
  return {
    cam: new THREE.Vector3(Lm * (1.42 + 0.20 * u1) * portMul, Lm * (0.28 + 0.14 * u1), Lm * (0.82 - 0.10 * u1) * portMul),
    tgt: new THREE.Vector3(0, Lm * 0.28, 0),
    up: new THREE.Vector3(0, 0.86, 0.50).normalize(),
    fov: 48,
    cut: false,
  };
}
function jrnEarthFrame(S, dt) {
  const ce = S.ce; if (!ce) return;
  const R = S.rocket, c = S.c;
  const sat = c.veh === 'saturn5', sls = c.veh === 'sls', shu = !!(c.vehSpec && c.vehSpec.shuttle), gen = c.veh === 'generic' && !shu;
  S.tSec += dt;

  let dtAdv = dt;
  if (ce.slowT > 0) { ce.slowT = Math.max(0, ce.slowT - dt); dtAdv = dt * 0.45; }
  if (ce.burnCut > 0) ce.burnCut = Math.max(0, ce.burnCut - dt);
  if (ce.ventT > 0) ce.ventT = Math.max(0, ce.ventT - dt);
  if (!S.paused) S.u = Math.min(1.0001, S.u + dtAdv / S.dur);

  const u = Math.min(1, S.u), N = ce.pts.length - 1, f = u * N, i = Math.min(N - 1, Math.floor(f));
  const P = C.Cartesian3.lerp(ce.pts[i], ce.pts[i + 1], f - i, new C.Cartesian3());
  ce.head = P;
  ce.cur = ce.pts.slice(0, i + 1).concat([P]);
  const st = ce.sts[Math.min(N, Math.round(f))];
  const h = st.h;
  const vLbl = c.vehName ? L(c.vehName[0], c.vehName[1]) + ' · ' : '';

  // 精確 6-DOF 火箭局部右手正交座標系 (eX=右, eY=箭頭朝前, eZ=背向地球/朝天)
  const Up = viewer.scene.globe.ellipsoid.geodeticSurfaceNormal(P, new C.Cartesian3());
  const pPrev = ce.pts[Math.max(0, i - 1)], pNext = ce.pts[Math.min(N, i + 2)];
  const Tang = C.Cartesian3.normalize(C.Cartesian3.subtract(pNext, pPrev, new C.Cartesian3()), new C.Cartesian3());
  const pitchK = J_sm(u / 0.06);
  const eY = C.Cartesian3.normalize(C.Cartesian3.lerp(Up, Tang, pitchK, new C.Cartesian3()), new C.Cartesian3());
  const dDot = C.Cartesian3.dot(Tang, Up);
  let horiz = C.Cartesian3.subtract(Tang, C.Cartesian3.multiplyByScalar(Up, dDot, new C.Cartesian3()), new C.Cartesian3());
  if (C.Cartesian3.magnitude(horiz) < 1e-4) {
    const enu = C.Transforms.eastNorthUpToFixedFrame(P);
    const east = C.Matrix4.getColumn(enu, 0, new C.Cartesian3());
    const north = C.Matrix4.getColumn(enu, 1, new C.Cartesian3());
    const ar = ce.az * Math.PI / 180;
    horiz = C.Cartesian3.add(C.Cartesian3.multiplyByScalar(east, Math.sin(ar), new C.Cartesian3()), C.Cartesian3.multiplyByScalar(north, Math.cos(ar), new C.Cartesian3()), new C.Cartesian3());
  }
  C.Cartesian3.normalize(horiz, horiz);
  const eX = C.Cartesian3.normalize(C.Cartesian3.cross(horiz, Up, new C.Cartesian3()), new C.Cartesian3());
  const eZ = C.Cartesian3.normalize(C.Cartesian3.cross(eX, eY, new C.Cartesian3()), new C.Cartesian3());
  const toECEF = (v) => {
    const out = new C.Cartesian3();
    C.Cartesian3.add(out, C.Cartesian3.multiplyByScalar(eX, v.x, new C.Cartesian3()), out);
    C.Cartesian3.add(out, C.Cartesian3.multiplyByScalar(eY, v.y, new C.Cartesian3()), out);
    C.Cartesian3.add(out, C.Cartesian3.multiplyByScalar(eZ, v.z, new C.Cartesian3()), out);
    return out;
  };

  // 太陽方向與機身照明(真實太陽方向 + 柔和側面補光,避免白色箭身過曝)
  if (S.sun) {
    const sd = jrnCesiumSunDir(viewer.clock.currentTime, eX, eY, eZ, Up);
    S.sun.position.copy(sd).multiplyScalar(100);
    S.sun.intensity = 2.1;
  }
  if (S.amb) S.amb.intensity = 0.50;
  if (S.rim) S.rim.position.set(-0.7, 0.35, -0.5).multiplyScalar(100);

  // 火箭置於原點、單位四元數(完全以局部公里座標運算,零浮點抖動)
  const sepLocal = (partKey, vx, vy, vz, spinX, spinZ) => {
    const m = R && R.parts && R.parts[partKey]; if (!m || !m.parent) return null;
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
    m.getWorldPosition(wp); m.getWorldQuaternion(wq);
    R.g.remove(m); m.position.copy(wp); m.quaternion.copy(wq);
    S.scene.add(m);
    const entry = { m, relPos: wp.clone(), relV: new THREE.Vector3(vx, vy, vz), spinX: spinX || 0.35, spinZ: spinZ || 0.08, t: 0 };
    S.debris.push(entry);
    return entry;
  };

  if (u >= 0.30 && !ce.fx.sep1) {
    ce.fx.sep1 = true;
    if (sat) {
      if (sepLocal('s1', 0, -0.014, -0.004, 0.25, 0.06)) { ce.slowT = 2.0; ce.burnCut = 0.35; ce.ventT = 1.6; }
      jrnShow({ t: 'T+' + jrnT(S), zh: '第一節 S-IC 分離：五具 F-1 引擎熄火脫離，機身視角見證第二節點火', en: 'S-IC separation: five F-1 engines cut off — onboard view of stage drop and ignition' }, false);
    } else if (sls || shu || (R.bPos && R.bPos.length > 0)) {
      const eL = sepLocal('srbL', -0.011, -0.013, -0.003, 0.35, 0.38);
      const eR = sepLocal('srbR', 0.011, -0.013, -0.003, 0.35, -0.38);
      if (eL || eR) { ce.slowT = 2.0; ce.ventT = 1.6; }
      jrnShow({ t: 'T+' + jrnT(S), zh: '助推器分離：兩側助推器燃盡向外脫離，核心級持續加速升空', en: 'Booster separation: spent boosters peel away as core stage keeps climbing' }, false);
    }
  }
  if (u >= 0.48 && !ce.fx.sep2) {
    ce.fx.sep2 = true;
    if (sat || sls) {
      sepLocal('tower', 0.012, 0.022, 0.006, 0.55, 0.25);
      ce.ventT = 1.4;
      jrnShow({ t: 'T+' + jrnT(S), zh: '逃生塔(LES)拋棄：已飛出濃密大氣層，準備進入軌道', en: 'Launch-escape tower jettisoned above the dense atmosphere' }, false);
    } else if (gen) {
      if (sepLocal('core', 0, -0.016, -0.005, 0.28, 0.08)) { ce.slowT = 2.2; ce.burnCut = 0.45; ce.ventT = 1.6; }
      jrnShow({ t: 'T+' + jrnT(S), zh: '一二級分離(MECO)：第一節主引擎熄火脫離，上節真空引擎接續點火', en: 'Stage 1 MECO & separation: booster drops away, upper-stage vacuum engine ignites' }, false);
    }
  }
  if (u >= 0.60 && !ce.fx.sep3) {
    ce.fx.sep3 = true;
    if (sat) {
      sepLocal('s2', 0, -0.015, -0.004, 0.22, 0.06); ce.burnCut = 0.40; ce.ventT = 1.6;
      jrnShow({ t: 'T+' + jrnT(S), zh: '第二節 S-II 分離，第三節 S-IVB 點火加速入軌', en: 'S-II separates; S-IVB ignites for orbital insertion' }, false);
    } else if (sls) {
      sepLocal('core', 0, -0.015, -0.004, 0.22, 0.06); ce.burnCut = 0.40; ce.ventT = 1.6;
      jrnShow({ t: 'T+' + jrnT(S), zh: '核心級熄火分離，上節 ICPS 點火推進入軌', en: 'Core stage separates; ICPS ignites toward orbit' }, false);
    } else if (shu) {
      sepLocal('core', 0, -0.012, -0.008, 0.18, 0.04); ce.ventT = 1.4;
      jrnShow({ t: 'T+' + jrnT(S), zh: '橘色外掛燃料箱(ET)分離，太空梭進入軌道', en: 'External Tank separates as Space Shuttle reaches orbit' }, false);
    } else {
      sepLocal('fairL', -0.012, -0.008, 0.004, 0.42, 0.35);
      sepLocal('fairR', 0.012, -0.008, 0.004, 0.42, -0.35);
      ce.ventT = 1.2;
      jrnShow({ t: 'T+' + jrnT(S), zh: '雙瓣整流罩分離：飛出大氣層，金色酬載探測器顯露出來', en: 'Clamshell fairing separates: payload spacecraft revealed in space' }, false);
    }
  }
  if (u >= 0.84 && !ce.fx.ins) {
    ce.fx.ins = true;
    jrnShow({ t: 'T+' + jrnT(S), zh: c.after ? '即將入軌：切換至太陽系視角，回望地球出發…' : '即將進入近地軌道：切換至地月軌道視角…', en: c.after ? 'Approaching orbit — switching to Solar System departure view…' : 'Approaching LEO — switching to Earth-Moon view…' }, false);
  }

  // 判定目前鏡頭與 3D/2D 切換(Beat 4 拉遠至全景弧線)
  let shot = 'chase1';
  if (ce.camMode === 'onboard') shot = 'onboard';
  else if (ce.camMode === 'chase') shot = u >= 0.56 ? 'chase2' : 'chase1';
  else {
    if (u < 0.20) shot = 'chase1';
    else if (u < 0.56) shot = 'onboard';
    else if (u < 0.68) shot = 'chase2';
    else shot = 'arc';
  }
  const inArc = shot === 'arc';
  const show3D = !inArc || u < 0.78;
  ce.hide3D = !show3D;

  // Cesium 2D 弧線與標記僅在起飛初期或 Beat 4 全景拉遠顯示
  if (ce.dashEnt) ce.dashEnt.show = inArc;
  if (ce.glowEnt) ce.glowEnt.show = inArc;
  if (ce.headEnt) ce.headEnt.show = inArc && u >= 0.76;
  if (ce.mecoEnt) ce.mecoEnt.show = inArc;
  if (ce.fairEnt) ce.fairEnt.show = inArc && u >= 0.62;
  if (ce.padEnt) ce.padEnt.show = u < 0.14 || inArc;

  // 3D 火箭、噴焰、反光燈、起飛煙霧與級間分離氣霧
  const isFiring = show3D && ce.burnCut <= 0 && u < 0.96;
  R.g.visible = show3D;
  R.g.position.set(0, 0, 0); R.g.quaternion.identity();
  const baseOff = ((sat && ce.fx.sep3) ? (R.s3Base || 0) : ((sat && ce.fx.sep1) || (!sat && !shu && ce.fx.sep2) || (sls && ce.fx.sep3)) ? (R.s2Base || 0) : 0) * 0.001;
  const thr = isFiring ? (u < 0.03 ? 0.55 + (u / 0.03) * 0.45 : 1) * (inArc ? Math.max(0, 1 - (u - 0.68) / 0.10) : 1) : 0;
  if (S.flame) {
    S.flame.visible = isFiring && thr > 0.02;
    if (S.flame.visible) {
      const fk = (R.flame[0] * 0.001) * (sat && ce.fx.sep3 ? 0.52 : (sat && ce.fx.sep1) || (gen && ce.fx.sep2) ? 0.72 : 1);
      const fh = (R.flame[1] * 0.001) * (0.90 + 0.10 * Math.sin(S.tSec * 28)) * (1 + Math.min(0.65, h / 85));
      S.flame.position.set(0, baseOff, 0);
      S.flame.quaternion.identity();
      S.flame.scale.set(fk, fh, fk);
      S.flame.material.uniforms.uTime.value = S.tSec;
      S.flame.material.uniforms.uPower.value = thr;
      S.flame.material.uniforms.uExpand.value = 1 + Math.min(2.4, h / 35);
    }
  }
  for (const sf of (S.srbFlames || [])) {
    sf.visible = show3D && !ce.fx.sep1 && thr > 0.02;
    if (sf.visible) {
      const off = sf.userData.off || new THREE.Vector3();
      sf.position.copy(off); sf.quaternion.identity();
      const rB = sf.userData.br ? sf.userData.br * 0.001 : 0.0018;
      sf.scale.set(rB, (R.flame[1] * 0.00072) * (0.9 + 0.1 * Math.sin(S.tSec * 31)), rB);
      sf.material.uniforms.uTime.value = S.tSec + 1.3;
      sf.material.uniforms.uPower.value = thr;
      sf.material.uniforms.uExpand.value = 1 + Math.min(1.8, h / 45);
    }
  }
  if (S.plumeLight) {
    S.plumeLight.position.set(0, baseOff - 0.008, -0.004);
    S.plumeLight.intensity = show3D ? (isFiring ? thr * 1.15 : 0.12) : 0;
  }
  // 脫落級段局部運動
  for (const dd of S.debris) {
    dd.t += dtAdv;
    dd.m.visible = show3D;
    dd.relPos.addScaledVector(dd.relV, dtAdv);
    dd.m.position.copy(dd.relPos);
    dd.m.rotation.x += dtAdv * dd.spinX;
    dd.m.rotation.z += dtAdv * dd.spinZ;
  }
  // 起飛濃煙(h < 10 km)
  if (S.smoke) {
    const showSmk = show3D && h < 10;
    S.smoke.visible = showSmk;
    if (showSmk) {
      const arr = S.smoke.geometry.attributes.position.array, sd = S.smoke.userData.seeds;
      for (let j = 0; j < sd.length; j++) {
        const [a0, p0, spd, sw] = sd[j], life = (p0 + S.tSec * spd * 0.8) % 1;
        const spread = (R.coreR || 2) * 0.0022 * (1 + life * 4.5);
        arr[j * 3] = Math.cos(a0 + sw) * spread;
        arr[j * 3 + 1] = -life * 0.095 - 0.006;
        arr[j * 3 + 2] = Math.sin(a0 + sw) * spread;
      }
      S.smoke.geometry.attributes.position.needsUpdate = true;
      S.smoke.material.size = 0.022;
      S.smoke.material.opacity = 0.36 * (1 - J_sm(h / 10));
    }
  }
  // 級間分離冷氣白霧
  if (S.vent) {
    const showV = show3D && ce.ventT > 0;
    S.vent.visible = showV;
    if (showV) {
      const yV = (R.s2Base || R.len * 0.55) * 0.001, kV = ce.ventT / 1.6;
      const arr = S.vent.geometry.attributes.position.array, sd = S.vent.userData.seeds;
      for (let j = 0; j < sd.length; j++) {
        const [a0, p0, spd] = sd[j], life = (p0 + (1 - kV) * spd * 1.4) % 1;
        const rad = (R.coreR || 2) * 0.001 * (1.0 + life * 3.8);
        arr[j * 3] = Math.cos(a0) * rad;
        arr[j * 3 + 1] = yV + (life - 0.35) * 0.016;
        arr[j * 3 + 2] = Math.sin(a0) * rad;
      }
      S.vent.geometry.attributes.position.needsUpdate = true;
      S.vent.material.size = 0.0035;
      S.vent.material.opacity = 0.38 * kV;
    }
  }

  // 同步更新 CesiumJS 背景相機與 Three.js 前景相機
  const aspect = Math.max(0.35, SOL.cam.aspect || (innerWidth / Math.max(1, innerHeight)));
  if (inArc) {
    const u4 = J_ez(Math.min(1, (u - 0.68) / 0.32));
    const range = Math.exp(Math.log(140) + (Math.log(1800e3) - Math.log(140)) * Math.pow(u4, 0.92));
    const midPt = ce.pts[Math.round(N * 0.50)];
    const tgtECEF = C.Cartesian3.lerp(P, midPt, J_ez(Math.max(0, (u4 - 0.25) / 0.75)), new C.Cartesian3());
    const offLocal = new THREE.Vector3(range * 0.65, -range * 0.28, range * 0.72);
    const camPosECEF = C.Cartesian3.add(tgtECEF, toECEF(offLocal), new C.Cartesian3());
    const dirECEF = C.Cartesian3.normalize(C.Cartesian3.subtract(tgtECEF, camPosECEF, new C.Cartesian3()), new C.Cartesian3());
    const upECEF = Up;
    const vFov = 48 * Math.PI / 180;
    if (viewer.camera.frustum) viewer.camera.frustum.fov = aspect >= 1 ? 2 * Math.atan(Math.tan(vFov / 2) * aspect) : vFov;
    try { viewer.camera.setView({ destination: camPosECEF, orientation: { direction: dirECEF, up: upECEF } }); } catch (_) {}
    if (show3D) {
      const pRel = C.Cartesian3.subtract(camPosECEF, P, new C.Cartesian3());
      const tRel = C.Cartesian3.subtract(tgtECEF, P, new C.Cartesian3());
      S.camPos = new THREE.Vector3(C.Cartesian3.dot(pRel, eX), C.Cartesian3.dot(pRel, eY), C.Cartesian3.dot(pRel, eZ)).multiplyScalar(0.001);
      const tKm = new THREE.Vector3(C.Cartesian3.dot(tRel, eX), C.Cartesian3.dot(tRel, eY), C.Cartesian3.dot(tRel, eZ)).multiplyScalar(0.001);
      S.cam.tx = tKm.x; S.cam.ty = tKm.y; S.cam.tz = tKm.z; S.cam.dist = S.camPos.distanceTo(tKm);
      S.camUp = new THREE.Vector3(C.Cartesian3.dot(upECEF, eX), C.Cartesian3.dot(upECEF, eY), C.Cartesian3.dot(upECEF, eZ)).normalize();
      S.fov = 48;
    }
  } else {
    const goal = jrnEarthCamPose(S, ce, u, R, shot, isFiring);
    const shotChanged = ce.lastShot !== shot;
    if (!ce.camPose || (shotChanged && goal.cut) || (shotChanged && ce.lastShot === 'onboard')) {
      ce.camPose = { cam: goal.cam.clone(), tgt: goal.tgt.clone(), up: goal.up.clone(), fov: goal.fov };
    } else {
      const kl = 1 - Math.exp(-dt * 5.0);
      ce.camPose.cam.lerp(goal.cam, kl);
      ce.camPose.tgt.lerp(goal.tgt, kl);
      ce.camPose.up.lerp(goal.up, kl).normalize();
      ce.camPose.fov += (goal.fov - ce.camPose.fov) * kl;
    }
    ce.lastShot = shot;
    const camPosECEF = C.Cartesian3.add(P, toECEF(ce.camPose.cam), new C.Cartesian3());
    // 確保起飛時攝影機絕不低於地表
    const carto = C.Cartographic.fromCartesian(camPosECEF);
    if (carto && carto.height < 22) {
      carto.height = 22;
      C.Cartesian3.fromRadians(carto.longitude, carto.latitude, carto.height, viewer.scene.globe.ellipsoid, camPosECEF);
    }
    const tgtECEF = C.Cartesian3.add(P, toECEF(ce.camPose.tgt), new C.Cartesian3());
    const dirECEF = C.Cartesian3.normalize(C.Cartesian3.subtract(tgtECEF, camPosECEF, new C.Cartesian3()), new C.Cartesian3());
    const upECEF = C.Cartesian3.normalize(toECEF(ce.camPose.up), new C.Cartesian3());
    const vFov = ce.camPose.fov * Math.PI / 180;
    if (viewer.camera.frustum) viewer.camera.frustum.fov = aspect >= 1 ? 2 * Math.atan(Math.tan(vFov / 2) * aspect) : vFov;
    try { viewer.camera.setView({ destination: camPosECEF, orientation: { direction: dirECEF, up: upECEF } }); } catch (_) {}
    // 回填精確的三度空間火箭局部座標(km)供 jrnRender() 疊加
    const pRel = C.Cartesian3.subtract(camPosECEF, P, new C.Cartesian3());
    S.camPos = new THREE.Vector3(C.Cartesian3.dot(pRel, eX), C.Cartesian3.dot(pRel, eY), C.Cartesian3.dot(pRel, eZ)).multiplyScalar(0.001);
    const tKm = ce.camPose.tgt.clone().multiplyScalar(0.001);
    S.cam.tx = tKm.x; S.cam.ty = tKm.y; S.cam.tz = tKm.z; S.cam.dist = S.camPos.distanceTo(tKm);
    S.camUp = ce.camPose.up.clone();
    S.fov = ce.camPose.fov;
  }

  // 同步渲染 Cesium 地球底圖(0 影格延遲鎖定)
  try { viewer.render(); } catch (_) {}

  const shotLbl = shot === 'onboard' ? L('機身視角', 'Onboard cam') : inArc ? L('入軌全景', 'Orbital arc') : L('近距跟拍', 'Close-up');
  const slowTag = ce.slowT > 0 ? L(' · 0.45× 慢動作分離', ' · 0.45× slow-mo sep') : '';
  const hud = JRN.bar.querySelector('#jrnHud');
  hud.textContent = shotLbl + slowTag + ' · ' + vLbl + 'T+' + jrnT(S) + ' · ' + L('高度 ', 'alt ') + (h < 10 ? h.toFixed(1) : Math.round(h)) + ' km · ' + L('速度(示意) ', 'speed (est.) ') + Math.round(st.v) + ' m/s';
  JRN.bar.querySelector('#jrnFill').style.width = (u * 100) + '%';

  if (S.u >= 1.0 && !S.paused) {
    const after = S.c.after;
    if (typeof modeFade === 'function') modeFade();
    jrnEarthCleanup(S);
    if (after) { jrnStop(true); after(); return; }
    S.stage = 'flight'; S.met = S.B.tIns; S.sepShow = null; S.launchCam = null; S.justLeftClose = false;
    S.origin.set(0, 0, 0);
    jrnSyncWorld(S, S.origin);
    S.cam.tx = 0; S.cam.ty = 0; S.cam.tz = 0; S.cam.dist = 24000; S.dirV = null; S.trans = null; S.lastViewKey = 'earth';
    if (S.flame) S.flame.visible = false; (S.srbFlames || []).forEach((fl) => { fl.visible = false; }); if (S.smoke) S.smoke.visible = false; if (S.steam) S.steam.visible = false; if (S.clouds) S.clouds.visible = false;
    (S.debris || []).forEach((x) => { S.scene.remove(x.m); jrnDisposeObj(x.m); }); S.debris = [];
    if (S.rocket && S.rocket.g) S.rocket.g.visible = false; if (S.pad) S.pad.visible = false;
    JRN.bar.querySelector('#jrnNow').innerHTML = `<b>${esc(jrnMetStr(S.B.tIns))}</b> ${esc(L('入軌(約 185 公里圓軌道):環繞地球檢查系統,再點火奔月', 'In orbit (~185 km circular): checkout orbit before the lunar-transfer burn'))}`;
  }
}

function jrnStart(tag) {
  const c = JRN_CFG[tag]; if (!c || typeof THREE === 'undefined' || !SOL.ready) return;
  jrnLoad().then(() => {
    if (!JRN.data) { setStatus(L('旅程資料載入失敗', 'Failed to load journey data'), 5000); return; }
    if (typeof evStop === 'function') evStop(false);
    if (typeof S5 !== 'undefined' && S5.hist) solHistStop(false);
    if (typeof FREE !== 'undefined' && FREE.on && typeof solFreeToggle === 'function') solFreeToggle(false);
    jrnInit();
    const S = JRN.S, B = jrnBuild(c.base || tag);
    S.tag = tag; S.B = B; S.c = c; jrnPlace(S, c, B);
    const NPT = 1400, arr = new Float32Array(NPT * 3), t0 = B.tIns, t1 = c.splash;
    S.fullWorld = arr; S.NPT = NPT; S.tt = new Float32Array(NPT);
    for (let i = 0; i < NPT; i++) {
      const t = t0 + (t1 - t0) * (i / (NPT - 1)), p = jrnPos(B, t);
      arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = 0; S.tt[i] = t;
    }
    S.trailArr = new Float32Array(NPT * 3);
    S.ghost.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3));
    S.ghost.geometry.setDrawRange(0, NPT); S.ghost.geometry.computeBoundingSphere();
    S.trail.geometry.setAttribute('position', new THREE.BufferAttribute(S.trailArr, 3));
    S.trail.geometry.setDrawRange(0, 0);

    S.craftApollo.visible = S.craftOrion.visible = S.capApollo.visible = S.capOrion.visible = false;
    S.craft = c.veh === 'sls' ? S.craftOrion : S.craftApollo;
    S.capOnly = c.veh === 'sls' ? S.capOrion : S.capApollo;

    S.stage = 'launch'; S.u = 0; S.met = 0; S.hold = 0; S.holdDur = 5.5; S.holdEv = null;
    S.i = 0; S.paused = false; S.done = false; S.tSec = 0; S.az = -0.82; S.el = 0.24;
    S.user = { az: 0, el: 0, zoom: 1, until: 0 };
    S.smokePts = []; S.origin.set(0, 0, 0); S.trans = null; S.lastViewKey = '';
    S.launchCam = null; S.closeCam = null; S.craftQ = null; S.justLeftClose = false; S.splashBeat2 = false;
    S.cam = { tx: S.site.x, ty: S.site.y, tz: S.site.z, dist: 0.22 };
    S.dur = c.dur || (c.veh === 'sls' ? 16 : 18); S.tmeco = c.tmeco || (c.veh === 'sls' ? 498 : 700);
    if (S.ce) jrnEarthCleanup(S); S.ce = null;
    jrnMountLaunchProps(S, c);
    const useEarth = jrnEarthSetup(S, c);
    if (useEarth) {
      [S.pad, S.earth, S.glow, S.moon, S.stars, S.ghost, S.trail, S.clouds,
        S.craftApollo, S.craftOrion, S.capApollo, S.capOrion,
        S.lmDesc, S.lmAsc, S.lmProps, S.patch, S.burn, S.reentryPlasma,
        S.chutes, S.ocean, S.dust, S.sparks, S.steam, S.craftDot, S.lmDot].forEach((o) => { if (o) o.visible = false; });
      S.scene.background = null;
    }
    JRN.on = true; SOL.el.classList.add('jrn-on'); SOL.scene.visible = false;
    if (typeof solTheatreSync === 'function') solTheatreSync();
    SOL.cam.up.set(0, 0, 1); SOL.cam.fov = 50; SOL.cam.updateProjectionMatrix();
    jrnBar(); jrnBarUpdate(true); jrnSyncCamBtn(S); jrnHooks(true);
    const vLbl = c.vehName ? L(c.vehName[0], c.vehName[1]) + ' · ' : '';
    jrnShow({ t: 'T+0:00', zh: useEarth ? ('點火升空:' + vLbl + c.pad[2] + (c.padCoords ? ' (' + c.padCoords + ')' : '') + '。真實地球衛星影像疊加 3D 多節火箭，升空途中自動切換機身視角。') : ('點火升空:' + vLbl + c.pad[2] + (c.padCoords ? ' (' + c.padCoords + ')' : '') + '。水冷抑噪系統噴出濃密白霧、塔架擺臂退開。'), en: useEarth ? ('Liftoff: ' + vLbl + c.pad[3] + (c.padCoords ? ' (' + c.padCoords + ')' : '') + ' — 3D rocket composited over real Earth with onboard cam cuts.') : ('Liftoff: ' + vLbl + c.pad[3] + (c.padCoords ? ' (' + c.padCoords + ')' : '') + '. Deluge steam billows and umbilical arms swing clear.') }, false);
    setStatus(L('旅程劇場:鏡頭會自動移動,可以跳到下一階段或隨時離開', 'Journey theatre: the camera is automatic. Skip ahead or leave any time'), 7000);
  });
}
function jrnStop(silent) {
  if (!JRN.on) return; JRN.on = false; const S = JRN.S;
  if (S && S.ce) jrnEarthCleanup(S);
  SOL.el.classList.remove('jrn-on'); SOL.scene.visible = true;
  if (S) {
    S.scene.background = null;
    [S.pad, S.rocket && S.rocket.g, S.flame, S.craftApollo, S.craftOrion, S.capApollo, S.capOrion,
      S.lmDesc, S.lmAsc, S.lmProps, S.patch, S.burn, S.reentryPlasma, S.chutes, S.ocean,
      S.smoke, S.steam, S.dust, S.vent, S.sparks, S.clouds].forEach((o) => { if (o) o.visible = false; });
    (S.srbFlames || []).forEach((f) => { f.visible = false; });
    (S.debris || []).forEach((d) => { S.scene.remove(d.m); jrnDisposeObj(d.m); }); S.debris = [];
    S.labs.innerHTML = ''; S.labs.dataset.k = '';
    SOL.cam.up.copy(S.cam0.up); SOL.cam.fov = S.cam0.fov;
  }
  SOL.cam.near = 1e-9; SOL.cam.far = 1e5; SOL.cam.updateProjectionMatrix();
  if (JRN.bar) JRN.bar.classList.add('hidden'); jrnSyncCamBtn(null); jrnHooks(false); SOL.view.snap = true;
  if (SOL && SOL.r) SOL.r.setClearColor(0x000000, 1);
  if (!silent) { if (typeof solTheatreSync === 'function') solTheatreSync(); if (SOL.sel) solInfoRender(); }
}
function jrnHooks(on) {
  if (on && !JRN.hk) {
    JRN.hk = (e) => { if (!JRN.on || e.target !== SOL.r.domElement) return; e.stopImmediatePropagation(); jrnInput(e); };
    for (const k of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) SOL.el.addEventListener(k, JRN.hk, { capture: true, passive: false });
    document.addEventListener('keydown', (e) => { if (JRN.on && e.key === 'Escape') { e.stopImmediatePropagation(); if (typeof solTheatreCancel === 'function') solTheatreCancel(); jrnStop(false); } }, true);
  }
}
let _jdrag = null;
function jrnInput(e) {
  const U = JRN.S.user;
  if (e.type === 'wheel') { e.preventDefault(); U.zoom = Math.min(30, Math.max(0.08, U.zoom * Math.exp(e.deltaY * 0.0012))); U.until = performance.now() + 5000; return; }
  if (e.type === 'pointerdown') { _jdrag = { x: e.clientX, y: e.clientY }; try { e.target.setPointerCapture(e.pointerId); } catch (_) {} }
  else if (e.type === 'pointerup') _jdrag = null;
  else if (e.type === 'pointermove' && _jdrag) { U.az -= (e.clientX - _jdrag.x) * 0.006; U.el = Math.min(1.2, Math.max(-1.2, U.el + (e.clientY - _jdrag.y) * 0.005)); _jdrag.x = e.clientX; _jdrag.y = e.clientY; U.until = performance.now() + 5000; }
}

/* ---------- 介面列(收合附註,精簡手機版遮擋) ---------- */
function jrnBar() {
  if (JRN.bar) { JRN.bar.classList.remove('hidden'); return JRN.bar; }
  const d = document.createElement('div'); d.className = 'jrn-bar jrn-ui'; d.id = 'jrnBar';
  d.innerHTML = `<div class="ev-top"><b id="jrnTitle"></b><button id="jrnCamBtn" class="jrn-cam-btn hidden" title="${esc(L('切換發射視角', 'Switch launch camera'))}"></button><span class="ev-ctl"><button id="jrnRe" title="${esc(L('從頭重播', 'Restart'))}">${ic('restart')}</button><button id="jrnPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">${ic('pause')}</button><button id="jrnNext" title="${esc(L('下一個事件', 'Next event'))}">${ic('next')}</button><button id="jrnX" title="${esc(L('離開旅程劇場', 'Leave'))}">${ic('close')}</button></span></div>`
    + `<div class="ev-now" id="jrnNow"></div><div class="ev-hud" id="jrnHud"></div><div class="ev-prog" id="jrnProg"><i id="jrnFill"></i></div>`
    + `<details class="th-note"><summary>ⓘ ${esc(L('示意說明', 'About'))}</summary><div class="jrn-note" id="jrnNote"></div></details>`;
  SOL.el.appendChild(d); JRN.bar = d;
  d.querySelector('#jrnCamBtn').onclick = () => {
    const S = JRN.S; if (!S || !S.ce) return;
    const order = ['auto', 'onboard', 'chase'];
    S.ce.camMode = order[(order.indexOf(S.ce.camMode) + 1) % order.length];
    jrnSyncCamBtn(S);
  };
  d.querySelector('#jrnX').onclick = () => { if (typeof solTheatreCancel === 'function') solTheatreCancel(); jrnStop(false); };
  d.querySelector('#jrnPause').onclick = () => { const S = JRN.S; S.paused = !S.paused; icPlay(d.querySelector('#jrnPause'), S.paused); };
  d.querySelector('#jrnNext').onclick = jrnSkip;
  d.querySelector('#jrnRe').onclick = () => jrnStart(JRN.S.tag);
  return d;
}
function jrnMet(days) { const h = Math.floor(days * 24), m = Math.floor((days * 24 - h) * 60); return `${Math.floor(h / 24)}d ${String(h % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
function jrnBarUpdate(full) {
  const S = JRN.S, c = S.c, d = JRN.bar; if (!d) return;
  if (full) {
    d.querySelector('#jrnTitle').textContent = L(c.name[0], c.name[1]);
    icPlay(d.querySelector('#jrnPause'), false); d.querySelector('#jrnNow').innerHTML = '';
    d.querySelector('#jrnProg').querySelectorAll('u').forEach((u) => u.remove());
    c.ev.forEach((e, i) => {
      const u = document.createElement('u'); u.style.left = (e.d / c.splash) * 100 + '%';
      u.className = 'ev-special'; u.title = L(e.zh, e.en); u.onclick = () => jrnSkip(i); d.querySelector('#jrnProg').appendChild(u);
    });
    d.querySelector('#jrnNote').textContent = c.note
      ? L(c.note[0], c.note[1])
      : L('軌跡為受限三體問題的物理推算示意(非實際星曆);事件時刻依公開時間表整理' + (c.approx ? '(部分時刻為約略值)' : '') + ';發射、月面降落起飛與濺落畫面為示意動畫。',
        'Trajectories are physics-based schematic reconstructions (not real ephemerides); event times follow public timelines' + (c.approx ? ' (some times approximate)' : '') + '; launch, lunar surface, and splashdown visuals are illustrative.');
  }
}
function jrnShow(e, big) {
  const now = JRN.bar.querySelector('#jrnNow');
  now.innerHTML = `<b>${esc(e.t || '')}</b> ${esc(L(e.zh, e.en))}${JRN.S.c.src && big ? ` <a class="ev-bd" href="${esc(JRN.S.c.src)}" target="_blank" rel="noopener">${esc(L('來源', 'Source'))}↗</a>` : ''}`;
  now.classList.remove('flash'); void now.offsetWidth; now.classList.add('flash');
}
function jrnSkip(abs) {
  const S = JRN.S; if (!S) return;
  if (S.stage === 'launch') { S.u = 1; S.sepShow = null; S.paused = false; icPlay(JRN.bar.querySelector('#jrnPause'), false); if (S.ce) jrnEarthFrame(S, 0); return; }
  const c = S.c; let i = typeof abs === 'number' ? abs : S.i; if (i >= c.ev.length) return;
  if (typeof abs !== 'number' && S.hold > 0) i = S.i;
  if (typeof modeFade === 'function') modeFade();
  S.closeCam = null; S.splashBeat2 = false; S.justLeftClose = false;
  if (typeof abs === 'number') { S.met = c.ev[i].d - 0.03; S.i = i; S.hold = 0; S.holdEv = null; S.done = false; }
  else { S.met = c.ev[i].d; S.hold = 0; S.holdEv = null; S.i = i; S.done = false; jrnReach(); }
  S.paused = false; icPlay(JRN.bar.querySelector('#jrnPause'), false);
}
const J_EVENT_DUR = { tli: 6.0, oxygen: 6.5, earthrise: 6.5, loi: 5.5, undock: 6.0, land: 7.5, step: 6.0, liftoff: 7.5, dock: 6.0, tei: 5.5, flyby: 5.5, flyby2: 5.5, droin: 5.5, droout: 5.5, splash: 9.5 };
function jrnReach() {
  const S = JRN.S, e = S.c.ev[S.i]; S.met = e.d;
  if (e.k !== 'droin' && e.k !== 'droout' && typeof modeFade === 'function') modeFade();
  S.holdDur = J_EVENT_DUR[e.k] || 5.5;
  S.hold = S.holdDur; S.holdEv = e; S.lastViewKey = ''; S.trans = null; S.closeCam = null; S.splashBeat2 = false;
  jrnShow(Object.assign({ t: jrnMetStr(e.d) }, e), true);
  S.i++;
  if (S.i >= S.c.ev.length) S.done = true;
}
const jrnMetStr = (d) => 'MET ' + jrnMet(d) + ' · ' + new Date(Date.parse(JRN.S.c.launch) + d * 864e5).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
function jrnScreenFitDist(fitR, fillFrac, vFovDeg = 50) {
  const aspect = Math.max(0.35, SOL.cam.aspect || (innerWidth / Math.max(1, innerHeight)));
  const vTan = Math.tan(THREE.MathUtils.degToRad(vFovDeg) * 0.5), hTan = vTan * aspect;
  const effTan = Math.min(vTan, hTan * 1.15);
  return Math.max(fitR / (effTan * fillFrac), 0.014);
}
function jrnSyncWorld(S, originWorld) {
  S.origin.copy(originWorld);
  S.earth.position.set(0, 0, 0).sub(S.origin);
  S.glow.position.copy(S.earth.position);
  S.moon.position.set(J_LM, 0, 0).sub(S.origin);
  S.ghost.position.copy(S.origin).negate();
  S.trail.position.copy(S.origin).negate();
}

/* ---------- 第 0 幕:發射升空(塔架擺臂 + 抑噪白霧 + 馬赫環 + 0.25× 慢動作分離特寫) ---------- */
function jrnSetBg(S, h) {
  const k = Math.min(1, Math.max(0, h / 65));
  S.scene.background = k >= 1 ? null : new THREE.Color().setRGB(0.35 * (1 - k), 0.58 * (1 - k), 0.90 * (1 - k));
  S.stars.material.opacity = Math.min(1, Math.max(0, (k - 0.35) / 0.5));
  S.stars.visible = S.stars.material.opacity > 0.02;
  S.glow.visible = k > 0.18;
}
function jrnLaunchFrame(S, dt) {
  if (S.ce) { jrnEarthFrame(S, dt); return; }
  const c = S.c, R = S.rocket, sat = c.veh === 'saturn5', sls = c.veh === 'sls', gen = c.veh === 'generic';
  S.tSec += dt;

  // 階段分離 0.25× 慢動作特寫控制
  let dtAsc = dt;
  if (S.sepShow) {
    S.sepShow.t += dt;
    if (S.sepShow.t < S.sepShow.dur) dtAsc = dt * 0.25;
    else S.sepShow = null;
  }
  if (!S.paused) S.u = Math.min(1.0001, S.u + dtAsc / S.dur);

  const u = Math.min(1, S.u);
  const h = 185 * Math.pow(u, 2.2), d = 2000 * Math.pow(u, 3.5);
  const dh = 185 * 2.2 * Math.pow(Math.max(u, 1e-4), 1.2), dd = 2000 * 3.5 * Math.pow(u, 2.5);
  const a = S.aS + d / J_RE, rr = J_RE + h + 0.0008;
  const posWorld = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0);
  const upv = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), tang = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
  const fw = new THREE.Vector3().addScaledVector(upv, dh).addScaledVector(tang, dd).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), fw);

  // 本地座標系原點鎖定火箭中心(零浮點抖動、零滯後追蹤)
  const rMidWorld = posWorld.clone().addScaledVector(fw, R.len * 0.00045);
  jrnSyncWorld(S, rMidWorld);
  R.g.quaternion.copy(q); R.g.position.copy(posWorld).sub(S.origin);
  R.g.updateMatrixWorld(true);

  // 擺放發射場塔架 + 點火前 4% 擺臂物理收回
  if (S.pad) {
    S.pad.visible = h < 22;
    if (S.pad.visible) {
      S.pad.position.copy(S.site).sub(S.origin);
      S.pad.quaternion.copy(S.padBasisQ);
      const armOpen = J_sm(u / 0.035) * 1.15;
      (S.pad.userData.arms || []).forEach((piv) => { piv.rotation.y = armOpen; });
    }
  }
  // 3D 高空積雲層(h = 1.8..11 km,提供升空穿雲層的明確高度與速度視覺對比)
  if (S.clouds) {
    S.clouds.visible = h < 32;
    if (S.clouds.visible) {
      const ca = S.clouds.geometry.attributes.position.array, lp = S.clouds.userData.localPts;
      for (let i = 0; i < lp.length; i++) {
        const wp = new THREE.Vector3(lp[i][0], lp[i][1], lp[i][2]).applyQuaternion(S.padBasisQ).add(S.site).sub(S.origin);
        ca[i * 3] = wp.x; ca[i * 3 + 1] = wp.y; ca[i * 3 + 2] = wp.z;
      }
      S.clouds.geometry.attributes.position.needsUpdate = true;
      S.clouds.material.opacity = 0.38 * (1 - J_sm((h - 14) / 18));
    }
  }

  // 分離事件 + 觸發 0.25× 慢動作雙體同框特寫(相對於火箭維持清楚分離距離,絕不縮成小點)
  const sepAt = (part, relVel) => {
    const m = R.parts[part]; if (!m || !m.parent) return null;
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
    m.getWorldPosition(wp); m.getWorldQuaternion(wq);
    const relPos = wp.clone().add(S.origin).sub(posWorld);
    R.g.remove(m); m.position.copy(posWorld).add(relPos).sub(S.origin); m.quaternion.copy(wq);
    S.scene.add(m);
    const sideV = new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 0, 1)).normalize();
    const relVVec = fw.clone().multiplyScalar(relVel.f).addScaledVector(upv, relVel.u).addScaledVector(sideV, relVel.s || 0);
    const entry = { m, relPos, relV: relVVec, t: 0, spin: relVel.spin || 0.35 };
    S.debris.push(entry);
    return entry;
  };
  const fx = S.stageFx;
  if (u >= (sat ? 0.22 : 0.20) && !fx.sep1) {
    fx.sep1 = true;
    const sepList = [];
    if (sat) { const e = sepAt('s1', { f: -0.016, u: -0.002, s: 0.002, spin: 0.25 }); if (e) sepList.push(e); }
    else {
      const eL = sepAt('srbL', { f: -0.014, u: 0.0, s: -0.010, spin: 0.45 });
      const eR = sepAt('srbR', { f: -0.014, u: 0.0, s: 0.010, spin: -0.45 });
      if (eL) sepList.push(eL); if (eR) sepList.push(eR);
    }
    S.sepShow = { t: 0, dur: 2.6, items: sepList };
    jrnShow(gen
      ? { t: 'T+' + jrnT(S), zh: '助推器燒完分離(約 T+2 分):0.25× 慢動作觀察空殼脫落,核心級繼續推進', en: 'Boosters burn out & separate (~T+2 min): 0.25× slow-motion view as spent casings peel away' }
      : { t: 'T+' + jrnT(S), zh: sat ? '第一節 S-IC 分離:五具 F-1 引擎燒完 2.5 分鐘,0.25× 慢動作見證空殼脫離' : '兩具固態助推器燒完分離(約 T+2:10):核心級繼續推進', en: sat ? 'S-IC separation: five F-1 engines cut off at 2.5 min — 0.25× slow-motion stage separation' : 'Twin solid rocket boosters burn out and peel away (~T+2:10) as core stage fires on' }, false);
  }
  if (u >= 0.33 && !fx.sepT) {
    fx.sepT = true;
    const e = sepAt('tower', { f: 0.014, u: 0.006, s: 0.010, spin: 0.65 });
    if (e) S.sepShow = { t: 0, dur: 2.2, items: [e] };
    jrnShow(gen
      ? { t: 'T+' + jrnT(S), zh: '整流罩拋棄:飛出濃密大氣層,酬載顯露出來', en: 'Fairing jettisoned: above dense atmosphere the payload is exposed' }
      : { t: 'T+' + jrnT(S), zh: '逃生塔(LES)拋棄:進入高空後點火彈開', en: 'Launch-escape tower jettisoned into space' }, false);
  }
  if (u >= 0.72 && !fx.sep2) {
    fx.sep2 = true;
    let e = null;
    if (sat) e = sepAt('s2', { f: -0.016, u: -0.002, s: 0.002, spin: 0.22 });
    else if (sls) e = sepAt('core', { f: -0.016, u: -0.002, s: 0.002, spin: 0.22 });
    else e = sepAt('core', { f: -0.016, u: -0.002, s: 0.002, spin: 0.25 });
    if (e) S.sepShow = { t: 0, dur: 2.5, items: [e] };
    jrnShow(sat
      ? { t: 'T+' + jrnT(S), zh: '第二節 S-II 分離,第三節 S-IVB 點火入軌', en: 'S-II separates; S-IVB ignites for orbital insertion' }
      : sls
        ? { t: 'T+' + jrnT(S), zh: '核心級熄火分離,上節 ICPS 點火推進', en: 'Core stage separates; upper stage ICPS ignites toward orbit' }
        : { t: 'T+' + jrnT(S), zh: '第一節分離,上節引擎點火進入軌道', en: 'First stage separates; upper stage ignites into orbit' }, false);
  }

  // GLSL 馬赫環主引擎與助推器噴焰
  const thr = u < 0.015 ? 0.45 + (u / 0.015) * 0.55 : 1;
  const fl = S.flame, fk = (R.flame[0] * 0.001) * (sat && fx.sep2 ? 0.52 : sat && fx.sep1 ? 0.72 : 1);
  const fh = (R.flame[1] * 0.001) * (0.9 + 0.1 * Math.sin(S.tSec * 28)) * thr * (u > 0.96 ? Math.max(0.25, (1 - u) / 0.04) : 1);
  const baseOff = fx.sep2 && R.s3Base ? R.s3Base * 0.001 : (fx.sep2 && R.s2Base ? R.s2Base * 0.001 : (sat && fx.sep1 ? R.s2Base * 0.001 : 0));
  fl.position.copy(posWorld).sub(S.origin).addScaledVector(fw, baseOff);
  fl.quaternion.copy(q); fl.scale.set(fk, fh, fk); fl.visible = true;
  fl.material.uniforms.uTime.value = S.tSec; fl.material.uniforms.uPower.value = thr;
  fl.material.uniforms.uExpand.value = 1 + Math.min(1.6, h / 45);
  for (const sf of S.srbFlames) {
    sf.visible = !fx.sep1;
    if (sf.visible) {
      const offW = sf.userData.off.clone().applyQuaternion(q);
      sf.position.copy(posWorld).sub(S.origin).add(offW);
      sf.quaternion.copy(q);
      const rB = sf.userData.br ? sf.userData.br * 0.001 : 0.0018;
      sf.scale.set(rB, fh * 0.78, rB);
      sf.material.uniforms.uTime.value = S.tSec + 1.3; sf.material.uniforms.uPower.value = thr;
      sf.material.uniforms.uExpand.value = 1 + Math.min(1.1, h / 55);
    }
  }

  // 發射台水霧蒸氣(點火瞬間由導焰槽向兩側大量噴出)
  const stPool = S.steam;
  if (h < 1.2 && S.pad && S.pad.visible) {
    stPool.visible = true;
    const sa = stPool.geometry.attributes.position.array, sd = stPool.userData.seeds;
    stPool.material.opacity = 0.68 * (1 - J_sm(h / 1.2));
    for (let j = 0; j < sd.length; j++) {
      const [a0, p0, spd, sw] = sd[j], life = (p0 + S.tSec * spd * 0.9) % 1;
      const sideDir = j % 2 === 0 ? 1 : -1;
      const lx = sideDir * (0.004 + life * 0.068) + Math.cos(a0) * 0.008 * life;
      const ly = 0.002 + Math.sin(life * Math.PI) * 0.020 + life * 0.008;
      const lz = Math.sin(a0 + sw) * (0.005 + life * 0.025);
      const wp = new THREE.Vector3(lx, ly, lz).applyQuaternion(S.padBasisQ).add(S.site).sub(S.origin);
      sa[j * 3] = wp.x; sa[j * 3 + 1] = wp.y; sa[j * 3 + 2] = wp.z;
    }
    stPool.geometry.attributes.position.needsUpdate = true;
  } else stPool.visible = false;

  // 高空柔邊尾煙
  if (S.smokePts.length === 0 || S.smokePts[S.smokePts.length - 1].distanceTo(posWorld) > Math.max(0.025, h * 0.015)) {
    S.smokePts.push(posWorld.clone().addScaledVector(fw, -0.02));
    if (S.smokePts.length > 160) S.smokePts.shift();
  }
  const sg = S.smoke.geometry, sa2 = sg.attributes.position.array;
  for (let i = 0; i < 180; i++) {
    const pt = S.smokePts[Math.min(i, S.smokePts.length - 1)];
    const rel = pt ? pt.clone().sub(S.origin) : new THREE.Vector3(0, -1e4, 0);
    sa2[i * 3] = rel.x; sa2[i * 3 + 1] = rel.y; sa2[i * 3 + 2] = rel.z;
  }
  sg.attributes.position.needsUpdate = true; sg.computeBoundingSphere();
  S.smoke.material.size = Math.min(0.030, 0.012 + h * 0.003); S.smoke.material.opacity = h < 5 ? Math.max(0, 0.24 * (1 - h / 5)) : 0;
  S.smoke.visible = h < 5 && S.smoke.material.opacity > 0.01;

  // 脫落級段更新
  for (const dd2 of S.debris) {
    dd2.t += dt;
    dd2.relPos.addScaledVector(dd2.relV, dt);
    dd2.m.position.copy(posWorld).add(dd2.relPos).sub(S.origin);
    dd2.m.rotateX(dt * dd2.spin);
  }

  S.earth.visible = true; jrnSetBg(S, h);
  S.craftApollo.visible = S.craftOrion.visible = S.capApollo.visible = S.capOrion.visible = false;
  S.craftDot.visible = S.lmDesc.visible = S.lmAsc.visible = S.lmProps.visible = S.lmDot.visible = false;
  S.burn.visible = S.reentryPlasma.visible = S.chutes.visible = S.ocean.visible = S.patch.visible = false;
  S.dust.visible = S.vent.visible = S.sparks.visible = false;
  S.ghost.visible = u > 0.88 && !c.after; S.trail.visible = false; S.moon.visible = u > 0.65 && !c.after;

  // 本地座標系零延遲攝影機 + 雙體分離框選 + 手機肖像保護
  const rMidLocal = new THREE.Vector3(0, 0, 0);
  const tgtLocal = rMidLocal.clone();
  let fitR = (R.len * 0.001) * (u < 0.06 ? 0.85 : 0.58);
  if (S.sepShow && S.sepShow.items.length) {
    const it = S.sepShow.items[0];
    const dPos = it.m.position.clone().addScaledVector(fw, (R.len * 0.0002));
    tgtLocal.lerpVectors(rMidLocal, dPos, 0.38);
    fitR = Math.min(0.095, Math.max(0.036, rMidLocal.distanceTo(dPos) * 0.52 + (R.len * 0.00028)));
  }
  const aspect = Math.max(0.35, SOL.cam.aspect || (innerWidth / Math.max(1, innerHeight)));
  const vTan = Math.tan(THREE.MathUtils.degToRad(50) * 0.5), effTan = Math.min(vTan, vTan * aspect * 1.15);
  let cd = fitR / (effTan * 0.48);
  if (u > 0.94) cd += J_ez((u - 0.94) / 0.06) * (c.after ? 12 : 120);
  tgtLocal.addScaledVector(upv, -cd * vTan * 0.12);

  const side = new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 0, 1)).normalize();
  const pitchF = J_sm((u - 0.04) / 0.14);
  const camBaseOff = new THREE.Vector3()
    .addScaledVector(side, cd * (S.sepShow ? 0.92 : 0.82 + 0.1 * Math.sin(u * 3)))
    .addScaledVector(upv, cd * (u < 0.05 ? 0.08 : 0.18))
    .addScaledVector(fw, -cd * (S.sepShow ? 0.28 : 0.34 * pitchF));
  const U = S.user, wz = performance.now() < U.until ? U.zoom : 1;
  const off = camBaseOff.multiplyScalar(wz);
  if (U.az || U.el) {
    const ax = new THREE.Vector3(0, 0, 1); off.applyAxisAngle(ax, U.az);
    const sd = new THREE.Vector3().crossVectors(off, ax).normalize(); off.applyAxisAngle(sd, -U.el * 0.8);
  }
  const wantTgt = tgtLocal.clone();
  const wantPos = wantTgt.clone().add(off);
  // 確保攝影機絕不低於發射台地表(避免貼地仰看發射盤底部)
  if (h < 5) {
    const padLocalY = S.site.clone().sub(S.origin).dot(S.up);
    const camLocalY = wantPos.dot(S.up);
    const minCamY = padLocalY + Math.max(0.005, (R.len * 0.00018));
    if (camLocalY < minCamY) wantPos.addScaledVector(S.up, minCamY - camLocalY);
  }
  if (!S.launchCam) S.launchCam = { pos: wantPos.clone(), tgt: wantTgt.clone() };
  else {
    const kl = 1 - Math.exp(-dt * 5.2);
    S.launchCam.pos.lerp(wantPos, kl);
    S.launchCam.tgt.lerp(wantTgt, kl);
  }
  S.cam.tx = S.launchCam.tgt.x; S.cam.ty = S.launchCam.tgt.y; S.cam.tz = S.launchCam.tgt.z;
  S.cam.dist = S.launchCam.pos.distanceTo(S.launchCam.tgt);
  S.camPos = S.launchCam.pos.clone(); S.fov = 50; S.camUp = upv.clone(); S.dirV = off.clone().normalize();
  S.cur = { pos: posWorld, h, u };

  const hud = JRN.bar.querySelector('#jrnHud');
  hud.textContent = L('發射升空', 'Launch') + (S.sepShow ? L(' · 0.25× 慢動作分離', ' · 0.25× stage sep') : '')
    + ' · T+' + jrnT(S) + ' · ' + L('高度 ', 'altitude ') + (h < 10 ? h.toFixed(1) : Math.round(h)) + ' km · '
    + L('離地速度(示意) ', 'speed (schematic) ') + Math.round(7800 * Math.pow(Math.min(1, u * 1.1), 1.6)) + ' m/s';
  JRN.bar.querySelector('#jrnFill').style.width = '0%';

  if (S.u >= 1.0 && !S.paused && c.after) { const f = c.after; jrnStop(true); if (typeof modeFade === 'function') modeFade(); f(); return; }
  if (S.u >= 1.0 && !S.paused) {
    if (typeof modeFade === 'function') modeFade();
    S.stage = 'flight'; S.met = S.B.tIns; S.sepShow = null; S.launchCam = null; S.justLeftClose = false;
    S.origin.set(0, 0, 0);
    jrnSyncWorld(S, S.origin);
    S.cam.tx = 0; S.cam.ty = 0; S.cam.tz = 0; S.cam.dist = 24000; S.dirV = null; S.trans = null; S.lastViewKey = 'earth';
    S.flame.visible = false; S.srbFlames.forEach((f) => { f.visible = false; }); S.smoke.visible = false; S.steam.visible = false; S.clouds.visible = false;
    S.debris.forEach((x) => { S.scene.remove(x.m); jrnDisposeObj(x.m); }); S.debris = [];
    S.rocket.g.visible = false; S.pad.visible = false;
    JRN.bar.querySelector('#jrnNow').innerHTML = `<b>${esc(jrnMetStr(S.B.tIns))}</b> ${esc(L('入軌(約 185 公里圓軌道):環繞地球約 1.5~2 圈檢查系統,再點火奔月', 'In orbit (~185 km circular): 1.5–2 laps around Earth to check out the ship before the lunar-transfer burn'))}`;
  }
}
function jrnT(S) { const sec = Math.round(Math.min(1, S.u) * S.tmeco); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }

/* ---------- 第 1 幕與高潮特寫導演系統(零黑屏、雙段 LM、3D 環形山降落/起飛、電漿再入、三傘濺落) ---------- */
function jrnAnimateSwirlPool(pool, center, upVec, spread, minR, tSec, speedMul = 1.0) {
  pool.visible = true;
  const arr = pool.geometry.attributes.position.array, seeds = pool.userData.seeds;
  const e1 = new THREE.Vector3(0, 0, 1).cross(upVec); if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0); e1.normalize();
  const e2 = upVec.clone().cross(e1).normalize();
  for (let j = 0; j < seeds.length; j++) {
    const [a0, p0, spd, sw] = seeds[j], life = (p0 + tSec * spd * speedMul) % 1;
    const r = minR + life * spread, ang = a0 + sw * 0.25 + life * 0.35;
    const hh = Math.sin(life * Math.PI) * (spread * 0.22);
    const p = center.clone().addScaledVector(e1, Math.cos(ang) * r).addScaledVector(e2, Math.sin(ang) * r).addScaledVector(upVec, hh + 0.00025);
    arr[j * 3] = p.x; arr[j * 3 + 1] = p.y; arr[j * 3 + 2] = p.z;
  }
  pool.geometry.attributes.position.needsUpdate = true;
}
function jrnAnimateJetPool(pool, origin, dirVec, spread, length, tSec) {
  pool.visible = true;
  const arr = pool.geometry.attributes.position.array, seeds = pool.userData.seeds;
  const e1 = new THREE.Vector3(0, 0, 1).cross(dirVec); if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0); e1.normalize();
  const e2 = dirVec.clone().cross(e1).normalize();
  for (let j = 0; j < seeds.length; j++) {
    const [a0, p0, spd] = seeds[j], life = (p0 + tSec * spd * 1.45) % 1;
    const cone = life * spread;
    const p = origin.clone().addScaledVector(dirVec, life * length).addScaledVector(e1, Math.cos(a0) * cone).addScaledVector(e2, Math.sin(a0) * cone);
    arr[j * 3] = p.x; arr[j * 3 + 1] = p.y; arr[j * 3 + 2] = p.z;
  }
  pool.geometry.attributes.position.needsUpdate = true;
}

function jrnViewWant(S, met, craft, ev) {
  const M = new THREE.Vector3(J_LM, 0, 0), cp = new THREE.Vector3(craft[0], craft[1], 0), dE = cp.length(), dM = cp.distanceTo(M);
  const c = S.c, k = S.hold > 0 && ev ? ev.k : null;
  if (k && k !== 'droin' && k !== 'droout') {
    return { t: cp.clone(), d: 0.04, el: 0.24, view: 'closeup', evk: k };
  }
  let view = (ev && S.hold > 0) ? ev.view : null;
  if (!view) {
    view = dE < 22000 ? 'earth' : dM < 22000 ? 'moon' : 'wide';
    if (c.mode === 'dro' && met > c.flyby + 0.6 && met < c.retFly - 0.6) view = 'moonwide';
  }
  let t, d, el = 0.85;
  if (view === 'earth') { t = dE < 14000 ? new THREE.Vector3(0, 0, 0) : cp.clone().multiplyScalar(0.45); d = Math.min(115000, Math.max(24000, dE * 2.3)); }
  else if (view === 'moon') { t = M.clone(); d = Math.min(60000, Math.max(9200, dM * 2.8)); }
  else if (view === 'moonwide') { t = M.clone(); d = 330000; }
  else { t = new THREE.Vector3(J_LM * 0.47, 0, 0); d = 640000; }
  return { t, d, el, view, evk: k };
}

function jrnFlightFrame(S, dt) {
  const c = S.c, B = S.B, now = performance.now();
  S.tSec += dt;
  const shown = S.holdEv || c.ev[Math.max(0, S.i - 1)];

  if (!S.paused) {
    if (S.hold > 0) {
      S.hold -= dt;
      if (S.hold <= 0) {
        if (S.holdEv && S.holdEv.k !== 'droin' && S.holdEv.k !== 'droout') {
          if (typeof modeFade === 'function') modeFade();
          S.justLeftClose = true;
        }
        S.hold = 0; S.holdEv = null; S.closeCam = null; S.splashBeat2 = false; S.lastViewKey = ''; S.trans = null;
        if (S.done) { S.paused = true; icPlay(JRN.bar.querySelector('#jrnPause'), true); }
      }
    } else if (S.i < c.ev.length) {
      const delta = c.ev[S.i].d - S.met;
      if (delta <= 0.0006) jrnReach();
      else {
        const base = jrnInOrbit(S) ? 0.14 : 0.48;
        const sp = Math.min(base, Math.max(0.006, delta * 0.65));
        S.met = Math.min(c.ev[S.i].d, S.met + sp * dt);
      }
    }
  }

  const met = S.met, p = jrnPos(B, met), lmp = jrnLmPos(B, met); S.lmNow = lmp;
  const cpWorld = new THREE.Vector3(p[0], p[1], 0), M = new THREE.Vector3(J_LM, 0, 0);
  const vv = (() => {
    const a = jrnPos(B, Math.max(B.tIns, met - 0.002)), b = jrnPos(B, Math.min(c.splash, met + 0.002));
    return new THREE.Vector3(b[0] - a[0], b[1] - a[1], 0).normalize();
  })();
  S.cur = { pos: cpWorld, met };

  const evk = (S.hold > 0 && S.holdEv) ? S.holdEv.k : null;
  const pHold = evk ? Math.min(1, Math.max(0, 1 - S.hold / S.holdDur)) : 0;

  // 預設先關全部特寫與特效,再依目前幕次/事件開啟
  S.scene.background = null; jrnSetBg(S, 999);
  if (S.pad) S.pad.visible = false; if (S.rocket && S.rocket.g) S.rocket.g.visible = false; if (S.flame) S.flame.visible = false; if (S.clouds) S.clouds.visible = false;
  (S.srbFlames || []).forEach((f) => { f.visible = false; });
  S.smoke.visible = S.steam.visible = S.dust.visible = S.vent.visible = S.sparks.visible = false;
  S.earth.visible = true; S.glow.visible = true; S.moon.visible = true;
  S.craftApollo.visible = S.craftOrion.visible = S.capApollo.visible = S.capOrion.visible = false;
  S.lmDesc.visible = S.lmAsc.visible = S.lmProps.visible = S.burn.visible = S.reentryPlasma.visible = S.chutes.visible = S.ocean.visible = S.patch.visible = false;
  S.craftDot.visible = false; S.lmDot.visible = false;
  S.trail.visible = false; S.ghost.visible = false;
  // 還原預設太陽光方向(特寫如再入/地出微調過光照後確保還原)
  S.sun.position.set(0.25, -0.8, 0.55).multiplyScalar(1e7);
  let fovWant = 50, hudMode = 'orbit', hudAltM = 0, hudSpd = 0, camPosDirect = null, camTgtDirect = null, camUpDirect = null;

  // ---------- 近距導演特寫分支(本地原點精準算圖、零手操看清全過程) ----------
  if (evk && evk !== 'droin' && evk !== 'droout') {
    const rawQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vv);
    if (!S.craftQ) S.craftQ = rawQ.clone(); else S.craftQ.slerp(rawQ, 1 - Math.exp(-dt * 8));
    const craftQ = S.craftQ;
    const craftSide = new THREE.Vector3(0, 0, 1).cross(vv).normalize();
    const orionDeployed = c.veh === 'sls' && (evk !== 'tli' || pHold > 0.25);
    const wingAngle = c.veh === 'sls'
      ? (evk === 'tli' ? J_sm(pHold / 0.55) * (Math.PI * 0.5) : (orionDeployed ? Math.PI * 0.5 : 0))
      : 0;
    if (S.craft.userData.wings) {
      S.craft.userData.wings.forEach((w) => {
        w.rotation.z = -(Math.PI * 0.5 - wingAngle);
        w.rotation.y = w.userData.yaw * (wingAngle / (Math.PI * 0.5));
      });
    }
    if (S.craft.userData.bayGlow) S.craft.userData.bayGlow.material.emissive.setHex(0x000000);
    if (S.craft.userData.dockedLm) S.craft.userData.dockedLm.visible = false;
    if (S.craft.userData.plume) S.craft.userData.plume.visible = false;

    if (evk === 'land' || evk === 'step' || evk === 'liftoff') {
      // ---------- 3D 環形山月面降落 / 停留 / 上升段單獨分離起飛(右手正定矩陣 det = +1!) ----------
      const Lm = B.lm;
      const dir = new THREE.Vector3(-Math.cos(Lm.lon) * Math.cos(Lm.lat), -Math.sin(Lm.lon) * Math.cos(Lm.lat), Math.sin(Lm.lat)).normalize();
      const siteWorld = M.clone().addScaledVector(dir, J_RM);
      jrnSyncWorld(S, siteWorld);
      const eastL = new THREE.Vector3(0, 0, 1).cross(dir); if (eastL.lengthSq() < 1e-6) eastL.set(1, 0, 0); eastL.normalize();
      const northL = new THREE.Vector3().crossVectors(eastL, dir).normalize();
      const siteQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(eastL, dir, northL));
      S.sun.position.copy(eastL).multiplyScalar(0.55).addScaledVector(dir, 0.58).addScaledVector(northL, 0.35).multiplyScalar(1e7);

      S.patch.visible = true; S.patch.position.set(0, 0, 0); S.patch.quaternion.copy(siteQ);
      S.moon.visible = false;

      let altKm = 0, ascOffKm = 0, burnOn = false, vStr = '0.0 m/s';
      if (evk === 'land') {
        const uL = Math.min(1, pHold / 0.82);
        altKm = (1 - J_sm(uL)) * 0.145;
        hudAltM = altKm * 1000;
        burnOn = uL < 0.84;
        vStr = uL < 0.82 ? (-((1 - uL) * 28 + 1.2)).toFixed(1) + ' m/s' : '0.0 m/s';
        const tilt = (1 - J_sm(uL)) * 0.14;
        const lmQ = siteQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt));
        S.lmDesc.visible = S.lmAsc.visible = true;
        S.lmDesc.position.copy(dir).multiplyScalar(altKm); S.lmDesc.quaternion.copy(lmQ);
        S.lmAsc.position.copy(S.lmDesc.position); S.lmAsc.quaternion.copy(lmQ);
        if (burnOn) {
          S.burn.visible = true;
          S.burn.position.copy(S.lmDesc.position).addScaledVector(dir, 0.0005);
          S.burn.quaternion.copy(lmQ);
          S.burn.scale.set(0.0014, Math.min(0.012, 0.004 + altKm * 0.12), 0.0014);
          S.burn.material.uniforms.uTime.value = S.tSec; S.burn.material.uniforms.uPower.value = 1; S.burn.material.uniforms.uExpand.value = 1.5;
        }
        if (altKm < 0.048 && pHold < 0.90) {
          jrnAnimateSwirlPool(S.dust, new THREE.Vector3(0, 0, 0), dir, 0.030, 0.0025, S.tSec, 0.85);
          S.dust.material.opacity = 0.55 * (1 - altKm / 0.048) * (pHold > 0.82 ? 1 - (pHold - 0.82) / 0.08 : 1);
        }
        const fitD = jrnScreenFitDist(Math.max(0.008, 0.0075 + altKm * 0.20), 0.48);
        const midY = Math.max(0.0028, altKm * 0.40);
        const tgt = dir.clone().multiplyScalar(midY - fitD * 0.09);
        const azL = S.tSec * 0.045 + 0.55 + S.user.az, elL = Math.max(0.14, 0.24 + S.user.el);
        const off = eastL.clone().multiplyScalar(Math.cos(elL) * Math.cos(azL))
          .addScaledVector(northL, Math.cos(elL) * Math.sin(azL))
          .addScaledVector(dir, Math.sin(elL)).multiplyScalar(fitD * (performance.now() < S.user.until ? S.user.zoom : 1));
        camTgtDirect = tgt; camPosDirect = tgt.clone().add(off); camUpDirect = dir.clone();
        hudMode = 'land';
      } else if (evk === 'step') {
        hudAltM = 0; vStr = L('已著陸 · 出艙探測', 'Landed · Moonwalk');
        S.lmDesc.visible = S.lmAsc.visible = S.lmProps.visible = true;
        S.lmDesc.position.set(0, 0, 0); S.lmDesc.quaternion.copy(siteQ);
        S.lmAsc.position.set(0, 0, 0); S.lmAsc.quaternion.copy(siteQ);
        S.lmProps.position.set(0, 0, 0); S.lmProps.quaternion.copy(siteQ);
        const fitD = jrnScreenFitDist(0.0072, 0.46);
        const tgt = dir.clone().multiplyScalar(0.0032 - fitD * 0.08);
        const azL = S.tSec * 0.06 + 0.35 + S.user.az, elL = 0.20 + S.user.el;
        const off = eastL.clone().multiplyScalar(Math.cos(elL) * Math.cos(azL))
          .addScaledVector(northL, Math.cos(elL) * Math.sin(azL))
          .addScaledVector(dir, Math.sin(elL)).multiplyScalar(fitD * (performance.now() < S.user.until ? S.user.zoom : 1));
        camTgtDirect = tgt; camPosDirect = tgt.clone().add(off); camUpDirect = dir.clone();
        hudMode = 'step';
      } else {
        // liftoff: 金色下降段永久留在原地,僅灰色上升段點火升空!
        const uRise = Math.max(0, (pHold - 0.14) / 0.86);
        ascOffKm = Math.pow(uRise, 1.8) * 0.072;
        hudAltM = ascOffKm * 1000;
        burnOn = pHold >= 0.14;
        vStr = burnOn ? '+' + Math.round(uRise * 185) + ' m/s' : 'T-0';
        S.lmDesc.visible = S.lmAsc.visible = S.lmProps.visible = true;
        S.lmDesc.position.set(0, 0, 0); S.lmDesc.quaternion.copy(siteQ);
        S.lmProps.position.set(0, 0, 0); S.lmProps.quaternion.copy(siteQ);
        S.lmAsc.position.copy(dir).multiplyScalar(ascOffKm); S.lmAsc.quaternion.copy(siteQ);
        if (burnOn) {
          S.burn.visible = true;
          S.burn.position.copy(S.lmAsc.position).addScaledVector(dir, 0.0029);
          S.burn.quaternion.copy(siteQ);
          S.burn.scale.set(0.0012, 0.007 + Math.min(0.006, ascOffKm * 0.20), 0.0012);
          S.burn.material.uniforms.uTime.value = S.tSec; S.burn.material.uniforms.uPower.value = 1.1; S.burn.material.uniforms.uExpand.value = 1.3;
          if (uRise < 0.45) {
            jrnAnimateSwirlPool(S.sparks, dir.clone().multiplyScalar(0.0033), dir, 0.015, 0.002, S.tSec, 1.6);
            S.sparks.material.opacity = 0.85 * (1 - uRise / 0.45);
          }
        }
        const span = Math.max(0.0065, 0.0065 + ascOffKm * 0.45);
        const fitD = jrnScreenFitDist(span, 0.56);
        const tgt = dir.clone().multiplyScalar(0.003 + ascOffKm * 0.46 - fitD * 0.08);
        const azL = S.tSec * 0.05 + 0.72 + S.user.az, elL = 0.20 + S.user.el;
        const off = eastL.clone().multiplyScalar(Math.cos(elL) * Math.cos(azL))
          .addScaledVector(northL, Math.cos(elL) * Math.sin(azL))
          .addScaledVector(dir, Math.sin(elL)).multiplyScalar(fitD * (performance.now() < S.user.until ? S.user.zoom : 1));
        camTgtDirect = tgt; camPosDirect = tgt.clone().add(off); camUpDirect = dir.clone();
        hudMode = 'liftoff';
      }
      hudSpd = vStr;
    } else if (evk === 'splash') {
      // ---------- 2-Beat 返航終章:再入電漿火球 → 三主傘太平洋濺落 ----------
      if (pHold < 0.45) {
        // Beat 1: 電漿再入火球 + 清楚可見的弧形藍白地球地平線與大氣光暈
        const b1 = pHold / 0.45;
        const altReKm = 210 - b1 * 95;
        const earthPosWorld = cpWorld.clone().normalize().multiplyScalar(J_RE + altReKm);
        jrnSyncWorld(S, earthPosWorld);
        const upE = earthPosWorld.clone().normalize();
        const fwRe = vv.clone().addScaledVector(upE, -0.30).normalize();
        const capQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), fwRe);
        const sideR = new THREE.Vector3().crossVectors(upE, fwRe);
        if (sideR.lengthSq() < 1e-6) sideR.set(0, 0, 1);
        sideR.normalize();
        S.sun.position.copy(upE).multiplyScalar(0.65).addScaledVector(sideR, 0.70).multiplyScalar(1e7);

        S.capOnly.visible = true; S.capOnly.position.set(0, 0, 0); S.capOnly.quaternion.copy(capQ);
        const heat = Math.min(1, Math.sin(Math.min(1, b1 * 1.15) * Math.PI) * 1.35 + 0.25);
        S.capOnly.userData.hs.material.emissive.setRGB(0.95 * heat, 0.35 * heat, 0.06 * heat);

        S.reentryPlasma.visible = true;
        S.reentryPlasma.position.set(0, 0, 0); S.reentryPlasma.quaternion.copy(capQ);
        S.reentryPlasma.userData.bow.material.uniforms.uTime.value = S.tSec;
        S.reentryPlasma.userData.bow.material.uniforms.uHeat.value = heat;
        S.reentryPlasma.userData.wake.material.uniforms.uTime.value = S.tSec;
        S.reentryPlasma.userData.wake.material.uniforms.uHeat.value = heat;
        jrnAnimateJetPool(S.sparks, new THREE.Vector3(0, 0, 0), fwRe.clone().negate(), 0.004, 0.018, S.tSec);
        S.sparks.material.opacity = 0.8 * heat;

        fovWant = 55;
        const fitD = jrnScreenFitDist(0.0085, 0.36, 55);
        const tgt = upE.clone().multiplyScalar(-fitD * 0.04);
        const off = sideR.clone().multiplyScalar(fitD * 0.88).addScaledVector(upE, fitD * 0.16).addScaledVector(fwRe, -fitD * 0.35);
        camTgtDirect = tgt; camPosDirect = tgt.clone().add(off.multiplyScalar(performance.now() < S.user.until ? S.user.zoom : 1)); camUpDirect = upE.clone();
        hudMode = 'reentry'; hudAltM = (95 - b1 * 55) * 1000;
      } else {
        // Beat 2: 太平洋日間海面 + 三頂紅白條紋主傘降落與浪花濺落
        if (!S.splashBeat2) { S.splashBeat2 = true; if (typeof modeFade === 'function') modeFade(); }
        const b2 = (pHold - 0.45) / 0.55;
        const touchP = 0.74;
        const descU = Math.min(1, b2 / touchP);
        const altO = (1 - J_sm(descU)) * 0.075;
        jrnSyncWorld(S, new THREE.Vector3(0, 0, 0));
        S.earth.visible = false; S.glow.visible = false; S.moon.visible = false; S.stars.visible = false;
        S.scene.background = new THREE.Color(0x6da9e4);

        S.ocean.visible = true; S.ocean.position.set(0, 0, 0);
        S.ocean.userData.mat.uniforms.uTime.value = S.tSec;
        const splashFade = b2 >= touchP ? Math.max(0, 1 - (b2 - touchP) / (1 - touchP)) : 0;
        S.ocean.userData.mat.uniforms.uSplash.value = splashFade;

        const sway = (1 - descU) * Math.sin(S.tSec * 2.2) * 0.08 + (b2 >= touchP ? Math.sin(S.tSec * 3.0) * 0.05 : 0);
        const bob = b2 >= touchP ? Math.sin(S.tSec * 2.8) * 0.0003 : 0;
        S.capOnly.visible = true;
        S.capOnly.position.set(0, altO + bob + (b2 >= touchP ? 0.0004 : 0), 0);
        S.capOnly.rotation.set(0, S.tSec * 0.15, sway);
        S.capOnly.userData.hs.material.emissive.setRGB(0, 0, 0);

        S.chutes.visible = true;
        const chuteDrop = b2 >= touchP ? Math.min(1, (b2 - touchP) / 0.25) : 0;
        S.chutes.position.set(chuteDrop * 0.006, S.capOnly.position.y - chuteDrop * 0.006, 0);
        S.chutes.scale.set(1, 1 - chuteDrop * 0.75, 1);
        S.chutes.rotation.set(0, S.tSec * 0.15, sway * 0.7);

        const fitD = jrnScreenFitDist(b2 >= touchP ? 0.0085 : 0.015, 0.44);
        const lookY = S.capOnly.position.y + (b2 >= touchP ? 0.002 : 0.0085) - fitD * 0.10;
        const tgt = new THREE.Vector3(0, lookY, 0);
        const azO = S.tSec * 0.05 + 0.92 + S.user.az, elO = Math.max(0.08, 0.22 + S.user.el);
        const off = new THREE.Vector3(Math.cos(elO) * Math.cos(azO), Math.sin(elO), Math.cos(elO) * Math.sin(azO))
          .multiplyScalar(fitD * (performance.now() < S.user.until ? S.user.zoom : 1));
        camTgtDirect = tgt; camPosDirect = tgt.clone().add(off); camUpDirect = new THREE.Vector3(0, 1, 0);
        hudMode = 'ocean'; hudAltM = altO * 1000;
      }
    } else if (evk === 'undock' || evk === 'dock') {
      // ---------- 雙體軌道對接 / 分離特寫(探頭與對接口精準銜接 + 月球背景雙主體) ----------
      jrnSyncWorld(S, cpWorld);
      const sepM = evk === 'undock' ? (0.001 + J_sm(pHold) * 0.016) : (0.017 - J_sm(pHold) * 0.016);
      const noseDockOff = 0.0145;
      S.craft.visible = true; S.craft.position.set(0, 0, 0); S.craft.quaternion.copy(craftQ);
      if (evk === 'undock') {
        S.lmDesc.visible = S.lmAsc.visible = true;
        const lmQ = craftQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
        const lmPos = vv.clone().multiplyScalar(noseDockOff + sepM);
        S.lmDesc.position.copy(lmPos); S.lmDesc.quaternion.copy(lmQ);
        S.lmAsc.position.copy(lmPos); S.lmAsc.quaternion.copy(lmQ);
      } else {
        S.lmAsc.visible = true;
        const lmQ = craftQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
        const lmPos = vv.clone().multiplyScalar(noseDockOff + sepM);
        S.lmAsc.position.copy(lmPos); S.lmAsc.quaternion.copy(lmQ);
      }
      const mid = vv.clone().multiplyScalar((noseDockOff + sepM) * 0.5);
      const toMoon = M.clone().sub(cpWorld).normalize();
      const upOrb = new THREE.Vector3(0, 0, 1);
      const sideM = new THREE.Vector3().crossVectors(toMoon, upOrb).normalize();
      S.sun.position.copy(toMoon).multiplyScalar(-0.62).addScaledVector(sideM, 0.65).addScaledVector(upOrb, 0.35).multiplyScalar(1e7);
      const fitD = jrnScreenFitDist(0.010 + sepM * 0.65, 0.42);
      const drift = Math.sin(pHold * Math.PI) * 0.14 + S.user.az;
      const sideLat = 0.50 + drift;
      const off = toMoon.clone().multiplyScalar(-fitD * 0.86)
        .addScaledVector(sideM, fitD * sideLat)
        .addScaledVector(upOrb, fitD * (0.28 + S.user.el * 0.5))
        .multiplyScalar(performance.now() < S.user.until ? S.user.zoom : 1);
      const tgt = mid.clone().addScaledVector(toMoon, fitD * 0.12).addScaledVector(sideM, fitD * 0.14).addScaledVector(upOrb, -fitD * 0.08);
      camTgtDirect = tgt; camPosDirect = tgt.clone().add(off); camUpDirect = upOrb;
    } else if (evk === 'earthrise') {
      // ---------- 阿波羅 8 號「地出」250mm 長焦構圖:左前 CSM + 下方亮月弧 + 右上明亮藍地球清晰升起! ----------
      const dirToEarth = new THREE.Vector3(-1, 0, 0);
      const orbPlaneU = new THREE.Vector3(0, 1, 0);
      const camN = new THREE.Vector3(0, 0, 1);
      const limbPos = M.clone().addScaledVector(camN, J_RM + 26).addScaledVector(dirToEarth, -435);
      jrnSyncWorld(S, limbPos);
      S.sun.position.set(0.65, -0.55, 0.50).multiplyScalar(1e7);
      fovWant = 26;
      const fitD = jrnScreenFitDist(0.0072, 0.34, 26);
      // 鏡頭朝向鎖在地球旁 3.2° 偏左(-1, +0.056, -0.015),確保地球在桌面/手機螢幕正上方偏右無遮擋升起
      const lookDir = new THREE.Vector3(-1, 0.056, -0.015).normalize();
      S.craft.visible = true;
      S.craft.position.set(0, fitD * 0.055, -fitD * 0.025);
      S.craft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), orbPlaneU);
      const tgt = new THREE.Vector3(0, 0, 0);
      const off = tgt.clone().addScaledVector(lookDir, -fitD);
      camTgtDirect = tgt; camPosDirect = off; camUpDirect = camN;
    } else {
      // ---------- tli / oxygen / loi / tei / flyby / flyby2 主角太空船＋母天體雙主體同框特寫 ----------
      jrnSyncWorld(S, cpWorld);
      S.craft.visible = true; S.craft.position.set(0, 0, 0); S.craft.quaternion.copy(craftQ);
      if (evk === 'oxygen') {
        if (S.craft.userData.dockedLm) S.craft.userData.dockedLm.visible = true;
        if (S.craft.userData.bayGlow) {
          const pulse = 0.5 + 0.5 * Math.sin(S.tSec * 8);
          S.craft.userData.bayGlow.material.emissive.setRGB(0.95 * pulse, 0.32 * pulse, 0.05);
        }
        const leakOrigin = new THREE.Vector3(0.0020, 0.0024, 0).applyQuaternion(craftQ);
        const leakDir = new THREE.Vector3(1, 0.15, 0.25).normalize().applyQuaternion(craftQ);
        jrnAnimateJetPool(S.vent, leakOrigin, leakDir, 0.006, 0.024, S.tSec);
        S.vent.material.opacity = 0.78;
      } else if (evk === 'tli' || evk === 'loi' || evk === 'tei') {
        if (evk === 'tli' && S.craft.userData.dockedLm) S.craft.userData.dockedLm.visible = true;
        if (S.craft.userData.plume) {
          S.craft.userData.plume.visible = true;
          S.craft.userData.plume.material.uniforms.uTime.value = S.tSec;
          S.craft.userData.plume.material.uniforms.uPower.value = 1.05;
        }
      }
      if (evk === 'tli') {
        // 近地軌道 TLI:以藍白彎曲地球地平線＋大氣光暈作前景襯底(避免直視單調深藍大洋)
        const toEarth = cpWorld.clone().negate().normalize(), upZ = toEarth.clone().negate();
        const sideE = new THREE.Vector3().crossVectors(vv, upZ);
        if (sideE.lengthSq() < 1e-6) sideE.set(0, 0, 1); sideE.normalize();
        S.sun.position.copy(upZ).multiplyScalar(0.60).addScaledVector(sideE, 0.72).addScaledVector(vv, 0.25).multiplyScalar(1e7);
        const fitR = c.veh === 'sls' ? 0.010 : 0.011;
        fovWant = 52;
        const fitD = jrnScreenFitDist(fitR, 0.42, 52);
        const lookDir = vv.clone().multiplyScalar(0.88).addScaledVector(toEarth, 0.44).addScaledVector(sideE, 0.14).normalize();
        const drift = Math.sin(pHold * Math.PI) * 0.08 + S.user.az;
        const off = lookDir.clone().multiplyScalar(-fitD * 0.98).addScaledVector(sideE, fitD * (0.14 + drift)).addScaledVector(upZ, fitD * (0.16 + S.user.el * 0.3));
        const tgt = lookDir.clone().multiplyScalar(fitD * 0.12).addScaledVector(upZ, -fitD * 0.18);
        camTgtDirect = tgt; camPosDirect = off.multiplyScalar(performance.now() < S.user.until ? S.user.zoom : 1); camUpDirect = upZ;
      } else if (evk === 'oxygen') {
        // 阿波羅 13 氧氣槽外洩:長焦鏡頭同時框住漏氣噴流與遠方清晰月球
        const toMoon = M.clone().sub(cpWorld).normalize(), upOrb = new THREE.Vector3(0, 0, 1);
        const sideM = new THREE.Vector3().crossVectors(toMoon, upOrb).normalize();
        S.sun.position.copy(toMoon).multiplyScalar(-0.55).addScaledVector(sideM, 0.70).addScaledVector(upOrb, 0.35).multiplyScalar(1e7);
        fovWant = 26;
        const fitD = jrnScreenFitDist(0.011, 0.34, 26);
        const drift = Math.sin(pHold * Math.PI) * 0.05 + S.user.az;
        const off = toMoon.clone().multiplyScalar(-fitD).addScaledVector(sideM, fitD * (0.08 + drift)).addScaledVector(upOrb, fitD * (0.04 + S.user.el * 0.3));
        const tgt = vv.clone().multiplyScalar(0.003).addScaledVector(sideM, -fitD * 0.06).addScaledVector(upOrb, -fitD * 0.05);
        camTgtDirect = tgt; camPosDirect = off.multiplyScalar(performance.now() < S.user.until ? S.user.zoom : 1); camUpDirect = upOrb;
      } else {
        const fitR = (c.veh === 'sls') ? 0.0095 : 0.0068;
        const fitD = jrnScreenFitDist(fitR, 0.40);
        const upOrb = new THREE.Vector3(0, 0, 1);
        const toBody = M.clone().sub(cpWorld).normalize();
        const sideB = new THREE.Vector3().crossVectors(toBody, upOrb);
        if (sideB.lengthSq() < 1e-6) sideB.set(0, 1, 0);
        sideB.normalize();
        S.sun.position.copy(toBody).multiplyScalar(-0.62).addScaledVector(sideB, 0.65).addScaledVector(upOrb, 0.35).multiplyScalar(1e7);
        const drift = Math.sin(pHold * Math.PI) * 0.14 + S.user.az;
        const tgt = new THREE.Vector3(0, 0, 0).addScaledVector(toBody, fitD * 0.12).addScaledVector(sideB, fitD * 0.14).addScaledVector(upOrb, -fitD * 0.08);
        const off = toBody.clone().multiplyScalar(-fitD * 0.88)
          .addScaledVector(sideB, fitD * (0.48 + drift))
          .addScaledVector(upOrb, fitD * (0.26 + S.user.el * 0.5))
          .multiplyScalar(performance.now() < S.user.until ? S.user.zoom : 1);
        camTgtDirect = tgt; camPosDirect = tgt.clone().add(off); camUpDirect = upOrb;
      }
    }
  } else {
    // ---------- 廣域軌道巡航(地月雙體全覽 / 同步耦合轉場) ----------
    jrnSyncWorld(S, new THREE.Vector3(0, 0, 0));
    let n = Math.floor(((met - B.tIns) / (c.splash - B.tIns)) * (S.NPT - 1));
    n = Math.max(0, Math.min(S.NPT - 1, n));
    for (let k = 0; k <= n; k++) {
      S.trailArr[k * 3] = S.fullWorld[k * 3]; S.trailArr[k * 3 + 1] = S.fullWorld[k * 3 + 1]; S.trailArr[k * 3 + 2] = S.fullWorld[k * 3 + 2];
    }
    S.trail.geometry.attributes.position.needsUpdate = true; S.trail.geometry.setDrawRange(0, n + 1);
    S.trail.visible = true; S.ghost.visible = true;

    const view = jrnViewWant(S, met, p, shown);
    S.craftDot.visible = true; S.craftDot.position.copy(cpWorld);
    const altE = cpWorld.length() - J_RE;
    S.craftDot.material.color.setHex(met > c.splash - 0.04 && altE < 140 ? 0xff7733 : 0xffeaa8);
    if (lmp) { S.lmDot.visible = true; S.lmDot.position.set(lmp[0], lmp[1], lmp[2]); }

    const U = S.user, aspect = Math.max(0.35, SOL.cam.aspect || (innerWidth / Math.max(1, innerHeight)));
    const wantD = view.d * (aspect < 1 ? 1 / Math.max(0.58, aspect * 1.12) : 1);
    const vKey = view.view + (evk || '');
    if (S.justLeftClose) {
      S.justLeftClose = false;
      S.cam.tx = view.t.x; S.cam.ty = view.t.y; S.cam.tz = view.t.z;
      S.cam.dist = wantD * 0.78;
      S.el = view.el;
      S.dirV = null; S.trans = null; S.lastViewKey = vKey;
    }
    if (S.lastViewKey && S.lastViewKey !== vKey) {
      const tgtJump = new THREE.Vector3(S.cam.tx, S.cam.ty, S.cam.tz).distanceTo(view.t);
      const dJump = Math.max(wantD / Math.max(1, S.cam.dist), S.cam.dist / Math.max(1, wantD));
      if (dJump > 3.5 || tgtJump > 12000) {
        S.trans = {
          s: 0, dur: 1.0,
          t0: new THREE.Vector3(S.cam.tx, S.cam.ty, S.cam.tz),
          d0: S.cam.dist, dMid: Math.max(S.cam.dist, wantD, tgtJump * 0.72),
        };
      }
    }
    S.lastViewKey = vKey;

    if (S.trans) {
      S.trans.s += dt / S.trans.dur;
      const s = Math.min(1, S.trans.s);
      if (s < 0.45) {
        const u1 = J_ez(s / 0.45);
        const curT = S.trans.t0.clone().lerp(view.t, u1);
        S.cam.tx = curT.x; S.cam.ty = curT.y; S.cam.tz = curT.z;
        S.cam.dist = Math.exp(Math.log(S.trans.d0) + (Math.log(S.trans.dMid) - Math.log(S.trans.d0)) * u1);
      } else {
        const u2 = J_ez((s - 0.45) / 0.55);
        S.cam.tx = view.t.x; S.cam.ty = view.t.y; S.cam.tz = view.t.z;
        S.cam.dist = Math.exp(Math.log(S.trans.dMid) + (Math.log(wantD) - Math.log(S.trans.dMid)) * u2);
      }
      if (s >= 1) S.trans = null;
    } else {
      const k1 = 1 - Math.exp(-dt * 2.2), k2 = 1 - Math.exp(-dt * 2.0);
      S.cam.tx += (view.t.x - S.cam.tx) * k1; S.cam.ty += (view.t.y - S.cam.ty) * k1; S.cam.tz += (view.t.z - S.cam.tz) * k1;
      S.cam.dist = Math.exp(Math.log(S.cam.dist) + (Math.log(wantD) - Math.log(S.cam.dist)) * k2);
    }
    S.az += dt * 0.025; S.el += (view.el - S.el) * (1 - Math.exp(-dt * 2.0));
    const wz = now < U.until ? U.zoom : 1, az = S.az + U.az, el = Math.max(-1.3, Math.min(1.3, S.el + U.el)), D = S.cam.dist * wz;
    const want = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el));
    if (!S.dirV) S.dirV = want.clone();
    S.dirV.lerp(want, 1 - Math.exp(-dt * 2.5)).normalize();
    S.camUp = new THREE.Vector3(0, 0, 1);
    S.camPos = new THREE.Vector3(S.cam.tx, S.cam.ty, S.cam.tz).addScaledVector(S.dirV, D);
  }

  // 近距特寫柔順攝影機(0 黑屏過渡!)
  if (camPosDirect && camTgtDirect) {
    if (!S.closeCam) {
      S.closeCam = { pos: camPosDirect.clone(), tgt: camTgtDirect.clone() };
    } else {
      const kc = 1 - Math.exp(-dt * 4.5);
      S.closeCam.pos.lerp(camPosDirect, kc);
      S.closeCam.tgt.lerp(camTgtDirect, kc);
    }
    S.cam.tx = S.closeCam.tgt.x; S.cam.ty = S.closeCam.tgt.y; S.cam.tz = S.closeCam.tgt.z;
    S.cam.dist = S.closeCam.pos.distanceTo(S.closeCam.tgt);
    S.camPos = S.closeCam.pos.clone(); S.camUp = camUpDirect || new THREE.Vector3(0, 0, 1);
  }
  S.fov = fovWant;

  // 正確分場景 HUD 遙測數據(登月現場絕不誤植指揮艙 111 km 繞月數據)
  const hud = JRN.bar.querySelector('#jrnHud');
  if (hudMode === 'land' || hudMode === 'step' || hudMode === 'liftoff') {
    hud.textContent = 'MET ' + jrnMet(met) + ' · ' + L('登月艙離月面 ', 'LM lunar alt ')
      + (hudAltM <= 0.4 ? '0 m (' + L('已著陸', 'Landed') + ')' : Math.round(hudAltM) + ' m')
      + ' · ' + L('垂直速率(示意) ', 'rate (schematic) ') + hudSpd;
  } else if (hudMode === 'reentry') {
    hud.textContent = 'MET ' + jrnMet(met) + ' · ' + L('再入大氣 · 高度 ~', 'Re-entry · alt ~')
      + Math.round(hudAltM / 1000) + ' km · ' + L('速度 ~11.0 km/s · 隔熱罩 ~2,800 °C', 'speed ~11.0 km/s · shield ~2,800 °C');
  } else if (hudMode === 'ocean') {
    hud.textContent = 'MET ' + jrnMet(met) + ' · ' + (hudAltM < 1
      ? L('已濺落太平洋 · 任務圓滿返航', 'Splashdown in the Pacific · Mission complete')
      : L('三主傘展開下降 · 離海面 ', 'Main parachutes open · sea alt ') + Math.round(hudAltM) + ' m');
  } else {
    const dE = cpWorld.length() - J_RE, dMo = cpWorld.distanceTo(M) - J_RM;
    const vrot = new THREE.Vector3(vv.x, vv.y, 0); // normalized
    const dStep = 0.0008, pA = jrnPos(B, Math.max(B.tIns, met - 0.0004)), pB = jrnPos(B, Math.min(c.splash, met + 0.0004));
    const vxR = (pB[0] - pA[0]) / (dStep * 86400), vyR = (pB[1] - pA[1]) / (dStep * 86400);
    const vin = Math.hypot(vxR - J_OMEGA * p[1], vyR + J_OMEGA * p[0]);
    hud.textContent = 'MET ' + jrnMet(met) + ' · ' + L('離地面 ', 'Earth alt ') + fmt(Math.round(dE))
      + ' km · ' + L('離月面 ', 'Moon alt ') + fmt(Math.round(dMo)) + ' km · '
      + L('速度(對地心慣性系) ', 'speed (inertial) ') + (isFinite(vin) ? vin.toFixed(2) : '–') + ' km/s';
    if ((c.mode === 'orbit' || c.mode === 'land') && met >= c.loi && met <= c.tei) {
      const o = Math.floor(((met - c.loi) / (c.tei - c.loi)) * c.nOrb) + 1;
      const prefix = c.mode === 'land' ? L('指揮艙環月第 ', 'CSM lunar orbit ') : L('環月第 ', 'lunar orbit ');
      hud.textContent += ' · ' + prefix + Math.min(o, c.nOrb) + L(' 圈', '') + ' / ' + c.nOrb;
    }
  }
  JRN.bar.querySelector('#jrnFill').style.width = Math.min(100, (met / c.splash) * 100) + '%';
}
const jrnInOrbit = (S) => (S.c.mode === 'orbit' || S.c.mode === 'land') && S.met > S.c.loi && S.met < S.c.tei && S.hold <= 0;

function jrnFrame(dt) {
  const S = JRN.S; if (!S || !JRN.on) return;
  dt = Math.min(dt, 0.08);
  if (S.stage === 'launch') jrnLaunchFrame(S, dt); else jrnFlightFrame(S, dt);
  if (S.stars.visible && S.camPos) S.stars.position.copy(S.camPos);
  jrnLabels(S);
}
function jrnLabels(S) {
  const labs = S.labs;
  const evk = (S.hold > 0 && S.holdEv) ? S.holdEv.k : null;
  const hideAll = S.stage === 'launch' || !S.camPos || (evk && evk !== 'droin' && evk !== 'droout' && evk !== 'earthrise');
  if (hideAll) {
    if (labs.children.length) [...labs.children].forEach((el) => { el.style.display = 'none'; });
    return;
  }
  const earthL = S.earth.position.clone(), moonL = S.moon.position.clone();
  const items = [[earthL, L('地球', 'Earth'), J_RE * 1.12, 'e'], [moonL, L('月球', 'Moon'), J_RM * 1.5, 'm']];
  if (evk !== 'earthrise' && S.cur && S.cur.pos && S.stage === 'flight') {
    items.push([S.cur.pos.clone().sub(S.origin), L(S.c.name[0], S.c.name[1]), 0, 'c']);
  }
  if (evk !== 'earthrise' && S.lmDot && S.lmDot.visible && S.lmNow) {
    items.push([new THREE.Vector3(...S.lmNow).sub(S.origin), L('登月艙', 'Lunar module'), 0, 'l']);
  }
  if (labs.dataset.k !== 'on') { labs.innerHTML = '<span data-k="e"></span><span data-k="m"></span><span data-k="c"></span><span data-k="l"></span>'; labs.dataset.k = 'on'; }
  const cam = SOL.cam, w = SOL.r.domElement.clientWidth, h = SOL.r.domElement.clientHeight;
  for (const [p, txt, , k] of items) {
    const el = labs.querySelector(`[data-k="${k}"]`); if (!el) continue;
    const v = p.clone().project(cam);
    const camD = S.camPos.distanceTo(p), r0 = k === 'e' ? J_RE : k === 'm' ? J_RM : 0;
    const hide = (evk === 'earthrise' && k !== 'e') || v.z > 1 || v.z < -1 || (r0 && camD < r0 * 1.4 && evk !== 'earthrise');
    el.style.display = hide ? 'none' : 'block';
    if (!hide) { el.style.left = (v.x * 0.5 + 0.5) * w + 'px'; el.style.top = (-v.y * 0.5 + 0.5) * h + 'px'; el.textContent = txt; }
  }
  [...labs.children].forEach((el) => { if (!items.some((it) => it[3] === el.dataset.k)) el.style.display = 'none'; });
}
function jrnRender() {
  const S = JRN.S, cam = SOL.cam; if (!S || !S.camPos) return;
  if (S.ce) {
    SOL.r.setClearColor(0x000000, 0);
    if (S.ce.hide3D) { SOL.r.clear(); return; }
  } else {
    SOL.r.setClearColor(0x000000, 1);
  }
  const t = new THREE.Vector3(S.cam.tx, S.cam.ty, S.cam.tz), D = S.camPos.distanceTo(t);
  cam.position.copy(S.camPos); cam.up.copy(S.camUp || new THREE.Vector3(0, 0, 1));
  if (S.ce) { cam.near = 0.0003; cam.far = 200; }
  else { cam.near = Math.max(0.0002, Math.min(D * 0.02, 5)); cam.far = 2e8; }
  cam.fov = S.fov || 50;
  cam.updateProjectionMatrix(); cam.lookAt(t); cam.updateMatrixWorld(true);
  SOL.r.render(S.scene, cam);
}
