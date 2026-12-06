#!/usr/bin/env node
// Coleta a programação do Plaza e as pré-vendas nacionais e grava www/data/schedule.json.
// Fonte principal: Ingresso.com (JSON-LD). Reserva: AdoroCinema (hoje bloqueia servidores do GitHub com Cloudflare; não tentamos contornar).
// Respeita robots.txt, usa User-Agent identificado e pausa entre requisições.
import fs from 'node:fs'; import path from 'node:path';
import { parseAdoroCinema } from '../www/js/sources/adorocinema.js';
import { parseIngressoPresales } from '../www/js/sources/ingresso.js';
import { collectIngresso } from '../www/js/sources/ingresso-cinema.js';
import { buildCatalog } from '../www/js/catalog.js';
import { toSafeFilm } from '../www/js/spoiler.js';
import { tmdbEnrich, mergeTmdb } from '../www/js/tmdb.js';
import { robotsOk } from './robots.mjs';

const CFG = JSON.parse(fs.readFileSync(new URL('../config/sources.json', import.meta.url), 'utf8'));
const OUT = new URL('../www/data/schedule.json', import.meta.url);
const UA = 'CineGuide/1.0 (projeto pessoal sem fins lucrativos; consulta diária)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const diag = { warnings: [], requests: 0 };
const warn = (w) => { diag.warnings.push(w); console.log(' !', w); };

async function get(url) {
  const rb = await robotsOk(url, fetch, UA);
  if (!rb.ok) throw new Error(`${rb.why} para ${url}: não vou acessar`);
  diag.requests++;
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9', Accept: 'text/html' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
  return r.text();
}
import { collectIngressoBrowser } from './collect-browser.mjs';
const BROWSER_UA = 'Mozilla/5.0 (compatible; CineGuide/1.0; projeto pessoal sem fins lucrativos)';
const allowed = async (u) => (await robotsOk(u, fetch, UA)).ok;
let browserPresales = [];
const now = new Date();
let parsed = null, used = null, cinemaUrl = null;
for (const src of CFG.sourceOrder) {
  try {
    if (src === 'ingresso') {
      cinemaUrl = CFG.ingressoCinemaUrl;
      const r = await collectIngressoBrowser({ cinemaUrl, homeUrl: CFG.ingressoHomeUrl, horizon: CFG.horizonDays, now, delayMs: CFG.requestDelayMs, ua: BROWSER_UA, warn, allowed });
      parsed = r.parsed; browserPresales = r.presales; console.log(`Ingresso.com lido por navegador: ${parsed.films.length} filmes, ${parsed.sessions.length} sessões, datas ${parsed.dates.join(',')}`);
      used = { name: 'Ingresso.com', url: cinemaUrl, use: 'programação, sessões, metadados' }; }
    else if (src === 'adorocinema') { cinemaUrl = CFG.adorocinemaCinemaUrl; parsed = parseAdoroCinema(await get(cinemaUrl), { cinemaUrl }); used = { name: 'AdoroCinema', url: cinemaUrl, use: 'programação (apenas hoje)' }; }
    if (parsed && parsed.films.length && parsed.sessions.length) { console.log(`${used.name}: ${parsed.films.length} filmes, ${parsed.sessions.length} sessões, datas ${parsed.dates.join(',')}`); break; }
    warn(`${src}: nenhum filme/sessão reconhecido (a estrutura da página pode ter mudado ou o cinema está sem sessões)`); parsed = null;
  } catch (e) { warn(`${src}: ${e.message}`); parsed = null; }
}
if (!parsed) { console.error('FALHA: nenhuma fonte entregou a programação. Nada foi gravado; o app continua com a última programação publicada (e avisa se estiver desatualizada).'); process.exit(2); }

let presales = browserPresales;
try { if (!presales.length) { await sleep(CFG.requestDelayMs); presales = parseIngressoPresales(await get(CFG.ingressoHomeUrl), { today: now }); } console.log(`pré-vendas nacionais: ${presales.length}`); if (!presales.length) warn('Ingresso.com (início): nenhum filme em pré-venda reconhecido.'); }
catch (e) { warn(`pré-vendas indisponíveis: ${e.message}`); }

let cat = buildCatalog([{ parsed }], { presales, now, diagnostics: diag, cinema: { ...CFG.cinema, url: cinemaUrl },
  sources: [used, { name: 'Ingresso.com', url: CFG.ingressoHomeUrl, use: 'pré-vendas nacionais' }] });
const semGenero = cat.films.filter((f) => !f.genres.length).length;
if (semGenero) warn(`${semGenero} filme(s) sem gêneros: não terão estilo estimado nem pontuação de compatibilidade.`);

const key = process.env.TMDB_API_KEY;       // opcional; nunca é gravada no resultado
if (key) {
  let ok = 0; const films = [];
  for (const f of cat.films) {
    try { const t = await tmdbEnrich(f, key); if (t) ok++; films.push({ ...toSafeFilm(mergeTmdb(f, t)) }); } catch (e) { warn(`TMDB ${f.title}: ${e.message}`); films.push(f); }
    await sleep(120);
  }
  cat = { ...cat, films, sources: [...cat.sources, { name: 'TMDB', url: 'https://www.themoviedb.org', use: 'pôsteres, duração, trailers (atribuição no app)' }] };
  console.log(`TMDB: ${ok}/${films.length} filmes enriquecidos`);
} else warn('TMDB_API_KEY ausente: sem pôsteres de alta resolução e trailers (a duração e os gêneros vêm da fonte, se ela informar).');

fs.mkdirSync(path.dirname(OUT.pathname), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(cat));
console.log(`gravado: ${cat.films.length} filmes, ${cat.sessions.length} sessões, ${cat.presales.length} pré-vendas; avisos: ${diag.warnings.length}`);
