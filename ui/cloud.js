// Independent WebView bridge. Credentials stay in native storage, never in sessions.json.
;(()=>{
'use strict'
const bridge=window.chrome.webview, pending=new Map()
let seq=0, busy=false, state={}, selected={}, current=0, restarting=false
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const api=(op,args={})=>new Promise((resolve,reject)=>{
 const id='sync-'+(++seq)
 pending.set(id,{resolve,reject})
 bridge.postMessage({type:'cloudCommand',id,op,args})
})
const dlg=document.createElement('dialog')
dlg.id='vault-ui'
dlg.setAttribute('aria-labelledby','vault-title')
document.body.append(dlg)
function update(next){
 if(!next)return
 const auth=s=>JSON.stringify([s.server,s.username,s.connected,s.writer,s.partnerAuthorized])
 const changed=auth(state)!==auth(next)
 state=next
 if(changed)window.dispatchEvent(new Event('vigil-cloud-state'))
}
bridge.addEventListener('message',({data:m})=>{
 if(m.type==='cloudState'){update(m.state);return}
 if(m.type!=='cloudReply')return
 const cb=pending.get(m.id)
 if(!cb)return
 pending.delete(m.id)
 update(m.state)
 if(m.ok)cb.resolve(m.result)
 else cb.reject(Object.assign(new Error(m.error),{status:m.status}))
})
const get=name=>dlg.querySelector('[name="'+name+'"]')
const val=name=>get(name)?.value||''
const btn=(id,text,cls='')=>'<button type="button" data-cloud="'+id+'" class="'+cls+'">'+text+'</button>'
const go=(id,text)=>btn(id,text,'primary')
const back=()=>btn('home','返回','subtle')
const line=(...items)=>'<div class="vc-line">'+items.join('')+'</div>'
const label=(name,title,type='password',value='')=>'<label>'+title+'<input name="'+name+'" value="'+esc(value)+'" type="'+type+'" autocomplete="off" spellcheck="false"></label>'
const box=(name,title,on=false)=>'<label><input type="checkbox" name="'+name+'" '+(on?'checked':'')+'>'+title+'</label>'
const askKey=()=>label('key','个人恢复密钥')
const askPass=()=>label('password','登录密码')
const date=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):'尚无成功记录'
const hint=t=>'<p class="vc-note">'+esc(t)+'</p>'
const bar=t=>'<p class="vc-alert">'+esc(t)+'</p>'
function page(html){
 dlg.innerHTML='<div class="vc-top"><b id="vault-title">我的数据</b>'+(restarting?'':btn('close','关闭','subtle'))+'</div><div class="vc-body">'+html+'<div class="vc-alert" role="alert"></div></div><div class="vc-busy" hidden>正在处理，请稍候…</div>'
}
function showError(text){
 const el=dlg.querySelector('[role=alert]')
 if(!el)return
 el.textContent=text
 el.scrollIntoView({block:'nearest'})
}
function home(note=''){
 selected={};current=0
 let title=state.enabled?(state.paused?'同步已暂停':'个人云同步已开启'):'个人资料保存在本机'
 let status=state.enabled?'上次确认 '+date(state.last)+' · 版本 '+state.head:'开启后可以在新电脑恢复账本与任务。'
 let content='<div class="vc-summary"><div>'+title+'</div><p>'+esc(status)+'</p></div>'+bar(note||state.notice)
 content+=hint((state.connected?state.username+' · ':'')+(state.server||'验证模式')+(state.server?.startsWith('http:')?' · 本机测试服务':''))
 if(!state.connected){
  content+=line(go('login','登录并恢复'),btn('activate','首次激活'),btn('recover','忘记密码','subtle'))
 }else{
  if(!state.writer)content+=hint('当前为只读设备。请先查看云端版本，再确认接管。')
  content+=line(...(state.enabled&&state.writer?[go('sync',state.paused?'继续同步':'立即同步'),...(!state.paused?[btn('pause','暂停')]:[])]:[]),btn('restoreList','从云端恢复',state.enabled?'':'primary'),btn('range',state.enabled?'管理同步范围':'开启个人同步'))
  if(state.enabled)content+=hint('开启时每 45 秒检查本机变动。准备换机前请结束计时，点击立即同步，并核对最新版本。')
 }
 content+='<hr><h3>离线迁移</h3>'+hint('加密资料包可在没有服务器时恢复。请把密钥另外保存在可信位置。')+line(btn('package','导出加密包'),btn('importPage','导入加密包'))
 content+='<hr>'+line(btn('health','测试连接','subtle'),...(state.connected?[...(state.hasKey&&state.writer?[btn('rotate','更换密钥','subtle')]:[]),btn('logoutPage','退出账号','subtle'),btn('deletePage','删除云副本','subtle')]:[]))
 page(content)
}
function auth(op){
 const activation=op==='activate',recovery=op==='recover'
 page('<h3>'+({activate:'首次激活',login:'登录个人空间',recover:'重置登录密码'})[op]+'</h3>'+hint('连接至 '+state.server)+
 label('username','个人账号','text',state.username)+label('password',op==='login'?'登录密码':'设置密码 · 至少 8 位')+
 (op!=='login'?label('code',activation?'一次性激活码':'一次性账号恢复码'):'')+
 hint(recovery?'重置登录密码不会解锁加密资料，个人恢复密钥仍须单独保管。':'个人资料与伴侣分享分开授权。登录不会自动上传或覆盖。')+
 line(go('auth-'+op,activation?'激活账号':recovery?'重置密码':'登录'),back()))
}
async function range(op){
 const f=await api('list')
 let options=f.files.map(name=>box('file',esc(name),f.selected.includes(name))).join('')
 page('<h3>'+(op==='range'?'选择个人云同步内容':'导出个人资料')+'</h3>'+
 hint('包含已结束的专注、补记、私密记录、个人复盘、任务预设与通用偏好。不含截图、API Key、正在计时的时段或外部附件。')+
 box('detailed','包含应用使用、偏离和 AI 活动等详细轨迹',state.detailed)+
 '<hr><h3>Markdown 任务</h3>'+hint(f.dir)+
 (options?'<div class="vc-files">'+options+'</div>':hint('目录中没有任务。'))+
 (f.isDefault&&op==='range'?box('all','包括默认目录中将来新增的任务文件',f.all):'')+
 hint('所选文件按原文加密，可能包含手写隐私、链接和任务日志中的应用或活动明细。请排除不希望上传的文件。')+
 line(go('inspect-'+op,'预览所选资料'),back()))
 dlg.querySelectorAll('[name=file]').forEach((el,i)=>{el.value=f.files[i];el.onchange=()=>{if(!el.checked&&get('all'))get('all').checked=false}})
 if(get('all'))get('all').onchange=()=>{if(get('all').checked)dlg.querySelectorAll('[name=file]').forEach(e=>e.checked=true)}
}
function preview(p){
 return '<div class="vc-summary"><div>'+p.Rows+' 条专注 · '+p.Tasks+' 个任务 · '+p.Presets+' 个预设</div><p>'+esc(p.From?(p.From+' 至 '+p.To):'无已结束的专注记录')+'　约 '+(p.Bytes/1024).toFixed(1)+' KB</p></div>'
}
async function createKey(action){
 const {key}=await api('generate')
 const text={enable:'为个人云生成恢复密钥',export:'为这个离线包生成独立密钥',rewrap:'更换个人恢复密钥'}[action]
 page('<h3>'+text+'</h3>'+bar(action==='rewrap'?'新密钥用于个人云端历史版本。此前导出的独立加密包仍需原来的包密钥。':'请将密钥保存在另一台可信设备或密码管理器。遗失密钥和原电脑将无法解密。')+
 '<code class="vc-key">'+esc(key)+'</code>'+hint('选中后按 Ctrl+C 复制。请勿分享。')+label('key','重新输入完整密钥确认')+
 line(go('confirm-'+action,action==='export'?'选择导出位置':action==='enable'?'开始加密同步':'确认更换'),back()))
}
async function versions(){
 const data=await api('versions')
 if(!data.head){home('云端暂无资料。可从「开启个人同步」开始。');return}
 page('<h3>从云端恢复</h3>'+hint('优先选择最新完整版本。恢复到新目录，本机已有资料会保留。')+
 '<label>选择恢复点<select name="version">'+data.versions.map(v=>'<option value="'+v.id+'">版本 '+v.id+' · '+esc(date(v.createdAt))+(v.id===data.head?' · 最新':'')+'</option>').join('')+'</select></label>'+
 askKey()+line(go('preview','解锁并预览'),back()))
}
async function handle(op){
 switch(op){
 case 'home': home();break
 case 'close': dlg.close();break
 case 'login':case 'activate':case 'recover':auth(op);break
 case 'auth-login':case 'auth-activate':case 'auth-recover':{
  const {recoveryCode}=await api(op.slice(5),{username:val('username'),password:val('password'),code:val('code')})
  if(recoveryCode)page('<h3>请保存一次性账号恢复码</h3>'+hint('忘记密码时使用。它不能解密个人资料。')+'<code class="vc-key">'+esc(recoveryCode)+'</code>'+line(go('home','已保存，继续')))
  else home('已登录，选择「从云端恢复」查看可用版本。')
  break
 }
 case 'range':case 'package':await range(op);break
 case 'inspect-package':case 'inspect-range':{
  selected={files:[...dlg.querySelectorAll('[name=file]:checked')].map(e=>e.value),all:!!get('all')?.checked,detailed:get('detailed').checked}
  const {preview:p}=await api('inspect',selected)
  const exp=op==='inspect-package'
  page('<h3>核对资料范围</h3>'+preview(p)+hint(selected.detailed?'包含敏感活动明细。':'不额外上传应用与活动明细。选中的任务保留原文。')+
   (state.enabled&&!exp?box('clear','确认所选范围，包括允许将空账本或空任务列表同步至云端'):'')+
   (!exp&&!state.writer?askPass()+hint('首次接管空云空间需要确认密码。若已有历史，需先恢复。'):'')+
   line(go(exp?'exportKey':'upload',exp?'生成包密钥':state.enabled?'确认并同步':'继续'),back()))
  break
 }
 case 'upload':
  if(!state.writer)selected.password=val('password')
  if(state.enabled){await api('enable',{...selected,allowClear:!!get('clear')?.checked});home('已更新同步范围。')}
  else await createKey('enable')
  break
 case 'exportKey':await createKey('export');break
 case 'rotate':await createKey('rewrap');break
 case 'confirm-export':case 'confirm-enable':case 'confirm-rewrap':{
  if(val('key').trim()!==dlg.querySelector('.vc-key').textContent)throw Error('请输入上方的完整密钥。')
  const task=op.slice(8)
  await api(task,{...selected,key:val('key')})
  home({export:'加密资料包已导出。',enable:'个人云同步已开启。',rewrap:'密钥已更换，请保管好新密钥。'}[task]);break
 }
 case 'restoreList':await versions();break
 case 'importPage':page('<h3>从离线资料包恢复</h3>'+label('key','资料包的独立密钥')+line(go('inspectPackage','选择资料包并预览'),back()));break
 case 'preview':case 'inspectPackage':{
  const online=op==='preview'
  current=Number(val('version'))
  const {preview:p,head}=await api(op,{version:current,key:val('key')})
  page('<h3>确认恢复到独立目录</h3>'+preview(p)+bar(online&&head!==current?'你选择的是历史版本。确认后将以此版本打开，个人同步暂停。请核对后再启用。':'')+
   hint('原资料保留在原目录，不自动合并。重开应用后生效，AI 密钥需重新设置。')+
   (online?askPass()+hint('确认后原设备失去写入权限。新机的个人同步和双人分享保持暂停，需本人重新开启。'):'')+
   line(go(online?'restore':'import',online?'确认恢复并接管':'确认离线恢复'),back()));break
 }
 case 'restore':case 'import':
  if(window.vigilBusy?.())throw Error('请先结束当前专注。')
  await api(op,{version:current,password:val('password')})
  restarting=true
  page('<h3>资料已校验，换机准备完成</h3>'+hint('请退出后重新打开 Vigil，核对任务和账本，再到「我的数据」查看同步范围。')+line(go('closeAfterRestore','退出 Vigil')));break
 case 'closeAfterRestore':await api(op);break
 case 'deletePage':
  page('<h3>删除个人云副本</h3>'+bar('删除云端全部个人版本。本机资料和已发布的打卡不会一并删除。外部备份按保留期轮换。')+
   askPass()+label('confirm','输入「删除个人云副本」确认','text')+line(btn('delete','永久删除','danger'),back()));break
 case 'delete':await api(op,{password:val('password'),confirm:val('confirm')});home();break
 case 'logoutPage':page('<h3>退出当前账号？</h3>'+hint('本机账本和任务会保留。再次登录恢复云端资料需要个人恢复密钥，未同步的改动不能自动合并。')+line(go('logout','确认退出'),back()));break
 case 'pause':case 'sync':case 'logout':case 'health':
  await api(op);home({pause:'已暂停个人同步。',sync:'已与云端核对最新资料。',logout:'已退出账号。',health:'同步服务连接正常。'}[op]);break
 }
}
dlg.addEventListener('keydown',e=>e.stopPropagation())
dlg.oncancel=e=>{if(busy||restarting)e.preventDefault()}
dlg.onclose=()=>{dlg.replaceChildren();selected={}}
dlg.onclick=async e=>{
 const action=e.target.closest('button[data-cloud]')?.dataset.cloud
 if(!action||busy)return
 busy=true
 const body=dlg.querySelector('.vc-body')
 body.inert=true
 dlg.querySelector('.vc-busy').hidden=false
 try{await handle(action)}
 catch(err){showError(err.message)}
 finally{
  busy=false;body.inert=false
  const wait=dlg.querySelector('.vc-busy')
  if(wait)wait.hidden=true
 }
}
window.vigilCloud={
 get state(){return state},
 open(){if(!dlg.open){home();dlg.showModal()}},
 request:(method,path,body)=>api('partner',{method,path,body})
}
})()
