// Local topic matching: retrieval hints, never conclusions about a person's intent.
// The existing planning request performs the second-stage semantic selection.
const clip=(v,n=1600)=>typeof v==='string'?v.toLowerCase().slice(0,n):'';
const topics=[
 ['communication',/开玩笑|逗你|逗我|调侃|接梗|反问|口癖|打趣|玩笑|说话习惯|jok(?:e|ing)|teas(?:e|ing)|banter/i],
 ['space',/独处|一个人待|自己待|个人空间|静一静|冷静一下|留.{0,5}空间|别.{0,5}(联系|打扰|追问|回消息)|不(?:用|要|想).{0,6}(回复|回消息|联系|打扰|聊天)|暂时.{0,6}(不聊|不联系)|leave me alone|need space|do not contact|don't reply/i],
 ['rest',/睡觉|困了|睡眠|休息|晚安|疲惫|疲劳|补觉|熬夜|sleep|tired|rest/i],
 ['availability',/有空|没空|忙碌|忙着|时间安排|预约|改天|稍后|行程|时间冲突|available|schedule|busy/i],
 ['uncertainty',/不确定|不知道|没想好|先想想|犹豫|还没决定|考虑一下|说不清|uncertain|not sure|think about/i],
 ['boundary',/拒绝|不愿意|不喜欢|不要再|不可以|别再|停止|不接受|界限|底线|不舒服|refuse|stop|boundary/i],
 ['conflict',/争吵|矛盾|误会|生气|不愉快|委屈|道歉|和解|伤心|沟通问题|argument|apolog|misunderstand/i],
 ['relationship',/喜欢|好感|恋爱|表白|关系|情侣|分手|依恋|信任|承诺|relationship|dating|breakup|trust/i],
 ['studywork',/学习|上课|课程|作业|考试|复习|工作|上班|项目|同事|学校|study|class|homework|work/i],
 ['health',/不舒服|生病|疼痛|头疼|头痛|身体|发烧|看病|医院|感觉累|illness|pain|sick|doctor/i],
 ['interest',/爱好|兴趣|喜欢看|喜欢听|喜欢玩|画画|绘画|音乐|练琴|看书|阅读|游戏|运动|hobby|interest|music|draw|read/i],
 ['goals',/未来|计划|梦想|目标|打算|坚持|成长|努力|长期|purpose|goal|plan/i],
 ['location',/在哪|住在|住址|家乡|城市|旅行|出门|回家|到家|地址|location|travel|home/i],
 ['food',/食物|吃饭|午饭|晚饭|早餐|三餐|饿了|饮食|口味|food|meal|hungry/i],
 ['emotion',/开心|快乐|难过|伤心|失落|焦虑|不安|紧张|害怕|烦躁|心情|情绪|happy|sad|anxious|upset/i]
];
const generic=new Set(['我想','我们','你们','你的','我的','他的','她的','自己','对方','角色','现在','一个','这个','那个','就是','可以','觉得','这样','什么','怎么','时候','还有','因为','所以','不是','真的','可能','没有','如果','之前','之后','今天','最近']);
function terms(value){
 const q=clip(value),out=new Set(q.match(/[a-z0-9]{3,}/g)??[]);
 for(let i=0;i<q.length-1;i++){const t=q.slice(i,i+2);if(/^[\u3400-\u9fff]{2}$/.test(t)&&!generic.has(t))out.add(t)}
 return out;
}
export function retrievalTopics(value){return topics.filter(([,re])=>re.test(clip(value))).map(([key])=>key)}
// Compile once per query, including when many summaries contain multiple chunks.
// Only test topic patterns that occur in the query; unrelated tags cannot affect the score.
export function prepareRetrieval(query){
 const keys=[...terms(query)],tags=new Set(retrievalTopics(query)),patterns=topics.filter(([key])=>tags.has(key));
 return (row,index,value)=>{
  const body=clip(value,3000);let lexical=0;
  for(const key of keys)if(body.includes(key))lexical++;
  const topicBody=body.slice(0,1600),shared=[];
  for(const [key,re] of patterns)if(re.test(topicBody))shared.push(key);
  return {row,index,score:Math.min(lexical,12)*2+shared.length*3,lexical,topics:shared,match:lexical?'wording':shared.length?'topic':'candidate'};
 };
}
export function rankCognitiveRecords(rows,query,contentFor,max=Infinity,{includeUnmatched=false,contextQuery=''}={}){
 const score=prepareRetrieval(query),secondary=contextQuery?prepareRetrieval(contextQuery):null,ranked=[];
 rows.forEach((row,index)=>{
  const content=contentFor(row),result=score(row,index,content);
  if(secondary){
   const cue=secondary(row,index,content);
   const support=cue.lexical>=2||cue.lexical>=1&&cue.topics.length?Math.min(6,cue.score/2):0;
   result.primaryScore=result.score;
   if(!result.score&&support){result.match='context';result.topics=cue.topics;}
   result.score+=support;
  }
  if(includeUnmatched||result.score>0)ranked.push(result);
 });
 return ranked.sort((a,b)=>(secondary?Number(b.primaryScore>0)-Number(a.primaryScore>0):0)||b.score-a.score||b.index-a.index).slice(0,max);
}

// Runtime-only inverted index. Candidate keys are deliberately a superset:
// English matching was substring-based (e.g. "art" in "party"), not whole-word.
function postingKeys(value){
 const body=clip(value,3000),keys=new Set();
 for(let i=0;i<body.length-1;i++){
  const pair=body.slice(i,i+2);
  if(/^[\u3400-\u9fff]{2}$/.test(pair)&&!generic.has(pair))keys.add('w:'+pair);
 }
 for(const run of body.match(/[a-z0-9]{3,}/g)??[])for(let i=0;i<=run.length-3;i++)keys.add('g:'+run.slice(i,i+3));
 for(const tag of retrievalTopics(body))keys.add('t:'+tag);
 return keys;
}
function queryPostingKeys(query){
 return [...[...terms(query)].map(t=>/^[a-z0-9]+$/.test(t)?'g:'+t.slice(0,3):'w:'+t),...retrievalTopics(query).map(t=>'t:'+t)];
}
export function createSummaryPostingIndex({maxKeys=150000,maxChars=1500000}={}){
 const records=new Map(),postings=new Map();let keyCount=0,charCount=0;
 function clear(){records.clear();postings.clear();keyCount=0;charCount=0}
 function remove(value,keys){
  for(const key of keys){const set=postings.get(key);set.delete(value);if(!set.size)postings.delete(key)}
  records.delete(value);keyCount-=keys.size;charCount-=value.length;
 }
 function candidates(values,query){
  const wanted=new Set(values);
  // Reconcile against actual text, not row identity, count, or version alone.
  // Duplicate text shares postings but each caller row retains its own rank.
  for(const [value,keys] of records)if(!wanted.has(value))remove(value,keys);
  for(const value of wanted){
   if(records.has(value))continue;
   if(charCount+value.length>maxChars){clear();return null}
   const keys=new Set();
   for(let i=0;i<value.length;i+=2800){
    for(const key of postingKeys(value.slice(i,i+3000)))keys.add(key);
    if(keyCount+keys.size>maxKeys){clear();return null}
   }
   records.set(value,keys);keyCount+=keys.size;charCount+=value.length;
   for(const key of keys){let set=postings.get(key);if(!set)postings.set(key,set=new Set());set.add(value)}
  }
  const matches=new Set();
  for(const key of queryPostingKeys(query))for(const value of postings.get(key)??[])matches.add(value);
  return matches;
 }
 return {candidates,clear};
}
// Bounded per-scope caches; never use indexed text outside the supplied live corpus.
const scopedSummaryIndexes=new Map();
export function summaryPostingIndex(scope){
 if(typeof scope!=='string'||!scope)return null;
 let index=scopedSummaryIndexes.get(scope);
 if(index)scopedSummaryIndexes.delete(scope);else index=createSummaryPostingIndex();
 scopedSummaryIndexes.set(scope,index);
 if(scopedSummaryIndexes.size>4){const first=scopedSummaryIndexes.keys().next().value;scopedSummaryIndexes.get(first).clear();scopedSummaryIndexes.delete(first)}
 return index;
}
