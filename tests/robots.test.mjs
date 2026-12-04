import test from 'node:test'; import assert from 'node:assert/strict';
import { robotsAllows, robotsOk } from '../scripts/robots.mjs';
const R = 'User-agent: *\nDisallow: /busca\nDisallow: /programacao/privado/\nAllow: /programacao/privado/ok\n\nUser-agent: BadBot\nDisallow: /\n';
test('robots.txt: respeita Disallow/Allow pelo caminho mais específico e o grupo *', () => {
  assert.equal(robotsAllows(R, '/programacao/cinema-F0183/'), true);
  assert.equal(robotsAllows(R, '/busca?q=x'), false);
  assert.equal(robotsAllows(R, '/programacao/privado/x'), false);
  assert.equal(robotsAllows(R, '/programacao/privado/ok'), true);
  assert.equal(robotsAllows('User-agent: *\nDisallow: /', '/qualquer'), false);
  assert.equal(robotsAllows('User-agent: *\nDisallow:', '/qualquer'), true);
});
test('robots.txt: erro 5xx bloqueia, 404 libera, falha de rede não impede', async () => {
  const mk = (status, body = '') => async () => ({ status, ok: status < 400, text: async () => body });
  assert.equal((await robotsOk('https://x.com/a', mk(503))).ok, false);
  assert.equal((await robotsOk('https://x.com/a', mk(404))).ok, true);
  assert.equal((await robotsOk('https://x.com/a', mk(200, 'User-agent: *\nDisallow: /a'))).ok, false);
  assert.equal((await robotsOk('https://x.com/a', async () => { throw new Error('rede'); })).ok, true);
});
