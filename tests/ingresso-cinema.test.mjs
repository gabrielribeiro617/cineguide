import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { parseIngressoCinema, parseIngressoFilm, collectIngresso, parseLabel, extractJsonLd } from '../www/js/sources/ingresso-cinema.js';
import { buildCatalog } from '../www/js/catalog.js';
const f = (n) => fs.readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const URL_CIN = 'https://www.ingresso.com/cinema/cinemark-plaza-shopping-niteroi';

test('JSON-LD: ignora bloco inválido e lê listas', () => { assert.equal(extractJsonLd(f('ingresso-cinema.html')).filter((x) => x.startDate).length, 5); });
test('rótulo da sessão: idioma e formato (Normal não vira 2D; D-Box padronizado)', () => {
  assert.deepEqual(parseLabel('Normal, Legendado'), { language: 'legendado', format: null });
  assert.deepEqual(parseLabel('3D, XD, Dublado'), { language: 'dublado', format: '3D XD' });
  assert.deepEqual(parseLabel('D-Box, Nacional'), { language: 'nacional', format: 'D-BOX' });
});
test('cinema: sessões por data/hora/idioma/formato; filtra outro cinema; id vem do link do filme', () => {
  const p = parseIngressoCinema(f('ingresso-cinema.html'), { cinemaUrl: URL_CIN });
  assert.deepEqual(p.films.map((x) => x.id).sort(), ['eu-sou-o-rocky', 'os-farofeiros-3']);
  assert.equal(p.sessions.length, 4); assert.deepEqual(p.dates, ['2026-12-01', '2026-12-02']);
  const s = p.sessions.find((x) => x.time === '22:30'); assert.deepEqual([s.filmId, s.language, s.format], ['os-farofeiros-3', 'nacional', 'XD']);
  assert.equal(p.sessions.find((x) => x.date === '2026-12-02').format, '3D XD');
  assert.ok(p.sessions.every((x) => x.buyUrl.startsWith('https://www.ingresso.com/filme/')));
  assert.equal(p.films.some((x) => /Outro Cinema/i.test(x.title)), false);
});
test('filme: gêneros do vocabulário, classificação, duração ISO, elenco', () => {
  const m = parseIngressoFilm(f('ingresso-filme.html'));
  assert.deepEqual([m.genres, m.classification, m.duration, m.directors, m.cast.length], [['Drama', 'Documentário'], 12, 105, ['Diretor Teste'], 2]);
  assert.equal(parseIngressoFilm('<html></html>'), null);
});
test('coleta completa com get simulado: metadados entram no catálogo e a sinopse com enredo NÃO vaza', async () => {
  const get = async (u) => (u.includes('/cinema/') ? f('ingresso-cinema.html') : u.endsWith('/filme/eu-sou-o-rocky') ? f('ingresso-filme.html') : '<html></html>');
  const warns = []; const parsed = await collectIngresso(get, { cinemaUrl: URL_CIN, delayMs: 0, warn: (w) => warns.push(w) });
  const rocky = parsed.films.find((x) => x.id === 'eu-sou-o-rocky'); assert.deepEqual(rocky.genres, ['Drama', 'Documentário']);
  assert.ok(warns.some((w) => /Os Farofeiros/.test(w)));                           // sem metadados: avisa, não inventa
  const cat = buildCatalog([{ parsed }], { now: new Date(2026, 11, 1, 10, 0), cinema: { name: 'Plaza' } });
  const json = JSON.stringify(cat);
  for (const t of ['segredo', 'morrendo', 'Nada mais será como antes', '"synopsis"']) assert.equal(json.includes(t), false, t);
  assert.equal(cat.films.find((x) => x.id === 'eu-sou-o-rocky').premise, null);    // 1ª frase tem acontecimentos: omitida
  assert.equal(cat.films.find((x) => x.id === 'os-farofeiros-3').genres.length, 0);
});
