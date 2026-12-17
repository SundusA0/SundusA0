'use strict';
const qs=(sel,root=document)=>root.querySelector(sel);
const all=(sel,root=document)=>[...root.querySelectorAll(sel)];
const pages=all('.page'),tabs=all('nav a'), back=qs('.back'), viewer=qs('dialog');
let bookmark=null;
const getId=()=>location.hash.slice(1)||'overview';
function route({restore=false}={}){
  const el=document.getElementById(getId());
  if(el?.id==='story') return;
  const page=el?.closest('.page')||pages[0], pos=pages.indexOf(page);
  for (const p of pages) p.hidden=p!==page;
  tabs.forEach((t,i)=>{if(pos===i)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current')});
  document.title=(pos===0?'Who Gets Home Safely?':qs('h1',page).textContent)+' | The Daily Planet';
  const prev=qs('.before'), next=qs('.next');
  prev.hidden=!pos;
  if(pos){prev.href=tabs[pos-1].hash;prev.textContent='Previous · '+tabs[pos-1].lastChild.textContent.trim()}
  next.href=tabs[(pos+1)%pages.length].hash;
  next.textContent=pos===pages.length-1?'Front page':'Next · '+tabs[pos+1].lastChild.textContent.trim();
  back.hidden=!(bookmark&&page.id==='bibliography');
  all('.ref').forEach(r=>r.classList.toggle('readingRef',r===el));
  const remembered=bookmark;
  if(restore||page.id!=='bibliography')bookmark=null;
  requestAnimationFrame(()=>{
    if(remembered&&(restore||getId()===remembered.id)){
      remembered.node?.focus({preventScroll:true});window.scrollTo(0,remembered.y);
    }else if(el&&el!==page&&el.closest('.page')){
      if(el.matches('.ref')) el.focus({preventScroll:true});
      el.scrollIntoView({block:'start'});
    }else{
      window.scrollTo(0,0);qs('#story').focus({preventScroll:true});
    }
  });
}
if('scrollRestoration' in history)history.scrollRestoration='manual';
window.addEventListener('hashchange',()=>route());
document.addEventListener('click',event=>{
  const a=event.target.closest('a');
  if(!a||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||!a.getAttribute('href')?.startsWith('#')||a.classList.contains('skip'))return;
  if(viewer.open)viewer.close();
  event.preventDefault();
  if(a.hash==='#bibliography'&&qs('#bibliography').hidden)bookmark={id:getId(),y:window.scrollY,node:a};
  if(a.hash!=='#bibliography'&&(a.closest('nav')||a.closest('.pagers')||a.classList.contains('mast')))bookmark=null;
  if(a.hash!==location.hash)history.pushState(null,'',a.hash);
  route();
});
back.onclick=()=>{
  if(!bookmark)return;
  history.pushState(null,'','#'+bookmark.id);route({restore:true});
};
let lastPhoto=null;
for(const b of all('.photo')){
  b.onclick=()=>{
    lastPhoto=b;
    const im=qs('img',b);
    const full=qs('img',viewer);full.src=im.src;full.alt=im.alt;
    qs('figcaption',viewer).replaceChildren(...Array.from(b.nextElementSibling.childNodes,n=>n.cloneNode(true)));
    viewer.showModal();
  };
}
for(const a of all('a[data-picture]')){
  a.addEventListener('click', ev=>{
    if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
    const b=qs('figure.'+a.dataset.picture+' button.photo');
    if(!b)return;
    ev.preventDefault();b.click();
  });
}
viewer.addEventListener('click',ev=>{if(ev.target===viewer)viewer.close()});
all('.toggle button').forEach(b=>b.onclick=()=>{
  qs('.compare').classList.toggle('detail',b.dataset.view==='natsuki');
  all('.toggle button').forEach(n=>n.setAttribute('aria-pressed',String(b===n)));
});
qs('#print').onclick=async()=>{
  await Promise.all(all('main img').map(i=>{i.loading='eager';return i.decode().catch(()=>{})}));
  window.print();
};
qs('#up').onclick=()=>{scrollTo(0,0);qs('.mast').focus({preventScroll:true})};
route();
