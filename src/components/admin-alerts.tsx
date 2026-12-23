'use client';

import { Bell, RefreshCw } from 'lucide-react';
import { useLanguage } from './language';
import type { DashboardData, Order, EnquiryRecord } from '@/lib/store-types';

type Review={type:'order';value:Order}|{type:'enquiry';value:EnquiryRecord};

export function AdminAlerts({data,today,review,refresh,busy}:{
 data:DashboardData;today:string;review:(record:Review)=>void;refresh:()=>void;busy:boolean;
}){
 const {t}=useLanguage();
 const info=data.notifications;
 const horizon=new Date(Date.parse(today)+7*86400000).toISOString().slice(0,10);
 const renewals=data.orders.filter(o=>o.expiresOn&&o.expiresOn<=horizon&&['confirmed','completed'].includes(o.status))
   .sort((a,b)=>String(a.expiresOn).localeCompare(String(b.expiresOn)));
 const requests:Review[]=[
  ...data.enquiries.filter(e=>!e.status||e.status==='new').map(value=>({type:'enquiry' as const,value})),
  ...data.orders.filter(o=>o.status==='pending').map(value=>({type:'order' as const,value})),
 ].sort((a,b)=>b.value.createdAt.localeCompare(a.value.createdAt));
 return <div className="alerts">
  <section className="report-panel">
   <h2><Bell size={18}/>{t('Admin email alerts','පරිපාලක ඊමේල් දැනුම්දීම්')}
    <button className="admin-quiet" disabled={busy} onClick={refresh}><RefreshCw size={15}/>{t('Refresh','යාවත්කාලීන කරන්න')}</button>
   </h2>
   <p>{info.configured?t('Email settings supplied','ඊමේල් සැකසුම් ඇතුළත් කර ඇත'):t('Email is off. Configure RESEND_API_KEY, NOTIFY_FROM and NOTIFY_TO on the server.','ඊමේල් අක්‍රියයි. සේවාදායකයේ RESEND_API_KEY, NOTIFY_FROM සහ NOTIFY_TO සකසන්න.')}</p>
   <p>{info.scheduled?t('Schedule the protected notification job to run daily.','දැනුම්දීම් කාර්යය දිනපතා ක්‍රියාත්මක කිරීමට සකසන්න.'):t('Set CRON_SECRET and schedule the daily job for expiry reminders and retries.','කල් ඉකුත්වීම් සහ නැවත උත්සාහ සඳහා CRON_SECRET සහ දෛනික කාර්යය සකසන්න.')}</p>
   <p>{t('Queued now','පොරොත්තුවෙන්')} {info.waiting} · {t('Retrying','නැවත උත්සාහ')} {info.retries}
    {!!info.latest&&<> · {t('Last accepted','අවසන් වරට භාරගත්තේ')} {new Date(info.latest).toLocaleString('en-GB',{timeZone:'Asia/Colombo'})} LK</>}
   </p>
  </section>
  <section className="report-panel">
   <h2>{t('Expiring in 7 days or overdue','දින 7ක් තුළ කල් ඉකුත් වන හෝ ඉකුත් වූ')} · {renewals.length}</h2>
   <p>{t('Set an expiry date on confirmed or completed orders. Manage renewals in Subscriptions.','තහවුරු කළ හෝ සම්පූර්ණ කළ ඇණවුම් සඳහා කල් ඉකුත් වන දිනය සකසන්න. දායකත්ව යටතේ අලුත් කිරීම් සටහන් කරන්න.')}</p>
   {renewals.map(order=><button key={order.id} className="report-row" disabled={busy} onClick={()=>review({type:'order',value:order})}>
    <span>{order.customer} · {order.productTitle}</span>
    <b>{order.expiresOn!<today?t('Expired','කල් ඉකුත් වී ඇත'):t('Expires','කල් ඉකුත් වේ')} · {order.expiresOn}</b>
   </button>)}
  </section>
  <section className="report-panel">
   <h2>{t('New enquiries & pending orders','අලුත් විමසීම් සහ ඇණවුම්')} · {requests.length}</h2>
   {requests.map(entry=><button key={entry.value.id} className="report-row" disabled={busy} onClick={()=>review(entry)}>
    <span>{entry.type==='order'?t('Order','ඇණවුම')+' · '+entry.value.customer:t('Enquiry','විමසීම')+' · '+entry.value.name}</span>
    <b>{entry.value.id.slice(0,8)}</b>
   </button>)}
  </section>
 </div>;
}
