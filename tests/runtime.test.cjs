const test=require('node:test')
const assert=require('node:assert/strict')
const {reminderRule,reminderTrace,normalizeData}=require('../ui/core.js')
const {
 runtimeMatch,runtimeEntry,runtimeDetailBlocks,formatIdleState,
 formatObserveSource,formatRuleDecision,sanitizeRuntimeRows,runtimeEntryKey
}=require('../ui/runtime.js')

test('提醒与原因共用规则，覆盖连续、冷却、纠正、恢复和二级卡片',()=>{
 const v={streak:0,cool:0}
 const judge=(t,level='away',card=true)=>reminderRule(v,{level},t,card)
 assert.equal(judge(1000),'首次偏离')
 assert.equal(judge(31000),'已发出轻提醒')
 assert.equal(judge(61000),'提醒冷却中')
 assert.equal(judge(331000,'away',true),'已发出轻提醒')
 assert.equal(judge(361000,'away',true),'持续偏离已提醒并请求角落卡片')
 v.dismissed=true
 assert.equal(judge(400000),'已由用户纠正')
 assert.equal(judge(410000,'related'),'与任务相关')
 assert.equal(v.dismissed,false)
 assert.equal(judge(420000,'unknown'),'信息不足')
 assert.equal(reminderRule(v,{cached:true,level:'related'},430000),'沿用缓存')
})

test('规则决策链 trace 输出连续计数、阈值、提醒档位与冷却秒数',()=>{
 const v={streak:0,cool:0}
 const t1=reminderTrace(v,{level:'away'},1000,true)
 assert.deepEqual(t1,{rule:'首次偏离',streak:1,streakLimit:2,alertTier:'未提醒',cooldownSec:0,userCorrected:false})

 const t2=reminderTrace(v,{level:'away'},31000,true)
 assert.deepEqual(t2,{rule:'已发出轻提醒',streak:2,streakLimit:2,alertTier:'轻提醒',cooldownSec:0,userCorrected:false})

 const t3=reminderTrace(v,{level:'away'},61000,true)
 assert.equal(t3.rule,'提醒冷却中')
 assert.equal(t3.alertTier,'未提醒')
 assert.equal(t3.cooldownSec,150)

 const t4=reminderTrace(v,{level:'away'},331000,true)
 assert.equal(t4.rule,'已发出轻提醒')
 assert.equal(t4.streak,2)
 assert.equal(t4.alertTier,'轻提醒')

 const t5=reminderTrace(v,{level:'away'},361000,true)
 assert.equal(t5.rule,'持续偏离已提醒并请求角落卡片')
 assert.equal(t5.alertTier,'角落轻卡片')

 const t6=reminderTrace(v,{level:'related'},370000,true)
 assert.deepEqual(t6,{rule:'与任务相关',streak:0,streakLimit:2,alertTier:'未提醒',cooldownSec:0,userCorrected:false})
})

test('同时按时间、模块、级别和专注会话筛选，异常包括重试恢复',()=>{
 const x={Session:12,Module:'观察',Level:'信息',Retry:'后续恢复',At:100}
 const f={session:'12',module:'观察',level:'信息',hours:1}
 assert.ok(runtimeMatch(x,'异常诊断',f,300))
 assert.ok(!runtimeMatch({...x,Retry:'无'},'异常诊断',f,300))
 for(const diff of [{Session:13},{Module:'配置'},{Level:'错误'},{At:-4000000}]){
  assert.ok(!runtimeMatch({...x,...diff},'运行日志',f,300))
 }
 assert.ok(!runtimeMatch({...x,Module:'系统'},'AI 判断',{},300))
})

test('观察详情展开渲染 4 块结构卡片，支持收起与展开切换',()=>{
 const entry={
  At:1735136700000,Module:'观察',Event:'判断',Level:'信息',Error:'无',
  Session:1735136400000,Round:4,Model:'本机 · qwen3.5:2b-q4_K_M',Ms:612,
  Result:'偏离',Summary:'影音',Basis:'主题明显无关',Rule:'首次偏离',Retry:'无',
  Task:'整理用户访谈中的关键发现',App:'Edge 浏览器',Activity:'浏览无关视频推荐页',
  Reason:'屏幕显示娱乐视频播放页，与整理用户访谈目标明显无关',
  IdleSec:3,Source:'新截图请求',Streak:1,StreakLimit:2,AlertTier:'未提醒',CooldownSec:0,UserCorrected:false
 }
 const key=runtimeEntryKey(entry)
 const collapsed=runtimeEntry(entry,new Set())
 assert.ok(collapsed.includes('aria-expanded="false"'))
 assert.ok(collapsed.includes('展开详情'))
 assert.ok(!collapsed.includes('rt-detail-grid'))

 const expanded=runtimeEntry(entry,new Set([key]))
 assert.ok(expanded.includes('aria-expanded="true"'))
 assert.ok(expanded.includes('收起详情'))
 for(const heading of ['观察状态与上下文','画面描述','判定理由与依据','规则决策链']){
  assert.ok(expanded.includes(heading),`missing block ${heading}`)
 }
 for(const token of ['整理用户访谈中的关键发现','Edge 浏览器','活跃','新截图请求','浏览无关视频推荐页','屏幕显示娱乐视频播放页，与整理用户访谈目标明显无关','1 / 2','未提醒 · 首次偏离']){
  assert.ok(expanded.includes(token),`missing detail ${token}`)
 }
})

test('缺失 reason 显式展示「未提供」，关闭详细开关纯枚举记录展示清晰',()=>{
 const missingReasonRow={
  At:1735136730000,Module:'观察',Event:'判断',Level:'信息',Error:'无',
  Session:1735136400000,Round:5,Model:'云端 · qwen3.5-flash',Ms:520,
  Result:'偏离',Summary:'影音',Basis:'主题明显无关',Rule:'已发出轻提醒',Retry:'无',
  Task:'撰写论文方法小节',App:'Edge 浏览器',Activity:'继续停留视频评论区',
  IdleSec:8,Source:'新截图请求',Streak:2,StreakLimit:2,AlertTier:'轻提醒',CooldownSec:0,UserCorrected:false
 }
 const blocks=runtimeDetailBlocks(missingReasonRow)
 assert.equal(blocks.length,4)
 const reasonItem=blocks[2].items.find(i=>i.label==='判断理由')
 assert.equal(reasonItem.value,'未提供')
 assert.equal(reasonItem.missing,true)
 const ruleItem=blocks[3].items.find(i=>i.label==='最终动作与原因')
 assert.equal(ruleItem.value,'已发出轻提醒 · 连续偏离达到阈值')
 assert.equal(formatIdleState(8),'活跃（无输入 8 秒）')
 assert.equal(formatIdleState(95),'空闲暂缓（无输入 95 秒）')
 assert.equal(formatObserveSource({Source:'命中画面缓存',Rule:'沿用缓存'}),'画面未变 · 命中缓存')
 assert.equal(formatRuleDecision({Rule:'提醒冷却中',CooldownSec:120}),'未提醒 · 处于冷却期（约剩余 120 秒）')

 // 纯枚举模式记录（无 Task/App/Activity/Reason）
 const enumOnlyRow={
  At:1735136760000,Module:'观察',Event:'判断',Level:'信息',Error:'无',
  Session:1735136400000,Round:6,Model:'本机 · qwen3.5:2b-q4_K_M',Ms:410,
  Result:'相关',Summary:'编写',Basis:'正在处理目标内容',Rule:'与任务相关',Retry:'无',
  IdleSec:2,Source:'新截图请求',Streak:0,StreakLimit:2,AlertTier:'未提醒',CooldownSec:0
 }
 const html=runtimeEntry(enumOnlyRow,new Set([runtimeEntryKey(enumOnlyRow)]))
 assert.ok(html.includes('未记录'))
 assert.ok(html.includes('未提供'))
 assert.ok(html.includes('正在处理目标内容'))
})

test('分层脱敏导出剔除自由文本与上下文字段，不改动原始记录，默认开启详细记录偏好',()=>{
 assert.equal(normalizeData({}).prefs.diagDetails,true)
 assert.equal(normalizeData({prefs:{diagDetails:false}}).prefs.diagDetails,false)

 const original=[{
  At:1,Module:'观察',Event:'判断',Level:'信息',Error:'无',
  Result:'偏离',Summary:'影音',Basis:'主题明显无关',Rule:'首次偏离',Retry:'无',
  Task:'机密任务',App:'Edge 浏览器',Activity:'看视频',Reason:'屏幕显示无关视频',
  IdleSec:3,Source:'新截图请求',Streak:1,StreakLimit:2,AlertTier:'未提醒'
 }]
 const sanitized=sanitizeRuntimeRows(original)
 assert.equal(sanitized.length,1)
 for(const k of ['Task','App','Activity','Reason']){
  assert.equal(k in sanitized[0],false,`sanitized must omit ${k}`)
  assert.ok(original[0][k],`original must retain ${k}`)
 }
 assert.equal(sanitized[0].Summary,'影音')
 assert.equal(sanitized[0].Basis,'主题明显无关')
 assert.equal(sanitized[0].Rule,'首次偏离')
 assert.equal(sanitized[0].Streak,1)
})
