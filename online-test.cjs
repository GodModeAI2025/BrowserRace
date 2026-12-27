// Drei getrennte Browserprozesse mit echter WebRTC-Verbindung. Die Vermittlung ist nachgebildet, mit ECHT=1 läuft sie über PeerJS Cloud. Öffnet die Datei so, wie Freunde sie bekommen: per Doppelklick (file://).
const assert=require('node:assert/strict'),{chromium}=require('playwright'),path=require('node:path'),url='file://'+path.join(__dirname,'index.html'),bilder=process.argv[2];
const vermittle=process.env.ECHT?()=>{}:require('./vermittlung.cjs')();
(async()=>{const br=[],p=[],fehler=[];try{
  for(let i=0;i<3;i++){const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});br.push(b);const g=await b.newPage({viewport:{width:900,height:560}});p.push(g);await vermittle(g);g.on('pageerror',e=>fehler.push(i+' '+e.message));g.on('console',m=>m.type()==='error'&&fehler.push(i+' '+m.text().replace(/wss:.*/,'Vermittlung').slice(0,200)));await g.addInitScript(()=>localStorage.setItem('browserrace.einstellungen','{"ton":false}'));if(i===0)await g.addInitScript(()=>{ // Der zweite Kanal erreicht den Gastgeber verspätet, dann ist der Gast mit seiner Begrüßung schneller
    const d=Object.getOwnPropertyDescriptor(RTCPeerConnection.prototype,'ondatachannel');Object.defineProperty(RTCPeerConnection.prototype,'ondatachannel',{set(f){d.set.call(this,e=>e.channel.label==='stand'?setTimeout(()=>f(e),120):f(e))}})});
    await g.goto(url);await g.waitForSelector('body.bereit');await g.click('#bOnline');await g.fill('#name',['Anna','Ben','Cem'][i])}
  const s=i=>p[i].evaluate(()=>browserrace.stand()),warte=(i,f,a,t=25000)=>p[i].waitForFunction(f,a,{timeout:t,polling:50});
  // Wiederholter Aufbau: Beide Gäste gleichzeitig, keine Begrüßung darf verloren gehen
  if(!process.env.ECHT)for(let n=0;n<8;n++){await p[0].click('#erstellen');await p[0].waitForSelector('#codeKasten:not([hidden])',{timeout:5000});const c=await p[0].textContent('#code');await Promise.all([1,2].map(async i=>{await p[i].fill('#raumcode',c);await p[i].click('#beitreten')}));await Promise.all([0,1,2].map(i=>warte(i,()=>browserrace.stand().lobby?.filter(Boolean).length===3,null,6000))).catch(()=>{throw Error('Aufbau '+n+' unvollständig')});for(const i of[1,2,0])await p[i].click('#raumEnde');await p[0].waitForTimeout(220)}
  await p[0].click('#erstellen');await p[0].waitForSelector('#codeKasten:not([hidden])',{timeout:20000});const code=await p[0].textContent('#code');
  await p[1].fill('#raumcode','abc');await p[1].click('#beitreten');assert.match(await p[1].textContent('#status'),/vollständigen/);
  const t0=Date.now();await Promise.all([1,2].map(async i=>{await p[i].fill('#raumcode',code);await p[i].click('#beitreten')}));
  await Promise.all([0,1,2].map(i=>warte(i,()=>browserrace.stand().lobby?.filter(Boolean).length===3)));console.log('verbunden nach',Date.now()-t0,'ms');
  await p[0].evaluate(()=>document.getElementById('mitKi').checked=true);await p[0].click('#starten');await Promise.all([0,1,2].map(i=>warte(i,()=>browserrace.stand().phase==='rennen')));
  await Promise.all(p.map((g,i)=>g.evaluate(k=>browserrace.pilot(k),[.93,.95,.97][i])));await p[0].waitForTimeout(12000);
  // Alle sehen dieselben sechs Wagen an nahezu derselben Stelle
  const a=await Promise.all([0,1,2].map(s));let max=0;for(const x of a){assert.equal(x.autos.length,6);assert.equal(x.modus,'online')}
  for(const eigner of a){const e=eigner.autos.find(q=>q.platz===eigner.platz);for(const x of a)if(x!==eigner){const q=x.autos.find(r=>r.platz===eigner.platz);assert.ok(q.fremd);const dt=x.uhr-eigner.uhr,weg=Math.abs(q.s-e.s-e.v*dt);max=Math.max(max,weg);assert.ok(q.alter<.4,'veraltet '+q.alter)}}
  assert.ok(max<3,'Abweichung '+max);console.log('größte Abweichung',max.toFixed(2),'m · Laufzeit hin und zurück',a.slice(1).map(x=>(x.rtt*1000).toFixed(1)+' ms').join(' '));
  if(bilder)await Promise.all(p.map((g,i)=>g.screenshot({path:path.join(bilder,'online'+i+'.png')})));
  // Ziel: kurz vor die Linie der letzten Runde setzen statt vier Minuten zu fahren
  await Promise.all(p.map((g,i)=>g.evaluate(i=>{browserrace.setze(4636-60-i*40,i*2.5-2.5,45)},i)));await Promise.all([0,1,2].map(i=>warte(i,()=>browserrace.stand().runde===1)));await p[0].waitForTimeout(700);await Promise.all(p.map((g,i)=>g.evaluate(i=>browserrace.setze(4636-60-i*40,i*2.5-2.5,45),i)));
  await Promise.all([0,1,2].map(i=>p[i].waitForSelector('#ergebnis[open]',{timeout:15000})));await p[0].waitForTimeout(600);const reihe=await Promise.all(p.map(g=>g.$$eval('#tabelle tr',r=>r.map(x=>x.cells[1].textContent+x.cells[2].textContent).join('|'))));assert.equal(new Set(reihe).size,1,reihe.join(' // '));assert.ok(reihe[0].split('|').length>=3);console.log('Ergebnis gleich auf allen Geräten:',reihe[0]);
  // Ein Gast geht, der Rest bleibt, danach schließt der Gastgeber
  await p[2].click('#ergebnisMenue');await warte(0,()=>browserrace.stand().autos.length===5,null,12000);await warte(1,()=>browserrace.stand().autos.length===5,null,12000);await br[0].close();await p[1].waitForSelector('#hinweis:not([hidden])',{timeout:15000});console.log('Gastgeber weg:',await p[1].textContent('#hinweis'));
  assert.deepEqual(fehler,[]);console.log('Online in Ordnung');
}catch(e){console.error('Seitenfehler',fehler);throw e}finally{await Promise.all(br.map(b=>b.close().catch(()=>{})))}})().catch(e=>{console.error(e);process.exit(1)});
