"""Summarize synthetic test output, never read anything outside bench/."""
from pathlib import Path
import csv,statistics,math
from collections import Counter
root=Path(__file__).resolve().parent
files=['qwen3.5-0.8b-q8_0.csv','qwen3.5-2b-q4_K_M.csv','qwen3-vl-2b-instruct-q4_K_M.csv','qwen9b-vl-latest.csv']
def summarize():
 tables=[];conf=[];detail=[];notes=[];refs=[]
 for file in files:
  path=root/file
  if not path.exists():continue
  with path.open(encoding='utf-8-sig') as f: rows=list(csv.DictReader(f))
  if len(rows)<55:continue
  cold,*rest=rows
  assert len(rest)==54
  key=cold["model"]
  refs.append(f'[{key} 原始记录]({file}) · 摘要前缀 {cold["digest"]}')
  t=sorted(int(r['wall_ms']) for r in rest)
  t1=statistics.median(int(r['wall_ms']) for r in rest[:18]); t2=statistics.median(int(r['wall_ms']) for r in rest[18:]); m=statistics.median([int(r['model_MiB']) for r in rest])
  delta=[int(r['free_before_MiB'])-int(r['free_after_MiB']) for r in rest if r['free_after_MiB']]
  one=rest[:18]
  for idx,row in enumerate(one):
   row['triple']=[rest[idx+18*n]['actual'] for n in range(3)]
   assert all(row["page"]==rest[idx+18*n]["page"] and row["goal"]==rest[idx+18*n]["goal"] for n in range(3))
  incons=sum(len(set(row["triple"]))>1 for row in one)
  def hit(x,y):
   return sum(r["expected"]==x and r["actual"]==y for r in one)
  table=f'| {key} | {m/1024:.2f} | {statistics.median(delta)/1024:.2f} | {int(cold["wall_ms"])/1000:.2f} | {t1/1000:.2f} | {t2/1000:.2f} | {t[math.ceil(.95*len(t))-1]/1000:.2f} |'
  tables.append(table)
  correct=sum(r['expected']==r['actual'] for r in one)
  total=sum(r['expected']==r['actual'] for r in rest)
  invalid=sum(r['actual'] not in ['away','related','unknown'] for r in rest)
  conf.append(f'| {key} | {correct}/18 | {hit("away","away")}/6 | {hit("related","away")}/6 | {hit("unknown","away")}/6 | {hit("unknown","unknown")}/6 | {incons}/18 | {total}/54 | {invalid} |')
  if not detail:detail=[[r['page'],r['goal'],r['expected']] for r in one]
  for a,r in zip(detail,one):
   assert a[:3]==[r['page'],r['goal'],r['expected']]
   a.append(r['actual'] if len(set(r['triple']))==1 else '/'.join(r['triple']))
  notes.append(key)
 if not tables:return
 names=['访谈报告','旅行视频','编码教程','商城电脑','回归讨论','Python 代码','新标签','消息隐藏','无信息文件名','加载中','等待共享','空白文档']
 abbr={'related':'相关','unknown':'未知','away':'偏离','invalid':'无效'}
 def show(x):return '/'.join(abbr.get(k,k) for k in x.split('/'))
 report=['# 本地视觉模型对照实测','', '2026-12-25 · i5-14600KF / RTX 5060 Ti 8 GB / 32 GB 内存 / Windows / Ollama 0.40.25','',
 '## 资源与等待时间','',
 '| 模型 | 模型显存 GiB | 整卡占用增量 GiB | 首次请求 秒 | 首轮中位 秒 | 重复轮中位 秒 | 全部热请求 P95 秒 |','|---|---:|---:|---:|---:|---:|---:|']+tables+['',
 '模型显存取 /api/ps 的 size_vram 中位数。整卡增量为加载前空闲显存减去若干响应后空闲显存的中位数，包含后台程序变化，不是瞬时峰值。首次请求包含加载和一张独立的预热图，磁盘缓存状态不受控。热请求从发起 HTTP 到收到完整响应，含本机通信与推理，不含取屏、编码、统计查询和提醒的等待时间。P95 采用最近秩。重复轮可能命中缓存，不适合预测新画面速度。优先看首轮中位数。','',
 '## 判断质量','',
 '| 模型 | 首轮匹配 | 偏离命中 | 相关误判为偏离 | 未知误判为偏离 | 未知保持未知 | 重复不一致 | 三轮匹配 | 无效输出 |','|---|---:|---:|---:|---:|---:|---:|---:|---:|']+conf+['',
 '六组同图不同任务，加六张证据不足的页面，共 12 个独立画面、18 个判断条件。每个条件重复三次，顺序固定。首轮作为主要比较，重复轮观察稳定性。三轮 54 条不能当成 54 个独立场景。标签按场景预设，没有进行真实用户意图访谈。','',
 '这里的命中是单张图判为偏离。日常版要求连续两次独立判断后才会提醒，本表不能直接推算每小时误打断次数或用户回到任务的概率。不同模型可能在训练、模板和量化上都有差异。','',
 '## 按题核对','',
 '点画面名称查看测试素材。三次结果不一致时依次排列。','',
 '| 画面 | 任务 | 预设 | '+' | '.join(notes)+' |','|---|---|---|'+'---|'*len(notes)]
 for a in sorted(detail,key=lambda x:(int(x[0]),x[2])):
  i=int(a[0]);report.append('| ['+names[i]+f'](fixtures/{i:02}.jpg) | '+a[1]+' | '+' | '.join(show(x) for x in a[2:])+' |')
 report+=['','## 复核方法','',
 '仅用程序绘制的虚构中文界面，1024 × 576 JPEG，质量 80。目标和系统提示词沿用开发副本 LocalVision.cs 的 Judge 方法。温度 0，think=false，JSON 输出，最多 60 个输出 token，上下文 4096。各模型单独加载，连续请求，不按 30 秒等待。保留时间临时指定为 15 秒，避免不同模型同时常驻。测到的速度代表短时连续推理，不等于全天耗电或 30 秒一次时的冷启动表现。','',
 '9B 使用现有本地别名，三个小模型使用单独的本机 Ollama 服务，两个端口均无外部请求。下载使用官方模型清单，对每个权重文件完成 SHA-256 校验。','',
 '[样本生成与调用脚本](test_local.py) · [统计脚本](summarize.py)','']+['- '+r for r in refs]
 (root/'results.md').write_text(chr(10).join(report)+chr(10),encoding='utf-8')
 print(*tables,*conf,sep=chr(10))
if __name__=='__main__':summarize()

