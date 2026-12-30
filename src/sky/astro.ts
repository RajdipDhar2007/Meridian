/** Where the sun, moon and stars are. Short forms of the formulas in Meeus, "Astronomical Algorithms": sun to 0.01°, moon to about 0.3°. */
const D = Math.PI / 180, wrap = (d: number) => ((d % 360) + 360) % 360;
export type V3 = [number, number, number];
export const days = (ms: number) => ms / 86400000 + 2440587.5 - 2451545;
/** How far the Earth has turned under the stars, in degrees. */
export const gmst = (ms: number) => wrap(280.46061837 + 360.98564736629 * days(ms));
const tilt = (n: number) => 23.4393 - 3.563e-7 * n;
export interface Body { ra: number; dec: number; dist: number }
const fromEcliptic = (lon: number, lat: number, n: number, dist: number): Body => { const e = tilt(n) * D, l = lon * D, b = lat * D; return { ra: wrap(Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) / D), dec: Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) / D, dist }; };
export const sunLon = (ms: number) => { const n = days(ms), g = (357.52911 + 0.98560028 * n) * D; return wrap(280.46646 + 0.98564736 * n + 1.914602 * Math.sin(g) + 0.019993 * Math.sin(2 * g)); };
export const sun = (ms: number) => fromEcliptic(sunLon(ms), 0, days(ms), 149.6e6);
const moonEcl = (ms: number) => {
  const n = days(ms), L = 218.3165 + 13.17639648 * n, M = (134.9634 + 13.06499295 * n) * D, F = (93.2721 + 13.22935024 * n) * D, E = (297.8502 + 12.19074912 * n) * D, S = (357.5291 + 0.98560028 * n) * D, s = Math.sin;
  return { lon: wrap(L + 6.289 * s(M) + 1.274 * s(2 * E - M) + 0.658 * s(2 * E) + 0.214 * s(2 * M) - 0.186 * s(S) - 0.114 * s(2 * F) + 0.059 * s(2 * E - 2 * M) + 0.057 * s(2 * E - S - M) + 0.053 * s(2 * E + M) + 0.046 * s(2 * E - S) - 0.041 * s(S - M) - 0.035 * s(E) - 0.030 * s(S + M)), lat: 5.128 * s(F) + 0.281 * s(M + F) + 0.278 * s(M - F) + 0.173 * s(2 * E - F) + 0.055 * s(2 * E - M + F) + 0.046 * s(2 * E - M - F), dist: 385001 - 20905 * Math.cos(M) - 3699 * Math.cos(2 * E - M) - 2956 * Math.cos(2 * E) - 570 * Math.cos(2 * M) };
};
export const moon = (ms: number) => { const m = moonEcl(ms); return fromEcliptic(m.lon, m.lat, days(ms), m.dist); };
/** Angle from the sun to the moon round the sky: 0 new, 90 first quarter, 180 full, 270 last quarter. */
export const elongation = (ms: number) => wrap(moonEcl(ms).lon - sunLon(ms));
export const lit = (ms: number) => (1 - Math.cos(elongation(ms) * D)) / 2;
export function phaseName(ms: number) { const e = elongation(ms), near = (a: number) => Math.abs(((e - a + 540) % 360) - 180) < 7; return near(0) ? 'New moon' : near(90) ? 'First quarter' : near(180) ? 'Full moon' : near(270) ? 'Last quarter' : e < 90 ? 'Waxing crescent' : e < 180 ? 'Waxing gibbous' : e < 270 ? 'Waning gibbous' : 'Waning crescent'; }

/** Latitude and longitude to a direction in the frame of the turning Earth: y is the north pole, x points at 0°, 0°. */
export const toVec = (lat: number, lon: number): V3 => { const a = lat * D, o = lon * D; return [Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)]; };
export const toLL = (v: V3): [number, number] => { const l = Math.hypot(...v); return [Math.asin(v[1] / l) / D, Math.atan2(-v[2], v[0]) / D]; };
export const overhead = (b: Body, ms: number): [number, number] => { const l = wrap(b.ra - gmst(ms)); return [b.dec, l > 180 ? l - 360 : l]; };
export const bodyDir = (b: Body, ms: number) => toVec(...overhead(b, ms));
/** A direction seen from a place: x east, y up, z south. */
export function local(v: V3, lat: number, lon: number): V3 { const a = lat * D, o = lon * D, u = toVec(lat, lon), e: V3 = [-Math.sin(o), 0, -Math.cos(o)], n: V3 = [-Math.sin(a) * Math.cos(o), Math.cos(a), Math.sin(a) * Math.sin(o)], dot = (p: V3) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2]; return [dot(e), dot(u), -dot(n)]; }
/** Height above the horizon and compass bearing. The moon is close enough that your place on Earth shifts it. */
export function altAz(b: Body, ms: number, lat: number, lon: number) { const v = local(bodyDir(b, ms), lat, lon); let alt = Math.asin(Math.max(-1, Math.min(1, v[1]))) / D; if (b.dist < 1e6) alt -= Math.asin(6371 / b.dist) / D * Math.cos(alt * D); return { alt, az: wrap(Math.atan2(v[0], -v[2]) / D) }; }
/** Rise and set times in the day that starts at `from`. Refraction and the size of the disc are included. */
export function riseSet(of: (ms: number) => Body, from: number, lat: number, lon: number, h0 = -0.833) {
  const f = (t: number) => altAz(of(t), t, lat, lon).alt - h0; let rise: number | null = null, set: number | null = null, p = f(from), top = -90, noon = from; const st = 600000;
  for (let t = from + st; t <= from + 86400000; t += st) { const q = f(t); if (q > top) { top = q; noon = t; } if (p < 0 !== q < 0) { let a = t - st, b = t; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (f(m) < 0 === p < 0) a = m; else b = m; } if (p < 0) rise ??= a; else set ??= a; } p = q; }
  return { rise, set, noon, up: rise === null && set === null ? p > 0 : null, top: top + h0 };
}
export const km = (a: [number, number], b: [number, number]) => { const p = toVec(...a), q = toVec(...b), c = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return 2 * 6371 * Math.asin(Math.min(1, c / 2)); };
/** Move from a place by metres east and north. */
export const shift = (lat: number, lon: number, e: number, n: number): [number, number] => { const la = Math.max(-89.5, Math.min(89.5, lat + n / 111195)), lo = lon + e / (111195 * Math.max(0.01, Math.cos(la * D))); return [la, ((lo + 540) % 360) - 180]; };
