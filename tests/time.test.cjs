const test=require('node:test'), assert=require('node:assert/strict')
const {startRow,advance,stats,period,shift,day,decision,insight,fmt,normalizeData,isEngineReady,engineBadge,shortModelName}=require('../ui/core.js')
const t=+new Date(2026,11,25,23,55),m=60000
test('暂停时间排除，重复时刻和回拨不重复累计',()=>{
 const r=startRow('访谈',10*m,t)
 advance(r,t+m,false);r.paused=true;advance(r,t+2*m,false)
 r.paused=false;r.last=t+3*m;advance(r,t+4*m,false);advance(r,t+4*m,false);advance(r,t+3*m,false)
 assert.equal(stats(r).spent,2*m);assert.equal(r.spans.length,2)
})
test('跨午夜按自然日拆分，预计归开始日，完成归结束日',()=>{
 const r=startRow('访谈',10*m,t)
 advance(r,t+8*m,false);r.end=t+8*m;r.result='已完成'
 const p=period([r],day(t),shift(t,1)),q=period([r],shift(t,1),shift(t,2))
 assert.equal(p.spent,5*m);assert.equal(q.spent,3*m)
 assert.equal(q.groups[0].finished,1);assert.equal(q.groups[0].plan,0)
 assert.equal(p.groups[0].plan,10*m)
})
test('无输入独立记录，可在复盘排除',()=>{
 const r=startRow('阅读',0,t)
 advance(r,t+m,false);advance(r,t+4*m,true)
 assert.equal(stats(r).spent,4*m);r.includeIdle=false
 assert.deepEqual(stats(r),{spent:m,total:4*m,idle:3*m})
})
test('同名任务汇总，暂停后不同时间段分开',()=>{
 const rows=['读书','写作','读书'].map((name,i)=>{let r=startRow(name,0,t+i*m);advance(r,r.start+m,false);return r})
 const p=period(rows,day(t),shift(t,1))
 assert.equal(p.groups.length,2);assert.equal(p.groups[0].spent,2*m)
})
test('需连续两次偏离，不确定与失败不累计，冷却三分钟',()=>{
 const v={cool:0,streak:0};let a=0
 for(const k of ['away','unknown','away','error','away'])assert.equal(decision(v,k,t+a++),false)
 assert.equal(decision(v,'away',t+100),true)
 assert.equal(decision(v,'away',t+m),false);assert.equal(decision(v,'away',t+2*m),false)
 assert.equal(decision(v,'away',t+3*m+100),true)
})
test('纠正后连续偏离不再提醒，恢复相关后允许再提醒',()=>{
 const v={cool:0,streak:2,dismissed:true}
 assert.equal(decision(v,'away',t),false);decision(v,'related',t+m)
 assert.equal(decision(v,'away',t+2*m),false);assert.equal(decision(v,'away',t+3*m),true)
})
test('超时不截断，未设置计划不推断效率',()=>{
 const r=startRow('阅读',m,t);advance(r,t+5*m,false)
 assert.match(insight(r),/多用/);r.plan=0;assert.match(insight(r),/没有预设/);assert.equal(fmt(stats(r).spent,true),'00:05:00')
})
test('旧版 sessions.json 无损升级并默认启用国内直连',()=>{
 const old={rows:[startRow('写论文',25*m,t)],live:null,model:'qwen3.5:2b-q4_K_M',island:true}
 const d=normalizeData(old)
 assert.equal(d.rows.length,1)
 assert.equal(d.engine,'local')
 assert.equal(d.cloud.provider,'siliconflow')
 assert.equal(d.cloud.directDomestic,true)
 assert.equal(d.cloud.model,'Qwen/Qwen3.5-4B')
})
test('双引擎就绪校验与状态徽章区分本地和云端直连',()=>{
 const d=normalizeData({model:'qwen3.5:2b-q4_K_M',engine:'local'})
 const locals=['qwen3.5:2b-q4_K_M']
 const keys={siliconflow:{hasKey:true,mask:'sk-a••••9f2c'},custom:{hasKey:true,mask:'sk-b••••1111'}}
 assert.equal(isEngineReady(d,locals,keys),true)
 assert.equal(shortModelName('qwen3.5:2b-q4_K_M'),'qwen3.5:2b')
 assert.match(engineBadge(d,locals,keys).text,/本地 · qwen3.5:2b/)
 d.engine='cloud'
 assert.equal(isEngineReady(d,[],keys),true)
 assert.match(engineBadge(d,[],keys).text,/云端 · 硅基流动 直连/)
 d.cloud.provider='custom';d.cloud.model='gpt-4o-mini';d.cloud.customUrl=''
 assert.equal(isEngineReady(d,[],keys),false)
 d.cloud.customUrl='https://api.example.com/v1/'
 assert.equal(isEngineReady(d,[],keys),true)
})
