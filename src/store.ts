import { create } from 'zustand';
import type { LayerId } from './gl/layers';
import type { Bundle, Place } from './data/weather';
import type { QualityName } from './gl/stage';
export type Tab = 'earth' | 'learn' | 'play';
export interface Settings { quality: QualityName | 'auto'; sound: boolean; temp: 'c' | 'f'; wind: 'kmh' | 'ms' | 'mph' | 'kn'; borders: boolean; cities: boolean; events: boolean; figures: boolean; traffic: boolean; tour: boolean }
interface S { tab: Tab; time: number; live: boolean; fast: boolean; playing: boolean; layer: LayerId; place: Place | null; bundle: Bundle | null; loading: string; error: string; alt: number; home: Place | null; recent: Place[]; settings: Settings; set: (p: Partial<S>) => void; pref: (p: Partial<Settings>) => void; remember: (p: Place) => void }
const KEY = 'meridian.v2'; let old: Partial<S> = {}; try { old = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* first visit */ }
if (old.settings && !('traffic' in old.settings)) old.settings = { ...(old.settings as Settings), events: true };
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const useStore = create<S>((set) => ({ tab: 'earth', time: Date.now(), live: true, fast: !still, playing: false, layer: 'real', place: null, bundle: null, loading: '', error: '', alt: 800, home: old.home ?? null, recent: old.recent ?? [], settings: { quality: 'auto', sound: true, temp: 'c', wind: 'kmh', borders: false, cities: true, events: true, figures: false, traffic: true, tour: true, ...old.settings }, set, pref: (p) => set((s) => ({ settings: { ...s.settings, ...p } })), remember: (p) => set((s) => ({ recent: [p, ...s.recent.filter((q) => Math.abs(q.lat - p.lat) + Math.abs(q.lon - p.lon) > 0.05)].slice(0, 6) })) }));
useStore.subscribe((s, p) => { if (s.home !== p.home || s.recent !== p.recent || s.settings !== p.settings) try { localStorage.setItem(KEY, JSON.stringify({ home: s.home, recent: s.recent, settings: s.settings })); } catch { /* private window */ } });
const neg = (s: string) => s.replace('-', '−');
export const temp = (c: number, unit = true) => { const f = useStore.getState().settings.temp === 'f', v = Math.round(f ? c * 1.8 + 32 : c); return neg(String(v === 0 ? 0 : v)) + (unit ? (f ? '°F' : '°C') : '°'); };
export const speed = (ms: number) => { const w = useStore.getState().settings.wind; return w === 'ms' ? `${ms.toFixed(ms < 10 ? 1 : 0)} m/s` : w === 'mph' ? `${Math.round(ms * 2.2369)} mph` : w === 'kn' ? `${Math.round(ms * 1.9438)} kn` : `${Math.round(ms * 3.6)} km/h`; };
export const compass = (d: number) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(d / 45) % 8];
export const metres = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)} km`);
/** A UTC moment on the clock of a place. */
export const clock = (ms: number, off = 0) => new Date(ms + off).toISOString().slice(11, 16);
export const dayName = (ms: number, off = 0, long = false) => new Date(ms + off).toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', timeZone: 'UTC' });
export const dateName = (ms: number, off = 0) => new Date(ms + off).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
