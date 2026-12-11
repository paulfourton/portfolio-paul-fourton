/* Native filmstrip. Buttons use the same snap positions as touch and keyboard. */
(() => {
  const rail = document.querySelector('[data-project-prints]');
  const controls = rail?.previousElementSibling.querySelector('.project-slide-controls');
  if (!controls) return;

  const cards = [...rail.querySelectorAll('.project-slide-card')];
  const previous = controls.querySelector('[data-project-prev]');
  const next = controls.querySelector('[data-project-next]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let active = 0;
  let destination = null;
  let drag = null;
  let suppressClick = false;

  function stops() {
    const start = rail.getBoundingClientRect().left;
    const max = rail.scrollWidth - rail.clientWidth;
    return cards.map(card => Math.min(max, Math.round(rail.scrollLeft + card.getBoundingClientRect().left - start)));
  }

  function paint() {
    frame = 0;
    const left = rail.scrollLeft;
    const positions = stops();
    active = positions.reduce((best, value, index) => (
      Math.abs(left - value) < Math.abs(left - positions[best]) ? index : best
    ), 0);
    if (destination !== null && Math.abs(positions[destination] - left) < 2) destination = null;
    previous.disabled = left < 2;
    next.disabled = left >= rail.scrollWidth - rail.clientWidth - 2;
  }

  function queuePaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function go(index) {
    const target = Math.max(0, Math.min(cards.length - 1, index));
    destination = target;
    rail.scrollTo({ left: stops()[target], behavior: reduced.matches ? 'instant' : 'smooth' });
    queuePaint();
  }

  previous.addEventListener('click', () => go((destination ?? active) - 1));
  next.addEventListener('click', () => go((destination ?? active) + 1));
  rail.addEventListener('keydown', event => {
    if (event.target !== rail || event.altKey || event.ctrlKey || event.metaKey) return;
    const current = destination ?? active;
    const index = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: cards.length - 1 }[event.key];
    if (index === undefined) return;
    event.preventDefault();
    go(index);
  });
  rail.addEventListener('scroll', queuePaint, { passive: true });
  rail.addEventListener('scrollend', () => { destination = null; });
  rail.addEventListener('wheel', () => { destination = null; }, { passive: true });
  rail.addEventListener('pointerdown', event => {
    destination = null;
    if (event.pointerType === 'mouse' && event.button === 0) {
      drag = { id: event.pointerId, start: event.clientX, left: rail.scrollLeft, moving: false };
    }
  });
  rail.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId || event.buttons !== 1) return;
    const delta = drag.start - event.clientX;
    if (!drag.moving) {
      if (Math.abs(delta) < 7) return;
      drag.moving = true;
      rail.setPointerCapture(event.pointerId);
      rail.classList.add('is-dragging');
    }
    event.preventDefault();
    rail.scrollLeft = drag.left + delta;
  });
  function stopDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const { moving } = drag;
    drag = null;
    if (!moving) return;
    paint();
    rail.classList.remove('is-dragging');
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    go(active);
  }
  window.addEventListener('pointerup', stopDrag);
  window.addEventListener('pointercancel', stopDrag);
  rail.addEventListener('lostpointercapture', stopDrag);
  rail.addEventListener('click', event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  new ResizeObserver(queuePaint).observe(rail);
  controls.hidden = false;
  paint();
})();
