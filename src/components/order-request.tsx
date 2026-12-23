'use client';
import { useState, type FormEvent } from 'react';
import type { Product } from '@/lib/store-types';
import { useLanguage } from './language';
import Link from './localized-link';
import { Copy, Check, PackageSearch, ArrowLeft } from 'lucide-react';

function TrackingCode({code}:{code:string}) {
 const {t}=useLanguage();
 const [state,setState]=useState<'ready'|'copied'|'manual'>('ready');
 async function copy(){
  try{await navigator.clipboard.writeText(code);setState('copied');}
  catch{setState('manual');}
 }
 return <>
  <code className="tracking-code">{code}</code>
  <button type="button" className="text-link copy-code" onClick={copy}>
   {state==='copied'?<Check size={16}/>:<Copy size={16}/>}
   {state==='copied'?t('Copied','පිටපත් කළා'):t('Copy tracking code','කේතය පිටපත් කරන්න')}
  </button>
  {state==='manual'&&<p>{t('Select the code above and copy it manually.','ඉහත කේතය තෝරා පිටපත් කරන්න.')}</p>}
 </>;
}

export function OrderRequest({product}:{product:Product}) {
 const {t}=useLanguage();const [open,setOpen]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const [result,setResult]=useState<{reference:string;code:string;total:number}|null>(null);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy)return;setBusy(true);setError('');const data=Object.fromEntries(new FormData(e.currentTarget));try{const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,productId:product.id,quantity:Number(data.quantity)})});const value=await response.json();if(!response.ok)throw new Error(value.error);setResult(value);}catch(e){setError(e instanceof Error?e.message:'Please try again.');}finally{setBusy(false);}}
 if(result)return <div role="status" className="enquiry-result"><h3>{t('Order request received','ඇණවුම් ඉල්ලීම ලැබුණා')}</h3><p>LKR {result.total.toFixed(2)} · {t('Payment pending','ගෙවීම බලාපොරොත්තුවෙන්')}</p><p>{t('Save this private tracking code. Anyone with it can view the status.','මෙම පෞද්ගලික tracking code එක සුරකින්න. එය ඇති අයට තත්ත්වය බැලිය හැක.')}</p><TrackingCode code={result.code}/><Link className="text-link" href="/track-order">{t('Track your order','ඇණවුම බලන්න')}</Link><p>{t('We will contact you to confirm payment and activation. No payment has been taken.','ගෙවීම සහ සක්‍රිය කිරීම තහවුරු කිරීමට අප ඔබ අමතන්නෙමු. තවම ගෙවීමක් ලබාගෙන නැත.')}</p></div>;
 return <div><button className="button button-gold" disabled={busy} onClick={()=>setOpen(!open)} aria-expanded={open}>{t(open?'Close order form':'Request subscription',open?'පෝරමය වසන්න':'දායකත්වය ඉල්ලන්න')}</button>{open&&<form className="contact-form" onSubmit={submit}><label>{t('Name','නම')}<input name="customer" required maxLength={160} autoComplete="name"/></label><label>{t('Phone or email','දුරකථනය හෝ ඊමේල්')}<input name="phone" required maxLength={100}/></label><label>{t('Quantity','ප්‍රමාණය')}<input name="quantity" type="number" min={1} max={1000} step={1} defaultValue={1} required/></label><label className="form-trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label><p>{t('Payment and activation will be arranged after confirmation.','තහවුරු කිරීමෙන් පසු ගෙවීම සහ සක්‍රිය කිරීම සකස් කෙරේ.')}</p>{error&&<p role="alert">{error}</p>}<button className="button button-gold" disabled={busy}>{t(busy?'Submitting…':'Submit order request',busy?'යවමින්…':'ඇණවුම් ඉල්ලීම යවන්න')}</button></form>}</div>;
}
export function OrderTracking(){
 const {t}=useLanguage();const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [result,setResult]=useState<{product:string;quantity:number;total:number;status:string;updatedAt:string}|null>(null);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy)return;
  const code=String(new FormData(event.currentTarget).get('code')??'').trim().toLowerCase();
  setResult(null);
  if(!/^[a-f0-9]{48}$/.test(code)){
   setError(t('Enter the full 48-character code from your order confirmation.','ඇණවුම තහවුරු කළ විට ලැබුණු අක්ෂර 48ක කේතය සම්පූර්ණයෙන් ඇතුළත් කරන්න.'));
   return;
  }
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/orders/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});
   if(response.status===404){
    setError(t('Order not found. Check the code and try again.','ඇණවුම හමු නොවීය. කේතය පරීක්ෂා කර නැවත උත්සාහ කරන්න.'));
    return;
   }
   if(!response.ok)throw new Error();
   setResult(await response.json());
  }catch{
   setError(t('Unable to check this order. Please try again later.','දැනට ඇණවුම පරීක්ෂා කළ නොහැක. පසුව නැවත උත්සාහ කරන්න.'));
  }finally{setBusy(false);}
 }
 const statuses:Record<string,string>={
  pending:t('Pending','බලාපොරොත්තුවෙන්'),confirmed:t('Confirmed','තහවුරු කළා'),
  completed:t('Completed','සම්පූර්ණ කළා'),cancelled:t('Cancelled','අවලංගු කළා')
 };
 return <section className="tracking-panel">
  <Link href="/store" className="text-link"><ArrowLeft size={16}/>{t('Software store','මෘදුකාංග වෙළඳසැල')}</Link>
  <h1>{t('Track your order','ඇණවුමේ තත්ත්වය')}</h1>
  <form className="contact-form" onSubmit={submit}>
   <label>{t('Private tracking code','පෞද්ගලික ඇණවුම් කේතය')}
    <input name="code" required readOnly={busy} autoComplete="off" autoCapitalize="none" spellCheck={false}
      aria-describedby="code-hint code-error" onChange={()=>{setError('');setResult(null);}}/>
   </label>
   <p id="code-hint">{t('Paste the 48-character code you received when you requested your subscription.','දායකත්වය ඉල්ලූ විට ඔබට ලැබුණු අක්ෂර 48ක කේතය ඇතුළත් කරන්න.')}</p>
   <div id="code-error" role="alert">{error}</div>
   <button className="button button-gold" disabled={busy}><PackageSearch size={18}/>{t(busy?'Checking…':'Check order status',busy?'පරීක්ෂා කරමින්…':'ඇණවුම් තත්ත්වය බලන්න')}</button>
  </form>
  {result&&<div className="order-summary" role="status">
   <h2>{result.product}</h2>
   <dl>
    <div><dt>{t('Status','තත්ත්වය')}</dt><dd>{statuses[result.status]??result.status}</dd></div>
    <div><dt>{t('Quantity','ප්‍රමාණය')}</dt><dd>{result.quantity}</dd></div>
    <div><dt>{t('Total','එකතුව')}</dt><dd>LKR {result.total.toLocaleString('en-LK',{minimumFractionDigits:2,maximumFractionDigits:2})}</dd></div>
    <div><dt>{t('Updated','යාවත්කාලීන කළේ')}</dt><dd>{new Date(result.updatedAt).toLocaleString(t('en-LK','si-LK'),{dateStyle:'medium',timeStyle:'short'})}</dd></div>
   </dl>
  </div>}
 </section>;
}
