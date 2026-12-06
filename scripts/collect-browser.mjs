// Coleta do Ingresso.com com navegador (Playwright): abre a página como um visitante, lê o texto visível, clica nas datas da faixa
// (as próximas N) e lê os cartões de pré-venda da página inicial. Respeita robots.txt; não usa endpoints internos.
import { moviesFromHtml, parseIngressoCinema } from '../www/js/sources/ingresso-cinema.js';
import { parseProgramText, datesFromText, parsePresaleCards, slugOf } from '../www/js/sources/ingresso-text.js';
import { norm, todayISO } from '../www/js/util.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function settle(page) { await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(1500); }

export async function collectIngressoBrowser({ cinemaUrl, homeUrl, horizon = 7, now = new Date(), delayMs = 1500, ua, warn = () => {}, allowed = async () => true }) {
  if (!(await allowed(cinemaUrl))) throw new Error('robots.txt não permite acessar a página do cinema');
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ userAgent: ua, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    const page = await ctx.newPage();
    await page.goto(cinemaUrl, { waitUntil: 'domcontentloaded', timeout: 30000 }); await settle(page);
    const html0 = await page.content(); const text0 = await page.evaluate(() => document.body.innerText);
    const keys = new Map(); for (const m of html0.matchAll(/\/filme\/([a-z0-9-]+)(?=[/?#"'])/g)) keys.set(norm(m[1].replace(/-/g, ' ')), m[1]);
    const metas = moviesFromHtml(html0);
    let dates = datesFromText(text0, now); if (!dates.length) { warn('faixa de datas não reconhecida: só o dia atual'); dates = [{ token: null, iso: todayISO(now) }]; }
    const films = new Map(), sessions = new Map(); let prevSig = null;
    for (let i = 0; i < Math.min(horizon, dates.length); i++) {
      const d = dates[i]; let text = text0, list;
      if (i > 0) {
        await sleep(delayMs);
        try {
          // elemento da faixa cujo texto é exatamente "QUA 09/12" (ou só "09/12"); espera a lista mudar (até ~5 tentativas)
          await page.getByText(new RegExp(`^\\s*(?:HOJE|DOM|SEG|TER|QUA|QUI|SEX|S[ÁA]B)?\\s*${d.token.replace('/', '\\/')}\\s*$`, 'i')).first().click({ timeout: 8000 });
        } catch (e) { warn(`data ${d.token}: não consegui abrir (${e.message.split('\n')[0]})`); break; }
        for (let k = 0; k < 5; k++) {
          await settle(page); text = await page.evaluate(() => document.body.innerText); list = parseProgramText(text, d.iso);
          if (JSON.stringify(list.map((f) => [f.title, f.sessions.map((s) => s.time)])) !== prevSig) break;
        }
      }
      list = parseProgramText(text, d.iso);
      if (i === 0 && !list.length) {                                            // reserva: ScreeningEvent do JSON-LD
        const ld = parseIngressoCinema(html0, { cinemaUrl }); for (const f of ld.films) films.set(f.id, f); for (const s of ld.sessions) sessions.set([s.filmId, s.date, s.time, s.language, s.format].join('|'), s);
        warn('texto visível sem sessões reconhecidas; usando JSON-LD (parcial)');
      }
      const sig = JSON.stringify(list.map((f) => [f.title, f.sessions.map((s) => s.time)]));
      if (i > 0 && sig === prevSig) { warn(`data ${d.token}: a lista não mudou após o clique; parei aqui para não rotular sessões com a data errada`); break; }
      prevSig = sig;
      for (const f of list) {
        const key = keys.get(norm(f.title)) || slugOf(f.title), meta = metas.get(norm(f.title)) || {};
        if (!films.has(key)) films.set(key, { id: key, title: f.title, sourceUrl: `https://www.ingresso.com/filme/${key}`, posterUrl: meta.posterUrl || null, genres: meta.genres || [], countries: meta.countries || [],
          directors: meta.directors || [], cast: meta.cast || [], scores: [], synopsis: meta.synopsis || null, originalTitle: meta.originalTitle, releaseDate: meta.releaseDate, classification: f.classification, duration: f.duration });
        for (const s of f.sessions) sessions.set([key, s.date, s.time, s.language, s.format].join('|'), { filmId: key, ...s, room: null, buyUrl: `https://www.ingresso.com/filme/${key}?city=niteroi` });
      }
    }
    const semMeta = [...films.values()].filter((f) => !f.genres.length).length; if (semMeta) warn(`${semMeta} filme(s) sem metadados estruturados (Movie) na página`);
    const parsed = { films: [...films.values()], sessions: [...sessions.values()], dates: [...new Set([...sessions.values()].map((s) => s.date))].sort() };

    let presales = [];
    if (homeUrl && (await allowed(homeUrl))) {
      try {
        await sleep(delayMs); await page.goto(homeUrl, { waitUntil: 'domcontentloaded', timeout: 30000 }); await settle(page);
        const cards = await page.evaluate(() => [...document.querySelectorAll('a[href*="/filme/"]')].map((a) => {
          let el = a, ctx = '';
          for (let i = 0; i < 6 && el.parentElement; i++) {
            el = el.parentElement; const t = el.innerText || '';
            if (/PR[ÉE]\s*VENDA/i.test(t)) { const links = new Set([...el.querySelectorAll('a[href*="/filme/"]')].map((x) => (x.getAttribute('href') || '').split('?')[0])); if (links.size === 1) ctx = t; break; }
          }
          return { href: a.getAttribute('href') || '', alt: a.querySelector('img')?.alt || '', text: a.innerText || '', ctx };
        }));
        presales = parsePresaleCards(cards, { today: now });
      } catch (e) { warn(`pré-vendas (navegador): ${e.message.split('\n')[0]}`); }
    }
    return { parsed, presales };
  } finally { await browser.close(); }
}
