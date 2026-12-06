#!/usr/bin/env node
// Diagnóstico com navegador (Chromium/Playwright): mostra o que as páginas do Ingresso.com contêm DEPOIS de montadas pelo JavaScript.
// Só observa: não usa nem imprime endereços internos de API.
import fs from 'node:fs';
const CFG = JSON.parse(fs.readFileSync(new URL('../config/sources.json', import.meta.url), 'utf8'));
const UA = 'Mozilla/5.0 (compatible; CineGuide/1.0; projeto pessoal sem fins lucrativos)';
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { console.log('Playwright não instalado:', e.message); process.exit(0); }
const browser = await chromium.launch();
for (const [nome, url] of [['cinema', CFG.ingressoCinemaUrl], ['início', CFG.ingressoHomeUrl]]) {
  console.log(`\n== Renderizado: ${nome} · ${url}`);
  const ctx = await browser.newContext({ userAgent: UA, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }); const page = await ctx.newPage();
  let xhr = 0; page.on('response', (r) => { if (['fetch', 'xhr'].includes(r.request().resourceType())) xhr++; });
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const html = await page.content();
    const tipos = [...html.matchAll(/"@type"\s*:\s*"([A-Za-z]+)"/g)].map((m) => m[1]); const c = (t) => tipos.filter((x) => x === t).length;
    console.log(`HTML montado: ${html.length} bytes · requisições de dados feitas pela página: ${xhr}`);
    console.log(`JSON-LD: ScreeningEvent=${c('ScreeningEvent')} MovieTheater=${c('MovieTheater')} Movie=${c('Movie')}; "startDate": ${(html.match(/startDate/g) || []).length}`);
    console.log(`links /filme/: ${new Set([...html.matchAll(/\/filme\/([a-z0-9-]+)/g)].map((m) => m[1])).size} filmes distintos`);
    const texto = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim());
    console.log(`texto visível (início): ${texto.slice(0, 900)}`);
  } catch (e) { console.log('falha:', e.message); }
  await ctx.close();
}
await browser.close();
