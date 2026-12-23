// 靜態對照表:衛星群組、國家/組織代碼、發射場代碼、物體類型(中/英)

// CelesTrak 衛星群組(name=中文, nameEn=英文, purpose=用途)
const GROUPS = [
  { k: 'stations', name: '太空站', nameEn: 'Space stations', purpose: '太空站', purposeEn: 'Space station', color: '#ff7043' },
  { k: 'visual', name: '肉眼可見亮星', nameEn: 'Brightest (naked-eye)', purpose: '肉眼可見', purposeEn: 'Naked-eye visible', color: '#ffee58' },
  { k: 'gps-ops', name: 'GPS 導航', nameEn: 'GPS navigation', purpose: '導航', purposeEn: 'Navigation', color: '#66bb6a' },
  { k: 'galileo', name: 'Galileo 導航', nameEn: 'Galileo navigation', purpose: '導航', purposeEn: 'Navigation', color: '#26c6da' },
  { k: 'beidou', name: '北斗導航', nameEn: 'BeiDou navigation', purpose: '導航', purposeEn: 'Navigation', color: '#ef5350' },
  { k: 'glo-ops', name: 'GLONASS 導航', nameEn: 'GLONASS navigation', purpose: '導航', purposeEn: 'Navigation', color: '#ab47bc' },
  { k: 'weather', name: '氣象衛星', nameEn: 'Weather', purpose: '氣象', purposeEn: 'Weather', color: '#42a5f5' },
  { k: 'geo', name: '地球同步軌道', nameEn: 'Geosynchronous', purpose: '同步軌道(通訊/氣象等)', purposeEn: 'Geosynchronous (comms/weather…)', color: '#ffa726' },
  { k: 'science', name: '科學衛星', nameEn: 'Science', purpose: '科學', purposeEn: 'Science', color: '#ec407a' },
  { k: 'resource', name: '地球資源觀測', nameEn: 'Earth resources', purpose: '地球觀測', purposeEn: 'Earth observation', color: '#9ccc65' },
  { k: 'oneweb', name: 'OneWeb', nameEn: 'OneWeb', purpose: '網路通訊', purposeEn: 'Internet communications', color: '#8d6e63' },
  { k: 'starlink', name: 'Starlink(~10500,較吃效能)', nameEn: 'Starlink (~10500, heavy)', purpose: '網路通訊', purposeEn: 'Internet communications', color: '#90caf9' },
  { k: 'kuiper', name: 'Amazon Leo(原 Kuiper)', nameEn: 'Amazon Leo (Kuiper)', purpose: '網路通訊', purposeEn: 'Internet communications', color: '#ffb74d' },
  { k: 'qianfan', name: '千帆星座', nameEn: 'Qianfan', purpose: '網路通訊', purposeEn: 'Internet communications', color: '#4db6ac' },
  { k: 'hulianwang', name: '中國星網(國網)', nameEn: 'Guowang (Hulianwang)', purpose: '網路通訊', purposeEn: 'Internet communications', color: '#e57373' },
  { k: 'active', name: '全部活躍衛星(~15700,較吃效能)', nameEn: 'All active (~15700, heavy)', purpose: '活躍衛星', purposeEn: 'Active satellite', color: '#bdbdbd' },
  { k: 'taiwan', name: '台灣的衛星', nameEn: 'Taiwan satellites', purpose: '台灣衛星(福衛等)', purposeEn: 'Taiwan satellites (FORMOSAT etc.)', color: '#ff4081' },
  { k: 'fengyun-1c-debris', name: '碎片:風雲一號 C(2007 反衛星試驗)', nameEn: 'Debris: Fengyun-1C (2007 ASAT test)', purpose: '太空碎片', purposeEn: 'Space debris', color: '#ff8a65' },
  { k: 'cosmos-2251-debris', name: '碎片:宇宙 2251(2009 相撞)', nameEn: 'Debris: Cosmos 2251 (2009 collision)', purpose: '太空碎片', purposeEn: 'Space debris', color: '#ef5350' },
  { k: 'iridium-33-debris', name: '碎片:銥 33(2009 相撞)', nameEn: 'Debris: Iridium 33 (2009 collision)', purpose: '太空碎片', purposeEn: 'Space debris', color: '#ec407a' },
  { k: 'cosmos-1408-debris', name: '碎片:宇宙 1408(2021 反衛星試驗)', nameEn: 'Debris: Cosmos 1408 (2021 ASAT test)', purpose: '太空碎片', purposeEn: 'Space debris', color: '#ffca28' },
];

// SATCAT 的 OWNER 代碼 → [中文, English](未列出的直接顯示代碼)
const OWNERS = {
  US: ['美國', 'United States'], CIS: ['俄羅斯/獨立國協', 'Russia / CIS'], PRC: ['中國', 'China'], JPN: ['日本', 'Japan'],
  IND: ['印度', 'India'], FR: ['法國', 'France'], UK: ['英國', 'United Kingdom'], GER: ['德國', 'Germany'],
  ESA: ['歐洲太空總署', 'ESA'], EUME: ['歐洲氣象衛星組織', 'EUMETSAT'], EUTE: ['歐洲通訊衛星組織', 'Eutelsat'],
  ITSO: ['國際通訊衛星組織', 'Intelsat'], SES: ['SES', 'SES'], ISS: ['國際太空站夥伴', 'ISS partners'],
  CA: ['加拿大', 'Canada'], IT: ['義大利', 'Italy'], ISRA: ['以色列', 'Israel'], ROC: ['台灣', 'Taiwan'], TWN: ['台灣', 'Taiwan'],
  ROK: ['南韓', 'South Korea'], NKOR: ['北韓', 'North Korea'], BRAZ: ['巴西', 'Brazil'], ARGN: ['阿根廷', 'Argentina'],
  AUS: ['澳洲', 'Australia'], SPN: ['西班牙', 'Spain'], TURK: ['土耳其', 'Türkiye'], UAE: ['阿聯', 'UAE'],
  SAUD: ['沙烏地阿拉伯', 'Saudi Arabia'], IRAN: ['伊朗', 'Iran'], INDO: ['印尼', 'Indonesia'], THAI: ['泰國', 'Thailand'],
  VTNM: ['越南', 'Vietnam'], NOR: ['挪威', 'Norway'], LUXE: ['盧森堡', 'Luxembourg'], SWTZ: ['瑞士', 'Switzerland'],
  NETH: ['荷蘭', 'Netherlands'], MALA: ['馬來西亞', 'Malaysia'], MEX: ['墨西哥', 'Mexico'], NZ: ['紐西蘭', 'New Zealand'],
  GLOB: ['Globalstar', 'Globalstar'], IRID: ['Iridium', 'Iridium'], ORB: ['Orbcomm', 'Orbcomm'], O3B: ['O3b', 'O3b'],
  SING: ['新加坡', 'Singapore'], POL: ['波蘭', 'Poland'], UKR: ['烏克蘭', 'Ukraine'], EGYP: ['埃及', 'Egypt'],
  NIG: ['奈及利亞', 'Nigeria'], SAFR: ['南非', 'South Africa'], PAKI: ['巴基斯坦', 'Pakistan'], BGD: ['孟加拉', 'Bangladesh'],
  // 以下依 CelesTrak 官方代碼表補齊(https://celestrak.org/satcat/sources.php)
  EUR: ['歐洲(圭亞那)', 'Europe (Guiana)'], SKOR: ['南韓', 'South Korea'], AB: ['阿拉伯衛星組織', 'Arabsat'], ABS: ['亞洲廣播衛星 ABS', 'ABS'], AC: ['亞洲衛星 AsiaSat', 'AsiaSat'], IM: ['國際海事衛星 Inmarsat', 'Inmarsat'],
  NATO: ['北約', 'NATO'], NICO: ['ICO 衛星', 'New ICO'], RASC: ['RascomStar(非洲)', 'RascomStar-QAF'], SEAL: ['海上發射公司', 'Sea Launch'], ESRO: ['歐洲太空研究組織', 'ESRO'], ISRO: ['印度', 'India (ISRO)'],
  ALG: ['阿爾及利亞', 'Algeria'], ANG: ['安哥拉', 'Angola'], ARM: ['亞美尼亞', 'Armenia'], ASRA: ['奧地利', 'Austria'], AZER: ['亞塞拜然', 'Azerbaijan'], BEL: ['比利時', 'Belgium'], BELA: ['白俄羅斯', 'Belarus'],
  BERM: ['百慕達', 'Bermuda'], BHR: ['巴林', 'Bahrain'], BHUT: ['不丹', 'Bhutan'], BOL: ['玻利維亞', 'Bolivia'], BUL: ['保加利亞', 'Bulgaria'], BWA: ['波札那', 'Botswana'], CHLE: ['智利', 'Chile'], COL: ['哥倫比亞', 'Colombia'],
  CRI: ['哥斯大黎加', 'Costa Rica'], CZCH: ['捷克', 'Czechia'], DEN: ['丹麥', 'Denmark'], DJI: ['吉布地', 'Djibouti'], ECU: ['厄瓜多', 'Ecuador'], EST: ['愛沙尼亞', 'Estonia'], ETH: ['衣索比亞', 'Ethiopia'], FIN: ['芬蘭', 'Finland'],
  GHA: ['迦納', 'Ghana'], GREC: ['希臘', 'Greece'], GUAT: ['瓜地馬拉', 'Guatemala'], HRV: ['克羅埃西亞', 'Croatia'], HUN: ['匈牙利', 'Hungary'], IRAQ: ['伊拉克', 'Iraq'], IRL: ['愛爾蘭', 'Ireland'], JOR: ['約旦', 'Jordan'],
  KAZ: ['哈薩克', 'Kazakhstan'], KEN: ['肯亞', 'Kenya'], KWT: ['科威特', 'Kuwait'], LAOS: ['寮國', 'Laos'], LKA: ['斯里蘭卡', 'Sri Lanka'], LTU: ['立陶宛', 'Lithuania'], MA: ['摩洛哥', 'Morocco'], MCO: ['摩納哥', 'Monaco'],
  MDA: ['摩爾多瓦', 'Moldova'], MMR: ['緬甸', 'Myanmar'], MNE: ['蒙特內哥羅', 'Montenegro'], MNG: ['蒙古', 'Mongolia'], MUS: ['模里西斯', 'Mauritius'], NPL: ['尼泊爾', 'Nepal'], PERU: ['秘魯', 'Peru'], POR: ['葡萄牙', 'Portugal'],
  PRY: ['巴拉圭', 'Paraguay'], QAT: ['卡達', 'Qatar'], ROM: ['羅馬尼亞', 'Romania'], RP: ['菲律賓', 'Philippines'], RWA: ['盧安達', 'Rwanda'], SDN: ['蘇丹', 'Sudan'], SEN: ['塞內加爾', 'Senegal'], SLB: ['索羅門群島', 'Solomon Islands'],
  SVK: ['斯洛伐克', 'Slovakia'], SVN: ['斯洛維尼亞', 'Slovenia'], SWED: ['瑞典', 'Sweden'], TUN: ['突尼西亞', 'Tunisia'], URY: ['烏拉圭', 'Uruguay'], VAT: ['梵蒂岡', 'Vatican City'], VENZ: ['委內瑞拉', 'Venezuela'], ZWE: ['辛巴威', 'Zimbabwe'],
  CHBZ: ['中國/巴西', 'China / Brazil'], CHTU: ['中國/土耳其', 'China / Türkiye'], FGER: ['法國/德國', 'France / Germany'], FRIT: ['法國/義大利', 'France / Italy'], GRSA: ['希臘/沙烏地阿拉伯', 'Greece / Saudi Arabia'],
  PRES: ['中國/歐洲太空總署', 'China / ESA'], SGJP: ['新加坡/日本', 'Singapore / Japan'], STCT: ['新加坡/台灣', 'Singapore / Taiwan'], TMMC: ['土庫曼/摩納哥', 'Turkmenistan / Monaco'], USBZ: ['美國/巴西', 'US / Brazil'],
  TBD: ['未定', 'TBD'], UNK: ['未知', 'Unknown'],
};

// SATCAT 的 LAUNCH_SITE 代碼 → [中文, English]
const LSITES = {
  AFETR: ['卡納維爾角/甘迺迪(美)', 'Cape Canaveral / KSC (US)'], AFWTR: ['范登堡(美)', 'Vandenberg (US)'],
  WLPIS: ['瓦勒普斯(美)', 'Wallops (US)'], KWAJ: ['瓦加林(馬紹爾)', 'Kwajalein (Marshall Is.)'],
  KODAK: ['科迪亞克(美)', 'Kodiak (US)'], TYMSC: ['拜科努爾(哈薩克)', 'Baikonur (Kazakhstan)'],
  PLMSC: ['普列謝茨克(俄)', 'Plesetsk (Russia)'], VOSTO: ['東方(俄)', 'Vostochny (Russia)'],
  FRGUI: ['圭亞那太空中心', 'Guiana Space Centre'], JSC: ['酒泉(中)', 'Jiuquan (China)'],
  TSC: ['太原(中)', 'Taiyuan (China)'], XSC: ['西昌(中)', 'Xichang (China)'], WSC: ['文昌(中)', 'Wenchang (China)'],
  SRI: ['薩迪什·達萬(印)', 'Satish Dhawan (India)'], TNSTA: ['種子島(日)', 'Tanegashima (Japan)'],
  KSCUT: ['內之浦(日)', 'Uchinoura (Japan)'], NSC: ['羅老(南韓)', 'Naro (South Korea)'],
  SEMLS: ['塞姆南(伊朗)', 'Semnan (Iran)'], SEMLS2: ['塞姆南(伊朗)', 'Semnan (Iran)'], YAVNE: ['帕勒馬基姆(以)', 'Palmachim (Israel)'],
  RLLB: ['馬希亞(紐西蘭)', 'Mahia (New Zealand)'], SEAL: ['海上發射平台', 'Sea Launch'], SNMLP: ['聖馬可平台(肯亞)', 'San Marco (Kenya)'],
  SUBL: ['潛艇發射', 'Submarine'], KYMSC: ['卡普斯京亞爾(俄)', 'Kapustin Yar (Russia)'], ERAS: ['空中發射(美國東岸外海)', 'Air launch (US east coast)'],
  WOMRA: ['伍默拉(澳)', 'Woomera (Australia)'], HGSTR: ['哈馬吉爾(阿爾及利亞)', 'Hammaguir (Algeria)'],
  // 代碼依 CelesTrak 官方表核對(https://celestrak.org/satcat/launchsites.php)
  TAISC: ['太原(中)', 'Taiyuan (China)'], XICLF: ['西昌(中)', 'Xichang (China)'], YSLA: ['黃海海上發射(中)', 'Yellow Sea launch area (China)'], SCSLA: ['南海海上發射(中)', 'South China Sea launch area (China)'],
  SRILR: ['薩迪什·達萬(印)', 'Satish Dhawan (India)'], TANSC: ['種子島(日)', 'Tanegashima (Japan)'], SPKII: ['紀伊太空港(日)', 'Spaceport Kii (Japan)'], STARB: ['星際基地 Starbase(美)', 'Starbase (US)'],
  DLS: ['多姆巴羅夫斯基(俄)', 'Dombarovskiy (Russia)'], SVOBO: ['斯沃博德內(俄)', 'Svobodny (Russia)'], SMTS: ['沙赫魯德(伊朗)', 'Shahrud (Iran)'], ANDSP: ['安島太空港(挪威)', 'Andøya Spaceport (Norway)'],
  ALCLC: ['阿爾坎塔拉(巴西)', 'Alcântara (Brazil)'], BOS: ['鮑文軌道太空港(澳)', 'Bowen Orbital Spaceport (Australia)'], CAS: ['加那利群島空中發射', 'Canaries airspace'], WRAS: ['空中發射(美國西岸外海)', 'Air launch (US west coast)'],
  JJSLA: ['濟州島海上發射(南韓)', 'Jeju sea launch area (South Korea)'], YUN: ['西海/東倉里(北韓)', 'Sohae (North Korea)'], UNK: ['未知', 'Unknown'],
};

// 發射場 → 哪一國發射的(用 OWNERS 的代碼)。SATCAT 的 OWNER 是衛星主人,不能拿來算「各國發射次數」
const SITE_NATION = { AFETR: 'US', AFWTR: 'US', WLPIS: 'US', KODAK: 'US', KWAJ: 'US', STARB: 'US', ERAS: 'US', WRAS: 'US', CAS: 'US', TYMSC: 'CIS', PLMSC: 'CIS', VOSTO: 'CIS', KYMSC: 'CIS', DLS: 'CIS', SVOBO: 'CIS', SUBL: 'CIS',
  JSC: 'PRC', TAISC: 'PRC', XICLF: 'PRC', WSC: 'PRC', YSLA: 'PRC', SCSLA: 'PRC', TANSC: 'JPN', KSCUT: 'JPN', SPKII: 'JPN', SRILR: 'IND', FRGUI: 'EUR', HGSTR: 'FR', SNMLP: 'IT', WOMRA: 'AUS', BOS: 'AUS', RLLB: 'NZ', NSC: 'SKOR', JJSLA: 'SKOR',
  YUN: 'NKOR', SEMLS: 'IRAN', SMTS: 'IRAN', YAVNE: 'ISRA', ANDSP: 'NOR', ALCLC: 'BRAZ', SEAL: 'SEAL' };
function launchNations(S) {
  if (S.byNation) return S.byNation; const o = (S.byNation = {});
  for (const [k, v] of Object.entries(S.bySite)) { const n = SITE_NATION[k]; if (!n) continue; const r = (o[n] ||= {}); for (const y in v) r[y] = (r[y] || 0) + v[y]; }
  return o;
}

const OBJTYPES = { PAY: ['酬載(衛星)', 'Payload'], 'R/B': ['火箭本體', 'Rocket body'], DEB: ['碎片', 'Debris'], UNK: ['未知', 'Unknown'] };
const OPSSTATUS = {
  '+': ['運作中', 'Operational'], '-': ['已停止運作', 'Non-operational'], P: ['部分運作', 'Partially operational'],
  B: ['備用', 'Backup / standby'], S: ['備品', 'Spare'], X: ['延長壽命', 'Extended mission'], D: ['已再入', 'Decayed'], '?': ['未知', 'Unknown'],
};

// 搜尋用的俗名:[NORAD, 中文(可用 | 分隔多個), English]
const SAT_ALIAS = [
  ['25544', '國際太空站|國際空間站', 'International Space Station|ISS'], ['48274', '天宮太空站(天和核心艙)|中國太空站', 'Tiangong space station (Tianhe)'], ['53239', '天宮太空站(問天艙)', 'Tiangong (Wentian)'], ['54216', '天宮太空站(夢天艙)', 'Tiangong (Mengtian)'],
  ['20580', '哈伯太空望遠鏡|哈勃', 'Hubble Space Telescope'], ['25867', '錢卓拉 X 射線望遠鏡|錢德拉', 'Chandra X-ray Observatory'], ['25989', '牛頓 X 射線望遠鏡(XMM)', 'XMM-Newton'], ['33053', '費米伽瑪射線望遠鏡', 'Fermi Gamma-ray Space Telescope'], ['43435', 'TESS 系外行星巡天衛星', 'TESS exoplanet survey'],
  ['42920', '福衛五號|福爾摩沙衛星五號', 'FORMOSAT-5'], ['44349', '福衛七號 1|福爾摩沙衛星七號', 'FORMOSAT-7 FM1'], ['44351', '福衛七號 2', 'FORMOSAT-7 FM2'], ['44343', '福衛七號 3', 'FORMOSAT-7 FM3'], ['44350', '福衛七號 4', 'FORMOSAT-7 FM4'], ['44358', '福衛七號 5', 'FORMOSAT-7 FM5'], ['44353', '福衛七號 6', 'FORMOSAT-7 FM6'], ['58017', '獵風者號|福衛七號 R', 'TRITON'], ['66666', '福衛八號 A(齊柏林衛星)|福爾摩沙衛星八號', 'FORMOSAT-8A'], ['28254', '福衛二號', 'FORMOSAT-2'],
  ['5', '先鋒一號(最老的在軌衛星)', 'Vanguard 1 (oldest in orbit)'], ['40267', '向日葵 8 號|葵花 8', 'Himawari-8'], ['41836', '向日葵 9 號|葵花 9', 'Himawari-9'], ['39084', '大地衛星 8 號', 'Landsat 8'], ['49260', '大地衛星 9 號', 'Landsat 9'],
  ['42758', '慧眼 X 射線望遠鏡', 'Huiyan (HXMT)'], ['41173', '悟空號 暗物質衛星', 'Wukong (DAMPE)'], ['58753', '愛因斯坦探針|天關衛星', 'Einstein Probe'], ['36395', '太陽動力學天文台 SDO', 'Solar Dynamics Observatory'], ['54754', 'SWOT 地表水衛星', 'SWOT surface water'], ['8820', '雷射地球動力衛星 LAGEOS', 'LAGEOS 1'],
];

// 預設城市(觀測點用)
const CITIES = [
  { name: '台北', nameEn: 'Taipei', lat: 25.033, lon: 121.565 }, { name: '台中', nameEn: 'Taichung', lat: 24.148, lon: 120.674 },
  { name: '高雄', nameEn: 'Kaohsiung', lat: 22.627, lon: 120.301 }, { name: '東京', nameEn: 'Tokyo', lat: 35.676, lon: 139.650 },
  { name: '首爾', nameEn: 'Seoul', lat: 37.567, lon: 126.978 }, { name: '北京', nameEn: 'Beijing', lat: 39.904, lon: 116.407 },
  { name: '上海', nameEn: 'Shanghai', lat: 31.230, lon: 121.474 }, { name: '香港', nameEn: 'Hong Kong', lat: 22.320, lon: 114.170 },
  { name: '新加坡', nameEn: 'Singapore', lat: 1.352, lon: 103.820 }, { name: '曼谷', nameEn: 'Bangkok', lat: 13.756, lon: 100.502 },
  { name: '孟買', nameEn: 'Mumbai', lat: 19.076, lon: 72.878 }, { name: '杜拜', nameEn: 'Dubai', lat: 25.205, lon: 55.271 },
  { name: '莫斯科', nameEn: 'Moscow', lat: 55.756, lon: 37.617 }, { name: '倫敦', nameEn: 'London', lat: 51.507, lon: -0.128 },
  { name: '巴黎', nameEn: 'Paris', lat: 48.857, lon: 2.352 }, { name: '柏林', nameEn: 'Berlin', lat: 52.520, lon: 13.405 },
  { name: '開普敦', nameEn: 'Cape Town', lat: -33.925, lon: 18.424 }, { name: '雪梨', nameEn: 'Sydney', lat: -33.869, lon: 151.209 },
  { name: '紐約', nameEn: 'New York', lat: 40.713, lon: -74.006 }, { name: '多倫多', nameEn: 'Toronto', lat: 43.653, lon: -79.383 },
  { name: '洛杉磯', nameEn: 'Los Angeles', lat: 34.052, lon: -118.244 }, { name: '聖保羅', nameEn: 'São Paulo', lat: -23.551, lon: -46.633 },
];
