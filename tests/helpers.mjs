import fs from 'node:fs';
import { parseAdoroCinema } from '../www/js/sources/adorocinema.js';
import { parseIngressoPresales } from '../www/js/sources/ingresso.js';
import { buildCatalog } from '../www/js/catalog.js';
const f = (n) => fs.readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
export const NOW = new Date(2026, 11, 3, 13, 0); // 03/12/2026 13:00 local
export const CINEMA_URL = 'https://www.adorocinema.com/programacao/cinema-F0183/';
export const parsedPlaza = () => parseAdoroCinema(f('plaza-excerpt.html'), { cinemaUrl: CINEMA_URL });
export const parsedPresales = () => parseIngressoPresales(f('ingresso-excerpt.html'), { today: NOW });
export const catalog = () => buildCatalog([{ parsed: parsedPlaza() }], { presales: parsedPresales(), now: NOW, cinema: { name: 'Cinemark Plaza' } });
export const RAW_HTML = f('plaza-excerpt.html');
