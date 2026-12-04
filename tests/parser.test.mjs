import test from 'node:test'; import assert from 'node:assert/strict';
import { parsedPlaza, parsedPresales } from './helpers.mjs';
import { parseAdoroCinema } from '../www/js/sources/adorocinema.js';

test('AdoroCinema: reconhece filmes, metadados e ignora blocos fora da lista', () => {
  const p = parsedPlaza();
  assert.equal(p.films.length, 5);
  const z = p.films.find((f) => f.id === '1000015051');
  assert.equal(z.title, 'O Nascimento de Cristo: ZERO D.C.');
  assert.equal(z.originalTitle, 'ZERO A.D.: The Birth Of Christ');
  assert.deepEqual(z.genres, ['Drama', 'Suspense']); assert.deepEqual(z.countries, ['EUA']);
  assert.equal(z.classification, 12); assert.equal(z.releaseDate, '2026-12-03');
  assert.deepEqual(z.directors, ['Alejandro Monteverde']); assert.equal(z.cast.length, 3);
  assert.deepEqual(z.scores[0], { value: 3.2, scale: 5, source: 'AdoroCinema', kind: 'espectadores' });
  assert.match(z.posterUrl, /^https:\/\/br\.web\.img3\.acsta\.net/);
  assert.equal(p.films.find((f) => f.id === '1000043915').classification, 0);
  assert.deepEqual(p.films.find((f) => f.id === '1000014318').countries, ['EUA', 'Reino Unido']);
});
test('AdoroCinema: sessões com data, horário, idioma; deduplica a lista repetida', () => {
  const p = parsedPlaza();
  const verao = p.sessions.filter((s) => s.filmId === '1000037207');
  assert.deepEqual(verao.map((s) => s.time), ['12:00', '18:30']);
  assert.equal(verao[0].language, 'original'); assert.equal(verao[0].date, '2026-12-03');
  const zero = p.sessions.filter((s) => s.filmId === '1000015051');
  assert.deepEqual(zero.map((s) => `${s.time}/${s.language}`).sort(), ['15:40/dublado', '18:20/dublado', '20:00/legendado']);
  assert.equal(p.sessions.length, 10);
  assert.deepEqual(p.dates, ['2026-12-03']);
});
test('AdoroCinema: link de compra vem do botão "Comprar" e é absoluto; sem inventar formato/sala', () => {
  for (const s of parsedPlaza().sessions) {
    assert.match(s.buyUrl, /^https:\/\/www\.adorocinema\.com\//);
    assert.equal(s.format, null); assert.equal(s.room, null);
  }
  assert.equal(parsedPlaza().sessions[0].buyUrl, 'https://www.adorocinema.com/reserva/1');
});
test('AdoroCinema: HTML sem sessões/filmes devolve vazio (o script de coleta falha explicitamente)', () => {
  const { films, sessions } = parseAdoroCinema('<html><body><h1>Cinema</h1><p>Sem programação</p></body></html>');
  assert.equal(films.length, 0); assert.equal(sessions.length, 0);
});

test('Ingresso.com: pré-vendas com data, duração, classificação e gêneros; marcador vale só para o 1º cartão seguinte', () => {
  const p = parsedPresales();
  assert.deepEqual(p.map((x) => x.slug), ['vingadores-doutor-destino', 'duna-parte-3']);
  assert.equal(p[0].releaseDate, '2026-12-16'); assert.equal(p[0].duration, 165); assert.deepEqual(p[0].genres, ['Ação', 'Aventura']);
  assert.equal(p[1].releaseDate, '2026-12-15'); assert.deepEqual(p[1].genres, ['Aventura', 'Ficção científica', 'Ação']);
  assert.equal(p[0].classification, null);
});
