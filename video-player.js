/* One reusable YouTube player, with honest playback status and no external redirect. */
(() => {
  let apiPromise;
  function loadApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { apiPromise = null; reject(new Error('YouTube API timed out')); }, 12000);
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { clearTimeout(timeout); previous?.(); resolve(window.YT); };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => { clearTimeout(timeout); apiPromise = null; reject(new Error('YouTube API unavailable')); };
      document.head.append(script);
    });
    return apiPromise;
  }
  window.PortfolioVideo = function (iframe, status) {
    let player = null, ready = false, pending = null, generation = 0;
    let playerTimeout, manual = false;
    function state(value, message = '') {
      if (!status) return;
      status.dataset.videoState = value;
      status.removeAttribute('data-video-error');
      const text = status.querySelector('[data-video-message]');
      if (text) text.textContent = message;
      status.hidden = !message;
      const retry = status.querySelector('button');
      if (retry) retry.hidden = !['error', 'manual'].includes(value);
      const dismiss=status.querySelector('[data-video-dismiss]');
      if(dismiss)dismiss.hidden=!['error','restricted'].includes(value);
    }
    function url(id) {
      const target = new URL('https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id));
      const params = { autoplay: '1', playsinline: '1', rel: '0', enablejsapi: '1', controls: '1', fs: '1' };
      if (/^https?:$/.test(location.protocol)) {
        params.origin = location.origin;
        params.widget_referrer = location.href;
      }
      Object.entries(params).forEach(([key, value]) => target.searchParams.set(key, value));
      return target.href;
    }
    function loadPending() {
      if (!pending || !ready) return;
      iframe.title = pending.title;
      player.loadVideoById(pending.id);
    }
    function useManualPlayer() {
      clearTimeout(playerTimeout);
      manual = true;
      player = null;
      if (!pending) return;
      const source = url(pending.id);
      if (iframe.src !== source) iframe.src = source;
      state('manual', 'Appuyez sur Lire dans le lecteur.');
    }
    async function open(id, title) {
      const token = ++generation;
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) { state('error', 'Le lien de cette vidéo est invalide.'); return; }
      pending = { id, title };
      iframe.hidden = false;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write';
      iframe.allowFullscreen = true;
      iframe.title = title;
      state('loading', 'Chargement de la vidéo…');
      if (manual) { iframe.src = url(id); useManualPlayer(); return; }
      if (ready) { loadPending(); return; }
      if (player) return;
      // The iframe remains usable even if the optional control API is blocked.
      iframe.src = url(id);
      try {
        const YT = await loadApi();
        if (token !== generation || !pending) return;
        player = new YT.Player(iframe, { events: {
          onReady: () => {
            if (manual) return;
            clearTimeout(playerTimeout);
            ready = true;
            if (pending) loadPending();
          },
          onStateChange: event => {
            if (manual || !pending) return;
            const actual = event.target.getVideoData()?.video_id;
            if (actual && actual !== pending.id) return;
            if (event.data === 1) state('playing');
            else if (event.data === 2) state('paused');
            else if (event.data === 0) state('ended');
            else if (event.data === 5) state('ready', 'Appuyez sur Lire pour lancer la vidéo.');
          },
          onAutoplayBlocked: () => {
            if (!manual && pending) state('ready', 'Appuyez sur Lire dans le lecteur pour lancer la vidéo.');
          },
          onError: event => {
            if (manual || !pending) return;
            clearTimeout(playerTimeout);
            if (!ready) { manual = true; player = null; }
            if (event.data === 101 || event.data === 150) state('restricted', 'YouTube ne permet pas de lire cette vidéo dans le portfolio. Vous pouvez revenir aux autres créations sans quitter le site.');
            else if (event.data === 100) state('error', 'Cette vidéo est privée, supprimée ou indisponible sur YouTube.');
            else if (event.data === 153) state('error', 'YouTube ne reconnaît pas l’adresse du lecteur. Réessayez depuis cette page ouverte dans un navigateur.');
            else state('error', 'La lecture n’a pas démarré. Vous pouvez réessayer ici.');
            status?.setAttribute('data-video-error', String(event.data));
          },
        } });
        if (!ready) playerTimeout = setTimeout(useManualPlayer, 10000);
      } catch {
        if (token === generation && pending) useManualPlayer();
      }
    }
    status?.querySelector('button')?.addEventListener('click', () => {
      if (pending) open(pending.id, pending.title);
    });
    return {
      open,
      stop() {
        generation++; pending = null;
        clearTimeout(playerTimeout);
        if (ready) player.stopVideo();
        else {
          if (player) useManualPlayer();
          iframe.removeAttribute('src');
        }
        state('idle'); iframe.hidden = true;
      },
    };
  };
})();
