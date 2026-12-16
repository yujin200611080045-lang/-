import {networkTypes,networkKinds} from './cognitive-social-network.mjs?v=1';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const svg=(tag,attrs={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
const control=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
const kindLabel={...networkKinds,archive:'原有记忆',life:'自主生活',linked:'联机档案',scope:'当前会话'};
const stateLabel={active:'当前认识',contested:'有待核实',ended:'已结束'};
const colors={family:'#b69d78',friend:'#77a58d',romance:'#c98eaa',work:'#8f9fbb',study:'#82aeb1',mentor:'#af99bf',rival:'#c29b83',acquaintance:'#909ca7',shared:'#80a6bc',other:'#9199a3'};
export function mountRelationshipNetwork(graph,{onPerson=()=>{}}={}){
 const root=el('section',null,'beCogCard beNetwork');
 const head=el('div',null,'beNetworkHead');head.append(el('h3','社会关系网'),el('small',graph.nodes.length+' 人 · '+graph.edges.length+' 条联系'));
 const controls=el('div',null,'beNetworkControls'),surface=el('div',null,'beNetworkSurface'),details=el('div',null,'beNetworkDetails');
 const search=el('select');search.setAttribute('aria-label','定位人物');
 const people=new Map(graph.nodes.map(n=>[n.id,n]));
 for(const p of graph.nodes){const o=el('option',p.name+(p.context?' · '+p.context:''));o.value=p.id;search.append(o)}
 let center='self',selection={node:'self'},zoom=1,pan={x:0,y:0};
 const diagram=svg('svg',{viewBox:'0 0 360 390',role:'group','aria-label':'角色社会关系图'});
 const stage=svg('g');diagram.append(stage);surface.append(diagram);
 const showDetails=()=>{
  details.replaceChildren();
  if(selection.edge){
   const e=graph.edges.find(e=>e.id===selection.edge);if(!e)return;
   details.append(el('strong',(people.get(e.from)?.name??'?')+' → '+(people.get(e.to)?.name??'?')),el('small',[networkTypes[e.type],kindLabel[e.kind],stateLabel[e.status]].filter(Boolean).join(' · ')),el('p',e.label+' · '+(e.note||'')));
   if(e.updatedAt)details.append(el('small',new Date(e.updatedAt).toLocaleString('zh-CN')));
   if(e.evidence?.length){const list=el('details');list.append(el('summary','形成依据（'+e.evidence.length+'）'));for(const proof of e.evidence.slice().reverse())list.append(el('p',(proof.kind?kindLabel[proof.kind]+' · ':'')+'“'+proof.quote+'”'),el('small',(proof.time?new Date(proof.time).toLocaleString('zh-CN'):'')+(proof.actor==='setting'?' · 人设原文':'')));details.append(list)}
   if(e.revisions?.length){const history=el('details');history.append(el('summary','关系变化历史'));for(const r of e.revisions.slice().reverse())history.append(el('p',(stateLabel[r.status]||r.status)+' · '+r.note));details.append(history)}
  }else{
   const n=people.get(selection.node);if(!n)return;
   const connections=graph.edges.filter(e=>e.from===n.id||e.to===n.id);
   details.append(el('strong',n.name),el('small',n.id==='self'?'角色自身':n.context||connections.length+' 条关系'));
   if(n.id!=='self'){const actions=el('div',null,'beNetworkControls');actions.append(control('以此人为中心',()=>{center=n.id;zoom=1;pan={x:0,y:0};paint()}));if(n.kind!=='person'||n.archive)actions.append(control('查看人物档案',()=>onPerson(n)));details.append(actions)}
   for(const e of connections){const other=people.get(e.from===n.id?e.to:e.from);const b=control((e.from===n.id?'→ ':'← ')+(other?.name??'未知')+' · '+e.label+(e.status==='ended'?'（已结束）':e.status==='contested'?'（待核实）':''),()=>{selection={edge:e.id};paint()});b.className='beNetworkConnection';details.append(b)}
   if(!connections.length)details.append(el('p','尚无已记录的关系。'));
  }
 };
 function paint(){
  stage.replaceChildren();search.value=selection.node??center;
  const neighbors=new Set(graph.edges.filter(e=>e.from===center||e.to===center).map(e=>e.from===center?e.to:e.from));
  // Prioritize nearby people and provide access to every node through the picker.
  const ordered=graph.nodes.filter(n=>n.id!==center).sort((a,b)=>Number(neighbors.has(b.id))-Number(neighbors.has(a.id)));
  const visible=[people.get(center),...ordered.slice(0,23)].filter(Boolean),positions=new Map([[center,[180,190]]]);
  let cursor=1;for(const [radius,capacity] of [[86,7],[148,16]]){const remaining=Math.min(capacity,visible.length-cursor);for(let i=0;i<remaining;i++){const n=visible[cursor++],a=-Math.PI/2+i*2*Math.PI/remaining;positions.set(n.id,[180+radius*Math.cos(a),190+radius*Math.sin(a)])}}
  diagram.setAttribute('viewBox',[(360-360/zoom)/2-pan.x,(390-390/zoom)/2-pan.y,360/zoom,390/zoom].join(' '));
  const lines=graph.edges.filter(e=>positions.has(e.from)&&positions.has(e.to));
  const groups=new Map();for(const e of lines){const key=[e.from,e.to].sort().join('|');const a=groups.get(key)??[];a.push(e);groups.set(key,a)}
  for(const group of groups.values())for(const [i,e] of group.entries()){
   const [x1,y1]=positions.get(e.from),[x2,y2]=positions.get(e.to),dx=x2-x1,dy=y2-y1,d=Math.hypot(dx,dy)||1,off=(i-(group.length-1)/2)*15;
   const mx=(x1+x2)/2-dy/d*off,my=(y1+y2)/2+dx/d*off,active=selection.edge===e.id;
   const path='M '+x1+' '+y1+' Q '+mx+' '+my+' '+x2+' '+y2;
   const g=svg('g',{role:'button',tabindex:0,'aria-label':(people.get(e.from)?.name??'')+' 到 '+(people.get(e.to)?.name??'')+'：'+e.label});
   const line=svg('path',{d:path,fill:'none',stroke:colors[e.type]??colors.other,'stroke-width':active?2.8:1.4,opacity:e.status==='ended'?.25:active?1:.65,'stroke-dasharray':e.status!=='active'||e.kind==='inferred'?'4 4':'none'});
   const hit=svg('path',{d:path,fill:'none',stroke:'transparent','stroke-width':13});
   const choose=()=>{selection={edge:e.id};paint()};g.onclick=choose;g.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();choose()}};
   g.append(line,hit);if(active){const label=svg('text',{x:mx,y:my-5,'font-size':9,'text-anchor':'middle',fill:'currentColor'});label.textContent=e.label.slice(0,11);g.append(label)}
   stage.append(g);
  }
  for(const n of visible){const [x,y]=positions.get(n.id),focused=n.id===center,selected=selection.node===n.id,r=focused?24:19;
   const group=svg('g',{transform:'translate('+x+' '+y+')',role:'button',tabindex:0,'aria-label':n.name});
   const circle=svg('circle',{r,fill:focused?'#87989b':'#b2b5be','fill-opacity':focused?.38:.19,stroke:selected?'currentColor':'#a1a7ad','stroke-opacity':selected?.75:.24,'stroke-width':selected?1.7:1});
   const initial=svg('text',{y:4,'text-anchor':'middle','font-size':focused?16:13,fill:'currentColor'});initial.textContent=n.name.slice(0,1);
   const label=svg('text',{y:r+13,'text-anchor':'middle','font-size':10,fill:'currentColor'});label.textContent=n.name.length>7?n.name.slice(0,6)+'…':n.name;
   const choose=()=>{selection={node:n.id};paint()};group.onclick=choose;group.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();choose()}};
   group.append(circle,initial,label);stage.append(group);
  }
  showDetails();
 }
 search.onchange=()=>{center=search.value;selection={node:center};zoom=1;pan={x:0,y:0};paint()};
 controls.append(search,control('−',()=>{zoom=Math.max(.7,zoom-.2);paint()}),control('+',()=>{zoom=Math.min(2.8,zoom+.2);paint()}),control('回到自己',()=>{center='self';selection={node:'self'};zoom=1;pan={x:0,y:0};paint()}));
 let drag=null;
 diagram.addEventListener('pointerdown',e=>{if(e.target.closest?.('[role=button]'))return;drag={x:e.clientX,y:e.clientY,pan:{...pan}};diagram.setPointerCapture(e.pointerId)});
 diagram.addEventListener('pointermove',e=>{if(!drag)return;const scale=360/Math.max(1,diagram.getBoundingClientRect().width)/zoom;pan={x:drag.pan.x+(e.clientX-drag.x)*scale,y:drag.pan.y+(e.clientY-drag.y)*scale};diagram.setAttribute('viewBox',[(360-360/zoom)/2-pan.x,(390-390/zoom)/2-pan.y,360/zoom,390/zoom].join(' '))});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])diagram.addEventListener(name,()=>{drag=null});
 root.append(head,controls,surface,el('small','点击人物或连线查看详情 · 拖动空白移动视图'+(graph.nodes.length>24?' · 可定位所有人物':'')),details);paint();return root;
}
