// Utilitários puros (rodam no navegador e no Node).
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
export const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = (now = new Date()) => isoDate(now);
export const MONTHS = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
export const monthIndex = (name) => MONTHS.indexOf(String(name).toLowerCase());
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function decodeEntities(s) {
  return String(s).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
}
// HTML -> linhas de texto, preservando links e imagens como marcadores [[A href]]..[[/A]] e [[IMG alt|src]].
export function htmlToLines(html) {
  const h = String(html)
    .replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|head|svg)[\s\S]*?<\/\1>/gi, '')
    .replace(/<img\b[^>]*>/gi, (tag) => {
      const alt = (tag.match(/\balt="([^"]*)"/i) || [])[1] || '';
      const src = (tag.match(/\b(?:data-src|src)="([^"]*)"/i) || [])[1] || '';
      return `\n[[IMG ${alt}|${src}]]\n`;
    })
    .replace(/<a\b[^>]*?\bhref="([^"]*)"[^>]*>/gi, '[[A $1]]').replace(/<\/a>/gi, '[[/A]]\n')
    .replace(/<h2\b[^>]*>/gi, '\n## ').replace(/<\/h2>/gi, '\n')
    .replace(/<\/?(p|div|li|ul|ol|section|article|h[1-6]|br|tr|td|span|time|strong|em|button|figure|figcaption|header|footer|main|nav|label)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeEntities(h).split('\n').map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean);
}
export const stripMarks = (l) => l.replace(/\[\[A [^\]]*\]\]|\[\[\/A\]\]/g, '').trim();
export const firstHref = (l) => (l.match(/\[\[A ([^\]]*)\]\]/) || [])[1] || null;
