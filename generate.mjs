import {DatabaseSync} from 'node:sqlite'
import {readFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import * as R from './rules.mjs'
const {day:D,hour:H,iso,local,midnight}=R
const start=midnight('2027-01-01',7),end=start+90*D,cutoff=start+330*D
const hash=k=>createHash('sha256').update('tripora:'+k).digest('hex').slice(0,24)
const cities=['Yogyakarta','Jakarta','Bandung','Surabaya','Denpasar','Makassar']
const zone=c=>c>=4?8:7
const personas=['Explorer','Leisure','Business','Last-minute']
const traits=[
 // return, short gap, two, Flex, member, guest, reuse, register, sensitive
 [.35,.50,.65,.40,.10,.55,.75,.08,.75],
 [.60,.35,.85,.70,.25,.35,.90,.20,.60],
 [.75,.20,.10,.80,.65,.10,.95,.35,.25],
 [.25,.80,.45,.20,.15,.60,.80,.12,.45]]
const funnel=[[70,55,25,45,50,70],[90,80,55,75,75,88],[95,85,70,90,90,95],[95,85,75,85,85,92]]
const labels=['search','view','select','details','submit','attempt']
const intent=[[55,35,10],[20,50,30],[10,35,55],[10,30,60]]
const budget=[[50,40,10],[30,50,20],[10,45,45],[40,45,15]]
const lead=[[5,15,35,35,10],[2,8,25,50,15],[10,45,35,9,1],[55,40,5,0,0]]
const stay=[[30,45,20,5],[10,50,35,5],[55,35,8,2],[60,35,5,0]]
const weekend=t=>[0,6].includes(new Date(t*1000).getUTCDay())
const arrivalWeights=(p,wd)=>p<2&&[5,6].includes(wd)?1.6:p===2&&wd>=1&&wd<=4?1.4:1
function pick(r,weights){
  let x=r()*weights.reduce((a,b)=>a+b,0)
  for(let i=0;i<weights.length;i++)if((x-=weights[i])<0)return i
  throw Error('Empty distribution')
}
export function generate(dir,seed=271828,scenario='baseline'){
  if(!['baseline','android','otp','ingestion','peak'].includes(scenario))throw Error('Unknown scenario')
  mkdirSync(dir,{recursive:true})
  const path=dir+'/hotels.sqlite',audit=dir+'/diagnostics.sqlite'
  if(existsSync(path)||existsSync(audit))throw Error('Choose a new output directory')
  const db=new DatabaseSync(path)
  db.prepare('ATTACH ? AS diag').run(audit)
  db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'))
  db.exec(`CREATE TABLE diag.config(seed INTEGER,scenario TEXT);
    CREATE TABLE diag.visitors(visitor INTEGER PRIMARY KEY,persona TEXT,sensitive INTEGER,first_at TEXT);
    CREATE TABLE diag.visits(visitor INTEGER,visit INTEGER,session_id INTEGER,resumed INTEGER);
    CREATE TABLE diag.decisions(visitor INTEGER,visit INTEGER,stage TEXT,p REAL,passed INTEGER,price INTEGER,budget INTEGER,intent TEXT);
    BEGIN`)
  const cache=new Map()
  function sql(q,...args){
    if(!cache.has(q))cache.set(q,db.prepare(q))
    return cache.get(q).run(...args)
  }
  const add=(table,...args)=>sql('INSERT INTO '+table+' VALUES('+args.map(()=>'?').join(',')+')',...args).lastInsertRowid
  const row=(table,...args)=>add(table,null,...args)
  add('runs',seed,iso(start),iso(end),iso(cutoff),'1.0')
  add('diag.config',seed,scenario)
  const {schedule,run}=R.clock()
  function spawn(g,t,priority=1){
    schedule(t,(now,id)=>{
      const step=g.next([now,id])
      if(!step.done){
        if(step.value<now)throw Error('Time reversal')
        spawn(g,step.value)
      }
    },priority)
  }
  const stream=(...keys)=>R.rng([seed,...keys].join('/'))
  const profile=R.profiles((key,t,v)=>row('users',hash(key),v?'registration':'guest_purchase',iso(t),null,null),
    (id,t)=>{
      const account=row('accounts',id,iso(t))
      sql('UPDATE users SET account_id=?,registered_at=? WHERE profile_id=?',account,iso(t),id)
      return account
    })
  const stock=[],catalog=cities.map((city,c)=>{
    const plans=[]
    for(let tier=0;tier<3;tier++){
      const property=row('properties',['Rona','Langit','Arunika'][tier]+' '+city,city,c>=4?'Asia/Makassar':'Asia/Jakarta',['Economy','Comfort','Premium'][tier])
      for(let k=0;k<2;k++){
        const base=Math.round([255,480,330,360,625,300][c]*[1,1.45,2.1][tier]*(k?1.25:1))*1000
        const room=row('room_types',property,k?'Deluxe':'Standard',2,base)
        const slots=new Map()
        for(let d=0;d<305;d++){
          const date=local(start+d*D),s={room,date,sellable:k?1:2,held:0,allocated:0,consumed:0}
          slots.set(date,s);stock.push(s)
        }
        for(const flex of [0,1]){
          const policy=flex?'Flex':'Saver',rate=row('rate_plans',room,policy,flex)
          plans.push({room,rate,policy,base,property,slots})
        }
      }
    }
    return plans
  })
  for(const s of stock)add('inventory_nights',s.room,s.date,s.sellable,0,0,0)
  function price(plan,dates,t){
    const revision=1+(Math.floor(t/D)+plan.rate)%5/100
    const lines=dates.map(date=>Math.round(plan.base*revision*(plan.policy==='Flex'?1.15:1)*([5,6].includes(new Date(date).getUTCDay())?1.2:1)/1000)*1000)
    const base=lines.reduce((a,b)=>a+b),tax=base/10
    return {lines,base,tax,total:base+tax+35000}
  }
  function quote(x,t){
    const q=price(x.plan,x.dates,t)
    q.expires=t+600
    q.id=row('quotes',x.search,x.plan.rate,iso(t),iso(q.expires),q.base,q.tax,35000,q.total,x.limit)
    x.dates.forEach((date,i)=>add('quote_nights',q.id,date,q.lines[i]))
    x.q=q
    if(x.j)add('journey_quotes',x.j,q.id,iso(t))
  }
  const incident=t=>t>=start+40*D&&t<start+54*D
  function event(v,t,name,x={},ctx={},auth=false){
    if(!auth){
      if(R.newSession(v.last,t)){
        v.sessionChannel=v.last?'return':v.channel; v.sid=row('sessions',v.anon,v.device,x.account??null,v.platform,v.version,v.last?'return':v.channel,iso(t),iso(t))
      }
      v.last=t
      sql('UPDATE sessions SET last_at=?,account_id=coalesce(?,account_id) WHERE session_id=?',iso(t),x.account??null,v.sid)
    }
    if(name==='login_verified')sql('UPDATE sessions SET account_id=? WHERE session_id=?',x.account,v.sid)
    row('events',auth?'auth':'client',name,iso(t),iso(t+1+Math.floor(v.lag()*30)),v.anon,v.sid,x.account??null,v.platform,v.version,v.sessionChannel,'Hotels',x.j??null,x.b??null,JSON.stringify(ctx))
  }
  function move(x,t,target){
    x.slots.forEach((s,i)=>{
      const prev=x.states[i]??null
      if(prev===target)return
      if(prev&&prev!=='released')s[prev]--
      if(target!=='released')s[target]++
      if(s.held+s.allocated+s.consumed>s.sellable||Math.min(s.held,s.allocated,s.consumed)<0)throw Error('Inventory error')
      x.states[i]=target
      if(!prev)add('booking_nights',x.b,s.room,s.date,x.q.lines[i],target)
      else sql('UPDATE booking_nights SET state=? WHERE booking_id=? AND night=?',target,x.b,s.date)
      row('inventory_movements',x.b,s.date,iso(t),prev,target)
    })
  }
  function transition(x,t,state,reason){
    const lag=scenario==='ingestion'&&state==='confirmed'&&incident(t)?3*D:15
    row('booking_transitions',x.b,x.status??null,state,reason,iso(t),iso(t+lag))
    sql('UPDATE orders SET status=? WHERE booking_id=?',state,x.b)
    x.status=state
  }
  function refund(x,t,reason){
    const id=row('refunds',x.capture,reason,iso(t),x.total,'pending')
    row('refund_transitions',id,'pending',iso(t))
    let settle=t+Math.floor((1+x.money()*71)*H)
    if(x.money()<.05){
      row('refund_transitions',id,'failed',iso(settle))
      settle+=D
    }
    row('refund_transitions',id,'settled',iso(settle))
    sql("UPDATE refunds SET status='settled' WHERE refund_id=?",id)
  }
  function send(x,t,purpose,channel){
    const id=row('messages',x.b,purpose,channel,iso(t)),r=x.msg
    const mark=(status,delay)=>row('message_events',id,status,iso(t+delay))
    mark('queued',0);mark('sent',2)
    if(r()>=.97)return mark('failed',8)
    mark('delivered',8)
    if(r()<.60){mark('opened',60);if(r()<.35)mark('clicked',90)}
  }
  function manage(v,x,t,name,ctx={}){
    const verified=x.account?null:x.b
    if(!R.access(x.account,x.account,x.b,verified))throw Error('Access denied')
    event(v,t,name,x,{...ctx,access:x.account?'account':'verified_link'})
  }
  function fulfilled(v,x,t){
    const r=x.after
    move(x,t,'allocated')
    row('vouchers',x.b,iso(t),null)
    send(x,t,'voucher','email')
    if(r()<.8)schedule(t+12,at=>manage(v,x,at,'voucher_viewed'))
    if(R.cancelOK(x.plan.policy,x.deadline,t+20)&&r()<.12){
      const commit=t+20+Math.floor(r()*(x.deadline-t-20))
      schedule(commit-5,at=>manage(v,x,at,'cancellation_previewed',{eligible:true}))
      schedule(commit,at=>{
        manage(v,x,at,'cancellation_requested')
        if(!R.cancelOK(x.plan.policy,x.deadline,at))return
        transition(x,at,'cancelled','owner_request')
        move(x,at,'released')
        sql('UPDATE vouchers SET voided_at=? WHERE booking_id=?',iso(at),x.b)
        refund(x,at,'cancelled')
      })
      return
    }
    if(r()<.01)return
    if(r()<.04){
      schedule(x.arrival+D+6*H,at=>{
        transition(x,at,R.arrivalState('no_show'),'property_absence')
        const tail={...x,slots:x.slots.slice(1),states:x.states.slice(1)}
        move(tail,at,'released')
        move({...x,slots:x.slots.slice(0,1)},at,'consumed')
      })
      return
    }
    schedule(Math.max(t+60,x.arrival+15*H),at=>transition(x,at,R.arrivalState('checked_in'),'property_arrival'))
    schedule(x.departure+11*H,at=>{
      transition(x,at,'completed','property_departure')
      move(x,at,'consumed')
      const delay=r()<.15?Math.floor(r()*D):r()<.10?D+1+Math.floor(r()*(13*D-1)):null
      schedule(at+D,time=>{
        if(R.remind(at,time,x.reviewed,x.channel))send(x,time,'review',x.channel)
      })
      if(delay!=null)schedule(at+delay,time=>{
        if(!R.canReview(at,time,x.reviewed))return
        manage(v,x,time,'review_form_viewed')
        row('reviews',x.b,x.account,1+pick(r,[3,5,12,40,40]),iso(time))
        x.reviewed=true
      })
    })
  }
  const seen=new Set(),invited=new Set()
  function capture(v,x,t,attempt){
    const id='payment-'+attempt
    const decision=R.funding(x,{id,amount:x.total,currency:'IDR'},t,seen)
    if(decision==='replay')return
    x.capture=row('captures',attempt,id,iso(t),x.total,'IDR',decision)
    if(decision!=='funded')return refund(x,t,decision)
    transition(x,t,'confirming','verified_capture')
    if(!x.account){
      const p=profile(x.contact,t)
      sql('UPDATE orders SET profile_id=? WHERE booking_id=?',p.id,x.b)
      if(!p.account&&!invited.has(p.id)){
        invited.add(p.id)
        if(x.registration()<traits[v.p][7])schedule(t+Math.floor((1+x.registration()*71)*H),at=>{
          if(!p.account){v.member=profile(x.contact,at,true);v.accounts.add(v.member.account)}
        })
      }
    }
    const outcome=pick(x.provider,[97,2,1])
    schedule(t+(outcome===2?120:5+Math.floor(x.provider()*86)),at=>{
      const state=R.supplier(t,at,outcome===0)
      transition(x,at,state,['accepted','rejected','timeout'][outcome])
      if(state==='confirmed')fulfilled(v,x,at)
      else {move(x,at,'released');refund(x,at,'supplier')}
    },outcome===2?0:1)
  }
  function* pay(v,x,t,decide){
    const r=x.pay
    event(v,t,'payment_page_viewed',x)
    if(!decide(5))return
    let card=r()<.55
    t+=15+Math.floor(r()*76)
    for(let i=0;i<2;i++){
      yield t
      if(t>=x.due)return
      const method=card?'card':'virtual_account'
      const outcome=['capture','decline','error'][pick(r,card?[90,8,2]:[85,10,5])]
      const at=t+(outcome==='capture'?(card?2+Math.floor(r()*29):60+Math.floor(r()*1021)):5)
      const attempt=row('payment_attempts',x.b,v.sid,method,iso(t),x.total,'IDR',outcome,iso(at))
      event(v,t,'payment_method_selected',x,{method,attempt_id:attempt})
      yield at
      event(v,at,'payment_returned',x,{attempt_id:attempt})
      if(outcome==='capture'){capture(v,x,at,attempt);return}
      if(i||r()>=.50)return
      t=at+30;card=!card
    }
  }
  function* shop(v,index,initial){
    let t=initial
    const p=v.p,a=traits[p],random=key=>stream(v.id,index,key)
    const r=random('trip'),wait=random('delay'),identity=random('identity')
    function delay(){return 15+Math.floor(wait()*76)}
    let x=v.draft
    const resume=!!(x&&R.liveDraft(x.first,t)&&r()<.6)
    v.draft=null
    if(!resume)x={}
    if(resume&&x.account&&!v.accounts.has(x.account))throw Error('Draft owner mismatch')
    event(v,t,'hotels_opened',resume?x:{}, {surface:resume?'draft':'home'})
    add('diag.visits',v.id,index,v.sid,+resume)
    const decide=i=>{
      let prob=funnel[p][i]/100
      const total=i===2?x.offer.total:null
      if(i===2)prob=Math.min(1,prob*[.75,1,1.15][x.intent]*(total>x.budget?(v.sensitive?.55:.85):1))
      const passed=random(labels[i])()<prob
      add('diag.decisions',v.id,index,labels[i],prob,+passed,total,x.budget??null,['low','medium','high'][x.intent]??null)
      return passed
    }
    if(!resume){
      if(!decide(0))return t
      const c=Math.floor(r()*cities.length),z=zone(c),policy=r()<a[3]?'Flex':'Saver'
      const nband=pick(r,stay[p]),n=[1,2,4,8][nband]+Math.floor(r()*[1,2,4,23][nband])
      x.adults=r()<a[2]?2:1
      x.intent=pick(r,intent[p])
      x.budget=n*[400000,800000,1500000][pick(r,budget[p])]
      x.zone=z
      for(let loop=0;loop<2;loop++){
        yield t+=delay()
        const base=midnight(local(t,z),z)
        const weights=Array.from({length:181},(_,d)=>{
          const b=d===0?0:d<=3?1:d<=14?2:d<=60?3:4
          const at=base+d*D
          if(!R.valid(t,at,n,x.adults,z)||x.arrival===at)return 0
          const wd=new Date((at+z*H)*1000).getUTCDay()
          const peak=scenario==='peak'&&at+z*H>=start+7*H+42*D&&at+z*H<start+7*H+49*D
          return lead[p][b]/[1,3,11,46,120][b]*arrivalWeights(p,wd)*(peak?2:1)
        })
        x.arrival=base+pick(r,weights)*D
        x.departure=x.arrival+n*D
        x.dates=Array.from({length:n},(_,i)=>local(x.arrival+i*D,z))
        const parent=x.search??null
        const failed=r()<.01
        const offers=failed?[]:catalog[c].filter(plan=>R.available(x.dates.map(d=>plan.slots.get(d))))
          .map(plan=>({plan,...price(plan,x.dates,t)}))
          .sort((a,b)=>Number(b.plan.policy===policy)-Number(a.plan.policy===policy)||a.total-b.total||a.plan.rate-b.plan.rate)
        x.search=row('searches',parent,v.sid,iso(t),cities[c],x.dates[0],local(x.departure,z),x.adults,policy,failed?null:offers.length,failed?'service':null)
        const ctx={search_id:x.search,parent_search_id:parent,city:cities[c],arrival:x.dates[0],departure:local(x.departure,z),adults:x.adults,filters:[]}
        event(v,t,'search_submitted',x,ctx)
        if(failed){event(v,t,'search_failed',x,{...ctx,error:'service'});return t}
        event(v,t,'results_rendered',x,{...ctx,result_count:offers.length})
        if(!offers.length){if(!loop&&r()<.35)continue;return t}
        for(const [rank,o] of offers.slice(0,3).entries())event(v,t,'offer_impression',x,{search_id:x.search,rank:rank+1,property_id:o.plan.property,rate_plan_id:o.plan.rate,total_idr:o.total})
        x.offer=offers[0];x.plan=x.offer.plan
        break
      }
      if(!decide(1))return t
      yield t+=delay()
      event(v,t,'property_viewed',x,{search_id:x.search,property_id:x.plan.property,rank:1})
      if(!decide(2))return t
      yield t+=delay()
      x.slots=x.dates.map(d=>x.plan.slots.get(d))
      x.deadline=R.deadline(x.dates[0],z)
      x.limit=x.plan.policy==='Flex'?iso(x.deadline):null
      quote(x,t)
      event(v,t,'rate_selected',x,{rate_plan_id:x.plan.rate,room_type_id:x.plan.room,quote_id:x.q.id})
      yield t+=delay()
      if(r()<.02){event(v,t,'form_load_failed',x,{quote_id:x.q.id});return t}
      x.first=t;x.origin=v.sid
      x.j=row('journeys',v.sid,iso(t))
      add('journey_quotes',x.j,x.q.id,iso(t))
    }
    event(v,t,'booking_form_rendered',x,{quote_id:x.q.id,resume})
    v.draft=x
    if(!x.loginDone&&v.member&&identity()>=a[5]){
      yield t+=delay()
      const provider=identity()<.5?'A':'B',flow=v.id+'-'+index
      const ctx={flow_id:flow,challenge_id:flow+'-1',provider}
      const slow=scenario==='otp'&&incident(t)&&provider==='B'
      const auth=R.login(t)
      event(v,t,'otp_requested',x,ctx)
      const ok=identity()<.92,dt=30+Math.floor(identity()*211)
      const startAuth=t
      yield t+=slow?310:5
      event(v,t,'otp_delivered',x,ctx,true)
      yield t=startAuth+(slow?320:dt)
      if(auth.verify(ok?1:0,t)){
        Object.assign(x,R.snapshot(v.member))
        event(v,t,'login_verified',x,ctx,true)
      }else{
        event(v,t,'otp_rejected',x,{...ctx,reason:slow?'expired':'incorrect'},true)
        yield t=startAuth+600
        if(identity()>=.6)return t
      }
    }
    x.loginDone=true
    if(!x.details){
      if(!decide(3))return t
      yield t+=delay()
      x.contact=!v.previous?v.email:identity()<a[6]?v.previous:v.id+'+'+index+'@example.invalid'
      event(v,t,'guest_details_validated',x,{valid:true,third_party:identity()<.1})
      x.details=true
    }
    yield t+=delay()
    event(v,t,'booking_reviewed',x,{quote_id:x.q.id})
    if(!decide(4))return t
    yield t+=delay()
    const key='submit-'+x.j+'-'+index
    event(v,t,'submit_clicked',x,{submission_key:key})
    function reject(reason){
      event(v,t,'submit_rejected',x,{submission_key:key,reason})
      return t
    }
    if(scenario==='android'&&incident(t)&&v.platform==='Android'&&v.version==='2.1'&&random('fault')()<.7)return reject('client_error')
    while(true){
      if(!R.liveDraft(x.first,t)||!R.valid(t,x.arrival,x.dates.length,x.adults,x.zone))return reject('expired')
      if(!R.available(x.slots))return reject('sold_out')
      const action=R.refresh(t,x.q,price(x.plan,x.dates,t).total)
      if(action==='valid')break
      const prior=x.q.id
      quote(x,t)
      if(action==='renew')break
      const ctx={previous_quote_id:prior,quote_id:x.q.id}
      event(v,t,'quote_changed',x,ctx)
      if(r()>=.65){v.draft=null;return t}
      yield t+=delay()
      event(v,t,'quote_accepted',x,ctx)
    }
    v.draft=null;v.previous=x.contact
    x.states=[];x.total=x.q.total;x.due=t+900
    x.account??=null
    x.channel=['push','email',null][pick(random('channel'),[40,45,15])]
    for(const k of ['pay','provider','money','msg','after','registration'])x[k]=random(k)
    x.b=row('orders',x.j,x.origin,v.sid,key,hash(R.normalize(x.contact)),x.account?'authenticated':'guest',+!!x.account,x.account,x.profile??null,x.q.id,iso(t),iso(x.due),'IDR',x.q.base,x.q.tax,35000,x.total,x.plan.policy,x.limit,'pending_payment',x.channel)
    transition(x,t,'pending_payment','accepted_submission')
    move(x,t,'held')
    schedule(x.due,at=>{
      if(x.status==='pending_payment'){transition(x,at,'expired','payment_deadline');move(x,at,'released')}
    },0)
    yield* pay(v,x,t,decide)
    return v.last
  }
  function* visits(v){
    let t=v.first
    for(let i=1;i<=6&&t<end;i++){
      const last=yield* shop(v,i,t),r=stream(v.id,i,'return')
      if(i===6)return
      const again=r()<traits[v.p][0]
      add('diag.decisions',v.id,i,'return',traits[v.p][0],+again,null,null,null)
      if(!again)return
      t=last+Math.floor(r()<traits[v.p][1]?(1+11*r())*H:(2+19*r())*D)
      if(t<end)yield t
    }
  }
  for(let id=1;id<=10000;id++){
    const r=stream(id,'visitor'),p=pick(r,[40,30,15,15])
    const date=pick(r,Array.from({length:90},(_,i)=>weekend(start+i*D+7*H)?[1.30,1.30,.65,1.10][p]:1))
    const first=start+date*D+pick(r,[5,20,30,45])*6*H+Math.floor(r()*6*H)
    const v={id,p,first,sensitive:r()<traits[p][8],email:id+'@example.invalid',anon:hash('anonymous'+id),device:hash('device'+id),
      platform:['Android','iOS','Web'][pick(r,[55,20,25])],version:r()<.5?'2.1':'2.0',channel:['organic','paid','referral'][pick(r,[55,30,15])],lag:stream(id,'lag')}
    if(r()<traits[p][4])v.member=profile(v.email,start-Math.ceil(r()*365*D),true)
    v.accounts=new Set(v.member?[v.member.account]:[])
    add('diag.visitors',id,personas[p],+v.sensitive,iso(first))
    spawn(visits(v),first)
  }
  if(run(cutoff))throw Error('Pending actions at cutoff')
  for(const s of stock)sql('UPDATE inventory_nights SET held=?,allocated=?,consumed=? WHERE room_type_id=? AND night=?',s.held,s.allocated,s.consumed,s.room,s.date)
  db.exec('COMMIT')
  console.log(dir,db.prepare('SELECT status,count(*) AS n FROM orders GROUP BY status').all())
  db.close()
}


