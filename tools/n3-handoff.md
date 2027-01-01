# 第五阶段持续验收表 · 2027-01-01

固定九阶段计划，当前先完成第五阶段。基线 [V1002](https://github.com/yujin200611080045-lang/-/commit/0c5ced39e8b8fa16e7b4e29998fdf98b073668b9)。下文旧条目保留为历史记录。每批修改同步更新受影响的行，注明版本、证据和未过项。未经复测保留原状态。原始 V950 存档、用户资料与成长记录保留。

**V1002 复现问题 P5-03（V1004 已阻止歧义定位，条件检索待验）**。两种布局都把恋人示例标成同事聊天的参考。只确认提示中的定位偏差，无法推断模型一定照用。先处理同分歧义，再处理可靠的关系及场景条件。无依据不推断关系阶段。

证据分为本轮直接运行、源码核对、历史记录和未验。模块通过不代表完整请求通过，完整请求通过也不代表真实语感通过。下表 N 指 be-preview/online-n3.mjs，R 指 tools/n3-request.test.mjs。依据包括用户固定计划、活人感方案第 3–9 节和用户截图。七份作者作品用于比较，未复制进预设。方案汇总的 51 项并非 51 条已验收结论。

|编号与需求依据|实现与送入位置|版本和证据|后续验收或防退化条件|
|---|---|---|---|
|01 原设保真、人格随情境变化（方案 §5）|N.preset 的 identity、whole-person、language 及 traitGuide|V998–1002 源码，部分|核对开关、自由段落、互斥条件及多模块。原文保留，强化不覆盖作者语言|
|02 共同语境、闲聊与留白（微信碎片化、用户二选一截图）|N.preset conversation、N.assemble 末段|V1004 固定请求通过，体验未验|两布局末段一次，真实选择保留。观察跨角色是否仍以追问收尾，不靠删问号判断|
|03 按对象和情境定位示例（方案 §4.3）|N.authorExampleCue → coverage.authorExampleCue → N.assemble|V1004 已验证同分、条件标题和原文保留，尚未按关系主动选例|同句不同关系，交换顺序均应指向适用示例或放弃定位。不得改写原卡。R 已有正例、反例与引用用例|
|04 历史用于理解，不强化旧口吻（方案 §5）|N.language、assemble 保留历史|V1004 请求已验证，语感待验|保留承诺和上一轮原话。检查连续模板是否被当作作者示范，未做语感验证|
|05 玩笑、共同语言、事实边界（方案 §7）|N.contrast-8、contrast-15、cognition 与后台反思|V1001 交接记录，V1002 仅核对指令|重放双方使用、拒绝、纠正、撤回、跨面具与回溯。分别检查写入和召回|
|06 心声与正文、未说出口的话（用户要求）|N.inner-expression、distinctUnspoken 与输出解析|V1002 源码，部分|普通轮心声存在，未说出口按需。核对截断、重复和先后顺序，角色口吻另验|
|07 独立禁词库（用户要求）|N.wordingFor、wordingInstruction、validateWording|V1002 源码，部分|区分正文、心声、引用和有意重复。逐词校验不能证明整轮套路消失|
|08 移除专项补丁、保留旧交流机制（固定计划）|N.preset、assemble 与上游注入|V1002 未完成全链对照|用 V950 清单逐项标出保留、合并、删除原因，换话题不添加专项规则|
|09 英文化、功能减负、一次调用（方案 §6）|N.cognition、preset 回退、R 的功能目录与生活更新用例|V1002 部分|检查最终请求中全部内置指令，排除原文和界面标签。分别统计主回复与功能调用，验证重生成、纯中文及混合语种|
|10 世界书与历史隔离（方案 §8A）|N.assemble 深度示例提醒、R 深度及预算用例|V1000–1001 历史记录，未重跑全链|关闭、修改、概率、深度、预算后检查最终请求，示例不得进入授权、记忆和真实聊天|

### 本轮可复现检查

在仓库根目录运行。最后输出用于诊断，不把错误定位固化为正确断言。V1002 两次均输出 line 2，适用示例在第 5 行。定位函数只有资料、查询和角色名参数，按字词重叠计分，同分保留首项。关系提示留给模型自行判断。

```sh
node --input-type=module <<'EOF'
import * as n from './be-preview/online-n3.mjs'
import assert from 'node:assert/strict'
for(const layout of ['single-v1','split-v1']){
 const raw='## 对话示例（恋人）\n用户：刚到家了吗\n角色：想我啦\n## 对话示例（同事）\n用户：刚到家了吗\n角色：到了，谢谢'
 const cue=n.authorExampleCue([{label:'card',text:raw}],'刚到家了吗')
 const a=n.assemble([{role:'system',content:raw},{role:'user',content:'刚到家了吗'}],{layout,authorExampleCue:cue},'当前关系为同事','FEATURES')
 const s=a.map(x=>x.content).join('\n')
 assert.ok(s.includes(raw))
 assert.equal(s.split('Offer a choice only').length,2)
 assert.ok(s.indexOf('Offer a choice only')>s.indexOf('FEATURES'))
 assert.equal(a.at(-1).role,'user')
 assert.equal(n.authorExampleCue([{label:'card',text:raw}],'【引用消息】刚到家了吗\n【回复】嗯'),'')
 console.log(layout,cue)
}
EOF
```

### 发布与测试边界

[1001](https://github.com/yujin200611080045-lang/-/actions/runs/53130512450/job/164525736192) 和 [1002](https://github.com/yujin200611080045-lang/-/actions/runs/53131591907/job/164529119070) 的 regression 作业各 855 通过、55 失败。按失败名称排序完全一致，含 trait-selection.test.mjs 的布局及调用统计测试。不能据此认定根因相同。此作业不等同本地全量或 N3 专项。合并前还需运行 node --test tools/n3-*.test.mjs 和全量回归，记录新旧差异。未使用用户额度。

---

## V958 · 基于 V957 2aa09d7

A 续验。普通和重生成共用请求入口，在异步视觉和搜索前保存配置与资料，能力和搜索证据由 N3 组装。保留 ?online=n2 兼容路径，独立于 V950 档案。
C 部分。无证据搜索声明、截断、主动搜索失败停止，不自动纠错重发。开启搜索且模型主动申请并成功时仍有一次单独统计的结果生成。n3Calls 只统计主回复、实际搜索及结果生成。
本地 node --test tools/n3-request.test.mjs 模拟请求入口，两种布局和操作标记。未覆盖真实页面、完整发送/重生成事务、真实模型和私人存档。
下次先验 A 上游完整请求快照、预算与回退、N2 隔离和重生成截止点，再验 B 翻译和禁词。C 仍需统一 actions、请求去重及搜索规划、视觉、手机操作的调用治理。表情、引用、支付、通话、情侣空间、互通、主页、朋友圈、匿名问答、造物附件、相册、自拍、视觉和联网仍沿用既有功能接口。D–F 未在本次验收。

## V959 · 基于 V958 1c3c0a2

A 重生成边界。N3 使用原回复时间，搜索、视觉及重复检查仅接收目标之前的历史。过滤相册、创作与修订摘要，替换时不继承旧搜索结果。无有效原时间或时间冲突时保留原回复并提示。旧版 N2 保留原时间策略。
本地 node --test tools/n3-request.test.mjs 覆盖重生成入口、模拟保存与历史材料过滤。未验证真实设备。下一步核查普通发送上游快照、整包预算与回退，继续检查旧档缺时间、当前人设与历史版本差异、跨应用撤销和重生成派生数据。B–F 范围沿用上条。

## V960 · 基于 V959 dbd2d1e

普通聊天读取附件事实不再依赖重生成筛选函数。原音乐附件测试和 10 项 N3 请求测试通过。后续阶段同上。

## V961 · 基于 V960 1ec9f27

A 整包文本预算。普通回复与重生成在气泡及贴图说明组装后核算文本，搜索后的结果生成重新核算。自动复用现有三档软预算，模型预设可填字符硬上限。先省可选案例与次要摘要，再裁完整旧轮。明确更正与约定使用词面线索保护，无法保证语义全覆盖。人设、当前输入及上一轮不为达标截断。保存等待前后检查历史是否变化。诊断展示实际删减量，字符与接口 Token 用量分开。
本地 N3 17 项、创作 20 项通过。下一步 A 继续做请求 ID、角色面具分支和配置快照、提交时失效保护、N2 路由及回退实测。未做真实设备、多模型和用户存档验证，B–F 按原交接继续。

V961 测试跟进：保留直传表情用例的原行为断言，用真实请求入口捕获最终图文和字符计数，替换依赖旧函数嵌套写法的字符串匹配。只改测试和交接，无运行时变更。

## V962 · 基于 V961 93cfcec

A 续验。普通私聊和重生成在入口分配请求 ID、固定角色面具分支、截止点、时间和 API 配置，校验原消息、关键身份资料、凭据是否变化。在排队、生成后、提交及失败日志写入时拦截失效结果。保存回复只新增 n3RequestId，旧存档无需迁移。N2 仍由 ?online=n2 显式选择，默认 N3。切换到其他角色不应废弃正在等待的会话。
本地 34 项请求及路由、7 项私聊并发、20 项创作、1 项表情直传通过。补齐此前并发测试缺失的依赖。未做真机和付费模型验证。下一步 A 核查完整认知协议路径隔离、世界书和工具设置的快照时点、长历史校验开销，再验 B。当前保护限于请求期间和已保存消息，不是跨设备、重载或外部操作的持久幂等；C 继续统一操作和额外调用治理。

## V963 · 基于 V962 b66baea

A 认知协议隔离。正式 N3 私聊以结构化状态直接准备认知，跳过旧指令构建与旧行为说明；N2 和其他调用仍走原路径。N3 人设后先放独立语言资料再放后置世界书。请求起点保存世界书、人格开关、禁词和思考引导，搜索、创作、自拍权限变化时阻止旧请求继续；排队识图、搜索规划、手机操作及自拍入库复核。聊天与中枢共用 cognitive-core v189，此间与启动共用 phone-offline v68。
本地 41 项 N3、7 项并发、20 项创作、表情直传及启动导入共 70 项通过。含真实认知模块接模拟请求的两种布局和两种操作。Node 一万条模拟消息下，建立快照、十次发送检查及一次提交检查合计中位约 3 毫秒，仅作局部开销参考。
下一步 B 先核对真实解析路径的心声、未发、原文与翻译对应和禁词覆盖，保留 A 回归。未测真机、付费模型、私人存档及长期语感。C 待完成外部动作幂等、服务明细与统一适配，D–F 按交接继续。

## V964 · 基于 V963 40579b0

B 首批。独立 N3 心声与译文指令，核验正文、私人念头、未发送原话，纯中文忽略多余译文。含非汉字字母的气泡以原文及出现顺序匹配含汉字的译文，保存气泡下标供显示与独立展开；心声、未发送原话分别核验。缺译拒绝本轮，保留用户输入供手动重试，无自动补译。显式功能标记不进入译文匹配，功能适配改变正文后再次核验。情绪浓度不触发人格融合，两项及以上人格共用一次融合说明。兼容旧无下标存档和 N2。
本地 23 项 B 测试，41 项 N3、7 项并发、20 项创作及 2 项专项均通过。文字脚本检测不能验证简中语义和译文准确性，拉丁缩写也需要译文，纯汉字日语不能单靠脚本识别。未测真机、付费模型和用户存档。
下一步 B 深化禁词分域、句式与跨轮套路、个人习惯豁免和专名引用，核查语言偏好及更多实际模型格式，C–F 按原文档。

## V965 · 基于 V964 b31112e

B 八股库。线上和线下篇章分别设全局、角色硬禁词及内置开关。角色与面具的豁免可覆盖完整习惯用语或专名的具体位置。可核对的原话与书名引用保留。近期重复出现的否定转折、身体反应和自我劝诫只作为提示，支持关闭。线下篇章提交前检查标题、题头与正文。旧线上配置继续可读，所有判断在本地执行。
本轮范围为 N3 私聊与线下篇章。此间独立推送、语义重复检测与多模型体验仍需后续核验。句式提醒按文本线索识别。

V966 补齐线下禁词错误提示，直接显示命中项。八股库列出线下内置短语。


## V967 · 基于 V966 14a3e94

C 请求治理首批。N3 由首次正式生成提出联网申请，取消独立搜索判断。真实结果返回后仍可续写一次。诊断区分模型生成、识图、手机操作，单列已发出的联网请求和提交的自拍任务。自拍数不代表图像服务内部请求数。N2 保留独立搜索判断。
43 项 N3 请求测试通过，覆盖联网开启时闲聊只发一个文字请求、成功搜索续写、失败及重置拦截、统计持久化。统一 actions、外部操作持久防重与真实模型体验仍待验收。


## V968 · 基于 V967 f592264

C 统一动作首批。N3 可使用 actions 数组申请语音通话、自拍、签名、匿名提问、情侣空间邀请与邀请回应。校验后适配到已有执行器，保留旧格式与现有权限。在单次输出内合并同类动作，冲突沿用显式旧字段。重生成沿用既有执行限制。47 项请求和动作测试通过。创作、餐食、空间复杂操作、账号互通和持久操作防重仍待迁移。

V969 — N3 keeps current conversational agreements, adds a scoped host cue for lateral puzzles, and recovers uniquely matched translations after bubble shifts. No additional model request.

## V970 · N3 2.0 phase 1, base c255b28
Save a changed nonempty card before one configured extraction request. Preserve existing branches. Empty or unchanged saves do not retry. Retry manually in the hub. English extraction instructions only, chat body frozen. Permanent role books are checked at chat read time. Legacy profiles without book provenance need re-extraction. Exclude keyword books from initialization. Project only supported initialization entries at preparation, including after a reset. No deletion of historical events or archival snapshots. Skip ambiguous, conditional or oversized focus excerpts. Keep standalone relationship input once on N3. 56 offline tests including 7 foundation cases. No model-quality claim. Next audit old archive display, reflection and replay paths separately before broadening the migration.

## V971 · N3 2.0 chat history and recall
Keep recent chat intact. Older evidence removes an unedited memory summary only when all original messages in its range are supplied in full. Drop literal copies of chat already sent to the model from same-day recall and quote-backed turn memory. Preserve interpretations, player revisions and unused details. Historical N3 rerolls rebuild cognition from records before the original reply time, including date checks on unindexed events and user corrections. No schema migration and no extra model request. Covered by 59 offline tests. Existing summaries and diary cadence remain separate follow-up work.

## V973 · Retire the legacy Individual Profile launcher
Restore the V971 cognition modules and data flow after V972 targeted the wrong feature. Remove the separate Individual Profile app from the desktop catalog while retaining historical data and the chat relationship editor route. Continue the growth history work within Cognitive Hub under the original handoff plan.

## V974 · N3 2.0 stage 1 validation
Apply current source validation to hub views and editing, replay and reflection. Validate world-book title and exact content on new dedicated-book sources, retain legacy matching by source type and content. Reject completed reflection when settings changed while it was in flight. Preserve full bounded initialization statements under context compression and reject excerpts under nested or adjacent conditions. Historical records stay intact. 62 deterministic tests. Stage 2 still owns structured links between persona traits and their conditions.

## V975 · N3 2.0 stage 2, original persona index
Add a searchable source index under Cognitive Hub → Self. Index the role card, independent language examples and permanent enabled role books. Keep original offsets, line numbers, nested headings and explicit conditions. Categories follow the wording and organization of each card. Contradictions remain in the source. The existing turn recall picks only standalone, eligible quotes; no new model call or enduring record is generated. 65 deterministic tests. Next stage-2 work is evidence-based applicability and distinguishing original descriptions from learned or current state in the runtime data model.

## V976 · N3 2.0 stage 2, context and evidence
Check a limited set of literal author-written relationship headings against a visible configured starting relationship or a current mutually acknowledged relationship with valid quotes and events. Keep the complete condition with any recalled sentence. Block promotion on current corrections, missing evidence, future events and compound conditions. Show the current status and supporting quotes in the persona index. Mark the origin of projected traits and self-understanding separately from current state. 68 offline tests. Unrecognized or narrative conditions stay unresolved. No extra model request.

## V977 · N3 2.0 stage 3, experience intake
Attach common source metadata to accepted event writes and existing scoped app projections. Use original app records as authoritative sources. Expose shared app experiences in the hub's memory view, keeping private draft records out of that view. Calls now prioritize a relevant transcript excerpt and distinguish when a call ended from when its summary became available. Historical requests fall back to saved speech when the summary was created later or lacks a recorded time. Prefer the branch archive for duplicated completed home activities. Existing archives are preserved. 71 offline tests. This batch uses current app adapters. Apps without adapters and the full shared-context, correction and conflict system remain open.

## V978 · N3 2.0 stage 2 completion pass
Return to the persona-index acceptance checklist. Support original-card activity gates with exact activity names, a live event, a matching role utterance and a known current window. Nested supported relationship and activity clauses are conjunctive. Preserve both clauses when recalling the original. Unsupported, complex narrative clauses and unverified states stay unresolved. Leave role cards and current stage taxonomy untouched, and keep V977 experience intake. 73 deterministic tests. Full conversational behavior still depends on the model and original card quality.

## V979 · N3 2.0 stage 2, paired persona checks
In the existing recall slot, distinguish author-named interlocutor contexts and exact custom relationship names. An unknown audience does not activate those descriptions. A relevant baseline and a relevant supported exception can be carried together as separate original quotations, with a shared character budget. Paired tests keep the original card and query fixed and change only the relationship. This applies MRPrompt's cue selection and boundary idea to program-side recall. The tests exercise the assembled prompt, not MRBench generation or measured role-playing quality. 77 offline tests.

## V980 · N3 2.0 stage 2, explicit elapsed and compound conditions
Recognize explicit day/week thresholds with a continuous evidenced relationship span in the active branch. Reaffirmation preserves the available lower bound. A different or unverified intervening identity breaks the evidence chain. Support conjunctive author clauses only when every clause has a recognized predicate and matching evidence. Retain the full original condition on recall. The index shows the known time basis. No calendar-month guessing, stage promotion, or extra model call. 80 offline tests.

## V981 · N3 2.0 stage 2, colloquial conditions
Detect colloquial boundaries and variants without rewriting their source. Resolve narrow cases that match the established evidence for ongoing activity or an explicitly named relationship. Onset, vague social context and other unresolved conditions stay attached to their quotes and are excluded from unconditional recall. Revalidate legacy derived traits against current source rules at read time, preserving stored data. 84 offline tests. No extra model request or chat-body changes.

## V982 · N3 2.0 stage 2, unresolved situational cues
The existing N3 turn context can carry one unverified author passage when an inline trigger has direct wording overlap with the current user message. Keep the full author sentence and exact matched user excerpt. Reject known-but-unproven relationship gates, negated or hypothetical speech, questions, actor-reversal examples, and unrelated input. This is relevance selection, with no state update or added model call. 87 offline tests cover pairwise negatives and assembled request placement. Actual enactment remains unmeasured.

## V983 · N3 2.0 stage 2 acceptance pass

Use the fixed [nine-stage plan](n3-rebuild-plan.md). An already verified condition can accompany its original persona quote when the existing scene recall finds a related topic without a literal match. Unverified cues still require direct wording evidence. The call regression fixture now supplies the known summary time, so it checks the historical cut-off without depending on a future or undated summary.

Exercise a long role card verbatim in final request assembly for both message layouts, sending and rerolling, without additional model calls. Semantic enactment remains unmeasured. Compare the broad regression to V982 before closing this phase. Stage 3.1 can extend V977's experience source handling after checking the remaining acceptance gaps.

## V984 · N3 2.0 stage 3.1, scoped experience projection

Extend V977's shared source envelope through the conversation timeline. Online replies, offline chapters and app records retain their source ID, role, mask, branch, occurrence and recording time. Shared projections are admitted once per source and owner, reject mismatched scope or private app records, and respect the historical cutoff. Calls remain app records when raw history is also present. Hub and recall deduplication account for the source of the existing record, so a reused ID from another app does not hide an experience.

This batch covers current adapters for calls, couple space, games, creative work, commissions and shared homestead experiences, plus online and offline histories. Existing persisted event writes through the cognitive store remain authoritative. Continue 3.1 by checking features that still bypass these adapters, with the diary connection still tracked in stage 4.

## V985 · N3 2.0 stage 3.1, role Moments

Project role Moments from the same saved feed used by the role's public profile, including legacy role posts and posts scoped to the active mask. Retain the source post ID and distinguish the actual act of publishing from claims or opinions in the post. Include only visible public comments available at the request cutoff. Exclude image payloads and do not infer that a counterpart read, authored or took part in the post. A projection disappears with its source and does not write a second event or use another model call.

Use the existing timeline, prompt budget and hub memory path. A published post is available for recall without becoming an automatic shared-activity opener. The active mask's own feed, the anonymous Q&A route and diary entries are outside this adapter.

## V986 · N3 2.0 stage 3.1, public anonymous Q&A

Use the saved role-profile questions and the active mask's anonymous page as the original sources. A question enters the shared timeline when an answer has been published and its publication time is within the request cutoff. Untimed or unanswered items remain in the app. Use distinct page namespaces for identical saved IDs and project only the public text and the known answer author. Do not carry the anonymous visitor's identity, linked chat ID or other internal metadata into recall. The records are quotations, and neither page creates an automatic shared-activity opener or a second stored event.

## V987 · N3 2.0 stage 3.1, active mask Moments

Project published posts from the active mask's saved feed, with a distinct source namespace from role Moments. Preserve publication and edit cutoffs and excerpt text only; image payloads and draft/private details are not included. A published statement is available for relevant recall, not evidence that the role has read it or that described events have occurred. It cannot become a shared-activity opener. Removing a post removes its projection; there is no additional model call, event write or schema migration. Continue the remaining 3.1 source inventory before closing this stage.

## V988 · N3 2.0 stage 3.1, group conversations

Use saved group transcripts for members of that group under the same mask. Keep original speaker attribution, the group source, and the message time. The first-person participant in a projection depends on the active role. Filter out future rows, nonmember authors, and hidden, silent or truncated rows. Quote group speech as reported evidence rather than verified facts or proof of reading. A group message is eligible for relevant recall without becoming an automatic shared-activity opener.

New messages have stable IDs; older append-only transcripts are read by group and message position without rewriting storage. Pending writes expose only the previously saved transcript, and failure rolls back the unsaved message. This adapter uses the existing group generation calls and adds no additional model request.

## V989 · N3 2.0 stage 3.1, couple voicemail and photo captions

The active couple space exposes saved role voicemail through the shared experience source, using the original text and note ID. It is recorded speech available for relevant recall, with no listening assumption, automatic topic opener, or extra model call. Room context keeps its existing recent voicemail field and avoids listing those notes again as daily posts.

Daily photo posts preserve publication time and the current caption version time. Historical recall excludes a revised caption before it became available. Adding the photo itself does not hide a caption already recorded. Existing posts without a separate caption timestamp use their saved update time for recall, without inventing or overwriting prior caption versions.

## V990 · N3 2.0 stages 3.1 and 3.2, shared room records and recall boundaries

Use saved room records for delivered letters, drawn tickets, shared reading excerpts, work notes, travel, albums, growth and plans. Letter visibility follows the same local calendar as the letter box. An undrawn ticket stays outside the shared timeline. Plan text and a saved completion mark are separate entries. The mark does not establish how the plan was carried out. Simulated game opponents and private apps are outside this projection. Existing room prompt fields remain authoritative in the room itself.

The shared table tracks when the current caption, food label or attachment-presence state was recorded. The recall cutoff honors that revision time; unchanged decorative edits retain the recorded content time. Earlier text is unavailable when its source only retained the latest version.

Cognitive recall rechecks incoming source scope and timestamps at context assembly, including historical replay, while legacy memory without a source envelope remains readable. Memory cards expose an evidence category for recorded plans, status marks, speech, published statements and interpretations. A source category indicates the nature of the evidence without assigning a confidence score or proving the statement true. This is the first 3.2 batch; full knowledge updates, correction and conflict handling remain later work.

## V991 · N3 stage 5, online body
User moved stage 5 ahead of unfinished stages 2–4. MRPrompt (arXiv 2603.19313) informs card priority, evidence boundaries and situated expression. Clark & Brennan (1991) motivates shared context. Sacks, Schegloff & Jefferson (1974) motivates yielding at a relevant transition. These are design adaptations, not tested claims of model improvement.
N3 owns English identity, core presets, default thinking and output guidance. Preserve audit labels, original examples, overrides and N2. No puzzle detector. Remaining: conditional protocol text, sticker and trait instructions, preset preview parity, budget comparison of complete requests. No model calls in tests.

## V992 · N3 stage 5, conditional cognition
N3 renders its own English cognition schemas from state and evidence flags. Preserve conditional loading and exact relationship enum values. English online style reminders, sticker echo and output language options retain raw user data. Offline wording untouched. No sampling or model call added.

## V993 · N3 stage 5, example scope and preview
Shared trait cores between N3 preset preview and requests. Preview shows conditional sticker text separately and identifies optional examples. N3 samples share a single English scope note, removed with samples under budget. Default thought guide handles context, innerVoice handles immediate private wording without compulsory unresolved endings. Sticker cue adds to capability rules. Existing cards, examples, user overrides and N2 remain intact. Preview is not a captured request.

## V994 · N3 stage 5, wire size
N3-only clock projection preserves source snapshots and references exact repeated timeline points. English time, initialization, search and attachment cues. N2 retains its prior time renderer.
Synthetic fixture with short card, one example and three messages. V993 -> V994 message content only (js-tiktoken 1.0.21 o200k_base): default 2457 -> 1346, clock off 985 -> 820, sticker 2520 -> 1409, two traits 2922 -> 1811, search available 2624 -> 1376. Not provider accounting. To repeat current measurement with js-tiktoken available to Node: N3_COUNT_TOKENS=1 node --test --test-name-pattern='ordinary synthetic' tools/n3-request.test.mjs. No live model calls.

## V995 · N3 stage 5, conditional context audit
A cross-scene turn emits visit state once, retaining historical reports and current evidence. Prior experiences and private recall no longer coach topic selection. N3 uses English wrappers for long memory, initial ties, saved works, selfie, album and visual evidence. Direct stickers carry their name and image without a second vision block. Photo-only evidence does not load the legacy sticker prompt. N2 and offline defaults unchanged.
V994 -> V995 synthetic visit fixture 2069 -> 1544 o200k_base message-content tokens. Other five short fixtures unchanged. No paid sampling or visual model evaluation. Existing data labels, quotes and parser values remain in source language. Continue auditing non-chat routes separately.

## V996 · stage 5 final pass on N3 private text requests
Correction: the V994/V995 synthetic fixture omitted the phone menu and used an empty repeat instruction. Do not report 1346 as the full default. With both modules, same js-tiktoken 1.0.21 o200k_base fixture and short history, V995 -> V996: default 1589 -> 1449, no clock 1063 -> 923, sticker text only 1652 -> 1512, two traits 2054 -> 1914, search available 1619 -> 1479, visit 1787 -> 1647, creation enabled 1992 -> 1500, active couple space 1684 -> 1503. The mocks exclude provider framing, actual images, private user stores and model calls. Not billed usage.
- Identity and situational agency: immutable card + role evidence, separate inferred cues and speech examples (MRPrompt, arXiv:2603.19313). No claim of benchmark replication.
- Common ground and informal talk: shared history, private knowledge boundaries and optional sharing (Clark & Brennan, Grounding in Communication, 1991).
- Turn boundaries: retain shared agreements and allow the next speaker their turn (Sacks, Schegloff & Jefferson, 1974). No topic-specific host prompt. These are design adaptations, not model-effect findings.
- Private voice, banned phrases, sample scope, replay cutoff and protocol gates have deterministic coverage. Do not equate this with naturalness.
- Remaining outside this pass: specialized follow-up planners, background actions, non-N3 routes, final action/output consolidation and provider-specific evaluation. Original text, data labels and protocol literals retain their language.

## V997 · stage 6, first pass
N3 presents six existing switches in five descriptive groups. The intensity control remains independent. No migration, original entries and N2 unchanged. Five optional tendencies send English descriptions instead of archetype names. One scope guide only when enabled, with a fusion clause for multiple tendencies. Deduplicate examples supported by the same cue and ignore weak-only and quoted-only hits. Strict language exclusions preserved.
142 N3 tests pass including 64 combinations and preset markup. The two pre-existing legacy suites (phone-online-preset and trait-selection) retain six baseline failures, no new failures. Synthetic V996 -> V997 two-trait fixture 1914 -> 1786 o200k_base tokens, default 1449 unchanged. Further work: evaluate ambiguous example relevance and conflicts with explicit author language. No live model claims.

## V998 · stage 6, author voice and contextual examples
N3 suppresses optional module examples when the dedicated language field or a recognized populated speech/example section on the raw card or active lore is present. Keeps original sources and enabled tendency cores. Strict module guidance is explicitly subordinate to authored speech. No length heuristic, extra requests or storage changes. Ignore quoted, negated and weak-only triggers, and require independent support on both sides of a two-sample selection.
145 N3 tests pass. Same six legacy failures as pre-V997. o200k_base short two-module fixture with authored example 1786 -> 1579, without author example 1775, no modules 1449. Rule-based heading recognition and cue filtering are limited; no claim about arbitrary prose or actual model behavior.

## V1000 · 作者语言与世界书导入

延续 V999。N3 发送副本解析独立语言资料及命中世界书的角色占位符。世界书保留导入规则，支持次级条件及触发概率。同一角色、面具和消息时间的抽取结果确定。指定历史深度、消息身份或尚未兼容的扫描设置保留原值并标明暂不注入。临时玩笑与实际感受在演绎和认知写入提示里分别处理。聊天表达提醒移至系统资料和功能说明之后，近期消息顺序沿用原路径。

历史深度实际插入、导入规则编辑及双方共同语言的独立存档仍待实现。验收用固定请求和存档样例。

## V1001 · 世界书历史深度与共同表达

兼容 V1000 已导入的历史深度条目。触发后按最终保留的逻辑消息计算深度，支持 system、user、assistant 身份，深度 0 位于实际历史之后。条目只随模型请求发送，经预算检查，不进入聊天、权限、事实和认知证据的源记录。N2 及其他场景继续跳过这些条目。

后台反思可以保存共同表达与明确拒绝的原话引用。在线 N3 只在来源仍有效、双方至少跨两个事件使用过、当前上下文相关且未拒绝时带入。利用现有分支和回溯，不新增模型调用或独立存档表。历史表达随来源纠正、撤回及回溯失效。

## V1002 · 线上聊天正文与任务减负

替换 N3 生效的身份、完整人格、聊天、心声与语言指引。明确温柔和活泼表现随情境变化，允许短反应、回声与留白。保留现有开关和完整作者资料。对明确标注的正面对话示例，只按本轮用户原话相关性定位一组，引用原资料位置供模型结合关系与场景条件使用，不重复台词。

缩短普通聊天下的活动变更说明及创作目录。已有作品仍可按 ID 分享，功能分派继续使用原执行流程。确定性测试覆盖正式请求、反例与引用消息、作用域和输出。未试聊真实模型。

## V1003 · 第一阶段回归修复

认知中枢「此刻」独立显示档案、关系网、初始化和当前面具的初始感受。beSupplementPeer 手动调用一次，仅用当前设定。CognitiveCore.supplementPeer 单独保存 peerBaseline，旧状态、历史与初始化版本不改。来源变化或回溯时不使用，当前感受优先。tools/n3-peer-baseline.test.mjs 六项覆盖。当前工作区 N3 共 157 项通过，未试聊。第五阶段 P5-03 仍待处理，本次未改语言规则。

## V1004 · 第五阶段语言主体与 P5-03

依据固定方案 §4–5 的日常私聊、共同语境、人物与情境、心声和表达提醒以及用户反复反馈的强制追问。N.preset 和 N.assemble 原位精简，N.thinkingGuide 只保留整轮关注。保留拒绝、真实选择、独立行动、心声与禁词机制。高情绪强度开关继续保留，模型侧去掉中文标签。P5-03 的 authorExampleCue 对同分、带条件的示例标题和识别到的上级限制放弃额外定位。作者原文照常发送。尚不能可靠理解任意自由文本或主动选出适用关系。

R 中新增三项。160 项本地 N3 测试通过。sampleRequest({}) 全部消息内容拼接的 JS 长度 6543 → 6317，带单组林乔到家示例 6773 → 6444。仅比较固定样例字符长度，非 token 或真实语感。普通请求一次，未调用付费模型。待验仍包括历史口吻强化、心声实际体验、旧规则逐项对照和跨角色语感。

## V1005 · P5-02 中文省略与共同理解

依据用户提出的理解能力与省略、[普通话自然会话零回指研究摘要](https://www.unive.it/web/fileadmin/user_upload/eventi/IACL-31/doc/BoAs_IACL_final.pdf#page=34)、[汉语省略的语法约束](https://dornsife.usc.edu/ling/wp-content/uploads/sites/50/2023/10/2023-OUP-Nominal-ellipsis.pdf) 和[普通话后补成分](https://escholarship.org/content/qt5933z383/qt5933z383_noSplash_686a94d8485f4cff94f28d937528cf1c.pdf#page=62)。研究描述语言现象，应用于私聊是设计推论。N.preset 的 conversation 和 language 原位替换。共同背景可省，歧义需说明。短答和后补遵循角色语体，不设字数、倒装频率或标点禁令。

R 新增 P5 Chinese ellipsis 检查正式、简短、英语和缺失语言设定的请求原文、可选性和单次注入。161 项 N3 通过。沿用 V1004 两个样例，6317 → 6438，6444 → 6565。未验证真实模型语感。后续精简保留“能听懂才省略”和“作者语体优先”两项。

## V1006 · P5-02/06/07 机械否认、心理解说和心声自劝

按用户对夸奖场景的反馈，N.preset 改写 conversation、inner-expression 和 contrast-1。online-n3-output.outputGuide 在当轮约束心声收尾。checkOutput 中 trimStock 只处理明确匹配的中文冗余开头或末句，保留有内容的部分，翻译序号按处理后气泡计算。匹配有限，单句不删空，关闭默认或句式检查、豁免、引用和明确表达意愿等情况保留。无重试、无历史改写。测试覆盖普通请求、截图结构、原话保护、开关与翻译。165 项 N3 通过。仍待真实语境验证，不能以规则推断全部表达意愿。
