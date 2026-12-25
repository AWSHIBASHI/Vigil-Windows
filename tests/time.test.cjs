const test=require('node:test'), assert=require('node:assert/strict')
const {
 startRow,advance,stats,breakTime,period,shift,day,decision,shouldEscalate,recordActivity,appBreakdown,
 splitDiversion,applyIdleAttribution,insight,diagnoseDay,fmt,normalizeData,isEngineReady,engineBadge,shortModelName,
 buildTaskTree,pickTodayFirstSteps,normalizeDecomposeDraft,formatMinutes,normalizeTaskStatus
}=require('../ui/core.js')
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
test('超时不截断，未设置计划不推断效率，有完成标准时对照标准提问',()=>{
 const r=startRow('阅读',m,t);advance(r,t+5*m,false)
 assert.match(insight(r),/多用/);r.plan=0;assert.match(insight(r),/未预设时长/);assert.equal(fmt(stats(r).spent,true),'00:05:00')
 r.plan=25*m;r.criteria='读完引言并摘 3 条笔记'
 assert.match(insight(r),/读完引言并摘 3 条笔记/)
})
test('旧版 sessions.json 无损升级，带默认预设、静默归档与国内直连',()=>{
 const old={rows:[startRow('写论文',25*m,t)],live:null,model:'qwen3.5:2b-q4_K_M',island:true}
 const d=normalizeData(old)
 assert.equal(d.rows.length,1)
 assert.equal(d.engine,'local')
 assert.equal(d.cloud.provider,'siliconflow')
 assert.equal(d.cloud.directDomestic,true)
 assert.equal(d.presets.length,3)
 assert.equal(d.prefs.quietEnd,true)
 assert.equal(d.prefs.level2Card,true)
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
test('专注内前台应用构成与语义活动片段自动合并',()=>{
 const r=startRow('写论文',25*m,t)
 advance(r,t+10*m,false,'Zotero')
 advance(r,t+15*m,false,'Word')
 advance(r,t+17*m,true,'Word')
 const apps=appBreakdown(r)
 assert.equal(apps[0].name,'Zotero');assert.equal(apps[0].ms,10*m)
 assert.equal(apps[1].name,'Word');assert.equal(apps[1].ms,5*m)
 recordActivity(r,t+m,'related','阅读文献')
 recordActivity(r,t+2*m,'related','阅读文献')
 recordActivity(r,t+5*m,'away','看商品页')
 assert.equal(r.segments.length,2)
 assert.equal(r.segments[0].hits,2)
 assert.equal(r.segments[1].activity,'看商品页')
})
test('提醒分流拆段：一毫秒不重复不丢失',()=>{
 const r=startRow('写论文',30*m,t)
 advance(r,t+15*m,false,'Word')
 const {archived,next}=splitDiversion(r,'临时填表',20*m,'',t+10*m,t+15*m)
 assert.equal(stats(archived).spent,10*m)
 assert.equal(stats(next).spent,5*m)
 assert.equal(archived.end,t+10*m)
 assert.equal(next.start,t+10*m)
})
test('无输入回归归因：思考计入专注，离开/刷手机排除专注',()=>{
 const r=startRow('读文献',30*m,t)
 advance(r,t+5*m,false,'Zotero')
 advance(r,t+15*m,true)
 applyIdleAttribution(r,t+5*m,t+15*m,'break')
 assert.equal(stats(r).spent,5*m)
 assert.equal(breakTime(r),10*m)
 const r2=startRow('读文献',30*m,t)
 advance(r2,t+5*m,false,'Zotero')
 advance(r2,t+15*m,true)
 applyIdleAttribution(r2,t+5*m,t+15*m,'work')
 assert.equal(stats(r2).spent,15*m)
 assert.equal(stats(r2).idle,0)
})
test('持续偏离 5 分钟触发第 2 级温和递进，每段最多一次，恢复相关后重置',()=>{
 const v={cool:0,streak:0}
 assert.equal(decision(v,'away',t),false)
 assert.equal(decision(v,'away',t+30000),true)
 assert.equal(shouldEscalate(v,'away',t+200000,300000),false)
 assert.equal(shouldEscalate(v,'away',t+340000,300000),true)
 assert.equal(shouldEscalate(v,'away',t+400000,300000),false)
 decision(v,'related',t+450000)
 assert.equal(v.level1At,0);assert.equal(v.escalated,false)
})
test('每日复盘诊断：识别超时发散、过短任务与偏离高发时段',()=>{
 const base=+new Date(2026,11,25,9,0)
 const r1=startRow('写引言',20*m,base,'完成初稿');advance(r1,base+35*m,false);r1.end=base+35*m
 r1.events.push({at:base+15*m,kind:'alert'})
 const r2=startRow('查资料',30*m,base+60*m);advance(r2,base+70*m,false);r2.end=base+70*m
 const d=diagnoseDay([r1,r2],day(base),shift(base,1))
 assert.equal(d.over.length,1);assert.equal(d.over[0].task,'写引言')
 assert.equal(d.under.length,1);assert.equal(d.under[0].task,'查资料')
 assert.equal(d.buckets[1].alerts,1)
})
test('3层任务树构建与双轨进度向上汇总，且不自动改变父节点状态',()=>{
 const list=[
  {id:'g1',title:'申博',level:'goal',status:'in-progress',timeEstimate:600,timeSpent:15},
  {id:'m1',title:'撰写 Paper3',level:'milestone',parentId:'g1',status:'in-progress',timeEstimate:200,timeSpent:20},
  {id:'a1',title:'文献清单',level:'action',parentId:'m1',status:'done',timeEstimate:45,timeSpent:45},
  {id:'a2',title:'精读眼动文献',level:'action',parentId:'m1',status:'in-progress',timeEstimate:90,timeSpent:35},
  {id:'a3',title:'梳理引言大纲',level:'action',parent:'撰写 Paper3',status:'open',timeEstimate:30,timeSpent:0}
 ]
 const roots=buildTaskTree(list,'all')
 assert.equal(roots.length,1)
 const g=roots[0],mNode=g.children[0]
 assert.equal(g.totalSpentMin,115)
 assert.equal(mNode.totalSpentMin,100)
 assert.equal(g.leafDone,1);assert.equal(g.leafTotal,3)
 assert.equal(mNode.leafDone,1);assert.equal(mNode.leafTotal,3)
 assert.equal(g.task.status,'in-progress')
 assert.equal(normalizeTaskStatus('open'),'planning')
 assert.equal(formatMinutes(115),'1 小时 55 分')
 const doneOnly=buildTaskTree(list,'done')
 assert.equal(doneOnly.length,1)
 assert.equal(doneOnly[0].children[0].children.length,1)
 assert.equal(doneOnly[0].children[0].children[0].task.id,'a1')
})
test('今日第一步最多挑3条进行中低负荷微行动，排除已完成和搁置分支',()=>{
 const list=[
  {id:'g1',title:'申博',level:'goal',status:'in-progress'},
  {id:'g2',title:'搁置项目',level:'goal',status:'paused'},
  {id:'a_paused_child',title:'搁置下的行动',level:'action',parentId:'g2',status:'in-progress',mentalEffort:1,firstStep:'动一下'},
  {id:'a_done',title:'已完成项',level:'action',parentId:'g1',status:'done',mentalEffort:1,firstStep:'已完成'},
  {id:'a_heavy',title:'高负荷难题',level:'action',parentId:'g1',status:'in-progress',mentalEffort:5,timeEstimate:90},
  {id:'a_light1',title:'轻起步一',level:'action',parentId:'g1',status:'in-progress',mentalEffort:1,firstStep:'先读两段',scheduled:'2026-12-25',timeEstimate:20},
  {id:'a_light2',title:'轻起步二',level:'action',parentId:'g1',status:'in-progress',mentalEffort:2,firstStep:'列3个词',scheduled:'2026-12-26',timeEstimate:30},
  {id:'a_light3',title:'轻起步三',level:'action',parentId:'g1',status:'planning',mentalEffort:2,firstStep:'建文件夹',timeEstimate:15}
 ]
 const picks=pickTodayFirstSteps(list,3,'2026-12-25')
 assert.equal(picks.length,3)
 assert.equal(picks[0].task.id,'a_light1')
 assert.equal(picks[0].breadcrumb,'申博')
 assert.equal(picks[0].warmupMin,5)
 assert.equal(picks.some(p=>p.task.id==='a_paused_child'||p.task.id==='a_done'),false)
})
test('AI拆解草稿规范化：计算缩进深度、过滤空标题与修正无效引用',()=>{
 const goals=[{id:'g_exist',title:'申博'}]
 const raw=[
  {tempId:'',title:'   ',level:'action'},
  {tempId:'m1',title:'推进Paper3',level:'milestone',parentId:'g_exist',timeEstimate:300,mentalEffort:9},
  {tempId:'a1',title:'筛5篇文献',level:'action',parentTempId:'m1',timeEstimate:30,firstStep:'打开Zotero',mentalEffort:2},
  {tempId:'a2',title:'孤儿节点',level:'weird',parentTempId:'missing_id',parentId:'missing_goal',timeEstimate:-10}
 ]
 const out=normalizeDecomposeDraft(raw,goals)
 assert.equal(out.length,3)
 assert.equal(out[0].parentId,'g_exist');assert.equal(out[0].mentalEffort,5);assert.equal(out[0].depth,1)
 assert.equal(out[1].parentTempId,'m1');assert.equal(out[1].depth,2)
 assert.equal(out[2].level,'action');assert.equal(out[2].parentTempId,'');assert.equal(out[2].parentId,'');assert.equal(out[2].timeEstimate,0)
})
test('专注记录绑定 taskId 与 5 分钟热身字段向后兼容',()=>{
 const r=startRow('精读文献',5*m,t,'读摘要',{taskId:'t_123',warmupMin:5})
 assert.equal(r.taskId,'t_123')
 assert.equal(r.warmupMin,5)
 assert.equal(r.taskLogged,false)
 const old=startRow('普通任务',25*m,t)
 assert.equal(old.taskId,'')
 assert.equal(old.warmupMin,0)
})
