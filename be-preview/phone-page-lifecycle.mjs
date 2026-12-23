// Small durable page lifecycle journal. No account identifiers, URLs, messages or error text.
export const PAGE_TRACE_KEY='be-page-lifecycle-v1';
export function createPageTrace(storage,clock=()=>Date.now()){
 function read(){try{const rows=JSON.parse(storage.getItem(PAGE_TRACE_KEY)||'[]');return Array.isArray(rows)?rows.slice(-79):[]}catch{return []}}
 function mark(stage,detail=''){try{storage.setItem(PAGE_TRACE_KEY,JSON.stringify([...read(),{at:clock(),stage:String(stage).slice(0,64),detail:String(detail).slice(0,64)}]))}catch{}}
 return {mark,read};
}
export function installPageTrace(win=window,doc=document){
 const trace=createPageTrace({getItem:k=>win.localStorage.getItem(k),setItem:(k,v)=>win.localStorage.setItem(k,v)});
 const nav=win.performance?.getEntriesByType?.('navigation')?.[0];
 trace.mark('boot',nav?.type||'unknown');
 const release=String(doc.title??'').match(/V(\d+\.\d+\.\d+\.\d+)$/)?.[1]??'unknown';
 let requested='none';try{const v=new URL(win.location.href).searchParams.get('v');if(v&&/^\d{1,12}$/.test(v))requested=v}catch{}
 trace.mark('boot-version',release+' requested:'+requested);
 win.addEventListener('pagehide',e=>trace.mark('pagehide',e.persisted?'persisted':'not-persisted'));
 win.addEventListener('pageshow',e=>trace.mark('pageshow',e.persisted?'persisted':'not-persisted'));
 doc.addEventListener('visibilitychange',()=>trace.mark('visibility',doc.hidden?'hidden':'visible'));
 win.addEventListener('error',()=>trace.mark('error','uncaught-or-resource'));
 win.addEventListener('unhandledrejection',()=>trace.mark('error','unhandled-rejection'));
 win.navigator.serviceWorker?.addEventListener('controllerchange',()=>trace.mark('service-worker','controllerchange'));
 return trace;
}
