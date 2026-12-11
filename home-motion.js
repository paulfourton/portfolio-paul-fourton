(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('body > .site-header');
  const footer = document.querySelector('body > footer[data-nav-tone]');
  const bands = [...document.querySelectorAll('main [data-nav-tone], body > footer[data-nav-tone]')].reverse();
  const seam = document.querySelector('.scroll-band-seam');
  const face = document.querySelector('.hero-print-face');
  if (face && 'IntersectionObserver' in window) {
    const mouthMotion = face.querySelector('[data-mouth-motion]');
    let visible = false;
    let mouthStarted = false;
    const updateFace = () => {
      const running = visible && !document.hidden && !reduced.matches;
      face.toggleAttribute('data-idle', running);
      if (!mouthMotion?.beginElement) return;

      if (reduced.matches && mouthStarted) {
        mouthMotion.endElement();
        mouthStarted = false;
      }

      if (running) {
        face.unpauseAnimations();
        if (!mouthStarted) {
          mouthMotion.beginElement();
          mouthStarted = true;
        }
      } else {
        face.pauseAnimations();
      }
    };
    const faceObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateFace();
    });
    faceObserver.observe(face);
    document.addEventListener('visibilitychange', updateFace);
    reduced.addEventListener('change', updateFace);
  }

  const portrait = document.querySelector('[data-portrait-orbit]');
  if (portrait && 'IntersectionObserver' in window && CSS.supports('offset-path', 'ellipse(1px 1px)')) {
    let visible = false;
    portrait.setAttribute('data-orbit-ready', '');

    function updateOrbit() {
      portrait.toggleAttribute('data-orbit-running', visible && !reduced.matches && !document.hidden);
    }

    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateOrbit();
    });
    viewport.observe(portrait);
    reduced.addEventListener('change', updateOrbit);
    document.addEventListener('visibilitychange', updateOrbit);
    updateOrbit();
  }

  const projects = document.querySelector('.film-projects');
  if (projects) {
    const stage = projects.querySelector('.film-project-stage');
    const screen = projects.querySelector('.film-project-screen');
    const open = projects.querySelector('.film-project-open');
    const title = open.querySelector('strong');
    const kind = open.querySelector('small');
    const list = projects.querySelector('.film-project-list');
    const links = [...list.querySelectorAll('a')];
    const covers = links.map(link => {
      const thumb = link.querySelector('img');
      const cover = new Image();
      cover.alt = '';
      cover.draggable = false;
      cover.classList.toggle('is-logo', link.pathname.endsWith('/logo-anime.html'));
      const ready = new Promise(resolve => {
        cover.onload = () => resolve(true);
        cover.onerror = () => resolve(false);
      });
      cover.src = thumb.dataset.previewSrc || thumb.src;
      return { cover, ready };
    });
    let selected = 0;
    let shown = -1;
    let revision = 0;
    let running;
    let touchStart;
    let swiped = false;

    async function select(index, direction, revealThumb = true) {
      selected = (index + links.length) % links.length;
      const request = ++revision;
      const link = links[selected];
      const { cover, ready } = covers[selected];
      const loaded = await ready;
      if (request !== revision) return;
      if (selected === shown) return;

      links.forEach((item, position) => {
        if (position === selected) item.setAttribute('aria-current', 'true');
        else item.removeAttribute('aria-current');
      });
      if (revealThumb && (shown !== -1 || index !== 0)) {
        const item = link.getBoundingClientRect();
        const viewport = list.getBoundingClientRect();
        const distance = item.left < viewport.left ? item.left - viewport.left
          : Math.max(0, item.right - viewport.right);
        if (distance) list.scrollBy({ left: distance, behavior: 'instant' });
      }
      open.href = link.href;
      title.textContent = link.querySelector('strong').textContent;
      kind.textContent = link.querySelector('small').textContent;
      const previous = screen.lastElementChild;
      const fromRight = direction ? direction > 0 : selected > shown;
      shown = selected;
      running?.cancel();
      if (!loaded || !previous || previous === cover || reduced.matches || !cover.animate) {
        screen.replaceChildren(...(loaded ? [cover] : []));
        return;
      }
      screen.replaceChildren(previous, cover);
      const animation = cover.animate([
        { clipPath: fromRight ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', transform: 'scale(1.06)' },
        { clipPath: 'inset(0 0 0 0)', transform: 'none' },
      ], { duration: 460, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      running = animation;
      animation.finished.then(() => {
        if (running === animation) screen.replaceChildren(cover);
      }, () => {});
    }

    links.forEach((link, index) => {
      link.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') select(index, undefined, false);
      });
      link.addEventListener('focus', () => select(index));
    });
    projects.querySelectorAll('[data-film-project-step]').forEach(button => {
      button.addEventListener('click', () => {
        const direction = Number(button.dataset.filmProjectStep);
        select(selected + direction, direction);
      });
    });
    projects.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      select(selected + direction, direction);
    });
    open.addEventListener('pointerdown', event => {
      swiped = false;
      if (event.pointerType === 'touch') touchStart = [event.clientX, event.clientY];
    });
    open.addEventListener('pointercancel', () => { touchStart = undefined; });
    open.addEventListener('pointerup', event => {
      if (!touchStart) return;
      const dx = event.clientX - touchStart[0];
      const dy = event.clientY - touchStart[1];
      touchStart = undefined;
      if (Math.abs(dx) < 42 || Math.abs(dx) <= Math.abs(dy)) return;
      swiped = true;
      const direction = dx < 0 ? 1 : -1;
      select(selected + direction, direction);
    });
    open.addEventListener('click', event => {
      if (swiped && event.detail) event.preventDefault();
      swiped = false;
    });
    reduced.addEventListener('change', () => {
      if (reduced.matches && running?.playState === 'running') running.finish();
    });
    const restored = new URLSearchParams(location.search).get('fiche');
    const index = links.findIndex(link => link.pathname.split('/').pop() === `${restored}.html`);
    select(Math.max(index, 0)).then(() => { stage.hidden = false; });
  }

  if (header && bands.length) {
    const initialTone = bands.at(-1).dataset.navTone;
    const filmReveals = projects?.querySelectorAll('[data-film-reveal]') || [];
    let frame = 0;
    let seamScale = 0;

    function updateBands() {
      frame = 0;
      const sample = header.getBoundingClientRect().bottom * .6;
      const atEnd = footer && scrollY > 0 &&
        document.documentElement.scrollHeight - scrollY - innerHeight < 4;
      const band = atEnd ? footer : bands.find(section => {
        const { top, bottom } = section.getBoundingClientRect();
        return top <= sample && bottom > sample;
      });
      const tone = band?.dataset.navTone || initialTone;
      const progress = seam && !reduced.matches
        ? Math.max(0, Math.min(1, (innerHeight - seam.parentElement.getBoundingClientRect().top) / innerHeight))
        : 0;
      const scale = Math.round(Math.sin(progress * Math.PI) * 100) / 100;
      if (!reduced.matches) {
        for (const element of filmReveals) {
          const { top, height } = element.getBoundingClientRect();
          const range = Math.max(1, Math.min(height * .75, innerHeight * .42));
          const reveal = Math.max(0, Math.min(1, (innerHeight - top) / range));
          element.style.setProperty('--film-reveal', String(Math.round(reveal * 100) / 100));
        }
      }

      if (header.dataset.tone !== tone) header.dataset.tone = tone;
      if (seam && seamScale !== scale) {
        seam.style.transform = `scaleY(${scale})`;
        seamScale = scale;
      }
    }

    function scheduleBands() {
      if (!frame) frame = requestAnimationFrame(updateBands);
    }

    addEventListener('scroll', scheduleBands, { passive: true });
    addEventListener('resize', scheduleBands, { passive: true });
    addEventListener('pageshow', scheduleBands);
    reduced.addEventListener('change', scheduleBands);
    if ('ResizeObserver' in window) {
      const layout = new ResizeObserver(scheduleBands);
      layout.observe(header);
      bands.forEach(band => layout.observe(band));
    }
    updateBands();
  }

  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;

  const targets = document.querySelectorAll('[data-scroll-reveal], .case-panel .case-copy, .case-panel .case-figure');
  const offscreen = new WeakSet();
  const running = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const target = entry.target;
      if (!entry.isIntersecting) {
        offscreen.add(target);
        continue;
      }
      observer.unobserve(target);
      if (reduced.matches || !offscreen.has(target) || target.contains(document.activeElement)) continue;

      const poster = target.dataset.scrollReveal === 'poster';
      const media = poster || target.dataset.scrollReveal === 'media' || target.classList.contains('case-figure');
      const animation = target.animate(media ? [
        { clipPath: poster ? 'inset(0 0 65% 0)' : 'inset(0 0 24% 0)', opacity: poster ? .7 : .8 },
        { clipPath: 'inset(0 0 0 0)', opacity: 1 },
      ] : [
        { transform: 'translateY(14px)', opacity: .55 },
        { transform: 'translateY(0)', opacity: 1 },
      ], {
        duration: poster ? 760 : media ? 650 : 490,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
      });
      running.set(target, animation);
      animation.onfinish = animation.oncancel = () => running.delete(target);
    }
  }, { rootMargin: '0px 0px 8px 0px' });

  targets.forEach(target => observer.observe(target));
  document.addEventListener('focusin', event => {
    running.forEach((animation, target) => {
      if (target.contains(event.target)) animation.cancel();
    });
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) running.forEach(animation => animation.cancel());
  });
})();
