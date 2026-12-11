/* Native horizontal scrolling with a perspective treatment on each project. */
document.querySelectorAll('[data-project-reel]').forEach(rail => {
  const cards = [...rail.children];
  if (cards.length < 2) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = document.createElement('div');
  controls.className = 'reel-controls';
  controls.innerHTML = `
    <span class="reel-count" role="status"></span>
    <div class="reel-arrows">
      <button type="button" aria-label="Étude précédente"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
      <button type="button" aria-label="Étude suivante"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
    </div>`;
  rail.before(controls);
  rail.classList.add('reel-ready');
  rail.tabIndex = 0;
  rail.setAttribute('role', 'region');
  rail.setAttribute('aria-label', 'Faire défiler les projets détaillés');
  const count = controls.querySelector('.reel-count');
  const [previous, next] = controls.querySelectorAll('button');
  let current = -1;
  let frame = 0;
  let drag = null;
  let suppressClick = false;
  const center = card => card.offsetLeft + card.offsetWidth / 2 - rail.clientWidth / 2;
  const pad = n => String(n).padStart(2, '0');

  function paint() {
    frame = 0;
    let nearest = 0;
    let distance = Infinity;
    cards.forEach((card, index) => {
      const delta = center(card) - rail.scrollLeft;
      if (Math.abs(delta) < distance) {
        nearest = index;
        distance = Math.abs(delta);
      }
      const offset = Math.max(-1, Math.min(1, delta / (card.offsetWidth || 1)));
      card.style.setProperty('--reel-angle', `${offset * -36}deg`);
      card.style.setProperty('--reel-shift', `${offset * -Math.min(152, rail.clientWidth * .16)}px`);
      card.style.setProperty('--reel-size', 1 - Math.abs(offset) * .1);
      card.style.setProperty('--reel-tone', 1 - Math.abs(offset) * .3);
    });
    if (current !== nearest) {
      current = nearest;
      count.textContent = `${pad(current + 1)} / ${pad(cards.length)} | ${cards[current].querySelector('h3').textContent}`;
      previous.setAttribute('aria-disabled', String(current === 0));
      next.setAttribute('aria-disabled', String(current === cards.length - 1));
    }
  }
  function requestPaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function go(index, instant = false) {
    const card = cards[Math.max(0, Math.min(cards.length - 1, index))];
    rail.scrollTo({left: center(card), behavior: instant || reduced.matches ? 'instant' : 'smooth'});
  }
  previous.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));
  rail.addEventListener('scroll', requestPaint, {passive:true});
  rail.addEventListener('keydown', event => {
    const destinations = {ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: cards.length - 1};
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    // Keep keyboard focus on the rail so Enter cannot open an off-screen card.
    rail.focus({preventScroll:true});
    go(destinations[event.key]);
  });
  rail.addEventListener('focusin', event => {
    const index = cards.findIndex(card => card.contains(event.target));
    if (index >= 0) go(index, true);
  });
  rail.addEventListener('dragstart', event => event.preventDefault());
  rail.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    suppressClick = false;
    drag = {id:event.pointerId, x:event.clientX, left:rail.scrollLeft, moved:false};
  });
  rail.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const delta = event.clientX - drag.x;
    if (!drag.moved && Math.abs(delta) > 6) {
      drag.moved = true;
      rail.classList.add('reel-dragging');
      rail.setPointerCapture(event.pointerId);
    }
    if (drag.moved) rail.scrollLeft = drag.left - delta;
  });
  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    suppressClick = drag.moved;
    drag = null;
    rail.classList.remove('reel-dragging');
    if (suppressClick) { paint(); go(current); }
  }
  addEventListener('pointerup', endDrag);
  rail.addEventListener('pointercancel', endDrag);
  rail.addEventListener('lostpointercapture', endDrag);
  rail.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, true);
  new ResizeObserver(requestPaint).observe(rail);
  const deepLink = cards.findIndex(card => card.id && location.hash === '#' + card.id);
  if (deepLink >= 0) go(deepLink, true);
  paint();
});
