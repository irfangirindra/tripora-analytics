const $=q=>document.querySelector(q)
const icons={
 menu:'M3 5h18v14H3z M9 5v14',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 arrow:'M12 20V4 M5 11l7-7 7 7',plus:'M5 12h14 M12 5v14',trash:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7'
}
function icon(key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',stroke:'currentColor',fill:'none','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))svg.setAttribute(k,v)
 const p=document.createElementNS(svg.namespaceURI,'path')
 p.setAttribute('d',icons[key]);svg.append(p);return svg
}
document.querySelectorAll('[data-icon]').forEach(e=>e.prepend(icon(e.dataset.icon)))
function add(parent,tag,text='',cls=''){
 const node=document.createElement(tag)
 node.textContent=text;node.className=cls;parent.append(node);return node
}
const input=$('textarea'), thread=$('#thread'), dialog=$('dialog')
const liveMode=false
$(liveMode?'#live':'#offline').setAttribute('aria-current','page')
let chats=[],current=null
const mobile=()=>matchMedia('(max-width:760px)').matches
function closeMenu(){document.body.classList.remove('show')}
$('#menu').onclick=()=>document.body.classList.toggle(mobile()?'show':'hide')
$('#dismiss').onclick=closeMenu
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()})
function refresh(){
 document.body.classList.toggle('empty',!current)
 const list=$('#history');list.replaceChildren()
 if(!chats.length)add(list,'small','No chats yet')
 for(const chat of chats){
   const b=add(list,'button',chat[0].prompt,chat===current?'active':'')
   b.onclick=()=>openChat(chat)
 }
 $('#clear').disabled=!chats.length
}
function openChat(chat){
 current=chat;closeMenu();thread.replaceChildren();compose('');refresh()
 if(chat)chat.forEach(render)
 scrollDown()
}
$('#new').onclick=()=>openChat(null)
$('#clear').onclick=()=>{if(confirm('Clear all chats in this tab?')){chats=[];openChat(null)}}
function compose(text){
 hidePicker()
 input.value=text;input.oninput();input.focus()
}
input.oninput=()=>{
 $('#send').disabled=!input.value.trim()
 input.style.height='auto';input.style.height=Math.min(130,input.scrollHeight)+'px'
}
input.onkeydown=e=>{
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('form').requestSubmit()}
}
function scrollDown(){requestAnimationFrame(()=>{$('#feed').scrollTop=$('#feed').scrollHeight})}
function submit(prompt){
 if(!prompt.trim())return
 if(!current){current=[];chats.unshift(current)}
 const item={prompt};current.push(item);refresh();render(item);compose('');scrollDown()
}
$('form').onsubmit=e=>{e.preventDefault();submit(input.value.trim())}
function download(name,rows){
 const csv=['period,segment,numerator,denominator,'+name,...rows.map(r=>[r.period,r.segment,r.n,r.d,r.value].join(','))].join('\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=name+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
async function render(item){
 const {prompt}=item
 add(thread,'div',prompt,'user')
 const brand=add(thread,'div','','bot')
 add(brand,'span','Tripora')
 const answer=add(thread,'div','','answer')
 let result
 try{
   if(liveMode){
     answer.textContent='Checking the knowledge base…'
     item.pending??=requestPlan(prompt)
     result=await item.pending
     answer.textContent=''
     add(answer,'p',result.explanation)
     add(answer,'small','Knowledge source: '+result.source)
   }else result=ask(db,prompt,item.view)
 }catch(err){
   answer.textContent=''
   add(answer,'p',err.message)
   add(answer,'button','Browse supported metrics').onclick=browse
   return
 }
 function paint(result){
 answer.replaceChildren()
 const {name,rows,by,spec,selected,period,why}=result
 if(liveMode)add(answer,'small','Knowledge source: '+result.source)
 const fmt=v=>v===null?'No denominator':spec.unit==='fraction'?(100*v).toFixed(2)+'%':(spec.unit.startsWith('IDR')?'Rp ':'')+v.toLocaleString('en-US',{maximumFractionDigits:2})
 const dates=selected.length?selected.map(i=>['Jan','Feb','Mar'][i-1]).join(', '):'Jan–Mar'
 const label=name.replaceAll('_',' ')
 add(answer,'strong',label[0].toUpperCase()+label.slice(1)+' · '+dates+' 2027')
 const valid=rows.filter(r=>r.value!==null)
 const top=valid.reduce((a,b)=>a.value>=b.value?a:b,valid[0])
 if(top)add(answer,'p',rows.length===1?'Result: '+fmt(top.value)+' '+top.segment:'Highest observed: '+fmt(top.value)+' · '+[top.segment,top.period==='Total'?'':top.period].filter(Boolean).join(' / '))
 if(why&&!liveMode)add(answer,'p',playbook[name]||'The data describes outcomes. A causal explanation needs further investigation.')
 if(!liveMode)timeline(answer,result,fmt,view=>{
   item.view=view
   paint(ask(db,prompt,view))
 })
 const container=period==='total'?answer:add(answer,'details')
 if(container!==answer)add(container,'summary','Data table ('+rows.length+')')
 const table=add(add(container,'div','','results'),'table')
 const head=add(table,'tr')
 for(const h of ['Period',...(by==='all'?[]:[by]),'Count / sum','Base','','Value'])add(head,'th',h,h?'':'bar')
 const max=Math.max(1e-10,...valid.map(r=>Math.abs(r.value)))
 for(const row of rows){
   const tr=add(table,'tr')
   for(const cell of [row.period,...(by==='all'?[]:[row.segment]),row.n.toLocaleString('en-US'),row.d?.toLocaleString('en-US')??'—'])add(tr,'td',cell)
   const bar=add(add(tr,'td','','bar'),'i')
   bar.style.width=100*Math.abs(row.value)/max+'%'
   if(row.value<0)bar.style.background='#b45137'
   add(tr,'td',fmt(row.value))
 }
 if(spec.source==='cohorts')add(answer,'p','Only 24 March profiles have 30 full days of observation.')
 const info=add(answer,'details')
 add(info,'summary','How this was calculated')
 add(info,'p',spec.description+' '+spec.interpretation)
 add(info,'p','Grain: '+spec.grain+' · Anchor: '+spec.time_dimension+' · Interval: '+period+' · Exclusions: '+spec.exclusions,'muted')
 add(answer,'button','Download CSV').onclick=()=>download(name,rows)
 }
 paint(result)
 if(current?.includes(item))requestAnimationFrame(()=>answer.previousElementSibling.scrollIntoView({block:'start'}))
}
function browse(){closeMenu();$('dialog input').value='';filter();dialog.showModal();$('dialog input').focus()}
function filter(){
 const list=$('#list');list.replaceChildren()
 for(const [name,s] of Object.entries(db)){
   if(!clean(name+' '+s.description).includes(clean($('dialog input').value)))continue
   const b=add(list,'button',name.replaceAll('_',' '))
   add(b,'small',s.description)
   b.onclick=()=>{dialog.close();compose('$'+name+' per bulan')}
 }
 if(!list.children.length)add(list,'p','No matching metrics.')
}
$('dialog input').oninput=filter
document.querySelectorAll('.browse').forEach(b=>b.onclick=browse)
$('#close').onclick=()=>dialog.close()
for(const [label,prompt] of [
 ['Weekly conversion','Booking conversion weekly by platform'],
 ['Payment methods','Payment success by method'],
 ['Search availability','Zero result rate by city March'],
 ['GMV by platform','GMV per bulan per platform']
]){
 const b=add($('#ideas'),'button',label,'row');b.onclick=()=>submit(prompt)
}
refresh()

// The model endpoint is available only when served with the local backend.
const localBackend=location.protocol==='http:'&&location.hostname==='127.0.0.1'
if(liveMode){
 $('#intro h1').textContent='Ask the hotel analyst'

 const status=add($('#intro'),'p','Checking model configuration…')
 function unavailable(){
   status.textContent='Model offline. Start the configured backend at 127.0.0.1:8765 or switch to Offline.'
   add(status,'a','Open local LLM chat').href='http://127.0.0.1:8765/llm.html'
   $('footer').textContent='LLM unavailable · No questions sent'
 }
 if(localBackend)fetch('/status').then(r=>r.json()).then(data=>{
   if(data.ready)status.textContent='Connected to the local backend · '+data.model
   else unavailable()
 }).catch(unavailable)
 else unavailable()
}
async function requestPlan(question){
 if(!localBackend)throw Error('Open the local LLM chat at http://127.0.0.1:8765/llm.html or switch to Offline.')
 const res=await fetch('/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question}),signal:AbortSignal.timeout(45000)})
 const data=await res.json()
 if(!res.ok)throw Error(data.error)
 return {...data,spec:db[data.name],why:false}
}


