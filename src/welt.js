// Strecke, Gelände, Himmel und Bebauung. Oberflächen entstehen im Shader, damit weder große Bilder noch viele Zeichenaufrufe nötig sind.
import * as THREE from 'three';
import {P,N,DS,T,HW,LI,RE,IDEAL,PL,PR,idx,kerbSeite,zone,boden,gelaende,orten,KURVEN,HAEUSER,rahmen,hoehe,LAENGE} from './strecke.js';
import info from './bilder/info.json';
import asphaltB from './bilder/asphalt.webp';import asphaltN from './bilder/asphalt_n.webp';import kiesB from './bilder/kies.webp';import kiesN from './bilder/kies_n.webp';import grasB from './bilder/gras.webp';import grasN from './bilder/gras_n.webp';import wieseB from './bilder/wiese.webp';import betonB from './bilder/beton.webp';import himmelB from './bilder/himmel.webp';import baumB from './bilder/baum.webp';import baumM from './bilder/baum_m.webp';
export const bilder={};
export async function ladeBilder(){await Promise.all(Object.entries({asphalt:[asphaltB,1],asphaltN:[asphaltN],kies:[kiesB,1],kiesN:[kiesN],gras:[grasB,1],grasN:[grasN],wiese:[wieseB,1],beton:[betonB,1],himmel:[himmelB,1],baum:[baumB,1],baumM:[baumM,2]}).map(async([k,[u,f]])=>{const i=new Image;i.src=u;await i.decode();const t=new THREE.Texture(i);t.wrapS=THREE.RepeatWrapping;t.wrapT=k==='himmel'||k.startsWith('baum')?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;if(f===1)t.colorSpace=THREE.SRGBColorSpace;if(f===2)t.format=THREE.RedFormat;t.anisotropy=k.startsWith('baum')||k==='himmel'?2:12;if(k==='himmel')t.generateMipmaps=false,t.minFilter=THREE.LinearFilter;t.needsUpdate=true;bilder[k]=t;gemein['t'+k[0].toUpperCase()+k.slice(1)]={value:t}}))}
export function zufall(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rausch=(()=>{ // kachelbares Rauschen: R grob, G mittel, B fein, A Körnung
  const S=512,d=new Uint8Array(S*S*4),r=zufall(7),lage=n=>{const g=Float32Array.from({length:n*n},r);return(x,y)=>{const u=x*n/S,v=y*n/S,i=u|0,j=v|0;let f=u-i,k=v-j;f=f*f*(3-2*f);k=k*k*(3-2*k);const q=(a,b)=>g[(b%n)*n+a%n];return(q(i,j)*(1-f)+q(i+1,j)*f)*(1-k)+(q(i,j+1)*(1-f)+q(i+1,j+1)*f)*k}};
  const L=[4,8,16,32,64,128,256].map(lage);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const l=L.map(f=>f(x,y)),o=(y*S+x)*4;d[o]=(l[0]*.5+l[1]*.3+l[2]*.2)*255;d[o+1]=(l[2]*.45+l[3]*.35+l[4]*.2)*255;d[o+2]=(l[4]*.4+l[5]*.6)*255;d[o+3]=(l[6]*.45+r()*.55)*255}
  const t=new THREE.DataTexture(d,S,S);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t})();
export const gemein={uRausch:{value:rausch},uLinie:{value:1},uV:{value:0},uS:{value:0}};
// Gras aus zwei Vorlagen: Halme aus der Nähe, Flecken über größere Strecken. Gegen sichtbare Wiederholung in zwei Maßstäben gemischt.
const FLAECHE=`uniform sampler2D tAsphalt,tAsphaltN,tKies,tKiesN,tGras,tGrasN,tWiese;vec3 nrm;float rau;
vec3 gras(vec2 p,vec4 g,vec4 f){vec2 u=p*.41,v=mat2(.8,.6,-.6,.8)*p*.117;vec3 a=texture2D(tGras,u).rgb,b=texture2D(tGras,v).rgb,w=texture2D(tWiese,p*.031).rgb;float t=smoothstep(.40,.72,g.r*.55+g.g*.45);
  vec3 c=a*b*3.1;c=mix(c,c*(w/.16)*.85,.55);float l=dot(c,vec3(.3,.6,.1));vec3 gruen=mix(vec3(l),c,.55)*vec3(.62,.86,.36),duerr=mix(vec3(l),c,.35)*vec3(1.02,.96,.56);c=mix(gruen,duerr,t);nrm=mix(texture2D(tGrasN,u).xyz,texture2D(tGrasN,v).xyz,.4)*2.-1.;rau=1.;return c*(.78+.5*f.g);}`;
const RELIEF='#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(nrm.x,0.,-nrm.y,0.)).xyz*nst);';
function bodenMaterial(){
  const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0,envMapIntensity:.55});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,gemein);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aA;attribute vec4 aB;varying vec4 vA;varying vec4 vB;varying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvA=aA;vB=aB;vP=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vA;varying vec4 vB;varying vec3 vP;uniform sampler2D uRausch;uniform float uLinie,uV,uS;\n'+FLAECHE).replace('#include <normal_fragment_maps>',RELIEF).replace('#include <roughnessmap_fragment>','float roughnessFactor=rau;').replace('#include <map_fragment>',`
    float s=vA.x,d=vA.y,hw=vA.z,a=abs(d),q=a-hw,fw=fwidth(d);float w=clamp(fw,.004,.5);
    vec4 g=texture2D(uRausch,vP.xz*.0061),f=texture2D(uRausch,vP.xz*.083),k=texture2D(uRausch,vec2(s*.21,d*.21)),z=texture2D(uRausch,vec2(s*.0125,d*.1));
    float kerb=d>0.?vB.y:vB.x,aus=d>0.?vB.w:vB.z;
    // Asphalt mit Korn, Flicken und Gummi auf der Ideallinie
    vec3 at=texture2D(tAsphalt,vP.xz*.36).rgb,at2=texture2D(tAsphalt,mat2(.8,.6,-.6,.8)*vP.xz*.13).rgb;float al=dot(at,vec3(.333)),al2=dot(at2,vec3(.333));vec3 asp=vec3(.094,.095,.099)*(.30+al*34.+al2*22.)*(.8+.4*z.r);vec3 an=mix(texture2D(tAsphaltN,vP.xz*.36).xyz,texture2D(tAsphaltN,mat2(.8,.6,-.6,.8)*vP.xz*.13).xyz,.35)*2.-1.;
    float li=d-vA.w,gum=exp(-li*li*.16)*(.65+.5*z.g)+.35*exp(-pow(abs(li)-.8,2.)*9.)*z.b;asp*=1.-.42*clamp(gum,0.,1.);
    asp*=1.-.25*smoothstep(.985,1.,abs(fract(d/7.+.5)*2.-1.))*step(a,hw-.5);
    vec3 col=asp;float weiss=smoothstep(w,-w,abs(q+.22)-.08);col=mix(col,vec3(.72)*(.8+.3*k.b),weiss);
    // Bankett: Gras, Randstein, befestigter Auslauf, Kies
    vec3 gr=gras(vP.xz,g,f);float nst=.75;
    vec3 kies=texture2D(tKies,vP.xz*.47).rgb*(.62+.6*f.g)*vec3(1.12,1.02,.9);vec3 kn=texture2D(tKiesN,vP.xz*.47).xyz*2.-1.;float inKies=smoothstep(-w,w,q-8.)*smoothstep(.35,.65,aus);nrm=mix(nrm,kn,inKies);nst=mix(nst,1.1,inKies);
    vec3 farb=mix(vec3(.045,.20,.125),vec3(.055,.24,.16),k.b)*(.45+al*28.+al2*12.);farb=mix(farb,vec3(.6),smoothstep(w,-w,abs(q-7.8)-.12));
    vec3 aussen=mix(farb,kies,smoothstep(-w,w,q-8.));
    vec3 neben=mix(gr,aussen,smoothstep(.35,.65,aus));
    float str=fract(s/3.2),fs=fwidth(s/3.2),rw=smoothstep(0.,fs+.012,str)-smoothstep(.5,.5+fs+.012,str);
    if(fs>.6)rw=.5;vec3 stein=mix(vec3(.62,.61,.58),vec3(.50,.035,.03),rw)*(.55+al*16.+al2*8.)*(.86+.2*smoothstep(0.,1.3,q));stein*=1.-.35*gum*smoothstep(1.3,0.,q);
    float ks=smoothstep(.3,.7,kerb);neben=mix(neben,stein,ks*smoothstep(w,-w,q-1.3));
    if(aus<.5)neben=mix(neben,mix(vec3(.2,.19,.16),gr,.35),(1.-ks)*smoothstep(w,-w,q-.5)*.7);
    float hart=max(smoothstep(w,-w,q),max(ks*smoothstep(w,-w,q-1.3),smoothstep(.35,.65,aus)*(1.-inKies)));nrm=mix(nrm,an,hart);nst=mix(nst,.55,hart);rau=mix(rau,mix(.86,.62,clamp(gum,0.,1.)*step(q,0.))-al*1.5,hart);rau=mix(rau,.55,ks*step(0.,q)*step(q,1.3));col=mix(col,neben,smoothstep(-w,w,q));
    // Ideallinie: grün unter, gelb auf, rot über dem Solltempo
    if(uLinie>0.){float vor=s-uS;vor=vor<-100.?vor+${LAENGE.toFixed(1)}:vor;float t=(uV-vB2)/7.;vec3 lf=t<0.?mix(vec3(.1,.85,.25),vec3(1.,.75,.05),clamp(1.+t,0.,1.)):mix(vec3(1.,.75,.05),vec3(1.,.08,.04),clamp(t,0.,1.));
      float m=smoothstep(.17+w,.17-w,abs(li))*smoothstep(4.,12.,vor)*(1.-smoothstep(150.,260.,vor))*step(.42,fract(s/4.))*.82*uLinie;col=mix(col,lf,m);}
    // Ziellinie und Startplätze
    float zl=s>${(LAENGE/2).toFixed(1)}?s-${LAENGE.toFixed(1)}:s;if(a<hw){if(abs(zl)<.8){float sch=mod(floor(d/.8)+floor(zl/.4+8.),2.);col=mix(vec3(.02),vec3(.8),sch);}
      float pl=-zl-6.;if(pl>0.&&pl<54.){float n=floor(pl/9.),rest=pl-n*9.,seite=mod(n,2.)<.5?-3.6:3.6;float dd=abs(d-seite);if((rest<.18&&dd<1.35)||(rest<1.4&&abs(dd-1.3)<.07))col=vec3(.75);}}
    diffuseColor.rgb=col;`).replace(/vB2/g,'vV').replace('varying vec3 vP;uniform','varying vec3 vP;varying float vV;uniform');
    s.vertexShader=s.vertexShader.replace('attribute vec4 aB;','attribute vec4 aB;attribute float aV;varying float vV;').replace('vA=aA;','vA=aA;vV=aV;');
  };return m}
function gelaendeMaterial(){const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0,envMapIntensity:.45});m.onBeforeCompile=s=>{Object.assign(s.uniforms,gemein);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP;uniform sampler2D uRausch;\n'+FLAECHE).replace('#include <normal_fragment_maps>',RELIEF).replace('#include <map_fragment>','vec4 g=texture2D(uRausch,vP.xz*.0061),f=texture2D(uRausch,vP.xz*.083);float n=texture2D(uRausch,vP.xz*.0017+.3).r;float nst=.75;vec3 e=texture2D(tKies,vP.xz*.09).rgb*texture2D(tWiese,vP.xz*.017+.4).rgb*vec3(2.7,2.2,1.7);diffuseColor.rgb=mix(gras(vP.xz,g,f),e,smoothstep(.55,.66,n)*.8);')};return m}
const geo=(pos,ind,extra={})=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));for(const[k,[a,n]]of Object.entries(extra))g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));g.setIndex(ind);g.computeVertexNormals();return g};
function strecke(scene,tempo){
  const mat=bodenMaterial(),wandMat=mauerMaterial(),zaun=zaunMaterial(),TEILE=24;
  const norm=P.map((_,i)=>[-T[i][1],T[i][0]]);
  for(let t=0;t<TEILE;t++){
    const von=Math.floor(N*t/TEILE),bis=Math.floor(N*(t+1)/TEILE),pos=[],aA=[],aB=[],aV=[],ind=[],K=13,wp=[],wu=[],wi=[],zp=[],zu=[],zi=[];
    for(let i=von;i<=bis;i++){
      const j=idx(i),p=P[j],n=norm[j],hw=p[HW],s=i*DS,L=p[LI],R=p[RE],e=(k,f)=>k<0?-(hw+(L-hw)*f):hw+(R-hw)*f;
      const spalten=[[-(L+7),p[PL+3]],[e(-1,1),p[PL+2]],[e(-1,.66),p[PL+1]],[e(-1,.33),p[PL]],[-hw-1.3,null],[-hw,p[2]-p[3]*hw],[0,p[2]],[hw,p[2]+p[3]*hw],[hw+1.3,null],[e(1,.33),p[PR]],[e(1,.66),p[PR+1]],[e(1,1),p[PR+2]],[R+7,p[PR+3]]];
      const zw=(rand,naechst,b)=>rand+(naechst-rand)*Math.min(1,1.3/b);spalten[4][1]=zw(spalten[5][1],p[PL],(L-hw)*.33);spalten[8][1]=zw(spalten[7][1],p[PR],(R-hw)*.33);
      for(const[d,h]of spalten){pos.push(p[0]+n[0]*d,h,p[1]+n[1]*d);aA.push(s,d,hw,p[IDEAL]);aB.push(kerbSeite[j]===-1||zone(j,-1)==='auslauf'?1:0,kerbSeite[j]===1||zone(j,1)==='auslauf'?1:0,zone(j,-1)==='auslauf'?1:0,zone(j,1)==='auslauf'?1:0);aV.push(tempo[j])}
      if(i<bis){const o=(i-von)*K;for(let k=0;k<K-1;k++)ind.push(o+k,o+k+1,o+K+k,o+k+1,o+K+k+1,o+K+k)}
      for(const[seite,d,h]of[[-1,-L,p[PL+2]],[1,R,p[PR+2]]]){const x=p[0]+n[0]*d,z=p[1]+n[1]*d,x2=p[0]+n[0]*(d+seite*.35),z2=p[1]+n[1]*(d+seite*.35),art=zone(j,seite)==='auslauf'?1:0;
        wp.push(x,h-.3,z,x,h+1.05,z,x2,h+1.05,z2,x2,h-1.5,z2);for(const y of[0,1,1.2,2])wu.push(s,y,art);
        zp.push(x2,h+1.05,z2,x2,h+3.6,z2);zu.push(s,0,s,1)}
      if(i<bis){const o=(i-von)*8;for(const m of[0,4])for(let k=0;k<3;k++){const a=o+m+k;m?wi.push(a,a+8,a+1,a+1,a+8,a+9):wi.push(a,a+1,a+8,a+1,a+9,a+8)}const z=(i-von)*4;for(const m of[0,2])zi.push(z+m,z+m+1,z+m+4,z+m+1,z+m+5,z+m+4)}
    }
    const b=new THREE.Mesh(geo(pos,ind,{aA:[aA,4],aB:[aB,4],aV:[aV,1]}),mat);b.receiveShadow=true;scene.add(b);
    const w=new THREE.Mesh(geo(wp,wi,{aU:[wu,3]}),wandMat);w.castShadow=true;w.receiveShadow=true;scene.add(w);
    const za=new THREE.Mesh(geo(zp,zi,{uv:[zu,2]}),zaun);za.renderOrder=2;scene.add(za);
  }
}
function mauerMaterial(){const m=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.uRausch=gemein.uRausch;s.uniforms.tBeton=gemein.tBeton;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aU;varying vec3 vU;').replace('#include <begin_vertex>','#include <begin_vertex>\nvU=aU;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vU;uniform sampler2D uRausch,tBeton;').replace('#include <map_fragment>',`float y=vU.y,s=vU.x;vec4 r=texture2D(uRausch,vec2(s*.09,y*.4));
  float fx=fwidth(s);vec3 beton=texture2D(tBeton,vec2(s*.25,y*.45)).rgb*3.1*(.7+.5*r.g)*(1.-.5*smoothstep(1.5*fx+.03,0.,abs(fract(s/4.+.5)-.5)*4.)*step(fx,1.));beton=mix(beton,vec3(.18),smoothstep(.3,.22,y)*.5);
  float b=fract(s/1.4),bo=abs(fract(y*3.6)-.5)*2.;vec3 reifen=mix(vec3(.022),vec3(.075),bo*(1.-pow(abs(b*2.-1.),3.)));float blk=mod(floor(s/11.2),2.);reifen=mix(reifen,blk<.5?vec3(.55,.05,.04):vec3(.62),smoothstep(.5,.54,y)*smoothstep(1.02,.98,y)*(.35+.65*bo));
  diffuseColor.rgb=mix(beton,reifen,step(.5,vU.z));`)};return m}
function zaunMaterial(){const m=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,color:0x59616a});m.defines={USE_UV:''};m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`float fx=fwidth(vUv.x);float pf=1.-smoothstep(.05,.05+fx,abs(fract(vUv.x/4.+.5)-.5)*4.);float mx=abs(fract(vUv.x*5.)-.5),my=abs(fract(vUv.y*12.)-.5);float nah=1.-smoothstep(.03,.12,fx);float ma=mix(.15,max(step(.42,mx),step(.42,my))*.55,nah);diffuseColor.a=max(ma*.8,pf*min(1.,.12/fx+.2));`)};return m}
function gelaendeNetz(scene){
  const g=gelaende,m=gelaendeMaterial(),tief=new Float32Array(g.w*g.h);
  // Unter dem Streckenband absenken, damit sich die Flächen nicht durchdringen
  for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++){const x=g.x+i*g.s,z=g.z+j*g.s;let h=g.d[j*g.w+i]/10;if(x>-560&&x<460&&z>-680&&z<720){const o=orten(x,z);const L=o.d>0?P[o.r.i][RE]:P[o.r.i][LI];if(Math.hypot(x-o.r.x,z-o.r.z)<L+6)h=Math.min(h,hoehe(o.r,Math.max(-L,Math.min(L,o.d))))-2.2}tief[j*g.w+i]=h}
  const B=50;for(let b=0;b<g.h-1;b+=B)for(let a=0;a<g.w-1;a+=B){const pos=[],ind=[],w=Math.min(B,g.w-1-a)+1,h=Math.min(B,g.h-1-b)+1;for(let j=0;j<h;j++)for(let i=0;i<w;i++)pos.push(g.x+(a+i)*g.s,tief[(b+j)*g.w+a+i],g.z+(b+j)*g.s);for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){const o=j*w+i;ind.push(o,o+w,o+1,o+1,o+w,o+w+1)}const n=new THREE.Mesh(geo(pos,ind),m);n.receiveShadow=true;scene.add(n)}
}
// Bäume: aus acht Richtungen vorab gerechnete Vorlagen. Das Licht steckt im Bild, deshalb wird nur die passende Ansicht gewählt.
function baeume(scene){
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));g.setIndex([0,1,2,0,2,3]);
  const o=[],z=zufall(23),haus=HAEUSER.map(h=>[h.p.reduce((s,q)=>s+q[0],0)/h.p.length,h.p.reduce((s,q)=>s+q[1],0)/h.p.length,Math.max(...h.p.map(q=>Math.hypot(q[0]-h.p[0][0],q[1]-h.p[0][1])))]);
  for(let k=0;k<42000&&o.length<7500*4;k++){const weit=z()<.45,px=weit?-1050+z()*2000:-600+z()*1130,pz=weit?-1100+z()*2200:-760+z()*1560,d=Math.sin(px*.011+1)*Math.cos(pz*.013)+Math.sin(px*.031+pz*.027)*.5;if(d<z()*.75-.05)continue;
    if(haus.some(h=>Math.hypot(h[0]-px,h[1]-pz)<h[2]*.7+12))continue;const y=boden(px,pz);if(!weit||(px>-600&&px<530&&pz>-760&&pz<800)){const q=orten(px,pz),L=q.d>0?P[q.r.i][RE]:P[q.r.i][LI];if(Math.hypot(px-q.r.x,pz-q.r.z)<L+10)continue}
    const w=z(),art=w<.24?0:w<.42?1:w<.60?2:w<.9?3:4;o.push(px,y-.12,pz,art+Math.min(.999,z()))} // Ölbaum, breite Krone, Schirmkiefer, Busch, Strauch
  const inst=new THREE.InstancedBufferAttribute(new Float32Array(o),4);g.setAttribute('aO',inst);g.instanceCount=o.length/4;
  const groesse='vec2 gr=(art<.5?vec2(8.6):art<1.5?vec2(9.2):art<2.5?vec2(9.6,13.5):art<3.5?vec2(3.6):vec2(2.4))*(.72+.56*fract(zu*13.));';
  const m=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});m.alphaToCoverage=true;
  m.onBeforeCompile=s=>{s.uniforms.uLicht=licht.uLicht;s.uniforms.tB={value:bilder.baum};s.uniforms.tM={value:bilder.baumM};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aO;varying float vT;varying vec2 vB;').replace('#include <begin_vertex>',`float art=floor(aO.w),zu=fract(aO.w);${groesse}vec2 ri=normalize(cameraPosition.xz-aO.xz);float blick=atan(ri.y,ri.x)/6.2831853*8.+(fract(zu*29.)-.5)*.5;blick=mod(floor(blick+.5),8.);
      float zeile=art<.5?0.:art<1.5?1.:art<2.5?1.:art<3.5?mod(floor(zu*57.),2.):2.+mod(floor(zu*57.),2.);float v=position.y;if(art>1.5&&art<2.5)v=v<.55?v/.55*.27:.27+(v-.55)/.45*.38;
      vB=vec2((blick+.5+position.x*.98)/8.,1.-(zeile+1.-v*.98-.004)/4.);vec3 transformed=aO.xyz+vec3(ri.y,0.,-ri.x)*position.x*gr.x+vec3(0.,position.y*gr.y,0.);vT=.8+.45*fract(zu*7.);`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vT;varying vec2 vB;uniform vec3 uLicht;uniform sampler2D tB,tM;').replace('#include <map_fragment>','float ma=texture2D(tM,vB).r;ma=clamp((ma-.4)/max(fwidth(ma),.0001)+.5,0.,1.);if(ma<.05)discard;diffuseColor=vec4(texture2D(tB,vB).rgb*vT*uLicht,ma);')};
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  // In der Mitte eine weitere Zeile, damit die Schirmkiefer einen geraden Stamm behält
  g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,.55,0,.5,.55,0,-.5,1,0,.5,1,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(12),2));g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4]);
  const n=new THREE.Mesh(g,m);n.frustumCulled=false;scene.add(n);
  // Schlagschatten der Bäume als weiche Flecken, folgt der Sonne
  const f=new THREE.InstancedBufferGeometry();f.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,-1,1,0,-1,1,0,1,-1,0,1],3));f.setIndex([0,2,1,0,3,2]);f.setAttribute('aO',inst);const na=[];for(let i=0;i<o.length;i+=4)na.push((boden(o[i]+4,o[i+2])-boden(o[i]-4,o[i+2]))/8,(boden(o[i],o[i+2]+4)-boden(o[i],o[i+2]-4))/8);f.setAttribute('aH',new THREE.InstancedBufferAttribute(new Float32Array(na),2));f.instanceCount=o.length/4;
  const sm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{uSo:licht.uSo,uSt:licht.uSt,uRausch:gemein.uRausch},vertexShader:`attribute vec4 aO;attribute vec2 aH;varying vec2 vQ;varying float vW;varying vec2 vR;uniform vec3 uSo;void main(){vQ=position.xz;float art=floor(aO.w),zu=fract(aO.w);${groesse}vec2 l=normalize(uSo.xz),c=-uSo.xz/max(uSo.y,.5)*gr.y*.42;float st=1.+.4*length(uSo.xz)/max(uSo.y,.5);vec2 q=position.xz*gr.x*.5;q=l*dot(q,l)*st+vec2(-l.y,l.x)*dot(q,vec2(-l.y,l.x));q+=c;vR=(aO.xz+q)*.06;vec3 p=vec3(aO.x+q.x,aO.y+.22+dot(clamp(aH,-.3,.3),q),aO.z+q.y);vec4 mv=viewMatrix*vec4(p,1.);vW=exp(mv.z*.0016);gl_Position=projectionMatrix*mv;}`,fragmentShader:'varying vec2 vQ;varying float vW;varying vec2 vR;uniform float uSt;uniform sampler2D uRausch;void main(){float r=length(vQ)+(texture2D(uRausch,vR).b-.5)*.6;float a=smoothstep(1.,.45,r)*uSt*vW;if(a<.01)discard;gl_FragColor=vec4(.02,.025,.03,a);}'});
  const sn=new THREE.Mesh(f,sm);sn.frustumCulled=false;sn.renderOrder=1;scene.add(sn);
}
export const licht={uLicht:{value:new THREE.Color(1,1,1)},uSo:{value:new THREE.Vector3(0,1,0)},uSt:{value:.55}};
// Tribüne, Boxen, VIP-Turm und Nebengebäude nach den Grundrissen aus OpenStreetMap
function haeuser(scene){
  const teile=[],F=(p,ind,col,u)=>{teile.push({p,ind,col,u})}; // u: Meter entlang, Höhe, Art (1 Glas, 2 Boxentor, 3 Zuschauer, 4 Blech)
  const saum=(p,y1,y2,col,innen=1,art=0)=>{const cx=p.reduce((s,q)=>s+q[0],0)/p.length,cz=p.reduce((s,q)=>s+q[1],0)/p.length,q=p.map(a=>[cx+(a[0]-cx)*innen,cz+(a[1]-cz)*innen]);for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];F([a[0],y1,a[1],b[0],y1,b[1],b[0],y2,b[1],a[0],y2,a[1]],[0,1,2,0,2,3],col,(l=>[0,0,art,l,0,art,l,y2-y1,art,0,y2-y1,art])(Math.hypot(a[0]-b[0],a[1]-b[1])))}};
  const deckel=(p,y,col,innen=1)=>{const cx=p.reduce((s,q)=>s+q[0],0)/p.length,cz=p.reduce((s,q)=>s+q[1],0)/p.length,q=p.map(a=>new THREE.Vector2(cx+(a[0]-cx)*innen,cz+(a[1]-cz)*innen));F(q.flatMap(a=>[a.x,y,a.y]),THREE.ShapeUtils.triangulateShape(q,[]).flat(),col)};
  const weiss=[.62,.62,.6],glas=[.05,.085,.11],rot=[.5,.05,.035],grau=[.3,.31,.32];
  const r=zufall(5);
  for(const h of HAEUSER){const p=h.p,y=h.h;
    if(h.k==='turm'){for(let e=0;e<5;e++){saum(p,y+e*4.4-(e?0:3),y+e*4.4+3.3,glas,.86,1);saum(p,y+e*4.4+3.3,y+e*4.4+4.4,weiss,1);deckel(p,y+e*4.4+4.4,weiss,1);deckel(p,y+e*4.4+3.3,grau,1)}}
    else if(h.k==='boxen'){saum(p,y-3,y,grau);saum(p,y,y+4.2,[.42,.43,.44],1,2);saum(p,y+4.2,y+5,rot,1.004);saum(p,y+5,y+8.2,glas,1,1);saum(p,y+8.2,y+9.4,weiss,1.006);deckel(p,y+9.4,weiss,1.006)}
    else if(h.k==='tribuene'){ // Längsseite zur Strecke: Ränge steigen nach außen
      let l=0,k=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d>l){l=d;k=i}});let a=p[k],b=p[(k+1)%4],c=p[(k+2)%4],d=p[(k+3)%4];const nah=(u,v)=>Math.abs(orten((u[0]+v[0])/2,(u[1]+v[1])/2).d);if(nah(a,b)>nah(c,d))[a,b,c,d]=[c,d,a,b];
      const q=(u,v)=>{const m=(e,f)=>[e[0]+(f[0]-e[0])*u,e[1]+(f[1]-e[1])*u],x=m(a,b),z=m(d,c);return[x[0]+(z[0]-x[0])*v,x[1]+(z[1]-x[1])*v]},R=22,B=orten(...q(.5,0)).r.h;
      for(let e=0;e<R;e++){const v0=e/R*.92,v1=(e+1)/R*.92,h0=B+2.2+e*.62;for(let s=0;s<12;s++){const u0=s/12,u1=(s+.965)/12,LM=l/12,A=q(u0,v0),Q=q(u1,v0),C=q(u1,v1),D=q(u0,v1),farbe=s%3?[.03,.10,.24]:[.36,.37,.37],uv=(a,b)=>[s*LM,a,3,s*LM+LM*.965,a,3,s*LM+LM*.965,b,3,s*LM,b,3];F([A[0],h0,A[1],Q[0],h0,Q[1],Q[0],h0+.62,Q[1],A[0],h0+.62,A[1]],[0,1,2,0,2,3],farbe,uv(e,e+.98));F([A[0],h0+.62,A[1],Q[0],h0+.62,Q[1],C[0],h0+.62,C[1],D[0],h0+.62,D[1]],[0,1,2,0,2,3],[.2,.2,.2])}}
      saum([q(0,0),q(1,0),q(1,.02),q(0,.02)],B-3,B+2.6,weiss);const o=[q(0,.92),q(1,.92),q(1,1),q(0,1)];saum(o,B-3,B+21,[.36,.37,.38],1,4);
      const da=[q(0,.12),q(1,.12),q(1,1.02),q(0,1.02)];deckel(da,B+21,weiss);deckel(da,B+20.4,grau);saum(da,B+20.4,B+21,rot);for(let s=0;s<=16;s++){const w=q(s/16,.9);saum([[w[0]-.3,w[1]-.3],[w[0]+.3,w[1]-.3],[w[0]+.3,w[1]+.3],[w[0]-.3,w[1]+.3]],B+10,B+20.6,weiss)}}
    else{const e=5+r()*4;saum(p,y-3,y+e,r()<.5?weiss:grau,1,5);deckel(p,y+e,[.4,.24,.17])}
  }
  // Startbrücke mit Ampel
  {const f=rahmen(3),q=(d,l)=>[f.x+f.nx*d+f.tx*l,f.z+f.nz*d+f.tz*l];for(const d of[-10.2,10.2])saum([q(d-.3,-.3),q(d+.3,-.3),q(d+.3,.3),q(d-.3,.3)],f.h-1,f.h+6.5,grau);const b=[q(-10.5,-.5),q(10.5,-.5),q(10.5,.5),q(-10.5,.5)];saum(b,f.h+6.2,f.h+7.7,[.06,.07,.08]);deckel(b,f.h+7.7,grau);deckel(b,f.h+6.2,grau);for(let k=0;k<26;k++)for(let e=0;e<2;e++)if((k+e)%2)F([[-10.4+k*.8,-.53,6.2+e*.4],[-10.4+k*.8+.8,-.53,6.2+e*.4],[-10.4+k*.8+.8,-.53,6.6+e*.4],[-10.4+k*.8,-.53,6.6+e*.4]].flatMap(([d,l,h])=>{const w=q(d,l);return[w[0],f.h+h,w[1]]}),[0,1,2,0,2,3],[.75,.75,.75])}
  // Bremstafeln 150, 100, 50
  for(const[,i,ri]of KURVEN)for(const m of[150,100,50]){const f=rahmen(i*DS-m-25),sd=-ri,L=mix2(f,sd),d=sd*(Math.min(L-1.5,f.hw+5)),h=hoehe(f,d),q=(o,y)=>[f.x+f.nx*(d+o),h+y,f.z+f.nz*(d+o)];F([...q(-.55,.5),...q(.55,.5),...q(.55,2),...q(-.55,2)],[0,1,2,0,2,3],[.78,.78,.76]);const n=m/50;for(let k=0;k<n;k++){const y=.68+k*.42,v=.03;const w=(o,yy)=>{const a=q(o,yy);return[a[0]-f.tx*v,a[1],a[2]-f.tz*v]};F([...w(-.42,y),...w(.42,y+.12),...w(.42,y+.36),...w(-.42,y+.24)],[0,1,2,0,2,3],rot)}}
  const pos=[],col=[],ind=[],au=[];for(const t of teile){const o=pos.length/3;if(t.u)au.push(...t.u);else for(let i=0;i<t.p.length;i++)au.push(0);for(const v of t.p)pos.push(v);for(let i=0;i<t.p.length/3;i++)col.push(...t.col);for(const v of t.ind)ind.push(o+v)}
  const bm=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.85,metalness:0,envMapIntensity:.8});bm.onBeforeCompile=s=>{s.uniforms.uRausch=gemein.uRausch;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aU;varying vec3 vU;').replace('#include <begin_vertex>','#include <begin_vertex>\nvU=aU;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vU;uniform sampler2D uRausch;float glatt;float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
    float strich(float x,float b){float w=fwidth(x);return (1.-smoothstep(b,b+w+.0001,min(fract(x),1.-fract(x))))*min(1.,b*3./max(w,.0001));}`).replace('#include <color_fragment>',`#include <color_fragment>
    int ar=int(vU.z+.5);vec2 q=vU.xy;glatt=0.;vec3 c=diffuseColor.rgb*(.86+.28*texture2D(uRausch,q*.03).g);
    if(ar==1){glatt=1.;vec3 innen=vec3(.03,.045,.055)*(.6+.9*h2(floor(vec2(q.x/1.6,q.y/3.))));c=mix(innen,vec3(.30,.31,.32),max(strich(q.x/1.6,.02),strich(q.y/3.3+.02,.02)));}
    else if(ar==2){float z=fract(q.x/6.),tor=step(.1,z)*step(z,.9)*step(q.y,3.4);float n=floor(q.x/6.);vec3 t=h2(vec2(n,3.))<.45?mix(vec3(.03),vec3(.22,.21,.19),smoothstep(3.4,.4,q.y)*.6):vec3(.5)*(.82+.18*step(.12,fract(q.y*3.)));c=mix(c,t,tor);float sch=step(3.5,q.y)*step(.36,z)*step(z,.64);c=mix(c,vec3(.03,.035,.04),sch);}
    else if(ar==3){vec2 z=vec2(q.x/.52,q.y),i=floor(z),f=fract(z);float fern=smoothstep(.35,1.1,fwidth(z.x));float da=step(h2(i+7.),.58+.25*texture2D(uRausch,i*.006).r-.1),b=h2(i*1.7+3.);vec3 hemd=b<.22?vec3(.42,.40,.37):b<.4?vec3(.03,.035,.05):b<.55?vec3(.33,.03,.025):b<.7?vec3(.03,.08,.22):b<.8?vec3(.5,.36,.04):b<.9?vec3(.05,.2,.1):vec3(.3,.14,.06);vec3 haut=mix(vec3(.42,.25,.17),vec3(.13,.07,.045),h2(i+21.));
      float k=smoothstep(.2,.15,length((f-vec2(.5+(b-.5)*.2,.80))*vec2(1.,1.25))),ru=step(abs(f.x-.5),.34-.1*f.y)*step(f.y,.66);vec3 sitz=c*(.55+.6*step(.1,f.x)*step(f.x,.9)*step(f.y,.62));vec3 mensch=mix(mix(vec3(.02),hemd*(.6+.6*f.y),ru),mix(haut,haut*.25,step(.86,f.y)),k);float ma=max(k,ru);vec3 nah=mix(sitz,mensch,ma*da);vec3 weit=mix(c*.7,hemd*.55+haut*.12,da*.55);c=mix(nah,weit,fern);}
    else if(ar==4)c*=.8+.25*step(.25,fract(q.x*1.4));
    else if(ar==5){vec2 z=vec2(q.x/6.2,(q.y-3.)/3.1),f=fract(z);float fe=step(.3,f.x)*step(f.x,.7)*step(.3,f.y)*step(f.y,.78)*step(0.,z.y);c=mix(c,vec3(.03,.045,.06),fe);glatt=fe;}
    diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.08,glatt);')};const n=new THREE.Mesh(geo(pos,ind,{color:[col,3],aU:[au,3]}),bm);n.castShadow=n.receiveShadow=true;scene.add(n);
}
const mix2=(f,s)=>{f.hw=P[f.i][HW];return P[f.i][s>0?RE:LI]};
// Himmel wird je Tageszeit einmal gerechnet und danach nur noch als Bild gezeigt
export function himmel(renderer,scene,abend){
  const sonne=new THREE.Vector3(...(abend?[-.86,.2,.34]:[-.45,.72,.53])).normalize();
  const m=new THREE.ShaderMaterial({uniforms:{uS:{value:sonne},uA:{value:abend?1:0},uRausch:gemein.uRausch,tH:{value:bilder.himmel}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 vUv;uniform vec3 uS;uniform float uA;uniform sampler2D uRausch,tH;
  float fbm(vec2 p){return texture2D(uRausch,p).r*.55+texture2D(uRausch,p*2.7+.3).g*.3+texture2D(uRausch,p*6.1+.6).b*.15;}
  void main(){float a=(vUv.x-.5)*6.28318,e=(vUv.y-.5)*3.14159;vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));float h=max(d.y,0.),so=max(dot(d,uS),0.);
  vec3 c=mix(mix(vec3(.60,.71,.82),vec3(.10,.24,.53),pow(h,.48)),mix(vec3(1.05,.55,.28),vec3(.13,.2,.42),pow(h,.4)),uA);c+=mix(vec3(.35,.3,.2),vec3(1.1,.45,.12),uA)*pow(so,7.)*.5;
  // Fotohimmel, so gedreht, dass seine Sonne auf dem Sonnenlicht der Szene liegt
  float az=atan(uS.z,uS.x)/6.28318+.5;vec3 foto=texture2D(tH,vec2(vUv.x-az+${info.sonneU}+(uA>.5?.32:0.),max(e,0.)/1.5708)).rgb;
  if(uA<.5)c=foto*vec3(1.22,1.18,1.12);else{float wo=smoothstep(.0,.16,min(foto.r,foto.g)/max(foto.b,.01)-.52);vec3 ab=mix(vec3(.55,.42,.5),vec3(1.5,.72,.36),pow(so,2.)*.9);c=mix(c*(.75+.5*dot(foto,vec3(.33))),ab*(.35+.9*dot(foto,vec3(.33))),wo*.8);}
  c=mix(c,mix(vec3(.62,.72,.80),vec3(.9,.5,.3),uA),exp(-h*16.)*.6);
  float hu=.018+.03*texture2D(uRausch,vec2(vUv.x*2.,.2)).r+.02*texture2D(uRausch,vec2(vUv.x*5.,.7)).g;float b=smoothstep(hu+.002,hu-.002,d.y);c=mix(c,mix(vec3(.33,.42,.5),vec3(.42,.28,.27),uA),b*.85);
  c=mix(c,mix(vec3(.27,.29,.2),vec3(.2,.15,.1),uA),smoothstep(.0,-.05,d.y));c+=vec3(1.,.9,.7)*pow(so,900.)*(uA>.5?14.:9.);gl_FragColor=vec4(c,1.);}`,depthTest:false,depthWrite:false});
  const ziel=new THREE.WebGLRenderTarget(2048,1024,{type:THREE.HalfFloatType,generateMipmaps:false});ziel.texture.mapping=THREE.EquirectangularReflectionMapping;ziel.texture.wrapS=THREE.RepeatWrapping;
  const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m),s=new THREE.Scene();q.frustumCulled=false;s.add(q);const tm=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;renderer.setRenderTarget(ziel);renderer.render(s,new THREE.Camera());renderer.setRenderTarget(null);
  const pm=new THREE.PMREMGenerator(renderer),env=pm.fromEquirectangular(ziel.texture).texture;pm.dispose();renderer.toneMapping=tm;m.dispose();q.geometry.dispose();
  const alt=[scene.background,scene.environment];scene.background=ziel.texture;scene.environment=env;alt.forEach(t=>t?.dispose?.());
  scene.fog=new THREE.FogExp2(abend?0xb98a70:0xa9bccb,abend?.00062:.00046);licht.uLicht.value.setRGB(...(abend?[1.75,1.02,.66]:[2.05,1.95,1.75]));licht.uSo.value.copy(sonne);licht.uSt.value=abend?.42:.58;
  return sonne;
}
export function baueWelt(scene,tempo){strecke(scene,tempo);gelaendeNetz(scene);baeume(scene);haeuser(scene)}
