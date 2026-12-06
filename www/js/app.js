// Interface do CineGuide. Todo dado de filme exibido vem de objetos "seguros" (ver spoiler.js); textos de análise são templates fechados.
import { esc } from './util.js';
import { CINEMA, APP_VERSION } from './config.js';
import { ls, idbGet, idbSet } from './store.js';
import { loadCatalog } from './data.js';
import { filmsFor, filmById, sessionsOf, upcomingDates, categorize, isPast, isStaleData } from './catalog.js';
import { visibleQuestions, buildProfile, answerLabel, SPECIAL, QUESTIONS } from './questionnaire.js';
import { rankFilms, pickMain, scoreFilm, publicScoreText, confidence, WEIGHT_LABELS } from './recommend.js';
import { describeStyle } from './traits.js';
import { tmdbEnrich, mergeTmdb, youtubeSearchUrl } from './tmdb.js';
import { toSafeFilm } from './spoiler.js';

const $v = document.getElementById('view'), $top = document.getElementById('top'), $tabs = document.getElementById('tabs');
const S = { cat: null, load: { busy: true, error: null, source: null, checkedAt: null, offline: false }, mode: 'all', date: null, saved: ls.get('profile'), quiz: null, last: null, resDate: null, enrich: {} };
const LANG = { dublado: 'Dublado', legendado: 'Legendado', original: 'Original', nacional: 'Nacional' };
const fmtDay = (iso) => new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)).replace(/\./g, '');
const fmtStamp = (iso) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace(/\./g, '');
const safeUrl = (u) => (/^https:\/\//.test(u || '') ? esc(u) : '#');
const clsText = (c) => (c == null ? null : c === 0 ? 'Livre' : `${c} anos`);
const clsBadge = (c) => (c == null ? '' : `<span class="cls c${c}">${clsText(c)}</span>`);
const durText = (m) => (m ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : null);
const ICONS = {
  cartaz: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M8 5l-2 4M14 5l-2 4M20 5l-2 4"/></svg>',
  voce: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>',
  breve: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v4l3 2"/></svg>',
  perfil: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>',
};
const poster = (f, cls = '') => (f.posterUrl ? `<img class="poster ${cls}" loading="lazy" alt="Pôster de ${esc(f.title)}" src="${safeUrl(f.posterUrl)}" data-title="${esc(f.title.charAt(0))}">` : `<div class="poster ${cls}" aria-hidden="true">${esc(f.title.charAt(0))}</div>`);
document.addEventListener('error', (e) => { const t = e.target; if (t.tagName === 'IMG' && t.classList.contains('poster')) { const d = document.createElement('div'); d.className = t.className; d.setAttribute('aria-hidden', 'true'); d.textContent = t.dataset.title || ''; t.replaceWith(d); } }, true);

function stubs(sessions, now = new Date()) {
  const g = new Map();
  for (const s of sessions) { const k = LANG[s.language] || 'Sessão'; if (!g.has(k)) g.set(k, []); g.get(k).push(s); }
  return [...g].map(([k, list]) => `<div class="sess-group"><b>${k}</b><div class="stubs">${list.map((s) =>
    `<a class="stub ${isPast(s, now) ? 'past' : ''}" href="${safeUrl(s.buyUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Comprar ingresso, sessão das ${s.time}">${s.time}${s.format ? `<span class="fmt">${esc(s.format)}</span>` : ''}${s.room ? `<span class="fmt">sala ${esc(s.room)}</span>` : ''}</a>`).join('')}</div></div>`).join('');
}
function filmCard({ film: f, sessions }) {
  const ps = publicScoreText(f);
  return `<article class="film">${poster(f)}<div><h3><a href="#/filme/${esc(f.id)}">${esc(f.title)}</a></h3>
  <div class="meta">${clsBadge(f.classification)}<span>${esc(f.genres.join(', ') || 'Gêneros não informados')}</span>${f.duration ? `<span>${durText(f.duration)}</span>` : ''}</div>
  ${ps ? `<div class="score">Público: <b>${esc(ps)}</b></div>` : ''}${stubs(sessions)}</div></article>`;
}

/* ---------- visões ---------- */
function stateEmpty() {
  if (S.load.busy) return '<div class="sk"></div><div class="sk"></div><div class="sk"></div>';
  return `<div class="banner red"><b>${S.load.offline ? 'Sem conexão e sem programação salva.' : 'Não foi possível carregar a programação.'}</b><br>${esc(S.load.error || '')}</div>
  <div class="empty">Os dados do Plaza são coletados e publicados automaticamente pelo GitHub Actions. No primeiro uso, rode o workflow “Publicar PWA” (veja o README) ou conecte-se à internet e tente de novo.</div>
  <div class="row"><button class="btn" data-act="refresh">Tentar novamente</button></div>`;
}
function viewCartaz() {
  if (!S.cat) return `<h1>Em cartaz</h1><p class="lead">${esc(CINEMA.name)}</p>${stateEmpty()}`;
  const dates = upcomingDates(S.cat);
  if (S.mode === 'date' && (!S.date || !dates.includes(S.date))) S.date = dates[0] || null;
  const list = S.mode === 'date' ? (S.date ? filmsFor(S.cat, { date: S.date }) : []) : filmsFor(S.cat);
  return `<h1>Em cartaz</h1><p class="lead">${esc(CINEMA.name)}</p>
  <div class="seg" role="group" aria-label="Modo de consulta"><button data-act="mode" data-v="all" aria-pressed="${S.mode === 'all'}">Todos em cartaz</button><button data-act="mode" data-v="date" aria-pressed="${S.mode === 'date'}">Escolher data</button></div>
  ${S.mode === 'date' ? `<div class="dates" role="group" aria-label="Datas com sessões">${dates.map((d) => `<button class="chip" data-act="date" data-v="${d}" aria-pressed="${S.date === d}">${esc(fmtDay(d))}</button>`).join('')}</div>
    ${dates.length <= 1 ? '<p class="note">A fonte só informou sessões confirmadas para esta data até agora. Novas datas aparecem conforme o cinema as publica.</p>' : ''}` : '<p class="note">Mostrando as próximas sessões confirmadas de cada filme.</p>'}
  ${list.length ? list.map(filmCard).join('') : `<div class="empty">Nenhum filme com sessão confirmada ${S.mode === 'date' ? 'nesta data' : 'no momento'}.</div>`}`;
}
function viewForYou() {
  if (!S.last && S.saved) S.last = { profile: buildProfile(S.saved.answers), mode: 'saved' };
  if (!S.last) return `<h1>Para você</h1><p class="lead">Responda algumas perguntas rápidas e eu indico, entre os filmes em cartaz, os que mais combinam com o seu gosto. Sem spoilers.</p>
    <div class="row"><a class="btn red" href="#/quiz/saved">Montar e salvar meu perfil</a><a class="btn ghost" href="#/quiz/oneoff">Consulta rápida, sem salvar</a></div>`;
  if (!S.cat) return `<h1>Para você</h1>${stateEmpty()}`;
  const { profile, mode } = S.last, dates = upcomingDates(S.cat);
  const items = filmsFor(S.cat, { date: S.resDate }), films = items.map((x) => x.film);
  const sess = new Map(items.map((x) => [x.film.id, x.sessions]));
  const ranked = rankFilms(films, profile), main = pickMain(ranked), rest = ranked.filter((r) => r !== main);
  const conf = confidence(profile);
  let mainHtml = '';
  if (main) {
    const f = main.film, r = main.result, ps = publicScoreText(f);
    mainHtml = `<section class="ticket" aria-label="Recomendação principal"><div class="tag">Recomendação principal</div>
    <div class="top2">${poster(f)}<div><h2>${esc(f.title)}</h2><div class="big">≈ ${r.estimate}% <span class="score">de compatibilidade</span></div><div class="score">${esc(r.band)} · estimativa</div>${ps ? `<div class="score">Público: <b>${esc(ps)}</b> (não entra no cálculo)</div>` : ''}</div></div>
    <div class="perf"></div><b>Por que combina</b><ul class="why">${r.pros.map((p) => `<li>${esc(p)}</li>`).join('') || '<li>Compatível com as preferências informadas.</li>'}</ul>
    <b>Pontos de atenção</b><ul class="why cons">${r.cons.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    ${stubs(sess.get(f.id) || [])}
    <details><summary>Como calculamos</summary><p>Média ponderada só dos critérios que você respondeu. Confiança do perfil: <b>${conf}</b>.</p><table class="parts">${r.parts.map((p) => `<tr><td>${esc(WEIGHT_LABELS[p.key])} (peso ${p.weight})</td><td>encaixe ${Math.round(p.fit * 100)}%</td></tr>`).join('')}</table>${r.capped ? '<p>O teto da pontuação foi reduzido por gênero evitado ou classificação acima do seu limite.</p>' : ''}</details>
    <div class="row"><a class="btn" href="#/filme/${esc(f.id)}">Ver ficha completa</a></div></section>`;
  } else if (ranked.length) mainHtml = `<div class="banner"><b>Nenhum filme em cartaz combina de verdade com o seu perfil agora.</b><br>Prefiro não indicar “o menos pior”. A lista abaixo mostra a compatibilidade de cada um mesmo assim.</div>`;
  const rows = rest.map((r, i) => `<a class="rank ${(r.result.score ?? 0) < 50 ? 'low' : ''}" href="#/filme/${esc(r.film.id)}"><span class="n">${i + (main ? 2 : 1)}</span><div><b>${esc(r.film.title)}</b><div class="sub">${esc(r.result.band)}${publicScoreText(r.film) ? ` · Público: ${esc(publicScoreText(r.film))}` : ''}</div></div><div class="est">${r.result.estimate == null ? '—' : `≈ ${r.result.estimate}%`}<small>compat.</small></div></a>`).join('');
  return `<h1>Para você</h1><p class="lead">${mode === 'oneoff' ? 'Consulta independente: seu perfil salvo não foi alterado.' : 'Usando o seu perfil salvo.'}</p>
  <div class="dates" role="group" aria-label="Quando você vai ao cinema"><button class="chip" data-act="resdate" data-v="" aria-pressed="${!S.resDate}">Qualquer dia</button>${dates.map((d) => `<button class="chip" data-act="resdate" data-v="${d}" aria-pressed="${S.resDate === d}">${esc(fmtDay(d))}</button>`).join('')}</div>
  ${conf === 'baixa' ? '<p class="note">Perfil com poucas respostas: a confiança é baixa. Responder mais perguntas melhora a indicação.</p>' : ''}
  ${ranked.length ? mainHtml + (rows ? `<h2>${main ? 'Outras opções' : 'Ranking'}</h2>${rows}` : '') : '<div class="empty">Sem filmes com sessões para este recorte.</div>'}
  <div class="row"><a class="btn ghost" href="#/quiz/${mode}">Refazer perguntas</a><a class="btn ghost" href="#/quiz/oneoff">Consulta independente</a></div>`;
}
function viewQuiz() {
  const Q = S.quiz; if (!Q) { location.hash = '#/voce'; return ''; }
  const qs = visibleQuestions(Q.answers), q = qs[Q.i]; if (!q) return '';
  const cur = Q.answers[q.id];
  const sel = (v) => (q.kind === 'multi' ? Array.isArray(Q.multi) && Q.multi.includes(v) : cur === v);
  return `<button class="back" data-act="qback">← Voltar</button><div class="progress" role="progressbar" aria-valuenow="${Q.i + 1}" aria-valuemax="${qs.length}"><i style="width:${Math.round(((Q.i + 1) / (qs.length + 1)) * 100)}%"></i></div>
  <section class="q"><h2>${esc(q.text)}</h2>${q.hint ? `<p class="lead">${esc(q.hint)}</p>` : ''}
  ${q.kind === 'multi' ? `<div class="chips">${q.options.map((o) => `<button class="chip" data-act="toggle" data-v="${esc(o.v)}" aria-pressed="${sel(o.v)}">${esc(o.t)}</button>`).join('')}</div><button class="btn block" data-act="nextmulti">Continuar</button>`
    : `<div class="opts">${q.options.map((o) => `<button class="opt" data-act="pick" data-v="${esc(o.v)}" aria-pressed="${sel(o.v)}">${esc(o.t)}</button>`).join('')}</div>`}
  <div class="special">${SPECIAL.map((s) => `<button data-act="special" data-v="${s.v}">${s.t}</button>`).join('')}</div></section>`;
}
function viewFilm(id) {
  const base = S.cat && filmById(S.cat, id); if (!S.cat) return `<button class="back" data-act="back">← Voltar</button>${stateEmpty()}`;
  if (!base) return '<button class="back" data-act="back">← Voltar</button><div class="empty">Filme não encontrado na programação atual.</div>';
  const f = S.enrich[id] || base; ensureEnriched(base);
  const prof = S.last?.profile || (S.saved && buildProfile(S.saved.answers)); const r = prof && prof.informative ? scoreFilm(f, prof) : null;
  const style = describeStyle(f), t = new Date();
  const byDate = new Map(); for (const s of sessionsOf(S.cat, id)) { if (!byDate.has(s.date)) byDate.set(s.date, []); byDate.get(s.date).push(s); }
  const kv = [['Direção', f.directors.join(', ')], ['Elenco', f.cast.join(', ')], ['Países', f.countries.join(', ')], ['Título original', f.originalTitle]].filter(([, v]) => v);
  return `<button class="back" data-act="back">← Voltar</button><div class="hero">${poster(f)}<div><h1>${esc(f.title)}</h1><div class="meta">${clsBadge(f.classification)}<span>${esc(f.genres.join(', '))}</span>${f.duration ? `<span>${durText(f.duration)}</span>` : ''}${f.releaseDate ? `<span>${f.releaseDate.slice(0, 4)}</span>` : ''}</div>
    ${f.scores.map((s) => `<div class="score">Avaliação de ${esc(s.kind)}: <b>${s.value.toFixed(1).replace('.', ',')}/${s.scale}</b> · ${esc(s.source)}</div>`).join('') || '<div class="score">Sem avaliação pública disponível.</div>'}
    <div class="row"><a class="btn ghost" href="${safeUrl(f.trailerUrl) !== '#' ? safeUrl(f.trailerUrl) : esc(youtubeSearchUrl(f))}" target="_blank" rel="noopener noreferrer">${f.trailerUrl ? 'Assistir ao trailer' : 'Buscar trailer no YouTube'}</a></div></div></div>
  ${f.premise ? `<div class="sec"><h2>Premissa</h2><p>${esc(f.premise)}</p></div>` : ''}
  ${style ? `<div class="sec"><h2>Estilo do filme</h2><p>${esc(style.text)}</p><p class="note">Estimativa a partir dos gêneros e da classificação indicativa, não do roteiro. Evitamos descrever enredo de propósito: nada de spoilers.</p></div>` : ''}
  ${r && r.score != null ? `<div class="sec"><h2>Para você: ≈ ${r.estimate}%</h2><p class="note">${esc(r.band)} (estimativa de compatibilidade pessoal, separada da avaliação pública).</p><ul class="why">${r.pros.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><ul class="why cons">${r.cons.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
  ${kv.length ? `<div class="sec"><h2>Equipe e elenco</h2><dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>` : ''}
  <div class="sec"><h2>Sessões no Plaza</h2>${[...byDate].map(([d, ss]) => `<p class="note"><b>${esc(fmtDay(d))}</b></p>${stubs(ss, t)}`).join('') || '<div class="empty">Sem sessões confirmadas.</div>'}<p class="note">A compra é feita no site do parceiro; o CineGuide não processa pagamentos.</p></div>`;
}
function viewSoon() {
  if (!S.cat) return `<h1>Em breve</h1>${stateEmpty()}`;
  const k = categorize(S.cat), rel = (d) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`)).replace(/\./g, '');
  const row = (x, extra) => `<a class="soon" href="#/filme/${esc(x.film.id)}" style="text-decoration:none;color:inherit"><b>${esc(x.film.title)}</b><span>${extra}</span><small>${esc(x.film.genres.join(', '))}</small></a>`;
  return `<h1>Em breve</h1><p class="lead">Três grupos, sem mistura: o que tem sessão no Plaza e o que é só anúncio nacional.</p>
  <div class="sec"><h2>1 · Em cartaz no Plaza</h2><p class="note">Sessões confirmadas no cinema.</p>${k.onNow.map((x) => row(x, `${esc(fmtDay(x.sessions[0].date))} ${x.sessions[0].time}`)).join('') || '<div class="empty">Nada em cartaz nos dados atuais.</div>'}</div>
  <div class="sec"><h2>2 · Pré-venda no Plaza</h2><p class="note">Filmes ainda não lançados que já têm sessão confirmada nesta unidade.</p>${k.plazaPresale.map((x) => row(x, `estreia ${rel(x.film.releaseDate)}`)).join('') || '<div class="empty">Nenhum filme com sessão confirmada no Plaza antes da estreia nos dados atuais.</div>'}</div>
  <div class="sec"><h2>3 · Pré-venda nacional</h2><div class="banner red"><b>Sem confirmação de sessão no Plaza.</b> São estreias anunciadas no país (fonte: Ingresso.com). Só aparecem aqui filmes que não constam na programação do Plaza.</div>
  ${k.national.map((p) => `<a class="soon" href="${safeUrl(p.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;color:inherit"><b>${esc(p.title)}</b><span>estreia ${rel(p.releaseDate)}</span><small>${esc([p.genres.join(', '), durText(p.duration), clsText(p.classification)].filter(Boolean).join(' · '))}</small></a>`).join('') || '<div class="empty">Nenhuma pré-venda nacional reconhecida nos dados atuais.</div>'}</div>`;
}
function viewProfile() {
  const a = S.saved?.answers, key = ls.get('tmdbKey', '');
  const warns = S.cat?.diagnostics?.warnings || [];
  return `<h1>Perfil</h1>
  <div class="sec"><h2>Preferências salvas</h2>${a ? `<dl class="kv">${QUESTIONS.filter((q) => a[q.id] !== undefined).map((q) => `<dt>${esc(q.text.replace(/\?$/, ''))}</dt><dd>${esc(answerLabel(q, a[q.id]))}</dd>`).join('')}</dl><p class="note">Salvo neste aparelho em ${esc(fmtStamp(S.saved.updatedAt))}. Não há conta nem sincronização.</p>
    <div class="row"><a class="btn" href="#/quiz/saved">Editar respostas</a><button class="btn ghost" data-act="clearprofile">Apagar perfil</button></div>` : `<div class="empty">Você ainda não tem um perfil salvo.</div><div class="row"><a class="btn red" href="#/quiz/saved">Montar meu perfil</a></div>`}
  <div class="row"><a class="btn ghost" href="#/quiz/oneoff">Consulta independente (não altera o perfil)</a></div></div>
  <div class="sec"><h2>Dados da programação</h2><p class="note">${S.cat ? `Gerados em ${esc(fmtStamp(S.cat.generatedAt))}; última verificação ${S.load.checkedAt ? esc(fmtStamp(S.load.checkedAt)) : '—'}.${isStaleData(S.cat) ? ' <b>Podem estar desatualizados.</b>' : ''}` : 'Nenhum dado carregado.'}</p>
  <div class="row"><button class="btn ghost" data-act="refresh">Atualizar agora</button></div>
  ${warns.length ? `<details><summary>Avisos da última coleta (${warns.length})</summary><ul>${warns.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}</div>
  <div class="sec"><h2>Chave do TMDB (opcional)</h2><p class="note">Com a sua chave gratuita do TMDB o app busca pôster, duração, elenco e trailer no seu aparelho. A chave fica só aqui. Não aparece no código nem é enviada a ninguém além do TMDB.</p>
  <input class="field" id="tmdbKey" type="password" autocomplete="off" placeholder="Cole sua chave (v3) ou token (v4)" value="${esc(key)}"><div class="row"><button class="btn ghost" data-act="savekey">Salvar chave</button></div></div>
  <div class="sec"><h2>Sobre</h2><p class="note">CineGuide ${APP_VERSION} · uso pessoal. Compatibilidade pessoal é uma estimativa por gênero, ritmo, atmosfera e preferências informadas; é diferente da avaliação pública. Nenhum texto do app revela enredo. Fontes: AdoroCinema (programação), Ingresso.com (pré-vendas), TMDB (opcional).</p><p class="note">This product uses the TMDB API but is not endorsed or certified by TMDB.</p></div>`;
}

/* ---------- estrutura ---------- */
function statusText() {
  const L = S.load; if (L.busy) return ['Atualizando…', false];
  if (!S.cat) return [L.offline ? 'Sem conexão' : 'Sem dados', true];
  const stale = isStaleData(S.cat); const parts = [`Programação de ${fmtStamp(S.cat.generatedAt)}`];
  if (L.offline) parts.push('offline'); else if (L.error) parts.push('falha ao atualizar');
  if (stale) parts.push('pode estar desatualizada');
  return [parts.join(' · '), stale || !!L.error];
}
function renderChrome(route) {
  const [txt, warn] = statusText();
  $top.innerHTML = `<div class="brand">CineGuide<small>${esc(CINEMA.name)}</small></div><div class="status ${warn ? 'warn' : ''}" role="status">${esc(txt)}</div><button class="icon-btn ${S.load.busy ? 'spin' : ''}" data-act="refresh" aria-label="Atualizar programação">${ICONS.refresh}</button>`;
  const tabs = [['cartaz', 'Cartaz', '#/cartaz'], ['voce', 'Para você', '#/voce'], ['breve', 'Em breve', '#/breve'], ['perfil', 'Perfil', '#/perfil']];
  const active = { filme: 'cartaz', quiz: 'voce' }[route] || route;
  $tabs.innerHTML = tabs.map(([k, l, h]) => `<a href="${h}" ${active === k ? 'aria-current="page"' : ''}>${ICONS[k]}<span>${l}</span></a>`).join('');
}
let lastRoute = null;
function render() {
  const [, route = 'cartaz', arg] = (location.hash || '#/cartaz').split('/');
  const views = { cartaz: viewCartaz, voce: viewForYou, breve: viewSoon, perfil: viewProfile, quiz: viewQuiz, filme: () => viewFilm(decodeURIComponent(arg || '')) };
  const key = `${route}/${arg || ''}`;
  $v.innerHTML = (views[route] || viewCartaz)();
  renderChrome(views[route] ? route : 'cartaz');
  if (key !== lastRoute) { window.scrollTo(0, 0); lastRoute = key; }
}
async function ensureEnriched(f) {
  const key = ls.get('tmdbKey', ''); if (!key || S.enrich[f.id] || S.enrich['_p' + f.id]) return;
  S.enrich['_p' + f.id] = true;
  try {
    const hit = await idbGet(`tmdb:${f.id}`); let t = hit && Date.now() - hit.at < 30 * 864e5 ? hit.data : undefined;
    if (t === undefined) { t = await tmdbEnrich(f, key); await idbSet(`tmdb:${f.id}`, { at: Date.now(), data: t }); }
    if (t) { S.enrich[f.id] = toSafeFilm(mergeTmdb(f, t)); render(); }
  } catch { /* enriquecimento é opcional: falhas não afetam o app */ }
}
async function refresh(force) {
  if (S.load.busy && S.cat !== null) return;
  S.load = { ...S.load, busy: true }; render();
  const r = await loadCatalog({ force });
  S.cat = r.catalog; S.load = { busy: false, error: r.error || null, source: r.source, checkedAt: r.checkedAt, offline: !!r.offline }; render();
}

/* ---------- eventos ---------- */
function startQuiz(mode) {
  const answers = mode === 'saved' && S.saved ? { ...S.saved.answers } : {};
  S.quiz = { mode, answers, i: 0, multi: null }; loadMulti();
}
function loadMulti() { const q = visibleQuestions(S.quiz.answers)[S.quiz.i]; S.quiz.multi = q && q.kind === 'multi' && Array.isArray(S.quiz.answers[q.id]) ? S.quiz.answers[q.id].filter((v) => !SPECIAL.some((s) => s.v === v)) : []; }
function answer(v) {
  const Q = S.quiz, q = visibleQuestions(Q.answers)[Q.i]; Q.answers[q.id] = v; Q.i++;
  if (Q.i >= visibleQuestions(Q.answers).length) return finishQuiz();
  loadMulti(); render();
}
function finishQuiz() {
  const Q = S.quiz, ids = new Set(visibleQuestions(Q.answers).map((q) => q.id));
  const answers = Object.fromEntries(Object.entries(Q.answers).filter(([k]) => ids.has(k)));
  if (Q.mode === 'saved') { S.saved = { answers, updatedAt: new Date().toISOString() }; ls.set('profile', S.saved); }
  S.last = { profile: buildProfile(answers), mode: Q.mode }; S.quiz = null; S.resDate = null; location.hash = '#/voce'; render();
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return; const v = el.dataset.v;
  switch (el.dataset.act) {
    case 'refresh': refresh(true); break;
    case 'mode': S.mode = v; render(); break;
    case 'date': S.date = v; render(); break;
    case 'resdate': S.resDate = v || null; render(); break;
    case 'back': history.length > 1 ? history.back() : (location.hash = '#/cartaz'); break;
    case 'toggle': { const m = S.quiz.multi; const i = m.indexOf(v); i >= 0 ? m.splice(i, 1) : m.push(v); render(); break; }
    case 'nextmulti': answer([...S.quiz.multi]); break;
    case 'pick': case 'special': answer(el.dataset.act === 'special' && visibleQuestions(S.quiz.answers)[S.quiz.i].kind === 'multi' ? [v] : v); break;
    case 'qback': if (S.quiz.i === 0) { S.quiz = null; location.hash = '#/voce'; render(); } else { S.quiz.i--; loadMulti(); render(); } break;
    case 'clearprofile': if (confirm('Apagar o perfil salvo neste aparelho?')) { ls.del('profile'); S.saved = null; S.last = S.last?.mode === 'saved' ? null : S.last; render(); } break;
    case 'savekey': { const val = document.getElementById('tmdbKey').value.trim(); val ? ls.set('tmdbKey', val) : ls.del('tmdbKey'); S.enrich = {}; render(); break; }
    default: break;
  }
});
window.addEventListener('hashchange', () => {
  const m = location.hash.match(/^#\/quiz\/(saved|oneoff)$/); if (m && (!S.quiz || S.quiz.mode !== m[1] || S.quiz.i === undefined)) startQuiz(m[1]);
  render();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(false); });
window.addEventListener('online', () => refresh(false));
{ const m = location.hash.match(/^#\/quiz\/(saved|oneoff)$/); if (m) startQuiz(m[1]); }
if ('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register('sw.js').catch(() => {});
render(); refresh(false);
