'use client';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { MobileField } from './mobile-field';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from './language';
import { services } from '@/lib/content';
import { site } from '@/lib/site';
const enquiryServices = [...services, { slug:'subscription', en: 'Software subscription', si: 'මෘදුකාංග දායකත්වය' }];

export function Enquiry() {
 const {t}=useLanguage(); const [phoneReset,setPhoneReset]=useState(0); const [draft,setDraft]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 const slug=useSearchParams().get('service');
 const selected=enquiryServices.find(item=>item.slug===slug)?.en??'';
 const [message,setMessage]=useState('');
 const remaining=15-message.trim().length;
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault(); if(busy)return; setBusy(true);setError('');setDraft('');
  const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));
  try{const response=await fetch('/api/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw new Error(result.error);setDraft(result.reference);form.reset();setMessage('');setPhoneReset(n=>n+1);}
  catch{setError(t('Could not send your enquiry. Check your details and try again, or contact us on','විමසීම යැවිය නොහැකි විය. විස්තර පරීක්ෂා කර නැවත උත්සාහ කරන්න හෝ අප අමතන්න'));}finally{setBusy(false);}
 }
 return <form className="contact-form" onSubmit={submit} onChange={()=>{if(draft)setDraft('');if(error)setError('');}}><label>{t('Your name','ඔබේ නම')}<input name="name" autoComplete="name" required maxLength={100}/></label><label>{t('Email address','ඊමේල් ලිපිනය')}<input name="email" type="email" autoComplete="email" required maxLength={254}/></label><MobileField key={phoneReset}/><label>{t('Service','අවශ්‍ය සේවාව')}<select name="service" key={selected} defaultValue={selected} required><option value="" disabled>{t('Select a service','සේවාවක් තෝරන්න')}</option>{enquiryServices.map(s=><option key={s.en} value={s.en}>{t(s.en,s.si)}</option>)}<option value="Other">{t('Help me decide','තෝරා ගැනීමට සහාය අවශ්‍යයි')}</option></select></label><label>{t('Tell us about your project','ඔබේ ව්‍යාපෘතිය ගැන කියන්න')}<textarea name="message" rows={5} aria-describedby="message-help" value={message}
 onChange={event=>{
   const value=event.currentTarget.value;
   setMessage(value);
   event.currentTarget.setCustomValidity(value.trim().length<15?t('Please enter at least 15 characters.','අවම වශයෙන් අක්ෂර 15ක් ඇතුළත් කරන්න.'):'');
 }} required minLength={15} maxLength={4000}/></label>
 <div className="message-help" id="message-help">
   <span>{remaining>0 ? t(`At least ${remaining} more character${remaining===1?'':'s'}`,`තවත් අක්ෂර ${remaining}ක් අවශ්‍යයි`) : t('Minimum length met','අවශ්‍ය අක්ෂර ගණන සම්පූර්ණයි')}</span>
   <span>{message.length} / 4000</span>
 </div><label className="form-trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label><p className="form-note">{t('Your enquiry is saved for our team. We use your details to respond to your request.','ඔබේ විමසීම අප කණ්ඩායමට සුරැකේ. ප්‍රතිචාර දැක්වීමට ඔබේ විස්තර භාවිත කරමු.')}</p><button className="button button-gold" type="submit" disabled={busy}>{t(busy?'Sending…':'Send enquiry',busy?'යවමින්…':'විමසීම යවන්න')}<ArrowRight size={18}/></button>{error&&<p role="alert">{error} <a href={`https://wa.me/${site.whatsapp}`}>WhatsApp</a></p>}{draft&&<div className="enquiry-result" role="status"><h3>{t('Enquiry received. Thank you!','විමසීම ලැබුණා. ස්තුතියි!')}</h3><p>{t('Reference','යොමුව')}: {draft}</p><p>{t('Our team will review your message and contact you by email.','අප කණ්ඩායම ඔබේ පණිවිඩය සමාලෝචනය කර ඊමේල් හරහා ඔබ අමතනු ඇත.')}</p></div>}</form>;
}
