// A read-only index over author's text. Entry categories are navigation hints;
// they never prove that a situation occurred or a relationship has changed.
const exampleCue=/例句|示例|对话范例|台词样例|examples?|sample dialogue/iu;
const conditionCue=/如果|假如|除非|只有|仅在|仅限|仅当|前提|[^，。\n]{1,20}的时候|(?:在|面对|遇到|和)[^，。\n]{1,20}(?:时|的情况下)|(?:确认关系|确立关系|相识|熟悉|交往|表白|告白|结婚|订婚|热恋|同居|分手|争吵|冷战)(?:前|后|初期|阶段)|(?:关系|恋爱|交往)阶段|初识|暧昧期|婚后|\b(?:if|unless|once|when|only|after|before|until|provided)\b/iu;
const temporaryCue=/^(?:当前(?:状态|心情|处境)?|近期(?:状态|心情)?|暂时|此刻|今天|这几天|current(?: state)?|currently|today|temporary)(?:$|[\s：:]|在|感到|很|正)/iu;

const stableHeading=/^(?:核心人格|人格|性格|性格特点|行为习惯|长期习惯|稳定特征|价值观|personality|traits|habits|values)$/iu;

function headingFor(line){
 const markdown=line.match(/^(#{1,6})\s+(.+)$/u);
 if(markdown)return {depth:markdown[1].length,label:markdown[2].trim()};
 const bracketed=line.match(/^(?:【(.+)】|\[([^\]]+)\])[：:]?$/u);
 if(bracketed)return {depth:7,label:bracketed[1]??bracketed[2]};
 if(/[：:]$/u.test(line))return {depth:7,label:line.slice(0,-1).trim()};
 return null;
}

function indexSource(source){
 const rows=[],sections=[];
 let offset=0,scopeLine=null,lastEntry=null;
 for(const [index,raw] of source.text.split(/(?<=\n)/u).entries()){
  const start=offset;
  offset+=raw.length;
  const line=raw.trim();
  if(!line){scopeLine=null;lastEntry=null;continue}
  const heading=headingFor(line);
  if(heading){
   while(sections.length&&sections.at(-1).depth>=heading.depth)sections.pop();
   sections.push({...heading,quote:line});
   scopeLine=null;
   lastEntry=null;
   continue;
  }
  const qualifier=/^(?:[-–—*]\s*)?(?:但仅|但是只|前提|仅限|只限|此处仅|否则|仅当|只有|only\b|unless\b|provided\b)/iu.test(line);
  if(qualifier&&lastEntry){
   if(lastEntry.kind!=='example')lastEntry.kind='conditional';
   lastEntry.conditions.push(line);
  }
  const labels=sections.map(row=>row.label);
  const conditions=sections.filter(row=>conditionCue.test(row.label)).map(row=>row.quote);
  if(scopeLine)conditions.push(scopeLine);
  if(conditionCue.test(line))conditions.push(line);
  const kind=source.kind==='language'||[...labels,line].some(value=>exampleCue.test(value))?'example':
   conditions.length?'conditional':
   [...labels,line].some(value=>temporaryCue.test(value.replace(/^[-*]\s*/u,'')))?'temporary':
   labels.some(value=>stableHeading.test(value))?'stable':'description';
  lastEntry={sourceId:source.id,kind,line:index+1,start,end:offset,text:line,headings:labels,conditions:[...new Set(conditions)]};
  rows.push(lastEntry);
  if(conditionCue.test(line)&&/(?:[：:,，]|时|以后|之后|后|前)$/u.test(line))scopeLine=line;
 }
 return rows;
}

export function buildPersonaIndex({persona='',language='',books=[]}={}){
 const sources=[
  {id:'card',kind:'card',title:'原始人设',text:persona},
  {id:'language',kind:'language',title:'语言示例',text:language},
  ...books.map((row,index)=>({id:'book-'+index,kind:'book',title:row.title||'专属世界书',text:row.body})),
 ].filter(row=>typeof row.text==='string'&&row.text.trim());
 return {sources,entries:sources.flatMap(indexSource)};
}
