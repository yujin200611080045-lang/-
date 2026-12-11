// Original conservative dimension identity policy. No migration or automatic semantic merging.
export const dimensionKey=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,'').toLowerCase();
// Only narrow conventional equivalents for immediate emotion. Never merge motivation,
// relationship or mood labels semantically, or merge pre-existing distinct rows.
const groups=[['生气','愤怒'],['开心','高兴'],['悲伤','伤心'],['担心','担忧']];
const group=s=>groups.find(g=>g.includes(dimensionKey(s)));
export function resolveDimension(label,existing=[],axis){
 const exact=existing.find(r=>r.label===label);if(exact)return {label:exact.label};
 const k=dimensionKey(label),same=existing.filter(r=>dimensionKey(r.label)===k);
 if(same.length===1)return {label:same[0].label};
 if(same.length>1)return {ambiguous:true};
 const g=axis==='emotion'?group(label):null;
 if(g){const matches=existing.filter(r=>g.includes(dimensionKey(r.label)));if(matches.length===1)return {label:matches[0].label};if(matches.length>1)return {ambiguous:true};return {label:g[0]}}
 return {label:String(label).trim()};
}
export function normalizeDimensions(rows,existing,axis,{existingOnly=false}={}){
 const known=[...existing],out=[],audit=[],seen=new Set();
 for(const row of rows??[]){
  const resolved=resolveDimension(row.label,known,axis),label=resolved.label;
  if(!label||existingOnly&&!known.some(r=>r.label===label)){audit.push({axis,input:row.label,status:'unresolved'});continue}
  if(seen.has(label)){audit.push({axis,input:row.label,label,status:'duplicate-skipped'});continue}
  seen.add(label);if(!known.some(r=>r.label===label))known.push({label});
  out.push({...row,label});if(label!==row.label)audit.push({axis,input:row.label,label,status:'reused'});
 }
 return {rows:out,audit};
}
export function dimensionRegistry(state){
 return Object.fromEntries(['emotion','mood','relationships','motivation'].map(axis=>[axis,(state[axis]??[]).map(r=>({label:r.label}))]));
}
