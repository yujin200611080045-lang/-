// Text content only. Image bytes, provider framing and billed tokens are separate.
function size(row){
 return Array.isArray(row.content)?row.content.reduce((n,p)=>n+(p.type==='text'?p.text.length:0),0):String(row.content??'').length;
}
const sum=rows=>rows.reduce((n,r)=>n+size(r),0);
const protectedCue=/改期|取消|更正|纠正|说错|不是|其实|澄清|约好|答应|提醒|别再|不要再|记住|明天|下周|改到|推迟|重新约|取消|correction|actually|reschedul|cancel|promise|remind me/i;
export function protectedText(text){return protectedCue.test(String(text))}
function turns(rows){
 const groups=[];
 for(const row of rows){
  if(!groups.length||row.role==='user'&&groups.at(-1).at(-1).role==='assistant')groups.push([]);
  groups.at(-1).push(row);
 }
 return groups;
}
function insertDepthEntries(systems,history,entries){
 if(!entries.length)return [...systems,...history];
 const buckets=new Map();
 for(const {depth,role,content} of entries){
  const index=Math.max(0,history.length-depth);
  if(!buckets.has(index))buckets.set(index,[]);
  buckets.get(index).push({role,content});
 }
 return [...systems,...history.flatMap((row,index)=>[...(buckets.get(index)??[]),row]),...(buckets.get(history.length)??[])];
}

export function fitRequest(messages,coverage,limit,replyTail){
 const tail=replyTail?[{role:'system',content:replyTail}]:[];
 const systems=messages.filter(x=>x.role==='system'),groups=turns(messages.filter(x=>x.role!=='system'));
 const profile=coverage.budgetProfile,identity=coverage.roleSource?.identityMaterial?.length||0;
 const hard=Number.isSafeInteger(limit)&&limit>0?limit:0;
 const depthEntries=coverage.depthWorldBook??[];
 const depthChars=sum(depthEntries),tailChars=sum(tail);
 const initial=sum(messages)+depthChars+tailChars,history=sum(groups.flat()),system=initial-history;
 const variable=profile?profile.historyChars+profile.contextChars+profile.summaryChars:0;
 // Reserve the actual fixed prompt. Share the existing soft allocations across dynamic blocks.
 const fixed=Math.max(identity,system-(coverage.live?.length||0)-(coverage.clockContext?.length||0)-(coverage.stateChars||0)-(coverage.featureChars||0));
 const target=variable>0?Math.min(hard||Infinity,fixed+variable):hard||initial;
 let used=initial,examples=0,summaries=0,dropped=0;
 const shrink=(before,after,offset)=>{
  if(used<=target||!before||typeof after!=='string'||after.length>=before.length)return 0;
  for(let i=0;i<systems.length;i++){
   const row=systems[i],text=row.content;
   const start=offset??text.indexOf(before);
   if(start<0||!text.startsWith(before,start)||i===0&&start<identity)continue;
   if(offset==null&&text.indexOf(before,start+1)!==-1)continue;
   systems[i]={...row,content:text.slice(0,start)+after+text.slice(start+before.length)};
   used-=before.length-after.length;
   return before.length-after.length;
  }
  return 0;
 };
 const optional=coverage.optional;
 if(optional){
  examples=shrink(optional.preset,optional.compact,optional.offset);
  if(optional.leanLive!=null)summaries=shrink(coverage.live,optional.leanLive);
 }
 // Keep the previous full exchange, pending batch, explicit corrections and commitments.
 const lastComplete=groups.findLastIndex(g=>g.some(r=>r.role==='assistant'));
 const keep=groups.filter((g,i)=>{
  if(used<=target||i>=lastComplete||!g.some(r=>r.role==='assistant')||g.some(r=>protectedCue.test(String(r.content))))return true;
  used-=sum(g);dropped++;return false;
 });
 const current=groups.at(-1)?.at(-1)?.role==='user'?sum(groups.at(-1)):0;
 if(hard&&used>hard)throw Error('N3 文本超限，保留必要内容后仍需 '+used+' 字符，上限 '+hard+'。人设及世界书 '+identity+'，其他系统资料 '+(sum(systems)+depthChars+tailChars-identity)+'，保留对话 '+(used-sum(systems)-depthChars-tailChars-current)+'，本轮输入 '+current+'。请调整模型预设上限或资料后重试。');
 return {messages:[...insertDepthEntries(systems,keep.flat(),depthEntries),...tail],stats:{initialChars:initial,sentChars:used,targetChars:target,hardChars:hard,identityChars:identity,systemChars:sum(systems)+depthChars+tailChars,...(depthEntries.length?{depthChars}:{}),pendingChars:current,exampleCharsRemoved:examples,summaryCharsRemoved:summaries,omittedRounds:dropped,softExceeded:used>target}};
}
