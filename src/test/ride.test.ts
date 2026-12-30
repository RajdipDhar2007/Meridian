import { describe, expect, it } from 'vitest';
import { drift, guessPoints, plan, points, HOURS } from '../game/ride';
import type { Forecast } from '../data/gfs';
import { km } from '../sky/astro';
import { LESSONS } from '../data/lessons';
/* an even wind: west to east low down, south to north higher up */
const F = { read: (f: string) => ({ u10: 10, v10: 0, u850: 0, v850: 15, u500: 20, v500: 0, u250: 40, v250: 0 })[f] ?? 0 } as unknown as Forecast;
describe('riding the wind', () => {
  it('moves with the wind and nowhere else', () => { const a = drift(F, [10, 20], 0, 0, 5); expect(km([10, 20], a)).toBeCloseTo(180, 0); expect(a[0]).toBeCloseTo(10, 5); expect(a[1]).toBeGreaterThan(20); expect(drift(F, [10, 20], 1, 0, 5)[0]).toBeGreaterThan(10); });
  it('crosses the date line', () => { const p = drift(F, [0, 179.9], 3, 0, 3); expect(p[1]).toBeLessThan(-175); });
  it('gives a target that its own route reaches in time', () => { let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 20; i++) { const g = plan(F, [20, 30], 0, r)!; expect(g.route.length).toBeLessThanOrEqual(HOURS); let p: [number, number] = [20, 30]; g.route.forEach((l, h) => { p = drift(F, p, l, h * 3600000, 1); }); expect(km(p, g.to)).toBeLessThan(1); expect(g.d).toBeGreaterThanOrEqual(600); } });
  it('scores by distance', () => { expect([100, 300, 700, 900].map(points)).toEqual([3, 2, 1, 0]); expect(guessPoints(0)).toBe(1000); expect(guessPoints(3000)).toBeLessThan(guessPoints(1000)); });
});
describe('lessons', () => { it('have one id each, and every right answer is one of the options', () => { expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length); for (const l of LESSONS) for (const s of l.steps) if (s.task?.kind === 'quiz') expect(s.task.options[s.task.right]).toBeTruthy(); }); });
