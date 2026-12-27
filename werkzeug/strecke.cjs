// Baut src/strecke.json aus OpenStreetMap (ODbL) und dem LiDAR-Höhenmodell der DGT über Mapterhorn (CC BY 4.0).
// Aufruf: node werkzeug/strecke.cjs <Ordner für Zwischendateien>. Braucht Netz, das Spiel selbst nicht.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const cache=process.argv[2];if(!cache)throw Error('Ordner für Zwischendateien fehlt');fs.mkdirSync(cache,{recursive:true});
const LAT=37.2315,LON=-8.6275,KY=111132-559.8*Math.cos(2*LAT*Math.PI/180),KX=111412.8*Math.cos(LAT*Math.PI/180)-93.5*Math.cos(3*LAT*Math.PI/180);
const xy=(la,lo)=>[(lo-LON)*KX,-(la-LAT)*KY]; // x Ost, z Süd
const get=async(url,name)=>{const f=path.join(cache,name);if(!fs.existsSync(f)){const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status);fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()))}return fs.readFileSync(f)};
const hyp=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const r1=x=>Math.round(x*10)/10,r2=x=>Math.round(x*100)/100,r3=x=>Math.round(x*1000)/1000;
(async()=>{
 const osm=(await get('https://api.openstreetmap.org/api/0.6/map?bbox=-8.640,37.222,-8.618,37.242','map.osm')).toString();
 const nodes=new Map(),ways=[];
 for(const m of osm.matchAll(/<node ([^>]*?)(\/>|>[\s\S]*?<\/node>)/g)){const g=k=>m[1].match(new RegExp('\\b'+k+'="([^"]*)"'))?.[1];nodes.set(g('id'),{p:xy(+g('lat'),+g('lon')),finish:m[2].includes('k="raceway" v="finish"')})}
 for(const m of osm.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)){const t={};for(const k of m[2].matchAll(/<tag k="([^"]*)" v="([^"]*)"/g))t[k[1]]=k[2];ways.push({id:m[1],t,n:[...m[2].matchAll(/<nd ref="(\d+)"/g)].map(x=>x[1]).filter(x=>nodes.has(x))})}
 // Geschlossene Runde, die alle 15 Kurven in Reihenfolge enthält
 const race=ways.filter(w=>w.t.highway==='raceway'&&w.t.oneway==='yes'&&w.t.width&&w.t.width!=='5'),at=new Map();
 for(const w of race)w.n.forEach((n,k)=>{if(!at.has(n))at.set(n,[]);at.get(n).push([w,k])});
 const main=race.find(w=>w.t.name?.startsWith('Autódromo')),found=[];
 (function go(w,k,pts,refs,len,used){for(let j=k;j<w.n.length-1;){const a=w.n[j],b=w.n[++j];len+=hyp(nodes.get(a).p,nodes.get(b).p);pts=[...pts,{n:b,ref:w.t.ref}];if(b===main.n[0]){found.push({len,pts,refs});return}if(len>5200)return;for(const[v,q]of at.get(b))if(v!==w&&!used.has(v)&&q<v.n.length-1)go(v,q,pts,v.t.ref?[...refs,v.t.ref]:refs,len,new Set([...used,v]))}})(main,0,[],[],0,new Set([main]));
 const want='1,2,3,4,5,6,7,8,9,10-11,12,13,14,15',loops=found.filter(f=>f.refs.join()===want).sort((a,b)=>Math.abs(a.len-4645)-Math.abs(b.len-4645)) // 4658 m wäre die Runde mit Schikane nach Kurve 1;
 console.log('Runden',found.length,'mit allen Kurven',loops.map(f=>Math.round(f.len)).join(' '));
 const loop=loops[0];
 // Ziellinie als Anfang, dann glatte Kurve und gleichmäßige Punkte
 let raw=loop.pts.map(q=>({p:nodes.get(q.n).p,ref:q.ref,f:nodes.get(q.n).finish}));raw=raw.filter((q,i)=>hyp(q.p,raw[(i+1)%raw.length].p)>.5);
 let fine=[];const R=raw.length;
 for(let i=0;i<R;i++){const P=[-1,0,1,2].map(k=>raw[(i+k+R)%R].p),t=[0];for(let k=0;k<3;k++)t.push(t[k]+Math.sqrt(hyp(P[k],P[k+1])));const n=Math.max(1,Math.round(hyp(P[1],P[2])));
  for(let k=0;k<n;k++){const u=t[1]+(t[2]-t[1])*k/n,l=(a,b,s,e)=>[0,1].map(c=>((e-u)*a[c]+(u-s)*b[c])/(e-s)),A=l(P[0],P[1],t[0],t[1]),B=l(P[1],P[2],t[1],t[2]),C=l(P[2],P[3],t[2],t[3]);fine.push({p:l(l(A,B,t[0],t[2]),l(B,C,t[1],t[3]),t[1],t[2]),ref:raw[(i+1)%R].ref})}}
 const blur=(a,s)=>{const w=Math.ceil(s*3),N=a.length,k=[];let sum=0;for(let j=-w;j<=w;j++){const v=Math.exp(-j*j/2/s/s);k.push(v);sum+=v}return a.map((_,i)=>{let v=0;for(let j=-w;j<=w;j++)v+=a[(i+j+N)%N]*k[j+w];return v/sum})};
 const X=blur(fine.map(q=>q.p[0]),6),Z=blur(fine.map(q=>q.p[1]),6);fine=fine.map((q,i)=>({p:[X[i],Z[i]],ref:q.ref}));
 const fin=[...nodes.values()].find(n=>n.finish).p;let s0=0;fine.forEach((q,i)=>{if(hyp(q.p,fin)<hyp(fine[s0].p,fin))s0=i});fine=[...fine.slice(s0),...fine.slice(0,s0)];
 let len=0;const cum=fine.map((q,i)=>{const v=len;len+=hyp(q.p,fine[(i+1)%fine.length].p);return v});
 const N=Math.round(len/4),ds=len/N,c=[];for(let i=0,j=0;i<N;i++){const s=i*ds;while(j<fine.length-1&&cum[j+1]<=s)j++;const a=fine[j],b=fine[(j+1)%fine.length],f=(s-cum[j])/hyp(a.p,b.p);c.push({p:[0,1].map(k=>a.p[k]+(b.p[k]-a.p[k])*f),ref:a.ref})}
 const I=i=>(i+N)%N;
 c.forEach((q,i)=>{const a=c[I(i-1)].p,b=c[I(i+1)].p,l=hyp(a,b);q.t=[(b[0]-a[0])/l,(b[1]-a[1])/l];q.n=[-q.t[1],q.t[0]]}); // n zeigt nach rechts
 let kap=c.map((q,i)=>{const a=c[I(i-1)].t,b=c[I(i+1)].t;return(a[0]*b[1]-a[1]*b[0])/(2*ds)});kap=blur(kap,1.5); // positiv = Rechtskurve
 const turns=[];for(let i=0;i<N;i++)if(c[i].ref&&c[i].ref!==c[I(i-1)].ref){let e=i;while(c[I(e)].ref===c[i].ref)e++;const best=(a,b)=>{let m=a;for(let k=a;k<b;k++)if(Math.abs(kap[I(k)])>Math.abs(kap[I(m)]))m=k;return I(m)};
  if(c[i].ref==='10-11'){const m=i+e>>1;turns.push([10,best(i,m)],[11,best(m,e)])}else turns.push([+c[i].ref,best(i,e)])}
 turns.sort((a,b)=>a[0]-b[0]);
 // Höhenkacheln im Browser dekodieren, ohne Farbumrechnung
 const zoom=16,n2=2**zoom,tx=lo=>(lo+180)/360*n2,ty=la=>(1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2*n2;
 const x0=Math.floor(tx(-8.6420)),x1=Math.floor(tx(-8.6130)),y0=Math.floor(ty(37.2440)),y1=Math.floor(ty(37.2200)),dem=new Float32Array((x1-x0+1)*512*(y1-y0+1)*512),DW=(x1-x0+1)*512;
 const br=await chromium.launch({channel:'chrome'}),pg=await br.newPage(),jobs=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)jobs.push([x,y]);
 while(jobs.length)await Promise.all(jobs.splice(0,6).map(async([x,y])=>{const b=(await get(`https://tiles.mapterhorn.com/${zoom}/${x}/${y}.webp`,`${zoom}-${x}-${y}.webp`)).toString('base64');
  const s=await pg.evaluate(async b=>{const i=await createImageBitmap(await(await fetch('data:image/webp;base64,'+b)).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),c=new OffscreenCanvas(512,512),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);const d=g.getImageData(0,0,512,512).data;let s='';for(let k=0;k<d.length;k+=4)s+=String.fromCharCode(d[k],d[k+1],d[k+2]);return btoa(s)},b);
  const d=Buffer.from(s,'base64');for(let k=0;k<512*512;k++)dem[((y-y0)*512+(k>>9))*DW+(x-x0)*512+(k&511)]=d[k*3]*256+d[k*3+1]+d[k*3+2]/256-32768}));
 await br.close();
 const H=(x,z)=>{const u=(tx(LON+x/KX)-x0)*512-.5,v=(ty(LAT-z/KY)-y0)*512-.5,a=Math.floor(u),b=Math.floor(v),f=u-a,g=v-b,q=(i,j)=>dem[(b+j)*DW+a+i];return(q(0,0)*(1-f)+q(1,0)*f)*(1-g)+(q(0,1)*(1-f)+q(1,1)*f)*g};
 const at2=(q,d)=>[q.p[0]+q.n[0]*d,q.p[1]+q.n[1]*d];
 const mid=blur(c.map(q=>(H(...at2(q,0))+H(...at2(q,-3))+H(...at2(q,3)))/3),2.2);
 const bank=blur(c.map(q=>Math.max(-.08,Math.min(.08,(H(...at2(q,5))-H(...at2(q,-5)))/10))),4); // Anstieg nach rechts
 const hw=blur(c.map((q,i)=>i*ds<560||i*ds>len-430?8.5:7),5);
 // Platz bis zur Begrenzung: Mauern und Reifenstapel aus OSM, enge Innenseiten und Nachbarstücke
 const walls=ways.filter(w=>['wall','tyres','fence','retaining_wall'].includes(w.t.barrier)||w.t.building).map(w=>w.n.map(n=>nodes.get(n).p));
 const reach=[-1,1].map(side=>{let a=c.map((q,i)=>{const d=[q.n[0]*side,q.n[1]*side];let m=38;for(const w of walls)for(let k=0;k<w.length-1;k++){const e=[w[k+1][0]-w[k][0],w[k+1][1]-w[k][1]],det=d[0]*e[1]-d[1]*e[0];if(Math.abs(det)<1e-6)continue;const r=[w[k][0]-q.p[0],w[k][1]-q.p[1]],t=(r[0]*e[1]-r[1]*e[0])/det,u=(r[0]*d[1]-r[1]*d[0])/det;if(u>=0&&u<=1&&t>hw[i]+1.5&&t<m)m=t}
   if(kap[i]*side>1/120)m=Math.min(m,.72/(kap[i]*side));
   for(let k=0;k<N;k+=2){const apart=Math.min(Math.abs(k-i),N-Math.abs(k-i));if(apart*ds<90)continue;const o=c[k].p,v=[o[0]-q.p[0],o[1]-q.p[1]],along=Math.abs(v[0]*q.t[0]+v[1]*q.t[1]),lat=v[0]*d[0]+v[1]*d[1];if(along<6&&lat>0)m=Math.min(m,lat/2-1)}
   return Math.max(hw[i]+3,m-1.3)});
  a=a.map((_,i)=>Math.min(...[-3,-2,-1,0,1,2,3].map(k=>a[I(i+k)])));return blur(a,2.5).map((v,i)=>Math.max(hw[i]+3,v))});
 // Bodenprofil: je Seite Fahrbahnrand, drei Stufen und ein Streifen hinter der Begrenzung
 const prof=c.map((q,i)=>[-1,1].map(s=>{const L=reach[s<0?0:1][i],e=mid[i]+bank[i]*s*hw[i];return[.33,.66,1].map((f,k)=>{const d=hw[i]+(L-hw[i])*f,h=H(...at2(q,s*d)),span=(d-hw[i])*.35+.2;return e+Math.max(-span,Math.min(span,h-e))}).concat(H(...at2(q,s*(L+7))))}));
 for(let s=0;s<2;s++)for(let k=0;k<4;k++){const v=blur(prof.map(p=>p[s][k]),2);prof.forEach((p,i)=>p[s][k]=v[i])}
 // Ideallinie: kleinste Krümmung im erlaubten Schlauch, danach Tempo aus Haftung, Motor und Bremse
 const off=new Float64Array(N),P=i=>at2(c[i],off[i]);
 for(let step=16;step>=1;step>>=1)for(let it=0;it<3000;it++)for(let i=it%step;i<N;i+=1){const a=P(I(i-2*step)),b=P(I(i-step)),d=P(I(i+step)),e=P(I(i+2*step)),q=c[i];const g=[0,1].map(k=>(-a[k]+4*b[k]+4*d[k]-e[k])/6),t=(g[0]-q.p[0])*q.n[0]+(g[1]-q.p[1])*q.n[1],m=hw[i]-1.35;off[i]+=.6*(Math.max(-m,Math.min(m,t))-off[i])}
 const line=c.map((_,i)=>P(i)),lk=blur(line.map((p,i)=>{const a=line[I(i-2)],b=line[I(i+2)],u=[p[0]-a[0],p[1]-a[1]],v=[b[0]-p[0],b[1]-p[1]];return 2*(u[0]*v[1]-u[1]*v[0])/(Math.hypot(...u)*Math.hypot(...v)*hyp(a,b))}),1);
 let gx1=-1100,gx2=1000,gz1=-1150,gz2=1150,st=10,gw=(gx2-gx1)/st+1,gh=(gz2-gz1)/st+1,grid=new Int16Array(gw*gh);for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const h=H(gx1+i*st,gz1+j*st);if(!(h>0&&h<400))throw Error('Höhenlücke '+h);grid[j*gw+i]=Math.round(h*10)}
 const near=p=>Math.min(...c.filter((_,i)=>i%5===0).map(q=>hyp(q.p,p)));
 const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2);
 const houses=ways.filter(w=>w.t.building&&w.n.length>3).map(w=>({w,p:w.n.slice(0,-1).map(n=>nodes.get(n).p)})).filter(o=>near(o.p[0])<330&&area(o.p)>60).map(({w,p})=>({k:w.t.name==='Bancada Principal'?'tribuene':w.t.name==='Boxes'?'boxen':w.t.name==='Torre Vip'?'turm':'haus',e:+w.t['building:levels']||0,h:r1(Math.min(...p.map(q=>H(...q)))),p:p.map(q=>q.map(r1))}));
 const out={quelle:'© OpenStreetMap-Mitwirkende (ODbL) · Höhen: Direção-Geral do Território, LiDAR über Mapterhorn (CC BY 4.0)',laenge:r1(len),
  punkte:c.map((q,i)=>[r2(q.p[0]),r2(q.p[1]),r2(mid[i]),r3(bank[i]),r2(hw[i]),r1(reach[0][i]),r1(reach[1][i]),r2(off[i]),+lk[i].toFixed(5),...prof[i][0].map(r2),...prof[i][1].map(r2)]),
  kurven:turns.map(([n,i])=>[n,i,kap[i]>0?1:-1]),gelaende:{x:gx1,z:gz1,s:st,w:gw,h:gh,d:Buffer.from(grid.buffer).toString('base64')},haeuser:houses};
 fs.writeFileSync(path.join(__dirname,'../src/strecke.json'),JSON.stringify(out));
 console.log('Länge',len.toFixed(1),'Punkte',N,'Höhe',Math.min(...mid).toFixed(1),Math.max(...mid).toFixed(1),'Kurven',turns.map(([n,i])=>n+':'+Math.round(i*ds)+'m R'+Math.round(1/Math.abs(kap[i]))+(kap[i]>0?'r':'l')+' h'+mid[i].toFixed(1)).join(' '));
 console.log('Häuser',houses.map(h=>h.k).join(),'Platz min/median',Math.min(...reach[0],...reach[1]).toFixed(1),[...reach[0]].sort((a,b)=>a-b)[N>>1].toFixed(1),'Bytes',fs.statSync(path.join(__dirname,'../src/strecke.json')).size);
})().catch(e=>{console.error(e);process.exit(1)});
