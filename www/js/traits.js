// Perfil estilístico de um filme ESTIMADO a partir de dados estruturados (gêneros + classificação indicativa).
// Não é uma análise do roteiro nem da direção: é uma estimativa por gênero, e a interface diz isso explicitamente.
import { clamp } from './util.js';

// pace: 0 gradual … 1 acelerado | complexity: 0 direta … 1 elaborada | realism: 0 imaginativo … 1 realista
// depth: foco em personagens/psicologia | violence: intensidade típica | humor: leve (0) … ácido (1) não usado
const T = {
  'Ação': { pace: .85, complexity: .25, dark: .35, light: .30, tense: .50, contemplative: .05, realism: .55, depth: .20, violence: .65 },
  'Aventura': { pace: .75, complexity: .30, dark: .20, light: .55, tense: .35, contemplative: .10, realism: .35, depth: .25, violence: .40 },
  'Animação': { pace: .65, complexity: .20, dark: .05, light: .85, tense: .15, contemplative: .10, realism: .15, depth: .30, violence: .05 },
  'Comédia': { pace: .70, complexity: .15, dark: .05, light: .90, tense: .10, contemplative: .05, realism: .60, depth: .20, violence: .10 },
  'Comédia dramática': { pace: .55, complexity: .30, dark: .15, light: .65, tense: .15, contemplative: .35, realism: .75, depth: .60, violence: .10 },
  'Drama': { pace: .30, complexity: .50, dark: .45, light: .25, tense: .30, contemplative: .70, realism: .85, depth: .85, violence: .20 },
  'Romance': { pace: .40, complexity: .20, dark: .10, light: .70, tense: .15, contemplative: .50, realism: .70, depth: .55, violence: .05 },
  'Suspense': { pace: .50, complexity: .65, dark: .60, light: .05, tense: .90, contemplative: .30, realism: .60, depth: .60, violence: .45 },
  'Thriller': { pace: .60, complexity: .60, dark: .60, light: .05, tense: .90, contemplative: .20, realism: .60, depth: .50, violence: .55 },
  'Terror': { pace: .55, complexity: .40, dark: .95, light: .00, tense: .90, contemplative: .15, realism: .25, depth: .35, violence: .80 },
  'Ficção científica': { pace: .55, complexity: .75, dark: .45, light: .25, tense: .45, contemplative: .40, realism: .10, depth: .55, violence: .45 },
  'Fantasia': { pace: .55, complexity: .45, dark: .30, light: .50, tense: .30, contemplative: .25, realism: .05, depth: .35, violence: .30 },
  'Crime': { pace: .55, complexity: .65, dark: .75, light: .05, tense: .75, contemplative: .25, realism: .85, depth: .60, violence: .65 },
  'Policial': { pace: .60, complexity: .60, dark: .70, light: .05, tense: .75, contemplative: .20, realism: .85, depth: .50, violence: .65 },
  'Mistério': { pace: .40, complexity: .80, dark: .55, light: .10, tense: .75, contemplative: .40, realism: .65, depth: .60, violence: .30 },
  'Biopic': { pace: .40, complexity: .35, dark: .30, light: .30, tense: .20, contemplative: .55, realism: .95, depth: .80, violence: .20 },
  'Biografia': { pace: .40, complexity: .35, dark: .30, light: .30, tense: .20, contemplative: .55, realism: .95, depth: .80, violence: .20 },
  'Histórico': { pace: .35, complexity: .55, dark: .40, light: .15, tense: .35, contemplative: .60, realism: .90, depth: .70, violence: .40 },
  'Guerra': { pace: .60, complexity: .50, dark: .80, light: .00, tense: .75, contemplative: .30, realism: .90, depth: .55, violence: .85 },
  'Documentário': { pace: .35, complexity: .40, dark: .30, light: .30, tense: .15, contemplative: .65, realism: 1.0, depth: .60, violence: .10 },
  'Musical': { pace: .60, complexity: .15, dark: .10, light: .80, tense: .10, contemplative: .25, realism: .30, depth: .30, violence: .05 },
  'Família': { pace: .60, complexity: .15, dark: .00, light: .90, tense: .10, contemplative: .10, realism: .35, depth: .25, violence: .00 },
  'Faroeste': { pace: .50, complexity: .35, dark: .50, light: .15, tense: .50, contemplative: .35, realism: .70, depth: .40, violence: .65 },
  'Esporte': { pace: .60, complexity: .20, dark: .15, light: .55, tense: .40, contemplative: .15, realism: .85, depth: .45, violence: .15 },
  'Épico': { pace: .55, complexity: .45, dark: .40, light: .20, tense: .40, contemplative: .30, realism: .50, depth: .45, violence: .55 },
};
export const CLASS_VIOLENCE_CAP = { 0: .10, 10: .25, 12: .40, 14: .55, 16: .80, 18: 1 };
const KEYS = ['pace', 'complexity', 'dark', 'light', 'tense', 'contemplative', 'realism', 'depth', 'violence'];

export function filmTraits(film) {
  const rows = (film.genres || []).map((g) => T[g]).filter(Boolean);
  if (!rows.length) return null;
  const out = {};
  for (const k of KEYS) out[k] = rows.reduce((s, r) => s + r[k], 0) / rows.length;
  if (film.classification != null) out.violence = Math.min(out.violence, CLASS_VIOLENCE_CAP[film.classification] ?? 1);
  return out;
}

export const paceLabel = (p) => (p < .35 ? 'gradual' : p < .6 ? 'moderado' : 'acelerado');
export const complexityLabel = (c) => (c < .35 ? 'direta' : c < .6 ? 'intermediária' : 'mais elaborada');
export const realismLabel = (r) => (r < .35 ? 'imaginativo' : r < .7 ? 'misto entre real e imaginativo' : 'realista');
export function moodLabel(t) {
  const m = [['tense', 'tensa'], ['dark', 'sombria'], ['light', 'leve'], ['contemplative', 'contemplativa']].sort((a, b) => t[b[0]] - t[a[0]]);
  return t[m[0][0]] >= .45 ? m[0][1] : 'equilibrada';
}

// Texto de análise: template FECHADO alimentado só por rótulos de vocabulário (seguro por construção contra spoilers).
export function describeStyle(film) {
  const t = filmTraits(film);
  if (!t) return null;
  const parts = [`Atmosfera ${moodLabel(t)}`, `ritmo ${paceLabel(t.pace)}`, `narrativa ${complexityLabel(t.complexity)}`, realismLabel(t.realism)];
  const focus = t.depth >= .65 ? 'com foco no mundo interior dos personagens' : t.depth <= .3 ? 'com ênfase na ação e no entretenimento' : null;
  return { traits: t, text: `${parts[0]}, ${parts[1]}, ${parts[2]}; ${parts[3]}${focus ? ', ' + focus : ''}.` };
}
