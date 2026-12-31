import {adaptOnlineActions} from './online-n3-actions.mjs?v=1';
import {distinctUnspoken,validateWording,wordingInstruction} from './online-n3.mjs?v=5';

export function outputGuide(rules){
 return [
  '【心声与输出】只写一个合法 JSON。先写 innerVoice，再写 reply，均为非空字符串。',
  'innerVoice 是你此刻私下冒出的原话。用自己的口吻，长短随念头，可以只停在半句。别写给旁人看的解释、回复策略或占位符。',
  'reply 只放真正发出去的消息。确实想发又收回的一句话，才把原话另放 unspokenWords。私人念头可以和发言一致，不必刻意制造反差。',
  '【同步中文译文】有外语时在同一 JSON 中给出简中译文。按换行顺序为每个含外语的气泡（包括混合、短词和重复气泡）各写一项 zhTranslations:[{"source":"该气泡逐字原文","text":"中文译文"}]。不含功能标记。外语心声和未发送原话分别配 innerVoiceZh、unspokenWordsZh。纯中文、表情和空项省略译文。译文不混入原文。',
  wordingInstruction(rules)
 ].filter(Boolean).join('\n');
}

const foreign=value=>/[^\P{L}\p{Script=Han}]/u.test(value);
const placeholder=/^(?:null|undefined|\[?占位符?\]?|\{\{innerVoice\}\})$/i;
function fail(field){
 throw Error(field+'，本轮未发送，请手动重试');
}
function translation(source,value,label){
 if(!foreign(source))return '';
 const text=typeof value==='string'?value.trim():'';
 if(!/\p{Script=Han}/u.test(text)||text===source.trim()||placeholder.test(text))fail(label+'缺少有效中文译文');
 return text;
}

// Inspect only the displayed chat text. Preserve the original reply and tool arguments.
export function checkOutput(envelope,rules,latest,clean=x=>x){
 if(typeof envelope?.reply!=='string'||!envelope.reply.trim())fail('缺少正文');
 const voice=typeof envelope.innerVoice==='string'?envelope.innerVoice.trim():'';
 if(!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(voice)||placeholder.test(voice))fail('缺少有效心声');
 if(envelope.unspokenWords!=null&&typeof envelope.unspokenWords!=='string')fail('未发送原话格式错误');
 const visible=clean(envelope.reply.replace(/\[\[(?:COUPLE_[A-Z_]+|LINK_[A-Z_]+|MEAL_SHARE)(?::[^\n]*?)?\]\]|\[VOICE_CALL\]/g,'')).trim();
 const checked=distinctUnspoken({...envelope,innerVoice:voice,reply:visible});
 validateWording(checked,rules,latest);
 const unsaid=checked.unspokenWords?.trim()||'';
 const innerVoiceZh=translation(voice,checked.innerVoiceZh,'心声');
 const unspokenWordsZh=translation(unsaid,checked.unspokenWordsZh,'未发送原话');
 const parts=visible.split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean);
 const pending=new Map();
 for(const row of Array.isArray(checked.zhTranslations)?checked.zhTranslations:[]){
  if(typeof row?.source!=='string')continue;
  const key=row.source.trim();
  if(!pending.has(key))pending.set(key,[]);
  pending.get(key).push(row.text);
 }
 const zhTranslations=[];
 for(const [index,source] of parts.entries()){
  if(!foreign(source)||/^\[表情包(?:[：:][^\n]*)?\]$/.test(source))continue;
  const text=translation(source,pending.get(source)?.shift(),'第 '+(index+1)+' 个气泡');
  zhTranslations.push({source,text,bubbleIndex:index});
 }
 const out={...checked,reply:envelope.reply,zhTranslations};
 delete out.innerVoiceZh;delete out.unspokenWordsZh;
 if(innerVoiceZh)out.innerVoiceZh=innerVoiceZh;
 if(unspokenWordsZh)out.unspokenWordsZh=unspokenWordsZh;
 return adaptOnlineActions(out);
}
