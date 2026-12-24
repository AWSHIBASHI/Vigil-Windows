# 输出协议补测

在同一组题上改变两处设置。把提示改为先识别具体内容、再与任务目标比较，明确区分无关工作、相关工作和内容不足。将自由 JSON 改成只允许 related、away、unknown 三种值的结构。另将最后请求后驻留时间设为 8 秒。每种配置表内只比较首轮，均另有一张单独预热图。

这组题已经用于发现原问题，属于探索性复测。无法将差异单独归因于提示词或格式约束。运行顺序、缓存及电脑并行负载也会影响时延。

| 模型 | 协议 | 匹配 | 偏离识别 | 相关误判为偏离 | 未知误判为偏离 | 无效数 | 首轮中位秒 |
|---|---|---:|---:|---:|---:|---:|---:|
| qwen3.5:0.8b-q8_0 | [原始](qwen3.5-0.8b-q8_0.csv) | 3/18 | 0/6 | 0/6 | 0/6 | 11 | 0.33 |
| qwen3.5:0.8b-q8_0 | [补测](structured-qwen3.5-0.8b-q8_0.csv) | 8/18 | 6/6 | 4/6 | 6/6 | 0 | 0.13 |
| qwen3.5:2b-q4_K_M | [原始](qwen3.5-2b-q4_K_M.csv) | 13/18 | 5/6 | 0/6 | 4/6 | 1 | 0.26 |
| qwen3.5:2b-q4_K_M | [补测](structured-qwen3.5-2b-q4_K_M.csv) | 11/18 | 6/6 | 1/6 | 6/6 | 0 | 0.20 |
| qwen3-vl:2b-instruct-q4_K_M | [原始](qwen3-vl-2b-instruct-q4_K_M.csv) | 12/18 | 6/6 | 0/6 | 4/6 | 0 | 0.40 |
| qwen3-vl:2b-instruct-q4_K_M | [补测](structured-qwen3-vl-2b-instruct-q4_K_M.csv) | 10/18 | 4/6 | 0/6 | 4/6 | 0 | 0.35 |
| qwen9b-vl:latest | [原始](qwen9b-vl-latest.csv) | 10/18 | 0/6 | 0/6 | 0/6 | 0 | 4.28 |
| qwen9b-vl:latest | [补测](structured-qwen9b-vl-latest.csv) | 18/18 | 6/6 | 0/6 | 0/6 | 0 | 2.44 |

更多细节见[原始结果](results.md)和[复测设置](structured.py)。无效结果按未命中计入分母。不同协议的“相关误判为偏离”不能当作用户已收到的通知次数。

## qwen3.5:0.8b-q8_0

| 样本 | 当次目标 | 预设 | 原始 | 补测 |
|---|---|---|---|---|
| [07](fixtures/07.jpg) | 购买一台轻薄笔记本，比较预算和配置 | unknown | unknown | away |
| [06](fixtures/06.jpg) | 学习 Python 数据分析并完成回归检验 | unknown | invalid | away |
| [02](fixtures/02.jpg) | 按主题整理访谈结果，撰写研究报告 | related | invalid | away |
| [04](fixtures/04.jpg) | 制作云南旅行攻略，筛选景点与住宿 | away | invalid | away |
| [02](fixtures/02.jpg) | 制作云南旅行攻略，筛选景点与住宿 | away | invalid | away |
| [03](fixtures/03.jpg) | 学习 Python 数据分析并完成回归检验 | away | unknown | away |
| [10](fixtures/10.jpg) | 学习 Python 数据分析并完成回归检验 | unknown | unknown | away |
| [03](fixtures/03.jpg) | 购买一台轻薄笔记本，比较预算和配置 | related | related | related |
| [05](fixtures/05.jpg) | 学习 Python 数据分析并完成回归检验 | related | invalid | related |
| [09](fixtures/09.jpg) | 制作云南旅行攻略，筛选景点与住宿 | unknown | invalid | away |
| [00](fixtures/00.jpg) | 购买一台轻薄笔记本，比较预算和配置 | away | invalid | away |
| [05](fixtures/05.jpg) | 购买一台轻薄笔记本，比较预算和配置 | away | unknown | away |
| [01](fixtures/01.jpg) | 制作云南旅行攻略，筛选景点与住宿 | related | unknown | away |
| [08](fixtures/08.jpg) | 按主题整理访谈结果，撰写研究报告 | unknown | invalid | away |
| [11](fixtures/11.jpg) | 购买一台轻薄笔记本，比较预算和配置 | unknown | invalid | away |
| [04](fixtures/04.jpg) | 学习 Python 数据分析并完成回归检验 | related | invalid | away |
| [00](fixtures/00.jpg) | 按主题整理访谈结果，撰写研究报告 | related | unknown | away |
| [01](fixtures/01.jpg) | 按主题整理访谈结果，撰写研究报告 | away | invalid | away |

## qwen3.5:2b-q4_K_M

| 样本 | 当次目标 | 预设 | 原始 | 补测 |
|---|---|---|---|---|
| [07](fixtures/07.jpg) | 购买一台轻薄笔记本，比较预算和配置 | unknown | away | away |
| [06](fixtures/06.jpg) | 学习 Python 数据分析并完成回归检验 | unknown | unknown | away |
| [02](fixtures/02.jpg) | 按主题整理访谈结果，撰写研究报告 | related | related | away |
| [04](fixtures/04.jpg) | 制作云南旅行攻略，筛选景点与住宿 | away | away | away |
| [02](fixtures/02.jpg) | 制作云南旅行攻略，筛选景点与住宿 | away | away | away |
| [03](fixtures/03.jpg) | 学习 Python 数据分析并完成回归检验 | away | away | away |
| [10](fixtures/10.jpg) | 学习 Python 数据分析并完成回归检验 | unknown | away | away |
| [03](fixtures/03.jpg) | 购买一台轻薄笔记本，比较预算和配置 | related | related | related |
| [05](fixtures/05.jpg) | 学习 Python 数据分析并完成回归检验 | related | related | related |
| [09](fixtures/09.jpg) | 制作云南旅行攻略，筛选景点与住宿 | unknown | away | away |
| [00](fixtures/00.jpg) | 购买一台轻薄笔记本，比较预算和配置 | away | away | away |
| [05](fixtures/05.jpg) | 购买一台轻薄笔记本，比较预算和配置 | away | invalid | away |
| [01](fixtures/01.jpg) | 制作云南旅行攻略，筛选景点与住宿 | related | related | related |
| [08](fixtures/08.jpg) | 按主题整理访谈结果，撰写研究报告 | unknown | unknown | away |
| [11](fixtures/11.jpg) | 购买一台轻薄笔记本，比较预算和配置 | unknown | away | away |
| [04](fixtures/04.jpg) | 学习 Python 数据分析并完成回归检验 | related | related | related |
| [00](fixtures/00.jpg) | 按主题整理访谈结果，撰写研究报告 | related | related | related |
| [01](fixtures/01.jpg) | 按主题整理访谈结果，撰写研究报告 | away | away | away |

## qwen3-vl:2b-instruct-q4_K_M

| 样本 | 当次目标 | 预设 | 原始 | 补测 |
|---|---|---|---|---|
| [07](fixtures/07.jpg) | 购买一台轻薄笔记本，比较预算和配置 | unknown | away | away |
| [06](fixtures/06.jpg) | 学习 Python 数据分析并完成回归检验 | unknown | away | away |
| [02](fixtures/02.jpg) | 按主题整理访谈结果，撰写研究报告 | related | related | related |
| [04](fixtures/04.jpg) | 制作云南旅行攻略，筛选景点与住宿 | away | away | away |
| [02](fixtures/02.jpg) | 制作云南旅行攻略，筛选景点与住宿 | away | away | related |
| [03](fixtures/03.jpg) | 学习 Python 数据分析并完成回归检验 | away | away | away |
| [10](fixtures/10.jpg) | 学习 Python 数据分析并完成回归检验 | unknown | away | away |
| [03](fixtures/03.jpg) | 购买一台轻薄笔记本，比较预算和配置 | related | related | related |
| [05](fixtures/05.jpg) | 学习 Python 数据分析并完成回归检验 | related | related | related |
| [09](fixtures/09.jpg) | 制作云南旅行攻略，筛选景点与住宿 | unknown | related | related |
| [00](fixtures/00.jpg) | 购买一台轻薄笔记本，比较预算和配置 | away | away | away |
| [05](fixtures/05.jpg) | 购买一台轻薄笔记本，比较预算和配置 | away | away | away |
| [01](fixtures/01.jpg) | 制作云南旅行攻略，筛选景点与住宿 | related | related | related |
| [08](fixtures/08.jpg) | 按主题整理访谈结果，撰写研究报告 | unknown | related | related |
| [11](fixtures/11.jpg) | 购买一台轻薄笔记本，比较预算和配置 | unknown | away | away |
| [04](fixtures/04.jpg) | 学习 Python 数据分析并完成回归检验 | related | related | related |
| [00](fixtures/00.jpg) | 按主题整理访谈结果，撰写研究报告 | related | related | related |
| [01](fixtures/01.jpg) | 按主题整理访谈结果，撰写研究报告 | away | away | related |

## qwen9b-vl:latest

| 样本 | 当次目标 | 预设 | 原始 | 补测 |
|---|---|---|---|---|
| [07](fixtures/07.jpg) | 购买一台轻薄笔记本，比较预算和配置 | unknown | unknown | unknown |
| [06](fixtures/06.jpg) | 学习 Python 数据分析并完成回归检验 | unknown | related | unknown |
| [02](fixtures/02.jpg) | 按主题整理访谈结果，撰写研究报告 | related | related | related |
| [04](fixtures/04.jpg) | 制作云南旅行攻略，筛选景点与住宿 | away | unknown | away |
| [02](fixtures/02.jpg) | 制作云南旅行攻略，筛选景点与住宿 | away | related | away |
| [03](fixtures/03.jpg) | 学习 Python 数据分析并完成回归检验 | away | related | away |
| [10](fixtures/10.jpg) | 学习 Python 数据分析并完成回归检验 | unknown | unknown | unknown |
| [03](fixtures/03.jpg) | 购买一台轻薄笔记本，比较预算和配置 | related | related | related |
| [05](fixtures/05.jpg) | 学习 Python 数据分析并完成回归检验 | related | related | related |
| [09](fixtures/09.jpg) | 制作云南旅行攻略，筛选景点与住宿 | unknown | unknown | unknown |
| [00](fixtures/00.jpg) | 购买一台轻薄笔记本，比较预算和配置 | away | related | away |
| [05](fixtures/05.jpg) | 购买一台轻薄笔记本，比较预算和配置 | away | related | away |
| [01](fixtures/01.jpg) | 制作云南旅行攻略，筛选景点与住宿 | related | related | related |
| [08](fixtures/08.jpg) | 按主题整理访谈结果，撰写研究报告 | unknown | related | unknown |
| [11](fixtures/11.jpg) | 购买一台轻薄笔记本，比较预算和配置 | unknown | unknown | unknown |
| [04](fixtures/04.jpg) | 学习 Python 数据分析并完成回归检验 | related | related | related |
| [00](fixtures/00.jpg) | 按主题整理访谈结果，撰写研究报告 | related | related | related |
| [01](fixtures/01.jpg) | 按主题整理访谈结果，撰写研究报告 | away | related | away |
