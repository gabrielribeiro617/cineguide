#!/usr/bin/env node
// Coleta a programação do Plaza (AdoroCinema) e as pré-vendas nacionais (Ingresso.com) e grava www/data/schedule.json.
// Roda no GitHub Actions (gratuito) ou localmente: `node scripts/fetch-data.mjs`.
// Gentil com as fontes: poucas requisições (≈ 1 + 3 + 6 + 1 por execução), pausa entre elas, User-Agent identificado.
import fs from 'node:fs'; import path from 'node:path';
import { parseAdoroCinema } from '../www/js/sources/adorocinema.js';
import { parseIngressoPresales } from '../www/js/sources/ingresso.js';
import { buildCatalog } from '../www/js/catalog.js';
import { tmdbEnrich, mergeTmdb } from '../www/js/tmdb.js';
import { isoDate } from '../www/js/util.js';
import { robotsOk } from './robots.mjs';

const CFG = JSON.parse(fs.readFileSync(new URL('../config/sources.json', import.meta.url), 'utf8'));
const OUT = new URL('../www/data/schedule.json', import.meta.url);
const UA = 'CineGuide/1.0 (projeto pessoal sem fins lucrativos; consulta diária)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const diag = { warnings: [], requests: 0 };

async function get(url) {
  const rb = await robotsOk(url, fetch, UA);
  if (!rb.ok) throw new Error(`${rb.why} para ${url}: não vou acessar`);
  diag.requests++;
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9', Accept: 'text/html' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
  return r.text();
}
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

const now = new Date();
const base = CFG.adorocinemaCinemaUrl;
const pages = [];
// 1) hoje
let todayParsed;
try { todayParsed = parseAdoroCinema(await get(base), { cinemaUrl: base }); }
catch (e) { console.error(`FALHA NA FONTE PRINCIPAL: ${e.message}\nNenhum dado foi gravado; o app continua com a última programação publicada (e avisa se estiver desatualizada).`); process.exit(2); }
if (!todayParsed.films.length || !todayParsed.sessions.length) throw new Error('Nenhum filme/sessão reconhecido na página do AdoroCinema: a estrutura pode ter mudado (ou o cinema está sem programação).');
pages.push({ parsed: todayParsed });
console.log(`hoje: ${todayParsed.films.length} filmes, ${todayParsed.sessions.length} sessões, datas ${todayParsed.dates.join(',')}`);

// 2) outras datas: o parâmetro de data NÃO é presumido; é descoberto e verificado (a página devolvida precisa conter a data pedida)
let dateParam = null;
const tomorrow = isoDate(addDays(now, 1));
if (!todayParsed.dates.includes(tomorrow)) {
  for (const p of CFG.dateParamCandidates) {
    await sleep(CFG.requestDelayMs);
    try {
      const parsed = parseAdoroCinema(await get(`${base}?${p}=${tomorrow}`), { cinemaUrl: base });
      if (parsed.dates.includes(tomorrow)) { dateParam = p; pages.push({ parsed }); break; }
    } catch (e) { diag.warnings.push(`parâmetro de data "${p}" falhou: ${e.message}`); }
  }
} else dateParam = '(já na página)';
if (!dateParam) diag.warnings.push('Nenhum parâmetro de data verificado: só as datas presentes na página principal estão disponíveis.');
else if (dateParam !== '(já na página)') {
  for (let i = 2; i <= CFG.horizonDays; i++) {
    await sleep(CFG.requestDelayMs);
    try { pages.push({ parsed: parseAdoroCinema(await get(`${base}?${dateParam}=${isoDate(addDays(now, i))}`), { cinemaUrl: base }) }); }
    catch (e) { diag.warnings.push(`data +${i}: ${e.message}`); }
  }
}
diag.dateParam = dateParam;

// 3) pré-vendas nacionais (não fatal)
let presales = [];
try { await sleep(CFG.requestDelayMs); presales = parseIngressoPresales(await get(CFG.ingressoHomeUrl), { today: now }); console.log(`pré-vendas nacionais: ${presales.length}`); if (!presales.length) diag.warnings.push('Ingresso.com: nenhum filme em pré-venda reconhecido.'); }
catch (e) { diag.warnings.push(`Ingresso.com indisponível: ${e.message}`); }

let cat = buildCatalog(pages, {
  presales, now, diagnostics: diag,
  cinema: { ...CFG.cinema, url: base },
  sources: [{ name: 'AdoroCinema', url: base, use: 'programação, sessões, elenco, notas' }, { name: 'Ingresso.com', url: CFG.ingressoHomeUrl, use: 'pré-vendas nacionais' }],
});

// 4) TMDB (opcional; chave vem de variável de ambiente/secret e NUNCA é gravada no resultado)
const key = process.env.TMDB_API_KEY;
if (key) {
  let ok = 0;
  const films = [];
  for (const f of cat.films) {
    try { const t = await tmdbEnrich(f, key); if (t) ok++; films.push({ ...(await import('../www/js/spoiler.js')).toSafeFilm(mergeTmdb(f, t)) }); } catch (e) { diag.warnings.push(`TMDB ${f.title}: ${e.message}`); films.push(f); }
    await sleep(120);
  }
  cat = { ...cat, films, sources: [...cat.sources, { name: 'TMDB', url: 'https://www.themoviedb.org', use: 'pôsteres, duração, trailers (atribuição no app)' }] };
  console.log(`TMDB: ${ok}/${films.length} filmes enriquecidos`);
} else diag.warnings.push('TMDB_API_KEY ausente: sem pôsteres de alta resolução, duração e trailers.');

fs.mkdirSync(path.dirname(OUT.pathname), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(cat));
console.log(`gravado ${OUT.pathname}: ${cat.films.length} filmes, ${cat.sessions.length} sessões, ${cat.presales.length} pré-vendas; avisos: ${diag.warnings.length}`);
diag.warnings.forEach((w) => console.log(' !', w));
