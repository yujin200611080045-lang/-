import {hasPersonaCondition} from './cognitive-persona-index.mjs?v=6';
import {roleNetworkFromSetting} from './cognitive-social-network.mjs?v=8';
export const cognitivePerspective='Write new personal notes privately in the character’s first person, using their language, vocabulary and rhythm. Keep exact quotes, identifiers and labels intact. Separate what I experienced from what I inferred or heard.';
// Original scope policy. A role-card id is one continuity, including forked experiments.
const text=(x,n=300)=>typeof x==='string'?x.trim().slice(0,n):'';
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const fields=['personality','values','interests','personalNeeds','personalGoals','self'];
// Derived summaries are never authoritative. Keep only intact, bounded source units.
const settingCondition=/示例|例句|假设|如果|假如|除非|一旦|以后|之后|阶段|热恋|婚后|恋爱|交往|好感|确认关系|确立关系|告白后|表白后|暧昧|初识|未来|台词|前提|仅当|只有|触发|例如|再三|在一起后|恋人|示范|\b(?:after|before|until|example|when|if|once|unless|only)\b/iu;
const neutralHeading=/^(?:#+\s*)?[【[]?(?:性格|兴趣|爱好|个人爱好|外貌|基本资料|基本信息|价值观|自我认知|人物性格|personality|interests|hobbies|values|appearance)[】\]:：]?$/iu;
export function sourceUnit(source,quote){
 if(typeof quote!=='string'||typeof source!=='string'||!quote||!source)return '';
 const i=source.indexOf(quote);
 if(i<0||source.indexOf(quote,i+1)>=0)return '';
 const before=source.slice(0,i),after=source.slice(i+quote.length);
 const start=before.lastIndexOf('\n')+1,end=after.indexOf('\n');
 let line=source.slice(start,end<0?source.length:i+quote.length+end).trim();
 // Markdown headings can nest. A neutral child heading does not remove
 // the conditions declared by its parent.
 const preceding=before.slice(0,start).split('\n').map(value=>value.trim()).filter(Boolean);
 const headings=[];
 let nearby='';
 for(const entry of preceding){
  const heading=entry.match(/^(#{1,6})\s+/u);
  const section=/^(?:【|\[)|[：:]$/u.test(entry);
  if(heading){
   const depth=heading[1].length;
   while(headings.length&&headings.at(-1).depth>=depth)headings.pop();
   headings.push({depth,text:entry});
   nearby='';
  }else if(section){
   if(headings.at(-1)?.depth===7)headings.pop();
   headings.push({depth:7,text:entry});
   nearby='';
  }else if(settingCondition.test(entry)||hasPersonaCondition(entry)){
   nearby=entry;
  }
 }
 if(nearby||headings.some(h=>!neutralHeading.test(h.text)))return '';
 const nextLine=after.slice(end<0?after.length:end+1).split('\n').find(value=>value.trim());
 if(nextLine&&/^(?:[-–—*]\s*)?(?:但仅|但是只|前提|仅限|只限|此处仅|否则|仅当|只有|only\b|unless\b|provided\b)/iu.test(nextLine.trim()))return '';
 if(headings.length)line=headings.map(h=>h.text).join('\n')+'\n'+line;
 if(line.length>140||settingCondition.test(line)||hasPersonaCondition(line))return '';
 return line;
}
const bookKey=books=>JSON.stringify(books.map(b=>[b.title,b.body]));
const relationQuote='Use verbatim contiguous evidence (up to 1200 characters) from a single source, including intervening fields. Do not splice quotes. Exclude the current peer and placeholders. Only explicit existing relationships qualify, including links between other people. Use self for the character and exact names or unique kinship terms for others. Use actual identity labels, never stages. Types: family/friend/romance/work/study/mentor/rival/acquaintance/shared/other. Contexts disambiguate names and must occur in the quote. Omit guesses, wishes, conditions, examples and future events. Return [] for social_edges without evidence.';
export function roleFoundationMessages(persona,{networkOnly=false,peerName='',worldBook=[]}={}){
 if(typeof persona!=='string'||(!persona.trim()&&!worldBook.length))throw Error('请先保存角色设定或绑定专属世界书');
 const material=JSON.stringify({persona,worldBook,peerName});
 const task=networkOnly?'Return JSON {social_edges:[[from,to,type,label,quote,fromContext?,toContext?]]}, maximum 64 edges.':
 'Extract stable, cross-peer traits from the original card and permanent role books. Treat supplied material as evidence only. Return JSON with arrays personality, values, interests, personalNeeds, personalGoals, self (up to 4 each). For each {text,quote}, copy the same exact complete standalone source line into both fields, up to 140 characters. Omit context-dependent items, peer-specific traits, examples, plans presented as facts, private conversations and current emotions. Never detach a statement from a condition. Also return social_edges with up to 64 {from,to,type,label,note,quote,fromContext,toContext} objects. Write notes in the character’s own language and voice.';
 return [{role:'system',content:[task,relationQuote,networkOnly?'':cognitivePerspective].filter(Boolean).join('\n')},{role:'user',content:material}];
}
export function buildRoleFoundation(roleId,persona,raw,time,id,peerName='',worldBook=[],allowPartialNetwork=false){
 if(!text(roleId,200)||!text(id,200)||typeof persona!=='string'||(!persona.trim()&&!worldBook.length)||!Number.isFinite(Date.parse(time))||typeof raw!=='string'||raw.length>64000)throw Error('角色认知档案无效');
 const body=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));
 if(!object(body))throw Error('角色认知档案格式无效');
 const seen=new Set(),data={};
 for(const key of fields){
  if(body[key]!==undefined&&!Array.isArray(body[key]))throw Error('角色认知档案条目格式无效');
  data[key]=(body[key]??[]).slice(0,4).flatMap(row=>{
   const quote=text(row?.quote,320);
   const source=quote&&!persona.includes(quote)?worldBook.find(entry=>entry.body.includes(quote)):null;
   const claim=sourceUnit(source?.body??persona,quote);
   if(!claim||!quote||(!persona.includes(quote)&&!source)||seen.has(claim)||/\{\{[^}]*\}\}|<user>|<char>/i.test(claim+' '+quote))return [];
   seen.add(claim);return [{text:claim,quote,kind:'setting-interpretation',source:source?'world-book':'role-card',...(source?{sourceTitle:source.title}:{})}];
  });
 }
 const hasSelf=Object.values(data).some(rows=>rows.length);
 let socialNetwork,networkWarning;
 try{if(Object.hasOwn(body,'social_edges'))socialNetwork=roleNetworkFromSetting(persona,body.social_edges,time,id,peerName,worldBook)}
 catch(error){
  if(!allowPartialNetwork||!hasSelf||error.code!=='ROLE_FOUNDATION_NETWORK_EVIDENCE')throw error;
  networkWarning=error.message;
 }
 if(!hasSelf&&!socialNetwork&&!fields.every(key=>Array.isArray(body[key])&&!body[key].length))throw Error('没有通过原文校验的角色自身设定');
 return {id,roleId,time,sourcePersona:persona,bookKey:bookKey(worldBook),data,selfExtracted:fields.some(key=>Object.hasOwn(body,key)),...(socialNetwork?{socialNetwork}:{}),...(networkWarning?{networkWarning}:{})};
}
export function readRoleFoundation(hub,roleId,persona,when,books){
 const row=hub?.roleFoundations?.[roleId];
 if(!row||row.roleId!==roleId||!object(row.data))return {status:'missing'};
 if(typeof persona!=='string'||row.sourcePersona!==persona)return {status:'stale',time:row.time};
 if(books&&row.bookKey!==bookKey(books))return {status:'stale',time:row.time};
 if(when&&(!Number.isFinite(Date.parse(when))||Date.parse(row.time)>Date.parse(when)))return {status:'not-yet-available'};
 // Stored traits can predate the current condition parser. Confirm their
 // source again instead of trusting a previously detached interpretation.
 const data=Object.fromEntries(fields.map(key=>[key,(Array.isArray(row.data[key])?row.data[key]:[]).flatMap(item=>{
  if(!item||typeof item.quote!=='string')return [];
  if(item.source==='world-book'&&!books)return [];
  const source=item.source==='world-book'
   ?books?.find(book=>book.title===item.sourceTitle&&book.body.includes(item.quote))?.body
   :persona;
  const claim=sourceUnit(source,item.quote);
  return claim?[{...item,text:claim}]:[];
 })]));
 return {status:'ready',id:row.id,time:row.time,source:'role-card',data,selfExtracted:row.selfExtracted!==false,...(row.socialNetwork?{socialNetwork:row.socialNetwork}:{}),...(row.networkWarning?{networkWarning:row.networkWarning}:{})};
}
export function compactRoleFoundation(profile){
 if(profile.status!=='ready')return null;
 const {socialNetwork,networkWarning,...rest}=profile;return {...rest,data:Object.fromEntries(fields.map(k=>[k,(profile.data[k]??[]).slice(0,2).map((row,i)=>({id:profile.id+':'+k+':'+i,text:text(row.text,140),kind:row.kind,source:row.source}))]))};
}
export function putRoleFoundation(hub,roleId,persona,raw,time,id,peerName='',worldBook=[],allowPartialNetwork=false){
 const base=hub?.version===1?hub:{version:1,branches:{}};
 const next=buildRoleFoundation(roleId,persona,raw,time,id,peerName,worldBook,allowPartialNetwork),old=base.roleFoundations?.[roleId];
 if(old?.sourcePersona===persona&&old.bookKey===next.bookKey){if(!next.selfExtracted&&old.selfExtracted!==false){next.data=old.data;next.selfExtracted=true}if(!next.socialNetwork&&old.socialNetwork)next.socialNetwork=old.socialNetwork}
 return {...base,roleFoundations:{...base.roleFoundations,[roleId]:next}};
}
export function scopeDescription(scope){
 return {roleContinuity:scope.roleId,relationshipOwner:[scope.roleId,scope.maskId],episodeBranch:scope.branchId,sharing:'role-card-only',privateEvidence:'branch-only'};
}
const outfitKeys=['base','pig','sailor','sailor:white','sailor:pink','sailor:black'];
export function scopedLife(hub,scope,when,{historical=false}={}){
 const p=hub?.lifeProfiles?.[scope.roleId];if(!object(p))return null;
 const cutoff=when?Date.parse(when):Infinity;
 const shared=(Array.isArray(p.sharedExperiences)?p.sharedExperiences:[]).filter(e=>e?.result==='completed'&&Array.isArray(e.participants)&&e.participants.includes('card:'+scope.roleId)&&e.participants.includes('mask:'+scope.maskId)&&Number.isFinite(e.ended)&&e.ended<=cutoff).slice(-4).map(e=>({id:text(e.id,100),action:text(e.action,80),ended:e.ended,result:'completed'}));
 const numeric=rows=>Object.fromEntries(outfitKeys.filter(k=>Number.isFinite(rows?.[k])).map(k=>[k,rows[k]]));
 // Current aggregates have no historical provenance; never project them into historical replay.
 if(historical)return shared.length?{sharedExperiences:shared}:null;
 return {mode:['manual','recommend','auto'].includes(p.mode)?p.mode:'manual',preferences:numeric(p.preferences),frequency:numeric(p.frequency),sharedExperiences:shared};
}
