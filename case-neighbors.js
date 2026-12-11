/* Keep directional motion attached to ordinary, bookmarkable project links. */
(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey = 'portfolio:case-neighbor';
  let outgoing;
  let incoming;

  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (saved?.to === location.pathname) {
      sessionStorage.removeItem(storageKey);
      if (Date.now() - saved.time < 8000 && ['left', 'right'].includes(saved.side)) incoming = saved.side;
    }
  } catch {
    // Storage can be unavailable. Project links still work through native navigation.
  }

  if (incoming && !reduced.matches) root.dataset.caseArrival = incoming;

  const origin = new URLSearchParams(location.search).get('depuis');
  if (['accueil', 'lamelles', 'liste'].includes(origin)) {
    document.addEventListener('DOMContentLoaded', () => {
      const current = location.pathname.split('/').pop().replace(/\.html$/, '');
      const close = document.querySelector('.case-close');
      const returns = {
        accueil: [`../index.html?fiche=${encodeURIComponent(current)}#projets-detail`, 'aux projets de l’accueil'],
        lamelles: ['../index.html#selection', 'aux Lamelles'],
        liste: ['../creations.html?vue=liste#projets', 'aux projets de la liste'],
      };
      const [href, label] = returns[origin];
      if (close.hasAttribute('data-case-parent')) {
        const parent = new URL(close.href);
        parent.searchParams.set('depuis', origin);
        close.href = parent.href;
      } else {
        close.href = href;
        close.setAttribute('aria-label', `Fermer la fiche et revenir ${label}`);
      }
      document.querySelectorAll('.case-neighbors a, [data-case-choice]').forEach(link => {
        const destination = new URL(link.href);
        destination.searchParams.set('depuis', origin);
        link.href = destination.href;
      });
    });
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('[data-case-neighbor]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduced.matches) return;

    outgoing = { side: link.dataset.caseNeighbor, to: link.pathname, time: Date.now() };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(outgoing));
    } catch {
      // Keep the link's native behavior in browsers that block storage.
    }
  });

  function animateSheet(transition, side) {
    if (!transition) return;
    transition.ready.catch(() => {});
    if (!side || reduced.matches) {
      transition.skipTransition();
      return;
    }
    root.dataset.caseShift = side;
    const reset = () => { delete root.dataset.caseShift; };
    transition.finished.then(reset, reset);
  }

  addEventListener('pageswap', event => {
    const destination = event.activation?.entry?.url;
    const side = destination && outgoing?.to === new URL(destination).pathname ? outgoing.side : null;
    outgoing = null;
    animateSheet(event.viewTransition, side);
  });

  addEventListener('pagereveal', event => {
    if (event.viewTransition && incoming && !reduced.matches) root.dataset.caseSettled = '';
    animateSheet(event.viewTransition, incoming);
    incoming = null;
  });

  addEventListener('pageshow', event => {
    if (event.persisted) delete root.dataset.caseArrival;
  });
})();
