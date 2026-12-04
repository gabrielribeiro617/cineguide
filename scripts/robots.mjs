// Verificação simples e respeitosa de robots.txt (grupo "User-agent: *" e do nosso próprio agente "CineGuide").
export function parseRobots(text) {
  const groups = []; let cur = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); }
    else if ((k === 'allow' || k === 'disallow') && cur) cur.rules.push({ allow: k === 'allow', path: v });
  }
  return groups;
}
export function robotsAllows(text, path, agent = 'cineguide') {
  const groups = parseRobots(text);
  const mine = groups.filter((g) => g.agents.some((a) => agent.includes(a) && a !== '*'));
  const use = mine.length ? mine : groups.filter((g) => g.agents.includes('*'));
  let best = null;
  for (const g of use) for (const r of g.rules) {
    if (!r.path) continue;                                           // "Disallow:" vazio = tudo permitido
    const re = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return best ? best.allow : true;
}
export async function robotsOk(url, fetchImpl = fetch, ua = 'CineGuide/1.0') {
  const u = new URL(url);
  try {
    const r = await fetchImpl(`${u.origin}/robots.txt`, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(15000) });
    if (r.status >= 500) return { ok: false, why: `robots.txt indisponível (HTTP ${r.status})` };
    if (!r.ok) return { ok: true, why: `sem robots.txt (HTTP ${r.status})` };
    const ok = robotsAllows(await r.text(), u.pathname + u.search);
    return { ok, why: ok ? 'permitido pelo robots.txt' : 'bloqueado pelo robots.txt' };
  } catch (e) { return { ok: true, why: `robots.txt não lido (${e.message})` }; }
}
