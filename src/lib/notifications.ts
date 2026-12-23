import { getDatabase, type Statement } from './database-client.mjs';
import type { Order } from './store-types';

export function emailReady() {
  return Boolean(process.env.RESEND_API_KEY && process.env.NOTIFY_FROM && process.env.NOTIFY_TO);
}

export function alertStatement(kind:'order'|'enquiry',id:string):Statement {
  return {sql:"INSERT INTO alerts(id,kind,source,due) VALUES(?,?,?,?)",args:[kind+'-'+id,kind,id,Date.now()]};
}

export function expiryStatements(order:Order, snapshot?:string):Statement[] {
  // When guarded, reschedule only if the corresponding order write succeeded.
  const guard=snapshot?"EXISTS(SELECT 1 FROM records WHERE id=? AND kind='order' AND value=?)":"1";
  const params=snapshot?[order.id,snapshot]:[];
  const active=order.expiresOn && (order.status==='confirmed'||order.status==='completed');
  const changes:Statement[]=[{
    sql:"DELETE FROM alerts WHERE kind='expiry' AND source=? AND sent IS NULL AND expires<>? AND "+guard,args:[order.id,active?order.expiresOn!:'',...params],
  }];
  if(active && order.expiresOn){
    const due=Date.parse(order.expiresOn+'T00:00:00+05:30')-7*86400000;
    changes.push({
      sql:"INSERT OR IGNORE INTO alerts(id,kind,source,due,expires) SELECT ?,'expiry',?,?,? WHERE "+guard,
      args:['expiry-'+order.id+'-'+order.expiresOn,order.id,due,order.expiresOn,...params],
    });
  }
  return changes;
}

export async function notificationSummary(){
  const db=await getDatabase();
  const result=await db.execute({sql:`SELECT
    COUNT(CASE WHEN sent IS NULL AND due<=? THEN 1 END) AS waiting,
    COUNT(CASE WHEN sent IS NULL AND attempts>0 THEN 1 END) AS retries,
    MAX(sent) AS latest FROM alerts`,args:[Date.now()]});
  const row=result.rows[0];
  return {configured:emailReady(),scheduled:Boolean(process.env.CRON_SECRET),waiting:Number(row.waiting),retries:Number(row.retries),latest:Number(row.latest)};
}

// Claim before sending so overlapping requests cannot process the same job.
export async function deliverAlerts(limit=10, source?:string){
  if(!emailReady())return {configured:false,accepted:0};
  const db=await getDatabase();
  let accepted=0;
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Colombo'}).format(new Date());
  await db.execute({sql:"DELETE FROM alerts WHERE kind='expiry' AND sent IS NULL AND expires<?",args:[today]});
  for(let i=0;i<limit;i++){
    const now=Date.now();
    const job=(await db.execute({
      sql:`UPDATE alerts SET retry=?, attempts=attempts+1 WHERE id=(
        SELECT id FROM alerts WHERE sent IS NULL AND due<=? AND retry<=? AND (? IS NULL OR source=?)
        ORDER BY due LIMIT 1
      ) AND sent IS NULL AND retry<=? RETURNING *`,
      args:[now+120000,now,now,source??null,source??null,now],
    })).rows[0];
    if(!job)break;
    const title=job.kind==='expiry'?'Subscription expiry reminder':job.kind==='order'?'New website order':'New website enquiry';
    const admin=process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/,'');
    const text=[title,'Reference: '+job.source,job.expires?'Expires on: '+job.expires+' (Sri Lanka)':'',
      'Open the admin dashboard to review the record.',admin?admin+'/admin':''].filter(Boolean).join('\n');
    let ok=false;
    try{
      const response=await fetch('https://api.resend.com/emails',{
        method:'POST',signal:AbortSignal.timeout(6000),
        headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':String(job.id)},
        body:JSON.stringify({from:process.env.NOTIFY_FROM,to:[process.env.NOTIFY_TO],subject:'SEO PLUS · '+title,text}),
      });
      ok=response.ok;
    }catch{ /* retry later without exposing provider errors */ }
    if(!ok){
      const delay=Math.min(3600000,60000*2**Math.min(6,Number(job.attempts)));
      await db.execute({sql:'UPDATE alerts SET retry=? WHERE id=?',args:[now+delay,job.id]});
      break;
    }
    await db.execute({sql:'UPDATE alerts SET sent=? WHERE id=?',args:[Date.now(),job.id]});
    accepted++;
  }
  return {configured:true,accepted};
}
