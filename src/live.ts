/** What the whole app shares: the 3D stage, the forecast, and the moves between space and the balloon. */
import type { Stage } from './gl/stage';
import type { Forecast } from './data/gfs';
import { useStore } from './store';
import { nameOf, nowAt, weather, airAt, type Bundle, type Place } from './data/weather';
import { useProgress } from './game/progress';
import { elongation, sun, moon, altAz } from './sky/astro';
export const live: { stage: Stage | null; fc: Forecast | null } = { stage: null, fc: null };
/** Lessons and games may borrow a tap on the globe. Return true when the tap was used. */
export const taps: { fn: ((lat: number, lon: number) => boolean) | null } = { fn: null };
const wait = (ms: number) => new Promise((f) => setTimeout(f, ms));
export const veil = async (v: boolean) => { document.documentElement.style.setProperty('--veil', v ? '1' : '0'); await wait(v ? 520 : 60); };
let job = 0;
/** On the globe the clock runs 60 times faster than real life, so the Earth can be seen to live. */
export const FAST = 60; export const running = () => { const s = useStore.getState(); return s.fast && !s.playing && !s.bundle && s.tab === 'earth'; };
export function goTime(ms: number, on = false) { const b = useStore.getState().bundle, t = b ? Math.max(b.time[0], Math.min(b.time[b.time.length - 1], ms)) : ms; useStore.getState().set({ time: t, live: on }); live.stage?.setTime(t); }
export const setAlt = (m: number) => { live.stage?.setAlt(m); if (!live.stage) useStore.getState().set({ alt: m }); };
/** Fly to a place: turn the globe, load its weather, drop through the clouds. A hidden trip keeps its name for later. */
export async function fly(p: Place, o: { secret?: boolean; quiet?: boolean; time?: number } = {}): Promise<Bundle | null> {
  if (running()) goTime(Date.now(), true); const id = ++job, S = useStore.getState(), st = live.stage; S.set({ loading: o.secret ? 'Taking off' : p.name ? `Flying to ${p.name}` : 'Flying down', error: '', playing: false }); if (st?.mode === 'globe' && !o.secret) st.look(p.lat, p.lon, 1.4);
  try {
    const [b] = await Promise.all([weather(p), wait(st && !o.secret ? 900 : 0)]); if (id !== job) return null; let q = p; if (!p.cc && !o.secret) { q = { ...(await nameOf(p.lat, p.lon)), lat: p.lat, lon: p.lon, ...(p.name && !/^[-−\d]/.test(p.name) ? { name: p.name } : {}) }; if (id !== job) return null; }
    const B: Bundle = { ...b, place: q }, t = o.time ?? Math.max(b.time[0], Math.min(b.time[b.time.length - 1], S.time)); await veil(true); if (id !== job) { void veil(false); return null; } live.stage?.board(B, t, true); useStore.getState().set({ place: q, bundle: B, loading: '', alt: live.stage ? live.stage.alt * 1000 : b.ground + 800, time: t }); void veil(false);
    if (!o.secret && !o.quiet) { useStore.getState().remember(q); const P = useProgress.getState(); P.track('land'); arrived(B); } return B;
  } catch (e) { if (id === job) { useStore.getState().set({ loading: '', error: (e as Error).message === 'busy' ? 'The weather service is busy. Please try again in a minute.' : navigator.onLine ? 'The weather for this place did not arrive. Please try again.' : 'You are offline. The globe still works, but new places need the internet.' }); void veil(false); st?.look(p.lat, p.lon, 2.6); } return null; }
}
export async function leave() { const S = useStore.getState(), p = S.place; job++; if (!S.bundle) { S.set({ loading: '' }); return; } await veil(true); live.stage?.leave(); S.set({ bundle: null, place: null, loading: '', playing: false }); if (p) live.stage?.look(p.lat, p.lon, 2.6, true); if (S.live) goTime(Date.now(), true); void veil(false); }
export const countryOf = (cc: string, own = '') => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(cc) ?? own; } catch { return own; } };
/** A stamp for the country, and medals for real weather, which count only at the real present moment. */
function arrived(b: Bundle) {
  const P = useProgress.getState(), t = useStore.getState().time, p = b.place, n = nowAt(b, t); if (p.cc) P.stamp({ cc: p.cc, country: countryOf(p.cc, p.country), name: p.name, t: nowAt(b, Date.now()).t, at: Date.now() }); if (Math.abs(t - Date.now()) > 5400000) return;
  const { lat, lon } = p, s = altAz(sun(t), t, lat, lon).alt, day = Array.from({ length: 48 }, (_, i) => altAz(sun(t + (i - 24) * 1800000), t + (i - 24) * 1800000, lat, lon).alt); const m = (id: string, ok: boolean) => ok && P.medal(id);
  m('storm', n.code >= 95); m('snow', n.snow > 0); m('rain', n.rain > 0.1 && n.snow === 0); m('fog', n.code === 45 || n.code === 48); m('hot', n.t >= 38); m('cold', n.t <= -30); m('gale', n.wind > 17); m('clear', n.cloud < 1); m('dawn', s > -5 && s < 5); m('polar', Math.max(...day) < -0.8); m('white', Math.min(...day) > -0.8); m('full', Math.abs(elongation(t) - 180) < 9 && s < -4 && altAz(moon(t), t, lat, lon).alt > 3);
}
export function climbed(alt: number) { const { bundle: b, time } = useStore.getState(); if (!b) return; const P = useProgress.getState(), n = nowAt(b, time), D = live.stage?.air?.U.deck.value as { y: number } | undefined; if (alt > 11900) P.medal('top'); if (D && n.low > 40 && alt / 1000 > D.y + 0.05) P.medal('above'); }
/** One plain sentence about the weather at a moment. */
export function sentence(b: Bundle, t: number) { const n = nowAt(b, t), T = n.t, a = T < -20 ? 'Bitterly cold' : T < -5 ? 'Freezing' : T < 5 ? 'Cold' : T < 12 ? 'Cool' : T < 19 ? 'Mild' : T < 26 ? 'Warm' : T < 33 ? 'Hot' : 'Very hot', s = n.code >= 95 ? 'with thunder about' : n.snow > 0 ? (n.snow > 1 ? 'with heavy snow' : 'with snow falling') : n.rain > 2.5 ? 'with heavy rain' : n.rain > 0.1 ? 'with rain' : n.code === 45 || n.code === 48 ? 'and foggy' : n.cloud > 85 ? 'and overcast' : n.cloud > 45 ? 'with broken cloud' : n.cloud > 12 ? 'with a few clouds' : 'and clear', w = n.wind > 17 ? ' A gale is blowing.' : n.wind > 10 ? ' It is very windy.' : n.wind > 6 ? ' There is a fresh wind.' : n.wind < 1 ? ' The air is still.' : ''; const f = n.feels - n.t, c = f < -4 ? ' The wind makes it feel colder.' : f > 3 ? ' The damp air makes it feel hotter.' : ''; return `${a} ${s}.${w}${c}`; }
export { airAt, nowAt };
