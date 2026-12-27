const test=require('node:test'), assert=require('node:assert/strict')
const {
 startRow,advance,stats,breakTime,period,shift,day,decision,shouldEscalate,recordActivity,appBreakdown,
 splitDiversion,applyIdleAttribution,insight,diagnoseDay,fmt,normalizeData,isEngineReady,engineBadge,shortModelName,
 buildTaskTree,pickTodayFirstSteps,normalizeDecomposeDraft,formatMinutes,normalizeTaskStatus,
 mergeSemanticSegments,activeTimeWindow,extendSessionPlan,formatDurationHuman,formatRelativeDate,formatDueTag,formatOvertimeLabel,
 DEFAULT_PARTNER,DEFAULT_PREFS,buildPartnerDayPayload,computeSharedMilestone,createOfflineRow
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
test('diagnoseDay 精确分流 no_plan / all_ok / has_diff 并统计 plannedCount',()=>{
 const base=+new Date(2026,11,25,10,0), from=day(base), to=shift(base,1)
 const empty=diagnoseDay([],from,to)
 assert.equal(empty.plannedCount,0);assert.equal(empty.estimateStatus,'no_plan')
 const free=startRow('自由阅读',0,base);advance(free,base+20*m,false);free.end=base+20*m
 const livePlanned=startRow('进行中任务',25*m,base+30*m);advance(livePlanned,base+40*m,false)
 const noPlan=diagnoseDay([free,livePlanned],from,to)
 assert.equal(noPlan.plannedCount,0);assert.equal(noPlan.estimateStatus,'no_plan')
 const ok1=startRow('精读',25*m,base);advance(ok1,base+25*m,false);ok1.end=base+25*m
 const ok2=startRow('边界达标',25*m,base+30*m);advance(ok2,base+60*m,false);ok2.end=base+60*m
 const allOk=diagnoseDay([ok1,ok2,free],from,to)
 assert.equal(allOk.plannedCount,2);assert.equal(allOk.over.length,0);assert.equal(allOk.under.length,0)
 assert.equal(allOk.estimateStatus,'all_ok')
 const overRow=startRow('超时任务',20*m,base+70*m);advance(overRow,base+100*m,false);overRow.end=base+100*m
 const hasDiff=diagnoseDay([ok1,overRow],from,to)
 assert.equal(hasDiff.plannedCount,2);assert.equal(hasDiff.over.length,1)
 assert.equal(hasDiff.estimateStatus,'has_diff')
})
test('mergeSemanticSegments 合并相邻同短语同级别、过滤空项且不修改原数组',()=>{
 assert.deepEqual(mergeSemanticSegments(null),[])
 assert.deepEqual(mergeSemanticSegments([]),[])
 const raw=[
  {start:1000,end:2000,level:'related',activity:'  '},
  {start:2000,end:3000,level:'related',activity:' 阅读眼动文献 PDF '},
  {start:3000,end:4000,level:'related',activity:''},
  {start:4000,end:5000,level:'related',activity:'阅读眼动文献 PDF'},
  {start:5000,end:6000,level:'away',activity:'阅读眼动文献 PDF'},
  {start:6000,end:7000,level:'related',activity:'阅读眼动文献 PDF',hits:2}
 ]
 const snapshot=JSON.stringify(raw)
 const merged=mergeSemanticSegments(raw)
 assert.equal(JSON.stringify(raw),snapshot)
 assert.equal(merged.length,3)
 assert.deepEqual(merged[0],{start:2000,end:5000,level:'related',activity:'阅读眼动文献 PDF',count:2})
 assert.deepEqual(merged[1],{start:5000,end:6000,level:'away',activity:'阅读眼动文献 PDF',count:1})
 assert.deepEqual(merged[2],{start:6000,end:7000,level:'related',activity:'阅读眼动文献 PDF',count:2})
})
test('activeTimeWindow 默认 08-24 保底，早起自动偶数收紧窗口并在全天活动时扩至 24',()=>{
 const d0=+new Date(2026,11,25,0,0)
 assert.deepEqual(activeTimeWindow([],d0),{startHour:8,endHour:24,marks:['08','12','16','20','24']})
 const rBreakOnly=startRow('休息',0,d0+30*m);rBreakOnly.spans=[[d0+30*m,d0+50*m,'break']]
 assert.deepEqual(activeTimeWindow([rBreakOnly],d0),{startHour:8,endHour:24,marks:['08','12','16','20','24']})
 const rLate=startRow('上午工作',25*m,d0+8*3600000);advance(rLate,d0+8*3600000+25*m,false)
 assert.deepEqual(activeTimeWindow([rLate],d0),{startHour:8,endHour:24,marks:['08','12','16','20','24']})
 const rEvening=startRow('傍晚收尾',30*m,d0+17*3600000);advance(rEvening,d0+17*3600000+30*m,false)
 const rAfternoon=startRow('下午阅读',90*m,d0+13*3600000);advance(rAfternoon,d0+14*3600000+30*m,false)
 const r730=startRow('早读',25*m,d0+7*3600000+30*m);advance(r730,d0+8*3600000,false)
 assert.deepEqual(activeTimeWindow([r730],d0),{startHour:6,endHour:14,marks:['06','08','10','12','14']})
 const w6Full=activeTimeWindow([r730,rEvening],d0)
 assert.equal(w6Full.startHour,6);assert.equal(w6Full.endHour,24)
 assert.ok(w6Full.marks.length>=5&&w6Full.marks.length<=7)
 assert.equal(w6Full.marks[0],'06');assert.equal(w6Full.marks.at(-1),'24')
 const r530=startRow('晨间写作',90*m,d0+5*3600000+30*m);advance(r530,d0+7*3600000,false)
 assert.deepEqual(activeTimeWindow([r530],d0),{startHour:4,endHour:12,marks:['04','06','08','10','12']})
 const r630=startRow('晨跑复盘',20*m,d0+6*3600000+30*m);advance(r630,d0+6*3600000+50*m,false)
 const w4=activeTimeWindow([r630],d0)
 assert.deepEqual(w4,{startHour:4,endHour:12,marks:['04','06','08','10','12']})
 const w4Full=activeTimeWindow([r630,rEvening],d0)
 assert.equal(w4Full.startHour,4);assert.equal(w4Full.endHour,24)
 assert.equal(w4Full.marks[0],'04');assert.equal(w4Full.marks.at(-1),'24')
 assert.ok(w4Full.marks.length>=5&&w4Full.marks.length<=7)
 const r315=startRow('凌晨写作',20*m,d0+3*3600000+15*m);advance(r315,d0+3*3600000+35*m,false)
 assert.deepEqual(activeTimeWindow([r315],d0),{startHour:2,endHour:10,marks:['02','04','06','08','10']})
 const w2Full=activeTimeWindow([r315,rEvening],d0)
 assert.equal(w2Full.startHour,2);assert.equal(w2Full.endHour,24)
 assert.equal(w2Full.marks[0],'02');assert.equal(w2Full.marks.at(-1),'24')
 assert.ok(w2Full.marks.length>=5&&w2Full.marks.length<=7)
 const r030=startRow('跨夜收尾',20*m,d0+30*m);advance(r030,d0+50*m,false)
 assert.deepEqual(activeTimeWindow([r030],d0),{startHour:0,endHour:8,marks:['00','02','04','06','08']})
 assert.deepEqual(activeTimeWindow([r030,rAfternoon],d0),{startHour:0,endHour:16,marks:['00','04','08','12','16']})
 const w0Full=activeTimeWindow([r030,rEvening],d0)
 assert.equal(w0Full.startHour,0);assert.equal(w0Full.endHour,24)
 assert.equal(w0Full.marks[0],'00');assert.equal(w0Full.marks.at(-1),'24')
 assert.ok(w0Full.marks.length>=5&&w0Full.marks.length<=7)
})
test('activeTimeWindow 仅有凌晨 00:00-00:09 跨日切片时聚焦 00-08 而非退化到 00-24',()=>{
 const d0=+new Date(2026,11,25,0,0)
 const prevDay=shift(d0,-1)
 const rCross=startRow('跨午夜整理',30*m,d0-20*m)
 advance(rCross,d0+9*m,false)
 assert.deepEqual(activeTimeWindow([rCross],d0),{startHour:0,endHour:8,marks:['00','02','04','06','08']})
 assert.deepEqual(activeTimeWindow([rCross],prevDay),{startHour:8,endHour:24,marks:['08','12','16','20','24']})
})
test('extendSessionPlan 支持未超时/已超时顺延及热身转正关闭 warmupMode',()=>{
 const base=+new Date(2026,11,25,14,0)
 const r1=startRow('写正文',25*m,base);advance(r1,base+20*m,false)
 const p1=extendSessionPlan(r1,10*m,base+20*m)
 assert.equal(p1,35*m);assert.equal(r1.plan,35*m)
 const r2=startRow('超时继续',20*m,base);advance(r2,base+28*m,false)
 const p2=extendSessionPlan(r2,10*m,base+28*m)
 assert.equal(p2,38*m);assert.equal(r2.plan,38*m)
 const rWarm=startRow('热身启动',5*m,base);rWarm.warmupMode=true;advance(rWarm,base+5*m,false)
 extendSessionPlan(rWarm,10*m,base+5*m)
 assert.equal(rWarm.plan,15*m);assert.equal(rWarm.warmupMode,true)
 const pFull=extendSessionPlan(rWarm,20*m,base+5*m)
 assert.equal(pFull,35*m);assert.equal(rWarm.warmupMode,false)
})
test('formatDurationHuman 友好时长格式：0/小于120分/整小时/非整小时',()=>{
 assert.equal(formatDurationHuman(-10),'0 分')
 assert.equal(formatDurationHuman(0),'0 分')
 assert.equal(formatDurationHuman(NaN),'0 分')
 assert.equal(formatDurationHuman(25),'25 分')
 assert.equal(formatDurationHuman(60),'60 分')
 assert.equal(formatDurationHuman(119),'119 分')
 assert.equal(formatDurationHuman(120),'2 小时')
 assert.equal(formatDurationHuman(135),'2 小时 15 分')
 assert.equal(formatDurationHuman(600),'10 小时')
})
test('formatRelativeDate 与 formatDueTag 覆盖今天/明天/昨天/同年/跨年与超期标签',()=>{
 const today='2026-12-25'
 assert.equal(formatRelativeDate('2026-12-25',today),'今天')
 assert.equal(formatRelativeDate('2026-12-26',today),'明天')
 assert.equal(formatRelativeDate('2026-12-24',today),'昨天')
 assert.equal(formatRelativeDate('2026-12-28',today),'12/28')
 assert.equal(formatRelativeDate('2027-02-23',today),'2027/2/23')
 assert.equal(formatRelativeDate('2027-01-01','2026-12-31'),'明天')
 assert.equal(formatRelativeDate('2026-12-31','2027-01-01'),'昨天')
 assert.equal(formatRelativeDate('2027-01-02','2026-12-31'),'2027/1/2')
 assert.deepEqual(formatDueTag('2026-12-23',today),{text:'超期 2 天',overdue:true})
 assert.deepEqual(formatDueTag('2026-12-24',today),{text:'超期 1 天',overdue:true})
 assert.deepEqual(formatDueTag('2026-12-25',today),{text:'今天截止',overdue:false})
 assert.deepEqual(formatDueTag('2026-12-26',today),{text:'截止 明天',overdue:false})
 assert.deepEqual(formatDueTag('2026-12-28',today),{text:'截止 12/28',overdue:false})
 assert.deepEqual(formatDueTag('2027-02-23',today),{text:'截止 2027/2/23',overdue:false})
 assert.equal(formatDueTag('',today),null)
})
test('formatOvertimeLabel 严格处理 0 秒边界避免已超出 0 秒 Bug',()=>{
 assert.equal(formatOvertimeLabel(10*m,0),'已投入')
 assert.equal(formatOvertimeLabel(10*m,25*m),'已投入')
 assert.equal(formatOvertimeLabel(25*m,25*m),'已达预计时间')
 assert.equal(formatOvertimeLabel(25*m+999,25*m),'已达预计时间')
 assert.equal(formatOvertimeLabel(25*m+1000,25*m),'已超出 1 秒')
 assert.equal(formatOvertimeLabel(25*m+65000,25*m),'已超出 1 分 5 秒')
})
test('normalizeData 区分老用户与新用户的 onboardingDone，并补全 partner/dayDigests/restDays 与 row 隐私离线标记',()=>{
 assert.equal(DEFAULT_PREFS.onboardingDone,false)
 assert.equal(DEFAULT_PARTNER.weeklyHoursTarget,15)
 assert.equal(DEFAULT_PARTNER.weeklyDaysTarget,5)
 assert.equal(DEFAULT_PARTNER.restAllowancePerWeek,2)
 const fresh=normalizeData({})
 assert.equal(fresh.prefs.onboardingDone,false)
 assert.deepEqual(fresh.partner,DEFAULT_PARTNER)
 assert.deepEqual(fresh.dayDigests,{})
 assert.deepEqual(fresh.restDays,{})
 const freshSkipped=normalizeData({prefs:{onboardingDone:true}})
 assert.equal(freshSkipped.prefs.onboardingDone,true)
 const legacy=normalizeData({
  rows:[{id:'1',task:'读论文',start:t,last:t+10*m,spans:[[t,t+10*m,'work']]}],
  partner:{enabled:true,role:'guest',relayUrl:'https://relay.example.com///',myNickname:'  ',restAllowancePerWeek:0},
  dayDigests:{'2026-12-25':'  推进了引言初稿  ','bad-key':'ignored'},
  restDays:{'2026-12-24':1,'2026-12-23':false,'bad':true}
 })
 assert.equal(legacy.prefs.onboardingDone,true)
 assert.equal(legacy.rows[0].privateOnly,false)
 assert.equal(legacy.rows[0].offline,false)
 assert.equal(legacy.partner.enabled,false)
 assert.equal(legacy.partner.role,'guest')
 assert.equal(legacy.partner.relayUrl,'https://relay.example.com')
 assert.equal(legacy.partner.myNickname,'我')
 assert.equal(legacy.partner.restAllowancePerWeek,0)
 assert.deepEqual(legacy.dayDigests,{'2026-12-25':'推进了引言初稿'})
 assert.deepEqual(legacy.restDays,{'2026-12-24':true})
 const legacyReopen=normalizeData({rows:[startRow('读论文',25*m,t)],prefs:{onboardingDone:false}})
 assert.equal(legacyReopen.prefs.onboardingDone,false)
})
test('buildPartnerDayPayload 严格执行 v2 隐私白名单、过滤 privateOnly 且不泄露敏感字段',()=>{
 const d0=Date.parse('2026-12-25T00:00:00+08:00')
 const s1=d0+9*3600000
 const r1=startRow('精读眼动文献',45*m,s1,'完成方法部分笔记')
 advance(r1,s1+30*m,false,'Zotero')
 advance(r1,s1+35*m,false,'微信')
 advance(r1,s1+40*m,true,'Word')
 r1.spans.push([s1+40*m,s1+45*m,'break'])
 r1.end=s1+45*m;r1.result='已完成';r1.note='梳理了三个核心变量'
 r1.events.push({at:s1+32*m,kind:'alert'})
 recordActivity(r1,s1+5*m,'related','阅读眼动文献 PDF')
 recordActivity(r1,s1+10*m,'related','阅读眼动文献 PDF')
 recordActivity(r1,s1+20*m,'related','Word 整理访谈主题')
 recordActivity(r1,s1+32*m,'away','微信聊天摸鱼')
 recordActivity(r1,s1+36*m,'related','核对实验统计表')
 recordActivity(r1,s1+39*m,'related','第四段超出截断')
 const rPrivate=startRow('私密个人日记',20*m,s1+60*m,'',{privateOnly:true})
 advance(rPrivate,s1+80*m,false,'Notion');rPrivate.end=s1+80*m
 const rLive=startRow('未结束进行中',25*m,s1+120*m)
 advance(rLive,s1+130*m,false,'Word')
 const rTiny=startRow('极短误触',5*m,s1+150*m)
 advance(rTiny,s1+150*m+20000,false);rTiny.end=s1+150*m+20000
 const rOff=createOfflineRow({task:'图书馆读纸质书',minutes:50,note:'读完第三章',criteria:'标注重点',dateMs:s1+9000000})
 const payload=buildPartnerDayPayload([r1,rPrivate,rLive,rTiny,rOff],'2026-12-25',d0,{aiDigest:'禁止',restDay:true})
 assert.deepEqual(payload,{count:2,minutes:90,restDay:false,published:false,message:'',titles:[]})
})
test('computeSharedMilestone 验证弹性周里程碑、休息日不断档与今日未开始延续连胜',()=>{
 const myWeek=[
  {date:'2026-12-19',totalMinutes:120,segmentsCount:2,restDay:false},
  {date:'2026-12-20',totalMinutes:90,segmentsCount:2,restDay:false},
  {date:'2026-12-21',totalMinutes:0,segmentsCount:0,restDay:true},
  {date:'2026-12-22',totalMinutes:60,segmentsCount:1,restDay:false},
  {date:'2026-12-23',totalMinutes:90,segmentsCount:2,restDay:false},
  {date:'2026-12-24',totalMinutes:120,segmentsCount:3,restDay:false},
  {date:'2026-12-25',totalMinutes:0,segmentsCount:0,restDay:false}
 ]
 const partnerWeek=[
  {date:'2026-12-19',totalMinutes:90,segmentsCount:2,restDay:false},
  {date:'2026-12-20',totalMinutes:120,segmentsCount:2,restDay:false},
  {date:'2026-12-21',totalMinutes:60,segmentsCount:1,restDay:false},
  {date:'2026-12-22',totalMinutes:90,segmentsCount:2,restDay:false},
  {date:'2026-12-23',totalMinutes:0,segmentsCount:0,restDay:false},
  {date:'2026-12-24',totalMinutes:90,segmentsCount:2,restDay:false},
  {date:'2026-12-25',totalMinutes:0,segmentsCount:0,restDay:false}
 ]
 const ms=computeSharedMilestone(myWeek,partnerWeek,{weeklyHoursTarget:15,weeklyDaysTarget:5,restAllowancePerWeek:2})
 assert.equal(ms.myTotalMin,480)
 assert.equal(ms.partnerTotalMin,450)
 assert.equal(ms.combinedHours,15.5)
 assert.equal(ms.targetHours,15)
 assert.equal(ms.hoursPct,100)
 assert.equal(ms.myActiveDays,5)
 assert.equal(ms.partnerActiveDays,5)
 assert.equal(ms.targetDays,5)
 assert.equal(ms.sharedStreakDays,4)
 assert.equal(ms.restDaysProtected,2)
 assert.equal(ms.restAllowancePerWeek,2)
 // 超过每周 2 天休息额度则截断连胜
 const brokenMy=[
  {date:'2026-12-20',totalMinutes:60,segmentsCount:1,restDay:false},
  {date:'2026-12-21',totalMinutes:0,segmentsCount:0,restDay:false},
  {date:'2026-12-22',totalMinutes:0,segmentsCount:0,restDay:false},
  {date:'2026-12-23',totalMinutes:0,segmentsCount:0,restDay:false},
  {date:'2026-12-24',totalMinutes:60,segmentsCount:1,restDay:false},
  {date:'2026-12-25',totalMinutes:60,segmentsCount:1,restDay:false}
 ]
 const brokenPartner=brokenMy.map(x=>({...x}))
 const msBroken=computeSharedMilestone(brokenMy,brokenPartner,{restAllowancePerWeek:2})
 assert.equal(msBroken.sharedStreakDays,2)
 assert.equal(msBroken.restDaysProtected,0)
 // 全空不虚增
 const msEmpty=computeSharedMilestone([],[])
 assert.equal(msEmpty.sharedStreakDays,0)
 assert.equal(msEmpty.restDaysProtected,0)
 assert.equal(msEmpty.combinedHours,0)
})
test('createOfflineRow 经 period 与 buildPartnerDayPayload 无缝准确统计',()=>{
 const d0=+new Date(2026,11,25,0,0), d1=shift(d0,1)
 const r=createOfflineRow({task:'专业课听讲',minutes:45,note:'记完板书要点',criteria:'整理 2 页笔记',dateMs:d0,privateOnly:false})
 const rPriv=createOfflineRow({task:'私密看书',minutes:30,note:'不想同步',criteria:'',dateMs:d0,privateOnly:true})
 assert.match(r.id,/^off_\d+_[a-z0-9]+$/)
 assert.equal(r.offline,true)
 assert.equal(r.privateOnly,false)
 assert.equal(r.result,'已完成')
 assert.equal(r.end-r.start,45*m)
 assert.ok(r.start>=d0&&r.end<d1)
 assert.equal(stats(r).spent,45*m)
 const p=period([r,rPriv],d0,d1)
 assert.equal(p.spent,75*m)
 assert.equal(p.entries.length,2)
 assert.equal(p.groups.find(g=>g.task==='专业课听讲').finished,1)
 assert.equal(p.groups.find(g=>g.task==='专业课听讲').plan,45*m)
 const payload=buildPartnerDayPayload([r,rPriv],new Date(r.start+8*3600000).toISOString().slice(0,10),d0,{})
 assert.deepEqual(payload,{count:1,minutes:45,restDay:false,published:false,message:'',titles:[]})
})
