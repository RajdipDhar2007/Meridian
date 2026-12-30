/** The real night sky: 9096 stars from the Yale Bright Star Catalogue in their true places, sizes and colours, with the Milky Way behind them. */
import * as THREE from 'three';
import { toVec } from '../sky/astro';
const B = import.meta.env.BASE_URL;
export interface Figures { lines: [number, number][][]; names: [string, number, number][] }
/** Colour of a star from its blue-minus-visual index. */
function tint(bv: number) { const t = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)) / 100, c = (v: number) => Math.max(0, Math.min(255, v)) / 255, r = t <= 66 ? 1 : c(329.7 * (t - 60) ** -0.1332), g = t <= 66 ? c(99.47 * Math.log(t) - 161.1) : c(288.1 * (t - 60) ** -0.0755), b = t >= 66 ? 1 : t <= 19 ? 0 : c(138.5 * Math.log(t - 10) - 305); return [r * 0.55 + 0.45, g * 0.55 + 0.45, b * 0.55 + 0.45]; }
export class Stars {
  group = new THREE.Group(); figures = new THREE.Group(); private mat: THREE.ShaderMaterial; private milky: THREE.ShaderMaterial; names: Figures['names'] = [];
  constructor(radius: number) {
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, px: { value: 1 }, time: { value: 0 }, tw: { value: 0 } }, vertexShader: 'attribute float mag;attribute vec3 col;varying vec3 c;uniform float k,px,time,tw;void main(){float f=pow(10.,-.4*(mag-1.2));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;gl_PointSize=px*clamp(1.6+1.7*sqrt(f),1.7,7.);float w=1.+tw*.35*sin(time*(5.+mod(position.x*97.,5.))+position.z*50.);c=col*k*w*clamp(pow(f,.62),.05,4.);}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*exp(-d*d*3.5),1.);}' });
    this.milky = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: null }, k: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}', fragmentShader: 'uniform sampler2D map;uniform float k;varying vec3 d;void main(){vec3 n=normalize(d);float ra=atan(-n.z,n.x);vec2 u=vec2(.5-ra/6.2831853,asin(clamp(n.y,-1.,1.))/3.14159265+.5);vec3 c=textureGrad(map,vec2(fract(u.x),u.y),vec2(.0005,0.),vec2(0.,.001)).rgb;gl_FragColor=vec4(c*c*k,1.);}' });
    const s = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), this.milky); s.frustumCulled = false; this.group.add(s, this.figures); this.figures.visible = false; void this.load(radius);
  }
  private async load(r: number) {
    new THREE.TextureLoader().load(`${B}sky/milky.webp`, (t) => { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.milky.uniforms.map.value = t; });
    const b = new DataView(await (await fetch(`${B}sky/stars.bin`)).arrayBuffer()), n = b.byteLength / 8, p = new Float32Array(n * 3), m = new Float32Array(n), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = toVec(b.getInt16(i * 8 + 2, true) / 32767 * 90, b.getUint16(i * 8, true) / 65535 * 360); p.set(v.map((x) => x * r * 0.98), i * 3); m[i] = b.getInt16(i * 8 + 4, true) / 1000; c.set(tint(b.getInt16(i * 8 + 6, true) / 1000), i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('mag', new THREE.BufferAttribute(m, 1)); g.setAttribute('col', new THREE.BufferAttribute(c, 3)); const P = new THREE.Points(g, this.mat); P.frustumCulled = false; this.group.add(P);
    const f = await (await fetch(`${B}sky/figures.json`)).json() as Figures, L: number[] = []; for (const l of f.lines) for (let i = 1; i < l.length; i++) { const a = new THREE.Vector3(...toVec(l[i - 1][1], l[i - 1][0])), z = new THREE.Vector3(...toVec(l[i][1], l[i][0])), d = z.clone().sub(a).multiplyScalar(0.12); a.add(d); z.sub(d); L.push(...a.multiplyScalar(r * 0.97), ...z.multiplyScalar(r * 0.97)); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const ln = new THREE.LineSegments(q, new THREE.LineBasicMaterial({ color: '#9cc4ff', transparent: true, opacity: 0.42, depthWrite: false })); ln.frustumCulled = false; this.figures.add(ln); this.names = f.names;
  }
  set(k: number, px: number, time: number, twinkle: number) { const u = this.mat.uniforms; u.k.value = k; u.px.value = px; u.time.value = time; u.tw.value = twinkle; this.milky.uniforms.k.value = k * 0.045; this.group.visible = k > 0.002; }
}
