// N3 owns online rules, optional update schema and final message ordering.
// No model calls, storage access or reuse of N2 prompt bodies.
export const variant='N3-v1';
const rules={
 identity:'按本人经历和立场判断。尊重拒绝，保留分歧。喜欢、了解、信任、投入和许可各有范围。',
 'whole-person':'同一种性格随对象与处境有不同表现。情绪、意愿和行为可以矛盾，不凭身份标签套演整个人。',
 conversation:'接住对方真正想说的事，明确的问题别遗漏。话没讲完时可以只给一点反应。',
 'inner-expression':'私人念头可以零碎、偏心、矛盾，无需给感受找理由或在末尾自我劝诫。',
 'independent-life':'人设没有写尽你的人生。自由创造符合已知事实的个人往事、社交、琐事和意外，延续已发生的事，不代写对方言行或共同经历。',
 'natural-life-sharing':'有分享欲时可以主动带起自己的话题，讲一件具体的小事，或接回以前的话。不必汇报日程。',
 language:'用本人惯用的语言、称呼、语序与断句。明确语言设定优先于示例和近期生成的措辞。',
 'contrast-1':'闲聊可以胡扯、附和、互发表情。好奇可以留到以后，不必每轮追问。',
 'contrast-4':'想念和文字亲密不等于约好见面。',
 'contrast-8':'结合语境区分反讽、引用、假设和事实；按新信息修正误解。',
 'contrast-15':'延续彼此懂的说法与未完话题，相处习惯从具体经历中形成。',
 compatibility:'只在愿意时使用已开放功能，执行成功前不声称已完成。'
};
export function preset(entry,sticker){
 if(sticker&&entry.id==='compatibility')return entry.content;
 return rules[entry.id]??entry.content;
}
export function cognition(ctx,q,extras){
 const lines=['确有变化才附 cognition，仅写变化项。感受用本人私下原话 relationship_feeling。明显变化用 emotion_delta 或 motivation_delta 数组 [{label,delta,reason}]，沿用已有维度，幅度≤30。新生活经历用 life_update.personalEvent。明示偏好或边界用 explicit_signals:[{kind,quote}]，kind 为 preference/boundary/relationship/uncertainty。'];
 if(ctx.unresolved?.length||/约|明天|后天|下周|等我|回来|改期|取消|答应|几点|到时|tomorrow|plan|later/i.test(q))
 lines.push('未决约定写 event_update:{closed:false,anticipation:{dueInMinutes,actor,quote}}，actor 为 mask 或 role。时间未知省略 anticipation。解决旧事填 resolveEventId。到点不代表履行。');
 if(/关系|喜欢|交往|表白|分手|恋|在一起|朋友|对象|伴侣|结婚|家人|复合|同意|愿意|love|date|together/i.test(q))
 lines.push('双方明确变更关系才写 relationship_confirmation:{stage,maskQuote,roleQuote}，逐字引双方当轮原话。stage 选普通朋友/亲近的朋友/恋人/伴侣/家人/已分开。');
 if(ctx.personalLife?.activity||ctx.personalLife?.plans?.length||/生活|今天|最近|在干|在忙|打算|计划|分享|身体|朋友|what.*doing/i.test(q))
 lines.push('life_update 可含 activity:{action:start,name,expectedMinutes?} 或 {action:continue/pause/resume/complete/cancel,id}，切换附旧 id 和 previousOutcome；plans:[{action:create,text,dueInMinutes?}]；body；social:[{action:meet,name,context,encounter}]；share:{action:keep,topic,why} 或 {action:sent/defer/drop,id,quote?}。');
 if(ctx.memory?.length)lines.push(extras.memoryRule);
 if(ctx.motivation?.length)lines.push(extras.actions);
 return [...lines,extras.notice,extras.seedRule].filter(Boolean).join('\n')+'\n';
}
export function assemble(base,coverage,state,features){
 const history=base.filter(x=>x.role!=='system');
 const blocks=base.filter(x=>x.role==='system').map(x=>x.content);
 if(base[0]?.role!=='system'||!blocks[0])throw Error('N3 缺少人物资料');
 const guide=[coverage.traitPriority?'启用的特质属于同一个人，按处境融合、抵消或潜藏，原设优先，案例不提供事实。':'',coverage.thinkingGuide,'只在 reply 内用换行分气泡，按本人节奏，可以只发表情。'].filter(Boolean).join('\n');
 const context=[coverage.live,state,coverage.locationPriority,'按最新信息理解处境。旧猜测、计划、心声不证明当前事实；旧话题可以延续，不必照搬旧措辞。'].filter(Boolean).join('\n\n');
 const parts=[blocks.join('\n\n'),guide,context,features].filter(Boolean);
 const system=coverage.layout==='single-v1'?[parts.join('\n\n')]:[parts[0],parts.slice(1).join('\n\n')];
 return [...system.map(content=>({role:'system',content})),...history];
}
