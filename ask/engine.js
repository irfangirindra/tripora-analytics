// Ordered phrases are matched longest first. No prompt is executed as code or SQL.
const aliases = {
 booking_conversion:'booking conversion rate|conversion rate|konversi booking|konversi pemesanan|tingkat konversi|conversion|konversi',
 same_session_conversion:'konversi sesi yang sama',
 payment_success:'payment success rate|keberhasilan pembayaran|tingkat keberhasilan pembayaran|pembayaran berhasil|success rate pembayaran',
 zero_result_rate:'zero results rate|persentase pencarian kosong|pencarian tanpa hasil|search tanpa hasil|pencarian kosong|empty search rate',
 confirmations:'jumlah booking|total booking|booking terkonfirmasi|confirmed bookings|jumlah pesanan|jumlah pemesanan|total bookings',
 confirmed_gmv_idr:'gmv|confirmed gmv|nilai booking|nilai pemesanan',
 gmv_per_day_idr:'rata rata gmv harian|gmv per day|gmv per hari',
 avg_booking_idr:'average booking value|aov|rata rata nilai booking',
 net_cash_idr:'net cash|arus kas bersih|kas bersih',
 cancellation_rate:'cancel rate|tingkat pembatalan|persentase pembatalan',
 cancellations:'jumlah pembatalan|pembatalan',
 guest_share:'guest booking share|porsi guest|persentase guest',
 repeat30_rate:'retention|retensi|repeat purchase rate|repeat rate|repeat purchase|retensi 30 hari',
 profiles:'jumlah pelanggan|purchasing profiles',successful_searches:'jumlah pencarian|total pencarian|total searches',
 empty_searches:'jumlah pencarian kosong|jumlah pencarian tanpa hasil',
 submission_rate:'form submission rate|tingkat submit',
 attempts:'payment attempts|percobaan pembayaran',login_success:'login success rate|keberhasilan login',
 rendered:'form dibuka|rendered journeys',submitted:'submitted orders|pesanan masuk',
 review_coverage:'cakupan ulasan',fulfillment_failure_rate:'supplier failure rate|kegagalan hotel',
 reminder_delivery_rate:'pengiriman pengingat'
}
const dims={city:'kota|destinasi|destination',platform:'platform|interface|device|perangkat',method:'metode pembayaran|metode|payment method',
 version:'versi aplikasi|versi',policy:'kebijakan|rate plan',preferred_policy:'preferensi kebijakan',checkout_type:'tipe checkout|jenis checkout',provider:'provider otp'}
const months=['jan|january|januari','feb|february|februari','mar|march|maret']
const clean=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const has=(s,re)=>new RegExp('\\b(?:'+re+')\\b').test(s)
const fail=s=>{throw Error(s)}
function ask(db,prompt,view={}){
 let q=clean(prompt).replace(/\b(timeline|chart|grafik|breakdown|granularity|granularitas|by interface platform)\b/g,word=>word==='by interface platform'?'platform':word==='breakdown'||word.startsWith('gran')?'':'trend')
 if(!q || has(q,'select|drop|delete|insert|update|alter|attach|emails?|phones?|password|alamat|forecast|prediksi|profit|laba|revenue|pendapatan|yesterday|today|kemarin|hari ini|tahun lalu|last month|bulan lalu|q[234]|apr(il)?|mei|may|jun(e|i)?|jul(y|i)?|agu(stus)?|aug(ust)?|sep(tember)?|okt(ober)?|oct(ober)?|nov(ember)?|des(ember)?|dec(ember)?') || /\b(?!2027)20\d\d\b/.test(q))
   fail('Use an aggregate Hotels metric for January–March 2027. No personal records, forecasts or SQL.')
 q=q.replace(/\b2027\b/g,'').replace(/\b30 (hari|days?)\b/g,'')
 if(has(q,'[0-9]+')) fail('Use month names, for example February 2027. Numeric date filters and top N are unsupported.')
 const phrases=Object.keys(db).flatMap(k=>[clean(k),...(aliases[k]||'').split('|').filter(Boolean)].map(p=>[p,k])).sort((a,b)=>b[0].length-a[0].length)
 const names=new Set()
 for(const [phrase,k] of phrases)if(has(q,phrase)){
   names.add(k); q=q.replace(new RegExp('\\b'+phrase+'\\b','g'),' ')
 }
 if(names.size!==1) fail('Choose one metric from the catalog. Try “booking conversion per bulan”.')
 const name=[...names][0], spec=db[name]
 const selected=months.map((m,i)=>has(q,m)?i+1:0).filter(Boolean)
 if(selected.length===2&&has(q,'sampai|hingga|through|to|sd'))selected.splice(0,2,...Array.from({length:selected[1]-selected[0]+1},(_,i)=>selected[0]+i))
 if(!selected.length&&months.some(m=>has(q,m)))fail('Check the requested month range.')
 const periods=['day','week','month'].filter((k,i)=>has(q,['daily|day|harian|hari','weekly|week|mingguan|minggu','monthly|month|bulanan|per bulan|tiap bulan|setiap bulan'][i]))
 if(periods.length>1)fail('Choose one time grain.')
 const why=has(q,'why|mengapa|kenapa|penyebab')
 const period=view.period||periods[0]||((selected.length>1||why||has(q,'trend|tren|perkembangan|bandingkan|compare'))?'month':'total')
 if(spec.source==='cohorts'&&['day','week'].includes(period))fail('Retention requires whole months.')
 const groups=new Set(), filters=[]
 for(let [dim,words] of Object.entries(dims)){
   if(has(q,clean(dim)+'|'+words)){
     if(dim==='policy'&&spec.dimensions.includes('preferred_policy'))dim='preferred_policy'
     groups.add(dim)
   }
 }
 for(const [dim,words] of Object.entries({city:'bandung|denpasar|jakarta|makassar|surabaya|yogyakarta',platform:'android|ios|web',method:'card|kartu|virtual account|va',policy:'saver|flex',checkout_type:'guest|authenticated'})){
   for(const word of words.split('|'))if(has(q,word)){
     groups.add(dim==='policy'&&spec.dimensions.includes('preferred_policy')?'preferred_policy':dim)
     filters.push(({kartu:'card',va:'virtual account'})[word]||word)
   }
 }
 const by=view.by||[...groups][0]||'all'
 if(groups.size>1||!spec.data[by])fail('Choose one supported breakdown for '+name+': '+(spec.dimensions.join(', ')||'time only'))
 if(has(q,'hotel|property|provinsi|province|negara|country|channel|gender|age|usia|bali|bogor|solo|persona|user id|customer id|room type|tipe kamar'))fail('Unsupported filter. Available breakdowns: '+(spec.dimensions.join(', ')||'time only'))
 // Reject unrecognized qualifiers instead of silently dropping a requested filter.
 const allowed = [
   ...months, 'preferred policy|preferensi kebijakan|provider otp', ...Object.entries(dims).map(([d,w])=>clean(d)+'|'+w), ...filters,
   'kartu|va|virtual account|bandung|denpasar|jakarta|makassar|surabaya|yogyakarta|android|ios|web|card|saver|flex|guest|authenticated',
   'what|is|was|the|are|were|for|of|how|many|much|show|give|me|please|in|on|at|and|by|from|to|through|between|vs|versus|compare|trend|trends|why|did|drop|fall|increase|decrease|rise|across|each|per|highest|lowest|total|during|q1',
   'berapa|berapakah|apa|apakah|ada|yang|di|pada|untuk|dari|dan|atau|dengan|sampai|hingga|sd|ke|bulan|tiap|setiap|tahun|selama|tampilkan|tunjukkan|kasih|lihat|tolong|coba|saya|gue|kita|dong|yuk|nih|berdasarkan|menurut|perbandingan|bandingkan|tren|perkembangan|kenapa|mengapa|penyebab|turun|naik|tertinggi|terbesar|terendah|paling tinggi|jumlah|data|secara|bagaimana|gimana|nilai',
   'day|daily|week|weekly|month|monthly|harian|hari|mingguan|minggu|bulanan'
 ]
 let rest=q
 for(const re of allowed) rest=rest.replace(new RegExp('\\b(?:'+re+')\\b','g'),' ')
 if(rest.trim())fail('Unrecognized wording or filter: '+rest.trim()+'. Try a metric from the catalog with a month or supported breakdown.')
 const totals=new Map()
 for(const [date,segment,n,d] of spec.data[by]){
   if(selected.length&&!selected.includes(+date.slice(5,7)))continue
   if(filters.length&&!filters.includes(clean(segment)))continue
   const dt=new Date(date)
   dt.setUTCDate(dt.getUTCDate()-(dt.getUTCDay()+6)%7)
   const bucket=({total:'Total',day:date,month:date.slice(0,7),week:dt.toISOString().slice(0,10)})[period]
   const key=bucket+'|'+segment
   const a=totals.get(key)||{period:bucket,segment,n:0,d:d===null?null:0}
   a.n+=n;if(d!==null)a.d+=d
   totals.set(key,a)
 }
 const rows=[...totals.values()].map(a=>({...a,value:a.d===null?a.n:a.d?a.n/a.d:null}))
 if(!rows.length)fail('No matching groups in this snapshot.')
 if(has(q,'highest|tertinggi|terbesar|paling tinggi|lowest|terendah')){
   const sign=has(q,'lowest|terendah')?1:-1
   rows.sort((a,b)=>a.value===null?1:b.value===null?-1:sign*(a.value-b.value))
 }
 return {name,spec,by,period,selected,rows,why,filters}
}

// Findings apply only to the published quarter, never to an arbitrary filtered subset.
const playbook={
 booking_conversion:'Q1 baseline: February submission and funding per submission fell while supplier acceptance improved. Compare submission_rate and funding_per_submission. The observed pattern does not establish a cause.',
 zero_result_rate:'Q1 baseline: March had 1,440 full-night misses and 159 fragmented stays. January began with no earlier reservations. Check destination mix before inferring a shortage.',
 payment_success:'Q1 baseline: virtual account share rose in February and both methods weakened. Compare by method. Verification can exceed the hold deadline.',
 confirmed_gmv_idr:'Q1 baseline: longer stays and higher value per night contributed to March growth. Check confirmations_per_day and avg_booking_idr.'
}



