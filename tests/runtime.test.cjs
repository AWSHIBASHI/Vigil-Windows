const test=require('node:test')
const assert=require('node:assert/strict')
const {reminderRule}=require('../ui/core.js')
const {runtimeMatch}=require('../ui/runtime.js')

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
