'use strict'
// The only copy of the peer's snapshot is in memory, scoped to this session.
let partnerState={},partnerPoll,partnerWake
function partnerAccount(p=data.partner){
 const s=window.vigilCloud?.state
 return p.protocol===2&&!s?.switching&&s?.username===p.username&&s.server===p.server
}
function partnerActive(){return data.partner.enabled&&(verify||partnerAccount())}
function partnerRedraw(){
 if(page==='partner'&&!partnerActive())page='home'
 if(page==='partner'||page==='settings'&&settingsTab==='partner')draw()
 else if(page==='home')heading()
}
function wakePartner(){
 clearTimeout(partnerWake)
 partnerWake=setTimeout(()=>triggerPartnerSync(),120)
}
function redactSnapshot(snap){
 if(!snap)return null
 const member=m=>({
  nickname:m.nickname,
  presence:'',
  days:Object.fromEntries(Object.entries(m.days).map(([date,d])=>[date,{
   revision:d.revision,count:d.count,minutes:d.minutes,published:false,restDay:d.restDay,titles:[],message:'',reaction:null
  }]))
 })
 return {pairedAt:snap.pairedAt,stale:true,me:member(snap.me),peer:member(snap.peer)}
}
function startPartnerSyncLoop(){
 clearInterval(partnerPoll)
 partnerPoll=setInterval(()=>{
  const t=Date.now(),s=partnerState
  if(s.snapshot&&!s.snapshot.stale&&s.last+180000<t){s.snapshot=redactSnapshot(s.snapshot);partnerRedraw()}
  if(t>=(s.retry||s.next||0))triggerPartnerSync()
 },5000)
 function wake(){if(!document.hidden)triggerPartnerSync()}
 document.addEventListener('visibilitychange',wake)
 window.addEventListener('online',wake)
 window.addEventListener('focus',wake)
 window.addEventListener('vigil-cloud-state',()=>{
  if(!partnerAccount()||!window.vigilCloud.state.connected)partnerState={}
  partnerRedraw()
  wakePartner()
 })
 wakePartner()
}
function partnerSaved(){
 const p=data.partner
 if(!partnerActive()||verify)return
 partnerV2.reconcile(p,data.rows,Date.now())
 if(Object.keys(p.queue).length||Object.keys(p.responses).length||partnerV2.presence(p,data.live)!==(partnerState.sent||''))wakePartner()
}
function partnerStatus(){
 const p=data.partner,s=partnerState
 if(p.leaving)return '已在本机退出，联网后完成解绑'
 const n=Object.keys(p.queue||{}).length+Object.keys(p.responses||{}).length
 return [s.error,n?'待同步 '+n+' 项':'',Object.values(p.queue||{}).some(q=>q.withdraw)?'待撤回，对方可能仍看到旧内容':'',s.last?'上次更新 '+hm(s.last):''].filter(Boolean).join(' · ')||'正在获取共享状态'
}
async function triggerPartnerSync(manual=false){
 const p=data.partner,s=partnerState,cloud=window.vigilCloud
 if(verify||!partnerAccount(p)||(!p.enabled&&!p.leaving)||!cloud.state.connected||(!cloud.state.writer&&!cloud.state.partnerAuthorized))return
 if(s.busy){s.again=true;return}
 if(p.suspended||!manual&&s.retry>Date.now())return
 s.busy=true
 const valid=()=>s===partnerState&&p===data.partner&&partnerAccount(p)
 const send=async(method,path,body)=>{
  if(!valid())throw Error()
  const result=await cloud.request(method,'/v2/'+path,body)
  if(!valid())throw Error()
  return result
 }
 try{
  if(p.leaving){
   await send('DELETE','pair')
   data.partner={...DEFAULT_PARTNER};partnerState={};save(true);draw();toast('已解除结伴，共享已清除')
   return
  }
  const now=Date.now()
  partnerV2.reconcile(p,data.rows,now)
  const status=partnerV2.presence(p,data.live)
  if(status||p.clearPresence||s.sent){
   if(status&&!p.clearPresence){p.clearPresence=true;save(true)}
   await send('PUT','me/presence',{status})
   s.sent=status
   if(!status){delete p.clearPresence;save(true)}
  }
  const read=async()=>partnerV2.snapshot(await send('GET','snapshot?from='+bjDate(now-29*D)+'&to='+bjDate(now)),now)
  let snap=await read()
  if(snap.pairedAt!==p.pairedAt)throw Object.assign(Error(),{status:403})
  let dirty=false
  const order=Object.keys(p.queue).sort((a,b)=>Number(p.queue[b].withdraw)-Number(p.queue[a].withdraw))
  for(const date of order){
   const op=p.queue[date]
   if(!op)continue
   const remote=snap.me.days[date]
   const revision=remote?.revision||0
   const payload=partnerV2.day(p,data.rows,date)
   if(op.revision===undefined){
    op.revision=revision
    save(true)
   }else if(revision!==op.revision){
    // A lost acknowledgement or concurrent change. Never republish stale prose.
    if(!op.withdraw&&!Object.keys(payload).every(k=>JSON.stringify(payload[k])===JSON.stringify(remote?.[k]))){
     partnerV2.change(p,date,{published:false,titles:[],message:'',hidden:!remote?.count},true)
     save(true);s.again=true;continue
    }
    if(op.withdraw){op.revision=revision;op.requestId=partnerRequestId();save(true)}
   }
   if(revision===op.revision){
    await send('PUT','me/days/'+date,{requestId:op.requestId,revision,...payload})
    dirty=true
   }
   if(op===p.queue[date])delete p.queue[date]
  }
  for(const [date,op] of Object.entries(p.responses)){
   const {requestId,revision,kind}=op
   if(snap.peer.days[date]?.published&&snap.peer.days[date].revision===revision){
    const message=safeSharedText(op.message)
    if(partnerV2.kinds.includes(kind))await send('PUT','me/reactions/'+date,{requestId,revision,kind,message})
    else await send('DELETE','me/reactions/'+date,{requestId,revision})
    dirty=true
   }else toast('对方卡片已变更，请重新确认回应')
   if(op===p.responses[date])delete p.responses[date]
  }
  if(dirty||order.length)save(true)
  if(dirty)snap=await read()
  s.snapshot=snap;s.last=Date.now();s.error='';s.retry=0;s.failures=0
  s.next=s.last+(document.hidden&&!status?300000:45000)
  if(manual)toast('已更新结伴信息')
 }catch(e){
  if(!valid())return
  if([401,403].includes(e.status)){
   s.snapshot=null
   p.enabled=false;p.suspended=true;p.presence=false
   if(page==='partner')page='home'
   save(true);draw()
   s.error='需重新核验配对';s.retry=Infinity
  }else{
   s.snapshot=redactSnapshot(s.snapshot)
   s.error=({409:'版本已变化，等待核对',413:'请缩短发布内容',429:'请求过多，稍后重试'})[e.status]||'连接中断，等待重试'
   const delay=[5,15,60,300][Math.min(s.failures||0,3)]
   s.failures=(s.failures||0)+1
   s.retry=Date.now()+1000*(Math.max(delay,e.retryAfter||0)+Math.random())
  }
  if(manual)toast(s.error)
 }finally{
  s.busy=false
  if(valid()){partnerRedraw();if(s.again){s.again=false;wakePartner()}}
 }
}
function partnerPresencePill(){
 if(!partnerActive())return ''
 const s=partnerState,peer=s.snapshot?.peer,d=peer?.days[bjDate(Date.now())]
 return button('partner',esc(peer?.nickname||'结伴共学')+' · '+(d?.published?'今日已打卡':partnerStatus()),'partner-pill')
}
function partnerDate(){
 const today=bjDate(Date.now())
 return partnerState.date>=bjDate(Date.now()-29*D)&&partnerState.date<=today?partnerState.date:today
}
function partnerPage(){
 if(!partnerActive())return ''
 const p=data.partner,s=partnerState,snap=s.snapshot,date=partnerDate(),today=bjDate(Date.now())
 const mine=partnerV2.day(p,data.rows,date),card=p.cards[date],pending=p.queue[date],other=snap?.peer.days[date]
 const start=bjStart(date)
 const personal=Math.round(period(data.rows,start,start+D).spent/60000)
 const canEdit=date>=bjDate(p.pairedAt)
 const current=pending||card?mine:snap?.me.days[date]||mine
 function box(member,d,self){
  const presence=date===today?({running:'正在专注',paused:'暂停中'})[member?.presence]||'状态未知':''
  const status=self&&pending?'待同步':(!self||!card)&&snap?.stale&&d?.count?'旧统计（待刷新）':d?.published?'已发布':d?.restDay?'休息日':d?.count?'还没发布':'暂无共享统计'
  const reaction=self&&!pending?snap?.me.days[date]?.reaction:d?.reaction
  const actions=self&&canEdit?[
   mine.count?button('v2Preview',mine.published?'编辑打卡':'预览打卡','primary'):'',
   current.published?button('v2Withdraw','撤回打卡'):'',
   !current.count&&!card?.hidden?button('v2Rest',mine.restDay?'取消休息':'标记休息日'):'',
   card?.hidden?'已隐藏这一天':button('v2Hide','隐藏这一天','link')
  ].join(''):!self&&other?.published?button('v2Reply',reaction?'修改回应':'回应打卡')+(reaction?button('v2RemoveReply','撤销回应','link'):''):''
  return `<section class="panel" style="overflow-wrap:anywhere"><h2>${self?'我分享的':'对方分享的'} · ${esc(member?.nickname)}</h2>
  <small>${presence} ${status}</small>
  <h3>${d?.count||0} 段 · ${d?.minutes||0} 分钟</h3>
  ${self?'<p>个人账本共 '+personal+' 分钟</p>':''}
  ${d?.published?'<p>'+esc(d.titles.join(' · '))+'</p><p>'+esc(d.message)+'</p>':''}
  ${reaction?'<p>回应 · '+esc(reaction.kind)+' '+esc(reaction.message)+'</p>':''}
  <div class="row" style="flex-wrap:wrap">${actions}</div></section>`
 }
 const monday=bjStart(today)-((new Date(today).getUTCDay()+6)%7)*D
 function week(member){
  const list=[]
  for(let t=monday;t<=bjStart(today);t+=D){
   const date=bjDate(t),d=member?.days[date]
   list.push({date,totalMinutes:d?.minutes,segmentsCount:d?.count,restDay:d?.restDay})
  }
  return list
 }
 const m=computeSharedMilestone(week(snap?.me),week(snap?.peer))
 return `<section class="partner-hero"><div class="pair">
  <div class="row">${button('v2Prev','前一天','btn',date<=bjDate(Date.now()-29*D)?'disabled':'')}<b>${date} 北京时间</b>${button('v2Next','后一天','btn',date>=today?'disabled':'')}</div>
  ${button('v2Sync','立即同步')}</div><p>${esc(partnerStatus())}</p></section>
  <div class="partner-grid">${box(snap?.me,current,true)}${box(snap?.peer,other,false)}</div>
  <section class="panel"><h2>本周共享进度 · 周一至周日</h2>
  ${snap?'<p>合计 '+(m.myTotalMin+m.partnerTotalMin)+' / 900 分钟 · 我 '+m.myActiveDays+'/5 天 · 对方 '+m.partnerActiveDays+'/5 天 · 共同连续 '+m.sharedStreakDays+' 天</p>':'等待更新'}</section>`
}
function renderPartnerSettings(){
 const p=data.partner,s=partnerState,c=window.vigilCloud?.state||{}
 const intro='<p>服务器 '+esc(c.server||'尚未配置')+' · 分享示例「小林 · 2 段 · 45 分钟」。仅统计配对后的可见记录。任务名和打卡文字逐次确认，服务端可读。近 30 天可见，备份最长约 60 天。对方保存的副本无法收回。</p>'
 const card=body=>'<section class="panel"><h2>双人结伴</h2>'+intro+body+'</section>'
 const canUseExisting=(partnerActive()||p.leaving)&&!p.suspended&&c.partnerAuthorized&&partnerAccount()
 if(!c.connected||(!c.writer&&!canUseExisting)||((p.enabled||p.leaving)&&!partnerAccount())){
  return card('<p>请登录对应主设备账号，可单独使用结伴，无需打开个人云同步。</p>'+button('openCloud','我的数据'))
 }
 if(p.suspended&&partnerAccount())return card('<p>共享已停止，请重新核验配对。'+(p.leaving?'核验后重试解绑。':'')+'</p>'+button('v2Claim','核验已有配对'))
 if(p.leaving)return card('<p>'+partnerStatus()+'</p>'+button('v2Sync','重试解绑'))
 if(partnerActive())return card('<p>'+partnerStatus()+'</p>'+toggle('v2Presence','共享在场（可见专注与暂停，最多保留 180 秒）',p.presence)+'<p></p><div class="row">'+button('partner','前往结伴共学','primary')+button('v2Sync','测试连接')+button('v2Leave','解除配对','btn-danger-link')+'</div>')
 const form='<label>我的昵称 <input class="field-in" id="v2Nick" maxlength="16"></label> '+button('v2Invite','创建一次性邀请')+'<p><input class="field-in" placeholder="粘贴邀请" id="v2Code" maxlength="256"> '+button('v2Join','检查邀请')+'</p>'
 const wait=s.code?'<p style="overflow-wrap:anywhere">一次性邀请 · 10 分钟有效<br>'+esc(s.code)+'</p>'+button('v2Copy','复制邀请')+button('v2Check','检查加入申请'):s.phrase?'<p>请与对方核对短语「'+esc(s.phrase)+'」，等待对方批准。</p>':''
 return card((p.legacy?'<p>旧版配对已停用，记录仍在本机，请双方重新确认共享范围。</p>':'')+(wait||form)+button('v2Claim',s.phrase?'已获批准，继续':'核验已有配对')+button('v2Cancel','取消等待','link'))
}
function partnerCompose(date){
 const p=data.partner,options=partnerV2.choices(p,data.rows,date)
 const d=partnerV2.day(p,data.rows,date)
 const fields=options.map((t,i)=>'<label class="priv-check"><input type="checkbox" id="title'+i+'" '+(d.titles.includes(t)?'checked':'')+'>'+esc(t)+'</label>').join('')
 ask('编辑打卡',fields+'<label>打卡短文（选填，120 字）</label><textarea id="v2Msg" maxlength="120">'+esc(d.message)+'</textarea>','预览打卡',()=>{
  const titles=options.filter((t,i)=>$('title'+i).checked),message=$('v2Msg').value.trim()
  if(titles.length>3||message!==safeSharedText(message)){toast('最多选三个任务，请移除路径或凭证');return false}
  const preview={published:true,titles,message}
  const before=JSON.stringify(p.cards[date])
  ask('确认分享给对方','<p>'+date+' · '+d.count+' 段 · '+d.minutes+' 分钟</p><p>'+esc(titles.join(' · '))+'</p><p>'+esc(message)+'</p><small>服务端可读取发布内容</small>','发布打卡',()=>{
   if(data.partner!==p||!partnerActive()||before!==JSON.stringify(p.cards[date]))return toast('记录已变更，请重新预览')
   partnerV2.change(p,date,preview);save();draw()
  })
 })
}
async function partnerAction(a){
 const p=data.partner,s=partnerState,c=window.vigilCloud,date=partnerDate()
 const local=fn=>{if(p!==data.partner||!partnerActive())return;fn();save();draw()}
 const patch=(values,withdraw=true)=>local(()=>partnerV2.change(p,date,values,withdraw))
 if(a==='v2Sync')return triggerPartnerSync(true)
 if(a==='v2Prev'||a==='v2Next'){s.date=bjDate(bjStart(date)+(a==='v2Prev'?-D:D));draw();return}
 if(a==='v2Presence')return local(()=>{p.presence=!p.presence;s.retry=0;wakePartner()})
 if(a==='v2Preview')return partnerCompose(date)
 if(a==='v2Withdraw')return ask('撤回打卡','<p>删除文字、任务名及回应，仍共享统计。</p>','撤回',()=>patch({published:false,titles:[],message:''}))
 if(a==='v2Hide')return ask('隐藏这一天','<p>将撤下当天所有共享内容，个人记录保留。这一天之后的补记也不会再分享。</p>','确认隐藏',()=>patch({hidden:true,published:false,titles:[],message:'',restDay:false}))
 if(a==='v2Rest')return local(()=>{
  const restDay=!p.cards[date]?.restDay
  data.restDays[date]=restDay
  partnerV2.change(p,date,{restDay},!restDay)
 })
 if(a==='v2Reply'||a==='v2RemoveReply'){
  const d=s.snapshot?.peer.days[date]
  if(!d?.published)return
  const respond=(kind,message)=>local(()=>{p.responses[date]={requestId:partnerRequestId(),revision:d.revision,kind,message}})
  if(a==='v2RemoveReply')return respond('','')
  return ask('回应打卡','<select id="v2Kind">'+partnerV2.kinds.map(k=>'<option '+(k===d.reaction?.kind?'selected':'')+'>'+k+'</option>').join('')+'</select><textarea id="v2Msg" maxlength="120" placeholder="附言（可选）">'+esc(d.reaction?.message)+'</textarea>','发送回应',()=>{
   const msg=$('v2Msg').value.trim()
   if(safeSharedText(msg)!==msg){toast('请移除路径或凭证');return false}
   respond($('v2Kind').value,msg)
  })
 }
 if(a==='v2Leave')return ask('解除配对','<p>双方的共享内容将清除，个人记录和个人云不受影响。离线时将先在本机退出。</p>','确认解除',()=>local(()=>{
  data.partner={...partnerV2.pair(p.username,p.server,p.pairedAt),enabled:false,leaving:true}
  partnerState={};page='settings';settingsTab='partner';wakePartner()
 }))
 if(a==='v2Copy')return copyTextFallback(s.code)
 const {username,server}=c.state
 async function request(method,path,body){
  if(username!==c.state.username||server!==c.state.server||p!==data.partner)throw Error()
  const res=await c.request(method,'/v2/'+path,body)
  if(username!==c.state.username||server!==c.state.server||p!==data.partner)throw Error()
  return res
 }
 function activate(info){
  if(!Number.isSafeInteger(info.pairedAt)||info.pairedAt<=0)throw Error()
  if(username!==c.state.username||server!==c.state.server||p!==data.partner)return
  data.partner=p.suspended&&p.pairedAt===info.pairedAt&&partnerAccount(p)
   ?{...p,enabled:true,suspended:false,presence:false}
   :partnerV2.pair(username,server,info.pairedAt)
  partnerState={};save();navigate('partner')
 }
 function attempt(fn){
  return fn().catch(e=>toast(e.status===409?'尚未获批或已有配对，请核对后重试':'请求未完成，请检查连接、登录与邀请有效期'))
 }
 return attempt(async()=>{
  if(a==='v2Invite'||a==='v2Join'){
   const nickname=safeSharedText($('v2Nick').value,16)
   if(!nickname)return toast('请填写昵称，不要包含路径或凭证')
   if(a==='v2Invite'){
    const {code}=await request('POST','invites',{nickname})
    partnerState={code};draw();return
   }
   const code=$('v2Code').value.trim()
   const info=await request('POST','preview',{code})
   ask('确认邀请','<p>'+esc(info.nickname)+' 邀请你结伴共学。确认分享昵称和配对后的可见段数及分钟数？</p>','同意并加入',()=>attempt(async()=>{
    const {phrase}=await request('POST','join',{nickname,code})
    partnerState={phrase};draw()
   }))
  }else if(a==='v2Cancel'){
   await request('DELETE','invites');partnerState={};draw()
  }else if(a==='v2Check'){
   const {nickname,phrase}=await request('GET','invites')
   if(!phrase)return toast('暂未收到加入申请')
   ask('核对并批准','<p>'+esc(nickname)+' 请求加入。请双方核对短语「'+esc(phrase)+'」。</p>','一致，批准加入',()=>attempt(async()=>activate(await request('POST','approve',{phrase}))))
  }else if(a==='v2Claim'){
   let info
   try{info=await request('POST','claim',{})}catch(e){
    if(e.status!==409||!p.suspended||!partnerAccount(p))throw e
    data.partner={...DEFAULT_PARTNER};partnerState={};save();draw();toast('已核验，当前没有配对')
    return
   }
   if(p.leaving&&partnerAccount(p)&&p.pairedAt===info.pairedAt){
    p.suspended=false;partnerState={}
    save();draw();return triggerPartnerSync(true)
   }
   const now=Date.now()
   const snap=partnerV2.snapshot(await request('GET','snapshot?from='+bjDate(now-29*D)+'&to='+bjDate(now)),now)
   const list=Object.entries(snap.me.days).filter(([,d])=>d.published).map(([key,d])=>'<p>'+key+' · '+d.minutes+' 分钟 '+esc(d.titles.join(' · '))+' '+esc(d.message)+'</p>').join('')
   ask('核对现有配对','<p>对方 · '+esc(snap.peer.nickname)+'。以下是仍在线的卡片。共享已暂停，继续后只统计新记录，不补发恢复的历史。</p>'+list,'继续共享',()=>activate(info))
  }
 })
}
