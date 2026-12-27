// Streckenkern ohne Darstellung. s = Meter ab Ziellinie, d = Meter rechts der Mitte.
import daten from './strecke.json';
export const LAENGE=daten.laenge,P=daten.punkte,N=P.length,DS=LAENGE/N,KURVEN=daten.kurven,HAEUSER=daten.haeuser,QUELLE=daten.quelle;
export const HW=4,LI=5,RE=6,IDEAL=7,KRUEMM=8,PL=9,PR=13;
export const idx=i=>((i%N)+N)%N,umlauf=s=>((s%LAENGE)+LAENGE)%LAENGE;
export const abstand=(a,b)=>{const d=umlauf(a-b);return d>LAENGE/2?d-LAENGE:d};
// Tangente und Normale (rechts) je Punkt
export const T=P.map((_,i)=>{const a=P[idx(i-1)],b=P[idx(i+1)],x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z);return[x/l,z/l]});
export const mix=(k,s)=>{const f=umlauf(s)/DS,i=Math.floor(f)%N,t=f-Math.floor(f);return P[i][k]+(P[idx(i+1)][k]-P[i][k])*t};
const steigung=P.map((_,i)=>(P[idx(i+1)][2]-P[idx(i-1)][2])/(2*DS));
export const kuppe=P.map((_,i)=>(steigung[idx(i+2)]-steigung[idx(i-2)])/(4*DS));
export const kruemmung=P.map((_,i)=>{const a=T[idx(i-1)],b=T[idx(i+1)];return(a[0]*b[1]-a[1]*b[0])/(2*DS)});
export function rahmen(s){
  const f=umlauf(s)/DS,i=Math.floor(f)%N,j=idx(i+1),t=f-Math.floor(f),a=P[i],b=P[j],u=T[i],v=T[j];
  let x=u[0]+(v[0]-u[0])*t,z=u[1]+(v[1]-u[1])*t;const l=Math.hypot(x,z);x/=l;z/=l;
  return{i,t,x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,h:a[2]+(b[2]-a[2])*t,bank:a[3]+(b[3]-a[3])*t,tx:x,tz:z,nx:-z,nz:x,hang:steigung[i]+(steigung[j]-steigung[i])*t};
}
// Nächster Streckenpunkt, von der letzten Stelle aus gesucht
export function orten(x,z,vorher){
  let best=-1,m=Infinity;
  const pruef=i=>{const q=P[idx(i)],d=(q[0]-x)**2+(q[1]-z)**2;if(d<m){m=d;best=idx(i)}};
  if(vorher==null)for(let i=0;i<N;i++)pruef(i);else{const k=Math.round(vorher/DS);for(let i=k-12;i<=k+12;i++)pruef(i)}
  const q=P[best],t=T[best],s=best*DS+(x-q[0])*t[0]+(z-q[1])*t[1],r=rahmen(s);
  return{s:umlauf(s),d:(x-r.x)*r.nx+(z-r.z)*r.nz,r};
}
export function hoehe(r,d){
  const p=P[r.i],q=P[idx(r.i+1)],l=k=>p[k]+(q[k]-p[k])*r.t,hw=l(HW),a=Math.abs(d);
  if(a<=hw)return r.h+r.bank*d;
  const re=d>0,o=re?PR:PL,L=l(re?RE:LI),rand=r.h+r.bank*(re?hw:-hw),f=(a-hw)/(L-hw)*3,k=Math.min(3,Math.floor(f));
  const h=k=>k===0?rand:l(o+k-1);
  return k>=3?h(3):h(k)+(h(k+1)-h(k))*(f-k);
}
// Untergrund: 0 Asphalt, 1 Randstein, 2 befestigter Auslauf, 3 Kies, 4 Gras
export const KERB=1.3;
export const kerbSeite=P.map((_,i)=>{let k=0;for(let j=-4;j<=4;j++){const v=kruemmung[idx(i+j)];if(Math.abs(v)>Math.abs(k))k=v}return Math.abs(k)>1/170?Math.sign(k):0});
const aussen=P.map((_,i)=>{let k=0;for(let j=-2;j<=22;j++){const v=kruemmung[idx(i-j)];if(Math.abs(v)>Math.abs(k))k=v}return Math.abs(k)>1/140?-Math.sign(k):0});
export const zone=(i,seite)=>aussen[i]===seite?'auslauf':'gras';
export function untergrund(i,d){
  const hw=P[i][HW],a=Math.abs(d),s=Math.sign(d);
  if(a<=hw)return 0;
  if(a<=hw+KERB&&(kerbSeite[i]===s||zone(i,s)==='auslauf'))return 1;
  if(zone(i,s)==='auslauf')return a<hw+8?2:3;
  return a<=hw+KERB?1:4;
}
// Tempo auf der Ideallinie: Haftung mit Abtrieb, dann Bremsweg rückwärts und Motor vorwärts
export function tempoprofil(griff=1){
  const v=P.map((q,i)=>{const k=Math.max(1e-5,Math.abs(q[KRUEMM])),mu=1.46*griff,g=9.81+Math.max(-4,Math.min(3,kuppe[i]*1600));return Math.min(76,Math.sqrt(mu*g/Math.max(1e-4,k-mu*.0021)))});
  for(let r=0;r<2;r++)for(let i=N-1;i>=0;i--){const n=v[idx(i+1)],q=Math.min(1,n*n*Math.abs(P[i][KRUEMM])/(14.3*griff));v[i]=Math.min(v[i],Math.sqrt(n*n+2*DS*(12.2*griff+.0021*n*n)*Math.sqrt(1-q*q*.92)))}
  for(let r=0;r<2;r++)for(let i=0;i<N;i++){const p=v[idx(i-1)],a=Math.min(8.2,372000/1330/Math.max(12,p))-.00055*p*p-9.81*steigung[i];v[i]=Math.min(v[i],Math.sqrt(Math.max(25,p*p+2*DS*a)))}
  return v;
}
export const gelaende=(()=>{const g=daten.gelaende,b=atob(g.d),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return{...g,d:new Int16Array(u.buffer)}})();
export function boden(x,z){const g=gelaende,u=Math.max(0,Math.min(g.w-1.001,(x-g.x)/g.s)),v=Math.max(0,Math.min(g.h-1.001,(z-g.z)/g.s)),i=u|0,j=v|0,f=u-i,k=v-j,q=(a,b)=>g.d[(j+b)*g.w+i+a]/10;return(q(0,0)*(1-f)+q(1,0)*f)*(1-k)+(q(0,1)*(1-f)+q(1,1)*f)*k}
