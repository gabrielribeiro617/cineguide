// Enriquecimento opcional via TMDB (pôster, duração, elenco, direção, trailer, nota). Requer chave do próprio usuário.
// Usa APENAS campos estruturados; a "overview" (sinopse) do TMDB nunca é lida. Atribuição obrigatória está no app.
import { norm } from './util.js';
const IMG = 'https://image.tmdb.org/t/p/w500';
const BASE = 'https://api.themoviedb.org/3';

export async function tmdbEnrich(film, key, fetchImpl = fetch) {
  if (!key) return null;
  const bearer = key.length > 60;
  const call = async (path, params = {}) => {
    const u = new URL(BASE + path); Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    if (!bearer) u.searchParams.set('api_key', key);
    const r = await fetchImpl(u.toString(), bearer ? { headers: { Authorization: `Bearer ${key}` } } : undefined);
    if (!r.ok) throw new Error(`TMDB HTTP ${r.status}`);
    return r.json();
  };
  const year = Number((film.releaseDate || '').slice(0, 4)) || null;
  const names = [film.originalTitle, film.title].filter(Boolean);
  let hit = null;
  for (const q of names) {
    const res = await call('/search/movie', { query: q, language: 'pt-BR', include_adult: 'false' });
    hit = (res.results || []).find((r) => (!year || !r.release_date || Math.abs(Number(r.release_date.slice(0, 4)) - year) <= 1)
      && [r.title, r.original_title].some((t) => norm(t) === norm(q)));
    if (hit) break;
  }
  if (!hit) return null;                                    // sem correspondência segura => não mistura dados de outro filme
  const d = await call(`/movie/${hit.id}`, { language: 'pt-BR', append_to_response: 'credits,videos', include_video_language: 'pt,en,null' });
  const trailer = (d.videos?.results || []).filter((v) => v.site === 'YouTube' && v.type === 'Trailer').sort((a, b) => (b.official - a.official) || (a.iso_639_1 === 'pt' ? -1 : 1))[0];
  return {
    tmdbId: d.id, duration: d.runtime || null, posterUrl: d.poster_path ? IMG + d.poster_path : null,
    directors: (d.credits?.crew || []).filter((c) => c.job === 'Director').map((c) => c.name).slice(0, 3),
    cast: (d.credits?.cast || []).slice(0, 6).map((c) => c.name),
    trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
    score: d.vote_count >= 30 ? { value: Math.round(d.vote_average * 10) / 10, scale: 10, source: 'TMDB', kind: 'espectadores' } : null,
  };
}
export function mergeTmdb(film, t) {
  if (!t) return film;
  return {
    ...film, posterUrl: t.posterUrl || film.posterUrl, duration: film.duration ?? t.duration,
    directors: film.directors.length ? film.directors : t.directors, cast: film.cast.length ? film.cast : t.cast,
    trailerUrl: t.trailerUrl || film.trailerUrl, scores: t.score && !film.scores.some((s) => s.source === 'TMDB') ? [...film.scores, t.score] : film.scores,
  };
}
export const youtubeSearchUrl = (film) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${film.originalTitle || film.title} trailer oficial`)}`;
