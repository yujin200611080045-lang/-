# 线上交流行为研究与增量优化档案
版本：V0.10.1.648。范围：N2 私聊；保留原人设、世界书、语言、认知及输出协议。用户决定不做多组模型对照实验；仍保留代码回归检查。未宣称模型效果已经验证。
## 长期计划
固定现有人设锚定、人格呈现、信息量、心理活动、独立生活、线上语言架构；新增机制先查重，按缺失项修订，不重复重构。后续研究积累在本档案，记录来源、机制、冲突、状态与版本。研究库不全部注入请求。
## 机制台账
| ID | 研究线索 | AI 偏差 | 本版处理 |
|---|---|---|---|
| C01 | 交感性交流（phatic communication） | 将闲谈当待解决任务 | 正反行为对照 |
| C02 | Sacks, Schegloff & Jefferson (1974), A Simplest Systematics for the Organization of Turn-Taking for Conversation | 单轮替双方完成话题 | 限制闲聊推进，完整回答例外 |
| C03 | Clark & Brennan (1991), Grounding in Communication | 重述共同知识、解释笑点 | 高语境选择 |
| C04 | Herring (1999), Interactional Coherence in CMC | 强制完整叙事、线上转线下 | 线上独立交流，真实邀约例外 |
| C05 | 自我披露与话题组织（后续补具体文献） | 生活汇报、刻意细节 | 状态与台词分离 |
| C06 | 语用推理、关系性沟通（后续补具体文献） | 每轮情感总结、追问 | 表达完成即停止 |
参考预设：白狗肘机2.0、e心一叙v3.5、咪咪预设6.0；仅记录机制，不复制作者原文、例句或商业化受限内容。论文支持的交流规律与对 LLM 的工程假设应区分；上述规则是原创实现，不代表论文验证了本项目效果。
## 本版实施
lab.html 的现有 onlinePresetBlocks 保持不动，统一加入原创 onlineInteractionContrast，集中与分层布局均经 renderOnlinePreset 使用。认知表达规则仅澄清生活推进不等于聊天行动任务。未添加请求、模型、字段或存档迁移。后续优先审查末端认知指令及真实用户反馈，按 ID 局部修订。

## V0.10.1.649 · 第二批增量
| ID | 研究线索 | AI 偏差 | 本版处理 |
|---|---|---|---|
| C07 | Riou (2017), Transitioning to a new topic in American English conversation, doi:10.1016/j.pragma.2017.06.015；Zouinar & Velkovska (2017), Talking about things | 机械评价、随机切题 | 语境触发的延续与转移 |
| C08 | Herring (1999), Interactional Coherence in CMC, doi:10.1111/j.1083-6101.1999.tb00106.x | 字面化玩笑、解释笑点 | 保留线上语言游戏框架 |
| C09 | 会话参与与立场表达（工程假设，待补专项文献） | 只有面向用户的反馈 | 自身观点与表达动机 |
| C10 | Clark & Brennan (1991), Grounding in Communication | 过度猜测或机械澄清 | 按理解需要修复 |
来源链接：https://doi.org/10.1016/j.pragma.2017.06.015 ；https://doi.org/10.1111/j.1083-6101.1999.tb00106.x ；https://www.benjamins.com/online/prag/articles/prag.27.3.04zou
新增四项直接进入既有对照块，不新增注入层、不改存档或调用链。保留 C01–C06；重要事务、真实邀约、人设语言及完整回答例外保持有效。C07–C10 为工程转化，不声称研究直接验证 AI 效果。后续优先压缩重复规则，而非无限扩充常驻提示词。
