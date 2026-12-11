(() => {
  const buttons = [...document.querySelectorAll('[data-case-loop]')];
  if (!buttons.length) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const clips = new Map(buttons.map(button => [button, {
    video: button.querySelector('video'),
    visibility: 0,
    manual: null,
  }]));

  function sync(clip) {
    const wantsPlayback = clip.manual ?? !reducedMotion.matches;
    const inView = clip.visibility >= .35 || (clip.manual === true && clip.visibility > 0);
    if (wantsPlayback && inView && !document.hidden) {
      clip.video.play().catch(() => {});
    } else {
      clip.video.pause();
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const clip = clips.get(entry.target);
      clip.visibility = entry.intersectionRatio;
      sync(clip);
    }
  }, { threshold: [0, .35] });

  for (const [button, clip] of clips) {
    clip.video.addEventListener('playing', () => button.setAttribute('aria-pressed', 'true'));
    clip.video.addEventListener('pause', () => button.setAttribute('aria-pressed', 'false'));
    button.addEventListener('click', () => {
      clip.manual = clip.video.paused;
      sync(clip);
    });
    observer.observe(button);
  }

  const refresh = () => clips.forEach(sync);
  reducedMotion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
})();
