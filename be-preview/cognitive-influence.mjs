// Original retrieval of previous, observed appraisal paths. Candidate, never causal proof.
import {rankCognitiveRecords} from './cognitive-retrieval.mjs?v=3';
const modules=new Set(['roleFoundation','personality','self','beliefs','otherProfile','memory','selfReviews','behaviorHabits','behaviorFeedback']);
const validSource=s=>modules.has(s.module)&&s.sourceId&&s.status!=='contested'&&s.status!=='resolved';
const identity=s=>JSON.stringify([s.module,s.sourceId,s.description]);
export function recallInfluencePaths(branch,context,query,catalog){
 const cutoff=Date.parse(context.asOf);
 if(!Number.isFinite(cutoff))return [];
 const sources=new Map(catalog.filter(validSource).map(s=>[identity(s),s]));
 const live=new Set(branch.history.filter(r=>!r.invalidated&&!r.discarded&&r.applied!==false).slice(-40).map(r=>r.eventId));
 const paths=[];
 for(const e of branch.events.filter(e=>live.has(e.id)&&Date.parse(e.time)<=cutoff).slice(-24)){
  if(e.audit?.commit!=='applied'||e.audit?.appraisalComparison?.status!=='compared')continue;
  for(const change of e.audit.appraisalComparison.changes??[]){
   if(change.status!=='matched'||!change.grounded||!change.quote||!['emotion','motivation'].includes(change.axis))continue;
   if(!(context.dimensionRegistry?.[change.axis]??context[change.axis]??[]).some(r=>r.label===change.label))continue;
   for(const source of change.sources??[]){
    const current=sources.get(identity(source));if(!current)continue;
    paths.push({source:current,axis:change.axis,label:change.label,quote:change.quote,reason:String(change.reason??'').slice(0,100),eventId:e.id,time:e.time});
   }
  }
 }
 const ranked=rankCognitiveRecords(paths,query,r=>r.quote,12),out=[],seen=new Set();
 for(const {row} of ranked){
  const key=JSON.stringify([identity(row.source),row.axis,row.label]);if(seen.has(key))continue;seen.add(key);
  out.push({...row,status:'candidate',id:'path:'+row.eventId+':'+row.source.ref+':'+row.axis+':'+row.label});if(out.length===3)break;
 }
 return out;
}
