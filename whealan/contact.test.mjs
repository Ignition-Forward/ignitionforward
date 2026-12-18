import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import conversation from '../api/conversation.mjs';
import { receive } from './intake/receive.mjs';
import { validate } from './editorial/contact-fields.mjs';

const input = {
  name:'Alex Example', firm:'Sample Firm', sent:'Sam',
  email:'alex@example.org', linkedin:'linkedin.com/in/alex-example',
  note:'Help us prepare for quarterly meetings.\nWhere should we start?', source:'/executive-coach'
};
test('required fields, length, header injection, web links and LinkedIn hosts', () => {
  assert.deepEqual(Object.keys(validate({}).errors), ['name','email','linkedin','note']);
  for (const [key, value] of Object.entries({
    name:'Alex\r\nBcc: test', firm:'https://example.org', email:'a@invalid',
    linkedin:'https://linkedin.com.example.org/in/user', note:'a'.repeat(4001), sent:'<a>go</a>'
  })) assert.ok(validate({...input,[key]:value}).errors[key]);
  assert.deepEqual(validate({...input, name:'Ángela Gómez', firm:'', sent:''}).errors, {});
});

test('signed Vercel request to intake, with isolated workspace and mail doubles', async t => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  process.env.IF_INTAKE_KEY = privateKey.export({format:'der',type:'pkcs8'}).toString('base64');
  process.env.IF_FORM_SECRET = randomBytes(32).toString('hex');
  process.env.IF_INTAKE_URL = 'https://example.org/submit';
  const rows = [], messages = [];
  let down = false, mailDown = false;
  const context = () => ({
    datasets:{
      async queryRows(dataset,{where:[{field,op,value}]}) {
        if (down) throw Error();
        return {revision:String(rows.length+1), rows:rows.filter(({fields}) =>
          op === 'eq' ? fields[field] === value : fields[field] >= value)};
      },
      async insertRows(dataset,[fields],_,opts) {
        assert.equal(opts.expectedDatasetRevision, String(rows.length+1));
        rows.push({fields,id:String(rows.length),rowVersion:'1'});
      },
      async upsertRowViews(dataset,[{rowId,fields}]) { Object.assign(rows[rowId].fields, fields); }
    },
    actions:{async run(action,message) {
      if (mailDown) throw Error();
      messages.push(message);
      return {success:true};
    }}
  });
  let sentRequest;
  const backend = request => receive(request, context, publicKey.export({format:'jwk'}).x);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    sentRequest = new Request(url,options);
    return backend(sentRequest.clone());
  });
  async function call(body, origin = 'https://site.test') {
    const headers = {host:'site.test',origin,'content-type':'application/json','x-real-ip':'192.0.2.1'};
    const res = {setHeader(){}, status(code){this.code = code;return this}, json(data){return {code:this.code,data}}};
    return conversation({headers, method:body ? 'POST':'GET', body}, res);
  }
  const now = Date.now();
  const {data:{ticket}} = await call();
  const body = {...input,ticket};
  assert.equal((await call(body)).code,400);
  t.mock.method(Date,'now', () => now + 3000);
  assert.equal((await call({...body,fax:'spam'})).code,400);
  assert.equal((await call(body,'https://cross.test')).code,403);
  assert.equal((await call({...body,ticket:ticket+'x'})).code,400);
  assert.equal((await call({...body,email:'bad'})).code,422);
  assert.equal(rows.length,0);
  down = true;
  assert.equal((await call(body)).code,503);
  assert.equal(messages.length,0);
  down = false;
  assert.deepEqual(await call(body), {code:200,data:{saved:true}});
  assert.equal((await backend(new Request(sentRequest,{body:'{}'}))).status,403);
  assert.equal((await call(body)).code,200);
  assert.equal(rows.length,1);
  assert.equal(messages.length,1);
  const row = rows[0].fields, mail = messages[0];
  assert.equal(row.source_page,input.source);
  assert.equal(row.referred_by,input.sent);
  assert.equal(row.acknowledgement,'sent');
  assert.equal(mail.recipient_email,input.email);
  assert.equal(mail.from_email,'howdy@ignitionforward.com');
  assert.equal(mail.subject,'We have your note, Alex');
  assert.ok(mail.body.startsWith("Hi Alex,\n\nThank you for writing to us. Here's a copy of what you shared:"));
  for (const value of [input.name,input.email,input.linkedin,input.firm,input.note,input.sent]) assert.ok(mail.body.includes(value));
  assert.ok(!mail.body.includes(input.source));
  mailDown = true;
  assert.equal((await call({...body,source:'/team?token=private',firm:'',sent:''})).code,200);
  assert.equal(rows[1].fields.source_title,'Direct or unknown');
  assert.equal(rows[1].fields.acknowledgement,'needs review');
  assert.equal((await call({...body,note:'Third message'})).code,429);
  assert.equal(rows.length,2);
});
