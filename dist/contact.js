(() => {
  const dialog = document.querySelector('#contact');
  const notes = document.querySelector('#project-brief');
  const copy = document.querySelector('#copy-brief');
  const status = document.querySelector('#copy-status');

  for (const button of document.querySelectorAll('[data-open-contact]')) {
    button.addEventListener('click', () => dialog.showModal());
  }

  notes.addEventListener('input', () => {
    copy.disabled = !notes.value.trim();
    copy.textContent = 'Copy brief';
    status.textContent = '';
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(notes.value);
      copy.textContent = 'Copied';
      status.textContent = 'Project brief copied';
    } catch {
      notes.select();
      copy.textContent = 'Select and copy';
      status.textContent = 'Text selected. You can copy it using your browser.';
    }
  });
})();
