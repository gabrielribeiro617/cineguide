import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const root = new URL('../', import.meta.url).pathname; const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
test('Service Worker: todos os arquivos do app shell existem', () => {
  const m = read('www/sw.js').match(/const SHELL = \[([\s\S]*?)\];/)[1]; const files = [...m.matchAll(/'([^']+)'/g)].map((x) => x[1]).filter((f) => f !== './');
  assert.ok(files.length > 15); for (const f of files) assert.ok(fs.existsSync(path.join(root, 'www', f)), `faltando ${f}`);
});
test('todos os módulos JS do app estão no cache do Service Worker', () => {
  const sw = read('www/sw.js');
  const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of walk('www/js')) assert.ok(sw.includes(`'${f.replace('www/', '')}'`), `fora do cache: ${f}`);
});
test('manifest PWA: instalável (nome, start_url, standalone, ícones 192/512 existentes)', () => {
  const m = JSON.parse(read('www/manifest.webmanifest')); assert.equal(m.display, 'standalone'); assert.ok(m.start_url && m.name && m.short_name);
  assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'));
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(root, 'www', i.src)), i.src);
});
test('index.html: sem scripts/estilos externos (funciona offline e sem rastreadores)', () => {
  const h = read('www/index.html'); assert.doesNotMatch(h, /(src|href)="https?:\/\//);
});
test('sem dados fictícios no pacote: se existir catálogo em www/data, ele veio da coleta real (tem diagnóstico)', () => {
  const f = path.join(root, 'www/data/schedule.json');           // o Git não guarda pastas vazias: a pasta pode não existir
  if (!fs.existsSync(f)) return;
  const c = JSON.parse(fs.readFileSync(f, 'utf8')); assert.ok(c.diagnostics && c.generatedAt && c.sources.length, 'catálogo sem marcas da coleta real');
});
test('Capacitor e workflows: configuração presente e coerente', () => {
  const c = JSON.parse(read('capacitor.config.json')); assert.equal(c.webDir, 'www'); assert.equal(c.plugins.CapacitorHttp.enabled, true);
  const apk = read('.github/workflows/android-apk.yml'); for (const s of ['setup-java', 'cap add android', 'assembleDebug', 'upload-artifact', 'npm test']) assert.ok(apk.includes(s), s);
  const pg = read('.github/workflows/pages.yml'); for (const s of ['schedule', 'deploy-pages', 'fetch-data.mjs', 'npm test']) assert.ok(pg.includes(s), s);
});
test('regras: spoiler.js não depende de configuração e a chave TMDB não está no código', () => {
  const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of walk('www/js')) assert.doesNotMatch(read(f), /api_key=[A-Za-z0-9]{20,}|disableSpoiler|spoilerOff/i, f);
});
