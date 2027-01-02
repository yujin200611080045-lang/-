import {adaptOnlineActions} from './online-n3-actions.mjs?v=1';
import {distinctUnspoken,validateWording,wordingInstruction,replySelfCheck} from './online-n3.mjs?v=33';

export function outputGuide(rules){
 return [
  'Return one JSON object. First innerVoice (your immediate private words, no strategy or placeholder), then reply (only what you choose to tell them). Both are nonempty strings. Add unspokenWords only for an actual message you held back.',
  'Apply the following self-check only to reply. Return only the specified output fields.',
  replySelfCheck,
  'For each foreign or mixed bubble, even short or repeated ones, append {"source":"exact bubble","text":"Simplified Chinese translation"} to zhTranslations in order, excluding action markers. Use innerVoiceZh and unspokenWordsZh for foreign private text. Omit translations for Chinese-only text, emoji and empty fields. Keep originals separate.',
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
