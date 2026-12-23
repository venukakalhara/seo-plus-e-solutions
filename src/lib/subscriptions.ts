import type { Order } from './store-types';

export const states=['active','expiring','expired','scheduled','setup','cancelled'] as const;
export type SubscriptionState=typeof states[number];

export function addDays(date:string, days:number) {
  return new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10);
}

export function stateOf(order:Order,today:string):SubscriptionState {
  if(order.status==='cancelled')return 'cancelled';
  if(!order.terms?.length)return 'setup';
  if(order.terms[order.terms.length-1].end<today)return 'expired';
  if(!order.terms.some(term=>term.start<=today&&today<=term.end))return 'scheduled';
  return order.terms[order.terms.length-1].end<=addDays(today,7)?'expiring':'active';
}

export function monthlyPayments(orders:Order[],month:string){
  return orders.reduce((sum,order)=>sum+(order.terms??[]).reduce((total,term)=>
    total+(term.paidOn?.slice(0,7)===month?term.amount:0),0),0);
}
