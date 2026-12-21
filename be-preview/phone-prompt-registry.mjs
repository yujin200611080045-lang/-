// Prompt registry v1: classify existing requests without changing their payload.
const rows=[
 ['chat.translation','chat-translation','聊天','中文译文','generation','lab.html'],
 ['chat.private','chat','聊天','线上私聊','chat','lab.html / cognitive-core.mjs'],
 ['chat.group','chat','聊天','群聊','chat','lab.html'],
 ['chat.call.decision','chat','聊天','接听判断','chat','lab.html'],
 ['chat.call.turn','chat','聊天','通话回复','chat','lab.html'],
 ['chat.call.summary','call-summary','聊天','通话总结','summary','lab.html'],
 ['chat.phone-action','chat-phone-action','聊天','手机操作','action','lab.html'],
 ['chat.initiative','role-initiative','聊天','主动消息','decision','lab.html'],
 ['cognition.foundation','cognitive-role-foundation','认知中枢','角色基础认知','analysis','cognitive-core.mjs'],
 ['cognition.init','cognitive-init','认知中枢','初始化','analysis','cognitive-initialization.mjs'],
 ['cognition.replay','cognitive-replay','认知中枢','历史认知重算','analysis','cognitive-core.mjs'],
 ['cognition.reflection','cognitive-reflection','认知中枢','反思','analysis','cognitive-core.mjs'],
 ['cognition.decision','cognitive-decision','认知中枢','行为决策','decision','cognitive-behavior.mjs'],
 ['cognition.recovery','cognitive-recovery','认知中枢','即时认知补算','analysis','cognitive-core.mjs'],
 ['cognition.archive-voice','cognitive-archive-voice','认知中枢','档案语言整理','analysis','cognitive-archive-voice.mjs'],
 ['memory.summary','memory-summary','长期记忆','经历总结／联合归档','summary','memory-summary.mjs / cognitive-core.mjs'],
 ['offline.longform','offline-longform','线下','长文生成／修复','narrative','phone-offline.mjs'],
 ['offline.summary','offline-summary','线下','章节总结／共享记忆修复','summary','phone-offline.mjs'],
 ['offline.scene-recovery','offline-scene-recovery','线下','场景恢复','analysis','phone-offline.mjs'],
 ['offline.cognitive-immediate','offline-cognitive-immediate','线下','即时认知','analysis','phone-offline.mjs'],
 ['offline.cognitive-recovery','offline-cognitive-recovery','线下','认知补算','analysis','phone-offline.mjs'],
 ['device.catalog','inspect-phone-catalog','角色手机','桌面应用目录','generation','phone-role-device.mjs'],
 ['device.app','inspect-phone-app','角色手机','应用内容','generation','phone-role-device.mjs'],
 ['device.social','inspect-phone-social','角色手机','私人社交消息','generation','cognitive-core.mjs'],
 ['life.schedule','role-schedule','独立生活','日程','generation','role-schedule.mjs'],
 ['life.offstage','role-offstage','独立生活','此间生活','narrative','phone-offstage.mjs'],
 ['couple.autonomy','couple-autonomy','情侣空间','自主行为／图片理解','decision','lab.html'],
 ['couple.meal','couple-meal','情侣空间','饭菜分享','generation','phone-couple-meals.mjs'],
 ['commission.request','commission-request','恋爱委托','委托决定','decision','phone-love-commission.mjs'],
 ['commission.director','commission-director','恋爱委托','委托策划','generation','phone-love-commission.mjs'],
 ['commission.step','commission-step','恋爱委托','委托进展','generation','phone-love-commission.mjs'],
 ['social.reply','social-reply','联机大厅','公开回复','chat','lab.html'],
 ['social.auto-reply','social-auto-reply','联机大厅','公开自主回复','decision','lab.html'],
 ['social.linked-phone','linked-phone-social','联机大厅','关联手机消息','generation','lab.html'],
 ['chat.voice-recovery','chat-voice-recovery','聊天','心声补算','analysis','lab.html'],
 ['experiment.language','language','实验','语言档案','analysis','lab.html'],
 ['experiment.persona','persona','实验','人格构建','analysis','lab.html'],
 ['experiment.init','init','实验','旧认知初始化','analysis','lab.html'],
 ['experiment.review','review','实验','旧认知回顾','analysis','lab.html']
];
export const promptRegistry=Object.freeze(rows.map(([id,kind,app,title,task,source])=>Object.freeze({id,kind,app,title,task,source,medium:'text',status:'legacy',editable:false})));
const byId=new Map(promptRegistry.map(row=>[row.id,row]));
const byKind=new Map(promptRegistry.filter(row=>row.kind!=='chat').map(row=>[row.kind,row]));
export function resolvePromptRoute(kind,route){
 if(route){const explicit=byId.get(route);if(explicit?.kind===kind)return explicit;return null;}
 // Chat is shared by several features. Never infer private chat from generic kind.
 return byKind.get(kind)??null;
}
export function promptRequestAudit(kind,messages,route){
 const row=resolvePromptRoute(kind,route),list=Array.isArray(messages)?messages:[];
 return {registryVersion:1,route:row?.id??null,kind:String(kind??''),registered:!!row,messageCount:list.length,systemChars:list.reduce((n,m)=>n+(m?.role==='system'&&typeof m.content==='string'?m.content.length:0),0)};
}
// Exact legacy text moved from lab.html; protected output contract for now.
export const callSummaryRule='根据提供的实际通话文字，以角色本人的第一人称（我）准确记录通话内容、重要信息、约定及未完成事项。assistant 是本人，user 是对方；注意区分对方说过的话、我的感受与已发生的事实，不编造。只输出中文总结。';
