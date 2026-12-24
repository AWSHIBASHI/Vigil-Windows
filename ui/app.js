const $=id=>document.getElementById(id),post=(type,data={})=>window.chrome.webview.postMessage({type,...data})
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const paths={
 home:'M3 10 12 3 21 10V20H15V14H9V20H3Z',log:'M4 4V9H9 M4 9A9 9 0 1 1 3 14 M12 7V12L16 14',
 review:'M4 20V11M12 20V4M20 20V8',settings:'M3 7H7M11 7H21M3 17H13M17 17H21 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7V12L15.5 14',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 play:'M6 4 20 12 6 20Z',right:'M9 5 16 12 9 19',left:'M15 5 8 12 15 19',down:'M6 9 12 15 18 9',
 check:'M4 13 9 18 20 6',stack:'M3 6H21 M3 12H16 M3 18H12',close:'M5 5 19 19 M5 19 19 5',
 shield:'M12 3 20 6V11Q20 18 12 21Q4 18 4 11V6Z M8 12L11 15L16 9',
 star:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3 M19 2V8M16 5H22',
 pause:'M8 5V19M16 5V19',repeat:'M3 11A9 9 0 1 1 7 19M3 5V11H9',
 calendar:'M4 5H20V21H4Z M4 10H20 M8 3V7M16 3V7',edit:'M4 16 16 4 20 8 8 20 3 21Z M14 6 18 10'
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
const scene=scenery(),pages={home:'今日专注',log:'时间记录',review:'每日复盘',settings:'陪伴设置'}
const tones=['#35896e','#d59449','#6596b7','#9b7aa3','#82a85b']
const color=t=>tones[Array.from(t).reduce((a,c)=>a+c.charCodeAt(0),0)%tones.length]
const modal=$('modal')
let data=normalizeData(),page='home',chosen=day(Date.now()),nowDay=chosen,models=[],presets=[],keys={},task='',plan=25,observe=false,verify=false
let vision={},lastSave=0,lastClock=0,lastIsland='',msgTimer,confirmFn,notifyText='',idSeq=0,testState=null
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
function toast(s){$('toast').textContent=s;clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('toast').textContent='',3900)}
function button(a,s,cls='btn',extra=''){return '<button class="'+cls+'" data-a="'+a+'" '+extra+'>'+s+'</button>'}
function icon(a,k,title){return button(a,I(k),'icon','aria-label="'+title+'" title="'+title+'"')}
function toggle(a,label,on){return button(a,'<span class="switch"></span>'+label,'toggle '+(on?'on':''),'role="switch" aria-checked="'+!!on+'"')}
function ask(title,body,ok,fn,remove=false){
 confirmFn=fn;modal.innerHTML='<div class="pair"><h2>'+esc(title)+'</h2>'+icon('close','close','关闭')+'</div>'+body+'<div class="buttons">'+(remove?button('delete','删除','danger'):'')+button('close','取消','btn')+button('ok',ok,'primary')+'</div>'
 if(!modal.open)modal.showModal()
}
function inputTask(){if($('task'))task=$('task').value}
function navigate(p){inputTask();page=p;chosen=day(Date.now());draw();document.querySelector('main').scrollTop=0}
function dateLabel(t){const d=new Date(t);return (d.getMonth()+1)+' 月 '+d.getDate()+' 日　星期'+'日一二三四五六'[d.getDay()]}
function duration(){return plan?plan+' 分钟':'不设时长'}
function heading(){
 let n=k=>button(k,I(k)+pages[k],page===k?'chosen':'')
 $('nav').innerHTML=n('home')+n('log')+n('review')
 $('foot').innerHTML=(live()&&page!=='home'?button('home',I('clock')+'<span id="mini"></span>','chosen'):'')+n('settings')+'<small>'+I('shield')+'记录仅存本机</small>'
 let dates=page==='log'||page==='review'
 const badge=engineBadge(data,models,keys,presets)
 $('header').innerHTML='<div class="row"><h1>'+pages[page]+'</h1>'+(page==='home'?'<span class="date">'+dateLabel(nowDay)+'</span>':'')+'</div>'+
 (dates?'<div class="row range">'+button('today','今天',chosen===nowDay?'chosen':'')+icon('prev','left','前一天')+'<b>'+new Date(chosen).getFullYear()+' 年 '+dateLabel(chosen)+'</b>'+(chosen<nowDay?icon('next','right','后一天'):'')+'</div>':page==='settings'?'':button('settings','<i class="dot '+(badge.ready?'good':'')+'"></i>'+esc(badge.text),'status'))
}
function home(){
 const r=live()
 return `<section class="hero">${scene}
 <div><div class="row kicker" id="kicker">${I('clock')} ${r?'已投入':'本次计时'}</div>
 <div class="count" id="timer">00:00:00</div>
 <div id="aiLine" class="row">${toggle('ai','AI 陪伴',observe)}<div class="seg" role="group" aria-label="切换 AI 引擎">${button('engLocal','本地','seg-btn'+(data.engine==='local'?' chosen':''))}${button('engCloud','云端','seg-btn'+(data.engine==='cloud'?' chosen':''))}</div><small id="state"></small></div></div>
 <div class="control">${r?
 '<b class="task clip" title="'+esc(r.task)+'">'+esc(r.task)+'</b>'+button('switch','切换任务','link')+button('island',I('stack')+(data.island?'收起小窗':'显示小窗'),'link')+button('pause',I(r.paused?'play':'pause')+(r.paused?'继续':'暂停'),'light')+button('end','结束任务','primary'):
 I('edit')+'<input id="task" maxlength="90" aria-label="任务名称" placeholder="这段时间，想做什么？" value="'+esc(task)+'">'+button('duration',I('clock')+duration()+I('down'),'','id="duration"')+button('start',I('play')+'开始专注','primary')}</div></section>
 <div id="notice"></div>
 <div id="daily"></div>`
}
function big(ms){let n=Math.floor(ms/60000);return n>59?Math.floor(n/60)+'<em>小时</em> '+n%60+'<em>分</em>':n?n+'<em>分钟</em>':Math.floor(ms/1000)+'<em>秒</em>'}
function summary(p,from){
 let end=shift(from,1),pieces='',list=p.entries
 for(const r of list)for(let [a,b,k] of r.spans){
  a=Math.max(from,a);b=Math.min(end,b);if(b<=a)continue
  pieces+='<b title="'+esc(r.task)+' '+hm(a)+'–'+hm(b)+(k==='idle'?' 无输入':'')+'" style="background:'+(k==='idle'?'#b2bfb7':color(r.task))+';left:'+100*(a-from)/(end-from)+'%;width:max(2px,'+100*(b-a)/(end-from)+'%)"></b>'
 }
 return `<section class="strip"><div class="summary"><div><small>${I('clock')}累计投入</small><strong>${big(p.spent)}</strong></div>
 <div><small>${I('stack')}不同任务</small><strong>${p.groups.length}<em>项</em></strong></div>
 <div><small>${I('check')}完成次数</small><strong>${list.filter(r=>r.result==='已完成'&&day(r.end)===from).length}<em>次</em></strong></div></div>
 <div class="track">${pieces}</div><div class="marks">${['00','04','08','12','16','20','24'].map(x=>'<span>'+x+':00</span>').join('')}</div></section>`
}
function item(r,from){
 let s=stats(r,from,shift(from,1)),current=r===live()
 return '<div class="line"><i class="dot" style="background:'+color(r.task)+'"></i>'+button(current?'home':'edit','<b class="clip">'+esc(r.task)+'</b><small class="clip">'+hm(r.start)+' – '+(current?'现在':(day(r.end)!==day(r.start)?'次日 ':'')+hm(r.end))+'　'+(r.plan?'预计 '+fmt(r.plan):'未设预计')+(s.idle?'　无输入 '+fmt(s.idle):'')+(r.note?'　'+esc(r.note):'')+'</small>','item','data-id="'+r.id+'"')+'<span class="pill">'+(current?(r.paused?'已暂停':'进行中'):esc(r.result||'待复盘'))+'</span><span class="t">'+fmt(s.spent)+'</span>'+(current?button('home','查看','link'):button('edit',I('edit'),'icon','aria-label="编辑记录" data-id="'+r.id+'"')+(live()?'':button('again','再做一次','link','data-id="'+r.id+'"')))+'</div>'
}
function daily(){
 let from=page==='home'?nowDay:chosen,p=period(rows(),from,shift(from,1))
 let title=page==='home'?'今日任务':'任务明细'
 return summary(p,from)+'<div class="bar"><h2>'+title+'</h2>'+(page==='home'?button('log','全部记录'+I('right'),'link'):button('reviewDate','按任务汇总'+I('right'),'link'))+'</div>'+
 (p.entries.length?p.entries.slice(0,page==='home'?4:undefined).map(r=>item(r,from)).join(''):'<div class="empty">'+I('stack')+(from===nowDay?'开始第一项任务后，这里会显示实际用时和进度。':'这一天还没有记录。')+'</div>')+
 (p.idle?'<p class="muted">灰色代表无输入时段。结束任务后，可决定这段时间是否计入投入。</p>':'')
}
function review(){
 let p=period(rows(),chosen,shift(chosen,1))
 const days=Array.from({length:7},(_,i)=>shift(chosen,i-6))
 const ss=days.map(t=>period(rows(),t,shift(t,1)).spent),peak=Math.max(...ss,1)
 return '<section class="panel"><div class="pair"><h2>近七天投入</h2><b>'+fmt(ss.reduce((a,b)=>a+b,0))+'</b></div><div class="week">'+days.map((t,i)=>button('week','<b>'+(ss[i]&&ss[i]<60000?'< 1 分':fmt(Math.floor(ss[i]/60000)*60000))+'</b><span><i style="height:'+100*ss[i]/peak+'%"></i></span>'+dateLabel(t).split('　')[0],t===chosen?'day chosen':'day','data-date="'+t+'"')).join('')+'</div></section>'+
 '<div class="bar"><h2>当天时间分配</h2>'+button('logDate','查看明细'+I('right'),'link')+'</div>'+
 (p.groups.length?'<div class="panel"><h3>共投入 '+fmt(p.spent)+'，其中 '+(p.spent?Math.round(p.groups[0].spent/p.spent*100):0)+'% 用于「'+esc(p.groups[0].task)+'」</h3>'+
 p.groups.map(g=>'<div class="detail"><div style="flex:1;min-width:0"><h3 class="clip">'+esc(g.task)+'</h3><p>'+g.count+' 个时段　完成 '+g.finished+' 次　'+(g.plan?'预计 '+fmt(g.plan):'无当日计划')+'</p><div class="meter"><i style="width:'+(p.spent?g.spent*100/p.spent:0)+'%;background:'+color(g.task)+'"></i></div></div><b>'+fmt(g.spent)+'</b></div>').join('')+
 '<p>同名任务合并。跨日任务按实际日期拆分用时，预计时长归开始日。</p></div>'+
 p.entries.filter(r=>r.end).map(r=>'<div class="line">'+button('edit','<b class="clip">'+esc(r.task)+'　·　'+esc(r.result||'待复盘')+'</b><small>'+esc(insight(r))+'</small>'+(r.note?'<p>'+esc(r.note)+'</p>':'')+(r.reflection?'<p>AI 复盘　'+esc(r.reflection)+'</p>':''),'item','data-id="'+r.id+'"')+I('edit')+'</div>').join(''):'<div class="empty">这里会汇总同名任务，比较预计用时、实际投入和完成情况。</div>')
}
function settings(){
 const p=currentPreset()
 const keyInfo=keys[data.cloud.provider]||{hasKey:false,mask:''}
 const presetModelHit=p.models.some(m=>m.id===data.cloud.model)
 const useCustomModel=p.id==='custom'||!presetModelHit
 const modelHint=(p.models.find(m=>m.id===data.cloud.model)||{}).hint||''
 const testHtml=testState?'<div class="test-res '+(testState.pending?'':testState.ok?'ok':'err')+'">'+esc(testState.message)+'</div>':''
 return `<section class="panel"><h2>桌面小窗</h2><div class="detail"><div><b>任务期间停靠在屏幕顶部</b><p>悬停展开，点击时间返回主窗口。关闭主窗口后，进行中的任务会留在系统托盘。</p></div>${toggle('island','',data.island).replace('role=', 'aria-label="显示小窗" role=')}</div></section>
 <section class="panel">
  <div class="pair"><div><h2>AI 陪伴引擎</h2><p>独显主机日常推荐本地 2B 省钱；轻薄本或需让出显存时，可随时切到国产云端（0 显存占用）。</p></div>
  <div class="seg" role="group" aria-label="选择 AI 引擎">${button('engLocal','本地 Ollama','seg-btn'+(data.engine==='local'?' chosen':''))}${button('engCloud','云端 API','seg-btn'+(data.engine==='cloud'?' chosen':''))}</div></div>
  <div class="subcard ${data.engine==='local'?'active':''}">
   <div class="pair"><div class="row"><h3>本地 Ollama</h3>${data.engine==='local'?'<span class="pill good-pill">当前使用</span>':''}</div>${button('refresh',I('repeat')+'刷新模型','link')}</div>
   <div class="detail"><div><b>视觉模型</b><p>127.0.0.1:11434 · ${models.length?'本机可用，8 GB 显存优先选 2B 型号（约 1.5 GiB）':'请启动 Ollama 并拉取视觉模型（如 qwen3.5:2b-q4_K_M）'}</p></div>
   <select id="model" aria-label="选择本地视觉模型" ${!models.length?'disabled':''}>${models.length?models.map(n=>'<option value="'+esc(n)+'" '+(n===data.model?'selected':'')+'>'+esc(n)+(n.toLowerCase().includes('2b')?'（推荐）':'')+'</option>').join(''):'<option>未检测到模型</option>'}</select></div>
  </div>
  <div class="subcard ${data.engine==='cloud'?'active':''}">
   <div class="pair"><div class="row"><h3>云端视觉 API</h3>${data.engine==='cloud'?'<span class="pill good-pill">当前使用</span>':''}</div><small>自动关闭思考模式 · 支持国内直连</small></div>
   <div class="detail"><div><b>云端服务商</b><p>${esc(p.note||'支持兼容 OpenAI Chat Completions 协议的视觉模型')}</p></div>
   <select id="provider" aria-label="选择云端服务商">${presets.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===data.cloud.provider?'selected':'')+'>'+esc(x.name)+'</option>').join('')}</select></div>
   ${p.id==='custom'?`<div class="detail"><div><b>接口地址（Base URL）</b><p>公网接口仅允许 HTTPS，例如 https://example.com/v1/</p></div><input class="field-in" id="customUrl" placeholder="https://.../v1/" value="${esc(data.cloud.customUrl)}"></div>`:''}
   <div class="detail"><div><b>视觉模型</b><p>${esc(modelHint||'可选择预设推荐模型，或切换“自定义模型名”手动填写')}</p></div>
   <div class="col-ctrl">${p.models.length?`<select id="cloudModelSelect" aria-label="选择云端推荐模型">${p.models.map(m=>'<option value="'+esc(m.id)+'" '+(m.id===data.cloud.model?'selected':'')+'>'+esc(m.label)+'</option>').join('')}<option value="__custom__" ${useCustomModel?'selected':''}>自定义模型名…</option></select>`:''}
   ${useCustomModel?`<input class="field-in" id="cloudModelInput" placeholder="输入模型 ID，如 Qwen/Qwen3.5-4B" value="${esc(data.cloud.model)}">`:''}</div></div>
   <div class="detail"><div><b>API Key</b><p>${keyInfo.hasKey?'已使用 Windows 本机加密保存（'+esc(keyInfo.mask)+'），不写入明文记录。':'尚未保存。将使用 Windows 本机加密独立保存于 secrets.dat。'}</p></div>
   <div class="key-row"><input class="field-in" id="apiKeyInput" type="password" autocomplete="off" placeholder="${keyInfo.hasKey?'输入新 Key 以覆盖':'粘贴 API Key'}">${button('saveKey','保存','light')}${keyInfo.hasKey?button('clearKey','清除','btn'):''}</div></div>
   <div class="detail"><div><b>绕过系统代理直连国内接口</b><p>推荐开启。电脑开着 VPN 时仍直接访问国内服务器，避免超时或延迟飙升。</p></div>
   ${toggle('directDomestic','',data.cloud.directDomestic).replace('role=', 'aria-label="绕过系统代理直连国内接口" role=')}</div>
  </div>
  <div class="detail"><div><b>验证当前所选引擎</b><p>仅发送一张内置虚构中文样图，不截取你的真实桌面。</p></div>${button('testConn','测试连接','btn',testState&&testState.pending?'disabled':'')}</div>
  ${testHtml}
  <div class="detail"><div><b>内置前置规则与隐私边界</b><p>无论本地或云端，均先在本地过滤系统设置、锁屏、新标签页、空文档等边界窗口，并在切屏 8 秒稳定后才采样；静止画面自动去重复用（最多 120 秒），但偏离状态始终要求两次独立判断。Vigil 不保存截图文件。</p></div></div>
 </section>
 <section class="panel"><h2>时间与记录</h2><p>达到预计用时只提醒一次，继续正计时。退出后未结束的任务会按最近一次保存点暂停。任务与复盘保存在 %LocalAppData%\\VigilCompanionDev\\sessions.json，云端 API Key 单独加密保存在 secrets.dat。</p></section>`
}
function draw(){
 heading()
 $('view').innerHTML=page==='home'?home():page==='log'?'<div id="daily"></div>':page==='review'?review():settings()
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
  if(r)$('kicker').innerHTML=I('clock')+(r.paused?'已暂停':r.plan?(spent>=r.plan?'已超出 '+fmt(spent-r.plan):'预计 '+fmt(r.plan)+' · 剩余 '+fmt(r.plan-spent,true)):'已投入 · 不限时')
  let html=notifyText?'<div class="note">'+I('star')+'<span>'+esc(notifyText)+'</span>'+(vision.nudge?button('correct','与任务有关','link'):'')+button('dismiss','知道了','link')+'</div>':''
  if($('notice').dataset.content!==html){$('notice').dataset.content=html;$('notice').innerHTML=html}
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
 post('cancel');vision={id:'v'+ ++idSeq,streak:0,cool:0,next:Date.now()+3000}
 if(live()&&observe&&!live().paused)post('permit',{id:vision.id})
 notifyText=''
}
function confirmCloudPrivacy(title,okLabel,onConfirm){
 const p=currentPreset()
 ask(title,
  '<p>开启后，Vigil 约每 30 秒（静止画面自动跳过）将<strong>主屏幕缩略图和任务名称</strong>发送至 <strong>'+esc(p.name)+'</strong>（模型：<code>'+esc(data.cloud.model)+'</code>）。屏幕上的消息和私人内容也可能被传到云端。</p>'+
  '<p>网络路径：'+(data.cloud.directDomestic?'<strong>绕过系统代理直连国内接口</strong>':'跟随系统代理')+'。Vigil 不保存截图文件，打开敏感页面前请先停止观察。</p>'+
  '<p>连续两次独立判断可能偏离时，才会温和提醒。你可以随时纠正或切回本地/仅计时。</p>',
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
   '<p>开始后，Vigil 约每 30 秒将<strong>主屏幕缩略图和任务名称</strong>交给本机 Ollama 的 <strong>'+esc(data.model)+'</strong> 判断。系统设置、新标签页与静止画面会自动跳过。</p>'+
   '<p>Vigil 不保存截图，只记录判断次数和提醒。打开敏感内容前，可在顶部小窗随时停止观察。</p>'+
   '<p>连续两次独立判断可能偏离时，才会温和提醒。你可以随时纠正。</p>',
   '仅本次开启',()=>{observe=true;resetVision();draw()})
 }
}
function begin(){
 if(live())return
 inputTask();task=task.trim()
 if(!task){$('task').focus();toast('先写下这段时间要做的事');return}
 data.live=startRow(task,plan*60000,Date.now());task='';resetVision();save();draw()
}
function pause(lock=false){
 const r=live();if(!r||lock&&r.paused)return
 if(!r.paused&&!lock)advance(r,Date.now(),vision.idle)
 r.paused=!r.paused
 if(!r.paused)r.last=Date.now()
 resetVision();save();draw()
}
function finishRecord(){
 const r=live();if(!r)return
 const t=Date.now()
 if(!r.paused)advance(r,t,vision.idle)
 r.end=r.paused?r.last:t
 data.rows.unshift(r);data.live=null;observe=false;resetVision()
 save();return r
}
function switchTask(){
 const r=live()
 if(!r)return
 const options=[...new Set(data.rows.map(x=>x.task))].filter(x=>x!==r.task).slice(0,6)
 ask('切换到下一项任务','<p>当前任务会存为待复盘。下一项默认只计时，可随时开启 AI 陪伴。</p><label for="newTask">下一项任务</label><input maxlength="90" id="newTask"><div class="fields">'+options.map(x=>button('fillTask',esc(x),'btn clip')).join('')+'</div><label for="newPlan">预计分钟数（0 表示不设时长）</label><input id="newPlan" type="number" required min="0" max="1440" value="25">','保存并开始',()=>{
  if(!live())return
  const next=$('newTask').value.trim()
  if(!next){$('newTask').focus();return false}
  if(!$('newPlan').reportValidity())return false
  finishRecord();plan=Number($('newPlan').value);task=next;page='home';begin()
 })
 $('newTask').focus()
}
function end(){
 if(!live())return
 if(modal.open)modal.close()
 const r=finishRecord()
 navigate('home');edit(r,true)
}
let editing,reviewId='',reflectText='',outcome=''
modal.addEventListener('close',()=>{post('stopReview');reviewId=''})
function reflect(){
 if(!editing||!$('editTask')||!isEngineReady(data,models,keys))return
 const r={...editing,includeIdle:$('include')?.checked??true}
 const info={任务:$('editTask').value,预计:r.plan?fmt(r.plan):'无',实际投入:fmt(stats(r).spent),本人评价:outcome||'未填写',本人备注:$('note').value}
 reviewId='r'+ ++idSeq
 $('reflection').textContent=(data.engine==='cloud'?'云端':'本机')+'正在整理这次记录…'
 $('reflectBtn').disabled=true
 post('review',{id:reviewId,...enginePayload(),facts:JSON.stringify(info)})
}
function edit(r,fresh=false){
 if(!r)return
 editing=r;let s=stats(r),picked=r.result;reflectText=r.reflection||'';outcome=picked
 let alerts=r.events.filter(e=>e.kind==='alert').length,checks=r.events.filter(e=>['related','unknown','away'].includes(e.kind)).length
 const readyNow=isEngineReady(data,models,keys)
 const reflectLabel=data.engine==='cloud'?'云端 AI 复盘':'本地 AI 复盘'
 const reflectHint=data.engine==='cloud'?'仅将上方文字记录交给 '+currentPreset().name:'仅将上方任务、用时、进度和备注交给 Ollama'
 ask(fresh?'这次进展如何？':'任务记录',
 '<label for="editTask">任务名称</label><input id="editTask" maxlength="90" value="'+esc(r.task)+'"><p>'+dateLabel(r.start)+'　'+hm(r.start)+' – '+hm(r.end)+'</p>'+
 '<div class="note" id="compare"></div>'+(s.idle?'<label><input type="checkbox" id="include" '+(r.includeIdle?'checked':'')+'> 计入无输入的 '+fmt(s.idle)+'</label>':'')+
 (checks?'<p>AI 观察 '+checks+' 次，轻提醒 '+alerts+' 次，你纠正了 '+r.events.filter(e=>e.kind==='correction').length+' 次。</p>':'')+
 '<p id="insight"></p><div class="fields" id="outcome"></div><label for="note">留给自己的复盘（可选）</label><textarea id="note" maxlength="800" placeholder="做到了什么？下次想调整什么？">'+esc(r.note)+'</textarea>'+
 (readyNow?'<div class="row">'+button('reflect',I('star')+reflectLabel,'link','id="reflectBtn"')+'<small>'+esc(reflectHint)+'</small></div>':'')+
 '<p id="reflection">'+esc(reflectText)+'</p><p class="warn" id="warning"></p>',
 '保存记录',()=>{
 const name=$('editTask').value.trim();if(!name){$('warning').textContent='任务名称不能为空';return false}
 r.task=name;r.reflection=reflectText;r.result=picked;r.note=$('note').value.trim();r.includeIdle=$('include')?.checked??true
 save();draw();toast('记录已保存')
 },true)
 function compare(){
  const temp={...r,includeIdle:$('include')?.checked??true}
  $('compare').textContent='实际投入 '+fmt(stats(temp).spent)+'　 /　'+(r.plan?'预计 '+fmt(r.plan):'不设时长')
  $('insight').textContent=insight(temp)
 }
 if($('include'))$('include').onchange=compare;compare()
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
 if(idle&&!vision.idle)resetVision()
 vision.idle=idle
 advance(r,t,idle)
 if(r.plan&&!r.over&&stats(r).spent>=r.plan){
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
 const baseLabel=({error:'分析中断，稍后重试',skip:'等待观察',away:'可能偏离',related:'与任务相关',unknown:'暂时无法判断'})[k]||'等待观察'
 v.label=m.detail?m.detail:baseLabel
 if(k==='skip')v.next=t+5000
 if(k!=='skip'&&!m.cached)r.events.push({at:t,kind:k})
 if(!m.cached&&decision(v,k,t)){
  notifyText='还在做「'+r.task+'」吗？';v.nudge=true;r.events.push({at:t,kind:'alert'})
 }else if(k==='related'&&v.nudge){notifyText='';v.nudge=false}
 save();paint()
}
function handle(a,b){
 if(a in pages)return navigate(a)
 if(a==='close'){modal.close();return}
 if(a==='ok'){let cb=confirmFn;if(cb()!==false&&confirmFn===cb)modal.close();return}
 if(a==='delete'){ask('删除这条记录？','<p>本次时段、复盘与判断记录都会删除，无法撤销。</p>','确认删除',()=>{data.rows=data.rows.filter(r=>r.id!==editing.id);save();draw()});return}
 if(a==='duration'){
  inputTask();ask('预计投入多久？','<p>到点轻提醒一次，计时会继续。</p><div class="fields">'+[15,25,45,60,90,0].map(n=>button('preset',n?n+' 分':'不设时长',plan===n?'chosen':'','data-min="'+n+'"')).join('')+'</div><label for="minutes">自定义分钟数（0 表示不设时长）</label><input type="number" id="minutes" value="'+plan+'" min="0" max="1440">','确定',()=>{
   const m=$('minutes');if(m.value===''||!m.reportValidity())return false
   plan=Number(m.value);draw()
  });return
 }
 if(a==='preset'){$('minutes').value=b.dataset.min;handle('ok');return}
 if(a==='island'){inputTask();data.island=!data.island;save();draw();return}
 if(a==='directDomestic'){data.cloud.directDomestic=!data.cloud.directDomestic;testState=null;save();draw();return}
 if(a==='engLocal'){switchEngine('local');return}
 if(a==='engCloud'){switchEngine('cloud');return}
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
 if(a==='fillTask'){$('newTask').value=b.textContent;return}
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
  else if(r&&!live()){page='home';task=r.task;plan=r.plan/60000;draw();document.querySelector('main').scrollTop=0;$('task').focus()}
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
 if(e.target.id==='task')begin()
 if(e.target.id==='minutes')handle('ok')
 if(e.target.id==='apiKeyInput')handle('saveKey')
})
document.addEventListener('change',e=>{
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
   if(m.state)data=normalizeData(JSON.parse(m.state))
   else data=normalizeData()
   if(live()){live().paused=true;toast('上次任务已暂停，可继续计时或结束复盘')}
   verify=m.verify;draw();break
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
 if(name==='live'){
  $('task').value='整理用户访谈中的关键发现';begin()
  let t=Date.now()-1125000;live().start=live().last=t;advance(live(),Date.now(),false);paint()
 }
 if(name==='done')end()
 if(name==='log'){
  document.querySelector('#outcome button').click();$('note').value='归纳了三个关键主题';handle('ok');navigate('log')
 }
 if(name==='review')navigate('review')
 if(name==='settings')navigate('settings')
 if(name==='settings_cloud'){
  data.engine='cloud';testState={pending:false,ok:true,message:'云端直连连接正常 · 虚构样图判为「相关」· 耗时 186 ms'}
  navigate('settings')
 }
 if(name==='compact'){
  data.engine='local';testState=null;navigate('home')
  function ensure(x){if(!x)throw Error('workflow')}
  handle('again',{dataset:{id:data.rows[0].id}});begin()
  pause();ensure(live().paused);pause();ensure(!live().paused)
  observe=true;resetVision();let id=vision.id
  answer({id,level:'away'});ensure(!vision.nudge);answer({id,level:'away'});ensure(vision.nudge)
  handle('correct');ensure(vision.dismissed);pause();answer({id,level:'related'});ensure(live().events.length===4)
  pause();switchTask();$('newTask').value='临时讨论';handle('ok');ensure(live().task==='临时讨论'&&!observe)
  switchEngine('cloud');ensure(data.engine==='cloud')
  switchEngine('local');ensure(data.engine==='local')
  end();handle('delete');handle('ok');ensure(data.rows.length===2)
  data.rows.shift();draw()
 }
 $('toast').textContent=''
 return [page,!!live(),data.rows.length,modal.open,document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth]
}
post('init')
