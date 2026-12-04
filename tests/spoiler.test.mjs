import test from 'node:test'; import assert from 'node:assert/strict';
import { safePremise, toSafeFilm } from '../www/js/spoiler.js';
import { describeStyle } from '../www/js/traits.js';
import { buildProfile } from '../www/js/questionnaire.js';
import { rankFilms } from '../www/js/recommend.js';
import { parsedPlaza, catalog } from './helpers.mjs';
import { norm } from '../www/js/util.js';

const SPOILERS = [
  'Um jovem descobre que o próprio pai é o vilão e acaba matando o irmão.',
  'No final, o detetive revela que o culpado era o mordomo desde o início.',
  'Uma mulher sobrevive ao acidente, mas o marido morre e ela descobre um segredo terrível sobre ele.',
  'O herói se sacrifica para salvar a cidade e jamais retorna para casa.',
  'Depois de ser traída, a protagonista se vinga e assassina todos os envolvidos.',
  'Um rei é tomado pelo medo (e ordena a morte do menino) depois de ouvir uma profecia.', // parênteses
  'Uma escritora com dificuldades financeiras arranja uma oportunidade irrecusável...',      // truncada
  'Curta demais.',
  'O personagem principal se torna o alvo dos Idealizadores e passa a ser caçado por todos.', // transformação / sequência
  'Os 48 tributos entram na arena e ele percebe que a única saída é desafiar a lógica deles.', // sequência
];
const OK = [
  'Um rei é tomado pelo medo depois de ouvir uma profecia que ameaça seu reinado.',
  'Duas décadas depois da última troca de corpos, Cláudio e Helena vivem uma nova fase da vida ao lado da filha Bia, agora adulta e casada.',
  'Galinha Pintadinha - O Filme acompanha as aventuras da Popó mais querida entre as crianças do Brasil.',
];
test('portão de premissa: rejeita textos com acontecimentos, sequência, truncamento e marcações', () => { for (const s of SPOILERS) assert.equal(safePremise(s), null, s); });
test('portão de premissa: aceita apenas premissas de abertura, completas e curtas', () => { for (const s of OK) assert.equal(safePremise(s), s); });
test('portão de premissa: só a primeira frase é considerada (as seguintes nunca vazam)', () => {
  const t = 'Duas décadas depois da última troca de corpos, Cláudio e Helena vivem uma nova fase da vida ao lado da filha Bia. Depois ela morre e ele descobre tudo.';
  assert.equal(safePremise(t), 'Duas décadas depois da última troca de corpos, Cláudio e Helena vivem uma nova fase da vida ao lado da filha Bia.');
  assert.doesNotMatch(safePremise(t), /morre|descobre/);
});
test('toSafeFilm: copia só campos estruturados (sinopse, enredo e campos desconhecidos nunca passam)', () => {
  const f = toSafeFilm({ id: 1, title: 'X', genres: ['Terror', 'Inventado'], synopsis: 'O vilão é o pai.', plot: 'Final secreto', review: 'spoiler', classification: 16, scores: [] });
  assert.deepEqual(f.genres, ['Terror']);
  for (const k of ['synopsis', 'plot', 'review']) assert.equal(k in f, false);
  assert.equal(f.premise, null); assert.ok(Object.isFrozen(f));
  assert.equal(toSafeFilm({ id: 2, title: 'Y', classification: 15, genres: [] }).classification, null);
});

// Teste de vazamento por n-gramas: nenhuma sequência de 4 palavras da sinopse bruta pode aparecer em NENHUMA saída do app,
// exceto dentro de uma premissa aprovada pelo portão.
function shingles(text, n = 4) { const w = norm(text).split(' '); const out = new Set(); for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' ')); return out; }
test('vazamento: JSON do catálogo não contém sinopses brutas (apenas premissas aprovadas)', () => {
  const raw = parsedPlaza(); const cat = catalog(); const json = norm(JSON.stringify(cat));
  assert.equal(JSON.stringify(cat).includes('"synopsis"'), false);
  for (const f of raw.films) {
    const safe = cat.films.find((x) => x.id === f.id);
    const allowed = safe.premise ? norm(safe.premise) : '';
    // campos estruturados legítimos (títulos, elenco, direção) podem coincidir com trechos da sinopse: não são vazamento
    const structured = norm([f.title, f.originalTitle, ...f.cast, ...f.directors].join(' | '));
    for (const sh of shingles(f.synopsis)) { if (allowed.includes(sh) || structured.includes(sh)) continue; assert.equal(json.includes(sh), false, `vazou em ${f.title}: ${sh}`); }
  }
});
test('vazamento: frases de enredo conhecidas nas sinopses do fixture não aparecem no catálogo', () => {
  const json = JSON.stringify(catalog());
  for (const frase of ['ordena a morte', 'desaparecem', 'se torna o alvo', 'Winifred', 'maconha', 'Haymitch']) assert.equal(json.includes(frase), false, frase);
});
test('vazamento: textos gerados (estilo, prós e ressalvas) não reproduzem trechos de sinopse', () => {
  const raw = parsedPlaza(); const cat = catalog();
  const profiles = [buildProfile({ likes: ['Suspense', 'Terror'], pace: 'gradual', mood: 'dark', tolerance: '18' }), buildProfile({ likes: ['Animação'], avoids: ['Terror'], tolerance: '12' }), buildProfile({ likes: ['Drama'], depth: 'sim', realism: 'realista' })];
  const texts = [];
  for (const f of cat.films) texts.push(describeStyle(f)?.text || '');
  for (const p of profiles) for (const r of rankFilms(cat.films, p)) texts.push(...r.result.pros, ...r.result.cons);
  const all = norm(texts.join(' | '));
  for (const f of raw.films) for (const sh of shingles(f.synopsis)) assert.equal(all.includes(sh), false, sh);
});
test('premissas do fixture: as de risco são omitidas (Psicopata Vitoriana, Jogos Vorazes, Verão da Lata)', () => {
  const cat = catalog(); const by = (t) => cat.films.find((f) => f.title.startsWith(t));
  assert.equal(by('Psicopata').premise, null); assert.equal(by('Jogos').premise, null); assert.equal(by('Verão').premise, null);
});
