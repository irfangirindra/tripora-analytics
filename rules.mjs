export const day=86400, hour=3600, iso=t=>new Date(t*1000).toISOString()
export const local=(t,zone=7)=>iso(t+zone*hour).slice(0,10)
export const midnight=(date,zone)=>Date.parse(date+'T00:00:00Z')/1000-zone*hour
export const deadline=(arrival,zone)=>midnight(arrival,zone)-10*hour
export function valid(t,start,n,adults,zone){
  const lead=(start-midnight(local(t,zone),zone))/day
  return [1,2].includes(adults)&&Number.isInteger(n)&&n>=1&&n<=30&&lead>=0&&lead<=180&&t<start+18*hour
}
export const available=slots=>slots.every(s=>s.sellable>s.held+s.allocated+s.consumed)
export const refresh=(t,q,total)=>total!==q.total?'consent':t>=q.expires?'renew':'valid'
export const normalize=email=>email.trim().toLowerCase()
export const newSession=(last,t)=>last==null||t-last>=1800
export const liveDraft=(first,t)=>t-first<day
export const cancelOK=(policy,limit,t)=>policy==='Flex'&&t<limit
export const canReview=(checkout,t,reviewed)=>checkout!=null&&!reviewed&&t>=checkout&&t<checkout+14*day
export const remind=(checkout,t,reviewed,channel)=>!!channel&&canReview(checkout,t,reviewed)&&t===checkout+day
export const supplier=(funded,t,accepted)=>t<funded+120&&accepted?'confirmed':'fulfillment_failed'
export const arrivalState=report=>report??'confirmed'
export const access=(account,sessionAccount,booking,verified)=>account!=null?sessionAccount===account:verified===booking
export function login(start){
  let issued=start,id=1,wrong=0,done=false
  return {
    resend(t){if(!done&&t-issued>=60&&t<start+600){issued=t;id++}return id},
    verify(code,t){
      if(done||t>=start+600)return false
      if(code===id&&t<issued+300)return done=true
      if(++wrong>=3)done=true
      return false
    }
  }
}
export function profiles(create,register){
  const byEmail=new Map()
  return (address,t,verified=false)=>{
    const key=normalize(address)
    if(!byEmail.has(key))byEmail.set(key,{id:create(key,t,verified),account:null})
    const p=byEmail.get(key)
    if(verified&&!p.account)p.account=register(p.id,t)
    return p
  }
}
export function snapshot(member){
  return {account:member?.account??null,profile:member?.account?member.id:null}
}
export function funding(order,charge,t,seen){
  if(seen.has(charge.id))return 'replay'
  seen.add(charge.id)
  if(t>=order.due)return 'late'
  if(order.funded!=null)return 'extra'
  if(charge.amount!==order.total||charge.currency!=='IDR')return 'mismatch'
  order.funded=t
  return 'funded'
}
export function rng(key){
  let a=2166136261
  for(const c of key)a=Math.imul(a^c.charCodeAt(0),16777619)
  return ()=>{
    let b=a+=0x6D2B79F5
    b=Math.imul(b^b>>>15,b|1)
    b^=b+Math.imul(b^b>>>7,b|61)
    return ((b^b>>>14)>>>0)/4294967296
  }
}
export function clock(){
  const h=[]
  let id=0
  const before=(a,b)=>a.t-b.t||a.priority-b.priority||a.id-b.id
  function schedule(t,action,priority=1){
    const e={t,action,priority,id:++id}
    let i=h.length
    while(i&&before(e,h[(i-1)>>1])<0){h[i]=h[(i-1)>>1];i=(i-1)>>1}
    h[i]=e
  }
  function run(limit){
    while(h.length&&h[0].t<=limit){
      const event=h[0],tail=h.pop()
      if(h.length){
        let i=0,j
        while((j=2*i+1)<h.length){
          if(j+1<h.length&&before(h[j+1],h[j])<0)j++
          if(before(tail,h[j])<=0)break
          h[i]=h[j];i=j
        }
        h[i]=tail
      }
      event.action(event.t,event.id)
    }
    return h.length
  }
  return {schedule,run}
}
