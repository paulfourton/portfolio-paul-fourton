/* Interaction layer. All project media and descriptions remain in the HTML. */
(() => {
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('js-motion');
  document.addEventListener('DOMContentLoaded',()=>{
    initNavigation();
    document.querySelectorAll('[data-gallery]').forEach(initGallery);
    initMediaDialog();
    initWorkView();
    document.querySelectorAll('.open-project img,.youtube-link img').forEach(img=>{
      img.addEventListener('error',()=>{if(!img.dataset.retried){img.dataset.retried='true';const id=img.closest('[data-youtube]')?.dataset.youtube;if(id)img.src=`https://i.ytimg.com/vi/${id}/hqdefault.jpg`;}},{once:true});
    });
    root.dataset.designReady='true';
  });
  function initNavigation(){
    const toggle=document.querySelector('.menu-toggle'),nav=document.querySelector('.main-nav');
    const close=()=>{document.body.classList.remove('menu-open');toggle?.setAttribute('aria-expanded','false');toggle?.setAttribute('aria-label','Ouvrir le menu');};
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&document.body.classList.contains('menu-open')){close();toggle?.focus();}
      if(e.key==='Tab'&&document.body.classList.contains('menu-open')){
        const items=[toggle,...nav.querySelectorAll('a')];const first=items[0],last=items.at(-1);
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
      }
    });
    addEventListener('pageshow',close);
    matchMedia('(min-width:701px)').addEventListener('change',e=>{if(e.matches)close();});
  }
  function initGallery(gallery) {
    const ribbon = gallery.dataset.mode === 'ribbon';
    const viewport = gallery.querySelector('.gallery-viewport');
    const track = gallery.querySelector('.slats-track');
    const items = [...track.querySelectorAll('.slat')];
    const caption = gallery.querySelector('.gallery-caption');
    const title = caption.querySelector('h3');
    const description = caption.querySelector('p');
    const status = gallery.querySelector('.gallery-status');
    const pause = gallery.querySelector('.motion-toggle');
    const openButton = document.createElement('button');
    openButton.type = 'button';
    openButton.className = 'gallery-open';
    caption.append(openButton);

    let selected = 0;
    let inView = false;
    let requested = false;
    let unavailable = false;
    let paused = reduced.matches;
    let engine;
    let slatsTimer;
    let hovering = false;
    let lastPointer;
    let captionAnimation;

    function select(index, fromEngine = false) {
      if (!items.length) return;
      const previous = items[selected];
      selected = (index + items.length) % items.length;
      const item = items[selected];
      if (previous !== item) previous?.classList.remove('is-selected');
      item.classList.add('is-selected');
      if (title.textContent !== item.dataset.project) {
        title.textContent = item.dataset.project;
        if (!ribbon && !reduced.matches) {
          captionAnimation?.cancel();
          captionAnimation = caption.animate(
            [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'translateY(0)' }],
            { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' }
          );
        }
      }
      if (description.textContent !== item.dataset.caption) description.textContent = item.dataset.caption;
      const action = item.dataset.action || (item.dataset.interactive ? 'Ouvrir l’expérience' : item.dataset.youtube ? 'Voir la vidéo' : 'Découvrir le projet');
      openButton.textContent = action;
      openButton.setAttribute('aria-label', action + ' : ' + item.dataset.project);
      if (!fromEngine) engine?.select(selected);
    }

    function open(index) {
      items[index]?.click();
    }

    function scrollSelected() {
      if (ribbon || innerWidth > 700) return;
      const item = items[selected];
      if (!item) return;
      const itemRect = item.getBoundingClientRect();
      const trackRect = track.getBoundingClientRect();
      track.scrollTo({
        left: track.scrollLeft + itemRect.left - trackRect.left - (track.clientWidth - itemRect.width) / 2,
        behavior: reduced.matches ? 'instant' : 'smooth'
      });
    }

    function step(direction) {
      select(selected + direction);
      scrollSelected();
    }

    function scheduleSlats() {
      clearTimeout(slatsTimer);
      if (ribbon || reduced.matches || !inView || document.hidden || hovering ||
          gallery.contains(document.activeElement) || document.body.classList.contains('modal-open') ||
          items.length < 2) return;
      slatsTimer = setTimeout(() => {
        step(1);
        scheduleSlats();
      }, 3200);
    }

    function sourceItems() {
      return items.map(element => ({
        image: element.querySelector('img').getAttribute('src'),
        title: element.dataset.project,
        element,
        trimVideoBorders: Boolean(element.dataset.youtube)
      }));
    }

    function updatePause() {
      if (!pause) return;
      pause.hidden = reduced.matches || !gallery.classList.contains('webgl-ready');
      pause.textContent = paused ? 'Reprendre le mouvement' : 'Mettre en pause';
      engine?.pause(paused || reduced.matches || document.body.classList.contains('modal-open'));
    }

    function updateRibbon(ready) {
      if (unavailable) return;
      gallery.classList.toggle('webgl-ready', ready);
      gallery.toggleAttribute('data-webgl-loading', !ready);
      status.textContent = ready ? '' : 'Chargement du Ruban 3D…';
      updatePause();
    }

    function ribbonUnavailable() {
      unavailable = true;
      engine?.visible(false);
      gallery.classList.remove('webgl-ready');
      gallery.removeAttribute('data-webgl-loading');
      gallery.setAttribute('data-webgl-unavailable', '');
      status.textContent = 'Le Ruban 3D est indisponible sur ce navigateur.';
      updatePause();
      const fallback = gallery.querySelector('.gallery-list-fallback');
      if (fallback) fallback.hidden = false;
      if (gallery.contains(document.activeElement)) {
        fallback?.focus({ preventScroll: true });
      }
    }

    async function startRibbon() {
      requested = true;
      try {
        const { createMotionGallery } = await import('./motion-gallery.js?v=ruban-bords');
        engine = createMotionGallery(gallery.querySelector('.gallery-webgl'), sourceItems(), {
          select: index => select(index, true),
          open,
          hover: hit => viewport.classList.toggle('has-pointer', hit),
          get reduced() { return reduced.matches; },
          onError: ribbonUnavailable,
          onReady: updateRibbon
        });
        engine.visible(inView);
        updatePause();
        if (!engine.setMode('ribbon')) {
          ribbonUnavailable();
          return;
        }
        engine.select(selected);
      } catch {
        ribbonUnavailable();
      }
    }

    openButton.addEventListener('click', () => {
      openButton.focus({ preventScroll: true });
      open(selected);
    });
    gallery.querySelector('[data-gallery-prev]').addEventListener('click', () => step(-1));
    gallery.querySelector('[data-gallery-next]').addEventListener('click', () => step(1));
    pause?.addEventListener('click', () => {
      paused = !paused;
      updatePause();
    });

    if (!ribbon) {
      for (const item of items) {
        item.addEventListener('focus', () => {
          select(items.indexOf(item));
          scrollSelected();
        });
        item.addEventListener('click', () => select(items.indexOf(item)));
        item.addEventListener('keydown', event => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          step(event.key === 'ArrowRight' ? 1 : -1);
          items[selected].focus({ preventScroll: true });
        });
      }
      track.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || event.buttons) return;
        if (lastPointer?.[0] === event.clientX && lastPointer[1] === event.clientY) return;
        lastPointer = [event.clientX, event.clientY];
        const index = items.indexOf(event.target.closest('.slat'));
        if (index >= 0 && index !== selected) select(index);
      });
      viewport.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse') return;
        hovering = true;
        scheduleSlats();
      });
      viewport.addEventListener('pointerleave', () => {
        lastPointer = null;
        hovering = false;
        scheduleSlats();
      });
      track.addEventListener('touchstart', () => {
        hovering = true;
        scheduleSlats();
      }, { passive: true });
      for (const event of ['touchend', 'touchcancel']) {
        track.addEventListener(event, () => {
          hovering = false;
          scheduleSlats();
        }, { passive: true });
      }
      gallery.addEventListener('focusin', scheduleSlats);
      gallery.addEventListener('focusout', () => queueMicrotask(scheduleSlats));
      document.addEventListener('visibilitychange', scheduleSlats);
    }

    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!ribbon) {
        scheduleSlats();
      } else if (!unavailable) {
        engine?.visible(inView);
        if (inView && !requested) startRibbon();
      }
    }).observe(viewport);
    new MutationObserver(ribbon ? updatePause : scheduleSlats).observe(document.body, {
      attributes: true,
      attributeFilter: ['class']
    });
    reduced.addEventListener('change', () => {
      if (reduced.matches) captionAnimation?.cancel();
      if (ribbon) updatePause();
      else scheduleSlats();
    });
    select(0);
  }
  function initWorkView(){
    const section=document.querySelector('[data-work-section]');
    if(!section)return;
    section.querySelectorAll('[data-filter]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.classList.contains('is-active')));
      button.addEventListener('click',()=>{
        section.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      });
    });
  }
  function initMediaDialog(){
    const modal=document.querySelector('.project-modal');if(!modal)return;
    const navigation=modal.querySelector('.modal-navigation');
    let lastTrigger=null,lastFocus=null,wasOpen=false;
    const triggers=()=>{
      const scope=lastTrigger?.closest('[data-gallery],[data-poster-gallery],.selected-index,.work-grid')||document;
      const ribbon=scope.dataset?.mode==='ribbon';
      return [...scope.querySelectorAll('.open-project')].filter(el=>
        !el.closest('.is-hidden')&&(ribbon||el.getClientRects().length));
    };
    document.addEventListener('click',e=>{
      const button=e.target.closest('.open-project');if(!button)return;
      lastTrigger=button;
      if(modal.classList.contains('is-open'))return;
      const gallery=button.closest('[data-gallery]');
      const galleryButton=gallery?.querySelector('.gallery-open');
      lastFocus=gallery&&(gallery.classList.contains('webgl-ready')||galleryButton===document.activeElement)?galleryButton:button;
    },true);
    new MutationObserver(()=>{
      const isOpen=modal.classList.contains('is-open');
      if(isOpen&&navigation)navigation.hidden=triggers().length<2;
      if(!wasOpen&&isOpen){requestAnimationFrame(()=>modal.querySelector('.modal-close')?.focus({preventScroll:true}));}
      if(wasOpen&&!isOpen){requestAnimationFrame(()=>lastFocus?.focus({preventScroll:true}));}
      wasOpen=isOpen;
    }).observe(modal,{attributes:true,attributeFilter:['class']});
    new MutationObserver(()=>{
      const inert=document.body.classList.contains('modal-open');
      document.querySelectorAll('body>header,body>main,body>footer').forEach(el=>el.inert=inert);
      modal.inert=!inert;
    }).observe(document.body,{attributes:true,attributeFilter:['class']});
    const move=direction=>{const list=triggers(),index=list.indexOf(lastTrigger);if(list.length<2)return;list[(index+direction+list.length)%list.length].click();};
    modal.querySelector('[data-modal-prev]')?.addEventListener('click',()=>move(-1));
    modal.querySelector('[data-modal-next]')?.addEventListener('click',()=>move(1));
    document.addEventListener('keydown',e=>{
      if(!modal.classList.contains('is-open'))return;
      if(e.key==='Tab'){
        const elements=[...modal.querySelectorAll('button,select,iframe,video[controls],a[href]')].filter(el=>!el.disabled&&!el.hidden&&el.getClientRects().length);
        const first=elements[0],last=elements.at(-1);
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
      }
      if(e.target.closest?.('[data-modal-experience]'))return;
      if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);
    });
  }
})();
