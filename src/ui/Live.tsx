import { useEffect, useRef, useState } from 'react';
import type { Stage } from '../gl/stage';
import { feed, type Card } from '../data/feed';
import { happenings } from '../data/events';
import type { City } from '../data/weather';
import { fly, live } from '../live';
import { useStore } from '../store';
import { marks } from './overlay';
import { Btn, Icon } from './bits';
const EVERY = 9, REST = 25000;
/** What is happening on Earth, one card at a time. While nobody touches the globe, the camera drifts to each one. */
export function Live({ stage, cs }: { stage: Stage; cs: City[] }) {
  const [cards, setCards] = useState<Card[]>([]), [i, setI] = useState(0), [hold, setHold] = useState(false), tour = useStore((s) => s.settings.tour), loading = useStore((s) => s.loading), left = useRef(5), bar = useRef<HTMLElement>(null), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => { if (!marks.events.length) void happenings().then((l) => { marks.events = l; }).catch(() => undefined); let n = 0; const f = () => { const l = feed(stage, live.fc, cs, marks.events, Date.now()); if (l.length) setCards(l); }; f(); const t = setInterval(() => { if (n++ < 12 || n % 12 === 0) f(); }, 1500); return () => { clearInterval(t); marks.spot = null; }; }, [stage, cs]);
  const n = cards.length, c = n ? cards[i % n] : null, at = c?.id;
  const show = (k: Card, slow: boolean) => { stage.look(k.lat, k.lon, k.dist ?? 2.2, false, slow); marks.spot = k.station ? null : { lat: k.lat, lon: k.lon, color: k.color }; if (k.station) stage.follow = () => { const s = stage.globe.alive.station; return s ? [s.lat, s.lon] : null; }; };
  const st = useRef({ cards, i, hold, tour, loading }); useEffect(() => { st.current = { cards, i, hold, tour, loading }; });
  useEffect(() => stage.onTick((dt) => {
    const s = st.current; if (s.hold || still || !s.cards.length || stage.mode !== 'globe') return; left.current -= dt; bar.current?.style.setProperty('--p', String(Math.max(0, Math.min(1, 1 - left.current / EVERY)))); if (left.current > 0) return;
    left.current = EVERY; const k = s.i + 1, card = s.cards[k % s.cards.length]; setI(k); const idle = performance.now() - stage.touched > REST, typing = document.activeElement?.tagName === 'INPUT' && (document.activeElement as HTMLInputElement).type === 'search'; if (s.tour && idle && !typing && !s.loading && useStore.getState().layer === 'real') show(card, true); else marks.spot = null;
  }), [stage]); // eslint-disable-line
  const step = (d: number) => { left.current = EVERY; const k = (i + d + n) % n; setI(k); stage.touched = 0; show(cards[k], false); };
  if (!c) return null;
  return <section className="live" ref={bar} aria-label="Happening on Earth now" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHold(true); }} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)} style={{ '--c': c.color } as React.CSSProperties}>
    <div className="lcard" key={at}><span className="lico"><Icon n={c.icon} s={24} /></span><div><h2>{c.tag}</h2><p>{c.text}</p></div></div>
    <div className="lrow"><button type="button" className="lgo" onClick={() => { left.current = EVERY * 2; stage.touched = performance.now(); show(c, false); }}>{c.station ? 'Ride along' : 'Show me'}</button>{c.city && <button type="button" className="lgo alt" onClick={() => void fly(c.city!)}>Fly down</button>}<span /><Btn i="back" label="The one before" onClick={() => step(-1)} /><Btn i="next" label="Next" onClick={() => step(1)} /></div><i className="lbar" />
  </section>;
}
