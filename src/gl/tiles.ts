export const TILES = 'meridian-map-1';
/** Keep the store of map tiles from growing without end. */
export async function trimTiles(max = 1800) { if (!('caches' in window)) return; const c = await caches.open(TILES), k = await c.keys(); for (const q of k.slice(0, Math.max(0, k.length - max))) await c.delete(q); }
