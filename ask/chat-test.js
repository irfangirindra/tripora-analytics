// Browser smoke test injected into a temporary build only.
const expect=(ok,label)=>{if(!ok)throw Error(label)}
try{
 expect($('#ideas').children.length===4,'suggestions')
 for(const b of $('#ideas').children){
   b.click()
   expect(thread.lastChild.querySelector('table'),'example '+b.textContent)
 }
 input.value='Berapa konversi booking Februari 2027?';input.oninput()
 $('#send').click()
 expect(thread.lastChild.textContent.includes('46.88%'),'monthly rate')
 $('#new').click()
 expect(!thread.children.length,'new chat')
 $('#history button').click()
 expect(thread.querySelectorAll('table').length===5,'history')
 browse();$('dialog input').value='payment success';filter()
 $('#list button').click();$('#send').click()
 expect(thread.lastChild.textContent.includes('80.22%'),'library')
 submit('GMV April')
 expect(!thread.lastChild.querySelector('table'),'unsupported')
  input.value='Cek $book'
 input.dispatchEvent(new Event('input'))
 expect(!picker.hidden && options.length,'autocomplete')
 input.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab'}))
 expect(input.value==='Cek $booking_conversion ','insert metric')
 compose('$booking_conversion per bulan')
 $('#send').click()
 expect(thread.lastChild.textContent.includes('51.80%'),'metric token')
  submit('Grafik konversi booking mingguan per interface')
 const answer=thread.lastChild
 expect(answer.querySelectorAll('svg path').length===3,'platform lines')
 expect(answer.querySelectorAll('tr').length===43,'14 weeks x 3 platforms')
 const range=answer.querySelector('input')
 range.value=0;range.oninput()
 expect(answer.querySelector('.legend').textContent.includes('3 days'),'partial week')
 answer.querySelectorAll('.chartTools button')[3].click()
 expect(answer.querySelectorAll('tr').length===10,'monthly buckets')
 const dim=answer.querySelector('select')
 dim.value='all';dim.onchange()
 expect(answer.textContent.includes('46.88%'),'monthly pooled rates')
 expect(document.documentElement.scrollWidth<=innerWidth,'viewport')
 document.title='CHAT_PASS_'+innerWidth
}catch(err){document.title='FAIL '+err.message}



