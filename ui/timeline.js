// The window is transient. Only the day boundary clips the values used for detail.
const focusTimeline=(()=>{
 const minute=60000,minWidth=5
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
 function dayPieces(entries,from,to){
  const pieces=[]
  for(const row of entries)for(const [a,b,kind] of row.spans||[]){
   const start=Math.max(from,a),end=Math.min(to,b)
   if(!(end>start))continue
   const counted=kind!=='break'&&(kind!=='idle'||row.includeIdle)
   pieces.push({row,start,end,kind,spent:counted?end-start:0,key:row.id+':'+a+':'+kind})
  }
  return pieces.sort((x,y)=>x.start-y.start)
 }
 function rangeChange([a,b],limit,action,n,anchor=(a+b)/2){
  if(action==='all')return [0,limit]
  n=Math.round(action==='zoom'?(b-a)*n:n)
  if(action==='start')return [clamp(n,0,b-minWidth),b]
  if(action==='end')return [a,clamp(n,a+minWidth,limit)]
  const size=action==='zoom'?clamp(n,minWidth,limit):b-a
  const left=clamp(action==='zoom'?Math.round(anchor-size/2):a+n,0,limit-size)
  return [left,left+size]
 }
 function tickMinutes(a,b,px){
  const gap=(px>1100?64:48)*(b-a)/Math.max(1,px)
  const step=[1,2,5,10,15,30,60,120,180,240,360,720,1440].find(n=>n>=Math.max(gap,(b-a)/8))
  const ticks=[a]
  for(let i=Math.ceil((a+gap)/step)*step;i<=b-gap;i+=step)ticks.push(i)
  return [...ticks,b]
 }
 function hitPiece(pieces,time,tolerance,previous){
  const distance=x=>Math.max(x.start-time,time-x.end,0)
  const hits=pieces.filter(x=>distance(x)<=tolerance).sort((x,y)=>distance(x)-distance(y))
  if(hits.length)return hits[(hits.indexOf(previous)+1)%hits.length]
 }

 const markup=`
  <div class="tl-tools" role="group" aria-label="时间轴缩放">
   <button data-zoom="out" aria-label="缩小" title="缩小">−</button>
   <button data-zoom="in" aria-label="放大" title="放大">＋</button>
   <button data-zoom="all" title="恢复 00:00–24:00">全天</button>
  </div>`
 const body=`
  <div class="tl-track" tabindex="0" role="slider" aria-label="专注时段，方向键切换，回车查看记录" title="点选时段，重复点击切换相邻短段，放大后可拖动平移"></div>
  <div class="tl-marks" aria-hidden="true"></div>
  <div class="tl-rail">
   <div class="tl-window" tabindex="0" role="slider" data-part="pan" aria-label="平移时间范围" title="拖动平移，方向键微调"></div>
   <div tabindex="0" role="slider" data-part="start" aria-label="可视起点" title="拖动调整起点"></div>
   <div tabindex="0" role="slider" data-part="end" aria-label="可视终点" title="拖动调整终点"></div>
  </div>
  <div class="tl-info">
   <span class="tl-message"></span>
   <span class="tl-name clip"></span>
   <button class="link tl-open">查看记录</button>
  </div>`

 // Keep focus, pointer capture and the selected span intact on timer updates.
 let state={}
 function mount(root,from,to){
  const limit=(to-from)/minute
  if(state.from!==from)state={from,range:[0,limit]}
  const find=s=>root.querySelector(s)
  const track=find('.tl-track'),rail=find('.tl-rail'),marks=find('.tl-marks')
  const info=find('.tl-message'),taskName=find('.tl-name'),open=find('.tl-open')
  let pieces=[],visible=[],selected,drag,hover,highlight,lastClick=null
  const clock=t=>t===to?'24:00':hm(t)
  const label=n=>clock(from+n*minute)
  const stamp=t=>clock(t)+':'+pad(new Date(t).getSeconds())
  const tint=x=>x.kind==='idle'?'#B2BFB7':x.kind==='break'?'#D8B39A':color(x.row.task)
  function aria(el,min,max,value,text){
   el.setAttribute('aria-valuemin',min)
   el.setAttribute('aria-valuemax',max)
   el.setAttribute('aria-valuenow',value)
   el.setAttribute('aria-valuetext',text)
  }
  function describe(){
   const x=hover||selected
   highlight?.classList.remove('is-current')
   highlight=track.children[visible.indexOf(x)]
   highlight?.classList.add('is-current')
   open.hidden=!x||x.row===live()
   taskName.textContent=x?.row.task||''
   taskName.title=taskName.textContent
   if(!x){
    info.textContent=pieces.length?'当前范围暂无记录，拖动滑轨或回到全天':'今天还没有投入记录'
    aria(track,0,0,0,info.textContent)
    return
   }
   const kind=x.kind==='break'?'离开 / 休息':x.kind==='idle'?'无输入':x.row.offline?'补记 · 示意时间':
    x.row===live()&&x.end===x.row.last?(x.row.paused?'已暂停':'进行中'):''
   const duration=x.spent?(x.spent<1000?'不足 1 秒':fmt(x.spent)):'不计入'
   info.textContent=[stamp(x.start)+'–'+stamp(x.end),kind,x.spent?'投入 '+duration:duration].filter(Boolean).join(' · ')
   aria(track,1,visible.length,visible.indexOf(x)+1,info.textContent+' '+x.row.task)
   taskName.style.setProperty('--tint',tint(x))
  }
  function ticks(){
   const [a,b]=state.range
   marks.innerHTML=tickMinutes(a,b,track.clientWidth).map(i=>
    '<span style="left:'+100*(i-a)/(b-a)+'%">'+label(i)+'</span>').join('')
  }
  function render(){
   const [a,b]=state.range,left=from+a*minute,right=from+b*minute
   visible=pieces.filter(x=>x.start<right&&x.end>left)
   selected=visible.find(x=>x.key===state.key)||visible.at(-1)
   hover=visible.find(x=>x.key===hover?.key)
   track.innerHTML=visible.map(x=>{
    const start=Math.max(left,x.start),end=Math.min(right,x.end)
    return '<i style="left:'+100*(start-left)/(right-left)+'%;width:'+100*(end-start)/(right-left)+'%;background:'+tint(x)+'"></i>'
   }).join('')
   const pct=n=>100*n/limit+'%'
   rail.style.setProperty('--begin',pct(a))
   rail.style.setProperty('--finish',pct(b))
   aria(find('[data-part=start]'),0,b-minWidth,a,label(a))
   aria(find('[data-part=end]'),a+minWidth,limit,b,label(b))
   aria(find('[data-part=pan]'),0,limit-(b-a),a,label(a)+'–'+label(b))
   find('[data-zoom=in]').disabled=b-a===minWidth
   find('[data-zoom=out]').disabled=b-a===limit
   ticks()
   describe()
  }
  function change(action,n,base=state.range){
   let anchor
   if(action==='zoom'&&selected){
    const start=Math.max(base[0],(selected.start-from)/minute)
    const end=Math.min(base[1],(selected.end-from)/minute)
    anchor=(start+end)/2
   }
   state.range=rangeChange(base,limit,action,n,anchor)
   lastClick=null
   hover=null
   render()
  }
  function choose(x){
   if(!x)return
   state.key=x.key
   selected=x
   hover=null
   describe()
  }
  function inspect(){
   if(hover)choose(hover)
   if(selected&&selected.row!==live()){inputTask();edit(selected.row)}
  }
  open.onclick=inspect
  for(const btn of root.querySelectorAll('[data-zoom]'))btn.onclick=()=>{
   const action=btn.dataset.zoom
   if(action==='all')change('all')
   else change('zoom',action==='in'?0.5:2)
  }
  track.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect();return}
   const i=visible.indexOf(selected)
   const index={ArrowLeft:i-1,ArrowDown:i-1,ArrowRight:i+1,ArrowUp:i+1,Home:0,End:visible.length-1}[e.key]
   if(index===undefined)return
   e.preventDefault()
   lastClick=null
   choose(visible[index])
  }
  rail.onkeydown=e=>{
   const [a,b]=state.range,part=e.target.dataset.part
   const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-60,PageUp:60,Home:-limit,End:limit}[e.key]
   if(delta===undefined)return
   e.preventDefault()
   change(part,delta+(part==='start'?a:part==='end'?b:0))
  }
  function hit(e,prev){
   const rect=track.getBoundingClientRect(),[a,b]=state.range
   const scale=(b-a)*minute/rect.width
   return hitPiece(visible,from+a*minute+(e.clientX-rect.left)*scale,5*scale,prev)
  }
  for(const el of [rail,track]){
   el.onpointerdown=e=>{
    if(e.button!==0||drag)return
    const part=e.target.dataset.part||'pan'
    drag={id:e.pointerId,x:e.clientX,part,base:state.range}
    if(e.isTrusted)el.setPointerCapture(e.pointerId)
    if(el===rail&&e.target===rail){
     const [a,b]=state.range
     change('pan',(e.clientX-rail.getBoundingClientRect().left)*limit/rail.clientWidth-(a+b)/2)
     drag.base=state.range
    }
   }
   el.onpointermove=e=>{
    if(!drag){
     if(el===track){
      const next=lastClick!==null&&Math.abs(e.clientX-lastClick)<3?selected:hit(e)
      if(next!==hover){hover=next;describe()}
     }
     return
    }
    if(drag.id!==e.pointerId)return
    const {part,base:[a,b]}=drag,dx=e.clientX-drag.x
    if(!drag.moved&&Math.abs(dx)<3)return
    drag.moved=true
    const delta=dx/el.clientWidth
    if(el===track)change('pan',-delta*(b-a),drag.base)
    else change(part,delta*limit+(part==='start'?a:part==='end'?b:0),drag.base)
   }
   el.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    if(el===track&&!drag.moved){
     const repeat=lastClick!==null&&Math.abs(e.clientX-lastClick)<3
     choose(hit(e,repeat?selected:null))
     lastClick=e.clientX
    }
    drag=null
   }
   el.onlostpointercapture=el.onpointercancel=()=>{drag=null}
  }
  track.onpointerleave=e=>{
   hover=null
   if(e.pointerType==='mouse')lastClick=null
   describe()
  }
  const observer=new ResizeObserver(()=>{
   if(track.isConnected)ticks()
   else observer.disconnect()
  })
  observer.observe(track)
  return entries=>{
   pieces=dayPieces(entries,from,to)
   render()
  }
 }
 return {markup,body,mount,dayPieces,rangeChange,tickMinutes,hitPiece}
})()
if(typeof module!=='undefined')module.exports=focusTimeline
