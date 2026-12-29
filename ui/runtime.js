// Ephemeral view state only. Nothing here belongs to the ledger or partner data.
const runtime={tab:'运行日志',filter:{},rows:[],revision:-1,limit:60,last:'',expanded:new Set(),detailsEnabled:true}
const RT_BASIS_SET=new Set(['未提供','正在处理目标内容','查找相关资料','主题明显无关','正在处理其他任务','内容不足','遮挡或加载中'])
const RT_DETAIL_FIELDS=['Task','App','Activity','Reason']

function rtEsc(s){
 if(typeof esc==='function')return esc(s)
 return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}
function rtPad(n){
 if(typeof pad==='function')return pad(n)
 return String(n).padStart(2,'0')
}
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
 Object.assign(runtime,{
  rows:m.rows||[],
  revision:m.revision,
  failed:Boolean(m.failed),
  detailsEnabled:typeof m.detailsEnabled==='boolean'?m.detailsEnabled:runtime.detailsEnabled
 })
 if(page==='runtime')renderRuntime()
}
function runtimeDetailsOn(){
 if(typeof data!=='undefined'&&data&&data.prefs&&typeof data.prefs.diagDetails==='boolean')return data.prefs.diagDetails
 return runtime.detailsEnabled!==false
}
function runtimeEntryKey(x){
 return [x.At||0,x.Session||0,x.Round||0,x.Event||''].join('_')
}
function toggleRuntimeEntry(key){
 if(!key)return
 if(runtime.expanded.has(key))runtime.expanded.delete(key)
 else runtime.expanded.add(key)
 runtime.html=''
 renderRuntime()
 const btn=document.querySelector('.rt-head-btn[data-key="'+key.replace(/"/g,'\\"')+'"]')
 btn?.focus()
}
function runtimePage(){
 const tabs=['运行日志','AI 判断','系统状态','异常诊断'].map(t=>
  button('runtimeTab',t,'stab'+(runtime.tab===t?' chosen':''),'data-tab="'+t+'"')).join('')
 const detailed=runtimeDetailsOn()
 return '<section class="runtime"><div class="rt-top"><div class="settings-tabs">'+tabs+'</div>'+
  '<div class="rt-actions">'+
   button('exportDiag','导出脱敏诊断包','btn','title="默认脱敏导出：强制剔除任务、应用名、画面描述与判断理由，仅保留类别、耗时、状态与规则结论"')+
   button('exportDiagFull','导出含本机明细','link','title="仅限本机排查，含任务、应用名、画面描述与判断理由，请勿直接公开分享"')+
   button('clearDiag','清理','link')+
  '</div></div>'+
  '<div class="rt-pref-bar">'+
   toggle('toggleDiagDetails','记录详细观察描述与判断理由',detailed,'aria-label="记录详细观察描述与判断理由"')+
   '<span class="rt-pref-hint">'+(detailed
    ?'新观察保存在本机（含任务、应用、画面与理由）· 对外默认导出自动脱敏'
    :'纯枚举模式 · 新观察仅记脱敏类别与规则结果（不含自由文本）')+'</span>'+
  '</div>'+
  '<div id="rt-warning" role="status"></div><div id="rt-content"></div>'+
  '<p class="rt-note">仅在本机保留最近 600 条 · 绝不写入专注账本，不同步、不分享、不保存原始截图 · 默认导出已自动脱敏，含明细导出仅限本机排查。</p></section>'
}
function rtTime(ms){
 const d=new Date(ms)
 return [d.getMonth()+1,d.getDate()].map(rtPad).join('-')+' '+[d.getHours(),d.getMinutes(),d.getSeconds()].map(rtPad).join(':')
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
   options.map(([k,v])=>'<option value="'+rtEsc(k)+'"'+(filter[field]===String(k)?' selected':'')+'>'+rtEsc(v)+'</option>').join('')+'</select>'
 }
 const sessions=[...new Set(rows.map(x=>x.Session).filter(Boolean))]
 if(filter.session&&!sessions.includes(Number(filter.session)))filter.session=''
 return choose('hours','全部时间',[[1,'近 1 小时'],[24,'近 24 小时'],[168,'近 7 天']])+
  (tab==='AI 判断'?'':choose('module','全部模块',['系统','配置','存储','计时','观察','模型','同步','伙伴','诊断'].map(k=>[k,k])))+
  choose('level','全部级别',['信息','注意','错误'].map(k=>[k,k]))+
  choose('session','全部会话',[[0,'无会话'],...sessions.map(s=>[s,rtTime(s)+' 开始'])])
}
function formatIdleState(idleSec){
 if(idleSec==null||Number.isNaN(Number(idleSec)))return '未记录'
 const n=Math.max(0,Math.floor(Number(idleSec)))
 if(n>=90)return '空闲暂缓（无输入 '+n+' 秒）'
 if(n>=5)return '活跃（无输入 '+n+' 秒）'
 return '活跃'
}
function formatObserveSource(x){
 const src=x.Source
 if(src==='新截图请求')return '新截图请求'
 if(src==='命中画面缓存'||x.Rule==='沿用缓存')return '画面未变 · 命中缓存'
 if(src==='系统或空白窗口'||x.Rule==='系统或空白窗口')return '系统或空白窗口（保持静默）'
 if(src==='跳过规则'||x.Result==='跳过'||x.Result==='已取消')return '规则跳过'+(x.Rule&&x.Rule!=='未收到规则结果'?' · '+x.Rule:'')
 return '未记录'
}
function runtimeBasis(x){
 if(x.Basis&&x.Basis!=='未提供')return x.Basis
 if(x.Reason&&RT_BASIS_SET.has(x.Reason))return x.Reason
 return x.Basis||'未提供'
}
function runtimeReasonText(x){
 if(!x.Reason||RT_BASIS_SET.has(x.Reason))return ''
 return String(x.Reason).trim()
}
function formatRuleDecision(x){
 const r=x.Rule||'未收到规则结果'
 if(r==='未收到规则结果')return r
 if(r==='已发出轻提醒')return '已发出轻提醒 · 连续偏离达到阈值'
 if(r==='持续偏离已提醒并请求角落卡片')return '已发出升级提醒并请求角落卡片 · 持续偏离达 5 分钟'
 if(r==='持续偏离已发出升级提醒')return '已发出升级提醒 · 持续偏离达 5 分钟'
 if(r==='提醒冷却中')return '未提醒 · 处于冷却期'+(x.CooldownSec?'（约剩余 '+x.CooldownSec+' 秒）':'')
 if(r==='首次偏离')return '未提醒 · 首次偏离'
 if(r==='已由用户纠正')return '未提醒 · 已由用户纠正'
 if(r==='与任务相关')return '未提醒 · 与任务相关'
 if(r==='信息不足')return '未提醒 · 信息不足'
 if(r==='沿用缓存')return '未提醒 · 沿用缓存'
 return '未提醒 · '+r
}
function formatAlertTierAndCooldown(x){
 const tier=x.AlertTier&&x.AlertTier!=='无'?x.AlertTier:
  x.Rule==='已发出轻提醒'?'轻提醒':
  x.Rule==='持续偏离已提醒并请求角落卡片'?'角落轻卡片':
  x.Rule==='持续偏离已发出升级提醒'?'升级提醒':'未提醒'
 if(x.UserCorrected||x.Rule==='已由用户纠正')return tier+' · 已由用户纠正'
 if(x.Rule==='已发出轻提醒')return tier+' · 已触发并进入冷却'
 if(x.CooldownSec&&x.CooldownSec>0)return tier+' · 冷却中（剩余 '+x.CooldownSec+' 秒）'
 if(x.Rule==='提醒冷却中')return tier+' · 处于冷却期'
 return tier+' · 未冷却'
}
function runtimeDetailBlocks(x){
 const basis=runtimeBasis(x)
 const reasonText=runtimeReasonText(x)
 const modelSkipped=x.Source==='跳过规则'||x.Source==='系统或空白窗口'||x.Result==='跳过'||x.Result==='已取消'
 const cached=x.Source==='命中画面缓存'||x.Rule==='沿用缓存'
 const reasonDisplay=reasonText?reasonText:(modelSkipped?'未提供（本轮未调用模型）':'未提供')
 const streakText=x.Streak!=null&&x.StreakLimit!=null?x.Streak+' / '+x.StreakLimit:'—'
 return [
  {
   title:'观察状态与上下文',
   items:[
    {label:'任务目标',value:x.Task||'未记录',missing:!x.Task},
    {label:'前台应用',value:x.App||'未记录',missing:!x.App},
    {label:'键鼠状态',value:formatIdleState(x.IdleSec),missing:x.IdleSec==null},
    {label:'观察来源',value:formatObserveSource(x),missing:false}
   ]
  },
  {
   title:'画面描述',
   items:[
    {label:'画面类别',value:x.Summary||'未提供',missing:!x.Summary||x.Summary==='未提供'},
    {label:'具体画面',value:x.Activity||'未提供',missing:!x.Activity}
   ]
  },
  {
   title:'判定理由与依据',
   items:[
    {label:'依据类别',value:cached&&basis==='未提供'?'沿用上次判断':basis,missing:!cached&&basis==='未提供'},
    {label:'判断理由',value:reasonDisplay,missing:!reasonText}
   ]
  },
  {
   title:'规则决策链',
   items:[
    {label:'本轮判定',value:x.Result||'无',missing:false},
    {label:'连续偏离 / 阈值',value:streakText,missing:streakText==='—'},
    {label:'提醒档位与冷却',value:formatAlertTierAndCooldown(x),missing:false},
    {label:'最终动作与原因',value:formatRuleDecision(x),missing:false,strong:true}
   ]
  }
 ]
}
function sanitizeRuntimeRows(rows){
 return (Array.isArray(rows)?rows:[]).map(row=>{
  const copy={...row}
  for(const k of RT_DETAIL_FIELDS)delete copy[k]
  return copy
 })
}
function runtimeEntry(x,expandedSet){
 const set=expandedSet instanceof Set?expandedSet:runtime.expanded
 const judge=x.Event==='判断'
 const bad=x.Level==='错误',warn=x.Level==='注意'||x.Result==='偏离'
 const meta=[x.Session?'会话 '+rtTime(x.Session):'',x.Round?'第 '+x.Round+' 轮':'',x.Model,x.Ms!=null?x.Ms+' ms':''].filter(Boolean)
 const title=judge?'判定 · '+x.Result:x.Event
 const retry=x.Retry==='无'?'':' · '+(x.Retry.startsWith('重试')?'参数不兼容，移除后':'')+x.Retry
 const fault=x.Error==='无'?'':' · '+x.Error
 const issued=x.Rule==='已发出轻提醒'||(x.Rule||'').startsWith('持续偏离')
 const ruleText=formatRuleDecision(x)
 if(!judge){
  return '<article class="rt-entry'+(bad?' rt-error':warn?' rt-warn':'')+'"><time>'+rtEsc(rtTime(x.At))+'</time>'+
   '<div class="rt-kind">'+rtEsc(x.Module)+' · '+rtEsc(x.Level)+'</div><div><b>'+rtEsc(title+fault+retry)+'</b>'+
   (meta.length?'<div class="rt-meta">'+rtEsc(meta.join(' · '))+'</div>':'')+
   '</div></article>'
 }
 const key=runtimeEntryKey(x)
 const open=set.has(key)
 const basis=runtimeBasis(x)
 const reasonText=runtimeReasonText(x)
 const scenePreview=(x.Summary&&x.Summary!=='未提供'?x.Summary:'')+(x.Activity?(x.Summary&&x.Summary!=='未提供'?' · ':'')+x.Activity:'')||'未提供'
 const modelCalled=!(x.Source==='跳过规则'||x.Source==='系统或空白窗口'||x.Result==='跳过'||x.Result==='已取消')
 const reasonPreview=reasonText
  ?(reasonText.length>28?reasonText.slice(0,27)+'…':reasonText)
  :(x.Rule==='沿用缓存'?'沿用缓存':modelCalled?'未提供（依据：'+basis+'）':basis)
 const detailHtml=open?'<div class="rt-detail-grid">'+runtimeDetailBlocks(x).map(block=>
  '<section class="rt-detail-block"><h4>'+rtEsc(block.title)+'</h4><dl>'+
   block.items.map(it=>'<div class="rt-kv"><dt>'+rtEsc(it.label)+'</dt><dd class="'+
    (it.strong?'rt-kv-strong':it.missing?'rt-missing':'')+'">'+rtEsc(it.value)+'</dd></div>').join('')+
  '</dl></section>'
 ).join('')+'</div>':''
 return '<article class="rt-entry rt-judge'+(bad?' rt-error':warn?' rt-warn':'')+(open?' is-open':'')+'"><time>'+rtEsc(rtTime(x.At))+'</time>'+
  '<div class="rt-kind">'+rtEsc(x.Module)+' · '+rtEsc(x.Level)+'</div><div class="rt-body">'+
  '<button type="button" class="rt-head-btn" data-a="runtimeToggle" data-key="'+rtEsc(key)+'" aria-expanded="'+(open?'true':'false')+'">'+
   '<span class="rt-head-title"><b>'+rtEsc(title+fault+retry)+'</b></span>'+
   '<span class="rt-toggle-lbl">'+(open?'收起详情 ▴':'展开详情 ▾')+'</span>'+
  '</button>'+
  (meta.length?'<div class="rt-meta">'+rtEsc(meta.join(' · '))+'</div>':'')+
  '<div class="rt-why">'+
   '<span><em class="rt-chip-lbl">画面</em>'+rtEsc(scenePreview)+'</span>'+
   '<span><em class="rt-chip-lbl">理由</em><span class="'+(reasonText?'':'rt-missing')+'">'+rtEsc(reasonPreview)+'</span></span>'+
   '<strong class="rt-rule-badge'+(issued?' is-issued':'')+'">'+rtEsc(ruleText)+'</strong>'+
  '</div>'+
  detailHtml+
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
  return '<section class="panel"><small>'+rtEsc(name)+'</small><h2>'+rtEsc(state)+'</h2><div>'+rtEsc(last)+'</div>'+
    (fault&&latest!==fault?'<div class="rt-last">最近故障　'+rtEsc(rtTime(fault.At)+' · '+fault.Error)+'</div>':'')+'</section>'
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
 const html=items.length?items.slice(0,runtime.limit).map(x=>runtimeEntry(x,runtime.expanded)).join('')+
  (items.length>runtime.limit?button('runtimeMore','显示更多','light'):''):
  '<div class="empty">'+(runtime.tab==='AI 判断'?'暂无匹配的观察记录。仅在专注中启用 AI 陪伴后才会判断。':'暂无匹配记录')+'</div>'
 if(runtime.html!==html||!$('rt-list').childElementCount)$('rt-list').innerHTML=html
 runtime.html=html
}
if(typeof module!=='undefined')module.exports={
 runtimeMatch,runtimeEntry,runtimeDetailBlocks,formatIdleState,formatObserveSource,
 formatRuleDecision,formatAlertTierAndCooldown,sanitizeRuntimeRows,runtimeEntryKey
}
