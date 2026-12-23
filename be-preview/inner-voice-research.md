# 心声研究与增量优化档案
当前版本 V0.10.1.656；仅 N2 私聊正式心声。保留 C01–C16、认知连续性、原始人设语言及所有输出字段。用户此前要求跳过模型对照实验，保留工程回归。
## 文献与机制
- Alderson-Day & Fernyhough (2015), Inner Speech: Development, Cognitive Functions, Phenomenology, and Neurobiology. https://doi.org/10.1037/bul0000021 。内言语具有凝缩/展开、内在对话与个体差异；映射 I01、I02、I04。
- Heavey & Hurlburt (2008), The phenomena of inner experience. https://doi.org/10.1016/j.concog.2007.12.006 。自然内在体验不限于内言语；也包括感觉、意象及无符号思考。样本与方法有限，不采用固定频率；映射 I05。
- Christoff et al. (2016), Mind-wandering as spontaneous thought: a dynamic framework. https://doi.org/10.1038/nrn.2016.113 。自发思维的动态约束及变化；映射 I03。
- I06 为项目自身的认识边界与表达分离工程规则，非论文直接验证的 LLM 效果。
## 台账
I01 内言语而非叙述；I02 凝缩与展开；I03 注意与自发思维；I04 内在对话与未决思绪；I05 非语言体验的最小文本表示；I06 私密性、认识边界与行动分离。
## 实施及限制
在既有 chatVoiceInstructions 内加入一次原创正反对照，不创建新系统。非空心声继续必填；省略号等只作为无明确内言语时的可选文本表示，不声称符号等于真实非语言体验。认知中枢明确不要求心声复盘或导出行动。未修改 UI、存档、译文、请求链。学术研究针对人类而非本项目生成效果；后续按 I 编号迭代，不重新堆叠全部规则。

## V0.10.1.655 · 第二阶段：注意力与多线思维
依据已核对的 Christoff et al. (2016), https://pubmed.ncbi.nlm.nih.gov/27654862/ 及 https://www.nature.com/articles/nrn.2016.113 ：思维的动态变化受自动及有意约束，不等同于固定频率的离题；情绪显著性可吸引并维持注意。工程转化：I07 注意竞争、I08 自然思绪转移、I09 未完成思绪。I03 保留作为总原则；I07–I09 描述具体反例与可选行为，不要求同时处理多个思路、不强制并行认知或随机跳跃。复用 subjectiveContinuityRule 中已有 pastInnerVoice、pastUnspokenWords，不新增思维线程字段、存档或 API，不声称真实并行思维或论文直接验证模型表现。保留非空心声和语言习惯；不做模型对照实验。

## V0.10.1.656 · 第三阶段：意识连续性
I10 时间连续性、I11 认识修订。沿用已存 pastInnerVoice、pastUnspokenWords、近期三轮上下文及已有情绪时间演化；为近期原始心声投影补齐 elapsedMinutes，使未启用认知中枢时也具有客观间隔依据。该值不是持续思考时长，不产生中间心声，不重新生成历史，不新增持久字段。已有认知情境具备同名时间字段。保留角色/面具范围及三轮预算。理论线索为自发思维动态框架与现有主观体验连续性研究方向；I10–I11 是工程假设，未验证生成效果。
