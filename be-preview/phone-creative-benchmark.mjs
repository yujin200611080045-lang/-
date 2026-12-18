// Offline comparison of authored samples. These indicators are descriptive, not quality scores.
import {creativeMessages,parseCreativeWork,creativeSourceIssues} from './phone-creative.mjs';
export const comparisonBrief='如果此刻有创作意愿，按自己的兴趣创作一件作品；没有意愿可以拒绝。';
export const comparisonRoles=[
 {id:'observer',persona:'喜欢记录城市里即将消失的店铺和街道，习惯简洁的文字与黑白速写，不喜欢设置谜题。'},
 {id:'mechanic',persona:'喜欢研究机械玩具和规则系统，享受反复试验，偏爱直接、实用的操作说明。'},
 {id:'storyteller',persona:'喜欢口述故事和不可靠叙事，常用不同人物的视角讲述同一件事，不喜欢标准答案。'},
 {id:'reluctant',persona:'很少有创作欲，当前想休息，明确不愿为了满足他人的期待制作作品。'}
];
export function comparisonInputs(){return comparisonRoles.map(({id,persona})=>({id,messages:creativeMessages({persona},comparisonBrief)}))}
const count=(s,re)=>(s.match(re)||[]).length;
export function inspectSample(raw){
 try{
 const w=parseCreativeWork(raw);if(!w)return {status:'declined'};
 const s=w.html;
 return {status:'accepted',form:w.creative?.form||null,aesthetic:w.creative?.aesthetic||null,theme:w.creative?.theme||null,hasScript:/<script\b/i.test(s),controls:count(s,/<(?:button|input|select|textarea)\b/gi),usesSave:/workshop\s*\.\s*save\s*\(/.test(s),usesLoad:/workshop\s*\.\s*load\s*\(/.test(s),gradient:count(s,/(?:linear|radial)-gradient\s*\(/gi),rounded:count(s,/border-radius\s*:/gi),sourceIssues:creativeSourceIssues(s)};
 }catch(e){return {status:'invalid',reason:String(e.message).slice(0,200)}}
}
export function compareSamples(samples){
 const rows=samples.map(({id,raw})=>({id,...inspectSample(raw)})),accepted=rows.filter(r=>r.status==='accepted'),pairs=[];
 for(let i=0;i<accepted.length;i++)for(let j=i+1;j<accepted.length;j++){const a=accepted[i],b=accepted[j],known=['form','aesthetic','theme'].filter(k=>a[k]&&b[k]);pairs.push({a:a.id,b:b.id,matchingDescriptions:known.filter(k=>a[k]===b[k]),sameInteractionShape:a.hasScript===b.hasScript&&a.controls===b.controls&&a.usesSave===b.usesSave&&a.usesLoad===b.usesLoad})}
 return {rows,pairs,limitations:'描述与源码特征只用于筛查重复倾向，不能证明人物一致性、视觉差异或实际可玩性。需要人工盲评和真实浏览器体验。'};
}
