'use client';

import Image from 'next/image';
import Link from './localized-link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChartNoAxesCombined, ArrowUpRight, Globe, Search, Settings, CirclePlay, X, Pause, Play } from 'lucide-react';
import { useLanguage } from './language';
import { Stats } from './stats';
import { HeroMotion } from './hero-motion';

const services = [
  {icon:Globe,name:['Web Development','වෙබ් අඩවි නිර්මාණය'],text:['Modern, high-performance websites tailored to your business needs.','ඔබේ ව්‍යාපාරයේ අවශ්‍යතාවන්ට ගැළපෙන නවීන, කාර්යක්ෂම වෙබ් අඩවි.']},
  {icon:ChartNoAxesCombined,name:['Digital Marketing','ඩිජිටල් අලෙවිකරණය'],text:['Data-driven strategies to increase your brand visibility and customers.','ඔබේ සන්නාමයේ දෘශ්‍යතාව සහ පාරිභෝගික පිරිස වැඩි කිරීමට දත්ත මත පදනම් වූ උපායමාර්ග.']},
  {icon:Settings,name:['Business Automation','ව්‍යාපාර ස්වයංක්‍රීයකරණය'],text:['Streamline your operations with smart automation solutions.','සුහුරු ස්වයංක්‍රීය විසඳුම් සමඟ ඔබේ මෙහෙයුම් කාර්යක්ෂම කරන්න.']},
  {icon:Search,name:['SEO Solutions','SEO විසඳුම්'],text:['Improve your search rankings and drive organic growth.','ඔබේ සෙවුම් ස්ථාන දියුණු කර ස්වාභාවික වර්ධනයක් ඇති කරන්න.']},
];

export function ReferenceHome({motion=false,onToggleMotion}:{motion?:boolean;onToggleMotion?:()=>void}) {
 const {t}=useLanguage();
 return <div className="reference-home">
  <section className="matched-hero">
   <Image className="matched-hero-art" src="/hero-reference-v2.png" alt="" fill priority sizes="100vw"/>
   <HeroMotion enabled={motion}/>
   <div className="matched-hero-shade"/>
   <div className="reference-container matched-hero-inner">
    <div className="matched-hero-copy">
     <div className="matched-kicker">SEO PLUS E-SOLUTIONS</div>
     <h1><span>{t('Digital solutions','ව්‍යාපාර වර්ධනයට')}</span><span className="matched-gold">{t('built for growth.','ඩිජිටල් විසඳුම්')}</span></h1>
     <p>{t('We build websites, help customers find you online and automate the everyday work that slows your team down.','අපි ඔබේ ව්‍යාපාරයට වෙබ් අඩවි නිර්මාණය කරමු. අලුත් පාරිභෝගිකයන් වෙත ළඟා වීමටත් දිනපතා වැඩ පහසු කරගැනීමටත් උදව් කරමු.')}</p>
     <div className="matched-actions"><Link className="button button-gold" href="/services">{t('Our Services','අපගේ සේවා')}<ArrowRight size={19}/></Link><Intro/></div>
    </div>
   </div>
   {onToggleMotion&&<button className="hero-motion-toggle" onClick={onToggleMotion} aria-label={t(motion?"Pause animation":"Play animation",motion?"චලනය නවත්වන්න":"චලනය අරඹන්න")}>{motion?<Pause size={13}/>:<Play size={13}/>}</button>}
  </section>
  <Stats/>
  <section className="matched-services">
   <div className="reference-container">
    <div className="matched-services-heading" data-reveal>
     <div><div className="home-eyebrow">{t('OUR SERVICES','අපගේ සේවා')}</div>
     <h2>{t('What we do','අපි කරන දේ')}</h2></div>
     <Link href="/services" className="text-link">{t('View all services','සියලු සේවා බලන්න')} <ArrowRight size={18}/></Link>
    </div>
    <div className="matched-service-grid">{services.map((s,i)=><Link data-reveal href="/services" key={s.name[0]} className={`matched-service-card matched-service-${i}`}><div className="matched-service-icon"><s.icon size={35} strokeWidth={1.8}/></div><h3>{t(s.name[0],s.name[1])}</h3><p>{t(s.text[0],s.text[1])}</p><ArrowUpRight className="service-arrow" size={21} aria-hidden="true"/></Link>)}</div>
   </div>
  </section>
 </div>;
}

function Intro() {
 const {t}=useLanguage();
 const dialog=useRef<HTMLDialogElement>(null);
 const video=useRef<HTMLVideoElement>(null);
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(!open)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=previous;};},[open]);
 function close(){video.current?.pause();setOpen(false);}
 return <><button className="button matched-intro-button" onClick={()=>{dialog.current?.showModal();setOpen(true);if(video.current){video.current.currentTime=0;void video.current.play().catch(()=>{});}}}><CirclePlay size={22}/>{t('Watch Intro','හැඳින්වීම බලන්න')}</button>
 <dialog ref={dialog} className="intro-dialog film-dialog" onClose={close} onClick={e=>{if(e.target===dialog.current)dialog.current.close();}} aria-labelledby="intro-title">
 <div className="film-heading"><h2 id="intro-title">SEO PLUS · {t('Our story','අපේ කතාව')}</h2><button aria-label={t('Close introduction','හැඳින්වීම වසන්න')} onClick={()=>dialog.current?.close()}><X/></button></div>
 <video ref={video} controls playsInline preload="none" poster="/media/intro-poster.jpg" aria-label="SEO PLUS vision, mission and services introduction"><source src="/media/seo-plus-intro.mp4" type="video/mp4"/>Your browser does not support video. <a href="/media/seo-plus-intro.mp4">Download the introduction</a>.</video>
 <div className="film-footer"><span>{t('Our vision. Your next chapter.','අපගේ දැක්ම. ඔබේ නව ඇරඹුම.')}</span><Link href="/contact" onClick={()=>dialog.current?.close()}>{t('Let’s build together','එක්ව ගොඩනඟමු')}</Link></div>
 </dialog></>;
}
