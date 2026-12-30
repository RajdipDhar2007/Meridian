/** Riding the forecast winds: the rules, kept apart from the screen so they can be tested. */
import type { Forecast, Field, Pack } from '../data/gfs';
import { km, shift } from '../sky/astro';
export const LEVELS: { name: string; at: string; u: Field; v: Field; pack: Pack }[] = [{ name: 'Low', at: 'near the ground', u: 'u10', v: 'v10', pack: 'b' }, { name: 'Middle', at: '1.5 km up', u: 'u850', v: 'v850', pack: 'c' }, { name: 'High', at: '5.5 km up', u: 'u500', v: 'v500', pack: 'd' }, { name: 'Jet', at: '10 km up', u: 'u250', v: 'v250', pack: 'e' }];
export const HOURS = 48;
export function drift(f: Forecast, p: [number, number], l: number, t: number, h: number): [number, number] { const L = LEVELS[l], u = f.read(L.u, p[0], p[1], t) ?? 0, v = f.read(L.v, p[0], p[1], t) ?? 0; return shift(p[0], p[1], u * h * 3600, v * h * 3600); }
/** Fly a hidden route first, changing height a few times. Where it ends is the target, so every target can be reached. */
export function plan(f: Forecast, from: [number, number], t0: number, rnd = Math.random) { let best: { to: [number, number]; route: number[]; d: number } | null = null; for (let n = 0; n < 24; n++) { const legs = [0, 1, 2].map(() => Math.floor(rnd() * 4)), len = 24 + Math.floor(rnd() * 3) * 6; let p = from; const route: number[] = []; for (let h = 0; h < len; h += 1) { const l = legs[Math.min(2, Math.floor(h / len * 3))]; route.push(l); p = drift(f, p, l, t0 + h * 3600000, 1); } const d = km(from, p); if (Math.abs(p[0]) > 74 || d < 600) continue; if (!best || Math.abs(d - 2200) < Math.abs(best.d - 2200)) best = { to: p, route, d }; } return best; }
export const points = (d: number) => (d < 150 ? 3 : d < 400 ? 2 : d < 800 ? 1 : 0);
/** Points for a guess on the globe, up to 1000. */
export const guessPoints = (d: number) => Math.round(1000 * Math.exp(-Math.max(0, d - 80) / 2200));
