function timeline(host,result,format,change){
 const {rows,period,by,spec,selected,filters}=result
 const tools=add(host,'div','','chartTools')
 const grains=spec.source==='cohorts'?['total','month']:['total','day','week','month']
 for(const key of grains){
   const button=add(tools,'button',({total:'Total',day:'Daily',week:'Weekly',month:'Monthly'})[key])
   button.setAttribute('aria-pressed',key===period)
   button.onclick=()=>change({period:key,by})
 }
 if(spec.dimensions.length&&!filters.length){
   const select=add(tools,'select')
   select.setAttribute('aria-label','Breakdown')
   for(const dim of ['all',...spec.dimensions]){
     const opt=add(select,'option',dim==='all'?'No breakdown':dim==='platform'?'By platform':'By '+dim.replaceAll('_',' '))
     opt.value=dim
   }
   select.value=by
   select.onchange=()=>change({period,by:select.value})
 }
 if(by==='platform')add(host,'small','Platform at '+({payments:'payment attempt',discovery:'search'}[spec.group]||'first form render')+'.')
 if(period==='total')return
 const weeks=period==='week'
 const dates=[...new Set(rows.map(r=>r.period))].sort()
 const segments=[...new Set(rows.map(r=>r.segment))].sort()
 const colors=['#0069bf','#b64c00','#007767','#b02867','#6640ae','#796100']
 const chart=add(host,'div','','timeline')
 const grid=new Map(rows.map(r=>[r.period+'|'+r.segment,r.value]))
 const values=rows.map(r=>r.value).filter(v=>v!==null)
 if(!values.length){add(chart,'p','No eligible observations in this window.');return}
 const bounds=d=>{
   if(!weeks)return d
   const days=Array.from({length:7},(_,i)=>new Date(Date.parse(d)+86400000*i).toISOString().slice(0,10))
     .filter(t=>t>='2027-01-01'&&t<'2027-04-01'&&(!selected.length||selected.includes(+t.slice(5,7))))
   return days[0].slice(5)+' to '+days.at(-1).slice(5)+(days.length<7?' · '+days.length+' days':'')
 }
 const low=Math.min(0,...values),high=Math.max(0,...values)
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 chart.append(svg)
 svg.setAttribute('role','img')
 svg.setAttribute('aria-label',result.name+' by '+period+'. Values available in the data table.')
 function draw(){
   const width=Math.max(280,chart.clientWidth),height=206
   svg.replaceChildren()
   svg.setAttribute('viewBox','0 0 '+width+' '+height)
   const x=i=>dates.length===1?width/2:64+i*(width-94)/(dates.length-1)
   const y=v=>14+156*(high-v)/(high-low||1)
   function shape(type,attrs,text){
     const e=document.createElementNS(svg.namespaceURI,type)
     for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v)
     if(text)e.textContent=text
     svg.append(e)
     return e
   }
   const label=(x,y,text,anchor)=>shape('text',{x,y,fill:'#465f75','font-size':11,'text-anchor':anchor},text)
   for(let i=0;i<=4;i++){
     const v=low+(high-low)*i/4
     shape('line',{x1:64,x2:width-30,y1:y(v),y2:y(v),stroke:'#d7e6f2'})
     label(57,y(v)+4,spec.unit==='fraction'?+(v*100).toFixed(1)+'%':v.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:1}),'end')
     if(high===low)break
   }
   const ticks=Math.max(2,Math.floor((width-94)/85))
   dates.forEach((d,i)=>{
     if(i===dates.length-1||i%Math.ceil(dates.length/ticks)===0&&dates.length-1-i>=Math.max(1,dates.length/ticks*.65))
       label(x(i),195,weeks?bounds(d).slice(0,5):d.slice(5),'middle')
   })
   segments.forEach((s,j)=>{
     const color=colors[j%colors.length]
     let path='',connected=false
     dates.forEach((d,i)=>{
       const v=grid.get(d+'|'+s)
       if(v==null){connected=false;return}
       path+=(connected?'L':'M')+x(i)+' '+y(v)
       connected=true
       shape('circle',{cx:x(i),cy:y(v),r:dates.length>35?1.6:3.3,fill:color})
     })
     shape('path',{d:path,stroke:color,'stroke-width':2,fill:'none'})
   })
   const marker=shape('line',{y1:10,y2:174,stroke:'#536d83','stroke-dasharray':'3 4'})
   function inspect(i){
     marker.setAttribute('x1',x(i));marker.setAttribute('x2',x(i))
     legend.replaceChildren()
     add(legend,'strong',bounds(dates[i]))
     segments.forEach((s,j)=>{
       const v=grid.get(dates[i]+'|'+s)
       add(legend,'span',(s?s+' ':'')+(v==null?'N/A':format(v))).style.color=colors[j%colors.length]
     })
     slider.value=i
   }
   svg.onpointermove=svg.onclick=e=>inspect(Math.max(0,Math.min(dates.length-1,Math.round((e.clientX-svg.getBoundingClientRect().left-64)/(width-94)*(dates.length-1)))))
   slider.oninput=()=>inspect(+slider.value)
   inspect(+slider.value)
 }
 const slider=add(chart,'input')
 slider.type='range';slider.min=0;slider.max=dates.length-1;slider.value=dates.length-1
 slider.setAttribute('aria-label','Inspect period')
 slider.hidden=dates.length===1
 const legend=add(chart,'div','','legend')
 if(weeks)add(chart,'small','Monday to Sunday · Labels show the first observed day. Short weeks include only selected dates.')
 draw()
 const observer=new ResizeObserver(draw)
 observer.observe(svg)
}
