'use strict';
(() => {
  const dialog = document.querySelector('.monad-search');
  const toggle = document.querySelector('.monad-search-toggle');
  if (!dialog || !toggle) return;
  const input = dialog.querySelector('input');
  const rows = [...dialog.querySelectorAll('li')];
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  toggle.addEventListener('click', () => { dialog.showModal(); input.focus(); });
  input.addEventListener('input', () => {
    const query = normalize(input.value);
    rows.forEach(row => { row.hidden = !normalize(row.textContent).includes(query); });
    dialog.querySelector('.monad-search__empty').hidden = rows.some(row => !row.hidden);
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('a')) dialog.close();
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    }
  });
})();
