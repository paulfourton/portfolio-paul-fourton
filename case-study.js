/* Native horizontal reading with wheel, touch and keyboard access. */
document.addEventListener('DOMContentLoaded',()=>{
 const rail=document.querySelector('[data-case-rail]');if(!rail)return;
 const panels=[...rail.querySelectorAll('.case-panel')],chapters=[...document.querySelectorAll('[data-case-chapter]')];
 const previous=document.querySelector('[data-case-prev]'),next=document.querySelector('[data-case-next]');
 const counter=document.querySelector('[data-case-position]'),controls=document.querySelector('.case-controls');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let current=0,scheduled=false;
 const fullscreen=document.querySelector('[data-case-fullscreen]');
 if(fullscreen){
  fullscreen.hidden=!document.fullscreenEnabled;
  const syncFullscreen=()=>{const active=Boolean(document.fullscreenElement);fullscreen.textContent=active?'Quitter le plein écran ↙':'Plein écran ↗';fullscreen.setAttribute('aria-pressed',String(active));};
  fullscreen.addEventListener('click',async()=>{
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
   catch{fullscreen.title='Activez le plein écran par un clic direct dans le navigateur.';}
  });
  document.addEventListener('fullscreenchange',syncFullscreen);syncFullscreen();
 }
 const position=index=>panels[index].offsetLeft-panels[0].offsetLeft;
 function go(index,focus=false){
  const target=Math.max(0,Math.min(panels.length-1,index));
  if(focus)panels[target].querySelector('h1,h2').focus({preventScroll:true});
  rail.scrollTo({left:position(target),behavior:reduced.matches?'instant':'smooth'});
 }
 function update(){
  scheduled=false;
  current=panels.reduce((best,panel,index)=>Math.abs(position(index)-rail.scrollLeft)<Math.abs(position(best)-rail.scrollLeft)?index:best,0);
  controls.style.setProperty('--case-progress',String(rail.scrollLeft/Math.max(1,rail.scrollWidth-rail.clientWidth)));
  counter.textContent=`${String(current+1).padStart(2,'0')} / ${String(panels.length).padStart(2,'0')} — ${panels[current].dataset.chapter}`;
  chapters.forEach((link,i)=>{if(i===current)link.setAttribute('aria-current','step');else link.removeAttribute('aria-current');});
  previous.disabled=rail.scrollLeft<2;next.disabled=rail.scrollLeft>=rail.scrollWidth-rail.clientWidth-2;
 }
 rail.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update);}},{passive:true});
 document.querySelector('.case-page').addEventListener('wheel',event=>{
  if(event.ctrlKey||event.metaKey||document.body.classList.contains('menu-open')||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return;
  // Preserve access to overflowing text at large zoom or very small heights.
  const panel=event.target.closest('.case-panel');
  if(panel&&panel.scrollHeight>panel.clientHeight+2){
   const remaining=event.deltaY>0?panel.scrollHeight-panel.clientHeight-panel.scrollTop:panel.scrollTop;
   if(remaining>2)return;
  }
  const unit=event.deltaMode===1?32:event.deltaMode===2?rail.clientWidth:1;
  event.preventDefault();rail.scrollLeft+=event.deltaY*unit;
 },{passive:false});
 rail.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.target.closest('input,textarea,select'))return;
  let target;
  if(event.key==='ArrowRight'||event.key==='PageDown'||(event.key===' '&&event.target===rail&&!event.shiftKey))target=current+1;
  else if(event.key==='ArrowLeft'||event.key==='PageUp'||(event.key===' '&&event.target===rail&&event.shiftKey))target=current-1;
  else if(event.key==='Home')target=0;else if(event.key==='End')target=panels.length-1;else return;
  event.preventDefault();go(target,event.target!==rail);
 });
 previous.addEventListener('click',()=>go(current-1));next.addEventListener('click',()=>go(current+1));
 chapters.forEach((link,index)=>link.addEventListener('click',event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();go(index,true);
 }));
 rail.addEventListener('focusin',event=>{
  const panel=event.target.closest('.case-panel');if(panel)rail.scrollTo({left:position(panels.indexOf(panel)),behavior:'instant'});
 });
 addEventListener('resize',()=>{rail.scrollTo({left:position(current),behavior:'instant'});update();});
 const hashIndex=panels.findIndex(panel=>'#'+panel.id===location.hash);
 if(hashIndex>=0)rail.scrollTo({left:position(hashIndex),behavior:'instant'});
 update();
});
