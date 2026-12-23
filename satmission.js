/* 衛星面板的「任務說明」:
 *  ① 依 GCAT 的資料(製造商、衛星平台、質量、用途類別、計畫)為每顆在軌酬載組出說明與數據列(data/satinfo.json);
 *  ② 找得到維基百科條目時,顯示完整簡介(中文模式優先用中文維基,沒有就機器翻譯英文)與資訊框的營運單位、任務類型、運載火箭;
 *  ③ 照片只在維基百科有圖時才顯示,沒有就什麼都不顯示(不放示意圖)。
 */
'use strict';

Object.assign(I18N.zh, {
  sm_title: '任務說明', sm_loading: '載入中…', sm_wiki_src: '維基百科', sm_wiki_zh: '維基百科(中文)', sm_data_src: '資料:GCAT(McDowell,CC BY 4.0)、維基百科、CelesTrak',
  sm_mt: '機器翻譯,原文為英文', sm_orig: '看原文', sm_trans: '看翻譯', sm_tr_fail: '無法自動翻譯,以下為英文原文:',
  sm_program: '計畫 / 星座', sm_cat: '用途類別', sm_mf: '製造商', sm_bus: '衛星平台', sm_mass: '質量', sm_size: '尺寸', sm_operator: '運作單位', sm_mtype: '任務類型',
  sm_rocket: '運載火箭', sm_site: '發射場', sm_note: 'GCAT 備註', sm_dry: '乾重 {n} kg', sm_len: '長 {n} m', sm_dia: '直徑 {n} m', sm_span: '翼展 {n} m',
  sm_rb: '火箭本體:把衛星送進軌道後留在軌道上的火箭末級或推進模組。它們沒有任務,也不會再運作,但仍繞著地球飛行,是太空垃圾的來源之一。',
  sm_deb: '碎片:衛星或火箭解體、碰撞,或任務過程中釋放出的碎塊與零件。它們已經沒有功能,但仍以高速繞地球飛行,對運作中的衛星有碰撞風險。',
  sm_gen_is: '{name}是{owner}的{cat}衛星。', sm_gen_is_noowner: '{name}是一顆{cat}衛星。', sm_gen_plain: '{name}是一顆在地球軌道上的衛星。',
  sm_gen_mf: '由 {mf} 製造', sm_gen_bus: '(衛星平台:{bus})', sm_gen_mass: '發射質量約 {m} kg', sm_gen_launch: '於 {date} 自{site}發射', sm_gen_launch_nosite: '於 {date} 發射',
  sm_gen_orbit: '目前在{orbit}繞行地球,平均高度約 {alt} km', sm_cat_uncertain: '(可能)',
  sm_o_LEO: '低地球軌道(LEO)', sm_o_MEO: '中地球軌道(MEO)', sm_o_GEO: '地球同步軌道(GEO)', sm_o_HEO: '高橢圓軌道(HEO)',
});
Object.assign(I18N.en, {
  sm_title: 'Mission', sm_loading: 'Loading…', sm_wiki_src: 'Wikipedia', sm_wiki_zh: 'Wikipedia (Chinese)', sm_data_src: 'Data: GCAT (McDowell, CC BY 4.0), Wikipedia, CelesTrak',
  sm_mt: 'machine translated', sm_orig: 'Show original', sm_trans: 'Show translation', sm_tr_fail: 'Could not translate; showing the original:',
  sm_program: 'Program / constellation', sm_cat: 'Purpose', sm_mf: 'Manufacturer', sm_bus: 'Satellite bus', sm_mass: 'Mass', sm_size: 'Size', sm_operator: 'Operator', sm_mtype: 'Mission type',
  sm_rocket: 'Launch vehicle', sm_site: 'Launch site', sm_note: 'GCAT note', sm_dry: 'dry {n} kg', sm_len: 'length {n} m', sm_dia: 'diameter {n} m', sm_span: 'span {n} m',
  sm_rb: 'Rocket body: an upper stage or propulsion module left in orbit after delivering a satellite. It has no mission and no longer operates, but keeps circling Earth and is one source of space debris.',
  sm_deb: 'Debris: fragments and parts released by break-ups, collisions or normal mission operations. They no longer serve any function but still orbit Earth at high speed and pose a collision risk to working satellites.',
  sm_gen_is: '{name} is {a} {cat} satellite operated by {owner}.', sm_gen_is_noowner: '{name} is {a} {cat} satellite.', sm_gen_plain: '{name} is a satellite in Earth orbit.',
  sm_gen_mf: 'Built by {mf}', sm_gen_bus: ' (bus: {bus})', sm_gen_mass: 'launch mass about {m} kg', sm_gen_launch: 'launched on {date} from {site}', sm_gen_launch_nosite: 'launched on {date}',
  sm_gen_orbit: 'currently orbiting Earth in {orbit}, at a mean altitude of about {alt} km', sm_cat_uncertain: ' (probable)',
  sm_o_LEO: 'low Earth orbit (LEO)', sm_o_MEO: 'medium Earth orbit (MEO)', sm_o_GEO: 'geosynchronous orbit (GEO)', sm_o_HEO: 'highly elliptical orbit (HEO)',
});

// GCAT 用途類別碼
const SM_CAT = {
  COM: ['通訊', 'communications'], IMG: ['光學成像', 'optical imaging'], 'IMG-R': ['雷達成像', 'radar imaging'], TECH: ['技術驗證', 'technology demonstration'],
  CAL: ['校準', 'calibration'], SS: ['太空站', 'space station'], SIG: ['訊號情報', 'signals intelligence'], NAV: ['導航', 'navigation'], SCI: ['科學', 'science'],
  MET: ['氣象', 'weather'], PLAN: ['行星探測', 'planetary exploration'], AST: ['天文觀測', 'astronomy'], EW: ['電子戰', 'electronic warfare'], RO: ['無線電掩星', 'radio occultation'],
  EO: ['地球觀測', 'Earth observation'], EDU: ['教育', 'educational'], BIO: ['生物', 'biology'], MIL: ['軍事', 'military'], EW2: ['電子戰', 'electronic warfare'],
};
function smCat(code) {
  if (!code) return '';
  const unc = code.includes('?');
  const parts = code.replace('?', '').split('/').map((c) => (SM_CAT[c] ? SM_CAT[c][lang === 'zh' ? 0 : 1] : '')).filter(Boolean);
  return parts.length ? parts.join(lang === 'zh' ? '、' : ' / ') + (unc ? t('sm_cat_uncertain') : '') : '';
}

const SM = { infoP: null, cache: new Map() };
function loadSatInfo() {
  if (SM.infoP) return SM.infoP;
  SM.infoP = (async () => {
    const hit = await idbGet('satinfo');
    if (hit && Date.now() - hit.t < 7 * 864e5) return hit.d;
    try {
      const r = await fetch('data/satinfo.json');
      if (!r.ok) return {};
      const j = await r.json();
      idbSet('satinfo', { t: Date.now(), d: j.info });
      return j.info;
    } catch { return {}; }
  })();
  return SM.infoP;
}

/* ---------- 維基百科 ---------- */
const smNorm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const SM_KW = /satellite|spacecraft|space station|telescope|constellation|probe|capsule|module|navigation/i;
function smStripWiki(v) {
  return v.replace(/<ref[^>]*?\/>|<ref[^>]*>[\s\S]*?<\/ref>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/<br\s*\/?>/gi, '; ').replace(/'''?/g, '').replace(/\s+/g, ' ').trim().replace(/^[;\s]+|[;\s]+$/g, '');
}
async function smInfobox(title) {
  try {
    const j = await (await fetch('https://en.wikipedia.org/w/api.php?action=parse&prop=wikitext&section=0&format=json&origin=*&redirects=1&page=' + encodeURIComponent(title))).json();
    const txt = j.parse?.wikitext?.['*'] || '';
    const i = txt.toLowerCase().indexOf('{{infobox');
    if (i < 0) return {};
    let depth = 0, k = i;
    for (; k < txt.length - 1; k++) {
      if (txt.substr(k, 2) === '{{') { depth++; k++; } else if (txt.substr(k, 2) === '}}') { depth--; k++; if (depth === 0) break; }
    }
    const out = {};
    for (const m of txt.slice(i, k + 1).matchAll(/^\s*\|\s*([a-z_0-9 ]+?)\s*=\s*([\s\S]*?)(?=^\s*\|\s*[a-z_0-9 ]+?\s*=|$(?![\s\S]))/gim)) {
      const key = m[1].trim().toLowerCase().replace(/ /g, '_');
      if (['operator', 'manufacturer', 'mission_type', 'launch_rocket', 'launch_site', 'carrier_rocket', 'status'].includes(key)) {
        const v = smStripWiki(m[2]);
        if (v && v.length < 160 && !/^\{|\}$/.test(v)) out[key] = v;
      }
    }
    return out;
  } catch { return {}; }
}
async function smWiki(s) {
  if (SM.cache.has(s.id)) return SM.cache.get(s.id);
  let res = null;
  try {
    const ty = s.meta?.OBJECT_TYPE;
    if (ty === 'R/B' || ty === 'DEB') throw new Error('skip');
    const rule = SAT_WIKI.find(([re]) => re.test(s.name));
    const base = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=extracts%7Cpageimages%7Cinfo%7Clanglinks&exintro=1&explaintext=1&exsentences=6&piprop=thumbnail&pithumbsize=640&inprop=url&lllang=zh&lllimit=1';
    let pages;
    if (rule) pages = Object.values((await (await fetch(base + '&titles=' + encodeURIComponent(rule[1]))).json()).query?.pages || {});
    else {
      const nm = s.name.replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s+/g, ' ').trim();
      const j = await (await fetch(base + '&generator=search&gsrlimit=5&gsrsearch=' + encodeURIComponent(nm + ' satellite'))).json();
      // 標題必須和衛星名稱「完全相符」(忽略大小寫、空格、連字號),避免配到不相干的條目
      pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).filter((p) => smNorm(p.title.replace(/\(.*?\)/g, '')) === smNorm(nm) && SM_KW.test(p.extract || ''));
    }
    const p = pages.find((q) => q.extract && !q.missing);
    if (p) {
      res = { title: p.title, url: p.fullurl, extract: p.extract, thumb: p.thumbnail?.source || '', zhTitle: p.langlinks?.[0]?.['*'] || '' };
      // 找到的是「同系列但不是這一顆」的條目(例如 FORMOSAT-8A 配到 Formosat-5)→ 在畫面上標明
      const a = smNorm(s.name.replace(/\(.*?\)|\[.*?\]/g, '')), b = smNorm(p.title.replace(/\(.*?\)/g, ''));
      let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++;
      res.series = a !== b && !a.includes(b) && !b.includes(a) && k >= 5;
      res.infobox = await smInfobox(p.title);
    }
  } catch {}
  SM.cache.set(s.id, res);
  return res;
}

/* ---------- 版面 ---------- */
function satMissionHtml() {
  return `<div id="satPhoto" class="photo"></div><div class="sec msn${SM.open ? ' open' : ''}" id="satMission"><h3>${esc(t('sm_title'))}</h3><div id="smBody" class="ldesc muted">${esc(t('sm_loading'))}</div><button type="button" class="sm-more" id="smMore"></button></div>`;
}
const fmtKg = (v) => (v >= 100 ? Math.round(v).toLocaleString(locale()) : String(+(+v).toFixed(1)));

function smGenerated(s, gi) {
  const lg = typeof LEGENDS !== 'undefined' && LEGENDS.find((x) => String(x[0]) === s.id);   // 有寫過冷知識的明星衛星:先講重點,再接規格
  return (lg ? tx(lg[1], lg[2] + ' ') : '') + smSpec(s, gi);
}
function smSpec(s, gi) {
  const m = s.meta || {}, ty = m.OBJECT_TYPE;
  if (ty === 'R/B') return t('sm_rb');
  if (ty === 'DEB') return t('sm_deb');
  const owner = m.OWNER && m.OWNER !== 'UNK' ? pair(OWNERS, m.OWNER) : '', cat = smCat(gi?.cat);
  const n = s.rec.no / 60, alt = Math.cbrt(MU / (n * n)) - RE, a = /^[aeiou]/i.test(cat) ? 'an' : 'a';
  const first = cat ? (owner ? t('sm_gen_is', { name: s.name, owner, cat, a }) : t('sm_gen_is_noowner', { name: s.name, cat, a })) : t('sm_gen_plain', { name: s.name });
  const cl = [];
  if (gi?.mf) cl.push(t('sm_gen_mf', { mf: gi.mf }) + (gi.bus ? t('sm_gen_bus', { bus: gi.bus }) : ''));
  else if (gi?.bus) cl.push(t('sm_gen_bus', { bus: gi.bus }).replace(/^[\s(]+|[)]$/g, ''));
  if (gi?.m) cl.push(t('sm_gen_mass', { m: fmtKg(gi.m) }));
  if (m.LAUNCH_DATE) cl.push(m.LAUNCH_SITE && LSITES[m.LAUNCH_SITE] ? t('sm_gen_launch', { date: m.LAUNCH_DATE, site: pair(LSITES, m.LAUNCH_SITE) }) : t('sm_gen_launch_nosite', { date: m.LAUNCH_DATE }));
  cl.push(t('sm_gen_orbit', { orbit: t('sm_o_' + s.cls), alt: Math.round(alt).toLocaleString(locale()) }));
  const sep = lang === 'zh' ? ',' : ', ';
  return first + (lang === 'zh' ? '' : ' ') + cl.join(sep).replace(/^./, (c) => c) + (lang === 'zh' ? '。' : '.');
}
function smFacts(gi, wiki) {
  const cap = (v) => (lang === 'en' && v ? v.charAt(0).toUpperCase() + v.slice(1) : v);
  const rows = [], add = (k, v) => v && rows.push(`<dt>${esc(t(k))}</dt><dd>${esc(cap(v))}</dd>`);
  if (gi) {
    add('sm_program', gi.pg);
    add('sm_cat', smCat(gi.cat));
    add('sm_mf', gi.mf || wiki?.infobox?.manufacturer);
    add('sm_bus', gi.bus);
    if (gi.m) add('sm_mass', fmtKg(gi.m) + ' kg' + (gi.dm ? ` (${t('sm_dry', { n: fmtKg(gi.dm) })})` : ''));
    const sz = [gi.l && t('sm_len', { n: gi.l }), gi.d && t('sm_dia', { n: gi.d }), gi.s && t('sm_span', { n: gi.s })].filter(Boolean);
    add('sm_size', sz.join(lang === 'zh' ? '、' : ', '));
  } else add('sm_mf', wiki?.infobox?.manufacturer);
  const ib = wiki?.infobox || {};
  add('sm_operator', ib.operator); add('sm_mtype', ib.mission_type); add('sm_rocket', ib.launch_rocket || ib.carrier_rocket); add('sm_site', ib.launch_site);
  return rows.length ? `<dl>${rows.join('')}</dl>` : '';
}

async function fillSatMission(s) {
  const alive = () => infoCtx?.kind === 'sat' && infoCtx.s === s && $('#smBody');
  // 預設只留三行摘要,維基全文與製造商等數據按「展開」才看;展開狀態換衛星時沿用
  const mb = $('#smMore'), sync = () => { mb.textContent = SM.open ? tx('收合', 'Show less') : tx('展開完整介紹', 'Read more'); mb.setAttribute('aria-expanded', String(!!SM.open)); };
  mb.onclick = () => { SM.open = !SM.open; $('#satMission').classList.toggle('open', SM.open); sync(); };
  sync();
  const gi = (await loadSatInfo())[s.id] || null;
  if (!alive()) return;
  const body = $('#smBody');
  body.classList.remove('muted');
  const gcmNote = gi?.cm ? `<div id="smNote" class="muted small"></div>` : '';
  body.innerHTML = `<p id="smLead">${esc(smGenerated(s, gi))}</p><div id="smWiki"></div>${gcmNote}<div id="smFacts">${smFacts(gi, null)}</div><div class="muted small">${esc(t('sm_data_src'))}</div>`;
  if (gi?.cm) {                                           // GCAT 的一句話備註(英文),中文模式翻譯
    const el = $('#smNote');
    el.textContent = `${t('sm_note')}: ${gi.cm}`;
    if (lang === 'zh') translateToZh(gi.cm).then((z) => { if (alive() && $('#smNote') && z) $('#smNote').textContent = `${t('sm_note')}:${z}`; }).catch(() => {});
  }
  const wiki = await smWiki(s);
  if (!alive() || !wiki) return;
  $('#smFacts').innerHTML = smFacts(gi, wiki);
  if (wiki.thumb && $('#satPhoto')) {                    // 有圖才顯示(等圖片確實載入成功再插入,避免破圖或載入前留一塊黑框)
    const ph = $('#satPhoto'), im = new Image();
    im.referrerPolicy = 'no-referrer'; im.alt = wiki.title || '';
    im.onload = () => {
      if (!alive() || !$('#satPhoto')) return;
      ph.innerHTML = `<div class="cap">${esc(wiki.title)} · <a target="_blank" rel="noopener" href="${esc(wiki.url || '#')}">Wikipedia</a></div>`;
      ph.insertBefore(im, ph.firstChild);
    };
    im.src = wiki.thumb;
  }
  const box = $('#smWiki');
  if (wiki.series) box.insertAdjacentHTML('beforebegin', `<div class="sm-series">${esc(t('sm_series', { title: wiki.title }))}</div>`);
  if (lang !== 'zh') { box.innerHTML = `<div class="smw">${esc(wiki.extract)}</div><div class="muted small">${esc(wiki.title)} · <a target="_blank" rel="noopener" href="${esc(wiki.url)}">${esc(t('sm_wiki_src'))}</a></div>`; return; }
  box.innerHTML = `<div class="muted small">${esc(t('sm_loading'))}</div>`;
  const z = await wikiZhExtract(wiki.title);
  if (!alive() || lang !== 'zh') return;
  if (z) { box.innerHTML = `<div class="smw">${esc(z.text)}</div><div class="muted small">${esc(wiki.title)} · <a target="_blank" rel="noopener" href="${esc(z.url)}">${esc(t('sm_wiki_zh'))}</a></div>`; return; }
  let tr = null;
  try { tr = await translateToZh(wiki.extract); } catch {}
  if (!alive() || lang !== 'zh') return;
  if (!tr) { box.innerHTML = `<div class="muted small">${esc(t('sm_tr_fail'))}</div><div class="smw">${esc(wiki.extract)}</div>`; return; }
  box.innerHTML = `<div class="smw" id="smTxt">${esc(tr)}</div><div class="muted small">${esc(t('sm_mt'))} · <a href="#" id="smTog">${esc(t('sm_orig'))}</a> · <a target="_blank" rel="noopener" href="${esc(wiki.url)}">${esc(t('sm_wiki_src'))}</a></div>`;
  let orig = false;
  $('#smTog').onclick = (e) => { e.preventDefault(); orig = !orig; $('#smTxt').textContent = orig ? wiki.extract : tr; e.target.textContent = t(orig ? 'sm_trans' : 'sm_orig'); };
}

Object.assign(I18N.zh, { sm_series: '延伸參考:此衛星沒有獨立條目,以下是同系列「{title}」的介紹,不是這一顆本身。' });
Object.assign(I18N.en, { sm_series: 'Related reference: this satellite has no article of its own; the text below is about the same series, "{title}", not this exact satellite.' });
