/** Names drawn over the 3D picture: cities with their readings, events, compass points, the sun, moon and star figures. */
import * as THREE from 'three';
import type { Stage } from '../gl/stage';
import { live } from '../live';
import { layer } from '../gl/layers';
import { speed, temp, useStore } from '../store';
import type { City, Place } from '../data/weather';
import type { Happening } from '../data/events';
import { toVec, gmst, local } from '../sky/astro';
export interface Mark { lat: number; lon: number; label?: string; color: string; r?: number; ring?: number }
export const marks: { list: Mark[]; path: [number, number][]; hush: boolean; events: Happening[] } = { list: [], path: [], hush: false, events: [] };
export const EV: Record<Happening['kind'], [string, string, string]> = { storm: ['Storms', '#8fd0ff', 'storm'], volcano: ['Volcanoes', '#ff7a4a', 'volcano'], fire: ['Wildfires', '#ffb03a', 'fire'], ice: ['Icebergs', '#e6f4ff', 'ice'], quake: ['Earthquakes', '#e79bff', 'quake'] };
const F = '"Archivo Variable", sans-serif';
/** The reading of the chosen layer at a place, in the units the person likes. */
export function reading(lat: number, lon: number): string | null { const L = layer(useStore.getState().layer), fc = live.fc, t = useStore.getState().time; if (!fc || !L.fields) return null; const v = L.fields.map((f) => fc.read(f, lat, lon, t)); if (v[0] === null || (v.length > 1 && v[1] === null)) return null; if (L.fields.length > 1) return speed(Math.hypot(v[0], v[1]!)); return L.id === 'temp' ? temp(v[0]) : L.id === 'press' ? `${Math.round(v[0])} hPa` : L.id === 'humid' ? `${Math.round(v[0])}%` : L.id === 'rain' ? (v[0] < 0.08 ? 'dry' : `${v[0].toFixed(1)} mm/h`) : L.id === 'snow' ? (v[0] < 0.01 ? 'none' : `${Math.round(v[0] * 100)} cm`) : `${Math.round(v[0] / 10) * 10} J/kg`; }
export function overlay(c: HTMLCanvasElement, S: Stage, cities: City[]) {
  const g = c.getContext('2d')!; let pick: City[] = [], next = 0; const text = (s: string, x: number, y: number, col = '#fff', a = 1, al: CanvasTextAlign = 'left') => { g.globalAlpha = a; g.textAlign = al; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,16,30,.6)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); g.globalAlpha = 1; }, dot = (x: number, y: number, r: number, col: string) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = 'rgba(4,12,24,.75)'; g.fill(); g.beginPath(); g.arc(x, y, r - 1.4, 0, 7); g.fillStyle = col; g.fill(); };
  return S.onTick((dt) => {
    const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; const st = useStore.getState(), set = st.settings;
    if (S.mode === 'globe') {
      const box: [number, number, number, number][] = [], free = (x: number, y: number, W: number, H: number) => { for (const b of box) if (x < b[2] && x + W > b[0] && y < b[3] && y + H > b[1]) return false; box.push([x, y, x + W, y + H]); return true; };
      if (marks.path.length > 1) { g.beginPath(); let up = false; for (const p of marks.path) { const q = S.screen(p[0], p[1]); if (!q) { up = false; continue; } if (up) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); up = true; } g.lineWidth = 2.5; g.strokeStyle = '#ffd23f'; g.stroke(); }
      if (set.events && !marks.hush) for (const e of marks.events) { const q = S.screen(e.lat, e.lon); if (q) { dot(q.x, q.y, 6, EV[e.kind][1]); box.push([q.x - 8, q.y - 8, q.x + 8, q.y + 8]); } }
      for (const m of marks.list) { const q = S.screen(m.lat, m.lon); if (!q) continue; if (m.ring) { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * 6.2832, k = S.screen(m.lat + Math.cos(a) * m.ring, m.lon + Math.sin(a) * m.ring / Math.max(0.1, Math.cos(m.lat * 0.01745))); if (k) g.lineTo(k.x, k.y); } g.lineWidth = 2; g.strokeStyle = m.color; g.stroke(); } dot(q.x, q.y, m.r ?? 7, m.color); if (m.label) { g.font = `650 14px ${F}`; text(m.label, q.x + 11, q.y, '#fff'); box.push([q.x - 8, q.y - 10, q.x + 14 + g.measureText(m.label).width, q.y + 10]); } }
      if (!set.cities || marks.hush) return; next -= dt; const L = layer(st.layer), D = S.cam.position.length(), lim = D > 3 ? 1 : D > 2.2 ? 2 : D > 1.7 ? 3 : 5; if (next < 0) { next = 0.25; const v = S.cam.position.clone().normalize(), edge = Math.max(0.42, 1 / D + 0.12); pick = cities.filter((q) => (q.rank <= lim || (q.capital && D < 1.9)) && new THREE.Vector3(...toVec(q.lat, q.lon)).dot(v) > edge).slice(0, 240); }
      const max = w < 700 ? 16 : 34; let n = 0; for (const q of pick) { if (n >= max) break; const s = S.screen(q.lat, q.lon); if (!s || s.x < 0 || s.x > w || s.y < 50 || s.y > h - 60) continue; if (s.x > w - 92 - (L.fields ? 34 : 0) && s.x + 12 + g.measureText(q.name).width + (L.fields ? 46 : 0) > w) continue; const v = L.fields ? reading(q.lat, q.lon) : null; g.font = `560 12.500px ${F}`; const nw = g.measureText(q.name).width, vw = v ? g.measureText(v).width + 6 : 0; if (!free(s.x - 5, s.y - 9, nw + vw + 18, 18)) continue; n++; dot(s.x, s.y, 3.6, q.capital ? '#ffd23f' : '#fff'); text(q.name, s.x + 8, s.y, '#f3f7fc', 0.95); if (v) { g.font = `720 12.500px ${F}`; text(v, s.x + 13 + nw, s.y, '#ffd23f'); } }
    } else if (S.air) {
      const s = S.air.state, V = new THREE.Vector3(), H = 'N NE E SE S SW W NW'.split(' '); if (!st.bundle) return; const dip = -Math.sqrt(Math.max(0, st.alt) * 2 / 6371000) + 0.006; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = S.skyAt(V.set(Math.sin(a), dip, -Math.cos(a))); if (!q) continue; g.font = `${i % 2 ? 560 : 760} ${i % 2 ? 12 : 16}px ${F}`; text(H[i], q.x, q.y - 14, i ? '#fff' : '#ffd23f', i % 2 ? 0.75 : 1, 'center'); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(q.x - 0.75, q.y - 4, 1.5, 6); }
      if (marks.hush) return; g.font = `600 12.500px ${F}`; if (s.sunAlt > 0.5) { const q = S.skyAt(V.copy(s.sun)); if (q) text('Sun', q.x + 26, q.y, '#fff', 0.9); } if (s.moonAlt > 0.5) { const q = S.skyAt(V.copy(s.moon)); if (q) text('Moon', q.x + 12, q.y, '#fff', 0.8); }
      if (set.figures && s.sunAlt < -8 && s.clear > 0.4) for (const n of S.air.stars.names as unknown as [string, number, number][]) { const nm = Array.isArray(n) ? n : [(n as { name: string }).name, (n as { ra: number }).ra, (n as { dec: number }).dec] as [string, number, number], p = local(toVec(nm[2], nm[1] - gmst(st.time)), st.bundle.place.lat, st.bundle.place.lon); if (p[1] < 0.05) continue; const q = S.skyAt(V.set(...p)); if (q) text(nm[0], q.x, q.y, '#a9c9f2', 0.9, 'center'); }
    }
  });
}
export const pinOf = (p: Place, color = '#ffd23f'): Mark => ({ lat: p.lat, lon: p.lon, label: p.name, color });
