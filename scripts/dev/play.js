/* 開發工具:不靠 rAF,用固定步長把整部重播跑完(每 step 秒算一格),檢查錯誤、字幕、章節、數據是否有 NaN。await playAll(keys?, step) */
window.playAll = async (keys, step = 0.7) => {
  const out = [], W8 = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const k of keys || Object.keys(FILM.films)) { const e0 = ER.length; filmStart(k); for (let i = 0; i < 600 && FILM.S && FILM.S.wait; i++) await W8(50); const S = FILM.S; if (!S) { out.push(k + ' FAILED ' + ER.slice(e0).join('|')); continue; } cancelAnimationFrame(SOL.raf); let n = 0, nan = 0, caps = new Set(), bad = []; while (FILM.S === S && n < 900) { filmFrame(step); filmRender(); n++; const t = FILM.el.querySelector('#fChap').textContent + (document.getElementById('lvHud')?.textContent || ''); if (/NaN|undefined|Infinity/.test(t)) { nan++; if (bad.length < 3) bad.push(S.i + ':' + t); } const q = S.cap ? [S.cap[2], S.cap[4]] : [S.shots[S.i].cap], c = q.filter(Boolean).map((x) => L(...x)).join(''); if (/undefined/.test(c)) bad.push('cap' + S.i); if (c) caps.add(c); if (n % 12 === 0) await W8(0); }
    const m = S.shots.map((x) => x.m && x.m[0]).filter((x) => x != null), mono = m.every((x, i) => !i || x >= m[i - 1] - 1e-6); out.push(`${k} ${Math.round(S.total)}s shots ${S.shots.length} caps ${caps.size} end ${!!S.stay} nan ${nan} mono ${mono} err ${ER.length - e0} ${bad.join(' / ')}`); }
  filmStop(false); return out;
};
