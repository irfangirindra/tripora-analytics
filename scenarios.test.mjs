import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import * as R from './rules.mjs'
const db=new DatabaseSync((process.env.TRIPORA_DATA??'data')+'/hotels.sqlite',{readOnly:true})
function evidence(sql){assert.ok(db.prepare(sql).get(),sql)}
const first=R.midnight('2025-05-16',7),limit=R.deadline('2025-05-16',7)
const stock=()=>({sellable:1,allocated:0,held:0,consumed:0})
const charge={id:'A',currency:'IDR',amount:1300000}
const order=()=>({total:1300000,due:900})
const store=()=>{let n=0,m=0;return R.profiles(()=>++n,()=>++m)}
test('S01 invalid dates and occupancy',()=>{
 for(const [n,a] of [[0,2],[2,3],[31,1]])assert.equal(R.valid(first,first,n,a,7),false)
 assert.equal(R.valid(first+18*3600,first,1,1,7),false)
})
test('S02 second night unavailable across plans',()=>{
 const nights=[stock(),{...stock(),allocated:1}]
 for(const plan of ['Saver','Flex'])assert.equal(R.available(nights),false,plan)
})
test('S03 changed quote needs consent at expiry',()=>{
 assert.equal(R.refresh(600,{total:10,expires:600},11),'consent')
 assert.equal(R.refresh(600,{total:10,expires:600},10),'renew')
 evidence("select journey_id from events where name='quote_changed' except select journey_id from orders")
})
test('S04 equal-time requests compete for one shared allotment',()=>{
 const clock=R.clock(),nights=[stock(),stock()],winners=[]
 for(const policy of ['Saver','Flex'])clock.schedule(0,(t,id)=>{
   if(R.available(nights)){winners.push([policy,id]);for(const s of nights)s.held++}
 })
 clock.run(0)
 assert.deepEqual(winners,[['Saver',1]])
 assert.deepEqual(nights.map(s=>s.held),[1,1])
})
test('S05 challenge rotation and flow lockout',()=>{
 const flow=R.login(0)
 assert.equal(flow.resend(59),1);assert.equal(flow.resend(60),2)
 assert.equal(flow.verify(1,61),false);assert.equal(flow.verify(2,62),true)
 const failed=R.login(0)
 for(let i=0;i<3;i++)assert.equal(failed.verify(9,i),false)
 assert.equal(failed.verify(1,4),false)
})
test('S06 new session, same journey and conversion attribution',()=>{
 assert.ok(R.newSession(0,2100)&&R.liveDraft(0,2100))
 evidence('select * from journey_funnel join orders using(booking_id) where orders.origin_session_id<>submit_session_id and confirmed_at is not null and confirmed_in_session=0')
})
test('S07 draft expiration is exclusive',()=>{
 assert.ok(R.liveDraft(0,86399));assert.ok(!R.liveDraft(0,86400))
})
test('S08 exact payment deadline expires before callback',()=>{
 const c=R.clock(),seq=[]
 c.schedule(900,t=>seq.push(R.funding(order(),charge,t,new Set())))
 c.schedule(900,()=>seq.push('expired'),0);c.run(900)
 assert.deepEqual(seq,['expired','late'])
 evidence("select * from captures join payment_attempts using(attempt_id) join orders using(booking_id) join refunds using(capture_id) where orders.status='expired' and decision='late' and refunds.status='settled'")
})
test('S09 supplier boundary and Saver refund',()=>{
 assert.equal(R.supplier(300,420,true),'fulfillment_failed')
 assert.equal(R.supplier(300,419,true),'confirmed')
 evidence("select * from orders join booking_transitions using(booking_id) where policy='Saver' and reason='timeout' and booking_id not in (select booking_id from vouchers)")
})
test('S10 provider replay versus extra charge',()=>{
 const o=order(),seen=new Set()
 const decisions=['A','A','A','A','B'].map(id=>R.funding(o,{...charge,id},1,seen))
 assert.deepEqual(decisions,['funded','replay','replay','replay','extra'])
 assert.equal(seen.size,2)
})
test('S11 cancellation commit rechecks deadline',()=>{
 assert.ok(R.cancelOK('Flex',limit,limit-60));assert.ok(!R.cancelOK('Flex',limit,limit))
 assert.ok(!R.cancelOK('Saver',limit,limit-60))
})
test('S12 cancelled GMV survives retry and cash settles once',()=>{
 evidence(`select r.refund_id from confirmed_orders o join payment_attempts a using(booking_id)
 join captures using(attempt_id) join refunds r using(capture_id)
 join refund_transitions f using(refund_id) join refund_transitions s using(refund_id)
 join cash_movements m using(capture_id)
 where o.status='cancelled' and f.status='failed' and s.status='settled' and f.at<s.at
 and m.at=s.at and m.amount_idr=-o.total_idr`)
})
test('S13 Bali local cutoff',()=>{
 const t=R.midnight('2025-05-15',7)+13*3600+900
 assert.ok(!R.cancelOK('Flex',R.deadline('2025-05-16',8),t))
})
test('S14 missing property evidence versus no-show',()=>{
 assert.equal(R.arrivalState(null),'confirmed');assert.equal(R.arrivalState('no_show'),'no_show')
 for(const status of ['confirmed','no_show'])evidence("select * from orders where status='"+status+"' and booking_id not in (select booking_id from messages where purpose='review')")
})
test('S15 early review suppresses reminder and duplicate',()=>{
 assert.ok(R.canReview(0,23*3600,false));assert.ok(!R.canReview(0,86400,true))
 assert.ok(!R.remind(0,86400,true,'push'))
})
test('S16 exactly fourteen days is mature but closed',()=>{
 assert.ok(!R.canReview(0,14*86400,false));assert.ok(R.canReview(0,14*86400-1,false))
})
test('S17 failed email preserves usable voucher',()=>{
 evidence("select * from confirmed_orders join messages using(booking_id) join message_events m using(message_id) join vouchers using(booking_id) where purpose='voucher' and m.status='failed' and voided_at is null")
})
test('S18 repeat guest across sessions',()=>{
 const get=store()
 assert.equal(get(' Ayu@example.com ',1),get('ayu@example.com',2))
 evidence("select profile_id from orders join users using(profile_id) where checkout_type='guest' and is_registered=0 group by profile_id having count(distinct origin_session_id)>1")
})
test('S19 simultaneous captures share profile',()=>{
 const get=store(),c=R.clock(),ids=[]
 for(let i=0;i<2;i++)c.schedule(2,t=>ids.push(get('same',t).id))
 c.run(2);assert.deepEqual(ids,[1,1])
})
test('S20 unpaid guest never receives a profile',()=>{
 evidence("select * from orders join payment_attempts using(booking_id) join captures using(attempt_id) where checkout_type='guest' and status='expired' and profile_id is null and decision='late'")
})
test('S21 guest registration preserves original identity and order',()=>{
 const get=store(),p=get('a',0),old=R.snapshot(p)
 const member=get('a',1,true)
 assert.equal(p,member);assert.equal(old.account,null);assert.equal(R.snapshot(member).profile,p.id)
 evidence("select * from users where profile_creation_source='guest_purchase' and registered_at>created_at")
})
test('S22 known address grants no login or cross-booking access',()=>{
 const get=store(),member=get('a',0,true)
 assert.equal(get('a',1),member)
 assert.ok(!R.access(null,null,1,2));assert.ok(R.access(null,null,1,1))
 evidence("select * from orders o join users u using(profile_id) where o.account_id is null and u.registered_at<o.submitted_at")
})
test('S23 distinct aliases stay distinct on one device',()=>{
 const get=store()
 assert.equal(new Set(['a.b','ab','ab+tag'].map(k=>get(k+'@example.com',1).id)).size,3)
})
test('S24 later login cannot rewrite guest snapshot',()=>{
 const get=store(),snap=R.snapshot(null),signed=get('member',1,true)
 assert.equal(snap.account,null);assert.notEqual(get('contact',2).id,signed.id)
})
test('S25 authenticated order with alternate voucher contact',()=>{
 evidence("select * from orders o join users u using(profile_id) where is_logged_in and contact_email_key<>email_key and o.account_id=u.account_id")
})
