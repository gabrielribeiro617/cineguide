import test from 'node:test'; import assert from 'node:assert/strict';
import { parseProgramText, datesFromText, parsePresaleCards } from '../www/js/sources/ingresso-text.js';
import { moviesFromHtml } from '../www/js/sources/ingresso-cinema.js';

// Trecho REAL do texto visível da página do Plaza (diagnóstico de 06/12/2026), usado só como fixture de teste.
const TEXTO = `Niterói FILMES CINEMAS TEATRO EVENTOS NOTÍCIAS Entrar Cinemark Plaza Shopping Niterói Rua XV de Novembro, 8 Lj 333- Centro, Niterói Ver no mapa Sessões Detalhes Promoções
HOJE 06/12 SEG 07/12 TER 08/12 QUA 09/12 QUI 10/12 SEX 11/12 SÁB 12/12 DOM 13/12 SEG 14/12 TER 15/12 QUA 16/12 QUI 17/12 SEX 18/12 SÁB 19/12 DOM 20/12 SEG 21/12 SEX 25/12 QUA 20/01 SEG 25/01
Normal Dublado Legendado D-Box XD 3D Nacional Toda a Programação
16
Jogos Vorazes: Amanhecer Na Colheita
2h39
DUBLADO 14:30 21:10 LEGENDADO 16:40 17:50 D-BOX DUBLADO 12:00 18:40 D-BOX LEGENDADO 15:20 22:05 XD D-BOX LEGENDADO 12:30
12 Entrando Numa Grande Fria 1h45 DUBLADO 13:10 16:00 LEGENDADO 18:50 21:30
16 Noite Ainda Mais Infeliz 1h50 DUBLADO 17:10 19:50 LEGENDADO 22:20
L Galinha Pintadinha - O Filme 1h20 NACIONAL 12:00 14:10
Rodapé: Ingresso.com Cidades Ajuda`;
const NOW = new Date(2026, 11, 6, 9, 0);

test('texto visível: filmes, classificação, duração, idioma, formato e horários', () => {
  const f = parseProgramText(TEXTO, '2026-12-06'); assert.equal(f.length, 4);
  const jv = f[0]; assert.deepEqual([jv.title, jv.classification, jv.duration, jv.sessions.length], ['Jogos Vorazes: Amanhecer Na Colheita', 16, 159, 9]);
  const sig = (s) => `${s.format || '-'}|${s.language}|${s.time}`;
  assert.deepEqual(jv.sessions.map(sig), ['-|dublado|14:30', '-|dublado|21:10', '-|legendado|16:40', '-|legendado|17:50', 'D-BOX|dublado|12:00', 'D-BOX|dublado|18:40', 'D-BOX|legendado|15:20', 'D-BOX|legendado|22:05', 'XD D-BOX|legendado|12:30']);
  assert.deepEqual([f[1].title, f[1].classification, f[1].sessions.length], ['Entrando Numa Grande Fria', 12, 4]);
  assert.deepEqual([f[3].title, f[3].classification, f[3].sessions[0].language], ['Galinha Pintadinha - O Filme', 0, 'nacional']);
  assert.ok(f.flatMap((x) => x.sessions).every((s) => s.date === '2026-12-06' && /^\d{2}:\d{2}$/.test(s.time)));
});
test('texto visível: o cabeçalho de filtros ("Normal Dublado ...") e o rodapé não viram sessão', () => {
  const total = parseProgramText(TEXTO, '2026-12-06').flatMap((x) => x.sessions).length; assert.equal(total, 9 + 4 + 3 + 2);
  assert.deepEqual(parseProgramText('Sem programação hoje', '2026-12-06'), []);
});
test('faixa de datas: HOJE + próximas, com virada de ano', () => {
  const d = datesFromText(TEXTO, NOW); assert.deepEqual(d.slice(0, 3).map((x) => x.iso), ['2026-12-06', '2026-12-07', '2026-12-08']); assert.equal(d[0].token, '06/12');
  assert.equal(d.find((x) => x.token === '20/01').iso, '2027-01-20');
});
test('pré-venda: cartões da página inicial (título pelo alt da imagem, data do marcador, só campos estruturados)', () => {
  const cards = [
    { href: '/filme/vingadores-doutor-destino?city=sao-paulo', alt: 'Imagem de capa do filme Vingadores: Doutor Destino', text: 'Cinema • ? • 2h45 • Ação, Aventura Heróis icônicos de três universos... Ingressos', ctx: 'PRÉ VENDA | ESTREIA 16/12 Cinema • ? • 2h45' },
    { href: '/filme/duna-parte-3', alt: 'Imagem de capa do filme Duna - Parte 3', text: 'Cinema • 14 • 2h47 • Aventura, Ficção Científica, Ação Duna: Parte Três adapta...', ctx: 'PRÉ VENDA | ESTREIA 15/12' },
    { href: '/filme/sem-marcador', alt: 'Imagem de capa do filme X', text: 'Cinema • 12 • 1h30 • Drama', ctx: '' },
    { href: '/filme/duna-parte-3', alt: '', text: 'Ingressos', ctx: 'PRÉ VENDA | ESTREIA 15/12' },
  ];
  const p = parsePresaleCards(cards, { today: NOW });
  assert.deepEqual(p.map((x) => x.slug), ['vingadores-doutor-destino', 'duna-parte-3']);
  assert.deepEqual([p[0].title, p[0].releaseDate, p[0].duration, p[0].classification, p[0].genres], ['Vingadores: Doutor Destino', '2026-12-16', 165, null, ['Ação', 'Aventura']]);
  assert.deepEqual([p[1].classification, p[1].genres], [14, ['Aventura', 'Ficção científica', 'Ação']]);
  assert.equal(JSON.stringify(p).includes('Heróis'), false);
});
test('Movie do JSON-LD: vários blocos na mesma página; prefere o com gêneros', () => {
  const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
  const html = ld({ '@type': 'Movie', name: 'Entrando Numa Grande Fria' }) + ld({ '@type': 'Movie', name: 'Entrando Numa Grande Fria', genre: ['Comédia'], contentRating: '12', duration: 'PT1H45M' }) + ld({ '@type': 'MovieTheater', name: 'x' });
  const m = moviesFromHtml(html).get('entrando numa grande fria'); assert.deepEqual([m.genres, m.classification, m.duration], [['Comédia'], 12, 105]);
});
test('Movie aninhado em ScreeningEvent (workPerformed) também é encontrado', () => {
  const ev = { '@type': 'ScreeningEvent', name: 'X — Normal, Dublado', startDate: '2026-12-06T14:30:00-03:00', workPerformed: { '@type': 'Movie', name: 'Jogos Vorazes: Amanhecer Na Colheita', genre: ['Aventura', 'Ação'], contentRating: '16', duration: 'PT2H39M' } };
  const html = `<script type="application/ld+json">${JSON.stringify([ev])}</script>`;
  const m = moviesFromHtml(html).get('jogos vorazes amanhecer na colheita'); assert.deepEqual([m.genres, m.classification, m.duration], [['Aventura', 'Ação'], 16, 159]);
});
