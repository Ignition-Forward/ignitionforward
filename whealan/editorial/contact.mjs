import { limits, validate } from './contact-fields.mjs';

const form = document.querySelector('[data-contact]');
const summary = form.querySelector('[data-errsum]');
const button = form.querySelector('button[type=submit]');
const confirmation = document.querySelector('.contact-received');
const source = document.referrer ? new URL(document.referrer) : null;
const from = source?.origin === location.origin ? source.pathname : '';
const endpoint = form.getAttribute('action');

function ticket() {
  return fetch(endpoint, {cache:'no-store', signal:AbortSignal.timeout(10000)})
    .then(async response => response.ok ? (await response.json()).ticket : null)
    .catch(() => null);
}
let ready = ticket();

function showError(field, message) {
  const error = document.getElementById(field.dataset.err);
  field.setAttribute('aria-invalid', String(Boolean(message)));
  error.querySelector('span').textContent = message || '';
  error.hidden = !message;
}

for (const [name, length] of Object.entries(limits)) {
  const field = form.elements.namedItem(name);
  field.maxLength = length;
  field.addEventListener('input', () => {
    if (field.getAttribute('aria-invalid') === 'true') {
      showError(field, validate({[name]:field.value}).errors[name]);
    }
    summary.hidden = true;
  });
}

function showErrors(errors) {
  for (const name of Object.keys(limits)) showError(form.elements.namedItem(name), errors[name]);
  const names = Object.keys(errors);
  summary.hidden = !names.length;
  if (!names.length) return false;
  summary.textContent = names.length === 1 ? form.dataset.one :
    form.dataset.many.replace('{n}', form.dataset.words.split('|')[names.length]);
  form.elements.namedItem(names[0]).focus();
  return true;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled || form.hidden) return;
  const data = Object.fromEntries(new FormData(form));
  if (showErrors(validate(data).errors)) return;
  button.disabled = true;
  button.querySelector('span').textContent = 'Sending…';
  form.setAttribute('aria-busy','true');
  let message = 'We couldn’t confirm your submission. Your answers are still here. Please try again.';
  try {
    const token = await ready;
    if (!token) {
      ready = ticket();
      throw Error();
    }
    const response = await fetch(endpoint, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...data, ticket:token, source:from}),
      signal:AbortSignal.timeout(30000)
    });
    const result = await response.json();
    if (response.status === 422 && result.errors) return void showErrors(result.errors);
    if (response.status === 429) message = 'Too many attempts. Please wait a while before trying again.';
    if (result.refresh) {
      ready = ticket();
      message = 'Please wait a few seconds and try again.';
    }
    if (!response.ok || result.saved !== true) throw Error();
    form.reset();
    form.hidden = true;
    confirmation.hidden = false;
    confirmation.focus();
  } catch {
    summary.textContent = message;
    summary.hidden = false;
    summary.focus();
  } finally {
    form.removeAttribute('aria-busy');
    button.disabled = false;
    button.querySelector('span').textContent = 'Contact us';
  }
});

// Enable submission only after the handler is attached.
button.disabled = false;
