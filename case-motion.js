/* Native vertical reading with direct chapter navigation. */
document.addEventListener('DOMContentLoaded', () => {
  const rail = document.querySelector('[data-case-rail]');
  if (!rail) return;

  const panels = [...rail.querySelectorAll('.case-panel')];
  const controls = document.querySelector('.case-controls');
  const links = [...controls.querySelectorAll('[data-case-chapter]')];
  const previous = controls.querySelector('[data-case-prev]');
  const next = controls.querySelector('[data-case-next]');
  const counter = controls.querySelector('[data-case-position]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = document.querySelector('.case-lightbox');
  const overview = document.querySelector('.case-overview');
  const projectTitle = rail.querySelector('h1');

  let current = -1;
  let requested = null;
  let frame = 0;
  let overviewOpener;
  let lastImageOpener;
  let statusTimer;

  const maxTop = () => Math.max(0, rail.scrollHeight - rail.clientHeight);
  const clampIndex = index => Math.max(0, Math.min(panels.length - 1, index));
  const indexFromHash = hash => panels.findIndex(panel => '#' + panel.id === hash);
  const primaryClick = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

  function paint() {
    frame = 0;
    const top = rail.scrollTop;
    const max = maxTop();
    const edge = rail.getBoundingClientRect().top;
    const readingLine = edge + Math.min(rail.clientHeight * .24, 150);
    let selected = 0;
    for (let i = 1; i < panels.length; i += 1) {
      if (panels[i].getBoundingClientRect().top > readingLine) break;
      selected = i;
    }
    if (top >= max - 2 && max > 2) selected = panels.length - 1;

    if (selected !== current) {
      current = selected;
      counter.textContent = panels[current].dataset.chapter;
      links.forEach((link, index) => {
        if (index === current) link.setAttribute('aria-current', 'step');
        else link.removeAttribute('aria-current');
      });
    }
    previous.disabled = (requested ?? selected) === 0;
    next.disabled = (requested ?? selected) === panels.length - 1;
  }

  function queuePaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function go(index, { focus = false, instant = false } = {}) {
    const target = clampIndex(index);
    const top = rail.scrollTop + panels[target].getBoundingClientRect().top -
      rail.getBoundingClientRect().top - parseFloat(getComputedStyle(rail).scrollPaddingTop || '0');
    const destination = target === 0 ? 0 : Math.max(0, Math.min(maxTop(), top));
    requested = Math.abs(destination - rail.scrollTop) > 1 ? target : null;
    if (focus) (panels[target].querySelector('h2') || projectTitle).focus({ preventScroll: true });
    rail.scrollTo({ top: destination, behavior: instant || reduced.matches ? 'instant' : 'smooth' });
    queuePaint();
  }

  function move(amount) {
    go((requested ?? current) + amount);
  }

  function releaseNavigation() {
    requested = null;
    queuePaint();
  }

  rail.addEventListener('scroll', queuePaint, { passive: true });
  rail.addEventListener('scrollend', releaseNavigation);
  rail.addEventListener('wheel', releaseNavigation, { passive: true });
  rail.addEventListener('pointerdown', releaseNavigation, { passive: true });
  new ResizeObserver(queuePaint).observe(rail);

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));

  rail.addEventListener('keydown', event => {
    if (event.target !== rail || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight') move(1);
    else if (event.key === 'ArrowLeft') move(-1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(panels.length - 1);
    else return;
    event.preventDefault();
  });

  links.forEach((link, index) => {
    link.title = panels[index].dataset.chapter;
    link.addEventListener('click', event => {
      if (!primaryClick(event)) return;
      event.preventDefault();
      go(index, { focus: true });
    });
  });

  document.querySelectorAll('[data-case-overview]').forEach(button => {
    button.addEventListener('click', () => {
      overviewOpener = button;
      overview.showModal();
      overview.scrollTop = 0;
      if (button.dataset.caseOverview === 'chapters') {
        overview.querySelector('.case-outline-title').scrollIntoView({ block: 'start' });
      }
    });
  });
  overview.querySelector('[data-close-overview]').addEventListener('click', () => overview.close());
  overview.addEventListener('close', () => overviewOpener?.focus({ preventScroll: true }));
  overview.querySelectorAll('[data-case-jump]').forEach(link => {
    link.addEventListener('click', event => {
      if (!primaryClick(event)) return;
      const index = indexFromHash(link.hash);
      if (index < 0) return;
      event.preventDefault();
      overview.close();
      // Restore dialog focus first, then move focus to the requested chapter.
      overview.addEventListener('close', () => go(index, { focus: true }), { once: true });
    });
  });

  function readHash() {
    const index = indexFromHash(location.hash);
    if (index >= 0) go(index, { instant: true });
  }
  addEventListener('hashchange', readHash);
  readHash();
  paint();

  const status = document.querySelector('[data-case-status]');
  const fullscreen = document.querySelector('[data-case-fullscreen]');
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      clearTimeout(statusTimer);
      status.textContent = 'Le navigateur n’a pas pu ouvrir le plein écran.';
      status.hidden = false;
      statusTimer = setTimeout(() => { status.hidden = true; }, 5000);
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    fullscreen.textContent = active ? 'Quitter le plein écran' : 'Plein écran';
    fullscreen.setAttribute('aria-pressed', String(active));
    queuePaint();
  });

  const largeImage = dialog.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  rail.querySelectorAll('.case-figure a:is([data-case-image], [href$=".png"])').forEach(link => {
    link.classList.add('case-image-open');
    link.addEventListener('click', event => {
      if (!primaryClick(event)) return;
      event.preventDefault();
      lastImageOpener = link;
      largeImage.src = link.href;
      largeImage.alt = link.querySelector('img').alt;
      caption.textContent = link.closest('figure').querySelector('figcaption').textContent;
      dialog.showModal();
    });
  });
  dialog.querySelector('[data-close-lightbox]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    largeImage.removeAttribute('src');
    lastImageOpener?.focus({ preventScroll: true });
  });
});
