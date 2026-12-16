/* 太空旅程劇場(太陽系模式的獨立舞台):地月載人任務「從發射台到濺落」全旅程動畫
 * 第 0 幕 發射升空 → 第 1 幕 入軌與 TLI 奔月 → 月球飛掠 / 環月 / 登月艙降落與起飛 / DRO → 返航再入與濺落。
 * 資料與誠實原則:
 *   - 事件時刻(MET)取自 NASA 公開任務時間表(Apollo Flight Journal、Artemis I 任務時間線);阿提米絲 2 號為「計畫時程」(非實際)。
 *   - 軌跡:scripts/journey/build_trajectories.py 以平面受限三體問題(CR3BP,旋轉座標系)數值積分求得的「自由返回」8 字形軌道
 *     (月球近點 111 km、回地球再入 50 km)與 DRO,再依事件時刻拉伸時間;不是任務實際星曆。環月圈數、LM 下降軌跡、DRO 進出銜接皆為示意。
 *   - 發射上升段、火箭外形、登月艙為示意幾何(尺寸比例依公開資料,但動作與時間壓縮是示意)。
 * 渲染:借用太陽系的 WebGLRenderer(同時只有一個活躍 renderer),於 solRender() 開頭攔截。 */
'use strict';

const JRN = { on: false, data: null, loading: null, S: null, bar: null };
const J_RE = 6371, J_RM = 1737.4, J_LM = 384400, J_LEO = J_RE + 185, J_OMEGA = 2 * Math.PI / (27.321661 * 86400);   // 地球半徑 / 月球半徑 / 地月距離(km) / LEO 半徑 / 地月系旋轉角速度(rad/s)
const J_SRC = { afj: 'https://history.nasa.gov/afj/', a1: 'https://www.nasa.gov/mission/artemis-i/', a2: 'https://www.nasa.gov/mission/artemis-ii/' };
const JRN_CFG = {
  '1968-118': { name: ['阿波羅 8 號', 'Apollo 8'], veh: 'saturn5', pad: [28.6083, -80.6041, '甘迺迪太空中心 39A', 'Kennedy LC-39A'], launch: '1968-12-21T12:51:00Z', mode: 'orbit', src: J_SRC.afj,
    tli: 0.1184, loi: 2.8806, tei: 3.7217, splash: 6.1254, ev: [
      { d: 0.1184, k: 'tli', view: 'earth', zh: 'TLI 點火(MET 2:50):第三節 S-IVB 再次點火約 5 分鐘,把太空船送上奔月軌道——人類第一次離開近地軌道', en: 'TLI burn (MET 2:50): the S-IVB fires again for ~5 min, sending the crew toward the Moon — the first humans to leave low Earth orbit' },
      { d: 2.8806, k: 'loi', view: 'moon', zh: 'LOI-1 入月軌道(MET 69:08):飛到月球背面點火減速,被月球重力捕獲', en: 'Lunar orbit insertion (MET 69:08): a braking burn behind the Moon lets lunar gravity capture the ship' },
      { d: 3.1458, k: 'earthrise', view: 'moon', zh: '第 4 圈:博曼、洛弗爾與安德斯從月球背面轉出,看見地球從月平線升起——著名的「地出」照片', en: 'Orbit 4: coming around the far side the crew sees Earth rise over the lunar horizon — the famous "Earthrise" photo' },
      { d: 3.7217, k: 'tei', view: 'moon', zh: 'TEI 返航點火(MET 89:19):繞月 10 圈後,在月球背面點火離開月球軌道', en: 'Trans-Earth injection (MET 89:19): after 10 orbits, a burn behind the Moon sends the ship home' },
      { d: 6.1254, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(MET 147:00):指揮艙以約 11 km/s 再入大氣,三頂主傘展開後落海', en: 'Re-entry and Pacific splashdown (MET 147:00): the capsule hits the atmosphere at ~11 km/s, then three main parachutes bring it down' }] },
  '1969-059': { name: ['阿波羅 11 號', 'Apollo 11'], veh: 'saturn5', pad: [28.6083, -80.6041, '甘迺迪太空中心 39A', 'Kennedy LC-39A'], launch: '1969-07-16T13:32:00Z', mode: 'land', site: [0.674, 23.473, '寧靜海', 'Sea of Tranquility'], src: J_SRC.afj,
    tli: 0.1139, loi: 3.1596, undock: 4.1750, land: 4.2817, liftoff: 5.1819, dock: 5.3354, tei: 5.6525, splash: 8.1378, ev: [
      { d: 0.1139, k: 'tli', view: 'earth', zh: 'TLI 點火(MET 2:44):S-IVB 第二次點火,離開地球軌道奔向月球', en: 'TLI burn (MET 2:44): the S-IVB reignites and sends Apollo 11 toward the Moon' },
      { d: 3.1596, k: 'loi', view: 'moon', zh: 'LOI-1 入月軌道(MET 75:49):在月球背面點火減速入軌', en: 'Lunar orbit insertion (MET 75:49): braking burn on the far side' },
      { d: 4.1750, k: 'undock', view: 'moon', zh: '登月艙「老鷹號」與指揮艙「哥倫比亞號」分離(MET 100:12),科林斯留在軌道上', en: 'Eagle separates from Columbia (MET 100:12); Collins stays in orbit' },
      { d: 4.2817, k: 'land', view: 'site', zh: '著陸寧靜海(MET 102:45,7/20 20:17 UTC):阿姆斯壯:「老鷹已降落」。下降時燃料只剩約 25 秒', en: 'Touchdown in the Sea of Tranquility (MET 102:45, 20 Jul 20:17 UTC): "The Eagle has landed" — roughly 25 s of fuel left' },
      { d: 4.5583, k: 'step', view: 'site', zh: '阿姆斯壯踏上月面(MET 109:24,7/21 02:56 UTC):「這是個人的一小步,卻是人類的一大步」', en: 'Armstrong steps onto the surface (MET 109:24, 21 Jul 02:56 UTC): "one small step for man, one giant leap for mankind"' },
      { d: 5.1819, k: 'liftoff', view: 'site', zh: '登月艙上升段離開月面(MET 124:22),下降段留在原地', en: 'The ascent stage lifts off (MET 124:22); the descent stage stays behind' },
      { d: 5.3354, k: 'dock', view: 'moon', zh: '在軌道上與指揮艙會合對接(MET 128:03),三人團圓', en: 'Rendezvous and docking in lunar orbit (MET 128:03)' },
      { d: 5.6525, k: 'tei', view: 'moon', zh: 'TEI 返航點火(MET 135:23)', en: 'Trans-Earth injection (MET 135:23)' },
      { d: 8.1378, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(MET 195:18,7/24 16:50 UTC)', en: 'Re-entry and Pacific splashdown (MET 195:18, 24 Jul 16:50 UTC)' }] },
  '1970-029': { name: ['阿波羅 13 號', 'Apollo 13'], veh: 'saturn5', pad: [28.6083, -80.6041, '甘迺迪太空中心 39A', 'Kennedy LC-39A'], launch: '1970-04-11T19:13:00Z', mode: 'fly', src: J_SRC.afj,
    tli: 0.1076, flyby: 3.2278, splash: 5.9547, ev: [
      { d: 0.1076, k: 'tli', view: 'earth', zh: 'TLI 點火(MET 2:35):依「自由返回軌道」飛向月球,即使引擎全壞,重力也會把太空船甩回地球', en: 'TLI burn (MET 2:35) onto a free-return trajectory: even with dead engines, gravity would swing the ship back to Earth' },
      { d: 2.3297, k: 'oxygen', view: 'wide', zh: '服務艙氧氣槽爆炸(MET 55:54):「休士頓,我們有麻煩了」。登月任務取消,登月艙成為救生艇', en: 'Service-module oxygen tank ruptures (MET 55:54): "Houston, we\'ve had a problem". The landing is cancelled and the lunar module becomes a lifeboat' },
      { d: 3.2278, k: 'flyby', view: 'moon', zh: '繞過月球背面(MET 77:28):離月面最近約 254 公里(此處軌跡為示意的 111 公里),也是人類離地球最遠的紀錄(約 40 萬公里)', en: 'Swings behind the Moon (MET 77:28), ~254 km above the surface (shown schematically at 111 km) — and the farthest humans have ever been from Earth (~400,000 km)' },
      { d: 5.9547, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(MET 142:54):四天驚險後,三人平安返回', en: 'Re-entry and Pacific splashdown (MET 142:54): all three crew return safely' }] },
  '1972-096': { name: ['阿波羅 17 號', 'Apollo 17'], veh: 'saturn5', pad: [28.6083, -80.6041, '甘迺迪太空中心 39A(唯一一次夜間發射)', 'Kennedy LC-39A (the only night launch)'], launch: '1972-12-07T05:33:00Z', mode: 'land', site: [20.19, 30.77, '陶拉斯-利特羅谷', 'Taurus-Littrow valley'], src: J_SRC.afj,
    tli: 0.1333, loi: 3.5931, undock: 4.4271, land: 4.5979, liftoff: 7.7236, dock: 7.8715, tei: 9.7514, splash: 12.5777, ev: [
      { d: 0.1333, k: 'tli', view: 'earth', zh: 'TLI 點火(MET 3:12):最後一次載人奔月', en: 'TLI burn (MET 3:12): the last crewed departure for the Moon' },
      { d: 3.5931, k: 'loi', view: 'moon', zh: 'LOI 入月軌道(MET 86:14)', en: 'Lunar orbit insertion (MET 86:14)' },
      { d: 4.4271, k: 'undock', view: 'moon', zh: '登月艙「挑戰者號」與指揮艙「美國號」分離', en: 'Challenger separates from America' },
      { d: 4.5979, k: 'land', view: 'site', zh: '著陸陶拉斯-利特羅谷(MET 110:21,12/11 19:54 UTC):這是人類最後一次登月', en: 'Touchdown in Taurus-Littrow (MET 110:21, 11 Dec 19:54 UTC) — the last time humans landed on the Moon' },
      { d: 7.7236, k: 'liftoff', view: 'site', zh: '上升段離開月面(MET 185:22),在月面停留約 75 小時、三次出艙', en: 'Ascent stage lifts off (MET 185:22) after ~75 h on the surface and three moonwalks' },
      { d: 7.8715, k: 'dock', view: 'moon', zh: '軌道會合對接', en: 'Rendezvous and docking' },
      { d: 9.7514, k: 'tei', view: 'moon', zh: 'TEI 返航點火(MET 234:02)', en: 'Trans-Earth injection (MET 234:02)' },
      { d: 12.5777, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(MET 301:51,12/19 19:25 UTC)', en: 'Re-entry and Pacific splashdown (MET 301:51, 19 Dec 19:25 UTC)' }] },
  '2022-156': { name: ['阿提米絲 1 號(無人)', 'Artemis I (uncrewed)'], veh: 'sls', pad: [28.6272, -80.6208, '甘迺迪太空中心 39B', 'Kennedy LC-39B'], launch: '2022-11-16T06:47:44Z', mode: 'dro', src: J_SRC.a1,
    tli: 0.0694, flyby: 5.2479, droIn: 9.6285, droOut: 15.6292, retFly: 19.4139, splash: 25.4538, ev: [
      { d: 0.0694, k: 'tli', view: 'earth', zh: '奔月點火:SLS 上節 ICPS 點火,獵戶座太空船飛向月球', en: 'Translunar injection: the SLS upper stage (ICPS) fires and Orion heads for the Moon' },
      { d: 5.2479, k: 'flyby', view: 'moon', zh: '第一次近月飛掠(11/21):離月面約 130 公里,利用月球重力改變軌道', en: 'Outbound lunar flyby (21 Nov): ~130 km above the surface, using lunar gravity to reshape the orbit' },
      { d: 9.6285, k: 'droin', view: 'moonwide', zh: '進入 DRO 遠距離逆行軌道(11/25):離月球最遠約 6.5 萬公里;獵戶座當時打破人類載人等級太空船離地最遠紀錄(約 43 萬公里)', en: 'Enters the distant retrograde orbit (25 Nov), up to ~65,000 km from the Moon; Orion set a distance record for a human-rated spacecraft (~430,000 km from Earth)' },
      { d: 15.6292, k: 'droout', view: 'moonwide', zh: '離開 DRO(12/01),準備返航', en: 'Departs the DRO (1 Dec) for home' },
      { d: 19.4139, k: 'flyby2', view: 'moon', zh: '第二次近月飛掠(12/05):離月面約 130 公里,把太空船甩向地球', en: 'Return lunar flyby (5 Dec), ~130 km above the surface, slinging Orion toward Earth' },
      { d: 25.4538, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(12/11):以「跳躍式再入」減速,隔熱罩承受約 2,800 °C', en: 'Re-entry and Pacific splashdown (11 Dec): a skip entry slows the capsule; the heat shield sees ~2,800 °C' }] },
  '2026-069': { name: ['阿提米絲 2 號(載人)', 'Artemis II (crewed)'], veh: 'sls', pad: [28.6272, -80.6208, '甘迺迪太空中心 39B', 'Kennedy LC-39B'], launch: '2026-04-01T22:35:00Z', mode: 'fly', approx: true, src: J_SRC.a2,
    tli: 1.08, flyby: 5.0, splash: 10.0, ev: [
      { d: 1.08, k: 'tli', view: 'earth', zh: '奔月點火:在高橢圓地球軌道完成系統檢查後點火奔月(時刻依公開時程取約略值)', en: 'Translunar injection: after high-Earth-orbit checkout, the ship burns for the Moon (timing approximate)' },
      { d: 5.0, k: 'flyby', view: 'moon', zh: '載人繞月飛掠:沿自由返回軌道繞過月球背面,不進入環月軌道(時刻為約略值)', en: 'Crewed lunar flyby: a free-return loop behind the Moon without entering lunar orbit (timing approximate)' },
      { d: 10.0, k: 'splash', view: 'earth', zh: '再入與濺落太平洋(任務約第 10 天)', en: 'Re-entry and Pacific splashdown (around mission day 10)' }] },
};

/* 阿波羅 10 / 12 / 14 / 15 / 16:事件時刻(MET 換算成天)取自英文維基百科各任務頁的資料(其 UTC 時刻與 NASA 任務報告一致處已對過):
 *   10:LOI 75:55:54、分離 98:11:57、對接 106:22、TEI 137:39:14、濺落 192:03:23;12:TLI 2:47:23、LOI 83:25:26、分離 107:54:02、登月 110:32:36、起飛 143:03:48、TEI 172:27:17、濺落 244:36:25;
 *   14:LOI 81:56:41、分離 103:48、登月 108:15、起飛 141:46、TEI 148:36、濺落 217:02;15:TLI 2:50:03、LOI 78:31:47、分離 100:39:16、登月 104:42:29、起飛 171:37、TEI 223:49、濺落 295:12;
 *   16:LOI 74:28、分離 96:13:31、登月 104:29:35、起飛 175:32、TEI 200:22、濺落 265:51:05。阿波羅 10、14、16 的 TLI 時刻沒有查到,採約 2.5 小時(各任務實際約在 2.5~2.8 小時之間)。 */
(function () {
  const H = (h) => +(h / 24).toFixed(4), pad = (n) => (n === 10 ? [28.6272, -80.6208, '甘迺迪太空中心 39B', 'Kennedy LC-39B'] : [28.6083, -80.6041, '甘迺迪太空中心 39A', 'Kennedy LC-39A']);
  const mk = (tag, n, nz, ne, launch, tliH, loiH, undH, landH, liftH, dockH, teiH, splH, site, extra) => {
    const c = { name: [nz, ne], veh: 'saturn5', pad: pad(n), launch, mode: landH ? 'land' : 'orbit', src: J_SRC.afj, tli: H(tliH), loi: H(loiH), tei: H(teiH), splash: H(splH), approx: tliH === 2.5, ev: [] };
    if (landH) { c.undock = H(undH); c.land = H(landH); c.liftoff = H(liftH); c.dock = H(dockH); c.site = site; }
    const e = c.ev, tliTxt = (m) => `TLI 點火(MET ${m}):S-IVB 第二次點火,把${nz}送上奔月軌道`, tliEn = (m) => `TLI burn (MET ${m}): the S-IVB reignites and sends ${ne} toward the Moon`;
    const mt = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
    e.push({ d: H(tliH), k: 'tli', view: 'earth', zh: tliTxt(mt(tliH)) + (c.approx ? '(時刻為約略值)' : ''), en: tliEn(mt(tliH)) + (c.approx ? ' (time approximate)' : '') });
    e.push({ d: H(loiH), k: 'loi', view: 'moon', zh: `LOI 入月軌道(MET ${mt(loiH)}):在月球背面點火減速,被月球重力捕獲`, en: `Lunar orbit insertion (MET ${mt(loiH)}): a braking burn behind the Moon` });
    if (extra.undock) e.push({ d: H(undH), k: 'undock', view: 'moon', zh: extra.undock[0], en: extra.undock[1] });
    if (landH) {
      e.push({ d: H(landH), k: 'land', view: 'site', zh: extra.land[0], en: extra.land[1] });
      e.push({ d: H(liftH), k: 'liftoff', view: 'site', zh: extra.lift[0], en: extra.lift[1] });
      e.push({ d: H(dockH), k: 'dock', view: 'moon', zh: '登月艙上升段在軌道上與指揮艙會合對接', en: 'The ascent stage rendezvouses and docks with the command module in lunar orbit' });
    } else e.push({ d: H(dockH), k: 'dock', view: 'moon', zh: extra.dock[0], en: extra.dock[1] });
    e.push({ d: H(teiH), k: 'tei', view: 'moon', zh: `TEI 返航點火(MET ${mt(teiH)}):在月球背面點火離開月球軌道`, en: `Trans-Earth injection (MET ${mt(teiH)}): a burn behind the Moon sends the ship home` });
    e.push({ d: H(splH), k: 'splash', view: 'earth', zh: extra.splash[0], en: extra.splash[1] });
    JRN_CFG[tag] = c;
  };
  mk('1969-043', 10, '阿波羅 10 號', 'Apollo 10', '1969-05-18T16:49:00Z', 2.5, 75.9317, 98.1992, 0, 0, 106.3667, 137.6539, 192.0564, null, {
    undock: ['登月艙「史努比」與指揮艙「查理布朗」分離(MET 98:12):史塔福與塞爾南駕登月艙下降到離月面約 14.4 公里,是登月前的完整「彩排」,但刻意不降落', 'Snoopy separates from Charlie Brown (MET 98:12): Stafford and Cernan fly the LM down to ~14.4 km above the surface — a full dress rehearsal that deliberately stops short of landing'],
    dock: ['登月艙上升段與指揮艙會合對接(MET 106:22)。這次演練驗證了登月艙在月球軌道的操作,為阿波羅 11 號鋪路', 'The ascent stage docks with the command module (MET 106:22), proving lunar-orbit LM operations for Apollo 11'],
    splash: ['再入與濺落太平洋(MET 192:03,5/26 16:52 UTC):再入速度約 11.1 公里/秒,是載人太空船至今的最高速度紀錄', 'Re-entry and Pacific splashdown (MET 192:03, 26 May 16:52 UTC): at ~11.1 km/s it set the speed record for a crewed vehicle']
  });
  mk('1969-099', 39, '阿波羅 12 號', 'Apollo 12', '1969-11-14T16:22:00Z', 2.7897, 83.4239, 107.9006, 110.5434, 143.0633, 145.6056, 172.4547, 244.6070, [-3.0124, -23.4216, '風暴洋(近測量員 3 號)', 'Ocean of Storms (near Surveyor 3)'], {
    undock: ['登月艙「無畏號」與指揮艙「洋基快艇號」分離(MET 107:54),戈登留在軌道上', 'Intrepid separates from Yankee Clipper (MET 107:54); Gordon stays in orbit'],
    land: ['著陸風暴洋(MET 110:33,11/19 06:54 UTC):康拉德與比恩精準降落在測量員 3 號探測器約 180 公尺處,後來帶回它的零件檢查在月面待了兩年半的變化', 'Touchdown in the Ocean of Storms (MET 110:33, 19 Nov 06:54 UTC): Conrad and Bean land ~180 m from Surveyor 3 and later bring parts of it home'],
    lift: ['上升段離開月面(MET 143:04):兩次出艙共約 7 小時 45 分', 'The ascent stage lifts off (MET 143:04) after two moonwalks totalling 7 h 45 min'],
    splash: ['再入與濺落太平洋(MET 244:36,11/24 20:58 UTC)', 'Re-entry and Pacific splashdown (MET 244:36, 24 Nov 20:58 UTC)']
  });
  mk('1971-008', 39, '阿波羅 14 號', 'Apollo 14', '1971-01-31T21:03:02Z', 2.5, 81.9447, 103.7947, 108.2525, 141.7611, 143.5472, 148.6006, 217.0328, [-3.6453, -17.4714, '弗拉毛羅高地', 'Fra Mauro highlands'], {
    undock: ['登月艙「安塔瑞斯號」與指揮艙「小鷹號」分離,魯薩留在軌道上', 'Antares separates from Kitty Hawk; Roosa stays in orbit'],
    land: ['著陸弗拉毛羅(MET 108:15,2/5 09:18 UTC):原本是阿波羅 13 號的目標。謝巴德與米契爾在此完成兩次出艙', 'Touchdown at Fra Mauro (MET 108:15, 5 Feb 09:18 UTC), the original Apollo 13 target; Shepard and Mitchell make two moonwalks'],
    lift: ['上升段離開月面(MET 141:46):謝巴德在月面揮了兩桿高爾夫球', 'The ascent stage lifts off (MET 141:46); Shepard had famously hit two golf balls on the surface'],
    splash: ['再入與濺落太平洋(MET 217:02,2/9 21:05 UTC)', 'Re-entry and Pacific splashdown (MET 217:02, 9 Feb 21:05 UTC)']
  });
  mk('1971-063', 39, '阿波羅 15 號', 'Apollo 15', '1971-07-26T13:34:00Z', 2.8341, 78.5297, 100.6545, 104.7081, 171.6231, 173.6070, 223.8125, 295.1983, [26.1322, 3.6339, '哈德利-亞平寧(哈德利溪谷旁)', 'Hadley–Apennine (beside Hadley Rille)'], {
    undock: ['登月艙「獵鷹號」與指揮艙「奮進號」分離,沃登留在軌道上', 'Falcon separates from Endeavour; Worden stays in orbit'],
    land: ['著陸哈德利平原(MET 104:42,7/30 22:16 UTC):斯科特與歐文第一次使用月球車,三次出艙共約 18.5 小時,帶回「創世紀石」', 'Touchdown on the Hadley plain (MET 104:42, 30 Jul 22:16 UTC): Scott and Irwin use the first lunar rover and bring back the "Genesis Rock"'],
    lift: ['上升段離開月面(MET 171:37):在月面停留約 67 小時', 'The ascent stage lifts off (MET 171:37) after ~67 h on the surface'],
    splash: ['再入與濺落太平洋(MET 295:12,8/7 20:46 UTC)', 'Re-entry and Pacific splashdown (MET 295:12, 7 Aug 20:46 UTC)']
  });
  mk('1972-031', 39, '阿波羅 16 號', 'Apollo 16', '1972-04-16T17:54:00Z', 2.5, 74.4742, 96.2253, 104.4931, 175.5297, 177.6883, 200.3592, 265.8514, [-8.973, 15.5002, '笛卡兒高地', 'Descartes highlands'], {
    undock: ['登月艙「獵戶座號」與指揮艙「卡斯帕號」分離,馬丁利留在軌道上', 'Orion separates from Casper; Mattingly stays in orbit'],
    land: ['著陸笛卡兒高地(MET 104:30,4/21 02:23 UTC):約翰·楊與杜克是第一次降落在月球高地,三次出艙共約 20 小時', 'Touchdown in the Descartes highlands (MET 104:30, 21 Apr 02:23 UTC): Young and Duke make the first landing in the lunar highlands, with ~20 h of moonwalks'],
    lift: ['上升段離開月面(MET 175:32):在月面停留約 71 小時', 'The ascent stage lifts off (MET 175:32) after ~71 h on the surface'],
    splash: ['再入與濺落太平洋(MET 265:51,4/27 19:45 UTC)', 'Re-entry and Pacific splashdown (MET 265:51, 27 Apr 19:45 UTC)']
  });
})();
Object.values(JRN_CFG).forEach((c) => { c.ev.sort((a, b) => a.d - b.d); });

/* ---------- 資料 ---------- */
function jrnLoad() {
  return (JRN.loading = JRN.loading || fetch('data/journey/lunar.json').then((r) => r.json()).then((j) => { JRN.data = j; }).catch((e) => { console.warn('旅程資料載入失敗', e); JRN.loading = null; }));
}
const jrnHas = (tag) => !!JRN_CFG[tag];
function jrnInfoHtml(m) {
  const c = JRN_CFG[m.launch_tag]; if (!c) return '';
  return `<div class="sol-sub">${L('載人往返動畫', 'Crewed round-trip animation')}</div><button class="sol-cta" id="jrnPlay">${ic('play')}${L('從發射台到濺落:完整旅程', 'Pad to splashdown: full journey')}</button><div class="sol-src">${L('發射升空 → 奔月 → 月球 → 返航濺落;事件時刻取自 NASA 公開時間表,軌跡為物理推算的示意軌跡(非實際星曆),發射與登月畫面為示意動畫。', 'Launch → translunar coast → the Moon → return and splashdown. Event times come from NASA public timelines; trajectories are physics-based schematic reconstructions (not real ephemerides); launch and landing visuals are illustrative.')}${c.planned ? ' ' + L('此任務為「計畫時程」。', 'This mission uses the planned timeline.') : ''}</div>`;
}
function jrnBind(ex, s) { const b = ex.querySelector('#jrnPlay'); if (b) b.onclick = () => jrnStart(s.k); }

/* ---------- 軌跡組裝 ---------- */
const J_ez = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
function jrnBaseAt(t) {   // 自由返回基準軌跡(從 TLI 起算的天數 → 地心旋轉系 km)
  const P = JRN.data.freereturn.path; let lo = 0, hi = P.length - 1;
  if (t <= P[0][0]) return [P[0][1], P[0][2]]; if (t >= P[hi][0]) return [P[hi][1], P[hi][2]];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][0] <= t) lo = m; else hi = m; }
  const f = (t - P[lo][0]) / (P[hi][0] - P[lo][0]);
  return [P[lo][1] + (P[hi][1] - P[lo][1]) * f, P[lo][2] + (P[hi][2] - P[lo][2]) * f];
}
function jrnBuild(tag) {
  const c = JRN_CFG[tag], F = JRN.data.freereturn, tP = F.peri_day, endBase = F.path[F.path.length - 1][0];
  const th = F.theta_rad, tIns = 0.0085;
  const sweep = 2 * Math.PI * Math.min(2.5, (c.tli - tIns) / 0.0615), thIns = th - sweep;   // 停泊軌道:最多畫 2.5 圈(阿提米絲 2 號實際是約 24 小時的高橢圓軌道,這裡簡化)
    // 停泊軌道繞圈角度
  const tPer = c.loi || c.flyby, so = (tPer - c.tli) / tP;
  const pm = jrnBaseAt(tP), pv = (() => { const a = jrnBaseAt(tP - 0.001), b = jrnBaseAt(tP + 0.001); return [b[0] - a[0], b[1] - a[1]]; })();
  const rel0 = [pm[0] - J_LM, pm[1]], rM = Math.hypot(rel0[0], rel0[1]), a0 = Math.atan2(rel0[1], rel0[0]), sense = Math.sign(rel0[0] * pv[1] - rel0[1] * pv[0]) || 1;
  const pieces = [];
  pieces.push({ t0: tIns, t1: c.tli, f: (t) => { const a = thIns + sweep * (t - tIns) / (c.tli - tIns); return [J_LEO * Math.cos(a), J_LEO * Math.sin(a)]; } });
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
    const D = JRN.data.dro.path, per = JRN.data.dro.period_day, tIn = c.droIn, tOut = c.droOut, bez = (p0, p1, p2, p3, u) => { const v = 1 - u; return [0, 1].map((k) => v * v * v * p0[k] + 3 * v * v * u * p1[k] + 3 * v * u * u * p2[k] + u * u * u * p3[k]); };
    const droAt = (ph) => { ph = ((ph % 1) + 1) % 1; const f = ph * (D.length - 1), i = Math.min(D.length - 2, Math.floor(f)), g = f - i; return [D[i][1] + (D[i + 1][1] - D[i][1]) * g, D[i][2] + (D[i + 1][2] - D[i][2]) * g]; };
    const tA = c.flyby + 0.0, tB = tIn - 1.6;   // 近月點 → 進 DRO:用貝茲曲線平滑銜接(示意)
    const pa = [pm[0] - J_LM, pm[1]];
    pieces.length = 2; pieces[1] = { t0: c.tli, t1: c.flyby, f: (t) => jrnBaseAt((t - c.tli) / so) };
    const d0 = droAt(0), dEnd = droAt((tOut - tIn) / per), vA = [pv[0] * 1.5, pv[1] * 1.5];
    pieces.push({ t0: c.flyby, t1: tIn, f: (t) => { const u = J_ez((t - c.flyby) / (tIn - c.flyby)), q = bez(pa, [pa[0] + vA[0] * 30, pa[1] + vA[1] * 30], [d0[0], d0[1] + 90000], d0, u); return [J_LM + q[0], q[1]]; } });
    pieces.push({ t0: tIn, t1: tOut, f: (t) => { const q = droAt((t - tIn) / per); return [J_LM + q[0], q[1]]; } });
    const rv = (() => { const a = jrnBaseAt(tP + (endBase - tP) * 0.02), b = jrnBaseAt(tP + (endBase - tP) * 0.0); return [a[0] - b[0], a[1] - b[1]]; })(), r0 = [jrnBaseAt(tP + 0.12)[0] - J_LM, jrnBaseAt(tP + 0.12)[1]];
    pieces.push({ t0: tOut, t1: c.retFly, f: (t) => { const u = J_ez((t - tOut) / (c.retFly - tOut)), q = bez(dEnd, [dEnd[0] - 0, dEnd[1] - 90000], [r0[0] + 40000, r0[1] + 80000], [pm[0] - J_LM, pm[1]], u); return [J_LM + q[0], q[1]]; } });
    tRet = c.retFly;
  } else if (c.mode === 'fly') { tRet = c.flyby; }
  const sr = (c.splash - tRet) / (endBase - tP);
  pieces.push({ t0: tRet, t1: c.splash, f: (t) => jrnBaseAt(tP + (t - tRet) / sr) });
  return { c, pieces, th, thIns, tIns, sweep, lm: lmInfo, a0, sense, rM, endBase, tP };
}
function jrnPos(B, t) {   // 太空船(指揮艙)位置:地心旋轉系 km
  const p = B.pieces; let q = p[p.length - 1];
  for (const x of p) if (t <= x.t1) { q = x; break; }
  return q.f(Math.min(Math.max(t, q.t0), q.t1));
}
function jrnLmPos(B, t) {   // 登月艙位置(只有 land 任務,分離到對接之間);其餘回傳 null。回傳 [x,y,z]
  const c = B.c; if (!B.lm || t < c.undock || t > c.dock) return null;
  const L = B.lm, M = [J_LM, 0, 0], orbR = B.rM, dirAt = (A, la) => [Math.cos(A) * Math.cos(la), Math.sin(A) * Math.cos(la), Math.sin(la)];
  const csmA = (tt) => { const p = jrnPos(B, tt); return Math.atan2(p[1], p[0] - J_LM); };
  const wrapTo = (d, s) => { d *= s; d = ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return d * s; };
  let A, la, r;
  if (t < c.land) {
    const u = (t - c.undock) / (c.land - c.undock), A0 = csmA(c.undock), dA = wrapTo(L.aSite - A0, B.sense) + B.sense * 2 * Math.PI;
    const e = J_ez(u); A = A0 + dA * e; la = L.lat * e; r = J_RM + (orbR - J_RM) * Math.pow(1 - e, 2.2);
  } else if (t < c.liftoff) { A = L.aSite; la = L.lat; r = J_RM; }
  else {
    const u = (t - c.liftoff) / (c.dock - c.liftoff), A1 = csmA(c.dock), dA = wrapTo(A1 - L.aSite, B.sense) + B.sense * 2 * Math.PI, e = J_ez(u);
    A = L.aSite + dA * e; la = L.lat * (1 - e); r = J_RM + (orbR - J_RM) * Math.pow(e, 0.6);
  }
  const d = dirAt(A, la); return [M[0] + d[0] * r, M[1] + d[1] * r, M[2] + d[2] * r];
}

/* ---------- 場景 ---------- */
function jrnTex(file) { const t = new THREE.TextureLoader().load('assets/planets/' + file); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function jrnSprite(color, size) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, color); gr.addColorStop(0.25, color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, blending: THREE.AdditiveBlending }));
  m.scale.set(size, size, 1); m.renderOrder = 10; return m;
}
function jrnRegolith() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#8c8984'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const v = 100 + Math.random() * 90 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 8},0.35)`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  for (let i = 0; i < 40; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 4 + Math.random() * 22; const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r); gr.addColorStop(0, 'rgba(60,58,55,0.55)'); gr.addColorStop(0.8, 'rgba(60,58,55,0.2)'); gr.addColorStop(1, 'rgba(200,198,190,0.0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(160, 160); t.anisotropy = 8; return t;
}
const jm = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.6, metalness: 0.15 }, o));
function jrnRocket(kind) {
  if (typeof kind === 'object') return jrnRocketGen(kind);   // 單位 km(1 m = 0.001 km),原點在底部中心,+Y 為機頭方向;回傳 {g, parts, len, flame}
  const g = new THREE.Group(), parts = {}, m = 0.001, cyl = (r, h, mat, y, seg = 24) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r * m, r * m, h * m, seg), mat); x.position.y = (y + h / 2) * m; return x; };
  const white = jm({ color: 0xf2f2f0, roughness: 0.5 }), black = jm({ color: 0x151515 }), orange = jm({ color: 0xc9772e, roughness: 0.8 }), silver = jm({ color: 0xbfc4c9, metalness: 0.4 }), grey = jm({ color: 0x9a9fa6 });
  if (kind === 'saturn5') {
    const s1 = new THREE.Group(); s1.add(cyl(5.05, 42, white, 0)); const b1 = cyl(5.06, 6, black, 6), b2 = cyl(5.06, 6, black, 24); s1.add(b1, b2);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.6 * m, 9 * m, 6 * m), black); const a = i * Math.PI / 2 + Math.PI / 4; f.position.set(Math.cos(a) * 6.4 * m, 4.5 * m, Math.sin(a) * 6.4 * m); f.rotation.y = -a; s1.add(f); }
    const s2 = new THREE.Group(); s2.add(cyl(5.05, 24.8, white, 42)); const s3 = new THREE.Group(); s3.add(cyl(3.3, 17.8, white, 66.8, 20));
    const csm = new THREE.Group(); csm.add(cyl(2.0, 7.5, silver, 84.6, 16)); const cm = new THREE.Mesh(new THREE.ConeGeometry(2 * m, 3.5 * m, 16), grey); cm.position.y = (92.1 + 1.75) * m; csm.add(cm);
    const tower = new THREE.Group(); tower.add(cyl(0.35, 8, black, 95.6, 8)); const tc = new THREE.Mesh(new THREE.ConeGeometry(0.7 * m, 3 * m, 12), orange); tc.position.y = 105.1 * m; tower.add(tc);
    g.add(s1, s2, s3, csm, tower); Object.assign(parts, { s1, s2, s3, tower }); return { g, parts, len: 110.6, flame: [5.0, 38] };
  }
  const core = new THREE.Group(); core.add(cyl(4.2, 65, orange, 0, 28)); for (const sx of [-1, 1]) { const b = new THREE.Group(); b.add(cyl(1.85, 47, white, 0, 20)); const nose = new THREE.Mesh(new THREE.ConeGeometry(1.85 * m, 7 * m, 20), white); nose.position.y = 50.5 * m; b.add(nose); b.position.x = sx * 6.2 * m; g.add(b); parts['srb' + (sx > 0 ? 'R' : 'L')] = b; }
  const icps = new THREE.Group(); icps.add(cyl(2.5, 13.7, jm({ color: 0xe9e4d8 }), 65, 20)); const orion = new THREE.Group(); orion.add(cyl(2.4, 4, silver, 78.7, 16)); const oc = new THREE.Mesh(new THREE.ConeGeometry(2.4 * m, 3.3 * m, 16), grey); oc.position.y = (82.7 + 1.65) * m; orion.add(oc);
  const tower = new THREE.Group(); tower.add(cyl(0.35, 9, black, 86, 8)); const tc = new THREE.Mesh(new THREE.ConeGeometry(0.7 * m, 3 * m, 12), white); tc.position.y = 96.5 * m; tower.add(tc);
  g.add(core, icps, orion, tower); Object.assign(parts, { core, icps, tower }); return { g, parts, len: 98, flame: [4.2, 35] };
}
function jrnRocketGen(sp) {   // 一般任務的示意火箭:核心級 + 上節 + 整流罩 + 成對助推器(外形依國家 / 年代挑選,非實際使用的火箭)
  const g = new THREE.Group(), parts = {}, m = 0.001, cyl = (r, h, mat, y, seg = 20) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r * m, r * m, h * m, seg), mat); x.position.y = (y + h / 2) * m; return x; };
  const body = jm({ color: sp.col[0], roughness: 0.55 }), accent = jm({ color: sp.col[1], roughness: 0.6 }), dark = jm({ color: 0x1c1c1e });
  const core = new THREE.Group(); core.add(cyl(sp.coreR, sp.coreH, body, 0), cyl(sp.coreR * 1.01, 3, accent, sp.coreH * 0.55), cyl(sp.coreR * 1.01, 2, dark, 3));
  const up = new THREE.Group(), uh = sp.coreH * 0.32; up.add(cyl(sp.coreR * 0.78, uh, body, sp.coreH));
  const fr = sp.fairR, fh = sp.fairH, tower = new THREE.Group(); tower.add(cyl(fr, fh, jm({ color: sp.col[2], roughness: 0.45 }), sp.coreH + uh));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(fr * m, fr * 2.2 * m, 20), jm({ color: sp.col[2], roughness: 0.45 })); nose.position.y = (sp.coreH + uh + fh + fr * 1.1) * m; tower.add(nose);
  const L2 = new THREE.Group(), R2 = new THREE.Group();
  for (let i = 0; i < sp.n; i++) {
    const a = (i / sp.n) * Math.PI * 2 + Math.PI / 4, b = new THREE.Group(); b.add(cyl(sp.bR, sp.bH, i % 2 ? body : accent, 0, 16)); const bn = new THREE.Mesh(new THREE.ConeGeometry(sp.bR * m, sp.bR * 2.4 * m, 16), dark); bn.position.y = (sp.bH + sp.bR * 1.2) * m; b.add(bn);
    b.position.set(Math.cos(a) * (sp.coreR + sp.bR) * m, 0, Math.sin(a) * (sp.coreR + sp.bR) * m); (i % 2 ? R2 : L2).add(b);
  }
  g.add(core, up, tower, L2, R2); Object.assign(parts, { core, tower, srbL: L2, srbR: R2 });
  return { g, parts, len: sp.coreH + uh + fh + fr * 2.2, flame: [sp.coreR * 0.95, sp.coreH * 1.15] };
}
const JRN_SITES = {   // 代表性發射場(依國家推定,不一定是該次實際發射場)
  US: [28.5729, -80.6490, '卡納維爾角(美國)', 'Cape Canaveral (USA)'], SU: [45.9200, 63.3420, '拜科努爾(蘇聯 / 俄羅斯)', 'Baikonur (USSR / Russia)'], RU: [45.9200, 63.3420, '拜科努爾(俄羅斯)', 'Baikonur (Russia)'],
  CN: [28.2460, 102.0270, '西昌(中國)', 'Xichang (China)'], CN2: [19.6140, 110.9510, '文昌(中國)', 'Wenchang (China)'], J: [30.4000, 130.9700, '種子島(日本)', 'Tanegashima (Japan)'], J2: [31.2510, 131.0820, '內之浦(日本)', 'Uchinoura (Japan)'],
  EU: [5.2390, -52.7750, '庫魯(歐洲)', 'Kourou (Europe)'], IN: [13.7200, 80.2300, '斯里赫里戈達(印度)', 'Sriharikota (India)'] };
function jrnProSpec(m) {
  const st = m.state, y = +String(m.launch).slice(0, 4);
  if (st === 'SU' || st === 'RU') return { site: JRN_SITES[st], sp: { coreR: 1.4, coreH: 27, n: 4, bR: 1.1, bH: 19, fairR: 1.6, fairH: 6, col: [0xd8dcd5, 0x4b6f55, 0xc9cdc6] }, tmeco: 530 };
  if (st === 'CN') return { site: y < 2016 ? JRN_SITES.CN : JRN_SITES.CN2, sp: { coreR: 1.7, coreH: 33, n: 4, bR: 0.75, bH: 15, fairR: 2.0, fairH: 8, col: [0xf1f1ee, 0xc0392b, 0xf1f1ee] }, tmeco: 560 };
  if (st === 'J') return { site: y < 2000 ? JRN_SITES.J2 : JRN_SITES.J, sp: { coreR: 2.0, coreH: 34, n: 2, bR: 0.75, bH: 15, fairR: 2.1, fairH: 9, col: [0xf3f3f1, 0xd0531f, 0xf3f3f1] }, tmeco: 560 };
  if (st === 'IN') return { site: JRN_SITES.IN, sp: { coreR: 1.4, coreH: 30, n: 4, bR: 0.5, bH: 12, fairR: 1.6, fairH: 6, col: [0xf3f1ea, 0xe07b24, 0xf3f1ea] }, tmeco: 600 };
  if (st === 'I-ESA' || st === 'I-ESRO' || st === 'D' || st === 'UAE' || st === 'KR' || st === 'IL') {
    const eu = st === 'I-ESA' && y >= 1979;
    return { site: eu ? JRN_SITES.EU : JRN_SITES.US, sp: eu ? { coreR: 2.7, coreH: 29, n: 2, bR: 1.5, bH: 31, fairR: 2.7, fairH: 14, col: [0xf3f3f1, 0x2b5f9e, 0xf3f3f1] } : { coreR: 1.4, coreH: 28, n: 2, bR: 0.6, bH: 14, fairR: 1.5, fairH: 6, col: [0xf3f3f1, 0x2b5f9e, 0xdadada] }, tmeco: 570 };
  }
  const modern = y >= 2000;   // 美國
  return { site: JRN_SITES.US, sp: modern ? { coreR: 1.8, coreH: 33, n: 2, bR: 0.78, bH: 20, fairR: 2.6, fairH: 11, col: [0xf3f3f1, 0x2f4a7a, 0xf3f3f1] } : { coreR: 1.4, coreH: 29, n: 2, bR: 0.6, bH: 16, fairR: 1.6, fairH: 6, col: [0xe8e6df, 0x8a3b24, 0xe8e6df] }, tmeco: 600 };
}
function jrnProStart(m, after) {   // 一般任務的發射序幕:代表性火箭 + 發射場,演完呼叫 after()
  const ps = jrnProSpec(m), tag = 'pro:' + m.launch_tag, base = JRN_CFG['1969-059'];
  JRN_CFG[tag] = { name: [(m.name_zh || m.name) + ' · 發射序幕', m.name + ' · Launch prologue'], veh: 'generic', vehSpec: ps.sp, pad: ps.site, base: '1969-059', splash: base.splash, tli: base.tli, ev: [], mode: 'prologue', dur: 13, tmeco: ps.tmeco, after, src: null,
    note: ['示意動畫:' + m.launch + ' 發射。火箭外形與發射場是依國家與年代挑選的「代表性」畫面,並非這次任務實際使用的火箭;上升時間已壓縮。', 'Illustrative: ' + m.launch + ' launch. The rocket and launch site are representative picks by country and era, not necessarily the vehicle actually used; ascent time is compressed.'] };
  jrnStart(tag);
}
function jrnFlame() {
  const g = new THREE.Group();
  for (const [r, op, col] of [[1, 0.35, 0xff9a3c], [0.62, 0.6, 0xffd08a], [0.3, 0.9, 0xffffff]]) {
    const geo = new THREE.ConeGeometry(r, 1, 18, 1, true); geo.translate(0, -0.5, 0);   // 尖端朝 −Y(向下),底面在原點
    g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  }
  g.frustumCulled = false; return g;
}
function jrnLM() {   // 登月艙(示意):金色下降段 + 灰色上升段 + 四條腳
  const g = new THREE.Group(), m = 0.001, gold = jm({ color: 0xd2a82a, emissive: 0x2a1f04, metalness: 0.2 }), grey = jm({ color: 0xb8bcc2, emissive: 0x16181a });
  const desc = new THREE.Mesh(new THREE.CylinderGeometry(2.1 * m, 2.1 * m, 1.7 * m, 8), gold); desc.position.y = 2.3 * m;
  const asc = new THREE.Mesh(new THREE.BoxGeometry(2.8 * m, 2.6 * m, 2.8 * m), grey); asc.position.y = 4.4 * m;
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.6 * m, 1.1 * m, 12), grey); bell.position.y = 0.95 * m; bell.rotation.x = Math.PI;
  g.add(desc, asc, bell);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * m, 0.1 * m, 3.4 * m, 6), grey), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * m, 0.45 * m, 0.08 * m, 12), grey);
    leg.position.set(Math.cos(a) * 2.5 * m, 1.55 * m, Math.sin(a) * 2.5 * m); leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); foot.position.set(Math.cos(a) * 3.3 * m, 0.05 * m, Math.sin(a) * 3.3 * m); g.add(leg, foot); }
  g.userData.asc = asc; return g;
}
function jrnCapsule() {   // 指揮艙 / 獵戶座(示意):錐形艙 + 服務艙 + 噴嘴
  const g = new THREE.Group(), m = 0.001, silver = jm({ color: 0xc8ccd2, metalness: 0.35 }), dark = jm({ color: 0x555a60 });
  const cm = new THREE.Mesh(new THREE.ConeGeometry(1.95 * m, 3.4 * m, 20), dark); cm.position.y = 6.6 * m;
  const sm = new THREE.Mesh(new THREE.CylinderGeometry(1.95 * m, 1.95 * m, 5.5 * m, 20), silver); sm.position.y = 2.15 * m;
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.9 * m, 2.4 * m, 14), dark); bell.rotation.x = Math.PI; bell.position.y = -1.5 * m;
  g.add(cm, sm, bell); return g;
}
function jrnInit() {
  if (JRN.S && JRN.S.scene) return;
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 3.1), amb = new THREE.AmbientLight(0x8fa0c0, 0.35);
  sun.position.set(0.25, -0.8, 0.55).multiplyScalar(1e5); scene.add(sun, amb);
  const earthMat = jm({ map: jrnTex('earth_4k.jpg'), roughness: 1, metalness: 0, emissive: 0x050a14 }), earth = new THREE.Mesh(new THREE.SphereGeometry(J_RE, 512, 256), earthMat);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(J_RE * 1.018, 96, 64), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vP=mv.xyz; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vP; void main(){ float k=pow(clamp(0.72-dot(vN,normalize(-vP)),0.,1.),3.2); gl_FragColor=vec4(0.35,0.62,1.0,1.0)*k*1.6; }' }));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(J_RM, 256, 128), jm({ map: jrnTex('moon_4k.jpg'), roughness: 1, metalness: 0 })); moon.position.set(J_LM, 0, 0);
  moon.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  const patch = new THREE.Mesh(new THREE.CircleGeometry(60, 64), jm({ map: jrnRegolith(), roughness: 1, metalness: 0 })); patch.visible = false;   // 登月點附近的平坦地面(球面太粗,近看會穿幫)
  const pad = new THREE.Mesh(new THREE.CircleGeometry(8, 48), jm({ color: 0x4d5148, roughness: 1, metalness: 0 })); pad.visible = false;   // 發射場地面
  const starGeo = new THREE.BufferGeometry(), sp = new Float32Array(3600 * 3);
  for (let i = 0; i < 3600; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.2832, r = Math.sqrt(1 - u * u), R = 4e7; sp[i * 3] = r * Math.cos(a) * R; sp[i * 3 + 1] = r * Math.sin(a) * R; sp[i * 3 + 2] = u * R; }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 1, depthWrite: false, fog: false })); stars.frustumCulled = false;
  scene.add(earth, glow, moon, patch, pad, stars);
  const ghost = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x7fa6e0, transparent: true, opacity: 0.55, depthWrite: false })), trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, depthWrite: false }));
  ghost.frustumCulled = trail.frustumCulled = false; scene.add(ghost, trail);
  const craft = jrnCapsule(), lm = jrnLM(), craftDot = jrnSprite('rgba(255,236,170,1)', 0.028), lmDot = jrnSprite('rgba(255,170,90,1)', 0.024), burn = jrnFlame();
  craft.visible = lm.visible = false; burn.visible = false; scene.add(craft, lm, craftDot, lmDot, burn);
  const cam = SOL.cam; JRN.S = { scene, sun, amb, earth, glow, moon, patch, pad, stars, ghost, trail, craft, lm, craftDot, lmDot, burn, cam0: { fov: cam.fov, up: cam.up.clone() } };
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; { const g = sc.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const smoke = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xdddddd, map: new THREE.CanvasTexture(sc), size: 0.06, transparent: true, opacity: 0.4, depthWrite: false, alphaTest: 0.02 })); smoke.frustumCulled = false; scene.add(smoke); JRN.S.smoke = smoke; JRN.S.smokePts = [];
  const labs = document.createElement('div'); labs.className = 'jrn-labs jrn-ui'; SOL.el.appendChild(labs); JRN.S.labs = labs;
}

/* ---------- 流程 ---------- */
function jrnPlace(S, c, B) {   // 依發射場與入軌角度擺好地球方位、發射台
  const aS = B.thIns - 0.3, Sv = new THREE.Vector3(Math.cos(aS), Math.sin(aS), 0), lat = c.pad[0] * Math.PI / 180, lon = c.pad[1] * Math.PI / 180;
  const loc = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)), q1 = new THREE.Quaternion().setFromUnitVectors(loc, Sv);
  const n = new THREE.Vector3(0, 1, 0).applyQuaternion(q1); n.addScaledVector(Sv, -n.dot(Sv)); const nt = new THREE.Vector3(0, 0, 1);
  const ang = Math.atan2(Sv.dot(new THREE.Vector3().crossVectors(n, nt)), n.dot(nt)), q2 = new THREE.Quaternion().setFromAxisAngle(Sv, ang);
  S.earth.quaternion.copy(q2.multiply(q1)); S.glow.quaternion.copy(S.earth.quaternion);
  S.aS = aS; S.site = Sv.clone().multiplyScalar(J_RE);
  const up = Sv.clone(), east = new THREE.Vector3(-Math.sin(aS), Math.cos(aS), 0), zq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
  S.pad.position.copy(S.site).addScaledVector(up, 0.0005); S.pad.quaternion.copy(zq); S.up = up; S.east = east;
}
function jrnStart(tag) {
  const c = JRN_CFG[tag]; if (!c || typeof THREE === 'undefined' || !SOL.ready) return;
  jrnLoad().then(() => {
    if (!JRN.data) { setStatus(L('旅程資料載入失敗', 'Failed to load journey data'), 5000); return; }
    if (typeof evStop === 'function') evStop(false);
    if (typeof S5 !== 'undefined' && S5.hist) solHistStop(false);
    if (typeof FREE !== 'undefined' && FREE.on && typeof solFreeToggle === 'function') solFreeToggle(false);
    jrnInit(); const S = JRN.S, B = jrnBuild(c.base || tag);
    S.tag = tag; S.B = B; S.c = c; jrnPlace(S, c, B);
    const NPT = 1400, arr = new Float32Array(NPT * 3), t0 = B.tIns, t1 = c.splash; S.full = arr; S.NPT = NPT; S.tt = new Float32Array(NPT);
    for (let i = 0; i < NPT; i++) { const t = t0 + (t1 - t0) * (i / (NPT - 1)), p = jrnPos(B, t); arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = 0; S.tt[i] = t; }
    S.ghost.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3)); S.ghost.geometry.setDrawRange(0, NPT);
    S.trail.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3)); S.trail.geometry.setDrawRange(0, 0);
    S.ghost.geometry.computeBoundingSphere();
    S.stage = 'launch'; S.u = 0; S.met = 0; S.hold = 0; S.i = 0; S.paused = false; S.done = false; S.az = -0.9; S.el = 0.28; S.user = { az: 0, el: 0, zoom: 1, until: 0 }; S.smokePts = []; S.stageFx = {}; S.fb = 0;
    S.cam = { tx: S.site.x, ty: S.site.y, tz: S.site.z, dist: 0.5 }; S.rocket = null;
    S.dur = c.dur || (c.veh === 'sls' ? 15 : 17); S.tmeco = c.tmeco || (c.veh === 'sls' ? 498 : 700);
    jrnMountRocket(S, c);
    JRN.on = true; SOL.el.classList.add('jrn-on'); SOL.scene.visible = false;
    if (typeof solTheatreSync === 'function') solTheatreSync();
    SOL.cam.up.set(0, 0, 1); SOL.cam.fov = 50; SOL.cam.updateProjectionMatrix();
    jrnBar(); jrnBarUpdate(true); jrnHooks(true);
    jrnShow({ t: 'T+0:00', zh: '點火升空:' + c.pad[2] + '。畫面為示意動畫,火箭外形與比例依公開資料、上升時間壓縮。', en: 'Liftoff from ' + c.pad[3] + '. Illustrative animation — rocket shape and proportions follow public data; ascent time is compressed.' }, false);
    setStatus(L('▶ 旅程劇場:拖曳旋轉視角、滾輪縮放;⏭ 跳到下一個事件,✕ 離開', '▶ Journey theatre — drag to orbit, wheel to zoom; ⏭ skips to the next event, ✕ exits'), 7000);
  });
}
function jrnMountRocket(S, c) {
  if (S.rocket) S.scene.remove(S.rocket.g);
  if (S.flame) S.scene.remove(S.flame);
  (S.debris || []).forEach((d) => S.scene.remove(d.m)); S.debris = [];
  const R = jrnRocket(c.vehSpec || c.veh); S.rocket = R; S.scene.add(R.g);
  S.flame = jrnFlame(); S.scene.add(S.flame);
  S.stageFx = { sep1: false, sepT: false, sep2: false };
}
function jrnStop(silent) {
  if (!JRN.on) return; JRN.on = false; const S = JRN.S;
  SOL.el.classList.remove('jrn-on'); SOL.scene.visible = true; SOL.cam.up.copy(S.cam0.up); SOL.cam.fov = S.cam0.fov; SOL.cam.near = 1e-9; SOL.cam.far = 1e5; SOL.cam.updateProjectionMatrix();
  if (JRN.bar) JRN.bar.classList.add('hidden'); S.labs.innerHTML = ''; S.labs.dataset.k = ''; jrnHooks(false); SOL.view.snap = true;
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
  if (e.type === 'wheel') { e.preventDefault(); U.zoom = Math.min(30, Math.max(0.05, U.zoom * Math.exp(e.deltaY * 0.0012))); U.until = performance.now() + 5000; return; }
  if (e.type === 'pointerdown') { _jdrag = { x: e.clientX, y: e.clientY }; try { e.target.setPointerCapture(e.pointerId); } catch (_) {} }
  else if (e.type === 'pointerup') _jdrag = null;
  else if (e.type === 'pointermove' && _jdrag) { U.az -= (e.clientX - _jdrag.x) * 0.006; U.el = Math.min(1.2, Math.max(-1.2, U.el + (e.clientY - _jdrag.y) * 0.005)); _jdrag.x = e.clientX; _jdrag.y = e.clientY; U.until = performance.now() + 5000; }
}

/* ---------- 介面列 ---------- */
function jrnBar() {
  if (JRN.bar) { JRN.bar.classList.remove('hidden'); return JRN.bar; }
  const d = document.createElement('div'); d.className = 'jrn-bar jrn-ui'; d.id = 'jrnBar';
  d.innerHTML = `<div class="ev-top"><b id="jrnTitle"></b><span class="ev-ctl"><button id="jrnRe" title="${esc(L('從頭重播', 'Restart'))}">⟲</button><button id="jrnPause" title="${esc(L('暫停 / 繼續', 'Pause / resume'))}">⏸</button><button id="jrnNext" title="${esc(L('下一個事件', 'Next event'))}">⏭</button><button id="jrnX" title="${esc(L('離開旅程劇場', 'Leave'))}">✕</button></span></div>
    <div class="ev-now" id="jrnNow"></div><div class="ev-hud" id="jrnHud"></div><div class="ev-prog" id="jrnProg"><i id="jrnFill"></i></div><div class="jrn-note" id="jrnNote"></div>`;
  SOL.el.appendChild(d); JRN.bar = d;
  d.querySelector('#jrnX').onclick = () => { if (typeof solTheatreCancel === 'function') solTheatreCancel(); jrnStop(false); };
  d.querySelector('#jrnPause').onclick = () => { const S = JRN.S; S.paused = !S.paused; d.querySelector('#jrnPause').textContent = S.paused ? '▶' : '⏸'; };
  d.querySelector('#jrnNext').onclick = jrnSkip;
  d.querySelector('#jrnRe').onclick = () => jrnStart(JRN.S.tag);
  return d;
}
function jrnMet(days) { const h = Math.floor(days * 24), m = Math.floor((days * 24 - h) * 60); return `${Math.floor(h / 24)}d ${String(h % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
function jrnBarUpdate(full) {
  const S = JRN.S, c = S.c, d = JRN.bar; if (!d) return;
  if (full) {
    d.querySelector('#jrnTitle').textContent = L(c.name[0], c.name[1]); d.querySelector('#jrnPause').textContent = '⏸'; d.querySelector('#jrnNow').innerHTML = '';
    d.querySelector('#jrnProg').querySelectorAll('u').forEach((u) => u.remove());
    c.ev.forEach((e, i) => { const u = document.createElement('u'); u.style.left = (e.d / c.splash) * 100 + '%'; u.className = 'ev-special'; u.onclick = () => jrnSkip(i); d.querySelector('#jrnProg').appendChild(u); });
    d.querySelector('#jrnNote').textContent = c.note ? L(c.note[0], c.note[1]) : L('軌跡為受限三體問題的物理推算示意(非實際星曆);事件時刻依公開時間表整理' + (c.approx ? '(部分時刻為約略值)' : '') + ';發射與登月畫面為示意動畫。', 'Trajectories are physics-based schematic reconstructions (not real ephemerides); event times follow public timelines' + (c.approx ? ' (some times approximate)' : '') + '; launch and landing visuals are illustrative.');
  }
}
function jrnShow(e, big) {
  const now = JRN.bar.querySelector('#jrnNow'); now.innerHTML = `<b>${esc(e.t || '')}</b> ${esc(L(e.zh, e.en))}${JRN.S.c.src && big ? ` <a class="ev-bd" href="${esc(JRN.S.c.src)}" target="_blank" rel="noopener">${esc(L('來源', 'Source'))}↗</a>` : ''}`;
  now.classList.remove('flash'); void now.offsetWidth; now.classList.add('flash');
}
function jrnSkip(abs) {
  const S = JRN.S; if (!S) return;
  if (S.stage === 'launch') { S.u = 1; S.fb = 0; return; }
  const c = S.c; let i = typeof abs === 'number' ? abs : S.i; if (i >= c.ev.length) return;
  if (typeof abs !== 'number' && S.hold > 0) i = S.i;   // 停格中 → 直接結束停格往下
  if (typeof abs === 'number') { S.met = c.ev[i].d - 0.04; S.i = i; S.hold = 0; } else { S.met = c.ev[i].d; S.hold = 0; S.i = i; jrnReach(); }
  S.paused = false; JRN.bar.querySelector('#jrnPause').textContent = '⏸';
}
function jrnReach() {   // 抵達事件:停格 + 說明
  const S = JRN.S, e = S.c.ev[S.i]; S.met = e.d; S.hold = 5.5; jrnShow(Object.assign({ t: jrnMetStr(e.d) }, e), true); S.i++;
  if (S.i >= S.c.ev.length) S.done = true;
}
const jrnMetStr = (d) => 'MET ' + jrnMet(d) + ' · ' + new Date(Date.parse(JRN.S.c.launch) + d * 864e5).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

/* ---------- 每幀 ---------- */
function jrnSetBg(S, h) { const k = Math.min(1, Math.max(0, h / 70)); S.scene.background = k >= 1 ? null : new THREE.Color().setRGB(0.36 * (1 - k), 0.58 * (1 - k), 0.88 * (1 - k)); S.stars.material.opacity = Math.min(1, Math.max(0, (k - 0.35) / 0.5)); S.glow.visible = k > 0.2; }
function jrnLaunchFrame(S, dt) {
  const c = S.c, R = S.rocket;
  if (!S.paused) S.u = Math.min(1.0001, S.u + dt / S.dur);
  const u = Math.min(1, S.u), h = 185 * Math.pow(u, 2.2), d = 2000 * Math.pow(u, 3.5), dh = 185 * 2.2 * Math.pow(Math.max(u, 1e-4), 1.2), dd = 2000 * 3.5 * Math.pow(u, 2.5);
  const ang = (d / J_RE), a = S.aS + ang, rr = J_RE + h + 0.0005, pos = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0);
  const upv = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), tang = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
  const fw = new THREE.Vector3().addScaledVector(upv, dh).addScaledVector(tang, dd).normalize();   // 飛行方向
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), fw); R.g.quaternion.copy(q); R.g.position.copy(pos);
  // 分離事件(示意時刻:Saturn V S-IC 於 u=.22,逃生塔 .30,S-II .72;SLS 固態火箭 .2,整流/逃生塔 .3,核心級最後)
  const sepAt = (part, name, vel) => { const m = R.parts[part]; if (!m || !m.parent) return; const wp = new THREE.Vector3(), wq = new THREE.Quaternion(); m.getWorldPosition(wp); m.getWorldQuaternion(wq); R.g.remove(m); m.position.copy(wp); m.quaternion.copy(wq); S.scene.add(m); S.debris.push({ m, v: fw.clone().multiplyScalar(vel.f).addScaledVector(upv, vel.u).addScaledVector(new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 0, 1)).normalize(), vel.s || 0), t: 0 }); };
  const fx = S.stageFx, sat = c.veh === 'saturn5', gen = c.veh === 'generic';
  if (u >= (sat ? 0.22 : 0.2) && !fx.sep1) { fx.sep1 = true; if (sat) sepAt('s1', 's1', { f: 0.03, u: -0.02 }); else { sepAt('srbL', 'l', { f: 0.02, u: 0, s: -0.03 }); sepAt('srbR', 'r', { f: 0.02, u: 0, s: 0.03 }); } jrnShow(gen ? { t: 'T+' + jrnT(S), zh: '助推器燒完分離(約 T+2 分):空殼脫落,核心級繼續推進', en: 'The boosters burn out and separate (~T+2 min); the core stage keeps firing' } : { t: 'T+' + jrnT(S), zh: sat ? '第一節 S-IC 分離:五具 F-1 引擎燒完 2.5 分鐘,空殼脫離墜落大西洋' : '兩具固態火箭助推器燒完分離(約 T+2:10),核心級繼續點火', en: sat ? 'S-IC separation: the five F-1 engines have burned for 2.5 min; the spent stage falls away' : 'The twin solid boosters burn out and separate (~T+2:10); the core stage keeps firing' }, false); }
  if (u >= 0.30 && !fx.sepT) { fx.sepT = true; sepAt('tower', 'tower', { f: 0.06, u: 0.02, s: 0.02 }); jrnShow(gen ? { t: 'T+' + jrnT(S), zh: '整流罩拋棄:衛星已飛出大氣層,不再需要外殼保護', en: 'Fairing jettisoned: above the atmosphere the payload no longer needs the shell' } : { t: 'T+' + jrnT(S), zh: '逃生塔(LES)拋棄:進入太空後不再需要', en: 'Launch-escape tower jettisoned — it is no longer needed in space' }, false); }
  if (u >= 0.72 && !fx.sep2) { fx.sep2 = true; if (sat) { sepAt('s2', 's2', { f: 0.03, u: -0.01 }); jrnShow({ t: 'T+' + jrnT(S), zh: '第二節 S-II 分離,第三節 S-IVB 點火入軌', en: 'S-II separates; the S-IVB ignites to reach orbit' }, false); } else if (gen) jrnShow({ t: 'T+' + jrnT(S), zh: '第一節熄火,上節點火:再加速一段,就能進入軌道', en: 'First stage cut-off; the upper stage ignites for the final push into orbit' }, false); else jrnShow({ t: 'T+' + jrnT(S), zh: '核心級即將熄火,準備與上節 ICPS 分離', en: 'Core stage approaches cut-off before ICPS separation' }, false); }
  // 火焰 / 煙跡
  const thr = u < 0.01 ? 0.5 + u * 50 : 1, fl = S.flame, fk = (R.flame[0] * 0.001) * 1.05, fh = (R.flame[1] * 0.001) * (0.8 + Math.random() * 0.4) * thr * (u > 0.97 ? Math.max(0.2, (1 - u) / 0.03) : 1);
  fl.position.copy(pos); fl.quaternion.copy(q); fl.scale.set(fk * (sat && fx.sep1 ? 0.6 : 1), fh, fk * (sat && fx.sep1 ? 0.6 : 1)); fl.visible = true;
  if (S.smokePts.length === 0 || S.smokePts[S.smokePts.length - 1].distanceTo(pos) > Math.max(0.03, h * 0.02)) { S.smokePts.push(pos.clone().addScaledVector(fw, -0.04)); if (S.smokePts.length > 160) S.smokePts.shift(); }
  const sg = S.smoke.geometry, sa = new Float32Array(S.smokePts.length * 3); S.smokePts.forEach((p, i) => { sa[i * 3] = p.x; sa[i * 3 + 1] = p.y; sa[i * 3 + 2] = p.z; }); sg.setAttribute('position', new THREE.BufferAttribute(sa, 3)); sg.computeBoundingSphere();
  S.smoke.material.size = 0.035 + h * 0.006; S.smoke.material.opacity = Math.max(0, 0.45 - h / 120); S.smoke.visible = true;
  for (const dd2 of S.debris) { dd2.t += dt; dd2.m.position.addScaledVector(dd2.v, dt * 1.0); dd2.v.addScaledVector(upv, -dt * 0.012); if (dd2.m.rotation) dd2.m.rotateX(dt * 0.4); }
  S.pad.visible = h < 5; S.earth.visible = true; jrnSetBg(S, h);
  S.craft.visible = false; S.craftDot.visible = false; S.lm.visible = false; S.lmDot.visible = false; S.burn.visible = false;
  S.ghost.visible = u > 0.9 && !c.after; S.trail.visible = false; S.moon.visible = u > 0.6 && !c.after; S.patch.visible = false;
  // 鏡頭:貼近 → 隨高度拉遠看見地球彎曲
  const sk = Math.min(1, R.len / 90), cd = Math.max(0.35 * sk, 0.3 * sk + h * 0.035 + J_ez((u - 0.93) / 0.07) * 2500), tgt = pos.clone().addScaledVector(fw, Math.min(0.08, h * 0.1)).addScaledVector(upv, -0.02 + (u < 0.06 ? 0.03 : 0));
  const side = new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 0, 1)).normalize(), cp = tgt.clone().addScaledVector(side, cd * (0.9 + 0.1 * Math.sin(u * 3))).addScaledVector(upv, cd * 0.15).addScaledVector(fw, -cd * 0.35);
  const U = S.user, wz = performance.now() < U.until ? U.zoom : 1;
  let off = cp.clone().sub(tgt).multiplyScalar(wz); if (U.az || U.el) { const ax = new THREE.Vector3(0, 0, 1); off.applyAxisAngle(ax, U.az); const sd = new THREE.Vector3().crossVectors(off, ax).normalize(); off.applyAxisAngle(sd, -U.el * 0.8); }
  S.cam.tx = tgt.x; S.cam.ty = tgt.y; S.cam.tz = tgt.z; S.cam.dist = off.length(); S.camPos = tgt.clone().add(off); S.fov = 50; S.camUp = upv.clone(); S.dirV = off.clone().normalize();
  S.cur = { pos, h, u, v: 0, T: jrnT(S) };
  const hud = JRN.bar.querySelector('#jrnHud'); hud.textContent = L('發射升空', 'Launch') + ' · T+' + jrnT(S) + ' · ' + L('高度 ', 'altitude ') + (h < 10 ? h.toFixed(1) : Math.round(h)) + ' km · ' + L('離地速度(示意)', 'speed (schematic) ') + Math.round(7800 * Math.min(1, u * 1.1) ** 1.6) + ' m/s';
  JRN.bar.querySelector('#jrnFill').style.width = '0%';
  if (S.u >= 1.0 && !S.paused && c.after) { const f = c.after; jrnStop(true); f(); return; }   // 一般任務的發射序幕:演完直接交棒
  if (S.u >= 1.0 && !S.paused) {   // 入軌:進入第 1 幕
    S.stage = 'flight'; S.met = S.B.tIns; S.cam.tx = pos.x; S.cam.ty = pos.y; S.cam.tz = pos.z; S.cam.dist = Math.max(S.cam.dist, 200);
    S.flame.visible = false; S.smoke.visible = false; S.debris.forEach((x) => S.scene.remove(x.m)); S.debris = []; S.rocket.g.visible = false; S.pad.visible = false;
    JRN.bar.querySelector('#jrnNow').innerHTML = `<b>${esc(jrnMetStr(S.B.tIns))}</b> ${esc(L('入軌(約 185 公里圓軌道):環繞地球約 1.5~2 圈檢查系統,再點火奔月', 'In orbit (~185 km circular): 1.5–2 laps around Earth to check out the ship before the lunar-transfer burn'))}`;
  }
}
function jrnT(S) { const sec = Math.round(Math.min(1, S.u) * S.tmeco); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }

function jrnViewWant(S, met, craft, ev) {
  const M = new THREE.Vector3(J_LM, 0, 0), cp = new THREE.Vector3(craft[0], craft[1], 0), dE = cp.length(), dM = cp.distanceTo(M);
  let view = ev && S.hold > 0 ? ev.view : null;
  if (!view) { const c = S.c; view = dE < 22000 ? 'earth' : dM < 22000 ? 'moon' : 'wide'; if (c.mode === 'dro' && met > c.flyby + 0.6 && met < c.retFly - 0.6) view = 'moonwide'; }
  let t, d, el = 0.85;
  const lmp = S.lmNow ? new THREE.Vector3(...S.lmNow) : null, cfg = S.c;
  if (!view || view === 'moon' || view === 'site') {   // 登月艙下降到著陸、起飛到離開月面附近:鏡頭貼著登月艙,隨高度一路拉近 / 拉遠
    if (lmp && cfg.land) { const alt = lmp.distanceTo(M) - J_RM; if ((met < cfg.land + 0.0016) || (met >= cfg.liftoff && met < cfg.liftoff + 0.01) || (S.hold > 0 && view === 'site')) view = 'lm'; }
  }
  if (view === 'lm' && lmp) { const alt = Math.max(0, lmp.distanceTo(M) - J_RM); t = lmp; d = Math.max(0.1, alt * 2.2 + 0.1); el = 0.3; return { t, d, el, view, up: lmp.clone().sub(M).normalize() }; }
  if (view === 'earth') { t = cp.clone().multiplyScalar(0.55); d = Math.min(120000, Math.max(26000, dE * 2.4)); }
  else if (view === 'moon') { t = M.clone().lerp(cp, Math.min(0.5, 9000 / Math.max(dM, 1))); d = Math.min(90000, Math.max(7000, dM * 2.4)); }
  else if (view === 'moonwide') { t = M.clone(); d = 330000; }
  else if (view === 'site' && lmp) { t = lmp; d = S.c.ev[Math.max(0, S.i - 1)] && S.hold > 0 ? 0.11 : 0.16; el = 0.28; }
  else { t = new THREE.Vector3(J_LM * 0.47, 0, 0); d = 640000; }
  return { t, d, el, view };
}
function jrnFlightFrame(S, dt) {
  const c = S.c, B = S.B, now = performance.now();
  const ev = c.ev[Math.min(S.i, c.ev.length - 1)], shown = c.ev[Math.max(0, S.i - 1)];
  if (!S.paused) {
    if (S.hold > 0) { S.hold -= dt; if (S.hold <= 0 && S.done) { S.paused = true; JRN.bar.querySelector('#jrnPause').textContent = '▶'; } }
    else if (S.i < c.ev.length) {
      const delta = c.ev[S.i].d - S.met;
      if (delta <= 0.0006) jrnReach();
      else { const lmA = S.lmNow ? Math.hypot(S.lmNow[0] - J_LM, S.lmNow[1], S.lmNow[2]) - J_RM : 1e9, slowLm = lmA < 9 && (S.met < S.c.land + 0.003 || (S.met >= S.c.liftoff && S.met < S.c.liftoff + 0.02)), base = jrnInOrbit(S) ? 0.22 : 0.55, sp = Math.min(slowLm ? 0.0025 : base, Math.max(slowLm ? 0.0008 : 0.006, delta * 0.6)); S.met = Math.min(c.ev[S.i].d, S.met + sp * dt); }
    }
  }
  const met = S.met, p = jrnPos(B, met), lmp = jrnLmPos(B, met); S.lmNow = lmp;
  const cp = new THREE.Vector3(p[0], p[1], 0), M = new THREE.Vector3(J_LM, 0, 0);
  S.cur = { pos: cp, met };
  // 軌跡
  let n = Math.floor(((met - B.tIns) / (c.splash - B.tIns)) * (S.NPT - 1)); n = Math.max(0, Math.min(S.NPT - 1, n)); S.trail.visible = S.cam.dist > 60; S.trail.geometry.setDrawRange(0, n + 1);
  S.ghost.visible = S.cam.dist > 60; S.moon.visible = true; S.pad.visible = false; S.rocket.g.visible = false; S.flame.visible = false; S.smoke.visible = false; jrnSetBg(S, 999);
  // 太空船標記 / 模型
  const view = jrnViewWant(S, met, p, shown);
  const dist = Math.max(S.cam.dist, 1);
  S.craftDot.position.copy(cp); S.craftDot.visible = dist > 3; S.craft.position.copy(cp); S.craft.visible = dist < 1.2; S.craft.scale.setScalar(1);
  const vv = (() => { const a = jrnPos(B, Math.max(B.tIns, met - 0.0004)), b = jrnPos(B, Math.min(c.splash, met + 0.0004)); return new THREE.Vector3(b[0] - a[0], b[1] - a[1], 0); })();
  if (vv.lengthSq() > 0) S.craft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vv.clone().normalize());
  if (lmp) { S.lmDot.position.set(lmp[0], lmp[1], lmp[2]); S.lmDot.visible = dist > 3; S.lm.position.set(lmp[0], lmp[1], lmp[2]); S.lm.visible = dist < 1.2; const rad = new THREE.Vector3(lmp[0] - J_LM, lmp[1], lmp[2]).normalize(); S.lm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rad); }
  else { S.lmDot.visible = false; S.lm.visible = false; }
  // 月面平地(登月點)
  if (B.lm && view.view === 'site' || (B.lm && lmp && dist < 40)) {
    const Lm = B.lm, dir = new THREE.Vector3(-Math.cos(Lm.lon) * Math.cos(Lm.lat), -Math.sin(Lm.lon) * Math.cos(Lm.lat), Math.sin(Lm.lat)), sp = M.clone().addScaledVector(dir, J_RM);
    S.patch.visible = true; S.patch.position.copy(sp); S.patch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); S.moon.visible = dist > 25;
    if (S.lm.visible && lmp && met >= c.land && met < c.liftoff) { S.lm.position.copy(sp); S.lm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); }
  } else S.patch.visible = false;
  // 登月艙下降 / 上升噴焰(示意)
  const burning = lmp && S.lm.visible && ((met > c.land - 0.0035 && met < c.land) || (met >= c.liftoff && met < c.liftoff + 0.003));
  S.burn.visible = !!burning; if (burning) { S.burn.position.copy(S.lm.position); S.burn.quaternion.copy(S.lm.quaternion); S.burn.scale.set(0.0012, 0.006 * (0.8 + Math.random() * 0.4), 0.0012); }
  // 再入光暈:最後一段貼近地球時
  const altE = cp.length() - J_RE; if (met > c.splash - 0.03 && S.craftDot.visible) { S.craftDot.material.color.setHex(altE < 140 ? 0xff7733 : 0xffffff); } else S.craftDot.material.color.setHex(0xffffff);
  // 鏡頭(平滑追隨)
  const U = S.user, k1 = 1 - Math.exp(-dt * 1.6), k2 = 1 - Math.exp(-dt * 1.3);
  S.cam.tx += (view.t.x - S.cam.tx) * k1; S.cam.ty += (view.t.y - S.cam.ty) * k1; S.cam.tz += (view.t.z - S.cam.tz) * k1;
  S.cam.dist = Math.exp(Math.log(S.cam.dist) + (Math.log(view.d) - Math.log(S.cam.dist)) * k2);
  S.az += dt * (S.hold > 0 ? 0.06 : 0.025); S.el += (view.el - S.el) * k2;
  const wz = now < U.until ? U.zoom : 1, az = S.az + U.az, el = Math.max(-1.3, Math.min(1.3, S.el + U.el)), D = S.cam.dist * wz;
  let want;
  if (view.up) { const n = view.up, e1 = new THREE.Vector3(0, 0, 1).cross(n); if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0); e1.normalize(); const e2 = n.clone().cross(e1); want = e1.multiplyScalar(Math.cos(el) * Math.cos(az)).addScaledVector(e2, Math.cos(el) * Math.sin(az)).addScaledVector(n, Math.sin(el)); }
  else want = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el));
  if (!S.dirV) S.dirV = want.clone(); S.dirV.lerp(want, 1 - Math.exp(-dt * 2.2)).normalize();
  S.camUp = (S.camUp || new THREE.Vector3(0, 0, 1)).clone().lerp(view.up || new THREE.Vector3(0, 0, 1), 1 - Math.exp(-dt * 2.2)).normalize();
  S.camPos = new THREE.Vector3(S.cam.tx, S.cam.ty, S.cam.tz).addScaledVector(S.dirV, D);
  // HUD
  const dE = cp.length() - J_RE, dMo = cp.distanceTo(M) - J_RM, vrot = new THREE.Vector3(vv.x, vv.y, 0).multiplyScalar(1 / (0.0008 * 86400)), vin = Math.hypot(vrot.x - J_OMEGA * p[1], vrot.y + J_OMEGA * p[0]);
  const hud = JRN.bar.querySelector('#jrnHud'); hud.textContent = 'MET ' + jrnMet(met) + ' · ' + L('離地面 ', 'Earth alt ') + fmt(Math.round(dE)) + ' km · ' + L('離月面 ', 'Moon alt ') + fmt(Math.round(dMo)) + ' km · ' + L('速度(對地心慣性系)', 'speed (inertial) ') + (isFinite(vin) ? vin.toFixed(2) : '–') + ' km/s';
  JRN.bar.querySelector('#jrnFill').style.width = Math.min(100, (met / c.splash) * 100) + '%';
  if (c.mode === 'orbit' || c.mode === 'land') { const inO = met >= c.loi && met <= c.tei; if (inO) { const o = Math.floor((met - c.loi) / (c.tei - c.loi) * c.nOrb) + 1; hud.textContent += ' · ' + L('環月第 ', 'lunar orbit ') + Math.min(o, c.nOrb) + L(' 圈', '') + ' / ' + c.nOrb; } }
}
const jrnInOrbit = (S) => (S.c.mode === 'orbit' || S.c.mode === 'land') && S.met > S.c.loi && S.met < S.c.tei && S.hold <= 0;

function jrnFrame(dt) {
  const S = JRN.S; if (!S || !JRN.on) return;
  dt = Math.min(dt, 0.08);
  if (S.stage === 'launch') jrnLaunchFrame(S, dt); else jrnFlightFrame(S, dt);
  // 星空與光
  S.stars.position.copy(S.camPos);
  jrnLabels(S);
}
function jrnLabels(S) {
  const labs = S.labs, items = [[new THREE.Vector3(0, 0, 0), L('地球', 'Earth'), J_RE * 1.12, 'e'], [new THREE.Vector3(J_LM, 0, 0), L('月球', 'Moon'), J_RM * 1.5, 'm']];
  if (S.cur && S.cur.pos && S.stage === 'flight') items.push([S.cur.pos, L(S.c.name[0], S.c.name[1]), 0, 'c']);
  if (S.lmDot && S.lmDot.visible && S.lmNow) items.push([new THREE.Vector3(...S.lmNow), L('登月艙', 'Lunar module'), 0, 'l']);
  if (labs.dataset.k !== 'on') { labs.innerHTML = '<span data-k="e"></span><span data-k="m"></span><span data-k="c"></span><span data-k="l"></span>'; labs.dataset.k = 'on'; }
  const cam = SOL.cam, w = SOL.r.domElement.clientWidth, h = SOL.r.domElement.clientHeight;
  for (const [p, txt, , k] of items) {
    const el = labs.querySelector(`[data-k="${k}"]`); if (!el) continue; const v = p.clone().project(cam);
    const camD = S.camPos.distanceTo(p), r0 = k === 'e' ? J_RE : k === 'm' ? J_RM : 0, hide = v.z > 1 || v.z < -1 || (r0 && camD < r0 * 1.4) || (S.stage === 'launch' && k !== 'e');
    el.style.display = hide ? 'none' : 'block'; if (!hide) { el.style.left = (v.x * 0.5 + 0.5) * w + 'px'; el.style.top = (-v.y * 0.5 + 0.5) * h + 'px'; el.textContent = txt; }
  }
  [...labs.children].forEach((el) => { if (!items.some((it) => it[3] === el.dataset.k)) el.style.display = 'none'; });
}
function jrnRender() {
  const S = JRN.S, cam = SOL.cam; if (!S || !S.camPos) return;
  const t = new THREE.Vector3(S.cam.tx, S.cam.ty, S.cam.tz), D = S.camPos.distanceTo(t);
  cam.position.copy(S.camPos); cam.up.copy(S.camUp || new THREE.Vector3(0, 0, 1)); cam.near = Math.max(1e-6, D * 0.002); cam.far = 2e8; cam.fov = S.fov || 50; cam.updateProjectionMatrix(); cam.lookAt(t); cam.updateMatrixWorld(true);
  SOL.r.render(S.scene, cam);
}
