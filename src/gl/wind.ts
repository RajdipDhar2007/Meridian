/** Streaks that ride the forecast wind. */
import * as THREE from 'three';
import type { Field, Forecast } from '../data/gfs';
const TAIL = 14, D = Math.PI / 180;
export class Wind {
  mesh: THREE.LineSegments; n: number; private la: Float32Array; private lo: Float32Array; private life: Float32Array; private hist: Float32Array; private pos: THREE.BufferAttribute; private col: THREE.BufferAttribute; private g = { u: new Float32Array(360 * 181), v: new Float32Array(360 * 181), key: '' }; on = false; private head = 0; private acc = 0; private fast = 25; private tint = new THREE.Color('#fff'); mat: THREE.ShaderMaterial;
  constructor(n: number) {
    this.n = n; this.la = new Float32Array(n); this.lo = new Float32Array(n); this.life = new Float32Array(n); this.hist = new Float32Array(n * TAIL * 3); const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * (TAIL - 1) * 6), 3); this.col = new THREE.BufferAttribute(new Float32Array(n * (TAIL - 1) * 2), 1); this.pos.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('a', this.col);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: this.tint }, k: { value: 1 } }, vertexShader: 'attribute float a;varying float o;void main(){o=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float o;uniform vec3 tint;uniform float k;void main(){gl_FragColor=vec4(tint,o*k);}' });
    this.mesh = new THREE.LineSegments(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; for (let i = 0; i < n; i++) this.born(i, Math.random() * 90);
  }
  private born(i: number, life = 50 + Math.random() * 60) { this.la[i] = Math.asin(Math.random() * 1.96 - 0.98) / D; this.lo[i] = Math.random() * 360 - 180; this.life[i] = life; const p = this.xyz(i); for (let t = 0; t < TAIL; t++) this.hist.set(p, (i * TAIL + t) * 3); }
  private xyz(i: number) { const a = this.la[i] * D, o = this.lo[i] * D, r = 1.0062; return [r * Math.cos(a) * Math.cos(o), r * Math.sin(a), -r * Math.cos(a) * Math.sin(o)]; }
  /** Rebuild the wind grid for a moment. Returns false while the forecast is still loading. */
  field(f: Forecast, lvl: '10' | '850' | '500' | '250', ms: number) { const { a, b, k } = f.at(ms), key = `${lvl}${a}${b}${k.toFixed(2)}`; if (this.g.key === key) return true; const U = `u${lvl}` as Field, V = `v${lvl}` as Field, p = f.packOf(U), A = f.have(p, a), B = f.have(p, b); if (!A || !B) return false; const su = f.slot(U), sv = f.slot(V), [lo, hi] = f.meta.fields[U], s = (hi - lo) / 255; for (let i = 0; i < this.g.u.length; i++) { this.g.u[i] = lo + s * (A.data[i * 4 + su] * (1 - k) + B.data[i * 4 + su] * k); this.g.v[i] = lo + s * (A.data[i * 4 + sv] * (1 - k) + B.data[i * 4 + sv] * k); } this.g.key = key; this.fast = lvl === '250' ? 60 : lvl === '500' ? 40 : 18; return true; }
  private at(la: number, lo: number) { const x = ((lo + 540) % 360), y = Math.min(179.99, 90 - la), i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, a = j * 360 + i % 360, b = j * 360 + (i + 1) % 360, m = (g: Float32Array) => (g[a] * (1 - fx) + g[b] * fx) * (1 - fy) + (g[a + 360] * (1 - fx) + g[b + 360] * fx) * fy; return [m(this.g.u), m(this.g.v)]; }
  tick(dt: number, near: number) {
    this.mesh.visible = this.on && !!this.g.key; if (!this.mesh.visible) return; this.acc += dt; if (this.acc < 1 / 45) return; const h = Math.min(0.05, this.acc); this.acc = 0; this.head = (this.head + 1) % TAIL; const P = this.pos.array as Float32Array, C = this.col.array as Float32Array, sp = 26 / this.fast * 0.45 * near;
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= h * 30; const [u, v] = this.at(this.la[i], this.lo[i]), w = Math.hypot(u, v); if (this.life[i] <= 0 || Math.abs(this.la[i]) > 86) this.born(i); else { this.la[i] += v * h * sp; this.lo[i] = ((this.lo[i] + u * h * sp / Math.cos(this.la[i] * D) + 540) % 360) - 180; }
      this.hist.set(this.xyz(i), (i * TAIL + this.head) * 3); const fade = Math.min(1, this.life[i] / 12) * Math.min(1, 0.22 + w / this.fast);
      for (let t = 0; t < TAIL - 1; t++) { const a = ((this.head - t + TAIL) % TAIL + i * TAIL) * 3, b = ((this.head - t - 1 + TAIL * 2) % TAIL + i * TAIL) * 3, o = (i * (TAIL - 1) + t) * 6, q = (i * (TAIL - 1) + t) * 2; for (let c = 0; c < 3; c++) { P[o + c] = this.hist[a + c]; P[o + 3 + c] = this.hist[b + c]; } C[q] = fade * (1 - t / (TAIL - 1)); C[q + 1] = fade * (1 - (t + 1) / (TAIL - 1)); }
    } this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}
