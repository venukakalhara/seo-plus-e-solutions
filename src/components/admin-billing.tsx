'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, FileText, Plus, Printer, X } from 'lucide-react';
import type { BillingDocument, DashboardData } from '@/lib/store-types';
import { site } from '@/lib/site';
import { Brand } from './chrome';
import { useLanguage } from './language';

const currency=new Intl.NumberFormat('en-LK',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(cents:number)=>currency.format(cents/100);
const cents=(value:string)=>Math.round(Number(value)*100);
const line=()=>({description:'',quantity:'1',rate:''});
const total=(doc:BillingDocument)=>doc.items.reduce((sum,row)=>sum+row.quantity*row.rate,0)-doc.discount;

function Paper({doc}:{doc:BillingDocument}){
 const {t}=useLanguage();
 const invoice=doc.kind==='invoice';
 const balance=total(doc);
 return <article className="bill-paper">
  <header><div><Brand/><strong>SEO PLUS E-Solutions</strong><span>+{site.whatsapp}</span>{site.email&&<span>{site.email}</span>}</div>
   <div><h2>{invoice?t('Invoice','ඉන්වොයිසිය'):t('Quotation','මිල ගණන්')}</h2><strong>{doc.id}</strong></div>
  </header>
  <div className="bill-details">
   <div><small>{invoice?t('Bill to','පාරිභෝගිකයා'):t('Prepared for','ලබන්නා')}</small><strong>{doc.customer}</strong>{doc.contact}</div>
   <dl>
    <div><dt>{t('Issued','නිකුත් කළ දිනය')}</dt><dd>{doc.issued}</dd></div>
    <div><dt>{invoice?t('Due date','ගෙවිය යුතු දිනය'):t('Valid until','වලංගු දිනය')}</dt><dd>{doc.until}</dd></div>
   </dl>
  </div>
  <table>
   <thead><tr><th>{t('Description','විස්තරය')}</th><th>{t('Qty','ගණන')}</th><th>{t('Rate','මිල')}</th><th>{t('Amount','එකතුව')}</th></tr></thead>
   <tbody>{doc.items.map((row,i)=><tr key={i}><td>{row.description}</td><td>{row.quantity}</td><td>{money(row.rate)}</td><td>{money(row.quantity*row.rate)}</td></tr>)}</tbody>
  </table>
  <dl className="bill-totals">
   {doc.discount>0&&<><div><dt>{t('Subtotal','උප එකතුව')}</dt><dd>{money(balance+doc.discount)}</dd></div>
    <div><dt>{t('Discount','වට්ටම')}</dt><dd>− {money(doc.discount)}</dd></div></>}
   <div><dt>{t('Total','මුළු එකතුව')}</dt><dd>LKR {money(balance)}</dd></div>
  </dl>
  {doc.notes&&<section><small>{t('Notes & terms','සටහන් සහ කොන්දේසි')}</small><p>{doc.notes}</p></section>}
  <footer>SEO PLUS E-Solutions · {doc.id}</footer>
 </article>;
}

type Props={
 data:DashboardData;today:string;busy:boolean;setBusy:(v:boolean)=>void;
 setDirty:(v:boolean)=>void;leave:()=>boolean;refresh:()=>Promise<void>;
};

export function Billing({data,today,busy,setBusy,setDirty,leave,refresh}:Props){
 const {t}=useLanguage();
 const [active,show]=useState<BillingDocument|null>(null);
 const [kind,setKind]=useState<BillingDocument['kind']|null>(null);
 const [source,setSource]=useState('');
 const [customer,setCustomer]=useState('');
 const [contact,setContact]=useState('');
 const [notes,setNotes]=useState('');
 const [discount,setDiscount]=useState('');
 const [items,setItems]=useState([line()]);
 const [query,search]=useState('');
 const [error,setError]=useState('');
 const [dirtyLines,markLines]=useState(false);
 const subtotal=items.reduce((sum,row)=>sum+cents(row.rate)*Number(row.quantity),0);
 const balance=subtotal-cents(discount);
 function start(type:BillingDocument['kind'],doc?:BillingDocument){
  show(null);setError('');setSource(doc?.id??'');setKind(type);
  setCustomer(doc?.customer??'');setContact(doc?.contact??'');
  setNotes(doc?.notes??'');setDiscount(doc?String(doc.discount/100):'');
  setItems(doc?doc.items.map(row=>({description:row.description,quantity:String(row.quantity),rate:String(row.rate/100)})):[line()]);
  markLines(false);setDirty(!!doc);
 }
 function populate(id:string){
  if(dirtyLines&&!confirm(t('Replace the customer and items with this record?','පාරිභෝගිකයා සහ අයිතම මෙම වාර්තාවෙන් ප්‍රතිස්ථාපනය කරන්නද?')))return;
  const [orderId,termIndex]=id.split('/');
  const order=data.orders.find(o=>o.id===orderId);
  const term=order?.terms?.[Number(termIndex)];
  const enquiry=data.enquiries.find(e=>e.id===id);
  setSource(id);setCustomer(order?.customer??enquiry?.name??'');
  setContact(order?.phone??enquiry?.email??'');
  setItems(order&&term?[{description:`${order.productTitle} × ${order.quantity} · ${term.start} – ${term.end}`,quantity:'1',rate:String(term.amount/100)}]:
    order?[{description:order.productTitle+' · '+order.duration,quantity:String(order.quantity),rate:String(order.unitPrice)}]:[{...line(),description:enquiry?.service??''}]);
  markLines(false);setDirty(true);
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy||!kind)return;
  const form=new FormData(event.currentTarget);
  setBusy(true);setError('');
  const value={kind,customer,contact,source,notes,discount:cents(discount),issued:form.get('issued'),until:form.get('until'),
   items:items.map(row=>({description:row.description,quantity:Number(row.quantity),rate:cents(row.rate)}))};
  try{
   const response=await fetch('/api/admin/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'billing',value})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error);
   setDirty(false);setKind(null);
   show({...value,id:result.id,issued:String(value.issued),until:String(value.until)});
   await refresh();
   document.querySelector('.admin-tabs')?.scrollIntoView();
  }catch(e){setError(e instanceof Error?e.message:t('Unable to save.','සුරැකිය නොහැක.'));}
  finally{setBusy(false);}
 }
 if(active)return <>
  <div className="bill-tools">
   <button className="admin-quiet" onClick={()=>show(null)}><ArrowLeft size={16}/>{t('All documents','සියලු ලේඛන')}</button>
   {active.kind==='quotation'&&<button className="admin-quiet" onClick={()=>start('invoice',active)}>{t('Convert to invoice','ඉන්වොයිසියක් සාදන්න')}</button>}
   <button className="button button-gold" onClick={async()=>{
    const previous=document.title;await document.fonts.ready;document.title=active.id;
    try{window.print();}finally{document.title=previous;}
   }}><Printer size={17}/>{t('Print / Save PDF','මුද්‍රණය / PDF සුරකින්න')}</button>
  </div>
  <Paper doc={active}/>
 </>;
 if(kind)return <form className="admin-editor bill-editor" onSubmit={submit} onChange={()=>setDirty(true)}>
  <fieldset disabled={busy}>
   <h2>{kind==='invoice'?t('New invoice','නව ඉන්වොයිසිය'):t('New quotation','නව මිල ගණන්')}</h2>
   {source.startsWith('QUO-')?<p className="admin-hint">{t('Based on','මූලාශ්‍රය')} {source}</p>:
    <label>{t('Start from a record','වාර්තාවකින් ආරම්භ කරන්න')}
     <select value={source} onChange={e=>populate(e.target.value)}>
      <option value="">{t('Enter manually','අතින් ඇතුළත් කරන්න')}</option>
      <optgroup label={t('Orders','ඇණවුම්')}>{data.orders.filter(o=>o.status!=='cancelled').map(o=><option value={o.id} key={o.id}>{o.customer} · {o.productTitle} · {o.id.slice(0,8)}</option>)}</optgroup>
      {data.orders.some(o=>o.terms?.length)&&<optgroup label={t('Subscription periods','දායකත්ව කාල')}>
       {data.orders.filter(o=>o.status!=='cancelled').map(o=>o.terms?.map((term,i)=>
        <option key={o.id+'/'+i} value={o.id+'/'+i}>{o.customer} · {o.productTitle} · {term.start} – {term.end}</option>))}
      </optgroup>}
      <optgroup label={t('Enquiries','විමසීම්')}>{data.enquiries.map(e=><option value={e.id} key={e.id}>{e.name} · {e.service} · {e.id.slice(0,8)}</option>)}</optgroup>
     </select>
    </label>}
   <div className="admin-form-grid">
    <label>{t('Customer / company','පාරිභෝගිකයා / ආයතනය')}<input required maxLength={160} value={customer} onChange={e=>{setCustomer(e.target.value);markLines(true);}}/></label>
    <label>{t('Contact or address','දුරකථනය හෝ ලිපිනය')}<input maxLength={254} value={contact} onChange={e=>{setContact(e.target.value);markLines(true);}}/></label>
    <label>{t('Issue date','නිකුත් කළ දිනය')}<input type="date" name="issued" defaultValue={today} required/></label>
    <label>{kind==='invoice'?t('Payment due','ගෙවිය යුතු දිනය'):t('Valid until','වලංගු දිනය')}<input type="date" name="until" required/></label>
   </div>
   {items.map((row,index)=><div className="bill-line" key={index}>
    {(['description','quantity','rate'] as const).map(field=><label key={field}>
     {field==='description'?t('Description','විස්තරය'):field==='quantity'?t('Quantity','ප්‍රමාණය'):t('Unit price · LKR','ඒකක මිල · LKR')}
     <input required value={row[field]} {...(field==='description'?{maxLength:240}:{type:'number',min:field==='quantity'?1:0,max:field==='quantity'?1000:100000000,step:field==='quantity'?1:0.01})}
      onChange={e=>{markLines(true);setItems(items.map((item,i)=>i===index?{...item,[field]:e.target.value}:item));}}/>
    </label>)}
    <button type="button" className="admin-quiet" aria-label={t('Remove item','අයිතමය ඉවත් කරන්න')} disabled={items.length===1} onClick={()=>{setDirty(true);markLines(true);setItems(items.filter((_,i)=>i!==index));}}><X size={16}/></button>
   </div>)}
   <button type="button" className="admin-quiet" disabled={items.length>=25} onClick={()=>{setItems([...items,line()]);setDirty(true);markLines(true);}}><Plus size={16}/>{t('Add item','අයිතමයක් එක් කරන්න')}</button>
   <div className="bill-summary"><label>{t('Discount · LKR','වට්ටම · LKR')}<input type="number" min="0" max={subtotal/100} step="0.01" value={discount} onChange={e=>setDiscount(e.target.value)}/></label><strong>{t('Total','මුළු එකතුව')} · LKR {money(balance)}</strong></div>
   <label>{t('Notes & terms shown to the customer','පාරිභෝගිකයාට පෙනෙන සටහන් සහ කොන්දේසි')}<textarea rows={3} maxLength={1500} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
   <p className="admin-hint">{t('Saved documents are permanent. Review the amounts and dates before saving.','සුරැකූ ලේඛන ස්ථිරයි. සුරැකීමට පෙර මුදල් සහ දින පරීක්ෂා කරන්න.')}</p>
   {error&&<p className="admin-error" role="alert">{error}</p>}
   <div className="admin-editor-actions">
    <button className="button button-gold">{busy?t('Saving…','සුරකිමින්…'):t('Save & preview','සුරකින්න සහ බලන්න')}</button>
    <button type="button" className="admin-quiet" onClick={()=>{if(leave())setKind(null);}}>{t('Cancel','අවලංගු කරන්න')}</button>
   </div>
  </fieldset>
 </form>;
 const results=data.documents.filter(doc=>[doc.customer,doc.contact,doc.id,doc.source,doc.kind].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <>
  <div className="bill-tools">
   <input type="search" value={query} aria-label={t('Search documents','ලේඛන සොයන්න')} placeholder={t('Customer or reference…','පාරිභෝගිකයා හෝ යොමුව…')} onChange={e=>search(e.target.value)}/>
   <button className="admin-quiet" onClick={()=>start('quotation')}><Plus size={16}/>{t('New quotation','නව මිල ගණන්')}</button>
   <button className="button button-gold" onClick={()=>start('invoice')}><Plus size={16}/>{t('New invoice','නව ඉන්වොයිසිය')}</button>
  </div>
  {!results.length&&<p className="report-empty">{t('No documents found. Create an invoice or quotation above.','ලේඛන හමු නොවීය. ඉහතින් ඉන්වොයිසියක් හෝ මිල ගණන් සාදන්න.')}</p>}
  {results.map(doc=><button className="report-row bill-record" key={doc.id} onClick={()=>show(doc)}><FileText size={17}/><span>{doc.id} · {doc.customer}</span><b>LKR {money(total(doc))}</b></button>)}
 </>;
}
