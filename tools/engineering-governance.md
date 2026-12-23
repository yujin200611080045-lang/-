# be 全系统工程治理 / 2026-12-23

## 目标与边界
保留现有功能、数据、美化及角色设定；逐步降低耦合与技术债务。不得通过删除、跳过或弱化关键测试掩盖失败。与家园美术更新独立；数据安全及闪退可优先处理。每次更新前核实最新 main，原子提交且不得覆盖并行窗口的改动。代码提交、部署完成和实机验证分别记录。

## 阶段
| 阶段 | 内容 | 验收 |
|---|---|---|
| 01 | 系统基线和模块依赖 | 可重复审计，保留失败名单 |
| 02 | 恢复回归测试 | 逐项查证，修复真实缺陷及过时测试；无新增失败 |
| 03 | 技术债务 | 依据调用关系及测试清理，不盲删 |
| 04 | 状态与持久化 | 统一事务、角色与面具隔离 |
| 05 | 主程序拆分 | 小步迁移，保持行为及旧接口 |
| 06 | 认知中枢 | 明确归档、检索、APP接口及作用域 |
| 07 | 异步治理 | 任务、取消、定时器、事件监听清晰 |
| 08 | 家园资源 | 资源追踪、重复进出、实际 iPhone 崩溃排查 |
| 09 | 数据安全 | 迁移、备份、恢复、隔离及安全测试 |
| 10 | 发布门槛 | 回归、端到端、性能预算、实机验证 |

## 基线
- 版本：101634；提交：511aa7ee524fbb1d190d4867f39f86581a8c2f91
- 历史 CI：634 / run 51116952154，711 项，671 通过，40 失败。语法、图纸、家园性能专项通过；未通过不代表全部是真实运行缺陷。
- 632/633 实机曾闪退，单人物纹理估计 125.18 MiB，633 动态几何体 92→368；原因尚未定位。
- lab.html：8500 行、838 个具名函数声明、69 个样式块、70 个不同全局接口引用。指标为文本统计，不是 AST 精确解析。

| 目录 | 代码文件 | 字节 | 测试文件 |
|---|---:|---:|---:|
| .github | 1 | 3090 | 0 |
| account-service | 4 | 40421 | 1 |
| app | 38 | 227140 | 0 |
| be-preview | 341 | 4161350 | 171 |
| be-preview/homestead | 212 | 1432388 | 52 |
| bridge | 4 | 36912 | 0 |
| deploy.sh | 1 | 382 | 0 |
| games | 2 | 27611 | 0 |
| models | 1 | 8003 | 0 |
| music-service | 5 | 34275 | 2 |
| role-message-service | 2 | 16506 | 1 |
| social-service | 3 | 25727 | 1 |
| tools | 27 | 109126 | 0 |

## 主要依赖关系（初步）
```mermaid
flowchart TD
  Boot[phone-boot.mjs] --> Global[window.__be 接口]
  Global --> Main[lab.html 页面与业务调度]
  Main --> Global
  Boot --> Store[phone-store / history index / account]
  Boot --> Cog[cognitive-core / cognitive-hub]
  Boot --> Apps[desktop / offline / offstage / role messages 等]
  Main --> Home[homestead/app]
  Home --> Scene[homestead/scene]
  Scene --> Assets[地形、植被、人物、动物、家具]
```
为人工高层示意，不是完整调用图。使用 `node tools/engineering-audit.mjs` 生成基于 Git tracked 文件的静态清单及相对模块依赖、全局接口引用；不解析动态表达式或运行时调用。生成报告输出到 stdout，避免将历史版本作为现行代码重复统计。

## 40 项待核实基线
1. [x] chat offers every available capability independent of user words, loads details only on voluntary intent
2. [x] real transcript renderer preserves timestamps, edits, cards and avatar changes
3. [x] both formal N2 layouts apply one expression rule, preserve identity, actual history and output protocol
4. [x] be-preview/cognitive-links-scheduling.test.mjs
5. [x] be-preview/cognitive-n2-restoration.test.mjs
6. [x] be-preview/cognitive-online-portrayal.test.mjs
7. [x] API fields use native mobile-safe text input and mask the token without invoking password suggestions when supported
8. [x] production boot never invokes personal cleanup; historical research requires opt-in
9. [x] automatic reflection discovers all enabled role branches and saves out-of-order results without overwriting
10. [x] same-role stale result is discarded while a different role still commits
11. [x] role chooser prioritizes active spaces and opens selected role without switching chat identity
12. [x] meal scene uses character-specific living conditions and world, not a fixed table template
13. [x] couple shares are searchable cognitive materials with scoped ownership, timestamp and no image inference
14. [x] chat prompts expose only current pair real meal records and real share control; invalid or rerolled actions are stripped
15. [x] heart is the single collapsed navigation and five equal areas put shared life in the middle
16. [x] all five independently rendered pages retain real feature links and selected category
17. [x] pending spaces keep invitation actions and cannot access category menu
18. [x] each active feature is owned by exactly one category; no redundant chat shortcut
19. [x] home displays existing dates, gifts, unlocked achievements and photos but no editing controls
20. [x] settings is one utility and owns all existing management routes
21. [x] chat space and meal markers are mutually exclusive, hidden on reroll; role context stays scoped
22. [x] autonomy integration persists lease first; abstains, commits only actual records and does not retry on refresh
23. [x] creation desktop entry
24. [x] structured author output compiles to valid offline HTML while free HTML remains supported
25. [x] deep archive enforces distinct lengthy records, all address axes and multipart conclusion evidence
26. [x] major built-in page surfaces and the old paper reader use neutral palette variables
27. [x] desktop integration activates real app and clears polling when navigating away
28. [x] client loads real profiles, routes friendship request with explicit identity, and reports absent backend
29. [x] home lobby makes explicit authenticated invitations and does not pretend 3D visits are ready
30. [ ] be-preview/phone-offline-bridge.test.mjs
31. [x] literary titles are required every generation without changing the strict format, body length or state protocol
32. [ ] be-preview/phone-offline.test.mjs
33. [x] production opens real todo list, updates before clock early return and immediately after successful save
34. [x] local saves remain immediate; repeated snapshots coalesce and identical saved data does not upload twice
35. [x] automatic reflection timer cancels on background and resumes without replaying missed ticks
36. [x] scoped normal chat defers only its usage log snapshots
37. [x] real private chat pipeline switches to B, sends, and completes B before A without mixing model, history, or cognition
38. [x] failed A save does not roll back successful B reply, memory, or current chat status
39. [x] saving an edited role with history uses same identity and preserves chat, memory and cognition
40. [x] preferences evolve, role isolation and cognition state are not replaced

## 进度
- 阶段01：已完成基线统计、风险登记，新增可重复审计工具；需验证工具实际运行。
- 阶段02：下一步从真实聊天渲染/并行及持久化缺陷入手，核实测试夹具是否与现行代码匹配；不得直接替换原有行为。

- 阶段02第一批：补齐 chat-prompt-cleanup 测试中委托所未启用及创作未启用的依赖，补齐 chat-row-patch 中普通主题、无翻译的测试环境。保留原断言，未改变正式代码；等待 CI 确认两项是否恢复。审计工具独立测试工作流已新增，等待运行。

- 阶段01验收通过：Engineering audit run 51121750193 success。阶段02第一批经 Phone regression run 51121750261 验证，673/711 通过、38 失败，无新增失败；项目1、2恢复。
- 阶段02第二批：修复 phone-performance 测试的缺失依赖（视频任务忙碌状态、委托所/关联账号定时任务）及 requestDirect 截取边界；截取工具新增明确边界断言，保留原业务断言。待 CI 验证，未改正式逻辑。

- 阶段02第二批已通过 CI 51122139868：676/711 通过，35 失败，无新增失败。项目34–36恢复。
- 阶段02第三批：并行聊天测试补齐新手机操作及翻译接口；并行反思测试补齐记忆归档计划、状态校验及现行保存接口。独立测试场景明确无长期记忆待归档；保留原并发、隔离、回滚和过期结果断言。待 CI 验证，不代表正式缺陷已修复。

- 阶段02第三批 CI 51122673814：680/711 通过、31 失败，无新增失败；项目9、10、37、38恢复。
- 第四批第一步：表达规则测试对齐当前独立心声/认知/操作协议；共同回忆测试使用当前有证据的引用记录，并增加旧ID及无影响证据不建立共同回忆链接的负向检查。未修改正式提示词或记忆算法。待 CI。N2迁移与旧生活用语仍待单独核实。

- 第四批第一步 CI 51123198908：682/711 通过，29失败，无新增失败；项目3、4恢复。第二步更新 N2 测试入口至 onlinePresetBlocks/renderOnlinePreset，验证角色名替换、现行聊天规则；补充真实请求路径中未启用的搜索、视觉、创作、关联账号及自主请求依赖。保留完整角色资料、世界书顺序、隔离及API调用断言。待 CI；未改变正式提示词。

- 第四批第二步 CI 51123616792：683/711 通过、28失败；N2测试恢复，无新增失败。
- 第五批：角色编辑测试补齐现行面具及关系网初始化依赖，新增初始化网络失败仍保留已保存角色卡及历史数据的回归断言。穿搭测试区分角色私有完整穿搭记录和认知中枢有限聚合视图，新增不暴露完整穿搭及其他角色隔离断言。未改变生产逻辑，待CI验证。

- 第五批 CI 51124184044：685/711 通过、26失败，无新增失败；项目39、40恢复，新增角色保存后关系初始化失败及私有穿搭隔离断言通过。
- 第六批：线下桥接测试接入真实 offlineWorldBookContext 并补齐未启用的初始关系/委托所接口；篇章标题计数和人物一致性测试对齐现行文本，保留人设优先、文风不得改写人物、对白与叙述分离等约束。待CI，未改变正式逻辑。

- 第六批 CI 51124699464：686/711 通过，25失败；篇章标题计数恢复，线下桥接与核心测试仍需继续核实。
- 第七批：情侣空间餐食及自主任务测试补齐现行角色世界书作用域、prepareApp、账号互通解析、主题节点及视觉授权；保持原业务断言。待CI验证，未修改生产逻辑。

- 第七批 CI 51125440418：692/711 通过、19失败，无新增失败，项目11–14、21–22恢复。
- 第八批：情侣空间导航测试加载真实主题应用、关联账号状态与设置渲染逻辑；现行账号互通入口纳入分类及管理路由检查，新增未开通空间不能登录及互通范围验证。保留原有导航、收藏、设置、角色隔离断言；待CI，未修改生产逻辑。

- 第一批阶段性发布 V0.10.1.635：此前已验收692/711（原有19项失败），第八批已合并待验收。仅测试、审计及版本标识变更，正式业务逻辑不变。发布不代表阶段02完成，剩余失败继续追踪。

- 第八批及635发布 CI 51126181164 / 51126395850：698/711通过，13失败，无新增失败；项目15–20恢复，家园专项通过。
- 第九批：联机测试使用现行UID授权、发现及收件箱接口，模拟DOM样式和监听器生命周期并验证卸载清理；待办测试适配个人日程入口与用户保存接口，保留保存失败不刷新断言。待CI验证，未修改生产逻辑。

- 第九批 CI 51204920621：702/711通过，9失败，项目27–29、33恢复，无新增失败。
- 第十批：启动清理测试验证正式版本禁用开发者模式及隐藏研究入口；造物测试验证游戏APP内部入口和旧桌面布局迁移；档案引擎测试验证明确选择与自由创作的区别，短正文负例改用末章并保留被引用证据，避免先触发无关证据错误。待CI，未修改生产逻辑。

- 第十批 CI 51205297011：706/711通过，5失败，无新增失败；项目8、23–25恢复。
- V0.10.1.636 阶段性发布：修复线下总结对 raw 世界书文本错误执行 JSON.parse 导致保存失败的问题；提示词继续使用原始纯文本，标题元数据从相同作用域、相同查询的结构化结果读取。新增真实标题记录验证；同步API后台就绪保护及主题资源版本断言。线上人物塑造与线下认知边界尚需核实，不将其标记完成。待CI与部署确认。

- 636 CI 51205974146：708/711通过，3失败，无新增失败；项目7、26恢复，线下世界书保存回归已越过原失败点。
- V0.10.1.637：整理认知协议旧叙述用语，保留故事情境与外部现实证据边界；不修改状态计算或原始N2。线下回归验证现行常驻语言资料、去重、跨方式个人生活资料与当前场景优先规则；不恢复已退役的语言开关。同步缓存版本，待CI验收，不提前宣布阶段02结束。

- 637 CI 51206990949：709/711通过，2失败；线上人物塑造已通过，项目6恢复。
- 第十二批：线下记忆测试以相关查询验证旧总结召回，普通问候不强制注入无关旧档案；缺失元数据的篇章以明确对白验证证据捕获，保留历史清理、作者私想隔离、来源引用断言。未改生产逻辑，待CI。

- 第十二批 CI 51208002496：709/711通过，2项仍未通过。原先失败点已越过；第十三批进一步验证未知位置不推断同房，以及具有可区分主题的相关记忆检索（数字编号不是现行中文词元的识别目标）。未修改生产逻辑，待CI。

- 第十三批 CI 51208737989：709/711通过；两线下测试均通过前轮失败点，剩余断言为旧时间线标题及旧位置结论。第十四批同步实际标题，保留原文去重、完整时间线与历史截断检查；位置验证明确未知房间不自行推断异地。待CI，未改变生产逻辑。
