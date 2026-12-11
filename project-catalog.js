/* Detailed projects stay visible while the montage and list views alternate. */
document.addEventListener('DOMContentLoaded',()=>{
 const section=document.querySelector('[data-work-section]');if(!section)return;
 const query=new URLSearchParams(location.search);
 const showList=query.get('vue')==='liste';
 const list=section.querySelector('.work-list');
 section.dataset.view=showList?'index':'gallery';
 section.querySelector('[data-gallery]').hidden=showList;
 if(showList){
  section.querySelector('[data-work-view="ribbon"]').removeAttribute('aria-current');
  document.querySelectorAll('.project-slides a[href]').forEach(link=>{
   const destination=new URL(link.href);
   destination.searchParams.set('depuis','liste');
   link.href=destination.href;
  });
 }
 list.hidden=!showList;
 if(showList&&location.hash==='#liste')requestAnimationFrame(()=>list.scrollIntoView({behavior:'instant',block:'start'}));
 const requested=query.get('categorie');
 if(requested==='affiche'&&!location.hash)requestAnimationFrame(()=>document.querySelector('#affiches')?.scrollIntoView());
 if(showList&&['all','montage','autre'].includes(requested))requestAnimationFrame(()=>{
  section.querySelector(`[data-filter="${requested}"]`)?.click();
  if(!location.hash)list.scrollIntoView({behavior:'instant',block:'start'});
 });
 if(location.hash==='#projet-la-rosalie')requestAnimationFrame(()=>document.querySelector('#projets')?.scrollIntoView());
});
