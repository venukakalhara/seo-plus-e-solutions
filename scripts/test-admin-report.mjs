import assert from 'node:assert/strict';
import { buildReport, reportCsv } from '../src/lib/admin-report.ts';

const asOf='2026-12-23T04:00:00Z';
const base={productId:'a',productTitle:'Example',quantity:3,unitPrice:19.99,customer:'Private',status:'completed'};
const data={
  orders:[
    {...base,createdAt:'2026-12-16T18:30:00Z'}, // Midnight, 17 Dec in Colombo
    {...base,createdAt:'2026-12-16T18:29:59Z'},
    {...base,createdAt:asOf,status:'cancelled'},
    {...base,createdAt:asOf,status:'pending'},
    {...base,createdAt:asOf,status:'confirmed'},
    {...base,createdAt:asOf,quantity:1,unitPrice:9.99},
  ],
  enquiries:[{createdAt:asOf,email:'private@example.com'},{createdAt:'2026-12-11T00:00:00Z'}],
};
const report=buildReport(data,asOf,7);
assert.equal(report.days[0].date,'2026-12-17');
assert.deepEqual(report.current,{orders:5,completed:2,value:6996,enquiries:1});
assert.deepEqual(report.previous,{orders:1,completed:1,value:5997,enquiries:1});
assert.deepEqual(report.statuses,{completed:2,confirmed:1,pending:1,cancelled:1});
assert.deepEqual(report.topProducts,[{id:'a',name:'Example',units:4,value:6996}]);
assert.equal(report.buckets[6].orders,4);
const csv=reportCsv(report.days);
assert.equal(csv.split('\r\n').length,8);
assert.ok(csv.includes('2026-12-17,1,0,1,59.97'));
assert.doesNotMatch(csv,/private|example/i);
for(const period of [30,90]){
  const result=buildReport(data,asOf,period);
  assert.equal(result.days.length,period);
  assert.equal(result.buckets.length,10);
  assert.equal(result.buckets.reduce((n,row)=>n+row.orders,0),6);
  assert.equal(result.current.enquiries,2);
}
assert.equal(buildReport({orders:[],enquiries:[]},asOf,7).current.value,0);
console.log('PASS: calendar boundaries, comparisons, historical prices, statuses, chart totals and CSV.');
