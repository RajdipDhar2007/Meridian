/** Sunlight through real air: Rayleigh scattering (the blue), haze, and ozone. Distances in kilometres. The same numbers run on the graphics card and here. */
import * as THREE from 'three';
export const R = 6371, TOP = 6451;
export const ATMOS = /* glsl */`
const float R=6371.,TOP=6451.; const vec3 BR=vec3(5.8e-3,13.56e-3,33.1e-3), BO=vec3(.65e-3,1.881e-3,.085e-3);
vec2 hitS(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 dens(float h,float hz){h=max(h,0.);return vec3(exp(-h/8.),hz*exp(-h/1.2),max(0.,1.-abs(h-25.)/15.));}
vec3 ext(vec3 q){return BR*q.x+4.4e-3*q.y+BO*q.z;}
vec3 toSun(vec3 p,vec3 s,float hz){float b=dot(p,s),r=length(p);if(b<0.&&r*r-b*b<R*R*.9985)return vec3(0.);float t=hitS(p,s,TOP).y/6.;vec3 q=vec3(0.);for(int i=0;i<6;i++)q+=dens(length(p+s*t*(float(i)+.5))-R,hz);vec3 T=exp(-ext(q*t));float m=b<0.?sqrt(max(0.,r*r-b*b))-R:99.;return T*smoothstep(-6.,2.,m);}
/* light gathered along a ray; T is how much of what lies behind still gets through */
vec3 scatter(vec3 o,vec3 d,float far,vec3 s,float hz,int n,out vec3 T){vec2 a=hitS(o,d,TOP);T=vec3(1.);float t0=max(a.x,0.),t1=min(a.y,far);if(t1<=t0)return vec3(0.);float mu=dot(d,s),pr=.0597*(1.+mu*mu),g=.78,pm=.1194*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));vec3 L=vec3(0.),q=vec3(0.);float pt=t0;
for(int i=0;i<n;i++){float e=(float(i)+1.)/float(n);float t=t0+(t1-t0)*e*e,dt=t-pt;vec3 p=o+d*(pt+dt*.5);pt=t;vec3 k=dens(length(p)-R,hz);vec3 dq=ext(k)*dt,A=exp(-q-dq*.5);vec3 S=toSun(p,s,hz);L+=A*dt*(S*(BR*k.x*pr+4e-3*k.y*pm)+(BR*k.x+4e-3*k.y)*.0796*.55*max(S,vec3(.0))*smoothstep(-.2,.3,dot(normalize(p),s))+(BR*k.x+3e-3*k.y)*.006*smoothstep(-.32,.05,dot(normalize(p),s)));q+=dq;}
T=exp(-q);return L;}
`;
type C = [number, number, number]; const BR: C = [5.8e-3, 13.56e-3, 33.1e-3], BO: C = [0.65e-3, 1.881e-3, 0.085e-3];
const dens = (h: number, hz: number): C => { h = Math.max(0, h); return [Math.exp(-h / 8), hz * Math.exp(-h / 1.2), Math.max(0, 1 - Math.abs(h - 25) / 15)]; }, ext = (q: C, i: number) => BR[i] * q[0] + 4.4e-3 * q[1] + BO[i] * q[2];
/** Colour of direct sunlight that reaches a height (km) with the sun at a given sine of elevation. */
export function sunLight(h: number, mu: number, hz = 1): THREE.Color { const p = [0, R + h, 0], s = [Math.sqrt(Math.max(0, 1 - mu * mu)), mu, 0], b = p[1] * mu; if (mu < 0 && p[1] * Math.sqrt(1 - mu * mu) < R - 0.5) return new THREE.Color(0, 0, 0); const t = (-b + Math.sqrt(b * b - p[1] * p[1] + TOP * TOP)) / 24, q: C = [0, 0, 0]; for (let i = 0; i < 24; i++) { const k = dens(Math.hypot(p[0] + s[0] * t * (i + 0.5), p[1] + s[1] * t * (i + 0.5)) - R, hz); q[0] += k[0] * t; q[1] += k[1] * t; q[2] += k[2] * t; } const f = Math.min(1, Math.max(0, (mu + 0.02) / 0.03)), o = [0, 1, 2].map((i) => Math.exp(-ext(q, i)) * (h > 1 ? 1 : f)); return new THREE.Color(o[0], o[1], o[2]); }
/** Light from the whole sky on a flat surface, roughly: enough to light the balloon and the ground. */
export function skyLight(mu: number): THREE.Color { const d = Math.max(0, Math.min(1, (mu + 0.12) / 0.5)), dusk = Math.max(0, 1 - Math.abs(mu + 0.02) / 0.2); return new THREE.Color(0.02 + 0.24 * d + 0.05 * dusk, 0.03 + 0.36 * d + 0.03 * dusk, 0.06 + 0.58 * d + 0.06 * dusk).multiplyScalar(mu < -0.12 ? Math.max(0.05, 1 + (mu + 0.12) * 6) : 1); }
/** Eyes and cameras open up in the dark. */
export const exposure = (mu: number) => { const k = Math.max(0, Math.min(1, (0.16 - mu) / 0.42)); return 1 + 5 * k * k; };
export const quad = (frag: string, uniforms: Record<string, THREE.IUniform>, more: Partial<THREE.ShaderMaterialParameters> = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: frag, depthTest: false, depthWrite: false, ...more });
