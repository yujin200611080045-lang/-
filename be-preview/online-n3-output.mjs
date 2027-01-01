import {adaptOnlineActions} from './online-n3-actions.mjs?v=1';
import {distinctUnspoken,validateWording,wordingInstruction} from './online-n3.mjs?v=16';

export function outputGuide(rules){
 return [
  'Return one JSON object. First innerVoice (your immediate private words, no strategy or placeholder. Stop at the thought itself. Never append advice to yourself about how to respond), then reply (only what you choose to tell them). Both are nonempty strings. Add unspokenWords only for an actual message you held back.',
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

// Match standalone stock clauses only. Do not synthesize a replacement or alter action payloads.
function trimStock(envelope,rules,latest){
 if(rules.skipStock)return envelope;
 const exempt=s=>rules.exceptions?.some(p=>s.includes(p));
 const input=(Array.isArray(latest)?latest.join('\n'):String(latest??'')).trim();
 const praise=input.match(/^你?(?:真的?|也|太|好|很|这么|那么|特别|非常){0,4}(厉害|优秀|棒|聪明|有才华|好看|漂亮|可爱|能干|牛)(?:啊|呀|了|吧|哇|诶|呢|啦|哦|嘛|耶|[!！。~～…\s])*$/u);
 let {reply,innerVoice}=envelope;
 if(!/[\[\]「」“”"《》]/u.test(reply)&&!envelope.replyReference){
  const start=reply.match(/^\s*(?:我)?(?:没有|没|哪有|哪儿有|也没|也没有|不算)(?:那么|那么的|这么|很|多|特别|多么)?(厉害|优秀|棒|聪明|有才华|好看|漂亮|可爱|能干|牛)(?:的|啦|啊|呀|吧|呢|了)*[。！!～~…\r\n]+\s*/u);
  const end=reply.match(/(?:^|[。！？!?\n])([ \t]*被你(?:这么|这样|那么|这般)?一(?:夸|说|问|讲|哄)[，, ]*(?:我)?(?:都|还|倒|反而)?(?:有点|有些|有一点|有些许)(?:不好意思|害羞|脸红|心虚|紧张|慌|开心|高兴|不知所措)(?:起来)?(?:了|啦|呢|啊)*[。！!～~…\s]*)$/u);
  let next=reply;
  if(end&&!exempt(end[1])&&!/(?:想让你知道|想告诉你|跟你说实话|实话实说|坦白说|说真的|说实话|非要我说|你问我.*感受)/u.test(reply)&&!/(?:什么感觉|怎么想|感受|心情|害羞|不好意思)/u.test(input))next=next.slice(0,-end[1].length).trimEnd();
  if(start&&praise&&start[1]===praise[1]&&!exempt(start[0]))next=next.slice(start[0].length);
  if(/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(next))reply=next;
 }
 if(!foreign(innerVoice)&&!/[「」“”"《》]/u.test(innerVoice)){
  const tail=innerVoice.match(/[。！？!?\n]([ \t]*(?:我)?(?:还是|得|要|得先)?(?:慢慢来[，, ]*|克制一点[，, ]*|忍住[，, ]*)?(?:不能|别|不要|不能再)(?:再|太(?:急|主动|快)[，, ]*(?:免得|会|别|不然会))?(?:吓到[她他你]|把[她他你]吓(?:到|跑|坏)|给[她他你]压力|让[她他你]有压力)(?:了|啊|才行)*[。！!～~…\s]*)$/u);
  if(tail&&!exempt(tail[1])){
   const next=innerVoice.slice(0,-tail[1].length).trimEnd();
   if(/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(next))innerVoice=next;
  }
 }
 return {...envelope,reply,innerVoice};
}


export function checkOutput(envelope,rules,latest,clean=x=>x){
 if(typeof envelope?.reply!=='string'||!envelope.reply.trim())fail('缺少正文');
 if(typeof envelope.innerVoice==='string')envelope=trimStock(envelope,rules,latest);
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
