import { alertStatement, expiryStatements, notificationSummary } from './notifications';
import { enquiryStatuses, type EnquiryRecord } from './store-types';
import { normalizeMobile } from './phone';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import type { Product, Entry, Order, SubscriptionTerm, BillingDocument, DashboardData } from './store-types';
import { getDatabase, type SqlValue } from './database-client.mjs';
export function db(){return {
 prepare(sql:string){return {
  async all(...args:SqlValue[]){return (await (await getDatabase()).execute({sql,args})).rows;},
  async get(...args:SqlValue[]){return (await (await getDatabase()).execute({sql,args})).rows[0];},
  async run(...args:SqlValue[]){return (await getDatabase()).execute({sql,args});},
 };},
 async exec(sql:string){for(const statement of sql.split(';').filter(s=>s.trim()))await (await getDatabase()).execute(statement);},
};}

type RecordKind = 'product' | 'entry' | 'order' | 'enquiry' | 'billing';
export async function records<T>(kind: RecordKind): Promise<T[]> {
  return (await db().prepare('SELECT value FROM records WHERE kind=? ORDER BY rowid DESC').all(kind)).map(row => JSON.parse(String(row.value)) as T);
}
export async function record<T>(kind: RecordKind, id: string): Promise<T | undefined> {
  const row = await db().prepare('SELECT value FROM records WHERE kind=? AND id=?').get(kind, id);
  return row ? JSON.parse(String(row.value)) as T : undefined;
}
async function save(kind: RecordKind, value: { id: string }) {
  await db().prepare('INSERT INTO records(id,kind,value) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value WHERE records.kind=excluded.kind')
    .run(value.id, kind, JSON.stringify(value));
}
function text(value: unknown, label: string, max: number, required = true): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error(`${label} is required and must be under ${max} characters.`);
  return value.trim();
}
function boolean(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new Error('Invalid visibility or availability.');
  return value;
}
function number(value: unknown, label: string, max: number, integer = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max || (integer && !Number.isInteger(value))) throw new Error(`Invalid ${label}.`);
  return value;
}
async function identity(kind: RecordKind, input: Record<string, unknown>) {
  if (!input.id) return randomUUID();
  const id = text(input.id, 'ID', 80);
  if (!await record(kind, id)) throw new Error('Record not found. Refresh and try again.');
  return id;
}
export async function saveProduct(input: Record<string, unknown>): Promise<Product> {
  const product: Product = {
    id: await identity('product', input),
    title: text(input.title, 'English product name', 160), titleSi: text(input.titleSi, 'Sinhala product name', 200),
    description: text(input.description, 'English description', 3000), descriptionSi: text(input.descriptionSi, 'Sinhala description', 4000),
    category: text(input.category, 'Category', 80), duration: text(input.duration, 'Subscription duration', 100),
    durationSi: text(input.durationSi, 'Sinhala duration', 100),
    price: Math.round(number(input.price, 'price', 100000000) * 100) / 100,
    available: boolean(input.available), published: boolean(input.published), updatedAt: new Date().toISOString(),
  };
  await save('product', product); return product;
}
export async function saveEntry(input: Record<string, unknown>): Promise<Entry> {
  if (input.kind !== 'blog' && input.kind !== 'project') throw new Error('Choose blog or project.');
  const entry: Entry = {
    id: await identity('entry', input), kind: input.kind,
    title: text(input.title, 'English title', 200), titleSi: text(input.titleSi, 'Sinhala title', 240),
    summary: text(input.summary, 'English summary', 1000), summarySi: text(input.summarySi, 'Sinhala summary', 1500),
    body: text(input.body, 'English content', 20000), bodySi: text(input.bodySi, 'Sinhala content', 25000),
    published: boolean(input.published), updatedAt: new Date().toISOString(),
  };
  await save('entry', entry); return entry;
}
export async function saveOrder(input: Record<string, unknown>, persist=true): Promise<Order> {
  const id = await identity('order', input);
  const existing = await record<Order>('order', id);
  const product = await record<Product>('product', text(input.productId, 'Product', 80));
  if (!product) throw new Error('Choose an existing product.');
  if (typeof input.status!=='string'||!['pending', 'confirmed', 'completed', 'cancelled'].includes(input.status)) throw new Error('Invalid order status.');
  const quantity = number(input.quantity, 'quantity', 1000, true);
  if (quantity < 1) throw new Error('Quantity must be at least one.');
  const sameProduct = existing?.productId === product.id;
  const expiresOn = input.expiresOn===undefined?existing?.expiresOn:input.expiresOn;
  if(expiresOn!==undefined && expiresOn!=='') calendarDate(expiresOn);
  if(existing?.terms?.length && (!sameProduct || quantity!==existing.quantity || expiresOn!==existing.expiresOn))
    throw new Error('This order has a subscription. Manage dates in Subscriptions. Product and quantity are fixed.');
  if(existing?.terms?.length && input.status==='pending')throw new Error('An active subscription cannot be returned to pending.');
  if(existing?.terms?.length && input.revision!==existing.revision)throw new Error('Order changed. Refresh before editing.');
  const order: Order = {
    terms:existing?.terms, revision:(existing?.revision??0)+1,
    expiresOn:expiresOn as string|undefined,
    id, productId: product.id, productTitle: sameProduct ? existing.productTitle : product.title,
    customer: text(input.customer, 'Customer name', 160), phone: text(input.phone, 'Customer contact', 100),
    quantity, unitPrice: sameProduct ? existing.unitPrice : product.price,
    duration: sameProduct ? existing.duration : product.duration,
    status: input.status as Order['status'], notes: text(input.notes, 'Notes', 2000, false),
    createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  if(persist)await writeOrder(order,existing);
  return order;
}

async function writeOrder(order:Order, previous?:Order) {
  const snapshot=JSON.stringify(order);
  const [saved]=await (await getDatabase()).batch([
    previous ? {
      sql:"UPDATE records SET value=? WHERE id=? AND kind='order' AND value=? RETURNING id",
      args:[snapshot,order.id,JSON.stringify(previous)],
    } : {
      sql:"INSERT INTO records(id,kind,value) VALUES(?,'order',?) RETURNING id",
      args:[order.id,snapshot],
    },
    ...expiryStatements(order,snapshot),
  ]);
  if(!saved.rows.length)throw new Error('Order changed. Refresh and try again.');
}

export async function saveSubscription(input:Record<string,unknown>) {
  const order=await record<Order>('order',text(input.id,'Order',80));
  if(!order)throw new Error('Order not found.');
  if((order.revision??0)!==input.revision)throw new Error('Order changed. Refresh and try again.');
  const terms=[...(order.terms??[])];
  const latest=terms[terms.length-1];
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Colombo'}).format(new Date());
  const paidOn=input.paidOn===null?null:calendarDate(input.paidOn);
  if(paidOn && paidOn>today)throw new Error('Payment dates cannot be in the future.');
  if(input.action==='payment'){
    const index=number(input.index,'period',terms.length-1,true);
    if(!terms[index])throw new Error('Period not found.');
    terms[index]={...terms[index],paidOn};
  }else{
    if(!['confirmed','completed'].includes(order.status))throw new Error('Confirm this order first.');
    const term:SubscriptionTerm={
      start:calendarDate(input.start),end:calendarDate(input.end),paidOn,
      amount:number(input.amount,'term amount',10000000000000,true),
    };
    if(term.end>'9999-12-30')throw new Error('Invalid expiry date.');
    if(term.start>term.end)throw new Error('Expiry cannot precede the start date.');
    if(input.action==='edit' && latest){
      const previous=terms[terms.length-2];
      if(previous && term.start<=previous.end)throw new Error('Subscription periods cannot overlap.');
      terms[terms.length-1]=term;
    }else if((input.action==='activate'&&!latest)||(input.action==='renew'&&latest)){
      if(latest && term.start<=latest.end)throw new Error('Renewal must start after the last expiry.');
      terms.push(term);
    }else throw new Error('Invalid subscription action.');
  }
  await writeOrder({...order,terms,expiresOn:terms[terms.length-1].end,
    revision:(order.revision??0)+1,updatedAt:new Date().toISOString()},order);
}

export async function dashboard(): Promise<DashboardData> {
  return { documents:await records<BillingDocument>('billing'),notifications:await notificationSummary(), products: await records<Product>('product'), entries: await records<Entry>('entry'), orders: await records<Order>('order'), enquiries: await records('enquiry') };
}

export async function updateEnquiry(input: Record<string, unknown>) {
  const id = text(input.id, 'Enquiry reference', 80);
  const status = enquiryStatuses.find(item => item === input.status);
  if (!status) throw new Error('Invalid enquiry status.');
  const notes = text(input.notes, 'Private notes', 4000, false);
  const row = await db().prepare("SELECT value FROM records WHERE kind='enquiry' AND id=?").get(id);
  if (!row) throw new Error('Enquiry not found.');
  const original = String(row.value);
  const enquiry: EnquiryRecord = JSON.parse(original);
  const revision = enquiry.revision ?? 0;
  const conflict = 'This enquiry changed. Copy your notes, then refresh the records before editing again.';
  if (input.revision !== revision) throw new Error(conflict);
  // Only the follow-up fields are editable. Guard against a second save between read and write.
  const next = { ...enquiry, status, notes, updatedAt: new Date().toISOString(), revision: revision + 1 };
  const updated = await db().prepare("UPDATE records SET value=? WHERE kind='enquiry' AND id=? AND value=? RETURNING id")
    .get(JSON.stringify(next), id, original);
  if (!updated) throw new Error(conflict);
}

export async function createEnquiry(input: Record<string, unknown>) {
  const email = text(input.email, 'Email', 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  const phone=normalizeMobile(input.phone,input.phoneCountry);
  const value = { id: randomUUID(), name: text(input.name, 'Name', 100), email, phone,
    service: text(input.service, 'Service', 160), message: text(input.message, 'Message', 4000), createdAt: new Date().toISOString() };
  if (value.message.length < 15) throw new Error('Please provide at least 15 characters about your project.');
  await (await getDatabase()).batch([
    {sql:"INSERT INTO records(id,kind,value) VALUES(?,'enquiry',?)",args:[value.id,JSON.stringify(value)]},
    alertStatement('enquiry',value.id),
  ]);
  return { reference: value.id };
}

export async function createPublicOrder(input: Record<string, unknown>) {
  const product = await record<Product>('product', text(input.productId, 'Product', 80));
  if (!product?.published || !product.available) throw new Error('This subscription is not available.');
  const order = await saveOrder({ productId: product.id, customer: input.customer, phone: input.phone, quantity: input.quantity, status: 'pending', notes: '' },false);
  const code = randomBytes(24).toString('hex');
  await (await getDatabase()).batch([
    {sql:'INSERT INTO records(id,kind,value) VALUES(?,?,?)',args:[order.id,'order',JSON.stringify(order)]},
    alertStatement('order',order.id),
    {sql:'INSERT INTO order_tracking(token,order_id) VALUES(?,?)',args:[createHash('sha256').update(code).digest('hex'),order.id]},
  ]);
  return { reference: order.id, code, total: order.unitPrice * order.quantity };
}

export async function trackOrder(code: unknown) {
  if (typeof code !== 'string' || !/^[a-f0-9]{48}$/.test(code)) return null;
  const row = await db().prepare('SELECT order_id FROM order_tracking WHERE token=?').get(createHash('sha256').update(code).digest('hex'));
  const order = row && await record<Order>('order', String(row.order_id));
  return order ? { reference: order.id, product: order.productTitle, quantity: order.quantity, total: order.unitPrice * order.quantity, status: order.status, updatedAt: order.updatedAt } : null;
}

function calendarDate(input:unknown) {
  const date=text(input,'Date',10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)
    throw new Error('Please enter a valid date.');
  return date;
}

export async function issueDocument(input:Record<string,unknown>) {
  if(input.kind!=='invoice'&&input.kind!=='quotation')throw new Error('Invalid document type.');
  if(!Array.isArray(input.items)||!input.items.length||input.items.length>25)throw new Error('Enter 1 to 25 line items.');
  const items=input.items.map(item=>({
    description:text(item.description,'Description',240),
    quantity:number(item.quantity,'quantity',1000,true),
    rate:number(item.rate,'rate in cents',10000000000,true),
  }));
  const total=items.reduce((sum,item)=>sum+item.quantity*item.rate,0);
  if(items.some(item=>!item.quantity)||!total)throw new Error('Check quantities and unit prices.');
  const issued=calendarDate(input.issued),until=calendarDate(input.until);
  if(until<issued)throw new Error('End date must be on or after the issue date.');
  const doc:BillingDocument={
    id:(input.kind==='invoice'?'INV':'QUO')+'-'+issued.replaceAll('-','')+'-'+randomUUID().slice(0,8).toUpperCase(),
    kind:input.kind,issued,until,items,customer:text(input.customer,'Customer',160),
    contact:text(input.contact,'Contact',254,false),source:text(input.source,'Source',80,false),
    discount:number(input.discount,'discount',total,true),notes:text(input.notes,'Notes',1500,false),
  };
  await db().prepare("INSERT INTO records(id,kind,value) VALUES(?,'billing',?)").run(doc.id,JSON.stringify(doc));
  return doc.id;
}
