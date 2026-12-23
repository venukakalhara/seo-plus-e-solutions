'use client';

import { useState } from 'react';
import { ArrowUpRight, CalendarDays, CheckCircle2, Download, Inbox, Package, RefreshCw, ShoppingBag, Wallet } from 'lucide-react';
import { orderStates, reportCsv, type Period, type Report } from '@/lib/admin-report';
import type { DashboardData, Order } from '@/lib/store-types';
import { useLanguage } from './language';

export type View = {
  tab: 'orders'|'enquiries'|'products'|'blog'|'project';
  range?: boolean;
  status?: Order['status'];
  newOnly?: boolean;
  soldOut?: boolean;
};

type Props = {
  data: DashboardData;
  report: Report;
  period: Period;
  setPeriod: (period:Period)=>void;
  open: (view:View)=>void;
  refresh: ()=>void;
  busy:boolean;
};

const money = new Intl.NumberFormat('en-LK',{minimumFractionDigits:2,maximumFractionDigits:2});
const amount = (cents:number)=>money.format(cents/100);

function download(report:Report) {
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([reportCsv(report.days)],{type:'text/csv;charset=utf-8'}));
  link.href=url;
  link.download=`seo-plus-${report.days[0].date}-to-${report.days[report.days.length-1].date}.csv`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// Use the same calendar labels in Node and browsers with different locale data.
function useReportDate(){
  const {language}=useLanguage();
  const months=language==='si'?
    ['ජන','පෙබ','මාර්','අප්‍රේ','මැයි','ජූනි','ජූලි','අගෝ','සැප්','ඔක්','නොවැ','දෙසැ']:
    ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return (iso:string,year=false)=>{
    const [yyyy,mm,dd]=iso.split('-');
    return `${Number(dd)} ${months[Number(mm)-1]}${year?' '+yyyy:''}`;
  };
}

function ActivityChart({report}:{report:Report}) {
  const {t}=useLanguage();
  const [selected,select]=useState<number|null>(null);
  const {buckets,current}=report;
  const max=Math.max(1,...buckets.flatMap(row=>[row.orders,row.enquiries]));
  const date=useReportDate();
  const label=(row:typeof buckets[number])=>date(row.start)+(row.start===row.end?'':' – '+date(row.end));
  const active=selected===null?null:buckets[selected];
  return <section className="report-panel activity">
    <h2>{t('Orders & enquiries','ඇණවුම් සහ විමසීම්')}</h2>
    <div className="chart-key">
      <span>{t('Orders','ඇණවුම්')}</span><span>{t('Enquiries','විමසීම්')}</span>
    </div>
    {current.orders+current.enquiries===0 ?
      <p className="report-empty">{t('No orders or enquiries in this period.','මේ කාලය තුළ ඇණවුම් හෝ විමසීම් නැත.')}</p> :
      <>
        <div className="activity-plot">
          {buckets.map((row,i)=><button key={row.start}
            aria-label={`${label(row)}, ${t('Orders','ඇණවුම්')} ${row.orders}, ${t('Enquiries','විමසීම්')} ${row.enquiries}`}
            aria-pressed={selected===i} onClick={()=>select(i)} onMouseEnter={()=>select(i)} onFocus={()=>select(i)}>
            <i style={{height:`${100*row.orders/max}%`}}/><i style={{height:`${100*row.enquiries/max}%`}}/>
            <span>{Number(row.start.slice(-2))}<small>{i===0||row.start.slice(5,7)!==buckets[i-1].start.slice(5,7)?date(row.start).split(' ')[1]:''}</small></span>
          </button>)}
        </div>
        <div className="chart-readout" aria-live="polite">{active?
          `${label(active)} · ${t('Orders','ඇණවුම්')} ${active.orders} · ${t('Enquiries','විමසීම්')} ${active.enquiries}`:
          t('Select a bar group to see dates and counts.','දින සහ ගණන් බලන්න තීරු කණ්ඩායමක් තෝරන්න.')}</div>
      </>}
  </section>;
}

export function AdminOverview({data,report,period,setPeriod,open,refresh,busy}:Props){
  const {t}=useLanguage();
  const {current,previous,days,statuses,topProducts}=report;
  const date=useReportDate();
  const cards=[
    {key:'value',label:t('Completed order value','සම්පූර්ණ කළ ඇණවුම්වල වටිනාකම'),icon:Wallet,view:{tab:'orders',range:true,status:'completed'}},
    {key:'orders',label:t('Orders received','ලැබුණු ඇණවුම්'),icon:ShoppingBag,view:{tab:'orders',range:true}},
    {key:'completed',label:t('Completed orders','සම්පූර්ණ කළ ඇණවුම්'),icon:CheckCircle2,view:{tab:'orders',range:true,status:'completed'}},
    {key:'enquiries',label:t('Enquiries received','ලැබුණු විමසීම්'),icon:Inbox,view:{tab:'enquiries',range:true}},
  ] as const;
  const states={pending:t('Pending','බලාපොරොත්තුවෙන්'),confirmed:t('Confirmed','තහවුරු කළ'),completed:t('Completed','සම්පූර්ණ කළ'),cancelled:t('Cancelled','අවලංගු කළ')};
  const tasks=[
    {label:t('New enquiries','අලුත් විමසීම්'),count:data.enquiries.filter(e=>!e.status||e.status==='new').length,view:{tab:'enquiries',newOnly:true}},
    {label:t('Pending orders','නව ඇණවුම්'),count:data.orders.filter(o=>o.status==='pending').length,view:{tab:'orders',status:'pending'}},
    {label:t('Confirmed orders','තහවුරු කළ ඇණවුම්'),count:data.orders.filter(o=>o.status==='confirmed').length,view:{tab:'orders',status:'confirmed'}},
    {label:t('Sold out in store','තොග අවසන් වූ දායකත්ව'),count:data.products.filter(p=>p.published&&!p.available).length,view:{tab:'products',soldOut:true}},
  ] as const;

  return <div className="overview">
    <div className="report-tools">
      <div className="range-switch" role="group" aria-label={t('Reporting period','වාර්තා කාලය')}>
        {([7,30,90] as const).map(n=><button key={n} aria-pressed={period===n} onClick={()=>setPeriod(n)}>{t(`${n} days`,`දින ${n}`)}</button>)}
      </div>
      <span className="report-date"><CalendarDays size={16}/>{date(days[0].date,true)} – {date(days[days.length-1].date,true)} · LK</span>
      <button className="admin-quiet" onClick={refresh} disabled={busy}><RefreshCw size={15}/>{busy?t('Refreshing…','යාවත්කාලීන කරමින්…'):t('Refresh','යාවත්කාලීන කරන්න')}</button>
      <button className="admin-quiet" onClick={()=>download(report)}><Download size={15}/>{t('Export CSV','CSV බාගන්න')}</button>
    </div>
    <div className="report-cards">
      {cards.map(({key,label,icon:Icon,view})=>{
        const diff=current[key]-previous[key];
        const format=(v:number)=>key==='value'?'LKR '+amount(v):String(v);
        return <button key={key} disabled={busy} onClick={()=>open(view)}>
          <span><Icon size={18}/>{label}<ArrowUpRight size={15}/></span>
          <strong>{format(current[key])}</strong>
          <small><b>{diff>0?'+':''}{format(diff)}</b> {t(`vs prior ${period} days`,`පෙර දින ${period}ට සාපේක්ෂව`)}</small>
        </button>;
      })}
    </div>
    <p className="report-note">{t('Grouped by date received. Values use the original order price and current status. See Subscriptions for payments received.','ලැබුණු දිනය අනුව වාර්තා කර ඇත. මුල් ඇණවුම් මිල සහ වත්මන් තත්ත්වය භාවිත කරයි. ලැබුණු ගෙවීම් සඳහා දායකත්ව බලන්න.')}</p>
    <div className="report-grid">
      <ActivityChart key={period} report={report}/>
      <section className="report-panel">
        <h2>{t('Order status','ඇණවුම් තත්ත්වය')}</h2>
        <div className="status-strip" aria-hidden="true">{orderStates.map(state=><i key={state} data-state={state} style={{flex:statuses[state]}}/>)}</div>
        {orderStates.map(state=><button className="report-row" key={state} disabled={busy} onClick={()=>open({tab:'orders',range:true,status:state})}>
          <i data-state={state}/>{states[state]}<b>{statuses[state]}</b><ArrowUpRight size={15}/>
        </button>)}
      </section>
      <section className="report-panel">
        <h2><Package size={18}/>{t('Top subscriptions','ඉහළම දායකත්ව')}</h2>
        <p className="report-note">{t('Ranked by completed order value','සම්පූර්ණ කළ ඇණවුම්වල වටිනාකම අනුව')}</p>
        {topProducts.length===0?<p className="report-empty">{t('No completed orders in this period.','මෙම කාලය තුළ සම්පූර්ණ කළ ඇණවුම් නැත.')}</p>:
          topProducts.map(item=><div key={item.id} className="report-row"><span>{item.name} × {item.units}</span><b>LKR {amount(item.value)}</b></div>)}
      </section>
      <section className="report-panel">
        <h2>{t('Needs attention','අවධානය අවශ්‍යයි')} <small>{t('All dates','සියලු දින')}</small></h2>
        {tasks.map(task=><button className="report-row" key={task.label} disabled={busy} onClick={()=>open(task.view)}>
          {task.label}<b>{task.count}</b><ArrowUpRight size={15}/>
        </button>)}
      </section>
    </div>
    <section className="report-panel catalogue-summary">
      <h2>{t('Catalogue & content','දායකත්ව සහ අන්තර්ගතය')} <small>{t('All dates','සියලු දින')}</small></h2>
      <div>
        <button className="report-row" disabled={busy} onClick={()=>open({tab:'products'})}>
          {t('Subscriptions','දායකත්ව')}<b>{data.products.length}</b><ArrowUpRight size={15}/>
        </button>
        {(['blog','project'] as const).map(kind=><button key={kind} className="report-row" disabled={busy} onClick={()=>open({tab:kind})}>
          {kind==='blog'?t('Published articles','පළ කළ ලිපි'):t('Published projects','පළ කළ ව්‍යාපෘති')}
          <b>{data.entries.filter(item=>item.kind===kind&&item.published).length}</b><ArrowUpRight size={15}/>
        </button>)}
      </div>
    </section>
  </div>;
}
