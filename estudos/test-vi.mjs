import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import http from 'http'; import fs from 'fs'; import path from 'path';
const ROOT = '/home/claude/mister-vi', OUT = '/home/claude/tools-to/vshots'; fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8770);
const seed = JSON.parse(fs.readFileSync(ROOT + '/ratings.json'));
let s0 = 9; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const top = t => Object.values(seed.tours[t].p).filter(r => r[11] > 0 && r[11] <= 120).sort((a, b) => a[11] - b[11]).map(r => ({ n: r[0], ioc: r[1], rk: r[11], e: r[2] }));
const PL = { atp: top('atp'), wta: top('wta') };
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const TOD = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replace(/-/g, '');
const EVN = { atp: ['Nitto ATP Finals', 'Rolex Paris Masters', 'Erste Bank Open', 'Swiss Indoors Basel', 'Shanghai Masters'], wta: ['WTA Finals', 'Hong Kong Tennis Open', 'Ningbo Open', 'Wuhan Open', 'China Open'] };
let cid = 900000;
function day(tour, d) {
  const dt = new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8), 11));
  const comps = [];
  const n = 6, sh = [...PL[tour]].sort(() => rnd() - .5);
  for (let k = 0; k < n; k++) {
    const A = sh[2 * k], B = sh[2 * k + 1]; const pA = 1 / (1 + Math.pow(10, (B.e - A.e) / 400));
    const date = new Date(dt.getTime() + k * 90 * 60e3).toISOString().replace(/\.\d{3}Z$/, 'Z');
    const state = d < TOD ? 'post' : d > TOD ? 'pre' : (k === 0 ? 'in' : k === 1 ? 'post' : 'pre');
    const aw = rnd() < pA; const sets = [];
    if (state !== 'pre') { let wa = 0, wb = 0; while (wa < 2 && wb < 2) { const aSet = rnd() < (aw ? 0.7 : 0.3); const g = [6, Math.floor(rnd() * 5)]; if (rnd() < 0.15) { g[0] = 7; g[1] = 6; } sets.push(aSet ? g : [g[1], g[0]]); aSet ? wa++ : wb++; if (state === 'in' && sets.length === 1) break; } }
    const fin = state === 'post';
    const wA = fin && sets.filter(x => x[0] > x[1]).length > sets.filter(x => x[1] > x[0]).length;
    const ath = (P, i) => ({ id: String(cid + i), order: i + 1, homeAway: i ? 'away' : 'home', winner: fin ? (i === 0 ? wA : !wA) : false, athlete: { displayName: P.n, shortName: P.n, flag: { alt: P.ioc } }, curatedRank: { current: P.rk }, linescores: sets.map(x => ({ value: i ? x[1] : x[0] })) });
    const c = { id: String(cid++), date, status: { type: { state, completed: fin, description: fin ? 'Final' : state === 'in' ? 'In Progress' : 'Scheduled', shortDetail: fin ? 'Final' : '' } }, round: { displayName: 'Round of 16' }, competitors: [ath(A, 0), ath(B, 1)] };
    if (state === 'pre' && k % 2 === 0) c.odds = [{ provider: { name: 'ESPN BET' }, homeTeamOdds: { moneyLine: pA > .5 ? -Math.round(100 * pA / (1 - pA)) - 15 : Math.round(100 * (1 - pA) / pA) - 15 }, awayTeamOdds: { moneyLine: pA > .5 ? Math.round(100 * pA / (1 - pA)) - 15 : -Math.round(100 * (1 - pA) / pA) - 15 } }];
    comps.push(c);
  }
  const wk = Math.floor(dt.getTime() / (7 * 864e5)) % 5;
  return { events: [{ id: tour + wk, name: EVN[tour][wk], date: dt.toISOString(), groupings: [{ grouping: { slug: tour === 'atp' ? 'mens-singles' : 'womens-singles', displayName: tour === 'atp' ? "Men's Singles" : "Women's Singles" }, competitions: comps }, { grouping: { slug: 'mens-doubles', displayName: "Men's Doubles" }, competitions: [] }] }] };
}
const cache = {};
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
let calls = 0;
await ctx.route(/site\.api\.espn\.com/, r => { calls++; const u = new URL(r.request().url()); const t = u.pathname.includes('/wta/') ? 'wta' : 'atp', d = u.searchParams.get('dates'); const k = t + d; cache[k] = cache[k] || day(t, d); r.fulfill({ json: cache[k] }); });
await ctx.route(/fonts\./, r => r.abort());
await ctx.route(/flagcdn/, r => r.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync('/home/claude/tools-to/fake-flag.png') }));
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
await pg.goto('http://localhost:8770/'); await pg.waitForFunction(() => window.SEED || typeof SEED !== 'undefined' && SEED, null, { timeout: 15000 }); await pg.waitForTimeout(300);
await pg.screenshot({ path: OUT + '/0-vazio.png' });
const t0 = Date.now();
await pg.evaluate(() => refresh()); await pg.waitForFunction(() => !BUSY, null, { timeout: 180000 });
console.log('atualização:', ((Date.now() - t0) / 1000).toFixed(1) + 's', 'pedidos', calls);
const st = await pg.evaluate(() => ({ jogos: Object.keys(DB.m).length, elo: Object.keys(DONE).length, pu: Object.keys(PU.atp).length + Object.keys(PU.wta).length, preds: Object.keys(PREDS).length, slips: Object.keys(SLIPS), pil: BETS.filter(b => b.acc === 'pi').length }));
console.log('estado:', JSON.stringify(st));
console.log('tbd', JSON.stringify(await pg.evaluate(() => {
  const base = Object.values(DB.m).find(x => x.s === 'pre' && x.ed === today()) || Object.values(DB.m).find(x => x.s === 'pre');
  const m = JSON.parse(JSON.stringify(base)); m.id = 'atpTBD1'; m.a = { n: 'TBD', rk: 0 }; m.b = { n: 'TBD', rk: 0 }; delete m.o; DB.m[m.id] = m;
  const inSafe0 = safeCands(m.ed).filter(c => c.m.id === m.id).length;
  const F = LS.get('boss', { v: 1, legs: {} }); F.legs['atpTBD1|tg|o|16.5'] = { id: 'atpTBD1|tg|o|16.5', g: 'atpTBD1', gl: 'TBD vs TBD', lb: 'Mais de 16,5 jogos', d: m.d, st: 'open', p: 0.9, t: Date.now() }; LS.set('boss', F);
  const keep = Object.keys(DB.m).length - 1;
  const n = purgePh();
  return { inSafeAntes: inSafe0, apagados: n, aindaLa: !!DB.m.atpTBD1, fichaLimpa: !LS.get('boss', {}).legs['atpTBD1|tg|o|16.5'], outrosIntactos: Object.keys(DB.m).length === keep, isPh: ['TBD', 'Qualifier', 'Bye', 'Carlos Alcaraz', 'Tbd'].map(isPh) };
})));
const ex = await pg.evaluate(() => { const m = Object.values(DB.m).find(x => x.s === 'pre' && x.o); const P = predict(m); return { jogo: mLabel(m), sf: m.sf, ev: m.ev, pA: r2(P.pA), pElo: r2(P.pElo), pNV: P.pNV && r2(P.pNV), eg: r2(P.eg), soma: r2(P.D.reduce((s, x) => s + x.p, 0)), o215: r2(probs(P, 'tg', 'o', 21.5).w), h35: r2(probs(P, 'hg', P.fav, -3.5).w), value: P.value && selLabel(m, P.value.mk, P.value.sel, P.value.line) }; });
console.log('exemplo:', JSON.stringify(ex));
await pg.screenshot({ path: OUT + '/1-inicio.png', fullPage: true });
await pg.click('#nav button[data-v=jogos]'); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + '/2-jogos.png', fullPage: true });
await pg.evaluate(() => { const m = Object.values(DB.m).filter(x => x.s === 'pre' && x.ed === ymdAdd(today(), 1)).sort((a, b) => a.d < b.d ? -1 : 1)[0]; GT = 'ana'; openMatch(m.id); }); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + '/3-ficha.png' });
for (const [t, f] of [['Jogos e sets', '3b-jogos'], ['Jogadores', '3c-jogadores'], ['Odds da Betano', '3d-odds']]) { await pg.click(`#sheetBox .pill:has-text("${t}")`); await pg.waitForTimeout(200); await pg.screenshot({ path: OUT + '/' + f + '.png' }); }
await pg.fill('#oA', '1,80'); await pg.fill('#oB', '2,05'); await pg.click('text=Guardar e recalcular'); await pg.waitForTimeout(200); await pg.screenshot({ path: OUT + '/3e-odds-ok.png' });
await pg.click('text=Apostar neste jogo'); await pg.waitForTimeout(200); await pg.fill('#bStake', '2'); await pg.dispatchEvent('#bOdd', 'input'); await pg.screenshot({ path: OUT + '/4-aposta.png' });
await pg.click('#bGo'); await pg.waitForTimeout(200); await pg.click('text=Fechar');
// boletim seguro
await pg.evaluate(() => { try { closeSheet(); } catch (e) {} DAY = 1; go('jogos'); window.scrollTo(0, 0); }); await pg.waitForTimeout(200);
const ss = await pg.evaluate(() => ({ n: SS.C.length, legs: SS.C.slice(0, 5).map(c => c.lb + ' ' + pct(c.p)) })); console.log('boletim:', JSON.stringify(ss));
if (ss.n) { await pg.evaluate(() => window.scrollTo(0, 0)); await pg.click('text=Registar múltipla'); await pg.waitForTimeout(300); const tmsg = await pg.evaluate(() => document.querySelector('#toast').textContent); console.log('sem odds reais →', tmsg); const ods = await pg.$$('.leg input.od'); for (const o of ods) { await o.fill('1,18'); await o.dispatchEvent('input'); } await pg.fill('#ssStake', '1'); await pg.click('text=Registar múltipla'); await pg.waitForTimeout(200); await pg.click('text=Fechar'); }
// analisar manual
await pg.click('#nav button[data-v=analisar]'); await pg.waitForTimeout(200);
await pg.fill('#an_a', 'shel'); await pg.dispatchEvent('#an_a', 'input'); await pg.waitForTimeout(150); await pg.screenshot({ path: OUT + '/5-analisar.png' });
await pg.fill('#an_a', 'Ben Shelton'); await pg.fill('#an_b', 'Rafael Jodar'); await pg.evaluate(() => anGo()); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + '/5b-manual.png' });
const man = await pg.evaluate(() => { const m = Object.values(MAN)[0].m; const P = predict(m); return { a: m.a.n, b: m.b.n, pA: r2(P.pA), eA: Math.round(P.A.e), eB: Math.round(P.B.e), novoB: !!P.B.nov }; }); console.log('manual:', JSON.stringify(man));
await pg.evaluate(() => closeSheet());
// liquidar: fingir que os jogos de hoje acabaram
const set = await pg.evaluate(() => { Object.values(DB.m).filter(m => m.s !== 'post' && m.ed <= ymdAdd(today(), 1)).forEach(m => { m.s = 'post'; m.sets = [[6, 4], [3, 6], [6, 3]]; m.w = 'a'; }); const n = settleAll(); return { n, bets: BETS.map(b => [b.acc, b.lb, b.st, r2(b.ret)]) }; }); console.log('liquidação:', JSON.stringify(set));
await pg.click('#nav button[data-v=contas]'); await pg.waitForTimeout(200); await pg.screenshot({ path: OUT + '/6-contas.png', fullPage: true });
await pg.evaluate(() => { CT = 'duelo'; render(); }); await pg.waitForTimeout(150); await pg.screenshot({ path: OUT + '/7-duelo.png' });
await pg.click('#nav button[data-v=mais]'); await pg.waitForTimeout(150); await pg.screenshot({ path: OUT + '/8-mais.png' });
await pg.evaluate(() => openRank()); await pg.waitForTimeout(200); await pg.screenshot({ path: OUT + '/9-rank.png' });
await pg.evaluate(() => { closeSheet(); openStats(); }); await pg.waitForTimeout(200); await pg.screenshot({ path: OUT + '/10-stats.png' });
console.log('boss-feed', JSON.stringify(await pg.evaluate(() => { const F = LS.get('boss', null); if (!F) return null; const L = Object.values(F.legs); const st = {}; L.forEach(l => st[l.st] = (st[l.st] || 0) + 1); return { app: F.app, n: L.length, st, ex: L.slice(0, 2).map(l => l.lb + ' ' + l.p + ' ' + l.mkn + ' ' + JSON.stringify(l.seg)) }; })));
console.log('filtro', JSON.stringify(await pg.evaluate(() => {
  const src = Object.values(DB.m).filter(m => m.s === 'post').slice(-6); const dd = new Date(Date.now() + 26 * 3600e3);
  src.forEach((m0, i) => { const m = JSON.parse(JSON.stringify(m0)); m.id = 'tst' + i; m.s = 'pre'; m.w = null; m.sets = []; m.d = new Date(dd.getTime() + i * 3600e3).toISOString(); m.ed = ymdOf(new Date(m.d)); m.ev = i < 3 ? 'Torneio Teste 2026' : 'Outro Open'; m.rd = 'Round 1'; DB.m[m.id] = m; });
  const T = Object.values(DB.m).filter(m => m.s === 'pre'); const ev0 = T[0] || Object.values(DB.m).sort((a, b) => a.d < b.d ? 1 : -1)[0]; if (!T.length) return { semPre: Object.keys(DB.m).length, estados: [...new Set(Object.values(DB.m).map(m => m.s))] }; const k = evKey(ev0);
  const day = ev0.ed; const nAll = Object.values(DB.m).filter(m => m.ed === day && m.s === 'pre').length;
  const legsAntes = Object.values(LS.get('boss', { legs: {} }).legs).filter(l => l.st === 'open' && DB.m[l.g] && evKey(DB.m[l.g]) === k).length;
  hideEv(k, true); bossFeed();
  const r = { torneio: k, jogosDia: nAll, visiveis: Object.values(DB.m).filter(m => m.ed === day && m.s === 'pre' && vis(m)).length,
    noSeguro: safeCands(day).filter(c => evKey(c.m) === k).length, legsAntes,
    legsDepois: Object.values(LS.get('boss', { legs: {} }).legs).filter(l => l.st === 'open' && DB.m[l.g] && evKey(DB.m[l.g]) === k).length };
  // qualificação escondida por omissão
  const q = Object.values(DB.m).find(m => m.s === 'pre' && evKey(m) !== k); const rd0 = q.rd; q.rd = 'Qualifying 1st Round'; r.qEscondida = !vis(q); CFG.showQ = true; r.qMostrar = vis(q); CFG.showQ = false; q.rd = rd0;
  try { closeSheet(); } catch (e) {} DAY = 1; go('jogos'); window.scrollTo(0, 0); r.painel = document.body.innerText.includes('a Betano não tem');
  hideEv(k, false); r.voltou = vis(ev0);
  hideEv(k, true); render();
  return r;
})));
await pg.waitForTimeout(300); await pg.screenshot({ path: '/tmp/vi-filtro.png' });
await pg.evaluate(() => { Object.keys(HIDE).forEach(k => hideEv(k, false)); Object.keys(DB.m).filter(k => /^tst/.test(k)).forEach(k => delete DB.m[k]); });

console.log('robustez', JSON.stringify(await pg.evaluate(() => {
  const ago = d => new Date(Date.now() - d * 864e5).toISOString();
  const r = {};
  r.mercadoDesconhecido5d = outcome({ mk: 'zzz', sel: 'x' }, { d: ago(6), s: 'post', hs: 1, as: 0, w: 'A', m: 'DEC', A: {}, B: {}, sets: [], ev: 'x' });
  r.mercadoDesconhecido1d = outcome({ mk: 'zzz', sel: 'x' }, { d: ago(1), s: 'post', hs: 1, as: 0, w: 'A', m: 'DEC', A: {}, B: {}, sets: [], ev: 'x' });
  r.nuncaAcabou11d = outcome({ mk: 'ml', sel: 'h' }, { d: ago(11), s: 'in', ev: 'x', A: {}, B: {} });
  r.nuncaAcabou2d = outcome({ mk: 'ml', sel: 'h' }, { d: ago(2), s: 'in', ev: 'x', A: {}, B: {} });
  const k = '__t', D = new Date(Date.now() - 3 * 864e5); DB.m[k] = { id: k, d: D.toISOString(), s: 'in', a: { n: 'x' }, b: { n: 'y' }, A: { n: 'x' }, B: { n: 'y' } };
  const ymd = D.toISOString().slice(0, 10).replace(/-/g, ''); r.diaPresoDetetado = stuckBetween(ymd, ymd); delete DB.m[k]; r.diaLimpo = stuckBetween(ymd, ymd);
  return r;
})));
console.log('erros JS:', errs.length ? errs : 'nenhum');
await b.close(); srv.close();
