// Monta e consulta o catálogo (snapshot) com programação do Plaza + pré-vendas. Puro: roda no Node e no navegador.
import { toSafeFilm, safePremise } from './spoiler.js';
import { norm, todayISO } from './util.js';

export const SCHEMA = 1;
// pages: [{ parsed }] saída de parseAdoroCinema; presales: saída de parseIngressoPresales
export function buildCatalog(pages, { presales = [], cinema, sources = [], diagnostics = {}, now = new Date() } = {}) {
  const films = new Map(), sessions = new Map(), dates = new Set();
  for (const { parsed } of pages) {
    for (const f of parsed.films) {
      const prev = films.get(f.id);
      films.set(f.id, prev ? { ...f, ...Object.fromEntries(Object.entries(prev).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length))) } : f);
    }
    for (const s of parsed.sessions) sessions.set([s.filmId, s.date, s.time, s.language, s.format].join('|'), s);
    parsed.dates.forEach((d) => dates.add(d));
  }
  const withSessions = new Set([...sessions.values()].map((s) => s.filmId));
  const safeFilms = [...films.values()].filter((f) => withSessions.has(f.id)).map((f) => {
    const { synopsis, ...rest } = f;                       // a sinopse bruta é descartada AQUI: só a premissa aprovada segue adiante
    return { ...toSafeFilm({ ...rest, premise: safePremise(synopsis) }) };
  });
  return {
    schema: SCHEMA, generatedAt: now.toISOString(), cinema, sources,
    datesAvailable: [...dates].sort(), films: safeFilms,
    sessions: [...sessions.values()].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    presales: presales.map((p) => ({ slug: p.slug, title: String(p.title).slice(0, 120), url: p.url, releaseDate: p.releaseDate, duration: p.duration ?? null,
      classification: p.classification ?? null, genres: p.genres || [] })),
    diagnostics,
  };
}

export const sessionsOf = (cat, filmId) => cat.sessions.filter((s) => s.filmId === filmId);
export const filmById = (cat, id) => cat.films.find((f) => f.id === id) || null;

// Hora local do dispositivo; sessão de hoje que já começou é marcada como "passou".
export function isPast(s, now = new Date()) {
  const [h, m] = s.time.split(':').map(Number); const [y, mo, d] = s.date.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m) < now;
}
export function upcomingDates(cat, now = new Date()) { const t = todayISO(now); return cat.datesAvailable.filter((d) => d >= t); }

// Modo 1: todos os filmes com alguma sessão futura. Modo 2: só os que têm sessão confirmada na data escolhida.
export function filmsFor(cat, { date = null, now = new Date() } = {}) {
  const t = todayISO(now);
  return cat.films.map((f) => {
    const all = sessionsOf(cat, f.id).filter((s) => (date ? s.date === date : s.date >= t && !(s.date === t && isPast(s, now))));
    return { film: f, sessions: all };
  }).filter((x) => x.sessions.length);
}

// Três categorias NUNCA misturadas:
//  1 em cartaz no Plaza (sessões confirmadas, filme já lançado);  2 pré-venda no Plaza (sessões confirmadas para filme ainda não lançado);
//  3 pré-venda nacional (fonte Ingresso.com), SEM sessão confirmada no Plaza.
export function categorize(cat, now = new Date()) {
  const t = todayISO(now);
  const active = filmsFor(cat, { now });
  const onNow = [], plazaPresale = [];
  for (const x of active) (x.film.releaseDate && x.film.releaseDate > t ? plazaPresale : onNow).push(x);
  const plazaTitles = new Set(cat.films.map((f) => norm(f.title)).concat(cat.films.map((f) => norm(f.originalTitle || ''))));
  const national = (cat.presales || []).filter((p) => p.releaseDate >= t && !plazaTitles.has(norm(p.title)));
  return { onNow, plazaPresale, national };
}
export const ageHours = (cat, now = new Date()) => (now - new Date(cat.generatedAt)) / 36e5;

// Política de atualização: TTL de 6 h; às quintas (dia em que a Cinemark renova a programação) a primeira abertura
// depois das 06:00 sempre revalida. Funções puras (testáveis).
export const TTL_HOURS = 6;
export function needsRefresh(checkedAt, now = new Date()) {
  if (!checkedAt) return true;
  const c = new Date(checkedAt);
  if ((now - c) / 36e5 > TTL_HOURS) return true;
  const sixToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 6, 0);
  return now.getDay() === 4 && now >= sixToday && c < sixToday;
}
export const STALE_AFTER_HOURS = 36;
export const isStaleData = (cat, now = new Date()) => !cat || ageHours(cat, now) > STALE_AFTER_HOURS;
