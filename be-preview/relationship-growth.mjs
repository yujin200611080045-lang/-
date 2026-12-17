// Read-only projection of saved relationship records. No new model requests.
export const growthLanes=[
 {id:'turn',label:'关系转折',color:'#c38e9f'},
 {id:'relation',label:'相处认知',color:'#bfa17d'},
 {id:'expression',label:'明确表达',color:'#8babb7'},
 {id:'memory',label:'经历与记忆',color:'#93ac91'},
 {id:'other',label:'其他记录',color:'#aaa0ba'}
];
const clean=v=>typeof v==='string'?v.trim():'';
const laneFor=r=>{const m=clean(r.meta);
 if(/关系转折|关系确认/.test(m))return 'turn';
 if(/关系变化|关系的认识/.test(m))return 'relation';
 if(/对方原话/.test(m))return 'expression';
 if(/记忆|经历/.test(m))return 'memory';
 return 'other';
};
export function buildRelationshipGrowth(rows=[]){
 const unique=new Map();
 for(const r of rows){
  const text=clean(r.text);if(!text)continue;
  const time=typeof r.time==='string'&&Number.isFinite(Date.parse(r.time))?new Date(r.time).toISOString():null;
  const lane=laneFor(r);
  const key=JSON.stringify([time,lane,clean(r.title),clean(r.original)||text,clean(r.meta)]);
  const details=Array.isArray(r.details)?r.details.filter(x=>typeof x==='string'&&x.trim()):[];
  if(!unique.has(key))unique.set(key,{id:key,time,lane,text,title:clean(r.title),meta:clean(r.meta),original:clean(r.original),details});
  else {const prior=unique.get(key);prior.details=[...new Set([...prior.details,...details])]}
 }
 // Undated records retain their uncertainty and are kept separately.
 return [...unique.values()].sort((a,b)=>(a.time?Date.parse(a.time):-Infinity)-(b.time?Date.parse(b.time):-Infinity)||a.id.localeCompare(b.id));
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const sv=(tag,attrs={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
const svgText=(x,y,value,attrs={})=>{const t=sv('text',{x,y,fill:'currentColor','font-size':10,...attrs});t.textContent=value;return t};
const PAGE=18;
export function mountRelationshipGrowth(rows,{roleName='',peerName='',formatTime=v=>v??'时间未记录'}={}){
 const all=buildRelationshipGrowth(rows),root=el('section',null,'beCogCard beCogRelationshipGrowth');
 root.append(el('h3','关系生长图谱'),el('p',roleName+' 与 '+peerName),el('small','基于当前关系的已保存记录。连线表示时间顺序与记录类别，不代表好感度或因果。'));
 if(!all.length){root.append(el('p','尚无可展示的关系记录。随着相处记录增加，图谱将逐渐生长。'));return root}
 const controls=el('div',null,'beNetworkControls'),legend=el('div',null,'beNetworkControls'),detail=el('div',null,'beNetworkDetails'),surface=el('div',null,'beNetworkSurface');
 const diagram=sv('svg',{viewBox:'0 0 340 350',width:'100%',role:'group','aria-label':'关系生长图谱'});
 surface.append(diagram);
 let filter='all',page=Math.max(0,Math.ceil(all.length/PAGE)-1),chosen=null;
 const select=el('select');select.setAttribute('aria-label','筛选关系记录');
 for(const l of [{id:'all',label:'全部记录'},{id:'undated',label:'时间未记录'},...growthLanes]){const o=el('option',l.label);o.value=l.id;select.append(o)}
 select.value='all';
 const prev=btn('较早',()=>{page--;chosen=null;paint()}),next=btn('较新',()=>{page++;chosen=null;paint()}),count=el('small');
 select.onchange=()=>{filter=select.value;page=Infinity;chosen=null;paint()};
 controls.append(select,prev,next,count);
 for(const lane of growthLanes){const label=el('small',lane.label);label.setAttribute('style','color:'+lane.color);legend.append(label)}
 function details(record){
  detail.replaceChildren();
  if(!record){detail.append(el('p','点击任意节点阅读原有记录。'));return}
  detail.append(el('strong',record.title||growthLanes.find(l=>l.id===record.lane)?.label),el('small',formatTime(record.time)+' · '+record.meta),el('p',record.text));
  if(record.original||record.details.length){const more=el('details');more.append(el('summary','细节与来源'));if(record.original)more.append(el('p',record.original));for(const d of record.details)more.append(el('p',d));detail.append(more)}
 }
 function paint(){
  const matching=all.filter(r=>filter==='all'||(filter==='undated'?!r.time:r.lane===filter)),pages=Math.max(1,Math.ceil(matching.length/PAGE));page=Math.max(0,Math.min(page,pages-1));
  const current=matching.slice(page*PAGE,(page+1)*PAGE);prev.disabled=page===0;next.disabled=page>=pages-1;count.textContent=(page+1)+' / '+pages+' · '+matching.length+' 条';
  diagram.replaceChildren();
  if(!current.length){diagram.append(svgText(170,170,'暂无此类记录',{'text-anchor':'middle'}));details(null);return}
  const stage=sv('g');diagram.append(stage);
  const step=286/Math.max(1,current.length),top=28,x0=170;
  const pos=current.map((r,i)=>{const lane=growthLanes.findIndex(l=>l.id===r.lane),offset=[-102,102,-66,66,-130][lane];return {r,x:x0+offset,y:top+(i+.5)*step}});
  stage.append(sv('path',{d:'M170 14 V336',stroke:'currentColor','stroke-opacity':.22,'stroke-width':1,fill:'none','stroke-dasharray':'2 5'}));
  const last=new Map();
  for(const p of pos){
   const color=growthLanes.find(l=>l.id===p.r.lane).color,prior=last.get(p.r.lane);
   if(prior?.r.time&&p.r.time)stage.append(sv('path',{d:'M'+prior.x+' '+prior.y+' C'+(prior.x+(x0-prior.x)*.2)+' '+(prior.y+step/2)+' '+(p.x+(x0-p.x)*.2)+' '+(p.y-step/2)+' '+p.x+' '+p.y,stroke:color,'stroke-opacity':.28,'stroke-width':1,fill:'none'}));
   last.set(p.r.lane,p);
   stage.append(sv('path',{d:'M170 '+p.y+' Q'+((170+p.x)/2)+' '+(p.y-step*.35)+' '+p.x+' '+p.y,stroke:color,'stroke-opacity':p.r.time?.62:.25,'stroke-dasharray':p.r.time?'none':'2 4','stroke-width':1.1,fill:'none'}),sv('circle',{cx:170,cy:p.y,r:2,fill:color,opacity:.7}));
  }
  for(const p of pos){
   const color=growthLanes.find(l=>l.id===p.r.lane).color,active=chosen===p.r.id,g=sv('g',{role:'button',tabindex:0,'aria-label':formatTime(p.r.time)+' '+(p.r.title||p.r.text.slice(0,28))});
   g.append(sv('circle',{cx:p.x,cy:p.y,r:active?10:7,fill:color,'fill-opacity':.17}),sv('circle',{cx:p.x,cy:p.y,r:active?5:3.8,fill:color}),sv('circle',{cx:p.x,cy:p.y,r:Math.max(8,Math.min(16,step/2)),fill:'transparent'}));
   const choose=()=>{chosen=p.r.id;paint()};g.onclick=choose;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}};stage.append(g);
  }
  stage.append(svgText(170,12,current[0].time?'较早':'含未记录时间',{'text-anchor':'middle',opacity:.5}),svgText(170,347,'较新',{'text-anchor':'middle',opacity:.5}));
  const selected=current.find(r=>r.id===chosen);details(selected);
  if(selected){const p=pos.find(p=>p.r.id===chosen);stage.append(svgText(p.x+(p.x<170?12:-12),p.y-9,selected.title?.slice(0,8)||growthLanes.find(l=>l.id===selected.lane).label,{'text-anchor':p.x<170?'start':'end',opacity:.9}))}
 }
 root.append(controls,legend,surface,detail);paint();return root;
}
