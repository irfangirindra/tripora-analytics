import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const dirs=process.argv.slice(2)
if(!dirs.length)dirs.push('data')
for(const dir of dirs){
 const db=new DatabaseSync(dir+'/hotels.sqlite',{readOnly:true})
 db.prepare('ATTACH ? AS diag').run(dir+'/diagnostics.sqlite')
 const all=q=>db.prepare(q).all()
 const one=q=>Object.values(all(q)[0])[0]
 const errors=[]
 function check(label,q){
   const rows=all('SELECT * FROM ('+q+') LIMIT 2')
   if(rows.length)errors.push([label,rows])
 }
 assert.equal(one('PRAGMA integrity_check'),'ok')
 assert.equal(one('PRAGMA diag.integrity_check'),'ok')
 assert.equal(all('PRAGMA foreign_key_check').length,0)
 assert.equal(one('select count(*) from diag.visitors'),10000)
 const tables=all("select name from sqlite_master where type='table'")
 assert.equal(tables.length,26)
 assert.equal(one("select count(*) from sqlite_master where type='view'"),4)
 for(const {name} of tables)assert.ok(one('select count(*) from '+name)>0,name)
 const days=all(readFileSync(new URL('metrics.sql',import.meta.url),'utf8'))
 assert.equal(days.length,90)
 assert.equal(new Set(days.map(row=>row.d)).size,90)
 for(const metric of ['rendered','submitted','funded','confirmed','attempts','confirmed_gmv_idr','net_cash_idr']){
   const [table,date,value]={
     rendered:['journeys','first_render_at','count(*)'],
     submitted:['journey_funnel','first_render_at','count(submitted_at)'],
     funded:['journey_funnel','first_render_at','count(funded_at)'],
     confirmed:['journey_funnel','first_render_at','count(confirmed_at)'],
     attempts:['payment_attempts','started_at','count(*)'],
     confirmed_gmv_idr:['confirmed_orders','confirmed_at','sum(total_idr)'],
     net_cash_idr:['cash_movements','at','sum(amount_idr)']
   }[metric]
   assert.equal(days.reduce((total,row)=>total+(row[metric]??0),0),
     one(`select ${value} from ${table},runs where ${date}>=start_at and ${date}<end_at`),metric)
 }
 assert.equal(one('select count(distinct anonymous_id) from sessions'),10000)
 check('visitor window',`select * from visitors,runs where first_at<start_at or first_at>=end_at`)
 check('visits',`select visitor from visits group by visitor having count(*)>6 or min(visit)<>1 or max(visit)<>count(*)`)
 check('coverage',`select * from visitors left join visits using(visitor) left join sessions using(session_id) where visit is null or (visit=1 and visitors.first_at<>sessions.first_at)`)
 check('session bounds',`select session_id from events join sessions using(session_id) where source='client' group by session_id having min(occurred_at)<>first_at or max(occurred_at)<>last_at`)
 check('session gaps',`select * from (select event_id,session_id,lag(session_id) over w as prev,unixepoch(occurred_at)-lag(unixepoch(occurred_at)) over w as gap from events where source='client' window w as (partition by anonymous_id order by event_id)) where gap<0 or (gap>=1800)<>(session_id<>prev)`)
 check('event identity',`select event_id from events e join sessions s using(session_id) where e.anonymous_id<>s.anonymous_id or e.channel<>s.channel or e.platform<>s.platform or e.version<>s.version or (e.account_id is not null and e.account_id is not s.account_id) or e.ingested_at<e.occurred_at or context like '%@%'`)
 check('login',`select * from login_flows where requested_at is null or delivered_at<requested_at or (verified_at is null)=(rejection is null) or unixepoch(verified_at)-unixepoch(requested_at)>=300`)
 check('search',`select s.search_id from searches s left join searches p on p.search_id=s.parent_search_id where s.adults not in (1,2) or julianday(s.departure)-julianday(s.arrival) not between 1 and 30 or (s.error is null)=(s.result_count is null) or p.result_count<>0 or p.session_id<>s.session_id`)
 check('render evidence',`select j.journey_id from journeys j left join events e on e.journey_id=j.journey_id and name='booking_form_rendered' and occurred_at=first_render_at and session_id=origin_session_id where e.event_id is null`)
 check('booking identity',`select booking_id from orders o join journeys j using(journey_id) left join users u on u.profile_id=o.profile_id where
 o.origin_session_id<>j.origin_session_id or unixepoch(submitted_at)-unixepoch(first_render_at) not between 0 and 86399 or (o.is_logged_in=1)<>(checkout_type='authenticated')
 or (o.is_logged_in and (o.account_id is not u.account_id or registered_at>submitted_at))
 or (not o.is_logged_in and ((o.profile_id is null)<>(status='expired') or email_key<>contact_email_key))
 or unixepoch(payment_deadline)-unixepoch(submitted_at)<>900`)
 check('profile origin',`select u.profile_id from users u left join accounts a using(account_id) left join (select profile_id,min(effective_at) first_paid from orders o join booking_transitions t using(booking_id) where checkout_type='guest' and t.status='confirming' group by profile_id) g on g.profile_id=u.profile_id where
 (u.profile_creation_source='guest_purchase' and u.created_at is not first_paid) or (u.profile_creation_source='registration' and u.created_at is not registered_at) or u.registered_at is not verified_at or u.created_at>registered_at or a.profile_id<>u.profile_id`)
 check('quote pricing',`select quote_id from quotes q join quote_nights n using(quote_id) join searches s using(search_id) group by quote_id having sum(n.base_idr)<>q.base_idr or q.tax_idr*10<>q.base_idr or q.fee_idr<>35000 or q.total_idr<>q.base_idr+tax_idr+fee_idr or count(*)<>julianday(departure)-julianday(arrival) or min(night)<>arrival or max(night)<>date(departure,'-1 day') or unixepoch(expires_at)-unixepoch(issued_at)<>600`)
 check('frozen terms',`select booking_id from orders o join quotes q using(quote_id) join rate_plans p using(rate_plan_id) left join journey_quotes jq on jq.quote_id=q.quote_id and jq.journey_id=o.journey_id where jq.journey_id is null or o.total_idr<>q.total_idr or o.base_idr<>q.base_idr or o.tax_idr<>q.tax_idr or o.fee_idr<>q.fee_idr or o.policy<>p.policy or o.cancel_before is not q.cancel_before or o.submitted_at>=q.expires_at or o.submitted_at<q.issued_at`)
 check('night allocation',`select booking_id from orders o join quotes q using(quote_id) join rate_plans p using(rate_plan_id) join quote_nights n using(quote_id) left join booking_nights b using(booking_id,night) where b.base_idr is not n.base_idr or p.room_type_id is not b.room_type_id or (status in ('cancelled','expired','fulfillment_failed') and state<>'released') or (status='completed' and state<>'consumed') or (status='confirmed' and state<>'allocated')`)
 check('stock totals',`select room_type_id,night from inventory_nights i left join booking_nights using(room_type_id,night) group by room_type_id,night having held<>count(*) filter(where state='held') or allocated<>count(*) filter(where state='allocated') or consumed<>count(*) filter(where state='consumed')`)
 check('stock replay',`select * from (select room_type_id,night,movement_id,sellable, sum(case when from_state is null then 1 when to_state='released' then -1 else 0 end) over(partition by room_type_id,night order by movement_id) used from inventory_movements join booking_nights using(booking_id,night) join inventory_nights using(room_type_id,night)) where used not between 0 and sellable`)
 check('state sequence',`select * from (select *,lag(status) over w prev,lag(effective_at) over w prev_at from booking_transitions window w as (partition by booking_id order by transition_id)) where prior is not prev or effective_at<prev_at or ingested_at<effective_at or coalesce(prior,'start')||'/'||status not in ('start/pending_payment','pending_payment/expired','pending_payment/confirming','confirming/confirmed','confirming/fulfillment_failed','confirmed/checked_in','confirmed/no_show','confirmed/cancelled','checked_in/completed')`)
 check('status snapshot',`select booking_id from orders o where status is not (select t.status from booking_transitions t where t.booking_id=o.booking_id order by transition_id desc limit 1)`)
 check('payment window',`select attempt_id from payment_attempts a join orders o using(booking_id) left join captures c using(attempt_id) where started_at<submitted_at or started_at>=payment_deadline or resolved_at<started_at or a.amount_idr<>o.total_idr or a.currency<>'IDR' or (outcome='capture')<>(capture_id is not null) or c.amount_idr<>a.amount_idr or verified_at<>resolved_at or (decision='funded')<>(verified_at<payment_deadline)`)
 check('funding',`select o.booking_id from orders o left join payment_attempts using(booking_id) left join captures using(attempt_id) group by o.booking_id having count(*) filter(where decision='funded')<>(o.status<>'expired') or count(attempt_id)>2`)
 check('refund scope',`select capture_id from captures c join payment_attempts using(attempt_id) join orders o using(booking_id) left join refunds r using(capture_id) where (refund_id is not null)<>(decision<>'funded' or o.status in ('cancelled','fulfillment_failed')) or r.amount_idr<>c.amount_idr or requested_at<verified_at`)
 check('refund settlement',`select refund_id from refunds r left join refund_transitions t using(refund_id) group by refund_id having count(*) filter(where t.status='settled')<>1 or min(at)<>requested_at or max(at)<>max(at) filter(where t.status='settled') or r.status<>'settled'`)
 check('hotel deadlines',`select t.booking_id from booking_transitions t join orders o using(booking_id) left join journey_funnel f using(booking_id) where (t.status='confirmed' and unixepoch(effective_at)-unixepoch(funded_at)>=120) or (t.status='expired' and effective_at<>payment_deadline) or (t.status='cancelled' and (policy<>'Flex' or effective_at>=cancel_before))`)
 check('voucher',`select booking_id from orders o left join vouchers using(booking_id) left join confirmed_orders c using(booking_id) where issued_at is not confirmed_at or (voided_at is not null)<>(o.status='cancelled')`)
 check('review eligibility',`select o.booking_id from orders o left join booking_transitions t on t.booking_id=o.booking_id and t.status='completed' left join reviews r on r.booking_id=o.booking_id left join messages m on m.booking_id=o.booking_id and purpose='review' where (review_id is not null and (o.status<>'completed' or unixepoch(r.submitted_at)-unixepoch(effective_at) not between 0 and 1209599)) or (message_id is not null)<>(o.status='completed' and reminder_channel is not null and (review_id is null or unixepoch(r.submitted_at)-unixepoch(effective_at)>=86400)) or unixepoch(queued_at)-unixepoch(effective_at)<>86400`)
 check('calibration',`select persona,stage,count(*) n,sum(passed)-sum(p) delta from decisions join visitors using(visitor) group by persona,stage having abs(sum(passed)-sum(p))>5*sqrt(sum(p*(1-p))) or min(p)<0 or max(p)>1`)
 assert.equal(one('select sum(amount_idr) from cash_movements'),one("select sum(total_idr) from confirmed_orders where status<>'cancelled'"))
 assert.equal(one('select count(*) from journey_funnel'),one('select count(*) from journeys'))
 assert.equal(one('select count(distinct property_id) from orders join quotes using(quote_id) join rate_plans using(rate_plan_id) join room_types using(room_type_id)'),18)
 assert.equal(one("select count(distinct sensitive*2+(price>budget)) from decisions join visitors using(visitor) where stage='select'"),4)
 if(errors.length){console.error(dir,JSON.stringify(errors));process.exitCode=1}
 else console.log(dir,'PASS',createHash('sha256').update(readFileSync(dir+'/hotels.sqlite')).digest('hex'))
 db.close()
}

