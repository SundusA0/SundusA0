const createEngine = function createEngine(){
 const N=6, enemy=c=>c==="w"?"b":"w", label=i=>"abcdef"[i%6]+(6-Math.floor(i/6));
 function start(){
  const b=Array(36).fill("");
  const row=["R","N","B","K","Q","R"];
  for(let i=0;i<6;i++){b[i]="b"+row[i];b[i+6]="bP";b[i+24]="wP";b[i+30]="w"+row[i];}
  return {boards:[b],turn:"w",phase:1,path:null,ply:0,winner:null,last:"Your move."};
 }
 function targets(b,i,quiet=false){
  const p=b[i];if(!p)return [];
  const x=i%6,y=Math.floor(i/6),out=[];
  function add(dx,dy){
   const X=x+dx,Y=y+dy;
   if(X<0||Y<0||X>=6||Y>=6)return false;
   const j=Y*6+X,q=b[j];
   if(!q||(!quiet&&q[0]!==p[0]))out.push(j);
   return !q;
  }
  if(p[1]==="P"){
   const d=p[0]==="w"?-1:1, j=i+d*6;
   if(j>=0&&j<36&&!b[j])add(0,d);
   if(!quiet)for(const dx of [-1,1]){const X=x+dx,Y=y+d;if(X>=0&&X<6&&Y>=0&&Y<6&&b[Y*6+X]&&b[Y*6+X][0]!==p[0])add(dx,d);}
  }else if(p[1]==="N"){
   for(const [dx,dy] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]])add(dx,dy);
  }else{
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    if(p[1]==="B"&&(!dx||!dy))continue;
    if(p[1]==="R"&&dx&&dy)continue;
    for(let n=1;n<=(p[1]==="K"?1:5);n++){if(!add(dx*n,dy*n))break;}
   }
  }
  return out;
 }
 function move(b,i,j){
  const c=b.slice();c[j]=c[i];c[i]="";
  if(c[j]==="wP"&&j<6)c[j]="wQ";
  if(c[j]==="bP"&&j>=30)c[j]="bQ";
  return c;
 }
 function legal(s){
  if(s.winner)return [];
  const b=s.boards[0],c=s.boards[1],out=[];
  for(let i=0;i<36;i++){
   if(!b[i]||b[i][0]!==s.turn||(c&&c[i]!==b[i]))continue;
   for(const j of targets(b,i))if(!c||(c[j]===b[j]&&targets(c,i).includes(j)))out.push({type:"move",i,j});
   if(!c&&"NRBQ".includes(b[i][1])){
    const t=targets(b,i,true);
    for(let u=0;u<t.length;u++)for(let v=u+1;v<t.length;v++)out.push({type:"split",i,a:t[u],b:t[v]});
   }
  }
  if(c){
   out.push({type:"measure"});
   if(s.path.owner===s.turn){
    out.push({type:"phase"});
    const t=targets(b,s.path.a,true).filter(j=>targets(c,s.path.b,true).includes(j)&&!b[j]&&!c[j]);
    for(let u=0;u<t.length;u++)for(let v=u+1;v<t.length;v++)out.push({type:"merge",a:t[u],b:t[v]});
   }
  }
  return out;
 }
 function finish(s,boards,phase,path,last){
  let winner=null;
  if(boards.every(b=>!b.includes("wK")))winner="b";
  else if(boards.every(b=>!b.includes("bK")))winner="w";
  else if(s.ply>=99)winner="draw";
  const next={boards,phase,path,turn:enemy(s.turn),ply:s.ply+1,winner,last};
  if(!winner&&!legal(next).length)next.winner="draw";
  return next;
 }
 function outcomes(s,a){
  const b=s.boards[0],c=s.boards[1],who=s.turn==="w"?"You":"Agent";
  const done=(boards,phase,path,msg)=>finish(s,boards,phase,path,who+": "+msg);
  if(a.type==="move")return [{p:1,s:done(s.boards.map(board=>move(board,a.i,a.j)),s.phase,s.path,label(a.i)+" → "+label(a.j))}];
  if(a.type==="split")return [{p:1,s:done([move(b,a.i,a.a),move(b,a.i,a.b)],1,{owner:s.turn,a:a.a,b:a.b},"split "+label(a.a)+" / "+label(a.b))}];
  if(a.type==="phase")return [{p:1,s:done(s.boards,-s.phase,s.path,"Z phase flip")}];
  if(a.type==="measure")return [{p:.5,s:done([b],1,null,"measured path 1")},{p:.5,s:done([c],1,null,"measured path 2")}];
  if(a.type==="merge"){
   const dest=s.phase===1?a.a:a.b;
   return [{p:1,s:done([move(b,s.path.a,dest)],1,null,"H interference → "+label(dest))}];
  }
  throw Error("invalid action");
 }
 const weights={K:1000,Q:9,R:5,B:3,N:3,P:1};
 function score(s){
  if(s.winner)return s.winner==="b"?10000-s.ply:s.winner==="w"?-10000+s.ply:0;
  let sum=0;
  for(const board of s.boards)for(let i=0;i<36;i++){
   const p=board[i];if(!p)continue;
   const bonus=p[1]==="K"?0:.05*(5-Math.abs(i%6-2.5)-Math.abs(Math.floor(i/6)-2.5));
   sum+=(p[0]==="b"?1:-1)*(weights[p[1]]+bonus)/s.boards.length;
  }
  return sum;
 }
 function expectation(s,a,fn){return outcomes(s,a).reduce((v,o)=>v+o.p*fn(o.s),0);}
 function agent(s){
  const all=legal(s);if(!all.length)return null;
  const sign=s.turn==="b"?1:-1;
  const shortlist=all.map(a=>({a,v:sign*expectation(s,a,score)})).sort((a,b)=>b.v-a.v).slice(0,12);
  let best=shortlist[0].a,max=-Infinity;
  for(const {a} of shortlist){
   const v=sign*expectation(s,a,n=>{
    if(n.winner)return score(n);
    const moves=legal(n);
    if(!moves.length)return score(n);
    const vals=moves.map(m=>expectation(n,m,score));
    return n.turn==="w"?Math.min(...vals):Math.max(...vals);
   });
   if(v>max){max=v;best=a;}
  }
  return best;
 }
 function play(s,a,rng=Math.random){
  if(!legal(s).some(m=>JSON.stringify(m)===JSON.stringify(a)))throw Error("illegal move");
  let r=rng();const os=outcomes(s,a);for(const o of os){r-=o.p;if(r<0)return o.s;}return os.at(-1).s;
 }
 function describe(a){
  if(a.type==="move")return label(a.i)+" → "+label(a.j);
  if(a.type==="split")return label(a.i)+" → "+label(a.a)+" + "+label(a.b);
  if(a.type==="merge")return "Recombine → "+label(a.a)+" / "+label(a.b);
  return a.type==="phase"?"Z · flip relative phase":"Measure · resolve either path";
 }
 return {start,legal,outcomes,play,agent,describe,label};
};
const E=createEngine();
