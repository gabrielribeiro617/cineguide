// Recomendação: COMPATIBILIDADE PESSOAL (perfil x características estimadas do filme).
// Não usa nota de público/crítica no cálculo. A nota pública é exibida à parte, com sua fonte.
// A pontuação é uma ESTIMATIVA (média ponderada, só dos critérios que o usuário respondeu), arredondada de 5 em 5.
import { clamp } from './util.js';
import { filmTraits, paceLabel, complexityLabel, moodLabel, realismLabel } from './traits.js';

const PACE = { gradual: .2, moderado: .5, acelerado: .85 };
const COMPLEX = { direta: .2, elaborada: .8 };
const CHOICE_OF = { Biopic: ['Biografia'], Policial: ['Crime'], Thriller: ['Suspense'], 'Comédia dramática': ['Comédia', 'Drama'] };
export const choiceGenres = (genres) => new Set(genres.flatMap((g) => CHOICE_OF[g] || [g]));
export const WEIGHTS = { genero: 3, ritmo: 1.5, narrativa: 1.2, atmosfera: 2, realismo: 1, personagens: 1, publico: 1 };

export const band = (s) => (s == null ? 'Sem dados suficientes' : s >= 80 ? 'Muito compatível' : s >= 65 ? 'Boa compatibilidade' : s >= 50 ? 'Compatibilidade moderada' : 'Baixa compatibilidade');
export const estimate = (s) => (s == null ? null : Math.round(s / 5) * 5);
export const confidence = (p) => (p.informative < 3 ? 'baixa' : p.informative < 6 ? 'média' : 'alta');
const list = (a) => a.join(', ');

export function scoreFilm(film, p) {
  const t = filmTraits(film), set = choiceGenres(film.genres);
  const parts = [], pros = [], cons = [];
  let acc = 0, wsum = 0, cap = 100;
  const add = (key, w, s) => { acc += w * s; wsum += w; parts.push({ key, weight: w, fit: Math.round(s * 100) / 100 }); };

  const liked = [...set].filter((g) => p.likes.includes(g)), avoided = [...set].filter((g) => p.avoids.includes(g));
  if (p.likes.length) {
    let s = liked.length ? .6 + .4 * Math.min(1, liked.length / Math.min(2, set.size)) : .2;
    if (t && liked.length && p.scare === 'psicologico' && t.tense >= .6 && t.depth >= .5) s = Math.min(1, s + .1);
    if (t && liked.length && p.scare === 'impacto' && t.tense >= .6 && t.violence >= .6) s = Math.min(1, s + .1);
    add('genero', WEIGHTS.genero, s);
    if (liked.length) pros.push(`Gênero que você curte: ${list(liked)}.`); else cons.push('Nenhum dos gêneros do filme está entre os que você marcou.');
  }
  if (avoided.length) { cap = Math.min(cap, 35); cons.push(`Tem gênero que você prefere evitar: ${list(avoided)}.`); }
  if (t) {
    if (p.pace) { const s = clamp(1 - Math.abs(t.pace - PACE[p.pace]) * 1.6); add('ritmo', WEIGHTS.ritmo, s);
      s >= .8 ? pros.push(`Ritmo ${paceLabel(t.pace)}, como você prefere.`) : s < .5 && cons.push(`Ritmo ${paceLabel(t.pace)}, diferente do que você prefere.`); }
    if (p.complexity) { const s = clamp(1 - Math.abs(t.complexity - COMPLEX[p.complexity]) * 1.6); add('narrativa', WEIGHTS.narrativa, s);
      s >= .8 ? pros.push(`Narrativa ${complexityLabel(t.complexity)}, no estilo que você prefere.`) : s < .5 && cons.push(`Narrativa ${complexityLabel(t.complexity)}, diferente do que você prefere.`); }
    if (p.mood) { const s = clamp(t[p.mood]); add('atmosfera', WEIGHTS.atmosfera, s);
      s >= .6 ? pros.push(`Atmosfera ${moodLabel(t)}, alinhada ao que você procura.`) : s < .3 && cons.push(`Atmosfera ${moodLabel(t)}, que pode não ser o que você procura hoje.`); }
    if (p.realism) { const s = clamp(1 - Math.abs(t.realism - (p.realism === 'realista' ? 1 : .1)) * 1.2); add('realismo', WEIGHTS.realismo, s);
      s >= .8 ? pros.push(`Proposta ${realismLabel(t.realism)}, como você gosta.`) : s < .4 && cons.push(`Proposta ${realismLabel(t.realism)}, diferente da sua preferência.`); }
    if (p.depth) { const s = clamp(1 - Math.abs(t.depth - (p.depth === 'sim' ? .85 : .2)) * 1.3); add('personagens', WEIGHTS.personagens, s);
      s >= .8 && pros.push(p.depth === 'sim' ? 'Tende a priorizar o mundo interior dos personagens.' : 'Tende a priorizar ação e trama.'); s < .4 && cons.push(p.depth === 'sim' ? 'Tende a priorizar mais a trama que os personagens.' : 'Tende a ser mais focado nos personagens que na ação.'); }
    if (p.audience) { const light = t.light; const s = p.audience === 'familia' ? clamp(light + (film.classification != null && film.classification <= 12 ? .2 : -.1)) : clamp(1 - light * .5 + (film.classification >= 14 ? .2 : 0)); add('publico', WEIGHTS.publico, s); }
  }
  if (p.maxClass != null && film.classification != null && film.classification > p.maxClass) { cap = Math.min(cap, 30); cons.push(`Classificação ${film.classification} anos, acima do limite que você definiu (${p.maxClass}).`); }
  if (!t) cons.push('Sem gêneros reconhecidos: o estilo do filme não pôde ser estimado.');
  cons.push('Estilo estimado a partir dos gêneros e da classificação, não do roteiro: pode haver diferenças.');

  const raw = wsum ? Math.min(cap, Math.round((acc / wsum) * 100)) : null;
  return { filmId: film.id, score: raw, estimate: estimate(raw), band: band(raw), parts, pros, cons, capped: cap < 100, eligible: !(p.maxClass != null && film.classification > p.maxClass) };
}
export function rankFilms(films, p) {
  return films.map((f) => ({ film: f, result: scoreFilm(f, p) })).sort((a, b) => (b.result.score ?? -1) - (a.result.score ?? -1) || a.result.cons.length - b.result.cons.length || a.film.title.localeCompare(b.film.title));
}
// Só há recomendação principal se o melhor filme realmente combinar: não recomendamos por falta de opções.
export const pickMain = (ranked) => (ranked[0] && ranked[0].result.score != null && ranked[0].result.score >= 65 && ranked[0].result.eligible ? ranked[0] : null);
export const publicScoreText = (f) => (f.scores[0] ? `${f.scores[0].value.toFixed(1).replace('.', ',')}/${f.scores[0].scale} · ${f.scores[0].source}` : null);
export const WEIGHT_LABELS = { genero: 'Gêneros', ritmo: 'Ritmo', narrativa: 'Tipo de narrativa', atmosfera: 'Atmosfera', realismo: 'Realismo', personagens: 'Foco nos personagens', publico: 'Tom / público' };
