import { createHmac, createPrivateKey, randomBytes, sign, timingSafeEqual } from 'node:crypto';
import { validate } from '../whealan/editorial/contact-fields.mjs';
import { pages } from '../whealan/pages.mjs';

const sources = new Map(Object.values(pages).filter(([path]) => path !== '/conversation'));
const mac = value => createHmac('sha256', process.env.IF_FORM_SECRET).update(value).digest('hex');
const attempts = new Map();

// Local burst limit supplements the durable, cross-instance intake limits.
function tooMany(sender) {
  const now = Date.now();
  const bucket = attempts.get(sender);
  if (bucket && bucket.until > now) return ++bucket.count > 12;
  if (attempts.size >= 4096) attempts.delete(attempts.keys().next().value);
  attempts.set(sender, {count:1, until:now + 60000});
  return false;
}

function validTicket(ticket) {
  if (typeof ticket !== 'string' || !/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(ticket)) return false;
  const [time, nonce, signature] = ticket.split('.');
  const age = Date.now() - Number(time);
  return age >= 1500 && age < 14400000 &&
    timingSafeEqual(Buffer.from(signature), Buffer.from(mac('form:' + time + '.' + nonce)));
}

export default async function conversation(req, res) {
  res.setHeader('Cache-Control','no-store');
  const answer = (status, body = {}) => res.status(status).json(body);
  if (!['GET','POST'].includes(req.method)) return answer(405);
  if (!process.env.IF_INTAKE_URL || !process.env.IF_INTAKE_KEY || !process.env.IF_FORM_SECRET) return answer(503);
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return answer(403);
  if (req.method === 'GET') {
    const nonce = Date.now() + '.' + randomBytes(16).toString('hex');
    return answer(200, {ticket: nonce + '.' + mac('form:' + nonce)});
  }
  if (req.headers.origin !== 'https://' + req.headers.host) return answer(403);
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return answer(415);
  if (Number(req.headers['content-length']) > 24576) return answer(413);
  const ip = req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.socket?.remoteAddress;
  if (!ip) return answer(503);
  const sender = mac('ip:' + ip.split(',')[0].trim());
  if (tooMany(sender)) return answer(429);
  let input;
  try {
    input = req.body;
    if (typeof input === 'string') input = JSON.parse(input);
    if (!input || typeof input !== 'object' || Array.isArray(input)) return answer(400);
    if (Buffer.byteLength(JSON.stringify(input)) > 24576) return answer(413);
  } catch { return answer(400); }
  if (input.fax || !validTicket(input.ticket)) return answer(400, {refresh:true});
  const {fields, errors} = validate(input);
  if (Object.keys(errors).length) return answer(422, {errors});
  const {name,email,firm,linkedin,note,sent} = fields;
  const source = sources.has(input.source) ? input.source : '';
  const row = {
    name, email, linkedin, firm, note, referred_by:sent,
    source_page:source, source_title:sources.get(source) || 'Direct or unknown',
    environment:process.env.VERCEL_ENV || 'local', received_at:new Date().toISOString(),
    sender_hash:sender, request_hash:mac('submission:' + JSON.stringify([input.ticket,fields]))
  };
  try {
    const key = createPrivateKey({key:Buffer.from(process.env.IF_INTAKE_KEY,'base64'),type:'pkcs8',format:'der'});
    const body = JSON.stringify(row);
    const response = await fetch(process.env.IF_INTAKE_URL, {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(24000),
      headers:{'Content-Type':'application/json','X-IF-Signature':sign(null,Buffer.from(body),key).toString('base64')},
      body
    });
    if (response.status === 429) return answer(429);
    if (response.ok && (await response.json()).saved === true) return answer(200, {saved:true});
    console.error('Website intake HTTP status', response.status);
  } catch { console.error('Could not confirm website intake'); }
  return answer(503);
}
