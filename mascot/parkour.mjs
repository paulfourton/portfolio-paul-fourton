import { clamp, buildRoute } from './motion.mjs?v=6';
export { clamp, POSES, blendPose, supportPoint, buildRoute, sampleRoute } from './motion.mjs?v=6';
import { createActor } from './actor.mjs?v=8';
import { createScrollFollower } from './organic-motion.mjs?v=6';
import { clips, sampleClip } from './athletic-motion.mjs?v=1';

const routes = {
  home: [
    ['.hero-poster', 'bottom', .5, '.hero-print-center'],
    ['.presentation-frame', 'top', .11],
    ['.featured .gallery-viewport', 'top', .13],
    ['.before-after-media', 'top', .16],
    ['.site-footer', 'top', .12],
  ],
  work: [
    ['.work-heading', 'bottom', .38],
    ['.work-section .gallery-bottom', 'top', .24],
    ['.project-prints .project-showcase-head', 'bottom', .21],
    ['.site-footer', 'top', .12],
  ],
};

const blend = (a, b, t) => a + (b - a) * t;
const jumps = Object.fromEntries(['vertical', 'longueur', 'salto-avant'].map(id => {
  const clip = clips.find(item => item.id === id);
  return [id, {
    clip, first: sampleClip(clip, 0), last: sampleClip(clip, clip.duration),
    floor: clip.scene.surfaces[0].y,
  }];
}));

function routePose(route, position) {
  const index = route.findIndex((anchor, i) => i > 0 && position < anchor.scroll);
  if (index < 0) {
    const point = route.at(-1);
    return { ...jumps.vertical, point, sample: jumps.vertical.first, phase: 'Appui' };
  }
  const from = route[index - 1], to = route[index];
  const span = to.scroll - from.scroll;
  const offset = clamp(position - from.scroll, 0, span);
  const prep = Math.min(span * .24, 62);
  const recover = Math.min(span * .25, 72);
  const motion = jumps[to.clip];
  const { clip } = motion;
  const progress = clamp((offset - prep) / (span - prep - recover));
  const time = offset < prep ? clip.takeoff * offset / prep
    : offset > span - recover ? blend(clip.landing, clip.duration, (offset - span + recover) / recover)
    : blend(clip.takeoff, clip.landing, progress);
  return {
    ...motion,
    progress,
    point: { x: blend(from.x, to.x, progress), y: blend(from.y, to.y, progress) },
    sample: sampleClip(clip, time),
  };
}

export async function mountParkour() {
  const anchors = routes[document.body.dataset.page];
  if (!anchors || document.querySelector('.parkour-mascot')) return;
  const response = await fetch(new URL('../images/mascot/paul-rig-atelier.svg', import.meta.url), { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Character asset: ${response.status}`);
  const parsed = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  if (parsed.querySelector('parsererror') || parsed.documentElement.localName !== 'svg') throw new Error('Invalid character asset');
  const host = document.createElement('div');
  host.className = 'parkour-mascot';
  host.hidden = true;
  host.setAttribute('aria-hidden', 'true');
  host.setAttribute('inert', '');
  const svg = document.importNode(parsed.documentElement, true);
  host.append(svg);
  document.body.append(host);
  const actor = createActor(svg, { deformClothing: false });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const compactQuery = matchMedia('(max-width: 820px)');
  const preferenceKey = 'paul-mascot-hidden-v1';
  const stored = () => { try { return localStorage.getItem(preferenceKey) === '1'; } catch { return false; } };
  let disabled = stored();
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'mascot-toggle';
  const updateToggle = () => { toggle.textContent = disabled ? 'Afficher le personnage' : 'Masquer le personnage'; toggle.setAttribute('aria-pressed', String(!disabled)); };
  updateToggle();
  document.querySelector('.footer-bottom, .site-footer .footer-links')?.append(toggle);

  let route = [], size = 104 / 470, width = innerWidth, height = innerHeight;
  let frame = 0, dirty = true, previousTime = 0, lastScroll = window.scrollY;
  const timeline = createScrollFollower();
  let blocked = false, destroyed = false;
  const metrics = { renders: 0, totalWorkMs: 0, maxWorkMs: 0, lastWorkMs: 0, attributeWrites: 0, rafPending: false, anchorCount: 0 };
  const debug = new URLSearchParams(location.search).has('mascot-debug');

  function wake() {
    if (!frame && !destroyed && !document.hidden && !blocked && !disabled) {
      frame = requestAnimationFrame(render);
      metrics.rafPending = true;
    }
  }

  function measure() {
    width = document.documentElement.clientWidth;
    height = innerHeight;
    size = (compactQuery.matches ? 68 : 94) / 470;
    host.style.setProperty('--mascot-scale', size);
    const points = anchors.flatMap(([selector, edge, inset, alignTo]) => {
      const element = document.querySelector(selector);
      if (!element || !element.getClientRects().length) return [];
      const rect = element.getBoundingClientRect();
      const left = Math.max(rect.left + 28, 38), right = Math.min(rect.right - 28, width - 38);
      if (rect.height < 1 || right <= left) return [];
      const alignment = alignTo ? element.querySelector(alignTo)?.getBoundingClientRect() : null;
      const center = alignment ? alignment.left + alignment.width / 2 : rect.right - rect.width * inset;
      const x = clamp(center, left, right);
      const y = Math.round((edge === 'bottom' ? rect.bottom : rect.top) + window.scrollY);
      return [{ x, y, selector, edge }];
    });
    route = buildRoute(points, height, document.documentElement.scrollHeight);
    route.slice(1).forEach((point, i) => {
      const gap = point.scroll - route[i].scroll;
      point.clip = gap > 520 && i % 3 === 2 ? 'salto-avant'
        : gap > 180 ? 'longueur' : 'vertical';
    });
    metrics.anchorCount = route.length;
    if (debug) host.dataset.route = JSON.stringify(route);
    dirty = false;
  }

  function render(now) {
    const began = performance.now();
    frame = 0;
    metrics.rafPending = false;
    if (destroyed || document.hidden || blocked || disabled) return;
    if (dirty) measure();
    if (!route.length) { host.hidden = true; return; }
    const scroll = Math.max(0, window.scrollY);
    const dt = Math.min(0.1, Math.max(0.001, (now - (previousTime || now - 16)) / 1000));
    previousTime = now;
    const staticPose = motion.matches;
    const tracking = timeline.update(scroll, dt, staticPose || Math.abs(scroll - lastScroll) > height * .25);
    lastScroll = scroll;
    const current = routePose(staticPose ? route.slice(0, 1) : route, tracking.position);
    const { sample, first, last, floor, point, progress = 0 } = current;
    const x = point.x + (sample.x - blend(first.x, last.x, progress)) * size;
    const y = point.y - scroll + (sample.y - floor) * size;
    const visible = y > -130 && y < height + 100;
    host.hidden = !visible;
    if (visible) {
      host.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
      metrics.attributeWrites += actor.update(sample.pose);
    }
    host.dataset.mode = staticPose ? 'static' : compactQuery.matches ? 'compact-scroll' : 'scroll';
    if (debug) {
      host.dataset.action = current.phase || sample.phase;
      host.dataset.variant = current.clip.id;
      host.dataset.progress = progress.toFixed(3);
      host.dataset.pose = sample.contacts.length ? 'appui' : 'air';
    }
    const work = performance.now() - began;
    metrics.renders++;
    metrics.lastWorkMs = work;
    metrics.totalWorkMs += work;
    metrics.maxWorkMs = Math.max(metrics.maxWorkMs, work);
    if (!staticPose && tracking.moving) wake();
    if (debug) host.dataset.diagnostics = JSON.stringify({ ...metrics, meanWorkMs: metrics.totalWorkMs / Math.max(1, metrics.renders), disabled, blocked, compact: compactQuery.matches, reducedMotion: motion.matches });
  }

  const refresh = () => { dirty = true; wake(); };
  const scrollHandler = () => { wake(); };
  const status = () => {
    blocked = document.body.classList.contains('modal-open') || document.body.classList.contains('menu-open');
    host.hidden = true;
    if (blocked || document.hidden || disabled) {
      cancelAnimationFrame(frame); frame = 0; metrics.rafPending = false; previousTime = 0; timeline.reset();
    } else refresh();
  };
  toggle.addEventListener('click', () => {
    disabled = !disabled;
    try { localStorage.setItem(preferenceKey, disabled ? '1' : '0'); } catch {}
    updateToggle(); status();
  });
  window.addEventListener('scroll', scrollHandler, { passive: true });
  window.addEventListener('resize', refresh, { passive: true });
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', status);
  document.addEventListener('load', refresh, true);
  motion.addEventListener('change', refresh);
  compactQuery.addEventListener('change', refresh);
  const observer = new ResizeObserver(refresh);
  observer.observe(document.querySelector('main'));
  const bodyObserver = new MutationObserver(status);
  bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.fonts?.ready.then(refresh);
  if (debug) {
    // Opt-in, read-only diagnostics. No animation loop or logging in normal visits.
    window.__paulParkour = Object.freeze({
      snapshot: () => ({ ...metrics, meanWorkMs: metrics.totalWorkMs / Math.max(1, metrics.renders), route: route.map((p) => ({ ...p })), disabled, blocked, compact: compactQuery.matches, reducedMotion: motion.matches, visible: !host.hidden, mode: host.dataset.mode }),
    });
  }
  window.addEventListener('pagehide', (event) => {
    cancelAnimationFrame(frame); frame = 0; metrics.rafPending = false;
    if (event.persisted) return;
    destroyed = true; observer.disconnect(); bodyObserver.disconnect();
    window.removeEventListener('scroll', scrollHandler);
    window.removeEventListener('resize', refresh);
    document.removeEventListener('load', refresh, true);
    document.removeEventListener('visibilitychange', status);
    motion.removeEventListener('change', refresh);
    compactQuery.removeEventListener('change', refresh);
  });
  status();
}

if (typeof document !== 'undefined' && routes[document.body?.dataset.page]) {
  mountParkour().catch((error) => {
    // Decoration must never prevent navigation or the rest of the portfolio.
    if (new URLSearchParams(location.search).has('mascot-debug')) console.warn('Mascot unavailable:', error);
  });
}
