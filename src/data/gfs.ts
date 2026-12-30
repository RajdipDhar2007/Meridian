/** The NOAA GFS forecast, packed by scripts/weather.py: 15 fields, every 6 hours for 4 days, one value per degree. */
export type Field = 't' | 'p' | 'c' | 'u10' | 'v10' | 'r' | 'u850' | 'v850' | 'h' | 'u500' | 'v500' | 's' | 'u250' | 'v250' | 'e';
export type Pack = 'a' | 'b' | 'c' | 'd' | 'e';
interface Meta { run: string; steps: number[]; fields: Record<Field, [number, number, number]>; pack: Record<Pack, Field[]>; clouds?: string }
export interface Frame { data: Uint8ClampedArray; w: number; h: number }
const BASE = `${import.meta.env.BASE_URL}gfs/`;
export class Forecast {
  meta: Meta; start: number; end: number; private got = new Map<string, Frame>(); private wait = new Map<string, Promise<Frame>>(); private where = {} as Record<Field, [Pack, number]>;
  constructor(m: Meta) { this.meta = m; this.start = Date.parse(m.run); this.end = this.start + m.steps[m.steps.length - 1] * 3600000; for (const p in m.pack) m.pack[p as Pack].forEach((f, i) => { this.where[f] = [p as Pack, i]; }); }
  static async open() { const r = await fetch(`${BASE}meta.json`); if (!r.ok) throw new Error('No forecast'); return new Forecast(await r.json()); }
  /** The two frames round a moment, and how far between them it is. */
  at(ms: number) { const s = this.meta.steps, h = Math.max(0, Math.min(s[s.length - 1], (ms - this.start) / 3600000)); let i = 0; while (i < s.length - 2 && h >= s[i + 1]) i++; return { a: s[i], b: s[i + 1], k: Math.min(1, (h - s[i]) / (s[i + 1] - s[i])) }; }
  have(p: Pack, step: number) { return this.got.get(p + step); }
  load(p: Pack, step: number): Promise<Frame> { const k = p + step, g = this.got.get(k); if (g) return Promise.resolve(g); let w = this.wait.get(k); if (!w) { w = pixels(`${BASE}${p}${String(step).padStart(2, '0')}.webp`).then((f) => { this.got.set(k, f); return f; }); w.catch(() => this.wait.delete(k)); this.wait.set(k, w); } return w; }
  need(p: Pack, ms: number) { const { a, b } = this.at(ms); return Promise.all([this.load(p, a), this.load(p, b)]); }
  all(p: Pack) { return Promise.all(this.meta.steps.map((s) => this.load(p, s))); }
  packOf(f: Field) { return this.where[f][0]; } slot(f: Field) { return this.where[f][1]; }
  /** Read one field at a place and moment. Null while its pictures are still loading. */
  read(f: Field, lat: number, lon: number, ms: number): number | null {
    const [p, c] = this.where[f], { a, b, k } = this.at(ms), A = this.have(p, a), B = this.have(p, b); if (!A || !B) return null; const [lo, hi, pw] = this.meta.fields[f];
    const x = ((lon + 180) % 360 + 360) % 360, y = Math.max(0, Math.min(180, 90 - lat)), x0 = Math.floor(x), y0 = Math.min(179, Math.floor(y)), fx = x - x0, fy = y - y0, x1 = (x0 + 1) % 360, un = (v: number) => lo + (hi - lo) * (v / 255) ** (1 / pw);
    const g = (F: Frame) => { const q = (i: number, j: number) => un(F.data[(j * 360 + (i % 360)) * 4 + c]); return (q(x0, y0) * (1 - fx) + q(x1, y0) * fx) * (1 - fy) + (q(x0, y0 + 1) * (1 - fx) + q(x1, y0 + 1) * fx) * fy; };
    return g(A) * (1 - k) + g(B) * k;
  }
}
/** Read a picture's raw numbers without any colour correction. */
export async function pixels(url: string): Promise<Frame> { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); const o = { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; b.close(); return o; }
let one: Promise<Forecast> | null = null; export const forecast = () => (one ??= Forecast.open().catch((e) => { one = null; throw e; }));
