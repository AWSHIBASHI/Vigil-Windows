'use strict'
const D=86400000, pad=n=>String(n).padStart(2,'0')
const DEFAULT_CLOUD={provider:'siliconflow',model:'Qwen/Qwen3-VL-8B-Instruct',customUrl:'',directDomestic:true,modelsByProvider:{siliconflow:'Qwen/Qwen3-VL-8B-Instruct',aliyun:'qwen3.7-flash',deepseek:'deepseek-flash',custom:''}}
const DEFAULT_PRESETS=[
 {id:'p1',task:'阅读专业文献',plan:30,criteria:'精读核心章节并整理 3 条笔记'},
 {id:'p2',task:'撰写论文 / 报告',plan:45,criteria:'完成当前小节初稿'},
 {id:'p3',task:'整理实验与数据',plan:25,criteria:''}
]
const DEFAULT_PREFS={quietEnd:true,level2Card:true,level2Sound:false,awayPromptMin:5,taskDir:'',onboardingDone:false}
const DEFAULT_PARTNER={
 enabled:false,
 role:'host',
 roomId:'',
 relayUrl:'',
 myNickname:'我',
 partnerNickname:'TA',
 useSystemProxy:true,
 weeklyHoursTarget:15,
 weeklyDaysTarget:5,
 restAllowancePerWeek:2
}
const TASK_LEVEL_LABELS={goal:'长期目标',milestone:'阶段子任务',action:'具体行动'}
const TASK_STATUS_LABELS={planning:'规划中','in-progress':'进行中',paused:'搁置',done:'已完成'}
function day(t){return new Date(t).setHours(0,0,0,0)}
function shift(t,n){let a=new Date(t);a.setDate(a.getDate()+n);return day(a)}
function fmt(t,seconds=false){
 const n=Math.max(0,Math.floor(t/1000))
 if(seconds)return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad).join(':')
 return n<60?n+' 秒':(n>=3600?Math.floor(n/3600)+' 小时 ':'')+Math.floor(n/60)%60+' 分'+(n<3600&&n%60?' '+n%60+' 秒':'')
}
function hm(t){const a=new Date(t);return pad(a.getHours())+':'+pad(a.getMinutes())}
function startRow(task,plan,t,criteria='',meta=null){
 const m=meta&&typeof meta==='object'?meta:{}
 return {
  id:String(t),task,plan,criteria:String(criteria||'').trim(),start:t,last:t,paused:false,
  spans:[],events:[],apps:{},segments:[],note:'',result:'',includeIdle:true,over:false,
  taskId:String(m.taskId||''),warmupMin:Math.max(0,Number(m.warmupMin)||0),warmupNotified:false,
  taskLogged:false,taskLoggedMin:0,privateOnly:Boolean(m.privateOnly),offline:Boolean(m.offline)
 }
}
function advance(r,t,idle,appName=''){
 if(!r||r.paused||t<=r.last)return
 const delta=t-r.last
 const tail=r.spans.at(-1),type=idle?'idle':'work'
 if(tail&&tail[1]===r.last&&tail[2]===type)tail[1]=t
 else r.spans.push([r.last,t,type])
 if(!idle&&appName){
  if(!r.apps||typeof r.apps!=='object')r.apps={}
  r.apps[appName]=(r.apps[appName]||0)+delta
 }
 r.last=t
}
function stats(r,from=-Infinity,to=Infinity){
 let total=0,idle=0
 for(const [a,b,k] of (r.spans||[])){
  if(k==='break')continue
  const d=Math.max(0,Math.min(b,to)-Math.max(a,from))
  total+=d;if(k==='idle')idle+=d
 }
 return {total,idle,spent:total-(r.includeIdle?0:idle)}
}
const focusChoices={
 theme:{sun:'日行轨迹',boat:'小船过湖',plant:'植物开花',hike:'登山旅程',sky:'昼夜变化',ring:'环形进度',steps:'分段进度',plain:'极简'},
 clock:{down:'倒计时',up:'正计时',quiet:'沉浸'},
 layers:{dual:'双层',single:'单层',none:'隐藏'},
 bar:{dual:'双色',single:'单色',plain:'极简'},
 motion:{normal:'标准',subtle:'轻微',off:'关闭'}
}
function focusPrefs(raw){
 return Object.fromEntries(Object.entries(focusChoices).map(([key,choices])=>{
  const options=Object.keys(choices)
  return [key,options.includes(raw?.[key])?raw[key]:options[0]]
 }))
}

// 与账本共用投入时间，观察事件、墙钟与渲染帧都不参与计算。
function focusProgress(spent,plan){
 spent=Number.isFinite(spent)?Math.max(0,spent):0
 if(!Number.isFinite(plan)||plan<=0)return {spent,plan:0,done:false,ratio:null,ahead:null,next:null,count:0}
 const minutes=plan/60000
 const step=minutes<=5?1:minutes<=10?2:minutes<=15?3:minutes<=45?5:minutes<=120?10:Math.ceil(minutes/120)*10
 // 自定义时长均分成最接近建议步长的段数，避免末尾单独留下几秒。
 const count=Math.max(1,Math.round(minutes/step))
 const index=Math.min(count,Math.floor(spent*count/plan)+1)
 return {spent,plan,done:spent>=plan,ratio:Math.min(1,spent/plan),ahead:index/count,next:Math.ceil(plan*index/count),count}
}
function focusClock(f,mode){
 if(mode==='quiet')return ''
 const down=mode==='down'&&f.plan>0
 const ms=down?(f.done?f.spent-f.plan:Math.ceil((f.plan-f.spent)/1000)*1000):f.spent
 const display=fmt(ms,true)
 return (down&&f.done&&ms>=1000?'+':'')+(ms<3600000?display.slice(3):display)
}
function breakTime(r,from=-Infinity,to=Infinity){
 let out=0
 for(const [a,b,k] of (r.spans||[])){
  if(k!=='break')continue
  out+=Math.max(0,Math.min(b,to)-Math.max(a,from))
 }
 return out
}
function period(rows,from,to){
 const entries=[],groups=new Map()
 let spent=0,idle=0,awayBreak=0
 for(const r of rows){
  const s=stats(r,from,to),bk=breakTime(r,from,to)
  if(!s.total&&!bk&&(r.start<from||r.start>=to))continue
  entries.push(r);spent+=s.spent;idle+=s.idle;awayBreak+=bk
  if(!groups.has(r.task))groups.set(r.task,{task:r.task,spent:0,count:0,finished:0,plan:0})
  const g=groups.get(r.task)
  g.count++;g.spent+=s.spent
  if(r.result==='已完成'&&r.end>=from&&r.end<to)g.finished++
  if(r.start>=from)g.plan+=r.plan
 }
 return {entries,groups:[...groups.values()].sort((a,b)=>b.spent-a.spent),spent,idle,awayBreak}
}
function decision(v,level,t){
 if(level!=='away'){
  v.streak=0
  if(level==='related'){v.dismissed=false;v.awayStartAt=0;v.level1At=0;v.escalated=false}
  return false
 }
 if(!v.awayStartAt)v.awayStartAt=t
 v.streak++
 if(v.streak<2||v.dismissed||t<v.cool)return false
 v.cool=t+180000;v.streak=0
 if(!v.level1At)v.level1At=t
 return true
}
function shouldEscalate(v,level,t,delayMs=300000){
 if(level!=='away'||v.dismissed||!v.level1At||v.escalated)return false
 if(t-v.level1At<delayMs)return false
 v.escalated=true
 return true
}
// The reminder and its diagnostic rule chain use the exact same rule evaluation.
function reminderTrace(v,m,t,card){
 const limit=2
 const coolBefore=v.cool&&t<v.cool?Math.ceil((v.cool-t)/1000):0
 const prevStreak=v.streak||0
 if(m.cached){
  return {rule:'沿用缓存',streak:prevStreak,streakLimit:limit,alertTier:'未提醒',cooldownSec:coolBefore,userCorrected:Boolean(v.dismissed)}
 }
 if(decision(v,m.level,t)){
  return {rule:'已发出轻提醒',streak:Math.max(prevStreak+1,limit),streakLimit:limit,alertTier:'轻提醒',cooldownSec:0,userCorrected:false}
 }
 if(shouldEscalate(v,m.level,t,300000)){
  const rule=card?'持续偏离已提醒并请求角落卡片':'持续偏离已发出升级提醒'
  const alertTier=card?'角落轻卡片':'升级提醒'
  return {rule,streak:Math.min(Math.max(v.streak||limit,limit),99),streakLimit:limit,alertTier,cooldownSec:coolBefore,userCorrected:false}
 }
 if(m.level==='away'){
  const rule=v.dismissed?'已由用户纠正':t<v.cool?'提醒冷却中':'首次偏离'
  const cooldownSec=t<v.cool?Math.ceil((v.cool-t)/1000):0
  return {rule,streak:v.streak||0,streakLimit:limit,alertTier:'未提醒',cooldownSec,userCorrected:Boolean(v.dismissed)}
 }
 const rule=m.level==='related'?'与任务相关':'信息不足'
 return {rule,streak:0,streakLimit:limit,alertTier:'未提醒',cooldownSec:0,userCorrected:false}
}
function reminderRule(v,m,t,card){
 return reminderTrace(v,m,t,card).rule
}
function recordActivity(r,t,level,activity){
 const text=String(activity||'').trim()
 if(!r||!text||!['related','away','unknown'].includes(level))return
 if(!Array.isArray(r.segments))r.segments=[]
 const last=r.segments.at(-1)
 if(last&&last.level===level&&last.activity===text&&t-last.end<=150000){
  last.end=t;last.hits=(last.hits||1)+1
 }else{
  if(last&&t>last.end&&t-last.end<=90000)last.end=t
  r.segments.push({start:t,end:t,level,activity:text,hits:1})
 }
}
function appBreakdown(r,limit=6){
 const map=r&&r.apps&&typeof r.apps==='object'?r.apps:{}
 const entries=Object.entries(map).filter(([,ms])=>ms>=3000).sort((a,b)=>b[1]-a[1])
 const total=entries.reduce((s,[,ms])=>s+ms,0)
 if(!total)return []
 const top=entries.slice(0,limit)
 const rest=entries.slice(limit).reduce((s,[,ms])=>s+ms,0)
 const out=top.map(([name,ms])=>({name,ms,pct:Math.max(1,Math.round(ms*100/total))}))
 if(rest>=3000)out.push({name:'其他应用',ms:rest,pct:Math.max(1,Math.round(rest*100/total))})
 return out
}
function splitDiversion(r,newTask,newPlanMs,newCriteria,divertSince,now){
 const cut=Math.max(r.start,Math.min(divertSince||now,now))
 const leftSpans=[],rightSpans=[]
 for(const [a,b,k] of (r.spans||[])){
  if(b<=cut)leftSpans.push([a,b,k])
  else if(a>=cut)rightSpans.push([a,b,k])
  else{
   if(cut>a)leftSpans.push([a,cut,k])
   if(b>cut)rightSpans.push([cut,b,k])
  }
 }
 r.spans=leftSpans
 r.end=cut
 r.last=cut
 const next=startRow(newTask,newPlanMs,cut,newCriteria)
 next.id=String(now)
 next.spans=rightSpans.length?rightSpans:(now>cut?[[cut,now,'work']]:[])
 next.last=now
 return {archived:r,next}
}
function applyIdleAttribution(r,from,to,mode){
 if(!r||!Array.isArray(r.spans)||to<=from)return
 const target=mode==='break'?'break':'work'
 const next=[]
 for(const [a,b,k] of r.spans){
  if(k!=='idle'||b<=from||a>=to){next.push([a,b,k]);continue}
  if(a<from)next.push([a,from,'idle'])
  const s=Math.max(a,from),e=Math.min(b,to)
  if(e>s)next.push([s,e,target])
  if(b>to)next.push([to,b,'idle'])
 }
 const merged=[]
 for(const seg of next){
  const prev=merged.at(-1)
  if(prev&&prev[1]===seg[0]&&prev[2]===seg[2])prev[1]=seg[1]
  else merged.push(seg)
 }
 r.spans=merged
}
function insight(r){
 const s=stats(r).spent
 const hasCriteria=Boolean((r.criteria||'').trim())
 if(!r.plan){
  return hasCriteria
   ?'原定标准「'+r.criteria+'」，本次投入 '+fmt(s)+'。对照标准，进展如何？'
   :'这次未预设时长，共投入 '+fmt(s)+'。哪些环节最值得下次留出固定时间？'
 }
 const diff=s-r.plan
 if(diff>r.plan*.2){
  return hasCriteria
   ?'原定标准「'+r.criteria+'」，比预计多用 '+fmt(diff)+'。是复杂度超预期，还是过程有发散？'
   :'比预计多用 '+fmt(diff)+'。主要是低估了工作量，还是探索了新的方向？'
 }
 if(diff< -r.plan*.2){
  return hasCriteria
   ?'原定标准「'+r.criteria+'」，比预计少用 '+fmt(-diff)+'。已经达到原定标准了吗？'
   :'比预计少用 '+fmt(-diff)+'。需要再检查一遍，还是已经达到了预期？'
 }
 return hasCriteria
  ?'用时接近预计，对照标准「'+r.criteria+'」，这次最有帮助的做法是什么？'
  :'用时接近预期。这次最有帮助的做法是什么？'
}
function diagnoseDay(entries,from,to){
 const over=[],under=[]
 let plannedCount=0
 const buckets=[
  {key:'night',label:'深夜 00–06',alerts:0,awayMs:0},
  {key:'morning',label:'上午 06–12',alerts:0,awayMs:0},
  {key:'afternoon',label:'下午 12–18',alerts:0,awayMs:0},
  {key:'evening',label:'晚间 18–24',alerts:0,awayMs:0}
 ]
 const idxOf=t=>Math.min(3,Math.floor(new Date(t).getHours()/6))
 for(const r of (Array.isArray(entries)?entries:[])){
  if(!r||typeof r!=='object')continue
  if(r.end&&r.plan>0){
   plannedCount++
   const s=stats(r).spent,diff=s-r.plan
   if(diff>r.plan*.2)over.push({task:r.task,plan:r.plan,spent:s,diff,criteria:r.criteria||''})
   else if(diff< -r.plan*.2)under.push({task:r.task,plan:r.plan,spent:s,diff:-diff,criteria:r.criteria||''})
  }
  for(const ev of (r.events||[])){
   if(ev.kind==='alert'&&ev.at>=from&&ev.at<to)buckets[idxOf(ev.at)].alerts++
  }
  for(const [a,b,k] of (r.spans||[])){
   if(k!=='idle'&&k!=='break')continue
   const s=Math.max(a,from),e=Math.min(b,to)
   if(e>s)buckets[idxOf(s)].awayMs+=(e-s)
  }
 }
 const estimateStatus=plannedCount===0?'no_plan':(over.length===0&&under.length===0?'all_ok':'has_diff')
 return {over,under,buckets,plannedCount,estimateStatus}
}
function mergeSemanticSegments(segments){
 if(!Array.isArray(segments)||segments.length===0)return []
 const out=[]
 for(const seg of segments){
  if(!seg||typeof seg!=='object')continue
  const activity=String(seg.activity||'').trim()
  if(!activity)continue
  const level=seg.level||''
  const count=Math.max(1,Number(seg.hits||seg.count)||1)
  const start=seg.start
  const end=seg.end!==undefined?seg.end:seg.start
  const prev=out.at(-1)
  if(prev&&prev.activity===activity&&prev.level===level){
   if(typeof start==='number'&&typeof prev.start==='number')prev.start=Math.min(prev.start,start)
   if(typeof end==='number'&&typeof prev.end==='number')prev.end=Math.max(prev.end,end)
   else prev.end=end
   prev.count+=count
  }else{
   out.push({start,end,level,activity,count})
  }
 }
 return out
}
function activeTimeWindow(entries,from){
 const fallback={startHour:8,endHour:24,marks:['08','12','16','20','24']}
 if(typeof from!=='number'||!Number.isFinite(from))return fallback
 const to=shift(from,1)
 let earliestHour=Infinity,latestHour=-Infinity
 for(const r of (Array.isArray(entries)?entries:[])){
  if(!r||!Array.isArray(r.spans))continue
  for(const [a,b,k] of r.spans){
   if(k==='break')continue
   const s=Math.max(a,from),e=Math.min(b,to)
   if(e<=s)continue
   const sh=Math.max(0,Math.min(23,Math.floor((s-from)/3600000)))
   const eh=Math.max(1,Math.min(24,Math.ceil((e-from)/3600000)))
   if(sh<earliestHour)earliestHour=sh
   if(eh>latestHour)latestHour=eh
  }
 }
 if(!(earliestHour<8))return fallback
 const startHour=Math.max(0,Math.floor((earliestHour-1)/2)*2)
 let endHour=Math.min(24,Math.max(startHour+8,Math.ceil((latestHour+1)/2)*2))
 if(latestHour>16)endHour=24
 const total=endHour-startHour
 let marks=[]
 let step=0
 for(const cand of [4,3,2,6]){
  if(total%cand===0&&total/cand>=4&&total/cand<=6){step=cand;break}
 }
 if(step){
  for(let h=startHour;h<=endHour;h+=step)marks.push(pad(h))
 }else{
  const segs=5
  for(let i=0;i<=segs;i++)marks.push(pad(Math.round(startHour+i*total/segs)))
 }
 return {startHour,endHour,marks}
}
function extendSessionPlan(row,addMs,now=Date.now()){
 if(!row||typeof row!=='object')return 0
 const add=Math.max(0,Number(addMs)||0)
 const currentSpent=stats(row,0,now).spent
 row.plan=Math.max(row.plan||0,currentSpent)+add
 if(row.warmupMode&&add>=15*60000)row.warmupMode=false
 return row.plan
}
function formatDurationHuman(min){
 const raw=Number(min)
 if(!Number.isFinite(raw)||raw<=0)return '0 分'
 const n=Math.round(raw)
 if(n<=0)return '0 分'
 if(n<120)return n+' 分'
 const h=Math.floor(n/60),m=n%60
 return m?h+' 小时 '+m+' 分':h+' 小时'
}
function parseIsoDateParts(iso){
 const m=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(iso||'').trim().slice(0,10))
 if(!m)return null
 const y=Number(m[1]),mo=Number(m[2]),d=Number(m[3])
 const dt=new Date(Date.UTC(y,mo-1,d))
 if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d)return null
 return {y,mo,d,utc:dt.getTime()}
}
function formatRelativeDate(isoDate,todayIso=''){
 const target=parseIsoDateParts(isoDate)
 if(!target)return String(isoDate||'').trim()
 const today=parseIsoDateParts(todayIso||todayIsoString())
 if(!today)return target.y+'/'+target.mo+'/'+target.d
 const diff=Math.round((target.utc-today.utc)/D)
 if(diff===0)return '今天'
 if(diff===1)return '明天'
 if(diff===-1)return '昨天'
 if(target.y===today.y)return target.mo+'/'+target.d
 return target.y+'/'+target.mo+'/'+target.d
}
function formatDueTag(isoDate,todayIso=''){
 const target=parseIsoDateParts(isoDate)
 if(!target)return null
 const today=parseIsoDateParts(todayIso||todayIsoString())
 if(!today)return null
 const diff=Math.round((target.utc-today.utc)/D)
 if(diff<0)return {text:'超期 '+Math.abs(diff)+' 天',overdue:true}
 if(diff===0)return {text:'今天截止',overdue:false}
 return {text:'截止 '+formatRelativeDate(isoDate,todayIso),overdue:false}
}
function formatOvertimeLabel(spentMs,planMs){
 const spent=Number(spentMs)||0,plan=Number(planMs)||0
 if(!plan||plan<=0||spent<plan)return '已投入'
 const overMs=spent-plan
 if(Math.floor(overMs/1000)<=0)return '已达预计时间'
 return '已超出 '+fmt(overMs)
}
function normalizeData(raw){
 const d=raw&&typeof raw==='object'?raw:{}
 const c=d.cloud&&typeof d.cloud==='object'?d.cloud:{}
 const provider=['siliconflow','aliyun','deepseek','custom'].includes(c.provider)?c.provider:DEFAULT_CLOUD.provider
 const map={...DEFAULT_CLOUD.modelsByProvider,...(c.modelsByProvider&&typeof c.modelsByProvider==='object'?c.modelsByProvider:{})}
 const model=typeof c.model==='string'?c.model:(map[provider]||'')
 map[provider]=model
 const presets=Array.isArray(d.presets)
  ?d.presets.filter(x=>x&&typeof x.task==='string'&&x.task.trim()).map((x,i)=>({
    id:String(x.id||'p'+(i+1)),
    task:x.task.trim().slice(0,90),
    plan:Math.max(0,Math.min(1440,Number(x.plan)||0)),
    criteria:String(x.criteria||'').trim().slice(0,120)
   }))
  :DEFAULT_PRESETS.map(x=>({...x}))
 const p=d.prefs&&typeof d.prefs==='object'?d.prefs:{}
 const rows=Array.isArray(d.rows)
  ?d.rows.filter(r=>r&&typeof r==='object').map(r=>({...r,privateOnly:Boolean(r.privateOnly),offline:Boolean(r.offline)}))
  :[]
 const hasRows=rows.length>0
 const onboardingDone=typeof p.onboardingDone==='boolean'?p.onboardingDone:hasRows
 const pt=d.partner&&typeof d.partner==='object'?d.partner:{}
 const rawRest=pt.restAllowancePerWeek
 const restAllowancePerWeek=(rawRest!==undefined&&rawRest!==null&&rawRest!==''&&Number.isFinite(Number(rawRest)))
  ?Math.max(0,Math.min(6,Math.round(Number(rawRest))))
  :DEFAULT_PARTNER.restAllowancePerWeek
 const partner={
  enabled:false,
  ...(pt.enabled||pt.legacy?{legacy:true}:{}),
  role:pt.role==='guest'?'guest':'host',
  roomId:typeof pt.roomId==='string'?pt.roomId.trim().slice(0,64):'',
  relayUrl:typeof pt.relayUrl==='string'?pt.relayUrl.trim().replace(/\/+$/,'').slice(0,240):'',
  myNickname:(typeof pt.myNickname==='string'?pt.myNickname.trim().slice(0,24):'')||DEFAULT_PARTNER.myNickname,
  partnerNickname:(typeof pt.partnerNickname==='string'?pt.partnerNickname.trim().slice(0,24):'')||DEFAULT_PARTNER.partnerNickname,
  useSystemProxy:pt.useSystemProxy!==false,
  weeklyHoursTarget:Math.max(1,Math.min(100,Number(pt.weeklyHoursTarget)||DEFAULT_PARTNER.weeklyHoursTarget)),
  weeklyDaysTarget:Math.max(1,Math.min(7,Math.round(Number(pt.weeklyDaysTarget)||DEFAULT_PARTNER.weeklyDaysTarget))),
  restAllowancePerWeek
 }
 const dayDigests={}
 if(d.dayDigests&&typeof d.dayDigests==='object'&&!Array.isArray(d.dayDigests)){
  for(const [k,v] of Object.entries(d.dayDigests)){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(k))continue
   const s=typeof v==='string'?v.trim().slice(0,600):''
   if(s)dayDigests[k]=s
  }
 }
 const restDays={}
 if(d.restDays&&typeof d.restDays==='object'&&!Array.isArray(d.restDays)){
  for(const [k,v] of Object.entries(d.restDays)){
   if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&v)restDays[k]=true
  }
 }
 const live=d.live&&typeof d.live==='object'
  ?{...d.live,privateOnly:Boolean(d.live.privateOnly),offline:Boolean(d.live.offline)}
  :null
 return {
  rows,
  live,
  model:typeof d.model==='string'?d.model:'',
  island:d.island!==false,
  engine:d.engine==='cloud'?'cloud':'local',
  cloud:{
   provider,
   model,
   customUrl:typeof c.customUrl==='string'?c.customUrl:'',
   directDomestic:c.directDomestic!==false,
   modelsByProvider:map
  },
  presets,
  prefs:{
   focus:focusPrefs(p.focus),
   quietEnd:p.quietEnd!==false,
   level2Card:p.level2Card!==false,
   level2Sound:Boolean(p.level2Sound),
   awayPromptMin:Math.max(1,Math.min(60,Number(p.awayPromptMin)||5)),
   diagDetails:p.diagDetails!==false,
   taskDir:typeof p.taskDir==='string'?p.taskDir:'',
   onboardingDone
  },
  partner:pt.protocol===2&&Number.isSafeInteger(pt.pairedAt)&&pt.pairedAt>0&&pt.username&&pt.server
   ?{...partnerV2.pair(pt.username,pt.server,pt.pairedAt),...pt,enabled:pt.enabled===true&&!pt.leaving}
   :partner,
  dayDigests,
  restDays
 }
}
function normalizeTaskStatus(raw){
 const s=String(raw||'').trim().toLowerCase()
 if(s==='in-progress'||s==='in_progress'||s==='doing'||s==='active')return 'in-progress'
 if(s==='paused'||s==='hold'||s==='on-hold')return 'paused'
 if(s==='done'||s==='completed'||s==='finished')return 'done'
 return 'planning'
}
function normalizeTaskLevel(raw){
 const s=String(raw||'').trim().toLowerCase()
 if(s==='goal'||s==='milestone'||s==='action')return s
 return 'action'
}
function normalizeTask(raw){
 const t=raw&&typeof raw==='object'?raw:{}
 const level=normalizeTaskLevel(t.level)
 const horizon=['long','mid','short'].includes(t.horizon)?t.horizon:(level==='goal'?'long':level==='milestone'?'mid':'short')
 return {
  id:String(t.id||''),
  fileName:String(t.fileName||''),
  title:String(t.title||'未命名任务').trim(),
  level,
  horizon,
  parent:String(t.parent||'').replace(/^\[\[|\]\]$/g,'').trim(),
  parentId:String(t.parentId||'').trim(),
  status:normalizeTaskStatus(t.status),
  firstStep:String(t.firstStep||'').trim(),
  criteria:String(t.criteria||'').trim(),
  timeEstimate:Math.max(0,Number(t.timeEstimate)||0),
  timeSpent:Math.max(0,Number(t.timeSpent)||0),
  scheduled:String(t.scheduled||'').trim(),
  due:String(t.due||'').trim(),
  projects:Array.isArray(t.projects)?t.projects.map(x=>String(x||'').trim()).filter(Boolean):[],
  mentalEffort:Math.max(0,Math.min(5,Number(t.mentalEffort)||0)),
  recurrence:String(t.recurrence||'').trim(),
  notes:String(t.notes||''),
  logs:Array.isArray(t.logs)?t.logs:[],
  isLegacy:Boolean(t.isLegacy),
  extraKeys:Array.isArray(t.extraKeys)?t.extraKeys:[]
 }
}
function formatMinutes(min){
 const n=Math.max(0,Math.round(Number(min)||0))
 if(!n)return '0 分'
 if(n<60)return n+' 分'
 const h=Math.floor(n/60),m=n%60
 return m?h+' 小时 '+m+' 分':h+' 小时'
}
function buildTaskTree(tasks,filterStatus='all'){
 const list=(Array.isArray(tasks)?tasks:[]).map(normalizeTask)
 const byId=new Map(),byTitle=new Map()
 for(const t of list){
  const node={task:t,children:[],selfSpentMin:t.timeSpent,totalSpentMin:t.timeSpent,totalEstimateMin:t.timeEstimate,leafTotal:0,leafDone:0,matched:true}
  byId.set(t.id,node)
  if(t.title&&!byTitle.has(t.title.toLowerCase()))byTitle.set(t.title.toLowerCase(),node)
 }
 const roots=[]
 function isAncestor(anc,cur){
  let p=anc
  const seen=new Set()
  while(p&&!seen.has(p)){
   if(p===cur)return true
   seen.add(p)
   p=p._parent||null
  }
  return false
 }
 for(const node of byId.values()){
  const t=node.task
  let parentNode=t.parentId&&byId.has(t.parentId)?byId.get(t.parentId):null
  if(!parentNode&&t.parent)parentNode=byTitle.get(t.parent.toLowerCase())||null
  if(parentNode&&parentNode!==node&&!isAncestor(parentNode,node)){
   node._parent=parentNode
   parentNode.children.push(node)
  }else{
   roots.push(node)
  }
 }
 const statusRank={'in-progress':0,planning:1,paused:2,done:3}
 const levelRank={goal:0,milestone:1,action:2}
 function rollup(node){
  node.children.sort((a,b)=>{
   const sr=(statusRank[a.task.status]??9)-(statusRank[b.task.status]??9)
   if(sr!==0)return sr
   const lr=(levelRank[a.task.level]??9)-(levelRank[b.task.level]??9)
   if(lr!==0)return lr
   if(a.task.scheduled&&b.task.scheduled&&a.task.scheduled!==b.task.scheduled)return a.task.scheduled.localeCompare(b.task.scheduled)
   return a.task.title.localeCompare(b.task.title,'zh-CN')
  })
  let childSpent=0,childEst=0,leafTotal=0,leafDone=0
  for(const ch of node.children){
   rollup(ch)
   childSpent+=ch.totalSpentMin
   childEst+=ch.totalEstimateMin
   if(ch.children.length===0){
    leafTotal+=1
    if(ch.task.status==='done')leafDone+=1
   }else{
    leafTotal+=ch.leafTotal
    leafDone+=ch.leafDone
   }
  }
  node.totalSpentMin=node.selfSpentMin+childSpent
  node.totalEstimateMin=node.children.length?Math.max(node.task.timeEstimate,childEst):node.task.timeEstimate
  node.leafTotal=leafTotal
  node.leafDone=leafDone
 }
 roots.sort((a,b)=>{
  const sr=(statusRank[a.task.status]??9)-(statusRank[b.task.status]??9)
  if(sr!==0)return sr
  const lr=(levelRank[a.task.level]??9)-(levelRank[b.task.level]??9)
  if(lr!==0)return lr
  return a.task.title.localeCompare(b.task.title,'zh-CN')
 })
 for(const r of roots)rollup(r)
 if(!filterStatus||filterStatus==='all'){
  for(const n of byId.values())delete n._parent
  return roots
 }
 function filterNode(node){
  const kids=node.children.map(filterNode).filter(Boolean)
  const hit=node.task.status===filterStatus
  if(!hit&&kids.length===0)return null
  return {...node,children:kids,matched:hit,_parent:undefined}
 }
 return roots.map(filterNode).filter(Boolean)
}
function todayIsoString(now=Date.now()){
 const d=new Date(now)
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
}
function pickTodayFirstSteps(tasks,limit=3,todayIso=''){
 const today=todayIso||todayIsoString()
 const roots=buildTaskTree(tasks,'all')
 const candidates=[]
 function walk(node,ancestors,inProgressChain){
  const t=node.task
  if(t.status==='done'||t.status==='paused')return
  const chainActive=inProgressChain||t.status==='in-progress'
  const activeKids=node.children.filter(c=>c.task.status!=='done'&&c.task.status!=='paused')
  if(t.level==='action'||activeKids.length===0){
   const effort=t.mentalEffort>=1&&t.mentalEffort<=5?t.mentalEffort:3
   let score=0
   if(t.status==='in-progress')score+=40
   else if(chainActive)score+=20
   score+=(6-effort)*7
   if(t.firstStep)score+=18
   if(t.scheduled){
    if(t.scheduled<=today)score+=16
    else {
     const diff=(new Date(t.scheduled+'T00:00:00')-new Date(today+'T00:00:00'))/D
     if(diff<=3)score+=8
    }
   }
   if(t.timeEstimate>0&&t.timeEstimate<=45)score+=6
   candidates.push({
    task:t,
    inProgress:chainActive,
    score,
    effort,
    breadcrumb:ancestors.map(a=>a.title).join(' › '),
    suggestedMin:t.timeEstimate>=5&&t.timeEstimate<=180?t.timeEstimate:25,
    warmupMin:5
   })
  }
  const nextAnc=[...ancestors,t]
  for(const ch of activeKids)walk(ch,nextAnc,chainActive)
 }
 for(const r of roots)walk(r,[],false)
 const activePool=candidates.filter(c=>c.inProgress)
 const pool=activePool.length?activePool:candidates.filter(c=>c.task.firstStep||(c.task.scheduled&&c.task.scheduled<=today))
 pool.sort((a,b)=>{
  if(b.score!==a.score)return b.score-a.score
  if(a.effort!==b.effort)return a.effort-b.effort
  return a.task.title.localeCompare(b.task.title,'zh-CN')
 })
 return pool.slice(0,Math.max(1,limit))
}
function normalizeDecomposeDraft(items,existingGoals=[]){
 const goalMap=new Map((existingGoals||[]).map(g=>[g.id,g.title]))
 const rawList=Array.isArray(items)?items:[]
 const clean=[]
 const tempIds=new Set()
 rawList.forEach((x,i)=>{
  if(!x||typeof x!=='object')return
  const title=String(x.title||'').trim().slice(0,80)
  if(!title)return
  const tempId=String(x.tempId||('d'+(i+1))).trim()
  tempIds.add(tempId)
  const level=normalizeTaskLevel(x.level)
  const horizon=['long','mid','short'].includes(x.horizon)?x.horizon:(level==='goal'?'long':level==='milestone'?'mid':'short')
  clean.push({
   tempId,
   title,
   level,
   horizon,
   parentTempId:String(x.parentTempId||'').trim(),
   parentId:String(x.parentId||'').trim(),
   timeEstimate:Math.max(0,Math.min(10080,Number(x.timeEstimate)||0)),
   firstStep:String(x.firstStep||'').trim().slice(0,120),
   criteria:String(x.criteria||'').trim().slice(0,120),
   mentalEffort:Math.max(1,Math.min(5,Number(x.mentalEffort)||2)),
   scheduled:String(x.scheduled||'').trim().slice(0,10),
   due:String(x.due||'').trim().slice(0,10)
  })
 })
 const byTemp=new Map(clean.map(x=>[x.tempId,x]))
 return clean.map(item=>{
  let pTemp=item.parentTempId&&item.parentTempId!==item.tempId&&byTemp.has(item.parentTempId)?item.parentTempId:''
  let pId=!pTemp&&item.parentId&&goalMap.has(item.parentId)?item.parentId:''
  let depth=0
  let cur=pTemp?byTemp.get(pTemp):null
  let rootAnc=item
  const seen=new Set([item.tempId])
  while(cur&&!seen.has(cur.tempId)&&depth<2){
   depth++;seen.add(cur.tempId);rootAnc=cur
   cur=cur.parentTempId&&byTemp.has(cur.parentTempId)?byTemp.get(cur.parentTempId):null
  }
  if(pTemp&&rootAnc.parentId&&goalMap.has(rootAnc.parentId))depth=Math.min(2,depth+1)
  else if(!pTemp&&pId)depth=Math.min(2,item.level==='action'?2:1)
  const parentLabel=pTemp?byTemp.get(pTemp).title:(pId?goalMap.get(pId)+'（已有）':'')
  return {...item,parentTempId:pTemp,parentId:pId,depth,parentLabel}
 })
}
function shortModelName(name){
 if(!name)return ''
 const parts=String(name).split('/')
 const base=parts[parts.length-1].replace(/:latest$/i,'').replace(/-q4_K_M$/i,'').replace(/-q8_0$/i,'')
 return base.length>20?base.slice(0,19)+'…':base
}
function isEngineReady(data,localModels,keys){
 if(!data)return false
 if(data.engine==='cloud'){
  const c=data.cloud||DEFAULT_CLOUD
  const hasKey=Boolean(keys&&keys[c.provider]&&keys[c.provider].hasKey)
  const hasModel=Boolean((c.model||'').trim())
  const hasUrl=c.provider!=='custom'||Boolean((c.customUrl||'').trim())
  return hasKey&&hasModel&&hasUrl
 }
 return Array.isArray(localModels)&&localModels.length>0&&localModels.includes(data.model)
}
function providerShortName(id,presets){
 const hit=Array.isArray(presets)&&presets.find(p=>p.id===id)
 if(hit)return hit.name.split(' ')[0].split('（')[0]
 return ({siliconflow:'硅基流动',aliyun:'阿里云百炼',deepseek:'DeepSeek',custom:'自定义云端'})[id]||'云端'
}
function engineBadge(data,localModels,keys,presets){
 const ready=isEngineReady(data,localModels,keys)
 if(data.engine==='cloud'){
  const p=providerShortName(data.cloud.provider,presets)
  return ready
   ?{ready:true,text:'云端 · '+p+(data.cloud.directDomestic?' 直连':''),short:p+' · '+shortModelName(data.cloud.model)}
   :{ready:false,text:'云端待配置',short:p+' · 未配置密钥'}
 }
 return ready
  ?{ready:true,text:'本地 · '+shortModelName(data.model),short:shortModelName(data.model)}
  :{ready:false,text:'本地未就绪',short:'未检测到本地模型'}
}
function isoFromDayMs(ms){
 const t=typeof ms==='number'&&Number.isFinite(ms)?ms:Date.now()
 return todayIsoString(day(t))
}
const bjDate=ms=>new Date(ms+28800000).toISOString().slice(0,10)
const bjStart=date=>Date.parse(date+'T00:00:00+08:00')
function safeSharedText(value,max=120){
 if(typeof value!=='string'||value.length>max||/[\x00-\x1f\x7f-\x9f\\]|[a-z]:\/|(?:^|\s)\/[^/]+\/|file:|sk-|bearer\s|api[-_ ]?key|-----BEGIN|[a-z0-9_-]{32,}|(?:password|token|密钥|密码)\s*[:=：]/i.test(value))return ''
 return value.trim()
}
// Offline rows use an estimated time of day. Enrollment still requires the row to have
// been manually logged after pairing and the chosen Beijing date to be in scope.
function afterPair(r,pairedAt){
 if(!Number.isFinite(r.start)||!Number.isSafeInteger(pairedAt)||pairedAt<=0)return false
 if(r.offline===true&&Number.isFinite(r.recordedAt))return r.recordedAt>=pairedAt&&r.start>=bjStart(bjDate(pairedAt))
 return r.start>=pairedAt
}
function visibleParts(rows,date,pairedAt){
 const from=bjStart(date),to=from+D
 const parts=[]
 if(!Number.isSafeInteger(pairedAt)||pairedAt<=0||!Number.isFinite(from))return parts
 for(const r of rows){
  if(r.privateOnly!==false||!Number.isFinite(r.end)||!afterPair(r,pairedAt)||r.start>=to||r.end<=from)continue
  const {spent}=stats(r,from,to)
  if(Number.isFinite(spent)&&spent>=30000)parts.push({id:r.id,title:safeSharedText(r.task,90),minutes:Math.round(spent/60000)})
 }
 return parts
}
function buildPartnerDayPayload(rows,date,pairedAt,card={}){
 const parts=card.hidden?[]:visibleParts(rows,date,pairedAt)
 const count=parts.length,minutes=parts.reduce((sum,x)=>sum+x.minutes,0)
 const published=count>0&&card.published===true
 const selected=published&&Array.isArray(card.titles)?card.titles:[]
 const titles=[...new Set(parts.map(x=>x.title).filter(t=>t&&selected.includes(t)))].slice(0,3)
 return {count,minutes,published,titles,message:published?safeSharedText(card.message):'',restDay:!card.hidden&&!count&&card.restDay===true}
}

function partnerRequestId(){
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
}
const partnerV2=(()=>{
 const kinds=['很棒','辛苦啦','明天继续']
 const pair=(username,server,pairedAt)=>({protocol:2,username,server,pairedAt,enabled:true,presence:false,tracked:{},cards:{},queue:{},responses:{}})
 const relevant=(p,rows)=>rows.filter(r=>Object.hasOwn(p.tracked,r.id))
 const track=(p,r)=>{if(p.enabled&&afterPair(r,p.pairedAt))p.tracked[r.id]=(p.tracked[r.id]||0)+1}
 const presence=(p,r)=>p.enabled&&p.presence===true&&r?.privateOnly===false&&r.start>=p.pairedAt&&Object.hasOwn(p.tracked,r.id)?(r.paused?'paused':'running'):''
 const day=(p,rows,date)=>buildPartnerDayPayload(relevant(p,rows),date,p.pairedAt,p.cards[date])
 const choices=(p,rows,date)=>[...new Set(visibleParts(relevant(p,rows),date,p.pairedAt).map(x=>x.title).filter(Boolean))]
 function change(p,date,patch,withdraw=false){
  p.cards[date]={...p.cards[date],...patch}
  p.queue[date]={requestId:partnerRequestId(),withdraw:withdraw||!!p.queue[date]?.withdraw}
 }
 function reconcile(p,rows,now){
  if(!p.enabled)return
  const first=bjDate(now-29*D),today=bjDate(now)
  for(const map of [p.cards,p.queue,p.responses]){
   for(const date of Object.keys(map))if(date<first||date>today)delete map[date]
  }
  const tracked=relevant(p,rows).filter(r=>r.end>bjStart(first))
  for(let i=0;i<30;i++){
   const date=bjDate(now-i*D)
   if(date<bjDate(p.pairedAt))break
   const card=p.cards[date]||{}
   const parts=visibleParts(tracked,date,p.pairedAt)
   const sources=parts.map(x=>JSON.stringify([x.id,p.tracked[x.id],x.minutes])).sort()
   const old=card.sources||[]
   if(JSON.stringify(old)===JSON.stringify(sources))continue
   const retract=old.some(key=>!sources.includes(key))
   const next={sources}
   if(parts.length)next.restDay=false
   if(retract)Object.assign(next,{published:!!parts.length&&card.published===true,message:'',titles:[]})
   if(card.hidden)card.sources=sources
   else change(p,date,next,retract||!!card.restDay)
  }
 }
 function snapshot(raw,now){
  if(!Number.isSafeInteger(raw?.pairedAt)||raw.pairedAt<=0)throw Error('配对信息无效')
  function member(m){
   const days={}
   for(const [date,d] of Object.entries(m.days)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<bjDate(now-29*D)||date>bjDate(now))continue
    if(![d.revision,d.minutes,d.count].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('日报格式无效')
    const published=d.published===true&&d.count>0
    days[date]={revision:d.revision,count:d.count,minutes:d.minutes,published,restDay:d.restDay===true&&!d.count,
     titles:published&&Array.isArray(d.titles)?d.titles.slice(0,3).map(t=>safeSharedText(t,90)).filter(Boolean):[],
     message:published?safeSharedText(d.message):'',
     reaction:published&&kinds.includes(d.reaction?.kind)?{kind:d.reaction.kind,message:safeSharedText(d.reaction.message)}:null}
   }
   return {nickname:safeSharedText(m.nickname,24),days,presence:['running','paused'].includes(m.presence)?m.presence:''}
  }
  return {me:member(raw.me),peer:member(raw.peer),pairedAt:raw.pairedAt}
 }
 return {pair,track,presence,day,change,reconcile,snapshot,kinds,choices}
})()
function normalizeWeekDaysInput(input){
 if(Array.isArray(input)){
  return input.filter(x=>x&&typeof x==='object').map((x,idx)=>({
   date:typeof x.date==='string'?x.date.trim():String(idx),
   totalMinutes:Math.max(0,Number(x.totalMinutes)||0),
   segmentsCount:Math.max(0,Number(x.segmentsCount)||0),
   restDay:Boolean(x.restDay)
  }))
 }
 if(input&&typeof input==='object'){
  return Object.entries(input).map(([k,v])=>({
   date:String((v&&v.date)||k).trim(),
   totalMinutes:Math.max(0,Number(v&&v.totalMinutes)||0),
   segmentsCount:Math.max(0,Number(v&&v.segmentsCount)||0),
   restDay:Boolean(v&&v.restDay)
  })).sort((a,b)=>a.date.localeCompare(b.date))
 }
 return []
}
function computeSharedMilestone(myWeekDays,partnerWeekDays,opts){
 const o=opts&&typeof opts==='object'?opts:{}
 const targetHours=Math.max(1,Number(o.weeklyHoursTarget)||DEFAULT_PARTNER.weeklyHoursTarget)
 const targetDays=Math.max(1,Math.min(7,Math.round(Number(o.weeklyDaysTarget)||DEFAULT_PARTNER.weeklyDaysTarget)))
 const rawAllow=o.restAllowancePerWeek
 const restAllowancePerWeek=(rawAllow!==undefined&&rawAllow!==null&&rawAllow!==''&&Number.isFinite(Number(rawAllow)))
  ?Math.max(0,Math.min(6,Math.round(Number(rawAllow))))
  :DEFAULT_PARTNER.restAllowancePerWeek
 const myList=normalizeWeekDaysInput(myWeekDays)
 const partnerList=normalizeWeekDaysInput(partnerWeekDays)
 const isActive=d=>Boolean(d&&(d.totalMinutes>=5||d.segmentsCount>0))
 let myTotalMin=0,partnerTotalMin=0,myActiveDays=0,partnerActiveDays=0
 for(const d of myList){myTotalMin+=d.totalMinutes;if(isActive(d))myActiveDays++}
 for(const d of partnerList){partnerTotalMin+=d.totalMinutes;if(isActive(d))partnerActiveDays++}
 const combinedMin=myTotalMin+partnerTotalMin
 const combinedHours=Math.round((combinedMin/60)*10)/10
 const hoursPct=Math.max(0,Math.min(100,Math.round((combinedMin/(targetHours*60))*100)))
 const myByDate=new Map(myList.map(d=>[d.date,d]))
 const partnerByDate=new Map(partnerList.map(d=>[d.date,d]))
 const allDates=[...new Set([...myList.map(d=>d.date),...partnerList.map(d=>d.date)])].sort((a,b)=>a.localeCompare(b))
 const timeline=allDates.map(date=>{
  const m=myByDate.get(date)||null
  const p=partnerByDate.get(date)||null
  return {date,myActive:isActive(m),partnerActive:isActive(p),restDay:Boolean((m&&m.restDay)||(p&&p.restDay))}
 })
 let startIdx=timeline.length-1
 if(startIdx>=0&&!timeline[startIdx].myActive&&!timeline[startIdx].partnerActive){
  startIdx--
 }
 let sharedStreakDays=0,restDaysProtected=0,pendingRest=0
 for(let i=startIdx;i>=0;i--){
  const item=timeline[i]
  if(item.myActive&&item.partnerActive){
   if(pendingRest>0){restDaysProtected+=pendingRest;pendingRest=0}
   sharedStreakDays++
  }else{
   if(restDaysProtected+pendingRest<restAllowancePerWeek){
    pendingRest++
   }else{
    break
   }
  }
 }
 return {
  combinedHours,
  targetHours,
  hoursPct,
  myTotalMin,
  partnerTotalMin,
  myActiveDays,
  partnerActiveDays,
  targetDays,
  sharedStreakDays,
  restDaysProtected,
  restAllowancePerWeek
 }
}
function createOfflineRow(opts={}){
 const o=opts&&typeof opts==='object'?opts:{}
 const mins=Math.max(1,Math.min(1439,Math.round(Number(o.minutes)||0)||1))
 const dur=mins*60000
 const baseMs=typeof o.dateMs==='number'&&Number.isFinite(o.dateMs)?o.dateMs:Date.now()
 const d0=day(baseMs)
 const d1=shift(d0,1)
 const maxEnd=d1-1000
 let start,end
 if(d0===day(Date.now())){
  const now=Math.min(Date.now(),maxEnd)
  if(now-dur>=d0){
   end=now
   start=end-dur
  }else{
   start=d0
   end=d0+dur
  }
 }else if(baseMs>d0&&baseMs+dur<=maxEnd){
  start=baseMs
  end=baseMs+dur
 }else{
  const prefStart=d0+14*3600000
  if(prefStart+dur<=maxEnd){
   start=prefStart
   end=start+dur
  }else{
   end=maxEnd
   start=Math.max(d0,end-dur)
  }
 }
 return {
  id:'off_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),
  task:String(o.task||'').trim().slice(0,90)||'离线学习',
  plan:dur,
  criteria:String(o.criteria||'').trim().slice(0,120),
  start,
  end,
  last:end,
  paused:false,
  spans:[[start,end,'work']],
  events:[],
  apps:{},
  segments:[],
  note:String(o.note||'').trim().slice(0,240),
  result:'已完成',
  includeIdle:true,
  over:false,
  taskId:'',
  warmupMin:0,
  warmupNotified:false,
  taskLogged:false,
  taskLoggedMin:0,
  offline:true,
  privateOnly:Boolean(o.privateOnly)
 }
}
if(typeof module!=='undefined')module.exports={
 focusPrefs,focusChoices,focusProgress,focusClock,
 startRow,advance,stats,breakTime,period,shift,day,decision,shouldEscalate,reminderRule,reminderTrace,recordActivity,appBreakdown,
 splitDiversion,applyIdleAttribution,insight,diagnoseDay,fmt,normalizeData,isEngineReady,engineBadge,shortModelName,
 normalizeTaskStatus,normalizeTaskLevel,normalizeTask,formatMinutes,buildTaskTree,todayIsoString,pickTodayFirstSteps,normalizeDecomposeDraft,
 mergeSemanticSegments,activeTimeWindow,extendSessionPlan,formatDurationHuman,formatRelativeDate,formatDueTag,formatOvertimeLabel,
 isoFromDayMs,partnerV2,buildPartnerDayPayload,computeSharedMilestone,createOfflineRow,
 TASK_LEVEL_LABELS,TASK_STATUS_LABELS,
 DEFAULT_CLOUD,DEFAULT_PRESETS,DEFAULT_PREFS,DEFAULT_PARTNER
}
