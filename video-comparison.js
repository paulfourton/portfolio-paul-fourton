(() => {
  const comparison = document.querySelector('[data-video-comparison]');
  if (!comparison) return;

  const video = comparison.querySelector('video');
  const media = comparison.querySelector('.before-after-media');
  const section = comparison.closest('section');
  const toggle = section.querySelector('[data-comparison-toggle]');
  const status = section.querySelector('[data-comparison-status]');
  const sides = ['before', 'after'].map(side => {
    const canvas = media.querySelector(`[data-comparison-side="${side}"]`);
    return { canvas, context: canvas.getContext('2d', { alpha: false }) };
  });
  if (sides.some(side => !side.context)) {
    toggle.hidden = true;
    return;
  }

  const useVideoFrames = typeof video.requestVideoFrameCallback === 'function';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = null;
  let prepared = false;
  let requested = !reduced.matches;
  let visible = false;

  function draw() {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const width = video.videoWidth / 2;
    const height = video.videoHeight;
    sides.forEach(({ canvas, context }, index) => {
      context.drawImage(video, index * width, 0, width, height, 0, 0, canvas.width, canvas.height);
      canvas.hidden = false;
    });
  }

  function resize() {
    if (!video.videoWidth || !media.clientWidth) return;
    const width = Math.min(960, video.videoWidth / 2, Math.round(media.clientWidth * Math.min(devicePixelRatio || 1, 1.5)));
    const height = Math.max(1, Math.round(width * video.videoHeight / (video.videoWidth / 2)));
    sides.forEach(({ canvas }) => {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    });
    draw();
  }

  function schedule() {
    if (frame !== null || video.paused) return;
    const paint = () => {
      frame = null;
      draw();
      schedule();
    };
    frame = useVideoFrames ? video.requestVideoFrameCallback(paint) : requestAnimationFrame(paint);
  }

  function stopDrawing() {
    if (frame === null) return;
    if (useVideoFrames) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    frame = null;
  }

  function prepare() {
    if (prepared) return;
    prepared = true;
    video.src = matchMedia('(max-width: 700px)').matches ? video.dataset.mobileSrc : video.dataset.src;
    video.preload = 'auto';
    video.load();
  }

  async function play() {
    try {
      await video.play();
    } catch (error) {
      if (error.name === 'AbortError') return;
      requested = false;
      toggle.textContent = 'Relancer la comparaison vidéo';
      status.textContent = 'La lecture est indisponible. Les images restent comparables.';
    }
  }

  video.addEventListener('loadeddata', resize);
  video.addEventListener('playing', () => {
    status.textContent = '';
    schedule();
  });
  video.addEventListener('waiting', () => {
    if (!video.paused) status.textContent = 'Mise en mémoire tampon…';
  });
  video.addEventListener('pause', () => {
    stopDrawing();
    if (!video.error) status.textContent = '';
  });
  video.addEventListener('error', () => {
    stopDrawing();
    requested = false;
    prepared = false;
    toggle.textContent = 'Relancer la comparaison vidéo';
    status.textContent = 'Le comparatif vidéo n’a pas pu être chargé.';
  });
  function syncPlayback() {
    toggle.textContent = requested && visible ? 'Mettre la vidéo en pause' : 'Lire la comparaison vidéo';
    if (requested && visible && !document.hidden) {
      prepare();
      if (video.paused) play();
    } else {
      video.pause();
    }
  }

  toggle.addEventListener('click', () => {
    requested = !(requested && visible);
    syncPlayback();
  });
  let pressed;
  comparison.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('.before-after-handle')) return;
    pressed = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  comparison.addEventListener('pointerup', event => {
    if (pressed?.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y);
    pressed = undefined;
    if (distance < 6) toggle.click();
  });
  comparison.addEventListener('pointercancel', () => { pressed = undefined; });
  new ResizeObserver(resize).observe(media);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }).observe(comparison);
  document.addEventListener('visibilitychange', syncPlayback);
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      requested = false;
      syncPlayback();
    }
  });
})();
