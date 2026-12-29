const test=require('node:test')
const assert=require('node:assert/strict')
const {focusPrefs,focusChoices,focusProgress,focusClock,startRow,advance,stats,normalizeData,extendSessionPlan}=require('../ui/core.js')
const min=60000

test('单次投入与阶段终点独立，跨界立即切换到下一段',()=>{
 for(const [duration,step] of [[5,1],[10,2],[15,3],[20,5],[25,5],[30,5],[45,5],[60,10],[90,10],[120,10]]){
  const goal=duration*min
  for(let t=0;t<goal;t+=step*min){
   const next=t+step*min
   for(const spent of [t,next-1]){
    const p=focusProgress(spent,goal)
    assert.equal(p.ratio,spent/goal)
    assert.equal(p.next,next)
    assert.equal(p.ahead,next/goal)
    assert.equal(p.done,false)
   }
  }
  for(const spent of [goal,goal+min]){
   const p=focusProgress(spent,goal)
   assert.deepEqual([p.ratio,p.ahead,p.next,p.done],[1,1,goal,true])
  }
 }
})
test('任意分钟与超时后延长的零碎秒均分，无极短尾段',()=>{
 for(let goal=min;goal<=1440*min;goal+=min+23){
  let spent=0,n=0
  const count=focusProgress(0,goal).count
  while(spent<goal){
   const {next}=focusProgress(spent,goal)
   assert.ok(next>spent&&next<=goal&&Math.abs(next-spent-goal/count)<1)
   spent=next;n++
  }
  assert.equal(n,count)
 }
})
test('倒计时向上取整，超时保留正计时与额外时长，自由计时无进度',()=>{
 const clock=(ms,mode='down')=>focusClock(focusProgress(ms,min),mode)
 assert.equal(clock(min-1),'00:01')
 assert.equal(clock(min),'00:00')
 assert.equal(clock(min+999),'00:00')
 assert.equal(clock(min+1000),'+00:01')
 assert.equal(clock(min+2100),'+00:02')
 assert.equal(clock(min+2100,'up'),'01:02')
 assert.equal(clock(min+2100,'quiet'),'')
 const free=focusProgress(65*min,0)
 assert.equal(focusClock(free,'down'),'01:05:00')
 assert.deepEqual([free.ratio,free.ahead,free.next,free.done],[null,null,null,false])
})
test('自定义常见时长（含非整数步长）均分合理，无极短尾段',()=>{
 for(const mins of [1,7,13,18,22,35,50,75,105]){
  const goal=mins*min
  const first=focusProgress(0,goal)
  assert.ok(first.count>=1)
  const segMs=goal/first.count
  assert.ok(segMs>=min,'每段至少 1 分钟')
  assert.equal(focusProgress(goal-1,goal).ahead,1)
 }
})
test('暂停、恢复与偏离不挪动进度，改时长按同一投入重算，下一段归零',()=>{
 const row=startRow('合成',5*min,0)
 advance(row,2*min,false)
 row.events.push({at:min,kind:'away'})
 row.paused=true
 advance(row,10*min,false)
 const r=normalizeData(JSON.parse(JSON.stringify({live:row}))).live
 const progress=()=>focusProgress(stats(r).spent,r.plan)
 assert.equal(progress().ratio,.4)
 r.paused=false;r.last=10*min
 advance(r,13*min,true)
 assert.equal(progress().done,true)
 extendSessionPlan(r,10*min,13*min)
 assert.equal(progress().ratio,1/3)
 const next=startRow('合成二',min,r.last)
 assert.equal(focusProgress(stats(next).spent,next.plan).ratio,0)
})
test('旧偏好与异常选项逐项回退，所有合法组合可回读',()=>{
 const defaults={theme:'sun',clock:'down',layers:'dual',bar:'dual',motion:'normal'}
 assert.deepEqual(normalizeData().prefs.focus,defaults)
 assert.deepEqual(focusPrefs({theme:'__proto__',clock:[],layers:'single',motion:true}),{...defaults,layers:'single'})
 for(const [key,choices] of Object.entries(focusChoices))for(const value of Object.keys(choices)){
  const focus={...defaults,[key]:value}
  assert.deepEqual(normalizeData(JSON.parse(JSON.stringify({prefs:{focus}}))).prefs.focus,focus)
 }
})
