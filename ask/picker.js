const picker=$('#picker')
let cursor=0, options=[], token=null
function hidePicker(){
 picker.hidden=true
 input.setAttribute('aria-expanded','false')
 input.removeAttribute('aria-activedescendant')
 token=null
}
function choose(k){
 if(!token)return
 const {start,end}=token
 const trailing=input.value.slice(end)
 input.setRangeText('$'+k+(trailing.startsWith(' ')?'':' '),start,end,'end')
 hidePicker()
 input.focus()
 input.oninput()
}
function highlight(){
 options.forEach((b,i)=>b.setAttribute('aria-selected',String(i===cursor)))
 if(!options.length)return
 input.setAttribute('aria-activedescendant',options[cursor].id)
 options[cursor].scrollIntoView({block:'nearest'})
}
function place(){
 const box=input.getBoundingClientRect()
 const above=box.top>innerHeight-box.bottom
 picker.style.left=box.left+'px'
 picker.style.width=box.width+'px'
 picker.style.maxHeight=Math.min(268,(above?box.top:innerHeight-box.bottom)-12)+'px'
 picker.style.top=above?'auto':box.bottom+'px'
 picker.style.bottom=above?innerHeight-box.top+'px':'auto'
}
function suggest(){
 const pos=input.selectionStart
 const match=input.value.slice(0,pos).match(/(?:^|\s)\$([\w]*)$/)
 if(!match||pos!==input.selectionEnd)return hidePicker()
 token={start:pos-match[1].length-1,end:pos+input.value.slice(pos).match(/^\w*/)[0].length}
 const term=clean(match[1])
 picker.replaceChildren()
 picker.hidden=false
 input.setAttribute('aria-expanded','true')
 options=[];cursor=0
 const score=k=>clean(k).startsWith(term)?0:clean(k).includes(term)?1:2
 for(const k of Object.keys(db).sort((a,b)=>score(a)-score(b))){
   if(!clean(k+' '+db[k].description+' '+(aliases[k]||'')).includes(term))continue
   const b=add(picker,'button','$'+k)
   b.id='choice'+options.length;b.setAttribute('role','option');b.tabIndex=-1
   add(b,'small',db[k].description)
   b.onmousedown=e=>e.preventDefault()
   b.onclick=()=>choose(k)
   b.dataset.metric=k
   options.push(b)
 }
 if(!options.length)add(picker,'small','No match. Shorten the metric name.')
 place();highlight()
}
input.addEventListener('input',suggest)
input.addEventListener('click',suggest)
input.addEventListener('keydown',e=>{
 if(!token||e.isComposing)return
 if(e.key==='Escape'){hidePicker();return}
 if(!options.length)return
 if(['ArrowUp','ArrowDown','Enter','Tab'].includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation()
   if(['Enter','Tab'].includes(e.key))return choose(options[cursor].dataset.metric)
   cursor=(cursor+(e.key==='ArrowDown'?1:-1)+options.length)%options.length
   highlight()
 }
},true)
input.addEventListener('keyup',e=>{if(['ArrowLeft','ArrowRight','End','Home'].includes(e.key))suggest()})
document.addEventListener('pointerdown',e=>{if(!picker.contains(e.target)&&e.target!==input)hidePicker()})
window.addEventListener('resize',()=>{if(token)place()})
$('#dollar').onclick=()=>{
 const prefix=input.selectionStart&&!/\s/.test(input.value[input.selectionStart-1])?' $':'$'
 input.setRangeText(prefix,input.selectionStart,input.selectionEnd,'end')
 input.focus();input.oninput();suggest()
}
