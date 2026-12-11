(() => {
  if (!document.body.classList.contains('inner-page')) return;
  const filters = document.querySelector('[data-service-filters]');
  if (filters) {
    const cards = [...document.querySelectorAll('.service-card[data-category]')];
    const status = document.querySelector('[data-service-count]');
    const select = category => {
      filters.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
      let count = 0;
      cards.forEach(card => {
        card.hidden = category !== 'todos' && !card.dataset.category.split(' ').includes(category);
        if (!card.hidden) count++;
      });
      status.textContent = count + (count === 1 ? ' tratamiento' : ' tratamientos');
      scheduleMotion();
    };
    filters.hidden = false;
    filters.addEventListener('click', event => {
      const button = event.target.closest('button[data-filter]');
      if (button) select(button.dataset.filter);
    });
    select('todos');
  }
  document.querySelectorAll('[data-carousel]').forEach(carousel => {
    carousel.setAttribute('role', 'region');
    carousel.setAttribute('aria-roledescription', 'carrusel');
    carousel.setAttribute('aria-label', 'Publicaciones de ONIC Beauty');
    const slides = [...carousel.querySelectorAll('.carousel-slide')];
    slides.forEach((slide, index) => {
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-roledescription', 'diapositiva');
      slide.setAttribute('aria-label', `${index + 1} de ${slides.length}`);
    });
    carousel.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      carousel.querySelector(event.key === 'ArrowRight' ? '[data-carousel-next]' : '[data-carousel-prev]')?.click();
    });
  });
  const copy = document.querySelector('[data-copy-address]');
  if (copy) copy.addEventListener('click', async () => {
    const feedback = document.querySelector('[data-address-feedback]');
    const address = 'Calle de José Ortega y Gasset 25, Madrid';
    try {
      await navigator.clipboard.writeText(address);
      feedback.textContent = 'Dirección copiada.';
    } catch {
      feedback.textContent = 'Dirección: ' + address;
    }
  });
})();
