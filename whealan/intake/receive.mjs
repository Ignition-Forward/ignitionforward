const dataset = 'c579bbc4-d1fe-48d8-9cb0-bb7c62d4a560';
const publicKey = 'AbELGwFiEF0lHTlZhIU3gz0SNjyxB5qZR07Svt_6cbM';
const decode = value => Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const reply = (status, saved = false) => Response.json({saved}, {status, headers: {'Cache-Control':'no-store'}});

export function receipt(row) {
  const first = row.name.split(/\s+/)[0];
  const details = [
    'Your name: ' + row.name,
    'Email: ' + row.email,
    'LinkedIn: ' + row.linkedin,
    row.firm && 'Your firm: ' + row.firm,
    'What matters most right now?\n' + row.note,
    row.referred_by && 'Sent by someone? Tell us who: ' + row.referred_by,
  ].filter(Boolean).join('\n\n');
  return {
    recipient_email: row.email,
    from_email: 'howdy@ignitionforward.com',
    include_signature: false,
    is_html: false,
    subject: 'We have your note, ' + first,
    body: `Hi ${first},

Thank you for writing to us. Here's a copy of what you shared:

${details}

A member of the team will review your submission and reach out soon.

Ignition Forward is part of The Forward Group. We work alongside expert-led businesses to scope what matters and build AI solutions that enable your people.

-The Ignition Forward team`
  };
}

// Check the signature over the exact bytes before accessing any Uru capability.
export async function receive(request, context, key = publicKey) {
  if (request.method !== 'POST' || !new URL(request.url).pathname.endsWith('/submit')) return reply(404);
  const signature = request.headers.get('x-if-signature');
  if (!signature || signature.length > 100) return reply(403);
  let row;
  try {
    const bytes = await request.arrayBuffer();
    const verify = await crypto.subtle.importKey('raw', decode(key), 'Ed25519', false, ['verify']);
    if (bytes.byteLength > 32768 || !await crypto.subtle.verify('Ed25519', verify, decode(signature), bytes)) return reply(403);
    row = JSON.parse(new TextDecoder().decode(bytes));
    if (!(Math.abs(Date.now() - Date.parse(row.received_at)) < 90000)) return reply(403);
  } catch { return reply(403); }

  try {
    const uru = context();
    const db = uru.datasets;
    const query = (field, op, value, limit = 1) => db.queryRows(dataset, {
      where: [{field, op, value}], limit, sort: [{field:'received_at', direction:'desc'}]
    });
    // Use the revision read before the rate checks as a compare-and-swap.
    // A concurrent submission must retry against the newly saved rows.
    const prior = await query('request_hash', 'eq', row.request_hash);
    if (prior.rows.length) return reply(200, true);
    const recent = await query('received_at', 'gte', new Date(Date.now() - 3600000).toISOString(), 100);
    const sameEmail = recent.rows.filter(r => r.fields.email.toLowerCase() === row.email.toLowerCase());
    if (recent.rows.length >= 100 || sameEmail.length >= 2 ||
        recent.rows.filter(r => r.fields.sender_hash === row.sender_hash).length >= 6) return reply(429);
    if (!prior.revision) throw Error('Missing revision');
    await db.insertRows(dataset, [{...row, acknowledgement:'pending'}], undefined, {
      expectedDatasetRevision: prior.revision, idempotencyKey: 'save-' + row.request_hash
    });
    // A failed receipt must never prompt the visitor to resubmit a saved note.
    let status = 'needs review';
    try {
      const result = await uru.actions.run('acknowledge', receipt(row), {
        idempotencyKey: 'ack-' + row.request_hash, timeoutMs: 12000
      });
      if (result && !result.error && result.successful !== false && result.success !== false) status = 'sent';
    } catch { /* Leave an explicit review flag. Never blindly resend a timed-out email. */ }
    try {
      const [saved] = (await query('request_hash','eq',row.request_hash)).rows;
      await db.upsertRowViews(dataset, [{
        rowId: saved.id, expectedRowVersion: saved.rowVersion, fields:{acknowledgement:status}
      }], undefined, {idempotencyKey:'status-' + row.request_hash});
    } catch { console.error('Receipt status update failed'); }
    return reply(201, true);
  } catch {
    console.error('Intake storage unavailable');
    return reply(503);
  }
}
