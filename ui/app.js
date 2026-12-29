const $=id=>document.getElementById(id),post=(type,data={})=>window.chrome.webview.postMessage({type,...data})
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const paths={
 runtime:'M3 5H21V19H3Z M6 10L9 12L6 14 M12 14H17',
 home:'M3 10 12 3 21 10V20H15V14H9V20H3Z',
 tasks:'M9 6H20M9 12H20M9 18H20 M4 6h.01M4 12h.01M4 18h.01',
 log:'M4 4V9H9 M4 9A9 9 0 1 1 3 14 M12 7V12L16 14',
 review:'M4 20V11M12 20V4M20 20V8',
 settings:'M3 7H7M11 7H21M3 17H13M17 17H21 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7V12L15.5 14',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 play:'M6 4 20 12 6 20Z',
 right:'M9 5 16 12 9 19',
 left:'M15 5 8 12 15 19',
 down:'M6 9 12 15 18 9',
 check:'M4 13 9 18 20 6',
 stack:'M3 6H21 M3 12H16 M3 18H12',
 pip:'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z M12 12h6v5h-6Z',
 sidebar:'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z M9 3v18',
 close:'M5 5 19 19 M5 19 19 5',
 shield:'M12 3 20 6V11Q20 18 12 21Q4 18 4 11V6Z M8 12L11 15L16 9',
 star:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3 M19 2V8M16 5H22',
 pause:'M8 5V19M16 5V19',
 repeat:'M3 11A9 9 0 1 1 7 19M3 5V11H9',
 calendar:'M4 5H20V21H4Z M4 10H20 M8 3V7M16 3V7',
 edit:'M4 16 16 4 20 8 8 20 3 21Z M14 6 18 10',
 folder:'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
 plus:'M12 5V19M5 12H19',
 trash:'M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7',
 partner:'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c0-3 2.5-5 5-5s5 2 5 5M14 20c0-2.2 1.8-4 4-4s3 1.2 3 3',
 help:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.2-2.3 3.7M12 17h.01',
 lock:'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z',
 book:'M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22ZM20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 22Z',
 copy:'M9 9h10v11H9ZM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
 coffee:'M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM17 9h2a2 2 0 0 1 0 4h-2',
 send:'M4 12 20 4 14 20 11 13Z'
}
const I=k=>'<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="'+(paths[k]||paths.star)+'" '+(k==='play'?'fill="currentColor"':'')+'/></svg>'

/* ===== core.js v0.4.1 新契约安全封装（存在即用，缺省兜底） ===== */
function safeOvertimeLabel(spentMs,planMs){
 if(typeof formatOvertimeLabel==='function')return formatOvertimeLabel(spentMs,planMs)
 if(!planMs||spentMs<planMs)return '已投入'
 const diff=spentMs-planMs
 return diff<1000?'已达预计时间':'已超出 '+fmt(diff)
}
function safeDurationHuman(min){
 if(typeof formatDurationHuman==='function')return formatDurationHuman(min)
 const n=Math.max(0,Math.round(Number(min)||0))
 if(!n)return '未设时长'
 if(n<120)return n+' 分'
 const h=Math.floor(n/60),m=n%60
 return m?h+' 小时 '+m+' 分':h+' 小时'
}
function safeRelativeDate(isoDate,todayIso){
 if(typeof formatRelativeDate==='function')return formatRelativeDate(isoDate,todayIso)
 if(!isoDate)return ''
 const tIso=todayIso||todayIsoString()
 const d1=new Date(isoDate+'T00:00:00'),d0=new Date(tIso+'T00:00:00')
 const diff=Math.round((d1-d0)/86400000)
 if(diff===0)return '今天'
 if(diff===1)return '明天'
 if(diff===-1)return '昨天'
 if(d1.getFullYear()===d0.getFullYear())return (d1.getMonth()+1)+'/'+d1.getDate()
 return d1.getFullYear()+'/'+(d1.getMonth()+1)+'/'+d1.getDate()
}
function safeDueTag(isoDate,todayIso){
 if(typeof formatDueTag==='function'){const res=formatDueTag(isoDate,todayIso);return res||{text:'',overdue:false}}
 if(!isoDate)return {text:'',overdue:false}
 const tIso=todayIso||todayIsoString()
 const d1=new Date(isoDate+'T00:00:00'),d0=new Date(tIso+'T00:00:00')
 const diff=Math.round((d1-d0)/86400000)
 if(diff<0)return {text:'超期 '+Math.abs(diff)+' 天',overdue:true}
 if(diff===0)return {text:'今日截止',overdue:false}
 if(diff===1)return {text:'明日截止',overdue:false}
 return {text:'截止 '+safeRelativeDate(isoDate,tIso),overdue:false}
}
function safeMergeSegments(segments){
 if(typeof mergeSemanticSegments==='function')return mergeSemanticSegments(segments)
 const out=[]
 for(const g of (segments||[])){
  const prev=out.at(-1)
  if(prev&&prev.activity===g.activity&&prev.level===g.level){
   prev.end=Math.max(prev.end,g.end);prev.count=(prev.count||1)+(g.hits||1)
  }else{
   out.push({start:g.start,end:g.end,level:g.level,activity:g.activity,count:g.hits||1})
  }
 }
 return out
}
function safeActiveWindow(entries,from){
 if(typeof activeTimeWindow==='function')return activeTimeWindow(entries,from)
 const endDay=shift(from,1)
 let minH=24,maxH=0,has=false
 for(const r of (entries||[])){
  for(const [a,b] of (r.spans||[])){
   const s=Math.max(from,a),e=Math.min(endDay,b)
   if(e<=s)continue
   has=true
   minH=Math.min(minH,(s-from)/3600000)
   maxH=Math.max(maxH,(e-from)/3600000)
  }
 }
 let startHour=8,endHour=24
 if(has){
  startHour=Math.max(0,Math.floor(minH)-1)
  if(startHour%2===1)startHour=Math.max(0,startHour-1)
  endHour=Math.min(24,Math.ceil(maxH)+1)
  if(endHour-startHour<4)endHour=Math.min(24,startHour+4)
  if(endHour-startHour<4)startHour=Math.max(0,endHour-4)
 }
 const span=endHour-startHour
 const step=span<=6?1:span<=12?2:4
 const marks=[]
 for(let h=startHour;h<=endHour;h+=step)marks.push(String(h).padStart(2,'0')+':00')
 if(marks.at(-1)!==String(endHour).padStart(2,'0')+':00')marks.push(String(endHour).padStart(2,'0')+':00')
 return {startHour,endHour,marks}
}
function safeExtendPlan(row,addMs,now){
 if(typeof extendSessionPlan==='function')return extendSessionPlan(row,addMs,now)
 const spent=stats(row).spent
 row.plan=Math.max(row.plan||0,spent)+addMs
 row.over=false
 return row.plan
}
function safeDiagnoseDay(entries,from,to){
 const d=diagnoseDay(entries,from,to)
 if(d&&d.estimateStatus)return d
 const plannedCount=(entries||[]).filter(r=>r.end&&r.plan>0).length
 const estimateStatus=(d.over.length||d.under.length)?'has_diff':(plannedCount>0?'all_ok':'no_plan')
 return {...d,plannedCount,estimateStatus}
}

/* ===== core.js v0.5 新契约安全封装（存在即用，缺省兜底） ===== */
function ensureV05Data(out){

 if(!out.dayDigests||typeof out.dayDigests!=='object')out.dayDigests={}
 if(!out.restDays||typeof out.restDays!=='object')out.restDays={}
 if(Array.isArray(out.rows)){
  for(const r of out.rows){
   if(r&&typeof r==='object'){
    r.privateOnly=Boolean(r.privateOnly)
    r.offline=Boolean(r.offline)
   }
  }
 }
 if(out.live&&typeof out.live==='object'){
  out.live.privateOnly=Boolean(out.live.privateOnly)
  out.live.offline=Boolean(out.live.offline)
 }
 return out
}

function safeCreateOfflineRow({task:tName,minutes,note='',criteria:cText='',dateMs=Date.now(),privateOnly=false}){
 if(typeof createOfflineRow==='function'){
  const r=createOfflineRow({task:tName,minutes,note,criteria:cText,dateMs,privateOnly})
  if(r&&typeof r==='object')return r
 }
 const mins=Math.max(1,Math.min(720,Math.round(Number(minutes)||30)))
 const now=Date.now()
 const targetDay=day(dateMs)
 const isToday=targetDay===day(now)
 const endMs=isToday?now:(targetDay+20*3600000)
 const startMs=Math.max(targetDay,endMs-mins*60000)
 const row=startRow(String(tName||'离线学习').trim(),mins*60000,startMs,cText)
 row.id='off_'+now+'_'+(++idSeq)
 row.end=endMs;row.last=endMs
 row.spans=[[startMs,endMs,'work']]
 row.result='已完成'
 row.note=String(note||'').trim()
 row.offline=true
 row.privateOnly=Boolean(privateOnly)
 return row
}

function scenery(){
 let seed=423
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function hill(points,fill,trees=0){
  const list=[];let forest=''
  for(let i=1;i<points.length;i++){
   let [x,y]=points[i-1],[x2,y2]=points[i]
   for(let a=x;a<x2;a+=2){
    const b=y+(y2-y)*(a-x)/(x2-x)+rand()*2
    list.push(a+','+b.toFixed(1))
    if(trees&&rand()>.35){
      let h=(rand()*.75+.25)*trees*(a/900)**2
      forest+='<use href="#fir" transform="translate('+a+' '+(b+2)+') scale('+h/100+')"/>'
    }
   }
  }
  return '<g fill="'+fill+'"><polygon points="'+list.join(' ')+' 905,330 -5,330"/>'+forest+'</g>'
 }
 let water=''
 for(let i=0;i<160;i++){
   let y=190+rand()*90,x=450+rand()*440
   water+='<path stroke="'+(Math.abs(x-645)<35?'#ffdf9f':'#eff5e7')+'" opacity=".55" d="M'+x+' '+y+'h'+(rand()*32)+'"/>'
 }
 return `<svg class="land" viewBox="0 0 900 310" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#bedbd6"/><stop offset=".53" stop-color="#fae8c8"/><stop offset="1" stop-color="#97c4bc"/></linearGradient>
 <linearGradient id="mist"><stop stop-color="#e5f1e9"/><stop offset=".3" stop-color="#e3f1e8" stop-opacity=".97"/><stop offset=".59" stop-color="#e4f0e8" stop-opacity=".15"/><stop offset=".85" stop-color="#e4f0e8" stop-opacity="0"/></linearGradient>
 <path id="fir" d="M0 -100 -9 -62 -5 -64 -14 -37 -9 -39 -19 -7 -2 -9 -2 0H2V-9L20 -6 9 -40 15 -36 5 -64 10 -61Z"/>
 </defs>
 <path fill="url(#sky)" d="M0 0H900V310H0Z"/>
 <circle cx="644" cy="89" r="45" fill="#ffedc6" opacity=".37"/><circle cx="644" cy="89" r="34" fill="#ffcd83"/>
 <g fill="#fff9e9" opacity=".55"><path d="M433 83q36-2 56-11 26-9 40 3 22-4 48 7Z"/><path d="M676 44q29-6 48-4 32-20 53-4 24-1 47 8Z"/></g>
 ${hill([[0,161],[408,114],[462,129],[541,90],[565,108],[596,118],[647,143],[712,116],[780,74],[808,93],[857,107],[905,72]],'#b4ccc0')}
 ${hill([[0,155],[400,105],[475,126],[549,146],[629,164],[690,147],[731,140],[795,105],[839,98],[905,68]],'#83aea5',9)}
 ${hill([[0,128],[410,117],[487,156],[540,164],[593,185],[680,175],[725,166],[786,135],[839,147],[905,124]],'#518c83',17)}
 <path fill="#accfbe" d="M0 187H900V310H0Z"/>${water}
 ${hill([[0,143],[344,151],[468,179],[498,197],[590,221],[674,255],[753,223],[819,190],[905,177]],'#377567',26)}
 ${hill([[0,203],[407,187],[460,216],[615,272],[720,230],[788,206],[838,173],[905,144]],'#23594f',54)}
 <g stroke="#385e54" stroke-width="2.1" stroke-linecap="round" fill="none"><path d="M556 57q8-2 13 5 2-8 11-9M593 38q5-1 9 4 2-5 8-6M534 51q5-1 8 4 2-6 7-7"/></g>
 <path fill="url(#mist)" d="M0 0H900V310H0Z"/></svg>`
}
const scene=scenery(),pages={runtime:'运行控制台',home:'今日专注',tasks:'目标待办',log:'时间记录',review:'每日复盘',partner:'结伴共学',settings:'陪伴设置'}
const tones=['#2E7E64','#C9893F','#5A8CAF','#8C6E99','#739B52']
const appPalette=['#2E7E64','#5A8CAF','#C9893F','#8C6E99','#739B52','#BE6A5C']
const color=t=>tones[Array.from(t).reduce((a,c)=>a+c.charCodeAt(0),0)%tones.length]
const modal=$('modal')

let data=ensureV05Data(normalizeData()),page='home',chosen=day(Date.now()),nowDay=chosen,models=[],presets=[],keys={},autoStart=false
let task='',criteria='',plan=25,observe=false,verify=false,criteriaOpen=false
let vision={},lastSave=0,lastClock=0,lastIsland='',msgTimer,confirmFn,notifyText='',idSeq=0,testState=null
let idleReturn=null,idleReturnTimer=null,lastArchivedId=''
let taskList=[],taskDir='',taskDirDefault=true,taskFilter='all',collapsedTasks=new Set()
let decomposeState={open:false,text:'',busy:false,id:'',items:[],error:'',editingInput:false,editingDurIdx:-1}
let railManual=null // null: 跟随视口 (<960px 自动 Rail), true: 强制收起, false: 强制展开
let logRangeMode='active' // 'active' | 'full'
let settingsTab='habits' // 'habits' | 'ai' | 'data' | 'partner'
let obState={open:false,step:1,mode:'choose',code:'',pass:'',myNick:'',busy:false,error:'',preview:null}
let manualState={open:false,tab:'start'}
let _checkBaseRows=null

const live=()=>data.live, rows=()=>live()?[live(),...data.rows]:data.rows
const currentPreset=()=>presets.find(p=>p.id===data.cloud.provider)||presets[0]||{id:'siliconflow',name:'硅基流动 SiliconFlow',baseUrl:'',isDomestic:true,note:'',models:[]}
const enginePayload=()=>({
 engine:data.engine,
 model:data.model,
 provider:data.cloud.provider,
 cloudModel:data.cloud.model,
 customUrl:data.cloud.customUrl,
 directDomestic:data.cloud.directDomestic
})

window.vigilBusy=()=>Boolean(live())
function save(internal=false){
 lastSave=Date.now()
 if(!internal){
  try{partnerSaved()}catch{toast('共享整理失败，已保留本机记录')}
 }
 post('save',{data})
}
function toast(s){$('toast').textContent=s;clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('toast').textContent='',4200)}
function button(a,s,cls='btn',extra=''){return '<button class="'+cls+'" data-a="'+a+'" '+extra+'>'+s+'</button>'}
function icon(a,k,title,extra=''){return button(a,I(k),'icon','aria-label="'+esc(title)+'" title="'+esc(title)+'" '+extra)}
function toggle(a,label,on,extra=''){return button(a,'<span class="switch"></span>'+(label?'<span>'+label+'</span>':''),'toggle '+(on?'on':''),'role="switch" aria-checked="'+!!on+'" '+extra)}

function updateRailUI(){
 const aside=$('rail')
 if(!aside)return
 const narrow=window.innerWidth<960
 const collapsed=railManual===null?narrow:railManual
 aside.classList.toggle('rail-compact',collapsed)
 aside.classList.toggle('rail-force-open',railManual===false)
 const toggle=aside.querySelector('.rail-toggle')
 if(toggle){
  const label=collapsed?'展开侧栏':'收起侧栏'
  toggle.title=label
  toggle.setAttribute('aria-label',label)
  toggle.querySelector('.nav-lbl').textContent=label
 }
}
window.addEventListener('resize',updateRailUI)

function syncDialogFade(){
 const wrap=modal.querySelector('.dlg-body-wrap')
 const body=modal.querySelector('.dlg-body')
 if(!wrap||!body)return
 const hasMore=body.scrollHeight-body.scrollTop-body.clientHeight>6
 wrap.classList.toggle('has-more',hasMore)
}

function ask(title,body,ok,fn,remove=false,wide=false,opts={}){
 confirmFn=fn
 modal.classList.toggle('wide',!!wide)
 const delLabel=opts.deleteLabel||'删除'
 const delCls=opts.deleteClass||'danger'
 const footNote=opts.footNote?'<span class="dlg-foot-note">'+esc(opts.footNote)+'</span>':''
 modal.innerHTML='<div class="pair dlg-head"><h2>'+esc(title)+'</h2>'+icon('close','close','关闭')+'</div>'+
  '<div class="dlg-body-wrap"><div class="dlg-body">'+body+'</div></div>'+
  '<div class="buttons">'+(remove?button('delete',delLabel,delCls):footNote)+button('close','取消','btn')+(ok?button('ok',ok,'primary',opts.okDisabled?'disabled':''):'')+'</div>'
 if(!modal.open)modal.showModal()
 const bodyEl=modal.querySelector('.dlg-body')
 if(bodyEl){
  bodyEl.addEventListener('scroll',syncDialogFade,{passive:true})
  requestAnimationFrame(syncDialogFade)
 }
}

function inputTask(){
 if($('task'))task=$('task').value
 if($('criteria'))criteria=$('criteria').value
}
function navigate(p){
 inputTask()
 if(p==='partner'&&!(partnerActive()))p='home'
 page=p;chosen=day(Date.now());draw();document.querySelector('main').scrollTop=0
 if((p==='home'||p==='partner')&&partnerActive()&&!verify)triggerPartnerSync(false)
}
function dateLabel(t){const d=new Date(t);return (d.getMonth()+1)+' 月 '+d.getDate()+' 日 · 星期'+'日一二三四五六'[d.getDay()]}
function duration(){return plan?plan+' 分钟':'不设时长'}

function heading(){
 let n=k=>button(k,I(k)+'<span class="nav-lbl">'+pages[k]+'</span>',page===k?'chosen':'','title="'+pages[k]+'"')
 const partnerNav=partnerActive()?n('partner'):''
 $('nav').innerHTML=n('home')+n('tasks')+n('log')+n('review')+partnerNav
 const privText=(window.vigilCloud?.state.enabled?'已开启个人云':'本机记录')+' · '+(data.engine==='cloud'?'云端 AI':'本机 AI')
 const privHtml=esc(privText)

 $('foot').innerHTML=(live()&&page!=='home'?button('home',I('clock')+'<span class="nav-lbl" id="mini"></span>','chosen','title="返回进行中的任务"'):'')+
  n('runtime')+n('settings')+
  button('openManual',I('help')+'<span class="nav-lbl">使用手册</span>','','title="使用手册与注意事项"')+
  '<div class="foot-sep"></div>'+
  button('privacyInfo',I('shield')+'<span class="nav-lbl">'+privHtml+'</span>','privacy-btn','title="'+privText+'（点击查看隐私说明）"')+
  button('toggleRail',I('sidebar')+'<span class="nav-lbl"></span>','rail-toggle')
 updateRailUI()

 const dates=page==='log'||page==='review'
 const badge=engineBadge(data,models,keys,presets)
 const isToday=chosen===nowDay
 const dateCtrl='<div class="row range">'+
  button('today',isToday?'今天':'回到今天','today-btn '+(isToday?'is-here':'is-away'),isToday?'disabled':'')+
  icon('prev','left','前一天')+
  '<b class="range-lbl">'+new Date(chosen).getFullYear()+' 年 '+dateLabel(chosen)+'</b>'+
  icon('next','right','后一天',isToday?'disabled':'')+
 '</div>'
 const dirBtn=page==='tasks'?button('openTaskDir',I('folder')+'目录','dir-icon-btn','title="本地任务目录：'+esc(taskDir||'默认目录')+'（点击打开文件夹）"'):''
 const pPill=page==='home'?partnerPresencePill():''
 const statusBtn=page==='runtime'||page==='settings'||page==='home'&&!observe?'':button('settings','<i class="dot '+(badge.ready?'good':'')+'"></i>'+esc(badge.text),'status','title="点击前往 AI 引擎与隐私设置"')
 $('header').innerHTML='<div class="row"><h1>'+pages[page]+'</h1>'+(page==='home'||page==='partner'?'<span class="date">'+dateLabel(nowDay)+'</span>':'')+'</div>'+
  '<div class="hdr-right">'+(dates?dateCtrl:(pPill+dirBtn+statusBtn))+'</div>'
}

function showPrivacyDialog(){
 const isCloud=data.engine==='cloud'
 const p=currentPreset()
 ask('数据与隐私边界',
  '<p>Vigil 始终把你的数据主权放在第一位：</p>'+
  '<div class="privacy-callout'+(isCloud?' is-cloud':'')+'">'+I('shield')+'<div><strong>'+(isCloud?'当前模式：云端实时分析（记录仍存本机）':'当前 AI 模式：本机运行')+'</strong><br>'+
  (isCloud
   ?'仅在你主动开启「AI 陪伴」时，向你所选的 <strong>'+esc(p.name)+'</strong> 发送当前屏幕缩略图用于瞬时理解，<strong>不保存截图文件</strong>。'
   :'画面仅在本机 Ollama 内存中分析，不经由任何外部服务器。')+
  '</div></div>'+
  '<p>· 个人云同步自愿开启，选中资料本机加密后上传。结伴仅分享可见统计和主动发布内容。</p><p>· 所有专注记录保存在本机 <code>sessions.json</code>，目标待办保存在你指定的本地 Markdown 目录。</p>'+
  '<p>· API Key 使用 Windows DPAPI 独立加密保存于 <code>secrets.dat</code>，绝不写入明文记录或诊断日志。</p>',
  '前往隐私与引擎设置',()=>{settingsTab='ai';navigate('settings')})
}

function firstStepsCard(){
 if(live())return ''
 const picks=pickTodayFirstSteps(taskList,3,todayIsoString())
 const empty=taskList.length?'暂时没有可开始的行动。':'还没有目标，先写下一件想做的小事。'
 return `<section class="first-steps">
  <div class="fs-head"><h2>今天第一步</h2>${button('tasks','全部目标'+I('right'),'link')}</div>
  ${!picks.length?`<div class="fs-empty"><p>${empty}</p>${button('newTask',I('plus')+'新建目标','light')}</div>`:
  `<div class="fs-list">${picks.map(p=>`<div class="fs-item">
   <div class="fs-main">
    <div class="fs-title clip" title="${esc([p.breadcrumb,p.task.title].filter(Boolean).join(' · '))}">${esc(p.task.title)}</div>
    ${p.task.firstStep?'<div class="fs-step clip" title="'+esc(p.task.firstStep)+'"><span class="arrow">↳</span>'+esc(p.task.firstStep)+'</div>':''}
   </div>
   <div class="fs-acts">
    ${button('taskWarmup','先做 5 分钟','light','data-tid="'+esc(p.task.id)+'"')}
    ${button('taskStart','按 '+p.suggestedMin+' 分开始','btn','data-tid="'+esc(p.task.id)+'"')}
   </div>
  </div>`).join('')}</div>`}
 </section>`
}

function home(){
 const r=live()
 const showCrit=criteriaOpen||Boolean(criteria.trim())
 const aiCtrl=!r
  ?(observe
    ?`${toggle('ai','AI 陪伴',true)}<div class="seg" role="group" aria-label="切换 AI 引擎">${button('engLocal','本地','seg-btn'+(data.engine==='local'?' chosen':''))}${button('engCloud','云端','seg-btn'+(data.engine==='cloud'?' chosen':''))}</div><small id="state"></small>`
    :`${toggle('ai','AI 陪伴 · 仅计时',false)}`)
  :(observe
    ?`<span class="ai-live-chip"><i class="dot good pulse"></i>${data.engine==='cloud'?'云端陪伴中':'本地陪伴中'}</span>${toggle('ai','',true,'aria-label="停止 AI 陪伴"')}<small id="state"></small>`
    :`${toggle('ai','AI 陪伴',false)}<small id="state" class="hidden"></small>`)

 const idleTools=!r?`<div class="idle-tools">
  ${!showCrit?button('openCriteria',I('plus')+'添加完成标准','crit-add-btn'):'<span></span>'}
  ${button('managePresets',I('settings')+'常用预设','preset-mgr-btn')}
 </div>`:''

 return `<div class="${r?'focus-running':'focus-start'}"><section class="hero ${r?'hero-live':'hero-idle'}">${r?'':scene}
  ${r
   ?`<div class="hero-top">${button('setTabFocus',I('settings')+'专注外观','fx-open')}<div id="aiLine">${aiCtrl}</div></div>
     ${focusStage(data.prefs.focus,focusProgress(stats(r).spent,r.plan))}`
   :`<div class="hero-top"><h2 class="greet">开始今天这一段</h2><div id="aiLine">${aiCtrl}</div></div>`}
  <div class="ctrl-wrap">
   <div class="control">${r
    ?`<div class="live-meta"><b class="task clip" title="${esc(r.task)}">${esc(r.task)}</b>${r.criteria?'<small class="clip criteria-tag">标准：'+esc(r.criteria)+'</small>':''}</div>
      <div class="live-btns">${button('switch','切换任务','link')}${button('island',I('pip')+(data.island?'收起浮条':'显示浮条'),'link')}${button('pause',I(r.paused?'play':'pause')+(r.paused?'继续':'暂停'),'light')}${button('end','结束任务','btn-end')}</div>`
    :`${I('edit')}<input id="task" maxlength="90" aria-label="任务名称" placeholder="这段时间，想做什么？" value="${esc(task)}">${button('duration',I('clock')+duration()+I('down'),'','id="duration"')}${button('start',I('play')+'开始专注','primary')}`}
   </div>
   ${r&&partnerActive()?`<div class="live-priv-row">${button('toggleLivePrivate',I('lock')+(r.privateOnly?'本段仅自己可见 · 不会共享给 TA':'仅自己可见（不共享给 TA）'),'live-priv-btn'+(r.privateOnly?' is-private':''),'title="点击切换本段是否向伴侣隐藏"')}</div>`:''}
   ${!r&&showCrit?`<div class="criteria-row">${I('target')}<input id="criteria" maxlength="120" aria-label="本段完成标准（可选）" placeholder="本段做到什么算完？（可选，例如：读完引言并摘 3 条笔记）" value="${esc(criteria)}">${icon('closeCriteria','close','收起完成标准')}</div>`:''}
   ${idleTools}
  </div>
 </section>
 ${firstStepsCard()}
  </div>
  <div id="notice"></div>
  <div id="idleBar"></div>
 <div id="daily"></div>`
}

function renderTaskNode(node,depth=0){
 const t=node.task,hasKids=node.children.length>0,folded=collapsedTasks.has(t.id)
 const today=todayIsoString()
 const donePct=node.leafTotal?Math.round(node.leafDone*100/node.leafTotal):0
 const isBranch=hasKids||t.level!=='action'
 const isOverSpent=t.timeEstimate>0&&t.timeSpent>t.timeEstimate

 const metaBits=[]
 if(!isBranch){
  const spentCls=isOverSpent?'meta-over':''
  metaBits.push('<span>已投 <span class="'+spentCls+'">'+formatMinutes(t.timeSpent)+'</span>'+(t.timeEstimate?' / 预计 '+formatMinutes(t.timeEstimate):'')+'</span>')
 }
 if(t.scheduled){
  const rel=safeRelativeDate(t.scheduled,today)
  metaBits.push('<span>'+(rel==='今天'?'今日计划':rel==='明天'?'明日计划':'计划 '+rel)+'</span>')
 }
 if(t.due){
  const dt=safeDueTag(t.due,today)
  if(dt&&dt.text)metaBits.push('<span class="'+(dt.overdue?'meta-overdue':'')+'">'+esc(dt.text)+'</span>')
 }
 if(t.mentalEffort){
  metaBits.push('<span>负荷 '+t.mentalEffort+'/5</span>')
 }

 const specialBadges=[
  t.status==='paused'?'<span class="sub-badge is-paused">已搁置</span>':'',
  t.recurrence?'<span class="sub-badge is-recur">重复</span>':'',
  t.isLegacy?'<span class="sub-badge is-legacy" title="兼容原有 Obsidian TaskNotes 文件">TaskNotes</span>':''
 ].filter(Boolean).join('')

 const rightSide=isBranch
  ?`<div class="task-side-prog">
     <div class="task-hover-acts">
      ${icon('newChildTask','plus','新建子项','data-tid="'+esc(t.id)+'"')}
      ${icon('editTask','edit','编辑节点','data-tid="'+esc(t.id)+'"')}
      ${t.status!=='done'&&!live()?icon('taskStart','play','直接开始','data-tid="'+esc(t.id)+'"'):''}
     </div>
     <div class="prog-nums">
      ${node.leafTotal?'<span class="prog-cnt">'+node.leafDone+'/'+node.leafTotal+' 项</span><span class="mini-bar"><i style="width:'+donePct+'%"></i></span>':''}
      <span class="prog-time">${formatMinutes(node.totalSpentMin)}${node.totalEstimateMin?' / '+formatMinutes(node.totalEstimateMin):''}</span>
     </div>
    </div>`
  :`<div class="task-leaf-acts">
     ${t.status!=='done'&&!live()?button('taskWarmup','5 分热身','light','data-tid="'+esc(t.id)+'"')+button('taskStart','开始','btn','data-tid="'+esc(t.id)+'"'):''}
     ${icon('editTask','edit','编辑节点','data-tid="'+esc(t.id)+'"')}
    </div>`

 const rowHtml=`<div class="task-row lv-${t.level}">
  ${hasKids?button('toggleFold',I(folded?'right':'down'),'fold-btn','data-tid="'+esc(t.id)+'" aria-label="'+(folded?'展开':'收起')+'"'):'<span class="fold-gap"></span>'}
  ${button('toggleTaskDone',t.status==='done'?I('check'):'','chk-btn st-'+t.status,'data-tid="'+esc(t.id)+'" title="点击勾选完成或恢复进行中" aria-label="切换完成状态"')}
  <div class="task-body">
   <div class="task-title-line">
    <span class="task-title ${t.status==='done'?'is-done':''}">${esc(t.title)}</span>
    ${specialBadges}
   </div>
   ${metaBits.length?'<div class="task-meta">'+metaBits.join('')+'</div>':''}
   ${t.firstStep?'<div class="task-step"><span class="arrow">↳</span>第一步：'+esc(t.firstStep)+'</div>':''}
  </div>
  ${rightSide}
 </div>`
 const childrenHtml=hasKids&&!folded?'<div class="task-children">'+node.children.map(ch=>renderTaskNode(ch,depth+1)).join('')+'</div>':''
 return depth===0?'<section class="task-card">'+rowHtml+childrenHtml+'</section>':'<div class="task-branch">'+rowHtml+childrenHtml+'</div>'
}

function tasksPage(){
 const counts={all:taskList.length,'in-progress':0,planning:0,paused:0,done:0}
 for(const t of taskList)if(counts[t.status]!==undefined)counts[t.status]++
 const filters=[['all','全部'],['in-progress','进行中'],['planning','规划中'],['paused','已搁置'],['done','已完成']]
 const roots=buildTaskTree(taskList,taskFilter)
 return `<div class="tasks-top">
  <div class="filter-pills">${filters.map(([k,lbl])=>button('taskFilter',lbl+' '+counts[k],'fpill'+(taskFilter===k?' chosen':''),'data-st="'+k+'"')).join('')}</div>
  <div class="tasks-actions">
   ${icon('reloadTasks','repeat','重新扫描本地目录')}
   ${button('openDecompose',I('star')+'口述想法，AI 帮拆解','light')}
   ${button('newTask',I('plus')+'新建节点','primary')}
  </div>
 </div>
 ${roots.length?'<div class="task-tree">'+roots.map(r=>renderTaskNode(r,0)).join('')+'</div>':
  '<div class="panel"><div class="empty" style="padding:10px 0">'+I('tasks')+(taskList.length?'当前筛选条件下暂无匹配节点，可切回「全部」查看。':'还没有本地目标。按 Win + H 口述想法让 AI 帮拆解，或手动新建第一个目标。')+'</div>'+
  (!taskList.length?'<div class="row" style="margin-top:8px">'+button('openDecompose',I('star')+'口述想法，AI 帮拆解','primary')+button('newTask',I('plus')+'手动新建','btn')+'</div>':'')+'</div>'}`
}

function big(ms){
 if(!ms||ms<=0)return '0<em>分钟</em>'
 const n=Math.floor(ms/60000)
 if(n>59)return Math.floor(n/60)+'<em>小时</em> '+n%60+'<em>分</em>'
 if(n)return n+'<em>分钟</em>'
 const sec=Math.floor(ms/1000)
 return sec>0?sec+'<em>秒</em>':'0<em>分钟</em>'
}

function summary(p,from,allowToggle=false){
 const isFull=!allowToggle||logRangeMode==='full'
 const win=isFull?{startHour:0,endHour:24,marks:['00:00','04:00','08:00','12:00','16:00','20:00','24:00']}:safeActiveWindow(p.entries,from)
 const wStart=from+win.startHour*3600000,wEnd=from+win.endHour*3600000,wSpan=Math.max(1,wEnd-wStart)
 let pieces='',list=p.entries
 for(const r of list)for(let [a,b,k] of (r.spans||[])){
  a=Math.max(wStart,a);b=Math.min(wEnd,b);if(b<=a)continue
  const bg=k==='break'?'#D8B39A':k==='idle'?'#B2BFB7':color(r.task)
  const tag=k==='break'?' 离开/休息':k==='idle'?' 无输入':''
  pieces+='<b title="'+esc(r.task)+' '+hm(a)+'–'+hm(b)+tag+'" style="background:'+bg+';left:'+100*(a-wStart)/wSpan+'%;width:max(3px,'+100*(b-a)/wSpan+'%)"></b>'
 }
 const rangeToggle=allowToggle?`<div class="seg" role="group" aria-label="时间轴范围">${button('logRangeActive','活跃时段','seg-btn'+(logRangeMode==='active'?' chosen':''))}${button('logRangeFull','全天 24h','seg-btn'+(logRangeMode==='full'?' chosen':''))}</div>`:''
 return `<section class="strip">
  <div class="strip-top">
   <div class="summary">
    <div><small>${I('clock')}累计投入</small><strong>${big(p.spent)}</strong></div>
    <div><small>${I('stack')}不同任务</small><strong>${p.groups.length}<em>项</em></strong></div>
    <div><small>${I('check')}完成次数</small><strong>${list.filter(r=>r.result==='已完成'&&day(r.end)===from).length}<em>次</em></strong></div>
   </div>
   ${rangeToggle}
  </div>
  <div class="track">${pieces}</div>
  <div class="marks">${win.marks.map(x=>'<span>'+(String(x).includes(':')?x:x+':00')+'</span>').join('')}</div>
 </section>`
}

function logItem(r,from){
 const s=stats(r,from,shift(from,1)),bk=breakTime(r,from,shift(from,1)),current=r===live()
 const apps=r.offline?[]:appBreakdown(r,3)
 const statusTxt=current?(r.paused?'已暂停':'进行中'):(r.result||'已归档')
 const pillCls=statusTxt==='已完成'?'pill is-done':(statusTxt==='已暂停'?'pill is-warm':'pill')
 const timeStr=r.offline?('离线学习 · 补记 '+fmt(s.spent)):(hm(r.start)+' – '+(current?'现在':(day(r.end)!==day(r.start)?'次日 ':'')+hm(r.end)))
 const planStr=r.offline?'':(r.plan?' · 预计 '+fmt(r.plan):' · 未设预计')
 const extraStr=(s.idle>=60000?' · 无输入 '+fmt(s.idle):'')+(bk>=60000?' · 离开 '+fmt(bk):'')
 const appMiniHtml=apps.length
  ?`<span class="mini-app-bar">${apps.map((a,i)=>'<i style="width:'+a.pct+'%;background:'+appPalette[i%appPalette.length]+'"></i>').join('')}</span>`+
   `<span class="app-mini-tags">${apps.map(a=>'<span class="app-mini-tag">'+esc(a.name)+' '+Math.max(1,Math.round(a.ms/60000))+'m</span>').join('')}</span>`
  :''
 const offlineTag=r.offline?'<span class="pill is-offline">离线学习</span>':''
 const privTag=(partnerActive()&&r.privateOnly)?'<span class="pill is-priv" title="本段仅自己可见">'+I('lock')+'私密</span>':''
 return `<div class="log-entry">
  <div class="log-row-1">
   ${button(current?'home':'edit','<i class="dot" style="background:'+color(r.task)+'"></i><span class="log-title-txt clip">'+esc(r.task)+'</span>'+(r.criteria?'<span class="log-crit clip">· '+esc(r.criteria)+'</span>':''),'log-title-btn','data-id="'+r.id+'"')}
   <div class="log-r1-right">
    ${offlineTag}${privTag}
    <span class="${pillCls}">${esc(statusTxt)}</span>
    <span class="t">${fmt(s.spent)}</span>
    ${current?button('home','查看','link'):(live()?'':button('again',I('repeat')+'再做一次','btn-again','data-id="'+r.id+'"'))+icon('edit','edit','查看详情与复盘','data-id="'+r.id+'"')}
   </div>
  </div>
  <div class="log-row-2">
   <span>${timeStr}${planStr}${extraStr}</span>
   ${appMiniHtml}
  </div>
  ${r.note?'<div class="log-row-3">'+esc(r.note)+'</div>':''}
 </div>`
}

function paintFocusTotal(root){
 const to=shift(nowDay,1),p=period(rows(),nowDay,to)
 if(!root.updateTimeline){
  const recent=lastArchivedId&&!live()?button('edit','补写上一段','link','data-id="'+esc(lastArchivedId)+'"'):''
  root.innerHTML=`<section class="focus-total" aria-label="今日投入时间轴">
   <div class="row">${I('clock')}今日累计投入<strong></strong></div>
   <div class="row">${recent}${focusTimeline.markup}${button('log','今日记录'+I('right'),'link')}</div>
   ${focusTimeline.body}</section>`
  root.updateTimeline=focusTimeline.mount(root,nowDay,to)
 }
 root.querySelector('strong').innerHTML=big(p.spent)
 root.updateTimeline(p.entries)
}
function daily(){
 const from=chosen,p=period(rows(),from,shift(from,1))
 const rightBar='<div class="bar-acts">'+button('openOffline',I('plus')+'补记离线学习','btn-offline-add')+button('reviewDate','按任务汇总'+I('right'),'link')+'</div>'
 return summary(p,from,true)+'<div class="bar"><h2>任务明细</h2>'+rightBar+'</div>'+
  (p.entries.length?'<div class="log-list">'+p.entries.map(r=>logItem(r,from)).join('')+'</div>':'<div class="panel"><div class="empty" style="padding:8px 0">'+I('stack')+'这一天还没有专注记录。</div></div>')+
  ((p.idle>=60000||p.awayBreak>=60000)?'<p class="muted" style="margin-top:8px">灰/棕条分别标示无输入与离开时段。'+button('openManualNotes','详见使用手册 →','manual-inline-link')+'</p>':'')
}

function review(){
 const from=chosen,to=shift(chosen,1),p=period(rows(),from,to)
 const days=Array.from({length:7},(_,i)=>shift(chosen,i-6))
 const ss=days.map(t=>period(rows(),t,shift(t,1)).spent),peak=Math.max(...ss,1)
 const diag=safeDiagnoseDay(p.entries,from,to)

 // ① 今日投入与时间分配（提到首屏第 1 位）
 const allocHtml=`<section class="panel review-panel">
  <div class="panel-head"><h2>今日投入与时间分配</h2>${button('logDate','查看明细'+I('right'),'link')}</div>
  ${p.groups.length
   ?`<p style="color:var(--ink-primary);font-weight:550;margin-bottom:8px">今天共投入 ${fmt(p.spent)}，其中 ${p.spent?Math.round(p.groups[0].spent/p.spent*100):0}% 用于「${esc(p.groups[0].task)}」</p>`+
    p.groups.map(g=>{
     const planDesc=g.plan
      ?'预计 '+fmt(g.plan)
      :(()=>{
        const crossPlan=p.entries.filter(r=>r.task===g.task&&r.plan>0).reduce((sum,r)=>sum+r.plan,0)
        return crossPlan?'跨日延续 · 总预计 '+fmt(crossPlan):'自由计时'
       })()
     return '<div class="detail"><div style="flex:1;min-width:0"><h3 class="clip">'+esc(g.task)+'</h3><p>'+g.count+' 个时段 · 完成 '+g.finished+' 次 · '+planDesc+'</p><div class="meter"><i style="width:'+(p.spent?g.spent*100/p.spent:0)+'%;background:'+color(g.task)+'"></i></div></div><b class="t">'+fmt(g.spent)+'</b></div>'
    }).join('')
   :'<div class="empty" style="padding:8px 0">'+I('review')+'这一天还没有记录，开始一段专注后会在这里汇总投入与时间分配。</div>'}
 </section>`

 // ② 今日节奏观察（拆掉三层套娃 + 3 态精准分流）
 let estHtml=''
 if(diag.estimateStatus==='all_ok'){
  estHtml='<div class="est-ok">'+I('check')+'今天 '+diag.plannedCount+' 项预设任务均在预计范围内，估算很稳</div>'
 }else if(diag.estimateStatus==='no_plan'){
  estHtml='<div class="est-empty">今天均为自由计时，暂无估算偏差对比。</div>'
 }else{
  estHtml='<div class="diag-list">'+
   diag.over.map(x=>'<div class="diag-row over"><div><b>'+esc(x.task)+'</b><small>预计 '+fmt(x.plan)+' / 实际 '+fmt(x.spent)+'</small></div><span class="diag-tag">超时 +'+fmt(x.diff)+'</span></div>').join('')+
   diag.under.map(x=>'<div class="diag-row under"><div><b>'+esc(x.task)+'</b><small>预计 '+fmt(x.plan)+' / 实际 '+fmt(x.spent)+'</small></div><span class="diag-tag">提前 -'+fmt(x.diff)+'</span></div>').join('')+
  '</div>'
 }

 const rhythmHtml=`<section class="panel review-panel">
  <div class="panel-head"><h2>今日节奏观察</h2><span class="panel-sub">回看时间估算与专注节奏的规律</span></div>
  <div class="rhythm-grid">
   <div class="rhythm-col"><h3>时间估算校准</h3>${estHtml}</div>
   <div class="rhythm-col"><h3>分心与离开时段</h3>
    <div class="buckets">${diag.buckets.map(b=>{
     const hasAlert=b.alerts>0||b.awayMs>=60000
     const parts=[]
     if(b.alerts>0)parts.push(b.alerts+' 次偏离')
     if(b.awayMs>=60000)parts.push(Math.round(b.awayMs/60000)+' 分离开')
     return '<div class="bucket-row'+(hasAlert?' has-alert':'')+'"><span class="bucket-lbl">'+b.label+'</span>'+(hasAlert?'<span class="bucket-badge">'+parts.join(' · ')+'</span>':'<span class="bucket-calm">平静</span>')+'</div>'
    }).join('')}</div>
   </div>
  </div>
 </section>`

 // ③ 近七天投入（彻底移除 98px 灰底槽，0 值仅 3px 细杠 + "—"）
 const total7=ss.reduce((a,b)=>a+b,0)
 const weekHtml=`<section class="panel review-panel">
  <div class="panel-head"><h2>近七天投入</h2><b class="t">${total7?fmt(total7):'—'}</b></div>
  <div class="week">${days.map((t,i)=>{
   const ms=ss[i]
   const valTxt=!ms?'—':(ms<60000?'< 1 分':fmt(Math.floor(ms/60000)*60000))
   const pct=ms?Math.max(8,Math.round(100*ms/peak)):0
   const dLbl=(new Date(t).getMonth()+1)+'/'+new Date(t).getDate()
   return button('week','<span class="day-val">'+valTxt+'</span><div class="day-bar-area"><div class="day-bar'+(ms?'':' is-zero')+'" style="height:'+pct+'%"></div></div><span class="day-date">'+dLbl+'</span>',t===chosen?'day chosen':'day','data-date="'+t+'"')
  }).join('')}</div>
 </section>`

 return allocHtml+rhythmHtml+weekHtml
}

function settings(){
 const p=currentPreset()
 const keyInfo=keys[data.cloud.provider]||{hasKey:false,mask:''}
 const presetModelHit=p.models.some(m=>m.id===data.cloud.model)
 const useCustomModel=p.id==='custom'||!presetModelHit
 const modelHint=(p.models.find(m=>m.id===data.cloud.model)||{}).hint||''
 const testHtml=testState?'<div class="test-res '+(testState.pending?'':testState.ok?'ok':'err')+'">'+esc(testState.message)+'</div>':''
 const tabs=`<div class="settings-tabs" role="tablist">
  ${button('setTabHabits','陪伴习惯','stab'+(settingsTab==='habits'?' chosen':''))}
  ${button('setTabFocus','专注外观','stab'+(settingsTab==='focus'?' chosen':''))}
  ${button('setTabAi','AI 引擎与隐私','stab'+(settingsTab==='ai'?' chosen':''))}
  ${button('openCloud','我的数据','stab')}
  ${button('setTabData','数据与诊断','stab'+(settingsTab==='data'?' chosen':''))}
  ${button('setTabPartner','双人结伴','stab'+(settingsTab==='partner'?' chosen':''))}
 </div>`

 if(settingsTab==='focus')return tabs+focusSettings()
 if(settingsTab==='habits'){
  const soundOff=!data.prefs.level2Card
  return tabs+`<section class="panel"><h2>陪伴习惯与顶部浮条</h2>
   <div class="detail"><div><b>任务期间显示顶部浮条</b><p>平时精简停靠在屏幕顶部，悬停展开，点击时间可回到主窗口。</p></div>${toggle('island','',data.island,'aria-label="显示顶部浮条"')}</div>
   <div class="detail"><div><b>结束后直接静默记录</b><p>跳过结束弹窗，随时可点开记录补写，晚上再统一复盘。</p></div>${toggle('quietEnd','',data.prefs.quietEnd,'aria-label="结束后直接静默记录"')}</div>
   <div class="detail"><div><b>持续偏离 5 分钟补发角落轻卡片</b><p>顶部浮条轻提醒后若持续偏离 5 分钟，在屏幕角落补发一次温和卡片（绝不做全屏遮罩）。</p></div>${toggle('level2Card','',data.prefs.level2Card,'aria-label="持续偏离 5 分钟补发角落轻卡片"')}</div>
   <div class="detail sub-detail ${soundOff?'is-disabled':''}"><div><b>同时播放极轻提示音</b><p>关闭时全程静音，仅保留视觉轻提示。</p></div>${toggle('level2Sound','',data.prefs.level2Sound&&!soundOff,'aria-label="同时播放极轻提示音" '+(soundOff?'disabled':''))}</div>
   <div class="detail"><div><b>开机安静驻留托盘</b><p>随系统静默启动并收入托盘，不自动弹出主窗口，减少忘记打开。</p></div>${toggle('autoStart','',autoStart,'aria-label="开机安静驻留托盘"')}</div>
  </section>`
 }

 if(settingsTab==='ai'){
  const localCard=`<div class="engine-card">
   <div class="pair"><h3>本地运行（不联网，适合独显设备）</h3>${button('refresh',I('repeat')+'刷新模型','link')}</div>
   <div class="privacy-callout">${I('shield')}<span>画面仅在本机 Ollama 内存中分析，不经由外网，也不保存任何截图文件。</span></div>
   <div class="detail"><div><b>本机视觉模型</b><p>127.0.0.1:11434 · ${models.length?'本机已就绪，8 GB 显存优先选 2B 型号（约 1.5 GiB）':'请启动 Ollama 并拉取视觉模型（如 qwen3.5:2b-q4_K_M）'}</p></div>
   <select id="model" aria-label="选择本地视觉模型" ${!models.length?'disabled':''}>${models.length?models.map(n=>'<option value="'+esc(n)+'" '+(n===data.model?'selected':'')+'>'+esc(n)+(n.toLowerCase().includes('2b')?'（推荐）':'')+'</option>').join(''):'<option>未检测到模型</option>'}</select></div>
  </div>`

  const cloudCard=`<div class="engine-card">
   <div class="pair"><h3>云端运行（不占显存，轻薄本友好）</h3><small>支持国内直连 · 自动适配参数</small></div>
   <div class="privacy-callout is-cloud">${I('shield')}<span>仅在开启 AI 陪伴时，向你所选云端接口发送当前屏幕用于瞬时理解（不保存截图）；个人云同步和结伴分享由你单独开启。</span></div>
   <div class="detail"><div><b>云端服务商</b><p>${esc(p.note||'支持兼容 OpenAI Chat Completions 协议的视觉模型')}</p></div>
   <select id="provider" aria-label="选择云端服务商">${presets.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===data.cloud.provider?'selected':'')+'>'+esc(x.name)+'</option>').join('')}</select></div>
   ${p.id==='custom'?`<div class="detail"><div><b>接口地址（Base URL）</b><p>公网接口仅允许 HTTPS，例如 https://example.com/v1/</p></div><input class="field-in" id="customUrl" placeholder="https://.../v1/" value="${esc(data.cloud.customUrl)}"></div>`:''}
   <div class="detail"><div><b>视觉模型</b><p>${esc(modelHint||'可选择预设推荐模型，或切换“自定义模型名”手动填写')}</p></div>
   <div class="col-ctrl">${p.models.length?`<select id="cloudModelSelect" aria-label="选择云端推荐模型">${p.models.map(m=>'<option value="'+esc(m.id)+'" '+(m.id===data.cloud.model?'selected':'')+'>'+esc(m.label)+'</option>').join('')}<option value="__custom__" ${useCustomModel?'selected':''}>自定义模型名…</option></select>`:''}
   ${useCustomModel?`<input class="field-in" id="cloudModelInput" placeholder="输入模型 ID，如 Qwen/Qwen3-VL-8B-Instruct" value="${esc(data.cloud.model)}">`:''}</div></div>
   <div class="detail"><div><b>API Key</b><p>${keyInfo.hasKey?'已使用 Windows 本机加密保存（'+esc(keyInfo.mask)+'），不写入明文记录。':'尚未保存。将使用 Windows 本机加密独立保存于 secrets.dat。'}</p></div>
   <div class="key-row"><input class="field-in" id="apiKeyInput" type="password" autocomplete="off" placeholder="${keyInfo.hasKey?'输入新 Key 以覆盖':'粘贴 API Key'}">${button('saveKey','保存','light')}${keyInfo.hasKey?button('clearKey','清除','btn'):''}</div></div>
   <div class="detail"><div><b>绕过系统代理直连国内接口</b><p>推荐开启。电脑开着代理工具时仍直接访问国内接口，避免超时或延迟上升。</p></div>
   ${toggle('directDomestic','',data.cloud.directDomestic,'aria-label="绕过系统代理直连国内接口"')}</div>
  </div>`

  return tabs+`<section class="panel">
   <div class="pair">
    <div><h2>AI 陪伴引擎</h2><p>按设备性能随时切换：本地运行不联网，云端运行不占显存。</p></div>
    <div class="seg" role="group" aria-label="选择 AI 引擎">${button('engLocal','本地 Ollama','seg-btn'+(data.engine==='local'?' chosen':''))}${button('engCloud','云端 API','seg-btn'+(data.engine==='cloud'?' chosen':''))}</div>
   </div>
   ${data.engine==='local'?localCard:cloudCard}
   <div class="detail" style="margin-top:6px"><div><b>连接测试</b><p>仅发送一张虚构样图验证通路，不会读取你的真实屏幕。</p></div>
    <div class="row">${button('testConn','测试连接','btn',testState&&testState.pending?'disabled':'')}</div></div>
   ${testHtml}
  </section>`
 }

 if(settingsTab==='partner')return tabs+renderPartnerSettings()

 return tabs+`<section class="panel"><h2>本地 Markdown 目标目录</h2>
  <div class="detail"><div><b>当前目录</b><p><code>${esc(taskDir||'默认目录')}</code></p><p>每个节点对应独立 <code>.md</code> 文件，兼容 Obsidian TaskNotes 无损读写。${button('openManualTasks','详见使用手册 →','manual-inline-link')}</p></div>
  <div class="row">${button('openTaskDir','打开文件夹','btn')}${button('pickTaskDir','切换目录','btn')}${!taskDirDefault?button('resetTaskDir','恢复默认','btn'):''}</div></div>
 </section>
 <section class="panel"><h2>本机数据与脱敏诊断</h2>
  <div class="detail"><div><b>记录详细观察描述与判断理由</b><p>仅保存在本机运行日志（最多 600 条，绝不写入专注账本、不参与云同步与伙伴分享）；对外默认导出仍自动脱敏。关闭后新写入的观察将退回纯枚举模式。</p></div>
  ${toggle('toggleDiagDetails','',data.prefs.diagDetails!==false,'aria-label="记录详细观察描述与判断理由"')}</div>
  <div class="detail"><div><b>本机存储与隐私</b><p>个人云与结伴分享独立开关，全程不保存截图。${button('openManualPrivacy','详见使用手册 →','manual-inline-link')}</p></div>
  <div class="row">${button('runtime','打开运行控制台','btn')}</div></div>
 </section>`
}

function draw(){
 heading()
 $('view').innerHTML=page==='runtime'?runtimePage():page==='home'?home():page==='tasks'?tasksPage():page==='log'?'<div id="daily"></div>':page==='review'?review():page==='partner'?partnerPage():settings()
 if(page==='runtime')refreshRuntime()
 if($('fxPreview'))mountFocusSettings()
 paint(true)
}

function currentState(){
 const r=live()
 const badge=engineBadge(data,models,keys,presets)
 if(!r)return observe?(badge.ready?'已就绪':'待配置'):''
 if(r.paused)return '已暂停'
 if(vision.idle)return '无键鼠输入 · 仍在计时'
 if(!observe)return '仅计时'
 return vision.label||'等待观察'
}

function paint(full=false){
 const r=live(),spent=r?stats(r).spent:0,state=currentState()
 const p=data.prefs.focus,f=focusProgress(spent,r?.plan),clock=focusClock(f,p.clock)
 reportRuntimeState(r)
 if($('mini'))$('mini').textContent=clock||(r?.paused?'已暂停':'专注中')
 if($('state'))$('state').textContent=state
 if(r&&focusVisible&&$('fxPreview')){
  updateFocus($('fxPreview').firstElementChild,p,f,r.paused,r.warmupMode)
  updateBarPreview(f)
 }
 if($('timer')&&r&&focusVisible){
  updateFocus($('timer').closest('.fx-stage'),p,f,r.paused,r.warmupMode)
  const isWarmupPrompt=Boolean(r&&r.warmupMode&&r.warmupNotified&&notifyText)
  const isOverPrompt=Boolean(r&&!r.warmupMode&&r.over&&!vision.nudge&&notifyText)
  let html=''
  if(notifyText){
   const noteCls=isOverPrompt||isWarmupPrompt?'note warn-note':'note'
   let acts=''
   if(vision.nudge){
    acts=button('correct','与任务有关','btn')+button('divert','其实在忙别的事','light')+icon('dismiss','close','关闭')
   }else if(isWarmupPrompt){
    acts=button('extend10','顺着继续（转 25 分）','primary')+button('end','先停一下','btn')+icon('dismiss','close','关闭')
   }else if(isOverPrompt){
    acts=button('extend10','+10 分钟','light')+button('end','结束并复盘','btn')+icon('dismiss','close','关闭')
   }else{
    acts=button('dismiss','知道了','btn')
   }
   html='<div class="'+noteCls+'">'+I(isOverPrompt||isWarmupPrompt?'clock':'star')+'<span>'+esc(notifyText)+'</span><div class="note-acts">'+acts+'</div></div>'
  }
  if($('notice')&&$('notice').dataset.content!==html){$('notice').dataset.content=html;$('notice').innerHTML=html}
  const idleHtml=idleReturn&&r?'<div class="note idle-note">'+I('clock')+'<span>刚才安静了 '+Math.max(1,Math.round((idleReturn.to-idleReturn.from)/60000))+' 分钟，这段时间算在思考/阅读，还是离开/休息？</span><div class="note-acts">'+button('idleWork','算在思考','light')+button('idleBreak','离开/休息','btn')+icon('idleIgnore','close','忽略')+'</div></div>':''
  if($('idleBar')&&$('idleBar').dataset.content!==idleHtml){$('idleBar').dataset.content=idleHtml;$('idleBar').innerHTML=idleHtml}
 }
 if(focusVisible&&$('daily')&&(full||r)){
  if(page==='home')paintFocusTotal($('daily'))
  else if(!$('daily').contains(document.activeElement))$('daily').innerHTML=daily()
 }
 if(page==='review'&&r&&Math.floor(Date.now()/1000)%15===0&&!$('view').contains(document.activeElement))$('view').innerHTML=review()

 const overtime=f.done
 const warmup=Boolean(r&&r.warmupMode)
 const islandMsg=vision.nudge?notifyText:overtime?safeOvertimeLabel(spent,r.plan):''
 const info=r?{
  active:true,show:data.island,task:r.task,paused:r.paused,clock:clock||focusClock(f,'up'),state,ai:observe,
  correct:!!vision.nudge,prompt:vision.nudge?notifyText:'',overtime,warmup,
  message:islandMsg,
  session:r.id,plan:f.plan,progress:f.ratio,ahead:f.ahead,bar:p.bar,
  motion:reducedFocusMotion.matches?'off':p.motion
 }:{active:false}
 const key=JSON.stringify(info)
 if(key!==lastIsland){lastIsland=key;post('island',info)}
}

function resetVision(){
 post('cancel');vision={id:'v'+ ++idSeq,streak:0,cool:0,next:Date.now()+3000,awayStartAt:0,level1At:0,escalated:false}
 if(live()&&observe&&!live().paused)post('permit',{id:vision.id})
 notifyText=''
}
function clearIdleReturn(){
 idleReturn=null
 if(idleReturnTimer){clearTimeout(idleReturnTimer);idleReturnTimer=null}
}

function confirmCloudPrivacy(title,okLabel,onConfirm){
 const p=currentPreset()
 ask(title,
  '<p>开启后，Vigil 约每 30 秒（静止画面自动跳过）将<strong>主屏幕缩略图和任务名称</strong>发送至 <strong>'+esc(p.name)+'</strong>（模型：<code>'+esc(data.cloud.model)+'</code>），并记录 10 字以内语义活动短语供你复盘。</p>'+
  '<p>网络路径：'+(data.cloud.directDomestic?'<strong>绕过系统代理直连国内接口</strong>':'跟随系统代理')+'。Vigil 不保存截图文件，打开敏感页面前请先停止观察。</p>'+
  '<p>连续两次独立判断可能偏离时，才会温和提醒。你可以随时纠正、分流到新任务或切回本地。</p>',
  okLabel,onConfirm)
}

function switchEngine(target){
 inputTask()
 if(data.engine===target)return
 const prev=data.engine
 const candidate={...data,engine:target}
 const targetReady=isEngineReady(candidate,models,keys)
 if(target==='cloud'&&!targetReady){
  if(page==='settings'){data.engine='cloud';testState=null;save();draw();return}
  ask('尚未配置云端 API','<p>使用云端视觉模型前，请先在「陪伴设置 → AI 引擎与隐私」中选择服务商并加密保存 API Key。</p>','前往设置',()=>{
   data.engine='cloud';observe=false;resetVision();settingsTab='ai';save();navigate('settings')
  });return
 }
 if(target==='local'&&!targetReady){
  if(page==='settings'){data.engine='local';testState=null;save();draw();return}
  ask('尚未检测到本地视觉模型','<p>请启动本机 Ollama 并安装视觉模型（推荐 2B 级别以节省显存），或先留在云端/仅计时。</p>','查看设置',()=>{
   data.engine='local';observe=false;resetVision();settingsTab='ai';save();navigate('settings');post('models')
  });return
 }
 if(observe&&target==='cloud'){
  confirmCloudPrivacy('切换为云端 AI 陪伴？','确认切至云端',()=>{
   data.engine='cloud';testState=null;resetVision();save();draw();toast('已切至云端 · '+currentPreset().name)
  });return
 }
 data.engine=target;testState=null
 if(observe)resetVision()
 save();draw()
 if(prev!==target)toast(target==='cloud'?'已切换为云端运行（不占显存）':'已切换为本地运行 · '+shortModelName(data.model))
}

function ai(){
 inputTask()
 if(observe){observe=false;resetVision();draw();return}
 if(!isEngineReady(data,models,keys)){
  if(data.engine==='cloud'){
   ask('云端引擎尚未就绪','<p>请先在「陪伴设置 → AI 引擎与隐私」中选择云端模型并保存 API Key。也可以先直接开始计时。</p>','查看设置',()=>{settingsTab='ai';navigate('settings')})
  }else{
   ask('尚未检测到本地视觉模型','<p>请在本机启动 Ollama 并安装视觉模型，或在设置中切至「云端 API」。</p>','查看设置',()=>{settingsTab='ai';navigate('settings');post('models')})
  }
  return
 }
 if(data.engine==='cloud'){
  confirmCloudPrivacy('本次开启云端 AI 陪伴？','仅本次开启',()=>{observe=true;resetVision();draw()})
 }else{
  ask('本次开启本地 AI 陪伴？',
   '<p>开始后，Vigil 约每 30 秒将<strong>主屏幕缩略图和任务名称</strong>交给本机 Ollama 的 <strong>'+esc(data.model)+'</strong> 判断，并记录 10 字以内语义活动短语供你复盘。系统设置、新标签页与静止画面会自动跳过。</p>'+
   '<p>Vigil 不保存截图，打开敏感内容前可在顶部浮条随时停止观察。</p>',
   '仅本次开启',()=>{observe=true;resetVision();draw()})
 }
}

function begin(customTask,customPlan,customCriteria,meta=null){
 if(live())return
 inputTask()
 const tName=(customTask!==undefined?customTask:task).trim()
 const pMin=customPlan!==undefined?customPlan:plan
 const cText=(customCriteria!==undefined?customCriteria:criteria).trim()
 if(!tName){$('task')?.focus();toast('先写下这段时间要做的事，或点击下方常用预设');return}
 data.live=startRow(tName,pMin*60000,Date.now(),cText,meta)
 if(partnerActive())partnerV2.track(data.partner,data.live)
 if(meta&&meta.warmupMin)data.live.warmupMode=true
 task='';criteria='';criteriaOpen=false;lastArchivedId='';clearIdleReturn()
 resetVision();save();draw()
}

function startFromTask(taskId,warmup=false){
 if(live()){toast('当前有任务正在计时，请先结束或切换任务');return}
 const t=taskList.find(x=>x.id===taskId)
 if(!t)return
 const pMin=warmup?5:(t.timeEstimate>=5&&t.timeEstimate<=1440?t.timeEstimate:25)
 const cText=warmup?(t.firstStep||t.criteria):(t.criteria||t.firstStep)
 if(t.status==='planning')post('setTaskStatus',{id:t.id,status:'in-progress'})
 page='home';plan=pMin
 begin(t.title,pMin,cText,{taskId:t.id,warmupMin:warmup?5:0})
 document.querySelector('main').scrollTop=0
 if(warmup)toast('已开始 5 分钟热身，先迈出第一步就行')
}

function syncTaskSession(r){
 if(!r||!r.taskId||!r.end||r.taskLogged)return
 const spentMs=stats(r).spent
 if(spentMs<60000)return
 const minutes=Math.max(1,Math.round(spentMs/60000))
 const appsSummary=appBreakdown(r,4).map(a=>a.name+' '+Math.max(1,Math.round(a.ms/60000))+'分').join(' / ')
 const segActs=[]
 for(const s of (r.segments||[])){
  if(s.level!=='away'&&s.activity&&!segActs.includes(s.activity))segActs.push(s.activity)
  if(segActs.length>=3)break
 }
 if(!segActs.length){
  for(const s of (r.segments||[])){
   if(s.activity&&!segActs.includes(s.activity))segActs.push(s.activity)
   if(segActs.length>=2)break
  }
 }
 const activitySummary=segActs.length?segActs.join('、'):(r.note||'').trim().slice(0,40)
 r.taskLogged=true;r.taskLoggedMin=minutes
 save()
 post('logTaskSession',{taskId:r.taskId,sessionId:r.id,start:r.start,end:r.end,minutes,appsSummary,activitySummary})
}

function collectDescendants(rootId){
 const set=new Set([rootId])
 let added=true
 while(added){
  added=false
  for(const t of taskList){
   if(t.parentId&&set.has(t.parentId)&&!set.has(t.id)){set.add(t.id);added=true}
  }
 }
 return set
}

function openTaskEditor(existingNode=null,defaultParentId=''){
 const isNew=!existingNode
 const cur=existingNode?{...existingNode}:{
  id:'',fileName:'',title:'',level:defaultParentId?'action':'goal',horizon:defaultParentId?'short':'long',
  parent:'',parentId:defaultParentId||'',status:'planning',firstStep:'',criteria:'',
  timeEstimate:defaultParentId?30:0,timeSpent:0,scheduled:'',due:'',projects:[],mentalEffort:2,recurrence:'',notes:'',logs:[],extraKeys:[]
 }
 if(isNew&&defaultParentId){
  const p=taskList.find(x=>x.id===defaultParentId)
  if(p&&p.level==='goal'){cur.level='milestone';cur.horizon='mid';cur.timeEstimate=120}
 }
 const banned=existingNode?collectDescendants(existingNode.id):new Set()
 const parentOptions=taskList.filter(x=>!banned.has(x.id)&&x.level!=='action')
 const logsHtml=cur.logs&&cur.logs.length?'<div class="task-logs-box"><b>专注投入记录</b>'+cur.logs.slice(-6).map(l=>'<div>'+esc(l)+'</div>').join('')+'</div>':''
 const extraHtml=cur.extraKeys&&cur.extraKeys.length?'<p style="font-size:12px">已自动保留原有 Obsidian / TaskNotes 属性：'+esc(cur.extraKeys.join(', '))+'</p>':''
 ask(isNew?'新建目标 / 待办节点':'编辑节点',
  '<label for="tkTitle">节点标题</label><input id="tkTitle" maxlength="80" placeholder="例如：精读 5 篇核心眼动文献" value="'+esc(cur.title)+'">'+
  '<div class="form-grid">'+
   '<div><label for="tkLevel">层级</label><select id="tkLevel">'+
    '<option value="goal" '+(cur.level==='goal'?'selected':'')+'>长期目标（月/季）</option>'+
    '<option value="milestone" '+(cur.level==='milestone'?'selected':'')+'>阶段任务（周）</option>'+
    '<option value="action" '+(cur.level==='action'?'selected':'')+'>具体行动（日/次）</option>'+
   '</select></div>'+
   '<div><label for="tkStatus">状态</label><select id="tkStatus">'+
    '<option value="planning" '+(cur.status==='planning'?'selected':'')+'>规划中</option>'+
    '<option value="in-progress" '+(cur.status==='in-progress'?'selected':'')+'>进行中</option>'+
    '<option value="paused" '+(cur.status==='paused'?'selected':'')+'>已搁置</option>'+
    '<option value="done" '+(cur.status==='done'?'selected':'')+'>已完成</option>'+
   '</select></div>'+
  '</div>'+
  '<label for="tkParent">归属父节点（可选）</label><select id="tkParent"><option value="">无（顶层节点）</option>'+
   parentOptions.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===cur.parentId?'selected':'')+'>'+esc((p.level==='goal'?'[目标] ':'[阶段] ')+p.title)+'</option>').join('')+
  '</select>'+
  '<div class="form-grid">'+
   '<div><label for="tkEst">预计时长（分钟）</label><input id="tkEst" type="number" min="0" max="100800" value="'+(cur.timeEstimate||0)+'"></div>'+
   '<div><label for="tkEffort">认知负荷（1 最轻～5 最重）</label><select id="tkEffort">'+
    '<option value="0" '+(cur.mentalEffort===0?'selected':'')+'>未指定</option>'+
    '<option value="1" '+(cur.mentalEffort===1?'selected':'')+'>1 · 极轻（低门槛起步）</option>'+
    '<option value="2" '+(cur.mentalEffort===2?'selected':'')+'>2 · 较轻</option>'+
    '<option value="3" '+(cur.mentalEffort===3?'selected':'')+'>3 · 中等</option>'+
    '<option value="4" '+(cur.mentalEffort===4?'selected':'')+'>4 · 较重</option>'+
    '<option value="5" '+(cur.mentalEffort===5?'selected':'')+'>5 · 深度攻坚</option>'+
   '</select></div>'+
  '</div>'+
  '<label for="tkStep">极小第一步（5 分钟内能动手的动作）</label><input id="tkStep" maxlength="120" placeholder="例如：打开 Zotero 挑 1 篇文献，先读摘要写 2 句话" value="'+esc(cur.firstStep)+'">'+
  '<label for="tkCriteria">完成标准（可选）</label><input id="tkCriteria" maxlength="120" placeholder="例如：梳理出 5 篇核心文献对比表" value="'+esc(cur.criteria)+'">'+
  '<div class="form-grid">'+
   '<div><label for="tkSched">计划日期（可选）</label><input id="tkSched" type="date" value="'+esc(cur.scheduled)+'"></div>'+
   '<div><label for="tkDue">截止日期（可选）</label><input id="tkDue" type="date" value="'+esc(cur.due)+'"></div>'+
  '</div>'+
  '<label for="tkNotes">手写笔记</label><textarea id="tkNotes" maxlength="4000" placeholder="可自由写思考、参考链接或背景说明">'+esc(cur.notes)+'</textarea>'+
  extraHtml+logsHtml,
  '保存',()=>{
   const title=$('tkTitle').value.trim()
   if(!title){$('tkTitle').focus();toast('节点标题不能为空');return false}
   const level=$('tkLevel').value
   const parentId=$('tkParent').value
   const pNode=taskList.find(x=>x.id===parentId)
   const projs=cur.projects&&cur.projects.length?cur.projects:(pNode?[pNode.title]:[])
   post('saveTask',{
    updateNotes:true,
    task:{
     id:cur.id,fileName:cur.fileName,title,level,
     horizon:level==='goal'?'long':level==='milestone'?'mid':'short',
     parent:pNode?pNode.title:'',parentId,status:$('tkStatus').value,
     firstStep:$('tkStep').value.trim(),criteria:$('tkCriteria').value.trim(),
     timeEstimate:Math.max(0,Number($('tkEst').value)||0),timeSpent:cur.timeSpent||0,
     scheduled:$('tkSched').value.trim(),due:$('tkDue').value.trim(),
     projects:projs,mentalEffort:Number($('tkEffort').value)||0,
     recurrence:cur.recurrence||'',notes:$('tkNotes').value
    }
   })
  },!isNew,true,{deleteLabel:'删除节点',deleteClass:'btn-danger-link',footNote:'自动同步为本地 .md 文件'})
 if(!isNew){
  const delBtn=modal.querySelector('button[data-a="delete"]')
  if(delBtn)delBtn.dataset.a='deleteTaskConfirm'
  editing=cur
 }
 $('tkTitle')?.focus()
}

/* ===== 专题 3：AI 口述拆解两步态弹窗 ===== */
function renderDecomposeBody(){
 const badge=engineBadge(data,models,keys,presets)
 const items=decomposeState.items||[]
 const isReviewStep=items.length>0&&!decomposeState.editingInput

 if(!isReviewStep){
  return '<div class="dec-hint">按 <strong>Win + H</strong> 语音口述或粘贴想法，AI 会整理为层级与第一步。</div>'+
   '<label for="decInput">说出或贴入你想推进的事</label>'+
   '<textarea id="decInput" rows="5" maxlength="3000" placeholder="例如：下个月想推进 Paper3 初稿，但文献还没看熟有点怕动笔；另外每天想坚持 20 分钟英文口语准备申博面试…">'+esc(decomposeState.text)+'</textarea>'+
   '<div class="dec-bar"><small>当前引擎：'+esc(badge.text)+(badge.ready?'':'（请先在设置中配置本地或云端引擎）')+'</small>'+
    '<div class="row">'+(items.length?button('decBackReview','返回草稿','btn'):'')+button('runDecompose',I('star')+(decomposeState.busy?'AI 正在拆解…':'帮我拆解成目标树'),'primary',decomposeState.busy?'disabled':'')+'</div>'+
   '</div>'+
   (decomposeState.error?'<p class="warn">'+esc(decomposeState.error)+'</p>':'')
 }

 const snippet=(decomposeState.text||'').replace(/\s+/g,' ').trim()
 const existingAttached=[...new Set(items.filter(x=>x.parentId&&!x.parentTempId&&x.parentLabel).map(x=>x.parentLabel.replace(/（已有）$/,'')))]
 const attachBanner=existingAttached.length?'<div class="dec-attach-banner">'+I('folder')+'归属已有目标：'+esc(existingAttached.join('、'))+'</div>':''

 const listHtml='<div class="dec-tree-list">'+items.map((it,idx)=>{
  const dCls=it.depth>=2?'d2':it.depth===1?'d1':'d0'
  const durEdit=decomposeState.editingDurIdx===idx
  return `<div class="dec-node ${dCls}">
   <div class="dec-node-top">
    <select class="dec-lv-select lv-${it.level}" data-idx="${idx}" aria-label="节点层级">
     <option value="goal" ${it.level==='goal'?'selected':''}>目标</option>
     <option value="milestone" ${it.level==='milestone'?'selected':''}>阶段</option>
     <option value="action" ${it.level==='action'?'selected':''}>行动</option>
    </select>
    <input class="inline-edit dec-title" data-idx="${idx}" maxlength="80" value="${esc(it.title)}" placeholder="节点标题">
    ${durEdit
     ?`<input class="dec-min-in" data-idx="${idx}" type="number" min="0" max="10080" value="${it.timeEstimate||0}" title="预计分钟数"> <small>分</small>`
     :button('decEditDur',it.timeEstimate?safeDurationHuman(it.timeEstimate):'未设时长','dec-dur-btn','data-idx="'+idx+'" title="点击修改预计时长"')}
    ${icon('decDel','trash','删除此节点','data-idx="'+idx+'"')}
   </div>
   <div class="dec-node-sub">
    <span class="dec-step-badge">第一步</span>
    <input class="inline-edit dec-step" data-idx="${idx}" maxlength="120" value="${esc(it.firstStep)}" placeholder="写下 5 分钟内能动手的具体动作…">
   </div>
  </div>`
 }).join('')+'</div>'

 return `<div class="dec-summary-bar">
   <span class="dec-summary-txt clip" title="${esc(snippet)}">原话：“${esc(snippet||'已拆解的想法')}”</span>
   ${button('decEditInput','修改重拆','link')}
  </div>`+
  attachBanner+
  listHtml+
  (decomposeState.error?'<p class="warn">'+esc(decomposeState.error)+'</p>':'')
}

function openDecomposeModal(){
 decomposeState.open=true
 decomposeState.editingInput=false
 decomposeState.editingDurIdx=-1
 const count=(decomposeState.items||[]).length
 ask('把模糊想法交给 AI 拆成第一步',
  '<div id="decBody">'+renderDecomposeBody()+'</div>',
  count?'加入目标待办（'+count+' 项）':'加入目标待办',
  ()=>{
   const valid=(decomposeState.items||[]).filter(x=>x.title&&x.title.trim())
   if(!valid.length){toast('请先让 AI 拆解并审阅草稿');return false}
   post('saveTasksBatch',{items:valid})
   decomposeState={open:false,text:'',busy:false,id:'',items:[],error:'',editingInput:false,editingDurIdx:-1}
  },false,true,{okDisabled:!count,footNote:'自动同步为本地 .md 文件'})
}

function refreshDecomposeDialog(){
 if(!decomposeState.open||!modal.open)return
 const body=$('decBody')
 if(body)body.innerHTML=renderDecomposeBody()
 const okBtn=modal.querySelector('button[data-a="ok"]')
 const count=(decomposeState.items||[]).length
 if(okBtn){
  okBtn.disabled=!count||decomposeState.busy
  okBtn.textContent=count?'加入目标待办（'+count+' 项）':'加入目标待办'
 }
 requestAnimationFrame(syncDialogFade)
}

function pause(lock=false){
 const r=live();if(!r||lock&&r.paused)return
 if(!r.paused&&!lock)advance(r,Date.now(),vision.idle)
 r.paused=!r.paused
 if(!r.paused)r.last=Date.now()
 clearIdleReturn();resetVision();save();draw()
}
function finishRecord(){
 const r=live();if(!r)return
 const t=Date.now()
 if(!r.paused)advance(r,t,vision.idle)
 r.end=r.paused?r.last:t
 data.rows.unshift(r);data.live=null;observe=false;clearIdleReturn();resetVision()
 save();syncTaskSession(r);return r
}

function openDivertModal(){
 const r=live();if(!r)return
 const since=vision.awayStartAt||Date.now()
 const mins=Math.max(1,Math.round((Date.now()-since)/60000))
 const presetBtns=data.presets.filter(p=>p.task!==r.task).slice(0,5)
 ask('其实在忙别的事？',
  '<p>将从 <strong>'+hm(since)+'</strong> 起约 <strong>'+mins+' 分钟</strong>自动拆分到新任务中，原任务「'+esc(r.task)+'」会精准截断归档，不污染原任务时长。</p>'+
  '<label for="divTask">正在处理什么事？</label><input id="divTask" maxlength="90" placeholder="例如：临时处理导师表格 / 回复紧急消息">'+
  (presetBtns.length?'<div class="fields">'+presetBtns.map(p=>button('fillDivert',esc(p.task),'btn clip','data-min="'+p.plan+'" data-c="'+esc(p.criteria)+'"')).join('')+'</div>':'')+
  '<label for="divPlan">预计分钟数（0 表示不设时长）</label><input id="divPlan" type="number" required min="0" max="1440" value="20">',
  '拆段并切换',()=>{
   if(!live())return
   const nt=$('divTask').value.trim()
   if(!nt){$('divTask').focus();return false}
   if(!$('divPlan').reportValidity())return false
   const now=Date.now()
   if(!r.paused)advance(r,now,false)
   const {archived,next}=splitDiversion(r,nt,Number($('divPlan').value)*60000,'',since,now)
   data.rows.unshift(archived)
   next.privateOnly=r.privateOnly
   if(partnerActive()&&Object.hasOwn(data.partner.tracked,r.id))partnerV2.track(data.partner,next)
   data.live=next
   clearIdleReturn();resetVision();save();navigate('home')
   toast('已将刚才 '+mins+' 分钟拆入「'+nt+'」')
  })
 $('divTask').focus()
}

function switchTask(){
 const r=live()
 if(!r)return
 const options=[...new Set([...data.presets.map(p=>p.task),...data.rows.map(x=>x.task)])].filter(x=>x!==r.task).slice(0,6)
 ask('切换到下一项任务','<p>当前任务会静默记录。下一项默认仅计时，可随时开启 AI 陪伴。</p><label for="newTask">下一项任务</label><input maxlength="90" id="newTask"><div class="fields">'+options.map(x=>button('fillTask',esc(x),'btn clip')).join('')+'</div><label for="newPlan">预计分钟数（0 表示不设时长）</label><input id="newPlan" type="number" required min="0" max="1440" value="25"><label for="newCriteria">本段完成标准（可选）</label><input id="newCriteria" maxlength="120" placeholder="可选：做到什么程度算完成">','保存并开始',()=>{
  if(!live())return
  const next=$('newTask').value.trim()
  if(!next){$('newTask').focus();return false}
  if(!$('newPlan').reportValidity())return false
  const nc=$('newCriteria').value.trim()
  finishRecord();plan=Number($('newPlan').value);page='home';begin(next,plan,nc)
 })
 $('newTask').focus()
}

function end(){
 if(!live())return
 if(modal.open)modal.close()
 const r=finishRecord()
 if(partnerActive()&&!verify)triggerPartnerSync(false)
 if(data.prefs.quietEnd){
  lastArchivedId=r.id
  navigate('home')
  toast('已静默记录「'+r.task+'」（'+fmt(stats(r).spent)+'）')
 }else{
  navigate('home');edit(r,true)
 }
}

function managePresets(){
 function renderList(){
  return '<div class="preset-mgr">'+
   (data.presets.length?data.presets.map(p=>'<div class="pm-row"><div><b>'+esc(p.task)+'</b><small>'+(p.plan?p.plan+' 分钟':'不设时长')+(p.criteria?' · 标准：'+esc(p.criteria):'')+'</small></div>'+button('runPreset','开始','light','data-pid="'+esc(p.id)+'"')+button('delPreset','删除','btn-danger-link','data-pid="'+esc(p.id)+'"')+'</div>').join(''):'<p>暂无常用预设。</p>')+
   '</div><label for="pmTask">新增常用预设</label><input id="pmTask" maxlength="90" placeholder="例如：每日精读一篇英文文献">'+
   '<div class="form-grid"><div><label for="pmPlan">默认分钟数（0 为不限时）</label><input id="pmPlan" type="number" min="0" max="1440" value="30"></div>'+
   '<div><label for="pmCrit">默认完成标准（可选）</label><input id="pmCrit" maxlength="120" placeholder="例如：摘录 3 条关键发现"></div></div>'
 }
 ask('管理常用预设',renderList(),'添加预设',()=>{
  const t=$('pmTask').value.trim()
  if(!t){toast('预设已更新');draw();return true}
  if(!$('pmPlan').reportValidity())return false
  data.presets.push({id:'p'+Date.now(),task:t,plan:Number($('pmPlan').value)||0,criteria:$('pmCrit').value.trim()})
  save();draw();toast('已添加预设「'+t+'」')
 })
}

let editing,reviewId='',reflectText='',outcome=''
modal.addEventListener('close',()=>{
 post('stopReview');reviewId=''
 if(decomposeState.open){decomposeState.open=false;if(decomposeState.busy){post('cancelDecompose');decomposeState.busy=false}}
 if(obState.open){
  obState.open=false
  if(!data.prefs.onboardingDone&&!verify){data.prefs.onboardingDone=true;save()}
 }
 manualState.open=false
 modal.classList.remove('wide','dlg-ob','dlg-manual')
})

function copyTextFallback(txt){
 if(!txt)return
 if(navigator.clipboard&&navigator.clipboard.writeText){
  navigator.clipboard.writeText(txt).then(()=>toast('已复制到剪贴板')).catch(()=>fallbackCopy())
 }else fallbackCopy()
 function fallbackCopy(){
  const ta=document.createElement('textarea')
  ta.value=txt;ta.style.position='fixed';ta.style.opacity='0'
  document.body.appendChild(ta);ta.select()
  try{document.execCommand('copy');toast('已复制到剪贴板')}catch{toast('请手动选中上方口令复制')}
  document.body.removeChild(ta)
 }
}

/* ===== v0.5 模块 1：首次安装 3 步轻引导弹窗 ===== */
function openOnboardingModal(step=1){
 obState.open=true;obState.step=step;obState.error='';obState.busy=false
 if(step===1&&!obState.mode)obState.mode='choose'
 manualState.open=false
 modal.classList.remove('wide','dlg-manual')
 modal.classList.add('dlg-ob')
 renderOnboardingModal()
 if(!modal.open)modal.showModal()
}

function finishOnboarding(nextAction='stay'){
 data.prefs.onboardingDone=true
 obState.open=false
 save()
 if(modal.open)modal.close()
 if(nextAction==='warmup'){
  page='home';plan=5;criteriaOpen=false;draw()
  document.querySelector('main').scrollTop=0
  $('task')?.focus()
  toast('已调至 5 分钟热身，写下任意一件小事即可起步')
 }else if(nextAction==='decompose'){
  navigate('tasks')
  openDecomposeModal()
 }else{
  draw()
 }
}

function renderOnboardingModal(){
 const s=obState.step
 const brandSvg='<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#155947"/><circle cx="24" cy="16" r="7" fill="#ffcd80"/><path d="M10 21 24 36 38 21" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 const dots=[1,2,3].map(i=>'<span class="ob-step-dot '+(i===s?'active':i<s?'done':'')+'"></span>').join('')
 let bodyHtml='',footHtml=''

 if(s===1){
  const inviteSelected=false

  bodyHtml=`<div class="ob-title">欢迎来到 Vigil</div>
   <div class="ob-sub">安静陪你起步，轻盈记录每一段专注。记录与笔记均保存于本机，不打扰、不制造焦虑。</div>
   <div class="ob-choice-grid">
    ${button('obChooseInvite','<span class="ob-icon-badge">'+I('partner')+'</span><b>我有伴侣邀请口令</b><span>输入邀请，双方核对后共享可见统计</span>','ob-choice-card'+(inviteSelected?' is-selected':''))}
    ${button('obChooseSolo','<span class="ob-icon-badge">'+I('clock')+'</span><b>先独自使用 · 仅用本机</b><span>100% 纯净单人空间，零社交痕迹；以后随时可在设置开启结伴</span>','ob-choice-card'+(!inviteSelected?' is-selected':''))}
   </div>
   ${button('openCloud','我的数据 · 开启个人云同步或从云端恢复','link')}`
  footHtml=`<small class="muted">第 1 步 / 共 3 步</small>${!inviteSelected?button('obNextStep','下一步'+I('right'),'primary'):''}`
 }else if(s===2){
  bodyHtml=`<div class="ob-title">30 秒看懂 Vigil 的轻节奏</div>
   <div class="ob-sub">不强迫完美计划，只需极轻三步，就能把模糊想法变成可回看的专注足迹。</div>
   <div class="ob-rhythm-grid">
    <div class="ob-rhythm-card">
     <span class="ob-icon-badge">${I('play')}</span>
     <span class="ob-rhythm-num">01 · 起步</span>
     <b>5 分钟热身起步</b>
     <p>难动笔时先做 5 分钟，进入状态后再一键顺延，彻底告别拖延阻力。</p>
    </div>
    <div class="ob-rhythm-card">
     <span class="ob-icon-badge">${I('pip')}</span>
     <span class="ob-rhythm-num">02 · 陪伴</span>
     <b>顶部浮条安静陪伴</b>
     <p>平时精简停靠屏幕顶部，到点轻提醒一次并继续正计时，不强行打断心流。</p>
    </div>
    <div class="ob-rhythm-card">
     <span class="ob-icon-badge">${I('review')}</span>
     <span class="ob-rhythm-num">03 · 沉淀</span>
     <b>晚间 1 分钟复盘</b>
     <p>自动汇总每段产出与应用构成，看清今天真正推进了什么。</p>
    </div>
   </div>
   ${partnerActive()?'<div class="ob-partner-banner">'+I('partner')+'<span>已开启 1v1 结伴共学：白天只见在场与段数，晚上一起同框复盘今日推进。</span></div>':''}`
  footHtml=`${button('obPrevStep','上一步','btn')}${button('obNextStep','下一步'+I('right'),'primary')}`
 }else{
  bodyHtml=`<div class="ob-title">选一个最轻的方式开始今天</div>
   <div class="ob-sub">随时可以从左下角「使用手册」重新查看快捷键、隐私边界与注意事项。</div>
   <div class="ob-action-list">
    ${button('obActWarmup','<div class="ob-act-left"><span class="ob-icon-badge">'+I('play')+'</span><div><b>先试跑 5 分钟热身</b><small>直接进入首页并预设 5 分钟，马上迈出今天第一步</small></div></div>'+I('right'),'ob-act-card is-primary-act')}
    ${button('obActDecompose','<div class="ob-act-left"><span class="ob-icon-badge">'+I('star')+'</span><div><b>口述想法，拆第一个目标</b><small>按 Win + H 语音说出近期计划，让 AI 整理成清晰第一步</small></div></div>'+I('right'),'ob-act-card')}
    ${button('obActEnter','<div class="ob-act-left"><span class="ob-icon-badge">'+I('home')+'</span><div><b>直接进入 Vigil</b><small>先自由逛一逛界面，想开始时随时动笔</small></div></div>'+I('right'),'ob-act-card')}
   </div>`
  footHtml=`${button('obPrevStep','上一步','btn')}${button('obActEnter','进入 Vigil','primary')}`
 }

 modal.innerHTML=`<div class="ob-top">
   <div class="ob-brand">${brandSvg}<span>Vigil</span></div>
   <div class="ob-steps-ind">${dots}</div>
   ${button('obSkip','跳过','ob-skip')}
  </div>
  <div class="dlg-body-wrap"><div class="dlg-body">${bodyHtml}</div></div>
  <div class="ob-foot">${footHtml}</div>`
 const bodyEl=modal.querySelector('.dlg-body')
 if(bodyEl){bodyEl.addEventListener('scroll',syncDialogFade,{passive:true});requestAnimationFrame(syncDialogFade)}
}

/* ===== v0.5 模块 2：随时可查「使用手册与注意事项」（4 栏速查弹窗） ===== */
function openManualModal(tab='start'){
 manualState.open=true;manualState.tab=tab||'start'
 obState.open=false
 modal.classList.remove('wide','dlg-ob')
 modal.classList.add('dlg-manual')
 renderManualModal()
 if(!modal.open)modal.showModal()
}

function renderManualModal(){
 const t=manualState.tab
 const tabs=`<div class="manual-tabs" role="tablist">
  ${button('manTabStart','上手与快捷键','mtab'+(t==='start'?' chosen':''))}
  ${button('manTabPrivacy','隐私与边界','mtab'+(t==='privacy'?' chosen':''))}
  ${button('manTabTasks','目标树与 .md','mtab'+(t==='tasks'?' chosen':''))}
  ${button('manTabNotes','常见注意事项','mtab'+(t==='notes'?' chosen':''))}
 </div>`

 let content=''
 if(t==='start'){
  content=`<div class="manual-grid">
   <div class="manual-card">
    <h4>${I('play')}5 分钟热身起步</h4>
    <p>从首页「今天第一步」或目标树点击「先做 5 分钟」，降低启动门槛；到点后可一键转为 25 分钟继续。</p>
   </div>
   <div class="manual-card">
    <h4>${I('pip')}顶部浮条操作</h4>
    <p>专注期间自动停靠屏幕顶部，悬停展开暂停、+10 分顺延、结束与 ↗ 返回主窗；点计时区亦可唤回主窗。</p>
   </div>
   <div class="manual-card">
    <h4>${I('check')}结束静默归档</h4>
    <p>默认开启静默记录，不强弹大表单打断心流；随时可在首页轻条或「时间记录」点开补写收获与自评。</p>
   </div>
   <div class="manual-card">
    <h4>${I('book')}离线学习补记</h4>
    <p>阅读纸质书、听课或在图书馆自习时，可在「时间记录」或「结伴共学」点击「+ 补记离线学习」。</p>
   </div>
   <div class="manual-card span-2">
    <h4>${I('star')}桌面高频快捷键</h4>
    <div class="kbd-list">
     <div class="kbd-row"><span>切换主页面${partnerActive()?'（含结伴共学）':''}</span><kbd>Ctrl + 1${partnerActive()?'~5':'~4'}</kbd></div>
     <div class="kbd-row"><span>关闭当前弹窗</span><kbd>Esc</kbd></div>
     <div class="kbd-row"><span>系统语音口述（拆解弹窗）</span><kbd>Win + H</kbd></div>
     <div class="kbd-row"><span>首页输入框快速开始专注</span><kbd>Enter</kbd></div>
    </div>
   </div>
  </div>`
 }else if(t==='privacy'){
  content=`<div class="manual-grid">
   <div class="manual-card">
    <h4>${I('shield')}本地运行 vs 云端分析</h4>
    <p>本地模式仅在 Ollama 内存中分析，不联网；云端模式仅在主动开启「AI 陪伴」时发送当前屏幕用于瞬时理解，<strong>绝不保存任何截图文件</strong>。</p>
   </div>
   <div class="manual-card">
    <h4>${I('lock')}本机数据与加密密钥</h4>
    <p>专注记录保存于本机 <code>sessions.json</code>；云端 API Key 与伴侣房间密钥均经 Windows DPAPI 加密存于 <code>secrets.dat</code>，不写明文日志。</p>
   </div>
   <div class="manual-card is-allow">
    <h4>${I('check')}可分享内容</h4>
    <ul class="boundary-list">
     <li>专注段数、累计时长（含离线学习）</li>
     <li>自愿开启的在场状态</li>
     <li>逐项确认的任务名和打卡短文</li>
     <li>今日是否标记为休息日与温和回应贴纸</li>
    </ul>
   </div>
   <div class="manual-card is-deny">
    <h4>${I('close')}不会自动分享给伴侣</h4>
    <ul class="boundary-list">
     <li>任何桌面截图或屏幕画面</li>
     <li>微信、浏览器等具体前台应用耗时</li>
     <li>分心偏离提醒次数、无输入与离开时长</li>
     <li>本地 Markdown 文件路径与 API Key</li>
    </ul>
   </div>
   <div class="manual-card span-2">
    <h4>${I('lock')}单段「仅自己可见」安全阀</h4>
    <p>开启双人结伴后，专注进行中与结束复盘弹窗均提供「仅自己可见」开关；勾选后该段专注记录将彻底从伴侣同步日报中排除。</p>
   </div>
  </div>`
 }else if(t==='tasks'){
  content=`<div class="manual-grid">
   <div class="manual-card">
    <h4>${I('tasks')}3 层目标树与双轨进度</h4>
    <p>支持「长期目标 → 阶段任务 → 具体行动」3 层结构；父级自动汇总子项完成数与实际投入 / 预计时长，行动节点常驻 5 分热身。</p>
   </div>
   <div class="manual-card">
    <h4>${I('folder')}Obsidian TaskNotes 无损读写</h4>
    <p>每个节点对应独立 <code>.md</code> 文件，完全兼容已有 TaskNotes YAML 属性；写回时仅更新受管字段与专注日志区块，绝不覆盖手写正文。</p>
   </div>
   <div class="manual-card span-2">
    <h4>${I('shield')}本机文件位置</h4>
    <p>· 专注账本：<code>%LocalAppData%\\VigilCompanionDev\\sessions.json</code><br>
    · 加密密钥：<code>%LocalAppData%\\VigilCompanionDev\\secrets.dat</code><br>
    · 目标目录：<code>${esc(taskDir||'默认本地任务目录')}</code>（可在「陪伴设置 → 数据与诊断」随时切换）</p>
   </div>
  </div>`
 }else{
  content=`<div class="manual-grid">
   <div class="manual-card">
    <h4>${I('clock')}到期只提醒一次，继续正计时</h4>
    <p>达到预计时长后仅在横幅与顶部浮条温和提醒一次，计时会继续正向累加，不会强行中止，可一键「+10 分钟」顺延或直接收尾。</p>
   </div>
   <div class="manual-card">
    <h4>${I('coffee')}90 秒无输入暂停与归来确认</h4>
    <p>连续 90 秒无键鼠操作时自动暂停画面分析（计时不中断）；若安静 ≥ 5 分钟后归来，会弹出柔和轻确认条让你决定算在思考还是离开休息。</p>
   </div>
   <div class="manual-card">
    <h4>${I('star')}持续偏离 5 分钟角落轻卡片</h4>
    <p>连续偏离触发顶部浮条轻提醒后，若持续 5 分钟才在屏幕角落补发一次轻卡片（绝不做全屏遮罩），支持一键将偏离时段拆入新任务。</p>
   </div>
   <div class="manual-card">
    <h4>${I('book')}离线学习补记与柔和连胜</h4>
    <p>离桌学习可通过「+ 补记离线学习」纳入账本与复盘；伴侣周里程碑每周自带 2 天休息日保护，生病或外出休息也不打断共同连胜。</p>
   </div>
  </div>`
 }

 modal.innerHTML=`<div class="pair dlg-head"><h2>使用手册与注意事项</h2>${icon('close','close','关闭')}</div>
  ${tabs}
  <div class="dlg-body-wrap"><div class="dlg-body">${content}</div></div>
  <div class="buttons">
   <div class="manual-foot-left">${button('reopenOnboarding','重新打开首次引导','btn')}</div>
   ${button('close','知道了','primary')}
  </div>`
 const bodyEl=modal.querySelector('.dlg-body')
 if(bodyEl){bodyEl.addEventListener('scroll',syncDialogFade,{passive:true});requestAnimationFrame(syncDialogFade)}
}

/* ===== v0.5 模块 3：一键「补记离线学习」轻弹窗 ===== */
function openOfflineModal(){
 let pickedMin=45
 const showPriv=Boolean(partnerActive())
 ask('补记离线学习',
  '<label>补记日期</label><input type="date" id="offDate" required max="'+todayIsoString()+'" value="'+todayIsoString(page==='log'?chosen:Date.now())+'">'+
  '<p>按本机日期补记。结伴按北京时间汇总，仅同步配对后、近 30 天内的可见记录，其他日期仅改个人账本。</p>'+
  '<label for="offTask">学了什么？</label><input id="offTask" maxlength="90" placeholder="例如：图书馆精读教材第 3 章 / 课堂听讲与笔记">'+
  '<label>学习时长</label><div class="fields" id="offChips">'+[30,45,60,90].map(m=>button('offMinChip',m+' 分',m===pickedMin?'chosen':'','data-min="'+m+'"')).join('')+'</div>'+
  '<label for="offMin">自定义分钟数</label><input id="offMin" type="number" min="1" max="720" value="'+pickedMin+'">'+
  '<label for="offNote">一句话收获（可选）</label><input id="offNote" maxlength="200" placeholder="写下记住的要点或推进（可选）">'+
  (showPriv?'<label class="priv-check"><input type="checkbox" id="offPriv">'+I('lock')+'<span>仅自己可见（不共享给 TA）</span></label>':''),
  '保存补记',()=>{
   const tName=($('offTask')?.value||'').trim()
   if(!tName){$('offTask')?.focus();toast('先写下这段离线学习的内容');return false}
   const mins=Math.max(1,Math.min(720,Number($('offMin')?.value)||0))
   if(!mins){$('offMin')?.focus();toast('请输入有效的学习分钟数');return false}
   const note=($('offNote')?.value||'').trim()
   const priv=Boolean($('offPriv')?.checked)
   if(!$('offDate').reportValidity())return false
   const targetDateMs=+new Date($('offDate').value+'T00:00:00')
   const row=safeCreateOfflineRow({task:tName,minutes:mins,note,criteria:'',dateMs:targetDateMs,privateOnly:priv})
   if(partnerActive()){
    row.recordedAt=Date.now()
    partnerV2.track(data.partner,row)
   }
   data.rows.unshift(row)
   save();draw()
   if(partnerActive()&&!verify)triggerPartnerSync(false)
   toast('已补记离线学习「'+tName+'」（'+mins+' 分）')
  })
 $('offTask')?.focus()
}

function reflect(){
 if(!editing||!$('editTask')||!isEngineReady(data,models,keys))return
 const r={...editing,includeIdle:$('include')?.checked??true}
 const apps=appBreakdown(r,4).map(a=>a.name+Math.max(1,Math.round(a.ms/60000))+'分').join('、')
 const info={任务:$('editTask').value,原定标准:$('editCriteria').value||'未设',预计:r.plan?fmt(r.plan):'无',实际投入:fmt(stats(r).spent),主要应用:apps||'无记录',本人评价:outcome||'未填写',本人备注:$('note').value}
 reviewId='r'+ ++idSeq
 $('reflection').textContent=(data.engine==='cloud'?'云端':'本机')+'正在整理这次记录…'
 $('reflectBtn').disabled=true
 post('review',{id:reviewId,...enginePayload(),facts:JSON.stringify(info)})
}

/* ===== 专题 4：结束弹窗 / 记录详情（峰终定律重排） ===== */
function edit(r,fresh=false){
 if(!r)return
 editing=r
 const s=stats(r),bk=breakTime(r)
 let picked=r.result
 reflectText=r.reflection||'';outcome=picked
 const readyNow=isEngineReady(data,models,keys)
 const apps=appBreakdown(r,6)
 const mergedSegs=safeMergeSegments(r.segments||[]).slice(0,18)
 const steady=Boolean(r.plan&&Math.abs(s.spent-r.plan)<=r.plan*0.2)
 const spentSec=Math.max(0,Math.floor(s.spent/1000))
 const spentNatural=(spentSec>=60&&spentSec<3600&&spentSec%60===0)?(Math.floor(spentSec/60)+' 分钟'):fmt(s.spent)
 const appSummaryTxt=apps.length
  ?'这 '+spentNatural+'花在哪了 · '+apps.slice(0,3).map(a=>a.name+' '+a.pct+'%').join(' · ')
  :(mergedSegs.length?'查看 AI 活动抽样时间线（'+mergedSegs.length+' 段）':'')

 const segHtml=mergedSegs.length
  ?'<div class="seg-head"><span>AI 活动抽样时间线</span><small>仅抽样记录过程供回看</small></div><div class="seg-list">'+mergedSegs.map(g=>{
    const cls=g.level==='away'?'amber':g.level==='related'?'good':''
    const timeRange=hm(g.start)+(g.end>g.start+59000?'–'+hm(g.end):'')
    const countTxt=(g.count||1)>1?'抽样 '+g.count+' 次':''
    const awayTxt=g.level==='away'?'偏离':''
    const tail=[awayTxt,countTxt].filter(Boolean).join(' · ')
    return '<div class="seg-item"><i class="dot '+cls+'"></i><span class="seg-t">'+timeRange+'</span><b>'+esc(g.activity)+'</b>'+(tail?'<small>'+tail+'</small>':'')+'</div>'
   }).join('')+'</div>'
  :''

 const processCard=(apps.length||mergedSegs.length)?`<div class="done-process-card">
  <button class="done-process-toggle" type="button" id="procToggle" aria-expanded="false">
   <span class="summary-txt" id="procArrow">▸ ${esc(appSummaryTxt)}</span>
   <small>展开详表</small>
  </button>
  ${apps.length?'<div class="app-bar">'+apps.map((a,i)=>'<i style="width:'+a.pct+'%;background:'+appPalette[i%appPalette.length]+'" title="'+esc(a.name)+' '+fmt(a.ms)+'"></i>').join('')+'</div>':''}
  <div class="done-process-detail hidden" id="procDetail">
   ${apps.length?'<div class="app-tags">'+apps.map((a,i)=>'<span><i class="dot" style="background:'+appPalette[i%appPalette.length]+'"></i>'+esc(a.name)+' '+fmt(a.ms)+' ('+a.pct+'%)</span>').join('')+'</div>':''}
   ${segHtml}
  </div>
 </div>`:''

 ask(fresh?'这段专注收尾啦':'任务详情与复盘',
  `<div class="done-head-box">
    <div class="done-title-row">
     <span class="done-title-txt" id="doneTitleView">${esc(r.task)}</span>
     ${icon('toggleDoneEdit','edit','修改任务名与完成标准')}
    </div>
    <div class="done-meta" id="compare">
     <span>${dateLabel(r.start)} ${hm(r.start)}–${hm(r.end)}</span>
     <span>·</span>
     <span id="compareTime">实际投入 ${fmt(s.spent)}${r.plan?' / 预计 '+fmt(r.plan):''}</span>
     ${bk?'<span>· 已排除离开 '+fmt(bk)+'</span>':''}
     ${steady?'<span class="done-steady">节奏很稳</span>':''}
    </div>
    <div class="done-crit-strip${r.criteria?'':' hidden'}" id="doneCritView">标准：${esc(r.criteria||'')}</div>
    <div class="done-edit-panel hidden" id="doneEditPanel">
     <label for="editTask">任务名称</label><input id="editTask" maxlength="90" value="${esc(r.task)}">
     <label for="editCriteria">原定完成标准（可选）</label><input id="editCriteria" maxlength="120" placeholder="未设定" value="${esc(r.criteria||'')}">
    </div>
   </div>`+
  (s.idle?'<label style="margin-top:4px;font-weight:500"><input type="checkbox" id="include" '+(r.includeIdle?'checked':'')+'> 计入未归因无输入的 '+fmt(s.idle)+'</label>':'')+
  '<label style="margin-top:8px">这段进展如何？</label><div class="fields" id="outcome"></div>'+
  '<label for="note">顺手记一句（可选）</label><textarea id="note" rows="3" maxlength="800" placeholder="顺手记一句收获、卡点或下次从哪接上（可选）">'+esc(r.note)+'</textarea>'+
  (partnerActive()?'<label class="priv-check"><input type="checkbox" id="editPrivateOnly" '+(r.privateOnly?'checked':'')+'>'+I('lock')+'<span>仅自己可见（不共享给 TA）</span><small>开启后从伴侣日报中隐藏</small></label>':'')+
  '<label>记录日期（本机）</label><input id="editDate" type="date" required max="'+todayIsoString()+'" value="'+todayIsoString(r.start)+'">'+
  (partnerActive()?'<p>改动或删除会重新计算共享统计，并撤下相关文字、标题和回应。配对前或超过 30 天的日期仅改个人账本。</p>':'')+
  (readyNow?'<div class="row" style="margin-top:6px">'+button('reflect',I('star')+'请 AI 给一句温和复盘问题','link','id="reflectBtn"')+'</div>':'')+
  '<p id="reflection">'+esc(reflectText)+'</p>'+
  processCard+
  '<p class="warn" id="warning"></p>',
  '保存记录',()=>{
   const name=$('editTask').value.trim()
   if(!name){$('doneEditPanel')?.classList.remove('hidden');$('warning').textContent='任务名称不能为空';return false}
   if(!$('editDate').reportValidity())return false
   const delta=+new Date($('editDate').value+'T00:00:00')-day(r.start)
   const changed=delta||name!==r.task||r.note!==$('note').value.trim()||r.criteria!==$('editCriteria').value.trim()||r.result!==picked||r.reflection!==reflectText&&!!(r.reflection||reflectText)
   if(partnerActive()&&changed&&Object.hasOwn(data.partner.tracked,r.id))data.partner.tracked[r.id]++
   if(delta){
    for(const k of ['start','last','end'])if(Number.isFinite(r[k]))r[k]+=delta
    for(const span of r.spans){span[0]+=delta;span[1]+=delta}
    for(const item of [...r.events||[],...r.segments||[]])for(const k of ['start','end','at'])if(Number.isFinite(item[k]))item[k]+=delta
   }
   r.task=name;r.criteria=$('editCriteria').value.trim();r.reflection=reflectText;r.result=picked;r.note=$('note').value.trim();r.includeIdle=$('include')?.checked??true
   if(partnerActive()&&$('editPrivateOnly'))r.privateOnly=Boolean($('editPrivateOnly').checked)
   save();syncTaskSession(r);draw()
   if(partnerActive()&&!verify)triggerPartnerSync(false)
   toast('记录已保存')
  },true,false,{deleteLabel:'放弃此记录',deleteClass:'btn-danger-link'})

 const procToggle=$('procToggle')
 if(procToggle){
  procToggle.onclick=()=>{
   const det=$('procDetail')
   const open=det.classList.toggle('hidden')===false
   procToggle.setAttribute('aria-expanded',String(open))
   const arrow=$('procArrow')
   if(arrow)arrow.textContent=(open?'▾ ':'▸ ')+appSummaryTxt
   procToggle.querySelector('small').textContent=open?'收起':'展开详表'
   requestAnimationFrame(syncDialogFade)
  }
 }

 function syncMeta(){
  const temp={...r,includeIdle:$('include')?.checked??true}
  const ct=$('compareTime')
  if(ct)ct.textContent='实际投入 '+fmt(stats(temp).spent)+(r.plan?' / 预计 '+fmt(r.plan):'')
  const tv=$('doneTitleView');if(tv&&$('editTask'))tv.textContent=$('editTask').value.trim()||r.task
  const cv=$('doneCritView')
  if(cv&&$('editCriteria')){
   const val=$('editCriteria').value.trim()
   cv.textContent='标准：'+val
   cv.classList.toggle('hidden',!val)
  }
 }
 if($('include'))$('include').onchange=syncMeta
 if($('editTask'))$('editTask').oninput=syncMeta
 if($('editCriteria'))$('editCriteria').oninput=syncMeta

 const outcomeOpts=[
  {val:'已完成',lbl:'✓ 已完成'},
  {val:'有进展',lbl:'◐ 推进了一部分'},
  {val:'未完成',lbl:'↺ 改天再续'}
 ]
 function results(){
  $('outcome').innerHTML=outcomeOpts.map(o=>button('outcome',o.lbl,picked===o.val?'chosen':'','data-val="'+o.val+'"')).join('')
  $('outcome').querySelectorAll('button').forEach(b=>b.onclick=()=>{picked=b.dataset.val;outcome=picked;results()})
 }
 results()
}

function onTick(m){
 const t=Date.now(),r=live()
 if(day(t)!==nowDay){inputTask();if(chosen===nowDay)chosen=day(t);nowDay=day(t);draw()}
 if(!r||r.paused||m.locked)return
 if(t-r.last>12000||t<r.last){pause(true);return}
 const idle=m.idle>=90
 if(idle&&!vision.idle){vision.idleStartAt=t;resetVision()}
 if(!idle&&vision.idle){
  const from=vision.idleStartAt||r.last
  const minMs=(data.prefs.awayPromptMin||5)*60000
  if(t-from>=minMs){
   clearIdleReturn()
   idleReturn={from,to:t}
   idleReturnTimer=setTimeout(()=>{clearIdleReturn();paint()},15000)
  }
  vision.idleStartAt=0
 }
 vision.idle=idle
 advance(r,t,idle,m.app||'')
 if(r.warmupMode&&!r.warmupNotified&&stats(r).spent>=(r.warmupMin||5)*60000){
  r.warmupNotified=true;r.over=true
  if(!vision.nudge)notifyText='已经进入状态了，顺着继续还是先停一下？'
 }else if(r.plan&&!r.over&&stats(r).spent>=r.plan){
  r.over=true
  if(!vision.nudge)notifyText='到了预计时间。顺着继续，还是先收尾？'
 }
 vision.self=m.self
 if(observe&&!idle){
  if(m.self){vision.label='等待切换到工作窗口';vision.streak=0}
  else if(!vision.busy&&t>=vision.next){
   vision.busy=true;vision.label=data.engine==='cloud'?'云端分析中':'本机分析中';vision.next=t+30000
   post('judge',{id:vision.id,...enginePayload(),task:r.task})
  }
 }
 if(t-lastSave>=5000)save()
 if(Math.floor(t/1000)!==lastClock){lastClock=Math.floor(t/1000);paint()}
}

function answer(m){
 const r=live(),v=vision
 if(!r||!observe||v.id!==m.id||r.paused)return
 const t=Date.now(),k=m.level;v.busy=false
 const baseLabel=({error:'分析中断 · 继续计时',skip:'等待观察',away:'可能偏离',related:'与任务相关',unknown:'暂时无法判断'})[k]||'等待观察'
 v.label=m.detail?m.detail:(m.activity&&k==='related'?'相关 · '+m.activity:baseLabel)
 if(k==='skip')v.next=t+5000
 if(k!=='skip'){
  if(!m.cached)r.events.push({at:t,kind:k})
  if(m.activity)recordActivity(r,t,k,m.activity)
 }
 const trace=reminderTrace(v,m,t,data.prefs.level2Card)
 const rule=trace.rule
 if(rule==='已发出轻提醒'){
  notifyText='还在做「'+r.task+'」吗？'+(m.activity?'（当前：'+m.activity+'）':'');v.nudge=true;r.events.push({at:t,kind:'alert'})
 }else if(rule.startsWith('持续偏离')){
  const emsg='已持续偏离「'+r.task+'」约 5 分钟。如需切去忙别的事，可在主窗一键拆段。'
  notifyText=emsg;v.nudge=true;r.events.push({at:t,kind:'alert'})
  if(data.prefs.level2Card||data.prefs.level2Sound){
   post('escalate',{card:data.prefs.level2Card,sound:data.prefs.level2Sound&&data.prefs.level2Card,message:emsg})
  }
 }else if(k==='related'&&v.nudge){notifyText='';v.nudge=false}
 save();paint()
 if(m.round){
  runtimePost('diagRule',{
   session:m.session,round:m.round,rule:trace.rule,
   streak:trace.streak,streakLimit:trace.streakLimit,
   alertTier:trace.alertTier,cooldownSec:trace.cooldownSec,userCorrected:trace.userCorrected
  })
  if(page==='runtime')runtimePost('diag')
 }
}

function handle(a,b){
 if(a in pages)return navigate(a)
 if(a==='close'){modal.close();return}
 if(a==='ok'){let cb=confirmFn;if(cb()!==false&&confirmFn===cb)modal.close();return}
 if(a==='toggleRail'){
  const currentlyCollapsed=railManual===null?window.innerWidth<960:railManual
  railManual=!currentlyCollapsed
  heading();return
 }
 if(a==='privacyInfo'){showPrivacyDialog();return}
 if(a==='openCriteria'){inputTask();criteriaOpen=true;draw();$('criteria')?.focus();return}
 if(a==='closeCriteria'){inputTask();criteria='';criteriaOpen=false;draw();return}
 if(a==='toggleDoneEdit'){
  const p=$('doneEditPanel')
  if(p){p.classList.toggle('hidden');if(!p.classList.contains('hidden'))$('editTask')?.focus();requestAnimationFrame(syncDialogFade)}
  return
 }
 if(a==='extend10'){
  const r=live()
  if(!r)return
  r.over=false
  if(r.warmupMode){
   r.warmupMode=false;r.warmupMin=0;r.warmupNotified=false
   safeExtendPlan(r,20*60000,Date.now())
   if(!vision.nudge)notifyText=''
   save();draw()
   toast('已转为 25 分钟专注，顺着继续吧')
  }else{
   safeExtendPlan(r,10*60000,Date.now())
   if(!vision.nudge)notifyText=''
   save();draw()
   toast('已顺延 10 分钟')
  }
  return
 }
 if(a==='logRangeActive'){logRangeMode='active';draw();return}
 if(a==='logRangeFull'){logRangeMode='full';draw();return}
 if(a==='setTabHabits'){settingsTab='habits';draw();return}
 if(a==='setTabFocus'){settingsTab='focus';navigate('settings');return}
 if(a==='focusPick'){chooseFocusOption(b);return}
 if(a==='setTabAi'){settingsTab='ai';draw();return}
 if(a==='setTabData'){settingsTab='data';draw();return}
 if(a==='setTabPartner'){settingsTab='partner';draw();return}
 if(a==='toggleLivePrivate'){
  const r=live()
  if(r){
   r.privateOnly=!r.privateOnly;save();draw()
   toast(r.privateOnly?'本段已设为仅自己可见，不会共享给 TA':'本段已允许计入共享统计')
  }
  return
 }
 if(a==='openManual'){openManualModal('start');return}
 if(a==='openManualNotes'){openManualModal('notes');return}
 if(a==='openManualTasks'){openManualModal('tasks');return}
 if(a==='openManualPrivacy'){openManualModal('privacy');return}
 if(a==='manTabStart'){manualState.tab='start';renderManualModal();return}
 if(a==='manTabPrivacy'){manualState.tab='privacy';renderManualModal();return}
 if(a==='manTabTasks'){manualState.tab='tasks';renderManualModal();return}
 if(a==='manTabNotes'){manualState.tab='notes';renderManualModal();return}
 if(a==='reopenOnboarding'){openOnboardingModal(1);return}
 if(a==='obSkip'){finishOnboarding('stay');return}
 if(a==='obChooseInvite'){finishOnboarding();settingsTab='partner';navigate('settings');return}
 if(a==='openCloud'){if(obState.open)finishOnboarding();window.vigilCloud.open();return}
 if(a.startsWith('v2')){partnerAction(a).catch(()=>toast('操作未完成，请重试'));return}
 if(a==='obChooseSolo'){
  if(obState.mode!=='choose'){obState.mode='choose';obState.error='';renderOnboardingModal();return}
  obState.step=2;renderOnboardingModal();return
 }

 if(a==='obPrevStep'){obState.step=Math.max(1,obState.step-1);renderOnboardingModal();return}
 if(a==='obNextStep'){obState.step=Math.min(3,obState.step+1);renderOnboardingModal();return}
 if(a==='obActWarmup'){finishOnboarding('warmup');return}
 if(a==='obActDecompose'){finishOnboarding('decompose');return}
 if(a==='obActEnter'){finishOnboarding('stay');return}

 if(a==='openOffline'){openOfflineModal();return}
 if(a==='offMinChip'){
  const m=Number(b.dataset.min)||45
  if($('offMin'))$('offMin').value=m
  modal.querySelectorAll('#offChips button').forEach(btn=>btn.classList.toggle('chosen',Number(btn.dataset.min)===m))
  return
 }

 if(a==='delete'){ask('放弃这条专注记录？','<p>本次时段、应用构成、活动轨迹与笔记都会移除，无法撤销。涉及共享时同时撤下关联打卡文字与回应。</p>','确认放弃',()=>{data.rows=data.rows.filter(r=>r.id!==editing.id);if(lastArchivedId===editing.id)lastArchivedId='';save();draw()});return}
 if(a==='deleteTaskConfirm'){ask('删除这个目标节点？','<p>将删除对应的本地 <code>.md</code> 文件（'+esc(editing?.fileName||'')+'），无法撤销。</p>','确认删除',()=>{post('deleteTask',{id:editing.id})});return}
 if(a==='taskFilter'){taskFilter=b.dataset.st||'all';draw();return}
 if(a==='toggleFold'){const id=b.dataset.tid;if(collapsedTasks.has(id))collapsedTasks.delete(id);else collapsedTasks.add(id);draw();return}
 if(a==='toggleTaskDone'){
  const t=taskList.find(x=>x.id===b.dataset.tid)
  if(t){const next=t.status==='done'?'in-progress':'done';post('setTaskStatus',{id:t.id,status:next})}
  return
 }
 if(a==='taskWarmup'){startFromTask(b.dataset.tid,true);return}
 if(a==='taskStart'){startFromTask(b.dataset.tid,false);return}
 if(a==='newTask'){inputTask();openTaskEditor(null,'');return}
 if(a==='newChildTask'){openTaskEditor(null,b.dataset.tid||'');return}
 if(a==='editTask'){const t=taskList.find(x=>x.id===b.dataset.tid);if(t)openTaskEditor(t);return}
 if(a==='openTaskDir'){post('openTaskDir');return}
 if(a==='pickTaskDir'){post('pickTaskDir');return}
 if(a==='resetTaskDir'){post('resetTaskDir');return}
 if(a==='reloadTasks'){post('loadTasks');toast('已重新扫描本地目录');return}
 if(a==='openDecompose'){openDecomposeModal();return}
 if(a==='decEditInput'){decomposeState.editingInput=true;decomposeState.editingDurIdx=-1;refreshDecomposeDialog();$('decInput')?.focus();return}
 if(a==='decBackReview'){decomposeState.editingInput=false;refreshDecomposeDialog();return}
 if(a==='decEditDur'){
  decomposeState.editingDurIdx=Number(b.dataset.idx)
  refreshDecomposeDialog()
  modal.querySelector('.dec-min-in')?.focus()
  return
 }
 if(a==='runDecompose'){
  const txt=($('decInput')?.value||'').trim()
  decomposeState.text=txt
  if(!txt){$('decInput')?.focus();toast('先说出或贴入你想推进的想法');return}
  decomposeState.busy=true;decomposeState.error='';decomposeState.id='dec'+ ++idSeq
  refreshDecomposeDialog()
  post('decomposeTasks',{id:decomposeState.id,...enginePayload(),rawText:txt})
  return
 }
 if(a==='decDel'){
  const idx=Number(b.dataset.idx)
  const removed=decomposeState.items[idx]
  decomposeState.items.splice(idx,1)
  if(removed&&removed.tempId){
   for(const it of decomposeState.items){if(it.parentTempId===removed.tempId)it.parentTempId=''}
  }
  const goals=taskList.filter(x=>x.level==='goal'||x.level==='milestone').map(x=>({id:x.id,title:x.title}))
  decomposeState.items=normalizeDecomposeDraft(decomposeState.items,goals)
  if(!decomposeState.items.length)decomposeState.editingInput=true
  refreshDecomposeDialog();return
 }
 if(a==='duration'){
  inputTask();ask('预计投入多久？','<p>到点轻提醒一次，计时会继续。</p><div class="fields">'+[15,25,45,60,90,0].map(n=>button('preset',n?n+' 分':'不设时长',plan===n?'chosen':'','data-min="'+n+'"')).join('')+'</div><label for="minutes">自定义分钟数（0 表示不设时长）</label><input type="number" id="minutes" value="'+plan+'" min="0" max="1440">','确定',()=>{
   const m=$('minutes');if(m.value===''||!m.reportValidity())return false
   plan=Number(m.value);draw()
  });return
 }
 if(a==='preset'){$('minutes').value=b.dataset.min;handle('ok');return}
 if(a==='runPreset'){
  const p=data.presets.find(x=>x.id===b.dataset.pid)
  if(p){modal.close();plan=p.plan;begin(p.task,p.plan,p.criteria)}
  return
 }
 if(a==='managePresets'){inputTask();managePresets();return}
 if(a==='delPreset'){
  data.presets=data.presets.filter(x=>x.id!==b.dataset.pid)
  save();modal.close();managePresets();draw();return
 }
 if(a==='island'){inputTask();data.island=!data.island;save();draw();return}
 if(a==='quietEnd'){data.prefs.quietEnd=!data.prefs.quietEnd;save();draw();return}
 if(a==='level2Card'){
  data.prefs.level2Card=!data.prefs.level2Card
  if(!data.prefs.level2Card)data.prefs.level2Sound=false
  save();draw();return
 }
 if(a==='level2Sound'){if(!data.prefs.level2Card)return;data.prefs.level2Sound=!data.prefs.level2Sound;save();draw();return}
 if(a==='autoStart'){post('autoStart',{enable:!autoStart});return}
 if(a==='directDomestic'){data.cloud.directDomestic=!data.cloud.directDomestic;testState=null;save();draw();return}
 if(a==='engLocal'){switchEngine('local');return}
 if(a==='engCloud'){switchEngine('cloud');return}
 if(a==='runtimeTab'){runtime.tab=b.dataset.tab;runtime.filter={};runtime.limit=60;draw();return}
 if(a==='runtimeMore'){runtime.limit+=60;renderRuntime();return}
 if(a==='runtimeToggle'){toggleRuntimeEntry(b.dataset.key);return}
 if(a==='toggleDiagDetails'){
  const next=data.prefs.diagDetails===false
  data.prefs.diagDetails=next
  runtime.detailsEnabled=next
  save()
  runtimePost('diagPrefs',{detailsEnabled:next})
  draw()
  toast(next
   ?'已开启详细观察记录：新观察保存在本机，默认导出仍会自动脱敏'
   :'已切换为纯枚举模式：新写入的观察不再记录任务、应用、画面与理由')
  return
 }
 if(a==='exportDiag'){runtimePost('exportDiag');return}
 if(a==='exportDiagFull'){
  ask('导出含本机明细的诊断记录？',
   '<p>该文件包含本机记录的任务目标、前台应用名、具体画面描述与模型判断理由，<strong>仅限本机排查，请勿直接公开分享</strong>。本机记录不会被改动。</p>',
   '确认导出明细',()=>runtimePost('exportDiagFull'));return
 }
 if(a==='clearDiag'){
  ask('清理全部运行记录？','<p>同时清理旧版诊断日志。专注记录、设置和当前计时都会保留。此操作无法撤销。</p>','确认清理',()=>runtimePost(a));return
 }
 if(a==='saveKey'){
  const val=($('apiKeyInput')?.value||'').trim()
  if(!val){toast('请先输入 API Key');return}
  post('saveKey',{provider:data.cloud.provider,apiKey:val});return
 }
 if(a==='clearKey'){post('saveKey',{provider:data.cloud.provider,apiKey:''});return}
 if(a==='testConn'){
  testState={pending:true,ok:false,message:'正在用虚构样图测试连接…'}
  draw()
  post('testConnection',enginePayload());return
 }
 if(a==='refresh'){post('models');toast('正在检查本机 Ollama');return}
 if(a==='reflect'){reflect();return}
 if(a==='switch'){switchTask();return}
 if(a==='divert'){openDivertModal();return}
 if(a==='fillTask'){$('newTask').value=b.textContent;return}
 if(a==='fillDivert'){
  $('divTask').value=b.textContent
  if(b.dataset.min)$('divPlan').value=b.dataset.min
  return
 }
 if(a==='idleWork'&&idleReturn&&live()){
  applyIdleAttribution(live(),idleReturn.from,idleReturn.to,'work')
  clearIdleReturn();save();paint(true);toast('已计入专注思考时间');return
 }
 if(a==='idleBreak'&&idleReturn&&live()){
  applyIdleAttribution(live(),idleReturn.from,idleReturn.to,'break')
  clearIdleReturn();save();paint(true);toast('已标为离开/休息，不计入专注');return
 }
 if(a==='idleIgnore'){clearIdleReturn();paint();return}
 if(a==='start')begin()
 if(a==='ai'||a==='mute'&&observe)ai()
 if(a==='pause')pause()
 if(a==='end')end()
 if(a==='correct'&&vision.nudge&&live()){
  vision.dismissed=true;live().events.push({at:Date.now(),kind:'correction'});vision.label='已更正';save()
 }
 if(a==='correct'||a==='dismiss'){notifyText='';vision.nudge=false;paint()}
 if(a==='again'||a==='edit'){
  const r=data.rows.find(r=>r.id===b.dataset.id)
  if(a==='edit')edit(r)
  else if(r&&!live()){
   page='home';task=r.task;criteria=r.criteria||'';criteriaOpen=Boolean(criteria);plan=r.plan/60000
   draw();document.querySelector('main').scrollTop=0;$('task')?.focus()
  }
 }
 if(['prev','next','today','week','logDate','reviewDate'].includes(a)){
  if(a==='week')chosen=Number(b.dataset.date)
  if(a==='today')chosen=nowDay
  if(a==='prev'||a==='next')chosen=Math.min(nowDay,shift(chosen,a==='prev'?-1:1))
  if(a==='logDate'||a==='reviewDate')page=a==='logDate'?'log':'review'
  draw()
 }
}

document.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b&&!b.disabled)handle(b.dataset.a,b)})

document.addEventListener('keydown',e=>{
 if(e.isComposing)return
 if(e.key==='Escape'&&modal.open){modal.close();return}
 if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&!modal.open){
  const map={'1':'home','2':'tasks','3':'log','4':'review'}
  if(partnerActive())map['5']='partner'
  if(map[e.key]){e.preventDefault();navigate(map[e.key]);return}
 }
 if(e.repeat||e.key!=='Enter')return
 if(e.target.id==='task'||e.target.id==='criteria')begin()
 if(e.target.id==='minutes')handle('ok')
 if(e.target.id==='apiKeyInput')handle('saveKey')

 if(e.target.classList.contains('dec-min-in')){decomposeState.editingDurIdx=-1;refreshDecomposeDialog()}
})

document.addEventListener('focusout',e=>{
 if(e.target.classList&&e.target.classList.contains('dec-min-in')){
  decomposeState.editingDurIdx=-1;refreshDecomposeDialog()
 }
})

document.addEventListener('input',e=>{
 if(e.target.id==='decInput'){decomposeState.text=e.target.value;return}

 const idx=e.target.dataset?.idx
 if(idx!==undefined&&decomposeState.items[idx]){
  const it=decomposeState.items[idx]
  if(e.target.classList.contains('dec-title'))it.title=e.target.value
  if(e.target.classList.contains('dec-min-in'))it.timeEstimate=Math.max(0,Number(e.target.value)||0)
  if(e.target.classList.contains('dec-step'))it.firstStep=e.target.value
 }
})

document.addEventListener('change',e=>{

 if(e.target.classList.contains('dec-lv-select')){
  const idx=Number(e.target.dataset.idx)
  if(decomposeState.items[idx]){
   const lv=e.target.value
   decomposeState.items[idx].level=lv
   decomposeState.items[idx].horizon=lv==='goal'?'long':lv==='milestone'?'mid':'short'
   refreshDecomposeDialog()
  }
  return
 }
 if(e.target.id==='model'){data.model=e.target.value;testState=null;save();if(observe&&data.engine==='local')resetVision();heading();return}
 if(e.target.id==='provider'){
  const pid=e.target.value
  data.cloud.provider=pid
  const p=presets.find(x=>x.id===pid)
  const remembered=data.cloud.modelsByProvider[pid]
  data.cloud.model=remembered||(p&&p.models[0]?p.models[0].id:'')
  data.cloud.modelsByProvider[pid]=data.cloud.model
  testState=null;save();if(observe&&data.engine==='cloud')resetVision();draw();return
 }
 if(e.target.id==='cloudModelSelect'){
  const v=e.target.value
  if(v==='__custom__'){data.cloud.model=''}else{data.cloud.model=v;data.cloud.modelsByProvider[data.cloud.provider]=v}
  testState=null;save();if(observe&&data.engine==='cloud')resetVision();draw();return
 }
 if(e.target.id==='cloudModelInput'){
  data.cloud.model=e.target.value.trim();data.cloud.modelsByProvider[data.cloud.provider]=data.cloud.model
  testState=null;save();heading();return
 }
 if(e.target.id==='customUrl'){
  data.cloud.customUrl=e.target.value.trim();testState=null;save();heading();return
 }
})

window.chrome.webview.addEventListener('message',e=>{
 const m=e.data
 switch(m.type){
  case 'focusVisibility':
   focusVisible=m.visible
   if(focusVisible)paint(true)
   else document.querySelectorAll('.fx-stage').forEach(el=>{el.dataset.motion='off';el._progress=null})
   break
  case 'init':
   presets=m.presets||[]
   keys=m.keys||{}
   autoStart=Boolean(m.autoStart)
   taskList=Array.isArray(m.tasks)?m.tasks.map(normalizeTask):[]
   taskDir=m.taskDir||''
   taskDirDefault=m.taskDirDefault!==false
   if(m.state)data=ensureV05Data(normalizeData(JSON.parse(m.state)))
   else data=ensureV05Data(normalizeData())
   if(live()){live().paused=true;toast('上次任务已暂停，可继续计时或结束记录')}
   runtime.detailsEnabled=data.prefs.diagDetails!==false
   runtimePost('diagPrefs',{detailsEnabled:runtime.detailsEnabled})
   verify=m.verify;draw()
   startPartnerSyncLoop()
   if(!verify&&partnerActive())triggerPartnerSync(false)
   if(!verify&&!data.prefs.onboardingDone)requestAnimationFrame(()=>openOnboardingModal(1))
   break
  case 'tasks':
   taskList=Array.isArray(m.tasks)?m.tasks.map(normalizeTask):[]
   if(m.dir)taskDir=m.dir
   if(typeof m.isDefault==='boolean')taskDirDefault=m.isDefault
   if(m.batchCount)toast('已加入目标待办（'+m.batchCount+' 项）')
   else if(m.savedId)toast('节点已保存并同步到本地 Markdown')
   if(page==='tasks'||page==='home'||page==='settings')draw()
   break
  case 'taskDirPicked':
   taskList=Array.isArray(m.tasks)?m.tasks.map(normalizeTask):[]
   taskDir=m.dir||''
   taskDirDefault=Boolean(m.isDefault)
   data.prefs.taskDir=taskDirDefault?'':taskDir
   save()
   toast('已切换目录，共读取 '+taskList.length+' 个任务'+(m.legacyCount?'（含 '+m.legacyCount+' 个兼容 TaskNotes 文件）':''))
   draw()
   break
  case 'taskLogged':
   if(Array.isArray(m.tasks))taskList=m.tasks.map(normalizeTask)
   if(m.updated)toast('已自动同步 '+m.minutes+' 分钟专注记录到目标待办')
   if(page==='tasks'||page==='home')draw()
   break
  case 'taskError':
   toast(m.message||'本地目录操作失败')
   break
  case 'decomposeResult':
   if(m.id===decomposeState.id){
    decomposeState.busy=false
    if(m.ok){
     const goals=taskList.filter(x=>x.level==='goal'||x.level==='milestone').map(x=>({id:x.id,title:x.title}))
     decomposeState.items=normalizeDecomposeDraft(m.items||[],goals)
     decomposeState.error=''
     decomposeState.editingInput=false
    }else{
     decomposeState.error=m.error||'拆解失败，请稍后重试'
    }
    refreshDecomposeDialog()
   }
   break
  case 'autoStart':
   autoStart=Boolean(m.enable)
   if(!m.ok)toast('开机自启设置失败，请检查系统权限')
   else toast(autoStart?'已开启开机安静驻留托盘':'已关闭开机自启')
   if(page==='settings')draw();break
  case 'diag':receiveRuntime(m);break
  case 'diagNotice':toast(m.message);break
  case 'models':
   models=m.models
   if(!models.includes(data.model)){
    inputTask();data.model=models[0]||''
    if(data.engine==='local'){observe=false;resetVision()}
    if(page==='home')draw()
   }
   if(page==='settings')draw();else heading()
   break
  case 'keys':
   keys=m.keys||{}
   if(!m.ok)toast(m.error||'密钥保存失败')
   else toast(keys[data.cloud.provider]?.hasKey?'API Key 已加密保存':'API Key 已清除')
   if(data.engine==='cloud'&&!isEngineReady(data,models,keys)){observe=false;resetVision()}
   testState=null;draw();break
  case 'testResult':
   testState={pending:false,ok:m.ok,message:m.message}
   if(page==='settings')draw();break
  case 'action':handle(m.action);break
  case 'lock':if(live())pause(true);break
  case 'review':
   if(m.id===reviewId&&$('reflection')){
    $('reflectBtn').disabled=false
    if(m.text)reflectText=m.text
    $('reflection').textContent=m.text||(m.error?'复盘未返回：'+m.error:'模型未返回复盘。可稍后重试，你的记录仍可保存。')
   }
   break
  case 'vision':answer(m);break

  case 'disk':toast('本机保存失败，请检查磁盘空间');break
  case 'tick':onTick(m);break
 }
})

window.check=name=>{
 if(!verify)return 'denied'
 if(name.startsWith('focus_')){
  const pick=(key,v)=>document.querySelector(`.fx-choice[data-key="${key}"][data-value="${v}"]`).click()
  const theme=name.slice(6)
  if(theme==='before'){
   observe=false;resetVision();data.island=true
   const t=Date.now()
   data.live=startRow('整理访谈记录',25*60000,t-599000,'归纳三条关键发现')
   advance(live(),t,false)
   navigate('home')
  }else if(theme==='after'){
   advance(live(),live().last+1000,false)
   paint()
  }else if(theme==='settings'){
   handle('setTabFocus')
  }else if(theme==='paused'){
   pause(true)
   const before=stats(live()).spent
   onTick({idle:0,self:true})
   if(stats(live()).spent!==before)throw Error('暂停投入变化')
  }else if(theme==='overtime'){
   pause()
   const r=live(),now=Date.now(),shiftMs=16*60000
   r.start-=shiftMs
   r.spans=r.spans.map(([a,b,k])=>[a-shiftMs,b-shiftMs,k])
   r.last=r.spans.at(-1)[1]
   advance(r,now,false)
   onTick({idle:0,self:true});paint()
  }else if(theme==='extended'){
   handle('extend10')
  }else if(theme==='free'){
   data.prefs.focus=focusPrefs({...data.prefs.focus,clock:'down',layers:'dual',bar:'dual',motion:'normal'})
   data.live=startRow('整理访谈记录',0,Date.now()-70000)
   advance(live(),live().start+70000,false)
   resetVision();draw()
  }else if(theme==='hidden'){
   handle('setTabFocus')
   pick('layers','none');pick('motion','off');pick('clock','quiet');pick('bar','plain')
   navigate('home')
  }else{
   const r=live(),before=stats(r).spent
   handle('setTabFocus')
   pick('theme',theme)
   pick('clock',theme==='steps'?'quiet':theme==='boat'?'up':'down')
   pick('layers',theme==='plain'?'single':'dual')
   pick('bar',theme==='plain'?'single':'dual')
   navigate('home')
   if(live()!==r||r.paused||stats(r).spent!==before)throw Error('切换主题改变了专注记录')
  }
 }
 if(name==='timeline_day'){
  const m=60000
  function sample(title,start,end,kind='work'){
   const a=nowDay+start*m,b=nowDay+end*m
   const r=startRow(title,0,a)
   r.spans=[[a,b,kind]];r.end=r.last=b;r.result='已完成'
   return r
  }
  data.rows=[sample('跨日整理',-15,10),sample('阅读方法章节',480,535),sample('安静阅读',535,545,'idle'),
   sample('休息',545,555,'break'),sample('核对资料',600,600.05),sample('整理图表',600.1,600.2),
   sample('整理访谈提纲',850,900),sample('复核实验记录',1180,1200)]
  const r=data.rows.at(-1)
  r.apps={Word:10*m,Zotero:6*m,'Edge 浏览器':3*m}
  recordActivity(r,r.start+m,'related','整理实验记录')
  recordActivity(r,r.start+8*m,'related','核对参考文献')
  recordActivity(r,r.start+15*m,'unknown','浏览视频')
  draw()
 }
 if(name==='timeline_zoom'){
  const q=s=>document.querySelector(s),track=q('.tl-track'),rail=q('.tl-rail')
  const assert=ok=>{if(!ok)throw Error('时间轴交互异常')}
  const before=q('.focus-total strong').textContent
  const point=(el,type,x)=>el.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,clientX:x,pointerId:1}))
  const drag=(el,dx)=>{
   const x=el.getBoundingClientRect().left
   point(el,'down',x);point(el,'move',x+dx);point(el,'up',x+dx)
  }
  const key=(el,k)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}))
  drag(q('[data-part=start]'),rail.clientWidth/4)
  drag(q('[data-part=end]'),-rail.clientWidth/4)
  drag(q('.tl-window'),rail.clientWidth/12)
  assert(q('.tl-marks').firstChild.textContent==='08:00')
  drag(track,track.clientWidth/6)
  assert(q('.tl-marks').firstChild.textContent==='06:00')
  q('[data-zoom=all]').click()
  const x=track.getBoundingClientRect().left+track.clientWidth*600/1440
  point(track,'down',x);point(track,'up',x)
  assert(q('.tl-name').textContent==='核对资料')
  point(track,'down',x);point(track,'up',x)
  assert(q('.tl-name').textContent==='整理图表')
  key(track,'ArrowLeft')
  assert(q('.tl-name').textContent==='核对资料')
  key(track,'ArrowRight')
  assert(q('.tl-name').textContent==='整理图表')
  key(track,'Enter')
  assert(modal.open&&editing===data.rows[5])
  modal.close()
  for(let i=0;i<4;i++)q('[data-zoom=in]').click()
  key(q('[data-part=end]'),'PageUp')
  assert(q('.tl-marks').lastChild.textContent==='11:45')
  q('[data-zoom=out]').click()
  for(let i=0;i<6;i++)q('[data-zoom=in]').click()
  assert(before===q('.focus-total strong').textContent)
 }
 if(name==='timeline_record'){
  document.querySelector('[data-zoom=all]').click()
  document.querySelector('.tl-track').dispatchEvent(new KeyboardEvent('keydown',{key:'End'}))
  document.querySelector('.tl-open').click()
  $('procToggle').click()
  $('procDetail').scrollIntoView({block:'nearest'})
 }
 if(name==='enlarged')modal.close()
 if(name==='runtime_idle')handle('runtime')
 if(name==='runtime_compact'){
  handle('runtime')
  if(observe||!live()||live().paused)throw Error('仅计时异常')
  live().last-=2000
  const before=stats(live()).spent
  onTick({idle:0,self:true})
  if(stats(live()).spent<before+2000||live().paused)throw Error('控制台中断计时')
  observe=true;resetVision();paint()
  for(let fixture=1;fixture<=6;fixture++)post('judge',{id:vision.id,...enginePayload(),task:live().task,fixture})
  runtimePost('diag')
 }
 if(name==='runtime_ai'||name==='runtime_status'||name==='runtime_fault'){
  if(name==='runtime_status'&&data.prefs.diagDetails===false)handle('toggleDiagDetails')
  const tab={runtime_ai:'AI 判断',runtime_status:'系统状态',runtime_fault:'异常诊断'}[name]
  handle('runtimeTab',{dataset:{tab}})
  if(name==='runtime_ai'){
   const select=document.querySelector('[data-runtime=session]')
   select.value=String(live().start)
   select.dispatchEvent(new Event('change',{bubbles:true}))
   runtime.expanded.clear()
   const aiRows=runtime.rows.filter(x=>x.Event==='判断'&&x.Session===live().start)
   // Expand both a detailed reason entry (round 4) and an explicit missing-reason entry (round 5).
   for(const targetRound of [5,4]){
    const hit=aiRows.find(x=>x.Round===targetRound)
    if(hit)runtime.expanded.add(runtimeEntryKey(hit))
   }
   runtime.html='';renderRuntime()
  }
 }
 if(name==='runtime_minimal'){
  handle('runtimeTab',{dataset:{tab:'AI 判断'}})
  const select=document.querySelector('[data-runtime=session]')
  select.value=String(live().start)
  select.dispatchEvent(new Event('change',{bubbles:true}))
  if(data.prefs.diagDetails!==false)handle('toggleDiagDetails')
  post('judge',{id:vision.id,...enginePayload(),task:live().task,fixture:7})
  runtimePost('diag')
 }
 if(name==='runtime_clear'){
  if(data.prefs.diagDetails===false)handle('toggleDiagDetails')
  handle('clearDiag');handle('ok')
 }
 if(name==='empty'){taskList=[];data.rows=[];draw()}
 if(name==='enlarged')$('task').value='调整窗口后仍保留草稿'
 if(name==='presets')handle('managePresets')
 if(name==='preset_live'){
  modal.querySelector('[data-a="runPreset"]').click()
  if(modal.open||live()?.task!==data.presets[0].task||observe)throw Error('预设启动失败')
 }
 if(name==='home'){
  page='home'
  if(modal.open)modal.close()
  models=['qwen3.5:2b-q4_K_M','qwen9b-vl:latest'];data.model=models[0]
  keys={siliconflow:{hasKey:true,mask:'sk-a••••9f2c'},aliyun:{hasKey:false,mask:''},deepseek:{hasKey:false,mask:''},custom:{hasKey:false,mask:''}}
  data.engine='local';data.prefs.onboardingDone=true;data.partner.enabled=false;railManual=null;criteriaOpen=false;draw()
 }
 if(name==='tasks'){
  if(modal.open)modal.close()
  taskFilter='all';navigate('tasks')
 }
 if(name==='tasks_decompose'){
  navigate('tasks')
  decomposeState={
   open:true,
   text:'下个月想推进 Paper3 初稿，但眼动文献还没看熟有点怕动笔；另外每天还得坚持练 20 分钟英文口语准备申博面试。',
   busy:false,
   id:'dec_demo',
   error:'',
   editingInput:false,
   editingDurIdx:-1,
   items:normalizeDecomposeDraft([
    {tempId:'d1',title:'推进 Paper3 实证分析与初稿',level:'milestone',horizon:'mid',parentId:'t_demo_phd',timeEstimate:600,firstStep:'打开实验数据表检查变量命名',mentalEffort:3},
    {tempId:'d2',title:'复核眼动注视指标清洗脚本',level:'action',horizon:'short',parentTempId:'d1',timeEstimate:30,firstStep:'打开 R 脚本先跑通前 10 行并看输出',mentalEffort:2},
    {tempId:'d3',title:'起草方法小节 300 字骨架',level:'action',horizon:'short',parentTempId:'d1',timeEstimate:40,firstStep:'写下被试、仪器与实验流程 3 个小标题',mentalEffort:2},
    {tempId:'d4',title:'整理 3 分钟英文研究陈述稿',level:'action',horizon:'short',parentId:'t_demo_oral',timeEstimate:20,firstStep:'列出研究问题与核心发现的 3 句英文要点',mentalEffort:1}
   ],taskList.map(x=>({id:x.id,title:x.title})))
  }
  openDecomposeModal()
 }
 if(name==='live'){
  if(modal.open)modal.close()
  navigate('home')
  $('task').value='整理用户访谈中的关键发现'
  criteria='归纳 3 个核心主题并补全证据句'
  begin()
  let now=Date.now(),t=now-1500000
  live().start=t;live().last=t
  advance(live(),t+660000,false,'Zotero')
  advance(live(),t+1140000,false,'Word')
  advance(live(),t+1380000,false,'Edge 浏览器')
  advance(live(),now,false,'微信')
  recordActivity(live(),t+60000,'related','阅读眼动文献 PDF')
  recordActivity(live(),t+600000,'related','阅读眼动文献 PDF')
  recordActivity(live(),t+720000,'related','Word 整理访谈主题')
  recordActivity(live(),t+1200000,'away','浏览无关购物页面')
  live().events.push({at:t+1230000,kind:'alert'})
  paint()
  const zoom=document.querySelector('[data-zoom=in]')
  zoom.click();zoom.focus()
  const marks=document.querySelector('.tl-marks').textContent
  paint()
  if(document.activeElement!==zoom||document.querySelector('.tl-marks').textContent!==marks)throw Error('计时刷新重置时间轴')
  document.querySelector('[data-zoom=all]').click()
  zoom.blur()
 }
 if(name==='done'){
  data.prefs.quietEnd=false
  end()
  data.prefs.quietEnd=true
 }
 if(name==='log'){
  document.querySelector('#outcome button').click();$('note').value='归纳了三个关键主题';handle('ok');navigate('log')
 }
 if(name==='review')navigate('review')
 if(name==='settings'){settingsTab='habits';navigate('settings')}
 if(name==='settings_cloud'){
  data.engine='cloud';settingsTab='ai'
  testState={pending:false,ok:true,message:'云端直连连接正常 · 样图判为「相关」· 活动「阅读访谈笔记」· 耗时 701 ms'}
  navigate('settings')
 }
 if(name==='onboarding'){
  if(modal.open)modal.close()
  data.partner.enabled=false
  obState={open:true,step:1,mode:'choose',code:'',pass:'',myNick:'',busy:false,error:'',preview:null}
  navigate('home')
  openOnboardingModal(1)
 }
 if(name==='manual'){
  if(modal.open)modal.close()
  openManualModal('notes')
 }
 if(name==='partner'){
  if(modal.open)modal.close()
  if(!_checkBaseRows)_checkBaseRows=data.rows.slice()
  const base=nowDay,todayIso=bjDate(Date.now())
  data.prefs.onboardingDone=true
  data.partner=partnerV2.pair('demo','local',base-D)

  const mkRow=(id,title,h,m,mins,act,note,offline=false)=>{
   const st=base+h*3600000+m*60000,en=st+mins*60000
   const r=startRow(title,mins*60000,st,'')
   r.id=id;r.end=en;r.last=en;r.spans=[[st,en,'work']];r.result='已完成';r.note=note;r.offline=offline
   if(act)r.segments=[{start:st+60000,end:en-60000,level:'related',activity:act,hits:3}]
   return r
  }
  data.rows=[
   mkRow('p_my_1','精读 2 篇眼动追踪核心文献',9,15,45,'Zotero 标注实验方法与关键指标','提炼出注视时长与扫视幅度的对比表格',false),
   mkRow('p_my_2','复核 Paper3 方法小节骨架',14,20,35,'Word 起草被试与实验流程段落','完成了 3 个小标题和仪器参数核对',false),
   mkRow('p_my_3','图书馆精读眼动教材第 3 章',16,30,45,'','手写整理了 4 条容易混淆的统计前提',true)
  ]
  data.rows.forEach(r=>partnerV2.track(data.partner,r))
  partnerV2.reconcile(data.partner,data.rows,Date.now())
  data.partner.queue={}
  partnerState={last:Date.now(),snapshot:{me:{nickname:'阿林',days:{}},peer:{nickname:'小满',days:{[todayIso]:{published:true,count:3,minutes:135,titles:[],message:'已完成阅读'}}}}}

  navigate('partner')
 }
 if(name==='compact'){
  if(modal.open)modal.close()
  if(_checkBaseRows){data.rows=_checkBaseRows.slice();_checkBaseRows=null}
  data.partner.enabled=false;data.prefs.onboardingDone=true;partnerState.snapshot=null
  data.engine='local';testState=null;railManual=null;criteriaOpen=false;navigate('home')
  function ensure(x){if(!x)throw Error('workflow')}
  handle('again',{dataset:{id:data.rows[0].id}});begin()
  pause();ensure(live().paused);pause();ensure(!live().paused)
  observe=true;resetVision();let id=vision.id
  answer({id,level:'away',activity:'浏览视频'});ensure(!vision.nudge)
  answer({id,level:'away',activity:'浏览视频'});ensure(vision.nudge)
  handle('correct');ensure(vision.dismissed);pause();answer({id,level:'related',activity:'写论文'});ensure(live().events.length===4)
  pause();switchTask();$('newTask').value='临时讨论';handle('ok');ensure(live().task==='临时讨论'&&!observe)
  switchEngine('cloud');ensure(data.engine==='cloud')
  switchEngine('local');ensure(data.engine==='local')
  handle('extend10');ensure(live().plan>=35*60000)
  end();ensure(!modal.open&&!!lastArchivedId)
  handle('edit',{dataset:{id:data.rows[0].id}})
  handle('delete');handle('ok');ensure(data.rows.length===2)
  data.rows.shift();lastArchivedId='';criteriaOpen=false;draw()
 }
 $('toast').textContent=''
 return [page,!!live(),data.rows.length,modal.open,document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth]
}

// 等待 WPF 和侧栏动画稳定后，检查实际布局，不在调整窗口时重绘表单。
window.checkLayout=name=>{
 if(!verify)return 'denied'
 const main=document.querySelector('main'),view=$('view')
 const rect=s=>document.querySelector(s)?.getBoundingClientRect()
 const fits=el=>el.scrollWidth<=el.clientWidth+1
 let ok=fits(main)&&fits(view)&&view.clientWidth>=main.clientWidth*.86
 if(name.startsWith('focus_')){
  const stage=view.querySelector('.fx-stage'),f=stage?._progress
  const meters=stage?.querySelectorAll('.fx-meter')
  const art=stage?.querySelector('.fx-art')
  ok&&=!!f&&!!live()&&fits(stage)&&fits(stage.querySelector('.count'))
  if(art)ok&&=art.getAttribute('preserveAspectRatio')!=='none'
  if(name==='focus_settings'){
   const bar=view.querySelector('.fx-bar'),barMeter=bar?.querySelector('.fx-meter')
   ok&&=view.querySelectorAll('.fx-thumb').length===8&&fits(view.querySelector('.fx-options'))
   if(barMeter){
    const br=bar.getBoundingClientRect(),mr=barMeter.getBoundingClientRect()
    ok&&=mr.height>=5&&mr.top>=br.top-1&&mr.bottom<=br.bottom+1
   }
  }
  if(name==='focus_before')ok&&=f.ahead===.4&&f.ratio<.4&&!notifyText
  if(name==='focus_after')ok&&=f.ahead===.6&&f.ratio===.4&&!notifyText
  if(name==='focus_paused')ok&&=live().paused&&f.ratio===.4&&stage.dataset.motion==='off'
  if(name==='focus_overtime')ok&&=live().over&&f.ratio===1&&$('timer').textContent.startsWith('+01:')&&!!rect('[data-a=extend10]')
  if(name==='focus_extended')ok&&=!live().over&&f.ratio<1&&live().plan>=36*60000
  if(name==='focus_free')ok&&=!meters.length&&$('timer').textContent==='01:10'
  if(name==='focus_hidden')ok&&=!meters.length&&$('timer').textContent==='专注中'
  if(name==='focus_steps'||name==='focus_ring'){
   const mr=meters[0]?.getBoundingClientRect(),cr=rect('.ctrl-wrap')
   ok&&=meters.length===1&&!stage.querySelector('.fx-line')&&!!mr&&!!cr&&mr.bottom<=cr.top+1
  }
 }
 if(name.startsWith('runtime_')){
  if(name==='runtime_compact'){
   const firstBtn=view.querySelector('.rt-head-btn')
   if(firstBtn&&firstBtn.getAttribute('aria-expanded')!=='true')firstBtn.click()
  }
  if(name==='runtime_minimal'){
   const firstBtn=view.querySelector('.rt-head-btn')
   if(firstBtn&&firstBtn.getAttribute('aria-expanded')!=='true')firstBtn.click()
  }
  const text=view.innerText
  ok&&=page==='runtime'&&[...view.querySelectorAll('.rt-entry,.rt-detail-grid,.rt-detail-block,.rt-pref-bar,.rt-tools,.rt-top,.panel')].every(fits)
  if(name==='runtime_idle')ok&&=!live()&&text.includes('应用启动')&&text.includes('加载配置')
  else ok&&=!!live()&&!live().paused
  if(name==='runtime_compact')ok&&=runtime.rows.some(x=>x.Event==='未启用观察')&&text.includes('主题明显无关')&&text.includes('观察状态与上下文')&&text.includes('规则决策链')
  if(name==='runtime_ai'){
   ok&&=runtime.filter.session===String(live().start)&&['已发出轻提醒 · 连续偏离达到阈值','处于冷却期','未提醒 · 首次偏离','后续恢复','窗口刚切换'].every(s=>text.includes(s))
   ok&&=['观察状态与上下文','画面描述','判定理由与依据','规则决策链','未提供','2 / 2','1 / 2','屏幕显示娱乐视频播放页'].every(s=>text.includes(s))
   ok&&=!JSON.stringify(data).includes('屏幕显示娱乐视频播放页')&&!JSON.stringify(data).includes('主题明显无关')&&!text.includes('应用启动')
  }
  if(name==='runtime_minimal'){
   const latest=runtime.rows.find(x=>x.Event==='判断'&&x.Session===live().start&&x.Round===7)
   ok&&=data.prefs.diagDetails===false&&!!latest&&!latest.Task&&!latest.App&&!latest.Activity&&!latest.Reason
   ok&&=text.includes('纯枚举模式')&&text.includes('未记录')&&text.includes('未提供')&&text.includes('正在处理目标内容')
  }
  if(name==='runtime_status')ok&&=view.querySelectorAll('.rt-status .panel').length===6
  if(name==='runtime_fault')ok&&=text.includes('响应超时')&&text.includes('后续恢复')
  if(name==='runtime_clear')ok&&=!runtime.rows.length&&!modal.open
 }
 if(name==='presets')ok&&=modal.open&&fits(modal)
 if(name==='timeline_record')ok&&=modal.open&&editing===data.rows.at(-1)&&$('procDetail').innerText.includes('浏览视频')&&$('procDetail').innerText.includes('Zotero')
 if(name==='tasks_wide')ok&&=page==='tasks'&&[...view.querySelectorAll('.task-row')].every(fits)
 if(['live','live_compact','live_max','preset_live'].includes(name)){
  ok&&=!!live()&&!modal.open
  if(name==='live')ok&&=!view.querySelector('.kicker')?.textContent.includes('超出时间')
 }
 if(page==='home'&&!modal.open){
  const hero=rect('.hero'),steps=rect('.first-steps'),total=rect('.focus-total')
  ok&&=!!total&&!document.querySelector('#daily .log-list, #daily .strip')
  ok&&=[...view.querySelectorAll('.tl-info,.tl-track,.tl-tools')].every(fits)
  const ticks=[...view.querySelectorAll('.tl-marks span')]
  ok&&=ticks.every((t,i)=>!i||t.getBoundingClientRect().left>=ticks[i-1].getBoundingClientRect().right)
  if(name==='timeline_zoom')ok&&=view.querySelector('.tl-name').textContent==='整理图表'&&ticks[0].textContent==='09:58'&&ticks.at(-1).textContent==='10:03'&&rect('.tl-window').width>=17
  else ok&&=ticks[0].textContent==='00:00'&&ticks.at(-1).textContent==='24:00'
  if(name==='timeline_day')ok&&=view.querySelectorAll('.tl-track i').length===8
  if(name==='empty')ok&&=!rect('.tl-track i')&&view.innerText.includes('今天还没有投入记录')
  if(live()){
   ok&&=!steps&&['pause','switch','island','end'].every(a=>rect('[data-a="'+a+'"]')?.bottom<=innerHeight)
  }else{
   ok&&=!!steps&&rect('[data-a="start"]').bottom<=innerHeight&&total.top>=steps.bottom&&total.bottom<=innerHeight+1
   ok&&=view.clientWidth>=1040?steps.left>=hero.right:steps.top>=hero.bottom
   if(name==='empty')ok&&=!!rect('.fs-empty')&&!!rect('[data-a="newTask"]')
   else ok&&=!!rect('.fs-item')
   if(['maximized','restored','zoom150'].includes(name))ok&&=$('task').value==='调整窗口后仍保留草稿'
  }
  ok&&=[...view.querySelectorAll('.hero,.control,.fs-item,.focus-total')].every(fits)
 }
 return [page,!!live(),data.rows.length,modal.open,innerWidth,innerHeight,view.clientWidth,devicePixelRatio,ok]
}
startRuntimeView()
post('init')
