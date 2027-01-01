// Check the actual visible text, not private inner voice or structured metadata.
const normalize=value=>String(value??'').normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu,'');
export function visibleChatReply(raw){
 let text=String(raw??'').trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'');
 if(text.startsWith('{')){
  try{const o=JSON.parse(text);if(typeof o?.reply==='string')text=o.reply;else return ''}catch{return ''}
 }
 return text.replace(/\[\[COUPLE_(?:INVITE|ACCEPT|DECLINE|CANCEL)\]\]|\[VOICE_CALL\]/g,'').trim();
}
export function duplicateChatReply(reply,history){
 const candidate=normalize(reply);
 // Short common phrases and intentional conversational refrains are not canned long replies.
 if(Array.from(candidate).length<24)return null;
 for(let i=history.length-1;i>=0;i--){
  const row=history[i];
  if(row?.role==='assistant'&&!row.chatHidden&&row.action!=='silent'&&normalize(row.content)===candidate)return row;
 }
 return null;
}
const intentionalRepeat=text=>/(?:原话(?:复述|重复|再说)|(?:重复|复述|再说|再念)(?:一遍|一下|一次)|一字不差|原封不动|逐字(?:重复|复述|引用)|repeat (?:that|it|your (?:reply|message)))/i.test(String(text??''));
export const freshnessInstruction='本轮必须根据最后一组用户消息重新组织表达。即使话题与先前类似，也要根据最新表达自然回应，无需强行推进话题，不直接照搬历史角色的整段回复；若用户明确要求复述、引用或重复，则可以原样复述。保留角色个性、自然的短句和原有输出格式。';
export async function generateDistinctChatReply({generate,history=[],latest='',metrics={},onRetry=()=>{}}){
 const check=!intentionalRepeat(latest);
 let result=await generate(check?freshnessInstruction:'');
 if(!check||metrics.finishReason==='length')return result;
 let duplicate=duplicateChatReply(visibleChatReply(result.reply),history);
 if(!duplicate)return result;
 metrics.repeatGuard={attempts:1,originalReplyId:duplicate.id??null,status:'retrying'};
 onRetry();
 try{
  result=await generate(freshnessInstruction+'\n刚才的候选回复与历史某段完整回复重复，已被放弃。请不要复用旧台词或只更换标点；重新依据最后一轮实际表达和新增信息生成完整的全新回复、心声及原有结构化字段。不需要解释重试过程。');
 }catch(error){metrics.repeatGuard.status='retry-failed';throw error}
 // A retry that truncates must not commit a potentially repeated partial reply.
 if(metrics.finishReason==='length'){metrics.repeatGuard.status='retry-truncated';throw Error('重复回复重新生成时被截断，已保留用户消息')}
 duplicate=duplicateChatReply(visibleChatReply(result.reply),history);
 if(duplicate){metrics.repeatGuard={...metrics.repeatGuard,status:'blocked',secondReplyId:duplicate.id??null};throw Error('连续两次生成了历史重复回复，已拦截，可再次点击回复')}
 metrics.repeatGuard.status='recovered';
 return result;
}

// Signals describe past wording, never the person's mood or an obligation to edit.
export function turnExpressionSignals(value){
 const lines=String(value??'').slice(0,6000).replace(/【引用消息】[\s\S]*?【回复】|“[^”]*”|「[^」]*」/gu,'').split(/[\n。！？!?]+/u).map(v=>v.trim()).filter(Boolean);
 const confirmations=lines.filter(v=>/^(?:你)?(?:真(?:的)?假(?:的)?|认真的?(?:假[的]?|吗|嘛)?|真的?吗|确定(?:吗|嘛)?|没(?:骗|逗)我吧)$|(?:别|没在)(?:逗|骗|耍)我|真的?可以吗|给我(?:一)?句准话|(?:要是|不会是|是不是)开玩笑/u.test(v)).length;
 const scores=lines.filter(v=>/给多少分|给几分|是不是满分|改成绩单/.test(v)).length;
 return {confirmations,scores};
}
function recentExpressionCue(history,n3){
 const recent=[];
 for(let i=history.length-1;i>=0&&recent.length<3&&i>=history.length-60;i--){
  const row=history[i];
  if(row?.role==='assistant'&&!row.chatHidden&&row.action!=='silent')recent.push(row.content??'');
 }
 const cues=[];
 const signals=turnExpressionSignals(recent[0]);
 if(signals.confirmations>=2||signals.scores>=2)cues.push(n3?' Check what they have already answered.':'上轮可能已经围绕同一个答案追问过。先看这次对方实际答了什么，分清感叹、求证和仍待商量的细节。');
 const opener=normalize(recent[0]?.split('\n')[0]);
 if(opener&&opener.length<=10&&recent.slice(1).some(s=>normalize(s.split('\n')[0])===opener))cues.push(n3?' A recent opening repeats. Keep genuine speech habits without replaying the reaction.':'最近有相同起手式。保留本人的口头习惯，别照着上轮的情绪顺序再演一遍。');
 return cues.join('');
}
export async function generateSingleChatReply({generate,n3=false,history=[],latest='',metrics={}}){
 const check=!intentionalRepeat(latest);
 const result=await generate(check?(n3?'Respond to the latest turn without recycling a whole past reply.':freshnessInstruction)+recentExpressionCue(history,n3):'');
 if(check&&metrics.finishReason!=='length'){
  const duplicate=duplicateChatReply(visibleChatReply(result.reply),history);
  if(duplicate)metrics.repeatGuard={attempts:1,originalReplyId:duplicate.id??null,status:'detected-no-retry'};
  else {
   const signals=turnExpressionSignals(visibleChatReply(result.reply));
   if(signals.confirmations>=2||signals.scores>=2)metrics.repeatGuard={attempts:1,status:'possible-repeated-intent',...signals};
  }
 }
 return result;
}
