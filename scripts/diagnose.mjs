#!/usr/bin/env node
// Diagnóstico honesto das fontes: mostra robots.txt, status HTTP e sinais de proteção anti-robô. Não tenta contornar nada.
import fs from 'node:fs';
import { robotsOk } from './robots.mjs';
const CFG = JSON.parse(fs.readFileSync(new URL('../config/sources.json', import.meta.url), 'utf8'));
const UA = 'CineGuide/1.0 (projeto pessoal sem fins lucrativos; consulta diária)';
for (const [nome, url] of [['Ingresso.com (cinema)', CFG.ingressoCinemaUrl], ['Ingresso.com (início)', CFG.ingressoHomeUrl], ['AdoroCinema (reserva)', CFG.adorocinemaCinemaUrl]]) {
  console.log(`\n== ${nome}: ${url}`);
  console.log('robots.txt:', (await robotsOk(url)).why);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(20000) });
    const h = Object.fromEntries(r.headers); const body = await r.text();
    const sinais = ['cf-mitigated', 'cf-ray', 'x-datadome', 'x-sucuri-id', 'x-akamai-transformed', 'server'].filter((k) => h[k]).map((k) => `${k}=${h[k]}`);
    console.log(`HTTP ${r.status} · ${h['content-type'] || '?'} · ${body.length} bytes · ${sinais.join(' ') || 'sem sinais de proteção nos cabeçalhos'}`);
    const ld = (body.match(/application\/ld\+json/g) || []).length, ev = (body.match(/startDate/g) || []).length;
    console.log(`JSON-LD: ${ld} bloco(s); "startDate": ${ev} ocorrência(s)`);
    if (!r.ok) console.log('início da resposta:', body.replace(/\s+/g, ' ').slice(0, 200));
  } catch (e) { console.log('falha de rede:', e.message); }
}
