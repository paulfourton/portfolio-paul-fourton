document.addEventListener('DOMContentLoaded', () => {
  const dialog = document.querySelector('.bureau-viewer');
  if (!dialog) return;
  const frame = dialog.querySelector('iframe');
  let opener;
  document.querySelectorAll('[data-open-bureau]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); opener = link;
      frame.src = link.href;
      dialog.showModal();
      dialog.querySelector('[data-close-bureau]').focus();
    });
  });
  dialog.querySelector('[data-close-bureau]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    frame.removeAttribute('src');
    opener?.focus({ preventScroll: true });
  });
});
