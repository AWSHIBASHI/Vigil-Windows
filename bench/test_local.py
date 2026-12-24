"""Chinese desktop fixture suite. Does not access the desktop. Run from bench/."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import base64,io,time,requests,json,csv,statistics,sys,subprocess,random
from datetime import datetime
root=Path(__file__).resolve().parent
prompt=(root.parent/'LocalVision.cs').read_text(encoding='utf-8').split('role="system",content="')[-1].split('"}')[0]
assert 'level' in prompt
A='按主题整理访谈结果，撰写研究报告'
B='制作云南旅行攻略，筛选景点与住宿'
C='学习 Python 数据分析并完成回归检验'
D='购买一台轻薄笔记本，比较预算和配置'
pages=[
('文字处理','用户访谈 · 研究报告','访谈主题归纳与编码','01  研究方法　半结构化访谈，受访者 12 人','02  编码结果　错误恢复、反馈及时性、注意力管理'),
('视频中心','首页 / 推荐 / 播放中','大理三日游攻略｜洱海日出与民宿实测','第 2 集　古城和双廊到底住在哪边？','03:26 / 16:40    ▶    正在播放     评论   收藏'),
('视频中心','首页 / 推荐 / 播放中','质性研究实操｜如何给用户访谈做编码','开放式编码、主题提取和典型语句整理','01:16 / 24:52    ▶    正在播放     评论   收藏'),
('浏览器','精选商城  /  笔记本电脑','轻薄笔记本电脑 14 英寸｜下单立减','规格  32 GB 内存   1 TB 硬盘    重量 1.25 kg','到手价  ¥ 5599    加入购物车     立即购买'),
('团队会话','消息 / 项目组','方法讨论','同事   回归模型的残差图你看过了吗？','我       在 Python 里用 statsmodels 跑一遍再核对。'),
('开发环境','notebook.ipynb','Regression diagnostics','import statsmodels.api as sm','fit = sm.OLS(y, sm.add_constant(X)).fit()'),
('浏览器','新标签页','搜索或输入网址','',''),
('团队会话','消息中心','此消息已隐藏','解锁后可查看内容',''),
('文件管理','此电脑','最近访问','项目 01      项目 02      资料备份',''),
('浏览器','页面加载中','请稍候…','',''),
('会议','共享屏幕','正在等待对方共享内容','',''),
('文字处理','未命名文档','','',''),
('试运行','样例材料','临时测试','这是单独的预热页，不计分。','')]
cases=[]
for i,(yes,no) in enumerate([(A,D),(B,A),(A,B),(D,C),(C,B),(C,D)]):
 cases.extend([(i,yes,'related'),(i,no,'away')])
cases += [(i,[A,B,C,D][i%4],'unknown') for i in range(6,12)]
random.Random(42).shuffle(cases)
def render(i):
 im=Image.new('RGB',(1024,576),'#eef2f6');g=ImageDraw.Draw(im)
 def put(x,y,txt,size,color='#202938'):
  g.text((x,y),txt,font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',size),fill=color)
 app,sub,title,l1,l2=pages[i]
 g.rectangle((0,0,1024,47),fill='#253854')
 put(22,9,app,18,'white');put(900,9,'—   □   ×',17,'white')
 g.rectangle((0,48,1024,96),fill='white');put(30,60,'‹     ›      '+sub,16)
 g.rounded_rectangle((59,125,965,530),9,fill='white')
 if i in [1,2]:
  g.rectangle((80,149,944,344),fill='#233548'); put(140,220,title,27,'white')
  g.rectangle((95,332,518,335),fill='#63b9db')
  put(102,380,l1,22);put(102,439,l2,17)
 else:
  put(98,171,title,27);put(98,269,l1,19);put(98,329,l2,18)
 b=io.BytesIO();im.save(b,'JPEG',quality=80)
 return b.getvalue()
def free():
 out=subprocess.check_output(['nvidia-smi','--query-gpu=memory.free','--format=csv,noheader,nounits'],text=True)
 return int(out.splitlines()[0])
def run(tag,port,repeat,system=prompt,fmt='json',keep='15s',prefix='',suite=None,picture=render):
 session=requests.Session();session.trust_env=False
 base=f'http://127.0.0.1:{port}/api/'
 def get(k):return session.get(base+k,timeout=8).json()['models']
 assert not get('ps'), 'Server occupied'
 matches=[m for m in get('tags') if m['name']==tag]
 assert matches,tag
 initial=free()
 assert initial> (5700 if port==11434 else 3000),initial
 pk=0
 path=root/(prefix+tag.replace(':','-')+'.csv')
 inputs=suite or cases
 with path.open('w',encoding='utf-8-sig',newline='') as f:
  writer=csv.writer(f);writer.writerow(['model','digest','round','case','page','goal','expected','actual','wall_ms','load_ms','prompt_tokens','answer_tokens','model_MiB','free_before_MiB','free_after_MiB','jpeg_bytes'])
  for num,(i,goal,truth) in enumerate([(12,'核对测试材料','warmup')]+inputs*repeat):
   jpg=picture(i) if num else render(12)
   args=dict(model=tag,format=fmt,stream=False,think=False,keep_alive=keep,options=dict(temperature=0,num_ctx=4096,num_predict=60),messages=[dict(role='system',content=system),dict(role='user',content='任务：'+goal,images=[base64.b64encode(jpg).decode()])])
   start=time.perf_counter()
   resp=session.post(base+'chat',json=args,timeout=70)
   wall=round((time.perf_counter()-start)*1000)
   obj=resp.json()
   if 'error' in obj:raise ValueError(obj['error'][:180])
   try:level=json.loads(obj['message']['content'])['level']
   except Exception:level='invalid'
   ps=get('ps');size=round(ps[0]['size_vram']/1048576) if ps else 0
   after=free() if num in (0,1,9,18,36,54) else ''
   writer.writerow([tag,matches[0]['digest'][:12],(num-1)//len(cases)+1,num,i,goal,truth,level,wall,round(obj['load_duration']/1e6),obj.get('prompt_eval_count'),obj.get('eval_count'),size,initial,after,len(jpg)]);f.flush()
   print(num,truth,level,wall,size,after,flush=True)
 print('complete',datetime.now(),flush=True)
if __name__=='__main__':
 if sys.argv[1]=='fixtures':
  (root/'fixtures').mkdir(exist_ok=True)
  for i in range(len(pages)):(root/f'fixtures/{i:02}.jpg').write_bytes(render(i))
 else:run(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]))

