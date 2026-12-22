// Small synchronous checkpoints survive abrupt WebContent termination when
// localStorage remains available. No personal content, file names or model URLs.
const key='be-home-diagnostics-v1';
let active=null;
function read(){try{const v=JSON.parse(localStorage.getItem(key)||'null');return Array.isArray(v?.sessions)?v.sessions:[]}catch{return []}}
function persist(){try{const sessions=read().filter(s=>s.id!==active.id).slice(-2);sessions.push(active);localStorage.setItem(key,JSON.stringify({schema:1,sessions}))}catch{}}
export function beginHomeTrace(release,mode=''){
 active={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),release:String(release||'unknown').slice(0,40),started:new Date().toISOString(),status:'running',mode:String(mode).slice(0,40),events:[]};
 markHome('entry');return active.id;
}
export function markHome(stage,counts={}){
 if(!active||active.status!=='running')return;
 const data={};for(const [k,v] of Object.entries(counts))if(typeof v==='number'&&Number.isFinite(v))data[k]=Math.round(v*100)/100;else if(typeof v==='boolean')data[k]=v;
 active.events.push({at:Date.now(),stage:String(stage).slice(0,80),...data});
 const limit=active.mode?160:100;if(active.events.length>limit)active.events.splice(12,active.events.length-limit);
 persist();
}
export function endHomeTrace(id,status='closed'){
 if(!active||active.id!==id||active.status!=='running')return;
 markHome('exit');active.status=status;persist();active=null;
}
export function homeTraceId(){return active?.id}
