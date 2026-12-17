import {archivedMemory} from './cognitive-memory.mjs?v=18';
import {rankCognitiveRecords} from './cognitive-retrieval.mjs?v=3';

// Player revisions are scoped to a branch, never event evidence or replay snapshots.
export const editableCollections={
 personality:'核心人格',habits:'深层认知与习惯',memory:'经历记忆',relationshipProfile:'关系认知',
 otherProfile:'他人认知',self:'自我认知',beliefs:'经验信念',subconscious:'潜在认知'
};
const available=row=>typeof row?.text==='string'&&!!row.text.trim()&&!['resolved','retired','converted'].includes(row.status)&&!row.converted;
const keyFor=(collection,row)=>JSON.stringify([collection,row.id??row.eventId??null,row.text]);
export function editableRecords(branch,when=new Date().toISOString()){
 const state=branch.state??{},archive=archivedMemory(branch,when,{includeConsolidated:true});
 const invalid=new Set((branch.history??[]).filter(r=>r.invalidated||r.discarded||r.applied===false).map(r=>r.eventId));
 const memory=[...(state.memory??[]).filter(r=>!invalid.has(r.eventId)),...archive];
 const rows=Object.keys(editableCollections).flatMap(collection=>(collection==='memory'?memory:state[collection]??[]).filter(available).filter(row=>collection!=='self'||!row.originBeliefId).map(row=>({
  collection,key:keyFor(collection,row),original:row.text,row
 })));
 const latest=new Map();
 for(const edit of branch.userCorrections??[])if(Date.parse(edit.time)<=Date.parse(when))latest.set(edit.key,edit);
 return [...new Map(rows.map(record=>[record.key,record])).values()].map(record=>{
  const edit=latest.get(record.key);
  return {...record,text:edit?.text??record.original,correction:edit?.text?edit:null};
 });
}
// Audit is independent of the editable record pool: superseded or invalidated
// original evidence must not make a player's previous revision disappear.
export function correctionHistory(branch,when=new Date().toISOString(),records=editableRecords(branch,when)){
 const availableKeys=new Set(records.map(r=>r.key)),latest=new Map(),cutoff=Date.parse(when);
 const history=(branch.userCorrections??[]).flatMap((r,index)=>Date.parse(r.time)<=cutoff?[{...r,index}]:[]);
 for(const r of history)latest.set(r.key,r.index);
 return history.map(r=>({...r,status:latest.get(r.key)!==r.index?'superseded':r.text===null?'restored':availableKeys.has(r.key)?'active':'unavailable'})).reverse();
}
export function reviseCognitiveRecord(branch,key,expected,replacement,time=new Date().toISOString()){
 const record=editableRecords(branch,time).find(row=>row.key===key);
 if(!record||record.text!==expected)throw Error('认知记录已变化，请重新打开');
 if(replacement!==null&&(typeof replacement!=='string'||!replacement.trim()||replacement.trim().length>600))throw Error('请输入有效修订内容（最多600字）');
 const value=replacement===null||replacement.trim()===record.original?null:replacement.trim();
 if(value===(record.correction?.text??null))return branch;
 const history=branch.userCorrections??[];
 if(history.length>=3000)throw Error('修订历史已达上限，请先备份存档');
 return {...branch,userCorrections:[...history,{key,collection:record.collection,original:record.original,text:value,time}]};
}
// Match only the exact, currently available record. Do not alter the saved
// event or treat the player's revised wording as a witnessed experience.
export function projectRevisedMemory(rows,branch,when){
 if(!branch.userCorrections?.length)return rows;
 const cutoff=Date.parse(when);
 if(!Number.isFinite(cutoff))return rows;
 const latest=new Map();
 for(const edit of branch.userCorrections)if(edit.collection==='memory'&&Date.parse(edit.time)<=cutoff)latest.set(edit.key,edit);
 return rows.map(row=>{
  const edit=latest.get(keyFor('memory',row));
  if(typeof edit?.text!=='string'||!edit.text.trim())return row;
  return {...row,text:edit.text,kind:'player-revision',basis:'玩家修订的认知参考，不是亲历原文',memoryMeta:{},sourceIds:[],playerRevision:{time:edit.time},quote:undefined,actor:undefined};
 });
}
export function cognitiveCorrectionContext(branch,query,when,sections,{liveReply=false}={}){
 if(!branch.userCorrections?.length)return null;
 const active=editableRecords(branch,when).filter(r=>r.correction&&(r.collection!=='subconscious'||(sections.subconscious??[]).some(row=>row.id===r.row.id&&row.kind==='inference')));
 if(!active.length)return null;
 const visible=JSON.stringify(sections);
 const ordered=rankCognitiveRecords(active,query,r=>r.original+' '+r.text,Infinity,{includeUnmatched:true}).map(x=>x.row);
 // Always prefer a correction to a currently recalled record; other corrections
 // compete by relevance. Never repurpose the original's citations for new text.
 const relevant=ordered.filter(r=>visible.includes(JSON.stringify(r.original).slice(1,-1))||visible.includes(JSON.stringify(r.original.slice(0,160)).slice(1,-1)));
 const selected=[];let remaining=3400;
 const matching=liveReply?rankCognitiveRecords(active,query,r=>r.original+' '+r.text,Infinity).filter(x=>x.lexical>=2||x.lexical>=1&&x.topics.length).map(x=>x.row):ordered;
 for(const r of [...new Map([...relevant,...matching].map(r=>[r.key,r])).values()]){
  const item={category:editableCollections[r.collection],original:r.original.slice(0,220),revision:r.text};
  const size=JSON.stringify(item).length;if(size>remaining)continue;selected.push(item);remaining-=size;if(selected.length>=8)break;
 }
 if(!selected.length)return null;
 return {meaning:'玩家修订仅是当前认知参考，不是角色亲历或原始证据。针对同一记录，修订优先于旧主观描述；不得据此编造经历、改变已证实事实或忽视新的明确表达。',records:selected};
}
