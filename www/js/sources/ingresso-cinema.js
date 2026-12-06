// Fonte principal: página do Cinemark Plaza Niterói no Ingresso.com (dados estruturados schema.org/JSON-LD).
// O site documenta isso em ingresso.com/llms.txt: /cinema/{urlkey} traz MovieTheater + ScreeningEvent e /filme/{urlkey} traz Movie.
// Formato do ScreeningEvent observado em 03/12/2026: { name: "Eu Sou O Rocky — Normal, Legendado", startDate: "2026-12-01T18:30:00-03:00",
// workPerformed:{name}, location:{name}, offers:{availability} }. Metadados do filme (Movie) seguem o schema.org documentado e devem
// ser validados na 1ª coleta: se faltarem, o filme aparece sem gêneros (nunca inventamos).
import { canonGenre } from '../spoiler.js';
import { norm } from '../util.js';

export function extractJsonLd(html) {
  const out = [], re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi; let m;
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { out.push(x); for (const v of Object.values(x)) if (v && typeof v === 'object') walk(v); } };   // percorre também objetos aninhados (ex.: Movie dentro de ScreeningEvent)
  while ((m = re.exec(html))) { try { walk(JSON.parse(m[1].trim())); } catch { /* bloco inválido: ignora */ } }
  return out;
}
const types = (x) => [].concat(x['@type'] || []).join(',');
const names = (v) => [].concat(v || []).map((p) => (typeof p === 'string' ? p : p?.name)).filter(Boolean);
const slugOf = (title) => norm(title).replace(/ /g, '-');
const LANGS = { dublado: 'dublado', legendado: 'legendado', nacional: 'nacional' };

export function parseLabel(label = '') {
  const tokens = label.split(',').map((t) => t.trim()).filter(Boolean);
  const language = tokens.map((t) => LANGS[t.toLowerCase()]).find(Boolean) || null;
  const fmt = tokens.filter((t) => !LANGS[t.toLowerCase()] && !/^normal$/i.test(t)).map((t) => (/^d-?box$/i.test(t) ? 'D-BOX' : t.toUpperCase()));
  return { language, format: fmt.length ? fmt.join(' ') : null };           // "Normal" = sessão padrão: não afirmamos 2D
}

export function parseIngressoCinema(html, { cinemaUrl } = {}) {
  const ld = extractJsonLd(html);
  const keys = new Map();                                                    // título normalizado -> urlkey (a partir dos links /filme/{key})
  for (const m of html.matchAll(/href="(?:https:\/\/www\.ingresso\.com)?\/filme\/([a-z0-9-]+)(?:[/?#"])/g)) keys.set(norm(m[1].replace(/-/g, ' ')), m[1]);
  const films = new Map(), sessions = new Map(), dates = new Set();
  for (const e of ld) {
    if (!e.startDate || typeof e.name !== 'string' || /Movie\b/.test(types(e)) && !/Screening/.test(types(e))) continue;
    if (e.location?.name && !/plaza/i.test(e.location.name)) continue;      // ignora outros cinemas listados na página
    const m = String(e.startDate).match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/); if (!m) continue;
    const parts = e.name.split(/\s[—–-]\s/); const title = (e.workPerformed?.name || e.workPresented?.name || parts[0]).trim(); if (!title) continue;
    const { language, format } = parseLabel(parts.slice(1).join(', '));
    const key = keys.get(norm(title)) || slugOf(title);
    if (!films.has(key)) films.set(key, { id: key, title, sourceUrl: `https://www.ingresso.com/filme/${key}`, posterUrl: null, genres: [], countries: [], directors: [], cast: [], scores: [], synopsis: null });
    const s = { filmId: key, date: m[1], time: m[2], language, format, room: null, buyUrl: (typeof e.url === 'string' && e.url.startsWith('https://') ? e.url : (typeof e.offers?.url === 'string' && e.offers.url.startsWith('https://') ? e.offers.url : `https://www.ingresso.com/filme/${key}`)) };
    sessions.set([key, s.date, s.time, language, format].join('|'), s); dates.add(m[1]);
  }
  return { films: [...films.values()], sessions: [...sessions.values()], dates: [...dates].sort(), cinemaUrl };
}

const isoMinutes = (d) => { if (Number.isFinite(+d) && d !== '' && d != null) return +d; const m = String(d || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?/); return m ? (+m[1] || 0) * 60 + (+m[2] || 0) || null : null; };
export function movieMeta(mv) {
  const rating = String(mv.contentRating ?? ''); const rm = rating.match(/(\d{1,2})/);
  const img = [].concat(mv.image || []).map((i) => (typeof i === 'string' ? i : i?.url)).find((u) => /^https:\/\//.test(u || ''));
  return {
    name: mv.name, originalTitle: mv.alternateName && mv.alternateName !== mv.name ? String(mv.alternateName) : undefined,
    genres: [].concat(mv.genre || []).flatMap((g) => String(g).split(/[,/]/)).map((g) => canonGenre(g.trim())).filter(Boolean),
    directors: names(mv.director), cast: names(mv.actor).slice(0, 6), countries: names(mv.countryOfOrigin),
    classification: /livre|^l$/i.test(rating.trim()) ? 0 : rm ? +rm[1] : null, duration: isoMinutes(mv.duration),
    posterUrl: img || null, releaseDate: /^\d{4}-\d{2}-\d{2}/.test(mv.datePublished || mv.dateCreated || '') ? String(mv.datePublished || mv.dateCreated).slice(0, 10) : undefined,
    synopsis: typeof mv.description === 'string' ? mv.description : null,       // só passa pelo portão anti-spoiler (spoiler.js) na montagem do catálogo
  };
}
export function parseIngressoFilm(html) {
  const mv = extractJsonLd(html).find((x) => /\bMovie\b/.test(types(x)) && x.name); return mv ? movieMeta(mv) : null;
}
// Todos os blocos Movie de uma página (a página do cinema traz vários): nome normalizado -> metadados (prefere o bloco com gêneros).
export function moviesFromHtml(html) {
  const out = new Map();
  for (const mv of extractJsonLd(html)) {
    if (!/\bMovie\b/.test(types(mv)) || !mv.name) continue;
    const m = movieMeta(mv), k = norm(m.name), prev = out.get(k);
    if (!prev || (!prev.genres.length && m.genres.length)) out.set(k, m);
  }
  return out;
}

// get(url) -> Promise<string>. Compartilhado entre o script de coleta (GitHub Actions) e o app (modo direto no APK).
export async function collectIngresso(get, { cinemaUrl, delayMs = 1500, maxFilms = 40, warn = () => {} } = {}) {
  const cin = parseIngressoCinema(await get(cinemaUrl), { cinemaUrl });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const f of cin.films.slice(0, maxFilms)) {
    let meta = null;
    for (const url of [f.sourceUrl, `${f.sourceUrl}/sobre`]) {
      await sleep(delayMs);
      try { const m = parseIngressoFilm(await get(url)); if (m && norm(m.name) === norm(f.title) && m.genres.length) { meta = m; break; } meta ||= m && norm(m.name) === norm(f.title) ? m : null; }
      catch (e) { warn(`metadados de "${f.title}" (${url}): ${e.message}`); }
    }
    if (!meta) { warn(`sem metadados estruturados para "${f.title}"`); continue; }
    const { name, ...rest } = meta;
    for (const [k, v] of Object.entries(rest)) if (v != null && !(Array.isArray(v) && !v.length)) f[k] = v;
  }
  return cin;
}
