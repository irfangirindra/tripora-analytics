import {DatabaseSync} from 'node:sqlite'
import {generate} from './generate.mjs'
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=process.argv[2]??'scratch'
const cases=[]
function collect(name,seed,scenario){
 const path=root+'/'+name
 if(!existsSync(path+'/hotels.sqlite'))generate(path,seed,scenario)
 const db=new DatabaseSync(path+'/hotels.sqlite',{readOnly:true})
 db.prepare('ATTACH ? AS diag').run(path+'/diagnostics.sqlite')
 const one=q=>Object.values(db.prepare(q).get())[0]
 assert.equal(one('select scenario from diag.config'),scenario)
 assert.equal(one('select seed from runs'),seed)
 const window=field=>`unixepoch(${field})-unixepoch((select start_at from runs)) >=40*86400 and unixepoch(${field})-unixepoch((select start_at from runs)) <54*86400`
 const exposure=` from journey_funnel where ${window('first_render_at')} and platform='Android' and version='2.1'`
 const flows=` from login_flows where ${window('requested_at')} and provider='B'`
 const source=` from confirmed_orders where ${window('confirmed_at')}`
 const stats={name,seed,
   arrivals:one("select count(*) from searches where arrival between '2027-02-12' and '2027-02-18'"),
   empty:one('select count(*) from searches where result_count=0'),
   soldOut:one("select count(*) from events where name='submit_rejected' and json_extract(context,'$.reason')='sold_out'"),
   confirmed:one('select count(*) from confirmed_orders'),
   submitted:one('select count(booking_id)'+exposure),rendered:one('select count(*)'+exposure),
   verified:one('select count(verified_at)'+flows),flows:one('select count(*)'+flows),
   source:one('select count(*)'+source),
   visible:one('select count(*)'+source+' and '+window('confirmation_ingested_at')),
   backfill:one('select count(*)'+source+' and unixepoch(confirmation_ingested_at)<unixepoch((select start_at from runs))+57*86400')}
 db.close()
 cases.push(stats)
 return stats
}
const b=collect('v2',271828,'baseline')
collect('v2copy',271828,'baseline')
for(const file of ['hotels.sqlite','diagnostics.sqlite'])assert.ok(readFileSync(root+'/v2/'+file).equals(readFileSync(root+'/v2copy/'+file)))
const a=collect('android',271828,'android'),o=collect('otp',271828,'otp'),w=collect('ingestion',271828,'ingestion')
assert.ok(a.submitted/a.rendered<b.submitted/b.rendered)
assert.ok(o.verified/o.flows<b.verified/b.flows)
assert.ok(w.source===b.source&&w.visible<b.visible&&w.backfill===w.source)
for(const seed of [271828,271829,271830]){
 const normal=seed===271828?b:collect('base'+seed,seed,'baseline')
 const peak=collect('peak'+seed,seed,'peak')
 assert.ok(peak.arrivals>normal.arrivals)
}
console.table(cases)
execFileSync(process.execPath,['verify.mjs',...cases.map(c=>root+'/'+c.name)],{stdio:'inherit'})
