from summarize import files,root
from review_variant import read,table
import statistics
lines=['# 新场景复核','',
 '初轮与补测使用同一组 18 题。完成 0.8B 和 9B 的补测后，另写了 8 张新画面、12 个新条件，包含英文段落、小字号、干扰侧栏和正常的系统操作。任务、标签和协议在读新结果前固定。每个模型使用补测协议，各做一次。','',
 '应用应当保持安静的场景包括真实任务相关片段和意图不明片段。把这两类判为偏离分别记录。这里不从短片段直接推断真实提醒数。','',
 '| 模型 | 匹配 | 识别偏离 | 相关误判为偏离 | 未知误判为偏离 | 无效输出 | 中位秒 |',
 '|---|---:|---:|---:|---:|---:|---:|']
detail=[];models=[]
for f in files:
 filename='holdout-'+f
 if not (root/filename).exists():continue
 rows=read(filename)
 assert len(rows)==12
 model=rows[0]['model']
 models.append(model)
 lines.append('| ['+model+']('+filename+') | '+' | '.join(table(rows)).replace('/18','/12').replace('/6','/4')+' |')
 if not detail:detail=[[x['page'],x['goal'],x['expected']] for x in rows]
 for row,d in zip(rows,detail):
  assert d[:3]==[row['page'],row['goal'],row['expected']]
  d.append(row['actual'])
print(*lines[5:],sep=chr(10))
lines+=['','## 逐题结果','',
 'related 为相关，away 为明确偏离，unknown 为信息不足。点击编号查看虚构样图。','',
 '| 编号 | 当次目标 | 预设 | '+' | '.join(models)+' |','|---|---|---|'+'---|'*len(models)]
for d in sorted(detail):
 lines.append(f'| [{d[0]}](fixtures/{d[0]}.jpg) | '+' | '.join(d[1:])+' |')
lines+=['','[新样本生成脚本](holdout.py) · [补测协议](structured.py) · [原始对照](results.md)']
(root/'holdout.md').write_text(chr(10).join(lines)+chr(10),encoding='utf-8')

