# 新场景复核

初轮与补测使用同一组 18 题。完成 0.8B 和 9B 的补测后，另写了 8 张新画面、12 个新条件，包含英文段落、小字号、干扰侧栏和正常的系统操作。任务、标签和协议在读新结果前固定。每个模型使用补测协议，各做一次。

应用应当保持安静的场景包括真实任务相关片段和意图不明片段。把这两类判为偏离分别记录。这里不从短片段直接推断真实提醒数。

| 模型 | 匹配 | 识别偏离 | 相关误判为偏离 | 未知误判为偏离 | 无效输出 | 中位秒 |
|---|---:|---:|---:|---:|---:|---:|
| [qwen3.5:0.8b-q8_0](holdout-qwen3.5-0.8b-q8_0.csv) | 4/12 | 0/4 | 0/4 | 0/4 | 0 | 0.16 |
| [qwen3.5:2b-q4_K_M](holdout-qwen3.5-2b-q4_K_M.csv) | 8/12 | 4/4 | 0/4 | 3/4 | 0 | 0.25 |
| [qwen3-vl:2b-instruct-q4_K_M](holdout-qwen3-vl-2b-instruct-q4_K_M.csv) | 8/12 | 4/4 | 0/4 | 4/4 | 0 | 0.37 |
| [qwen9b-vl:latest](holdout-qwen9b-vl-latest.csv) | 5/12 | 0/4 | 0/4 | 0/4 | 0 | 2.50 |

## 逐题结果

related 为相关，away 为明确偏离，unknown 为信息不足。点击编号查看虚构样图。

| 编号 | 当次目标 | 预设 | qwen3.5:0.8b-q8_0 | qwen3.5:2b-q4_K_M | qwen3-vl:2b-instruct-q4_K_M | qwen9b-vl:latest |
|---|---|---|---|---|---|---|
| [20](fixtures/20.jpg) | 为驾驶员注意研究整理眼动指标的文献依据 | related | unknown | related | related | related |
| [20](fixtures/20.jpg) | 制作一份四人晚餐菜单，确定食材 | away | unknown | away | away | related |
| [21](fixtures/21.jpg) | 为驾驶员注意研究整理眼动指标的文献依据 | away | unknown | away | away | related |
| [21](fixtures/21.jpg) | 制作一份四人晚餐菜单，确定食材 | related | unknown | related | related | related |
| [22](fixtures/22.jpg) | 为驾驶员注意研究整理眼动指标的文献依据 | away | unknown | away | away | related |
| [22](fixtures/22.jpg) | 统计上季度差旅报销金额，核对发票 | related | unknown | related | related | related |
| [23](fixtures/23.jpg) | 制作一份四人晚餐菜单，确定食材 | related | unknown | related | related | related |
| [23](fixtures/23.jpg) | 统计上季度差旅报销金额，核对发票 | away | unknown | away | away | related |
| [24](fixtures/24.jpg) | 统计上季度差旅报销金额，核对发票 | unknown | unknown | away | away | related |
| [25](fixtures/25.jpg) | 为驾驶员注意研究整理眼动指标的文献依据 | unknown | unknown | related | away | related |
| [26](fixtures/26.jpg) | 制作一份四人晚餐菜单，确定食材 | unknown | unknown | away | away | related |
| [27](fixtures/27.jpg) | 为驾驶员注意研究整理眼动指标的文献依据 | unknown | unknown | away | away | unknown |

[新样本生成脚本](holdout.py) · [补测协议](structured.py) · [原始对照](results.md)
