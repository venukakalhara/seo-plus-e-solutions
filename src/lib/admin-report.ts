import type { DashboardData, Order } from './store-types';

export type Period = 7 | 30 | 90;
export const orderStates = ['pending', 'confirmed', 'completed', 'cancelled'] as const;
const dayMs = 86400000;
const colomboDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit',
});

// Calendar days, including today. Compare with the preceding equal-length window.
function dayNumber(timestamp: string) {
  return Date.parse(colomboDate.format(new Date(timestamp))) / dayMs;
}

function totals() {
  return { orders: 0, enquiries: 0, completed: 0, value: 0 };
}

export function buildReport(data: DashboardData, asOf: string, period: Period) {
  const end = dayNumber(asOf);
  const start = end - period + 1;
  const current = totals();
  const previous = totals();
  const days = Array.from({length: period}, (_, i) => ({
    date: new Date((start+i)*dayMs).toISOString().slice(0,10), ...totals(),
  }));
  const statuses: Record<Order['status'], number> = {pending:0, confirmed:0, completed:0, cancelled:0};
  const products = new Map<string, {id:string; name:string; units:number; value:number}>();
  const orders: DashboardData['orders'] = [];
  const enquiries: DashboardData['enquiries'] = [];

  for (const order of data.orders) {
    const index = dayNumber(order.createdAt) - start;
    if (index < -period || index >= period) continue;
    const cents = Math.round(order.unitPrice * 100) * order.quantity;
    if (index >= 0) {
      orders.push(order);
      statuses[order.status]++;
      if (order.status === 'completed') {
        const item = products.get(order.productId) ?? {id:order.productId,name:order.productTitle,units:0,value:0};
        item.units += order.quantity;
        item.value += cents;
        products.set(item.id, item);
      }
    }
    for (const row of index < 0 ? [previous] : [current,days[index]]) {
      row.orders++;
      if (order.status === 'completed') {
        row.completed++;
        row.value += cents;
      }
    }
  }
  for (const item of data.enquiries) {
    const index = dayNumber(item.createdAt) - start;
    if (index < -period || index >= period) continue;
    if (index < 0) previous.enquiries++;
    else {
      enquiries.push(item);
      current.enquiries++;
      days[index].enquiries++;
    }
  }
  const size = period === 7 ? 1 : period === 30 ? 3 : 9;
  const buckets = [];
  for (let i=0; i<period; i+=size) {
    const group=days.slice(i,i+size);
    buckets.push({
      start:group[0].date, end:group[group.length-1].date,
      orders:group.reduce((sum,row)=>sum+row.orders,0),
      enquiries:group.reduce((sum,row)=>sum+row.enquiries,0),
    });
  }
  return {current, previous, days, buckets, statuses, orders, enquiries,
    topProducts:Array.from(products.values()).sort((a,b)=>b.value-a.value).slice(0,5)};
}

export type Report = ReturnType<typeof buildReport>;

export function reportCsv(days: Report['days']) {
  return ['Created date (Asia/Colombo),Orders,Enquiries,Completed orders,Completed order value (LKR)',
    ...days.map(row=>[row.date,row.orders,row.enquiries,row.completed,(row.value/100).toFixed(2)].join(',')),
  ].join('\r\n');
}
