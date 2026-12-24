import csv, statistics
from pathlib import Path
from summarize import files
root=Path(__file__).resolve().parent
def read(name):
 with (root/name).open(encoding='utf-8-sig') as f:return list(csv.DictReader(f))[1:19]
def table(rows):
 def count(expected,actual):
  return sum(r['expected']==expected and r['actual']==actual for r in rows)
 return [f"{sum(r['actual']==r['expected'] for r in rows)}/18",f"{count('away','away')}/6",f"{count('related','away')}/6",f"{count('unknown','away')}/6",str(sum(r['actual'] not in ['related','away','unknown'] for r in rows)),f"{statistics.median(int(r['wall_ms']) for r in rows)/1000:.2f}"]
def main():
 lines=['# 输出协议补测','',
 '在同一组题上改变两处设置。把提示改为先识别具体内容、再与任务目标比较，明确区分无关工作、相关工作和内容不足。将自由 JSON 改成只允许 related、away、unknown 三种值的结构。另将最后请求后驻留时间设为 8 秒。每种配置表内只比较首轮，均另有一张单独预热图。','',
 '这组题已经用于发现原问题，属于探索性复测。无法将差异单独归因于提示词或格式约束。运行顺序、缓存及电脑并行负载也会影响时延。','',
 '| 模型 | 协议 | 匹配 | 偏离识别 | 相关误判为偏离 | 未知误判为偏离 | 无效数 | 首轮中位秒 |',
 '|---|---|---:|---:|---:|---:|---:|---:|']
 detail=[]
 for f in files:
  if not (root/('structured-'+f)).exists():continue
  r1,r2=read(f),read('structured-'+f)
  assert len(r1)==len(r2)==18
  for orig,new in zip(r1,r2):
   for k in ['expected','goal','page','model','digest']:assert orig[k]==new[k]
  for desc,path,r in [('原始',f,r1),('补测','structured-'+f,r2)]:
   lines.append('| '+r[0]['model']+' | ['+desc+']('+path+') | '+' | '.join(table(r))+' |')
  detail+=['','## '+r1[0]['model'],'','| 样本 | 当次目标 | 预设 | 原始 | 补测 |','|---|---|---|---|---|']
  for x,y in zip(r1,r2):
   k=f"{int(x['page']):02}"
   detail.append(f"| [{k}](fixtures/{k}.jpg) | {x['goal']} | {x['expected']} | {x['actual']} | {y['actual']} |")
 lines+=['','更多细节见[原始结果](results.md)和[复测设置](structured.py)。无效结果按未命中计入分母。不同协议的“相关误判为偏离”不能当作用户已收到的通知次数。']
 (root/'variant.md').write_text(chr(10).join(lines+detail)+chr(10),encoding='utf-8')
 print(*lines[5:],sep=chr(10))
if __name__=='__main__':main()

