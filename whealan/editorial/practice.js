(() => {
  if (!document.documentElement.classList.contains('if-editorial')) return;

  const dashboardLinks = document.querySelectorAll('.network-dashboard-link');
  if (dashboardLinks.length) {
    const preview = document.createElement('dialog');
    preview.className = 'network-dashboard-preview';
    preview.setAttribute('aria-label', 'Full-size network dashboard');
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close';
    const image = document.createElement('img');
    preview.append(close, image);
    document.body.append(preview);
    close.addEventListener('click', () => preview.close());
    preview.addEventListener('click', event => {
      if (event.target === preview) preview.close();
    });
    for (const link of dashboardLinks) {
      link.addEventListener('click', event => {
        event.preventDefault();
        const thumbnail = link.querySelector('img');
        image.src = thumbnail.currentSrc || thumbnail.src;
        image.alt = thumbnail.alt;
        preview.showModal();
      });
    }
  }

  const practiceRoutes = [
    'how-we-work', 'portfolio', 'examples', 'team', 'the-group',
    'for-your-team', 'executives', 'news', 'careers', 'conversation'
  ];
  for (const route of practiceRoutes) {
    document.querySelector(`[data-page="${route}"]`).classList.add('if-practice');
  }

  // Only make the roster a keyboard scroll target when it overflows.
  const strip = document.querySelector('[data-page="team"] .faces-strip');
  // Use the same arrow controls as the testimonials. Keep the whole portrait
  // and the two lines of each name in view at every resting position.
  const controls = document.createElement('div');
  controls.className = 'team-paging';
  strip.id = 'team-portraits';
  strip.after(controls);
  const buttons = ['Previous', 'Next'].map((label, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quote-wall-button';
    button.setAttribute('aria-label', label + ' team members');
    button.setAttribute('aria-controls', strip.id);
    const arrow = document.querySelector(i ? '[data-quote-next] svg' : '[data-quote-prev] svg');
    button.append(arrow.cloneNode(true));
    button.addEventListener('click', () => {
      const seats = strip.querySelectorAll('.fn');
      const step = seats[1].offsetLeft - seats[0].offsetLeft;
      const count = Math.max(1, Math.round(strip.clientWidth / step));
      const current = Math.round(strip.scrollLeft / step);
      strip.scrollTo({left: seats[Math.min(seats.length - 1, Math.max(0, current + (i ? count : -count)))].offsetLeft - seats[0].offsetLeft,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    });
    controls.append(button);
    return button;
  });
  function updatePaging() {
    const end = strip.scrollWidth - strip.clientWidth;
    controls.hidden = end <= 1;
    if (end > 1) strip.tabIndex = 0;
    else strip.removeAttribute('tabindex');
    buttons[0].disabled = strip.scrollLeft <= 1;
    buttons[1].disabled = strip.scrollLeft >= end - 1;
  }
  strip.addEventListener('scroll', updatePaging, {passive: true});
  new ResizeObserver(updatePaging).observe(strip);

  const examples = document.querySelector('[data-page="examples"]');
  const index = document.createElement('nav');
  index.className = 'practice-evidence-index';
  index.setAttribute('aria-label', examples.dataset.title);
  for (const chapter of examples.querySelectorAll(':scope > .sec[data-anchor]')) {
    const link = document.createElement('a');
    link.setAttribute('aria-label', chapter.querySelector('h2').textContent);
    link.href = `#/examples/${chapter.dataset.anchor}`;
    link.dataset.go = 'examples';
    link.dataset.at = chapter.dataset.anchor;
    index.append(link);
  }
  examples.querySelector('.band > .wrap').append(index);

  for (const table of document.querySelectorAll('[data-page="conversation"] .fx-t')) {
    const tableKey = table.classList.contains('fx-fields') ? 'form-fields' : 'form-rubric';
    const heading = table.closest('.fx-sec').querySelector('h3');
    if (!heading.id) heading.id = `practice-${tableKey}`;
    table.setAttribute('aria-labelledby', heading.id);

    // Keep the accessibility tree tabular when narrow CSS changes the visual layout.
    table.setAttribute('role', 'table');
    const columnHeaders = [...table.tHead.rows[0].cells];
    for (const [index, header] of columnHeaders.entries()) {
      header.id = `practice-${tableKey}-column-${index + 1}`;
      header.setAttribute('role', 'columnheader');
    }

    for (const group of [table.tHead, ...table.tBodies]) {
      group.setAttribute('role', 'rowgroup');
      for (const row of group.rows) row.setAttribute('role', 'row');
    }
    for (const [index, row] of [...table.tBodies[0].rows].entries()) {
      const [rowHeader, ...values] = row.cells;
      rowHeader.id = `practice-${tableKey}-row-${index + 1}`;
      rowHeader.setAttribute('role', 'rowheader');
      for (const [valueIndex, cell] of values.entries()) {
        const header = columnHeaders[valueIndex + 1];
        cell.setAttribute('role', 'cell');
        cell.setAttribute('headers', `${rowHeader.id} ${header.id}`);

        // Duplicate labels are visual only and leave passage offsets unchanged.
        const label = document.createElement('span');
        label.className = 'practice-table-label';
        label.setAttribute('aria-hidden', 'true');
        label.dataset.column = header.textContent;
        cell.prepend(label);
      }
    }
    table.classList.add('practice-stacked-table');
  }
})();

// Draw the quote around live, selectable text. The two strokes share the
// top pointer and meet at the blue connector above “After Ignition”.
(() => {
  if (!window.ResizeObserver) return;
  const home = document.querySelector('[data-page="home"]');
  const symbols = new Map();
  for (const source of home.querySelectorAll('[data-seat-example]')) {
    const role = source.dataset.seatExample;
    const mark = home.querySelector('[data-seat="' + role + '"] .em');
    if (mark) {
      symbols.set(role, mark.getAttribute('d'));
      symbols.set(source.dataset.example, mark.getAttribute('d'));
    }
  }
  // The three cross-industry cases have no portrait in the role picker.
  symbols.set('upskilling', 'M3 6Q8 4 12 7Q16 4 21 6V19Q16 17 12 20Q8 17 3 19ZM12 7V20');
  symbols.set('chief', 'M5 5H19V21H5ZM9 3H15V7H9ZM8 13L11 16L16 11');
  symbols.set('agents', 'M5 9V5H9M15 5H19V9M19 15V19H15M9 19H5V15M9 12L12 9L15 12L12 15Z');

  const resize = new ResizeObserver(entries => {
    for (const entry of entries) {
      const bubble = entry.target;
      const box = entry.borderBoxSize?.[0];
      const w = box?.inlineSize ?? bubble.offsetWidth;
      const h = box?.blockSize ?? bubble.offsetHeight;
      if (!w || !h) continue;
      const svg = bubble.querySelector('.speech-art');
      const x = w / 2;
      const r = 13;
      const side = 'M' + x + ' -13 l10 11 q2 2 5 2 H' + (w-r) +
        ' q13 0 13 13 V' + (h-r) + ' q0 13 -13 13 H' + x;
      const [left, right] = svg.querySelectorAll('.speech-contour');
      left.setAttribute('d', side);
      left.setAttribute('transform', 'translate(' + w + ' 0) scale(-1 1)');
      right.setAttribute('d', side);
      svg.querySelector('.speech-tip').setAttribute('transform', 'translate(' + x + ' 0)');
      svg.querySelector('.speech-link').setAttribute('transform', 'translate(' + x + ' ' + h + ')');
    }
  });

  const targets = '[data-page="home"] .pick-voice, [data-page="examples"] .example-case-details';
  for (const reveal of document.querySelectorAll(targets)) {
    const bubble = reveal.querySelector('.partner-bubble');
    const key = reveal.dataset.panel || reveal.closest('[data-example]')?.dataset.example;
    if (!bubble || !symbols.has(key)) continue;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'speech-art');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = `
      <path class="speech-tip" d="M-15 0 Q-12 0 -10 -2 L0 -13 L10 -2 Q12 0 15 0 V1 H-15Z"></path>
      <path class="speech-contour" pathLength="1"></path>
      <path class="speech-contour" pathLength="1"></path>
      <g class="speech-seal">
        <circle cx="32" cy="0" r="15"></circle>
        <path class="speech-symbol" transform="translate(21.8 -10.2) scale(.85)"></path>
      </g>
      <g class="speech-link">
        <path d="M0 7V20" stroke-dasharray="1 4"></path>
        <circle r="3.5"></circle>
      </g>`;
    svg.querySelector('.speech-symbol').setAttribute('d', symbols.get(key));
    bubble.append(svg);
    reveal.classList.add('speech-sequence');
    resize.observe(bubble);
  }
})();
