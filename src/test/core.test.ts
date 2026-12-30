import { describe, expect, it } from 'vitest';
import { despike } from '../gl/land';
import { altAz, elongation, gmst, km, lit, moon, overhead, phaseName, riseSet, shift, sun, toLL, toVec } from '../sky/astro';
import { airAt, cloudBase, nowAt, turn, type Bundle } from '../data/weather';
const T = (s: string) => Date.parse(s), dayMs = 86400000;
describe('sky', () => {
  it('turns with the stars', () => { expect(gmst(T('1987-04-10T19:21:00Z'))).toBeCloseTo(128.7378734, 3); });
  it('puts the sun where Meeus does', () => { const s = sun(T('1992-10-13T00:00:00Z')); expect(s.ra).toBeCloseTo(198.38, 1); expect(s.dec).toBeCloseTo(-7.785, 1); });
  it('puts the moon where Meeus does', () => { const m = moon(T('1992-04-12T00:00:00Z')); expect(Math.abs(m.ra - 134.69)).toBeLessThan(0.5); expect(Math.abs(m.dec - 13.77)).toBeLessThan(0.4); expect(Math.abs(m.dist - 368410)).toBeLessThan(1500); });
  it('knows real full and new moons', () => { for (const t of ['2024-02-24T12:30:00Z', '2025-03-14T06:55:00Z', '2026-08-28T04:18:00Z']) { expect(Math.abs(elongation(T(t)) - 180)).toBeLessThan(1.2); expect(lit(T(t))).toBeGreaterThan(0.999); expect(phaseName(T(t))).toBe('Full moon'); } for (const t of ['2024-04-08T18:21:00Z', '2026-08-12T17:37:00Z']) { const e = elongation(T(t)); expect(Math.min(e, 360 - e)).toBeLessThan(1.2); } });
  it('has solstices and equinoxes', () => { expect(sun(T('2024-06-20T20:51:00Z')).dec).toBeCloseTo(23.44, 1); expect(sun(T('2024-12-21T09:20:00Z')).dec).toBeCloseTo(-23.44, 1); expect(Math.abs(sun(T('2024-03-20T03:06:00Z')).dec)).toBeLessThan(0.02); });
  it('finds sunrise in London', () => { const r = riseSet(sun, T('2024-06-21T00:00:00Z'), 51.5074, -0.1278); expect(Math.abs(r.rise! - T('2024-06-21T03:43:00Z'))).toBeLessThan(120000); expect(Math.abs(r.set! - T('2024-06-21T20:21:00Z'))).toBeLessThan(120000); });
  it('knows midnight sun and polar night', () => { expect(riseSet(sun, T('2024-06-21T00:00:00Z'), 78.2, 15.6).up).toBe(true); expect(riseSet(sun, T('2024-12-21T00:00:00Z'), 78.2, 15.6).up).toBe(false); });
  it('puts the noon sun overhead at the subsolar point', () => { const t = T('2025-05-05T05:00:00Z'), [a, o] = overhead(sun(t), t); expect(altAz(sun(t), t, a, o).alt).toBeCloseTo(90, 3); expect(altAz(sun(t), t, a + 30, o).az).toBeCloseTo(180, 1); });
  it('goes there and back', () => { for (const [a, o] of [[51, 0], [-33, 151], [10, -170]] as const) { const q = toLL(toVec(a, o)); expect(q[0]).toBeCloseTo(a, 9); expect(q[1]).toBeCloseTo(o, 9); } expect(km([51.5, -0.12], [48.86, 2.35])).toBeGreaterThan(335); expect(km([51.5, -0.12], [48.86, 2.35])).toBeLessThan(350); expect(km([0, 0], shift(0, 0, 3000, 4000))).toBeCloseTo(5, 1); });
});
describe('air', () => {
  const n = 48, c = (v: number) => Array(n).fill(v), t0 = T('2025-01-01T00:00:00Z');
  const h = Object.fromEntries(['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'dew_point_2m', 'precipitation', 'precipitation_probability', 'snowfall', 'weather_code', 'pressure_msl', 'surface_pressure', 'cloud_cover', 'cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'visibility', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'uv_index', 'snow_depth'].map((k) => [k, c(10)]));
  const up: Record<string, number[]> = {}; ([[1000, 110, 9], [925, 760, 5], [850, 1450, 1], [700, 3000, -8], [500, 5500, -25], [400, 7100, -37], [300, 9100, -52], [250, 10300, -57], [200, 11700, -58]] as const).forEach(([l, z, t]) => { up[`geopotential_height_${l}hPa`] = c(z); up[`temperature_${l}hPa`] = c(t); up[`relative_humidity_${l}hPa`] = c(50); up[`wind_speed_${l}hPa`] = c(l < 400 ? 50 : 12); up[`wind_direction_${l}hPa`] = c(350); });
  const b = { place: { name: 'x', lat: 0, lon: 0 }, off: 0, zone: 'UTC', ground: 0, time: Array.from({ length: n }, (_, i) => t0 + i * 3600000), h: { ...h, temperature_2m: Array.from({ length: n }, (_, i) => i), surface_pressure: c(1013) }, up, day: {} as never, air: null, airTime: [], fetched: 0 } as unknown as Bundle;
  it('blends between hours', () => { expect(nowAt(b, t0 + 5.5 * 3600000).t).toBeCloseTo(5.5, 9); expect(nowAt(b, t0 - dayMs).t).toBe(0); expect(nowAt(b, t0 + 9 * dayMs).t).toBe(47); expect(nowAt(b, t0).aqi).toBeNull(); });
  it('turns the short way round', () => { expect(turn(350, 10, 0.5)).toBeCloseTo(0, 9); expect(turn(10, 350, 0.25)).toBeCloseTo(5, 9); });
  it('gets colder and thinner with height', () => { const a = airAt(b, t0, 5500), z = airAt(b, t0, 10300); expect(a.t).toBeCloseTo(-25, 6); expect(a.p).toBeCloseTo(500, 6); expect(z.p).toBeCloseTo(250, 6); expect(z.wind).toBeCloseTo(50, 6); expect(airAt(b, t0, 6300).p).toBeGreaterThan(400); expect(airAt(b, t0, 12500).t).toBeGreaterThan(-60); });
  it('uses the dew point rule', () => { expect(cloudBase(20, 12)).toBe(1000); expect(cloudBase(5, 5)).toBe(120); });
});

describe('land heights', () => {
  const n = 241, flat = () => { const h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 20 + 5 * Math.sin(i / 9); return h; };
  it('removes false needles', () => { const h = flat(); for (let k = 0; k < 40; k++) h[(20 + k * 5) * n + (13 + (k * 37) % 210)] = 700; expect(despike(h, 70)).toBeGreaterThan(12); expect(Math.max(...h)).toBeLessThan(80); });
  it('leaves a steep real mountain alone', () => { const h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = Math.max(0, 1500 - 70 * 2.5 * Math.hypot(i - 120, j - 120)); const was = h.slice(); despike(h, 70); expect(h).toEqual(was); });
});
