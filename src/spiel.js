import * as THREE from 'three';
import {P,N,DS,LAENGE,HW,KURVEN,QUELLE,tempoprofil,rahmen,hoehe,umlauf,abstand,idx,mix,IDEAL} from './strecke.js';
import {Auto,Fahrer,beruehrung,DT} from './auto.js';
import {baueWelt,himmel,gemein,ladeBilder} from './welt.js';
import {Wagenpark,Cockpit,FARBEN} from './wagen.js';
import {Ton} from './ton.js';
import {Raum,packe,lies,codeAus,name as sauber} from './raum.js';
import {extraServer} from './wire.js';
const $=id=>document.getElementById(id),klemm=(x,a,b)=>Math.max(a,Math.min(b,x)),RUNDEN=2,KI_NAMEN=['Du','Inês','Tomás','Beatriz','Rui','Carla'];
const lade=(k,v)=>{try{return JSON.parse(localStorage.getItem('browserrace.'+k))??v}catch{return v}},merke=(k,v)=>{try{localStorage.setItem('browserrace.'+k,JSON.stringify(v))}catch{}};
export const uhr=t=>{if(t==null||!Number.isFinite(t))return'–';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+(Math.floor(s*1000)/1000).toFixed(3)};
const opt={kamera:0,linie:true,ton:true,abend:false,hilfe:true,name:'',gueteAuto:true,...lade('einstellungen',{})};
// Darstellung
const canvas=$('bild');let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}catch{$('fehler').hidden=false;throw Error('WebGL 2 fehlt')}
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.info.autoReset=false;
const scene=new THREE.Scene,cam=new THREE.PerspectiveCamera(60,1,.08,4200),hinten=new THREE.PerspectiveCamera(38,4,.3,900);
const sonne=new THREE.DirectionalLight(0xfff1dc,3.1),himmelslicht=new THREE.HemisphereLight(0xbdd4ee,0x6b5a3c,1.5);sonne.castShadow=true;sonne.shadow.mapSize.set(2048,2048);Object.assign(sonne.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:260});sonne.shadow.bias=-.0004;sonne.shadow.normalBias=.05;scene.add(sonne,sonne.target,himmelslicht);
const profil=tempoprofil(.985);let sonnenstand;
function tageszeit(){sonnenstand=himmel(renderer,scene,opt.abend);sonne.color.set(opt.abend?0xffa860:0xfff1dc);sonne.intensity=opt.abend?3.2:3.1;himmelslicht.color.set(opt.abend?0x8fa0cc:0xbdd4ee);himmelslicht.intensity=opt.abend?1.05:1.5;scene.environmentIntensity=opt.abend?.75:.85}
await ladeBilder();tageszeit();baueWelt(scene,profil);const park=new Wagenpark(scene,7),cockpit=new Cockpit;scene.add(cockpit.gruppe);cockpit.gruppe.matrixAutoUpdate=false;
// Staub und Reifenrauch in einem Zeichenaufruf
const staub=(()=>{const n=220,p=new Float32Array(n*3).fill(-999),a=new Float32Array(n*4),v=[],g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aS',new THREE.BufferAttribute(a,4));const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uH:{value:900}},vertexShader:'attribute vec4 aS;varying vec4 vS;uniform float uH;void main(){vS=aS;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(uH*(.5+(1.-aS.x)*2.6)/-q.z,0.,420.);}',fragmentShader:'varying vec4 vS;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,r)*vS.x*.26;if(a<.004)discard;gl_FragColor=vec4(vS.yzw,a);}'}),o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=3;scene.add(o);let k=0;
  return{m,neu(x,y,z,kies){const i=k++%n;p.set([x+(Math.random()-.5)*.5,y+.15,z+(Math.random()-.5)*.5],i*3);a.set([1,...(kies?[.62,.52,.38]:[.8,.8,.82])],i*4);v[i]=[(Math.random()-.5)*1.5,.6+Math.random(),(Math.random()-.5)*1.5]},lauf(dt){let lebt=false;for(let i=0;i<n;i++)if(a[i*4]>0){lebt=true;a[i*4]=Math.max(0,a[i*4]-dt*1.1);for(let c=0;c<3;c++)p[i*3+c]+=v[i][c]*dt}o.visible=lebt;if(lebt)g.attributes.position.needsUpdate=g.attributes.aS.needsUpdate=true}}})();
// Spielstand
const ton=new Ton;ton.an=opt.ton;
let phase='menue',modus=null,autos=[],ich=null,zeit=0,rest=0,gruen=0,ampel=-1,raum=null,rennId=0,geist=null,spur=[],bestzeit=lade('bestzeit',null),kurve=null,ergebnis=[],strafe=0,neben=0,ungueltig=false,rundenstart=0,letzte=null,besteRunde=null,fertig=false,delta=null,meldung='',meldBis=0,pilot=false,letzterFrame=0,fristUhr=0,erwartet=new Set;
const jetzt=()=>raum?raum.jetzt():zeit;
class Fremd{constructor(platz,name){Object.assign(this,{platz,name,fremd:true,x:0,z:0,gier:0,vx:0,vy:0,w:0,lenk:0,bremse:0,gas:0,s:0,d:0,runde:-1,rad:0,ax:0,ay:0,ex:0,ez:0,eg:0,zeit:-1,dreh:3000,basis:null,stoss:0})}
  nimm(st,zt){if(zt<=this.zeit)return;const alt=this.basis&&[this.x,this.z,this.gier];this.zeit=zt;this.basis=st;if(alt){this.rechne(0,true);this.ex=alt[0]-this.x;this.ez=alt[1]-this.z;this.eg=Math.atan2(Math.sin(alt[2]-this.gier),Math.cos(alt[2]-this.gier));if(Math.hypot(this.ex,this.ez)>9)this.ex=this.ez=this.eg=0}else this.rechne(0,true)}
  rechne(dt,roh){const b=this.basis;if(!b)return;const alter=klemm(jetzt()-this.zeit,0,.4),vv=this.vx;this.gier=b.gier+b.w*alter;const m=b.gier+b.w*alter*.5,c=Math.cos(m),s=Math.sin(m);this.x=b.x+(b.vx*c-b.vy*s)*alter;this.z=b.z+(b.vx*s+b.vy*c)*alter;const still=jetzt()-this.zeit>1;Object.assign(this,{vx:still?0:b.vx,vy:b.vy,w:b.w,lenk:b.lenk,bremse:b.bremse,gas:b.gas,runde:b.runde});
    if(!roh){const f=Math.exp(-dt*9);this.ex*=f;this.ez*=f;this.eg*=f;this.x+=this.ex;this.z+=this.ez;this.gier+=this.eg;this.ax+=((this.vx-vv)/Math.max(dt,.004)-this.ax)*.08;this.ay=this.vx*this.w}
    const o=ort(this.x,this.z,b.s);this.s=o.s;this.d=o.d;this.r=o.r;this.y=hoehe(o.r,o.d);this.rad+=this.vx/.345*dt;this.dreh=3500+(this.vx*37)%4800}
  geschw(){const c=Math.cos(this.gier),s=Math.sin(this.gier);return[this.vx*c-this.vy*s,this.vx*s+this.vy*c]}
}
import {orten as ort} from './strecke.js';
const startplatz=k=>[-(6+k*9)-2.4,k%2?3.6:-3.6];
function neuesAuto(platz,name,ki){const a=new Auto;a.platz=platz;a.name=name;if(ki)a.ki=new Fahrer(profil,ki,(platz%3-1)*1.3);return a}
function grund(){zeit=0;rest=0;ampel=-1;ergebnis=[];strafe=0;neben=0;ungueltig=false;rundenstart=0;letzte=null;fertig=false;delta=null;spur=[];besteRunde=null;meldBis=0;clearTimeout(fristUhr)}
// Vergleichsrunde des Prüffahrers, einmal vorab gerechnet
let referenz;const refRunde=()=>{if(referenz)return referenz;const a=new Auto,f=new Fahrer(profil,.97),sp=[];a.stelle(-350,mix(IDEAL,-350),62);a.runde=-1;let t=0,e,n=0,t0=0;while(t<200){if(n%4===0)e=f.denke(a);const r=a.runde;a.schritt(e);t+=DT;if(a.runde===0&&r<0){t0=t}if(a.runde===1)break;if(a.runde===0&&n%24===0)sp.push([+(t-t0).toFixed(3),a.x,a.z,a.gier,a.s]);n++}return referenz={zeit:t-t0,spur:sp,name:'Prüffahrer'}};
const amGeist=(g,t)=>{const s=g.spur;let a=0,b=s.length-1;while(b-a>1){const m=a+b>>1;s[m][0]<=t?a=m:b=m}const u=s[a],v=s[b],f=klemm((t-u[0])/(v[0]-u[0]||1),0,1),dg=Math.atan2(Math.sin(v[3]-u[3]),Math.cos(v[3]-u[3]));return[u[1]+(v[1]-u[1])*f,u[2]+(v[2]-u[2])*f,u[3]+dg*f,u[4]]};
const zeitBei=(g,s)=>{const l=g.spur;let a=0,b=l.length-1;if(s<l[0][4])return l[0][0];while(b-a>1){const m=a+b>>1;l[m][4]<=s?a=m:b=m}const u=l[a],v=l[b];return u[0]+(v[0]-u[0])*klemm((s-u[4])/(v[4]-u[4]||1),0,1)};
function fliegend(){grund();const s=modus==='kurve'?umlauf(KURVEN[kurve-1][1]*DS-230):LAENGE-420,d=mix(IDEAL,s),v=profil[idx(Math.floor(s/DS))]*.93;ich.stelle(s,d,v);const r=rahmen(s),q=rahmen(s+12);ich.gier=Math.atan2(q.z+q.nz*mix(IDEAL,s+12)-r.z-r.nz*d,q.x+q.nx*mix(IDEAL,s+12)-r.x-r.nx*d);ich.runde=-1;rundenstart=null;eingabe.lenk=0;kameraSprung=true}
function beginne(m){modus=m;grund();$('hud').hidden=false;document.body.dataset.phase='rennen';schliesseAlle();
  if(m==='runde'||m==='kurve'){ich=neuesAuto(0,'Du');autos=[ich];geist=bestzeit?.spur?bestzeit:refRunde();fliegend();phase='rennen';sage(m==='kurve'?'Kurve '+kurve:'Die Zeit läuft ab der Ziellinie')}
  else if(m==='ki'){geist=null;autos=KI_NAMEN.map((n,i)=>neuesAuto(i,n,i?[.0,.985,.97,.955,.94,.925][i]:0));ich=autos[0];const reihe=[1,2,3,0,4,5];autos.forEach(a=>{const[s,d]=startplatz(reihe.indexOf(a.platz));a.stelle(s,d,0);a.runde=-1;a.platzNr=0});phase='start';gruen=4.2}
  kameraSprung=true;canvas.focus({preventScroll:true})}
function beginneOnline(d){modus='online';grund();geist=null;rennId=d.id;opt.abend!==d.abend&&(opt.abend=d.abend,tageszeit());
  autos=d.feld.map((f,k)=>{let a;if(f.platz===raum.platz)a=ich=neuesAuto(f.platz,f.name);else if(f.ki&&raum.host)a=neuesAuto(f.platz,f.name,.965-.015*k);else a=new Fremd(f.platz,f.name);const[s,q]=startplatz(k);if(a.fremd){const r=rahmen(s);Object.assign(a,{x:r.x+r.nx*q,z:r.z+r.nz*q,gier:Math.atan2(r.tz,r.tx),s:umlauf(s),d:q,r,y:hoehe(r,q)})}else{a.stelle(s,q,0);a.runde=-1}a.kiFeld=f.ki;return a});
  phase='start';gruen=Infinity;$('hud').hidden=false;document.body.dataset.phase='rennen';schliesseAlle();kameraSprung=true;sage('Warte auf alle Geräte');bild(0);requestAnimationFrame(()=>requestAnimationFrame(()=>{if(raum)raum.host?geladen(0,d.id):raum.sende(raum.kanal,{t:'geladen',id:d.id})}))}
// Gastgeber
function starteRaum(){if(!raum?.host||phase!=='menue')return;const da=raum.namen.map((n,i)=>n&&{platz:i,name:n}).filter(Boolean),ki=$('mitKi').checked;if(da.length<2&&!ki){status('Es ist noch niemand beigetreten.');return}raum.wire.lock();const frei=[0,1,2,3,4,5].filter(p=>!raum.namen[p]);if(ki)for(const p of frei)da.push({platz:p,name:KI_NAMEN[p]||'KI '+p,ki:true});const feld=da.sort(()=>Math.random()-.5),d={t:'laden',id:++rennId,abend:opt.abend,feld};erwartet=new Set([0,...[...raum.gaeste.values()].filter(g=>g.platz>0).map(g=>g.platz)]);raum.alle(d);beginneOnline(d);clearTimeout(fristUhr);fristUhr=setTimeout(los,20000)}
function geladen(p,id){if(id!==rennId||!raum?.host||gruen<Infinity)return;erwartet.delete(p);if(!erwartet.size)los()}
function los(){if(!raum?.host||gruen<Infinity)return;clearTimeout(fristUhr);const um=raum.jetzt()+4.5;raum.alle({t:'los',um,id:rennId});gruen=um;meldBis=0}
function zielEin(e){if(!raum?.host||ergebnis.some(x=>x.platz===e.platz))return;const a=autos.find(a=>a.platz===e.platz);if(!a)return;ergebnis.push({...e,name:a.name});if(ergebnis.length===1)fristUhr=setTimeout(()=>ergebnisse(true),60000);ergebnisse(false)}
function ergebnisse(zwang){if(!raum?.host)return;const offen=autos.filter(a=>!ergebnis.some(e=>e.platz===a.platz)),ende=zwang||!offen.length;const l=[...ergebnis].sort((a,b)=>a.zeit+a.strafe-b.zeit-b.strafe);if(ende)offen.forEach(a=>l.push({platz:a.platz,name:a.name,zeit:null,beste:null,strafe:0,aus:true}));if(ende)clearTimeout(fristUhr);raum.alle({t:'ergebnis',liste:l,fertig:ende});zeigeErgebnis(l,ende)}
function verlasse(text){const r=raum;raum=null;r?.schliesse();$('raumcode').value='';zumMenue();if(text)sageMenue(text)}
function raumMeldung(art,d){
  if(art==='status')status(d);else if(art==='bereit'){$('code').textContent=d;$('codeKasten').hidden=false;$('teile').textContent=location.protocol==='file:'?'Code kopieren':'Link kopieren';status('Raum offen. Schicke deinen Freunden den Code.')}
  else if(art==='lobby')lobby(d.namen);else if(art==='laden')beginneOnline(d);else if(art==='los'){if(d.id===rennId){gruen=d.um;meldBis=0}}else if(art==='geladen')geladen(d.platz,d.id);
  else if(art==='stand'){for(const st of d.l){const a=autos.find(a=>a.fremd&&a.platz===st.platz);a?.nimm(st,d.zeit)}}
  else if(art==='ziel'){if(d.id===rennId)zielEin(d)}else if(art==='ergebnis')zeigeErgebnis(d.liste,d.fertig);
  else if(art==='weg'){const a=autos.find(a=>a.platz===d);if(a&&phase!=='menue'){sage(a.name+' hat das Rennen verlassen');autos=autos.filter(x=>x!==a);erwartet.delete(d);if(raum.host){if(gruen===Infinity&&!erwartet.size)los();else if(ergebnis.length)ergebnisse(false)}}}
  else if(art==='zurueck'){zumMenue(true);oeffne('online');lobbyAnsicht()}else if(art==='ende')verlasse(d)}
function lobby(n){$('fahrerliste').replaceChildren(...n.map((x,i)=>{const l=document.createElement('li');l.textContent=x||'frei';l.className=x?'':'frei';l.style.setProperty('--f',FARBEN[i][0]);if(x&&raum?.platz===i)l.append(Object.assign(document.createElement('small'),{textContent:' du'}));return l}));$('starten').hidden=!raum?.host;$('mitKiZeile').hidden=!raum?.host;if(!raum?.host)status('Der Gastgeber startet das Rennen.');lobbyAnsicht()}
const lobbyAnsicht=()=>{$('onlineWahl').hidden=!!raum;$('lobby').hidden=!raum},status=t=>{$('status').textContent=t};
async function oeffneRaum(host){const n=sauber($('name').value||'Fahrer');opt.name=n;speicher();let turn;try{turn=extraServer($('turn').value.trim(),$('turnUser').value.trim(),$('turnPass').value)}catch(e){return status(e.message)}
  const code=host?null:codeAus($('raumcode').value);if(!host&&!code)return status('Füge den vollständigen Raumcode ein (32 Zeichen).');raum=new Raum(host,n,code,turn,raumMeldung);lobby(host?raum.namen:Array(6).fill(null));$('codeKasten').hidden=true;status(host?'Raum wird geöffnet …':'Verbinde …');try{await raum.start()}catch(e){const r=raum;raum=null;r?.schliesse();lobbyAnsicht();status(e.message)}}
// Eingabe
const taste=new Set,eingabe={lenk:0,gas:0,bremse:0},touch={lenk:0,gas:0,bremse:0,aktiv:false};let kameraSprung=true,blick=0;
const spielt=()=>phase==='rennen'||phase==='start'||phase==='ziel';
addEventListener('keydown',e=>{if(e.target.matches?.('input,textarea')||e.metaKey||e.ctrlKey||e.altKey)return;if(!spielt()&&phase!=='pause')return;const k=e.code;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(k)&&spielt())e.preventDefault();if(e.repeat)return;if(k==='Escape'||k==='KeyP'){if(document.querySelector('dialog[open]')&&phase!=='pause')return;e.preventDefault();return phase==='pause'?weiter():pause()}if(phase==='pause')return;taste.add(k);
  if(k==='KeyC')kamera();if(k==='KeyL')schalte('linie');if(k==='KeyU')schalte('ton');if(k==='KeyR'||k==='KeyT')zuruecksetzen();if(k==='KeyM')schalte('hilfe')});
addEventListener('keyup',e=>taste.delete(e.code));addEventListener('blur',()=>{taste.clear();touch.gas=touch.bremse=touch.lenk=0});document.addEventListener('visibilitychange',()=>{if(document.hidden&&modus!=='online'&&(phase==='rennen'||phase==='start'))pause()});
let padAlt=[];
function lies_eingabe(dt){const an=(...k)=>k.some(x=>taste.has(x));let l=(an('KeyD','ArrowRight')?1:0)-(an('KeyA','ArrowLeft')?1:0),g=an('KeyW','ArrowUp')?1:0,b=an('KeyS','ArrowDown')?1:0,analog=false;blick=an('KeyV')?1:0;
  if(touch.aktiv){if(touch.lenk||!l){l=touch.lenk;analog=true}g=Math.max(g,touch.gas);b=Math.max(b,touch.bremse)}
  const p=[...(navigator.getGamepads?.()||[])].find(p=>p?.connected&&p.axes.length);if(p){const x=p.axes[0],t=Math.abs(x)<.06?0:(Math.abs(x)-.06)/.94*Math.sign(x);if(t&&!l){l=Math.sign(t)*Math.abs(t)**1.5;analog=true}g=Math.max(g,p.buttons[7]?.value||0);b=Math.max(b,p.buttons[6]?.value||0);if(p.buttons[4]?.pressed)blick=1;const jetztP=p.buttons.map(q=>q.pressed);if(jetztP[3]&&!padAlt[3])kamera();if(jetztP[8]&&!padAlt[8])zuruecksetzen();if(jetztP[9]&&!padAlt[9])phase==='pause'?weiter():pause();padAlt=jetztP}
  // Tasten kennen nur an und aus, deshalb läuft der Lenkwert weich nach
  if(analog)eingabe.lenk+=(l-eingabe.lenk)*Math.min(1,dt*18);else{const v=ich?Math.abs(ich.vx):0,r=l===0||l*eingabe.lenk<0?6.5:3.4-Math.min(1.4,v*.022);eingabe.lenk+=klemm(l-eingabe.lenk,-r*dt,r*dt)}eingabe.gas=g;eingabe.bremse=b}
function zuruecksetzen(){if(phase!=='rennen'||!ich)return;if(modus==='runde'||modus==='kurve')return fliegend();const s=ich.s,r=ich.runde;ich.stelle(s,klemm(ich.d,-3,3),0);ich.runde=r;ich.frei=2.5;kameraSprung=true}
function kamera(){opt.kamera=(opt.kamera+1)%3;kameraSprung=true;speicher();sage(['Verfolger','Cockpit','Motorhaube'][opt.kamera])}
const speicher=()=>merke('einstellungen',{kamera:opt.kamera,linie:opt.linie,ton:opt.ton,abend:opt.abend,hilfe:opt.hilfe,name:opt.name});
function schalte(k){opt[k]=!opt[k];speicher();if(k==='ton')ton.schalte(opt.ton);if(k==='abend')tageszeit();const w={linie:'Ideallinie',ton:'Ton',hilfe:'Fahrhilfen',abend:'Abendlicht'}[k];sage(w+(opt[k]?' an':' aus'));schalterZeigen()}
const schalterZeigen=()=>document.querySelectorAll('[data-schalter]').forEach(b=>b.setAttribute('aria-pressed',opt[b.dataset.schalter]));
// Ablauf
function pause(){if(!spielt())return;if(modus==='online'){oeffne('pause');return}phaseVor=phase;phase='pause';ton.ruhe();oeffne('pause')}let phaseVor='rennen';
function weiter(){if(phase==='pause')phase=phaseVor;$('pause').close();letzterFrame=0;canvas.focus({preventScroll:true})}
function zumMenue(behalten){phase='menue';if(!behalten)modus=null;grund();ton.ruhe();$('hud').hidden=true;document.body.dataset.phase='menue';schliesseAlle();buehne();oeffne('start');bestAnzeigen()}
function buehne(){const a=new Auto;a.platz=0;a.name='';a.stelle(KURVEN[4][1]*DS+66,-1.5,0);a.lenk=-.32;a.gier+=.12;ich=a;autos=[a];geist=null}
const sage=(t,ms=2200)=>{meldung=t;meldBis=performance.now()+ms;$('meldung').textContent=t},sageMenue=t=>{$('hinweis').textContent=t;$('hinweis').hidden=!t};
function rundeFertig(t){ // t = Rundenzeit
  letzte=t;const gut=!ungueltig;if(gut&&(besteRunde==null||t<besteRunde))besteRunde=t;
  if(modus==='runde'){if(gut&&(!bestzeit||t<bestzeit.zeit)){bestzeit={zeit:t,spur:spur.map(x=>[+x[0].toFixed(3),+x[1].toFixed(2),+x[2].toFixed(2),+x[3].toFixed(4),+x[4].toFixed(1)]),name:'deine Bestzeit'};merke('bestzeit',bestzeit);geist=bestzeit;sage('Bestzeit '+uhr(t),4000)}else sage(gut?uhr(t):'Runde ungültig, neben der Strecke',3500)}}
function streckenwacht(a,dt){const drueber=Math.abs(a.d)>P[a.r.i][HW]+2.35;if(drueber&&a.vx>8){const vor=neben;neben+=dt;if(modus==='runde'&&!ungueltig&&rundenstart!=null){ungueltig=true;sage('Runde ungültig')}if((modus==='ki'||modus==='online')&&vor<.6&&neben>=.6&&!fertig){strafe+=2;sage('Neben der Strecke: +2 Sekunden')}}else if(!drueber)neben=0}
function schritt(){
  const t=jetzt();if(phase==='start'&&t<gruen){for(const a of autos)if(!a.fremd)a.dreh+=((a===ich?1900+eingabe.gas*4800:2600)-a.dreh)*DT*8;return}
  if(phase==='start'){phase='rennen';rundenstart=gruen;ton.piep(880,.5)}
  nr++;const lauf=(a,e)=>{const vor=a.runde;a.schritt(e,a.ki?true:opt.hilfe);if(a.runde!==vor)ueberLinie(a,vor)};
  for(const a of autos){if(a.fremd)continue;let e;if(a.ki||(a===ich&&(pilot||fertig))){a.fahrer??=a.ki||new Fahrer(profil,fertig?.8:pilot);if(nr%4===0||!a.e)a.e=a.fahrer.denke(a,autos);e=a.e;if(a.imZiel)e.gas*=.5}else{delete a.fahrer;e=eingabe}lauf(a,e)}
  if(modus==='ki'||modus==='online')for(let i=0;i<autos.length;i++)for(let j=i+1;j<autos.length;j++){let a=autos[i],b=autos[j];if(a.fremd&&b.fremd)continue;if(a.frei>0||b.frei>0)continue;if(a.fremd)[a,b]=[b,a];if(b.fremd&&!b.basis)continue;beruehrung(a,b,b.fremd?1:.5)}
  streckenwacht(ich,DT);
  if((modus==='runde'||modus==='kurve')&&rundenstart!=null&&nr%24===0)spur.push([t-rundenstart,ich.x,ich.z,ich.gier,ich.s])}
let nr=0;
function ueberLinie(a,vor){const t=jetzt()-Math.min(.02,a.s/Math.max(5,a.vx));if(a.runde<=vor)return; // rückwärts zählt nicht
  if(a===ich){if(modus==='runde'||modus==='kurve'){if(rundenstart!=null&&vor>=0&&spur.length>400)rundeFertig(t-rundenstart);rundenstart=t;spur=[];ungueltig=false;a.runde=0;return}
    if(a.runde>0&&a.runde<=RUNDEN){rundeFertig(t-rundenstart);rundenstart=t;if(a.runde<RUNDEN)sage('Letzte Runde · '+uhr(letzte),3000)}}
  if(a.runde>0)a.beste=Math.min(a.beste??1e9,t-(a.rs??gruen));a.rs=a.runde>=0?(a.runde===0?gruen:t):undefined;
  if(a.runde===RUNDEN&&!a.imZiel){a.imZiel=true;const e={platz:a.platz,zeit:t-gruen,beste:a===ich?besteRunde??a.beste:a.beste,strafe:a===ich?strafe:0};if(a===ich){fertig=true;phase='ziel';sage('Im Ziel',3000)}
    if(modus==='ki'){ergebnis.push({...e,name:a.name});if(fertig){const l=[...ergebnis].sort((x,y)=>x.zeit+x.strafe-y.zeit-y.strafe);setTimeout(()=>{if(modus==='ki'&&phase==='ziel')zeigeErgebnis(l,l.length===autos.length)},a===ich?1800:0)}}
    else if(modus==='online'){if(raum.host)zielEin({...e});else raum.sende(raum.kanal,{t:'ziel',id:rennId,...e})}}}
function zeigeErgebnis(l,ende){if(!fertig&&!ende)return;if(phase!=='ziel'){phase='ziel';fertig=true}$('ergebnisTitel').textContent=(()=>{const p=l.findIndex(e=>e.platz===ich.platz&&!e.aus);return p<0?'Rennen beendet':p===0?'Gewonnen':'Platz '+(p+1)})();const erste=l[0]?.zeit+l[0]?.strafe;$('tabelle').replaceChildren(...l.map((e,i)=>{const r=document.createElement('tr');if(e.platz===ich.platz)r.className='ich';[i+1,e.name,e.aus?'nicht im Ziel':i?'+'+(e.zeit+e.strafe-erste).toFixed(3):uhr(e.zeit+e.strafe),uhr(e.beste),e.strafe?'+'+e.strafe+' s':''].forEach(x=>r.append(Object.assign(document.createElement('td'),{textContent:x})));return r}));$('nochOffen').hidden=ende;$('nochmal').hidden=modus==='online'&&!raum?.host;$('nochmal').textContent=modus==='online'?'Zurück in den Raum':'Noch einmal';$('nochmal').disabled=modus==='online'&&!ende;if(!$('ergebnis').open)oeffne('ergebnis')}
// Kamera
const kp=new THREE.Vector3,kz=new THREE.Vector3,v1=new THREE.Vector3,v2=new THREE.Vector3;let kg=0,wackel=0,fov=60;const ruhig=matchMedia('(prefers-reduced-motion:reduce)');
function kameraLauf(dt,a,st){
  if(phase==='menue'){const t=ruhig.matches?0:performance.now()/9000,w=a.gier+.62+Math.sin(t)*.16,r=6.6;cam.position.set(a.x+Math.cos(w)*r,a.y+1.25+Math.sin(t*.7)*.12,a.z+Math.sin(w)*r);const breit=cam.aspect>1.1;v1.set(a.x,a.y+.72,a.z);if(breit)v1.addScaledVector(v2.set(Math.sin(w),0,-Math.cos(w)),1.55);cam.fov=breit?40:62;cam.lookAt(v1);cam.updateProjectionMatrix();return}
  const v=Math.abs(a.vx),m=opt.kamera;wackel=ruhig.matches?0:a.stoss*.25+(a.boden===1?.012:a.boden>=3?.03:0)*Math.min(1,v/20);const w=()=>(Math.random()-.5)*wackel;let ziel=60;
  if(m===0||(phase==='ziel'&&m!==0)){const dg=Math.atan2(Math.sin(a.gier-kg),Math.cos(a.gier-kg));kg=kameraSprung?a.gier:kg+dg*Math.min(1,dt*(5.5+v*.05));const g=kg+(blick?Math.PI:0),r=5.7+Math.min(1.1,v*.014);v1.set(a.x-Math.cos(g)*r,a.y+1.95,a.z-Math.sin(g)*r);const o=ort(v1.x,v1.z,a.s),h=hoehe(o.r,klemm(o.d,-30,30))+1.1;v1.y=Math.max(v1.y,h);kp.y=kameraSprung?v1.y:kp.y+(v1.y-kp.y)*Math.min(1,dt*9);cam.position.set(v1.x+w(),kp.y+w(),v1.z);kz.set(a.x+Math.cos(g)*4,a.y+.95+(rahmen(a.s+12).h-a.r.h)*.25,a.z+Math.sin(g)*4);cam.lookAt(kz);ziel=58+v*.17}
  else{const M=st.karo,c=m===1;v1.set(c?-.17:.98,c?1.045:.98,c?-.36:0).applyMatrix4(M);cam.position.copy(v1);cam.position.y+=w()*.3;v2.set(blick?-8:8,(c?.72:.55)+(c?0:0),(c?-.3:0)+(blick?0:a.lenk*3.2)).applyMatrix4(M);cam.up.set(0,1,0).transformDirection(M).lerp(v1.set(0,1,0),.35).normalize();cam.lookAt(v2);cam.up.set(0,1,0);ziel=c?64+v*.06:66+v*.12}
  if(cam.aspect<1)ziel+=14;fov=kameraSprung?ziel:fov+(ziel-fov)*Math.min(1,dt*3);cam.fov=fov;cam.updateProjectionMatrix();kameraSprung=false}
const staende=new Map;
function stand(a){let s=staende.get(a);if(!s)staende.set(a,s={});const r=a.r,c=Math.cos(a.gier),q=Math.sin(a.gier),vo=r.tx*c+r.tz*q,qu=-r.tx*q+r.tz*c;Object.assign(s,{x:a.x,y:a.y,z:a.z,gier:a.gier,nick:Math.atan(r.hang*vo-r.bank*qu),wank:Math.atan(-(r.hang*qu+r.bank*vo)),lenk:a.lenk,rad:a.rad,bremse:a.bremse>.05?1:0,platz:a.platz,innen:a===ich&&opt.kamera>0&&phase!=='ziel'&&phase!=='menue',geist:false,nickK:klemm(a.ax*.0021,-.032,.02),rollK:klemm(-a.ay*.0019,-.035,.035)});s.innen2=s.innen&&opt.kamera===1;return s}
let spiegelTakt=0,letzterDruck=0;
function bild(dt){
  const l=autos.map(stand),st=staende.get(ich);
  if(geist&&spielt()&&rundenstart!=null&&modus==='runde'){const g=amGeist(geist,jetzt()-rundenstart);if(Math.hypot(g[0]-ich.x,g[1]-ich.z)>3){geist.a??={r:null,ax:0,ay:0,lenk:0,rad:0,bremse:0,platz:3};const o=ort(g[0],g[1],g[4]??g[3]),A=geist.a;Object.assign(A,{x:g[0],z:g[1],gier:g[2],r:o.r,y:hoehe(o.r,o.d)});const q=stand(A);q.geist=true;l.push(q)}}
  park.zeige(l);cockpit.gruppe.visible=st.innen2;if(st.innen2){cockpit.gruppe.matrix.copy(st.karo);cockpit.gruppe.matrixWorldNeedsUpdate=true;cockpit.rad.rotation.x=ich.lenk*4.2;cockpit.arme.position.y=0}
  kameraLauf(dt,ich,st);
  const vx=Math.cos(ich.gier),vz=Math.sin(ich.gier),mitte=phase==='menue'?0:16;sonne.target.position.set(ich.x+vx*mitte,ich.y,ich.z+vz*mitte);sonne.position.copy(sonne.target.position).addScaledVector(sonnenstand,130);
  gemein.uLinie.value=opt.linie&&phase!=='menue'&&!fertig?1:0;gemein.uV.value=Math.abs(ich.vx);gemein.uS.value=ich.s;staub.m.uniforms.uH.value=canvas.height;
  renderer.info.reset();renderer.shadowMap.needsUpdate=true;
  if(st.innen2&&spiegelTakt++%2===0){v1.set(-.9,1.12,0).applyMatrix4(st.karo);hinten.position.copy(v1);v2.set(-20,.7,0).applyMatrix4(st.karo);hinten.lookAt(v2);cockpit.gruppe.visible=false;park.k.count=park.a.count=l.length;const li=gemein.uLinie.value;gemein.uLinie.value=0;renderer.setRenderTarget(cockpit.ziel);renderer.render(scene,hinten);renderer.setRenderTarget(null);gemein.uLinie.value=li;cockpit.gruppe.visible=true}
  renderer.render(scene,cam)}
// Auflösung folgt der gemessenen Bildzeit
let skala=1,mess=[],ruhe=0,takt=16.7;const groesse=()=>{const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2)*skala);renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};addEventListener('resize',groesse);groesse();
function guete(ms){if(ms>120)return;mess.push(ms);if(mess.length<50)return;mess.sort((a,b)=>a-b);const m=mess[25],s=mess[40];takt=Math.min(takt,Math.max(6,mess[8]));mess=[];if(m>20||s>24){if(skala>.5){skala=Math.max(.5,skala*.86);groesse()}ruhe=0}else if(skala<1&&++ruhe>8&&s<takt*1.15){skala=Math.min(1,skala*1.08);ruhe=0;groesse()}}
// Anzeige
const setze=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t};let hudAlt=0;
const karte=(()=>{const c=$('karte'),x=c.getContext('2d'),xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),k=Math.min(168/(x1-x0),256/(z1-z0)),f=(a,b)=>[(a-x0)*k+12,(b-z0)*k+12];c.width=(x1-x0)*k+24;c.height=(z1-z0)*k+24;const h=document.createElement('canvas');h.width=c.width;h.height=c.height;const y=h.getContext('2d');y.lineJoin='round';for(const[w,s]of[[9,'rgba(8,12,16,.75)'],[4,'#f4f1e8']]){y.lineWidth=w;y.strokeStyle=s;y.beginPath();P.forEach((p,i)=>y[i?'lineTo':'moveTo'](...f(p[0],p[1])));y.closePath();y.stroke()}const pfad='M'+P.filter((_,i)=>i%4===0).map(p=>p[0]+','+p[1]).join('L')+'Z';
  return{pfad,box:[x0-50,z0-50,x1-x0+100,z1-z0+100].join(' '),male(){x.clearRect(0,0,c.width,c.height);x.drawImage(h,0,0);for(const a of[...autos].sort((a,b)=>(a===ich)-(b===ich))){const[u,v]=f(a.x,a.z);x.fillStyle=FARBEN[a.platz%6][0];x.strokeStyle=a===ich?'#fff':'#0b0f13';x.lineWidth=a===ich?3:2;x.beginPath();x.arc(u,v,a===ich?7:5.5,0,7);x.fill();x.stroke()}}}})();
const lichter=[...document.querySelectorAll('#ampel i')];
function hud(n){
  const t=jetzt();if(phase==='start'){const z=gruen===Infinity?0:klemm(Math.ceil(5-(gruen-t)/.8),0,5);if(z!==ampel){if(z>ampel&&z>0)ton.piep(440);ampel=z;$('ampel').hidden=false;lichter.forEach((l,i)=>l.className=i<z?'an':'')}}else if(ampel>=0){lichter.forEach(l=>l.className='gruen');ampel=-1;setTimeout(()=>{if(phase!=='start')$('ampel').hidden=true},900)}
  if(n-hudAlt<60)return;hudAlt=n;const v=Math.abs(ich.vx)*3.6;setze('tempo',String(Math.round(v)));setze('gang',ich.zurueck?'R':ich.vx<.5&&!eingabe.gas?'N':String(ich.gang+1));$('drehzahl').style.transform='scaleX('+klemm((ich.dreh-1500)/7800,0,1).toFixed(3)+')';$('drehzahl').classList.toggle('rot',ich.dreh>8500);$('pGas').style.transform='scaleY('+ich.gas.toFixed(2)+')';$('pBremse').style.transform='scaleY('+ich.bremse.toFixed(2)+')';
  const rz=rundenstart==null||phase==='start'?null:t-rundenstart;setze('rundenzeit',fertig?uhr(letzte):uhr(rz));setze('letzte',uhr(letzte));setze('beste',uhr(modus==='runde'?bestzeit?.zeit??null:besteRunde));
  if(modus==='runde'&&rz!=null&&geist){delta=rz-zeitBei(geist,ich.s);const e=$('delta');setze('delta',(delta<0?'−':'+')+Math.abs(delta).toFixed(2));e.className=delta<0?'gut':'schlecht';e.hidden=false;setze('gegen',(geist===bestzeit?'gegen deine Bestzeit ':'gegen den Prüffahrer ')+uhr(geist.zeit))}else{$('delta').hidden=true;setze('gegen',strafe?'Strafe +'+strafe+' s':'')}
  const rang=[...autos].sort((a,b)=>{const f=a=>a.runde*LAENGE+(a.runde<0?a.s-LAENGE+LAENGE:a.s);return f(b)-f(a)});if(modus==='ki'||modus==='online'){setze('position',(rang.indexOf(ich)+1)+'/'+autos.length);setze('runde','Runde '+klemm(ich.runde+1,1,RUNDEN)+'/'+RUNDEN);const L=$('rang');const txt=rang.map((a,i)=>i+a.name).join();if(L.dataset.t!==txt){L.dataset.t=txt;L.replaceChildren(...rang.map(a=>{const li=document.createElement('li');li.style.setProperty('--f',FARBEN[a.platz%6][0]);li.textContent=a===ich?'Du':a.name;if(a===ich)li.className='ich';return li}))}}else{setze('position',ungueltig?'ungültig':'');setze('runde',modus==='kurve'?'Kurve üben':'Schnelle Runde');if($('rang').childElementCount)$('rang').replaceChildren(),$('rang').dataset.t=''}
  let nk=null,nd=1e9;for(const k of KURVEN){const d=umlauf(k[1]*DS-ich.s);if(d<nd){nd=d;nk=k}}setze('kurveNr','Kurve '+nk[0]+(nk[2]>0?' rechts':' links'));setze('kurveM',Math.round(nd/10)*10+' m');
  const falsch=ich.r.tx*Math.cos(ich.gier)+ich.r.tz*Math.sin(ich.gier)<-.3&&ich.vx>3;if(falsch)sage('Falsche Richtung',400);$('meldung').hidden=n>meldBis;karte.male();
  if(st_innen())cockpit.anzeige(ich,uhr(rz),modus==='runde'&&rz!=null?delta:null)}
const st_innen=()=>opt.kamera===1&&cockpit.gruppe.visible;
let sendeTakt=0,simZeit=0; // Zeitpunkt, für den der gerechnete Stand gilt
function schleife(n){
  requestAnimationFrame(schleife);const roh=letzterFrame?n-letzterFrame:16.7;letzterFrame=n;const dt=Math.min(.1,roh/1000);if(phase==='pause')return;
  if(spielt()){lies_eingabe(dt);if(!raum)rest+=dt;else rest=Math.min(.25,rest+Math.min(.25,roh/1000));while(rest>=DT){rest-=DT;zeit+=DT;schritt()}simZeit=jetzt()-(raum?rest:0);
    for(const a of autos)if(a.fremd&&a.basis)a.rechne(dt);
    if(raum&&modus==='online'&&(sendeTakt+=dt)>1/30){sendeTakt=0;raum.zeige(packe(simZeit,autos.filter(a=>!a.fremd)))}
    const v=Math.abs(ich.vx);for(const a of autos){if(a.fremd)continue;const w=Math.abs(a.vx),r=w>8?Math.abs(a.vy)/w:0;if((a.boden>=3&&w>8&&Math.random()<dt*40)||(a.boden<2&&(r>.13||(a===ich&&a.schlupf>1.6&&!opt.hilfe))&&Math.random()<dt*30))staub.neu(a.x-Math.cos(a.gier)*1.3,a.y,a.z-Math.sin(a.gier)*1.3,a.boden>=3)}
    let nah=null,nw=60;for(const a of autos)if(a!==ich){const w=Math.hypot(a.x-ich.x,a.z-ich.z);if(w<nw){nw=w;nah={weit:w,dreh:a.dreh,seite:klemm((-(a.x-ich.x)*Math.sin(ich.gier)+(a.z-ich.z)*Math.cos(ich.gier))/12,-1,1)}}}ton.lauf(ich,opt.kamera===1,nah);guete(roh)}
  staub.lauf(dt);bild(dt);if(spielt())hud(n)}
// Oberfläche
const schliesseAlle=()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close());
function oeffne(id){const d=$(id);if(d.open)return;if(id==='start'){d.show();d.querySelector('button').focus({preventScroll:true})}else d.showModal()}
function bestAnzeigen(){setze('bestText',bestzeit?'Bestzeit '+uhr(bestzeit.zeit):'Gegen den Geist des Prüffahrers')}
const klick=(id,f)=>$(id).addEventListener('click',()=>{ton.start();f()});
klick('bRunde',()=>beginne('runde'));klick('bKi',()=>beginne('ki'));klick('bOnline',()=>{$('name').value=opt.name;lobbyAnsicht();status('');oeffne('online')});klick('bKarte',()=>oeffne('kurven'));klick('bHilfe',()=>oeffne('hilfe'));
klick('erstellen',()=>oeffneRaum(true));klick('beitreten',()=>oeffneRaum(false));klick('starten',starteRaum);klick('raumEnde',()=>{const r=raum;raum=null;r?.schliesse();lobbyAnsicht();status('')});
klick('teile',async()=>{const t=location.protocol==='file:'?raum.code:location.href.split('#')[0]+'#raum='+raum.code;try{await navigator.clipboard.writeText(t);status('Kopiert. Schicke ihn nur an die Leute, die mitfahren sollen.')}catch{getSelection().selectAllChildren($('code'));status('Bitte den markierten Code von Hand kopieren.')}});
klick('fortsetzen',weiter);klick('neustart',()=>{if(modus==='online')return;$('pause').close();beginne(modus)});klick('aufgeben',()=>raum?verlasse():zumMenue());
klick('nochmal',()=>{if(modus==='online'){raum.alle({t:'zurueck'});raum.wire.unlock();zumMenue(true);oeffne('online');lobby(raum.namen)}else beginne(modus)});klick('ergebnisMenue',()=>raum?verlasse():zumMenue());klick('hudPause',pause);klick('hudKamera',kamera);
$('pause').addEventListener('cancel',e=>{e.preventDefault();weiter()});$('ergebnis').addEventListener('cancel',e=>e.preventDefault());$('start').addEventListener('cancel',e=>e.preventDefault());
const pauseBeob=new MutationObserver(()=>{$('neustart').hidden=modus==='online'});pauseBeob.observe($('pause'),{attributes:true});
document.querySelectorAll('[data-schalter]').forEach(b=>b.addEventListener('click',()=>schalte(b.dataset.schalter)));document.querySelectorAll('[data-zu]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));schalterZeigen();
{const s=$('kurvenkarte'),ns='http://www.w3.org/2000/svg';s.setAttribute('viewBox',karte.box);const m=(t,a)=>{const e=document.createElementNS(ns,t);for(const k in a)e.setAttribute(k,a[k]);return e};s.append(m('path',{d:karte.pfad,class:'aussen'}),m('path',{d:karte.pfad,class:'innen'}));for(const[n,i]of KURVEN){const f=rahmen(i*DS),g=m('g',{tabindex:0,role:'button','aria-label':'Kurve '+n+' üben',transform:`translate(${f.x} ${f.z})`});g.append(m('circle',{r:32}),Object.assign(m('text',{y:11,'text-anchor':'middle'}),{textContent:n}));const los=()=>{ton.start();kurve=n;beginne('kurve')};g.addEventListener('click',los);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();los()}});s.append(g)}}
// Berührung
{const l=$('tLenk'),halte=(id,k)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.aktiv=true;touch[k]=1});for(const t of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,()=>touch[k]=0)};halte('tGas','gas');halte('tBremse','bremse');let id=null,x0=0;l.addEventListener('pointerdown',e=>{e.preventDefault();if(id!=null)return;id=e.pointerId;x0=e.clientX;l.setPointerCapture(id);touch.aktiv=true});l.addEventListener('pointermove',e=>{if(e.pointerId===id){touch.lenk=klemm((e.clientX-x0)/70,-1,1);$('tKnopf').style.transform=`translateX(${touch.lenk*44}px)`}});for(const t of['pointerup','pointercancel','lostpointercapture'])l.addEventListener(t,e=>{if(e.pointerId===id){id=null;touch.lenk=0;$('tKnopf').style.transform=''}})}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('fehler').hidden=false});
$('quelle').textContent=QUELLE;const einladung=codeAus(location.hash);if(location.hash)history.replaceState(null,'',location.pathname+location.search);
buehne();oeffne('start');bestAnzeigen();document.body.dataset.phase='menue';if(einladung){$('raumcode').value=einladung;$('name').value=opt.name;lobbyAnsicht();oeffne('online');status('Du bist eingeladen. Gib deinen Namen ein und tritt bei.')}
// Nur für die Prüfläufe im Projekt
globalThis.browserrace={pilot(k){pilot=k},stand:()=>({phase,modus,s:ich?.s,d:ich?.d,runde:ich?.runde,v:ich?.vx,x:ich?.x,z:ich?.z,strafe,ungueltig,letzte,bestzeit:bestzeit?.zeit,skala,lobby:raum?.namen,platz:raum?.platz,rtt:raum?.rtt,uhr:simZeit,autos:autos.map(a=>({platz:a.platz,name:a.name,x:a.x,z:a.z,s:a.s,runde:a.runde,v:a.vx,fremd:!!a.fremd,alter:a.fremd?jetzt()-a.zeit:0})),zeichen:renderer.info.render.calls,dreiecke:renderer.info.render.triangles}),setze(s,d,v){const r=ich.runde;ich.stelle(s,d,v);ich.runde=r;kameraSprung=true}};
renderer.compile(scene,cam);document.body.classList.add('bereit');requestAnimationFrame(schleife);
