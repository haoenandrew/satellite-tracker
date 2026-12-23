// 沒有 node 也能做的靜態檢查:在瀏覽器裡跑 ESLint(未定義的名稱、重複鍵…)、跨檔重複宣告、缺翻譯、缺圖示。
// 用法(本機頁面的 console):await (await import('/scripts/dev/lint.js')).lint()
const CDN = 'https://cdn.jsdelivr.net/npm/';
export async function lint() {
  const { Linter } = await import(CDN + 'eslint-linter-browserify@8.57.0/linter.mjs');
  const { parse } = await import(CDN + 'acorn@8.11.3/dist/acorn.mjs');
  const files = ('app asteroids back beginner body catalog comets dashboard earthmodels events exo ffwd film film_map film_sets fun guide i18n icons journey landing meteors models observer perf phasec phased phasee planets_fx rockets-svg rockets satmission sites sky solar solar5 theatre tonight tours ui2 ux voyage voyage_deep voyage_land voyage_launch voyage_mars voyage_moon voyage_rockets voyage_small').split(' ');
  const src = {}, G = { Cesium: 'readonly', satellite: 'readonly', Astronomy: 'readonly', Translator: 'readonly' }, decl = {}, out = [];
  await Promise.all(files.map(async f => { src[f] = await (await fetch('/' + f + '.js')).text(); }));
  const names = (p, o) => {
    if (!p) return;
    if (p.type === 'Identifier') o.push(p.name);
    else if (p.type === 'ObjectPattern') p.properties.forEach(q => names(q.value || q.argument, o));
    else if (p.type === 'ArrayPattern') p.elements.forEach(q => names(q, o));
    else if (p.type === 'AssignmentPattern') names(p.left, o);
  };
  for (const f of files) {
    const o = [];
    parse(src[f], { ecmaVersion: 2022, sourceType: 'script' }).body.forEach(n => {
      if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') o.push(n.id.name);
      if (n.type === 'VariableDeclaration') n.declarations.forEach(d => names(d.id, o));
    });
    o.forEach(x => { (decl[x] = decl[x] || []).push(f); G[x] = 'writable'; });
    for (const x of src[f].matchAll(/window\.([A-Za-z_$][\w$]*)\s*=[^=]/g)) G[x[1]] = 'writable';
  }
  const rules = { 'no-constant-condition': [2, { checkLoops: false }] };
  'no-undef no-dupe-keys no-unreachable no-const-assign no-dupe-else-if no-duplicate-case no-self-assign no-func-assign use-isnan valid-typeof no-unsafe-negation no-self-compare no-dupe-args getter-return no-unsafe-finally'.split(' ').forEach(r => { rules[r] = 2; });
  const L = new Linter();
  for (const f of files) for (const r of L.verify(src[f], { env: { browser: true, es2022: true }, globals: G, parserOptions: { ecmaVersion: 2022 }, rules })) out.push(f + ':' + r.line + ' ' + r.message);
  const used = new Set(), ics = new Set();
  for (const f of files) {
    for (const x of src[f].matchAll(/\bt\('(\w+)'/g)) used.add(x[1]);
    for (const x of src[f].matchAll(/\bic\('([\w-]+)'/g)) ics.add(x[1]);
  }
  document.querySelectorAll('[data-i18n],[data-i18n-title],[data-i18n-ph]').forEach(e => ['i18n', 'i18nTitle', 'i18nPh'].forEach(a => e.dataset[a] && used.add(e.dataset[a])));
  const zh = Object.keys(I18N.zh), en = Object.keys(I18N.en);
  return {
    eslint: out, dup: Object.entries(decl).filter(([, v]) => v.length > 1).map(([k, v]) => k + ': ' + v),
    noEn: zh.filter(k => !(k in I18N.en)), noZh: en.filter(k => !(k in I18N.zh)), noKey: [...used].filter(k => !(k in I18N.zh)), noIcon: [...ics].filter(k => !ICONS[k])
  };
}
