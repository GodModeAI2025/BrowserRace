// Fahrphysik: Einspurmodell mit Reifenkennlinie, Lastverlagerung, Abtrieb und 6 Gängen. Feste Schritte.
import {rahmen,orten,hoehe,untergrund,kuppe,P,LI,RE,HW,IDEAL,KRUEMM,DS,N,idx,umlauf,mix,abstand} from './strecke.js';
export const DT=1/240;
const M=1330,G=9.81,A=1.32,B=1.14,L=A+B,IZ=1750,HS=.46,RAD=.345,KW=385000; // 60 % der Last hinten wie bei einem Heckmotor
const GANG=[3.0,2.2,1.72,1.4,1.17,1.0],ACHSE=3.95,MU=[1.62,1.5,1.32,.62,.72],ROLL=[.014,.02,.02,.34,.09];
const klemm=(x,a,b)=>x<a?a:x>b?b:x;
const kurve=(a,b)=>Math.sin(1.5*Math.atan(b*a)); // Spitze, danach Abfall
export const LAENGE_AUTO=4.6,BREITE=2.0;
export class Auto{
  constructor(){this.stelle(0,0)}
  stelle(s,d,v=0){
    const r=rahmen(s);
    Object.assign(this,{x:r.x+r.nx*d,z:r.z+r.nz*d,gier:Math.atan2(r.tz,r.tx),vx:v,vy:0,w:0,lenk:0,gas:0,bremse:0,ax:0,ay:0,s:umlauf(s),d,gang:0,dreh:2000,schalt:0,schlupf:0,boden:0,y:0,nick:0,roll:0,stoss:0,rad:0,runde:0,zurueck:false,frei:0});
    this.nachS();for(let i=0;i<6;i++)if(this.tempoDreh(i)<7600){this.gang=i;break}
  }
  tempoDreh(g){return Math.max(1900,Math.abs(this.vx)/RAD*GANG[g]*ACHSE*9.549)}
  nachS(){const o=orten(this.x,this.z,this.s),ds=abstand(o.s,this.s);if(this.s+ds>=P.length*DS)this.runde++;else if(this.s+ds<0)this.runde--;this.s=o.s;this.d=o.d;this.r=o.r;this.y=hoehe(o.r,o.d)}
  // e: lenk -1..1 (rechts positiv), gas 0..1, bremse 0..1
  schritt(e,hilfe=true){
    const v=Math.max(0,this.vx),c=Math.cos(this.gier),s=Math.sin(this.gier),r=this.r,i=r.i;
    // Rückwärtsgang: Bremse im Stand
    if(this.vx<.6&&e.bremse>.3&&e.gas<.05)this.zurueck=true;if(e.gas>.05)this.zurueck=false;
    let gas=e.gas,br=e.bremse;if(this.zurueck){gas=0;br=0}
    this.gas+=klemm(gas-this.gas,-DT*14,DT*9);this.bremse+=klemm(br-this.bremse,-DT*16,DT*11);
    // Lenkeinschlag sinkt mit dem Tempo auf das, was der Reifen verwerten kann
    const max=Math.min(.5,(.125+L*15.5/Math.max(30,v*v*.92))),ziel=e.lenk*max;
    this.lenk+=klemm(ziel-this.lenk,-DT*1.9,DT*1.9);
    const bg=this.boden=untergrund(i,this.d),mu=MU[bg];
    const vorn=r.tx*c+r.tz*s,quer=-r.tx*s+r.tz*c,hangX=r.hang*vorn-r.bank*quer,hangY=r.hang*quer+r.bank*vorn; // Anstieg in Fahrt- und Querrichtung
    const druck=klemm(1+v*v*vorn*vorn*kuppe[i]/G,.35,1.6),ab=2.35*v*v,W=M*G*druck;
    const last=M*this.ax*HS/L,FzF=Math.max(300,W*B/L*.985+ab*.42-last),FzR=Math.max(300,W*A/L*.985+ab*.58+last);
    const aF=this.lenk-Math.atan2(this.vy+A*this.w,Math.max(3,v)),aR=-Math.atan2(this.vy-B*this.w,Math.max(3,v));
    const muF=mu*(1.06-.000009*FzF),muR=mu*(1.12-.000008*FzR);
    let FyF=muF*FzF*kurve(aF,11.5),FyR=muR*FzR*kurve(aR,13.5);
    // Motor
    if(this.schalt>0)this.schalt-=DT;else if(!this.zurueck){const n=this.tempoDreh(this.gang);if(n>8900&&this.gang<5){this.gang++;this.schalt=.06}else if(this.gang>0&&this.tempoDreh(this.gang-1)<7700){this.gang--;this.schalt=.05}}
    const n=this.tempoDreh(this.gang),band=klemm(.62+.4*Math.sin((n-1500)/7600*Math.PI*.62),.5,1),grenze=n>9250?0:1;
    let Fx=this.schalt>0?0:this.gas*grenze*band*Math.min(KW/Math.max(9,v),13500);
    const querR=Math.min(1,Math.abs(FyR)/(muR*FzR)),frei=muR*FzR*Math.sqrt(Math.max(.04,1-querR*querR*.92));
    this.schlupf=Fx/frei;
    if(hilfe)Fx=Math.min(Fx,frei*(.96-Math.min(.35,Math.max(0,Math.abs(aR)-.11)*4)));
    else if(Fx>frei){FyR*=Math.max(.45,1-(Fx/frei-1)*.8);Fx=frei*.94}
    // Bremse, ABS begrenzt je Achse
    const Fb=this.bremse*24500*(v>.4?1:v/.4),qF=Math.min(1,Math.abs(FyF)/(muF*FzF)),bF=Math.min(Fb*.6,muF*FzF*Math.sqrt(1-qF*qF*.85)*.97),bR=Math.min(Fb*.4,frei*.93);
    // Kombinierte Kräfte
    FyF*=Math.sqrt(1-Math.min(.72,(bF/(muF*FzF))**2*.72));FyR*=Math.sqrt(1-Math.min(.55,((Math.max(Fx,bR))/(muR*FzR))**2*.55));
    const motorB=this.gas<.05&&v>4?620+v*9:0,luft=.74*v*v,roll=ROLL[bg]*(FzF+FzR)*Math.min(1,Math.abs(this.vx)/1.5)*Math.sign(this.vx);
    let ruck=0;if(this.zurueck)ruck=-Math.max(0,3800*e.bremse*(1-Math.min(1,-this.vx/9)));
    const X=Fx-bF-bR-motorB-luft-roll+ruck-FyF*Math.sin(this.lenk)-M*G*hangX,Y=FyF*Math.cos(this.lenk)+FyR-M*G*hangY;
    this.ax+=(X/M-this.ax)*DT*14;this.ay+=(Y/M-this.ay)*DT*14;
    let nx=this.vx+(X/M+this.vy*this.w)*DT,ny=this.vy+(Y/M-this.vx*this.w)*DT;
    if(this.vx>0&&nx<0&&!this.zurueck)nx=0;
    let nw=this.w+(A*FyF*Math.cos(this.lenk)-B*FyR)/IZ*DT;
    if(hilfe)nw-=this.w*Math.min(.9,Math.max(0,Math.abs(aR)-.1)*22)*DT*4; // Stabilitätshilfe erst bei deutlichem Übersteuern
    const lang=klemm(1-Math.abs(this.vx)/4,0,1);ny*=1-lang*DT*30;nw+=(this.vx*Math.tan(this.lenk)/L-nw)*lang*DT*30; // im Schritttempo rein geometrisch
    this.vx=nx;this.vy=ny;this.w=klemm(nw,-3.5,3.5);
    if(this.frei>0&&bg===0)this.frei-=DT;
    this.x+=(this.vx*c-this.vy*s)*DT;this.z+=(this.vx*s+this.vy*c)*DT;this.gier+=this.w*DT;
    this.rad+=this.vx/RAD*DT;this.dreh+=((this.zurueck?2600-this.vx*300:this.schalt>0?n*.93:Math.max(n,1900+this.gas*(v<8?4200:0)))-this.dreh)*DT*18;
    this.stoss*=1-DT*3;this.nachS();this.wand();
  }
  wand(){
    const i=this.r.i,re=this.d>0,g=mix(re?RE:LI,this.s)-1.35,zu=Math.abs(this.d)-g;if(zu<=0)return;
    const r=this.r,q=re?-1:1;this.x+=r.nx*q*zu;this.z+=r.nz*q*zu;this.d+=q*zu;
    this.welt((wx,wz)=>{const vn=(wx*r.nx+wz*r.nz)*-q,vt=wx*r.tx+wz*r.tz;if(vn<=0)return[wx,wz];this.stoss=Math.max(this.stoss,Math.min(1,vn/14));const reib=Math.max(0,Math.abs(vt)-vn*.45-DT*3)*Math.sign(vt);return[r.tx*reib+r.nx*q*vn*.22,r.tz*reib+r.nz*q*vn*.22]});
    const soll=Math.atan2(r.tz,r.tx),ab=Math.atan2(Math.sin(soll-this.gier),Math.cos(soll-this.gier));if(Math.abs(ab)<1.6)this.w+=(ab*1.6-this.w)*.06;else this.w*=.96;
  }
  welt(f){const c=Math.cos(this.gier),s=Math.sin(this.gier),[x,z]=f(this.vx*c-this.vy*s,this.vx*s+this.vy*c);this.vx=x*c+z*s;this.vy=-x*s+z*c}
  geschw(){const c=Math.cos(this.gier),s=Math.sin(this.gier);return[this.vx*c-this.vy*s,this.vx*s+this.vy*c]}
}
// Berührung zweier Wagen: je zwei Kreise. b darf ein fremder Stand sein, dann bewegt sich nur a (teil=1).
export function beruehrung(a,b,teil=.5){
  const dx=b.x-a.x,dz=b.z-a.z;if(dx*dx+dz*dz>30)return 0;
  let max=0;const ca=Math.cos(a.gier),sa=Math.sin(a.gier),cb=Math.cos(b.gier),sb=Math.sin(b.gier);
  for(const o of[1.25,-1.25])for(const p of[1.25,-1.25]){
    const x=b.x+cb*p-a.x-ca*o,z=b.z+sb*p-a.z-sa*o,l=Math.hypot(x,z)||.01,t=2.04-l;if(t<=0)continue;
    const nx=x/l,nz=z/l,va=a.geschw(),vb=b.geschw(),rel=(va[0]-vb[0])*nx+(va[1]-vb[1])*nz;
    a.x-=nx*t*teil;a.z-=nz*t*teil;if(teil<1){b.x+=nx*t*(1-teil);b.z+=nz*t*(1-teil)}
    if(rel>0){const j=rel*(teil<1?.62:.62);a.welt((x,z)=>[x-nx*j,z-nz*j]);if(teil<1)b.welt((x,z)=>[x+nx*j,z+nz*j]);
      const h=(ca*nz-sa*nx)*o;a.w-=klemm(h*rel*.05,-.5,.5);a.stoss=Math.max(a.stoss,Math.min(1,rel/12));if(teil<1){b.stoss=Math.max(b.stoss,Math.min(1,rel/12))}max=Math.max(max,rel)}
  }
  return max;
}
// Fahrer für Gegner und Prüflauf: folgt der Ideallinie, weicht seitlich aus
export class Fahrer{
  constructor(tempo,koennen=.95,versatz=0){this.v=tempo;this.k=koennen;this.off=versatz;this.weg=0;this.fest=0}
  denke(a,andere=[]){
    const v=Math.max(4,a.vx),vor=5+v*.34,i=idx(Math.floor(a.s/DS)),e={lenk:0,gas:0,bremse:0};
    let wunsch=0,hinter=99,vh=0;
    for(const o of andere){if(o===a)continue;const ds=abstand(o.s,a.s),dd=o.d-a.d;if(ds>0&&ds<8+v*.45&&Math.abs(dd)<2.6){if(ds<hinter){hinter=ds;vh=o.vx}wunsch=(o.d>0?-1:1)*3.1}else if(Math.abs(ds)<5.2&&Math.abs(dd)<3.6)wunsch=dd>0?-1.6:1.6}
    this.weg+=(wunsch-this.weg)*.02;
    const s=a.s+vor,r=rahmen(s),hw=mix(HW,s)-1.25,d=klemm(mix(IDEAL,s)+this.off*.4+this.weg,-hw,hw),x=r.x+r.nx*d-a.x,z=r.z+r.nz*d-a.z,w=Math.atan2(z,x)-a.gier,q=Math.atan2(Math.sin(w),Math.cos(w));
    const max=Math.min(.5,(.125+L*15.5/Math.max(30,v*v*.92)));
    e.lenk=klemm((Math.atan(2*L*Math.sin(q)/Math.hypot(x,z))+(v*v*Math.sin(q)*2/Math.hypot(x,z))*.0042-Math.min(.2,Math.max(-.2,a.w*.0)))/max,-1,1);
    const ziel=Math.min(this.v[idx(i+1+Math.round(v*.05/DS))],this.v[i]*1.02)*this.k*(Math.abs(this.weg)>1?.97:1);
    const dv=ziel-a.vx;if(dv>0)e.gas=klemm(dv*.7+.25,0,1);else e.bremse=klemm(-dv*.28-.05,0,1);
    if(hinter<7+Math.max(0,a.vx-vh)*.9&&vh<a.vx){e.gas=0;e.bremse=Math.max(e.bremse,klemm((a.vx-vh)*.12,0,.8))}
    // Festgefahren: kurz zurück
    if(Math.abs(a.vx)<1.2)this.fest+=DT*4;else if(this.fest<2.5)this.fest=0;
    if(this.fest>2.5){this.fest+=DT*4;e.gas=0;e.bremse=1;e.lenk=-e.lenk;if(this.fest>5)this.fest=0}
    return e;
  }
}
