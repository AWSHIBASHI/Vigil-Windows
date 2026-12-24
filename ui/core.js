'use strict'
const D=86400000, pad=n=>String(n).padStart(2,'0')
const DEFAULT_CLOUD={provider:'siliconflow',model:'Qwen/Qwen3-VL-8B-Instruct',customUrl:'',directDomestic:true,modelsByProvider:{siliconflow:'Qwen/Qwen3-VL-8B-Instruct',aliyun:'qwen3.7-flash',deepseek:'deepseek-flash',custom:''}}
const DEFAULT_PRESETS=[
 {id:'p1',task:'阅读专业文献',plan:30,criteria:'精读核心章节并整理 3 条笔记'},
 {id:'p2',task:'撰写论文 / 报告',plan:45,criteria:'完成当前小节初稿'},
 {id:'p3',task:'整理实验与数据',plan:25,criteria:''}
]
const DEFAULT_PREFS={quietEnd:true,level2Card:true,level2Sound:false,awayPromptMin:5}
function day(t){return new Date(t).setHours(0,0,0,0)}
function shift(t,n){let a=new Date(t);a.setDate(a.getDate()+n);return day(a)}
function fmt(t,seconds=false){
 const n=Math.max(0,Math.floor(t/1000))
 if(seconds)return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad).join(':')
 return n<60?n+' 秒':(n>=3600?Math.floor(n/3600)+' 小时 ':'')+Math.floor(n/60)%60+' 分'+(n<3600&&n%60?' '+n%60+' 秒':'')
}
function hm(t){const a=new Date(t);return pad(a.getHours())+':'+pad(a.getMinutes())}
function startRow(task,plan,t,criteria=''){
 return {id:String(t),task,plan,criteria:String(criteria||'').trim(),start:t,last:t,paused:false,spans:[],events:[],apps:{},segments:[],note:'',result:'',includeIdle:true,over:false}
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
 const buckets=[
  {key:'night',label:'深夜 00–06',alerts:0,awayMs:0},
  {key:'morning',label:'上午 06–12',alerts:0,awayMs:0},
  {key:'afternoon',label:'下午 12–18',alerts:0,awayMs:0},
  {key:'evening',label:'晚间 18–24',alerts:0,awayMs:0}
 ]
 const idxOf=t=>Math.min(3,Math.floor(new Date(t).getHours()/6))
 for(const r of entries){
  if(r.end&&r.plan){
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
 return {over,under,buckets}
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
 return {
  rows:Array.isArray(d.rows)?d.rows:[],
  live:d.live||null,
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
   quietEnd:p.quietEnd!==false,
   level2Card:p.level2Card!==false,
   level2Sound:Boolean(p.level2Sound),
   awayPromptMin:Math.max(1,Math.min(60,Number(p.awayPromptMin)||5))
  }
 }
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
if(typeof module!=='undefined')module.exports={
 startRow,advance,stats,breakTime,period,shift,day,decision,shouldEscalate,recordActivity,appBreakdown,
 splitDiversion,applyIdleAttribution,insight,diagnoseDay,fmt,normalizeData,isEngineReady,engineBadge,shortModelName,
 DEFAULT_CLOUD,DEFAULT_PRESETS,DEFAULT_PREFS
}
