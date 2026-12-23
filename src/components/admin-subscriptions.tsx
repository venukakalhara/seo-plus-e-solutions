'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowUpRight, MessageCircle, Plus, RefreshCw } from 'lucide-react';
import { parsePhoneNumberFromString } from 'libphonenumber-js/min';
import type { DashboardData, Order } from '@/lib/store-types';
import { addDays, monthlyPayments, stateOf, states, type SubscriptionState } from '@/lib/subscriptions';
import { useLanguage } from './language';

type Props={
  data:DashboardData; initialOrder:string; today:string; busy:boolean; setBusy:(busy:boolean)=>void;
  receive:(data:DashboardData)=>void; refresh:()=>void; setDirty:(dirty:boolean)=>void;
  leave:()=>boolean; openOrder:(order?:Order)=>void;
};
type Action='activate'|'renew'|'edit'|'payment';
const currency=new Intl.NumberFormat('en-LK',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(amount:number)=>'LKR '+currency.format(amount/100);
const hasBalance=(order:Order)=>order.terms?.some(term=>!term.paidOn&&term.amount>0);

function reminderNumber(value:string) {
  const clean=value.trim();
  if(!/^\+?[\d ().-]+$/.test(clean))return;
  const phone=parsePhoneNumberFromString(clean.replace(/^94(?=\d{9}$)/,'+94'),'LK');
  return phone?.isValid()?phone.number.slice(1):undefined;
}

export function Subscriptions(props:Props){
  const {data,today,busy,refresh,openOrder}=props;
  const {t}=useLanguage();
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState<SubscriptionState|'all'|'unpaid'>('all');
  const [month,setMonth]=useState(today.slice(0,7));
  const [selected,select]=useState(props.initialOrder);
  const labels={
    active:t('Active','සක්‍රිය'),expiring:t('Expiring soon','ළඟදී කල් ඉකුත් වේ'),expired:t('Expired','කල් ඉකුත් වී ඇත'),
    scheduled:t('Scheduled','ඉදිරියේදී'),setup:t('Not set up','සකසා නැත'),cancelled:t('Cancelled','අවලංගු කළ'),
    unpaid:t('Unpaid','නොගෙවූ'),all:t('All','සියල්ල'),
  };
  const orders=data.orders.filter(o=>o.status==='confirmed'||o.status==='completed'||o.terms?.length);
  const order=orders.find(o=>o.id===selected);
  if(order)return <Detail {...props} order={order} back={()=>select('')}/>;
  const visible=orders.filter(item=>{
    const matches=[item.customer,item.phone,item.productTitle,item.id].join(' ').toLowerCase().includes(query.trim().toLowerCase());
    return matches&&(filter==='all'||(filter==='unpaid'?hasBalance(item):stateOf(item,today)===filter));
  });
  return <div className="subscription-manager">
    <div className="term-actions">
      <h2>{t('Subscriptions','දායකත්ව')}</h2>
      <button className="admin-quiet" disabled={busy} onClick={refresh}><RefreshCw size={16}/>{t('Refresh','යාවත්කාලීන කරන්න')}</button>
      <button className="button button-gold" disabled={busy} onClick={()=>openOrder()}><Plus size={16}/>{t('Record order','ඇණවුමක් එක් කරන්න')}</button>
    </div>
    <div className="term-metrics">
      <div><label>{t('Payments received','ලැබුණු ගෙවීම්')}<input aria-label={t('Payment month','ගෙවීම් මාසය')} type="month" value={month} onChange={e=>setMonth(e.target.value||today.slice(0,7))}/></label><strong>{money(monthlyPayments(orders,month))}</strong></div>
      {(['active','expiring','expired'] as const).map(state=><button key={state} aria-pressed={filter===state} onClick={()=>{setFilter(state);setQuery('');}}>
        <span>{labels[state]}</span><strong>{orders.filter(item=>stateOf(item,today)===state).length}</strong>
      </button>)}
    </div>
    <p>{t('Confirm an order, then set up its subscription here. Expiring soon means within 7 days.','ඇණවුම තහවුරු කර මෙහි දායකත්වය ආරම්භ කරන්න. ළඟදී කල් ඉකුත් වන දායකත්ව සඳහා දින 7ක් හෝ ඊට අඩු කාලයක් ඉතිරියි.')}</p>
    <div className="report-filters">
      <input type="search" aria-label={t('Find subscription','දායකත්වය සොයන්න')} placeholder={t('Customer, product or reference…','නම, නිෂ්පාදනය හෝ යොමුව…')} value={query} onChange={e=>setQuery(e.target.value)}/>
      <select aria-label={t('Subscription status','දායකත්ව තත්ත්වය')} value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}>
        {(['all',...states,'unpaid'] as const).map(state=><option key={state} value={state}>{labels[state]}</option>)}
      </select>
    </div>
    {!visible.length&&<p className="report-empty">{t('No matching subscriptions. Check your filters or confirm an order first.','ගැළපෙන දායකත්ව නැත. පෙරහන් පරීක්ෂා කරන්න හෝ ඇණවුමක් තහවුරු කරන්න.')}</p>}
    {visible.map(item=>{
      const state=stateOf(item,today);
      const latest=item.terms?.[item.terms.length-1];
      return <button className="term-row" key={item.id} disabled={busy} onClick={()=>{select(item.id);document.querySelector('.admin-tabs')?.scrollIntoView();}}>
        <span>{item.customer}<small>{item.phone}</small><small>#{item.id.slice(0,8)}</small></span>
        <span>{item.productTitle} × {item.quantity}<small>{item.expiresOn?t('Expiry','අවසන් දිනය')+' · '+item.expiresOn:'—'}</small></span>
        <span data-term={state}>{labels[state]}<small>{hasBalance(item)?labels.unpaid:latest?latest.amount?t('Paid','ගෙවා ඇත'):t('No charge','නොමිලේ'):'—'}</small></span>
        <ArrowUpRight size={18}/>
      </button>;
    })}
  </div>;
}

function Detail({today,busy,setBusy,receive,setDirty,leave,openOrder,order,back}:Props&{order:Order;back:()=>void}){
 const {t}=useLanguage();
 const [action,setAction]=useState<Action|null>(null);
 const [index,setIndex]=useState(0);
 const [paid,setPaid]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const terms=order.terms??[];
 const last=terms[terms.length-1];
 const period=terms[index];
 const titles={activate:t('Start subscription','දායකත්වය අරඹන්න'),renew:t('Renew','අලුත් කරන්න'),
   edit:t('Edit latest period','අවසන් කාලය වෙනස් කරන්න'),payment:t('Update payment','ගෙවීම වෙනස් කරන්න')};
 function begin(next:Action,i=terms.length-1){
   setIndex(i);setPaid((next==='edit'||next==='payment')&&!!terms[i]?.paidOn);
   setAction(next);setNotice('');setError('');
   document.querySelector('.admin-tabs')?.scrollIntoView();
 }
 async function save(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   if(busy||!action)return;
   const form=new FormData(event.currentTarget);
   const value={id:order.id,revision:order.revision??0,action,index,
     start:form.get('start'),end:form.get('end'),amount:Math.round(Number(form.get('amount'))*100),
     paidOn:paid?form.get('paidOn'):null};
   setBusy(true);setError('');
   try{
     const response=await fetch('/api/admin/data',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({type:'subscription',value})});
     const result=await response.json();
     if(!response.ok)throw new Error(result.error);
     receive(result);setDirty(false);setAction(null);
     setNotice(t('Subscription saved.','දායකත්වය සුරකින ලදී.'));
   }catch(e){setError(e instanceof Error?e.message:t('Unable to save.','සුරැකිය නොහැක.'));}
   finally{setBusy(false);}
 }
 const number=reminderNumber(order.phone);
 const minStart=action==='renew'&&last?addDays(last.end,1):
   action==='edit'&&terms.length>1?addDays(terms[terms.length-2].end,1):undefined;
 const start=action==='edit'?last.start:minStart&&minStart>today?minStart:today;
 const end=action==='edit'?last.end:action==='activate'?order.expiresOn:'';
 const amount=last?.amount??Math.round(order.unitPrice*100)*order.quantity;
 const expired=last?.end<today;
 const message=last?t(
   `Hello ${order.customer}, your ${order.productTitle} subscription ${expired?'expired':'expires'} on ${last.end}. Would you like to renew it? — SEO PLUS`,
   `ආයුබෝවන් ${order.customer}, ඔබේ ${order.productTitle} දායකත්වය ${last.end} දින ${expired?'කල් ඉකුත් විය':'කල් ඉකුත් වේ'}. අලුත් කිරීමට කැමතිද? — SEO PLUS`
 ):'';
 return <div className="subscription-manager">
   <button className="admin-quiet" onClick={()=>{if(leave()){if(action)setAction(null);else back();}}} disabled={busy}><ArrowLeft size={16}/>{action?t('Cancel','අවලංගු කරන්න'):t('Subscriptions','දායකත්ව')}</button>
   <div className="term-header">
     <div><h2>{order.customer}</h2><p>{order.phone} · {order.productTitle} × {order.quantity}</p><small>#{order.id}</small></div>
     {!action&&<button className="admin-quiet" onClick={()=>openOrder(order)}>{t('Edit order','ඇණවුම වෙනස් කරන්න')}<ArrowUpRight size={15}/></button>}
   </div>
   {notice&&<p className="admin-success" role="status">{notice}</p>}
   {action?<form className="admin-editor" onSubmit={save} onChange={()=>setDirty(true)}>
     <fieldset disabled={busy}>
       <h2>{titles[action]}</h2>
       {action==='payment'?<p>{period.start} – {period.end} · {money(period.amount)}</p>:
         <div className="admin-form-grid">
           <label>{t('Start date','ආරම්භක දිනය')}<input name="start" required type="date" min={minStart} defaultValue={start}/></label>
           <label>{t('Expiry date (inclusive)','කල් ඉකුත් වන දිනය')}<input name="end" required type="date" min={minStart} max="9999-12-30" defaultValue={end}/></label>
           <label>{t('Total for this period · LKR','මෙම කාලයට මුළු මුදල · LKR')}<input name="amount" required type="number" min="0" step="0.01" max="100000000000" defaultValue={amount/100}/></label>
         </div>}
       <label className="check-label"><input type="checkbox" checked={paid} onChange={e=>setPaid(e.target.checked)}/>{t('Payment received in full','සම්පූර්ණ ගෙවීම ලැබුණා')}</label>
       {paid&&<label>{t('Payment date','ගෙවූ දිනය')}<input type="date" name="paidOn" required max={today} defaultValue={action==='renew'?today:period?.paidOn??today}/></label>}
       {error&&<p role="alert" className="admin-error">{error}</p>}
       <button className="button button-gold">{busy?t('Saving…','සුරකිමින්…'):t('Save changes','සුරකින්න')}</button>
     </fieldset>
   </form>:<>
     {order.status!=='cancelled'&&<div className="term-actions">
       <button className="button button-gold" onClick={()=>begin(last?'renew':'activate')}>{last?titles.renew:titles.activate}</button>
       {last&&<button className="admin-quiet" onClick={()=>begin('edit')}>{titles.edit}</button>}
       {last&&number&&<a target="_blank" rel="noopener noreferrer" className="admin-quiet" href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`}><MessageCircle size={16}/>{t('Draft WhatsApp reminder','WhatsApp පණිවිඩයක් සකසන්න')}</a>}
       {last&&!number&&<p>{t('Add a valid phone number to the order to draft a WhatsApp reminder.','WhatsApp සඳහා ඇණවුමට වලංගු අංකයක් එක් කරන්න.')}</p>}
     </div>}
     <h3>{t('Subscription history','දායකත්ව ඉතිහාසය')}</h3>
     {!last&&<p>{t('Confirm the actual dates and payment to start tracking this subscription.','දායකත්වය අරඹන්න නිවැරදි දින සහ ගෙවීම සටහන් කරන්න.')}</p>}
     {terms.map((term,i)=><div key={i} className="term-row">
       <span>{i===0?t('Initial period','පළමු කාලය'):t(`Renewal ${i}`,`අලුත් කිරීම ${i}`)}<small>{term.start} – {term.end}</small></span>
       <span>{money(term.amount)}<small>{term.paidOn?t('Paid','ගෙවා ඇත')+' · '+term.paidOn:term.amount?t('Unpaid','නොගෙවූ'):t('No charge','නොමිලේ')}</small></span>
       <button className="admin-quiet" onClick={()=>begin('payment',i)}>{titles.payment}</button>
     </div>).reverse()}
   </>}
 </div>;
}
