// Offline comparison of authored samples. These indicators are descriptive, not quality scores.
import {creativeMessages,parseCreativeWork,creativeSourceIssues,playCreativeWork} from './phone-creative.mjs?v=12';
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

export async function runComparison({run,valid=()=>true,onResult=()=>{}}){
 const samples=[];
 for(const input of comparisonInputs()){
  if(!valid())break;
  let sample;
  try{
   const result=await run(input.messages,input.id);
   if(!valid())break;
   sample={id:input.id,raw:result.finishReason==='length'?'':String(result.raw??'').slice(0,100000),finishReason:result.finishReason??null};
  }catch(e){if(!valid())break;sample={id:input.id,raw:'',failed:true}}
  samples.push(sample);onResult(sample,samples.slice());
 }
 return samples;
}
export function comparisonReport(samples,ratings={},model=''){
 return {schema:'creative-comparison-v1',model:String(model).slice(0,120),brief:comparisonBrief,roles:comparisonRoles,samples:samples.map(({id,raw,finishReason,failed})=>({id,raw,finishReason,failed:!!failed})),comparison:compareSamples(samples),ratings,complete:samples.length===comparisonRoles.length};
}
export function mountComparison(root,{execute,exportReport,model,back}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};
 root.replaceChildren();root.className='beCreationGallery';root.style.cssText='height:100%;overflow:auto;padding:24px;background:#f3f1eb;color:#30312d;box-sizing:border-box';
 let samples=[],ratings={},running=false,controller=null;
 const head=el('header'),returnBtn=button('‹ 造物',()=>{if(running){controller.abort()}back()});head.append(returnBtn,el('span','CREATIVE LAB'));root.append(head,el('h1','创作对照实验'),el('p','四个虚构测试人设，同一模型与邀请。每次运行最多四次模型请求，使用当前 API 预设。不保存进正式作品库或角色认知。'),el('p','当前模型：'+model));
 const status=el('p','尚未运行'),list=el('section');list.style.cssText='display:grid;gap:16px';
 const start=button('运行四组实验',async()=>{
  if(running||!confirm('将使用当前模型发起最多四次作品生成请求，可能产生费用。开始？'))return;
  samples=[];ratings={};running=true;controller=new AbortController();draw();start.disabled=true;stop.disabled=false;out.disabled=true;
  try{await execute({signal:controller.signal,onResult:(sample,all)=>{samples=all;draw();status.textContent='已完成 '+samples.length+' / 4'}});status.textContent=controller.signal.aborted?'已停止，保留已完成结果':'实验结束。请逐件体验并评分。'}
  catch(e){status.textContent='实验未完成：'+String(e.message).slice(0,150)}
  finally{running=false;start.disabled=false;stop.disabled=true;out.disabled=!samples.length}
 });
 const stop=button('停止',()=>{controller?.abort();status.textContent='正在停止…'});stop.disabled=true;
 const out=button('导出实验 JSON',()=>exportReport(comparisonReport(samples,ratings,model)));out.disabled=true;
 root.append(start,stop,out,status,list);
 function draw(){
  list.replaceChildren();
  for(const [i,sample] of samples.entries()){
   const result=inspectSample(sample.raw),card=el('article');card.style.cssText='background:#fffdf8;padding:18px;overflow-wrap:anywhere';
   card.append(el('h3','样本 '+(i+1)),el('p',sample.failed?'请求失败':sample.finishReason==='length'?'输出截断':result.status==='declined'?'角色拒绝创作':result.status==='accepted'?'通过静态检查（尚未验证可玩性）':'校验失败：'+result.reason));
   if(result.status==='accepted'){
    const work=parseCreativeWork(sample.raw);let progress=null;
    card.append(button('匿名预览作品',()=>playCreativeWork(work,{load:()=>progress,save:v=>{progress=v}})));
    const fields=[['fit','人物一致性（揭示人设后）'],['style','审美独特性'],['play','实际体验质量']];
    for(const [key,label] of fields){const wrapper=el('label',label+' '),select=el('select');for(const val of ['','1','2','3','4','5']){const op=el('option',val||'未评分');op.value=val;select.append(op)}select.value=ratings[sample.id]?.[key]??'';select.onchange=()=>{ratings[sample.id]={...ratings[sample.id],[key]:select.value?Number(select.value):null}};wrapper.append(select);wrapper.style.display='block';card.append(wrapper)}
   }
   const details=el('details');details.append(el('summary','揭示测试人设与结构指标'),el('p',comparisonRoles.find(r=>r.id===sample.id)?.persona??''),el('pre',JSON.stringify(result,null,2)));details.lastChild.style.whiteSpace='pre-wrap';card.append(details);list.append(card)
  }
 }
}
