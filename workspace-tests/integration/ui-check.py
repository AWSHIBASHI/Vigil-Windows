"""Run against bundled desktop markup with an isolated WebView message bridge."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ui=Path(__file__).resolve().parent.parent.parent/'ui'
def read(s): return (ui/s).read_text('utf-8') if (ui/s).exists() else ''
with sync_playwright() as p:
 b=p.chromium.launch(channel="chrome")
 for w,h in [(1120,780),(880,612)]:
  t=b.new_page(viewport={'width':w,'height':h})
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  html=read('index.html').replace('/*STYLE*/',read('style.css')+read('cloud.css'))
  bridge="""window.chrome={webview:new EventTarget()};let calls=[];window.chrome.webview.postMessage=m=>{calls.push(m);if(m.type==='cloudCommand')queueMicrotask(()=>emit({type:'cloudReply',id:m.id,ok:true,result:{},state:window.vigilCloud.state}))};function emit(data){window.chrome.webview.dispatchEvent(new MessageEvent('message',{data}))}"""
  html=html.replace('/*CLOUD*/',bridge+read('cloud.js'))
  t.set_content(html)
  assert t.evaluate("!!window.vigilCloud"),"personal UI unavailable"
  t.evaluate("emit({type:'cloudState',state:{server:'http://127.0.0.1:5189'}});window.vigilCloud.open()")
  t.get_by_text('我的数据',exact=True).wait_for(timeout=1500)
  assert t.evaluate("!calls.some(c=>c.op==='login'||c.op==='enable')"),"no automatic consent"
  assert t.evaluate("document.querySelector('#vault-ui').scrollWidth<=document.querySelector('#vault-ui').clientWidth")
  assert not errors,errors
  t.close()
 b.close()
 print('PASS desktop webview cloud entry in both layouts')
