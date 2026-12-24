# 本地视觉判断试验

[原始对照](results.md) ｜ [提示与格式补测](variant.md) ｜ [新场景复核](holdout.md)

## 三个问题

1. 日常版当前的提示词和响应格式下，哪些模型能看图、按要求返回结果？原始对照每个模型先预热，然后做 18 题，重复三轮。
2. 如果更明确地定义“偏离”，并限制输出格式，能否减少漏判和失败？补测在同一套题上做一次。输出格式与提示一起变动，此轮无法单独识别两者的影响。
3. 换到没有用来调提示的 12 个新条件，模型是否仍能分清内容、目标和侧栏？新场景沿用补测的设定，未根据新题改答案。

所有图均由脚本自行排版。没有截取桌面，也没有访问日常版的数据文件。先读 [新场景复核](holdout.md)，点开编号查看图片，判断题目的参考标签是否符合你的标准。第 20～23 号分别配两个不同目标。第 24～27 号没有充分活动内容，应该允许系统保持沉默。

## 复现

脚本使用 Python 3、requests、Pillow、微软雅黑字体、nvidia-smi 及 Ollama 的本机 API。运行前确认目标服务已具备相同模型和摘要。下例在本目录运行。按顺序单独测试，每次需等待模型自然卸载。脚本只为本次单机实验编写，不用于生产运行。重新执行会覆盖相应的实验 CSV。

```powershell
python test_local.py fixtures
python holdout.py fixtures
python test_local.py qwen3.5:2b-q4_K_M 11458 3
python structured.py qwen3.5:2b-q4_K_M 11458
python holdout.py qwen3.5:2b-q4_K_M 11458
python summarize.py
python review_variant.py
python review_holdout.py
```

实验中 11434 为原有 Ollama 服务，11458 为临时隔离服务，模型缓存放在 bench/runtime。临时服务测完关闭。需要复现时只对新进程指定 OLLAMA_MODELS 为该目录绝对路径，OLLAMA_HOST 为 127.0.0.1:11458，OLLAMA_NUM_PARALLEL 为 1，OLLAMA_MAX_LOADED_MODELS 为 1。不要更改日常服务或向其添加测试模型。

CSV 中 warmup 是加载测试，不能计入匹配率。模型报告的显存和整卡空闲量变化是两个口径。短时间集中请求不能用来外推全天耗电量、风扇噪声或并行程序受影响程度。
