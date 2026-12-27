// Raum für zwei bis sechs Personen. Der Gastgeber vergibt Plätze, Start und Ergebnis, jedes Gerät rechnet den eigenen Wagen.
import {Wire,nonce,GAESTE} from './wire.js';
export const name=s=>String(s??'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.-]/gu,'').trim().slice(0,14)||'Gast';
export const codeAus=s=>/(?:^|#raum=)([a-f0-9]{32})\s*$/.exec(String(s).trim())?.[1]??null;
const WERTE=12; // platz, s-Runde, x, z, gier, vx, vy, w, lenk, bremse, gas, runde
export const packe=(zeit,autos)=>{const b=new ArrayBuffer(8+autos.length*WERTE*4),v=new DataView(b);v.setFloat64(0,zeit);autos.forEach((a,i)=>[a.platz,a.s,a.x,a.z,a.gier,a.vx,a.vy,a.w,a.lenk,a.bremse,a.gas,a.runde].forEach((x,k)=>v.setFloat32(8+(i*WERTE+k)*4,x)));return b};
export const lies=b=>{if(!(b instanceof ArrayBuffer)||b.byteLength<8+WERTE*4||(b.byteLength-8)%(WERTE*4)||b.byteLength>8+6*WERTE*4)return null;const v=new DataView(b),zeit=v.getFloat64(0),l=[];for(let o=8;o<b.byteLength;o+=WERTE*4){const f=[];for(let k=0;k<WERTE;k++)f.push(v.getFloat32(o+k*4));if(!f.every(Number.isFinite)||!Number.isInteger(f[0])||f[0]<0||f[0]>5||Math.abs(f[2])>3000||Math.abs(f[3])>3000||Math.abs(f[5])>110||Math.abs(f[6])>60)return null;l.push({platz:f[0],s:f[1],x:f[2],z:f[3],gier:f[4],vx:f[5],vy:f[6],w:f[7],lenk:f[8],bremse:f[9],gas:f[10],runde:f[11]})}return Number.isFinite(zeit)?{zeit,l}:null};
export class Raum{
  // melde(art,daten): status, bereit, offen, lobby, start, stand, ergebnis, weg, ende
  constructor(host,eigen,code,turn,melde){
    Object.assign(this,{host,melde,code:host?nonce():code,platz:host?0:-1,namen:Array(6).fill(null),gaeste:new Map,kanal:null,versatz:0,rtt:Infinity,zu:false});this.eigen=name(eigen);if(host)this.namen[0]=this.eigen;
    this.wire=new Wire({id:'browserrace-1',host,key:this.code,turn},{status:t=>melde('status',t),ready:()=>melde('bereit',this.code),retry:()=>melde('ende','Der Raum ist nicht erreichbar. Prüfe den Code und ob der Raum noch offen ist.'),up:(c,f)=>this.neu(c,f),down:c=>this.verloren(c)});
  }
  start(){return this.wire.run()}
  jetzt(){return performance.now()/1000+this.versatz} // gemeinsame Uhr des Gastgebers
  sende(c,m){try{if(c.readyState==='open')c.send(JSON.stringify(m))}catch{}}
  alle(m){for(const g of this.gaeste.values())if(g.platz>0)this.sende(g.c,m)}
  neu(c,f){
    const g={c,f,platz:-1,seit:performance.now()};
    if(this.host)this.gaeste.set(c,g);else{this.kanal=c;this.f=f;this.sende(c,{t:'hallo',name:this.eigen});let n=0;const uhr=()=>{this.sende(c,{t:'uhr',a:performance.now()/1000});this.takt=setTimeout(uhr,n++<8?160:2000)};uhr()}
    c.onmessage=e=>{if(typeof e.data!=='string'||e.data.length>4000)return;let m;try{m=JSON.parse(e.data)}catch{return}if(m&&typeof m==='object')this.host?this.vomGast(g,m):this.vomHost(m)};
    f.onmessage=e=>{const d=lies(e.data);if(!d)return;if(this.host){if(g.platz<1||d.l.length!==1||d.l[0].platz!==g.platz)return;this.melde('stand',d);for(const o of this.gaeste.values())if(o!==g&&o.platz>0)this.stand(o.f,e.data)}else{d.l=d.l.filter(a=>a.platz!==this.platz);if(d.l.length)this.melde('stand',d)}};
  }
  stand(f,b){try{if(f.readyState==='open'&&f.bufferedAmount<20000)f.send(b)}catch{}}
  zeige(b){if(this.host){for(const g of this.gaeste.values())if(g.platz>0)this.stand(g.f,b)}else if(this.f)this.stand(this.f,b)}
  vomGast(g,m){
    if(m.t==='uhr'&&Number.isFinite(m.a))return this.sende(g.c,{t:'uhr',a:m.a,h:performance.now()/1000});
    if(m.t==='hallo'&&g.platz<0){const p=this.namen.findIndex(n=>!n);if(p<1)return this.wire.drop(g.c);g.platz=p;let n=name(m.name),k=2;while(this.namen.includes(n))n=name(m.name).slice(0,11)+' '+k++;this.namen[p]=n;this.sende(g.c,{t:'platz',platz:p});this.lobby();return}
    if(g.platz<1)return;
    if(m.t==='geladen')this.melde('geladen',{platz:g.platz,id:m.id});
    else if(m.t==='ziel'&&Number.isFinite(m.zeit)&&Number.isFinite(m.beste)&&Number.isFinite(m.strafe)&&m.strafe>=0)this.melde('ziel',{platz:g.platz,id:m.id,zeit:m.zeit,beste:m.beste,strafe:Math.min(600,m.strafe)});
  }
  vomHost(m){
    if(m.t==='uhr'&&Number.isFinite(m.a)&&Number.isFinite(m.h)){const n=performance.now()/1000,rtt=n-m.a;if(rtt<this.rtt*1.15){this.rtt=Math.min(this.rtt,rtt);const v=m.h+rtt/2-n;this.versatz=this.versatz?this.versatz+(v-this.versatz)*(Math.abs(v-this.versatz)>.05?1:.3):v}return}
    if(m.t==='platz'&&Number.isInteger(m.platz)&&m.platz>0&&m.platz<6){this.platz=m.platz;return}
    if(m.t==='lobby'&&Array.isArray(m.namen)&&m.namen.length===6){this.namen=m.namen.map(n=>n?name(n):null);this.melde('lobby',m);return}
    if(m.t==='laden'&&Number.isInteger(m.id)&&Array.isArray(m.feld)&&m.feld.length<7&&m.feld.every(a=>Number.isInteger(a.platz)&&a.platz>=0&&a.platz<6)&&m.feld.some(a=>a.platz===this.platz))this.melde('laden',{id:m.id,abend:!!m.abend,feld:m.feld.map(a=>({platz:a.platz,name:name(a.name),ki:!!a.ki}))});
    else if(m.t==='los'&&Number.isFinite(m.um))this.melde('los',{um:m.um,id:m.id});
    else if(m.t==='ergebnis'&&Array.isArray(m.liste))this.melde('ergebnis',{fertig:!!m.fertig,liste:m.liste.slice(0,6).map(e=>({platz:e.platz|0,name:name(e.name),zeit:Number.isFinite(e.zeit)?e.zeit:null,beste:Number.isFinite(e.beste)?e.beste:null,strafe:+e.strafe||0,aus:!!e.aus}))});
    else if(m.t==='weg'&&Number.isInteger(m.platz))this.melde('weg',m.platz);
    else if(m.t==='zurueck')this.melde('zurueck');
    else if(m.t==='schluss'){this.zu=true;this.wire.end();this.melde('ende','Der Gastgeber hat den Raum geschlossen.')}
  }
  lobby(){this.alle({t:'lobby',namen:this.namen});this.melde('lobby',{namen:this.namen})}
  verloren(c){
    if(this.zu)return;
    if(this.host){const g=this.gaeste.get(c);this.gaeste.delete(c);if(g?.platz>0){this.namen[g.platz]=null;this.alle({t:'weg',platz:g.platz});this.melde('weg',g.platz);this.lobby()}}
    else{this.zu=true;clearTimeout(this.takt);this.wire.end();this.melde('ende','Die Verbindung zum Gastgeber ist abgebrochen.')}
  }
  schliesse(){if(this.zu)return;this.zu=true;clearTimeout(this.takt);if(this.host)this.alle({t:'schluss'});setTimeout(()=>this.wire.end(),this.host?150:0)}
}
export {GAESTE};
