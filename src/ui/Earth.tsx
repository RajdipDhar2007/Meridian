import { useEffect, useRef, useState } from 'react';
import { LAYERS, layer } from '../gl/layers';
import { speed, temp, useStore } from '../store';
import { cities, search, type Place } from '../data/weather';
import { fly, live } from '../live';
import { useProgress } from '../game/progress';
import { play } from '../game/sound';
import { EV, marks } from './overlay';
import { happenings, type Happening } from '../data/events';
import { Icon } from './bits';
import { altAz, sun } from '../sky/astro';
export function Search({ onPick }: { onPick: (p: Place) => void }) {
  const [q, setQ] = useState(''), [r, setR] = useState<Place[] | null>(null), [bad, setBad] = useState(''), [at, setAt] = useState(0), { recent, home } = useStore(), [open, setOpen] = useState(false), id = useRef(0);
  useEffect(() => { const s = q.trim(), n = ++id.current; setBad(''); if (s.length < 2) { setR(null); return; } const t = setTimeout(() => { search(s).then((l) => { if (n === id.current) { setR(l); setAt(0); if (!l.length) setBad('No place with that name. Check the spelling, or tap the globe.'); } }).catch(async () => { const l = (await cities()).filter((c) => c.name.toLowerCase().startsWith(s.toLowerCase())).slice(0, 7); if (n === id.current) { setR(l); setBad(l.length ? '' : 'The place search did not answer. Tap the globe instead.'); } }); }, 260); return () => clearTimeout(t); }, [q]);
  const list = r ?? (open && !q ? [...(home ? [home] : []), ...recent.filter((p) => !home || p.name !== home.name)].slice(0, 6) : []), go = (p: Place) => { setQ(''); setR(null); setOpen(false); (document.activeElement as HTMLElement)?.blur(); onPick(p); };
  return <div className="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}><Icon n="search" /><input type="search" placeholder="Fly to a town or city" aria-label="Find a place" role="combobox" aria-expanded={list.length > 0} aria-controls="found" autoComplete="off" value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(list.length - 1, at + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, at - 1)); } else if (e.key === 'Enter' && list[at]) go(list[at]); else if (e.key === 'Escape') { setQ(''); setOpen(false); } }} />
    {(list.length > 0 || bad) && <div className="found" id="found" role="listbox">{bad && <p>{bad}</p>}{list.map((p, i) => <button key={`${p.lat}${p.lon}${i}`} type="button" role="option" aria-selected={i === at} onClick={() => go(p)}><Icon n={!r && p === home ? 'home' : 'pin'} s={17} /><span><b>{p.name}</b><small>{[p.region, p.country].filter((v) => v && v !== p.name).join(', ')}</small></span></button>)}</div>}</div>;
}
export function Legend() {
  const { layer: id } = useStore(), set = useStore((s) => s.settings), L = layer(id); if (!L.stops) return null; const s = L.stops, a = s[0][0], b = s[s.length - 1][0], pos = (v: number) => (v - a) / (b - a) * 100; void set;
  const show = (v: number) => (L.unit === '°C' ? temp(v, false) : L.unit === 'm/s' ? speed(v).split(' ')[0] : L.unit === 'm' ? String(v * 100) : String(v)), unit = L.unit === '°C' ? (set.temp === 'f' ? '°F' : '°C') : L.unit === 'm/s' ? speed(1).split(' ')[1] : L.unit === 'm' ? 'cm' : L.unit; let last = -99;
  return <div className="legend"><div className="bar" style={{ background: `linear-gradient(90deg,${s.map(([v, c]) => `${c} ${pos(v)}%`).join(',')})` }} /><div className="ticks">{s.map(([v]) => { const p = pos(v); if (p - last < 11 || p > 86) return null; last = p; return <span key={v} style={{ left: `${p}%` }}>{show(v)}</span>; })}<em>{unit}</em></div></div>;
}
let evs: Promise<Happening[]> | null = null;
export function EarthPanel() {
  const { layer: id, settings: st, loading, error } = useStore(), [ev, setEv] = useState<Happening[] | null>(null), [evBad, setEvBad] = useState(false), L = layer(id), seen = useProgress((p) => p.d.seen);
  useEffect(() => { if (!st.events || ev) return; (evs ??= happenings()).then((l) => { marks.events = l; setEv(l); }).catch(() => { evs = null; setEvBad(true); }); }, [st.events, ev]);
  const pick = (l: typeof id) => { play('tap'); useStore.getState().set({ layer: l }); if (l !== id) useProgress.getState().track('layer'); };
  const away = async () => { const l = await cities(), t = useStore.getState().time, day = l.filter((c) => altAz(sun(t), t, c.lat, c.lon).alt > 6), p = day[Math.floor(Math.random() * day.length)] ?? l[0]; void fly(p); };
  return <>
    {!seen && <div className="hello"><h1>The weather, from space to your window</h1><p>This is Earth right now. Turn it, then fly down into a balloon over any town and feel its real weather.</p><button type="button" className="cta" onClick={() => { useProgress.getState().mark((d) => ({ ...d, seen: true })); void away(); }}>Take me somewhere</button></div>}
    <Search onPick={(p) => { useProgress.getState().mark((d) => ({ ...d, seen: true })); void fly(p); }} />
    <div className="row2"><button type="button" className="ghost" onClick={away} disabled={!!loading}><Icon n="target" s={18} />Surprise me</button><button type="button" className="ghost" disabled={!!loading || !('geolocation' in navigator)} onClick={() => navigator.geolocation.getCurrentPosition((g) => void fly({ name: '', lat: +g.coords.latitude.toFixed(2), lon: +g.coords.longitude.toFixed(2) }), () => useStore.getState().set({ error: 'Your browser did not share where you are. Search for your town instead.' }), { timeout: 9000 })}><Icon n="pin" s={18} />Where I am</button></div>
    {error && <p className="bad" role="alert">{error}</p>}
    <h2>Weather on the globe</h2><div className="layers" role="radiogroup" aria-label="Weather on the globe">{LAYERS.map((l) => <button key={l.id} type="button" role="radio" aria-checked={l.id === id} onClick={() => pick(l.id)}><Icon n={l.id} s={22} /><span>{l.name}</span></button>)}</div>
    <p className="note">{L.note}{id === 'real' && st.traffic ? ' Clouds follow the forecast wind and satellites their published orbits. Planes fly real routes, but which plane is where is made up. Clouds and planes are sped up so you can see them move.' : ''}</p><Legend />
    <h2>Also show</h2><div className="checks">{([['cities', 'City names'], ['borders', 'Borders'], ['events', 'Quakes, storms, volcanoes and fires'], ['traffic', 'Planes and satellites'], ['tour', 'Drift to what is happening']] as const).map(([k, n]) => <label key={k}><input type="checkbox" checked={st[k]} onChange={(e) => useStore.getState().pref({ [k]: e.target.checked })} /><i />{n}</label>)}</div>
    {st.events && (evBad ? <p className="note">The list of events did not arrive. Turn it off and on to try again.</p> : !ev ? <p className="note">Asking NASA and the USGS…</p> : <div className="events">{(Object.keys(EV) as Happening['kind'][]).map((k) => { const l = ev.filter((e) => e.kind === k); return l.length ? <details key={k}><summary style={{ '--c': EV[k][1] } as React.CSSProperties}><Icon n={EV[k][2]} s={18} />{EV[k][0]}<b>{l.length}</b></summary>{l.map((e) => <button key={e.id} type="button" onClick={() => { marks.spot = { lat: e.lat, lon: e.lon, color: EV[k][1] }; if (live.stage) { live.stage.touched = performance.now(); live.stage.look(e.lat, e.lon, 1.9); } }}><span>{e.name}</span><small>{[e.note, new Date(e.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })].filter(Boolean).join(', ')}</small></button>)}</details> : null; })}</div>)}
  </>;
}
