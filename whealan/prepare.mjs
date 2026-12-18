// Populate the Examples rows before the route and animation observers start.
// The homepage owns the partner copy, diagrams and build status.
export function populateCases(document) {
  const home = document.querySelector('[data-page="home"]');
  const examples = document.querySelector('[data-page="examples"]');
  const template = document.querySelector('#partner-case');
  function textElement(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }
  for (const source of home.querySelectorAll('[data-seat-example]')) {
    const { seatExample: role, example, status } = source.dataset;
    const row = examples.querySelector(`article[data-example="${example}"]`);
    const voice = home.querySelector(`.pick-voice[data-panel="${role}"]`);
    if (!row || !voice) continue;
    const content = template.content.cloneNode(true);
    const overview = content.querySelector('.example-case-overview');
    const heading = content.querySelector('.example-case-heading');
    const details = content.querySelector('.example-case-details');
    const [result, build] = content.querySelectorAll('.example-case-evidence-item');
    const proposal = status === 'offer';
    row.dataset.status = status;
    row.classList.toggle('example-case--proposal', proposal);
    if (proposal) heading.append(textElement('p', 'example-case-kind mono', 'What we would build'));
    const title = source.querySelector('.tile-name');
    const client = source.querySelector('.ex-who');
    const statement = voice.querySelector('.voice').textContent.trim();
    // The medical example's heading is itself the quote.
    if (statement === '“' + title.textContent.trim() + '”') {
      heading.append(textElement('h3', 'tile-name', client.textContent));
    } else {
      heading.append(title.cloneNode(true), client.cloneNode(true));
    }
    const credit = source.querySelector('.ex-body .ex-label span');
    if (credit) heading.append(textElement('p', 'example-case-credit mono', credit.textContent));
    overview.append(source.querySelector('svg.d').cloneNode(true));
    const context = source.querySelector('.ex-problem span');
    if (context) overview.append(textElement('p', 'example-case-context', context.textContent));

    const transition = voice.querySelector('.partner-transition').cloneNode(true);
    transition.querySelector('.partner-bubble').replaceChildren(
      textElement('blockquote', 'example-case-statement', statement)
    );
    details.prepend(transition);
    const outcomes = voice.querySelector('.fractional-outcomes').cloneNode(true);
    // The finance page also documents preparation and response times.
    if (example === 'finance') {
      const extra = document.querySelectorAll('[data-page="seat-fractional-executive"] .hero .fractional-outcomes li');
      for (const point of extra) {
        if (![...outcomes.children].some(li => li.textContent === point.textContent)) {
          outcomes.append(point.cloneNode(true));
        }
      }
    }
    result.append(outcomes);
    const benefit = source.querySelector('.ex-lv span');
    if (benefit) {
      const copy = benefit.textContent.split('·').pop().trim();
      result.append(textElement('p', 'example-case-result', copy));
    }
    const points = source.querySelector('.ex-body .fractional-points');
    if (points) {
      build.append(points.cloneNode(true));
    } else {
      build.append(textElement('p', 'example-case-build', source.querySelector('.ex-changed span').textContent));
    }
    row.replaceChildren(content);
  }
  // The three cross-industry builds have their own copy and share the same transition.
  for (const statement of examples.querySelectorAll('.example-case-details > .example-case-statement')) {
    const transition = home.querySelector('.pick-voice .partner-transition').cloneNode(true);
    statement.before(transition);
    transition.querySelector('.partner-bubble').replaceChildren(statement);
  }

  // Reuse the populated cases before observers bind. Keep IDs and deep links
  // local to each page, and never copy a category's testimonials.
  for (const list of document.querySelectorAll('[data-focus-builds]')) {
    for (const key of list.dataset.focusBuilds.split(' ')) {
      const original = examples.querySelector(`article[data-example="${key}"]`);
      if (!original) continue;
      const row = original.cloneNode(true);
      if (key === 'health') {
        const heading = row.querySelector('.example-case-heading');
        const title = heading.querySelector('.tile-name');
        heading.append(textElement('p', 'ex-who mono', title.textContent));
        title.textContent = 'Medical practice paperwork';
      }
      list.append(row);
    }
  }
}

// Resolve cross-page content once, before emitting standalone HTML documents.
export function prepare(document) {
  const home = document.querySelector('[data-page="home"]');
  const cards = home.querySelector('.quote-wall-rail').children;
  // The homepage card owns the quote, attribution and portrait.
  for (const card of cards) {
    const quote = card.querySelector('figure.testimonial');
    if (!quote) continue;
    const destination = document.querySelector(`[data-testimonials~="${quote.dataset.topic}"]`);
    if (!destination) continue;
    const example = quote.cloneNode(true);
    example.dataset.permission = card.dataset.permission;
    destination.append(example);
  }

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

  for (const reveal of document.querySelectorAll('.pick-voice, .example-case-details')) {
    const key = reveal.dataset.panel || reveal.closest('[data-example]')?.dataset.example;
    if (symbols.has(key)) reveal.dataset.speechSymbol = symbols.get(key);
  }
}

export function chapterLinks(document) {
  const examples = document.querySelector('[data-page="examples"]');
  const index = document.createElement('nav');
  index.className = 'practice-evidence-index';
  index.setAttribute('aria-label', examples.dataset.title);
  for (const chapter of examples.querySelectorAll(':scope > .sec[data-anchor]')) {
    const link = document.createElement('a');
    link.setAttribute('aria-label', chapter.querySelector('h2').textContent);
    link.href = `#${chapter.dataset.anchor}`;
    link.dataset.go = 'examples';
    link.dataset.at = chapter.dataset.anchor;
    index.append(link);
  }
  examples.querySelector('.band > .wrap').append(index);
}
