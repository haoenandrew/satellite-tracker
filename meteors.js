/* meteors.js — 流星雨行事曆與火球紀錄(「更多」分頁),並在「今晚看什麼」卡片補一行流星提示。
 * 流星雨資料:國際流星組織 IMO《2027 Meteor Shower Calendar》Table 5(活動期、極大太陽黃經 λ☉ J2000、放射點、速度、r、ZHR);母體依維基百科 List of meteor showers。
 * 極大時刻由太陽黃經換算,每年都適用;不含塵埃尾等特殊爆發預報。
 * 每小時看得到幾顆 = ZHR × sin(放射點仰角) × r^(極限星等 − 6.5),極限星等:無光害 6.2(有月光時依月相降低)、城市 4.0,都是估計值。
 * 火球:NASA/JPL CNEOS(scripts/solar/fetch_fireballs.py 每日更新 data/fireballs.json;該 API 沒有 CORS,不能從瀏覽器直接讀)。 */
const MET = { box: null, line: null, fb: null, fbEnts: null, cache: new Map(), open: new Set() };
const MET_LIST = [
  { c: 'QUA', zh: '象限儀座流星雨', en: 'Quadrantids', act: ['12/28', '1/12'], sol: 283.15, ra: 230, dec: 49, v: 41, r: 2.1, zhr: 80, big: 1, sharp: 1, pz: '小行星 2003 EH1', pe: 'asteroid 2003 EH1',
    nz: '每年第一場大流星雨,但尖峰只有幾小時,看不看得到要看尖峰是不是落在你的夜裡。', ne: 'The first big shower of the year, but the peak lasts only a few hours.' },
  { c: 'LYR', zh: '天琴座流星雨', en: 'Lyrids', act: ['4/14', '4/30'], sol: 32.32, ra: 271, dec: 34, v: 49, r: 2.1, zhr: 18, pz: '佘契爾彗星 C/1861 G1', pe: 'comet C/1861 G1 (Thatcher)',
    nz: '人類記錄最久的流星雨之一,中國在公元前 687 年就有記載。', ne: 'One of the oldest recorded showers, noted in China in 687 BC.' },
  { c: 'ETA', zh: '寶瓶座η流星雨', en: 'Eta Aquariids', act: ['4/19', '5/28'], sol: 45.5, ra: 338, dec: -1, v: 66, r: 2.4, zhr: 50, pz: '哈雷彗星', pe: 'Halley\u2019s Comet', com: '1P',
    nz: '哈雷彗星留下的碎屑。放射點在天亮前才升起,越往南看得越多。', ne: 'Debris from Halley\u2019s Comet. The radiant rises shortly before dawn; better from the south.' },
  { c: 'SDA', zh: '寶瓶座δ南流星雨', en: 'Southern Delta Aquariids', act: ['7/12', '8/23'], sol: 128, ra: 340, dec: -16, v: 41, r: 2.5, zhr: 25, pz: '可能是 P/2008 Y12 (SOHO)', pe: 'possibly P/2008 Y12 (SOHO)',
    nz: '持續好幾天的平緩高峰,流星偏暗,需要黑暗的天空。', ne: 'A broad peak of mostly faint meteors; needs a dark sky.' },
  { c: 'CAP', zh: '摩羯座α流星雨', en: 'Alpha Capricornids', act: ['7/3', '8/15'], sol: 128, ra: 307, dec: -10, v: 23, r: 2.5, zhr: 5, pz: '169P/NEAT 彗星', pe: 'comet 169P/NEAT',
    nz: '數量少,但速度慢,偶爾出現很亮的火球。', ne: 'Few meteors, but slow ones with the occasional bright fireball.' },
  { c: 'PER', zh: '英仙座流星雨', en: 'Perseids', act: ['7/17', '8/24'], sol: 140.0, ra: 48, dec: 58, v: 59, r: 2.2, zhr: 110, big: 1, pz: '斯威夫特-塔特爾彗星', pe: 'comet 109P/Swift\u2013Tuttle', com: '109P',
    nz: '夏天最有名的流星雨,又快又亮,常留下發光的痕跡。', ne: 'The famous summer shower: fast, bright, often leaving glowing trails.' },
  { c: 'AUR', zh: '御夫座流星雨', en: 'Aurigids', act: ['8/28', '9/5'], sol: 158.6, ra: 91, dec: 39, v: 66, r: 2.5, zhr: 6, sharp: 1, pz: '基斯彗星 C/1911 N1', pe: 'comet C/1911 N1 (Kiess)',
    nz: '平常數量不多,歷史上曾有幾次短暫爆發。', ne: 'Usually weak, with a few short outbursts on record.' },
  { c: 'DRA', zh: '天龍座流星雨', en: 'Draconids', act: ['10/6', '10/10'], sol: 195.4, ra: 263, dec: 56, v: 20, r: 2.6, zhr: 5, sharp: 1, pz: '賈科比尼-津納彗星', pe: 'comet 21P/Giacobini\u2013Zinner', com: '21P',
    nz: '少數適合傍晚看的流星雨。平常很少,1933 和 1946 年曾爆發成流星暴。', ne: 'A rare evening shower. Normally weak, but it stormed in 1933 and 1946.' },
  { c: 'ORI', zh: '獵戶座流星雨', en: 'Orionids', act: ['10/2', '11/7'], sol: 208, ra: 95, dec: 16, v: 66, r: 2.5, zhr: 20, pz: '哈雷彗星', pe: 'Halley\u2019s Comet', com: '1P',
    nz: '哈雷彗星一年帶來兩場流星雨,這是秋天那一場。', ne: 'Halley\u2019s Comet causes two showers a year; this is the autumn one.' },
  { c: 'STA', zh: '金牛座南流星雨', en: 'Southern Taurids', act: ['9/20', '11/20'], sol: 223, ra: 52, dec: 15, v: 27, r: 2.3, zhr: 7, pz: '恩克彗星', pe: 'comet 2P/Encke', com: '2P',
    nz: '數量少,但常有明亮的火球,持續將近兩個月。', ne: 'Few but often bright fireballs, spread over two months.' },
  { c: 'NTA', zh: '金牛座北流星雨', en: 'Northern Taurids', act: ['10/20', '12/10'], sol: 230, ra: 58, dec: 22, v: 29, r: 2.3, zhr: 5, pz: '小行星 2004 TG10(與恩克彗星同源)', pe: 'asteroid 2004 TG10 (Encke complex)',
    nz: '和金牛座南流星雨重疊,一樣以火球聞名。', ne: 'Overlaps the Southern Taurids; also known for fireballs.' },
  { c: 'LEO', zh: '獅子座流星雨', en: 'Leonids', act: ['11/6', '11/30'], sol: 235.27, ra: 152, dec: 22, v: 71, r: 2.5, zhr: 15, pz: '坦普爾-塔特爾彗星', pe: 'comet 55P/Tempel\u2013Tuttle', com: '55P',
    nz: '速度最快的流星雨。大約每 33 年可能變成流星暴,2001 年亞洲就看過一次。', ne: 'The fastest shower. Roughly every 33 years it can storm, as Asia saw in 2001.' },
  { c: 'GEM', zh: '雙子座流星雨', en: 'Geminids', act: ['12/4', '12/20'], sol: 262.2, ra: 112, dec: 33, v: 35, r: 2.6, zhr: 150, big: 1, pz: '小行星法厄同 (3200 Phaethon)', pe: 'asteroid 3200 Phaethon', com: 'A3200',
    nz: '一年中數量最多、最穩定的流星雨,整晚都能看。', ne: 'The richest and most reliable shower, good all night long.' },
  { c: 'URS', zh: '小熊座流星雨', en: 'Ursids', act: ['12/17', '12/26'], sol: 270.7, ra: 217, dec: 76, v: 33, r: 2.8, zhr: 10, sharp: 1, pz: '塔特爾彗星', pe: 'comet 8P/Tuttle', com: '8P',
    nz: '一年的最後一場。放射點靠近北極星,越往北看得越多。', ne: 'The last shower of the year. The radiant is near Polaris, so it favours the north.' },
];
const metName = (s) => tx(s.zh, s.en);
const metRad = (s) => (s.c === 'QUA' ? tx('牧夫座附近', 'near Boötes') : tx(s.zh.replace(/[ηδα]?(南|北)?流星雨$/, ''), s.en.replace(/^(Southern |Northern |Eta |Delta |Alpha )+/, '')));

/* ---------- 天文計算 ---------- */
/* 太陽黃經(度,J2000 分點,和 IMO 用的一樣) */
function metSol(ms) {
  const n = ms / 864e5 + 2440587.5 - 2451545, g = ((357.528 + 0.9856003 * n) % 360) * D2R;
  return (((280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g) - 0.0139697 * n / 365.25) % 360) + 360) % 360;
}
/* from 之後第一次到達該黃經的時刻 */
function metPeak(sol, from) {
  let t = from + ((((sol - metSol(from)) % 360) + 360) % 360) / 0.98565 * 864e5;
  for (let i = 0; i < 6; i++) { let d = sol - metSol(t); d -= 360 * Math.round(d / 360); t += d / 0.98565 * 864e5; }
  return t;
}
function metAltAz(ra, dec, gm) {
  const H = gm + obs.gd.longitude - ra, la = obs.gd.latitude, sl = Math.sin(la), cl = Math.cos(la), sd = Math.sin(dec), cd = Math.cos(dec);
  return { alt: Math.asin(sl * sd + cl * cd * Math.cos(H)) / D2R, az: (Math.atan2(-cd * Math.sin(H), sd * cl - cd * sl * Math.cos(H)) / D2R + 360) % 360 };
}
function metMoon(ms) {
  const p = C.Simon1994PlanetaryPositions.computeMoonPositionInEarthInertialFrame(C.JulianDate.fromDate(new Date(ms))), d = Math.hypot(p.x, p.y, p.z), s = sunVector(new Date(ms)).v;
  return { ra: Math.atan2(p.y, p.x), dec: Math.asin(p.z / d), k: (1 - (p.x * s[0] + p.y * s[1] + p.z * s[2]) / d) / 2 };
}
/* 最接近極大的那個夜晚,以及當晚最好的時段 */
function metNight(s, pk) {
  const off = ((12 - obs.lon / 15) * 3600e3), noon = Math.floor((pk - off) / 864e5) * 864e5 + off; let best = null;
  for (const d of [-1, 0, 1]) {
    const w = tnNight(noon + d * 864e5); if (!w) continue;
    const P = [];
    for (let ms = w.a; ms <= w.b; ms += 600e3) {
      const dt = new Date(ms), gm = satellite.gstime(dt), q = metAltAz(s.ra * D2R, s.dec * D2R, gm); if (q.alt < 8) { P.push({ ms, v: 0 }); continue; }
      const dark = sunAltAz(dt, gm, obs.gd.latitude, obs.gd.longitude).el / D2R < -12, m = metMoon(ms), mh = metAltAz(m.ra, m.dec, gm).alt;
      const lm = 6.2 - 2.2 * m.k * Math.min(1, Math.max(0, (mh + 2) / 25));      // 月亮越高越亮影響越大,快下山時很小
      P.push({ ms, v: dark ? Math.sin(q.alt * D2R) * s.r ** (lm - 6.5) : 0, alt: q.alt, az: q.az, k: m.k, mh, lm });
    }
    const top = P.reduce((a, b) => (b.v > a.v ? b : a), { v: 0 }); if (!top.v) continue;
    let i = P.indexOf(top), j = i; while (i > 0 && P[i - 1].v >= top.v * 0.6) i--; while (j < P.length - 1 && P[j + 1].v >= top.v * 0.6) j++;
    const a = P[i].ms, b = P[j].ms, gap = pk < a ? a - pk : pk > b ? pk - b : 0;
    if (!best || gap < best.gap) best = { w, a, b, gap, t: top.ms, alt: top.alt, az: top.az, k: top.k, moon: top.mh > 0, dark: s.zhr * top.v, city: s.zhr * Math.sin(top.alt * D2R) * s.r ** (Math.min(4, top.lm - 0.5) - 6.5) };
  }
  return best;
}
/* 未來一年,依時間排序;每筆 { s, pk, n } */
function metUpcoming() {
  const now = Date.now(), key = (obs ? `${obs.lat.toFixed(1)},${obs.lon.toFixed(1)}` : '-') + Math.floor(now / 3600e3);
  if (MET.cache.has(key)) return MET.cache.get(key);
  const out = MET_LIST.map((s) => {
    let pk = metPeak(s.sol, now - 2 * 864e5), n = obs ? metNight(s, pk) : null;
    if ((n ? n.w.b : pk + 12 * 3600e3) < now) { pk = metPeak(s.sol, now + 30 * 864e5); n = obs ? metNight(s, pk) : null; }
    return { s, pk, n };
  }).sort((a, b) => (a.n ? a.n.t : a.pk) - (b.n ? b.n.t : b.pk));
  MET.cache.clear(); MET.cache.set(key, out); return out;
}
const metTonight = () => { const now = Date.now(); return metUpcoming().find((m) => m.n && m.n.b > now && m.n.w.a - now < 16 * 3600e3) || null; };

/* ---------- 文字 ---------- */
const metMD = (ms) => new Date(ms).toLocaleDateString(locale(), { month: 'numeric', day: 'numeric', timeZone: tnTz() });
const metNum = (x) => (x < 12 ? Math.round(x) : Math.round(x / 5) * 5);
const metOff = (m) => m.n.gap > (m.s.sharp ? 3 : 14) * 3600e3;      // 真正的極大離你的夜晚太遠,數量只能當上限
const metRate = (x, max) => (x < 1 ? tx('每小時不到 1 顆', 'under 1 an hour') : max ? tx(`每小時最多約 ${metNum(x)} 顆`, `up to ${metNum(x)} an hour`) : tx(`每小時約 ${metNum(x)} 顆`, `about ${metNum(x)} an hour`));
function metNightTxt(n) { return tnDay(n.w.dusk) === tnDay(n.w.b) ? metMD(n.w.dusk) : tx(`${metMD(n.w.dusk)} 晚上到 ${metMD(n.w.b)} 清晨`, `night of ${metMD(n.w.dusk)}\u2013${metMD(n.w.b)}`); }
function metMoonTxt(n) {
  const p = Math.round(n.k * 100);
  return !n.moon ? tx('那時月亮已下山,不受月光影響', 'The Moon is down, no interference') : n.k < 0.3 ? tx(`月光影響小(月亮亮面 ${p}%)`, `Little moonlight (${p}% lit)`) : n.k < 0.7 ? tx(`有月光,較暗的流星會被蓋掉(月亮亮面 ${p}%)`, `Some moonlight hides faint meteors (${p}% lit)`) : tx(`月亮很亮,只看得到亮的流星(亮面 ${p}%)`, `Bright Moon, only bright meteors show (${p}% lit)`);
}
const metDays = (ms) => tnDay(ms) - tnDay(Date.now());
function metWhenShort(m) { const d = metDays(m.n ? m.n.w.dusk : m.pk); return d <= 0 ? tx('今晚', 'tonight') : d === 1 ? tx('明晚', 'tomorrow') : tx(`還有 ${d} 天`, `in ${d} days`); }

/* ---------- 「今晚看什麼」裡的一行 ---------- */
function metLineHtml() {
  const m = metTonight(), n = m || metUpcoming().find((x) => (x.s.zhr >= 15) && (!obs || x.n)); if (!n) return '';
  const a = m ? tx(`今晚是${metName(m.s)}高峰`, `${metName(m.s)} peak tonight`) : tx(`下一場:${metName(n.s)}`, `Next: ${metName(n.s)}`);
  const b = m ? tx(`最佳 ${tnHM(m.n.a)}–${tnHM(m.n.b)},暗處${metRate(m.n.dark, metOff(m))}`, `Best ${tnHM(m.n.a)}\u2013${tnHM(m.n.b)}, ${metRate(m.n.dark, metOff(m))} in a dark place`) : `${metMD(n.n ? n.n.w.dusk : n.pk)} · ${metWhenShort(n)}`;
  return `<button type="button" class="tn-met${m ? ' now' : ''}" id="tnMet" data-c="${n.s.c}">${ic('meteor')}<span><b>${esc(a)}</b><small>${esc(b)}</small></span></button>`;
}
function metOpen(code) {
  if (code) MET.open.add(code);
  uxSetLeft(true); showPane('more'); const d = $('#secMet'); if (!d) return; d.open = true; metDraw();
  const e = code && d.querySelector(`[data-c="${code}"]`); (e || d).scrollIntoView({ block: 'start' }); e?.querySelector('summary').focus({ preventScroll: true });
}

/* ---------- 「更多」分頁的區塊 ---------- */
function metItem(m) {
  const { s, n, pk } = m, L2 = (a, b) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`; let body = '';
  if (n) {
    body = `<dl>${L2(tx('最佳時段', 'Best time'), `${metMD(n.a)} ${tnHM(n.a)}–${tnHM(n.b)}`)}
      ${L2(tx('無光害處', 'Dark site'), metRate(n.dark, metOff(m)))}
      ${L2(tx('城市裡', 'In a city'), metRate(n.city, metOff(m)))}
      ${L2(tx('放射點', 'Radiant'), tx(`${tnDir(n.az)},仰角 ${Math.round(n.alt)}°(${metRad(s)})`, `${tnDir(n.az)}, ${Math.round(n.alt)}° up (${metRad(s)})`))}
      ${L2(tx('月光', 'Moon'), metMoonTxt(n))}</dl>
      ${metOff(m) ? `<p class="met-w">${esc(tx(`真正的極大在 ${metMD(pk)} ${tnHM(pk)},那時你那裡不適合觀看,實際數量會比上面少。`, `The true peak is ${metMD(pk)} ${tnHM(pk)}, a bad time where you are, so expect fewer than shown.`))}</p>` : ''}`;
  } else body = `<p class="met-w">${esc(obs ? tx('你的位置看不到:放射點不會升到夠高,或天不夠黑。', 'Not visible from your location: the radiant stays too low or the sky is not dark.') : tx(`極大:${metMD(pk)} ${tnHM(pk)}。設定位置後,會算出你那裡的最佳時段和看得到幾顆。`, `Peak: ${metMD(pk)} ${tnHM(pk)}. Set your location for the best time and expected count.`))}</p>`;
  return `<details class="met-i" data-c="${s.c}"${MET.open.has(s.c) ? ' open' : ''}><summary><span class="met-d">${esc(metMD(n ? n.w.dusk : pk))}</span><span class="met-n"><b>${esc(metName(s))}</b>${s.big ? `<em>${esc(tx('三大流星雨', 'Big three'))}</em>` : ''}</span><small>${esc(metWhenShort(m))}</small></summary>
    <div class="met-b">${n ? `<p class="met-nt">${esc(metNightTxt(n))}</p>` : ''}${body}<p>${esc(tx(s.nz, s.ne))}</p>
    <p class="met-s">${esc(tx(`來源:${s.pz} · 速度 ${s.v} 公里/秒 · 活動期 ${s.act.join('–')}`, `From ${s.pe} · ${s.v} km/s · active ${s.act.join('–')}`))}</p>
    <div class="tn-acts">${n ? `<button type="button" class="tn-b main" data-a="look">${ic('eye', 'tiny')} ${esc(tx('預覽天空', 'Preview the sky'))}</button><button type="button" class="tn-b" data-a="cal">${ic('clock', 'tiny')} ${esc(tx('加到行事曆', 'Add to calendar'))}</button>` : ''}${s.com ? `<button type="button" class="tn-b" data-a="com">${ic('planet', 'tiny')} ${esc(tx('看它的母體', 'See its parent body'))}</button>` : ''}</div></div></details>`;
}
function metFbHtml() {
  if (!MET.fb) return `<p class="tn-msg">${esc(tx('載入中…', 'Loading…'))}</p>`;
  if (MET.fb.err) return `<p class="tn-msg">${esc(tx('火球資料讀不到,請稍後再試。', 'Could not load fireballs. Try again later.'))}</p>`;
  const row = (f, i, x) => `<button type="button" class="fb-row" data-f="${x}${i}"><b>${esc(new Date(f.t).toLocaleDateString(locale(), { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' }))}</b><span>${esc(nearestPlace(f.lat, f.lon))}</span><small>${esc(tx(`${f.kt} 千噸`, `${f.kt} kt`))}</small></button>`;
  return `<h4>${esc(tx('最近', 'Latest'))}</h4>${MET.fb.recent.slice(0, 10).map((f, i) => row(f, i, 'r')).join('')}<h4>${esc(tx('1988 年以來最強', 'Strongest since 1988'))}</h4>${MET.fb.top.slice(0, 3).map((f, i) => row(f, i, 't')).join('')}`;
}
function metDraw() {
  const b = MET.box; if (!b || !b.open) return;
  const list = metUpcoming();
  b.querySelector('.met-body').innerHTML = `<p class="tn-msg">${esc(tx('流星是彗星或小行星留下的碎屑,高速撞進大氣而發光。不用望遠鏡:找暗的地方躺著看整片天空,眼睛適應黑暗要 20 分鐘。', 'Meteors are bits of comet or asteroid debris burning up in the air. No telescope needed: find a dark spot, take in the whole sky and give your eyes 20 minutes.'))}</p>
    ${obs ? '' : `<button type="button" class="tn-b main met-loc" id="metLoc">${ic('pin', 'tiny')} ${esc(tx('設定位置,算出最佳時段', 'Set location for best times'))}</button>`}
    <div class="met-l">${list.map(metItem).join('')}</div>
    <small class="tn-f">${esc(tx('資料:國際流星組織 IMO。數量是晴朗天氣下的估計,實際會因天候與每年狀況不同。', 'Data: International Meteor Organization. Counts are clear-sky estimates; real numbers vary.'))}${obs ? esc(tnTzNote()) : ''}</small>
    <h3 class="met-h">${esc(tx('火球:撞進大氣的大塊頭', 'Fireballs: the big ones'))}</h3>
    <p class="tn-msg">${esc(tx('美國政府感測器偵測到的特別亮的流星。點一筆,看它在地球上哪裡爆炸;能量以 TNT 當量表示。', 'Unusually bright meteors seen by US government sensors. Tap one to see where it exploded; energy in TNT equivalent.'))}</p>
    <div class="fb-l">${metFbHtml()}</div>
    <small class="tn-f">${esc(tx('資料:NASA/JPL CNEOS,公布時間常晚幾週,也不是每一顆都有紀錄。', 'Data: NASA/JPL CNEOS. Reports often lag by weeks and are not complete.'))}</small>`;
  const q = b.querySelector('#metLoc'); if (q) q.onclick = () => showPane('obs');
  b.querySelectorAll('.met-i').forEach((d) => {
    const m = list.find((x) => x.s.c === d.dataset.c); d.ontoggle = () => { d.open ? MET.open.add(m.s.c) : MET.open.delete(m.s.c); };
    d.querySelectorAll('[data-a]').forEach((e) => (e.onclick = () => (e.dataset.a === 'look' ? metLook(m) : e.dataset.a === 'cal' ? metCal(m) : solOpenComet(m.s.com))));
  });
  b.querySelectorAll('.fb-row').forEach((e) => (e.onclick = () => metFbShow((e.dataset.f[0] === 'r' ? MET.fb.recent : MET.fb.top)[+e.dataset.f.slice(1)])));
}
async function metLoadFb() {
  if (MET.fb) return;
  try { const r = await fetch('data/fireballs.json'); if (!r.ok) throw new Error(r.status); MET.fb = await r.json(); } catch (e) { console.warn('fireballs', e); MET.fb = { err: true }; }
  metDraw(); if (MET.fb.err) MET.fb = null;
}

/* ---------- 動作 ---------- */
/* 仰望放射點。流星雨可能在好幾個月後,衛星軌道不能推那麼遠,所以預覽時把衛星藏起來 */
function metLook(m) {
  const { s, n } = m; if (selected) select(null);
  lookStart(obs.lon, obs.lat, n.az, Math.max(10, n.alt * 0.85), n.t, null);
  const M = C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(obs.lon, obs.lat, 0)), a = n.az * D2R, e = n.alt * D2R, D = 2e7;
  const pos = C.Matrix4.multiplyByPoint(M, new C.Cartesian3(D * Math.cos(e) * Math.sin(a), D * Math.cos(e) * Math.cos(a), D * Math.sin(e)), new C.Cartesian3());
  cometLookClear();
  COM.lookEnts = [viewer.entities.add({ position: pos, billboard: { image: comMarkerImg(), width: 44, height: 44, disableDepthTestDistance: Number.POSITIVE_INFINITY },
    label: { text: tx(`${s.zh}放射點`, `${s.en} radiant`), font: '600 14px sans-serif', fillColor: C.Color.fromCssColorString('#6ef5c8'), outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, 40), disableDepthTestDistance: Number.POSITIVE_INFINITY } })];
  satPoints.show = false; lines.show = false;
  LOOK.after = () => { satPoints.show = true; lines.show = true; $('#nowBtn').click(); };
  setStatus(tx(`${metMD(n.t)} ${tnHM(n.t)} 的天空。流星會從準星的方向往四面八方散開`, `The sky at ${metMD(n.t)} ${tnHM(n.t)}. Meteors spread out in all directions from the marker`), 9000);
}
function metCal({ s, n }) {
  tnIcs(`met-${s.c}-${new Date(n.t).getUTCFullYear()}`, n.a, Math.max(n.b, n.a + 1800e3), tx(`看${s.zh}`, `Watch the ${s.en}`),
    tx(`最佳 ${tnHM(n.a)}–${tnHM(n.b)};無光害處${metRate(n.dark, metOff({ s, n }))};${metMoonTxt(n)};找暗的地方看整片天空`, `Best ${tnHM(n.a)}–${tnHM(n.b)}; ${metRate(n.dark, metOff({ s, n }))} at a dark site; ${metMoonTxt(n)}`), 'PT1H', tx('開始前 1 小時提醒', '1-hour reminder'));
}
function metFbShow(f) {
  if (MET.fbEnts) MET.fbEnts.forEach((e) => viewer.entities.remove(e));
  MET.fbEnts = null; const again = MET.fbCur === f; MET.fbCur = again ? null : f;
  MET.box.querySelectorAll('.fb-row').forEach((e) => { const on = !again && (e.dataset.f[0] === 'r' ? MET.fb.recent : MET.fb.top)[+e.dataset.f.slice(1)] === f; e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); });
  if (again) return;      // 再點一次:取消標示
  if (selected) select(null);
  const col = C.Color.fromCssColorString('#ffb347'), pos = C.Cartesian3.fromDegrees(f.lon, f.lat, 0), h = (f.alt || 0) * 1000;
  const txt = `${f.t.slice(0, 16).replace('T', ' ')} UTC\n${tx(`約 ${f.kt} 千噸 TNT`, `~${f.kt} kt TNT`)}${f.v ? ` · ${f.v} ${tx('公里/秒', 'km/s')}` : ''}${f.alt ? `\n${tx(`在 ${f.alt} 公里高處爆炸`, `burst at ${f.alt} km`)}` : ''}`;
  MET.fbEnts = [viewer.entities.add({ position: C.Cartesian3.fromDegrees(f.lon, f.lat, h), point: { pixelSize: 13, color: col, outlineColor: C.Color.WHITE, outlineWidth: 2 },
    label: { text: txt, font: '600 14px sans-serif', showBackground: true, backgroundColor: C.Color.fromCssColorString('#0b1220').withAlpha(0.85), fillColor: C.Color.WHITE, pixelOffset: new C.Cartesian2(0, -48), verticalOrigin: C.VerticalOrigin.BOTTOM } }),
    viewer.entities.add({ position: pos, ellipse: { semiMajorAxis: 60000 + 40000 * Math.cbrt(f.kt), semiMinorAxis: 60000 + 40000 * Math.cbrt(f.kt), material: col.withAlpha(0.3), height: 0 } })];
  if (innerWidth <= 760) uxSetLeft(false);
  viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(f.lon, f.lat, 4.5e6), duration: UX.reduced ? 0 : 1.8 });
  setStatus(tx('火球位置(圓圈大小只表示能量,不是受影響範圍)', 'Fireball location (circle size shows energy, not an affected area)'), 6000);
}
function metInit() {
  const pane = document.querySelector('#left .pane[data-pane="more"]'); if (!pane || MET.box) return;
  const d = document.createElement('details'); d.className = 'acc'; d.id = 'secMet'; d.innerHTML = '<summary></summary><div class="met-body"></div>';
  pane.insertBefore(d, pane.querySelector('details')); MET.box = d;
  d.ontoggle = () => { if (d.open) { metDraw(); metLoadFb(); } };
}
function metRefresh() { if (MET.box) { MET.box.querySelector('summary').textContent = tx('流星雨與火球', 'Meteor showers & fireballs'); metDraw(); } }
