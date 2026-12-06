// Leitura do TEXTO VISÍVEL da página do cinema no Ingresso.com (depois de montada pelo JavaScript) e dos cartões de pré-venda.
// Formato observado em 06/12/2026: "... HOJE 06/12 SEG 07/12 ... Normal Dublado Legendado D-Box XD 3D Nacional Toda a Programação
// 16 Jogos Vorazes: Amanhecer Na Colheita 2h39 DUBLADO 14:30 21:10 LEGENDADO 16:40 17:50 D-BOX DUBLADO 12:00 18:40 ... 12 Entrando Numa Grande Fria 1h45 ..."
import { canonGenre, GENRES } from '../spoiler.js';
import { norm, pad } from '../util.js';

const LANGS = { DUBLADO: 'dublado', LEGENDADO: 'legendado', NACIONAL: 'nacional' };
const FORMATS = new Set(['D-BOX', 'XD', '3D', 'IMAX', '4DX', 'MACROXE', 'PRIME', 'VIP', 'NORMAL']);
export const slugOf = (title) => norm(title).replace(/ /g, '-');

function parseSegment(seg) {
  const groups = []; let fmts = [], cur = null;
  for (const tok of seg.split(' ')) {
    const T = tok.toUpperCase();
    if (LANGS[T]) { cur = { language: LANGS[T], format: fmts.length ? fmts.join(' ') : null, times: [] }; groups.push(cur); fmts = []; }
    else if (/^\d{2}:\d{2}$/.test(tok)) { if (cur) cur.times.push(tok); }
    else if (FORMATS.has(T)) { if (T !== 'NORMAL') fmts.push(T); }
  }
  return groups;
}
// text: innerText da página. Retorna os filmes do dia com classificação, duração e sessões (idioma + formato + horário).
export function parseProgramText(text, dateIso) {
  const t = String(text).replace(/\s+/g, ' ');
  const i = t.search(/Toda a Programa[çc][ãa]o/i);
  const body = i >= 0 ? t.slice(i).replace(/^Toda a Programa\S*\s*/i, '') : t;
  const re = /(?:^|\s)(L|10|12|14|16|18)\s+((?:(?!\d{2}:\d{2}).){2,90}?)\s+(\d{1,2})h(\d{2})(?=\s|$)/g;
  const heads = [...body.matchAll(re)];
  return heads.map((m, k) => {
    const seg = body.slice(m.index + m[0].length, heads[k + 1] ? heads[k + 1].index : body.length);
    return { title: m[2].trim(), classification: m[1] === 'L' ? 0 : +m[1], duration: +m[3] * 60 + +m[4],
      sessions: parseSegment(seg).flatMap((g) => g.times.map((time) => ({ date: dateIso, time, language: g.language, format: g.format }))) };
  }).filter((f) => f.sessions.length);
}
// Faixa de datas no topo da página ("HOJE 06/12 SEG 07/12 ..."). Retorna [{token:'07/12', iso:'2026-12-07'}] em ordem.
export function datesFromText(text, now = new Date()) {
  const t = String(text).replace(/\s+/g, ' '); const i = t.search(/Toda a Programa/i);
  const head = i > 0 ? t.slice(0, i) : t.slice(0, 2500); const out = [], seen = new Set();
  for (const m of head.matchAll(/\b(HOJE|DOM|SEG|TER|QUA|QUI|SEX|S[ÁA]B)\s+(\d{2})\/(\d{2})\b/g)) {
    const d = +m[2], mo = +m[3]; let y = now.getFullYear();
    if (new Date(y, mo - 1, d) < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 180)) y += 1;
    const iso = `${y}-${pad(mo)}-${pad(d)}`; if (!seen.has(iso)) { seen.add(iso); out.push({ token: `${m[2]}/${m[3]}`, iso }); }
  }
  return out;
}
// Cartões da página inicial: [{href, alt, text, ctx}] extraídos no navegador. Só campos estruturados (sinopse ignorada).
export function parsePresaleCards(cards, { today = new Date() } = {}) {
  const out = [], seen = new Set();
  for (const c of cards) {
    const slug = (String(c.href).match(/\/filme\/([a-z0-9-]+)/) || [])[1]; if (!slug || seen.has(slug)) continue;
    const mk = String(c.ctx || '').match(/PR[ÉE]\s*VENDA\s*\|\s*ESTREIA\s*(\d{2})\/(\d{2})/i); if (!mk) continue;
    const text = String(c.text || '').replace(/\s+/g, ' ');
    const dm = text.match(/(\d+)h\s?(\d{2})/); const cm = text.match(/Cinema\s*•\s*(\d{1,2}|\?|L|Livre)\s*•/i);
    const alt = (String(c.alt || '').match(/^Imagem de capa do filme\s+(.+)$/i) || [])[1];
    const gm = (text.split(/\d+h\s?\d{2}\s*•\s*/)[1] || '').trim().match(new RegExp(`^((?:(?:${GENRES.join('|')})(?:,\\s*|\\s+|$))+)`, 'i'));
    let y = today.getFullYear(); if (new Date(y, +mk[2] - 1, +mk[1]) < new Date(y, today.getMonth(), today.getDate() - 30)) y += 1;
    seen.add(slug);
    out.push({ slug, title: alt || slug.replace(/-/g, ' '), url: `https://www.ingresso.com/filme/${slug}`, releaseDate: `${y}-${pad(+mk[2])}-${pad(+mk[1])}`,
      duration: dm ? +dm[1] * 60 + +dm[2] : null,
      classification: cm ? (/^\d+$/.test(cm[1]) && [10, 12, 14, 16, 18].includes(+cm[1]) ? +cm[1] : /^(L|Livre)$/i.test(cm[1]) ? 0 : null) : null,
      genres: gm ? gm[1].split(/,\s*/).map((g) => canonGenre(g.trim())).filter(Boolean) : [] });
  }
  return out;
}
