// CAMADA DE PROTEÇÃO CONTRA SPOILERS — regra absoluta, sem configuração que a desative.
//
// Princípios (em ordem de importância):
//  1. ALLOWLIST ESTRUTURADA: a interface só recebe objetos criados por toSafeFilm(), que copia apenas campos
//     estruturados (título, gêneros do vocabulário, classificação, elenco, notas...). Sinopses e textos livres
//     de fontes externas NUNCA são copiados.
//  2. A única exceção textual é a "premissa": a primeira frase da sinopse, e somente se passar por TRÊS camadas
//     independentes (estrutural, léxica de eventos e de narração/sequência). Qualquer dúvida => null (omitir).
//  3. Os textos de análise e justificativa são gerados por templates fechados a partir de dados estruturados
//     (ver traits.js / recommend.js), portanto não conseguem conter acontecimentos do enredo.
//  4. A omissão acontece na origem: o script de coleta aplica a mesma camada, então o texto bruto da sinopse
//     nem chega ao dispositivo.
import { norm } from './util.js';

export const GENRES = ['Ação','Aventura','Animação','Comédia','Comédia dramática','Drama','Romance','Suspense','Terror','Ficção científica',
  'Fantasia','Crime','Policial','Mistério','Biopic','Biografia','Histórico','Guerra','Documentário','Musical','Família','Faroeste','Esporte','Show','Épico','Experimental','Thriller'];
const GENRE_BY_NORM = new Map(GENRES.map((g) => [norm(g), g]));
export const canonGenre = (g) => GENRE_BY_NORM.get(norm(g)) || null;

// Camada 2: acontecimentos de enredo (radicais, comparados sem acento).
const EVENT_STEMS = ['mort','morr','mata','assassin','suicid','sacrific','traic','traid','trair','revel','descobr','segredo','verdade','identidade',
  'culpad','reviravolt','final','fim','desfecho','sobreviv','ressusc','vinganc','destino','desapar','misteriosamente','sequestr','estupr','abus','cancer',
  'doenca','tragic','tragedi','vitima','culmina','termina','acaba','eventual','inesperad','surpreend','torna','transforma','herdeir','vilao','revive','retorna','volta a'];
// Camada 3: conectores de sequência e narração no passado (indicam que a frase já está contando a história).
const SEQUENCE = /\b(ate que|ao final|no final|no fim|por fim|eventualmente|passa a|passam a|percebe|percebem|se da conta|se ve forcad|em seguida|logo depois|mais tarde|so que|porem)\b/;
const PRETERITE = /\b[a-z]{4,}(ou|eu|iu|aram|eram|iram)\b/;

export function safePremise(text) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  // Camada 1 (estrutural): somente a primeira frase, completa, curta, sem reticências/parênteses/aspas/dois-pontos.
  const m = t.match(/^(.+?[.!?])(\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]|$)/);
  const s = (m ? m[1] : t).trim();
  if (s.length < 40 || s.length > 150) return null;
  if (/[…(){}\[\]"“”:;]|\.\.\./.test(s) || !/[.!?]$/.test(s)) return null;
  const n = norm(s);
  const words = n.split(' ');
  // Camada 2 (eventos): qualquer palavra que COMECE com um radical de acontecimento
  if (words.some((w) => EVENT_STEMS.some((k) => w.startsWith(k)))) return null;
  // Camada 3 (sequência / passado)
  if (SEQUENCE.test(n)) return null;
  if (PRETERITE.test(n)) return null;
  return s;
}

const cleanStr = (s, max = 160) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const arr = (a, n) => (Array.isArray(a) ? a : []).map((x) => cleanStr(x, 80)).filter(Boolean).slice(0, n);

// Única porta de entrada de dados de filme para a interface. Nenhum campo livre além de `premise` é copiado.
export function toSafeFilm(raw) {
  const genres = [...new Set((raw.genres || []).map(canonGenre).filter(Boolean))];
  const cls = raw.classification;
  const f = {
    id: String(raw.id), title: cleanStr(raw.title, 120), originalTitle: raw.originalTitle ? cleanStr(raw.originalTitle, 120) : null,
    releaseDate: /^\d{4}-\d{2}-\d{2}$/.test(raw.releaseDate || '') ? raw.releaseDate : null,
    genres, countries: arr(raw.countries, 4), directors: arr(raw.directors, 3), cast: arr(raw.cast, 6),
    classification: Number.isInteger(cls) && [0, 10, 12, 14, 16, 18].includes(cls) ? cls : null,
    duration: Number.isFinite(raw.duration) && raw.duration > 20 && raw.duration < 400 ? Math.round(raw.duration) : null,
    posterUrl: /^https:\/\//.test(raw.posterUrl || '') ? raw.posterUrl : null,
    sourceUrl: /^https:\/\//.test(raw.sourceUrl || '') ? raw.sourceUrl : null,
    trailerUrl: /^https:\/\//.test(raw.trailerUrl || '') ? raw.trailerUrl : null,
    scores: (raw.scores || []).filter((x) => Number.isFinite(x.value) && x.value > 0 && x.scale > 0).slice(0, 3)
      .map((x) => ({ value: x.value, scale: x.scale, source: cleanStr(x.source, 40), kind: x.kind === 'crítica' ? 'crítica' : 'espectadores' })),
    premise: raw.premise ? safePremise(raw.premise) : null,
  };
  return Object.freeze(f);
}
