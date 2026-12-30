/** Shared by everything seen from the balloon. World axes: x east, y up, z south, in kilometres, with the place at the origin. */
export const AIRLIB = /* glsl */`
precision highp float;precision highp sampler3D;
uniform vec3 cam,sunD,moonD,sunC,moonC,skyC,fogC;uniform sampler2D lut;uniform sampler3D noise;uniform float sunK,moonK,haze,time,wind,snow,px,lamps,flash,low,mid,high;uniform vec4 fog,deck;uniform vec2 drift;
/* fog.x per km, fog.y its scale height, fog.z height of the ground. deck: low base, low top, mid base, mid top, in km above sea level */
float fogT(vec3 o,vec3 d,float l){float a=max(0.,o.y-fog.z)/fog.y,s=d.y/fog.y,k=abs(s*l)<.001?l:(1.-exp(-clamp(s*l,-60.,60.)))/s;return exp(-min(60.,fog.x*exp(-a)*max(0.,k)));}
vec3 sky(vec3 d){float e=asin(clamp(d.y,-1.,1.))/1.5707963;return texture(lut,vec2(atan(d.z,d.x)/6.2831853+.5,.5+.5*sign(e)*sqrt(abs(e)))).rgb;}
vec3 fogCol(vec3 d){return mix(fogC,sky(normalize(vec3(d.x,.012,d.z))),exp(-fog.x*.9)*(1.-.92*low*low*step(cam.y,deck.y)));}
float remap(float v,float a,float b){return clamp((v-a)/(b-a),0.,1.);}
float cum(vec3 p,float h,float cv,float fine){vec3 q=vec3(p.xz+drift,p.y).xzy;vec4 n=texture(noise,q*vec3(.115,.15,.115));float big=texture(noise,q*.021+.37).b;float c=clamp(cv*1.12+(big-.5)*.7*cv*(1.-cv)*2.4,0.,1.);float grad=smoothstep(0.,.13,h)*smoothstep(1.,mix(.35,.8,cv),h);float d=remap(n.r*mix(.94,1.,grad),1.-c*.88,1.-c*.88+.42)*grad;if(d<=0.)return 0.;float w=texture(noise,q*vec3(.47,.52,.47)+vec3(0.,time*.0012,0.)).g*.65+texture(noise,q*1.43).g*.35*fine;return clamp(d-(1.-w)*.42*(1.-d*.65),0.,1.);}
float alto(vec3 p,float h,float cv){vec3 q=vec3(p.xz+drift*1.4,p.y*1.4).xzy;vec4 n=texture(noise,q*vec3(.09,.2,.09)+.51);float big=texture(noise,q*vec3(.013,.02,.013)+.1).b;float c=clamp(cv+(big-.5)*.8*cv*(1.-cv)*2.,0.,1.);return remap(n.r*.6+n.g*.4,1.-c*.85,1.45-c*.6)*smoothstep(0.,.3,h)*smoothstep(1.,.6,h)*.55;}
float shadowAt(vec3 p){if(sunD.y<.02)return 1.-low*.6;float s=1.;if(low>.02&&p.y<deck.x){vec3 q=p+sunD*((mix(deck.x,deck.y,.35)-p.y)/max(.08,sunD.y));s=1.-.86*smoothstep(0.,.22,cum(q,.35,low,0.));}return s*(1.-.5*mid)*(1.-.25*high);}
`;
