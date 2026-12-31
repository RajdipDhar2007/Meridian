"""Fetch the newest NOAA GFS forecast and pack it into small pictures the app can read.

Runs in GitHub Actions every six hours. Needs: pip install eccodes numpy pillow
Only the few fields we use are downloaded, by byte range, so one run moves about 15 MB.
"""
import concurrent.futures as cf, datetime as dt, io, json, pathlib, sys, threading, time, urllib.request
import eccodes, numpy as np
from PIL import Image

S3 = 'https://noaa-gfs-bdp-pds.s3.amazonaws.com'
CLOUDS = 'https://clouds.matteason.co.uk/images/4096x2048/clouds.jpg'
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'public/gfs')
LOCK = threading.Lock()  # ecCodes reads its tables lazily and is not safe in several threads
STEPS = list(range(0, 97, 6))
# name: (what to look for in the index, lowest value, highest value, power). Stored as 0..255 of ((v-lo)/(hi-lo))**power
F = {
    't': (':TMP:2 m above ground:', -75, 55, 1), 'p': (':PRMSL:mean sea level:', 930, 1070, 1), 'c': (':TCDC:entire atmosphere:', 0, 100, 1),
    'u10': (':UGRD:10 m above ground:', -40, 40, 1), 'v10': (':VGRD:10 m above ground:', -40, 40, 1), 'r': (':PRATE:surface:', 0, 25, .5),
    'u850': (':UGRD:850 mb:', -60, 60, 1), 'v850': (':VGRD:850 mb:', -60, 60, 1), 'h': (':RH:2 m above ground:', 0, 100, 1),
    'u500': (':UGRD:500 mb:', -90, 90, 1), 'v500': (':VGRD:500 mb:', -90, 90, 1), 's': (':SNOD:surface:', 0, 2, .5),
    'u250': (':UGRD:250 mb:', -120, 120, 1), 'v250': (':VGRD:250 mb:', -120, 120, 1), 'e': (':CAPE:surface:', 0, 5000, .5),
}
PACK = {'a': ('t', 'p', 'c'), 'b': ('u10', 'v10', 'r'), 'c': ('u850', 'v850', 'h'), 'd': ('u500', 'v500', 's'), 'e': ('u250', 'v250', 'e')}


def get(url, rng=None, tries=4):
    for i in range(tries):
        try:
            q = urllib.request.Request(url, headers={'User-Agent': 'meridian-weather-build', **({'Range': f'bytes={rng[0]}-{rng[1]}'} if rng else {})})
            with urllib.request.urlopen(q, timeout=40) as r:
                return r.read()
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(1.5 * (i + 1))


def newest():
    now = dt.datetime.now(dt.timezone.utc)
    t = now.replace(hour=now.hour // 6 * 6, minute=0, second=0, microsecond=0)
    for _ in range(8):
        base = f'{S3}/gfs.{t:%Y%m%d}/{t:%H}/atmos/gfs.t{t:%H}z.pgrb2.1p00'
        try:
            get(f'{base}.f{STEPS[-1]:03d}.idx', tries=1)
            return t, base
        except Exception:
            t -= dt.timedelta(hours=6)
    raise SystemExit('No GFS run found in the last two days')


def frame(base, step):
    url = f'{base}.f{step:03d}'
    idx = [l.split(':') for l in get(url + '.idx').decode().split('\n') if l]
    out = {}
    for k, (want, lo, hi, pw) in F.items():
        i = next((i for i, l in enumerate(idx) if want in ':' + ':'.join(l[3:]) and 'ave' not in l[5]), None)
        if i is None:
            raise RuntimeError(f'{want} missing at +{step} h')
        end = int(idx[i + 1][1]) - 1 if i + 1 < len(idx) else int(idx[i][1]) + 4_000_000
        raw = get(url, (int(idx[i][1]), end))
        with LOCK:
            g = eccodes.codes_new_from_message(raw)
            assert (eccodes.codes_get(g, 'Ni'), eccodes.codes_get(g, 'Nj'), eccodes.codes_get(g, 'jScansPositively')) == (360, 181, 0)
            eccodes.codes_set(g, 'missingValue', 0)
            a = eccodes.codes_get_values(g).reshape(181, 360).astype('f8')
            eccodes.codes_release(g)
        a = np.roll(a, 180, axis=1)  # start at 180 W, like the maps
        if k == 't': a -= 273.15
        if k == 'p': a /= 100
        if k == 'r': a *= 3600  # kg/m2/s to mm/h
        out[k] = a
    for f, ks in PACK.items():
        im = np.stack([np.round(np.clip((out[k] - F[k][1]) / (F[k][2] - F[k][1]), 0, 1) ** F[k][3] * 255) for k in ks], -1).astype('u1')
        Image.fromarray(im).save(OUT / f'{f}{step:02d}.webp', lossless=True, quality=100, method=4)
    return step, {k: (round(float(v.min()), 1), round(float(v.max()), 1)) for k, v in out.items()}


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    run, base = newest()
    with cf.ThreadPoolExecutor(6) as ex:
        got = dict(ex.map(lambda s: frame(base, s), STEPS))
    print(run, got[0])
    meta = {'run': run.isoformat().replace('+00:00', 'Z'), 'steps': STEPS, 'fields': {k: v[1:] for k, v in F.items()}, 'pack': PACK}
    try:  # the newest satellite cloud picture; the forecast clouds stand in if it is missing
        q = urllib.request.Request(CLOUDS, headers={'User-Agent': 'meridian-weather-build'})
        with urllib.request.urlopen(q, timeout=60) as r:
            raw = r.read()
        Image.open(io.BytesIO(raw)).convert('L').save(OUT / 'clouds.webp', quality=74, method=5)
        meta['clouds'] = f'{dt.datetime.now(dt.timezone.utc):%Y-%m-%dT%H:%M:%SZ}'
    except Exception as e:
        print('no satellite picture:', e)
    try:  # orbits of the brightest satellites and the space stations, from CelesTrak
        sats = {}
        for group in ('stations', 'visual'):
            l = [x.rstrip() for x in get(f'https://celestrak.org/NORAD/elements/gp.php?GROUP={group}&FORMAT=tle').decode().splitlines() if x.strip()]
            for i in range(0, len(l) - 2, 3):
                if l[i + 1].startswith('1 ') and l[i + 2].startswith('2 '):
                    sats.setdefault(l[i + 1][2:7], l[i:i + 3])
        if len(sats) > 20:
            (OUT / 'sats.txt').write_text('\n'.join('\n'.join(v) for v in sats.values()) + '\n', newline='\n')
    except Exception as e:
        print('no satellites:', e)
    (OUT / 'meta.json').write_text(json.dumps(meta))
    print(sum(f.stat().st_size for f in OUT.iterdir()) // 1024, 'kB')
