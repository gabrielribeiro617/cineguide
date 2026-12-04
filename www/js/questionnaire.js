// Questionário ADAPTATIVO: começa com perguntas gerais e só faz as complementares que as respostas justificam.
// Toda pergunta aceita "Não sei", "Tanto faz" e "Prefiro não responder" (nunca obriga a decidir).
export const SPECIAL = [{ v: 'unknown', t: 'Não sei' }, { v: 'any', t: 'Tanto faz' }, { v: 'skip', t: 'Prefiro não responder' }];
export const SPECIAL_VALUES = SPECIAL.map((s) => s.v);
export const isSpecial = (v) => SPECIAL_VALUES.includes(v) || (Array.isArray(v) && v.some((x) => SPECIAL_VALUES.includes(x)));
export const GENRE_CHOICES = ['Ação','Aventura','Animação','Comédia','Drama','Romance','Suspense','Terror','Ficção científica','Fantasia','Crime','Mistério','Biografia','Histórico','Guerra','Documentário','Musical','Família'];
const LIGHT = ['Animação', 'Comédia', 'Romance', 'Família', 'Musical'];
const TENSE = ['Terror', 'Suspense', 'Mistério', 'Crime'];
const DEEP = ['Drama', 'Biografia', 'Histórico', 'Romance', 'Suspense'];
const IMAG = ['Ficção científica', 'Fantasia', 'Aventura', 'Animação'];
const real = (a, id) => { const v = a[id]; return Array.isArray(v) && !isSpecial(v) ? v.filter((x) => GENRE_CHOICES.includes(x)) : []; };
const likesUnknown = (a) => a.likes === undefined || isSpecial(a.likes) || real(a, 'likes').length === 0;
const hasAny = (a, set) => real(a, 'likes').some((g) => set.includes(g));

export const QUESTIONS = [
  { id: 'likes', kind: 'multi', text: 'Quais gêneros você costuma curtir?', hint: 'Marque quantos quiser.', options: GENRE_CHOICES.map((g) => ({ v: g, t: g })) },
  { id: 'avoids', kind: 'multi', text: 'Algum gênero que você prefere evitar?', hint: 'Pode deixar em branco.', options: GENRE_CHOICES.map((g) => ({ v: g, t: g })) },
  { id: 'pace', kind: 'single', text: 'Que ritmo funciona melhor para você?', options: [{ v: 'gradual', t: 'Mais lento, que construa clima' }, { v: 'moderado', t: 'Equilibrado' }, { v: 'acelerado', t: 'Acelerado, sem pausas' }] },
  { id: 'complexity', kind: 'single', text: 'E a narrativa?', options: [{ v: 'direta', t: 'Direta, fácil de acompanhar' }, { v: 'elaborada', t: 'Elaborada, que exija atenção' }] },
  { id: 'mood', kind: 'single', text: 'Que atmosfera combina com o seu humor?', options: [{ v: 'light', t: 'Leve e divertida' }, { v: 'tense', t: 'Tensa, de prender a respiração' }, { v: 'dark', t: 'Sombria e pesada' }, { v: 'contemplative', t: 'Contemplativa e calma' }] },
  { id: 'scare', kind: 'single', when: (a) => hasAny(a, TENSE), text: 'No suspense e no terror, o que pesa mais para você?', options: [{ v: 'psicologico', t: 'Tensão psicológica' }, { v: 'impacto', t: 'Sustos e impacto visual' }] },
  { id: 'depth', kind: 'single', when: (a) => hasAny(a, DEEP) || likesUnknown(a), text: 'Você gosta de filmes centrados no mundo interior dos personagens?', options: [{ v: 'sim', t: 'Sim, é o que mais me interessa' }, { v: 'pouco', t: 'Prefiro foco na ação e na trama' }] },
  { id: 'realism', kind: 'single', when: (a) => hasAny(a, IMAG) || likesUnknown(a), text: 'Realista ou imaginativo?', options: [{ v: 'realista', t: 'Mais perto da vida real' }, { v: 'imaginativo', t: 'Mundos e ideias fantasiosos' }] },
  { id: 'audience', kind: 'single', when: (a) => hasAny(a, ['Comédia', 'Animação', 'Família', 'Romance']), text: 'Que tom você procura nos filmes mais leves?', options: [{ v: 'familia', t: 'Para toda a família' }, { v: 'adulto', t: 'Mais ácido, para adultos' }] },
  { id: 'tolerance', kind: 'single', when: (a) => !(real(a, 'likes').length && real(a, 'likes').every((g) => LIGHT.includes(g))), text: 'Até que classificação indicativa você topa?', hint: 'Ajuda a evitar violência ou conteúdo mais forte do que você quer.', options: [{ v: '12', t: 'Até 12 anos' }, { v: '14', t: 'Até 14 anos' }, { v: '16', t: 'Até 16 anos' }, { v: '18', t: 'Sem limite' }] },
];
export const visibleQuestions = (answers) => QUESTIONS.filter((q) => !q.when || q.when(answers));

const one = (v) => (typeof v === 'string' && !SPECIAL_VALUES.includes(v) ? v : null);
export function buildProfile(a = {}) {
  const p = { likes: real(a, 'likes'), avoids: real(a, 'avoids'), pace: one(a.pace), complexity: one(a.complexity), mood: one(a.mood), scare: one(a.scare),
    depth: one(a.depth), realism: one(a.realism), audience: one(a.audience), maxClass: one(a.tolerance) ? +a.tolerance : null };
  // não permite o mesmo gênero em "curte" e "evita": "evita" prevalece
  p.likes = p.likes.filter((g) => !p.avoids.includes(g));
  p.informative = [p.likes.length, p.avoids.length, p.pace, p.complexity, p.mood, p.depth, p.realism, p.audience, p.maxClass].filter(Boolean).length;
  return p;
}
export const answerLabel = (q, v) => {
  if (v === undefined) return '—';
  if (Array.isArray(v)) { const r = v.filter((x) => !SPECIAL_VALUES.includes(x)); if (!r.length) return SPECIAL.find((s) => v.includes(s.v))?.t || 'Nenhum'; return r.join(', '); }
  return SPECIAL.find((s) => s.v === v)?.t || q.options.find((o) => o.v === v)?.t || String(v);
};
