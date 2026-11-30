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
  { k: 'starlink', name: 'Starlink(~9000,較吃效能)', nameEn: 'Starlink (~9000, heavy)', purpose: '網路通訊', purposeEn: 'Internet communications', color: '#90caf9' },
  { k: 'active', name: '全部活躍衛星(~13000,較吃效能)', nameEn: 'All active (~13000, heavy)', purpose: '活躍衛星', purposeEn: 'Active satellite', color: '#bdbdbd' },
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
  SUBL: ['潛艇發射', 'Submarine'], KYMSC: ['卡普斯京亞爾(俄)', 'Kapustin Yar (Russia)'], ERAS: ['空中發射', 'Air launch'],
  WOMRA: ['伍默拉(澳)', 'Woomera (Australia)'], HGSTR: ['哈馬吉爾(阿爾及利亞)', 'Hammaguir (Algeria)'],
  TAISC: ['太原(中)', 'Taiyuan (China)'], DLS: ['東風(中)', 'Dongfeng (China)'], YSLA: ['海上發射(中)', 'Sea launch (China)'],
};

const OBJTYPES = { PAY: ['酬載(衛星)', 'Payload'], 'R/B': ['火箭本體', 'Rocket body'], DEB: ['碎片', 'Debris'], UNK: ['未知', 'Unknown'] };
const OPSSTATUS = {
  '+': ['運作中', 'Operational'], '-': ['已停止運作', 'Non-operational'], P: ['部分運作', 'Partially operational'],
  B: ['備用', 'Backup / standby'], S: ['備品', 'Spare'], X: ['延長壽命', 'Extended mission'], D: ['已再入', 'Decayed'], '?': ['未知', 'Unknown'],
};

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
