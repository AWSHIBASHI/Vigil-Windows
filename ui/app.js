const $=id=>document.getElementById(id),post=(type,data={})=>window.chrome.webview.postMessage({type,...data})
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const paths={
 home:'M3 10 12 3 21 10V20H15V14H9V20H3Z',tasks:'M9 6H20M9 12H20M9 18H20 M4 6h.01M4 12h.01M4 18h.01',
 log:'M4 4V9H9 M4 9A9 9 0 1 1 3 14 M12 7V12L16 14',
 review:'M4 20V11M12 20V4M20 20V8',settings:'M3 7H7M11 7H21M3 17H13M17 17H21 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7V12L15.5 14',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 play:'M6 4 20 12 6 20Z',right:'M9 5 16 12 9 19',left:'M15 5 8 12 15 19',down:'M6 9 12 15 18 9',
 check:'M4 13 9 18 20 6',stack:'M3 6H21 M3 12H16 M3 18H12',close:'M5 5 19 19 M5 19 19 5',
 shield:'M12 3 20 6V11Q20 18 12 21Q4 18 4 11V6Z M8 12L11 15L16 9',
 star:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3 M19 2V8M16 5H22',
 pause:'M8 5V19M16 5V19',repeat:'M3 11A9 9 0 1 1 7 19M3 5V11H9',
 calendar:'M4 5H20V21H4Z M4 10H20 M8 3V7M16 3V7',edit:'M4 16 16 4 20 8 8 20 3 21Z M14 6 18 10',
 folder:'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
 plus:'M12 5V19M5 12H19',trash:'M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7'
}
const I=k=>'<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'" '+(k==='play'?'fill="currentColor"':'')+'/></svg>'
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
 return `<svg class="land" viewBox="0 0 900 310" preserveAspectRatio="none" aria-hidden="true">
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
const scene=scenery(),pages={home:'今日专注',tasks:'目标待办',log:'时间记录',review:'每日复盘',settings:'陪伴设置'}
const tones=['#35896e','#d59449','#6596b7','#9b7aa3','#82a85b']
const color=t=>tones[Array.from(t).reduce((a,c)=>a+c.charCodeAt(0),0)%tones.length]
const modal=$('modal')
let data=normalizeData(),page='home',chosen=day(Date.now()),nowDay=chosen,models=[],presets=[],keys={},autoStart=false
let task='',criteria='',plan=25,observe=false,verify=false
let vision={},lastSave=0,lastClock=0,lastIsland='',msgTimer,confirmFn,notifyText='',idSeq=0,testState=null
let idleReturn=null,idleReturnTimer=null,lastArchivedId=''
let taskList=[],taskDir='',taskDirDefault=true,taskFilter='all',collapsedTasks=new Set()
let decomposeState={open:false,text:'',busy:false,id:'',items:[],error:''}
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
function save(){lastSave=Date.now();post('save',{data})}
function toast(s){$('toast').textContent=s;clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('toast').textContent='',4200)}
function button(a,s,cls='btn',extra=''){return '<button class="'+cls+'" data-a="'+a+'" '+extra+'>'+s+'</button>'}
function icon(a,k,title){return button(a,I(k),'icon','aria-label="'+title+'" title="'+title+'"')}
function toggle(a,label,on){return button(a,'<span class="switch"></span>'+label,'toggle '+(on?'on':''),'role="switch" aria-checked="'+!!on+'"')}
function ask(title,body,ok,fn,remove=false,wide=false){
 confirmFn=fn
 modal.classList.toggle('wide',!!wide)
 modal.innerHTML='<div class="pair dlg-head"><h2>'+esc(title)+'</h2>'+icon('close','close','关闭')+'</div><div class="dlg-body">'+body+'</div><div class="buttons">'+(remove?button('delete','删除','danger'):'')+button('close','取消','btn')+(ok?button('ok',ok,'primary'):'')+'</div>'
 if(!modal.open)modal.showModal()
}
function inputTask(){
 if($('task'))task=$('task').value
 if($('criteria'))criteria=$('criteria').value
}
function navigate(p){inputTask();page=p;chosen=day(Date.now());draw();document.querySelector('main').scrollTop=0}
function dateLabel(t){const d=new Date(t);return (d.getMonth()+1)+' 月 '+d.getDate()+' 日　星期'+'日一二三四五六'[d.getDay()]}
function duration(){return plan?plan+' 分钟':'不设时长'}
function heading(){
 let n=k=>button(k,I(k)+pages[k],page===k?'chosen':'')
 $('nav').innerHTML=n('home')+n('tasks')+n('log')+n('review')
 $('foot').innerHTML=(live()&&page!=='home'?button('home',I('clock')+'<span id="mini"></span>','chosen'):'')+n('settings')+'<small>'+I('shield')+'记录仅存本机</small>'
 let dates=page==='log'||page==='review'
 const badge=engineBadge(data,models,keys,presets)
 $('header').innerHTML='<div class="row"><h1>'+pages[page]+'</h1>'+(page==='home'?'<span class="date">'+dateLabel(nowDay)+'</span>':'')+'</div>'+
 (dates?'<div class="row range">'+button('today','今天',chosen===nowDay?'chosen':'')+icon('prev','left','前一天')+'<b>'+new Date(chosen).getFullYear()+' 年 '+dateLabel(chosen)+'</b>'+(chosen<nowDay?icon('next','right','后一天'):'')+'</div>':page==='settings'?'':button('settings','<i class="dot '+(badge.ready?'good':'')+'"></i>'+esc(badge.text),'status'))
}
function firstStepsCard(){
 if(live())return ''
 const picks=pickTodayFirstSteps(taskList,3,todayIsoString())
 if(!picks.length)return ''
 return `<section class="first-steps">
  <div class="fs-head"><div class="row"><h2>今日第一步</h2><small>从进行中的目标里挑出最轻的 ${picks.length} 步，先动起来再说</small></div>${button('tasks','全部目标'+I('right'),'link')}</div>
  <div class="fs-list">${picks.map(p=>`<div class="fs-item">
   <div class="fs-main">
    ${p.breadcrumb?'<div class="fs-crumb clip">'+esc(p.breadcrumb)+'</div>':''}
    <div class="fs-title clip">${esc(p.task.title)}</div>
    ${p.task.firstStep?'<div class="fs-step">第一步：'+esc(p.task.firstStep)+'</div>':''}
   </div>
   <div class="fs-acts">
    ${button('taskWarmup','先做 5 分钟','light','data-tid="'+esc(p.task.id)+'"')}
    ${button('taskStart','按 '+p.suggestedMin+' 分开始','btn','data-tid="'+esc(p.task.id)+'"')}
   </div>
  </div>`).join('')}</div>
 </section>`
}
function home(){
 const r=live()
 const presetChips=!r?`<div class="presets-bar"><span class="presets-lbl">常用预设</span>${data.presets.map(p=>button('runPreset','<b>'+esc(p.task)+'</b><span>'+(p.plan?p.plan+'分':'不限时')+'</span>','chip','data-pid="'+esc(p.id)+'" title="'+(p.criteria?'标准：'+esc(p.criteria):'点击直接开始')+'"')).join('')}${button('managePresets','管理预设','chip chip-ghost')}</div>`:''
 return `<section class="hero">${scene}
 <div><div class="row kicker" id="kicker">${I('clock')} ${r?'已投入':'本次计时'}</div>
 <div class="count" id="timer">00:00:00</div>
 <div id="aiLine" class="row">${toggle('ai','AI 陪伴',observe)}<div class="seg" role="group" aria-label="切换 AI 引擎">${button('engLocal','本地','seg-btn'+(data.engine==='local'?' chosen':''))}${button('engCloud','云端','seg-btn'+(data.engine==='cloud'?' chosen':''))}</div><small id="state"></small></div></div>
 <div class="ctrl-wrap"><div class="control">${r?
 '<div class="live-meta"><b class="task clip" title="'+esc(r.task)+'">'+esc(r.task)+'</b>'+(r.criteria?'<small class="clip criteria-tag">标准：'+esc(r.criteria)+'</small>':'')+'</div>'+button('switch','切换任务','link')+button('island',I('stack')+(data.island?'收起小窗':'显示小窗'),'link')+button('pause',I(r.paused?'play':'pause')+(r.paused?'继续':'暂停'),'light')+button('end','结束任务','primary'):
 I('edit')+'<input id="task" maxlength="90" aria-label="任务名称" placeholder="这段时间，想做什么？" value="'+esc(task)+'">'+button('duration',I('clock')+duration()+I('down'),'','id="duration"')+button('start',I('play')+'开始专注','primary')}</div>
 ${!r?'<div class="criteria-row">'+I('target')+'<input id="criteria" maxlength="120" aria-label="本段完成标准（可选）" placeholder="本段做到什么算完？（可选，例如：读完引言并摘 3 条笔记）" value="'+esc(criteria)+'"></div>':''}
 ${presetChips}</div></section>
 <div id="notice"></div>
 <div id="idleBar"></div>
 ${firstStepsCard()}
 <div id="daily"></div>`
}
function renderTaskNode(node,depth=0){
 const t=node.task,hasKids=node.children.length>0,folded=collapsedTasks.has(t.id)
 const lvText=({goal:'目标',milestone:'阶段',action:'行动'})[t.level]||'行动'
 const stText=TASK_STATUS_LABELS[t.status]||'规划中'
 const donePct=node.leafTotal?Math.round(node.leafDone*100/node.leafTotal):0
 const dualProgress=hasKids
  ?'<span class="task-prog">已完成 '+node.leafDone+'/'+node.leafTotal+' 项 <span class="mini-bar"><i style="width:'+donePct+'%"></i></span></span><span>累计投入 '+formatMinutes(node.totalSpentMin)+(node.totalEstimateMin?' / 预计 '+formatMinutes(node.totalEstimateMin):'')+'</span>'
  :'<span>已投 '+formatMinutes(t.timeSpent)+(t.timeEstimate?' / 预计 '+formatMinutes(t.timeEstimate):'')+'</span>'
 const metaBits=[
  dualProgress,
  t.scheduled?'<span>计划 '+esc(t.scheduled)+'</span>':'',
  t.due?'<span>截止 '+esc(t.due)+'</span>':'',
  t.mentalEffort?'<span>负荷 '+t.mentalEffort+'/5</span>':'',
  t.recurrence?'<span>重复</span>':''
 ].filter(Boolean).join('')
 const rowHtml=`<div class="task-row">
  ${hasKids?button('toggleFold',I(folded?'right':'down'),'fold-btn','data-tid="'+esc(t.id)+'" aria-label="'+(folded?'展开':'收起')+'"'):'<span class="fold-gap"></span>'}
  ${button('toggleTaskDone',t.status==='done'?I('check'):'','chk-btn st-'+t.status,'data-tid="'+esc(t.id)+'" title="点击勾选完成或恢复进行中（完成状态始终由你决定）" aria-label="切换完成状态"')}
  <div class="task-body">
   <div class="task-title-line">
    <span class="task-title ${t.status==='done'?'is-done':''}">${esc(t.title)}</span>
    <span class="lv-tag lv-${t.level}">${lvText}</span>
    <span class="st-tag st-${t.status}">${stText}</span>
    ${t.isLegacy?'<span class="legacy-tag" title="兼容原有 Obsidian TaskNotes 文件，编辑或计时后增量补齐">TaskNotes</span>':''}
   </div>
   <div class="task-meta">${metaBits}</div>
   ${t.firstStep?'<div class="task-step">第一步：'+esc(t.firstStep)+'</div>':''}
  </div>
  <div class="task-acts">
   ${t.status!=='done'&&!live()?button('taskWarmup','5分热身','light','data-tid="'+esc(t.id)+'"')+button('taskStart','开始','btn','data-tid="'+esc(t.id)+'"'):''}
   ${t.level!=='action'?icon('newChildTask','plus','新建子节点').replace('data-a="newChildTask"','data-a="newChildTask" data-tid="'+esc(t.id)+'"'):''}
   ${icon('editTask','edit','编辑节点').replace('data-a="editTask"','data-a="editTask" data-tid="'+esc(t.id)+'"')}
  </div>
 </div>`
 const childrenHtml=hasKids&&!folded?'<div class="task-children">'+node.children.map(ch=>renderTaskNode(ch,depth+1)).join('')+'</div>':''
 return depth===0?'<section class="task-card">'+rowHtml+childrenHtml+'</section>':'<div class="task-branch">'+rowHtml+childrenHtml+'</div>'
}
function tasksPage(){
 const counts={all:taskList.length,'in-progress':0,planning:0,paused:0,done:0}
 for(const t of taskList)if(counts[t.status]!==undefined)counts[t.status]++
 const filters=[
  ['all','全部'],
  ['in-progress','进行中'],
  ['planning','规划中'],
  ['paused','搁置'],
  ['done','已完成']
 ]
 const roots=buildTaskTree(taskList,taskFilter)
 return `<div class="tasks-top">
  <div class="filter-pills">${filters.map(([k,lbl])=>button('taskFilter',lbl+' '+counts[k],'fpill'+(taskFilter===k?' chosen':''),'data-st="'+k+'"')).join('')}</div>
  <div class="tasks-actions">
   ${button('openDecompose',I('star')+'口述 / 贴想法，AI 帮拆解','light')}
   ${button('newTask',I('plus')+'新建节点','primary')}
  </div>
 </div>
 <div class="dir-bar">
  <div class="dir-path">${I('folder')}<span>本地资产目录</span><code title="${esc(taskDir)}">${esc(taskDir||'加载中…')}</code></div>
  <div class="dir-btns">
   ${button('openTaskDir','打开文件夹','link')}
   ${button('pickTaskDir','切换目录','link')}
   ${!taskDirDefault?button('resetTaskDir','恢复默认','link'):''}
   ${icon('reloadTasks','repeat','重新扫描 Markdown')}
  </div>
 </div>
 ${roots.length?'<div class="task-tree">'+roots.map(r=>renderTaskNode(r,0)).join('')+'</div>':
  '<div class="panel"><div class="empty" style="border-top:none;padding:12px 0">'+I('tasks')+(taskList.length?'当前筛选条件下暂无匹配节点，可切回「全部」查看。':'还没有本地 Markdown 目标。你可以按 Win+H 口述一大段想法让 AI 帮拆解，或手动新建第一个目标。')+'</div>'+
  (!taskList.length?'<div class="row" style="margin-top:8px">'+button('openDecompose',I('star')+'口述 / 贴想法，AI 帮拆解','primary')+button('newTask',I('plus')+'手动新建','btn')+'</div>':'')+'</div>'}`
}
function big(ms){let n=Math.floor(ms/60000);return n>59?Math.floor(n/60)+'<em>小时</em> '+n%60+'<em>分</em>':n?n+'<em>分钟</em>':Math.floor(ms/1000)+'<em>秒</em>'}
function summary(p,from){
 let end=shift(from,1),pieces='',list=p.entries
 for(const r of list)for(let [a,b,k] of (r.spans||[])){
  a=Math.max(from,a);b=Math.min(end,b);if(b<=a)continue
  const bg=k==='break'?'#d8b39a':k==='idle'?'#b2bfb7':color(r.task)
  const tag=k==='break'?' 离开/休息':k==='idle'?' 无输入':''
  pieces+='<b title="'+esc(r.task)+' '+hm(a)+'–'+hm(b)+tag+'" style="background:'+bg+';left:'+100*(a-from)/(end-from)+'%;width:max(2px,'+100*(b-a)/(end-from)+'%)"></b>'
 }
 return `<section class="strip"><div class="summary"><div><small>${I('clock')}累计投入</small><strong>${big(p.spent)}</strong></div>
 <div><small>${I('stack')}不同任务</small><strong>${p.groups.length}<em>项</em></strong></div>
 <div><small>${I('check')}完成次数</small><strong>${list.filter(r=>r.result==='已完成'&&day(r.end)===from).length}<em>次</em></strong></div></div>
 <div class="track">${pieces}</div><div class="marks">${['00','04','08','12','16','20','24'].map(x=>'<span>'+x+':00</span>').join('')}</div></section>`
}
function item(r,from){
 let s=stats(r,from,shift(from,1)),bk=breakTime(r,from,shift(from,1)),current=r===live()
 const apps=appBreakdown(r,3)
 const appHint=apps.length?' · '+apps.map(a=>a.name+' '+Math.max(1,Math.round(a.ms/60000))+'分').join(' / '):''
 return '<div class="line"><i class="dot" style="background:'+color(r.task)+'"></i>'+button(current?'home':'edit','<b class="clip">'+esc(r.task)+(r.criteria?' <em class="tag-c">· '+esc(r.criteria)+'</em>':'')+'</b><small class="clip">'+hm(r.start)+' – '+(current?'现在':(day(r.end)!==day(r.start)?'次日 ':'')+hm(r.end))+'　'+(r.plan?'预计 '+fmt(r.plan):'未设预计')+(s.idle?'　无输入 '+fmt(s.idle):'')+(bk?'　离开 '+fmt(bk):'')+esc(appHint)+(r.note?'　'+esc(r.note):'')+'</small>','item','data-id="'+r.id+'"')+'<span class="pill">'+(current?(r.paused?'已暂停':'进行中'):esc(r.result||'已归档'))+'</span><span class="t">'+fmt(s.spent)+'</span>'+(current?button('home','查看','link'):button('edit',I('edit'),'icon','aria-label="查看详情与复盘" data-id="'+r.id+'"')+(live()?'':button('again','再做一次','link','data-id="'+r.id+'"')))+'</div>'
}
function daily(){
 let from=page==='home'?nowDay:chosen,p=period(rows(),from,shift(from,1))
 let title=page==='home'?'今日任务':'任务明细'
 const recentBar=page==='home'&&lastArchivedId&&!live()?'<div class="note quiet-note"><span>已静默归档刚才的专注记录，可随时点击查看 25 分钟构成或晚间统一复盘。</span>'+button('edit','查看本次详情','link','data-id="'+esc(lastArchivedId)+'"')+button('dismissArchive','知道了','link')+'</div>':''
 return recentBar+summary(p,from)+'<div class="bar"><h2>'+title+'</h2>'+(page==='home'?button('log','全部记录'+I('right'),'link'):button('reviewDate','按任务汇总'+I('right'),'link'))+'</div>'+
 (p.entries.length?p.entries.slice(0,page==='home'?5:undefined).map(r=>item(r,from)).join(''):'<div class="empty">'+I('stack')+(from===nowDay?'点上方常用预设或写下任务即可开始，结束后可回看时间构成。':'这一天还没有记录。')+'</div>')+
 ((p.idle||p.awayBreak)?'<p class="muted">灰色代表未归因的无输入时段，浅棕代表确认的离开/休息时段。</p>':'')
}
function review(){
 let from=chosen,to=shift(chosen,1),p=period(rows(),from,to)
 const days=Array.from({length:7},(_,i)=>shift(chosen,i-6))
 const ss=days.map(t=>period(rows(),t,shift(t,1)).spent),peak=Math.max(...ss,1)
 const diag=diagnoseDay(p.entries,from,to)
 const diagHtml=`<section class="panel"><div class="pair"><h2>预期偏差与偏离诊断</h2><small>一眼看清过度发散、草草结束与分心高发时段</small></div>
  <div class="diag-grid">
   <div class="diag-col"><h3>预期 vs 实际偏差</h3>
    ${!diag.over.length&&!diag.under.length?'<p>当天已设预计的任务均在 ±20% 范围内，或尚未设置预计时长。</p>':
     diag.over.map(x=>'<div class="diag-item over"><b>超时 +'+fmt(x.diff)+'</b> · '+esc(x.task)+'<small>预计 '+fmt(x.plan)+' / 实际 '+fmt(x.spent)+(x.criteria?' · 标准：'+esc(x.criteria):'')+'</small></div>').join('')+
     diag.under.map(x=>'<div class="diag-item under"><b>少用 '+fmt(x.diff)+'</b> · '+esc(x.task)+'<small>预计 '+fmt(x.plan)+' / 实际 '+fmt(x.spent)+(x.criteria?' · 标准：'+esc(x.criteria):'')+'</small></div>').join('')}
   </div>
   <div class="diag-col"><h3>偏离与离开时段分布</h3>
    <div class="buckets">${diag.buckets.map(b=>'<div class="bucket"><span>'+b.label+'</span><b>'+(b.alerts?b.alerts+' 次偏离':'0 偏离')+' · '+(b.awayMs>=60000?Math.round(b.awayMs/60000)+' 分离开/无输入':'无明显离开')+'</b></div>').join('')}</div>
   </div>
  </div></section>`
 return diagHtml+
 '<section class="panel"><div class="pair"><h2>近七天投入</h2><b>'+fmt(ss.reduce((a,b)=>a+b,0))+'</b></div><div class="week">'+days.map((t,i)=>button('week','<b>'+(ss[i]&&ss[i]<60000?'< 1 分':fmt(Math.floor(ss[i]/60000)*60000))+'</b><span><i style="height:'+100*ss[i]/peak+'%"></i></span>'+dateLabel(t).split('　')[0],t===chosen?'day chosen':'day','data-date="'+t+'"')).join('')+'</div></section>'+
 '<div class="bar"><h2>当天时间分配</h2>'+button('logDate','查看明细'+I('right'),'link')+'</div>'+
 (p.groups.length?'<div class="panel"><h3>共投入 '+fmt(p.spent)+'，其中 '+(p.spent?Math.round(p.groups[0].spent/p.spent*100):0)+'% 用于「'+esc(p.groups[0].task)+'」</h3>'+
 p.groups.map(g=>'<div class="detail"><div style="flex:1;min-width:0"><h3 class="clip">'+esc(g.task)+'</h3><p>'+g.count+' 个时段　完成 '+g.finished+' 次　'+(g.plan?'预计 '+fmt(g.plan):'无当日计划')+'</p><div class="meter"><i style="width:'+(p.spent?g.spent*100/p.spent:0)+'%;background:'+color(g.task)+'"></i></div></div><b>'+fmt(g.spent)+'</b></div>').join('')+
 '<p>同名任务合并。跨日任务按实际日期拆分用时，预计时长归开始日。</p></div>'+
 p.entries.filter(r=>r.end).map(r=>'<div class="line">'+button('edit','<b class="clip">'+esc(r.task)+'　·　'+esc(r.result||'已归档')+'</b><small>'+esc(insight(r))+'</small>'+(r.note?'<p>'+esc(r.note)+'</p>':'')+(r.reflection?'<p>AI 复盘　'+esc(r.reflection)+'</p>':''),'item','data-id="'+r.id+'"')+I('edit')+'</div>').join(''):'<div class="empty">这里会汇总同名任务，比较预计用时、实际投入与过程构成。</div>')
}
function settings(){
 const p=currentPreset()
 const keyInfo=keys[data.cloud.provider]||{hasKey:false,mask:''}
 const presetModelHit=p.models.some(m=>m.id===data.cloud.model)
 const useCustomModel=p.id==='custom'||!presetModelHit
 const modelHint=(p.models.find(m=>m.id===data.cloud.model)||{}).hint||''
 const testHtml=testState?'<div class="test-res '+(testState.pending?'':testState.ok?'ok':'err')+'">'+esc(testState.message)+'</div>':''
 return `<section class="panel"><h2>桌面小窗与低摩擦习惯</h2>
  <div class="detail"><div><b>任务期间停靠在屏幕顶部</b><p>悬停展开，点击时间返回主窗口。关闭主窗口后，进行中的任务会留在系统托盘。</p></div>${toggle('island','',data.island).replace('role=', 'aria-label="显示小窗" role=')}</div>
  <div class="detail"><div><b>结束任务时默认静默归档</b><p>开启后结束任务不再强弹大表单，随时可在今日列表点击补写，晚上统一复盘。</p></div>${toggle('quietEnd','',data.prefs.quietEnd).replace('role=', 'aria-label="结束任务默认静默归档" role=')}</div>
  <div class="detail"><div><b>持续偏离 5 分钟补发角落轻卡片</b><p>第 1 级灵动岛轻展开未回归时，5 分钟后在系统角落补发一次温和卡片（绝不做全屏遮罩）。</p></div>${toggle('level2Card','',data.prefs.level2Card).replace('role=', 'aria-label="持续偏离角落轻卡片" role=')}</div>
  <div class="detail"><div><b>第 2 级提醒附带极轻提示音</b><p>关闭时全程静音，仅视觉提示。</p></div>${toggle('level2Sound','',data.prefs.level2Sound).replace('role=', 'aria-label="第 2 级极轻提示音" role=')}</div>
  <div class="detail"><div><b>开机静默驻留系统托盘</b><p>防止忙起来忘记打开而吃灰；开机后不弹主窗口，安静待在托盘里。</p></div>${toggle('autoStart','',autoStart).replace('role=', 'aria-label="开机静默驻留托盘" role=')}</div>
 </section>
 <section class="panel">
  <div class="pair"><div><h2>AI 陪伴引擎</h2><p>独显主机日常推荐本地 2B 省钱；轻薄本或需让出显存时切国产云端（0 显存）。</p></div>
  <div class="seg" role="group" aria-label="选择 AI 引擎">${button('engLocal','本地 Ollama','seg-btn'+(data.engine==='local'?' chosen':''))}${button('engCloud','云端 API','seg-btn'+(data.engine==='cloud'?' chosen':''))}</div></div>
  <div class="subcard ${data.engine==='local'?'active':''}">
   <div class="pair"><div class="row"><h3>本地 Ollama</h3>${data.engine==='local'?'<span class="pill good-pill">当前使用</span>':''}</div>${button('refresh',I('repeat')+'刷新模型','link')}</div>
   <div class="detail"><div><b>视觉模型</b><p>127.0.0.1:11434 · ${models.length?'本机可用，8 GB 显存优先选 2B 型号（约 1.5 GiB）':'请启动 Ollama 并拉取视觉模型（如 qwen3.5:2b-q4_K_M）'}</p></div>
   <select id="model" aria-label="选择本地视觉模型" ${!models.length?'disabled':''}>${models.length?models.map(n=>'<option value="'+esc(n)+'" '+(n===data.model?'selected':'')+'>'+esc(n)+(n.toLowerCase().includes('2b')?'（推荐）':'')+'</option>').join(''):'<option>未检测到模型</option>'}</select></div>
  </div>
  <div class="subcard ${data.engine==='cloud'?'active':''}">
   <div class="pair"><div class="row"><h3>云端视觉 API</h3>${data.engine==='cloud'?'<span class="pill good-pill">当前使用</span>':''}</div><small>自动适配参数 · 支持国内直连</small></div>
   <div class="detail"><div><b>云端服务商</b><p>${esc(p.note||'支持兼容 OpenAI Chat Completions 协议的视觉模型')}</p></div>
   <select id="provider" aria-label="选择云端服务商">${presets.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===data.cloud.provider?'selected':'')+'>'+esc(x.name)+'</option>').join('')}</select></div>
   ${p.id==='custom'?`<div class="detail"><div><b>接口地址（Base URL）</b><p>公网接口仅允许 HTTPS，例如 https://example.com/v1/</p></div><input class="field-in" id="customUrl" placeholder="https://.../v1/" value="${esc(data.cloud.customUrl)}"></div>`:''}
   <div class="detail"><div><b>视觉模型</b><p>${esc(modelHint||'可选择预设推荐模型，或切换“自定义模型名”手动填写')}</p></div>
   <div class="col-ctrl">${p.models.length?`<select id="cloudModelSelect" aria-label="选择云端推荐模型">${p.models.map(m=>'<option value="'+esc(m.id)+'" '+(m.id===data.cloud.model?'selected':'')+'>'+esc(m.label)+'</option>').join('')}<option value="__custom__" ${useCustomModel?'selected':''}>自定义模型名…</option></select>`:''}
   ${useCustomModel?`<input class="field-in" id="cloudModelInput" placeholder="输入模型 ID，如 Qwen/Qwen3-VL-8B-Instruct" value="${esc(data.cloud.model)}">`:''}</div></div>
   <div class="detail"><div><b>API Key</b><p>${keyInfo.hasKey?'已使用 Windows 本机加密保存（'+esc(keyInfo.mask)+'），不写入明文记录。':'尚未保存。将使用 Windows 本机加密独立保存于 secrets.dat。'}</p></div>
   <div class="key-row"><input class="field-in" id="apiKeyInput" type="password" autocomplete="off" placeholder="${keyInfo.hasKey?'输入新 Key 以覆盖':'粘贴 API Key'}">${button('saveKey','保存','light')}${keyInfo.hasKey?button('clearKey','清除','btn'):''}</div></div>
   <div class="detail"><div><b>绕过系统代理直连国内接口</b><p>推荐开启。电脑开着 VPN 时仍直接访问国内服务器，避免超时或延迟飙升。</p></div>
   ${toggle('directDomestic','',data.cloud.directDomestic).replace('role=', 'aria-label="绕过系统代理直连国内接口" role=')}</div>
  </div>
  <div class="detail"><div><b>验证与排障</b><p>测试连接仅发送虚构样图；脱敏诊断日志仅记录耗时、状态码与错误摘要，不记密钥或截图。</p></div>
   <div class="row">${button('openDiag','查看诊断日志','btn')}${button('testConn','测试连接','btn',testState&&testState.pending?'disabled':'')}</div></div>
  ${testHtml}
 </section>
 <section class="panel"><h2>时间与数据</h2>
  <div class="detail"><div><b>本地任务 Markdown 目录</b><p>当前目录：<code>${esc(taskDir||'默认目录')}</code>。每个目标/待办对应独立 .md 文件，兼容 Obsidian TaskNotes，只安全更新受管属性与受保护日志区块。</p></div>
  <div class="row">${button('openTaskDir','打开文件夹','btn')}${button('pickTaskDir','切换目录','btn')}</div></div>
  <p style="margin-top:12px">达到预计用时只提醒一次，继续正计时。专注内按秒记录前台应用时长；开启 AI 陪伴时同步记录 10 字以内语义活动短语（不保存截图）。任务记录保存在 %LocalAppData%\\VigilCompanionDev\\sessions.json，API Key 加密保存在 secrets.dat。</p>
 </section>`
}
function draw(){
 heading()
 $('view').innerHTML=page==='home'?home():page==='tasks'?tasksPage():page==='log'?'<div id="daily"></div>':page==='review'?review():settings()
 paint(true)
}
function currentState(){
 const r=live()
 const badge=engineBadge(data,models,keys,presets)
 if(!r)return observe?'已选 '+badge.short+'，开始后观察':'仅计时 · 当前引擎：'+badge.short
 if(r.paused)return '已暂停'
 if(vision.idle)return '无键鼠输入 · 仍在计时'
 if(!observe)return '仅计时'
 return vision.label||'等待观察'
}
function paint(full=false){
 const r=live(),spent=r?stats(r).spent:0,clock=fmt(spent,true),state=currentState()
 if($('mini'))$('mini').textContent=clock
 if($('timer')){
  $('timer').textContent=clock
  $('state').textContent=state
  if(r)$('kicker').innerHTML=I('clock')+(r.paused?'已暂停':r.warmupMin&&spent<r.warmupMin*60000?'5 分钟热身 · 剩余 '+fmt(r.warmupMin*60000-spent,true):r.plan?(spent>=r.plan?'已超出 '+fmt(spent-r.plan):'预计 '+fmt(r.plan)+' · 剩余 '+fmt(r.plan-spent,true)):'已投入 · 不限时')
  const isWarmupPrompt=Boolean(r&&r.warmupNotified&&notifyText.includes('已进入状态'))
  let html=notifyText?'<div class="note">'+I('star')+'<span>'+esc(notifyText)+'</span>'+(vision.nudge?button('correct','与任务有关','link')+button('divert','其实在忙别的事','link'):isWarmupPrompt?button('dismiss','顺着继续','link')+button('end','先停一下','link'):'')+(!isWarmupPrompt?button('dismiss','知道了','link'):'')+'</div>':''
  if($('notice').dataset.content!==html){$('notice').dataset.content=html;$('notice').innerHTML=html}
  let idleHtml=idleReturn&&r?'<div class="note idle-note">'+I('clock')+'<span>刚才安静了 '+Math.max(1,Math.round((idleReturn.to-idleReturn.from)/60000))+' 分钟，这段时间算在思考/阅读，还是离开/刷手机？</span>'+button('idleWork','算在思考','link')+button('idleBreak','离开/刷手机','link')+button('idleIgnore','忽略','link')+'</div>':''
  if($('idleBar')&&$('idleBar').dataset.content!==idleHtml){$('idleBar').dataset.content=idleHtml;$('idleBar').innerHTML=idleHtml}
 }
 if($('daily')&&(full||r)&&!$('daily').contains(document.activeElement))$('daily').innerHTML=daily()
 if(page==='review'&&r&&Math.floor(Date.now()/1000)%15===0&&!$('view').contains(document.activeElement))$('view').innerHTML=review()
 let info=r?{active:true,show:data.island,task:r.task,paused:r.paused,clock,state,ai:observe,correct:!!vision.nudge,prompt:notifyText,
  message:notifyText||state+'　'+(r.plan?(spent>=r.plan?'已超出 '+fmt(spent-r.plan):'还剩 '+fmt(r.plan-spent)):'不设时长'),
  progress:r.plan?Math.min(100,100*spent/r.plan):0}:{active:false}
 let key=JSON.stringify(info)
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
  ask('尚未配置云端 API','<p>使用云端视觉模型前，请先在「陪伴设置」中选择服务商并加密保存 API Key（如硅基流动、阿里云百炼）。</p>','前往陪伴设置',()=>{
   data.engine='cloud';observe=false;resetVision();save();navigate('settings')
  });return
 }
 if(target==='local'&&!targetReady){
  if(page==='settings'){data.engine='local';testState=null;save();draw();return}
  ask('尚未检测到本地视觉模型','<p>请启动本机 Ollama 并安装视觉模型（推荐 2B 级别以节省显存），或先留在云端/仅计时。</p>','查看设置',()=>{
   data.engine='local';observe=false;resetVision();save();navigate('settings');post('models')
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
 if(prev!==target)toast(target==='cloud'?'已切换为云端引擎（0 显存）':'已切换为本地模型 · '+shortModelName(data.model))
}
function ai(){
 inputTask()
 if(observe){observe=false;resetVision();draw();return}
 if(!isEngineReady(data,models,keys)){
  if(data.engine==='cloud'){
   ask('云端引擎尚未就绪','<p>请先在「陪伴设置」中选择云端模型并保存 API Key。也可以先直接开始计时。</p>','查看设置',()=>{navigate('settings')})
  }else{
   ask('尚未检测到本地视觉模型','<p>请在本机启动 Ollama 并安装视觉模型，或在上方切到「云端」使用国产低价视觉 API。</p>','查看设置',()=>{navigate('settings');post('models')})
  }
  return
 }
 if(data.engine==='cloud'){
  confirmCloudPrivacy('本次开启云端 AI 陪伴？','仅本次开启',()=>{observe=true;resetVision();draw()})
 }else{
  ask('本次开启本地 AI 陪伴？',
   '<p>开始后，Vigil 约每 30 秒将<strong>主屏幕缩略图和任务名称</strong>交给本机 Ollama 的 <strong>'+esc(data.model)+'</strong> 判断，并记录 10 字以内语义活动短语供你复盘。系统设置、新标签页与静止画面会自动跳过。</p>'+
   '<p>Vigil 不保存截图，打开敏感内容前可在顶部小窗随时停止观察。</p>',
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
 task='';criteria='';lastArchivedId='';clearIdleReturn()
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
 const logsHtml=cur.logs&&cur.logs.length?'<div class="task-logs-box"><b>专注投入记录（来自 Markdown 受保护区块）</b>'+cur.logs.slice(-6).map(l=>'<div>'+esc(l)+'</div>').join('')+'</div>':''
 const extraHtml=cur.extraKeys&&cur.extraKeys.length?'<p style="font-size:12px">已自动保留原有 Obsidian/TaskNotes 属性：'+esc(cur.extraKeys.join(', '))+'</p>':''
 ask(isNew?'新建目标 / 待办节点':'编辑节点（同步至 Markdown）',
  '<label for="tkTitle">节点标题（将作为 .md 文件名）</label><input id="tkTitle" maxlength="80" placeholder="例如：精读 5 篇核心眼动文献" value="'+esc(cur.title)+'">'+
  '<div class="form-grid">'+
   '<div><label for="tkLevel">层级</label><select id="tkLevel">'+
    '<option value="goal" '+(cur.level==='goal'?'selected':'')+'>长期目标（月/季）</option>'+
    '<option value="milestone" '+(cur.level==='milestone'?'selected':'')+'>阶段子任务（周）</option>'+
    '<option value="action" '+(cur.level==='action'?'selected':'')+'>具体行动（日/次）</option>'+
   '</select></div>'+
   '<div><label for="tkStatus">状态</label><select id="tkStatus">'+
    '<option value="planning" '+(cur.status==='planning'?'selected':'')+'>规划中</option>'+
    '<option value="in-progress" '+(cur.status==='in-progress'?'selected':'')+'>进行中</option>'+
    '<option value="paused" '+(cur.status==='paused'?'selected':'')+'>搁置</option>'+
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
  '<label for="tkStep">极小第一步（5 分钟内能动手的动作，降低启动阻力）</label><input id="tkStep" maxlength="120" placeholder="例如：打开 Zotero 挑 1 篇文献，先读摘要写 2 句话" value="'+esc(cur.firstStep)+'">'+
  '<label for="tkCriteria">完成标准（可选）</label><input id="tkCriteria" maxlength="120" placeholder="例如：梳理出 5 篇核心文献对比表" value="'+esc(cur.criteria)+'">'+
  '<div class="form-grid">'+
   '<div><label for="tkSched">计划日期（可选）</label><input id="tkSched" type="date" value="'+esc(cur.scheduled)+'"></div>'+
   '<div><label for="tkDue">截止日期（可选）</label><input id="tkDue" type="date" value="'+esc(cur.due)+'"></div>'+
  '</div>'+
  '<label for="tkNotes">手写笔记（Markdown 正文，不覆盖专注日志）</label><textarea id="tkNotes" maxlength="4000" placeholder="可自由写思考、参考链接或背景说明">'+esc(cur.notes)+'</textarea>'+
  extraHtml+logsHtml,
  '保存 Markdown',()=>{
   const title=$('tkTitle').value.trim()
   if(!title){$('tkTitle').focus();toast('节点标题不能为空');return false}
   const level=$('tkLevel').value
   const parentId=$('tkParent').value
   const pNode=taskList.find(x=>x.id===parentId)
   const projs=cur.projects&&cur.projects.length?cur.projects:(pNode?[pNode.title]:[])
   post('saveTask',{
    updateNotes:true,
    task:{
     id:cur.id,
     fileName:cur.fileName,
     title,
     level,
     horizon:level==='goal'?'long':level==='milestone'?'mid':'short',
     parent:pNode?pNode.title:'',
     parentId,
     status:$('tkStatus').value,
     firstStep:$('tkStep').value.trim(),
     criteria:$('tkCriteria').value.trim(),
     timeEstimate:Math.max(0,Number($('tkEst').value)||0),
     timeSpent:cur.timeSpent||0,
     scheduled:$('tkSched').value.trim(),
     due:$('tkDue').value.trim(),
     projects:projs,
     mentalEffort:Number($('tkEffort').value)||0,
     recurrence:cur.recurrence||'',
     notes:$('tkNotes').value
    }
   })
  },!isNew,true)
 if(!isNew){
  const delBtn=modal.querySelector('button[data-a="delete"]')
  if(delBtn)delBtn.dataset.a='deleteTaskConfirm'
  editing=cur
 }
 $('tkTitle')?.focus()
}
function renderDecomposeBody(){
 const badge=engineBadge(data,models,keys,presets)
 const items=decomposeState.items||[]
 const draftHtml=items.length
  ?'<div class="bar" style="margin:14px 0 6px"><h3 style="font-size:14px">审阅拆解草稿（可改名、调时长、改第一步或删除）</h3><small>共 '+items.length+' 个节点</small></div>'+
   '<div class="dec-list">'+items.map((it,idx)=>`<div class="dec-card" style="margin-left:${Math.min(2,it.depth||0)*16}px">
    <div class="dec-card-top">
     <select class="dec-level" data-idx="${idx}" aria-label="节点层级">
      <option value="goal" ${it.level==='goal'?'selected':''}>长期目标</option>
      <option value="milestone" ${it.level==='milestone'?'selected':''}>阶段任务</option>
      <option value="action" ${it.level==='action'?'selected':''}>具体行动</option>
     </select>
     <input class="dec-title" data-idx="${idx}" maxlength="80" value="${esc(it.title)}" placeholder="节点标题">
     <input class="dec-min" data-idx="${idx}" type="number" min="0" max="10080" value="${it.timeEstimate||0}" title="预计分钟数">
     <small>分</small>
     ${icon('decDel','trash','删除此节点').replace('data-a="decDel"','data-a="decDel" data-idx="'+idx+'"')}
    </div>
    <div class="dec-card-sub">
     ${it.parentLabel?'<span class="dec-parent-pill" title="归属：'+esc(it.parentLabel)+'">归属：'+esc(it.parentLabel)+'</span>':''}
     <input class="dec-step" data-idx="${idx}" maxlength="120" value="${esc(it.firstStep)}" placeholder="极小第一步（5 分钟内能动手）">
    </div>
   </div>`).join('')+'</div>'
  :''
 return '<div class="dec-hint">提示：按 <strong>Win + H</strong>（Windows 系统语音输入）或使用你常用的语音输入法，直接说出脑中模糊的想法，也可以粘贴聊天记录或备忘段落。AI 会自动拆成 3 层草稿树，你审阅微调后再落盘为本地 Markdown。</div>'+
  '<label for="decInput">说出或贴入你想推进的事</label>'+
  '<textarea id="decInput" rows="4" maxlength="3000" placeholder="例如：下个月想推进 Paper3 初稿，但文献还没看熟有点怕动笔；另外每天想坚持 20 分钟英文口语准备申博面试…">'+esc(decomposeState.text)+'</textarea>'+
  '<div class="dec-bar"><small>当前引擎：'+esc(badge.text)+(badge.ready?'':'（请先在陪伴设置中配置本地或云端引擎）')+'</small>'+
   button('runDecompose',I('star')+(decomposeState.busy?'AI 正在拆解…':'交给当前 AI 帮我拆解'),'light',decomposeState.busy?'disabled':'')+
  '</div>'+
  (decomposeState.error?'<p class="warn">'+esc(decomposeState.error)+'</p>':'')+
  draftHtml
}
function openDecomposeModal(){
 decomposeState.open=true
 modal.classList.add('wide')
 const count=(decomposeState.items||[]).length
 confirmFn=()=>{
  const valid=(decomposeState.items||[]).filter(x=>x.title&&x.title.trim())
  if(!valid.length){toast('请先让 AI 拆解并审阅草稿');return false}
  post('saveTasksBatch',{items:valid})
  decomposeState={open:false,text:'',busy:false,id:'',items:[],error:''}
 }
 modal.innerHTML='<div class="pair dlg-head"><h2>口述 / 贴想法，AI 帮拆解</h2>'+icon('close','close','关闭')+'</div>'+
  '<div class="dlg-body" id="decBody">'+renderDecomposeBody()+'</div>'+
  '<div class="buttons">'+button('close','取消','btn')+button('ok',count?'确认并生成 Markdown（'+count+' 个）':'确认并生成 Markdown','primary',count?'':'disabled')+'</div>'
 if(!modal.open)modal.showModal()
}
function refreshDecomposeDialog(){
 if(!decomposeState.open||!modal.open)return
 const body=$('decBody')
 if(body)body.innerHTML=renderDecomposeBody()
 const okBtn=modal.querySelector('button[data-a="ok"]')
 const count=(decomposeState.items||[]).length
 if(okBtn){
  okBtn.disabled=!count||decomposeState.busy
  okBtn.textContent=count?'确认并生成 Markdown（'+count+' 个）':'确认并生成 Markdown'
 }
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
 ask('切换到下一项任务','<p>当前任务会静默归档。下一项默认只计时，可随时开启 AI 陪伴。</p><label for="newTask">下一项任务</label><input maxlength="90" id="newTask"><div class="fields">'+options.map(x=>button('fillTask',esc(x),'btn clip')).join('')+'</div><label for="newPlan">预计分钟数（0 表示不设时长）</label><input id="newPlan" type="number" required min="0" max="1440" value="25"><label for="newCriteria">本段完成标准（可选）</label><input id="newCriteria" maxlength="120" placeholder="可选：做到什么程度算完成">','保存并开始',()=>{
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
 if(data.prefs.quietEnd){
  lastArchivedId=r.id
  navigate('home')
  toast('已静默归档「'+r.task+'」（'+fmt(stats(r).spent)+'）')
 }else{
  navigate('home');edit(r,true)
 }
}
function managePresets(){
 function renderList(){
  return '<div class="preset-mgr">'+
   (data.presets.length?data.presets.map(p=>'<div class="pm-row"><div><b>'+esc(p.task)+'</b><small>'+(p.plan?p.plan+' 分钟':'不设时长')+(p.criteria?' · 标准：'+esc(p.criteria):'')+'</small></div>'+button('delPreset','删除','link','data-pid="'+esc(p.id)+'"')+'</div>').join(''):'<p>暂无固定预设。</p>')+
   '</div><label for="pmTask">新增固定预设名称</label><input id="pmTask" maxlength="90" placeholder="例如：每日精读一篇英文文献">'+
   '<label for="pmPlan">默认分钟数（0 为不限时）</label><input id="pmPlan" type="number" min="0" max="1440" value="30">'+
   '<label for="pmCrit">默认完成标准（可选）</label><input id="pmCrit" maxlength="120" placeholder="例如：摘录 3 条关键发现">'
 }
 ask('管理固定任务预设',renderList(),'添加预设',()=>{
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
 modal.classList.remove('wide')
})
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
function edit(r,fresh=false){
 if(!r)return
 editing=r;let s=stats(r),bk=breakTime(r),picked=r.result;reflectText=r.reflection||'';outcome=picked
 let alerts=(r.events||[]).filter(e=>e.kind==='alert').length,checks=(r.events||[]).filter(e=>['related','unknown','away'].includes(e.kind)).length
 const readyNow=isEngineReady(data,models,keys)
 const reflectLabel=data.engine==='cloud'?'云端 AI 复盘':'本地 AI 复盘'
 const reflectHint=data.engine==='cloud'?'仅将上方文字记录交给 '+currentPreset().name:'仅将上方任务、用时、进度和备注交给 Ollama'
 const apps=appBreakdown(r,6)
 const appPalette=['#2f7d63','#5d8fb2','#d08f46','#8d6ea3','#7ea258','#c46c5e']
 const appColor=idx=>appPalette[idx%appPalette.length]
 const appHtml=apps.length?'<div class="box-sec"><b>这段时间花在哪了（前台应用构成）</b><div class="app-bar">'+apps.map((a,i)=>'<i style="width:'+a.pct+'%;background:'+appColor(i)+'" title="'+esc(a.name)+' '+fmt(a.ms)+'"></i>').join('')+'</div><div class="app-tags">'+apps.map((a,i)=>'<span><i class="dot" style="background:'+appColor(i)+'"></i>'+esc(a.name)+' '+fmt(a.ms)+' ('+a.pct+'%)</span>').join('')+'</div></div>':''
 const segs=(r.segments||[]).slice(0,18)
 const segHtml=segs.length?'<div class="box-sec"><b>AI 语义活动过程</b><div class="seg-list">'+segs.map(g=>{
  const dur=Math.max(30000,(g.end-g.start)+30000)
  const cls=g.level==='away'?'amber':g.level==='related'?'good':''
  const lbl=g.level==='away'?'偏离':g.level==='related'?'相关':'静默'
  return '<div class="seg-item"><i class="dot '+cls+'"></i><span class="seg-t">'+hm(g.start)+'</span><b>'+esc(g.activity)+'</b><small>约 '+Math.max(1,Math.round(dur/60000))+' 分 · '+lbl+'</small></div>'
 }).join('')+'</div></div>':''
 ask(fresh?'这次进展如何？':'任务详情与复盘',
 '<label for="editTask">任务名称</label><input id="editTask" maxlength="90" value="'+esc(r.task)+'">'+
 '<label for="editCriteria">原定完成标准（可选）</label><input id="editCriteria" maxlength="120" placeholder="未设定" value="'+esc(r.criteria||'')+'">'+
 '<p>'+dateLabel(r.start)+'　'+hm(r.start)+' – '+hm(r.end)+(bk?'　·　已排除离开 '+fmt(bk):'')+'</p>'+
 '<div class="note" id="compare"></div>'+(s.idle?'<label><input type="checkbox" id="include" '+(r.includeIdle?'checked':'')+'> 计入未归因无输入的 '+fmt(s.idle)+'</label>':'')+
 appHtml+segHtml+
 (checks?'<p>AI 观察 '+checks+' 次，轻提醒 '+alerts+' 次，你纠正了 '+(r.events||[]).filter(e=>e.kind==='correction').length+' 次。</p>':'')+
 '<p id="insight"></p><div class="fields" id="outcome"></div><label for="note">留给自己的复盘（可选）</label><textarea id="note" maxlength="800" placeholder="做到了什么？下次想调整什么？">'+esc(r.note)+'</textarea>'+
 (readyNow?'<div class="row">'+button('reflect',I('star')+reflectLabel,'link','id="reflectBtn"')+'<small>'+esc(reflectHint)+'</small></div>':'')+
 '<p id="reflection">'+esc(reflectText)+'</p><p class="warn" id="warning"></p>',
 '保存记录',()=>{
 const name=$('editTask').value.trim();if(!name){$('warning').textContent='任务名称不能为空';return false}
 r.task=name;r.criteria=$('editCriteria').value.trim();r.reflection=reflectText;r.result=picked;r.note=$('note').value.trim();r.includeIdle=$('include')?.checked??true
 save();syncTaskSession(r);draw();toast('记录已保存')
 },true)
 function compare(){
  const temp={...r,criteria:$('editCriteria').value.trim(),includeIdle:$('include')?.checked??true}
  $('compare').textContent='实际投入 '+fmt(stats(temp).spent)+'　 /　'+(r.plan?'预计 '+fmt(r.plan):'不设时长')
  $('insight').textContent=insight(temp)
 }
 if($('include'))$('include').onchange=compare
 $('editCriteria').oninput=compare
 compare()
 function results(){
  $('outcome').innerHTML=['已完成','有进展','未完成'].map(x=>button('outcome',x,picked===x?'chosen':'')).join('')
  $('outcome').querySelectorAll('button').forEach(b=>b.onclick=()=>{picked=b.textContent;outcome=picked;results()})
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
 if(r.warmupMin&&!r.warmupNotified&&stats(r).spent>=r.warmupMin*60000){
  r.warmupNotified=true;r.over=true;notifyText='已进入状态，顺着继续还是先停一下？';vision.nudge=false
 }else if(r.plan&&!r.over&&stats(r).spent>=r.plan){
  r.over=true;notifyText='到了预计时间。需要继续，还是先回看一下进度？';vision.nudge=false
 }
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
 let r=live(),v=vision
 if(!r||!observe||v.id!==m.id||r.paused)return
 let t=Date.now(),k=m.level;v.busy=false
 const baseLabel=({error:'分析中断 · 继续计时',skip:'等待观察',away:'可能偏离',related:'与任务相关',unknown:'暂时无法判断'})[k]||'等待观察'
 v.label=m.detail?m.detail:(m.activity&&k==='related'?'相关 · '+m.activity:baseLabel)
 if(k==='skip')v.next=t+5000
 if(k!=='skip'){
  if(!m.cached)r.events.push({at:t,kind:k})
  if(m.activity)recordActivity(r,t,k,m.activity)
 }
 if(!m.cached&&decision(v,k,t)){
  notifyText='还在做「'+r.task+'」吗？'+(m.activity?'（当前：'+m.activity+'）':'');v.nudge=true;r.events.push({at:t,kind:'alert'})
 }else if(!m.cached&&shouldEscalate(v,k,t,300000)){
  const emsg='已持续偏离「'+r.task+'」约 5 分钟。如需切去忙别的事，可在主窗一键拆段。'
  notifyText=emsg;v.nudge=true;r.events.push({at:t,kind:'alert'})
  if(data.prefs.level2Card||data.prefs.level2Sound){
   post('escalate',{card:data.prefs.level2Card,sound:data.prefs.level2Sound,message:emsg})
  }
 }else if(k==='related'&&v.nudge){notifyText='';v.nudge=false}
 save();paint()
}
function handle(a,b){
 if(a in pages)return navigate(a)
 if(a==='close'){modal.close();return}
 if(a==='ok'){let cb=confirmFn;if(cb()!==false&&confirmFn===cb)modal.close();return}
 if(a==='delete'){ask('删除这条记录？','<p>本次时段、应用构成、活动轨迹与复盘都会删除，无法撤销。</p>','确认删除',()=>{data.rows=data.rows.filter(r=>r.id!==editing.id);if(lastArchivedId===editing.id)lastArchivedId='';save();draw()});return}
 if(a==='deleteTaskConfirm'){ask('删除这个本地 Markdown 任务？','<p>将删除对应的本地 <code>.md</code> 文件（'+esc(editing?.fileName||'')+'），无法撤销。</p>','确认删除',()=>{post('deleteTask',{id:editing.id})});return}
 if(a==='taskFilter'){taskFilter=b.dataset.st||'all';draw();return}
 if(a==='toggleFold'){const id=b.dataset.tid;if(collapsedTasks.has(id))collapsedTasks.delete(id);else collapsedTasks.add(id);draw();return}
 if(a==='toggleTaskDone'){
  const t=taskList.find(x=>x.id===b.dataset.tid)
  if(t){const next=t.status==='done'?'in-progress':'done';post('setTaskStatus',{id:t.id,status:next})}
  return
 }
 if(a==='taskWarmup'){startFromTask(b.dataset.tid,true);return}
 if(a==='taskStart'){startFromTask(b.dataset.tid,false);return}
 if(a==='newTask'){openTaskEditor(null,'');return}
 if(a==='newChildTask'){openTaskEditor(null,b.dataset.tid||'');return}
 if(a==='editTask'){const t=taskList.find(x=>x.id===b.dataset.tid);if(t)openTaskEditor(t);return}
 if(a==='openTaskDir'){post('openTaskDir');return}
 if(a==='pickTaskDir'){post('pickTaskDir');return}
 if(a==='resetTaskDir'){post('resetTaskDir');return}
 if(a==='reloadTasks'){post('loadTasks');toast('已重新扫描本地 Markdown 目录');return}
 if(a==='openDecompose'){openDecomposeModal();return}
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
  if(p){plan=p.plan;begin(p.task,p.plan,p.criteria)}
  return
 }
 if(a==='managePresets'){managePresets();return}
 if(a==='delPreset'){
  data.presets=data.presets.filter(x=>x.id!==b.dataset.pid)
  save();modal.close();managePresets();draw();return
 }
 if(a==='island'){inputTask();data.island=!data.island;save();draw();return}
 if(a==='quietEnd'){data.prefs.quietEnd=!data.prefs.quietEnd;save();draw();return}
 if(a==='level2Card'){data.prefs.level2Card=!data.prefs.level2Card;save();draw();return}
 if(a==='level2Sound'){data.prefs.level2Sound=!data.prefs.level2Sound;save();draw();return}
 if(a==='autoStart'){post('autoStart',{enable:!autoStart});return}
 if(a==='directDomestic'){data.cloud.directDomestic=!data.cloud.directDomestic;testState=null;save();draw();return}
 if(a==='engLocal'){switchEngine('local');return}
 if(a==='engCloud'){switchEngine('cloud');return}
 if(a==='openDiag'){post('diag');return}
 if(a==='clearDiag'){post('clearDiag');return}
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
 if(a==='dismissArchive'){lastArchivedId='';paint(true);return}
 if(a==='start')begin()
 if(a==='ai'||a==='mute'&&observe)ai()
 if(a==='pause')pause()
 if(a==='end')end()
 if(a==='correct'&&vision.nudge&&live()){
  vision.dismissed=true;live().events.push({at:Date.now(),kind:'correction'});vision.label='已更正';save()
 }
 if(a==='correct'||a==='dismiss'){notifyText='';vision.nudge=false;paint()}
 if(a==='again'||a==='edit'){
  let r=data.rows.find(r=>r.id===b.dataset.id)
  if(a==='edit')edit(r)
  else if(r&&!live()){page='home';task=r.task;criteria=r.criteria||'';plan=r.plan/60000;draw();document.querySelector('main').scrollTop=0;$('task').focus()}
 }
 if(['prev','next','today','week','logDate','reviewDate'].includes(a)){
  if(a==='week')chosen=Number(b.dataset.date)
  if(a==='today')chosen=nowDay
  if(a==='prev'||a==='next')chosen=Math.min(nowDay,shift(chosen,a==='prev'?-1:1))
  if(a==='logDate'||a==='reviewDate')page=a==='logDate'?'log':'review'
  draw()
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b)handle(b.dataset.a,b)})
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.repeat||e.key!=='Enter')return
 if(e.target.id==='task'||e.target.id==='criteria')begin()
 if(e.target.id==='minutes')handle('ok')
 if(e.target.id==='apiKeyInput')handle('saveKey')
})
document.addEventListener('input',e=>{
 if(e.target.id==='decInput'){decomposeState.text=e.target.value;return}
 const idx=e.target.dataset?.idx
 if(idx!==undefined&&decomposeState.items[idx]){
  const it=decomposeState.items[idx]
  if(e.target.classList.contains('dec-title'))it.title=e.target.value
  if(e.target.classList.contains('dec-min'))it.timeEstimate=Math.max(0,Number(e.target.value)||0)
  if(e.target.classList.contains('dec-step'))it.firstStep=e.target.value
 }
})
document.addEventListener('change',e=>{
 if(e.target.classList.contains('dec-level')){
  const idx=Number(e.target.dataset.idx)
  if(decomposeState.items[idx]){
   const lv=e.target.value
   decomposeState.items[idx].level=lv
   decomposeState.items[idx].horizon=lv==='goal'?'long':lv==='milestone'?'mid':'short'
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
 let m=e.data
 switch(m.type){
  case 'init':
   presets=m.presets||[]
   keys=m.keys||{}
   autoStart=Boolean(m.autoStart)
   taskList=Array.isArray(m.tasks)?m.tasks.map(normalizeTask):[]
   taskDir=m.taskDir||''
   taskDirDefault=m.taskDirDefault!==false
   if(m.state)data=normalizeData(JSON.parse(m.state))
   else data=normalizeData()
   if(live()){live().paused=true;toast('上次任务已暂停，可继续计时或结束归档')}
   verify=m.verify;draw();break
  case 'tasks':
   taskList=Array.isArray(m.tasks)?m.tasks.map(normalizeTask):[]
   if(m.dir)taskDir=m.dir
   if(typeof m.isDefault==='boolean')taskDirDefault=m.isDefault
   if(m.batchCount)toast('已生成 '+m.batchCount+' 个本地 Markdown 任务文件')
   else if(m.savedId)toast('任务已保存为本地 Markdown')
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
   if(m.updated)toast('已自动回写 '+m.minutes+' 分钟专注记录到 Markdown')
   if(page==='tasks'||page==='home')draw()
   break
  case 'taskError':
   toast(m.message||'本地 Markdown 操作失败')
   break
  case 'decomposeResult':
   if(m.id===decomposeState.id){
    decomposeState.busy=false
    if(m.ok){
     const goals=taskList.filter(x=>x.level==='goal'||x.level==='milestone').map(x=>({id:x.id,title:x.title}))
     decomposeState.items=normalizeDecomposeDraft(m.items||[],goals)
     decomposeState.error=''
    }else{
     decomposeState.error=m.error||'拆解失败，请稍后重试'
    }
    refreshDecomposeDialog()
   }
   break
  case 'autoStart':
   autoStart=Boolean(m.enable)
   if(!m.ok)toast('开机自启设置失败，请检查系统权限')
   else toast(autoStart?'已开启开机静默驻托盘':'已关闭开机自启')
   if(page==='settings')draw();break
  case 'diag':
   ask('近期脱敏诊断日志',
    '<p>仅记录引擎、模型、耗时与错误摘要，不包含 API Key、截图或窗口标题。</p>'+
    '<pre class="diag-pre">'+(m.lines&&m.lines.length?esc(m.lines.join('\n')):'暂无记录。发起模型连接或测试后将在此显示。')+'</pre>'+
    '<div class="row" style="margin-top:10px">'+button('clearDiag','清空日志','link')+'</div>',
    '关闭',()=>true)
   break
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
 if(name==='home'){
  models=['qwen3.5:2b-q4_K_M','qwen9b-vl:latest'];data.model=models[0]
  keys={siliconflow:{hasKey:true,mask:'sk-a••••9f2c'},aliyun:{hasKey:false,mask:''},deepseek:{hasKey:false,mask:''},custom:{hasKey:false,mask:''}}
  data.engine='local';draw()
 }
 if(name==='tasks'){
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
  $('criteria').value='归纳 3 个核心主题并补全证据句'
  begin()
  let now=Date.now(),t=now-1500000
  live().start=t;live().last=t
  advance(live(),t+660000,false,'Zotero')
  advance(live(),t+1140000,false,'Word')
  advance(live(),t+1380000,false,'Edge 浏览器')
  advance(live(),now,false,'微信')
  recordActivity(live(),t+60000,'related','阅读眼动文献PDF')
  recordActivity(live(),t+600000,'related','阅读眼动文献PDF')
  recordActivity(live(),t+720000,'related','Word整理访谈主题')
  recordActivity(live(),t+1200000,'away','浏览无关购物页面')
  live().events.push({at:t+1230000,kind:'alert'})
  paint()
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
 if(name==='settings')navigate('settings')
 if(name==='settings_cloud'){
  data.engine='cloud';testState={pending:false,ok:true,message:'云端直连连接正常 · 样图判为「相关」· 活动「阅读访谈笔记」· 耗时 701 ms'}
  navigate('settings')
 }
 if(name==='compact'){
  data.engine='local';testState=null;navigate('home')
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
  end();ensure(!modal.open&&!!lastArchivedId)
  handle('edit',{dataset:{id:data.rows[0].id}})
  handle('delete');handle('ok');ensure(data.rows.length===2)
  data.rows.shift();lastArchivedId='';draw()
 }
 $('toast').textContent=''
 return [page,!!live(),data.rows.length,modal.open,document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth]
}
post('init')
