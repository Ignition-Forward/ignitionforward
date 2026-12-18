(() => {
  const wall = document.querySelector('.quote-wall');
  if (!wall) return;

  const rail = wall.querySelector('.quote-wall-rail');
  const cards = [...rail.children];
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

  const previous = wall.querySelector('[data-quote-prev]');
  const next = wall.querySelector('[data-quote-next]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const speed = 22;
  let current = 0;
  let step = 0;
  let laidOut = false;
  let position = 0;
  let programmaticLeft = 0;
  let visible = false;
  let hovered = false;
  let scrolling = false;
  let pointer = null;
  let frame = null;
  let previousTime = null;
  let settleTimer;

  function cardIndex(index) {
    return (index + cards.length) % cards.length;
  }

  function orderCards(index) {
    current = index;
    cards.forEach((card, index) => {
      card.style.order = cardIndex(index - current + 1);
    });
  }

  function setPosition(left) {
    position = left;
    rail.scrollTo({ left: Math.round(left), behavior: 'instant' });
    programmaticLeft = rail.scrollLeft;
    // Preserve fractional motion on browsers that round native scroll positions.
    rail.style.setProperty('--quote-wall-offset', `${programmaticLeft - left}px`);
  }

  function positionCard(index) {
    clearTimeout(settleTimer);
    scrolling = false;
    if (index !== current) orderCards(index);
    if (laidOut && rail.clientWidth) setPosition(step);
    else position = step;
    updateAutoplay();
  }

  function containsPassage(range) {
    return range && rail.contains(range.commonAncestorContainer);
  }

  function advance(time) {
    if (previousTime !== null) {
      let left = position + speed * Math.min(time - previousTime, 64) / 1000;
      if (left >= 2 * step) {
        // Recycle the offscreen first card while keeping the visible cards in place.
        orderCards(cardIndex(current + 1));
        left -= step;
      }
      setPosition(left);
    }
    previousTime = time;
    frame = requestAnimationFrame(advance);
  }

  function updateAutoplay() {
    const selection = getSelection();
    const readingSelection = selection?.rangeCount && !selection.isCollapsed && containsPassage(selection.getRangeAt(0));
    const focus = document.activeElement;
    const keyboardFocus = wall.contains(focus) && focus.matches(':focus-visible');
    const canAdvance = !motion.matches && laidOut && visible && !document.hidden && !hovered && !scrolling &&
      pointer === null && !keyboardFocus && !readingSelection;

    if (canAdvance && frame === null) {
      frame = requestAnimationFrame(advance);
    } else if (!canAdvance && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
      previousTime = null;
    }
  }

  function scheduleSettle() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 160);
  }

  function scrollTo(left) {
    scrolling = true;
    updateAutoplay();
    rail.scrollTo({ left, behavior: 'smooth' });
    scheduleSettle();
  }

  function settle() {
    if (pointer !== null || !scrolling || !rail.clientWidth) return;
    const slot = Math.round(position / step);
    const index = cardIndex(current + slot - 1);
    if (motion.matches || Math.abs(position - slot * step) < 1) {
      positionCard(index);
      return;
    }

    // Bring the swipe target into range before animating to its resting position.
    if (index !== current) {
      orderCards(index);
      setPosition(position + (1 - slot) * step);
    }
    scrollTo(Math.round(step));
  }

  function move(direction) {
    if (!laidOut || scrolling) return;
    const slot = direction < 0 ? Math.ceil((position - 0.5) / step) - 1 : Math.floor((position + 0.5) / step) + 1;
    if (motion.matches) {
      positionCard(cardIndex(current + slot - 1));
    } else {
      scrollTo(Math.round(slot * step));
    }
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  rail.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    switch (event.key) {
      case 'ArrowLeft': move(-1); break;
      case 'ArrowRight': move(1); break;
      case 'Home': positionCard(0); break;
      case 'End': positionCard(cards.length - 1); break;
      default: return;
    }
    event.preventDefault();
  });

  rail.addEventListener('scroll', () => {
    const left = rail.scrollLeft;
    if ((!scrolling && left === programmaticLeft) || !rail.clientWidth) return;
    position = left;
    rail.style.removeProperty('--quote-wall-offset');
    scrolling = true;
    updateAutoplay();
    scheduleSettle();
  }, { passive: true });
  rail.addEventListener('pointerenter', event => {
    hovered = event.pointerType === 'mouse';
    updateAutoplay();
  });
  rail.addEventListener('pointerleave', () => {
    hovered = false;
    updateAutoplay();
  });
  rail.addEventListener('pointerdown', event => {
    pointer = event.pointerId;
    updateAutoplay();
  });
  function releasePointer(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    if (scrolling) scheduleSettle();
    updateAutoplay();
  }
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);
  wall.addEventListener('focusin', updateAutoplay);
  wall.addEventListener('focusout', () => queueMicrotask(updateAutoplay));
  document.addEventListener('selectionchange', updateAutoplay);
  document.addEventListener('visibilitychange', updateAutoplay);
  window.addEventListener('pageshow', () => {
    previousTime = null;
    updateAutoplay();
  });
  motion.addEventListener('change', () => {
    if (motion.matches && scrolling && step) positionCard(cardIndex(current + Math.round(position / step) - 1));
    updateAutoplay();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.35;
    updateAutoplay();
  }, { threshold: 0.35 }).observe(rail);

  function measureRail() {
    if (!rail.clientWidth) {
      laidOut = false;
      clearTimeout(settleTimer);
      scrolling = false;
      updateAutoplay();
      return;
    }

    const measuredStep = cards[cardIndex(current + 1)].getBoundingClientRect().left -
      cards[current].getBoundingClientRect().left;
    if (laidOut && measuredStep === step) return;
    const progress = step ? position / step : 1;
    laidOut = true;
    step = measuredStep;
    previousTime = null;
    if (scrolling) {
      positionCard(cardIndex(current + Math.round(progress) - 1));
    } else {
      setPosition(progress * step);
    }
    updateAutoplay();
  }

  rail.dataset.loop = '';
  orderCards(current);
  measureRail();
  new ResizeObserver(measureRail).observe(rail);
  updateAutoplay();
  wall.querySelector('.quote-wall-controls').hidden = false;
})();

(() => {
  const legacyLook = window.__lookHooks?.kinetic;
  if (legacyLook) {
    // Keep original text nodes intact across page changes.
    // The independent chart and SVG replay code continues to run.
    legacyLook.off?.();
    window.__lookHooks.kinetic = { targets: ':not(*)' };
  }

  const masthead = document.querySelector('.top');
  const menu = masthead?.querySelector('.menu-btn');
  if (!menu) return;

  function closeMenu() {
    masthead.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
  }

  menu.addEventListener('click', event => {
    if (event.detail === 0 && menu.getAttribute('aria-expanded') === 'true') {
      masthead.querySelector('.nav a')?.focus();
    }
  });
  masthead.addEventListener('focusout', event => {
    if (event.relatedTarget && !masthead.contains(event.relatedTarget)) closeMenu();
  });
  matchMedia('(max-width: 1020px)').addEventListener('change', closeMenu);

})();

(() => {
  const field = document.querySelector('[data-page="home"] .team-field');
  if (!field) return;

  const fields = [field.textContent, 'finance', 'consulting', 'coaching', 'events', 'recruiting', 'healthcare'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let visible = false;
  let timer;

  function advance() {
    index = (index + 1) % fields.length;
    field.textContent = fields[index];
    field.animate([
      { opacity: 0, transform: 'translateY(.22em)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }

  function sync() {
    clearInterval(timer);
    if (visible && !document.hidden && !reduced.matches) {
      timer = setInterval(advance, 2400);
    }
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(field.parentElement);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
})();
