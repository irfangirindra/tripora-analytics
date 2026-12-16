const assert = require('node:assert/strict')
const page = require('node:fs').readFileSync(__dirname + '/../docs/offline.html', 'utf8')
const db = JSON.parse(page.split('type="application/json">')[1].split('</script>')[0])
const ask = require('node:vm').runInNewContext(page.split('<script>')[1].split('const db=JSON.parse')[0] + '\nask')

// Reference rows from warehouse/semantic/query.py --period month.
const cases = [
  ['Berapa konversi booking Februari 2027?', 'booking_conversion', [2], 'total', 'all', [[722,1540]]],
  ['Booking conversion February', 'booking_conversion', [2], 'total', 'all', [[722,1540]]],
  ['$payment_success by method February', 'payment_success', [2], 'total', 'method', [[441,495,'card'],[299,479,'virtual_account']]],
  ['$confirmed_gmv_idr March', 'confirmed_gmv_idr', [3], 'total', 'all', [[1870424900,null]]],
  ['GMV Maret', 'confirmed_gmv_idr', [3], 'total', 'all', [[1870424900,null]]],
  ['$repeat30_rate per bulan', 'repeat30_rate', [], 'month', 'all', [[136,683],[98,557],[1,24]]],
  ['$booking_conversion per bulan', 'booking_conversion', [], 'month', 'all', [[776,1498],[722,1540],[818,1653]]]
]
for (const [prompt,metric,months,grain,dimension,expected] of cases) {
  const {name,selected,period,by,rows} = ask(db,prompt)
  console.log(JSON.stringify({prompt,name,selected,period,by,rows}))
  assert.deepEqual([name,[...selected],period,by],[metric,months,grain,dimension])
  assert.equal(rows.length,expected.length)
  expected.forEach(([n,d,key],i)=>{
    const row = key ? rows.find(r=>r.segment===key) : rows[i]
    assert.deepEqual([row.n,row.d,row.value],[n,d,d===null?n:n/d])
    if(grain==='month') assert.equal(row.period,'2027-0'+(i+1))
  })
}
for (const [prompt,reason] of [
  ['Booking conversion per kota', /supported breakdown/],
  ['GMV April 2027', /January.March/],
  ['Show customer emails', /personal records/]
]) {
  assert.throws(()=>ask(db,prompt),reason)
  console.log('Rejected',prompt)
}

// Verify weekly platform components against the ungrouped Q1 baseline.
for(const metric of ['booking_conversion','payment_success','zero_result_rate','confirmed_gmv_idr']){
 const split=ask(db,'Grafik $'+metric+' mingguan per interface')
 const whole=ask(db,'$'+metric+' weekly')
 assert.equal(split.by,'platform')
 assert.equal(whole.rows.length,14)
 for(const r of whole.rows){
   const group=split.rows.filter(v=>v.period===r.period)
   assert.equal(group.reduce((t,v)=>t+v.n,0),r.n)
   if(r.d!==null)assert.equal(group.reduce((t,v)=>t+v.d,0),r.d)
 }
}
console.log('Weekly platform checks passed')

