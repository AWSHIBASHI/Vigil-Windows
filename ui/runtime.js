// Ephemeral view state only. Nothing here belongs to the ledger or partner data.
const runtime={tab:'运行日志',filter:{},rows:[],revision:-1,limit:60,last:''}
function runtimePost(type,fields){
 try{post(type,fields)}catch{/* diagnostics cannot interrupt the timer */}
}
function reportRuntimeState(r){
 const observation=!observe?'off':r?.paused?'paused':vision.idle?'idle':vision.self?'self':'on'
 const start=r?.start||0,paused=!!r?.paused
 const key=r?[start,paused,observation].join('/'):''
 if(runtime.last===key)return
 runtime.last=key
 runtimePost('diagState',{start,paused,observation})
}
function startRuntimeView(){
 document.addEventListener('change',e=>{
  const field=e.target.dataset.runtime
  if(!field)return
  runtime.filter[field]=e.target.value
  runtime.limit=60
  renderRuntime()
 })
 setInterval(()=>{
  if(page!=='runtime'||document.hidden)return
  runtimePost('diag',{revision:runtime.revision})
  if(runtime.tab==='系统状态'||runtime.filter.hours)renderRuntime()
 },1000)
}
function refreshRuntime(){
 renderRuntime()
 runtimePost('diag',{revision:runtime.revision})
}
function receiveRuntime(m){
 if(m.revision<runtime.revision)return
 Object.assign(runtime,{rows:m.rows,revision:m.revision,failed:m.failed})
 if(page==='runtime')renderRuntime()
}
function runtimePage(){
 const tabs=['运行日志','AI 判断','系统状态','异常诊断'].map(t=>
  button('runtimeTab',t,'stab'+(runtime.tab===t?' chosen':''),'data-tab="'+t+'"')).join('')
 return '<section class="runtime"><div class="rt-top"><div class="settings-tabs">'+tabs+'</div>'+
  '<div class="row">'+button('exportDiag','导出脱敏记录','btn','title="导出全部留存记录为 JSON"')+
  button('clearDiag','清理','link')+'</div></div>'+
  '<div id="rt-warning" role="status"></div><div id="rt-content"></div>'+
  '<p class="rt-note">仅在本机保留最近 600 条 · 不同步、不分享 · 导出包含全部留存记录及时间，请妥善保管。</p></section>'
}
function rtTime(ms){
 const d=new Date(ms)
 return [d.getMonth()+1,d.getDate()].map(pad).join('-')+' '+[d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join(':')
}
function runtimeMatch(x,tab,f,now){
 if(tab==='AI 判断'&&x.Module!=='观察')return false
 if(tab==='异常诊断'&&x.Level==='信息'&&x.Retry==='无')return false
 return (!f.hours||x.At>=now-Number(f.hours)*3600000)&&
  (!f.module||f.module===x.Module)&&(!f.level||f.level===x.Level)&&
  (!f.session||f.session===String(x.Session))
}
function runtimeFilters(){
 const {rows,filter,tab}=runtime
 function choose(field,title,options){
  return '<select data-runtime="'+field+'" aria-label="'+title+'"><option value="">'+title+'</option>'+
   options.map(([k,v])=>'<option value="'+esc(k)+'"'+(filter[field]===String(k)?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'
 }
 const sessions=[...new Set(rows.map(x=>x.Session).filter(Boolean))]
 if(filter.session&&!sessions.includes(Number(filter.session)))filter.session=''
 return choose('hours','全部时间',[[1,'近 1 小时'],[24,'近 24 小时'],[168,'近 7 天']])+
  (tab==='AI 判断'?'':choose('module','全部模块',['系统','配置','存储','计时','观察','模型','同步','伙伴','诊断'].map(k=>[k,k])))+
  choose('level','全部级别',['信息','注意','错误'].map(k=>[k,k]))+
  choose('session','全部会话',[[0,'无会话'],...sessions.map(s=>[s,rtTime(s)+' 开始'])])
}
function runtimeEntry(x){
 const judge=x.Event==='判断'
 const bad=x.Level==='错误',warn=x.Level==='注意'||x.Result==='偏离'
 const meta=[x.Session?'会话 '+rtTime(x.Session):'',x.Round?'第 '+x.Round+' 轮':'',x.Model,x.Ms!=null?x.Ms+' ms':''].filter(Boolean)
 const title=judge?'判定 · '+x.Result:x.Event
 const retry=x.Retry==='无'?'':' · '+(x.Retry.startsWith('重试')?'参数不兼容，移除后':'')+x.Retry
 const fault=x.Error==='无'?'':' · '+x.Error
 const issued=x.Rule.startsWith('持续偏离')||x.Rule==='已发出轻提醒'
 const reason=x.Rule==='沿用缓存'?'本轮未调用模型':x.Reason
 const rule=x.Rule==='未收到规则结果'?x.Rule:(issued?'': '未提醒 · ')+x.Rule
 return '<article class="rt-entry'+(bad?' rt-error':warn?' rt-warn':'')+'"><time>'+esc(rtTime(x.At))+'</time>'+
  '<div class="rt-kind">'+esc(x.Module)+' · '+esc(x.Level)+'</div><div><b>'+esc(title+fault+retry)+'</b>'+
  (meta.length?'<div class="rt-meta">'+esc(meta.join(' · '))+'</div>':'')+
  (judge?'<div class="rt-why"><span>观察摘要　'+esc(x.Summary)+'</span><span>模型依据　'+esc(reason)+'</span><strong>'+esc(rule)+'</strong></div>':'')+
  '</div></article>'
}
function runtimeStatus(){
 const list=runtime.rows,r=live(),c=window.vigilCloud?.state||{}
 const observed=!r?'未在专注':!observe?'未启用':r.paused?'已暂停':vision.busy?'分析中':
  vision.idle?'空闲暂缓':vision.self?'等待工作窗口':'已启用'
 const model=(data.engine==='cloud'?'云端':'本机')+' · '+(isEngineReady(data,models,keys)?'已配置':'未就绪')
 const sync=c.enabled==null?'未知':!c.enabled?'未启用':c.paused?'已暂停':!c.connected?'未连接':!c.writer?'只读':'自动同步已启用'
 function tile(name,state,items){
  const latest=items[0]
  const last=latest?rtTime(latest.At)+' · '+latest.Event+(latest.Model?' · '+latest.Model:'')+(latest.Error==='无'?'':' · '+latest.Error):'暂无结果'
  const fault=items.find(x=>x.Level==='错误')
  return '<section class="panel"><small>'+esc(name)+'</small><h2>'+esc(state)+'</h2><div>'+esc(last)+'</div>'+
    (fault&&latest!==fault?'<div class="rt-last">最近故障　'+esc(rtTime(fault.At)+' · '+fault.Error)+'</div>':'')+'</section>'
 }
 const storage=list.filter(x=>x.Module==='存储')
 const calls=list.filter(x=>x.Module==='模型'||x.Event==='判断'&&
  !['跳过','已取消'].includes(x.Result)&&!['沿用缓存','系统或空白窗口'].includes(x.Rule))
 const describe=x=>!x?'未知':x.Level==='错误'?'最近操作失败':x.Level==='注意'?'需检查':'最近操作成功'
 return '<div class="rt-status">'+
  tile('计时',r?(r.paused?'已暂停':'进行中')+' · '+fmt(stats(r).spent,true):'未开始',list.filter(x=>x.Module==='计时'))+
  tile('AI 观察',observed,list.filter(x=>x.Module==='观察'))+
  tile('模型服务',model+' · '+describe(calls[0]),calls)+
  tile('本机存储',describe(storage[0]),storage)+
  tile('个人云同步',sync,list.filter(x=>x.Module==='同步'&&['自动同步','手动同步','启用同步','暂停同步'].includes(x.Event)))+
  tile('伙伴分享',partnerActive()?'已启用':'未启用',list.filter(x=>x.Module==='伙伴'))+
  '</div><p class="rt-note">当前配置与历史结果分开显示。模型历史包含各引擎，打开此页不会发起连接测试。</p>'
}
function renderRuntime(){
 const content=$('rt-content')
 if(!content)return
 $('rt-warning').textContent=runtime.failed?'运行记录写入失败，当前仅在内存保留。请检查磁盘和目录权限。':''
 if(runtime.tab==='系统状态'){content.innerHTML=runtimeStatus();return}
 if(!$('rt-list'))content.innerHTML='<div class="rt-tools"><div id="rt-filters"></div><small id="rt-count"></small></div><div id="rt-list"></div>'
 const filters=runtimeFilters()
 if($('rt-filters').dataset.snapshot!==filters){
  $('rt-filters').innerHTML=filters
  $('rt-filters').dataset.snapshot=filters
 }
 const now=Date.now(),items=runtime.rows.filter(x=>runtimeMatch(x,runtime.tab,runtime.filter,now))
 $('rt-count').textContent='最新在前 · '+items.length+' 条'
 const html=items.length?items.slice(0,runtime.limit).map(runtimeEntry).join('')+
  (items.length>runtime.limit?button('runtimeMore','显示更多','light'):''):
  '<div class="empty">'+(runtime.tab==='AI 判断'?'暂无匹配的观察记录。仅在专注中启用 AI 陪伴后才会判断。':'暂无匹配记录')+'</div>'
 if(runtime.html!==html||!$('rt-list').childElementCount)$('rt-list').innerHTML=html
 runtime.html=html
}
if(typeof module!=='undefined')module.exports={runtimeMatch}
