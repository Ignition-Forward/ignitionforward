export const limits = { name:100, email:254, linkedin:512, firm:160, note:4000, sent:180 };
const required = {
  name:'Please add your name.',
  email:'Please add your email.',
  linkedin:'Please add your LinkedIn profile link.',
  note:'Please tell us what matters most right now.'
};

export function validate(input) {
  const fields = {}, errors = {};
  for (const [key, limit] of Object.entries(limits)) {
    const raw = input[key] ?? '';
    const value = typeof raw === 'string' ? raw.trim() : '';
    fields[key] = value;
    if (typeof raw !== 'string' || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(raw) ||
        (key !== 'note' && /[\r\n\t]/.test(raw))) errors[key] = 'Please enter plain text.';
    else if (!value && required[key]) errors[key] = required[key];
    else if (value.length > limit) errors[key] = 'Please use at most ' + limit + ' characters.';
    else if (key === 'name' && (!/\p{L}/u.test(value) || /[<@>:/\\]/.test(value)))
      errors.name = 'Please enter your name.';
    else if (key === 'email' && (!/^[a-z0-9_'%+.-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value) || /^\.|\.\.|\.@/.test(value)))
      errors.email = 'Check your email address and try again.';
    else if (key === 'linkedin' && !/^(?:https?:\/\/)?(?:www\.|[a-z]{2}\.)?linkedin\.com\/(?:in|pub)\/[\p{L}\p{N}_%-]+(?:\/[\w-]+)*\/?(?:[?#][^\s<>]*)?$/iu.test(value))
      errors.linkedin = 'Use a profile link like linkedin.com/in/your-name.';
    else if (key === 'note' && !/[\p{L}\p{N}]/u.test(value))
      errors.note = required.note;
    else if (!['email','linkedin'].includes(key) && /(?:https?:|www\.|[a-z0-9-]+\.(?:com|net|org|io|co|biz|xyz|info|ly|ru|top)\b|<\s*\/?[a-z]+[^>]*>)/i.test(value))
      errors[key] = 'Please leave out web links and HTML.';
  }
  return {fields, errors};
}
