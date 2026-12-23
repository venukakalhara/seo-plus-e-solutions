'use client';

import { ArrowUpRight, Inbox } from 'lucide-react';
import { enquiryStatuses, type EnquiryRecord, type EnquiryStatus } from '@/lib/store-types';
import { useLanguage } from './language';

const labels = {
  new: ['New', 'අලුත්'],
  contacted: ['Contacted', 'සම්බන්ධ වුණා'],
  quoted: ['Quote sent', 'මිල ගණන් යැව්වා'],
  closed: ['Closed', 'අවසන්'],
} as const;

type InboxProps = {
  records: EnquiryRecord[];
  query: string;
  filter: EnquiryStatus | 'all';
  onFilter: (status: EnquiryStatus | 'all') => void;
  onClear: () => void;
  onEdit: (record: EnquiryRecord) => void;
  busy: boolean;
};

function Contact({record}: {record: EnquiryRecord}) {
  return <div className="inbox-contact">
    <strong>{record.name}</strong>
    <a href={`mailto:${record.email}`}>{record.email}</a>
    {record.phone && <a href={`tel:${record.phone}`}>{record.phone}</a>}
  </div>;
}

export function EnquiryInbox({records, query, filter, onFilter, onClear, onEdit, busy}: InboxProps) {
  const {t} = useLanguage();
  const term = query.trim().toLowerCase();
  const matches = records.filter(item => [
    item.id, item.name, item.email, item.phone, item.service, item.message, item.notes,
  ].join(' ').toLowerCase().includes(term));
  const visible = matches.filter(item => filter === 'all' || (item.status ?? 'new') === filter);
  const date = new Intl.DateTimeFormat(t('en-LK','si-LK'), {dateStyle:'medium',timeStyle:'short'});
  return <section aria-label={t('Enquiries','විමසීම්')}>
    <div className="inbox-filters" role="group" aria-label={t('Filter by status','තත්ත්වය අනුව තෝරන්න')}>
      {(['all', ...enquiryStatuses] as const).map(status =>
        <button key={status} aria-pressed={filter===status} onClick={()=>onFilter(status)}>
          {status==='all' ? t('All','සියල්ල') : t(labels[status][0],labels[status][1])}
          <span>{status==='all' ? matches.length : matches.filter(item=>(item.status??'new')===status).length}</span>
        </button>)}
    </div>
    {!visible.length && <div className="inbox-empty" role="status">
      <Inbox aria-hidden="true"/>
      {records.length ? t('No enquiries match these filters.','මෙම තේරීමට ගැළපෙන විමසීම් නැත.') :
        t('New website enquiries will appear here.','වෙබ් අඩවියෙන් ලැබෙන විමසීම් මෙහි දිස් වේ.')}
      {!!records.length && <button className="admin-quiet" onClick={onClear}>{t('Clear filters','පෙරහන් ඉවත් කරන්න')}</button>}
    </div>}
    <div className="inbox-list">
      {visible.map(item=>{
        const status=item.status??'new';
        return <article className="inbox-row" key={item.id}>
          <Contact record={item}/>
          <div className="inbox-message">
            <h3>{item.service}</h3>
            <p>{item.message}</p>
          </div>
          <div className="inbox-state">
            <span data-status={status}>{t(labels[status][0],labels[status][1])}</span>
            <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
          </div>
          <button className="admin-quiet" disabled={busy} onClick={()=>onEdit(item)}
            aria-label={t(`Review enquiry from ${item.name}`,`${item.name} එවූ විමසීම බලන්න`)}>
            {t('Review','බලන්න')}<ArrowUpRight size={16} aria-hidden="true"/>
          </button>
        </article>;
      })}
    </div>
  </section>;
}

export function EnquiryEditor({record}: {record: EnquiryRecord}) {
  const {t} = useLanguage();
  return <>
    <div className="enquiry-original">
      <Contact record={record}/>
      <h3>{record.service}</h3>
      <p>{record.message}</p>
      <small>{t('Reference','යොමුව')} · {record.id}</small>
      {record.updatedAt && <small>{t('Last updated','අවසන් යාවත්කාලීනය')} · {new Date(record.updatedAt).toLocaleString(t('en-LK','si-LK'))}</small>}
    </div>
    <label>{t('Follow-up status','විමසීමේ තත්ත්වය')}
      <select name="status" defaultValue={record.status??'new'}>
        {enquiryStatuses.map(status=><option key={status} value={status}>{t(labels[status][0],labels[status][1])}</option>)}
      </select>
    </label>
    <label>{t('Private notes · visible to admins only','පෞද්ගලික සටහන් · පරිපාලකයන්ට පමණි')}
      <textarea name="notes" maxLength={4000} rows={5} defaultValue={record.notes??''}
        placeholder={t('Next steps, agreed scope or follow-up date…','ඊළඟ පියවර, එකඟ වූ වැඩ හෝ නැවත අමතන දිනය…')}/>
    </label>
    <p className="admin-hint">{t('Saving updates this record only. No message is sent to the customer.','සුරැකීමෙන් වාර්තාව පමණක් යාවත්කාලීන වේ. පාරිභෝගිකයාට පණිවිඩයක් යැවෙන්නේ නැත.')}</p>
  </>;
}
