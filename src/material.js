// 著色器。頂點位置先由 warp 算進貼圖（格子變形＋指頭凹陷），毛、陰影、點選都直接讀那張貼圖
import * as THREE from 'three';
export const U = { // 全部材質共用
  uP: { value: null }, uNrm: { value: null }, uNap: { value: null }, uRot: { value: new THREE.Matrix3() }, uLen: { value: 1 }, uEye: { value: new THREE.Vector3() }, uSeed: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) },
  uL: { value: new THREE.Vector3(-0.42, 0.72, 0.55).normalize() }, uKey: { value: new THREE.Color() }, uFill: { value: new THREE.Color() }, uFillD: { value: new THREE.Vector3(0.8, 0.25, 0.5).normalize() }, uRim: { value: new THREE.Color() }, uRimD: { value: new THREE.Vector3(0.45, 0.5, -0.8).normalize() }, uSky: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uBg: { value: new THREE.Color() }, uSoft: { value: 1 },
  uSh: { value: null }, uLit: { value: null }, uShM: { value: new THREE.Matrix4() }, uBall: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -50, 0, 1)) },
};
const mat = (o) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, ...o, vertexShader: 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n' + o.vertexShader, fragmentShader: 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n' + o.fragmentShader });
const VTX = `uniform mat4 viewMatrix,projectionMatrix;uniform sampler2D uP,uNrm,uNap,uLit;uniform mat3 uRot;uniform int uBase;
ivec2 vid(int i){i+=uBase;return ivec2(i&511,i>>9);}\n`;

/** 變形：棉花格子（三次 B 樣條，平滑）＋指頭凹陷 */
export function warpMat(rest, restN, soft) {
  const [a, b, c] = soft.n; return mat({ depthTest: false, depthWrite: false, uniforms: { uRest: { value: rest }, uRestN: { value: restN }, uD: { value: null }, uO: { value: new THREE.Vector3(...soft.o) }, uH: { value: soft.h }, uDim: { value: new THREE.Vector3(a, b, c) }, uRot: U.uRot, uT: { value: new THREE.Vector3() }, uC0: { value: new THREE.Vector3(...soft.c0) }, uF: { value: new THREE.Vector4(0, 0, 0, 1) }, uFd: { value: new THREE.Vector3() } },
    vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D uRest,uRestN;uniform sampler3D uD;uniform vec3 uO,uDim,uT,uC0,uFd;uniform vec4 uF;uniform float uH;uniform mat3 uRot;layout(location=0) out vec4 oP;layout(location=1) out vec4 oN;
vec3 disp(vec3 p){vec3 g=(p-uO)/uH,i=floor(g),f=g-i,q=1.-f,w0=q*q*q/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3,a=(i+.5-1.+w1/s0)/uDim,b=(i+.5+1.+w3/s1)/uDim;
#define T(x,y,z) texture(uD,vec3(x,y,z)).xyz
return mix(mix(mix(T(a.x,a.y,a.z),T(b.x,a.y,a.z),s1.x),mix(T(a.x,b.y,a.z),T(b.x,b.y,a.z),s1.x),s1.y),mix(mix(T(a.x,a.y,b.z),T(b.x,a.y,b.z),s1.x),mix(T(a.x,b.y,b.z),T(b.x,b.y,b.z),s1.x),s1.y),s1.z);}
vec3 def(vec3 p){vec3 d=p-uF.xyz;return p+disp(p)+uFd*exp(-dot(d,d)/(uF.w*uF.w));}
void main(){ivec2 k=ivec2(gl_FragCoord.xy);vec4 r=texelFetch(uRest,k,0);vec3 n=texelFetch(uRestN,k,0).xyz,t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),b=cross(n,t);float e=.12;
vec3 p=def(r.xyz),dt=(def(r.xyz+t*e)-def(r.xyz-t*e))/(2.*e),db=(def(r.xyz+b*e)-def(r.xyz-b*e))/(2.*e),m=cross(dt,db);float ar=length(m);m=ar>1e-5?m/ar:n;if(dot(m,n)<-.4)m=n;
oP=vec4(uRot*(p-uC0)+uT,r.w);oN=vec4(uRot*m,clamp(ar,.3,1.6));}` });
}
/** 深度（給陰影）與點選 */
export const depthMat = (base, puff) => mat({ uniforms: { uP: U.uP, uNrm: U.uNrm, uNap: U.uNap, uRot: U.uRot, uBase: { value: base }, uPuff: { value: puff } }, vertexShader: VTX + 'uniform float uPuff;void main(){ivec2 k=vid(gl_VertexID);gl_Position=projectionMatrix*viewMatrix*vec4(texelFetch(uP,k,0).xyz+texelFetch(uNrm,k,0).xyz*uPuff,1.);}', fragmentShader: 'out vec4 o;void main(){o=vec4(1.);}' });
export const pickMat = (base, id, puff) => mat({ uniforms: { uP: U.uP, uNrm: U.uNrm, uNap: U.uNap, uRot: U.uRot, uBase: { value: base }, uPuff: { value: puff }, uId: { value: id } }, vertexShader: VTX + 'in vec3 position;uniform float uPuff;out vec3 v;void main(){ivec2 k=vid(gl_VertexID);v=position;gl_Position=projectionMatrix*viewMatrix*vec4(texelFetch(uP,k,0).xyz+texelFetch(uNrm,k,0).xyz*uPuff,1.);}', fragmentShader: 'in vec3 v;uniform float uId;out vec4 o;void main(){o=vec4(v,uId);}' });

const LIGHT = `uniform vec3 uL,uKey,uFill,uFillD,uRim,uRimD,uSky,uGnd,uEye;uniform float uSeed,uSoft;uniform highp sampler2D uSh;uniform mat4 uShM;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))+uSeed*.61803));}
float shadow(vec3 p,vec3 n,int N,float bias){vec3 s=(uShM*vec4(p+n*bias,1.)).xyz;if(any(greaterThan(abs(s.xy-.5),vec2(.499))))return 1.;float a=ign(gl_FragCoord.xy)*6.2831,bl=0.,c=0.;
for(int i=0;i<N;i++){float r=sqrt((float(i)+.5)/float(N))*.045*uSoft,t=a+float(i)*2.39996;float d=textureLod(uSh,s.xy+r*vec2(cos(t),sin(t)),0.).r;if(d<s.z-.0015){bl+=d;c+=1.;}}
if(c<.5)return 1.;float w=clamp((s.z-bl/c)*.62*uSoft,.0012,.045);float l=0.;for(int i=0;i<N;i++){float r=sqrt((float(i)+.5)/float(N))*w,t=a+1.+float(i)*2.39996;l+=step(s.z-.001-r*.25,textureLod(uSh,s.xy+r*vec2(cos(t),sin(t)),0.).r);}return l/float(N);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}\n`;
const LU = ['uL', 'uKey', 'uFill', 'uFillD', 'uRim', 'uRimD', 'uSky', 'uGnd', 'uEye', 'uSeed', 'uSoft', 'uSh', 'uShM', 'uP', 'uNrm', 'uNap', 'uRot', 'uLen', 'uLit'], share = (L) => Object.fromEntries(L.map((k) => [k, U[k]]));

/** 每個頂點先算好受光比例，毛層直接內插（毛層很多，不能每個像素都查陰影） */
export const litMat = () => mat({ depthTest: false, depthWrite: false, uniforms: share(LU), vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LIGHT.replace('float a=ign(gl_FragCoord.xy)*6.2831', 'float a=uSeed*2.39996') + 'uniform sampler2D uP,uNrm;out vec4 o;void main(){ivec2 k=ivec2(gl_FragCoord.xy);vec3 n=texelFetch(uNrm,k,0).xyz;o=vec4(dot(n,uL)>-.4?shadow(texelFetch(uP,k,0).xyz,n,28,.16):0.);}' });
/** 絨毛：由外往內一層層畫，每層只留下還活著的纖維截面；最裡層是布底、車縫、刺繡 */
export function furMat(q, layers, decal, base) {
  const f = q.fab; return mat({ alphaToCoverage: !base, uniforms: { ...share(LU), uBase: { value: q.base }, uN: layers, uFur: { value: new THREE.Vector4(f.len, f.dens, f.sheen, 0) }, uCol: { value: new THREE.Color(q.color) }, uThr: { value: new THREE.Color(q.thread ?? '#fff') }, uCol2: { value: new THREE.Color(q.color2 ?? q.color) }, uKind: { value: new THREE.Vector2(q.seamType ?? 0, q.weave ?? f.weave) }, uDec: { value: decal ? decal.rect : new THREE.Vector4() }, uDC: { value: decal?.c ?? null }, uDD: { value: decal?.d ?? null } }, defines: { ...(decal && { DECAL: 1 }), ...(base && { BASE: 1 }) },
    vertexShader: VTX + `in vec3 position;in vec3 normal;in vec2 seam;in float mark;uniform float uN,uLen;uniform vec4 uFur;out vec3 vR,vN,vRN,vW,vNap;out vec2 vS;out float vM;out float vH,vAO,vAr,vSh;
void main(){ivec2 k=vid(gl_VertexID);vec4 P=texelFetch(uP,k,0),N=texelFetch(uNrm,k,0);vec3 nap=texelFetch(uNap,k,0).xyz;
#ifdef BASE
float h=0.;
#else
float h=(uN-1.-float(gl_InstanceID))/(uN-1.);
#endif
vSh=texelFetch(uLit,k,0).r;
vNap=uRot*nap;vNap-=N.xyz*dot(vNap,N.xyz);float l=min(length(vNap),.92),len=uFur.x*uLen;vec3 p=P.xyz+(N.xyz*h*sqrt(1.-l*l*h)+vNap*h*h*1.15)*len;
vR=position;vRN=normal;vN=N.xyz;vS=seam;vM=mark;vH=h;vAO=P.w;vAr=N.w;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: LIGHT + `in vec3 vR,vN,vRN,vW,vNap;in vec2 vS;in float vM;in float vH,vAO,vAr,vSh;uniform float uN,uLen;uniform vec4 uFur,uDec;uniform vec3 uCol,uCol2,uThr;uniform vec2 uKind;uniform sampler2D uDC,uDD;uniform mat3 uRot;out vec4 o;
vec3 bump(vec3 n,float h){vec3 a=dFdx(vW),b=dFdy(vW),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vW),rn=normalize(vRN);if(!gl_FrontFacing&&vH>0.)discard;
float d=vS.x,groove=uKind.x>0.?exp(-d*d/.0064):0.,top=0.,mw=fwidth(vM)*.7+.012;vec3 col=mix(uCol2,uCol,smoothstep(-mw,mw,vM));float al=1.,fur=1.;
if(uKind.x>1.5){groove=0.;float s=fract(vS.y/.3);top=smoothstep(.055,.035,abs(d))*smoothstep(.0,.05,s)*smoothstep(.72,.66,s);fur=1.-smoothstep(.09,.04,abs(d));}
vec4 em=vec4(0);vec2 uv=vec2(0);
#ifdef DECAL
if(rn.z>.12){uv=(vR.xy-uDec.xy)/uDec.zw;if(all(greaterThan(uv,vec2(0)))&&all(lessThan(uv,vec2(1))))em=texture(uDC,uv);}
#endif
const mat3 RT=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);vec3 q=RT*vR*uFur.y,c=floor(q),j=h33(c);float px=length(fwidth(q))*.6,fade=smoothstep(.55,1.5,px),L1=.5+.5*j.z;
if(uKind.y>2.5){vec2 g=abs(fract(vec2(vR.x+vR.y,vR.y-vR.x)*1.7)-.5);if(vH>0.)col*=1.-.62*smoothstep(.05,.03,min(g.x,g.y));}
if(vH>0.){ if(em.a>.35||top>.3||vH>1.-groove*.95||vH>fur+.05)discard;
 vec3 e=q-c-.5-(j-.5)*.34;vec3 rq=RT*rn;e-=rq*dot(e,rq);float r=.47*sqrt(max(1.-vH/L1,0.)),a=smoothstep(r+px*.5,r-px*.5-.02,length(e))*step(vH,L1),m=pow(1.-vH,1.25)*.62;al=mix(a,m,fade);al*=smoothstep(1.02,.9,vH)*.999;if(al<.04)discard; }
vec3 rt=normalize(h33(c+7.)-.5);vec3 T=normalize(N*(1.-.35*vH)+vNap*(.35+1.5*vH)+rt*.42);
float var=mix(.92+.16*j.x,1.,fade*.7);col*=var*mix(.9,1.06,vH);col=mix(col*col*1.05,col,mix(.75,1.,vH));
vec3 n=N;float sp=.05*uFur.z,ani=1.,H=0.;

#ifdef BASE
{
 if(uKind.y>.5||uFur.x<.05){vec3 a=abs(rn);vec2 w=a.z>a.x&&a.z>a.y?vR.xy:a.x>a.y?vR.zy:vR.xz;float k=uKind.y>1.5&&uKind.y<2.5?sin(w.x*66.)*(.6+.4*sin(w.y*80.+3.1416*step(0.,sin(w.x*33.)))):sin((w.x+w.y)*62.)*.7+.3*sin((w.x-w.y)*120.);float vis=1.-smoothstep(.25,1.3,length(fwidth(w))*62.);H+=k*.0035*vis;col*=1.+.10*k*vis;}
 if(uKind.y>2.5){vec2 g=abs(fract(vec2(vR.x+vR.y,vR.y-vR.x)*1.7)-.5);float l=smoothstep(.05,.03,min(g.x,g.y));col*=1.-.62*l;H-=.006*l;}
 if(groove>.0){H-=groove*.05;col*=1.-.55*groove;}
 if(uKind.x>.5&&uKind.x<1.5)H+=.012*sin(vS.y*21.)*exp(-abs(d)/.16)*(1.-groove);
 if(uKind.x>1.5){H-=.05*exp(-d*d/.012);H+=top*.05+.012*sin(vS.y*20.9)*exp(-abs(d)/.2);col=mix(col*(1.-.35*exp(-d*d/.008)),uThr*(.8+.2*sin(vS.y*160.+d*90.)),top);sp=mix(sp,.18,top);}
 #ifdef DECAL
 if(em.a>.01){vec4 D=texture(uDD,uv);float puff=textureLod(uDC,uv,4.).a;H+=(D.r*.016+smoothstep(.2,1.,puff)*.05)*em.a;col=em.rgb+col*(1.-em.a);col*=mix(.62,1.,mix(1.,D.r,em.a))*mix(1.,.72+.28*smoothstep(.25,.85,puff),em.a);float an=D.g*3.14159;vec2 dd=vec2(cos(an),-sin(an));T=normalize(mix(T,normalize(uRot*vec3(dd,0)),em.a));sp=mix(sp,.34*(.25+D.r)*(.22+1.1*dot(em.rgb,vec3(.33))),em.a);ani=mix(1.,.0,em.a);}
 else{col*=1.-.5*smoothstep(.0,.6,textureLod(uDC,uv,3.5).a)*step(.12,rn.z);}
 vec2 bl=(vec2(abs(vR.x+.03),vR.y)-vec2(2.92,10.02))/vec2(.62,.42);col*=mix(vec3(1),vec3(1.,.70,.68),BLUSH*exp(-dot(bl,bl))*step(0.,rn.z)*(1.-em.a));
 #endif
 n=bump(N,H);}
#elif defined(DECAL)
{vec2 bl=(vec2(abs(vR.x+.03),vR.y)-vec2(2.92,10.02))/vec2(.62,.42);col*=mix(vec3(1),vec3(1.,.70,.68),BLUSH*exp(-dot(bl,bl))*step(0.,rn.z));}
#endif
float ao=vAO*mix(1.,clamp(vAr*1.1,.55,1.),.8),occ=mix(.62,1.,pow(vH,.8));if(uFur.x<.03)occ=1.;occ=mix(occ,1.,max(em.a,top)*step(vH,0.));occ*=1.-.35*groove;
float nl=dot(n,uL),sh=vSh,NV=clamp(dot(N,V),0.,1.);
float tl=dot(T,uL),kd=mix(1.,sqrt(max(1.-tl*tl,0.)),.45*ani),dif=clamp((nl+.28)/1.28,0.,1.);dif*=dif*.35+.65;
vec3 Hh=normalize(uL+V);float th=dot(T,Hh),ks=pow(sqrt(max(1.-th*th,0.)),mix(48.,14.,ani));
vec3 key=uKey*sh*occ,lit=col*key*dif*kd*1.18+key*ks*sp*clamp(nl*2.+.4,0.,1.)*mix(vec3(1),col,.5);
float fl=clamp((dot(n,uFillD)+.4)/1.4,0.,1.);lit+=col*uFill*fl*ao*occ;
float rl=clamp((dot(N,uRimD)+.25)/1.25,0.,1.),gr=pow(1.-NV,2.6);lit+=uRim*rl*ao*occ*(col*.7+gr*uFur.z*(col*.8+.08)*1.6);
lit+=col*uKey*(1.-sh)*vec3(.085,.034,.026)*ao;vec3 amb=mix(uGnd,uSky,n.y*.5+.5);float a2=ao*occ;lit+=col*amb*a2*(1.+.35*(1.-a2)*col);
lit+=(col*.75+.05)*gr*uFur.z*.55*(amb+key*.35)*ao*mix(.5,1.,vH);
lit*=clamp(1.-(.46*dot(vNap,uL)+.34*dot(vNap,V))*min(uFur.x*9.,1.)*(1.-em.a),.45,1.6);
o=vec4(lit,al);}`.replace(/BLUSH/g, q.decal === 'face' ? '1.' : '0.') });
}
/** 邊緣翹出來的零星細毛 */
export function wispMat() {
  return mat({ alphaToCoverage: true, side: THREE.DoubleSide, uniforms: { ...share(LU), uPx: U.uPx, uBase: { value: 0 } }, vertexShader: VTX + `uniform vec3 uEye;uniform vec2 uPx;uniform float uLen;in vec3 position;in vec4 iA;in vec4 iB;out vec3 vC,vN,vT,vW;out float vA,vAO,vK,vSh;
void main(){int i=int(iA.x);ivec2 k=vid(i);vSh=texelFetch(uLit,k,0).r;vec4 P=texelFetch(uP,k,0),N4=texelFetch(uNrm,k,0);vec3 N=N4.xyz,np=uRot*texelFetch(uNap,k,0).xyz,t=normalize(abs(N.y)<.9?cross(N,vec3(0,1,0)):cross(N,vec3(1,0,0))),b=cross(N,t);float a=iA.y*6.2831,s=position.y,L=iA.z*mix(.6,1.,uLen*.7);vec3 dir=t*cos(a)+b*sin(a),r=P.xyz+dir*iA.w*.12;
vec3 D=normalize(N+dir*.55*iB.w+np*.7),C=cos(a*3.)*t+sin(a*3.)*b;vec3 p=r+D*s*L+C*L*.45*s*s*iB.w-vec3(0,.12,0)*L*s*s;vec3 T=normalize(D*L+C*L*.9*s*iB.w);
vec3 V=normalize(uEye-p),S=normalize(cross(T,V));float d=length(uEye-p),w=.0045*(1.-s*.7),m=uPx.x*d*.55;vA=min(1.,w/m)*smoothstep(1.,.75,s);p+=S*position.x*max(w,m);
vC=iB.rgb;vN=N;vT=T;vW=p;vAO=P.w;vK=s;vA*=smoothstep(.75,.25,abs(dot(N,V)));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(vA<.02)gl_Position=vec4(2,2,2,1);}`,
    fragmentShader: LIGHT + `in vec3 vC,vN,vT,vW;in float vA,vAO,vK,vSh;out vec4 o;void main(){vec3 V=normalize(uEye-vW);float a=vA*1.25;if(a<ign(gl_FragCoord.xy+17.)*.5)discard;float sh=vSh,tl=dot(vT,uL),tr=dot(vT,uRimD);vec3 c=mix(vC,vec3(dot(vC,vec3(.33)))+.02,.15)*1.05+.01;vec3 l=c*(uKey*sh*sqrt(max(1.-tl*tl,0.))*.75+uFill*.6+uRim*sqrt(max(1.-tr*tr,0.))*1.1+mix(uGnd,uSky,vN.y*.5+.5))*mix(vAO,1.,vK*.5);o=vec4(l,clamp(a,0.,1.));}` });
}
/** 棚拍地面：無縫背景＋柔影＋接觸陰影 */
export const floorMat = () => mat({ side: THREE.DoubleSide, uniforms: { ...share(LU), uBg: U.uBg, uBall: U.uBall }, vertexShader: 'uniform mat4 viewMatrix,projectionMatrix;in vec3 position;out vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader: LIGHT + `uniform vec3 uBg;uniform vec4 uBall[12];in vec3 w;out vec4 o;void main(){float r=length(w.xz),oc=1.;if(r<60.)for(int i=0;i<12;i++){vec3 d=uBall[i].xyz-w;float l=length(d),R=uBall[i].w;oc*=1.-.92*clamp(d.y/l,0.,1.)*min(1.,R*R/(l*l));}
vec3 e=w-uBall[0].xyz;e-=uL*dot(e,uL);float sh=1.;if(dot(e,e)<484.&&r<34.)sh=mix(shadow(w,vec3(0,1,0),24,.02),1.,smoothstep(20.,34.,r));vec3 amb=mix(uGnd,uSky,.95),key=uKey*uL.y*.82,full=amb+key+uFill*.35,l=amb*oc+key*sh+uFill*.35*mix(oc,1.,.4);float g=(h13(floor(vec3(w.xz*42.,1.)))-.5)*.02*exp(-r*.03);vec3 c=uBg*(l/full)*(1.+g);c*=1.+.10*exp(-r*r/900.);o=vec4(mix(c,uBg,smoothstep(45.,120.,r)),1.);}` });
const QUAD = 'in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export const mixMat = () => mat({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: QUAD, fragmentShader: 'in vec2 v;uniform sampler2D a,b;uniform float k;out vec4 o;void main(){vec3 c=min(texture(b,v).rgb,vec3(30.));o=vec4(k>=1.?c:mix(texture(a,v).rgb,c,k),1.);}' });
export const outMat = () => mat({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, uE: { value: 1 }, uT: { value: 0 }, uAsp: { value: 1 } }, vertexShader: QUAD, fragmentShader: `in vec2 v;uniform sampler2D a;uniform float uE,uT,uAsp;out vec4 o;
vec3 neutral(vec3 c){float s=.76,d=.15,x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float D=1.-s,n=1.-D*D/(p+D-s);c*=n/p;return mix(c,vec3(n),1.-1./(d*(p-n)+1.));}
void main(){vec2 q=(v-.5)*vec2(min(uAsp,1.6),1.);vec3 c=texture(a,v).rgb*uE*(1.-.42*dot(q,q));c=neutral(c);c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));float g=fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453);o=vec4(c+(g-.5)*.012,1.);}` });
