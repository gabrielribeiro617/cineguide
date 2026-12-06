#!/usr/bin/env node
// Diagnóstico honesto das fontes: mostra robots.txt, status HTTP, sinais de proteção anti-robô e o que há de dados estruturados na página.
// Não tenta contornar nada.
import fs from 'node:fs';
import { robotsOk } from './robots.mjs';
const CFG = JSON.parse(fs.readFileSync(new URL('../config/sources.json', import.meta.url), 'utf8'));
const UA = 'CineGuide/1.0 (projeto pessoal sem fins lucrativos; consulta diária)';
const brt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
console.log(`Hora desta execução em Brasília: ${brt}  (as sessões listadas são as do dia; à noite quase não sobra sessão)`);
for (const [nome, url] of [['Ingresso.com (cinema)', CFG.ingressoCinemaUrl], ['Ingresso.com (início)', CFG.ingressoHomeUrl], ['AdoroCinema (reserva)', CFG.adorocinemaCinemaUrl]]) {
  console.log(`\n== ${nome}: ${url}`);
  console.log('robots.txt:', (await robotsOk(url)).why);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(20000) });
    const h = Object.fromEntries(r.headers); const body = await r.text();
    const sinais = ['cf-mitigated', 'cf-ray', 'x-datadome', 'x-sucuri-id', 'x-akamai-transformed', 'server'].filter((k) => h[k]).map((k) => `${k}=${h[k]}`);
    console.log(`HTTP ${r.status} · ${h['content-type'] || '?'} · ${body.length} bytes · ${sinais.join(' ') || 'sem sinais de proteção nos cabeçalhos'}`);
    const title = (body.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1];
    const tipos = [...body.matchAll(/"@type"\s*:\s*"([A-Za-z]+)"/g)].map((m) => m[1]);
    const cont = (t) => tipos.filter((x) => x === t).length;
    console.log(`título: ${title || '?'}`);
    console.log(`JSON-LD: ${(body.match(/application\/ld\+json/g) || []).length} bloco(s); tipos: MovieTheater=${cont('MovieTheater')} ScreeningEvent=${cont('ScreeningEvent')} Movie=${cont('Movie')} Event=${cont('Event')}; "startDate": ${(body.match(/startDate/g) || []).length}`);
    console.log(`links /filme/: ${new Set([...body.matchAll(/\/filme\/([a-z0-9-]+)/g)].map((m) => m[1])).size} filmes distintos; "__NEXT_DATA__": ${body.includes('__NEXT_DATA__') ? 'sim' : 'não'}`);
    console.log(`mensagem de "sem sessões" na página: ${/Ainda n(ã|a)o temos sess/i.test(body) ? 'SIM' : 'não'}`);
    if (!r.ok) console.log('início da resposta:', body.replace(/\s+/g, ' ').slice(0, 200));
  } catch (e) { console.log('falha de rede:', e.message); }
}
