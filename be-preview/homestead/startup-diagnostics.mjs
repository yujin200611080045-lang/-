// Persist lifecycle and sampled render checkpoints, not every successful subsystem step.
// Synchronous writes preserve the last checkpoint even if WebContent is killed.
const key='be-home-diagnostics-v1';
let active=null,previous=[];
function read(){try{const v=JSON.parse(localStorage.getItem(key)||'null');return Array.isArray(v?.sessions)?v.sessions:[]}catch{return []}}
function persist(){if(!active)return;try{localStorage.setItem(key,JSON.stringify({schema:1,sessions:[...previous,active]}))}catch{}}
export function beginHomeTrace(release,mode=''){
 if(active&&active.status==='running')endHomeTrace(active.id,'replaced');
 previous=read().slice(-2);
 active={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),release:String(release||'unknown').slice(0,40),started:new Date().toISOString(),status:'running',mode:String(mode).slice(0,40),events:[]};
 markHome('entry');return active.id;
}
export function markHome(stage,counts={}){
 if(!active||active.status!=='running')return;
 stage=String(stage).slice(0,80);
 // Normal successful subsystem details add no useful crash evidence beyond
 // the frame submission; keep actual errors immediately durable.
 if(stage.startsWith('step:')&&!stage.endsWith(':error'))return;
 const data={};for(const [k,v] of Object.entries(counts))if(typeof v==='number'&&Number.isFinite(v))data[k]=Math.round(v*100)/100;else if(typeof v==='boolean')data[k]=v;
 active.events.push({at:Date.now(),stage,...data});
 const limit=active.mode?160:100;if(active.events.length>limit)active.events.splice(24,active.events.length-limit);
 persist();
}
export function endHomeTrace(id,status='closed'){
 if(!active||active.id!==id||active.status!=='running')return;
 markHome('exit');active.status=status;persist();active=null;previous=[];
}
export function homeTraceId(){return active?.id}
