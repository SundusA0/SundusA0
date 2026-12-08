// No token or third-party data service is required. Node 22+.
import { writeFile } from 'node:fs/promises';
function render(days, stamp) {
  const sorted=days.slice().sort((a,b)=>a.date.localeCompare(b.date));
  if(!sorted.length)throw Error("No contribution dates");
  const start=new Date(sorted[0].date+"T00:00:00Z");
  const origin=Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),start.getUTCDate()-start.getUTCDay());
  const pos=d=>{const n=Math.round((Date.parse(d.date+"T00:00:00Z")-origin)/86400000);return [Math.floor(n/7),n%7];};
  const cols=Math.max(...sorted.map(d=>pos(d)[0]))+1;
  const W=1120,H=198,x0=38,x1=1080,dx=(x1-x0)/Math.max(1,cols-1),y0=53,dy=17;
  const palette=["#273e40","#285a55","#377e75","#64a99a","#a7d8bd"];
  const active=sorted.filter(d=>d.level>0);
  const xy=d=>{const [c,r]=pos(d);return [x0+c*dx,y0+r*dy];};
  const f=n=>n.toFixed(2);
  const wires=Array.from({length:7},(_,i)=>`<path d="M${x0} ${y0+i*dy}H${x1}" stroke="#304c4b" stroke-width=".85"/><text x="20" y="${y0+i*dy+3}" font-size="8" fill="#789b95">q${i}</text>`).join("");
  const nodes=sorted.map(d=>{const [x,y]=xy(d);return d.level?`<g><title>${d.date}: activity level ${d.level}/4</title><rect x="${f(x-5.6)}" y="${f(y-5.6)}" width="11.2" height="11.2" rx="2" fill="${palette[d.level]}" stroke="#6e9a91" stroke-opacity=".5" stroke-width=".65"/><rect class="motion" x="${f(x-5.6)}" y="${f(y-5.6)}" width="11.2" height="11.2" rx="2" fill="#e7c98f" opacity="0"><animate attributeName="opacity" values="0;0.9;0" dur="0.8s" begin="${f((x-x0)/(x1-x0)*9)}s;pulse.end+${f((x-x0)/(x1-x0)*9)}s" fill="remove"/></rect></g>`:`<circle cx="${f(x)}" cy="${f(y)}" r="1.05" fill="${palette[0]}"/>`;}).join("");
  const pulse=Array.from({length:7},(_,i)=>`<g class="motion" opacity=".84"><path d="M-18 ${y0+i*dy}H0" stroke="#8ec7ba" stroke-opacity=".55" stroke-width="1.6"/><circle cy="${y0+i*dy}" r="2.6" fill="#d1ebd7"/><animateTransform ${i===0?'id="pulse"':''} attributeName="transform" type="translate" values="${x0-24} 0;${x1+24} 0;${x1+24} 0" keyTimes="0;.92;1" dur="10s" repeatCount="indefinite"/></g>`).join("");
  // Node highlights loop with the same phase as the travelling signal.
  const fixed=nodes.replace(/begin="([0-9.]+)s;pulse.end\+[0-9.]+s" fill="remove"/g,(_,s)=>`begin="${s}s" repeatCount="indefinite" fill="remove"`).replace(/values="0;0.9;0" dur="0.8s" begin="([0-9.]+)s" repeatCount="indefinite"/g,(_,s)=>`values="0;0.9;0;0" keyTimes="0;.04;.08;1" dur="10s" begin="${s}s" repeatCount="indefinite"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc"><title id="title">Contribution circuit</title><desc id="desc">Seven parallel traces based on visible contribution dates. Active days are nodes, and travelling pulses highlight their positions. This is a circuit-inspired data visualization, not a quantum circuit simulation.</desc><style>@media(prefers-reduced-motion:reduce){.motion{display:none}}</style><defs><clipPath id="traces"><rect x="33" y="41" width="1054" height="126"/></clipPath></defs><rect width="${W}" height="${H}" rx="9" fill="#0c1114"/><g font-family="SFMono-Regular,Consolas,Liberation Mono,monospace"><text x="20" y="24" font-size="11" letter-spacing="2" fill="#9cbeb5">CONTRIBUTION / SIGNAL TRACE</text><text x="1098" y="24" text-anchor="end" font-size="10" fill="#86a49e">${stamp}</text>${wires}${fixed}<g clip-path="url(#traces)">${pulse}</g><text x="20" y="185" font-size="10" fill="#86a49e">7 TRACES · ${active.length} ACTIVE DAYS · INTENSITY = ACTIVITY LEVEL</text><text x="1098" y="185" text-anchor="end" font-size="10" fill="#86a49e">CIRCUIT-INSPIRED VISUALIZATION</text></g></svg>`;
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
  const fixture=Array.from({length:365},(_,i)=>'<td data-date="'+new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10)+'" data-level="'+(i%5)+'"></td>').join('');
  const d=parseCalendar(fixture);
  if(d.length!==365||d[4].level!==4||!render(d,'TEST').includes('</svg>'))throw Error('Self-test failed');
  console.log('Calendar parser and SVG generation passed.');
}else{
  const response=await fetch('https://github.com/users/SundusA0/contributions',{headers:{'User-Agent':'SundusA0-contribution-circuit','Accept':'text/html'},signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('GitHub calendar returned '+response.status);
  const days=parseCalendar(await response.text());
  await writeFile('assets/contribution-circuit.svg',render(days,'THROUGH · '+days.at(-1).date));
}
