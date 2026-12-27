// Streckendaten, Fahrphysik, Berührung und Netzpakete ohne Browser
const assert=require('node:assert/strict'),es=require('esbuild');
const code=es.buildSync({stdin:{contents:"export * from './src/strecke.js';export * from './src/auto.js';export * from './src/raum.js'",resolveDir:__dirname},bundle:true,format:'cjs',write:false}).outputFiles[0].text,m={exports:{}};new Function('module','exports',code)(m,m.exports);const S=m.exports;
// Strecke: Länge, 15 Kurven in Reihenfolge, geschlossen, Kurve 1 rund 670 m nach der Linie, Höhen aus LiDAR
assert.ok(Math.abs(S.LAENGE-4640)<15,'Länge '+S.LAENGE);assert.deepEqual(S.KURVEN.map(k=>k[0]),[...Array(15)].map((_,i)=>i+1));assert.ok(S.KURVEN.every((k,i,a)=>!i||k[1]>a[i-1][1]));assert.ok(Math.abs(S.KURVEN[0][1]*S.DS-670)<25);
S.P.forEach((p,i)=>{const q=S.P[S.idx(i+1)];assert.ok(Math.abs(Math.hypot(p[0]-q[0],p[1]-q[1])-S.DS)<.15);assert.ok(Math.abs(q[2]-p[2])/S.DS<.16,'Steigung '+i);assert.ok(p[S.LI]>=p[S.HW]+2.9&&p[S.RE]>=p[S.HW]+2.9);assert.ok(Math.abs(p[S.IDEAL])<p[S.HW]-1.2)});
assert.ok(S.P.reduce((a,p)=>Math.max(a,p[2]),0)-S.P.reduce((a,p)=>Math.min(a,p[2]),999)>25);
for(const s of[0,500,1720,3024,4600])for(const d of[-6,0,6]){const r=S.rahmen(s),o=S.orten(r.x+r.nx*d,r.z+r.nz*d,s);assert.ok(Math.abs(S.abstand(o.s,s))<1.2&&Math.abs(o.d-d)<.25,`orten ${s} ${d} ${o.s} ${o.d}`)}
// Fahrer: drei Runden ohne Ausritt, wiederholbar, in plausibler Zeit
const v=S.tempoprofil(.985),runde=k=>{const a=new S.Auto,f=new S.Fahrer(v,k),z=[];a.stelle(-60,0,55);a.runde=-1;let t=0,e;for(let n=0;n<240*340&&z.length<4;n++){if(n%4===0)e=f.denke(a);const r=a.runde;a.schritt(e);t+=S.DT;assert.ok(a.boden<2,'neben der Strecke bei '+a.s);if(a.runde>r){z.push(t);t=0}}return z.slice(1)};
const z=runde(.97);assert.equal(z.length,3);assert.ok(z.every(t=>t>98&&t<112),z.join());assert.deepEqual(runde(.97),z);
// Bremsweg, Beschleunigung, Rückwärts, Wand
{const a=new S.Auto;a.stelle(60,0,0);let t=0;while(a.vx<100/3.6){a.schritt({lenk:0,gas:1,bremse:0});t+=S.DT}assert.ok(t>2.4&&t<4.2,'0-100 '+t);const s=a.s;while(a.vx>.5)a.schritt({lenk:0,gas:0,bremse:1});assert.ok(a.s-s>22&&a.s-s<42,'Bremsweg '+(a.s-s));for(let i=0;i<700;i++)a.schritt({lenk:0,gas:0,bremse:1});assert.ok(a.vx<-3)}
{const a=new S.Auto;a.stelle(300,0,60);a.gier+=.5;for(let i=0;i<2400;i++){a.schritt({lenk:.4,gas:1,bremse:0});assert.ok([a.x,a.z,a.vx,a.w].every(Number.isFinite));assert.ok(Math.abs(a.d)<40)}}
// Rückwärts über die Linie zählt keine Runde
{const a=new S.Auto;a.stelle(3,0,0);a.runde=0;for(let i=0;i<900;i++)a.schritt({lenk:0,gas:0,bremse:1});assert.equal(a.runde,-1);for(let i=0;i<900;i++)a.schritt({lenk:0,gas:1,bremse:0});assert.equal(a.runde,0)}
// Berührung trennt die Wagen und erzeugt keine Energie
{const a=new S.Auto,b=new S.Auto;a.stelle(100,0,50);b.stelle(103.5,.6,30);const e=a.vx**2+b.vx**2;assert.ok(S.beruehrung(a,b)>0);assert.ok(a.vx<50&&b.vx>30);assert.ok(a.vx**2+a.vy**2+b.vx**2+b.vy**2<=e+1)}
// Netz: Pakete überleben den Weg, Unsinn fällt durch
{const a=new S.Auto;a.stelle(500,2,40);a.platz=3;const d=S.lies(S.packe(12.5,[a]));assert.equal(d.zeit,12.5);assert.equal(d.l[0].platz,3);assert.ok(Math.abs(d.l[0].x-a.x)<.01);for(const b of[null,'x',new ArrayBuffer(3),new ArrayBuffer(5000)])assert.equal(S.lies(b),null);a.x=NaN;assert.equal(S.lies(S.packe(1,[a])),null);a.x=0;a.platz=9;assert.equal(S.lies(S.packe(1,[a])),null)}
const k='0123456789abcdef'.repeat(2);assert.equal(S.codeAus(' '+k+' '),k);assert.equal(S.codeAus('https://x.y/z#raum='+k),k);assert.equal(S.codeAus('abc'),null);assert.equal(S.name('<b>Mia</b>'),'bMiab');
console.log('Kern in Ordnung · Runden',z.map(t=>t.toFixed(2)).join(' '));
