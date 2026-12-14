// Runtime-only index: no persisted schema changes, and no cached visibility decisions.
// The original history objects remain authoritative; mutable call, gift and silent fields
// are read at query time. Only pair membership is indexed.
export function createHistoryIndex(){
 let source=null,count=0,tail=null,roles=new Map();
 function invalidate(){source=null;count=0;tail=null;roles=new Map()}
 function ensure(history){
  if(source!==history||history.length<count||(count&&history[count-1]!==tail)){
   invalidate();source=history;
  }
  for(let i=count;i<history.length;i++){
   const row=history[i];if(!row)continue;
   let masks=roles.get(row.cid);if(!masks){masks=new Map();roles.set(row.cid,masks)}
   let rows=masks.get(row.mid);if(!rows){rows=[];masks.set(row.mid,rows)}
   rows.push(row);
  }
  count=history.length;tail=count?history[count-1]:null;
 }
 function rows(history,cid,mid){ensure(history);return roles.get(cid)?.get(mid)??[]}
 const modelVisible=x=>!x.chatHidden&&!x.callEvent&&!/^\[语音通话 · /.test(x.content||'');
 const displayVisible=x=>!x.chatHidden&&(x.role!=='assistant'||x.action!=='silent');
 return {
  invalidate,
  model(history,cid,mid){return rows(history,cid,mid).filter(modelVisible)},
  visible(history,cid,mid){return rows(history,cid,mid).filter(displayVisible)},
  all(history,cid,mid){return rows(history,cid,mid).slice()},
  masks(history,cid){ensure(history);return [...(roles.get(cid)?.keys()??[])].filter(Boolean)},
  latestVisible(history,cid,mid){
   let best=null;for(const x of rows(history,cid,mid))if(displayVisible(x)&&(!best||String(x.time||'')>=String(best.time||'')))best=x;
   return best;
  },
  hasUnanswered(history,cid,mid){
   const list=rows(history,cid,mid);for(let i=list.length-1;i>=0;i--)if(modelVisible(list[i])&&!list[i].scheduled&&!list[i].scheduledRequest)return list[i].role==='user';return false;
  }
 };
}
