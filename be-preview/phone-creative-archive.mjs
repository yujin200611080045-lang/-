// Optional declarative archive puzzle: author supplies story and inference graph, not executable code.
const norm=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
function field(v,max,name){if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('档案引擎：'+name+' 无效');return v.trim()}
function array(v,min,max,name){if(!Array.isArray(v)||v.length<min||v.length>max)throw Error('档案引擎：'+name+' 数量无效');return v}
export function validateArchive(input){
 if(!input||input.version!==1)throw Error('档案引擎：需要 version 1');
 const intro=field(input.intro,1600,'开场及检索规则'),label=field(input.label,40,'检索框名称');
 const records=array(input.records,3,24,'档案').map(r=>({
  id:field(r.id,32,'档案 ID'),key:field(r.key,100,'检索词'),title:field(r.title,100,'档案标题'),body:field(r.body,4000,'档案正文'),
  requires:array(r.requires,0,12,'前置档案').map(x=>field(x,32,'前置 ID')),
  hints:array(r.hints,r.requires.length?2:0,3,'提示').map(x=>field(x,240,'提示')),
  evidence:array(r.evidence,r.requires.length?1:0,12,'推理依据').map(e=>({from:field(e.from,32,'依据来源'),quote:field(e.quote,240,'依据原文')}))
 }));
 const by=new Map(),keys=new Set();
 for(const r of records){if(by.has(r.id)||keys.has(norm(r.key)))throw Error('档案引擎：重复 ID 或检索词');by.set(r.id,r);keys.add(norm(r.key))}
 for(const r of records){
  if(new Set(r.requires).size!==r.requires.length||r.requires.some(id=>!by.has(id)||id===r.id))throw Error('档案引擎：无效前置档案');
  if(r.evidence.some(e=>!r.requires.includes(e.from)||!by.get(e.from).body.includes(e.quote))||r.requires.some(id=>!r.evidence.some(e=>e.from===id)))throw Error('档案引擎：推理依据必须逐一引用前置档案原文');
 }
 const starters=records.filter(r=>!r.requires.length).map(r=>r.id);
 if(!starters.length||starters.length===records.length)throw Error('档案引擎：需要起始档案及隐藏档案');
 const reachable=new Set(starters);let changed=true;
 while(changed){changed=false;for(const r of records)if(!reachable.has(r.id)&&r.requires.every(id=>reachable.has(id))){reachable.add(r.id);changed=true}}
 if(reachable.size!==records.length)throw Error('档案引擎：存在循环或不可达档案');
 const f=input.final;if(!f)throw Error('档案引擎：缺少最终问题');
 const final={question:field(f.question,400,'最终问题'),answers:array(f.answers,1,12,'答案').map(x=>field(x,160,'答案')),requires:array(f.requires,1,24,'结局前置').map(x=>field(x,32,'结局前置 ID')),ending:field(f.ending,2500,'结局')};
 if(final.requires.some(id=>!by.has(id))||!final.requires.some(id=>!starters.includes(id)))throw Error('档案引擎：结局必须依赖有效隐藏档案');
 const palette=input.palette??{},color=(v,fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
 const theme={background:color(palette.background,'#f6f3ed'),ink:color(palette.ink,'#242727'),accent:color(palette.accent,'#53685e'),font:['serif','sans-serif','monospace'].includes(palette.font)?palette.font:'serif'};
 return {version:1,intro,label,records,starters,final,theme};
}
// This self-contained function runs inside the existing opaque, offline workshop iframe.
function archiveRuntime(game){
 const norm=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const $=id=>document.getElementById(id),by=new Map(game.records.map(r=>[r.id,r])),buttons=new Map();
 let found=new Set(game.starters),active=game.starters[0],done=false,hintLevel=0,ready=false,saving=null,dirty=false,tab='read';
 const status=t=>{$('archive-status').textContent=t};
 function switchTab(next){
  tab=next;for(const name of ['read','notes','final']){$('archive-pane-'+name).hidden=name!==next;$('archive-tab-'+name).setAttribute('aria-pressed',String(name===next))}
 }
 function render(){
  const list=$('archive-list');
  for(const r of game.records.filter(r=>found.has(r.id))){
   if(!buttons.has(r.id)){const b=document.createElement('button');b.type='button';b.textContent=r.title;b.onclick=()=>{active=r.id;render();switchTab('read')};buttons.set(r.id,b);list.append(b)}
   buttons.get(r.id).setAttribute('aria-pressed',String(active===r.id));
  }
  const record=by.get(active);if($('archive-title').textContent!==record?.title)$('archive-title').textContent=record?.title??'';if($('archive-body').textContent!==record?.body)$('archive-body').textContent=record?.body??'';
  $('archive-count').textContent='已发现 '+found.size+' / '+game.records.length;
  $('archive-ending').textContent=done?game.final.ending:'';
  $('archive-question').textContent=game.final.question;
  $('archive-answer').disabled=!ready||done;$('archive-submit').disabled=!ready||done;
  for(const id of ['archive-search','archive-find','archive-hint','archive-save'])$(id).disabled=!ready;
 }
 function save(){
  if(!ready)return Promise.resolve();dirty=true;
  if(saving)return saving;
  saving=(async()=>{while(dirty){dirty=false;try{await window.workshop.save({v:1,found:[...found],done,notes:$('archive-notes').value.slice(0,1000)});$('archive-save-state').textContent='已保存'}catch{$('archive-save-state').textContent='未保存 · 请在笔记页重试';break}}})().finally(()=>{saving=null});
  return saving;
 }
 $('archive-intro').textContent=game.intro;$('archive-search').placeholder=game.label;
 for(const name of ['read','notes','final'])$('archive-tab-'+name).onclick=()=>switchTab(name);
 $('archive-find').onclick=async()=>{
  if(!ready)return;const q=norm($('archive-search').value);
  const r=game.records.find(r=>norm(r.key)===q&&r.requires.every(id=>found.has(id)));
  if(!r){status('没有匹配档案，请检查检索规则与线索。');return}
  const fresh=!found.has(r.id);found.add(r.id);active=r.id;hintLevel=0;$('archive-hinttext').textContent='';render();switchTab('read');status('已打开档案');if(fresh)await save();
 };
 $('archive-search').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('archive-find').click()};
 $('archive-hint').onclick=()=>{
  const r=game.records.find(r=>!found.has(r.id)&&r.requires.every(id=>found.has(id)));
  if(!r){$('archive-hinttext').textContent='已没有待发现的可达档案，请检查最终问题。';return}
  $('archive-hinttext').textContent=r.hints[Math.min(hintLevel++,r.hints.length-1)];
 };
 $('archive-submit').onclick=async()=>{
  if(!ready||done)return;
  if(!game.final.requires.every(id=>found.has(id))){$('archive-verdict').textContent='目前掌握的档案还不足以得出结论。';return}
  if(!game.final.answers.some(a=>norm(a)===norm($('archive-answer').value))){$('archive-verdict').textContent='结论尚不正确，可以继续调查。';return}
  done=true;$('archive-verdict').textContent='调查完成';render();await save();
 };
 $('archive-answer').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('archive-submit').click()};
 $('archive-save').onclick=save;
 async function load(){
  try{
   const s=await window.workshop.load();
   if(s?.v===1&&Array.isArray(s.found)){
    const wanted=new Set(s.found);let more=true;
    while(more){more=false;for(const r of game.records)if(wanted.has(r.id)&&!found.has(r.id)&&r.requires.every(id=>found.has(id))){found.add(r.id);more=true}}
    done=s.done===true&&game.final.requires.every(id=>found.has(id));$('archive-notes').value=typeof s.notes==='string'?s.notes.slice(0,1000):'';
   }
   ready=true;$('archive-retry').hidden=true;status('');render();
  }catch{status('读取存档失败。请重试，避免覆盖原进度。');$('archive-retry').hidden=false}
 }
 $('archive-retry').onclick=load;switchTab('read');render();void load();
}
export function compileArchive(input){
 const game=validateArchive(input),t=game.theme;
 const data=JSON.stringify(game).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 return '<style>html{background:'+t.background+';color:'+t.ink+'}body{--accent:'+t.accent+';background:'+t.background+';color:'+t.ink+';font:16px/1.75 '+t.font+';padding:22px 22px 32px;max-width:720px;margin:auto}*{box-sizing:border-box}[hidden]{display:none!important}button,input,textarea{font:inherit;color:inherit;border:0;background:transparent;min-height:44px}button{cursor:pointer;padding:8px 12px}button:disabled{opacity:.4}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px}input,textarea{width:100%;min-width:0;padding:12px 14px;border-radius:12px;background:rgba(127,127,127,.09);font-size:16px}textarea{min-height:180px;resize:vertical}article{white-space:pre-wrap;overflow-wrap:anywhere}h2{font-size:23px;line-height:1.35;font-weight:500;margin:10px 0 20px}small,.archive-kicker{font:11px/1.5 system-ui,sans-serif;letter-spacing:.12em;opacity:.65}.archive-mast{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:20px}.archive-mast b{font-weight:500;letter-spacing:.18em}.archive-intro{margin:0 0 18px;opacity:.8;font-size:14px;line-height:1.75}.archive-intro summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-size:13px}.archive-row{display:flex;gap:8px;align-items:center}.archive-row button,.archive-primary{flex:none;background:var(--accent);color:#fff;border-radius:12px;font:500 14px system-ui;padding:12px 18px}.archive-status{font-size:12px;opacity:.7;min-height:18px;margin:6px 0}.archive-nav{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:4px -22px 18px;padding:0 22px 5px}.archive-nav button{flex:none;max-width:85%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:13px system-ui;border-radius:18px;background:rgba(127,127,127,.07);min-height:40px}.archive-nav button[aria-pressed=true]{background:var(--accent);color:#fff}.archive-tabs{display:flex;gap:4px;justify-content:space-between;margin:14px 0 22px}.archive-tabs button{flex:1;font:13px system-ui;opacity:.6;border-radius:10px}.archive-tabs button[aria-pressed=true]{opacity:1;background:rgba(127,127,127,.1);font-weight:600}.archive-paper{padding:18px 0 26px;min-height:180px}.archive-paper article{line-height:1.95;font-size:16px}.archive-hint{font:13px system-ui;opacity:.8;padding-left:0}.archive-note{font-size:12px;opacity:.7}.archive-end{margin-top:20px;white-space:pre-wrap}.archive-save{display:flex;align-items:center;gap:12px;margin-top:10px}#archive-hinttext{font-size:14px;opacity:.8;white-space:pre-wrap}</style>'+
 '<main><div class="archive-mast"><b class="archive-kicker">ARCHIVE / 档案室</b><small id="archive-count"></small></div><details class="archive-intro" open><summary>调查说明</summary><article id="archive-intro"></article></details><div class="archive-row"><input id="archive-search" aria-label="档案检索" autocomplete="off"><button id="archive-find">检索</button></div><p class="archive-status" id="archive-status" role="status"></p><button id="archive-retry" hidden>重试读取存档</button><nav class="archive-nav" id="archive-list" aria-label="已发现档案"></nav><nav class="archive-tabs" aria-label="调查工具"><button id="archive-tab-read">档案阅读</button><button id="archive-tab-notes">调查笔记</button><button id="archive-tab-final">最终推理</button></nav><section id="archive-pane-read" class="archive-paper"><small>DOCUMENT / 阅读记录</small><h2 id="archive-title"></h2><article id="archive-body"></article><button class="archive-hint" id="archive-hint">查看线索提示 ↗</button><p id="archive-hinttext"></p></section><section id="archive-pane-notes" hidden><h2>调查笔记</h2><textarea id="archive-notes" aria-label="调查笔记" maxlength="1000" placeholder="记下日期、人物和线索…"></textarea><div class="archive-save"><button class="archive-primary" id="archive-save">保存笔记</button><small id="archive-save-state"></small></div></section><section id="archive-pane-final" hidden><small>CONCLUSION / 结论</small><h2 id="archive-question"></h2><div class="archive-row"><input id="archive-answer" aria-label="最终结论" autocomplete="off"><button id="archive-submit">提交</button></div><p id="archive-verdict" role="status"></p><article class="archive-end" id="archive-ending"></article></section></main>'+
 '<script>('+archiveRuntime.toString()+')('+data+');</script>';
}
// Only recognize the original engine's exact structural markers; never execute saved code.
export function refreshArchiveHTML(html){
 if(typeof html!=='string'||!html.startsWith('<style>body{background:')||!html.includes('<main><article id="archive-intro"></article>')||!html.includes('<script>(function archiveRuntime(game){')||!html.endsWith(');</script>'))return null;
 const i=html.lastIndexOf('})(');if(i<0)return null;
 try{const game=JSON.parse(html.slice(i+3,-11));return compileArchive({...game,palette:game.theme})}catch{return null}
}
export const ARCHIVE_GUIDE='可选档案推理引擎：适合 Type Help 式信息关联检索，但不是默认形式。若选择它，不输出 html，改为 archive 对象（仍输出 title、description、creative）。archive={version:1,intro:开场与明确的检索规则,label:检索字段提示,records:[{id:唯一内部ID,key:可由线索推导的检索词,title:档案名,body:完整档案正文,requires:[前置档案ID],hints:[逐级提示1,提示2],evidence:[{from:前置档案ID,quote:该档案正文中的逐字线索}]}],final:{question:最终推理问题,answers:[可接受答案],requires:[结局所需档案ID],ending:结局正文},palette:{background:"#f6f3ed",ink:"#242727",accent:"#53685e",font:"serif"}}。3至24个档案，requires为空的是开局自动开放档案，其他档案须有前置、至少两条逐级提示、每个前置档案的逐字证据引用；不得循环依赖。检索词支持空格分隔的组合字段，不区分大小写，输入须与规范格式一致；开场教会玩家格式，但不直接公布答案。最终问题必须依赖至少一个隐藏档案。先设计真实故事因果和线索交叉推理，再填档案；不是把完整检索词逐个直接给玩家，不靠猜随机密码，不把谜底写进简介。角色决定主题、检索语法、线索结构、叙事、难度和配色，允许自由HTML创作，不得把引擎当作固定人格模板。系统负责离线检索、依赖检查、提示和存档。';
