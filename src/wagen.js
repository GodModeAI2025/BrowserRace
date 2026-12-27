// Eigener GT-Rennwagen aus Querschnitten. Alle Wagen teilen sich je einen Zeichenaufruf für Karosserie, Anbauteile und Räder.
import * as THREE from 'three';
const cat=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
const dicht=(p,n)=>{const o=[];for(let i=0;i<p.length-1;i++)for(let k=0;k<n;k++){const t=k/n,q=j=>p[Math.max(0,Math.min(p.length-1,j))];o.push(p[i].map((_,c)=>cat(q(i-1)[c],q(i)[c],q(i+1)[c],q(i+2)[c],t)))}o.push(p.at(-1));return o};
// x, halbe Breite, Höhe Mitte, Höhe Kotflügel, Unterkante
const RUMPF=dicht([[2.29,.6,.36,.38,.2],[2.2,.8,.47,.52,.13],[1.98,.9,.58,.68,.11],[1.65,.955,.68,.815,.11],[1.32,.98,.745,.87,.11],[1,.965,.81,.845,.11],[.72,.94,.865,.835,.11],[.2,.925,.88,.845,.11],[-.4,.94,.88,.87,.11],[-.8,.985,.885,.925,.11],[-1.14,1.005,.885,.955,.12],[-1.6,.99,.845,.925,.34],[-2,.94,.775,.83,.43],[-2.2,.87,.68,.71,.45],[-2.27,.78,.58,.6,.46]],4);
const KABINE=dicht([[1.02,.72,.83,.5],[.62,.75,1.03,.56],[.22,.755,1.185,.575],[-.12,.75,1.245,.575],[-.55,.74,1.235,.565],[-1.05,.71,1.14,.53],[-1.55,.64,.985,.46],[-2.02,.5,.79,.36]],4);
function netz(ringe,art,zu){const pos=[],a=[],ind=[],K=ringe[0].length;for(const r of ringe)for(const p of r){pos.push(...p);a.push(art)}
  for(let i=0;i<ringe.length-1;i++)for(let k=0;k<K-1;k++){const o=i*K+k;ind.push(o,o+K,o+1,o+1,o+K,o+K+1)}
  if(zu)for(const[i,um]of[[0,1],[ringe.length-1,0]]){const o=pos.length/3;for(const p of ringe[i]){pos.push(...p);a.push(art)}for(let k=1;k<K-1;k++)um?ind.push(o,o+k,o+k+1):ind.push(o,o+k+1,o+k)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('aArt',new THREE.Float32BufferAttribute(a,1));g.setIndex(ind);g.computeVertexNormals();return g}
const spiegel=h=>[...h.map(([y,z])=>[y,-z]).reverse(),...h.slice(1)]; // links nach rechts über die Mitte
export function mische(l){const pos=[],nor=[],ind=[],ex={};for(const g of l){const o=pos.length/3;pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))(ex[k]??=[]).push(...g.attributes[k].array);for(const i of g.index.array)ind.push(o+i)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));for(const k in ex)g.setAttribute(k,new THREE.Float32BufferAttribute(ex[k],ex[k].length/(pos.length/3)));g.setIndex(ind);return g}
function karosserie(){
  const rumpf=RUMPF.map(([x,w,yc,ys,yb])=>{const h=dicht([[yc,0],[yc+(ys-yc)*.25,w*.42],[ys,w*.76],[ys-.045,w*.91],[ys-.17,w*.985],[(ys+yb)*.5,w],[yb+.1,w*.975],[yb,w*.95]],3);return spiegel(h).map(([y,z])=>[x,y,z])});
  const kab=KABINE.map(([x,wb,yr,wt])=>{const h=dicht([[yr,0],[yr-.006,wt*.5],[yr-.035,wt*.88],[yr-.1,wt*1.03],[Math.min(yr-.12,.98),(wt+wb)*.52],[.8,wb]],3);return spiegel(h).map(([y,z])=>[x,y,z])});
  return mische([netz(rumpf,0,true),netz(kab,1,true)]);
}
// Anbauteile: Farbe je Ecke, Leuchtkraft im vierten Wert
const teil=(g,m,c,l=0)=>{g=g.index?g:g;if(m)g.applyMatrix4(m);const n=g.attributes.position.count,a=new Float32Array(n*4);for(let i=0;i<n;i++)a.set([...c,l],i*4);g.setAttribute('aF',new THREE.BufferAttribute(a,4));if(!g.index)g.setIndex([...Array(n).keys()]);return g};
const M=(x,y,z,rx=0,ry=0,rz=0,s=[1,1,1])=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(...s));
const kasten=(x,y,z,a,b,c,f,l=0,rx=0,ry=0,rz=0)=>teil(new THREE.BoxGeometry(a,b,c),M(x,y,z,rx,ry,rz),f,l);
function anbau(){
  const s=[.018,.019,.021],k=[.035,.036,.04],l=[],r=new THREE.CylinderGeometry(1,1,1,28,1,true);
  l.push(kasten(-1.93,.39,0,.6,.18,1.24,s),kasten(2.16,.1,0,.3,.02,1.7,s),kasten(0,.12,.93,2.2,.05,.13,s),kasten(0,.12,-.93,2.2,.05,.13,s),kasten(-2.05,.27,0,.42,.04,1.24,s,0,0,0,-.22));for(let i=-3;i<=3;i++)l.push(kasten(-2.08,.29,i*.19,.38,.13,.012,s));
  // Heckflügel mit Schwanenhals
  const fl=new THREE.CylinderGeometry(.5,.5,1.86,20,1);l.push(teil(fl,M(-2.2,1.33,0,Math.PI/2,0,-.12,[.36,1,.045]),k));l.push(kasten(-2.36,1.375,0,.09,.012,1.84,s,0,0,0,-.5));
  for(const z of[-.94,.94])l.push(kasten(-2.22,1.3,z,.42,.24,.014,[.9,.9,.9]));for(const z of[-.42,.42]){l.push(kasten(-2.0,1.12,z,.05,.5,.022,s,0,0,0,.28));l.push(kasten(-2.12,1.375,z,.2,.03,.022,s))}
  // Leuchten
  for(const z of[-1,1]){
    l.push(teil(new THREE.CylinderGeometry(.045,.05,.1,14),M(-2.3,.36,z*.13,0,0,Math.PI/2),[.3,.3,.32]));
    l.push(teil(new THREE.SphereGeometry(1,16,12),M(.62,.98,z*1.0,0,0,0,[.1,.062,.115]),[.9,.9,.9],2));l.push(kasten(.6,.925,z*.86,.05,.02,.16,s));
    l.push(teil(new THREE.TorusGeometry(.378,.022,6,26,Math.PI),M(1.32,.335,z*.965),s));l.push(teil(new THREE.TorusGeometry(.385,.024,6,26,Math.PI),M(-1.14,.345,z*.985),s));
    for(let i=0;i<5;i++)l.push(kasten(1.18+i*.075,.868-i*.012,z*.72,.03,.012,.24,s,0,0,0,.5))}
  l.push(kasten(-2.245,.665,0,.03,.035,1.42,[1,.03,.02],3));l.push(kasten(2.2,.13,0,.1,.05,1.2,s));
  for(let i=0;i<5;i++)l.push(kasten(-1.72-i*.085,.955-i*.042,0,.05,.012,.74,s,0,0,0,.6));l.push(kasten(-.5,1.3,.2,.02,.1,.02,s));
  // Radhäuser
  for(const[x,z]of[[1.32,.78],[1.32,-.78],[-1.14,.79],[-1.14,-.79]])l.push(teil(r.clone(),M(x,.34,z,Math.PI/2,0,0,[.372,.38,.372]),[.006,.006,.006]),teil(new THREE.CircleGeometry(.372,24),M(x,.34,z*.76,0,z>0?0:Math.PI,0),[.006,.006,.006]));
  return mische(l.map(g=>{g.deleteAttribute('uv');return g}));
}
function rad(){
  const l=[],gu=[.017,.017,.018],fe=[.085,.088,.095],pr=[[.222,-.15],[.31,-.155],[.338,-.135],[.345,-.09],[.345,.09],[.338,.135],[.31,.155],[.222,.15]].map(p=>new THREE.Vector2(...p));
  l.push(teil(new THREE.LatheGeometry(pr,34),M(0,0,0,Math.PI/2),gu));l.push(teil(new THREE.CylinderGeometry(.225,.225,.27,30,1,true),M(0,0,0,Math.PI/2),[.03,.031,.034]));
  for(const z of[.1,-.1])for(let i=0;i<10;i++){const a=i*Math.PI/5+(i%2?.09:-.09);l.push(teil(new THREE.BoxGeometry(.2,.022,.035),M(Math.cos(a)*.125,Math.sin(a)*.125,z,0,0,a),fe))}
  l.push(teil(new THREE.CylinderGeometry(.05,.05,.25,14),M(0,0,0,Math.PI/2),[.5,.32,.05]));l.push(teil(new THREE.CylinderGeometry(.175,.175,.03,26),M(0,0,0,Math.PI/2),[.16,.16,.165]));
  for(const z of[.157,-.157])l.push(teil(new THREE.RingGeometry(.262,.272,34),M(0,0,z,0,z>0?0:Math.PI,0),[.65,.5,.05]));
  return mische(l.map(g=>{g.deleteAttribute('uv');return g}));
}
export const FARBEN=[['#e8b400','#101418'],['#d43a2c','#f2f0ea'],['#0f9a8a','#f3e9d2'],['#e9edf0','#c8202f'],['#f07818','#13233a'],['#5b3fb0','#f0d24a']];
function ziffern(){const c=document.createElement('canvas');c.width=768;c.height=128;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,768,128);x.fillStyle='#0b0d10';x.font='italic 900 104px "Arial Black",Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';[1,2,3,4,5,6].forEach((n,i)=>x.fillText(n,64+i*128,70));const t=new THREE.CanvasTexture(c);t.anisotropy=8;t.colorSpace=THREE.SRGBColorSpace;return t}
export class Wagenpark{
  constructor(scene,max=7){
    this.max=max;this.bremslicht=new Float32Array(max);
    const info=this.info=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4),f1=this.f1=new THREE.InstancedBufferAttribute(new Float32Array(max*3),3),f2=this.f2=new THREE.InstancedBufferAttribute(new Float32Array(max*3),3); // Platz, Bremse, Cockpitsicht, Geist
    [info,f1,f2].forEach(a=>a.setUsage(THREE.DynamicDrawUsage));
    const mach=(g,mat)=>{g.setAttribute('aInfo',info);g.setAttribute('aF1',f1);g.setAttribute('aF2',f2);const n=new THREE.InstancedMesh(g,mat,max);n.frustumCulled=false;n.castShadow=n.receiveShadow=true;n.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(n);return n};
    const kopf='attribute vec4 aInfo;attribute vec3 aF1;attribute vec3 aF2;varying vec4 vI;varying vec3 vF1;varying vec3 vF2;varying vec3 vO;',setz='vI=aInfo;vF1=aF1;vF2=aF2;vO=position;';
    const geist='if(vI.w>.5){if(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5)discard;}';
    const lack=new THREE.MeshStandardMaterial({roughness:.24,metalness:.12,envMapIntensity:1.15});const zif=ziffern();
    lack.onBeforeCompile=s=>{s.uniforms.uZ={value:zif};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aArt;varying float vArt;'+kopf).replace('#include <begin_vertex>','#include <begin_vertex>\nvArt=aArt;'+setz);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uZ;varying float vArt;varying vec4 vI;varying vec3 vF1;varying vec3 vF2;varying vec3 vO;float glas;float leucht;float cw(float a,float b,float x){float w=fwidth(x);return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}').replace('#include <map_fragment>',`${geist}
      vec3 p=vO;float az=abs(p.z);if(az>.55&&(length(p.xy-vec2(1.32,.34))<.372||length(p.xy-vec2(-1.14,.345))<.38))discard;
      if(vI.z>.5&&(vArt>.5||p.x<.72))discard;
      glas=0.;leucht=0.;vec3 c=vF1;
      if(vArt>.5){float wy=p.y,front=p.x-(.02+(1.24-wy)*.12);float sa=cw(.905,1.135-max(0.,-p.x-.35)*.16,wy)*cw(-1.12,.62-(wy-.9)*1.25,p.x)*step(.47,az);sa*=1.-cw(-.42,-.36,p.x);float wf=cw(.12,.985,p.x)*step(az,.655-(wy-.83)*.36)*step(.845,wy)*(1.-step(1.19,wy));float hi=cw(-1.72,-1.0,p.x)*step(az,.46);glas=max(max(sa,wf),hi);
        c=mix(c,vF2,step(az,.17)*step(p.x,.13));c=mix(c,vF2,wf*step(1.135,wy));if(wf>.5&&wy>1.135)glas=0.;}
      else{float st=cw(.075,.17,az)*step(.3,p.y);c=mix(c,vF2,step(az,.17));c=mix(c,vF1,cw(.045,.075,az));
        float sch=p.x*.55+p.y;c=mix(c,vF2,step(.8,az)*cw(-.45,-.18,sch-.1)*step(p.x,.9)*step(-.95,p.x));c=mix(c,vF2,step(.8,az)*cw(-.15,-.11,sch-.1)*step(p.x,.9)*step(-.95,p.x));c=mix(c,vec3(.018),step(p.y,.2));
        vec2 u=vec2((p.x-.02)/.46*(p.z>0.?1.:-1.)+.5,(p.y-.43)/.38);if(az>.8&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)c=texture2D(uZ,vec2((u.x+vI.x)/6.,u.y)).rgb;
        vec2 h=vec2((-p.z)/.42+.5,(p.x-1.28)/.38);if(p.y>.6&&h.x>0.&&h.x<1.&&h.y>0.&&h.y<1.)c=texture2D(uZ,vec2((h.x+vI.x)/6.,1.-h.y)).rgb;
        // Scheinwerfer, Lufteinlass und Heckblende
        vec2 le=vec2((p.x-1.93)/.2,(az-.69)/.125);float lr=length(le),lw=fwidth(lr);if(p.y>.4){glas=max(glas,smoothstep(1.+lw,1.-lw,lr));leucht=smoothstep(.3+lw,.3-lw,length((le-vec2(.25,-.28))*vec2(1.5,1.)))+smoothstep(.3+lw,.3-lw,length((le-vec2(-.3,.3))*vec2(1.5,1.)))+.5*smoothstep(.07+lw,.0,abs(lr-.86));}
        float gr=smoothstep(1.02,.98,length(vec2(az/.6,(p.y-.29)/.085)))*step(2.05,p.x);gr=max(gr,smoothstep(1.03,.97,length(vec2((az-.72)/.13,(p.y-.3)/.09)))*step(1.9,p.x));gr=max(gr,cw(.3,.56,p.y)*step(az,.72)*step(p.x,-2.1));c=mix(c,vec3(.012)*(1.+2.*step(.5,fract(p.y*28.))),gr);
        float fu=1.-min(1.,abs(p.x-.68)/max(fwidth(p.x),.006));fu=max(fu,1.-min(1.,abs(p.x+.62)/max(fwidth(p.x),.006)));c*=1.-.55*fu*step(.75,az)*step(.25,p.y);}
      c=mix(c,vec3(.012,.016,.02),glas);diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.06,glas);').replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metalness,.0,glas);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(1.3,1.35,1.4)*leucht;')};
    const an=new THREE.MeshStandardMaterial({roughness:.5,metalness:.15});
    const anb=drehen=>s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aF;varying vec4 vF;'+kopf).replace('#include <begin_vertex>','#include <begin_vertex>\nvF=aF;'+setz);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vF;varying vec4 vI;varying vec3 vF1;varying vec3 vF2;varying vec3 vO;').replace('#include <map_fragment>',geist+(drehen?'':'if(vI.z>.5&&vO.x<.75&&vF.w<1.5)discard;')+'vec3 c=vF.rgb;if(vF.w>1.5&&vF.w<2.5)c=vF2;else if(vF.r>.85&&vF.w<.5)c=vF2;diffuseColor.rgb=c;').replace('#include <emissivemap_fragment>','if(vF.w>.5&&vF.w<1.5)totalEmissiveRadiance+=vec3(1.5,1.5,1.35);if(vF.w>2.5)totalEmissiveRadiance+=vec3(2.6,.05,.03)*(.12+vI.y);')};
    an.onBeforeCompile=anb(false);an.side=THREE.DoubleSide;const ra=new THREE.MeshStandardMaterial({roughness:.62,metalness:.25});ra.onBeforeCompile=anb(true);ra.customProgramCacheKey=()=>'rad';an.customProgramCacheKey=()=>'anbau';
    this.k=mach(karosserie(),lack);this.a=mach(anbau(),an);
    const g=rad(),n4=max*4,ri=this.ri=new THREE.InstancedBufferAttribute(new Float32Array(n4*4),4);g.setAttribute('aInfo',ri);const w0=new THREE.InstancedBufferAttribute(new Float32Array(n4*3),3);g.setAttribute('aF1',w0);g.setAttribute('aF2',w0);
    this.r=new THREE.InstancedMesh(g,ra,n4);this.r.frustumCulled=false;this.r.castShadow=true;this.r.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(this.r);
    this.m=new THREE.Matrix4;this.q=new THREE.Quaternion;this.e=new THREE.Euler(0,0,0,'YZX');this.rm=new THREE.Matrix4;this.eins=new THREE.Vector3(1,1,1);this.pos=new THREE.Vector3;this.farbe=new THREE.Color;
  }
  // stände: {x,y,z,gier,nick,wank,karo:{nick,roll},lenk,rad,bremse,platz,innen,geist}
  zeige(st){
    const n=Math.min(this.max,st.length);
    for(let i=0;i<n;i++){const s=st[i];this.pos.set(s.x,s.y,s.z);this.q.setFromEuler(this.e.set(s.wank,-s.gier,s.nick));this.m.compose(this.pos,this.q,this.eins);
      s.matrix??=new THREE.Matrix4;s.matrix.copy(this.m);
      for(let w=0;w<4;w++){const vorn=w<2,re=w%2;this.rm.makeRotationFromEuler(this.e.set(0,vorn?-s.lenk:0,0));this.rm.multiply(this.rad??=new THREE.Matrix4);this.rad.makeRotationZ(-s.rad);this.rm.makeRotationFromEuler(this.e.set(0,vorn?-s.lenk:0,0)).multiply(this.rad);this.rm.setPosition(vorn?1.32:-1.14,.345,(re?1:-1)*(vorn?.8:.82));this.rm.premultiply(this.m);this.r.setMatrixAt(i*4+w,this.rm);this.ri.setXYZW(i*4+w,0,0,0,s.geist?1:0)}
      this.rm.makeRotationFromEuler(this.e.set(s.rollK,0,s.nickK));this.m.multiply(this.rm);this.k.setMatrixAt(i,this.m);this.a.setMatrixAt(i,this.m);s.karo??=new THREE.Matrix4;s.karo.copy(this.m);
      this.info.setXYZW(i,s.platz,s.bremse,s.innen?1:0,s.geist?1:0);const f=FARBEN[s.platz%6];this.farbe.set(f[0]);this.f1.setXYZ(i,this.farbe.r,this.farbe.g,this.farbe.b);this.farbe.set(f[1]);this.f2.setXYZ(i,this.farbe.r,this.farbe.g,this.farbe.b)}
    this.k.count=this.a.count=n;this.r.count=n*4;for(const o of[this.k,this.a,this.r])o.instanceMatrix.needsUpdate=true;[this.info,this.f1,this.f2,this.ri].forEach(a=>a.needsUpdate=true);
  }
}
// Innenraum, nur in der Cockpitsicht sichtbar
export class Cockpit{
  constructor(){
    const g=this.gruppe=new THREE.Group,dk=[.02,.021,.023],ca=[.034,.035,.038],l=[];
    const m=new THREE.MeshStandardMaterial({roughness:.72,metalness:.1,envMapIntensity:.45});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aF;varying vec4 vF;varying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvF=aF;vO=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vF;varying vec3 vO;').replace('#include <map_fragment>','vec2 cf=vO.zy*260.+vO.x*260.;float kb=mod(floor(cf.x)+floor(cf.y),2.);kb=mix(kb,.5,smoothstep(.25,.7,fwidth(cf.x)));diffuseColor.rgb=vF.rgb*(vF.w>.5?1.:.88+.24*kb);')};m.customProgramCacheKey=()=>'cockpit';m.side=THREE.DoubleSide;
    // Armaturenbrett als gewölbte Fläche
    const br=dicht([[.98,.80],[.86,.865],[.66,.875],[.56,.85],[.53,.76],[.55,.6],[.62,.4]],4),ring=br.map(([x,y])=>Array.from({length:25},(_,i)=>{const z=-.78+i*.065;return[x+(1-(z/.78)**2)*.02,y-(z/.78)**4*.03,z]}));const b=netz(ring,0,false);b.deleteAttribute('aArt');l.push(teil(b,null,ca));
    l.push(kasten(.52,.84,-.36,.1,.13,.46,dk));for(const z of[-1,1]){l.push(teil(new THREE.CylinderGeometry(.024,.03,1.0,10),M(.5,1.07,z*.655,0,0,.98),dk));l.push(teil(new THREE.CylinderGeometry(.022,.022,1.5,8),M(-.28,1.1,z*.61,0,0,1.5),dk));l.push(kasten(-.15,.55,z*.88,1.5,.5,.05,ca));l.push(kasten(-.1,.81,z*.85,1.3,.03,.08,dk))}
    l.push(kasten(-.05,1.252,0,.84,.02,1.24,dk),kasten(.36,1.225,0,.01,.04,1.2,[.2,.01,.008],1,0,0,0));l.push(kasten(.42,.5,.02,.8,.3,.3,ca));for(let i=0;i<8;i++)l.push(kasten(.5,.66-(i>>1)*.035,(i%2)*.045-.02,.012,.02,.03,i%3?[.12,.3,.5]:[.6,.35,.04],1));
    l.push(kasten(.4,1.15,.02,.025,.066,.31,dk));l.push(kasten(.41,1.2,.02,.02,.08,.02,dk));
    const fest=mische(l.map(q=>{q.deleteAttribute('uv');return q}));g.add(new THREE.Mesh(fest,m));
    // Lenkrad mit Handschuhen
    const w=[],hand=[.26,.26,.25],arm=[.018,.024,.034];const bog=(a,e,r)=>{const c=new THREE.CatmullRomCurve3(Array.from({length:9},(_,i)=>{const t=a+(e-a)*i/8;return new THREE.Vector3(0,Math.sin(t)*r*.78,Math.cos(t)*r)}));return teil(new THREE.TubeGeometry(c,16,.017,8),null,dk)};
    w.push(bog(-.75,.75,.155),bog(Math.PI-.75,Math.PI+.75,.155));w.push(kasten(0,.0,0,.025,.15,.2,ca));w.push(kasten(0,-.085,0,.03,.03,.2,dk),kasten(0,.088,0,.03,.026,.2,dk));
    [[.055,.075,[0.293,0.023,0.018]],[.055,-.075,[0.023,0.180,0.045]],[-.05,.075,[0.360,0.248,0.013]],[-.05,-.075,[0.027,0.090,0.270]],[.0,.08,[0.270,0.270,0.270]],[0,-.08,[0.248,0.045,0.225]]].forEach(([y,z,c])=>w.push(teil(new THREE.CylinderGeometry(.0075,.0075,.016,12),M(-.018,y,z,0,0,Math.PI/2),c,1)));
    for(const z of[-1,1]){w.push(teil(new THREE.SphereGeometry(1,14,10),M(-.012,.012,z*.152,0,0,0,[.034,.05,.027]),hand,1));for(let i=0;i<4;i++)w.push(teil(new THREE.CapsuleGeometry(.0105,.034,3,7),M(.012,.042-i*.022,z*.158,0,0,1.3),hand,1));w.push(teil(new THREE.CapsuleGeometry(.01,.03,3,7),M(-.03,.045,z*.137,z*.5,0,.5),hand,1))}
    const lr=mische(w.map(q=>{q.deleteAttribute('uv');return q}));this.rad=new THREE.Group;this.rad.add(new THREE.Mesh(lr,m));this.rad.position.set(.36,.8,-.36);this.neig=new THREE.Group;this.neig.position.copy(this.rad.position);this.rad.position.set(0,0,0);this.neig.rotation.z=.32;this.neig.add(this.rad);g.add(this.neig);
    this.arme=new THREE.Mesh(mische([-1,1].map(z=>{const c=new THREE.CatmullRomCurve3([new THREE.Vector3(.33,.79,-.36+z*.155),new THREE.Vector3(.16,.72,-.36+z*.2),new THREE.Vector3(-.12,.66,-.36+z*.26)]);const q=teil(new THREE.TubeGeometry(c,10,.043,10),null,arm,1);q.deleteAttribute('uv');return q})),m);g.add(this.arme);
    this.c=document.createElement('canvas');this.c.width=512;this.c.height=256;this.x=this.c.getContext('2d');this.t=new THREE.CanvasTexture(this.c);this.t.colorSpace=THREE.SRGBColorSpace;const sch=new THREE.Mesh(new THREE.PlaneGeometry(.27,.115),new THREE.MeshBasicMaterial({map:this.t,toneMapped:false}));sch.rotation.set(0,-Math.PI/2,0);sch.position.set(.466,.95,-.36);g.add(sch);
    this.ziel=new THREE.WebGLRenderTarget(512,128,{samples:2});this.ziel.texture.colorSpace=THREE.NoColorSpace;const sp=new THREE.Mesh(new THREE.PlaneGeometry(.295,.056),new THREE.MeshBasicMaterial({map:this.ziel.texture}));sp.rotation.set(0,-Math.PI/2,0);sp.scale.x=-1;sp.material.side=THREE.DoubleSide;sp.position.set(.386,1.15,.02);g.add(sp);g.visible=false;
  }
  anzeige(a,zeit,delta){const x=this.x;x.fillStyle='#05080b';x.fillRect(0,0,512,256);const n=Math.round((a.dreh-4500)/4700*15);for(let i=0;i<15;i++){x.fillStyle=i<n?(i<6?'#2fe36b':i<11?'#ffd21f':'#ff3528'):'#1a2229';x.beginPath();x.arc(46+i*30,24,9,0,7);x.fill()}
    x.fillStyle='#fff';x.textAlign='center';x.font='900 136px "Arial Black",sans-serif';x.fillText(a.zurueck?'R':a.gang+1,256,188);x.font='700 54px Arial';x.fillText(Math.round(Math.abs(a.vx)*3.6),94,120);x.font='22px Arial';x.fillStyle='#8fa3b3';x.fillText('km/h',94,148);x.fillText(Math.round(a.dreh/10)*10+' U/min',256,232);x.fillStyle='#fff';x.font='700 38px Arial';x.fillText(zeit,418,112);x.fillStyle=delta<0?'#2fe36b':'#ff8a5c';x.fillText(delta==null?'':(delta<0?'−':'+')+Math.abs(delta).toFixed(2),418,162);
    x.fillStyle='#22303a';x.fillRect(30,176,128,14);x.fillRect(30,200,128,14);x.fillStyle='#2fe36b';x.fillRect(30,176,128*a.gas,14);x.fillStyle='#ff3528';x.fillRect(30,200,128*a.bremse,14);this.t.needsUpdate=true}
}
