import test from 'node:test'; import assert from 'node:assert/strict';
import { buildProfile, visibleQuestions, QUESTIONS, SPECIAL_VALUES, answerLabel } from '../www/js/questionnaire.js';
import { rankFilms, pickMain, scoreFilm, band, estimate } from '../www/js/recommend.js';
import { filmsFor, categorize, upcomingDates } from '../www/js/catalog.js';
import { buildCatalog } from '../www/js/catalog.js';
import { catalog, parsedPlaza, parsedPresales, NOW } from './helpers.mjs';

const cat = catalog(); const films = cat.films; const title = (r) => r.film.title;

test('questionário adaptativo: perguntas complementares dependem das respostas', () => {
  const ids = (a) => visibleQuestions(a).map((q) => q.id);
  assert.ok(ids({ likes: ['Terror'] }).includes('scare'));
  assert.ok(!ids({ likes: ['Comédia'] }).includes('scare'));
  assert.ok(ids({ likes: ['Comédia'] }).includes('audience'));
  assert.ok(!ids({ likes: ['Animação', 'Comédia'] }).includes('tolerance'));        // só gêneros leves: não pergunta classificação
  assert.ok(ids({ likes: ['unknown'] }).includes('depth') && ids({ likes: ['unknown'] }).includes('realism'));
  assert.ok(ids({ likes: ['Drama'] }).includes('depth'));
  assert.ok(ids({}).length < QUESTIONS.length);
});
test('questionário: "não sei / tanto faz / prefiro não responder" nunca viram preferência', () => {
  for (const v of SPECIAL_VALUES) {
    const p = buildProfile({ likes: [v], avoids: [v], pace: v, complexity: v, mood: v, depth: v, realism: v, audience: v, tolerance: v });
    assert.equal(p.informative, 0); assert.deepEqual(p.likes, []); assert.equal(p.maxClass, null); assert.equal(p.pace, null);
  }
  for (const r of rankFilms(films, buildProfile({ likes: ['skip'], pace: 'any' }))) assert.equal(r.result.score, null);
  assert.equal(pickMain(rankFilms(films, buildProfile({}))), null);
  assert.equal(answerLabel(QUESTIONS[2], 'any'), 'Tanto faz');
});
test('recomendação: perfil de suspense/terror sombrio põe Psicopata Vitoriana no topo, com justificativa e ressalvas', () => {
  const p = buildProfile({ likes: ['Suspense', 'Terror', 'Histórico'], pace: 'gradual', mood: 'dark', complexity: 'elaborada', scare: 'psicologico', tolerance: '18' });
  const r = rankFilms(films, p); assert.equal(title(r[0]), 'Psicopata Vitoriana');
  assert.ok(r[0].result.score >= 65 && pickMain(r)); assert.ok(r[0].result.pros.some((x) => /Gênero que você curte/.test(x)));
  assert.ok(r[0].result.cons.some((x) => /estimado/i.test(x)));
});
test('recomendação: gênero evitado e classificação acima do limite derrubam a pontuação', () => {
  const p = buildProfile({ likes: ['Animação', 'Família'], avoids: ['Terror'], tolerance: '12', mood: 'light' });
  const r = rankFilms(films, p); assert.equal(title(r[0]), 'Galinha Pintadinha - O Filme');
  const psic = r.find((x) => x.film.title === 'Psicopata Vitoriana').result;
  assert.ok(psic.score <= 30 && !psic.eligible); assert.ok(psic.cons.some((c) => /acima do limite/.test(c)) && psic.cons.some((c) => /evitar/.test(c)));
});
test('recomendação: não recomenda artificialmente quando nada combina', () => {
  const r = rankFilms(films, buildProfile({ likes: ['Documentário', 'Musical'], tolerance: '12' }));
  assert.equal(pickMain(r), null); assert.ok(r[0].result.score < 65);
});
test('recomendação: nota pública NÃO altera a compatibilidade pessoal', () => {
  const p = buildProfile({ likes: ['Drama'], pace: 'gradual' });
  const a = scoreFilm(films[0], p); const b = scoreFilm({ ...films[0], scores: [{ value: 5, scale: 5, source: 'X', kind: 'espectadores' }] }, p);
  assert.equal(a.score, b.score);
});
test('recomendação: pontuação é estimativa arredondada de 5 em 5, com faixas documentadas', () => {
  assert.equal(estimate(73), 75); assert.equal(estimate(null), null);
  assert.equal(band(80), 'Muito compatível'); assert.equal(band(65), 'Boa compatibilidade'); assert.equal(band(50), 'Compatibilidade moderada'); assert.equal(band(10), 'Baixa compatibilidade');
  const r = scoreFilm(films[0], buildProfile({ likes: ['Comédia'], pace: 'acelerado' })); assert.ok(r.parts.every((x) => x.weight > 0 && x.fit >= 0 && x.fit <= 1));
});
test('catálogo: modo "todos" esconde sessões que já passaram hoje; modo "data" lista todas da data', () => {
  const todayAll = filmsFor(cat, { now: NOW }).map((x) => x.film.title);
  assert.ok(!todayAll.includes('Galinha Pintadinha - O Filme'));              // só tem sessão às 12:00 e são 13:00
  assert.ok(todayAll.includes('Verão da Lata'));
  assert.equal(filmsFor(cat, { date: '2026-12-03', now: NOW }).length, 5);
  assert.equal(filmsFor(cat, { date: '2026-12-04', now: NOW }).length, 0);
  assert.deepEqual(upcomingDates(cat, NOW), ['2026-12-03']);
});
test('pré-vendas: três categorias nunca se misturam', () => {
  const parsed = parsedPlaza();
  parsed.films.find((f) => f.title === 'Galinha Pintadinha - O Filme').releaseDate = '2026-12-10';           // filme futuro COM sessões no Plaza
  const presales = [...parsedPresales(), { slug: 'x', title: 'Psicopata Vitoriana', url: 'https://www.ingresso.com/filme/x', releaseDate: '2026-12-20', genres: [] }];
  parsed.sessions.forEach((s) => { if (s.filmId === '1000043915') s.time = '15:00'; });
  const c = buildCatalog([{ parsed }], { presales, now: NOW, cinema: { name: 'Plaza' } });
  const k = categorize(c, NOW);
  assert.deepEqual(k.plazaPresale.map((x) => x.film.title), ['Galinha Pintadinha - O Filme']);
  assert.ok(k.onNow.every((x) => x.film.title !== 'Galinha Pintadinha - O Filme'));
  assert.deepEqual(k.national.map((p) => p.slug).sort(), ['duna-parte-3', 'vingadores-doutor-destino']);       // 'x' (título presente no Plaza) fica de fora
  const names = new Set([...k.onNow, ...k.plazaPresale].map((x) => x.film.title));
  for (const p of k.national) assert.equal(names.has(p.title), false);
});
