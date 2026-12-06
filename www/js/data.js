// Carregamento do catálogo: cache local (IndexedDB) -> snapshot publicado (mesma origem, sem CORS) -> consulta direta à fonte
// (útil no APK, onde o CapacitorHttp ignora CORS). Se tudo falhar, usa o último catálogo salvo e avisa que pode estar desatualizado.
import { SNAPSHOT_BASE_URL, CINEMA, INGRESSO_CINEMA_URL, INGRESSO_URL } from './config.js';
import { idbGet, idbSet } from './store.js';
import { collectIngresso } from './sources/ingresso-cinema.js';
import { parseIngressoPresales } from './sources/ingresso.js';
import { buildCatalog, needsRefresh } from './catalog.js';

const valid = (c) => c && c.schema === 1 && Array.isArray(c.films) && Array.isArray(c.sessions) && Array.isArray(c.datesAvailable);
async function fetchText(url, ms = 20000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { Accept: 'text/html' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text();
}
async function fromSnapshot() {
  // No APK a URL publicada vem primeiro; a cópia embutida no app é a reserva (primeira abertura sem internet).
  const urls = [...new Set([`${SNAPSHOT_BASE_URL}data/schedule.json`, 'data/schedule.json'])]; let last;
  for (const u of urls) {
    try {
      const r = await fetch(`${u}?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const c = await r.json(); if (!valid(c)) throw new Error('arquivo inválido'); return c;
    } catch (e) { last = e; }
  }
  throw last;
}
async function fromDirect() {
  const now = new Date(), warnings = ['Consulta direta: apenas as datas presentes na página do cinema estão disponíveis.'];
  const parsed = await collectIngresso((u) => fetchText(u), { cinemaUrl: INGRESSO_CINEMA_URL, delayMs: 400, warn: (w) => warnings.push(w) });
  if (!parsed.films.length || !parsed.sessions.length) throw new Error('página sem sessões reconhecidas');
  let presales = []; try { presales = parseIngressoPresales(await fetchText(INGRESSO_URL), { today: now }); } catch { /* pré-venda é opcional */ }
  return buildCatalog([{ parsed }], { presales, now, cinema: { ...CINEMA, url: INGRESSO_CINEMA_URL }, diagnostics: { warnings, direct: true },
    sources: [{ name: 'Ingresso.com', url: INGRESSO_CINEMA_URL, use: 'programação, sessões, pré-vendas' }] });
}

export async function loadCatalog({ force = false } = {}) {
  const cached = await idbGet('catalog'); const meta = (await idbGet('catalogMeta')) || {}; const now = new Date();
  if (valid(cached) && !force && !needsRefresh(meta.checkedAt, now)) return { catalog: cached, source: 'cache', checkedAt: meta.checkedAt };
  const errors = []; let fresh = null, source = null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) errors.push('sem conexão com a internet');
  else {
    try { fresh = await fromSnapshot(); source = 'snapshot'; } catch (e) { errors.push(`dados publicados: ${e.message}`); }
    if (!fresh) try { fresh = await fromDirect(); source = 'direto'; } catch (e) { errors.push(`fonte direta: ${e.message}`); }
  }
  if (fresh) {
    if (valid(cached) && cached.generatedAt > fresh.generatedAt) fresh = cached;     // nunca troca por dados mais antigos
    await idbSet('catalog', fresh); await idbSet('catalogMeta', { checkedAt: now.toISOString() });
    return { catalog: fresh, source, checkedAt: now.toISOString() };
  }
  return { catalog: valid(cached) ? cached : null, source: 'cache', checkedAt: meta.checkedAt || null, error: errors.join(' · '), offline: typeof navigator !== 'undefined' && navigator.onLine === false };
}
