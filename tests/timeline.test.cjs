const test=require('node:test')
const assert=require('node:assert/strict')
const {startRow,day,shift,period}=require('../ui/core.js')
const {dayPieces,rangeChange,tickMinutes,hitPiece}=require('../ui/timeline.js')
const from=day(new Date(2026,11,29)),to=shift(from,1),m=60000

test('跨日按本地午夜截断，暂停留空，灰色是否计入与全天统计一致',()=>{
 const row=startRow('整理',0,from-m)
 row.spans=[[from-m,from+m,'work'],[from+m,from+2*m,'idle'],[from+3*m,from+4*m,'break'],[to-m,to+m,'work']]
 for(const include of [true,false]){
  row.includeIdle=include
  const p=period([row],from,to),pieces=dayPieces(p.entries,from,to)
  assert.deepEqual(pieces.map(x=>[x.start,x.end,x.spent]),[
   [from,from+m,m],[from+m,from+2*m,include?m:0],[from+3*m,from+4*m,0],[to-m,to,m]
  ])
  assert.equal(pieces.reduce((n,x)=>n+x.spent,0),p.spent)
 }
 assert.deepEqual(dayPieces([{spans:[[from-m,from,'work'],[to,to+m,'work']]}],from,to),[])
})

test('滑轨两端独立调节，平移、缩放在边缘保留范围且可回全天',()=>{
 const move=(range,action,n,anchor)=>rangeChange(range,1440,action,n,anchor)
 assert.deepEqual(move([0,1440],'start',1439),[1435,1440])
 assert.deepEqual(move([0,1440],'end',-1),[0,5])
 assert.deepEqual(move([300,360],'pan',-800),[0,60])
 assert.deepEqual(move([300,360],'pan',2000),[1380,1440])
 assert.deepEqual(move([0,1440],'zoom',.5,1400),[720,1440])
 assert.deepEqual(move([1,6],'zoom',.5),[1,6])
 assert.deepEqual(move([1,6],'all'),[0,1440])
 assert.deepEqual(rangeChange([10,50],1380,'all'),[0,1380])
})

test('任意视窗保留首尾刻度，缩放细化且不重叠',()=>{
 for(const [a,b] of [[0,1440],[17,537],[123,148],[1435,1440]]){
  const ticks=tickMinutes(a,b,550)
  assert.equal(ticks[0],a)
  assert.equal(ticks.at(-1),b)
  assert.ok(ticks.length>=3)
  assert.ok(ticks.slice(1).every((t,i)=>(t-ticks[i])*550/(b-a)>=48))
 }
})

test('点击可命中亚像素时段，重叠和相邻短段可轮选，远处空档不误选',()=>{
 const pieces=[{start:1,end:2},{start:1,end:2},{start:3,end:4}]
 assert.equal(hitPiece(pieces,0,5),pieces[0])
 assert.equal(hitPiece(pieces,1,5,pieces[0]),pieces[1])
 assert.equal(hitPiece(pieces,1,5,pieces[1]),pieces[2])
 assert.equal(hitPiece(pieces,11,5),undefined)
})
