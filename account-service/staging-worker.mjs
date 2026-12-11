// Generated staging bundle from the account and social modules. No credentials embedded.
const {activationCode,codeDigest,digest,equal,passwordHash,randomHex}=(()=>{
const bytes=x=>new TextEncoder().encode(x);
const hex=array=>Array.from(new Uint8Array(array),x=>x.toString(16).padStart(2,'0')).join('');
const randomHex=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async x=>hex(await crypto.subtle.digest('SHA-256',bytes(x)));
const codeDigest=async(key,code)=>{
 const k=await crypto.subtle.importKey('raw',bytes(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',k,bytes(code)));
};
function equal(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
 let mismatch=0;for(let i=0;i<a.length;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i);return mismatch===0;
}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function activationCode(){return Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>alphabet[n&31]).join('')}
async function passwordHash(password,salt){
 const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations:100000},key,256));
}

return {activationCode,codeDigest,digest,equal,passwordHash,randomHex};})();
const ownerStaffHtml="<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"><meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><title>小手机 · 员工管理</title><style>:root{font:16px system-ui;color:#26332e;background:#f5f8f5}*{box-sizing:border-box}body{max-width:760px;margin:auto;padding:calc(18px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(35px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}section{background:white;border-radius:16px;padding:18px;margin:16px 0}h1{font-size:24px}h2{font-size:18px}input,button,select{font:inherit;border:1px solid #dce5df;border-radius:10px;padding:10px;background:white;color:inherit}input:not([type=checkbox]){width:100%;margin:5px 0 12px}button{background:#345d48;color:white;margin:5px 5px 5px 0}button:disabled{opacity:.5}a{color:#345d48}p{line-height:1.6}pre{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#65726a}label{display:block;margin-top:8px}.staff{border-top:1px solid #edf0ed;padding:12px 0}.danger{background:#a53c3c} [hidden]{display:none!important} input,textarea,select{position:relative;pointer-events:auto;touch-action:manipulation;font-size:16px;max-width:100%;min-height:44px;-webkit-user-select:text;user-select:text}input:not([type=checkbox]):not([type=file]):not([type=date]),textarea{-webkit-appearance:none;appearance:none;cursor:text}input[type=checkbox]{min-height:0}input:focus,textarea:focus,select:focus{outline:2px solid #8aa697;outline-offset:1px}button,label{touch-action:manipulation}input[type=file]{width:100%;overflow:hidden} </style><a href=\"/admin\">返回购买授权后台</a><h1>审核员管理</h1><section><h2>新增审核员</h2><form id=\"create\"><label>登录名<input id=\"username\" required minlength=\"3\" maxlength=\"32\" autocomplete=\"off\"></label><label>显示名称<input id=\"name\" required maxlength=\"60\"></label><label>每单审核费（元）<input id=\"rate\" type=\"number\" min=\"0\" max=\"100\" step=\"0.01\" value=\"0.50\" required></label><label>每月基础预算（元，仅预算参考）<input id=\"base\" type=\"number\" min=\"0\" max=\"100000\" step=\"0.01\" value=\"100\" required></label><label>每日最多发放名额<input id=\"cap\" type=\"number\" min=\"1\" max=\"1000\" value=\"30\" required></label><button>创建审核员</button></form><pre id=\"secret\"></pre><small>初始密码仅显示一次。审核员只能核对购买证明后发放新名额，不能查看全部订单、退款、重发激活码或修改配置。</small></section><section><h2>审核统计（北京时间）</h2><label>起始日期<input type=\"date\" id=\"from\" required></label><label>结束日期<input type=\"date\" id=\"to\" required></label><button id=\"query\">查询</button><div id=\"staff\"></div><small>审核费按通过时的单价累计，基础预算不自动计入工资，不执行付款。实际结算需核对劳动时间、错误审核及适用规定。</small></section><section><h2>近期审核记录（所选日期内最多100条）</h2><div id=\"logs\"></div></section><p id=\"status\" role=\"status\"></p><script>const $=id=>document.getElementById(id);const txt=(id,v)=>$(id).textContent=v;let busy=false;async function req(prefix,path,body){const r=await fetch(prefix+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:{'X-Be-Admin':'1','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'请求失败'),{code:r.status});return d}async function act(fn){if(busy)return;busy=true;txt('status','处理中…');try{await fn();txt('status','完成')}catch(e){txt('status',e.message);if(e.code===401){if($('work')){$('work').hidden=true;$('login').hidden=false;txt('code','');$('approve').reset()}if($('staff')){$('staff').replaceChildren();$('logs').replaceChildren();txt('secret','')}}}finally{busy=false}}function node(tag,value){const n=document.createElement(tag);n.textContent=value;return n}\nconst api=(p,b)=>req('/admin/api/',p,b);const money=n=>(n/100).toFixed(2);const date=n=>new Date(n+8*3600000).toISOString().slice(0,10);$('to').value=date(Date.now());$('from').value=date(Date.now()-14*86400000);\nfunction cents(id){return Math.round(Number($(id).value)*100)}\nasync function load(){const d=await api('staff?from='+encodeURIComponent($('from').value)+'&to='+encodeURIComponent($('to').value));$('staff').replaceChildren();$('logs').replaceChildren();for(const x of d.staff){const el=node('div','');el.className='staff';el.append(node('strong',x.display_name+' · '+x.username+(x.enabled?'（启用）':'（停用）')),node('p','审核 '+x.count+' 单 · 审核费 ¥'+money(x.earned)+' · 单价 ¥'+money(x.rate_cents)+' · 月基础预算 ¥'+money(x.base_cents)+' · 日限额 '+x.daily_limit));const buttons=[['调整预算及限额',async()=>{const rate=prompt('每单审核费（元）',money(x.rate_cents));if(rate===null)return;const base=prompt('每月基础预算（元）',money(x.base_cents));if(base===null)return;const cap=prompt('每日发放上限',x.daily_limit);if(cap===null)return;if(!rate.trim()||!base.trim()||!cap.trim())throw Error('请输入有效数字');await api('staff/update',{id:x.id,rateCents:Math.round(Number(rate)*100),baseCents:Math.round(Number(base)*100),dailyLimit:Number(cap)});await load()}],[x.enabled?'停用':'启用',async()=>{if(!confirm('确认变更审核员权限？'))return;await api('staff/update',{id:x.id,enabled:!x.enabled});await load()}],['重置密码',async()=>{if(!confirm('重置密码并使旧会话失效？'))return;const a=await api('staff/reset',{id:x.id});txt('secret','新密码：'+a.password+'（仅本次显示）');$('secret').scrollIntoView()}]];for(const [label,fn] of buttons){const b=node('button',label);b.onclick=()=>act(fn);el.append(b)}$('staff').append(el)}for(const l of d.logs){$('logs').append(node('p',new Date(l.created_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+' · '+l.display_name+' · '+l.order_no+' · ¥'+money(l.reward_cents)))}if(!d.staff.length)$('staff').append(node('p','尚未创建审核员'))}\n$('query').onclick=()=>act(load);$('create').onsubmit=e=>{e.preventDefault();act(async()=>{txt('secret','');const d=await api('staff/create',{username:$('username').value,displayName:$('name').value,rateCents:cents('rate'),baseCents:cents('base'),dailyLimit:Number($('cap').value)});txt('secret','账号：'+d.username+'；初始密码：'+d.password+'；审核员入口：'+location.origin+'/review（请私下交给审核员）');await load()})};act(load);\n</script></html>";
const staffReviewHtml="<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"><meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><title>小手机 · 购买审核</title><style>:root{font:16px system-ui;color:#26332e;background:#f5f8f5}*{box-sizing:border-box}body{max-width:760px;margin:auto;padding:calc(18px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(35px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}section{background:white;border-radius:16px;padding:18px;margin:16px 0}h1{font-size:24px}h2{font-size:18px}input,button,select{font:inherit;border:1px solid #dce5df;border-radius:10px;padding:10px;background:white;color:inherit}input:not([type=checkbox]){width:100%;margin:5px 0 12px}button{background:#345d48;color:white;margin:5px 5px 5px 0}button:disabled{opacity:.5}a{color:#345d48}p{line-height:1.6}pre{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#65726a}label{display:block;margin-top:8px}.staff{border-top:1px solid #edf0ed;padding:12px 0}.danger{background:#a53c3c} [hidden]{display:none!important} input,textarea,select{position:relative;pointer-events:auto;touch-action:manipulation;font-size:16px;max-width:100%;min-height:44px;-webkit-user-select:text;user-select:text}input:not([type=checkbox]):not([type=file]):not([type=date]),textarea{-webkit-appearance:none;appearance:none;cursor:text}input[type=checkbox]{min-height:0}input:focus,textarea:focus,select:focus{outline:2px solid #8aa697;outline-offset:1px}button,label{touch-action:manipulation}input[type=file]{width:100%;overflow:hidden} </style><h1>小手机 · 购买审核</h1><section id=\"login\"><form id=\"sign\"><label>审核员账号<input id=\"username\" name=\"username\" autocapitalize=\"none\" autocorrect=\"off\" spellcheck=\"false\" autocomplete=\"username\" required></label><label>密码<input id=\"password\" name=\"password\" type=\"password\" autocapitalize=\"none\" autocorrect=\"off\" spellcheck=\"false\" autocomplete=\"current-password\" required></label><button>登录</button></form></section><div id=\"work\" hidden><button id=\"logout\">退出</button><section><h2 id=\"name\"></h2><p id=\"count\"></p></section><section><h2>核对购买并发放名额</h2><p>请先在授权的订单渠道核实真实订单及付款、退款状态；此页面不自动验证购买，不要上传购买截图或其他隐私信息。</p><form id=\"approve\"><label>订单编号<input id=\"order\" maxlength=\"100\" required></label><label>购买人备注（可留空）<input id=\"buyer\" maxlength=\"100\"></label><label><input id=\"verified\" type=\"checkbox\" required> 我已核对真实购买记录，确认未退款且未重复发放</label><button>确认通过并生成激活码</button></form><pre id=\"code\"></pre><small>激活码仅在成功时显示，请立即私下发送给购买者；已登记订单请联系管理员。</small></section></div><p id=\"status\" role=\"status\"></p><script>const $=id=>document.getElementById(id);const txt=(id,v)=>$(id).textContent=v;let busy=false;async function req(prefix,path,body){const r=await fetch(prefix+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:{'X-Be-Admin':'1','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'请求失败'),{code:r.status});return d}async function act(fn){if(busy)return;busy=true;txt('status','处理中…');try{await fn();txt('status','完成')}catch(e){txt('status',e.message);if(e.code===401){if($('work')){$('work').hidden=true;$('login').hidden=false;txt('code','');$('approve').reset()}if($('staff')){$('staff').replaceChildren();$('logs').replaceChildren();txt('secret','')}}}finally{busy=false}}function node(tag,value){const n=document.createElement(tag);n.textContent=value;return n}\nlet loginInteraction=false;const api=(p,b)=>req('/review/api/',p,b);function show(d){$('login').hidden=true;$('work').hidden=false;txt('name',d.displayName);txt('count','今天 '+d.today+' / '+d.dailyLimit+' 单；近15天 '+d.count+' 单，审核费 ¥'+(d.earned/100).toFixed(2))}\nasync function load(){show(await api('me'))}\nfor(const event of ['pointerdown','focusin','input'])$('sign').addEventListener(event,()=>{loginInteraction=true});\n$('sign').onsubmit=e=>{e.preventDefault();loginInteraction=true;act(async()=>{try{await api('login',{username:$('username').value,password:$('password').value});await load()}finally{$('password').value=''}})};\n$('logout').onclick=()=>act(async()=>{await api('logout',{});txt('code','');$('approve').reset();$('work').hidden=true;$('login').hidden=false});\n$('approve').onsubmit=e=>{e.preventDefault();act(async()=>{if(!$('verified').checked)throw Error('请先核对订单');if(!confirm('确认发放一个购买授权名额？'))return;txt('code','');const d=await api('approve',{orderNo:$('order').value,buyerRef:$('buyer').value,verified:true});txt('code','激活码：'+d.activationCode+(d.activationLink?'；激活链接：'+d.activationLink:''));$('approve').reset();await load()})};\n(async()=>{try{const d=await api('me');if(!loginInteraction&&!busy)show(d)}catch(e){if(!loginInteraction&&!busy&&e.code!==401)txt('status',e.message)}})();\n</script></html>";
const {adminHtml,resetHtml}=(()=>{
const adminHtml=String.raw`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="小手机管理"><meta name="theme-color" content="#f5f8f5"><link rel="manifest" href="/admin/manifest.webmanifest"><link rel="apple-touch-icon" href="/admin/icon.svg"><title>小手机 · 购买授权</title><style>
:root{font-family:system-ui,-apple-system,sans-serif;color:#26332e;background:#f5f8f5}*{box-sizing:border-box}body{max-width:1050px;margin:auto;min-height:100vh;min-height:100dvh;padding:calc(24px + env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) calc(70px + env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left))}h1{font-size:28px;letter-spacing:-1px}h2{font-size:18px;margin-top:0}p,small{line-height:1.6;color:#65726a}button,input,textarea,select{font:inherit;border:1px solid #dce5df;border-radius:10px;padding:10px;color:inherit;background:white}button{cursor:pointer}button.primary{background:#345d48;color:white;border-color:transparent}button.danger{color:#a53c3c}button:disabled{opacity:.5;cursor:not-allowed}section{background:white;border:1px solid #e4eae5;border-radius:18px;padding:18px;margin:18px 0}.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.row input[type=search]{flex:1;min-width:160px}textarea{width:100%;min-height:110px;resize:vertical}.totals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.metric{padding:14px;background:#f3f7f4;border-radius:12px}.metric strong{font-size:26px;display:block;margin-top:5px}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;min-width:740px}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #edf0ed;font-size:14px;overflow-wrap:anywhere}th{color:#65726a;font-weight:500}td:first-child{width:35px}#status{min-height:1.6em;white-space:pre-wrap}pre{overflow:auto;white-space:pre-wrap;background:#f3f7f4;padding:12px;border-radius:12px}label{font-size:14px}#gate{max-width:440px;margin:90px auto}#gate input{width:100%;margin-bottom:12px}@media(max-width:600px){.totals{grid-template-columns:repeat(2,1fr)}h1{font-size:23px}}
 [hidden]{display:none!important} input,textarea,select{position:relative;pointer-events:auto;touch-action:manipulation;font-size:16px;max-width:100%;min-height:44px;-webkit-user-select:text;user-select:text}input:not([type=checkbox]):not([type=file]):not([type=date]),textarea{-webkit-appearance:none;appearance:none;cursor:text}input[type=checkbox]{min-height:0}input:focus,textarea:focus,select:focus{outline:2px solid #8aa697;outline-offset:1px}button,label{touch-action:manipulation}input[type=file]{width:100%;overflow:hidden} </style></head><body><main><section id="gate"><h1>购买授权管理</h1><p>仅限管理员。登录后在此设备保持登录30天，管理员密钥不会保存在浏览器中。公共设备请主动退出。</p><form id="sign"><label for="token">管理员凭证</label><input id="token" name="admin-token" type="password" inputmode="text" autocapitalize="none" autocorrect="off" spellcheck="false" required autocomplete="current-password"><button class="primary">登录后台</button></form></section><div id="panel" hidden><header class="row"><h1>小手机 · 购买授权</h1><a href="/admin/staff" style="color:inherit">员工管理</a><button id="logout">退出管理</button></header><div id="totals" class="totals"></div><section><h2>批量登记订单</h2><p>每行一笔订单，格式为订单号、购买人备注（备注可省略）。可粘贴订单号列表或导入 CSV。重复的订单不会产生新授权。</p><input type="file" id="csv" accept=".csv,.txt,text/csv,text/plain"><textarea id="orders" placeholder="BE20260001,玩家备注&#10;BE20260002,玩家备注"></textarea><div class="row"><button id="import" class="primary">登记并生成专属激活码</button></div><pre id="codes" hidden></pre><button id="download" hidden>下载本次激活码 CSV</button></section><section><h2>购买账号</h2><div class="row"><input type="search" id="search" placeholder="订单号、购买人、用户名、UID"><select id="filter"><option value="">全部状态</option><option value="pending">待激活</option><option value="active">已授权</option><option value="frozen">已冻结</option><option value="refunded">已退款</option></select><button id="refresh">查询</button></div><p>选中需要管理的订单，再执行批量操作。</p><div class="row"><button data-act="reissue">重发激活码</button><button data-act="freeze">冻结</button><button class="danger" data-act="refund">退款撤销</button><button data-act="restore">恢复</button><button data-act="reset">重置密码</button><button data-act="disable-social">暂停联机</button><button data-act="enable-social">恢复联机</button></div><div class="scroll"><table><thead><tr><th><input type="checkbox" id="all" aria-label="选择本页全部"></th><th>订单号 / 购买人</th><th>账号</th><th>授权状态</th><th>联机</th><th>最近登录</th></tr></thead><tbody id="rows"></tbody></table></div><div class="row"><button id="previous">上一页</button><button id="next">下一页</button></div></section></div><p id="status" role="status"></p></main><script>
const $=id=>document.getElementById(id);let offset=0,next=null,issued=[],busy=false,loginInteraction=false;
const status=s=>$('status').textContent=s;
const labels={pending:'待激活',active:'已授权',frozen:'已冻结',refunded:'已退款'};
const element=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
async function api(path,body,quiet=false){const r=await fetch('/admin/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{'X-Be-Admin':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok){if(r.status===401&&!quiet)clearPanel();throw Object.assign(Error(d.error||'请求失败'),{code:r.status})}return d}
function time(n){return n?new Date(n).toLocaleString('zh-CN'):'—'}
function displayCodes(rows){issued=rows.filter(r=>r.activationCode||r.resetCode);const text=rows.map(r=>(r.orderNo||r.id)+': '+(r.activationCode?'激活码 '+r.activationCode+(r.activationLink?' · '+r.activationLink:''):r.resetCode?'重置码 '+r.resetCode:r.error||r.existing?'已登记或处理：'+(r.error||r.status):'完成')).join('\n');$('codes').textContent=text;$('codes').hidden=!rows.length;$('download').hidden=!issued.length}
async function load(data){data=data||await api('orders?q='+encodeURIComponent($('search').value)+'&status='+encodeURIComponent($('filter').value)+'&offset='+offset);next=data.next;$('totals').replaceChildren();for(const [id,label] of Object.entries(labels)){const tile=element('div',label);tile.className='metric';tile.append(element('strong',data.totals.find(r=>r.status===id)?.count||0));$('totals').append(tile)}$('rows').replaceChildren();$('all').checked=false;for(const row of data.rows){const tr=element('tr','');const check=document.createElement('input');check.type='checkbox';check.value=row.id;const td=element('td','');td.append(check);tr.append(td);for(const value of [row.order_no+(row.buyer_ref?' · '+row.buyer_ref:''),row.username?row.username+' / '+row.account_id:'未绑定',labels[row.status],row.social_enabled?'允许':'暂停',time(row.last_login)])tr.append(element('td',value));$('rows').append(tr)}$('previous').disabled=offset===0;$('next').disabled=next===null;status('共显示 '+data.rows.length+' 条记录')}
async function act(fn){if(busy)return;busy=true;status('正在处理…');try{await fn()}catch(e){status(e.message)}finally{busy=false}}
function clearPanel(){issued=[];offset=0;next=null;$('token').value='';$('orders').value='';$('csv').value='';$('totals').replaceChildren();$('rows').replaceChildren();$('codes').replaceChildren();$('codes').hidden=true;$('download').hidden=true;$('panel').hidden=true;$('gate').hidden=false}
function showPanel(){$('token').value='';$('gate').hidden=true;$('panel').hidden=false}
for(const event of ['pointerdown','focusin','input'])$('sign').addEventListener(event,()=>{loginInteraction=true});
$('sign').onsubmit=e=>{e.preventDefault();loginInteraction=true;act(async()=>{try{await api('login',{token:$('token').value});await load();showPanel()}finally{$('token').value=''}})};
$('logout').onclick=()=>act(async()=>{await api('logout',{});clearPanel();status('已退出')});
$('csv').onchange=async()=>{const f=$('csv').files[0];if(f&&f.size<=1000000)$('orders').value=await f.text();else status('文件过大或无法读取')};
function parseCsv(text){const rows=[];let row=[],value='',quoted=false;for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++}else quoted=!quoted}else if(!quoted&&ch===','){row.push(value);value=''}else if(!quoted&&(ch==='\n'||ch==='\r')){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(value);if(row.some(v=>v.trim()))rows.push(row);row=[];value=''}else value+=ch}if(quoted)throw Error('CSV 引号不完整');row.push(value);if(row.some(v=>v.trim()))rows.push(row);if(/^(订单号|order_no|orderNo)$/i.test(rows[0]?.[0]?.trim()))rows.shift();return rows.map(r=>({orderNo:r[0]?.trim(),buyerRef:r[1]?.trim()||''}))}
$('import').onclick=()=>act(async()=>{const rows=parseCsv($('orders').value.replace(/^\uFEFF/,''));if(!rows.length)throw Error('请输入订单');if(!confirm('登记 '+rows.length+' 笔订单？'))return;let results=[];for(let i=0;i<rows.length;i+=10){const d=await api('import',{orders:rows.slice(i,i+10)});results.push(...d.issued);displayCodes(results)}offset=0;await load();status('登记处理完成：'+results.length+' 笔；请保存本次新生成的激活码。')});
$('download').onclick=()=>{const esc=x=>'"'+String(x||'').replace(/"/g,'""')+'"';const safe=x=>/^[=+\-@]/.test(String(x))?"'"+x:x;const csv='\uFEFF订单号,激活码,重置码,激活链接\n'+issued.map(x=>[safe(x.orderNo),x.activationCode,x.resetCode,x.activationLink].map(esc).join(',')).join('\n');const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='小手机-本次授权码.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
$('all').onchange=()=>document.querySelectorAll('#rows input[type=checkbox]').forEach(c=>c.checked=$('all').checked);
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(async()=>{const ids=[...document.querySelectorAll('#rows input:checked')].map(c=>c.value);if(!ids.length)throw Error('请选择订单');if(!confirm('对 '+ids.length+' 笔订单执行「'+b.textContent+'」？'))return;let records=[];for(let i=0;i<ids.length;i+=10){const d=await api('action',{ids:ids.slice(i,i+10),action:b.dataset.act});records.push(...d.records);displayCodes(records)}await load();status('管理操作已处理。')});
$('refresh').onclick=()=>act(async()=>{offset=0;await load()});$('filter').onchange=$('refresh').onclick;$('previous').onclick=()=>act(async()=>{offset=Math.max(0,offset-100);await load()});$('next').onclick=()=>act(async()=>{if(next!==null){offset=next;await load()}});
(async()=>{try{const data=await api('orders?offset=0',undefined,true);if(!loginInteraction&&!busy){await load(data);showPanel()}}catch(e){if(!loginInteraction&&!busy&&e.code!==401)status(e.message)}})();
window.addEventListener('pageshow',e=>{if(e.persisted&&!$('panel').hidden)act(async()=>{await load();showPanel()})});
</script></body></html>`;
const resetHtml=String.raw`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>小手机 · 重置密码</title><style>body{font-family:system-ui;max-width:420px;margin:60px auto;padding:18px}label,input,button{display:block;width:100%;box-sizing:border-box;margin:10px 0;font:inherit}input,button{padding:12px;border:1px solid #ddd;border-radius:9px}</style><h1>重置密码</h1><p>使用管理员提供的一次性重置码。</p><form id="f"><label>重置码<input name="code" required maxlength="8" autocomplete="one-time-code"></label><label>新密码<input name="password" type="password" required minlength="10" maxlength="128" autocomplete="new-password"></label><button>确认重置</button></form><p id="status" role="status"></p><script>const f=document.getElementById('f');f.onsubmit=async e=>{e.preventDefault();const s=document.getElementById('status');try{const r=await fetch('/password-reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))});const d=await r.json();if(!r.ok)throw Error(d.error);f.reset();s.textContent='密码已重置，请返回小手机重新登录。'}catch(e){s.textContent=e.message}};</script></html>`;

return {adminHtml,resetHtml};})();
const {homeVisitRoute}=(()=>{
// Temporary read-only visit transport, independent of private island saves.
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const json=data=>Response.json(data,{headers:{'Cache-Control':'no-store'}});
const ident=(value)=>{if(typeof value!=='string'||!value||value.length>180)fail(400,'身份或房间编号无效');return value};
const ttl=60*60*1000, online=45000, maxMembers=8;
const cleanPose=value=>{
 if(!value||typeof value!=='object'||Array.isArray(value))fail(400,'位置无效');
 const {x,z,feet,yaw}=value;
 if(![x,z,feet,yaw].every(Number.isFinite)||Math.abs(x)>10000||Math.abs(z)>10000||Math.abs(feet)>10000||Math.abs(yaw)>Math.PI*8)fail(400,'位置无效');
 return {x,z,feet,yaw};
};
async function homeVisitRoute({request,path,b,url,db,actor,profile,requireFriend,now,isOwnerAllowed}){
 const q=(sql,...v)=>db.prepare(sql).bind(...v),one=async(sql,...v)=>q(sql,...v).first(),all=async(sql,...v)=>(await q(sql,...v).all()).results,run=async(sql,...v)=>q(sql,...v).run();
 const get=request.method==='GET', who=await actor(ident(get?url.searchParams.get('actor'):b.actor));
 const allowed=async(id)=>{if(!isOwnerAllowed)return;const p=await profile(id);if(!await isOwnerAllowed(p.owner_id))fail(403,'该身份的联机权限已关闭')};
 const room=async(id)=>{const r=await one('SELECT * FROM home_visit_rooms WHERE id=? AND expires_at>?',ident(id),now);if(!r)fail(404,'来访房间已经关闭或过期');await allowed(r.host_id);return r};
 const hostOnly=r=>{if(r.host_id!==who.id)fail(403,'仅岛主可操作')};
 const membership=async(r,{pending=false}={})=>{
  const m=await one('SELECT * FROM home_visit_members WHERE room_id=? AND profile_id=?',r.id,who.id);
  if(!m||!(m.status==='accepted'||pending&&m.status==='invited'))fail(403,'尚未获得岛主邀请');
  if(r.host_id!==who.id)await requireFriend(r.host_id,who.id);
  return m;
 };
 if(get&&path==='/social/home/state'){
  const rows=await all("SELECT r.id,r.host_id,r.expires_at,p.name host_name,m.status FROM home_visit_members m JOIN home_visit_rooms r ON r.id=m.room_id JOIN social_profiles p ON p.id=r.host_id WHERE m.profile_id=? AND m.status IN ('invited','accepted') AND r.expires_at>? ORDER BY r.expires_at DESC LIMIT 50",who.id,now);
  const rooms=[];
  for(const r of rows){if(r.host_id!==who.id){try{await allowed(r.host_id);await requireFriend(r.host_id,who.id)}catch(e){if(e.status===403)continue;throw e;}}rooms.push({id:r.id,host:r.host_id,hostName:r.host_name,status:r.status,expiresAt:r.expires_at})}
  return json({rooms});
 }
 if(!get&&path==='/social/home/open'){
  await run('DELETE FROM home_visit_rooms WHERE host_id=? AND expires_at<=?',who.id,now);
  await run('INSERT OR IGNORE INTO home_visit_rooms(id,host_id,expires_at) VALUES(?,?,?)','h:'+crypto.randomUUID(),who.id,now+ttl);
  const r=await one('SELECT * FROM home_visit_rooms WHERE host_id=?',who.id);
  await run("INSERT OR IGNORE INTO home_visit_members(room_id,profile_id,status) VALUES(?,?,'accepted')",r.id,who.id);
  return json({id:r.id,expiresAt:r.expires_at});
 }
 const r=await room(get?url.searchParams.get('room'):b.room);
 if(!get&&path==='/social/home/invite'){
  hostOnly(r);const target=await profile(ident(b.target));
  if(target.id===who.id)fail(400,'不能邀请自己');
  await allowed(target.id);await requireFriend(who.id,target.id);
  const existing=await one('SELECT status FROM home_visit_members WHERE room_id=? AND profile_id=?',r.id,target.id);
  if(existing?.status==='accepted'||existing?.status==='invited')return json({ok:true});
  const result=await run("INSERT INTO home_visit_members(room_id,profile_id,status) SELECT ?,?,'invited' WHERE (SELECT COUNT(*) FROM home_visit_members WHERE room_id=? AND status!='declined')<? ON CONFLICT(room_id,profile_id) DO UPDATE SET status='invited',pose=NULL,seen_at=0 WHERE home_visit_members.status='declined'",r.id,target.id,r.id,maxMembers);
  if(!result.meta.changes)fail(409,'来访人数已达上限');
  return json({ok:true});
 }
 if(!get&&path==='/social/home/respond'){
  if(typeof b.accept!=='boolean'||r.host_id===who.id)fail(400,'邀请操作无效');
  await membership(r,{pending:true});
  const result=await run("UPDATE home_visit_members SET status=?,pose=NULL,seen_at=0 WHERE room_id=? AND profile_id=? AND status='invited'",b.accept?'accepted':'declined',r.id,who.id);
  if(!result.meta.changes)fail(409,'邀请已处理');
  return json({ok:true});
 }
 if(!get&&path==='/social/home/close'){
  hostOnly(r);await run('DELETE FROM home_visit_rooms WHERE id=?',r.id);return json({ok:true});
 }
 if(!get&&path==='/social/home/revoke'){
  hostOnly(r);const target=ident(b.target);if(target===who.id)fail(400,'不能移除岛主');
  await run("UPDATE home_visit_members SET status='declined',pose=NULL,seen_at=0 WHERE room_id=? AND profile_id=?",r.id,target);return json({ok:true});
 }
 if(!get&&path==='/social/home/leave'){
  if(r.host_id===who.id)fail(400,'岛主请关闭来访房间');
  await membership(r,{pending:true});
  await run("UPDATE home_visit_members SET status='declined',pose=NULL,seen_at=0 WHERE room_id=? AND profile_id=?",r.id,who.id);return json({ok:true});
 }
 const m=await membership(r);
 if(!get&&path==='/social/home/pose'){
  const pose=cleanPose(b.pose);
  if(now-m.seen_at<3000)fail(429,'位置同步过于频繁');
  const updated=await run("UPDATE home_visit_members SET pose=?,seen_at=? WHERE room_id=? AND profile_id=? AND status='accepted' AND seen_at<=?",JSON.stringify(pose),now,r.id,who.id,now-3000);
  if(!updated.meta.changes)fail(409,'来访状态已变化');return json({ok:true});
 }
 if(get&&path==='/social/home/presence'){
  const rows=await all("SELECT m.profile_id id,p.name,p.kind,m.status,m.pose,m.seen_at FROM home_visit_members m JOIN social_profiles p ON p.id=m.profile_id WHERE m.room_id=? AND m.status IN ('accepted','invited') LIMIT ?",r.id,maxMembers);
  const participants=[];
  for(const p of rows){
   if(p.id!==r.host_id){try{await allowed(p.id);await requireFriend(r.host_id,p.id)}catch(e){if(e.status===403)continue;throw e;}}
   if(p.status==='invited'&&who.id!==r.host_id)continue;
   const active=p.status==='accepted'&&p.pose&&p.seen_at>now-online;
   participants.push({id:p.id,name:p.name,kind:p.kind,status:p.status,online:!!active,pose:active?JSON.parse(p.pose):null});
  }
  return json({host:r.host_id,participants,expiresAt:r.expires_at});
 }
 fail(404,'未知家园联机接口');
}

return {homeVisitRoute};})();
const {socialRoute}=(()=>{
// Integrate after existing account session verification. Never trusts client-supplied owner IDs.
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const str=(x,max,label,{empty=false}={})=>{
 if(typeof x!=='string'||x.trim().length>max||(!empty&&!x.trim()))fail(400,label+'无效');
 return x.trim();
};
const pair=(a,b)=>[a,b].sort();
const pub=x=>({id:x.id,kind:x.kind,name:x.name,bio:x.bio,discoverable:!!x.discoverable});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
async function socialRoute(request,db,user,{isOwnerAllowed}={}){
 try{
  if(!user?.id||typeof user.username!=='string')fail(401,'请重新登录');
  const owner=String(user.id), player='p:'+owner, now=Date.now();
  const q=(sql,...values)=>db.prepare(sql).bind(...values);
  const one=async(sql,...v)=>await q(sql,...v).first();
  const all=async(sql,...v)=>(await q(sql,...v).all()).results;
  const run=async(sql,...v)=>await q(sql,...v).run();
  const profile=async(id)=>{const x=await one('SELECT * FROM social_profiles WHERE id=?',id);if(!x)fail(404,'身份不存在');return x};
  const actor=async(id)=>{const x=await profile(str(id,180,'身份'));if(x.owner_id!==owner)fail(403,'不能使用其他账号的身份');return x};
  const friend=async(a,b)=>await one('SELECT * FROM social_friends WHERE a=? AND b=?',...pair(a,b));
  const requireFriend=async(a,b)=>{if((await friend(a,b))?.status!=='accepted')fail(403,'需要先成为好友')};
  const member=async(room,id)=>{const m=await one('SELECT * FROM social_members WHERE room_id=? AND profile_id=?',room,id);if(m?.status!=='active')fail(403,'不是该会话成员');return m};
  const roomFor=async(id)=>{const r=await one('SELECT * FROM social_rooms WHERE id=?',str(id,180,'会话'));if(!r)fail(404,'会话不存在');return r};
  const url=new URL(request.url), path=url.pathname.replace(/\/$/,'');
  if(!path.startsWith('/social/'))fail(404,'未知接口');
  if(!['GET','POST'].includes(request.method))fail(405,'不支持该请求');
  // Do not auto-publish username. Initial display name is private until the user enables discovery.
  await run("INSERT OR IGNORE INTO social_profiles(id,owner_id,kind,local_id,name,updated_at) VALUES(?,?,'player','',?,?)",player,owner,'玩家',now);
  let b={};
  if(request.method==='POST'){
   const raw=await request.text();
   if(raw.length>16000)fail(413,'内容过长');
   try{b=JSON.parse(raw)}catch{fail(400,'请求格式错误')}
   if(!b||Array.isArray(b)||typeof b!=='object')fail(400,'请求格式错误');
  }
  if(path.startsWith('/social/home/'))return await homeVisitRoute({request,path,b,url,db,actor,profile,requireFriend,now,isOwnerAllowed});
  if(request.method==='GET'&&path==='/social/state'){
   const mine=(await all('SELECT * FROM social_profiles WHERE owner_id=? ORDER BY kind,name',owner)).map(x=>({...pub(x),localId:x.local_id}));
   const links=await all('SELECT f.*, a.name an,a.kind ak,a.bio ab,b.name bn,b.kind bk,b.bio bb FROM social_friends f JOIN social_profiles a ON a.id=f.a JOIN social_profiles b ON b.id=f.b WHERE (a.owner_id=? OR b.owner_id=?) AND f.status!=\'declined\' ORDER BY f.updated_at DESC LIMIT 300',owner,owner);
   const conversations=await all("SELECT r.*,m.profile_id,m.status,m.joined_at FROM social_members m JOIN social_rooms r ON r.id=m.room_id JOIN social_profiles p ON p.id=m.profile_id WHERE p.owner_id=? AND m.status IN ('active','invited') ORDER BY r.created_at DESC LIMIT 300",owner);
   const rooms=[];
   for(const r of conversations){
    const participants=await all("SELECT p.id,p.kind,p.name,m.status FROM social_members m JOIN social_profiles p ON p.id=m.profile_id WHERE m.room_id=? AND m.status!='left' ORDER BY p.name",r.id);
    rooms.push({id:r.id,kind:r.kind,name:r.name,profileId:r.profile_id,status:r.status,participants});
   }
   return json({mine,links:links.map(f=>({a:{id:f.a,name:f.an,kind:f.ak,bio:f.ab},b:{id:f.b,name:f.bn,kind:f.bk,bio:f.bb},requester:f.requester,status:f.status})),rooms});
  }
  if(request.method==='GET'&&path==='/social/search'){
   const term=str(url.searchParams.get('q')??'',64,'搜索词',{empty:true}).toLowerCase();
   const like='%'+term.replace(/[\\%_]/g,m=>'\\'+m)+'%';
   const rows=await all("SELECT * FROM social_profiles WHERE discoverable=1 AND owner_id!=? AND (lower(name) LIKE ? ESCAPE '\\' OR lower(id)=?) ORDER BY name,id LIMIT 50",owner,like,term);
   return json({profiles:rows.map(pub)});
  }
  if(request.method==='POST'&&path==='/social/profile'){
   const kind=b.kind;
   if(!['player','role'].includes(kind))fail(400,'身份类型无效');
   const localId=kind==='player'?'':str(b.localId,128,'角色编号');
   const name=str(b.name,48,'展示名称'),bio=str(b.bio??'',240,'公开简介',{empty:true});
   if(typeof b.discoverable!=='boolean')fail(400,'公开设置无效');
   const id=kind==='player'?player:'r:'+crypto.randomUUID();
   const old=await one('SELECT id FROM social_profiles WHERE owner_id=? AND kind=? AND local_id=?',owner,kind,localId);
   if(!old&&kind==='role'&&(await one("SELECT COUNT(*) n FROM social_profiles WHERE owner_id=? AND kind='role'",owner)).n>=50)fail(429,'公开身份数量已达上限');
   await run('INSERT INTO social_profiles(id,owner_id,kind,local_id,name,bio,discoverable,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(owner_id,kind,local_id) DO UPDATE SET name=excluded.name,bio=excluded.bio,discoverable=excluded.discoverable,updated_at=excluded.updated_at',id,owner,kind,localId,name,bio,+b.discoverable,now);
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/friend'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   if(a.id===t.id||!t.discoverable)fail(403,'该身份未开放交友');
   const edge=await friend(a.id,t.id);
   if(edge?.status==='accepted'||edge?.status==='pending')return json({ok:true});
   if(edge&&now-edge.updated_at<60000)fail(429,'请稍后再申请');
   if((await one("SELECT COUNT(*) n FROM social_friends WHERE requester=? AND status='pending'",a.id)).n>=50)fail(429,'待处理申请过多');
   await run("INSERT INTO social_friends(a,b,requester,status,updated_at) VALUES(?,?,?,'pending',?) ON CONFLICT(a,b) DO UPDATE SET requester=excluded.requester,status='pending',updated_at=excluded.updated_at WHERE social_friends.status='declined'",...pair(a.id,t.id),a.id,now);
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/friend/respond'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   if(typeof b.accept!=='boolean')fail(400,'操作无效');
   const result=await run("UPDATE social_friends SET status=?,updated_at=? WHERE a=? AND b=? AND requester=? AND status='pending'",b.accept?'accepted':'declined',now,...pair(a.id,t.id),t.id);
   if(!result.meta.changes)fail(409,'申请已处理或不存在');
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/friend/remove'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   await run("UPDATE social_friends SET status='declined',updated_at=? WHERE a=? AND b=? AND status!='declined'",now,...pair(a.id,t.id));
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/dm'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   await requireFriend(a.id,t.id);
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(pair(a.id,t.id))));
   const id='d:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
   await db.batch([q("INSERT OR IGNORE INTO social_rooms VALUES(?,'dm','',?,?)",id,a.id,now),...pair(a.id,t.id).map(x=>q("INSERT OR IGNORE INTO social_members VALUES(?,?,'active',?)",id,x,now))]);
   return json({id});
  }
  if(request.method==='POST'&&path==='/social/group'){
   const a=await actor(b.actor),name=str(b.name,48,'群名称');
   if(!Array.isArray(b.targets)||b.targets.length<1||b.targets.length>20)fail(400,'请选择1至20位好友');
   const targets=[...new Set(b.targets.map(x=>str(x,180,'成员')))];
   if(targets.includes(a.id))fail(400,'不能邀请自己');
   for(const id of targets)await requireFriend(a.id,id);
   const id='g:'+crypto.randomUUID();
   await db.batch([q("INSERT INTO social_rooms VALUES(?,'group',?,?,?)",id,name,a.id,now),q("INSERT INTO social_members VALUES(?,?,'active',?)",id,a.id,now),...targets.map(t=>q("INSERT INTO social_members VALUES(?,?,'invited',0)",id,t))]);
   return json({id});
  }
  if(request.method==='POST'&&path==='/social/group/respond'){
   const a=await actor(b.actor),r=await roomFor(b.room);
   if(r.kind!=='group'||typeof b.accept!=='boolean')fail(400,'操作无效');
   const result=await run("UPDATE social_members SET status=?,joined_at=? WHERE room_id=? AND profile_id=? AND status='invited'",b.accept?'active':'left',now,r.id,a.id);
   if(!result.meta.changes)fail(409,'邀请已处理或不存在');
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/group/leave'){
   const a=await actor(b.actor),r=await roomFor(b.room);
   if(r.kind!=='group')fail(400,'不是群聊');
   await run("UPDATE social_members SET status='left' WHERE room_id=? AND profile_id=? AND status='active'",r.id,a.id);
   return json({ok:true});
  }
  if(path==='/social/messages'){
   const a=await actor(request.method==='GET'?url.searchParams.get('actor'):b.actor);
   const r=await roomFor(request.method==='GET'?url.searchParams.get('room'):b.room);
   const m=await member(r.id,a.id);
   if(request.method==='GET'){
    const rows=await all('SELECT s.id,s.sender,p.name,p.kind,s.body,s.sent_at FROM social_messages s JOIN social_profiles p ON p.id=s.sender WHERE s.room_id=? AND s.sent_at>=? ORDER BY s.sent_at DESC,s.id DESC LIMIT 100',r.id,m.joined_at);
    return json({messages:rows.reverse()});
   }
   if(r.kind==='dm'){
    const others=await all('SELECT profile_id FROM social_members WHERE room_id=? AND profile_id!=?',r.id,a.id);
    if(others.length!==1)fail(409,'会话异常');
    await requireFriend(a.id,others[0].profile_id);
   }
   const body=str(b.body,2000,'消息'),clientId=str(b.clientId,128,'消息编号');
   const old=await one('SELECT id FROM social_messages WHERE room_id=? AND sender=? AND client_id=?',r.id,a.id,clientId);
   if(old)return json({id:old.id});
   if((await one('SELECT COUNT(*) n FROM social_messages WHERE sender=? AND sent_at>?',a.id,now-60000)).n>=60)fail(429,'消息过于频繁，请稍后再试');
   const id=crypto.randomUUID();
   // Recheck membership within insert so a concurrent leave cannot send.
   await run("INSERT OR IGNORE INTO social_messages SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM social_members WHERE room_id=? AND profile_id=? AND status='active')",id,r.id,a.id,body,now,clientId,r.id,a.id);
   const saved=await one('SELECT id FROM social_messages WHERE room_id=? AND sender=? AND client_id=?',r.id,a.id,clientId);
   if(!saved)fail(403,'会话已退出');
   return json({id:saved.id});
  }
  fail(404,'未知接口');
 }catch(e){return json({error:e.status?e.message:'社交服务暂时不可用'},e.status||500)}
}

return {socialRoute};})();
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const DAY=86400000, SESSION_TTL=30*DAY, CODE_TTL=30*DAY;
const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}});
const html=s=>new Response(s,{headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; manifest-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
const username=x=>{if(typeof x!=='string'||!/^[\p{L}\p{N}_.-]{3,32}$/u.test(x.normalize('NFKC')))fail(400,'用户名需为 3–32 位字母、数字、汉字或 _.-');return x.normalize('NFKC')};
const pass=x=>{if(typeof x!=='string'||x.length<10||x.length>128)fail(400,'密码需为 10–128 位');return x};
const vtext=(x,max,label,empty=false)=>{if(typeof x!=='string'||x.trim().length>max||(!empty&&!x.trim()))fail(400,label+'无效');return x.trim()};
const bearer=r=>r.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/)?.[1]||'';
const code=x=>{if(typeof x!=='string'||!/^\s*[A-HJ-NP-Z2-9]{8}\s*$/i.test(x))fail(400,'激活码或重置码格式错误');return x.trim().toUpperCase()};
const rawBody=async(r,max=65536)=>{
 const limit=r.headers.get('Content-Length');if(limit&&Number(limit)>max)fail(413,'请求过大');
 const reader=r.body?.getReader();if(!reader)return '';
 let total=0,chunks=[];
 while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();fail(413,'请求过大')}chunks.push(value)}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}return new TextDecoder().decode(bytes);
};
const payload=async(r,max)=>{let p;try{p=JSON.parse(await rawBody(r,max))}catch(e){if(e.status)throw e;fail(400,'无效请求')}if(!p||typeof p!=='object'||Array.isArray(p))fail(400,'无效请求');return p};
const origins=e=>new Set((e.PHONE_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean));
function cors(r,resp,env){
 const h=new Headers(resp.headers),o=r.headers.get('Origin');
 if(o&&origins(env).has(o)){h.set('Access-Control-Allow-Origin',o);h.set('Vary','Origin');h.set('Access-Control-Allow-Methods','GET, POST, PUT, OPTIONS');h.set('Access-Control-Allow-Headers','Authorization, Content-Type, X-Be-Revision');h.set('Access-Control-Max-Age','600')}
 return new Response(resp.body,{status:resp.status,headers:h});
}
async function handleRequest(req,env){
 const now=Date.now(),db=env.DB,storage=env.SNAPSHOTS,url=new URL(req.url),path=url.pathname;
 if(req.headers.get('Origin')&&req.headers.get('Origin')!==url.origin&&!origins(env).has(req.headers.get('Origin')))return json({error:'来源未授权'},403);
 if(req.method==='OPTIONS')return cors(req,new Response(null,{status:204}),env);
 if(!storage&&(path==='/snapshot'||path==='/admin/api/migrate'))return cors(req,json({error:'测试环境尚未启用云存档，禁止迁移或同步'},503),env);
 if(path==='/admin'&&req.method==='GET')return html(adminHtml);
 if(path==='/admin/staff'&&req.method==='GET')return html(ownerStaffHtml);
 if(path==='/review'&&req.method==='GET')return html(staffReviewHtml);
 if(path==='/admin/manifest.webmanifest'&&req.method==='GET')return new Response(JSON.stringify({id:'/admin',name:'小手机 · 购买授权管理',short_name:'小手机管理',start_url:'/admin',scope:'/admin',display:'standalone',background_color:'#f5f8f5',theme_color:'#f5f8f5',icons:[{src:'/admin/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]}),{headers:{'Content-Type':'application/manifest+json; charset=UTF-8','Cache-Control':'public, max-age=3600'}});
 if(path==='/admin/icon.svg'&&req.method==='GET')return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="108" fill="#345d48"/><rect x="137" y="96" width="238" height="320" rx="48" fill="#f5f8f5"/><rect x="208" y="123" width="96" height="12" rx="6" fill="#345d48"/><path d="M186 258l48 48 92-100" fill="none" stroke="#345d48" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/><circle cx="256" cy="383" r="10" fill="#345d48"/></svg>',{headers:{'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
 if(path==='/reset'&&req.method==='GET')return html(resetHtml);
 if(!env.CODE_SECRET||env.CODE_SECRET.length<32||!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)return cors(req,json({error:'服务尚未安全初始化'},503),env);
 const q=(s,...a)=>db.prepare(s).bind(...a),one=async(s,...a)=>await q(s,...a).first(),all=async(s,...a)=>(await q(s,...a).all()).results,run=async(s,...a)=>q(s,...a).run();
 const audit=(id,action)=>q('INSERT INTO be_audit VALUES(?,?,?,?)',crypto.randomUUID(),id,action,now);
 const auth=async()=>{
  const token=bearer(req);if(!/^[a-f0-9]{64}$/.test(token))fail(401,'请重新登录');
  const user=await one("SELECT a.id,a.username,a.owner,l.status,l.social_enabled,COALESCE(s.revision,0) revision FROM be_sessions t JOIN be_accounts a ON a.id=t.account_id JOIN be_licenses l ON l.id=a.license_id LEFT JOIN be_snapshots s ON s.account_id=a.id WHERE t.digest=? AND t.expires>? AND l.status='active'",await digest(token),now);
  if(!user)fail(401,'登录已过期或购买授权已撤销');return user;
 };
 const publicUser=u=>({id:u.id,username:u.username,owner:!!u.owner,revision:u.revision??0});
 const issueSession=async(id)=>{
  const token=randomHex(32);await db.batch([q('DELETE FROM be_sessions WHERE account_id=? AND expires<=?',id,now),q("INSERT INTO be_sessions(digest,account_id,expires,created_at) SELECT ?,id,?,? FROM be_accounts WHERE id=? AND EXISTS(SELECT 1 FROM be_licenses l WHERE l.id=license_id AND l.status='active')",await digest(token),now+SESSION_TTL,now,id),q('UPDATE be_accounts SET last_login=? WHERE id=?',now,id)]);return token;
 };
 const limit=async(scope,max,period,identifier)=>{
  const slot=Math.floor(now/period),key=await digest(scope+':'+slot+':'+identifier);
  const row=await one('INSERT INTO be_auth_limits(bucket,attempts,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts',key,(slot+1)*period);
  if(row.attempts>max)fail(429,'尝试次数过多，请稍后再试');
 };
 const ip=req.headers.get('CF-Connecting-IP')||'unknown';
 const throttle=async(kind)=>{await limit(kind,15,600000,ip);await limit(kind+'-global',400,600000,'all')};
 const adminCookie='__Host-be_admin';
 const adminCookieValue=()=>req.headers.get('Cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(adminCookie+'='))?.slice(adminCookie.length+1)||'';
 const adminDigest=token=>codeDigest(env.ADMIN_TOKEN,'admin-session:'+token);
 const adminSameOrigin=()=>{
  if(req.headers.get('X-Be-Admin')!=='1'||(req.headers.get('Origin')&&req.headers.get('Origin')!==url.origin)||(!['GET','HEAD'].includes(req.method)&&req.headers.get('Origin')!==url.origin))fail(403,'管理请求来源未授权');
 };
 const admin=async()=>{
  if(equal(bearer(req),env.ADMIN_TOKEN))return;
  adminSameOrigin();
  const token=adminCookieValue();if(!/^[a-f0-9]{64}$/.test(token))fail(401,'请登录管理后台');
  const row=await one('SELECT digest FROM be_admin_sessions WHERE digest=? AND expires>?',await adminDigest(token),now);
  if(!row)fail(401,'管理登录已过期，请重新登录');
 };
 const adminCookieResponse=(token,age)=>{
  const response=json({ok:true});
  response.headers.set('Set-Cookie',adminCookie+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age);
  return response;
 };
 const staffCookie='__Host-be_review';
 const staffCookieValue=()=>req.headers.get('Cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(staffCookie+'='))?.slice(staffCookie.length+1)||'';
 const staffDigest=token=>codeDigest(env.ADMIN_TOKEN,'review-session:'+token);
 const staffCookieResponse=(token,age)=>{
  const response=json({ok:true});
  response.headers.set('Set-Cookie',staffCookie+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age);
  return response;
 };
 const staffSchema=async()=>{
  await db.batch([
   db.prepare('CREATE TABLE IF NOT EXISTS be_review_staff (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, display_name TEXT NOT NULL, password_hash TEXT NOT NULL, salt TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, rate_cents INTEGER NOT NULL, base_cents INTEGER NOT NULL, daily_limit INTEGER NOT NULL, created_at INTEGER NOT NULL)'),
   db.prepare('CREATE TABLE IF NOT EXISTS be_review_sessions (digest TEXT PRIMARY KEY, staff_id TEXT NOT NULL, expires INTEGER NOT NULL)'),
   db.prepare('CREATE TABLE IF NOT EXISTS be_review_audit (license_id TEXT PRIMARY KEY, staff_id TEXT NOT NULL, order_no TEXT NOT NULL, reward_cents INTEGER NOT NULL, created_at INTEGER NOT NULL)'),
   db.prepare('CREATE INDEX IF NOT EXISTS be_review_audit_staff_time ON be_review_audit(staff_id,created_at)'),
   db.prepare('CREATE INDEX IF NOT EXISTS be_review_sessions_staff ON be_review_sessions(staff_id)')
  ]);
 };
 const staffAuth=async()=>{
  adminSameOrigin();const token=staffCookieValue();if(!/^[a-f0-9]{64}$/.test(token))fail(401,'请登录审核员账号');
  const row=await one('SELECT s.id,s.display_name,s.daily_limit FROM be_review_sessions t JOIN be_review_staff s ON s.id=t.staff_id WHERE t.digest=? AND t.expires>? AND s.enabled=1',await staffDigest(token),now);
  if(!row)fail(401,'审核员会话失效或权限已停用');return row;
 };
 const num=(v,min,max,label)=>{if(!Number.isSafeInteger(v)||v<min||v>max)fail(400,label+'无效');return v};
 const chinaDay=Math.floor((now+8*3600000)/DAY)*DAY-8*3600000;
 const staffPeriod=()=>{
  const f=url.searchParams.get('from'),t=url.searchParams.get('to');
  const parse=x=>{if(!x||!/^\d{4}-\d{2}-\d{2}$/.test(x))fail(400,'请选择日期');const n=Date.parse(x+'T00:00:00+08:00');if(!Number.isFinite(n)||new Date(n+8*3600000).toISOString().slice(0,10)!==x)fail(400,'日期无效');return n};
  const from=parse(f),to=parse(t)+DAY;if(to<=from||to-from>366*DAY)fail(400,'日期范围须在366天以内');return {from,to};
 };
 const linkFor=activation=>{try{const target=new URL(env.PHONE_URL);if(target.protocol!=='https:'||target.username||target.password)return undefined;target.hash='activate='+activation;return target.href}catch{return undefined}};
 const makeLicense=async(entry)=>{
  const no=vtext(entry.orderNo,100,'订单号'),buyer=vtext(entry.buyerRef??'',100,'购买人备注',true);
  const previous=await one('SELECT id,status FROM be_licenses WHERE order_no=?',no);
  if(previous)return {orderNo:no,existing:true,status:previous.status};
  const id=crypto.randomUUID(),activation=activationCode();
  await db.batch([q('INSERT INTO be_licenses(id,order_no,buyer_ref,status,code_digest,code_expires,created_at,updated_at) VALUES(?,?,?,\'pending\',?,?,?,?)',id,no,buyer,await codeDigest(env.CODE_SECRET,'activate:'+activation),now+CODE_TTL,now,now),audit(id,'order_registered')]);
  return {id,orderNo:no,activationCode:activation,activationLink:linkFor(activation),expires:now+CODE_TTL};
 };
 try{
  let result;
  if(path==='/health'&&req.method==='GET')result=json({ok:true,service:'be-authorized-account',version:4,snapshotEnabled:!!storage,staging:true,adminSessionDays:30,adminStandalone:true,reviewStaff:true});
  else if(path==='/register'&&req.method==='POST'){
   await throttle('register');const b=await payload(req),u=username(b.username),p=pass(b.password),activation=code(b.invite);
   const h=await codeDigest(env.CODE_SECRET,'activate:'+activation),license=await one("SELECT id FROM be_licenses WHERE code_digest=? AND code_expires>? AND status='pending'",h,now);
   if(!license)fail(403,'激活码无效、已使用或已过期');
   const id=crypto.randomUUID(),salt=randomHex(16),ph=await passwordHash(p,salt);
   try{await db.batch([
    q("INSERT INTO be_accounts(id,license_id,username,password_hash,salt,created_at) SELECT ?,id,?,?,?,? FROM be_licenses WHERE id=? AND status='pending' AND code_digest=? AND code_expires>?",id,u,ph,salt,now,license.id,h,now),
    q("UPDATE be_licenses SET status='active',code_digest=NULL,code_expires=NULL,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM be_accounts WHERE id=? AND license_id=be_licenses.id)",now,license.id,id),
    q('INSERT INTO be_audit SELECT ?,?,\'activated\',? WHERE EXISTS(SELECT 1 FROM be_accounts WHERE id=?)',crypto.randomUUID(),license.id,now,id)
   ])}catch{fail(409,'用户名已被使用或激活码已兑换')}
   if(!await one('SELECT id FROM be_accounts WHERE id=?',id))fail(409,'激活码已兑换');
   result=json({...publicUser({id,username:u}),token:await issueSession(id)},201);
  }else if(path==='/login'&&req.method==='POST'){
   await throttle('login');const b=await payload(req),u=username(b.username),p=pass(b.password);await limit('login-account',15,600000,u.toLowerCase());
   const row=await one("SELECT a.*,l.status,COALESCE(s.revision,0) revision FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id LEFT JOIN be_snapshots s ON s.account_id=a.id WHERE a.username=? COLLATE NOCASE",u);
   const hash=await passwordHash(p,row?.salt||'00000000000000000000000000000000');
   if(!row||!equal(hash,row.password_hash)||row.status!=='active')fail(401,'账号、密码或购买授权无效');
   result=json({...publicUser(row),token:await issueSession(row.id)});
  }else if(path==='/password-reset'&&req.method==='POST'){
   await throttle('reset');const b=await payload(req),h=await codeDigest(env.CODE_SECRET,'reset:'+code(b.code)),p=pass(b.password),a=await one("SELECT a.id FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.reset_digest=? AND a.reset_expires>? AND l.status='active'",h,now);
   if(!a)fail(403,'重置码无效或已过期');
   const salt=randomHex(16),ph=await passwordHash(p,salt);
   const update=await run('UPDATE be_accounts SET password_hash=?,salt=?,reset_digest=NULL,reset_expires=NULL WHERE id=? AND reset_digest=? AND reset_expires>?',ph,salt,a.id,h,now);
   if(!update.meta.changes)fail(409,'重置码已使用');
   await run('DELETE FROM be_sessions WHERE account_id=?',a.id);result=json({ok:true});
  }else if(path==='/admin/api/login'&&req.method==='POST'){
   adminSameOrigin();await throttle('admin-login');const b=await payload(req,4096);
   if(typeof b.token!=='string'||!equal(b.token,env.ADMIN_TOKEN))fail(401,'管理员认证失败');
   await db.prepare('CREATE TABLE IF NOT EXISTS be_admin_sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL)').run();
   const token=randomHex(32),previous=adminCookieValue();
   const statements=[q('DELETE FROM be_admin_sessions WHERE expires<=?',now)];
   if(/^[a-f0-9]{64}$/.test(previous))statements.push(q('DELETE FROM be_admin_sessions WHERE digest=?',await adminDigest(previous)));
   statements.push(q('INSERT INTO be_admin_sessions(digest,expires) VALUES(?,?)',await adminDigest(token),now+SESSION_TTL));
   await db.batch(statements);result=adminCookieResponse(token,SESSION_TTL/1000);
  }else if(path==='/admin/api/logout'&&req.method==='POST'){
   adminSameOrigin();const token=adminCookieValue();
   if(/^[a-f0-9]{64}$/.test(token))await run('DELETE FROM be_admin_sessions WHERE digest=?',await adminDigest(token));
   result=adminCookieResponse('',0);
  }else if(path==='/review/api/login'&&req.method==='POST'){
   adminSameOrigin();await throttle('review-login');const b=await payload(req,4096),u=username(b.username),p=pass(b.password);
   await limit('review-login-account',15,600000,u.toLowerCase());await staffSchema();
   const row=await one('SELECT * FROM be_review_staff WHERE username=? COLLATE NOCASE',u);
   const hash=await passwordHash(p,row?.salt||'00000000000000000000000000000000');
   if(!row||!row.enabled||!equal(hash,row.password_hash))fail(401,'审核员账号、密码或权限无效');
   const token=randomHex(32),previous=staffCookieValue(),statements=[q('DELETE FROM be_review_sessions WHERE expires<=?',now)];
   if(/^[a-f0-9]{64}$/.test(previous))statements.push(q('DELETE FROM be_review_sessions WHERE digest=?',await staffDigest(previous)));
   statements.push(q('INSERT INTO be_review_sessions(digest,staff_id,expires) SELECT ?,id,? FROM be_review_staff WHERE id=? AND enabled=1 AND password_hash=?',await staffDigest(token),now+SESSION_TTL,row.id,hash));
   const changes=await db.batch(statements);if(!changes[changes.length-1].meta.changes)fail(401,'账号已变更');
   result=staffCookieResponse(token,SESSION_TTL/1000);
  }else if(path==='/review/api/logout'&&req.method==='POST'){
   adminSameOrigin();const token=staffCookieValue();if(/^[a-f0-9]{64}$/.test(token))await run('DELETE FROM be_review_sessions WHERE digest=?',await staffDigest(token));
   result=staffCookieResponse('',0);
  }else if(path.startsWith('/review/api/')){
   const staff=await staffAuth();
   if(path==='/review/api/me'&&req.method==='GET'){
    const stats=await one('SELECT COUNT(*) count,COALESCE(SUM(reward_cents),0) earned FROM be_review_audit WHERE staff_id=? AND created_at>=?',staff.id,chinaDay-14*DAY);
    const today=await one('SELECT COUNT(*) count FROM be_review_audit WHERE staff_id=? AND created_at>=?',staff.id,chinaDay);
    result=json({displayName:staff.display_name,dailyLimit:staff.daily_limit,today:today.count,count:stats.count,earned:stats.earned});
   }else if(path==='/review/api/approve'&&req.method==='POST'){
    const b=await payload(req,4096);if(b.verified!==true)fail(400,'请先核对真实购买记录');
    const no=vtext(b.orderNo,100,'订单号'),buyer=vtext(b.buyerRef??'',100,'购买人备注',true);
    if(await one('SELECT id FROM be_licenses WHERE order_no=?',no))fail(409,'该订单已登记，请联系管理员');
    const id=crypto.randomUUID(),activation=activationCode(),digestCode=await codeDigest(env.CODE_SECRET,'activate:'+activation),sessionDigest=await staffDigest(staffCookieValue());
    let changes;
    try{changes=await db.batch([
     q("INSERT INTO be_licenses(id,order_no,buyer_ref,status,code_digest,code_expires,created_at,updated_at) SELECT ?,?,?,'pending',?,?,?,? FROM be_review_staff s JOIN be_review_sessions t ON t.staff_id=s.id WHERE s.id=? AND s.enabled=1 AND t.digest=? AND t.expires>? AND (SELECT COUNT(*) FROM be_review_audit WHERE staff_id=s.id AND created_at>=?)<s.daily_limit",id,no,buyer,digestCode,now+CODE_TTL,now,now,staff.id,sessionDigest,now,chinaDay),
     q('INSERT INTO be_review_audit(license_id,staff_id,order_no,reward_cents,created_at) SELECT ?,id,?,rate_cents,? FROM be_review_staff WHERE id=? AND EXISTS(SELECT 1 FROM be_licenses WHERE id=?)',id,no,now,staff.id,id),
     q("INSERT INTO be_audit SELECT ?,?,'review_approved',? WHERE EXISTS(SELECT 1 FROM be_licenses WHERE id=?)",crypto.randomUUID(),id,now,id)
    ])}catch(e){if(await one('SELECT id FROM be_licenses WHERE order_no=?',no))fail(409,'该订单已登记，请联系管理员');throw e}
    if(!changes[0].meta.changes)fail(403,'今日发放上限已达或审核员权限已撤销');
    result=json({activationCode:activation,activationLink:linkFor(activation),expires:now+CODE_TTL},201);
   }else fail(404,'未知审核接口');
  }else if(path.startsWith('/admin/api/')){
   await admin();
   if(path==='/admin/api/staff'&&req.method==='GET'){
    await staffSchema();const {from,to}=staffPeriod();
    const staff=await all('SELECT s.id,s.username,s.display_name,s.enabled,s.rate_cents,s.base_cents,s.daily_limit,COUNT(a.license_id) count,COALESCE(SUM(a.reward_cents),0) earned FROM be_review_staff s LEFT JOIN be_review_audit a ON a.staff_id=s.id AND a.created_at>=? AND a.created_at<? GROUP BY s.id ORDER BY s.created_at',from,to);
    const logs=await all('SELECT a.order_no,a.reward_cents,a.created_at,s.display_name FROM be_review_audit a JOIN be_review_staff s ON s.id=a.staff_id WHERE a.created_at>=? AND a.created_at<? ORDER BY a.created_at DESC LIMIT 100',from,to);result=json({staff,logs});
   }else if(path==='/admin/api/staff/create'&&req.method==='POST'){
    await staffSchema();const b=await payload(req,4096),u=username(b.username),name=vtext(b.displayName,60,'显示名');
    const rate=num(b.rateCents,0,10000,'审核单价'),base=num(b.baseCents,0,10000000,'基础预算'),cap=num(b.dailyLimit,1,1000,'日限额');
    const id=crypto.randomUUID(),password=randomHex(16),salt=randomHex(16),hash=await passwordHash(password,salt);
    try{await run('INSERT INTO be_review_staff(id,username,display_name,password_hash,salt,rate_cents,base_cents,daily_limit,created_at) VALUES(?,?,?,?,?,?,?,?,?)',id,u,name,hash,salt,rate,base,cap,now)}catch(e){if(await one('SELECT id FROM be_review_staff WHERE username=? COLLATE NOCASE',u))fail(409,'审核员登录名已存在');throw e}
    result=json({id,username:u,password},201);
   }else if(path==='/admin/api/staff/update'&&req.method==='POST'){
    await staffSchema();const b=await payload(req,4096),id=vtext(b.id,128,'审核员编号');
    const row=await one('SELECT * FROM be_review_staff WHERE id=?',id);if(!row)fail(404,'审核员不存在');
    if(b.enabled!==undefined&&typeof b.enabled!=='boolean')fail(400,'启用状态无效');
    const statements=[q('UPDATE be_review_staff SET enabled=?,rate_cents=?,base_cents=?,daily_limit=? WHERE id=?',b.enabled===undefined?row.enabled:Number(b.enabled),b.rateCents===undefined?row.rate_cents:num(b.rateCents,0,10000,'审核单价'),b.baseCents===undefined?row.base_cents:num(b.baseCents,0,10000000,'基础预算'),b.dailyLimit===undefined?row.daily_limit:num(b.dailyLimit,1,1000,'日限额'),id)];
    if(b.enabled===false)statements.push(q('DELETE FROM be_review_sessions WHERE staff_id=?',id));
    await db.batch(statements);result=json({ok:true});
   }else if(path==='/admin/api/staff/reset'&&req.method==='POST'){
    await staffSchema();const b=await payload(req,4096),id=vtext(b.id,128,'审核员编号');
    const password=randomHex(16),salt=randomHex(16),hash=await passwordHash(password,salt);
    const updated=await db.batch([q('UPDATE be_review_staff SET password_hash=?,salt=? WHERE id=?',hash,salt,id),q('DELETE FROM be_review_sessions WHERE staff_id=?',id)]);
    if(!updated[0].meta.changes)fail(404,'审核员不存在');result=json({password});
   }else if(path==='/admin/api/orders'&&req.method==='GET'){
    const search=(url.searchParams.get('q')||'').slice(0,100),like='%'+search.replace(/[\\%_]/g,m=>'\\'+m)+'%',status=url.searchParams.get('status')||'',offset=Math.max(0,Math.min(1000000,Number(url.searchParams.get('offset'))||0));
    const rows=await all("SELECT l.id,l.order_no,l.buyer_ref,l.status,l.social_enabled,l.created_at,l.updated_at,l.code_expires,a.id account_id,a.username,a.last_login FROM be_licenses l LEFT JOIN be_accounts a ON a.license_id=l.id WHERE (?='' OR l.status=?) AND (l.order_no LIKE ? ESCAPE '\\' OR l.buyer_ref LIKE ? ESCAPE '\\' OR a.username LIKE ? ESCAPE '\\' OR a.id=?) ORDER BY l.created_at DESC,l.id LIMIT 100 OFFSET ?",status,status,like,like,like,search,offset);
    const totals=await all('SELECT status,COUNT(*) count FROM be_licenses GROUP BY status');result=json({rows,totals,next:rows.length===100?offset+100:null});
   }else if(path==='/admin/api/import'&&req.method==='POST'){
    const b=await payload(req);if(!Array.isArray(b.orders)||!b.orders.length||b.orders.length>10)fail(400,'每个请求请导入 1–10 个订单');
    // Validate all input first. Each order is an independent idempotent transaction.
    const orders=b.orders.map(o=>({orderNo:vtext(o?.orderNo,100,'订单号'),buyerRef:vtext(o?.buyerRef??'',100,'购买人备注',true)}));
    const issued=[];for(const o of orders){try{issued.push(await makeLicense(o))}catch{issued.push({orderNo:o.orderNo,error:'登记失败，可安全重试'})}}result=json({issued});
   }else if(path==='/admin/api/migrate'&&req.method==='POST'){
    // Explicit administrator-only import from a verified legacy export. Preserve account ID/revision.
    const b=await payload(req,26*1024*1024),id=vtext(b.id,128,'原账号 ID'),u=username(b.username);
    const orderNo=vtext(b.orderNo,100,'订单号'),buyer=vtext(b.buyerRef??'',100,'购买人备注',true);
    const revision=b.revision;
    if(!Number.isSafeInteger(revision)||revision<0||((typeof b.raw!=='string')&&(revision!==0||b.noSnapshot!==true)))fail(400,'必须提供原云端存档或明确确认原账号没有云端存档');
    if(typeof b.raw==='string'){
     let p;try{p=JSON.parse(b.raw)}catch{fail(400,'原存档格式无效')}
     const root=p?.format==='be-pool-v1'?p.data:p;
     if(!root||!Array.isArray(root.presets)||!Array.isArray(root.cards)||root.presets.some(x=>x?.savedKey||x?.rememberKey))fail(400,'原存档格式无效或包含 API Key');
     if(revision===0)fail(400,'有云端存档时必须保留原版本号');
    }
    if(await one('SELECT id FROM be_accounts WHERE id=? OR username=? COLLATE NOCASE',id,u)||await one('SELECT id FROM be_licenses WHERE order_no=?',orderNo))fail(409,'原账号、用户名或订单已存在，不会覆盖现有数据');
    const license=crypto.randomUUID(),reset=activationCode(),salt=randomHex(16),ph=await passwordHash(randomHex(32),salt);
    const key=typeof b.raw==='string'?'snapshot/'+encodeURIComponent(id)+'/'+crypto.randomUUID():null;
    if(key)await storage.put(key,b.raw);
    try{await db.batch([
     q("INSERT INTO be_licenses(id,order_no,buyer_ref,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)",license,orderNo,buyer,now,now),
     q('INSERT INTO be_accounts(id,license_id,username,password_hash,salt,owner,created_at,reset_digest,reset_expires) VALUES(?,?,?,?,?,?,?,?,?)',id,license,u,ph,salt,b.owner===true?1:0,now,await codeDigest(env.CODE_SECRET,'reset:'+reset),now+DAY),
     ...(key?[q('INSERT INTO be_snapshots VALUES(?,?,?,?)',id,revision,key,now)]:[]),
     audit(license,'legacy_imported')
    ])}catch{if(key)await storage.delete(key);fail(409,'迁移冲突，未覆盖已有数据')}
    result=json({id,orderNo,resetCode:reset,revision});
   }else if(path==='/admin/api/action'&&req.method==='POST'){
    const b=await payload(req),ids=b.ids;if(!Array.isArray(ids)||!ids.length||ids.length>10)fail(400,'每个请求请选择 1–10 个订单');
    const action=b.action;if(!['freeze','refund','restore','reissue','disable-social','enable-social','reset'].includes(action))fail(400,'未知管理操作');
    const records=[];
    for(const id of [...new Set(ids)]){
     const l=await one('SELECT l.*,a.id account_id FROM be_licenses l LEFT JOIN be_accounts a ON a.license_id=l.id WHERE l.id=?',vtext(id,128,'授权编号'));if(!l){records.push({id,error:'订单不存在'});continue}
     if(action==='reissue'){
      if(l.status!=='pending'||l.account_id){records.push({id,error:'只有未激活订单可重发激活码'});continue}
      const fresh=activationCode();await db.batch([q("UPDATE be_licenses SET code_digest=?,code_expires=?,updated_at=? WHERE id=? AND status='pending'",await codeDigest(env.CODE_SECRET,'activate:'+fresh),now+CODE_TTL,now,id),audit(id,'code_reissued')]);records.push({id,orderNo:l.order_no,activationCode:fresh,activationLink:linkFor(fresh)});continue;
     }
     if(action==='reset'){
      if(!l.account_id||l.status!=='active'){records.push({id,error:'仅正常授权账号可重置密码'});continue}
      const reset=activationCode();await db.batch([q('UPDATE be_accounts SET reset_digest=?,reset_expires=? WHERE id=?',await codeDigest(env.CODE_SECRET,'reset:'+reset),now+DAY,l.account_id),audit(id,'password_reset_issued')]);records.push({id,orderNo:l.order_no,resetCode:reset});continue;
     }
     if(action==='disable-social'||action==='enable-social'){
      await db.batch([q('UPDATE be_licenses SET social_enabled=?,updated_at=? WHERE id=?',action==='enable-social'?1:0,now,id),audit(id,action)]);records.push({id,ok:true});continue;
     }
     if(action==='restore'){
      if(!['frozen','refunded'].includes(l.status)){records.push({id,error:'只有冻结或已退款订单可恢复'});continue}
      const next=l.account_id?'active':'pending',fresh=l.account_id?null:activationCode();
      await db.batch([q('UPDATE be_licenses SET status=?,code_digest=?,code_expires=?,updated_at=? WHERE id=?',next,fresh?await codeDigest(env.CODE_SECRET,'activate:'+fresh):null,fresh?now+CODE_TTL:null,now,id),audit(id,'restored')]);records.push({id,ok:true,...(fresh?{orderNo:l.order_no,activationCode:fresh,activationLink:linkFor(fresh)}:{})});continue;
     }
     const next=action==='refund'?'refunded':'frozen';
     await db.batch([q('UPDATE be_licenses SET status=?,code_digest=NULL,code_expires=NULL,updated_at=? WHERE id=?',next,now,id),q('DELETE FROM be_sessions WHERE account_id IN(SELECT id FROM be_accounts WHERE license_id=?)',id),q('UPDATE be_accounts SET reset_digest=NULL,reset_expires=NULL WHERE license_id=?',id),audit(id,action)]);
     // Keep snapshots and historical relationships intact; no permanent deletion on refund.
     records.push({id,ok:true});
    }
    result=json({records});
   }else fail(404,'未知管理接口');
  }else{
   const u=await auth();
   if(path==='/session'&&req.method==='GET')result=json(publicUser(u));
   else if(path==='/logout'&&req.method==='POST'){await run('DELETE FROM be_sessions WHERE digest=?',await digest(bearer(req)));result=json({ok:true})}
   else if(path==='/invite'&&req.method==='POST')fail(403,'请在购买授权管理后台登记订单');
   else if(path.startsWith('/social/')){if(!u.social_enabled)fail(403,'联机权限已暂停');result=await socialRoute(req,db,u,{isOwnerAllowed:async id=>!!await one("SELECT 1 FROM be_accounts a JOIN be_licenses l ON a.license_id=l.id WHERE a.id=? AND l.status='active' AND l.social_enabled=1",id)})}
   else if(path==='/snapshot'&&req.method==='GET'){
    const s=await one('SELECT * FROM be_snapshots WHERE account_id=?',u.id);
    const raw=s?.object_key?await storage.get(s.object_key):null;
    if(s?.object_key&&!raw)fail(503,'云端存档暂时无法读取');
    result=json({revision:s?.revision||0,raw:raw?await raw.text():null});
   }else if(path==='/snapshot'&&req.method==='PUT'){
    const header=req.headers.get('X-Be-Revision');if(!header||!/^\d+$/.test(header))fail(400,'缺少存档版本');
    const revision=Number(header);if(!Number.isSafeInteger(revision)||revision!==u.revision)fail(409,'存档已更新');
    const raw=await rawBody(req,25*1024*1024);let parsed;try{parsed=JSON.parse(raw)}catch{fail(400,'存档格式无效')}
    const root=parsed?.format==='be-pool-v1'?parsed.data:parsed;if(!root||!Array.isArray(root.presets)||!Array.isArray(root.cards))fail(400,'存档格式无效');
    if(root.presets.some(p=>p?.savedKey||p?.rememberKey))fail(400,'云端存档不得包含 API Key');
    const key='snapshot/'+encodeURIComponent(u.id)+'/'+crypto.randomUUID();await storage.put(key,raw);
    const saved=await run("INSERT INTO be_snapshots(account_id,revision,object_key,updated_at) SELECT ?,1,?,? WHERE ?=0 AND EXISTS(SELECT 1 FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.id=? AND l.status='active') ON CONFLICT(account_id) DO NOTHING",u.id,key,now,revision,u.id);
    let changed=saved.meta.changes;
    if(revision>0){const update=await run("UPDATE be_snapshots SET revision=revision+1,object_key=?,updated_at=? WHERE account_id=? AND revision=? AND EXISTS(SELECT 1 FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.id=? AND l.status='active')",key,now,u.id,revision,u.id);changed=update.meta.changes}
    if(!changed){await storage.delete(key);fail(409,'存档已变化或授权已撤销')}
    result=json({revision:revision+1});
   }else fail(404,'未知接口');
  }
  return cors(req,result,env);
 }catch(e){return cors(req,json({error:e.status?e.message:'服务暂时不可用'},e.status||500),env)}
}
export default {fetch:handleRequest};

export {handleRequest};
