/** Orbits of the brightest satellites, and tonight's auroras. */
export const orbits = () => fetch(`${import.meta.env.BASE_URL}gfs/sats.txt`).then((r) => { if (!r.ok) throw new Error('No orbits'); return r.text(); });
/** NOAA's OVATION model, worked out again every few minutes: 0..255 for each degree, first row the South Pole, first column 180 degrees west. */
export async function auroras() { const j = await (await fetch('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json')).json() as { coordinates: [number, number, number][] }, o = new Uint8Array(360 * 181); for (const [lon, lat, v] of j.coordinates) o[(lat + 90) * 360 + (lon + 180) % 360] = Math.min(255, v * 2.55); return o; }
