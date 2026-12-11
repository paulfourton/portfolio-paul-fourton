/* Tabs and inline project details; all project content is served as local HTML. */
document.addEventListener('DOMContentLoaded', () => {
  const section = document.querySelector('[data-work-section]');
  const workspace = document.querySelector('[data-project-workspace]');
  if (!section || !workspace) return;

  const tabs = [...section.querySelectorAll('[data-work-view]')];
  const panels = {
    gallery: section.querySelector('[data-gallery]'),
    index: section.querySelector('.work-grid'),
    projects: workspace,
  };
  const filters = section.querySelector('.filter-bar');
  const placeholder = workspace.querySelector('[data-project-placeholder]');
  const choices = [...workspace.querySelectorAll('[data-case-open]')];
  const studies = [...workspace.querySelectorAll('.case-study')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let opener = null;

  function setView(view) {
    if (!panels[view]) return;
    section.dataset.view = view;
    tabs.forEach(tab => {
      const active = tab.dataset.workView === view;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    Object.entries(panels).forEach(([name, panel]) => { panel.hidden = name !== view; });
    filters.hidden = view === 'projects';
    requestAnimationFrame(() => dispatchEvent(new Event('resize')));
  }

  function openStudy(trigger, focus = true) {
    const study = studies.find(item => item.id === trigger.dataset.caseOpen);
    if (!study) return;
    opener = trigger;
    placeholder.hidden = true;
    studies.forEach(item => { item.hidden = item !== study; });
    choices.forEach(item => item.setAttribute('aria-expanded', String(item === trigger)));
    if (!reduced.matches) {
      study.getAnimations().forEach(animation => animation.cancel());
      study.animate([
        { opacity: 0, transform: 'translateX(32px)' },
        { opacity: 1, transform: 'translateX(0)' },
      ], { duration: 550, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    if (focus) {
      study.querySelector('h2').focus({ preventScroll: true });
      if (study.getBoundingClientRect().top < 0 || matchMedia('(max-width: 700px)').matches) {
        study.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
      }
    }
  }

  function closeStudy() {
    studies.forEach(item => { item.hidden = true; });
    choices.forEach(item => item.setAttribute('aria-expanded', 'false'));
    placeholder.hidden = false;
    opener?.focus({ preventScroll: true });
    if (opener && matchMedia('(max-width: 700px)').matches) opener.scrollIntoView({ block: 'center' });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => setView(tab.dataset.workView));
    tab.addEventListener('keydown', event => {
      let next = index;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      setView(tabs[next].dataset.workView);
      tabs[next].focus();
    });
  });
  choices.forEach(trigger => trigger.addEventListener('click', event => {
    // Modified clicks retain the standalone page as a normal link.
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openStudy(trigger);
  }));
  workspace.querySelectorAll('[data-case-close]').forEach(button => button.addEventListener('click', closeStudy));
  workspace.addEventListener('keydown', event => {
    if (event.key === 'Escape' && studies.some(study => !study.hidden)) {
      event.preventDefault(); closeStudy();
    }
  });
  function readHash() {
    if (location.hash === '#projets' || location.hash === '#projet-la-rosalie') {
      setView('projects');
      if (location.hash === '#projet-la-rosalie') openStudy(choices[0], false);
      requestAnimationFrame(() => workspace.scrollIntoView({ block: 'start' }));
    }
  }
  setView(section.dataset.view || 'gallery');
  readHash();
  addEventListener('hashchange', readHash);
});
