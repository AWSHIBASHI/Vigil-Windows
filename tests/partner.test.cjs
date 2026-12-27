const test=require('node:test'),assert=require('node:assert/strict')
const {startRow,advance,buildPartnerDayPayload:payload,partnerV2:v,normalizeData}=require('../ui/core.js')
const now=Date.parse('2026-12-27T01:00:00+08:00'),date='2026-12-27',before='2026-12-26',mid=now-3600000,at=mid-600000
function make(start=mid-30000,ms=120000){
 const r=startRow('读书',ms,start)
 advance(r,start+ms,false)
 r.end=start+ms
 return r
}
test('Beijing day, no pre-pair records, only opted in titles and messages',()=>{
 const r=make(),old=make(at-1,300000),card={published:true,titles:['读书','第二章'],message:'第二章'}
 assert.deepEqual(payload([old,r],before,at,card),{minutes:1,count:1,published:true,titles:['读书'],message:'第二章',restDay:false})
 assert.equal(payload([r],date,at,card).minutes,2)
 assert.equal(payload([r],date,at,{hidden:true,...card}).published,false)
 assert.equal(payload([make(mid,29999)],date,at,card).count,0)
 assert.equal(payload([r],date,at,{...card,message:'C:\\Users\\name'}).message,'')
 assert.equal(payload([r],date,at,{...card,message:{private:'secret'}}).message,'')
 assert.equal(payload([r],date,at,{message:'读书'}).message,'')
})
test('queue survives restart, merges, withdraws on edit, removes final day and expires',()=>{
 assert.ok(v)
 const p=v.pair('user','https://example.org',at),r=make(),other=make(mid+500)
 v.reconcile(p,[r],now)
 assert.deepEqual(p.queue,{})
 v.track(p,r);v.track(p,other)
 v.reconcile(p,[r,other],now)
 assert.deepEqual(Object.keys(p.queue).sort(),[before,date])
 v.change(p,date,{published:true,message:'第二章',titles:['读书']})
 const q=normalizeData({partner:JSON.parse(JSON.stringify(p))}).partner
 assert.equal(q.queue[date].requestId,p.queue[date].requestId)
 assert.equal(v.day(q,[r,other],date).minutes,4)
 other.privateOnly=true
 v.reconcile(q,[r,other],now)
 assert.equal(v.day(q,[r,other],date).message,'')
 assert.equal(v.day(q,[r,other],date).published,true)
 assert.ok(q.queue[date].withdraw)
 v.reconcile(q,[],now)
 assert.equal(v.day(q,[],date).published,false)
 assert.ok(q.queue[before].withdraw)
 v.reconcile(q,[],now+31*86400000)
 assert.deepEqual(q.queue,{})
})
test('presence is opt in, eligibility scoped and private live never shared',()=>{
 assert.ok(v)
 const p=v.pair('u','server',at),r=make()
 assert.equal(v.presence(p,r),'')
 p.presence=true
 assert.equal(v.presence(p,r),'')
 v.track(p,r)
 assert.equal(v.presence(p,r),'running')
 r.paused=true
 assert.equal(v.presence(p,r),'paused')
 r.privateOnly=true
 assert.equal(v.presence(p,r),'')
})
test('snapshot whitelist drops invalid flags, stale messages and extra fields',()=>{
 assert.ok(v)
 const me={nickname:'甲',presence:'foo',days:{[date]:{revision:2,count:2,minutes:4,published:'true',message:'secret',extra:'secret'}}}
 const snap=v.snapshot({me,peer:me,pairedAt:at},now)
 assert.equal(snap.me.presence,'')
 assert.equal(snap.peer.days[date].minutes,4)
 assert.equal(JSON.stringify(snap).includes('secret'),false)
})

function client(){
 const vm=require('node:vm'),fs=require('node:fs')
 const clock=now,p=v.pair('user','server',clock-600000)
 const r=make(clock-300000)
 v.track(p,r);v.reconcile(p,[r],clock)
 const requests=[]
 const state={username:'user',server:'server',writer:true,connected:true,partnerAuthorized:true}
 const me={nickname:'甲',days:{},presence:''},peer={nickname:'乙',days:{},presence:''}
 const w={vigilCloud:{state,request:async(method,path,body)=>{
  requests.push({method,path,body})
  if(path.startsWith('/v2/snapshot'))return {me,peer,pairedAt:p.pairedAt}
  if(w.offline)throw Error()
  return {revision:1}
 }}}
 const noop=()=>{}
 const ctx=vm.createContext({window:w,Date:class extends Date{static now(){return clock}},crypto,data:{partner:p,rows:[r],live:null},verify:false,save:noop,draw:noop,heading:noop,toast:noop,page:'log',setTimeout:noop,clearTimeout:noop,document:{hidden:false}})
 for(const file of ['core','partner-v2'])if(fs.existsSync('ui/'+file+'.js'))vm.runInContext(fs.readFileSync('ui/'+file+'.js','utf8'),ctx)
 return {ctx,w,p,requests,state}
}
test('retry same id, stop after ack, stay silent after account or server change',async()=>{
 const {ctx,w,p,requests,state}=client()
 assert.equal(typeof ctx.triggerPartnerSync,'function')
 w.offline=true
 await ctx.triggerPartnerSync(true)
 const first=requests.find(x=>x.method==='PUT')
 assert.ok(first)
 assert.equal(first.body.minutes,2)
 assert.equal(Object.keys(p.queue).length,1)
 w.offline=false
 await ctx.triggerPartnerSync(true)
 await ctx.triggerPartnerSync(true)
 assert.equal(Object.keys(p.queue).length,0)
 assert.deepEqual(requests.filter(x=>x.method==='PUT').map(x=>x.body.requestId),[first.body.requestId,first.body.requestId])
 requests.length=0
 state.username='another'
 await ctx.triggerPartnerSync(true)
 state.username='user';state.server='elsewhere'
 await ctx.triggerPartnerSync(true)
 assert.equal(requests.length,0)
})
test('offline unpair suppresses day uploads until delete confirmed',async()=>{
 const {ctx,w,p,requests}=client()
 assert.equal(typeof ctx.triggerPartnerSync,'function')
 p.enabled=false;p.leaving=true
 w.offline=true
 await ctx.triggerPartnerSync(true)
 assert.equal(ctx.data.partner.leaving,true)
 w.offline=false
 await ctx.triggerPartnerSync(true)
 assert.deepEqual(requests.map(x=>[x.method,x.path]),[['DELETE','/v2/pair'],['DELETE','/v2/pair']])
 assert.equal(ctx.data.partner.enabled,false)
 assert.equal(ctx.data.partner.leaving,undefined)
})

test('partner view distinguishes confirmed publication from pending and escapes nicknames',()=>{
 const {ctx,p}=client()
 assert.equal(typeof ctx.partnerPage,'function')
 Object.assign(ctx,{button:(a,s)=>s,esc:s=>String(s).replaceAll('<','&lt;'),hm:()=>'',toggle:(a,s)=>s})
 require('node:vm').runInContext("partnerState.snapshot={me:{days:{}},peer:{nickname:'<script>',days:{}}}",ctx)
 const html=ctx.partnerPage()
 assert.match(html,/待同步/)
 assert.doesNotMatch(html,/已发布|<script>/)
 assert.match(html,/预览打卡/)
 p.presence=false
 assert.match(ctx.renderPartnerSettings(),/在场/)
})

test('server-disallowed text never poisons the offline queue',()=>{
 for(const message of ['hello\nworld','/mnt/private/path','sk-test','a'.repeat(32)]){
  assert.equal(payload([make()],date,at,{published:true,message}).message,'')
 }
})
test('newly logged offline block on pairing day counts without importing older notes',()=>{
 const r={...make(at-1),offline:true,recordedAt:now}
 const p=v.pair('user','server',at)
 v.track(p,r)
 assert.equal(v.day(p,[r],before).minutes,2)
 assert.equal(v.day(p,[{...r,recordedAt:at-1}],before).minutes,0)
})
test('failed authorization stops uploads but preserves unsent withdrawals',async()=>{
 const {ctx,w,p}=client()
 const date=Object.keys(p.queue)[0]
 p.queue[date].withdraw=true
 w.vigilCloud.request=async()=>{throw {status:401}}
 await ctx.triggerPartnerSync()
 assert.equal(ctx.data.partner.enabled,false)
 assert.equal(ctx.data.partner.queue?.[date]?.withdraw,true)
})
test('cannot publish or fetch partner data while switching vaults',async()=>{
 const {ctx,state,requests}=client()
 state.switching=true
 await ctx.triggerPartnerSync()
 assert.equal(requests.length,0)
})

test('date move sends empty old day before new stats on WebView without randomUUID',async()=>{
 const {ctx,w,p,requests}=client()
 ctx.crypto={getRandomValues:a=>crypto.getRandomValues(a)}
 const r=ctx.data.rows[0]
 p.pairedAt=at
 await ctx.triggerPartnerSync()
 requests.length=0
 const delta=mid-r.start-200000
 r.start+=delta;r.end+=delta
 r.spans=[[r.start,r.end,'work']]
 await ctx.triggerPartnerSync()
 assert.deepEqual(requests.filter(x=>x.method==='PUT').map(x=>[x.path,x.body.count]),[['/v2/me/days/'+date,0],['/v2/me/days/'+before,1]])
})
test('invite preview precedes joining, registration waits for guest consent and matching claim',async()=>{
 const {ctx,w,requests,p}=client()
 const values={v2Nick:'小林',v2Code:'sample'}
 ctx.data.partner={enabled:false}
 let confirm
 Object.assign(ctx,{$:k=>({value:values[k]}),esc:s=>s,navigate:()=>{},ask:(title,body,ok,fn)=>confirm=fn})
 w.vigilCloud.request=async(method,path,body)=>{
  requests.push([method,path,JSON.parse(JSON.stringify(body||{}))])
  const person={nickname:'小乔',days:{}}
  if(path.includes('snapshot'))return {me:person,peer:person,pairedAt:p.pairedAt}
  if(path.endsWith('claim'))return {pairedAt:p.pairedAt,nickname:'小乔'}
  return {nickname:'小乔',phrase:'123456'}
 }
 await ctx.partnerAction('v2Join')
 assert.deepEqual(requests,[['POST','/v2/preview',{code:'sample'}]])
 await confirm()
 assert.deepEqual(requests[1],['POST','/v2/join',{nickname:'小林',code:'sample'}])
 await ctx.partnerAction('v2Claim')
 assert.equal(ctx.data.partner.enabled,false)
 await confirm()
 assert.equal(ctx.data.partner.enabled,true)
 assert.equal(ctx.data.partner.presence,false)
 assert.equal(Object.keys(ctx.data.partner.tracked).length,0)
})
test('suspended pair disables writes, even after an expired session',async()=>{
 const {ctx,w,requests,p}=client()
 p.enabled=false;p.suspended=true
 await ctx.triggerPartnerSync(true)
 assert.deepEqual(requests,[])
})

test('offline status retains only dated statistics in RAM, redacting message and presence',async()=>{
 const {ctx,w,p}=client()
 const peer={nickname:'点',presence:'running',days:{[date]:{revision:2,count:2,minutes:30,published:true,message:'hello',titles:['old']}}}
 w.vigilCloud.request=async()=>({peer,me:peer,pairedAt:p.pairedAt})
 await ctx.triggerPartnerSync()
 w.vigilCloud.request=async()=>{throw Error()}
 await ctx.triggerPartnerSync()
 const state=require('node:vm').runInContext('partnerState',ctx)
 assert.ok(state.last)
 assert.equal(state.snapshot?.peer.days[date].minutes,30)
 assert.doesNotMatch(JSON.stringify(state.snapshot),/hello|old|running/)
 assert.equal(JSON.stringify(ctx.data.partner).includes('hello'),false)
})

test('deleting personal cloud keeps active partner session usable while blocking unauthenticated reader',async()=>{
 const {ctx,w,p,requests,state}=client()
 Object.assign(ctx,{button:(a,s)=>s,esc:s=>String(s),hm:()=>'',toggle:(a,s)=>s})
 state.writer=false
 state.partnerAuthorized=true
 await ctx.triggerPartnerSync(true)
 assert.ok(requests.some(x=>x.method==='GET'&&x.path.startsWith('/v2/snapshot')))
 assert.match(ctx.renderPartnerSettings(),/前往结伴共学/)
 requests.length=0
 state.partnerAuthorized=false
 await ctx.triggerPartnerSync(true)
 assert.equal(requests.length,0)
 assert.match(ctx.renderPartnerSettings(),/请登录对应主设备账号/)
})
