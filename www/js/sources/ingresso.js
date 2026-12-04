// Parser da página inicial do Ingresso.com: filmes marcados como "PRÉ VENDA | ESTREIA dd/mm".
// Fonte NACIONAL (não é específica do Plaza e não é do site da Cinemark). Só usa dados estruturados (título, gêneros,
// duração, classificação, data, link): a sinopse exibida pela fonte é ignorada de propósito (anti-spoiler).
import { htmlToLines, stripMarks, pad } from '../util.js';
import { canonGenre, GENRES } from '../spoiler.js';

const GENRE_RE = new RegExp(`^((?:(?:${GENRES.map((g) => g.replace(/[()]/g, '')).join('|')})(?:,\\s*|\\s+|$))+)`, 'i');

export function parseIngressoPresales(html, { today = new Date() } = {}) {
  const lines = htmlToLines(html);
  const out = [], seen = new Set();
  let pending = null;
  for (let i = 0; i < lines.length; i++) {
    const mk = lines[i].match(/PR[ÉE] ?VENDA\s*\|\s*ESTREIA\s*(\d{2})\/(\d{2})/i);
    if (mk) { pending = { d: +mk[1], m: +mk[2] }; continue; }
    const a = lines[i].match(/\[\[A (https:\/\/www\.ingresso\.com\/filme\/([a-z0-9-]+))[^\]]*\]\]/i);
    if (!a || !pending) continue;
    let j = i; const chunk = [];
    while (j < lines.length && j < i + 14) { chunk.push(lines[j]); if (lines[j].includes('[[/A]]')) break; j++; }
    const slug = a[2]; if (seen.has(slug)) { i = j; continue; }
    const alt = chunk.map((l) => (l.match(/^\[\[IMG Imagem de capa do filme ([^|]+?)\s*\|/) || [])[1]).find(Boolean);
    const text = chunk.filter((l) => !l.startsWith('[[IMG')).map(stripMarks).join(' ');
    const dm = text.match(/(\d+)h\s?(\d{2})/); const cm = text.match(/Cinema\s*•\s*(\d{1,2}|\?|L|Livre)\s*•/i);
    const gm = (text.split(/\d+h\s?\d{2}\s*•\s*/)[1] || '').trim().match(GENRE_RE);
    let year = today.getFullYear(); const rel = new Date(year, pending.m - 1, pending.d);
    if (rel < new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30)) year += 1;
    if (alt || dm) {
      seen.add(slug);
      out.push({ slug, title: alt || slug.replace(/-/g, ' '), url: a[1], releaseDate: `${year}-${pad(pending.m)}-${pad(pending.d)}`,
        duration: dm ? +dm[1] * 60 + +dm[2] : null, classification: cm && /^\d+$/.test(cm[1]) && [10, 12, 14, 16, 18].includes(+cm[1]) ? +cm[1] : (cm && /^(L|Livre)$/i.test(cm[1]) ? 0 : null),
        genres: gm ? gm[1].split(/,\s*/).map(canonGenre).filter(Boolean) : [] });
      pending = null;
    }
    i = j;
  }
  return out;
}
