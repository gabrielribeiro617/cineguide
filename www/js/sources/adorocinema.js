// Parser da página de programação do AdoroCinema (cinema Cinemark Plaza Shopping Niterói).
// Trabalha sobre TEXTO derivado do HTML (htmlToLines), não sobre classes CSS, para tolerar mudanças de marcação.
// A estrutura esperada foi observada na página real em 03/12/2026 e deve ser revalidada pela primeira execução do
// workflow (o script de coleta falha de forma explícita se nenhum filme/sessão for reconhecido).
import { htmlToLines, stripMarks, firstHref, monthIndex, pad } from '../util.js';

const DATE_LINE = /^(\d{1,2}) de ([a-zç]+) de (\d{4})(?: - (.+))?$/i;
const RELEASE_LINE = /^(\d{1,2}) de ([a-zç]+) de (\d{4}) \| (.+)$/i;
const TIME = /^(\d{2}):(\d{2})(?: Comprar)?$/;
const toISO = (d, m, y) => { const mi = monthIndex(m); return mi < 0 ? null : `${y}-${pad(mi + 1)}-${pad(+d)}`; };
const splitList = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export function parseLanguage(label = '') {
  const l = label.toLowerCase();
  const language = /dublado/.test(l) ? 'dublado' : /legendado/.test(l) ? 'legendado' : /vers[aã]o original/.test(l) ? 'original' : null;
  const format = (label.match(/\b(3D|XD|IMAX|4DX|D-?BOX|MACRO ?XE|PRIME)\b/i) || [])[1] || null;
  return { language, format: format ? format.toUpperCase().replace('DBOX', 'D-BOX') : null };
}

export function parseAdoroCinema(html, { cinemaUrl = null } = {}) {
  const lines = htmlToLines(html);
  const films = [], sessions = [], dates = new Set();
  let cur = null, lastPoster = null, sess = null, expectScore = null, lastSession = null;
  for (const line of lines) {
    const img = line.match(/^\[\[IMG ([^|]*)\|(.*)\]\]$/);
    if (img) { if (/^P[oô]ster de /i.test(img[1]) && /^https?:/.test(img[2])) lastPoster = img[2]; continue; }
    if (line.startsWith('## ')) {
      const href = firstHref(line); const title = stripMarks(line.slice(3));
      const id = href && (href.match(/filme-(\d+)/) || [])[1];
      cur = id && title ? { id, title, sourceUrl: href.startsWith('http') ? href : `https://www.adorocinema.com${href}`, posterUrl: lastPoster, genres: [], countries: [], directors: [], cast: [], scores: [], synopsis: null } : null;
      if (cur) films.push(cur);
      sess = null; lastPoster = null; expectScore = null; lastSession = null; continue;
    }
    if (!cur) continue;
    if (/^(Últimas notícias|Todas as notícias)/.test(line)) { cur = null; continue; }
    const t = stripMarks(line);
    let m;
    if (expectScore && (m = t.match(/^(\d)[,.](\d)$/))) { cur.scores.push({ value: +`${m[1]}.${m[2]}`, scale: 5, source: 'AdoroCinema', kind: expectScore }); expectScore = null; continue; }
    if (/^Usuários$/.test(t)) { expectScore = 'espectadores'; continue; }
    if (/^Imprensa$/.test(t)) { expectScore = 'crítica'; continue; }
    if (!sess && (m = t.match(RELEASE_LINE))) {
      cur.releaseDate = toISO(m[1], m[2], m[3]);
      const parts = m[4].split(' / '); const countries = parts.length > 1 ? parts.pop() : '';
      cur.genres = splitList(parts.join(' / ')); cur.countries = splitList(countries); continue;
    }
    if ((m = t.match(DATE_LINE)) && m[4] !== undefined && !RELEASE_LINE.test(t)) {
      const iso = toISO(m[1], m[2], m[3]); if (!iso) continue;
      sess = { date: iso, ...parseLanguage(m[4]) }; dates.add(iso); lastSession = null; continue;
    }
    if (sess && (m = t.match(TIME))) {
      lastSession = { filmId: cur.id, date: sess.date, time: `${m[1]}:${m[2]}`, language: sess.language, format: sess.format, room: null, buyUrl: firstHref(line) };
      sessions.push(lastSession); continue;
    }
    if (sess && lastSession && t === 'Comprar') { if (!lastSession.buyUrl) lastSession.buyUrl = firstHref(line); continue; }
    if (sess && lastSession && (m = t.match(/^Sala\s+(\S+)$/i))) { lastSession.room = m[1]; continue; }
    if ((m = t.match(/^Direção:\s*(.+)$/))) { cur.directors = splitList(m[1]); continue; }
    if ((m = t.match(/^Elenco:\s*(.+)$/))) { cur.cast = splitList(m[1]); continue; }
    if ((m = t.match(/^Título original\s+(.+)$/))) { cur.originalTitle = m[1].trim(); continue; }
    if (/^Livre$/i.test(t)) { cur.classification = 0; continue; }
    if ((m = t.match(/^Não recomendado para menos de (\d+) anos?/i))) { cur.classification = +m[1]; continue; }
    if (!sess && !cur.synopsis && t.length > 30 && !/^Ingressos online|^estreias da semana/i.test(t)) cur.synopsis = t;
  }
  // deduplica (a página repete a lista de horários) preferindo a entrada com link de compra
  const seen = new Map();
  for (const s of sessions) {
    const k = [s.filmId, s.date, s.time, s.language, s.format].join('|');
    if (!seen.has(k) || (!seen.get(k).buyUrl && s.buyUrl)) seen.set(k, s);
  }
  const uniq = [...seen.values()].map((s) => ({ ...s, buyUrl: s.buyUrl ? (s.buyUrl.startsWith('http') ? s.buyUrl : `https://www.adorocinema.com${s.buyUrl}`) : cinemaUrl }));
  const withSessions = new Set(uniq.map((s) => s.filmId));
  return { films: films.filter((f, i, a) => a.findIndex((x) => x.id === f.id) === i), sessions: uniq, dates: [...dates].sort(), filmsWithSessions: [...withSessions] };
}
