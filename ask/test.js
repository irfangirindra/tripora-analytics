const assert=require('node:assert/strict'),vm=require('node:vm')
const page=require('node:fs').readFileSync(0,'utf8')
const db=JSON.parse(page.split('type="application/json">')[1].split('</script>')[0])
const src=page.split('<script>')[1].split('</script>')[0]
new vm.Script(src)
const ask=vm.runInNewContext(src.split('const db=JSON.parse')[0]+'\nask')
const result=p=>ask(db,p).rows
for(const k of Object.keys(db)){
 assert.equal(ask(db,k+' per bulan').name,k)
 assert.equal(result(k+' per bulan').length,3)
 for(const dim of db[k].dimensions)assert.equal(ask(db,k+' by '+dim).by,dim)
}
assert.equal(result('Berapa konversi booking Februari 2027?')[0].value,722/1540)
assert.equal(result('Payment success by method').length,2)
assert.equal(result('Payment success virtual account Maret')[0].value,330/509)
assert.equal(result('GMV per bulan')[2].value,1870424900)
assert.equal(result('Retensi 30 hari')[0].value,235/1264)
assert.equal(result('Pencarian kosong per kota Maret').length,6)
assert.equal(result('How many confirmed bookings in January?')[0].value,774)
assert.equal(result('Kenapa booking conversion turun di Februari?')[0].n,722)
assert.equal(result('booking conversion per minggu').length,14)
assert.equal(result('booking conversion harian').length,90)
for(const p of ['GMV April','drop table','booking conversion per kota','GMV dan payment success','berapa profit','GMV 2025'])assert.throws(()=>result(p))
console.log('Passed catalog, breakdowns, time windows, bilingual prompts and refusals.')
// Exercise the embedded UI contract in a minimal DOM without external browser packages.
function element(){
 return {children:[],append(child){this.children.push(child)},style:{},
 replaceChildren(){this.children=[]},insertRow(){const r=element();this.append(r);return r},
 insertCell(){const c=element();this.append(c);return c}}
}
const nodes={snapshot:{textContent:JSON.stringify(db)}}
const document={getElementById:id=>nodes[id]??=element(),createElement:element}
vm.runInNewContext(src,{document})
assert.equal(nodes.body.children.length,3)
for(const button of [...nodes.examples.children,...nodes.catalog.children]){
 button.onclick()
 assert.equal(nodes.error.textContent,'',button.textContent)
 assert.ok(nodes.body.children.length)
}
assert.throws(()=>result('zero result rate Medan'))
assert.throws(()=>result('GMV per province'))
console.log('Initial view, examples and catalog controls passed.')
