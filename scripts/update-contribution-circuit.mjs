// No token or third-party data service is required. Node 22+.
import { writeFile } from 'node:fs/promises';
const apply=(r,level)=>{
 const [x,y,z]=r;
 switch(level){case 0:return r;case 1:return [z,-y,x];case 2:return [x,-y,-z];case 3:return [-y,x,z];case 4:return [(x-y)/Math.SQRT2,(x+y)/Math.SQRT2,z];default:throw Error("Invalid gate level");}
};
function render(days,stamp){
 const sorted=days.slice().sort((a,b)=>a.date.localeCompare(b.date));
 if(!sorted.length)throw Error("No contribution dates");
 const start=new Date(sorted[0].date+"T00:00:00Z"),origin=Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),start.getUTCDate()-start.getUTCDay());
 const pos=d=>{const n=Math.round((Date.parse(d.date+"T00:00:00Z")-origin)/86400000);return [Math.floor(n/7),n%7]};
 const cols=Math.max(...sorted.map(d=>pos(d)[0]))+1;
 const W=1120,H=230,x0=61,x1=966,dx=(x1-x0)/Math.max(1,cols-1),y0=57,dy=20,dur=12;
 const names=["I","H","X","S","T"],palette=["#243735","#254e4d","#397e78","#59aaa0","#a7d8c5"],f=n=>n.toFixed(3);
 const prob=r=>Math.max(0,Math.min(1,(1-r[2])/2));
 const color=r=>{const p=prob(r);return "#"+[Math.round(134+97*p),Math.round(201-21*p),Math.round(185-65*p)].map(n=>n.toString(16).padStart(2,"0")).join("")};
 let gates="",wires="",signals="",results="";
 for(let row=0;row<7;row++){
  const y=y0+row*dy;let state=[0,0,1];
  const events=[{t:0,c:color(state)}];
  wires+=`<text x="14" y="${y+3.5}" fill="#a0bdb6" font-size="10">|0⟩</text><text x="37" y="${y+3.5}" fill="#718b86" font-size="9">q${row}</text><path d="M${x0-10} ${y}H${x1+13}" stroke="#385452" stroke-width="1"/>`;
  for(const d of sorted.filter(d=>pos(d)[1]===row)){
   const x=x0+pos(d)[0]*dx;
   if(!d.level){gates+=`<circle cx="${f(x)}" cy="${y}" r="1" fill="#304340"/>`;continue}
   const before=prob(state);state=apply(state,d.level);
   const after=prob(state),t=(x-(x0-12))/(x1-x0+24)*.94;
   events.push({t,c:color(state)});
   gates+=`<g><title>${d.date} · ${names[d.level]} gate · P(1): ${before.toFixed(3)} → ${after.toFixed(3)}</title><rect x="${f(x-7)}" y="${y-7}" width="14" height="14" rx="2" fill="${palette[d.level]}" stroke="#82aaa0" stroke-width=".55"/><text x="${f(x)}" y="${y+3.6}" text-anchor="middle" font-size="9" font-weight="bold" fill="${d.level>=3?"#0c1816":"#e3eee9"}">${names[d.level]}</text></g>`;
  }
  events.push({t:1,c:color(state)});
  signals+=`<g class="motion"><circle cy="${y}" r="3.1" fill="${events[0].c}" stroke="#e4eae3" stroke-width=".35"><animate attributeName="fill" calcMode="discrete" values="${events.map(e=>e.c).join(";")}" keyTimes="${events.map(e=>f(e.t)).join(";")}" dur="${dur}s" repeatCount="indefinite"/></circle><animateTransform attributeName="transform" type="translate" values="${x0-12} 0;${x1+12} 0;${x1+12} 0" keyTimes="0;.94;1" dur="${dur}s" repeatCount="indefinite"/></g>`;
  results+=`<rect x="995" y="${y-4}" width="48" height="8" rx="2" fill="#243735"/><rect x="995" y="${y-4}" width="${f(48*prob(state))}" height="8" rx="2" fill="#e7c98f"/><text x="1102" y="${y+3.5}" text-anchor="end" font-size="10" fill="#d7e3df">${prob(state).toFixed(2)}</text>`;
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc"><title id="title">Contribution-encoded quantum circuit</title><desc id="desc">Seven independent qubits start in state zero. Public activity levels one to four select H, X, S, T gates. Empty days apply identity. Gate operations are simulated with exact Bloch-vector rotations up to floating-point precision. Signal markers indicate gate traversal and change color with measurement probability. Final bars show the computed probabilities of measuring one. This is a classical simulation, not a hardware run.</desc><style>@media(prefers-reduced-motion:reduce){.motion{display:none}}</style><rect width="${W}" height="${H}" rx="9" fill="#0c1114"/><g font-family="SFMono-Regular,Consolas,Liberation Mono,monospace"><text x="14" y="23" font-size="12" letter-spacing="1.6" fill="#9cbeb5">CONTRIBUTION-ENCODED CIRCUIT</text><text x="1103" y="23" text-anchor="end" font-size="10" fill="#86a49e">${stamp}</text><text x="1102" y="40" text-anchor="end" font-size="10" fill="#86a49e">FINAL P(1)</text>${wires}${gates}${signals}${results}<path d="M14 191H1105" stroke="#283d3a"/><text x="14" y="208" font-size="10" fill="#a4bfb8">LEVEL 1 = H · 2 = X · 3 = S · 4 = T · EMPTY = I</text><text x="1102" y="208" text-anchor="end" font-size="10" fill="#a4bfb8">${sorted.filter(d=>d.level).length} ACTIVE DAYS · IDEAL UNITARY MODEL</text><text x="14" y="222" font-size="9" fill="#78958e">MARKER COLOR = P(1) · SEVEN INDEPENDENT QUBITS · NO ENTANGLING GATES</text></g></svg>`;
}
const nearly=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-12);
function testGates(){
 const z=[0,0,1],x=[1,0,0],y=[0,1,0];
 if(!nearly(apply(z,1),x)||!nearly(apply(x,1),z)||!nearly(apply(z,2),[0,0,-1])||!nearly(apply(x,3),y)||!nearly(apply(x,4),[Math.SQRT1_2,Math.SQRT1_2,0]))throw Error("Gate test failed");
 let r=z;for(let i=0;i<100;i++){r=apply(r,i%5);if(Math.abs(Math.hypot(...r)-1)>1e-12)throw Error("State norm changed")}
}
export function parseCalendar(html) {
  const unique=new Map();
  for(const match of html.matchAll(/<(?:td|rect)\b[^>]*>/gi)){
    const tag=match[0],date=tag.match(/\bdata-date=["'](\d{4}-\d{2}-\d{2})["']/i),level=tag.match(/\bdata-level=["']([0-4])["']/i);
    if(date&&level)unique.set(date[1],{date:date[1],level:Number(level[1])});
  }
  const days=[...unique.values()].sort((a,b)=>a.date.localeCompare(b.date));
  if(days.length<350||days.length>380)throw Error('Unexpected public calendar size: '+days.length);
  for(let i=1;i<days.length;i++)if(Date.parse(days[i].date)-Date.parse(days[i-1].date)!==86400000)throw Error('Calendar contains missing dates');
  return days;
}
if(process.argv.includes('--test')){
  testGates();
  const fixture=Array.from({length:365},(_,i)=>'<td data-date="'+new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10)+'" data-level="'+(i%5)+'"></td>').join('');
  const d=parseCalendar(fixture);
  if(d.length!==365||d[4].level!==4||!render(d,'TEST').includes('</svg>'))throw Error('Self-test failed');
  console.log('Gate identities, state norm, calendar parser and SVG generation passed.');
}else{
  const response=await fetch('https://github.com/users/SundusA0/contributions',{headers:{'User-Agent':'SundusA0-contribution-circuit','Accept':'text/html'},signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('GitHub calendar returned '+response.status);
  const days=parseCalendar(await response.text());
  await writeFile('assets/contribution-circuit.svg',render(days,'THROUGH · '+days.at(-1).date));
}
