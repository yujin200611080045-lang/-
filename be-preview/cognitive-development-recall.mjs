// Local, bounded retrieval hints for developmental tendencies. These groups
// are not a classifier of another person's intent, nor a source of new facts.
import {rankCognitiveRecords} from './cognitive-retrieval.mjs?v=5';
const groups=[
 ['autonomy',/自主|决定权|替[我你他她]决定|替[我你他她].{0,8}(?:订好了|选好了|安排好了)|擅自.{0,6}(?:决定|安排)|不.{0,6}(?:征求|商量)|自己.{0,5}(?:做主|决定)|按(?:照)?[我你他她]的安排|都听[我你他她]的|不用.{0,5}(?:你|我).{0,5}(?:操心|决定)|make (?:my|your) own decision|decide for (?:me|you)|follow my plan/i],
 ['evaluation',/被否定|受到批评|害怕.{0,6}评价|别人.{0,5}看法|被质疑|被评判|不够好|否定.{0,5}(?:能力|创作|努力)|作品.{0,8}(?:不行|太差)|你.{0,8}(?:没天赋|不适合|做不好)|critici[sz]|judg(?:e|ment)|not good enough/i],
 ['repair',/表达.{0,6}(?:不满|分歧|不同意见)|回避.{0,6}(?:冲突|矛盾)|发生分歧|不敢.{0,5}(?:反驳|表达)|有意见.{0,5}(?:说|讲)|我不同意|我不认同|没必要吵|把话说开|disagree|avoid conflict/i],
 ['privacy',/个人隐私|私人空间|自己的秘密|不想.{0,5}(?:公开|透露)|未经.{0,5}同意|翻.{0,4}(?:手机|日记)|查看.{0,6}(?:聊天记录|私信)|不愿.{0,5}被打扰|privacy|private space/i],
 ['reciprocity',/单方面.{0,8}(?:付出|维系|迁就)|一直.{0,4}(?:是我|是你).{0,6}(?:联系|主动|付出)|相互.{0,4}(?:关心|理解|支持)|不想再.{0,5}(?:讨好|迁就)|总是.{0,4}(?:让步|迁就)|one-sided|reciproc/i],
 ['uncertainty',/无法确定|不确定.{0,6}(?:结果|未来)|害怕.{0,6}(?:失控|未知|变化)|需要确定|寻求.{0,4}(?:保证|确定)|还没有.{0,5}(?:结果|答案)|不知道.{0,6}(?:会怎样|结果如何)|uncertain|unknown outcome/i],
 ['achievement',/完美主义|追求完美|不能.{0,5}(?:犯错|失败)|害怕失败|接受不完美|必须.{0,5}(?:最好|第一)|做错.{0,5}(?:就|了)|不允许.{0,5}失误|perfectionis|fear of fail/i],
 ['obligation',/责任感|义务|不想.{0,5}(?:辜负|亏欠)|必须.{0,5}(?:承担|负责)|不敢.{0,5}(?:拒绝|推脱)|觉得.{0,5}(?:欠|应该回报)|owe (?:you|them)|obligation/i]
];
const clean=(s,n=900)=>typeof s==='string'?s.trim().slice(0,n):'';
const list=v=>Array.isArray(v)?v:[];
const norm=s=>clean(s).replace(/\s+/g,'').toLowerCase();
export function normalizeDevelopmentCues(raw){
 const seen=new Set(),out=[];
 for(const value of list(raw).slice(0,12)){
  const cue=clean(value,64),key=norm(cue);
  if(cue.length<5||seen.has(key)||/^(?:日常生活|普通聊天|所有事情|任何情况|任何时候|和用户聊天|角色成长|新的经历)$/.test(cue))continue;
  seen.add(key);out.push(cue);if(out.length>=4)break;
 }
 return out;
}
export function mergeDevelopmentCues(old,newer){
 const seen=new Set(),out=[];
 for(const cue of [...normalizeDevelopmentCues(newer),...normalizeDevelopmentCues(old)]){
  if(seen.has(norm(cue)))continue;seen.add(norm(cue));out.push(cue);if(out.length===4)break;
 }
 return out;
}
export function developmentConcepts(value){return groups.filter(([,re])=>re.test(clean(value))).map(([key])=>key);}
const lexicalMatch=r=>r&&(r.lexical>=2||r.lexical>=1&&r.topics.length||r.match==='context'&&r.score>=3);
const neutral=/^(?:你好|早安|午安|晚安|晚上好|嗨|哈喽|hello|hi|hey|谢谢|好的|嗯+)[！!。．.～~\s]*$/i;
export function rankDevelopmentMatches(rows,query,contextQuery=''){
 const q=clean(query);if(!q||neutral.test(q))return [];
 const qtags=new Set(developmentConcepts(q));
 const ranked=rankCognitiveRecords(rows,q,r=>[r.topic,r.current,r.reason].filter(Boolean).join(' '),Infinity,{contextQuery});
 const byRow=new Map(ranked.map(r=>[r.row,r]));
 return rows.flatMap((row,index)=>{
  const direct=byRow.get(row);
  // Specific situation cues are retrieval hypotheses generated during reflection,
  // never evidence. Keep these matches separate from normal lexical relevance.
  const cues=normalizeDevelopmentCues(row.recallCues);
  const matched=rankCognitiveRecords(cues,q,c=>c,1)[0];
  const cueHit=matched&&(norm(q).includes(norm(matched.row))||matched.lexical>=3||matched.lexical>=2&&matched.topics.length>0);
  const tags=developmentConcepts([row.topic,row.current,row.reason].filter(Boolean).join(' ')).filter(t=>qtags.has(t));
  const directHit=lexicalMatch(direct);
  if(!directHit&&!cueHit&&!tags.length)return [];
  const score=(directHit?direct.score:0)+(cueHit?Math.min(12,matched.score)+4:0)+(tags.length?7+Math.min(2,tags.length):0);
  return [{row,index,score,match:directHit&&direct.match!=='context'?'direct':cueHit?'learned-cue':tags.length?'concept':'continuity'}];
 }).sort((a,b)=>b.score-a.score||b.index-a.index);
}
// Links remain bounded, one hop, branch-local, and only activated by a currently
// matched tendency. Stable background by itself must not expand the context.
export function relatedDevelopmentIds(development,state){
 const active=new Set(list(state.beliefs).filter(r=>r.status==='active'&&['self','general'].includes(r.scope)).map(r=>r.id));
 const habits=new Set(list(state.behaviorHabits).map(r=>r.id));
 const matched=list(development).filter(r=>r.retrieval?.match&&!['stable-background','memory-evidence'].includes(r.retrieval.match));
 return {beliefIds:[...new Set(matched.flatMap(r=>list(r.relatedBeliefs)).filter(id=>active.has(id)))].slice(0,1),habitIds:[...new Set(matched.flatMap(r=>list(r.relatedHabits)).filter(id=>habits.has(id)))].slice(0,1)};
}
