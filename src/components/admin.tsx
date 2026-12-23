'use client';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from './localized-link';
import { Plus, LogOut, Pencil, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Brand } from './chrome';
import { LanguageSwitch, useLanguage } from './language';
import { Billing } from './admin-billing';
import { Subscriptions } from './admin-subscriptions';
import { AdminAlerts } from './admin-alerts';
import { AdminOverview, type View } from './admin-overview';
import { buildReport, orderStates, type Period } from '@/lib/admin-report';
import { EnquiryEditor, EnquiryInbox } from './enquiry-inbox';
import type { EnquiryRecord, EnquiryStatus, DashboardData, Product, Entry, Order } from '@/lib/store-types';

export function AdminLogin({configured}:{configured:boolean}) {
 const {t}=useLanguage(); const router=useRouter();const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setError('');setBusy(true);const password=new FormData(e.currentTarget).get('password');try{const response=await fetch('/api/admin/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});const result=await response.json();if(!response.ok)throw new Error(result.error);router.refresh();}catch(error){setError(error instanceof Error?error.message:'Sign in failed.');}finally{setBusy(false);}}
 return <main id="main" className="admin-login"><div className="admin-login-top"><Brand/><LanguageSwitch/></div><div className="eyebrow">SEO PLUS / ADMIN</div><h1>{t('Welcome back.','නැවත සාදරයෙන් පිළිගනිමු.')}</h1><p>{t('Manage subscriptions, orders and website content.','දායකත්ව, ඇණවුම් සහ වෙබ් අඩවි අන්තර්ගතය පාලනය කරන්න.')}</p>{configured?<form className="contact-form" onSubmit={submit}><label>{t('Admin password','පරිපාලක මුරපදය')}<input name="password" type="password" autoComplete="current-password" required maxLength={256}/></label>{error&&<p className="admin-error" role="alert">{error}</p>}<button className="button button-gold" disabled={busy}>{t(busy?'Signing in…':'Sign in',busy?'පිවිසෙමින්…':'පිවිසෙන්න')}</button></form>:<div className="admin-notice"><h2>{t('Set up your admin password','පරිපාලක මුරපදය සකස් කරන්න')}</h2><p>{t('On the computer/server running this website, run the command below once. It asks for a private password. Then return here and refresh.','මෙම වෙබ් අඩවිය ධාවනය වන පරිගණකයේ/සේවාදායකයේ පහත විධානය එක් වරක් ක්‍රියාත්මක කරන්න. එහිදී ඔබේ පෞද්ගලික මුරපදය ලබා දෙන්න. ඉන්පසු මෙම පිටුව refresh කරන්න.')}</p><code>npm run admin:setup</code></div>}<Link className="text-link" href="/">{t('← Back to website','← වෙබ් අඩවියට ආපසු')}</Link></main>;
}

type Tab='subscriptions'|'overview'|'billing'|'alerts'|View['tab'];
type Editing={type:'enquiry';value:EnquiryRecord}|{type:'product';value?:Product}|{type:'entry';value?:Entry}|{type:'order';value?:Order};
export function AdminDashboard({initial,generatedAt}:{initial:DashboardData;generatedAt:string}) {
 const {t}=useLanguage();const router=useRouter();const [data,setData]=useState(initial);const [tab,setTab]=useState<Tab>('overview');
 const [period,setPeriod]=useState<Period>(30);
 const [asOf,setAsOf]=useState(generatedAt);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Colombo'}).format(new Date(asOf));
 const horizon=new Date(Date.parse(today)+7*86400000).toISOString().slice(0,10);
 const alertCount=data.orders.filter(order=>order.status==='pending'||(order.expiresOn&&order.expiresOn<=horizon&&['confirmed','completed'].includes(order.status))).length;
 const [subscriptionId,setSubscriptionId]=useState('');
 const [scope,setScope]=useState<Partial<View>>({});
 const report=useMemo(()=>buildReport(data,asOf,period),[data,asOf,period]);
 function navigate(next:Tab,criteria:Partial<View>={}){
  if(!canLeave())return;
  setSubscriptionId('');setScope(criteria);setFilter(criteria.newOnly?'new':'all');
  setTab(next);setEditing(null);setQuery('');setError('');setNotice('');
  document.querySelector('.admin-tabs')?.scrollIntoView({block:'start'});
 }
 function receive(next:DashboardData){
  setAsOf(new Date().toISOString());
  setData(next);
 }
 const [editing,setEditing]=useState<Editing|null>(null);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState<EnquiryStatus|'all'>('all');
 const [dirty,setDirty]=useState(false);
 const newCount=data.enquiries.filter(item=>(item.status??'new')==='new').length;
 useEffect(()=>{
  if(!dirty)return;
  function warn(event:BeforeUnloadEvent){event.preventDefault();event.returnValue=true;}
  window.addEventListener('beforeunload',warn);
  return ()=>window.removeEventListener('beforeunload',warn);
 },[dirty]);
 function canLeave(){
  if(busy)return false;
  if(dirty&&!window.confirm(t('Discard unsaved changes?','සුරැකී නැති වෙනස්කම් ඉවත් කරන්නද?')))return false;
  setDirty(false);
  return true;
 }
 async function signOut(){if(!canLeave())return;setError('');try{const response=await fetch('/api/admin/session',{method:'DELETE'});if(!response.ok)throw new Error('Could not sign out.');router.refresh();}catch(e){setError(String(e));}}
 async function refresh(){setBusy(true);setError('');try{const response=await fetch('/api/admin/data',{cache:'no-store'});const result=await response.json();if(!response.ok)throw new Error(result.error);receive(result);}catch(e){setError(e instanceof Error?e.message:'Could not refresh.');}finally{setBusy(false);}}
 useEffect(()=>{
  if(editing){
   const editor=document.querySelector<HTMLElement>('.admin-editor');
   editor?.focus({preventScroll:true});
   editor?.scrollIntoView({block:'start'});
  }
 },[editing]);
 function edit(value:Editing){setEditing(value);setError('');setNotice('');}
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!editing||busy)return;setBusy(true);setError('');setNotice('');
  const form=new FormData(e.currentTarget);const value:Record<string,unknown>=Object.fromEntries(form.entries());
  if(editing.value)value.id=editing.value.id;
  if(editing.type==='enquiry')value.revision=editing.value.revision??0;
  if(editing.type==='product'){value.price=Number(value.price);value.published=form.has('published');value.available=form.has('available');}
  if(editing.type==='entry'){value.published=form.has('published');value.kind=editing.value?.kind || tab;}
  if(editing.type==='order'){
    value.quantity=Number(value.quantity);
    value.revision=editing.value?.revision??0;
    if(editing.value?.terms?.length){
      value.productId=editing.value.productId;
      value.quantity=editing.value.quantity;
    }
  }
  try{
   const response=await fetch('/api/admin/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:editing.type,value})});
   const result=await response.json();if(!response.ok)throw new Error(result.error);
   setDirty(false);receive(result);setEditing(null);setNotice(t('Saved successfully.','සාර්ථකව සුරැකිණි.'));
   document.querySelector('.admin-tabs')?.scrollIntoView({block:'start'});
   router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Save failed.');
   document.querySelector('.admin-tabs')?.scrollIntoView({block:'start'});}finally{setBusy(false);}
 }
 const includes=(...values:string[])=>values.join(' ').toLowerCase().includes(query.toLowerCase().trim());
 const products=data.products.filter(p=>(!scope.soldOut||(p.published&&!p.available))&&includes(p.title,p.titleSi,p.category));
 const entries=data.entries.filter(e=>e.kind===tab&&includes(e.title,e.titleSi));
 const enquiries=scope.range?report.enquiries:data.enquiries;
 const orders=(scope.range?report.orders:data.orders).filter(o=>(!scope.status||scope.status===o.status)&&includes(o.customer,o.productTitle,o.phone,o.status,o.id));
 return <div className="admin-shell"><header className="admin-header" onClickCapture={event=>{
   if(event.target instanceof Element && event.target.closest('a') && !event.metaKey && !event.ctrlKey && !event.shiftKey && !canLeave())event.preventDefault();
 }}><Brand/><span className="admin-badge">ADMIN</span><LanguageSwitch/><Link className="text-link" href="/store">{t('View store','වෙළඳසැල බලන්න')}</Link><button className="admin-quiet" onClick={signOut}><LogOut size={17}/>{t('Sign out','ඉවත් වන්න')}</button></header><main id="main" className="container admin-main"><div className="admin-title"><div className="eyebrow">SEO PLUS / BUSINESS MANAGER</div><h1>{t('Dashboard','පාලක පුවරුව')}</h1><p>{t('Manage enquiries, online order requests and your catalogue.','විමසීම්, වෙබ් ඇණවුම් ඉල්ලීම් සහ නිෂ්පාදන පාලනය කරන්න.')}</p></div>
 <div className="admin-tabs" role="tablist" aria-label={t('Manage content','අන්තර්ගතය පාලනය')} >{([['overview','Overview','සාරාංශය'],['enquiries','Enquiries','විමසීම්'],['products','Products','නිෂ්පාදන'],['orders','Orders','ඇණවුම්'],['subscriptions','Subscriptions','දායකත්ව'],['billing','Billing','බිල්පත්'],['alerts','Alerts','දැනුම්දීම්'],['blog','Blog','ලිපි'],['project','Projects','ව්‍යාපෘති']] as const).map(([id,en,si])=><button key={id} role="tab" aria-selected={tab===id} onClick={()=>{if(id!==tab||editing)navigate(id);}}>{t(en,si)}{id==='enquiries'&&newCount>0&&<span className="inbox-count">{newCount}</span>}{id==='alerts'&&alertCount+newCount>0&&<span className="inbox-count">{alertCount+newCount}</span>}</button>)}</div>
 {error&&<p role="alert" className="admin-error">{error}</p>}{notice&&<p role="status" className="admin-success"><CheckCircle2 size={18}/>{notice}</p>}
 {tab==='subscriptions'?<Subscriptions initialOrder={subscriptionId} data={data} today={today} busy={busy} setBusy={setBusy} receive={receive}
   setDirty={setDirty} leave={canLeave} refresh={refresh} openOrder={order=>{
     navigate('orders');edit({type:'order',value:order});
   }}/>:
 tab==='billing'?<Billing data={data} today={today} busy={busy} setBusy={setBusy} setDirty={setDirty} leave={canLeave} refresh={refresh}/>:
 tab==='alerts'?<AdminAlerts data={data} today={today} busy={busy} refresh={refresh} review={entry=>{
   if(entry.type==='order' && ['confirmed','completed'].includes(entry.value.status)){
     navigate('subscriptions');setSubscriptionId(entry.value.id);
   }else{
     navigate(entry.type==='order'?'orders':'enquiries');edit(entry);
   }
 }}/>:
 tab==='overview'?
  <AdminOverview data={data} report={report} period={period} setPeriod={setPeriod}
    open={view=>navigate(view.tab,view)} refresh={refresh} busy={busy}/>:
 !editing?<><div className="admin-toolbar" data-tab={tab}><button className="button button-outline" onClick={refresh} disabled={busy}><RefreshCw size={17} aria-hidden="true"/><span>{t(busy?'Refreshing…':'Refresh records',busy?'යාවත්කාලීන කරමින්…':'වාර්තා යාවත්කාලීන කරන්න')}</span></button><input aria-label={t('Search records','වාර්තා සොයන්න')} placeholder={t('Search…','සොයන්න…')} value={query} onChange={e=>setQuery(e.target.value)}/>{tab!=='enquiries'&&<button className="button button-gold" onClick={()=>edit({type:tab==='products'?'product':tab==='orders'?'order':'entry'})}><Plus size={18}/>{t(tab==='orders'?'Record order':'Add new',tab==='orders'?'ඇණවුමක් සටහන් කරන්න':'අලුතින් එක් කරන්න')}</button>}</div>
 {(tab==='orders'||tab==='enquiries'||tab==='products')&&<div className="report-filters">
   {tab!=='products'&&<select aria-label={t('Date received','ලැබුණු දිනය')} value={scope.range?'period':'all'}
     onChange={event=>setScope({...scope,range:event.target.value==='period'})}>
    <option value="all">{t('All dates','සියලු දින')}</option>
    <option value="period">{t(`Last ${period} days`,`පසුගිය දින ${period}`)}</option>
   </select>}
   {tab==='orders'&&<select aria-label={t('Order status','ඇණවුම් තත්ත්වය')} value={scope.status??''}
     onChange={event=>setScope({...scope,status:orderStates.find(state=>state===event.target.value)})}>
     <option value="">{t('All statuses','සියලු තත්ත්ව')}</option>
     {orderStates.map(state=><option key={state} value={state}>{statusLabel(state,t)}</option>)}
   </select>}
   {tab==='products'&&<label><input type="checkbox" checked={!!scope.soldOut} onChange={event=>setScope({soldOut:event.target.checked})}/> {t('Sold out in store','තොග අවසන් වූ දායකත්ව')}</label>}
   {(scope.range||scope.status||scope.soldOut||query||filter!=='all')&&<button className="admin-quiet" onClick={()=>navigate(tab)}>{t('Reset filters','පෙරහන් ඉවත් කරන්න')}</button>}
  </div>}
 {tab==='enquiries'&&<EnquiryInbox records={enquiries} query={query} filter={filter}
   onFilter={setFilter} onClear={()=>navigate('enquiries')}
   onEdit={value=>edit({type:'enquiry',value})} busy={busy}/>}
 {tab==='products'&&<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('Subscription','දායකත්වය')}</th><th>{t('Price','මිල')}</th><th>{t('Availability','ලබාගත හැකි බව')}</th><th>{t('Visibility','ප්‍රසිද්ධ බව')}</th><th>{t('Edit','සංස්කරණය')}</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td><strong>{t(p.title,p.titleSi)}</strong><small>{t(p.duration,p.durationSi)}</small></td><td>LKR {p.price.toFixed(2)}</td><td>{t(p.available?'Available':'Sold out',p.available?'ලබාගත හැකිය':'අවසන්')}</td><td>{t(p.published?'Published':'Draft',p.published?'ප්‍රසිද්ධයි':'කෙටුම්පත')}</td><td><button className="admin-quiet" aria-label={`${t('Edit','සංස්කරණය')} ${p.title}`} onClick={()=>edit({type:'product',value:p})}><Pencil size={17}/></button></td></tr>)}</tbody></table>{!products.length&&<div className="admin-empty">{t('No subscriptions in this view.','මෙම තේරීමට දායකත්ව නැත.')}</div>}</div>}
 {tab==='orders'&&<><p className="admin-hint">{t('Website requests appear here automatically. You can also record agreed WhatsApp orders. Confirm payment separately before marking an order completed.','වෙබ් ඉල්ලීම් මෙහි ස්වයංක්‍රීයව දිස් වේ. WhatsApp ඇණවුම්ද එක් කළ හැක. සම්පූර්ණ කළ බව සලකුණු කිරීමට පෙර ගෙවීම වෙනම තහවුරු කරන්න.')}</p><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('Customer','පාරිභෝගිකයා')}</th><th>{t('Subscription','දායකත්වය')}</th><th>{t('Total','එකතුව')}</th><th>{t('Status','තත්ත්වය')}</th><th>{t('Edit','සංස්කරණය')}</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td><strong>{o.customer}</strong><small>{o.phone}</small><small>#{o.id.slice(0,8)}</small></td><td>{o.productTitle}<small>{o.duration} · ×{o.quantity}</small></td><td>LKR {(o.unitPrice*o.quantity).toFixed(2)}</td><td>{statusLabel(o.status,t)}</td><td><button className="admin-quiet" onClick={()=>edit({type:'order',value:o})} aria-label={`${t('Edit order','ඇණවුම සංස්කරණය')} ${o.id}`}><Pencil size={17}/></button></td></tr>)}</tbody></table>{!orders.length&&<div className="admin-empty">{t('No orders in this view.','මෙම තේරීමට ඇණවුම් නැත.')}</div>}</div></>}
 {(tab==='blog'||tab==='project')&&<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('Title','මාතෘකාව')}</th><th>{t('Visibility','ප්‍රසිද්ධ බව')}</th><th>{t('Edit','සංස්කරණය')}</th></tr></thead><tbody>{entries.map(e=><tr key={e.id}><td>{t(e.title,e.titleSi)}</td><td>{t(e.published?'Published':'Draft',e.published?'ප්‍රසිද්ධයි':'කෙටුම්පත')}</td><td><button className="admin-quiet" onClick={()=>edit({type:'entry',value:e})} aria-label={`${t('Edit','සංස්කරණය')} ${e.title}`}><Pencil size={17}/></button></td></tr>)}</tbody></table>{!entries.length&&<Empty/>}</div>}
 </>:<form tabIndex={-1} className="admin-editor" key={`${editing.type}-${editing.value?.id||'new'}`} onSubmit={save} onChange={()=>setDirty(true)}><fieldset disabled={busy}><h2>{t(editing.value?'Edit details':'Add details',editing.value?'විස්තර සංස්කරණය':'විස්තර එක් කරන්න')}</h2>
 {editing.type==='enquiry'&&<EnquiryEditor record={editing.value}/>}
 {editing.type==='product'&&<><div className="admin-form-grid"><Field name="title" label="Product name · English" value={editing.value?.title} max={160}/><Field name="titleSi" label="නිෂ්පාදන නම · සිංහල" value={editing.value?.titleSi} max={200}/><Field name="category" label={t('Category','කාණ්ඩය')} value={editing.value?.category} max={80}/><Field name="price" label={t('Price (LKR)','මිල (LKR)')} value={editing.value?.price} type="number" max={100000000}/><Field name="duration" label="Subscription duration · English" value={editing.value?.duration} max={100}/><Field name="durationSi" label="දායකත්ව කාලසීමාව · සිංහල" value={editing.value?.durationSi} max={100}/></div><Field area name="description" label="Description · English" value={editing.value?.description} max={3000}/><Field area name="descriptionSi" label="විස්තරය · සිංහල" value={editing.value?.descriptionSi} max={4000}/><label className="check-label"><input name="available" type="checkbox" defaultChecked={editing.value?.available??true}/>{t('Available to order (uncheck for sold out)','ඇණවුම් කළ හැකිය (අවසන් නම් ලකුණ ඉවත් කරන්න)')}</label><Visibility checked={editing.value?.published??false}/></>}
 {editing.type==='entry'&&<>{(editing.value?.kind||tab)==='project'&&<p className="admin-hint">{t('For real projects, include the client-approved context, work delivered and outcomes you can substantiate. Label concepts clearly; do not invent client results.','සැබෑ ව්‍යාපෘති සඳහා පාරිභෝගික අනුමැතිය ඇති විස්තර, කළ වැඩ සහ තහවුරු කළ හැකි ප්‍රතිඵල එක් කරන්න. සංකල්ප පැහැදිලිව නම් කරන්න.')}</p>}<div className="admin-form-grid"><Field name="title" label="Title · English" value={editing.value?.title} max={200}/><Field name="titleSi" label="මාතෘකාව · සිංහල" value={editing.value?.titleSi} max={240}/></div><Field area name="summary" label="Summary · English" value={editing.value?.summary} max={1000}/><Field area name="summarySi" label="සාරාංශය · සිංහල" value={editing.value?.summarySi} max={1500}/><Field area name="body" label="Content · English" value={editing.value?.body} max={20000}/><Field area name="bodySi" label="අන්තර්ගතය · සිංහල" value={editing.value?.bodySi} max={25000}/><p className="admin-hint">{t('Separate paragraphs with a blank line. Content is displayed as plain text.','ඡේද අතර හිස් පේළියක් තබන්න. අන්තර්ගතය සාමාන්‍ය පෙළ ලෙස පෙන්වයි.')}</p><Visibility checked={editing.value?.published??false}/></>}
 {editing.type==='order'&&<><div className="admin-form-grid"><label>{t('Subscription','දායකත්වය')}<select disabled={!!editing.value?.terms?.length} name="productId" required defaultValue={editing.value?.productId||''}><option value="" disabled>{t('Choose a product','නිෂ්පාදනයක් තෝරන්න')}</option>{data.products.map(p=><option key={p.id} value={p.id}>{p.title} — {p.duration}</option>)}</select></label>{editing.value?.terms?.length?<label>{t('Quantity','ප්‍රමාණය')}<input readOnly value={editing.value.quantity}/></label>:<Field name="quantity" label={t('Quantity','ප්‍රමාණය')} type="number" integer value={editing.value?.quantity??1} max={1000}/>}<Field name="customer" label={t('Customer name','පාරිභෝගික නම')} value={editing.value?.customer} max={160}/><Field name="phone" label={t('Customer phone / contact','පාරිභෝගික දුරකථනය')} value={editing.value?.phone} max={100}/><label>{t('Order status','ඇණවුම් තත්ත්වය')}<select name="status" defaultValue={editing.value?.status||'pending'}>{(['pending','confirmed','completed','cancelled'] as const).map(s=><option key={s} value={s}>{statusLabel(s,t)}</option>)}</select></label>
 <label>{t('Subscription expiry · optional','දායකත්වය කල් ඉකුත් වන දිනය · අනිවාර්ය නැත')}<input type="date" name="expiresOn" readOnly={!!editing.value?.terms?.length} defaultValue={editing.value?.expiresOn??''}/>{!!editing.value?.terms?.length&&t('Manage dates in Subscriptions.','දායකත්ව යටතේ දින වෙනස් කරන්න.')}</label>
 </div><Field area name="notes" label={t('Notes (optional)','සටහන් (අත්‍යවශ්‍ය නොවේ)')} value={editing.value?.notes} required={false} max={2000}/>{!data.products.length&&<p className="admin-error">{t('Add a product before recording an order.','ඇණවුමක් සටහන් කිරීමට පෙර නිෂ්පාදනයක් එක් කරන්න.')}</p>}</>}
 </fieldset><div className="admin-editor-actions"><button className="button button-gold" disabled={busy||(editing.type==='order'&&!data.products.length)}>{t(busy?'Saving…':'Save changes',busy?'සුරකිමින්…':'වෙනස්කම් සුරකින්න')}</button><button type="button" className="button button-outline" disabled={busy} onClick={()=>{if(canLeave()){setEditing(null);setError('')}}}>{t('Cancel','අවලංගු කරන්න')}</button></div></form>}
 </main></div>;
}
function Field({name,label,value,type='text',area=false,max=200,required=true,integer=false}:{name:string;label:string;value?:string|number;type?:string;area?:boolean;max?:number;required?:boolean;integer?:boolean}) {
 return <label>{label}{area?<textarea name={name} defaultValue={value} rows={5} required={required} maxLength={max}/>:<input name={name} type={type} defaultValue={value} required={required} maxLength={type==='number'?undefined:max} min={type==='number'?(integer?1:0):undefined} max={type==='number'?max:undefined} step={type==='number'?(integer?'1':'0.01'):undefined}/>}</label>;
}
function Visibility({checked}:{checked:boolean}){const {t}=useLanguage();return <label className="check-label"><input name="published" type="checkbox" defaultChecked={checked}/>{t('Publish on the website (uncheck to keep as a draft)','වෙබ් අඩවියේ පළ කරන්න (කෙටුම්පතක් ලෙස තැබීමට ලකුණ ඉවත් කරන්න)')}</label>;}
function Empty(){const {t}=useLanguage();return <div className="admin-empty">{t('No records yet. Use Add new to get started.','තවම වාර්තා නැත. ආරම්භ කිරීමට අලුතින් එක් කරන්න.')}</div>;}
function statusLabel(status:Order['status'],t:(en:string,si:string)=>string){return ({pending:t('Pending','බලාපොරොත්තුවෙන්'),confirmed:t('Confirmed','තහවුරු කළ'),completed:t('Completed','සම්පූර්ණ කළ'),cancelled:t('Cancelled','අවලංගු කළ')})[status];}
