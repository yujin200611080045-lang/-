// Cognition is the source of truth. No additional relationship ledger or universal affection threshold.
const lines=(s,keys)=>keys.flatMap(k=>Array.isArray(s[k])?s[k]:[]);
const describe=r=>[r.label,r.text,r.reason,r.quote,r.basis].filter(Boolean).join(' ');
const avg=(rows,re)=>{const v=rows.filter(r=>re.test(r.label??'')&&Number.isFinite(Number(r.value))).map(r=>Number(r.value)/100);return v.length?v.reduce((a,b)=>a+b,0)/v.length:0};
const contacts=[[/十指|牵手/,'牵手',.25],[/背后拥抱/,'拥抱',.42],[/拥抱/,'拥抱',.32],[/摸头/,'摸头',.30],[/打闹/,'打闹',.12],[/脸颊|贴贴|靠着|依靠/,'靠近',.24],[/趴在床|趴下/,'趴下',.04],[/拼心|比心/,'比心',.04],[/转圈/,'转圈',.21]];
export function interactionIntent(role,kind='visit',action='',context={}){
 const s=role?.state??{}, traits=lines(s,['personality','habits','self']), relations=lines(s,['relationships','relationshipProfile','beliefs']), feelings=lines(s,['emotion','mood','motivation']), memory=lines(s,['memory','explicitSignals']).slice(-15), all=[...traits,...relations,...feelings,...memory];
 const fail=(code,reason)=>({accept:false,code,reason});
 const topic=contacts.find(([re])=>re.test(action)); const label=topic?.[1];
 // Match explicit boundaries to the requested contact, not to unrelated memories or a single negative axis.
 const denies=(r,term)=>new RegExp('(?:不喜欢|不愿意?|不想|拒绝|讨厌|不要|不能|避免|禁止|害怕)[^。！；，,]{0,12}(?:'+term+')').test(describe(r));
 const current=[...traits,...feelings,...relations,...memory.filter(r=>r.kind==='boundary')];
 if(current.some(r=>denies(r,'见面|来访|互动')||/需要独处|想一个人待着/.test(describe(r))))return fail('alone','现在需要独处，想晚一点再一起活动。');
 if(kind==='stay'&&current.some(r=>denies(r,'留宿|暂住|过夜')))return fail('boundary','目前不希望在岛上留宿或暂住。');
 if(kind==='resident'&&current.some(r=>denies(r,'同居|共同居住')))return fail('boundary','目前不希望共同居住。');
 if(label&&current.some(r=>denies(r,label)||denies(r,'肢体接触|亲密接触')))return fail('boundary','对'+label+'有明确的个人边界，暂时不接受这个动作。');
 const fatigue=avg(feelings,/疲惫|疲劳|困倦|困意/),stress=avg(feelings,/焦虑|压力|生气|烦躁|紧张/),solitude=avg(feelings,/独处|安静|空间/);
 const energy=/蹦跳|转圈|散步|行走/.test(action), photo=/拍照|合照|镜头|比耶/.test(action);
 if(fatigue>.65&&energy)return fail('fatigue','现在比较累，想先坐下来休息。');
 if(photo&&current.some(r=>denies(r,'拍照|合照')))return fail('boundary','现在不想面对镜头，可以先做别的活动。');
 if(stress>.65&&(label||photo))return fail('emotion','现在有些紧张或烦躁，希望暂时保留一点距离。');
 if(context.raining&&energy)return fail('environment','正在下雨，想先找个避雨的地方。');
 const trust=avg(relations,/信任/), familiar=avg(relations,/熟悉|了解/), affection=avg(relations,/好感|喜欢|爱意/), attachment=avg(relations,/依恋|亲近|安全感/), desire=avg(feelings,/亲近|陪伴|交流|接触|想念/);
 const introverted=traits.some(r=>/慢热|害羞|不擅长表达|重视个人空间/.test(describe(r)))?.09:0;
 const matching=all.some(r=>label&&new RegExp('(?:喜欢|愿意|想要|主动|享受)[^。！；，,]{0,12}'+label).test(describe(r))&&!denies(r,label))?.24:0;
 const badMemory=label&&memory.some(r=>denies(r,label)||new RegExp(label+'[^。！；，,]{0,12}(不舒服|越界|不安)').test(describe(r)))?.20:0;
 const score=trust*.29+familiar*.18+affection*.17+attachment*.17+desire*.19+matching+(role?.together?.13:0)-introverted-badMemory-Math.max(0,stress)*.17-Math.max(0,solitude)*.18-Math.max(0,fatigue)*.08;
 if(kind==='resident'&&!current.some(r=>/(?:愿意|想要|希望|同意|打算)[^。！；，,]{0,12}(?:同居|共同居住|一起生活)/.test(describe(r))))return fail('residency','认知中枢尚未记录角色明确的共同居住意愿，可以先来访或留宿。');
 if(topic&&topic[2]>.05&&score<topic[2])return fail('readiness',badMemory?'之前的相关经历让角色还有些顾虑。':introverted?'角色比较慢热，想先从轻松的陪伴开始。':trust<.12&&familiar<.12?'还没有足够熟悉和信任，想先一起聊天或散步。':`现在对${label}的主动意愿还不够，想先保持舒适的距离。`);
 return {accept:true,code:'accepted',reason:'愿意'+(action||'接受邀请')+'。',score};
}
export function spontaneousIntent(role,context={}){
 const s=role?.state??{}, feelings=lines(s,['emotion','mood','motivation']);
 const fatigue=avg(feelings,/疲惫|疲劳|困倦/),happy=avg(feelings,/开心|愉快|兴奋|快乐/),social=avg(feelings,/陪伴|亲近|交流|想念/);
 if(fatigue>.35)return ['并肩坐在草地上','靠着对方肩膀'].find(n=>interactionIntent(role,'visit',n,context).accept)??null;
 if(happy>.35||social>.24)return (happy>.35?['手牵手转圈','一起蹦跳','肩并肩比耶','并肩散步']:['牵手看镜头','面对面拥抱','靠着对方肩膀','并肩散步']).find(n=>interactionIntent(role,'visit',n,context).accept)??null;
 return null;
}
