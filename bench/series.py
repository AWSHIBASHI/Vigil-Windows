from test_local import *
def empty():
 for port in [11434,11458]:
  if requests.get('http://127.0.0.1:%s/api/ps'%port,timeout=6).json()['models']:return False
 return free()>4000
for model,log in [('qwen3.5:0.8b-q8_0','08'),('qwen3.5:2b-q4_K_M','2'),('qwen3-vl:2b-instruct-q4_K_M','32')]:
 for test in range(250):
  try:
   if 'complete' in (root/'runtime/9.log').read_text(encoding='utf-16',errors='ignore') or (root/'qwen9b-vl-latest.csv').read_bytes().count(b'\n')>=56:
    names=[m['name'] for m in requests.get('http://127.0.0.1:11458/api/tags',timeout=7).json()['models']]
    if model in names and empty():break
  except Exception as e:print(type(e).__name__,flush=True)
  time.sleep(4)
 else:raise RuntimeError('busy or no model')
 print('begin',model,datetime.now(),flush=True)
 try:
  import contextlib
  with (root/('runtime/'+log+'.log')).open('w',encoding='utf-8') as file,contextlib.redirect_stdout(file):run(model,11458,3)
 except Exception as e:print('error',model,str(e)[:220],flush=True)
