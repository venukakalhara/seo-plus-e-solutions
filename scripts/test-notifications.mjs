import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getDatabase} from '../src/lib/database-client.mjs';
import {alertStatement, expiryStatements, deliverAlerts, notificationSummary} from '../src/lib/notifications.ts';

const dir=mkdtempSync(join(tmpdir(),'seo-mail-test-'));
Object.assign(process.env,{SEO_DATA_DIR:dir,TURSO_DATABASE_URL:'',TURSO_AUTH_TOKEN:'',
  NOTIFY_FROM:'test@example.com',NOTIFY_TO:'team@example.com',RESEND_API_KEY:'',NEXT_PUBLIC_SITE_URL:'https://example.com'});
const client=await getDatabase();
const calls=[];
const realFetch=globalThis.fetch;
let fail=false;
globalThis.fetch=async(url,init)=>{
  assert.equal(url,'https://api.resend.com/emails');
  calls.push({key:init.headers['Idempotency-Key'],body:JSON.parse(init.body)});
  return new Response('{}',{status:fail?503:200});
};
try{
  await client.execute(alertStatement('enquiry','e1'));
  assert.equal((await deliverAlerts()).configured,false);
  assert.equal(calls.length,0);
  process.env.RESEND_API_KEY='test-only';
  await client.execute(alertStatement('order','o1'));
  await deliverAlerts(1,'o1');
  assert.equal(calls[0].key,'order-o1');
  fail=true;
  await deliverAlerts();
  assert.equal((await notificationSummary()).retries,1);
  fail=false;
  await client.execute('UPDATE alerts SET retry=0 WHERE sent IS NULL');
  await Promise.all([deliverAlerts(),deliverAlerts()]);
  assert.equal(calls.length,3);
  assert.deepEqual(calls[1],calls[2]);
  const date=days=>new Date(Date.now()+days*86400000).toISOString().slice(0,10);
  const order={id:'o1',status:'completed',expiresOn:date(3)};
  await client.batch(expiryStatements({...order,expiresOn:date(18)}));
  assert.equal((await deliverAlerts()).accepted,0);
  await client.batch(expiryStatements(order));
  assert.equal((await deliverAlerts()).accepted,1);
  assert.match(calls[3].body.text,/Expires on/);
  await client.batch(expiryStatements(order));
  assert.equal((await deliverAlerts()).accepted,0);
  await client.batch(expiryStatements({...order,expiresOn:date(4)}));
  await client.batch(expiryStatements({...order,status:'cancelled'}));
  assert.equal((await deliverAlerts()).accepted,0);
  assert.ok(calls.every(c=>c.body.to[0]==='team@example.com'));
  console.log('PASS: disabled email, immediate delivery, retry, deduplication, expiry and cancellation (mock transport).');
}finally{
  globalThis.fetch=realFetch;client.close();rmSync(dir,{recursive:true,force:true});
}
