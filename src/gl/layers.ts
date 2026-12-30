import type { Field, Pack } from '../data/gfs';
export type LayerId = 'real' | 'temp' | 'wind' | 'jet' | 'rain' | 'press' | 'snow' | 'humid' | 'storm';
export interface Layer { id: LayerId; name: string; note: string; pack?: Pack; fields?: Field[]; unit?: string; stops?: [number, string][]; clear?: number; wind?: '10' | '850' | '500' | '250'; lines?: boolean }
/** What can be laid over the globe. Colours run through `stops`; values under `clear` stay see-through. */
export const LAYERS: Layer[] = [
  { id: 'real', name: 'As it looks', note: 'The Earth in sunlight right now, with clouds seen by weather satellites.' },
  { id: 'temp', name: 'Temperature', note: 'Air temperature two metres above the ground.', pack: 'a', fields: ['t'], unit: '°C', stops: [[-60, '#f4e8ff'], [-40, '#a86fd6'], [-25, '#5c5bd0'], [-10, '#3f97e0'], [0, '#8fd6e8'], [8, '#58b98a'], [16, '#b9d256'], [24, '#fbd44b'], [32, '#f58a33'], [40, '#d63a2f'], [50, '#7a1230']] },
  { id: 'wind', name: 'Wind', note: 'Wind ten metres up. The streaks move the way the air moves, many times faster than real life.', pack: 'b', fields: ['u10', 'v10'], unit: 'm/s', wind: '10', stops: [[0, '#16324f'], [4, '#1f6f8b'], [8, '#39a78e'], [12, '#c3cf52'], [18, '#f2a23a'], [25, '#e2503c'], [35, '#c32c86']] },
  { id: 'jet', name: 'Jet stream', note: 'Rivers of fast air about 10 km up. Airliners ride them eastward.', pack: 'e', fields: ['u250', 'v250'], unit: 'm/s', wind: '250', stops: [[0, '#101c3a'], [20, '#26457e'], [35, '#4f6fd0'], [50, '#a67be6'], [65, '#f08bc0'], [80, '#ffd1a0'], [110, '#ffffff']] },
  { id: 'rain', name: 'Rain and snow', note: 'How much is falling, as water per hour.', pack: 'b', fields: ['r'], unit: 'mm/h', clear: 0.08, stops: [[0, '#5fb8ff'], [0.5, '#2f86e8'], [2, '#2c53c8'], [5, '#8f3fd0'], [10, '#e0408f'], [25, '#ffd9a0']] },
  { id: 'press', name: 'Pressure', note: 'Air pressure at sea level. The lines join equal pressure, 4 hPa apart. Close lines mean strong wind.', pack: 'a', fields: ['p'], unit: 'hPa', lines: true, wind: '10', stops: [[950, '#5b2a86'], [980, '#3b5fc0'], [1000, '#4fa3c7'], [1013, '#dfe6e0'], [1025, '#f1b75a'], [1040, '#d8663a'], [1060, '#9a2f2a']] },
  { id: 'snow', name: 'Snow on the ground', note: 'Depth of lying snow in the forecast model.', pack: 'd', fields: ['s'], unit: 'm', clear: 0.01, stops: [[0, '#cfe6f5'], [0.2, '#9cc8ee'], [0.6, '#6a8fe0'], [1.2, '#7a5bd0'], [2, '#4a2a90']] },
  { id: 'humid', name: 'Humidity', note: 'How full of water vapour the air is, for its temperature.', pack: 'c', fields: ['h'], unit: '%', stops: [[0, '#8a5a2b'], [25, '#d3a55a'], [50, '#e9e3b8'], [75, '#5fb59c'], [100, '#125a86']] },
  { id: 'storm', name: 'Storm fuel', note: 'Energy waiting in warm wet air (CAPE). High values can feed thunderstorms, if something sets them off.', pack: 'e', fields: ['e'], unit: 'J/kg', clear: 60, stops: [[0, '#3a7bd0'], [500, '#46b98a'], [1000, '#e8d24b'], [2000, '#f0803a'], [3000, '#d23a5a'], [5000, '#7a1c8a']] },
];
export const layer = (id: LayerId) => LAYERS.find((l) => l.id === id)!;
export const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** 512 colours from the first stop to the last. */
export function ramp(l: Layer) { const s = l.stops!, a = s[0][0], b = s[s.length - 1][0], o = new Uint8Array(512 * 4); for (let i = 0; i < 512; i++) { const v = a + (b - a) * i / 511; let j = 0; while (j < s.length - 2 && v > s[j + 1][0]) j++; const k = (v - s[j][0]) / (s[j + 1][0] - s[j][0]), p = rgb(s[j][1]), q = rgb(s[j + 1][1]); for (let c = 0; c < 3; c++) o[i * 4 + c] = p[c] + (q[c] - p[c]) * k; o[i * 4 + 3] = 255; } return o; }
