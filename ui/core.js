'use strict'
const D=86400000, pad=n=>String(n).padStart(2,'0')
const DEFAULT_CLOUD={provider:'siliconflow',model:'Qwen/Qwen3.5-4B',customUrl:'',directDomestic:true,modelsByProvider:{siliconflow:'Qwen/Qwen3.5-4B',aliyun:'qwen3.7-flash',deepseek:'deepseek-flash',custom:''}}
function day(t){return new Date(t).setHours(0,0,0,0)}
function shift(t,n){let a=new Date(t);a.setDate(a.getDate()+n);return day(a)}
function fmt(t,seconds=false){
 const n=Math.max(0,Math.floor(t/1000))
 if(seconds)return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad).join(':')
 return n<60?n+' 秒':(n>=3600?Math.floor(n/3600)+' 小时 ':'')+Math.floor(n/60)%60+' 分'+(n<3600&&n%60?' '+n%60+' 秒':'')
}
function hm(t){const a=new Date(t);return pad(a.getHours())+':'+pad(a.getMinutes())}
function startRow(task,plan,t){
 return {id:String(t),task,plan,start:t,last:t,paused:false,spans:[],events:[],note:'',result:'',includeIdle:true,over:false}
}
function advance(r,t,idle){
 if(!r||r.paused||t<=r.last)return
 const tail=r.spans.at(-1),type=idle?'idle':'work'
 if(tail&&tail[1]===r.last&&tail[2]===type)tail[1]=t
 else r.spans.push([r.last,t,type])
 r.last=t
}
function stats(r,from=-Infinity,to=Infinity){
 let total=0,idle=0
 for(const [a,b,k] of r.spans){
  const d=Math.max(0,Math.min(b,to)-Math.max(a,from))
  total+=d;if(k==='idle')idle+=d
 }
 return {total,idle,spent:total-(r.includeIdle?0:idle)}
}
function period(rows,from,to){
 const entries=[],groups=new Map()
 let spent=0,idle=0
 for(const r of rows){
  const s=stats(r,from,to)
  if(!s.total&&(r.start<from||r.start>=to))continue
  entries.push(r);spent+=s.spent;idle+=s.idle
  if(!groups.has(r.task))groups.set(r.task,{task:r.task,spent:0,count:0,finished:0,plan:0})
  const g=groups.get(r.task)
  g.count++;g.spent+=s.spent
  if(r.result==='已完成'&&r.end>=from&&r.end<to)g.finished++
  if(r.start>=from)g.plan+=r.plan
 }
 return {entries,groups:[...groups.values()].sort((a,b)=>b.spent-a.spent),spent,idle}
}
function decision(v,level,t){
 if(level!=='away'){
  v.streak=0
  if(level==='related')v.dismissed=false
  return false
 }
 v.streak++
 if(v.streak<2||v.dismissed||t<v.cool)return false
 v.cool=t+180000;v.streak=0;return true
}
function insight(r){
 const s=stats(r).spent
 if(!r.plan)return '这次没有预设时长。哪些步骤最值得下次留时间？'
 const diff=s-r.plan
 if(diff>r.plan*.2)return '比预计多用 '+fmt(diff)+'。主要是低估了工作量，还是探索了新的方向？'
 if(diff< -r.plan*.2)return '比预计少用 '+fmt(-diff)+'。需要再检查一遍，还是已经达到了预期？'
 return '用时接近预期。这次最有帮助的做法是什么？'
}
function normalizeData(raw){
 const d=raw&&typeof raw==='object'?raw:{}
 const c=d.cloud&&typeof d.cloud==='object'?d.cloud:{}
 const provider=['siliconflow','aliyun','deepseek','custom'].includes(c.provider)?c.provider:DEFAULT_CLOUD.provider
 const map={...DEFAULT_CLOUD.modelsByProvider,...(c.modelsByProvider&&typeof c.modelsByProvider==='object'?c.modelsByProvider:{})}
 const model=typeof c.model==='string'?c.model:(map[provider]||'')
 map[provider]=model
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
if(typeof module!=='undefined')module.exports={startRow,advance,stats,period,shift,day,decision,insight,fmt,normalizeData,isEngineReady,engineBadge,shortModelName,DEFAULT_CLOUD}
