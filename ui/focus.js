// 单次专注插画。只构建一次图层，计时刷新只移动前景或调整天空色。
const focusArt=(()=>{
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const limit=x=>Math.max(0,Math.min(1,x))
 const sun=`<g class="fx-sun"><circle r="44" fill="#fff5c9" opacity=".28"/><circle r="33" fill="#ffefd0" opacity=".52"/><circle r="24" fill="#ffbc65"/><circle r="22" fill="#ffcf80"/></g>`
 const birds='<path d="M168 88q7-2 12 5 2-8 10-8m14-14q6-1 9 4 3-6 9-7m-72 5q5 0 8 4 2-6 8-6" fill="none" stroke="#467065" stroke-width="2.2" stroke-linecap="round"/>'
 function forest(x,y,d,h,n){
  return repeat(n,i=>{
   const size=h*(.35+.65*((i*31+7)%23)/23)
   return `<path transform="translate(${x+i*d} ${y-i*d*.22}) scale(${size/100})" d="M0 -100l-13 37 7-4 -14 34 9-3 -16 34 23-6v10h8v-10l22 5 -16-36 9 5 -13-33 7 4Z"/>`
  })
 }
 const mountains=`<path fill="#b5ccc2" d="M0 186 96 154 162 170 232 140 266 148 312 130 382 164 426 152 470 162 534 142 560 150V266H0Z"/>
 <path fill="#86b1a7" d="M0 166 72 144 124 156 164 152 232 176 274 172 332 186 412 158 446 164 512 146 560 160V254H0Z"/>
 <path fill="#67988c" d="M0 174Q106 152 176 182T320 194Q410 160 446 174T560 158V246H0Z"/>
 <g fill="#427e73"><path d="M0 166Q114 178 156 196T252 216L0 226ZM312 216Q360 192 408 194T560 162V218Z"/>${forest(422,194,5,21,28)}</g>`
 const lake=`<path fill="#a4cec2" d="M0 206H560V320H0Z"/>
 <path fill="#82b7ab" d="M0 208H240L91 228ZM351 208H560V252L470 226Z"/>
 <g stroke-linecap="round" stroke-width="1.7" opacity=".65">${repeat(72,i=>{
  const x=(i*103)%550,y=210+(i*i*13%98)
  return `<path stroke="${Math.abs(x-313)<40?'#fff2bc':'#e2f2df'}" d="M${x} ${y}h${6+i*19%28}"/>`
 })}</g>`
 const shore=`<g fill="#377261"><path d="M286 320Q466 274 560 242V320Z"/>${forest(438,282,7,62,18)}</g>
 <g fill="#20574c"><path d="M372 320 560 260V320Z"/>${forest(498,284,9,106,8)}</g>`
 const boat=`<g class="fx-boat">
 <path stroke="#fff6d4" stroke-width="2" stroke-linecap="round" d="M-66 0h96m-80 6h32m-7 6h30"/>
 <path fill="#40786a" opacity=".4" d="M-22 5H23L16 10H-18Z"/>
 <path stroke="#72432a" stroke-width="2.4" d="M-3 -66V-6"/>
 <path fill="#fff9e7" d="M0 -62Q20-36 25-16L0-13Z"/><path fill="#da7546" d="M-6-52V-13L-29-16Z"/>
 <path fill="#c45930" d="M-4-66l-18 5 18 4Z"/>
 <path fill="#5f4330" d="M-34-10Q-3-7 35-12L19 1H-21Z"/><path fill="#be653a" d="M-29-7H27L22-3H-26Z"/></g>`
 const trail='M96 272C118 254 232 260 229 234S142 222 188 204 366 196 330 172 254 160 302 142 396 126 428 96'
 const hike=`<path fill="#6b9a78" d="M0 286 112 232 170 194 268 156 348 126 426 94 456 104 560 180V320H0Z"/>
 <path fill="#478369" d="M426 94 394 140 354 170 422 164 322 236 248 248 192 320H560V174L454 100Z"/>
 <path fill="#256557" d="M560 202Q408 168 276 320H560Z"/>
 <g fill="#235d52">${forest(386,246,9,44,19)}${forest(74,232,6,40,9)}</g>
 <path d="M428 98V56" stroke="#65462e" stroke-width="2.8"/><path fill="#c56539" d="M429 56q10 6 31 2l-7 8 7 6q-26 5-31-1Z"/>
 <path d="${trail}" fill="none" stroke="#f0d7a8" stroke-width="6.5" stroke-linecap="round" class="fx-trail"/>
 <g class="fx-hiker" stroke-linecap="round"><path stroke="#27483f" stroke-width="4.5" d="M0-13l-6 12m6-12 6 10"/>
 <path stroke="#6b462b" stroke-width="2" d="M13-19 10 0"/><path d="M0-21 11-16" stroke="#c65327" stroke-width="5.5"/>
 <path stroke="#ef8639" stroke-width="10" d="M2-23 0-13"/><rect x="-10" y="-26" width="7" height="14" rx="3" fill="#144d42"/>
 <circle cx="4" cy="-31" r="5.5" fill="#714329"/><path d="M-5-33H13" stroke="#f7bd5f" stroke-width="4.5"/></g>`
 const plant=`<path fill="#b0cdb3" d="M0 242Q185 170 307 224T560 186V320H0Z"/>
 <path fill="#79a88b" d="M0 222Q160 286 320 244T560 210V320H0Z"/>
 <path fill="#47876e" d="M0 300Q174 238 306 268T560 262V320H0Z"/>
 <g fill="#fff3cd">${repeat(22,i=>`<circle cx="${(i*89)%560}" cy="${238+i*17%64}" r="${1+i%3}"/>`)}</g>
 <ellipse cx="309" cy="264" rx="54" ry="6" fill="#185440" opacity=".45"/>
 <g transform="translate(310 264)"><g class="fx-stem">
 <path stroke="#235e42" stroke-width="7.5" stroke-linecap="round" fill="none" d="M0 0Q10-38-3-76T0-156"/>
 ${repeat(6,i=>`<g transform="translate(${[4,3,-1,-6,-8,-5][i]} ${-14-i*21}) scale(${i%2?1:-1} 1)"><g class="fx-leaf">
 <path fill="${i%2?'#317956':'#28664e'}" d="M0 0Q5-54 74-48Q55 5 0 0"/>
 <path fill="#79a245" d="M0 0Q5-54 74-48Q32-34 0 0"/></g></g>`)}
 <g transform="translate(0 -156)"><g class="fx-bloom">
 ${repeat(11,i=>`<ellipse transform="rotate(${i*360/11})" cy="-24" rx="10.5" ry="20.5" fill="#fffcdf" stroke="#f8dfa9"/>`)}
 <circle r="18" fill="#efa43c"/><circle r="14" fill="#ffca62"/></g></g></g></g>`
 function art(theme,id){
  if(!['sun','boat','plant','sky','hike'].includes(theme))return ''
  const night=theme==='sky'
  const compact=id==='preview'||id.startsWith('thumb')
  const fit=compact&&(theme==='sun'||theme==='hike'||theme==='sky')?'xMaxYMin slice':'xMaxYMid slice'
  return `<svg class="fx-art" viewBox="0 0 560 320" preserveAspectRatio="${fit}" aria-hidden="true">
   <defs><linearGradient id="sky-${id}" x2="0" y2="1"><stop stop-color="#b8deda"/><stop offset=".61" stop-color="#fff1ce"/></linearGradient></defs>
   <path fill="url(#sky-${id})" d="M0 0H560V320H0Z"/>
   <path fill="#fffef3" opacity=".55" d="M78 106q32-4 50-10 22-10 44 1 15-4 42 9ZM346 84q22-9 44-5 30-19 49-3 22-1 43 8Z"/>
   ${theme==='sun'?'<path d="M124 122Q308 12 492 118" stroke="#ffffff" stroke-width="2" stroke-dasharray="4 7" fill="none" opacity=".9"/>':''}
   ${sun}${birds}
   ${theme==='plant'?plant:mountains+(theme==='hike'?hike:lake+(theme==='boat'?boat:'')+shore)}
   ${night?`<g class="fx-night"><path fill="#162e54" opacity=".78" d="M0 0H560V320H0Z"/>
   <path fill="#fff0c6" d="M402 58a26 26 0 1 0 32 34 25 25 0 0 1-32-34"/>
   <g fill="#fff9dd">${repeat(36,i=>`<circle cx="${80+i*127%468}" cy="${48+i*i%86}" r="${1+i%3*.4}"/>`)}</g></g>`:''}
  </svg>`
 }
 function move(root,p){
  const theme=root.dataset.theme
  const at=(sel,value)=>root.querySelector(sel)?.setAttribute('transform',value)
  if(theme==='sun'||theme==='sky'){
   const u=1-p
   at('.fx-sun',`translate(${124+368*p} ${u*u*122+2*u*p*12+p*p*118})`)
  }else at('.fx-sun',theme==='plant'?'translate(446 96)':theme==='hike'?'translate(284 82)':'translate(322 108)')
  if(theme==='boat')at('.fx-boat',`translate(${115+305*p} 236)`)
  if(theme==='sky'){
   const dusk=limit((p-.15)*2.2)
   const stops=root.querySelectorAll('stop')
   stops[0].setAttribute('stop-color',`rgb(${Math.round(176+68*dusk)},${Math.round(214-56*dusk)},${Math.round(228-74*dusk)})`)
   stops[1].setAttribute('stop-color',`rgb(${Math.round(255-8*dusk)},${Math.round(238-58*dusk)},${Math.round(202-64*dusk)})`)
   root.querySelector('.fx-night').setAttribute('opacity',limit((p-.52)*2.3))
   root.querySelector('.fx-sun').setAttribute('opacity',limit((.84-p)*5))
  }
  if(theme==='hike'){
   const path=root.querySelector('.fx-trail'),pos=path.getPointAtLength(path.getTotalLength()*p)
   at('.fx-hiker',`translate(${pos.x} ${pos.y})`)
  }
  if(theme==='plant'){
   at('.fx-stem',`scale(${.42+.58*p} ${.21+.79*limit(p*1.2)})`)
   root.querySelectorAll('.fx-leaf').forEach((el,i)=>el.setAttribute('transform',`scale(${limit((p+.24-.14*i)*3.2)})`))
   at('.fx-bloom',`scale(${limit((p-.8)*5)})`)
  }
 }
 return {art,move}
})()

const reducedFocusMotion=matchMedia('(prefers-reduced-motion:reduce)')
let focusVisible=true
function focusMeter(theme,count,id){
 const ring=theme==='ring',steps=theme==='steps'
 const cls=ring?'ring':steps?'steps':'line'
 if(ring)return `<svg class="fx-meter fx-ring" viewBox="0 0 200 200" role="progressbar" aria-label="本段投入">
  ${['track','ahead','spent'].map(k=>`<circle class="fx-${k}" cx="100" cy="100" r="81" pathLength="1" transform="rotate(-90 100 100)"/>`).join('')}
  <path d="M86 101l10 10 20-23" class="fx-check"/></svg>`
 const gap=count>8?4:6
 const cells=steps?Array.from({length:count},(_,i)=>`<rect x="${i*400/count+gap/2}" y="0" width="${400/count-gap}" height="72" rx="${Math.min(12,Math.max(4,72/Math.max(4,count)*2))}"/>`).join(''):''
 return `<svg class="fx-meter fx-${cls}" viewBox="0 0 400 ${steps?72:112}" preserveAspectRatio="${steps?'xMidYMid meet':'none'}" role="progressbar" aria-label="本段投入">
  ${steps?`<defs><clipPath id="steps-${id}">${cells}</clipPath></defs>`:''}
  <g ${steps?`clip-path="url(#steps-${id})"`:''}>${['track','ahead','spent'].map(k=>`<rect class="fx-${k}" width="400" height="${steps?72:112}"/>`).join('')}</g></svg>`
}
function focusStage(p,f,id='live'){
 const thumb=id.startsWith('thumb'),theme=p.theme
 const meter=f.plan&&p.layers!=='none'?focusMeter(theme,f.count,id):''
 const integrated=theme==='ring'||theme==='steps'
 return `<div class="fx-stage ${thumb?'fx-thumb':''}" data-theme="${theme}" data-layers="${p.layers}" data-clock="${p.clock}">
  ${focusArt.art(theme,id)}
  <div class="fx-copy">
   <div class="row kicker"></div><div class="count" ${id==='live'?'id="timer"':''}></div>
   ${integrated?'':meter}<div class="fx-caption"></div>
  </div>${integrated?meter:''}</div>`
}
function updateFocus(root,p,f,paused=false,warmup=false){
 if(!root)return
 const old=root._progress
 if(old?.spent===f.spent&&old.plan===f.plan&&root._paused===paused&&root._warmup===warmup)return
 const animate=old&&old.plan===f.plan&&!paused&&!root._paused&&f.spent>=old.spent&&
  focusVisible&&!document.hidden&&!reducedFocusMotion.matches&&p.motion!=='off'
 root._paused=paused
 root._warmup=warmup
 root._progress=f
 root.classList.toggle('fx-paused',paused)
 root.classList.toggle('fx-done',f.done)
 if(!f.done)root.classList.remove('fx-arrival')
 root.dataset.motion=animate?p.motion:'off'
 const quiet=p.clock==='quiet',down=p.clock==='down'&&f.plan>0
 const overtime=f.done&&f.spent-f.plan>=1000
 const status=paused?'已暂停':f.done?'目标已达成':warmup?'热身中':'专注中'
 const label=quiet?'':f.done?(down?(overtime?'超出时间':''):'已投入'):down?'剩余时间':'已投入'
 root.querySelector('.kicker').textContent=quiet?'':(label?status+'  ·  '+label:status)
 root.querySelector('.count').textContent=quiet?status:focusClock(f,p.clock)
 const caption=!f.plan?'不限时':f.done?(down?(overtime?'已投入 '+fmt(f.spent,true):'已投入 '+fmt(f.spent,true)+'　已达预计时间'):safeOvertimeLabel(f.spent,f.plan)):
  '本段目标 '+fmt(f.plan)+(p.layers==='dual'?'　下个阶段 '+fmt(f.next):'')
 root.querySelector('.fx-caption').textContent=quiet?'':caption
 if(root.querySelector('.fx-art')&&(!old||old.ratio!==f.ratio))focusArt.move(root,f.ratio??.5)
 const meter=root.querySelector('.fx-meter')
 if(meter){
  meter.setAttribute('aria-valuenow',Math.floor(100*f.ratio))
  for(const [cls,value] of [['ahead',f.ahead],['spent',f.ratio]]){
   const style=meter.querySelector('.fx-'+cls).style
   if(p.theme==='ring')style.strokeDashoffset=1-value
   else style.transform='scaleX('+value+')'
  }
 }
 if(animate&&!old.done&&f.done&&p.motion==='normal')root.classList.add('fx-arrival')
}
function focusSettings(){
 const prefs=data.prefs.focus
 const picker=key=>Object.entries(focusChoices[key]).map(([v,title])=>{
  const thumb=key==='theme'?focusStage({...focusPrefs(),theme:v},focusProgress(800000,1500000),'thumb-'+v):''
  return button('focusPick',thumb+title,'fx-choice',`data-key="${key}" data-value="${v}" aria-pressed="${prefs[key]===v}"`)
 }).join('')
 return `<section class="panel fx-settings">
  <div class="fx-title"><h2>专注外观</h2><small>${live()?'当前专注 · 即时预览':'外观预览 · 25 分钟示例'}</small></div>
  <div id="fxPreview"></div>
  <div class="fx-options" role="group" aria-label="主题">${picker('theme')}</div>
  <div class="fx-controls">${[['clock','时间显示'],['layers','主窗进度'],['bar','顶部浮条'],['motion','过渡动画']].map(([k,t])=>
   `<div class="fx-option"><b>${t}</b><div role="group" aria-label="${t}">${picker(k)}</div></div>`).join('')}</div>
  <p>深色是本段已投入的时间，浅色指向下个阶段。沉浸模式隐藏计时数字，展开浮条仍可查看时间。</p>
 </section>`
}
function mountFocusSettings(){
 const holder=$('fxPreview')
 if(!holder)return
 const p=data.prefs.focus,r=live()
 const f=r?focusProgress(stats(r).spent,r.plan):focusProgress(13*60000,25*60000)
 holder.innerHTML=focusStage(p,f,'preview')+`<div class="fx-bar ${p.bar==='plain'||!f.plan?'fx-bar-plain':''}" data-bar="${p.bar}">${p.bar==='plain'||!f.plan?'':focusMeter('plain',f.count,'bar')}</div>`
 document.querySelectorAll('.fx-thumb').forEach(el=>{
  const theme=el.dataset.theme
  updateFocus(el,{...focusPrefs(),theme},focusProgress((theme==='plant'?24:theme==='sky'?23:13)*60000,25*60000))
 })
 updateFocus(holder.firstElementChild,p,f,r?.paused,r?.warmupMode)
 updateBarPreview(f)
}
function updateBarPreview(f){
 const sample=document.querySelector('.fx-bar .fx-meter')
 if(sample)for(const k of ['spent','ahead'])sample.querySelector('.fx-'+k).style.transform='scaleX('+(k==='spent'?f.ratio:f.ahead)+')'
}
function chooseFocusOption(b){
 const {key,value}=b.dataset
 data.prefs.focus=focusPrefs({...data.prefs.focus,[key]:value})
 b.parentElement.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',btn===b))
 save(true)
 mountFocusSettings()
 paint()
}
