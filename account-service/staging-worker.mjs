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
const ownerStaffHtml="<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"><meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><title>小手机 · 员工管理</title><style>:root{font:16px system-ui;color:#26332e;background:#f5f8f5}*{box-sizing:border-box}body{max-width:760px;margin:auto;padding:calc(18px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(35px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}section{background:white;border-radius:16px;padding:18px;margin:16px 0}h1{font-size:24px}h2{font-size:18px}input,button,select{font:inherit;border:1px solid #dce5df;border-radius:10px;padding:10px;background:white;color:inherit}input:not([type=checkbox]){width:100%;margin:5px 0 12px}button{background:#345d48;color:white;margin:5px 5px 5px 0}button:disabled{opacity:.5}a{color:#345d48}p{line-height:1.6}pre{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#65726a}label{display:block;margin-top:8px}.staff{border-top:1px solid #edf0ed;padding:12px 0}.danger{background:#a53c3c} [hidden]{display:none!important} input,textarea,select{position:relative;pointer-events:auto;touch-action:manipulation;font-size:16px;max-width:100%;min-height:44px;-webkit-user-select:text;user-select:text}input:not([type=checkbox]):not([type=file]):not([type=date]),textarea{-webkit-appearance:none;appearance:none;cursor:text}input[type=checkbox]{min-height:0}input:focus,textarea:focus,select:focus{outline:2px solid #8aa697;outline-offset:1px}button,label{touch-action:manipulation}input[type=file]{width:100%;overflow:hidden} :root {\n  --be-safe-top: var(--be-frame-safe-top, env(safe-area-inset-top, 0px));\n  --be-safe-right: var(--be-frame-safe-right, env(safe-area-inset-right, 0px));\n  --be-safe-bottom: var(--be-frame-safe-bottom, env(safe-area-inset-bottom, 0px));\n  --be-safe-left: var(--be-frame-safe-left, env(safe-area-inset-left, 0px));\n  --be-bottom-extension: min(var(--be-safe-top), var(--be-screen-gap, 0px));\n  height: 100%;\n  min-height: calc(100% + var(--be-bottom-extension));\n}\nbody { position: relative; min-height: 100%; }\n\nhtml,body{margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;touch-action:auto}\nbody{padding:0;max-width:none;min-height:100%;height:100%}\nmain.beStandaloneShell{position:absolute;inset:0;max-width:1050px;margin:0 auto;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:calc(18px + var(--be-safe-top)) max(16px,var(--be-safe-right)) calc(28px + var(--be-safe-bottom)) max(16px,var(--be-safe-left))}\nmain.beStandaloneShell *{touch-action:auto}\nmain.beStandaloneShell input,main.beStandaloneShell textarea,main.beStandaloneShell [contenteditable]{-webkit-user-select:text;user-select:text;pointer-events:auto;font-size:16px;touch-action:auto;-webkit-appearance:auto;appearance:auto}\nmain.beStandaloneShell textarea{resize:vertical}\n#gate{margin:24px auto}\nmain.beStandaloneShell:focus-within{scroll-padding-bottom:28px}\n</style><body><main class=\"beStandaloneShell\"><a href=\"/admin\">返回购买授权后台</a><h1>审核员管理</h1><section><h2>新增审核员</h2><form id=\"create\"><label>登录名<input id=\"username\" required minlength=\"3\" maxlength=\"32\" autocomplete=\"off\"></label><label>显示名称<input id=\"name\" required maxlength=\"60\"></label><label>每单审核费（元）<input id=\"rate\" type=\"number\" min=\"0\" max=\"100\" step=\"0.01\" value=\"0.50\" required></label><label>每月基础预算（元，仅预算参考）<input id=\"base\" type=\"number\" min=\"0\" max=\"100000\" step=\"0.01\" value=\"100\" required></label><label>每日最多发放名额<input id=\"cap\" type=\"number\" min=\"1\" max=\"1000\" value=\"30\" required></label><button>创建审核员</button></form><pre id=\"secret\"></pre><small>初始密码仅显示一次。审核员只能核对购买证明后发放新名额，不能查看全部订单、退款、重发激活码或修改配置。</small></section><section><h2>审核统计（北京时间）</h2><label>起始日期<input type=\"date\" id=\"from\" required></label><label>结束日期<input type=\"date\" id=\"to\" required></label><button id=\"query\">查询</button><div id=\"staff\"></div><small>审核费按通过时的单价累计，基础预算不自动计入工资，不执行付款。实际结算需核对劳动时间、错误审核及适用规定。</small></section><section><h2>近期审核记录（所选日期内最多100条）</h2><div id=\"logs\"></div></section><p id=\"status\" role=\"status\"></p></main><script>(() => {\n  const root = document.documentElement;\n  const standalone = matchMedia('(display-mode: standalone)');\n  const edges = ['top', 'right', 'bottom', 'left'];\n\n  function update() {\n    const frame = window.frameElement;\n    if (frame?.hasAttribute('data-be-safe-frame')) {\n      const parentRoot = frame.ownerDocument.documentElement;\n      const style = frame.ownerDocument.defaultView.getComputedStyle(parentRoot);\n      const inheritedEdges = frame.getAttribute('data-be-safe-frame') === 'bottom' ? ['bottom'] : edges;\n      for (const edge of inheritedEdges) {\n        const value = style.getPropertyValue('--be-safe-' + edge).trim();\n        if (value) root.style.setProperty('--be-frame-safe-' + edge, value);\n      }\n    }\n\n    // The root client height is the layout viewport even when the document canvas is taller.\n    const gap = window === window.top && (navigator.standalone === true || standalone.matches)\n      && screen.width === root.clientWidth\n      ? Math.max(0, screen.height - root.clientHeight)\n      : 0;\n    root.style.setProperty('--be-screen-gap', gap + 'px');\n  }\n\n  update();\n  addEventListener('resize', update);\n  addEventListener('pageshow', update);\n})();\n\n\n(function(){const shell=document.querySelector('.beStandaloneShell'),vp=window.visualViewport;if(!shell||!vp)return;let queued=false;function adjust(){queued=false;const el=document.activeElement;const editing=el&&el.matches('input:not([type=checkbox]):not([type=file]),textarea,[contenteditable=true]');const covered=editing&&vp.scale===1?shell.getBoundingClientRect().bottom-vp.offsetTop-vp.height:0;shell.style.scrollPaddingBottom=Math.max(28,covered>100?covered+20:28)+'px'}function queue(){if(!queued){queued=true;requestAnimationFrame(adjust)}}vp.addEventListener('resize',queue);vp.addEventListener('scroll',queue);document.addEventListener('focusin',queue);document.addEventListener('focusout',queue)})();\n</script><script>const $=id=>document.getElementById(id);const txt=(id,v)=>$(id).textContent=v;let busy=false;async function req(prefix,path,body){const r=await fetch(prefix+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:{'X-Be-Admin':'1','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'请求失败'),{code:r.status});return d}async function act(fn){if(busy)return;busy=true;txt('status','处理中…');try{await fn();txt('status','完成')}catch(e){txt('status',e.message);if(e.code===401){if($('work')){$('work').hidden=true;$('login').hidden=false;txt('code','');$('approve').reset()}if($('staff')){$('staff').replaceChildren();$('logs').replaceChildren();txt('secret','')}}}finally{busy=false}}function node(tag,value){const n=document.createElement(tag);n.textContent=value;return n}\nconst api=(p,b)=>req('/admin/api/',p,b);const money=n=>(n/100).toFixed(2);const date=n=>new Date(n+8*3600000).toISOString().slice(0,10);$('to').value=date(Date.now());$('from').value=date(Date.now()-14*86400000);\nfunction cents(id){return Math.round(Number($(id).value)*100)}\nasync function load(){const d=await api('staff?from='+encodeURIComponent($('from').value)+'&to='+encodeURIComponent($('to').value));$('staff').replaceChildren();$('logs').replaceChildren();for(const x of d.staff){const el=node('div','');el.className='staff';el.append(node('strong',x.display_name+' · '+x.username+(x.enabled?'（启用）':'（停用）')),node('p','审核 '+x.count+' 单 · 审核费 ¥'+money(x.earned)+' · 单价 ¥'+money(x.rate_cents)+' · 月基础预算 ¥'+money(x.base_cents)+' · 日限额 '+x.daily_limit));const buttons=[['调整预算及限额',async()=>{const rate=prompt('每单审核费（元）',money(x.rate_cents));if(rate===null)return;const base=prompt('每月基础预算（元）',money(x.base_cents));if(base===null)return;const cap=prompt('每日发放上限',x.daily_limit);if(cap===null)return;if(!rate.trim()||!base.trim()||!cap.trim())throw Error('请输入有效数字');await api('staff/update',{id:x.id,rateCents:Math.round(Number(rate)*100),baseCents:Math.round(Number(base)*100),dailyLimit:Number(cap)});await load()}],[x.enabled?'停用':'启用',async()=>{if(!confirm('确认变更审核员权限？'))return;await api('staff/update',{id:x.id,enabled:!x.enabled});await load()}],['重置密码',async()=>{if(!confirm('重置密码并使旧会话失效？'))return;const a=await api('staff/reset',{id:x.id});txt('secret','新密码：'+a.password+'（仅本次显示）');$('secret').scrollIntoView()}]];for(const [label,fn] of buttons){const b=node('button',label);b.onclick=()=>act(fn);el.append(b)}$('staff').append(el)}for(const l of d.logs){$('logs').append(node('p',new Date(l.created_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+' · '+l.display_name+' · '+l.order_no+' · ¥'+money(l.reward_cents)))}if(!d.staff.length)$('staff').append(node('p','尚未创建审核员'))}\n$('query').onclick=()=>act(load);$('create').onsubmit=e=>{e.preventDefault();act(async()=>{txt('secret','');const d=await api('staff/create',{username:$('username').value,displayName:$('name').value,rateCents:cents('rate'),baseCents:cents('base'),dailyLimit:Number($('cap').value)});txt('secret','账号：'+d.username+'；初始密码：'+d.password+'；审核员入口：'+location.origin+'/review（请私下交给审核员）');await load()})};act(load);\n</script></html>";
const staffReviewHtml="<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"><meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><title>小手机 · 购买审核</title><style>:root{font:16px system-ui;color:#26332e;background:#f5f8f5}*{box-sizing:border-box}body{max-width:760px;margin:auto;padding:calc(18px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(35px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}section{background:white;border-radius:16px;padding:18px;margin:16px 0}h1{font-size:24px}h2{font-size:18px}input,button,select{font:inherit;border:1px solid #dce5df;border-radius:10px;padding:10px;background:white;color:inherit}input:not([type=checkbox]){width:100%;margin:5px 0 12px}button{background:#345d48;color:white;margin:5px 5px 5px 0}button:disabled{opacity:.5}a{color:#345d48}p{line-height:1.6}pre{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#65726a}label{display:block;margin-top:8px}.staff{border-top:1px solid #edf0ed;padding:12px 0}.danger{background:#a53c3c} [hidden]{display:none!important} input,textarea,select{position:relative;pointer-events:auto;touch-action:manipulation;font-size:16px;max-width:100%;min-height:44px;-webkit-user-select:text;user-select:text}input:not([type=checkbox]):not([type=file]):not([type=date]),textarea{-webkit-appearance:none;appearance:none;cursor:text}input[type=checkbox]{min-height:0}input:focus,textarea:focus,select:focus{outline:2px solid #8aa697;outline-offset:1px}button,label{touch-action:manipulation}input[type=file]{width:100%;overflow:hidden} :root {\n  --be-safe-top: var(--be-frame-safe-top, env(safe-area-inset-top, 0px));\n  --be-safe-right: var(--be-frame-safe-right, env(safe-area-inset-right, 0px));\n  --be-safe-bottom: var(--be-frame-safe-bottom, env(safe-area-inset-bottom, 0px));\n  --be-safe-left: var(--be-frame-safe-left, env(safe-area-inset-left, 0px));\n  --be-bottom-extension: min(var(--be-safe-top), var(--be-screen-gap, 0px));\n  height: 100%;\n  min-height: calc(100% + var(--be-bottom-extension));\n}\nbody { position: relative; min-height: 100%; }\n\nhtml,body{margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;touch-action:auto}\nbody{padding:0;max-width:none;min-height:100%;height:100%}\nmain.beStandaloneShell{position:absolute;inset:0;max-width:1050px;margin:0 auto;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:calc(18px + var(--be-safe-top)) max(16px,var(--be-safe-right)) calc(28px + var(--be-safe-bottom)) max(16px,var(--be-safe-left))}\nmain.beStandaloneShell *{touch-action:auto}\nmain.beStandaloneShell input,main.beStandaloneShell textarea,main.beStandaloneShell [contenteditable]{-webkit-user-select:text;user-select:text;pointer-events:auto;font-size:16px;touch-action:auto;-webkit-appearance:auto;appearance:auto}\nmain.beStandaloneShell textarea{resize:vertical}\n#gate{margin:24px auto}\nmain.beStandaloneShell:focus-within{scroll-padding-bottom:28px}\n</style><body><main class=\"beStandaloneShell\"><h1>小手机 · 购买审核</h1><section id=\"login\"><form id=\"sign\"><label>审核员账号<input id=\"username\" name=\"username\" autocapitalize=\"none\" autocorrect=\"off\" spellcheck=\"false\" autocomplete=\"username\" required></label><label>密码<input id=\"password\" name=\"password\" type=\"password\" autocapitalize=\"none\" autocorrect=\"off\" spellcheck=\"false\" autocomplete=\"current-password\" required></label><button>登录</button></form></section><div id=\"work\" hidden><button id=\"logout\">退出</button><section><h2 id=\"name\"></h2><p id=\"count\"></p></section><section><h2>核对购买并发放名额</h2><p>请先在授权的订单渠道核实真实订单及付款、退款状态；此页面不自动验证购买，不要上传购买截图或其他隐私信息。</p><form id=\"approve\"><label>订单编号<input id=\"order\" maxlength=\"100\" required></label><label>购买人备注（可留空）<input id=\"buyer\" maxlength=\"100\"></label><label><input id=\"verified\" type=\"checkbox\" required> 我已核对真实购买记录，确认未退款且未重复发放</label><button>确认通过并生成激活码</button></form><pre id=\"code\"></pre><small>激活码仅在成功时显示，请立即私下发送给购买者；已登记订单请联系管理员。</small></section></div><p id=\"status\" role=\"status\"></p></main><script>(() => {\n  const root = document.documentElement;\n  const standalone = matchMedia('(display-mode: standalone)');\n  const edges = ['top', 'right', 'bottom', 'left'];\n\n  function update() {\n    const frame = window.frameElement;\n    if (frame?.hasAttribute('data-be-safe-frame')) {\n      const parentRoot = frame.ownerDocument.documentElement;\n      const style = frame.ownerDocument.defaultView.getComputedStyle(parentRoot);\n      const inheritedEdges = frame.getAttribute('data-be-safe-frame') === 'bottom' ? ['bottom'] : edges;\n      for (const edge of inheritedEdges) {\n        const value = style.getPropertyValue('--be-safe-' + edge).trim();\n        if (value) root.style.setProperty('--be-frame-safe-' + edge, value);\n      }\n    }\n\n    // The root client height is the layout viewport even when the document canvas is taller.\n    const gap = window === window.top && (navigator.standalone === true || standalone.matches)\n      && screen.width === root.clientWidth\n      ? Math.max(0, screen.height - root.clientHeight)\n      : 0;\n    root.style.setProperty('--be-screen-gap', gap + 'px');\n  }\n\n  update();\n  addEventListener('resize', update);\n  addEventListener('pageshow', update);\n})();\n\n\n(function(){const shell=document.querySelector('.beStandaloneShell'),vp=window.visualViewport;if(!shell||!vp)return;let queued=false;function adjust(){queued=false;const el=document.activeElement;const editing=el&&el.matches('input:not([type=checkbox]):not([type=file]),textarea,[contenteditable=true]');const covered=editing&&vp.scale===1?shell.getBoundingClientRect().bottom-vp.offsetTop-vp.height:0;shell.style.scrollPaddingBottom=Math.max(28,covered>100?covered+20:28)+'px'}function queue(){if(!queued){queued=true;requestAnimationFrame(adjust)}}vp.addEventListener('resize',queue);vp.addEventListener('scroll',queue);document.addEventListener('focusin',queue);document.addEventListener('focusout',queue)})();\n</script><script>const $=id=>document.getElementById(id);const txt=(id,v)=>$(id).textContent=v;let busy=false;async function req(prefix,path,body){const r=await fetch(prefix+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:{'X-Be-Admin':'1','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'请求失败'),{code:r.status});return d}async function act(fn){if(busy)return;busy=true;txt('status','处理中…');try{await fn();txt('status','完成')}catch(e){txt('status',e.message);if(e.code===401){if($('work')){$('work').hidden=true;$('login').hidden=false;txt('code','');$('approve').reset()}if($('staff')){$('staff').replaceChildren();$('logs').replaceChildren();txt('secret','')}}}finally{busy=false}}function node(tag,value){const n=document.createElement(tag);n.textContent=value;return n}\nlet loginInteraction=false;const api=(p,b)=>req('/review/api/',p,b);function show(d){$('login').hidden=true;$('work').hidden=false;txt('name',d.displayName);txt('count','今天 '+d.today+' / '+d.dailyLimit+' 单；近15天 '+d.count+' 单，审核费 ¥'+(d.earned/100).toFixed(2))}\nasync function load(){show(await api('me'))}\nfor(const event of ['pointerdown','focusin','input'])$('sign').addEventListener(event,()=>{loginInteraction=true});\n$('sign').onsubmit=e=>{e.preventDefault();loginInteraction=true;act(async()=>{try{await api('login',{username:$('username').value,password:$('password').value});await load()}finally{$('password').value=''}})};\n$('logout').onclick=()=>act(async()=>{await api('logout',{});txt('code','');$('approve').reset();$('work').hidden=true;$('login').hidden=false});\n$('approve').onsubmit=e=>{e.preventDefault();act(async()=>{if(!$('verified').checked)throw Error('请先核对订单');if(!confirm('确认发放一个购买授权名额？'))return;txt('code','');const d=await api('approve',{orderNo:$('order').value,buyerRef:$('buyer').value,verified:true});txt('code','激活码：'+d.activationCode+(d.activationLink?'；激活链接：'+d.activationLink:''));const b=document.createElement('button');b.type='button';b.textContent='复制激活码';b.onclick=async()=>{try{await navigator.clipboard.writeText(d.activationCode);b.textContent='已复制'}catch{b.textContent='请长按上方激活码复制'}};$('code').append(document.createElement('br'),b);$('approve').reset();await load()})};\n(async()=>{try{const d=await api('me');if(!loginInteraction&&!busy)show(d)}catch(e){if(!loginInteraction&&!busy&&e.code!==401)txt('status',e.message)}})();\n</script></html>";
const playerTestHtml="<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"><meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><meta name=\"apple-mobile-web-app-title\" content=\"小手机内测\"><meta name=\"theme-color\" content=\"#f5f8f5\"><title>小手机 · 联机内测</title><style>\n:root{font:16px system-ui,-apple-system,sans-serif;color:#26332e;background:#f5f8f5}*{box-sizing:border-box}body{margin:0;min-height:100dvh;padding:calc(18px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}main{max-width:620px;margin:auto}h1{font-size:24px}h2,h3{font-size:17px}p,small{line-height:1.6;overflow-wrap:anywhere}small,.hint,.beMpHint,.beMpEmpty{color:#65726a}section.card,.beMpForm,.beMpPerson{background:#fff;border-radius:16px;padding:14px;margin:12px 0}input,textarea,select,button{font:inherit;min-height:44px;border:1px solid #dce5df;border-radius:12px;background:white;color:inherit;padding:10px;max-width:100%;touch-action:manipulation}input,textarea{user-select:text;-webkit-user-select:text}input:not([type=checkbox]),textarea,select{width:100%;min-width:0}input[type=checkbox]{min-height:0;width:20px;height:20px}button{cursor:pointer;background:#345d48;color:white}button:disabled{opacity:.5}button.secondary,.beMpNav button[aria-pressed=false]{background:#e9efeb;color:#345d48}label{display:block;margin:9px 0;overflow-wrap:anywhere}label input,label select{display:block;margin-top:5px}label input[type=checkbox]{display:inline-block;vertical-align:middle;margin-left:8px}button+button{margin-left:5px}[hidden]{display:none!important}.row,.beMpTop,.beMpNav,.beMpActions,.beMpSearch,.beMpChatHead,.beMpCompose{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.beMpTop h1{flex:1;margin:8px 0}.beMpNav{margin:12px 0}.beMpNav button{flex:1;padding:8px 5px;min-width:50px}.beMpPerson{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.beMpInfo{flex:1;min-width:90px}.beMpInfo small{display:block}.beMpAvatar{width:38px;height:38px;display:grid;place-items:center;border-radius:50%;background:#e1ebe4}.beMpBody{min-width:0}.beMpMessages{height:45dvh;min-height:160px;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px;padding:10px 0}.beMpMessage{align-self:flex-start;background:white;border-radius:13px;padding:8px 12px;max-width:86%;overflow-wrap:anywhere}.beMpMessage.mine{align-self:flex-end;background:#dfece3}.beMpMessage p{margin:3px 0;white-space:pre-wrap}.beMpCompose textarea,.beMpSearch input{flex:1;width:auto;min-width:100px}.beMultiplayerStatus,#status{white-space:pre-wrap;color:#8a4e35}.beMpForm button{margin-top:8px}.beMpForm small{display:block}.beMpActions button{padding:6px 10px}.beMpChatHead strong{flex:1}.beMpForm{overflow-wrap:anywhere}\n:root {\n  --be-safe-top: var(--be-frame-safe-top, env(safe-area-inset-top, 0px));\n  --be-safe-right: var(--be-frame-safe-right, env(safe-area-inset-right, 0px));\n  --be-safe-bottom: var(--be-frame-safe-bottom, env(safe-area-inset-bottom, 0px));\n  --be-safe-left: var(--be-frame-safe-left, env(safe-area-inset-left, 0px));\n  --be-bottom-extension: min(var(--be-safe-top), var(--be-screen-gap, 0px));\n  height: 100%;\n  min-height: calc(100% + var(--be-bottom-extension));\n}\nbody { position: relative; min-height: 100%; }\n\nhtml,body{margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;touch-action:auto}\nbody{padding:0;max-width:none;min-height:100%;height:100%}\nmain.beStandaloneShell{position:absolute;inset:0;max-width:1050px;margin:0 auto;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:calc(18px + var(--be-safe-top)) max(16px,var(--be-safe-right)) calc(28px + var(--be-safe-bottom)) max(16px,var(--be-safe-left))}\nmain.beStandaloneShell *{touch-action:auto}\nmain.beStandaloneShell input,main.beStandaloneShell textarea,main.beStandaloneShell [contenteditable]{-webkit-user-select:text;user-select:text;pointer-events:auto;font-size:16px;touch-action:auto;-webkit-appearance:auto;appearance:auto}\nmain.beStandaloneShell textarea{resize:vertical}\n#gate{margin:24px auto}\nmain.beStandaloneShell:focus-within{scroll-padding-bottom:28px}\n</style></head><body><main class=\"beStandaloneShell\"><header><h1>小手机 · 联机内测</h1><p class=\"hint\">独立测试账号，仅开放联机；不会导入正式小手机的角色、聊天、API Key 或存档。家园仅测试邀请，不包含3D场景。</p></header><section class=\"card\" id=\"gate\"><form id=\"sign\"><label>用户名（1–32 位）<input name=\"username\" required maxlength=\"32\" autocomplete=\"username\" autocapitalize=\"none\" autocorrect=\"off\" spellcheck=\"false\"></label><label>密码（至少 8 位）<input name=\"password\" type=\"password\" required minlength=\"8\" maxlength=\"128\" autocomplete=\"current-password\"></label><label id=\"inviteLabel\" hidden>购买激活码<input name=\"invite\" disabled maxlength=\"8\" autocomplete=\"one-time-code\" autocapitalize=\"characters\" spellcheck=\"false\"></label><button id=\"submit\" type=\"submit\">登录</button><button id=\"toggle\" class=\"secondary\" type=\"button\">使用激活码注册</button></form></section><section id=\"desk\" hidden class=\"card\"><p id=\"who\"></p><div class=\"row\"><button id=\"consent\">开启联机</button><button id=\"enter\">进入联机大厅</button><button id=\"logout\" class=\"secondary\">退出账号</button></div><h2>测试角色身份</h2><p class=\"hint\">仅创建公开测试身份，手动发送消息，不调用AI模型。不会复制真实角色设定。</p><form id=\"roleForm\"><label>测试角色昵称<input name=\"name\" maxlength=\"48\" required></label><button>新增测试角色</button></form><div id=\"roles\"></div></section><p id=\"status\" role=\"status\"></p><div id=\"lobby\" hidden></div></main><script>(() => {\n  const root = document.documentElement;\n  const standalone = matchMedia('(display-mode: standalone)');\n  const edges = ['top', 'right', 'bottom', 'left'];\n\n  function update() {\n    const frame = window.frameElement;\n    if (frame?.hasAttribute('data-be-safe-frame')) {\n      const parentRoot = frame.ownerDocument.documentElement;\n      const style = frame.ownerDocument.defaultView.getComputedStyle(parentRoot);\n      const inheritedEdges = frame.getAttribute('data-be-safe-frame') === 'bottom' ? ['bottom'] : edges;\n      for (const edge of inheritedEdges) {\n        const value = style.getPropertyValue('--be-safe-' + edge).trim();\n        if (value) root.style.setProperty('--be-frame-safe-' + edge, value);\n      }\n    }\n\n    // The root client height is the layout viewport even when the document canvas is taller.\n    const gap = window === window.top && (navigator.standalone === true || standalone.matches)\n      && screen.width === root.clientWidth\n      ? Math.max(0, screen.height - root.clientHeight)\n      : 0;\n    root.style.setProperty('--be-screen-gap', gap + 'px');\n  }\n\n  update();\n  addEventListener('resize', update);\n  addEventListener('pageshow', update);\n})();\n\n\n(function(){const shell=document.querySelector('.beStandaloneShell'),vp=window.visualViewport;if(!shell||!vp)return;let queued=false;function adjust(){queued=false;const el=document.activeElement;const editing=el&&el.matches('input:not([type=checkbox]):not([type=file]),textarea,[contenteditable=true]');const covered=editing&&vp.scale===1?shell.getBoundingClientRect().bottom-vp.offsetTop-vp.height:0;shell.style.scrollPaddingBottom=Math.max(28,covered>100?covered+20:28)+'px'}function queue(){if(!queued){queued=true;requestAnimationFrame(adjust)}}vp.addEventListener('resize',queue);vp.addEventListener('scroll',queue);document.addEventListener('focusin',queue);document.addEventListener('focusout',queue)})();\n</script><script>const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};\nconst button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};\nconst field=(label,input)=>{const l=el('label',label);l.append(input);return l};\nconst input=(value='',max=48)=>{const n=el('input');n.value=value;n.maxLength=max;return n};\nconst kind=x=>x?.kind==='role'?'AI 角色':'玩家';\nfunction createMultiplayer({shell,api,cards,generate,close}){\n let root,timer,version=0,busy=false,loading=false,state,actorId,tab='discover',roomId,profiles=[],messages=[],query='',draft='',problem='',lastState=0,homeRooms=[],homeRoomId=null,homePresence=null;\n const active=v=>root?.isConnected&&v===version;\n const getActor=()=>state?.mine.find(x=>x.id===actorId);\n const getRoom=()=>state?.rooms.find(x=>x.id===roomId&&x.profileId===actorId&&x.status==='active');\n const relations=()=>state?.links.filter(x=>x.a.id===actorId||x.b.id===actorId).map(x=>({...x,other:x.a.id===actorId?x.b:x.a}))||[];\n const get=(path)=>api('/social/'+path);\n const post=(path,payload)=>api('/social/'+path,{method:'POST',payload});\n function notice(text){problem=text;if(root?.isConnected){const n=root.querySelector('.beMultiplayerStatus');if(n)n.textContent=text}}\n function stop(){clearTimeout(timer);timer=undefined;version++;root=null;busy=false;loading=false;}\n function schedule(v){clearTimeout(timer);if(!active(v))return;timer=setTimeout(async()=>{if(active(v)&&!document.hidden&&!busy&&!loading&&!['profile','create'].includes(tab))await refresh(v,true);if(active(v))schedule(v)},roomId?5000:15000)}\n async function refresh(v,background=false){\n  if(loading||!active(v))return;loading=true;\n  try{\n   if(!background||!state||Date.now()-lastState>18000){\n    const next=await get('state');if(!active(v))return;state=next;lastState=Date.now();\n    if(!state.mine.some(x=>x.id===actorId)){actorId=(state.mine.find(x=>x.kind==='player')||state.mine[0])?.id;roomId=null}\n    if(roomId&&!getRoom()){roomId=null;draft='';messages=[]}\n   }\n   if(roomId){\n    const id=roomId,who=actorId;\n    const next=await get('messages?room='+encodeURIComponent(id)+'&actor='+encodeURIComponent(who));\n    if(!active(v)||roomId!==id||actorId!==who)return;\n    const changed=JSON.stringify(messages)!==JSON.stringify(next.messages);messages=next.messages;\n    if(changed||!background)paintMessages();\n   }else if(tab==='home'){\n    const who=actorId;const next=await get('home/state?actor='+encodeURIComponent(who));if(!active(v)||actorId!==who||tab!=='home')return;homeRooms=next.rooms;\n    if(homeRoomId&&!homeRooms.some(x=>x.id===homeRoomId&&x.status==='accepted')){homeRoomId=null;homePresence=null}\n    if(homeRoomId){const id=homeRoomId;const p=await get('home/presence?room='+encodeURIComponent(id)+'&actor='+encodeURIComponent(who));if(!active(v)||actorId!==who||tab!=='home'||homeRoomId!==id)return;homePresence=p}\n   }else if(!background&&tab==='discover'){const next=await get('search?q='+encodeURIComponent(query));if(!active(v)||tab!=='discover')return;profiles=next.profiles}\n   problem='';\n   if(!background||(!roomId&&['rooms','friends','home'].includes(tab)))render();\n   else notice('');\n  }catch(e){if(active(v)){notice(e.status===404?'联机服务尚未接入线上账号后端，请稍后再试。':e.message);if(!state)render()}}\n  finally{if(active(v))loading=false}\n }\n async function action(fn,{refreshAfter=true}={}){\n  if(busy)return;if(loading){notice('正在同步，请稍后再试。');return}busy=true;const v=version;notice('正在处理…');\n  try{await fn(v);if(active(v)&&refreshAfter){loading=false;await refresh(v)}}\n  catch(e){if(active(v))notice(e.message)}\n  finally{if(active(v)){busy=false;if(!refreshAfter)render()}}\n }\n function person(x,extra){const row=el('div',undefined,'beMpPerson'),avatar=el('span',x.name?.slice(0,1)||'?', 'beMpAvatar'),info=el('div',undefined,'beMpInfo');info.append(el('strong',x.name),el('small',kind(x)+(x.bio?' · '+x.bio:'')));row.append(avatar,info);if(extra)row.append(extra);return row}\n function listEmpty(body,text){body.append(el('p',text,'beMpEmpty'))}\n function selectTab(t){if(busy)return;tab=t;roomId=null;homeRoomId=null;homePresence=null;homeRooms=[];draft='';messages=[];render();void refresh(version)}\n function profileEditor(body){\n  const mine=state.mine,player=mine.find(x=>x.kind==='player');\n  const cardList=[{kind:'player',id:'',name:player?.name||'玩家'},...cards().map(x=>({kind:'role',id:String(x.id),name:x.name||'未命名角色'}))];\n  body.append(el('p','只有主动公开的名称与简介会进入大厅。角色设定、私聊、API Key 和认知状态不会上传。','beMpHint'));\n  for(const c of cardList){\n   const existing=mine.find(x=>x.kind===c.kind&&(c.kind==='player'||x.localId===c.id));\n   const form=el('form',undefined,'beMpForm'),name=input(existing?.name||c.name),bio=input(existing?.bio||'',240),discover=el('input');discover.type='checkbox';discover.checked=!!existing?.discoverable;\n   const submit=el('button','保存公开档案');submit.type='submit';\n   form.append(el('strong',kind(c)+' · '+c.name));if(existing){const uid=el('small','UID：'+(existing.uid||existing.id),'beMpHint');form.append(uid,button('复制编号',()=>navigator.clipboard.writeText(existing.uid||existing.id).then(()=>notice('编号已复制')).catch(()=>notice('请长按编号复制'))))}form.append(field('公开昵称',name),field('公开简介（可留空）',bio),field('允许被大厅搜索与申请好友',discover),submit);\n   form.onsubmit=e=>{e.preventDefault();const payload={kind:c.kind,localId:c.id,name:name.value,bio:bio.value,discoverable:discover.checked};void action(()=>post('profile',payload))};body.append(form);\n  }\n }\n function discover(body){\n  const form=el('form',undefined,'beMpSearch'),search=input(query,64);search.type='search';search.inputMode='numeric';search.maxLength=8;search.pattern='[0-9]{8}';search.required=true;search.placeholder='输入好友的8位 UID';\n  const submit=el('button','搜索');submit.type='submit';form.append(search,submit);form.onsubmit=e=>{e.preventDefault();query=search.value;void refresh(version)};body.append(form);\n  if(!profiles.length)listEmpty(body,'输入好友的8位 UID；对方须在档案中开启交友。');\n  for(const p of profiles){const link=relations().find(x=>x.other.id===p.id);const b=button(link?.status==='accepted'?'聊天':link?'已申请':'加好友',()=>link?.status==='accepted'?openDm(p.id):action(()=>post('friend',{actor:actorId,target:p.id})));b.disabled=link?.status==='pending';body.append(person(p,b));}\n }\n function openDm(target){void action(async v=>{const r=await post('dm',{actor:actorId,target});if(active(v)){roomId=r.id;tab='rooms';messages=[];draft=''}})}\n function friends(body){\n  const rows=relations(),pending=rows.filter(x=>x.status==='pending'),accepted=rows.filter(x=>x.status==='accepted');\n  body.append(el('h3','好友申请'));\n  if(!pending.length)listEmpty(body,'暂无好友申请');\n  for(const r of pending){const controls=el('div',undefined,'beMpActions');if(r.requester===actorId){controls.append(el('small','等待确认'),button('撤回',()=>action(()=>post('friend/remove',{actor:actorId,target:r.other.id}))))}else for(const [label,accept] of [['同意',true],['拒绝',false]])controls.append(button(label,()=>action(()=>post('friend/respond',{actor:actorId,target:r.other.id,accept}))));body.append(person(r.other,controls))}\n  body.append(el('h3','我的好友'));\n  if(!accepted.length)listEmpty(body,'暂未添加好友');\n  for(const r of accepted){const controls=el('div',undefined,'beMpActions');controls.append(button('聊天',()=>openDm(r.other.id)),button('解除',()=>{if(confirm('解除该身份的好友关系？'))void action(()=>post('friend/remove',{actor:actorId,target:r.other.id}))}));body.append(person(r.other,controls))}\n }\n function rooms(body){\n  const rows=state.rooms.filter(x=>x.profileId===actorId);\n  body.append(button('＋ 创建混合群聊',()=>{tab='create';render()}));\n  if(!rows.length)listEmpty(body,'暂无联机会话');\n  for(const r of rows){const info=el('div',undefined,'beMpInfo'),name=r.kind==='dm'?r.participants.find(x=>x.id!==actorId)?.name:r.name;\n   info.append(el('strong',name||'会话'),el('small',r.kind==='dm'?'私聊':r.participants.filter(x=>x.status==='active').length+' 位成员'));\n   const row=el('div',undefined,'beMpPerson');row.append(info);\n   if(r.status==='invited'){for(const [label,accept] of [['加入',true],['拒绝',false]])row.append(button(label,()=>action(()=>post('group/respond',{actor:actorId,room:r.id,accept}))))}\n   else row.append(button('进入',()=>{roomId=r.id;draft='';messages=[];render();void refresh(version)}));body.append(row)\n  }\n }\n function createRoom(body){\n  const form=el('form',undefined,'beMpForm'),name=input('',48),ids=[];name.placeholder='群聊名称';name.required=true;form.append(field('群名',name),el('p','选择当前身份的好友。收到邀请的成员需要确认加入。','beMpHint'));\n  for(const r of relations().filter(x=>x.status==='accepted')){const check=el('input');check.type='checkbox';check.value=r.other.id;ids.push(check);form.append(field(r.other.name+' · '+kind(r.other),check))}\n  const submit=el('button','发送群邀请');submit.type='submit';form.append(submit);form.onsubmit=e=>{e.preventDefault();const targets=ids.filter(x=>x.checked).map(x=>x.value);if(!targets.length)return notice('请选择好友');void action(async v=>{const r=await post('group',{actor:actorId,name:name.value,targets});if(active(v)){tab='rooms';roomId=r.id;messages=[];draft=''}})};body.append(form)\n }\n function paintMessages(){\n  const list=root?.querySelector('.beMpMessages');if(!list)return;\n  const atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<90;\n  list.replaceChildren();\n  if(!messages.length)listEmpty(list,'还没有消息');\n  for(const m of messages){const n=el('div',undefined,'beMpMessage'+(m.sender===actorId?' mine':''));n.append(el('small',m.name+' · '+kind(m)),el('p',m.body));list.append(n)}\n  if(atBottom)list.scrollTop=list.scrollHeight;\n }\n function chat(body){\n  const r=getRoom();if(!r){roomId=null;return rooms(body)}\n  const name=r.kind==='dm'?r.participants.find(p=>p.id!==actorId)?.name:r.name;\n  const head=el('div',undefined,'beMpChatHead');head.append(button('返回会话',()=>selectTab('rooms')),el('strong',name||'联机会话'));\n  if(r.kind==='group')head.append(button('退群',()=>{if(confirm('退出群聊？'))void action(async v=>{await post('group/leave',{actor:actorId,room:r.id});if(active(v))roomId=null})}));body.append(head);\n  if(r.kind==='group')body.append(el('small',r.participants.filter(p=>p.status==='active').map(p=>p.name+' · '+kind(p)).join(' / '),'beMpHint'));\n  body.append(el('div',undefined,'beMpMessages'));\n  const compose=el('form',undefined,'beMpCompose'),box=el('textarea');box.maxLength=2000;box.rows=2;box.value=draft;box.placeholder=getActor()?.kind==='role'?'输入测试角色的公开消息':'输入消息';box.oninput=()=>{draft=box.value};compose.append(box);\n  if(getActor()?.kind==='role'&&typeof generate==='function'){\n   const b=button('生成角色回复',()=>action(async v=>{\n    const role=getActor(),context=messages.slice(-30).map(m=>({name:m.name,type:m.kind,text:m.body,own:m.sender===actorId}));\n    if(!confirm('使用这位角色的本地模型渠道生成联机回复？生成后不会自动发送。'))return;\n    const reply=await generate(role.localId,context);\n    if(active(v)&&roomId===r.id){draft=reply;box.value=reply}\n   },{refreshAfter:false}));compose.append(b);\n  }\n  const send=el('button','发送');send.type='submit';compose.append(send);\n  let retry=null;\n  compose.onsubmit=e=>{e.preventDefault();const body=box.value.trim();if(!body)return;const clientId=retry?.body===body?retry.id:crypto.randomUUID();retry={body,id:clientId};void action(async v=>{await post('messages',{actor:actorId,room:r.id,body,clientId});if(active(v)){draft='';box.value='';retry=null}})};\n  body.append(compose);\n  paintMessages();\n }\n function homeVisits(body){\n  body.append(el('h3','好友家园来访'),el('p','邀请与房间管理测试。3D 岛屿场景尚未接入；接受邀请不会开放建造、装修或采集。','beMpHint'));\n  const own=homeRooms.find(r=>r.host===actorId);\n  if(!own)body.append(button('创建我的来访房间',()=>action(async v=>{const r=await post('home/open',{actor:actorId});if(active(v))homeRoomId=r.id})));\n  else body.append(button('管理我的来访房间',()=>{homeRoomId=own.id;homePresence=null;void refresh(version)}));\n  if(!homeRooms.length)listEmpty(body,'暂无家园邀请');\n  for(const r of homeRooms.filter(r=>r.host!==actorId)){\n   const row=el('div',undefined,'beMpPerson'),info=el('div',undefined,'beMpInfo');\n   info.append(el('strong',r.hostName+' 的家园'),el('small',r.status==='invited'?'等待你的确认':'已同意来访'));row.append(info);\n   if(r.status==='invited')for(const [label,accept] of [['接受',true],['拒绝',false]])row.append(button(label,()=>action(async v=>{await post('home/respond',{actor:actorId,room:r.id,accept});if(active(v)&&accept)homeRoomId=r.id})));\n   else row.append(button('查看房间',()=>{homeRoomId=r.id;homePresence=null;void refresh(version)}));body.append(row);\n  }\n  const room=homeRooms.find(r=>r.id===homeRoomId&&r.status==='accepted');if(!room)return;\n  const host=room.host===actorId;\n  body.append(el('h3',room.hostName+' 的来访房间'),el('small','房间最长开放 1 小时','beMpHint'));\n  body.append(button(host?'关闭来访房间':'退出房间',()=>action(async v=>{await post(host?'home/close':'home/leave',{actor:actorId,room:room.id});if(active(v)){homeRoomId=null;homePresence=null}})));\n  if(host){body.append(el('h3','邀请好友'));const accepted=relations().filter(x=>x.status==='accepted');\n   if(!accepted.length)listEmpty(body,'先添加好友，再邀请来访。');\n   for(const r of accepted){const already=homePresence?.participants.find(p=>p.id===r.other.id);const b=button(already?'已邀请':'邀请来访',()=>action(()=>post('home/invite',{actor:actorId,room:room.id,target:r.other.id})));b.disabled=!!already;body.append(person(r.other,b))}\n  }\n  body.append(el('h3','来访成员'));for(const p of homePresence?.participants??[]){\n   const controls=el('div',undefined,'beMpActions');controls.append(el('small',p.id===room.host?'岛主':p.status==='invited'?'待同意':p.online?'位置已同步':'已同意'));\n   if(host&&p.id!==actorId)controls.append(button('移除',()=>action(()=>post('home/revoke',{actor:actorId,room:room.id,target:p.id}))));\n   body.append(person(p,controls));\n  }\n }\n function render(){\n  if(!root?.isConnected)return;\n  root.replaceChildren();\n  const top=el('header',undefined,'beMpTop');top.append(button('‹ 桌面',close),el('h1','联机大厅'),button('刷新',()=>refresh(version)));root.append(top);\n  const status=el('p',problem,'beMultiplayerStatus');status.setAttribute('role','status');root.append(status);\n  if(!state){root.append(el('p',problem?'账号登录与原有聊天不受影响。':'正在连接联机服务…','beMpHint'));return}\n  if(roomId){const body=el('section',undefined,'beMpBody beMpChat');root.append(body);chat(body);return}\n  const who=el('select');who.setAttribute('aria-label','使用身份');for(const p of state.mine){const o=el('option',p.name+' · '+kind(p));o.value=p.id;o.selected=p.id===actorId;who.append(o)}who.onchange=()=>{if(busy){who.value=actorId;return}actorId=who.value;roomId=null;homeRoomId=null;homePresence=null;homeRooms=[];messages=[];draft='';render();void refresh(version)};\n  root.append(field('当前社交身份',who));\n  const nav=el('nav',undefined,'beMpNav');for(const [id,label] of [['discover','大厅'],['friends','好友'],['rooms','会话'],['home','家园'],['profile','档案']]){const b=button(label,()=>selectTab(id));b.setAttribute('aria-pressed',String(tab===id||id==='rooms'&&tab==='create'));nav.append(b)}root.append(nav);\n  const body=el('section',undefined,'beMpBody');root.append(body);\n  ({discover,friends,rooms,home:homeVisits,profile:profileEditor,create:createRoom}[tab]||discover)(body);\n }\n return {mount(){stop();state=null;profiles=[];messages=[];draft='';roomId=null;problem='';lastState=0;homeRooms=[];homeRoomId=null;homePresence=null;root=el('div',undefined,'beMultiplayer');shell.replaceChildren(root);render();const v=version;void refresh(v);schedule(v)},unmount:stop};\n}\n\n\nconst $=id=>document.getElementById(id),key='be-staging-player-session-v1';let token='',user=null,mp=null,registering=false,busy=false,interaction=false,roles=[];\ntry{token=localStorage.getItem(key)||''}catch{}\nconst status=v=>$('status').textContent=v;\nfunction setToken(t){token=t||'';try{if(token)localStorage.setItem(key,token);else localStorage.removeItem(key)}catch{}}\nasync function api(path,{method='GET',payload}={}){\n const headers={};if(token)headers.Authorization='Bearer '+token;if(payload!==undefined)headers['Content-Type']='application/json';\n const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);let r;\n try{r=await fetch(path,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload),credentials:'omit',cache:'no-store',signal:controller.signal})}catch{throw Error('连接失败，请检查网络后重试')}finally{clearTimeout(timer)}\n const data=await r.json().catch(()=>null);if(!r.ok||!data){const e=Object.assign(Error(data?.error||'服务暂不可用'),{status:r.status});if(r.status===401&&path.startsWith('/social/')){setToken('');resetView();status('登录已失效，请重新登录')}throw e}return data\n}\nfunction resetView(){mp?.unmount();mp=null;user=null;roles=[];$('lobby').replaceChildren();$('lobby').hidden=true;$('desk').hidden=true;$('gate').hidden=false}\nfunction mode(v){registering=v;const f=$('sign');$('inviteLabel').hidden=!v;f.elements.invite.disabled=!v;f.elements.invite.required=v;f.elements.password.autocomplete=v?'new-password':'current-password';$('submit').textContent=v?'注册并登录':'登录';$('toggle').textContent=v?'已有账号，去登录':'使用激活码注册'}\nfunction showDesk(){mp?.unmount();mp=null;$('lobby').replaceChildren();$('lobby').hidden=true;$('gate').hidden=true;$('desk').hidden=false;status('')}\nfunction drawRoles(){$('roles').replaceChildren();for(const x of roles){const p=document.createElement('p');p.textContent=x.name+' · 测试身份';$('roles').append(p)}}\nasync function enter(u){user=u;$('who').textContent='账号：'+u.username+' · UID：'+(u.uid||u.id);showDesk();try{const pref=await api('/social/preferences');if(user!==u)return;$('consent').textContent=pref.enabled?'关闭联机':'开启联机';$('enter').disabled=!pref.enabled||!pref.allowed;if(!pref.enabled||!pref.allowed)return;const state=await api('/social/state');if(user!==u)return;roles=state.mine.filter(x=>x.kind==='role').map(x=>({id:x.localId,name:x.name}));drawRoles()}catch(e){status(e.message)}}\nfunction lobby(){if(!user)return;$('desk').hidden=true;$('lobby').hidden=false;mp=createMultiplayer({shell:$('lobby'),api,cards:()=>roles,close:showDesk});mp.mount()}\n$('consent').onclick=async()=>{try{const pref=await api('/social/preferences');if(!confirm(pref.enabled?'关闭联机？':'开启联机？仅公开档案可被其他人发现。'))return;await api('/social/preferences',{method:'POST',payload:{enabled:!pref.enabled}});await enter(user)}catch(e){status(e.message)}};$('enter').onclick=lobby;$('toggle').onclick=()=>{interaction=true;mode(!registering)};\nfor(const ev of ['pointerdown','input','focusin'])$('sign').addEventListener(ev,()=>{interaction=true});\n$('sign').onsubmit=async e=>{e.preventDefault();interaction=true;if(busy)return;busy=true;$('submit').disabled=$('toggle').disabled=true;try{const p=Object.fromEntries(new FormData($('sign')));if(registering)p.invite=p.invite.trim().toUpperCase();const u=await api(registering?'/register':'/login',{method:'POST',payload:p});setToken(u.token);delete u.token;$('sign').reset();mode(false);await enter(u)}catch(e){status(e.message)}finally{busy=false;$('submit').disabled=$('toggle').disabled=false}};\n$('logout').onclick=async()=>{if(busy)return;busy=true;try{await api('/logout',{method:'POST'})}catch(e){if(e.status!==401){status(e.message);busy=false;return}}setToken('');resetView();busy=false;status('已退出')};\n$('roleForm').onsubmit=async e=>{e.preventDefault();if(busy||!user)return;busy=true;try{const name=e.target.elements.name.value.trim();if(!name)throw Error('请输入昵称');const id=crypto.randomUUID();await api('/social/profile',{method:'POST',payload:{kind:'role',localId:id,name,bio:'联机内测角色',discoverable:false}});roles.push({id,name});drawRoles();e.target.reset();status('测试角色已创建，可在大厅档案开启公开')}catch(e){status(e.message)}finally{busy=false}};\nconst code=location.hash.match(/^#activate=([A-HJ-NP-Z2-9]{8})$/i)?.[1];if(code){interaction=true;mode(true);$('sign').elements.invite.value=code.toUpperCase();history.replaceState(history.state,'',location.pathname+location.search)}\nif(token&&!code){const saved=token;(async()=>{try{const u=await api('/session');if(!interaction&&token===saved)await enter(u)}catch(e){if(e.status===401&&token===saved&&!interaction)setToken('');if(!interaction&&e.status!==401)status(e.message)}})()}\nwindow.addEventListener('pagehide',()=>mp?.unmount());window.addEventListener('pageshow',e=>{if(e.persisted&&user)showDesk()});\n</script></body></html>";
const nativeAdminHtml="<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>小手机 · 手动登录</title></head><body><h1>管理员手动登录</h1><p>原生表单，不使用脚本或全屏键盘适配。</p><form action=\"/admin/native-login\" method=\"post\"><p><label for=\"nativeToken\">管理员密钥</label></p><p><input id=\"nativeToken\" name=\"token\" type=\"password\" required autocomplete=\"current-password\" style=\"font-size:16px;width:90%;max-width:400px;padding:12px\"></p><p><button type=\"submit\" style=\"font-size:16px;padding:12px\">登录后台</button></p></form><p><a href=\"/admin\">返回管理后台 / 粘贴登录</a></p></body></html>";
const keyboardDiagnosticHtml="<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>键盘诊断 V9</title></head><body style=\"font:16px system-ui;padding:18px\"><h1>键盘诊断 V9</h1><p>只输入测试数字 123，不要填写任何密码。数据不会发送到服务器。</p><label>普通输入框<br><input id=\"test\" type=\"text\" autocomplete=\"off\" style=\"font-size:18px;padding:12px;width:85%\"></label><p><button id=\"focus\" type=\"button\" style=\"font-size:18px;padding:12px\">主动唤起键盘</button></p><p><textarea id=\"area\" rows=\"3\" placeholder=\"普通多行输入框\" style=\"font-size:18px;width:85%\"></textarea></p><pre id=\"state\" style=\"white-space:pre-wrap\"></pre><p><a href=\"/keyboard-test?strict=1\">使用后台安全配置的对照页</a></p><p><a href=\"/keyboard-test\">无附加安全策略的对照页</a></p><script>const input=document.getElementById('test'),area=document.getElementById('area'),out=document.getElementById('state');let taps=0,keys=0,focuses=0,initial=window.visualViewport?.height||innerHeight;function show(){out.textContent='页面焦点：'+(document.activeElement===input?'普通输入框':document.activeElement===area?'多行输入框':'其他')+'\\n点击次数：'+taps+'\\n聚焦次数：'+focuses+'\\n输入事件：'+keys+'\\n视口高度：'+Math.round(window.visualViewport?.height||innerHeight)+' / '+Math.round(initial)+'\\n安全配置：'+(location.search?'后台策略':'最简测试')+'\\n桌面模式：'+(navigator.standalone||matchMedia('(display-mode: standalone)').matches?'是':'否')}document.addEventListener('click',()=>{taps++;show()});document.addEventListener('focusin',()=>{focuses++;show()});document.addEventListener('focusout',()=>setTimeout(show,0));document.addEventListener('input',()=>{keys++;show()});document.getElementById('focus').onclick=()=>{input.focus();show()};window.visualViewport?.addEventListener('resize',show);show();</script></body></html>";
const {adminHtml,resetHtml,migrationAdminHtml}=(()=>{
const migrationAdminHtml=String.raw`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>小手机 · 管理员迁移凭证</title><style>body{max-width:560px;margin:auto;padding:24px;font:16px system-ui;background:#f5f8f5;color:#26332e}input,button{display:block;width:100%;box-sizing:border-box;font:inherit;padding:12px;margin:12px 0;border:1px solid #abb8b0;border-radius:10px}button{background:#345d48;color:white}p{line-height:1.6}a{color:#345d48}</style><h1>签发管理员迁移凭证</h1><p>仅后台管理员可操作。凭证绑定旧账号编号，30分钟内有效，只能用于该账号升级。不会读取或上传存档。请勿分享给他人。</p><label>旧账号编号<input id="legacy" maxlength="128" autocomplete="off"></label><button id="issue">签发凭证</button><p id="status" role="status"></p><div id="result" hidden><label>迁移凭证<input id="ticket" readonly></label><button id="copy">复制凭证</button><p>返回小手机升级窗口，粘贴凭证并设置新密码。</p></div><a href="/admin" target="_blank" rel="noopener">管理后台登录</a><script>
const legacy=document.getElementById('legacy'),status=document.getElementById('status'),ticket=document.getElementById('ticket'),issue=document.getElementById('issue');
try{legacy.value=decodeURIComponent(location.hash.slice(1));history.replaceState(null,'',location.pathname)}catch{}
issue.onclick=async()=>{if(!legacy.value.trim())return; if(!confirm('确认只为这个旧账号签发迁移授权？'))return;issue.disabled=true;document.getElementById('result').hidden=true;ticket.value='';status.textContent='正在签发…';try{const r=await fetch('/admin/api/owner-migration-ticket',{method:'POST',headers:{'Content-Type':'application/json','X-Be-Admin':'1'},credentials:'same-origin',body:JSON.stringify({legacyId:legacy.value.trim()})});const d=await r.json();if(!r.ok)throw Error(d.error||'签发失败');ticket.value=d.ticket;document.getElementById('result').hidden=false;status.textContent='已签发。30分钟内有效。'}catch(e){status.textContent=e.message+'（如未登录，请先打开管理后台登录，再返回重试。）'}finally{issue.disabled=false}};
document.getElementById('copy').onclick=async()=>{try{await navigator.clipboard.writeText(ticket.value);status.textContent='已复制。返回小手机粘贴即可。'}catch{ticket.focus();ticket.select();status.textContent='请手动复制凭证。'}};
</script></html>`;

const adminHtml=String.raw`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="小手机管理"><meta name="theme-color" content="#f5f8f5"><link rel="apple-touch-icon" href="/admin/icon.svg"><title>小手机 · 购买授权</title><style>
:root{font-family:system-ui,-apple-system,sans-serif;color:#26332e;background:#f5f8f5}*{box-sizing:border-box}body{max-width:1050px;margin:auto;min-height:100vh;min-height:100dvh;padding:calc(24px + env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) calc(70px + env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left))}h1{font-size:28px;letter-spacing:-1px}h2{font-size:18px;margin-top:0}p,small{line-height:1.6;color:#65726a}button,input,textarea,select{font:inherit;border:1px solid #dce5df;border-radius:10px;padding:10px;color:inherit;background:white}button{cursor:pointer}button.primary{background:#345d48;color:white;border-color:transparent}button.danger{color:#a53c3c}button:disabled{opacity:.5;cursor:not-allowed}section{background:white;border:1px solid #e4eae5;border-radius:18px;padding:18px;margin:18px 0}.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.row input[type=search]{flex:1;min-width:160px}textarea{width:100%;min-height:110px;resize:vertical}.totals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.metric{padding:14px;background:#f3f7f4;border-radius:12px}.metric strong{font-size:26px;display:block;margin-top:5px}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;min-width:740px}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #edf0ed;font-size:14px;overflow-wrap:anywhere}th{color:#65726a;font-weight:500}td:first-child{width:35px}#status{min-height:1.6em;white-space:pre-wrap}pre{overflow:auto;white-space:pre-wrap;background:#f3f7f4;padding:12px;border-radius:12px}label{font-size:14px}#gate{max-width:440px;margin:90px auto}#gate input{width:100%;margin-bottom:12px}@media(max-width:600px){.totals{grid-template-columns:repeat(2,1fr)}h1{font-size:23px}}
 [hidden]{display:none!important} input,textarea,select{position:relative;pointer-events:auto;touch-action:manipulation;font-size:16px;max-width:100%;min-height:44px;-webkit-user-select:text;user-select:text}input:not([type=checkbox]):not([type=file]):not([type=date]),textarea{-webkit-appearance:none;appearance:none;cursor:text}input[type=checkbox]{min-height:0}input:focus,textarea:focus,select:focus{outline:2px solid #8aa697;outline-offset:1px}button,label{touch-action:manipulation}input[type=file]{width:100%;overflow:hidden} #gate form{position:relative}#gate input,#gate textarea{display:block;width:100%;margin:10px 0;min-height:50px;touch-action:auto;-webkit-appearance:auto;appearance:auto;-webkit-user-select:text;user-select:text;font-size:16px}#gate textarea{min-height:76px;-webkit-text-security:disc;resize:vertical}#gate .loginActions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}#gate .loginActions button{min-height:44px}#gate small{display:block;margin-top:8px} :root {
  --be-safe-top: var(--be-frame-safe-top, env(safe-area-inset-top, 0px));
  --be-safe-right: var(--be-frame-safe-right, env(safe-area-inset-right, 0px));
  --be-safe-bottom: var(--be-frame-safe-bottom, env(safe-area-inset-bottom, 0px));
  --be-safe-left: var(--be-frame-safe-left, env(safe-area-inset-left, 0px));
  --be-bottom-extension: min(var(--be-safe-top), var(--be-screen-gap, 0px));
  height: 100%;
  min-height: calc(100% + var(--be-bottom-extension));
}
body { position: relative; min-height: 100%; }

html,body{margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;touch-action:auto}
body{padding:0;max-width:none;min-height:100%;height:100%}
main.beStandaloneShell{position:absolute;inset:0;max-width:1050px;margin:0 auto;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:calc(18px + var(--be-safe-top)) max(16px,var(--be-safe-right)) calc(28px + var(--be-safe-bottom)) max(16px,var(--be-safe-left))}
main.beStandaloneShell *{touch-action:auto}
main.beStandaloneShell input,main.beStandaloneShell textarea,main.beStandaloneShell [contenteditable]{-webkit-user-select:text;user-select:text;pointer-events:auto;font-size:16px;touch-action:auto;-webkit-appearance:auto;appearance:auto}
main.beStandaloneShell textarea{resize:vertical}
#gate{margin:24px auto}
main.beStandaloneShell:focus-within{scroll-padding-bottom:28px}
</style></head><body><main class="beStandaloneShell"><section id="gate"><h1>购买授权管理</h1><small>V10 · 小手机同款页面容器</small><p>仅限管理员。登录后在此设备保持登录30天，管理员密钥不会保存在浏览器中。公共设备请主动退出。</p><form id="sign"><label for="token">管理员凭证</label><input id="token" name="password" type="password" autocapitalize="none" autocorrect="off" spellcheck="false" required autocomplete="current-password"><textarea id="tokenBasic" aria-label="备用管理员凭证输入框" rows="2" hidden disabled autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" inputmode="text"></textarea><div class="loginActions"><button class="primary" type="submit">登录后台</button><button id="basicMode" type="button">备用输入框</button><button id="pasteToken" type="button">粘贴密钥</button><a href="/admin/native-login" style="padding:12px;color:#345d48">原生手动登录</a></div><small id="keyboardHelp">如果桌面 App 无法唤起密码键盘，试用备用输入框，或从密码管理器复制密钥后点击粘贴。请勿把密钥发给他人。</small></form></section><div id="panel" hidden><header class="row"><h1>小手机 · 购买授权</h1><a href="/admin/staff" style="color:inherit">员工管理</a><button id="logout">退出管理</button></header><div id="totals" class="totals"></div><section><h2>批量登记订单</h2><p>每行一笔订单，格式为订单号、购买人备注（备注可省略）。可粘贴订单号列表或导入 CSV。重复的订单不会产生新授权。</p><input type="file" id="csv" accept=".csv,.txt,text/csv,text/plain"><textarea id="orders" placeholder="BE20260001,玩家备注&#10;BE20260002,玩家备注"></textarea><div class="row"><button id="import" class="primary">登记并生成专属激活码</button></div><pre id="codes" hidden></pre><div id="copyCodes" class="row" hidden></div><button id="download" hidden>下载本次激活码 CSV</button></section><section><h2>社区举报</h2><p>仅管理员可查看举报者提交的说明与被举报的联机消息，不读取私人聊天。</p><div class="row"><select id="reportFilter"><option value="pending">待处理</option><option value="resolved">已处理</option><option value="dismissed">已驳回</option></select><button id="loadReports">查看举报</button></div><div id="reports"></div><button id="moreReports" hidden>更多举报</button></section><section><h2>购买账号</h2><div class="row"><input type="search" id="search" placeholder="订单号、购买人、用户名、UID"><select id="filter"><option value="">全部状态</option><option value="pending">待激活</option><option value="active">已授权</option><option value="frozen">已冻结</option><option value="refunded">已退款</option></select><button id="refresh">查询</button></div><p>选中需要管理的订单，再执行批量操作。</p><div class="row"><button data-act="reissue">重发激活码</button><button data-act="freeze">冻结</button><button class="danger" data-act="refund">退款撤销</button><button data-act="restore">恢复</button><button data-act="reset">重置密码</button><button data-act="disable-social">暂停联机</button><button data-act="enable-social">恢复联机</button></div><div class="scroll"><table><thead><tr><th><input type="checkbox" id="all" aria-label="选择本页全部"></th><th>订单号 / 购买人</th><th>账号</th><th>授权状态</th><th>联机</th><th>最近登录</th></tr></thead><tbody id="rows"></tbody></table></div><div class="row"><button id="previous">上一页</button><button id="next">下一页</button></div></section></div><p id="status" role="status"></p></main><script>(() => {
  const root = document.documentElement;
  const standalone = matchMedia('(display-mode: standalone)');
  const edges = ['top', 'right', 'bottom', 'left'];

  function update() {
    const frame = window.frameElement;
    if (frame?.hasAttribute('data-be-safe-frame')) {
      const parentRoot = frame.ownerDocument.documentElement;
      const style = frame.ownerDocument.defaultView.getComputedStyle(parentRoot);
      const inheritedEdges = frame.getAttribute('data-be-safe-frame') === 'bottom' ? ['bottom'] : edges;
      for (const edge of inheritedEdges) {
        const value = style.getPropertyValue('--be-safe-' + edge).trim();
        if (value) root.style.setProperty('--be-frame-safe-' + edge, value);
      }
    }

    // The root client height is the layout viewport even when the document canvas is taller.
    const gap = window === window.top && (navigator.standalone === true || standalone.matches)
      && screen.width === root.clientWidth
      ? Math.max(0, screen.height - root.clientHeight)
      : 0;
    root.style.setProperty('--be-screen-gap', gap + 'px');
  }

  update();
  addEventListener('resize', update);
  addEventListener('pageshow', update);
})();


(function(){const shell=document.querySelector('.beStandaloneShell'),vp=window.visualViewport;if(!shell||!vp)return;let queued=false;function adjust(){queued=false;const el=document.activeElement;const editing=el&&el.matches('input:not([type=checkbox]):not([type=file]),textarea,[contenteditable=true]');const covered=editing&&vp.scale===1?shell.getBoundingClientRect().bottom-vp.offsetTop-vp.height:0;shell.style.scrollPaddingBottom=Math.max(28,covered>100?covered+20:28)+'px'}function queue(){if(!queued){queued=true;requestAnimationFrame(adjust)}}vp.addEventListener('resize',queue);vp.addEventListener('scroll',queue);document.addEventListener('focusin',queue);document.addEventListener('focusout',queue)})();
</script><script>
const $=id=>document.getElementById(id);let offset=0,next=null,issued=[],busy=false,loginInteraction=false,basicMode=false;
const status=s=>$('status').textContent=s;
const labels={pending:'待激活',active:'已授权',frozen:'已冻结',refunded:'已退款'};
const element=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
async function api(path,body,quiet=false){const r=await fetch('/admin/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{'X-Be-Admin':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok){if(r.status===401&&!quiet)clearPanel();throw Object.assign(Error(d.error||'请求失败'),{code:r.status})}return d}
function time(n){return n?new Date(n).toLocaleString('zh-CN'):'—'}
async function copyCode(value){try{await navigator.clipboard.writeText(value);status('已复制')}catch{const t=document.createElement('textarea');t.value=value;t.readOnly=true;document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}if(ok){t.remove();status('已复制')}else{t.addEventListener('blur',()=>t.remove(),{once:true});status('请选择并复制文本')}}}
function displayCodes(rows){issued=rows.filter(r=>r.activationCode||r.resetCode);const text=rows.map(r=>(r.orderNo||r.id)+': '+(r.activationCode?'激活码 '+r.activationCode+(r.activationLink?' · '+r.activationLink:''):r.resetCode?'重置码 '+r.resetCode:r.error||r.existing?'已登记或处理：'+(r.error||r.status):'完成')).join('\n');$('codes').textContent=text;$('codes').hidden=!rows.length;$('download').hidden=!issued.length;const box=$('copyCodes');box.replaceChildren();box.hidden=!issued.length;for(const r of issued){const b=element('button','复制 '+(r.orderNo||r.id)+' '+(r.activationCode?'激活码':'重置码'));b.type='button';b.onclick=()=>copyCode(r.activationCode||r.resetCode);box.append(b);if(r.activationLink){const l=element('button','复制激活链接');l.type='button';l.onclick=()=>copyCode(r.activationLink);box.append(l)}}if(issued.length>1){const all=element('button','复制全部激活码');all.type='button';all.onclick=()=>copyCode(issued.map(r=>r.orderNo+': '+(r.activationCode||r.resetCode)).join('\n'));box.prepend(all)}}
async function load(data){data=data||await api('orders?q='+encodeURIComponent($('search').value)+'&status='+encodeURIComponent($('filter').value)+'&offset='+offset);next=data.next;$('totals').replaceChildren();for(const [id,label] of Object.entries(labels)){const tile=element('div',label);tile.className='metric';tile.append(element('strong',data.totals.find(r=>r.status===id)?.count||0));$('totals').append(tile)}$('rows').replaceChildren();$('all').checked=false;for(const row of data.rows){const tr=element('tr','');const check=document.createElement('input');check.type='checkbox';check.value=row.id;const td=element('td','');td.append(check);tr.append(td);for(const value of [row.order_no+(row.buyer_ref?' · '+row.buyer_ref:''),row.username?row.username+(row.uid?' / UID '+row.uid:'')+(row.legacy_linked?' · 已绑定旧账号':''):'未绑定',labels[row.status],row.social_enabled?'允许':'暂停',time(row.last_login)])tr.append(element('td',value));$('rows').append(tr)}$('previous').disabled=offset===0;$('next').disabled=next===null;status('共显示 '+data.rows.length+' 条记录')}
let reportOffset=0,reportNext=null;
async function loadReports(append=false){if(!append){reportOffset=0;$('reports').replaceChildren()}const data=await api('reports?status='+encodeURIComponent($('reportFilter').value)+'&offset='+reportOffset);reportNext=data.next;$('moreReports').hidden=reportNext===null;const reasons={harassment:'骚扰',spam:'垃圾信息',impersonation:'冒充身份',inappropriate:'不当内容',other:'其他'};
if(!data.rows.length&&!append)$('reports').append(element('p','暂无举报'));
for(const r of data.rows){const box=element('section','');box.append(element('h3',r.target_name+' · UID '+r.target_uid),element('p',(reasons[r.reason]||r.reason)+' · '+time(r.created_at)),element('p','说明：'+(r.note||'无')));if(r.evidence)box.append(element('pre','被举报消息：'+r.evidence));if(r.status==='pending'){const row=element('div','');row.className='row';for(const [action,label] of [['dismiss','驳回'],['resolve','标记已处理'],['suspend','暂停对方联机']]){const b=element('button',label);b.onclick=()=>act(async()=>{if(action==='suspend'&&!confirm('确认暂停该账号全部联机身份？购买授权和私人功能保留。'))return;await api('reports/action',{id:r.id,action});await loadReports()});row.append(b)}box.append(row)}$('reports').append(box)}}
$('loadReports').onclick=()=>act(()=>loadReports());$('reportFilter').onchange=()=>act(()=>loadReports());$('moreReports').onclick=()=>act(async()=>{if(reportNext===null)return;reportOffset=reportNext;await loadReports(true)});
async function act(fn){if(busy)return;busy=true;status('正在处理…');try{await fn()}catch(e){status(e.message)}finally{busy=false}}
function clearCredentials(){$('token').value='';$('tokenBasic').value=''}
function clearPanel(){issued=[];offset=0;next=null;clearCredentials();$('orders').value='';$('csv').value='';$('totals').replaceChildren();$('rows').replaceChildren();$('codes').replaceChildren();$('codes').hidden=true;$('copyCodes').replaceChildren();$('copyCodes').hidden=true;$('download').hidden=true;$('reports').replaceChildren();$('moreReports').hidden=true;$('panel').hidden=true;$('gate').hidden=false}
function showPanel(){clearCredentials();$('gate').hidden=true;$('panel').hidden=false}
function credentialField(){return $(basicMode?'tokenBasic':'token')}
function switchKeyboard(useBasic,focus=false){const previous=credentialField().value;basicMode=useBasic;const normal=$('token'),basic=$('tokenBasic');normal.hidden=normal.disabled=useBasic;normal.required=!useBasic;basic.hidden=basic.disabled=!useBasic;basic.required=useBasic;clearCredentials();credentialField().value=previous;$('basicMode').textContent=useBasic?'普通密码框':'备用输入框';if(focus)credentialField().focus()}
$('basicMode').onclick=()=>{loginInteraction=true;switchKeyboard(!basicMode,true)};
$('pasteToken').onclick=async()=>{loginInteraction=true;try{if(!navigator.clipboard?.readText)throw Error('不可用');const value=await navigator.clipboard.readText();if(!value){status('剪贴板为空');return}credentialField().value=value;status('已粘贴，请点击登录后台')}catch{status('请在备用输入框中长按并选择粘贴')}}; 
if(new URLSearchParams(location.search).get('keyboard')==='basic')switchKeyboard(true);
for(const event of ['pointerdown','touchstart','focusin','input'])$('sign').addEventListener(event,()=>{loginInteraction=true});
$('sign').onsubmit=e=>{e.preventDefault();loginInteraction=true;act(async()=>{try{await api('login',{token:credentialField().value});await load();showPanel()}finally{clearCredentials()}})};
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
const resetHtml=String.raw`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>小手机 · 重置密码</title><style>body{font-family:system-ui;max-width:420px;margin:60px auto;padding:18px}label,input,button{display:block;width:100%;box-sizing:border-box;margin:10px 0;font:inherit}input,button{padding:12px;border:1px solid #ddd;border-radius:9px}</style><h1>重置密码</h1><p>使用管理员提供的一次性重置码。</p><form id="f"><label>重置码<input name="code" required maxlength="8" autocomplete="one-time-code"></label><label>新密码<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label><button>确认重置</button></form><p id="status" role="status"></p><script>const f=document.getElementById('f');f.onsubmit=async e=>{e.preventDefault();const s=document.getElementById('status');try{const r=await fetch('/password-reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))});const d=await r.json();if(!r.ok)throw Error(d.error);f.reset();s.textContent='密码已重置，请返回小手机重新登录。'}catch(e){s.textContent=e.message}};</script></html>`;

return {adminHtml,resetHtml,migrationAdminHtml};})();
const {homeVisitRoute}=(()=>{
// Temporary read-only visit transport, independent of private island saves.
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const json=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json; charset=UTF-8','Cache-Control':'no-store'}});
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
// Stable public UID, separate from private account/session identifiers.
async function ensurePublicUid(db,id,ready=false){
 const q=(sql,...v)=>db.prepare(sql).bind(...v);
 if(!ready)await db.prepare('CREATE TABLE IF NOT EXISTS be_public_uids (profile_id TEXT PRIMARY KEY, uid TEXT NOT NULL UNIQUE)').run();
 const find=()=>q('SELECT uid FROM be_public_uids WHERE profile_id=?',id).first();
 const existing=await find();if(existing)return existing.uid;
 for(let i=0;i<24;i++){
  const n=crypto.getRandomValues(new Uint32Array(1))[0];
  if(n>=4230000000)continue;
  const uid=String(10000000+n%90000000);
  await q('INSERT OR IGNORE INTO be_public_uids(profile_id,uid) VALUES(?,?)',id,uid).run();
  const row=await find();if(row)return row.uid;
 }
 throw Object.assign(new Error('UID 分配暂时失败，请重新登录'),{status:503});
}
const {socialRoute}=(()=>{
// Integrate after existing account session verification. Never trusts client-supplied owner IDs.
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const str=(x,max,label,{empty=false}={})=>{
 if(typeof x!=='string'||x.trim().length>max||(!empty&&!x.trim()))fail(400,label+'无效');
 return x.trim();
};
const pair=(a,b)=>[a,b].sort();
const pub=x=>({id:x.id,uid:x.uid,kind:x.kind,name:x.name,bio:x.bio,discoverable:!!x.discoverable,avatar:x.avatar||'',signature:x.signature||'',tags:JSON.parse(x.tags||'[]')});
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=UTF-8','Cache-Control':'no-store'}});
async function socialRoute(request,db,user,{isOwnerAllowed=undefined}={}){
 try{
  if(!user?.id||typeof user.username!=='string')fail(401,'请重新登录');
  const owner=String(user.id), player='p:'+owner, now=Date.now();
  const q=(sql,...values)=>db.prepare(sql).bind(...values);
  const one=async(sql,...v)=>await q(sql,...v).first();
  const all=async(sql,...v)=>(await q(sql,...v).all()).results;
  const run=async(sql,...v)=>await q(sql,...v).run();
  const profile=async(id)=>{const x=await one('SELECT * FROM social_profiles WHERE id=?',id);if(!x)fail(404,'身份不存在');return x};
  const actor=async(id)=>{const x=await profile(str(id,180,'身份'));if(x.owner_id!==owner)fail(403,'不能使用其他账号的身份');return x};
  const blocked=async target=>target!==owner&&!!await one('SELECT 1 FROM be_social_blocks WHERE (owner_id=? AND target_owner=?) OR (owner_id=? AND target_owner=?)',owner,target,target,owner);
  const checkPeer=async id=>{const p=await profile(id);if(await blocked(p.owner_id)||isOwnerAllowed&&!await isOwnerAllowed(p.owner_id))fail(403,'当前无法与该身份互动')};
  const friend=async(a,b)=>await one('SELECT * FROM social_friends WHERE a=? AND b=?',...pair(a,b));
  const requireFriend=async(a,b)=>{await checkPeer(b);if((await friend(a,b))?.status!=='accepted')fail(403,'需要先成为好友')};
  const member=async(room,id)=>{const m=await one('SELECT * FROM social_members WHERE room_id=? AND profile_id=?',room,id);if(m?.status!=='active')fail(403,'不是该会话成员');return m};
  const roomFor=async(id)=>{const r=await one('SELECT * FROM social_rooms WHERE id=?',str(id,180,'会话'));if(!r)fail(404,'会话不存在');return r};
  const url=new URL(request.url), path=url.pathname.replace(/\/$/,'');
  if(!path.startsWith('/social/'))fail(404,'未知接口');
  if(!['GET','POST'].includes(request.method))fail(405,'不支持该请求');
  // Do not auto-publish username. Initial display name is private until the user enables discovery.
  await run("INSERT OR IGNORE INTO social_profiles(id,owner_id,kind,local_id,name,updated_at) VALUES(?,?,'player','',?,?)",player,owner,'玩家',now);
  await ensurePublicUid(db,player);
  let b={};
  if(request.method==='POST'){
   const raw=await request.text();
   if(raw.length>(path==='/social/profile'?24000:16000))fail(413,'内容过长');
   try{b=JSON.parse(raw)}catch{fail(400,'请求格式错误')}
   if(!b||Array.isArray(b)||typeof b!=='object')fail(400,'请求格式错误');
  }
  if(path==='/social/block'&&request.method==='POST'){
   const target=await profile(str(b.target,180,'身份'));
   if(target.owner_id===owner||typeof b.enabled!=='boolean')fail(400,'屏蔽设置无效');
   if(b.enabled){await db.batch([q('INSERT OR IGNORE INTO be_social_blocks(owner_id,target_owner,created_at) VALUES(?,?,?)',owner,target.owner_id,now),q("UPDATE social_friends SET status='declined',updated_at=? WHERE status='pending' AND ((a IN(SELECT id FROM social_profiles WHERE owner_id=?) AND b IN(SELECT id FROM social_profiles WHERE owner_id=?)) OR (b IN(SELECT id FROM social_profiles WHERE owner_id=?) AND a IN(SELECT id FROM social_profiles WHERE owner_id=?)))",now,owner,target.owner_id,owner,target.owner_id)])}
   else await run('DELETE FROM be_social_blocks WHERE owner_id=? AND target_owner=?',owner,target.owner_id);
   return json({ok:true});
  }
  if(path==='/social/blocks'&&request.method==='GET'){
   const rows=await all("SELECT p.id,p.name,u.uid FROM be_social_blocks b JOIN social_profiles p ON p.owner_id=b.target_owner AND p.kind='player' LEFT JOIN be_public_uids u ON u.profile_id=p.id WHERE b.owner_id=? ORDER BY b.created_at DESC LIMIT 300",owner);
   return json({blocks:rows});
  }
  if(path==='/social/report'&&request.method==='POST'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'举报对象'));
   if(t.owner_id===owner)fail(400,'不能举报自己的身份');
   if(!['harassment','spam','impersonation','inappropriate','other'].includes(b.reason))fail(400,'请选择举报原因');
   const note=str(b.note??'',500,'补充说明',{empty:true});
   let evidence='',messageId=null;
   if(b.message){const m=await one("SELECT s.id,s.body FROM social_messages s JOIN social_members m ON m.room_id=s.room_id WHERE s.id=? AND s.sender=? AND m.profile_id=? AND m.status='active' AND s.sent_at>=m.joined_at",str(b.message,128,'消息编号'),t.id,a.id);if(!m)fail(403,'无权举报该消息');evidence=m.body;messageId=m.id}
   else if(!t.discoverable&&!(await friend(a.id,t.id)))fail(403,'没有可举报的公开档案或好友关系');
   const uid=await ensurePublicUid(db,t.id,true);
   const result=await run("INSERT OR IGNORE INTO be_social_reports(id,reporter_owner,target_owner,target_uid,target_name,reason,note,evidence,message_id,status,created_at) SELECT ?,?,?,?,?,?,?,?,?,'pending',? WHERE NOT EXISTS(SELECT 1 FROM be_social_reports WHERE reporter_owner=? AND target_owner=? AND status='pending' AND reason=? AND COALESCE(message_id,'')=?)",crypto.randomUUID(),owner,t.owner_id,uid,t.name,b.reason,note,evidence,messageId,now,owner,t.owner_id,b.reason,messageId||'');
   return json({ok:true,duplicate:!result.meta.changes});
  }
  if(path.startsWith('/social/home/'))return await homeVisitRoute({request,path,b,url,db,actor,profile,requireFriend,now,isOwnerAllowed});
  if(path==='/social/inbox'||path==='/social/read'){
   await db.prepare('CREATE TABLE IF NOT EXISTS be_social_reads (room_id TEXT NOT NULL, profile_id TEXT NOT NULL, seen_at INTEGER NOT NULL, seen_id TEXT NOT NULL, PRIMARY KEY(room_id,profile_id))').run();
   if(request.method==='GET'&&path==='/social/inbox'){
    const requests=await one("SELECT COUNT(*) n FROM social_friends f JOIN social_profiles p ON p.id=CASE WHEN f.requester=f.a THEN f.b ELSE f.a END JOIN social_profiles sender ON sender.id=f.requester JOIN be_accounts a ON a.id=sender.owner_id JOIN be_licenses l ON l.id=a.license_id WHERE p.owner_id=? AND f.status='pending' AND l.status='active' AND l.social_enabled=1 AND EXISTS(SELECT 1 FROM be_social_consent c WHERE c.account_id=a.id AND c.enabled=1)",owner);
    const invites=await one("SELECT COUNT(*) n FROM social_members m JOIN social_profiles p ON p.id=m.profile_id WHERE p.owner_id=? AND m.status='invited'",owner);
    const homeInvites=await one("SELECT COUNT(*) n FROM home_visit_members m JOIN home_visit_rooms r ON r.id=m.room_id JOIN social_profiles p ON p.id=m.profile_id WHERE p.owner_id=? AND m.status='invited' AND r.expires_at>?",owner,now);
    const unreadRooms=await all("SELECT m.room_id roomId,m.profile_id profileId FROM social_members m JOIN social_profiles p ON p.id=m.profile_id LEFT JOIN be_social_reads b ON b.room_id=m.room_id AND b.profile_id=m.profile_id WHERE p.owner_id=? AND m.status='active' AND EXISTS(SELECT 1 FROM social_messages s WHERE s.room_id=m.room_id AND s.sender!=m.profile_id AND NOT EXISTS(SELECT 1 FROM be_social_blocks k JOIN social_profiles sp ON sp.id=s.sender WHERE (k.owner_id=p.owner_id AND k.target_owner=sp.owner_id) OR (k.target_owner=p.owner_id AND k.owner_id=sp.owner_id)) AND s.sent_at>=m.joined_at AND (b.seen_at IS NULL OR s.sent_at>b.seen_at OR (s.sent_at=b.seen_at AND s.id>b.seen_id))) LIMIT 300",owner);
    return json({friendRequests:requests.n,groupInvites:invites.n,homeInvites:homeInvites.n,unreadRooms,total:requests.n+invites.n+homeInvites.n+unreadRooms.length});
   }
   if(request.method==='POST'&&path==='/social/read'){
    const a=await actor(b.actor),r=await roomFor(b.room),m=await member(r.id,a.id);
    const seen=await one('SELECT id,sent_at FROM social_messages WHERE id=? AND room_id=? AND sent_at>=?',str(b.message,128,'消息编号'),r.id,m.joined_at);
    if(!seen)fail(400,'已读消息不属于当前会话');
    await run('INSERT INTO be_social_reads(room_id,profile_id,seen_at,seen_id) VALUES(?,?,?,?) ON CONFLICT(room_id,profile_id) DO UPDATE SET seen_at=excluded.seen_at,seen_id=excluded.seen_id WHERE excluded.seen_at>be_social_reads.seen_at OR (excluded.seen_at=be_social_reads.seen_at AND excluded.seen_id>be_social_reads.seen_id)',r.id,a.id,seen.sent_at,seen.id);
    return json({ok:true});
   }
   fail(405,'不支持该请求');
  }
  if(request.method==='GET'&&path==='/social/state'){
   const mine=await Promise.all((await all('SELECT p.*,u.uid,d.avatar,d.signature,d.tags FROM social_profiles p LEFT JOIN be_public_uids u ON u.profile_id=p.id LEFT JOIN be_social_details d ON d.profile_id=p.id WHERE p.owner_id=? ORDER BY p.kind,p.name',owner)).map(async x=>({...pub(x),uid:x.uid||await ensurePublicUid(db,x.id,true),localId:x.local_id})));
   const links=await all('SELECT f.*, a.name an,a.kind ak,a.bio ab,b.name bn,b.kind bk,b.bio bb FROM social_friends f JOIN social_profiles a ON a.id=f.a JOIN social_profiles b ON b.id=f.b WHERE (a.owner_id=? OR b.owner_id=?) AND f.status!=\'declined\' AND NOT EXISTS(SELECT 1 FROM be_social_blocks k WHERE (k.owner_id=a.owner_id AND k.target_owner=b.owner_id) OR (k.owner_id=b.owner_id AND k.target_owner=a.owner_id)) ORDER BY f.updated_at DESC LIMIT 300',owner,owner);
   const conversations=await all("SELECT r.*,m.profile_id,m.status,m.joined_at FROM social_members m JOIN social_rooms r ON r.id=m.room_id JOIN social_profiles p ON p.id=m.profile_id WHERE p.owner_id=? AND m.status IN ('active','invited') ORDER BY r.created_at DESC LIMIT 300",owner);
   const rooms=[];
   for(const r of conversations){
    const participants=await all("SELECT p.id,p.kind,p.name,m.status FROM social_members m JOIN social_profiles p ON p.id=m.profile_id WHERE m.room_id=? AND m.status!='left' ORDER BY p.name",r.id);
    rooms.push({id:r.id,kind:r.kind,name:r.name,profileId:r.profile_id,status:r.status,participants});
   }
   return json({mine,links:links.map(f=>({a:{id:f.a,name:f.an,kind:f.ak,bio:f.ab},b:{id:f.b,name:f.bn,kind:f.bk,bio:f.bb},requester:f.requester,status:f.status})),rooms});
  }
  if(request.method==='GET'&&path==='/social/discover'){
   const kind=url.searchParams.get('kind')||'all';if(!['all','player','role'].includes(kind))fail(400,'筛选类型无效');
   const offset=Number(url.searchParams.get('offset')||0);if(!Number.isInteger(offset)||offset<0||offset>10000)fail(400,'分页无效');
   const rows=await all("SELECT p.id,p.kind,p.name,p.bio,p.discoverable,u.uid,d.avatar,d.signature,d.tags FROM social_profiles p JOIN be_public_uids u ON u.profile_id=p.id LEFT JOIN be_social_details d ON d.profile_id=p.id JOIN be_accounts a ON a.id=p.owner_id JOIN be_licenses l ON l.id=a.license_id JOIN be_social_consent c ON c.account_id=a.id WHERE p.discoverable=1 AND p.owner_id!=? AND l.status='active' AND l.social_enabled=1 AND c.enabled=1 AND NOT EXISTS(SELECT 1 FROM be_social_blocks b WHERE (b.owner_id=? AND b.target_owner=p.owner_id) OR (b.target_owner=? AND b.owner_id=p.owner_id)) AND (?='all' OR p.kind=?) ORDER BY p.updated_at DESC,p.id LIMIT 25 OFFSET ?",owner,owner,owner,kind,kind,offset);
   return json({profiles:rows.slice(0,24).map(pub),next:rows.length>24&&offset+24<=10000?offset+24:null});
  }
  if(request.method==='GET'&&path==='/social/search'){
   const term=str(url.searchParams.get('q')??'',64,'UID',{empty:true});
   if(!term)return json({profiles:[]});
   if(!/^\d{8}$/.test(term))fail(400,'请输入对方的8位 UID');
   const rows=await all("SELECT p.*,u.uid,d.avatar,d.signature,d.tags FROM social_profiles p JOIN be_public_uids u ON u.profile_id=p.id LEFT JOIN be_social_details d ON d.profile_id=p.id WHERE u.uid=? AND p.discoverable=1 AND p.owner_id!=? LIMIT 1",term,owner);
   const profiles=[];for(const p of rows){if(!await blocked(p.owner_id)&&(!isOwnerAllowed||await isOwnerAllowed(p.owner_id)))profiles.push(pub(p))}
   return json({profiles});
  }
  if(request.method==='POST'&&path==='/social/profile'){
   const kind=b.kind;
   if(!['player','role'].includes(kind))fail(400,'身份类型无效');
   const localId=kind==='player'?'':str(b.localId,128,'角色编号');
   const name=str(b.name,48,'展示名称'),bio=str(b.bio??'',240,'公开简介',{empty:true});
   if(typeof b.discoverable!=='boolean')fail(400,'公开设置无效');
   let details=null;
   if(Object.hasOwn(b,'details')){
    const d=b.details;if(!d||typeof d!=='object')fail(400,'公开档案无效');
    const avatar=d.avatar??'';if(typeof avatar!=='string'||avatar.length>12000||(avatar&&!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(avatar)))fail(400,'头像须为压缩后的 JPEG 图片');
    const signature=str(d.signature??'',80,'签名',{empty:true});
    if(!Array.isArray(d.tags)||d.tags.length>6)fail(400,'最多6个兴趣标签');
    details={avatar,signature,tags:[...new Set(d.tags.map(t=>str(t,12,'标签')))]};
   }
   const id=kind==='player'?player:'r:'+crypto.randomUUID();
   const old=await one('SELECT id FROM social_profiles WHERE owner_id=? AND kind=? AND local_id=?',owner,kind,localId);
   if(!old&&kind==='role'&&(await one("SELECT COUNT(*) n FROM social_profiles WHERE owner_id=? AND kind='role'",owner)).n>=50)fail(429,'公开身份数量已达上限');
   await run('INSERT INTO social_profiles(id,owner_id,kind,local_id,name,bio,discoverable,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(owner_id,kind,local_id) DO UPDATE SET name=excluded.name,bio=excluded.bio,discoverable=excluded.discoverable,updated_at=excluded.updated_at',id,owner,kind,localId,name,bio,+b.discoverable,now);
   const actual=await one('SELECT id FROM social_profiles WHERE owner_id=? AND kind=? AND local_id=?',owner,kind,localId);
   if(details)await run("INSERT INTO be_social_details(profile_id,avatar,signature,tags) VALUES(?,?,?,?) ON CONFLICT(profile_id) DO UPDATE SET avatar=excluded.avatar,signature=excluded.signature,tags=excluded.tags",actual.id,details.avatar,details.signature,JSON.stringify(details.tags));
   return json({ok:true,uid:await ensurePublicUid(db,actual.id,true)});
  }
  if(request.method==='POST'&&path==='/social/friend'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   await checkPeer(t.id);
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
   if(b.accept)await checkPeer(t.id);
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
   await checkPeer(t.id);await requireFriend(a.id,t.id);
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
   for(const id of targets){await checkPeer(id);await requireFriend(a.id,id)}
   const id='g:'+crypto.randomUUID();
   await db.batch([q("INSERT INTO social_rooms VALUES(?,'group',?,?,?)",id,name,a.id,now),q("INSERT INTO social_members VALUES(?,?,'active',?)",id,a.id,now),...targets.map(t=>q("INSERT INTO social_members VALUES(?,?,'invited',0)",id,t))]);
   return json({id});
  }
  if(request.method==='POST'&&path==='/social/group/respond'){
   const a=await actor(b.actor),r=await roomFor(b.room);
   if(r.kind!=='group'||typeof b.accept!=='boolean')fail(400,'操作无效');
   if(b.accept)await checkPeer(r.creator);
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
  // A paid model call is allowed only after a durable, single-use claim.
  if(path==='/social/auto/claim'||path==='/social/auto/finish'){
   if(request.method!=='POST')fail(405,'不支持该请求');
   const a=await actor(b.actor),r=await roomFor(b.room),m=await member(r.id,a.id);
   if(a.kind!=='role')fail(403,'仅角色身份可自主回复');
   if(r.kind==='dm'){
    const others=await all('SELECT profile_id FROM social_members WHERE room_id=? AND profile_id!=?',r.id,a.id);
    if(others.length!==1)fail(409,'会话异常');
    await checkPeer(others[0].profile_id);await requireFriend(a.id,others[0].profile_id);
   }
   await db.prepare("CREATE TABLE IF NOT EXISTS be_social_auto_claims (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, actor_id TEXT NOT NULL, room_id TEXT NOT NULL, trigger_id TEXT NOT NULL, created_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', UNIQUE(room_id,trigger_id))").run();
   await db.prepare('CREATE INDEX IF NOT EXISTS be_social_auto_owner_time ON be_social_auto_claims(owner_id,created_at)').run();
   if(path==='/social/auto/claim'){
    const trigger=str(b.trigger,128,'触发消息'),latest=await all('SELECT s.id,s.sender,s.sent_at,p.kind FROM social_messages s JOIN social_profiles p ON p.id=s.sender WHERE s.room_id=? AND s.sent_at>=? ORDER BY s.sent_at DESC,s.id DESC LIMIT 4',r.id,m.joined_at);
    const last=latest[0];
    if(!last||last.id!==trigger||last.sender===a.id||now-last.sent_at>600000)return json({claimed:false,reason:'stale'});
    await checkPeer(last.sender);
    if(latest.length===4&&latest.every(x=>x.kind==='role'))return json({claimed:false,reason:'chain_limit'});
    const id=crypto.randomUUID();
    // D1 serializes this conditional INSERT; all devices share the same quota and message claim.
    const claimed=await run("INSERT OR IGNORE INTO be_social_auto_claims(id,owner_id,actor_id,room_id,trigger_id,created_at) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM be_social_auto_claims WHERE owner_id=? AND created_at>?)<20 AND NOT EXISTS(SELECT 1 FROM be_social_auto_claims WHERE owner_id=? AND created_at>?) AND ?=(SELECT id FROM social_messages WHERE room_id=? AND sent_at>=? ORDER BY sent_at DESC,id DESC LIMIT 1) AND EXISTS(SELECT 1 FROM social_members WHERE room_id=? AND profile_id=? AND status='active')",id,owner,a.id,r.id,trigger,now,owner,now-86400000,owner,now-60000,trigger,r.id,m.joined_at,r.id,a.id);
    return json(claimed.meta.changes?{claimed:true,id}:{claimed:false,reason:'limit_or_claimed'});
   }
   const id=str(b.claim,128,'回复许可');
   const claim=await one("SELECT * FROM be_social_auto_claims WHERE id=? AND owner_id=? AND actor_id=? AND room_id=? AND status='pending' AND created_at>?",id,owner,a.id,r.id,now-180000);
   if(!claim)return json({sent:false,reason:'expired'});
   if(b.reply===null){await run("UPDATE be_social_auto_claims SET status='silent' WHERE id=? AND status='pending'",id);return json({sent:false,reason:'silent'})}
   const body=str(b.reply,500,'自主回复');
   const latest=await one('SELECT id,sender FROM social_messages WHERE room_id=? AND sent_at>=? ORDER BY sent_at DESC,id DESC LIMIT 1',r.id,m.joined_at);
   if(!latest||latest.id!==claim.trigger_id){await run("UPDATE be_social_auto_claims SET status='stale' WHERE id=? AND status='pending'",id);return json({sent:false,reason:'stale'})}
   await checkPeer(latest.sender);
   const messageId=crypto.randomUUID(),clientId='auto:'+id;
   // Recheck the last message, membership, active license and unused claim at insert time.
   const result=await db.batch([
    q("INSERT OR IGNORE INTO social_messages(id,room_id,sender,body,sent_at,client_id) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM be_social_auto_claims WHERE id=? AND status='pending') AND ?=(SELECT id FROM social_messages WHERE room_id=? AND sent_at>=? ORDER BY sent_at DESC,id DESC LIMIT 1) AND EXISTS(SELECT 1 FROM social_members WHERE room_id=? AND profile_id=? AND status='active') AND EXISTS(SELECT 1 FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id JOIN be_social_consent c ON c.account_id=a.id WHERE a.id=? AND l.status='active' AND l.social_enabled=1 AND c.enabled=1)",messageId,r.id,a.id,body,now,clientId,id,claim.trigger_id,r.id,m.joined_at,r.id,a.id,owner),
    q("UPDATE be_social_auto_claims SET status='done' WHERE id=? AND status='pending'",id)
   ]);
   return json({sent:!!result[0].meta.changes});
  }
  if(path==='/social/messages'){
   const a=await actor(request.method==='GET'?url.searchParams.get('actor'):b.actor);
   const r=await roomFor(request.method==='GET'?url.searchParams.get('room'):b.room);
   const m=await member(r.id,a.id);
   if(request.method==='GET'){
    const rows=await all('SELECT s.id,s.sender,p.name,p.kind,s.body,s.sent_at FROM social_messages s JOIN social_profiles p ON p.id=s.sender WHERE s.room_id=? AND s.sent_at>=? AND NOT EXISTS(SELECT 1 FROM be_social_blocks b WHERE (b.owner_id=? AND b.target_owner=p.owner_id) OR (b.target_owner=? AND b.owner_id=p.owner_id)) ORDER BY s.sent_at DESC,s.id DESC LIMIT 100',r.id,m.joined_at,owner,owner);
    return json({messages:rows.reverse()});
   }
   if(r.kind==='dm'){
    const others=await all('SELECT profile_id FROM social_members WHERE room_id=? AND profile_id!=?',r.id,a.id);
    if(others.length!==1)fail(409,'会话异常');
    await checkPeer(others[0].profile_id);await requireFriend(a.id,others[0].profile_id);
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
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'Content-Type':'application/json; charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const html=s=>new Response(s,{headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; manifest-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
const username=x=>{const n=typeof x==='string'?x.normalize('NFKC').trim():'';if(!/^[\p{L}\p{M}\p{N}_.-]{1,32}$/u.test(n)||!/[\p{L}\p{N}]/u.test(n))fail(400,'用户名需为 1–32 位字母、数字、汉字或 _.-');return n};
const pass=x=>{if(typeof x!=='string'||x.length<8||x.length>128)fail(400,'密码至少 8 位，无需混合字符');return x};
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
const LEGACY_SESSION_URL='https://be-phone-sync.honeyorchid2.chatgpt.site/session';
async function verifiedLegacyIdentity(proof,fetcher=fetch){
 if(typeof proof!=='string'||!/^\S{1,512}$/.test(proof))fail(400,'旧账号验证凭证无效');
 let response;try{response=await fetcher(LEGACY_SESSION_URL,{method:'GET',headers:{Authorization:'Bearer '+proof},redirect:'error',signal:AbortSignal.timeout(12000)})}catch{fail(503,'旧账号服务暂时不可连接，未绑定任何账号')}
 if(response.status===401||response.status===403)fail(403,'旧账号验证失效，请重新登录旧账号');
 if(!response.ok)fail(503,'旧账号服务暂时不可用');
 const data=await response.json().catch(()=>null);if(!data||typeof data.id!=='string'||!data.id.trim()||data.id.length>128||typeof data.username!=='string')fail(503,'无法验证旧账号身份');
 return {id:data.id,owner:data.owner===true};
}
async function verifiedLegacyId(proof,fetcher=fetch){return (await verifiedLegacyIdentity(proof,fetcher)).id}
async function verifiedLegacyOwner(proof,fetcher=fetch){const identity=await verifiedLegacyIdentity(proof,fetcher);if(!identity.owner)fail(403,'仅旧版管理员账号可开启内测身份');return identity.id}
const playerOrigins=new Set(['https://yujinai.cc.cd','https://yujin200611080045-lang.github.io']);
const origins=(e,path)=>{const set=new Set((e.PHONE_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean));if(['/register','/login','/session','/logout','/password-reset','/health','/account/legacy-link','/account/owner-test','/account/owner-upgrade'].includes(path)||path.startsWith('/social/'))for(const o of playerOrigins)set.add(o);return set};
function cors(r,resp,env){
 const h=new Headers(resp.headers),o=r.headers.get('Origin');
 if(o&&origins(env,new URL(r.url).pathname).has(o)){h.set('Access-Control-Allow-Origin',o);h.set('Vary','Origin');h.set('Access-Control-Allow-Methods','GET, POST, PUT, OPTIONS');h.set('Access-Control-Allow-Headers','Authorization, Content-Type, X-Be-Revision');h.set('Access-Control-Max-Age','600')}
 return new Response(resp.body,{status:resp.status,headers:h});
}
async function handleRequest(req,env){
 const now=Date.now(),db=env.DB,storage=env.SNAPSHOTS,url=new URL(req.url),path=url.pathname;
 if(req.headers.get('Origin')&&req.headers.get('Origin')!==url.origin&&!origins(env,path).has(req.headers.get('Origin')))return json({error:'来源未授权'},403);
 if(req.method==='OPTIONS')return cors(req,new Response(null,{status:204}),env);
 if(!storage&&(path==='/snapshot'||path==='/admin/api/migrate'))return cors(req,json({error:'测试环境尚未启用云存档，禁止迁移或同步'},503),env);
 if((path==='/play'||path==='/play/')&&req.method==='GET')return html(playerTestHtml);
 if(path==='/'&&req.method==='GET')return Response.redirect(url.origin+'/play',302);
 if(path==='/play/manifest.webmanifest'&&req.method==='GET')return new Response(JSON.stringify({id:'/play',name:'小手机 · 联机内测',short_name:'小手机内测',start_url:'/play',scope:'/play',display:'standalone',background_color:'#f5f8f5',theme_color:'#f5f8f5'}),{headers:{'Content-Type':'application/manifest+json; charset=UTF-8','Cache-Control':'public, max-age=3600'}});
 if(path==='/keyboard-test'&&req.method==='GET'){
  if(url.searchParams.get('strict')==='1')return html(keyboardDiagnosticHtml);
  return new Response(keyboardDiagnosticHtml,{headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}});
 }
 if(path==='/admin/native-login'&&req.method==='GET')return html(nativeAdminHtml);
 if(path==='/admin'&&req.method==='GET')return html(adminHtml);
 if(path==='/admin/owner-migration'&&req.method==='GET')return html(migrationAdminHtml);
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
 const communitySchema=async()=>{await db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS be_social_details(profile_id TEXT PRIMARY KEY,avatar TEXT NOT NULL DEFAULT '',signature TEXT NOT NULL DEFAULT '',tags TEXT NOT NULL DEFAULT '[]')"),
  db.prepare('CREATE TABLE IF NOT EXISTS be_social_blocks(owner_id TEXT NOT NULL,target_owner TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(owner_id,target_owner))'),
  db.prepare("CREATE TABLE IF NOT EXISTS be_social_reports(id TEXT PRIMARY KEY,reporter_owner TEXT NOT NULL,target_owner TEXT NOT NULL,target_uid TEXT NOT NULL,target_name TEXT NOT NULL,reason TEXT NOT NULL,note TEXT NOT NULL,evidence TEXT NOT NULL,message_id TEXT,status TEXT NOT NULL,created_at INTEGER NOT NULL,resolved_at INTEGER)"),
  db.prepare('CREATE INDEX IF NOT EXISTS be_social_report_status ON be_social_reports(status,created_at)')
 ]);};
 const socialConsentSchema=()=>db.prepare('CREATE TABLE IF NOT EXISTS be_social_consent (account_id TEXT PRIMARY KEY REFERENCES be_accounts(id), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), updated_at INTEGER NOT NULL)').run();
 const legacyLinkSchema=()=>db.prepare('CREATE TABLE IF NOT EXISTS be_legacy_links (account_id TEXT PRIMARY KEY REFERENCES be_accounts(id), legacy_digest TEXT NOT NULL UNIQUE, linked_at INTEGER NOT NULL)').run();
 const ownerTicketSchema=()=>db.prepare('CREATE TABLE IF NOT EXISTS be_owner_upgrade_tickets (legacy_id TEXT PRIMARY KEY, digest TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL)').run();
 const ownerUpgradeSchema=()=>db.prepare('CREATE TABLE IF NOT EXISTS be_owner_upgrades (account_id TEXT PRIMARY KEY REFERENCES be_accounts(id), legacy_id TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)').run();
 const publicUser=async u=>{await ownerUpgradeSchema();const upgrade=await one('SELECT legacy_id FROM be_owner_upgrades WHERE account_id=?',u.id);return {id:u.id,uid:await ensurePublicUid(db,'p:'+u.id),username:u.username,owner:!!u.owner,revision:u.revision??0,snapshotEnabled:!!storage,...(upgrade?{legacyStorageId:upgrade.legacy_id}: {})}};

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
 const linkFor=activation=>{try{const target=new URL('https://yujin200611080045-lang.github.io/-/be-preview/lab.html');if(target.protocol!=='https:'||target.username||target.password)return undefined;target.hash='activate='+activation;return target.href}catch{return undefined}};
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
  if(path==='/health'&&req.method==='GET')result=json({ok:true,service:'be-authorized-account',version:23,ownerUpgrade:true,ownerMigrationTicket:true,ownerTest:true,communityBasics:true,socialDiscovery:true,publicUid:true,legacyLink:true,inbox:true,autoReply:true,snapshotEnabled:!!storage,staging:true,adminSessionDays:30,adminStandalone:true,reviewStaff:true,playerTest:true});
  else if(path==='/account/owner-upgrade'&&req.method==='POST'){
   await throttle('owner-upgrade');const b=await payload(req,4096),u=username(b.username),password=pass(b.password);
   let legacyId;
   if(b.ticket!==undefined){
    if(typeof b.ticket!=='string'||!/^[a-f0-9]{32}$/.test(b.ticket)||typeof b.legacyId!=='string'||!b.legacyId||b.legacyId.length>128)fail(400,'迁移凭证格式无效');
    await ownerTicketSchema();
    const t=await one('SELECT legacy_id FROM be_owner_upgrade_tickets WHERE digest=? AND legacy_id=? AND expires>?',await codeDigest(env.CODE_SECRET,'owner-migration:'+b.ticket),b.legacyId,now);
    if(!t)fail(403,'迁移凭证无效、过期或不属于此旧账号');
    legacyId=t.legacy_id;
   }else legacyId=await verifiedLegacyOwner(b.proof);
   const hash=await codeDigest(env.CODE_SECRET,'owner-test:'+legacyId),order='INTERNAL-OWNER-TEST-'+hash;
   await limit('owner-upgrade-account',10,600000,hash);await ownerUpgradeSchema();
   let row=await one("SELECT a.*,l.status FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE l.order_no=?",order);
   if(!row){
    const license=crypto.randomUUID(),id=crypto.randomUUID(),salt=randomHex(16),ph=await passwordHash(randomHex(32),salt);
    try{await db.batch([q("INSERT INTO be_licenses(id,order_no,buyer_ref,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)",license,order,'旧管理员账号升级（非购买订单）',now,now),q('INSERT INTO be_accounts(id,license_id,username,password_hash,salt,owner,created_at) VALUES(?,?,?,?,?,0,?)',id,license,'test_'+hash.slice(0,24),ph,salt,now),audit(license,'owner_test_created')])}catch{}
    row=await one("SELECT a.*,l.status FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE l.order_no=?",order);
   }
   if(!row||row.status!=='active')fail(403,'管理员账号升级授权已撤销');
   let link=await one('SELECT legacy_id FROM be_owner_upgrades WHERE account_id=?',row.id);
   if(!link){
    const salt=randomHex(16),ph=await passwordHash(password,salt);
    try{await db.batch([
     q("UPDATE be_accounts SET username=?,password_hash=?,salt=? WHERE id=? AND NOT EXISTS(SELECT 1 FROM be_owner_upgrades WHERE account_id=?)",u,ph,salt,row.id,row.id),
     q('INSERT OR IGNORE INTO be_owner_upgrades(account_id,legacy_id,created_at) VALUES(?,?,?)',row.id,legacyId,now),
     audit(row.license_id,'owner_account_upgraded')
    ])}catch{fail(409,'新用户名已被使用，请选择其他用户名')}
   }
   link=await one('SELECT legacy_id FROM be_owner_upgrades WHERE account_id=?',row.id);
   row=await one("SELECT a.*,l.status FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.id=?",row.id);
   if(link?.legacy_id!==legacyId||row?.status!=='active'||row.username.toLowerCase()!==u.toLowerCase()||!equal(await passwordHash(password,row.salt),row.password_hash))fail(409,'账号已升级，请使用当时设置的用户名与密码重试');
   result=json({...await publicUser(row),token:await issueSession(row.id)});
  }
  else if(path==='/account/owner-test'&&req.method==='POST'){
   await throttle('owner-test');
   const b=await payload(req,4096),legacyId=await verifiedLegacyOwner(b.proof);
   // Stable internal identity, not a migration and never a paid-license bypass for ordinary users.
   const hash=await codeDigest(env.CODE_SECRET,'owner-test:'+legacyId),order='INTERNAL-OWNER-TEST-'+hash;
   await limit('owner-test-account',10,600000,hash);
   let row=await one("SELECT a.id,a.username,l.status FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE l.order_no=?",order);
   if(!row){
    const license=crypto.randomUUID(),id=crypto.randomUUID(),u='test_'+hash.slice(0,24),salt=randomHex(16),ph=await passwordHash(randomHex(32),salt);
    try{await db.batch([
     q("INSERT INTO be_licenses(id,order_no,buyer_ref,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)",license,order,'旧管理员专用联机内测（非购买订单）',now,now),
     q('INSERT INTO be_accounts(id,license_id,username,password_hash,salt,owner,created_at) VALUES(?,?,?,?,?,0,?)',id,license,u,ph,salt,now),
     audit(license,'owner_test_created')
    ])}catch{}
    row=await one("SELECT a.id,a.username,l.status FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE l.order_no=?",order);
   }
   if(!row||row.status!=='active')fail(403,'内测授权未启用或已撤销');
   const token=randomHex(32);
   const issued=await run("INSERT INTO be_sessions(digest,account_id,expires,created_at) SELECT ?,a.id,?,? FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.id=? AND l.status='active'",await digest(token),now+3600000,now,row.id);
   if(!issued.meta.changes)fail(403,'内测授权已撤销');
   result=json({...await publicUser(row),token,expiresAt:now+3600000});
  }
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
   result=json({...await publicUser({id,username:u}),token:await issueSession(id)},201);
  }else if(path==='/login'&&req.method==='POST'){
   await throttle('login');const b=await payload(req),u=username(b.username),p=pass(b.password);await limit('login-account',15,600000,u.toLowerCase());
   const row=await one("SELECT a.*,l.status,COALESCE(s.revision,0) revision FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id LEFT JOIN be_snapshots s ON s.account_id=a.id WHERE a.username=? COLLATE NOCASE",u);
   const hash=await passwordHash(p,row?.salt||'00000000000000000000000000000000');
   if(!row||!equal(hash,row.password_hash)||row.status!=='active')fail(401,'账号、密码或购买授权无效');
   result=json({...await publicUser(row),token:await issueSession(row.id)});
  }else if(path==='/password-reset'&&req.method==='POST'){
   await throttle('reset');const b=await payload(req),h=await codeDigest(env.CODE_SECRET,'reset:'+code(b.code)),p=pass(b.password),a=await one("SELECT a.id FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.reset_digest=? AND a.reset_expires>? AND l.status='active'",h,now);
   if(!a)fail(403,'重置码无效或已过期');
   const salt=randomHex(16),ph=await passwordHash(p,salt);
   const update=await run('UPDATE be_accounts SET password_hash=?,salt=?,reset_digest=NULL,reset_expires=NULL WHERE id=? AND reset_digest=? AND reset_expires>?',ph,salt,a.id,h,now);
   if(!update.meta.changes)fail(409,'重置码已使用');
   await run('DELETE FROM be_sessions WHERE account_id=?',a.id);result=json({ok:true});
  }else if((path==='/admin/api/login'||path==='/admin/native-login')&&req.method==='POST'){
   const native=path==='/admin/native-login';
   if(native){
    if(req.headers.get('Origin')!==url.origin||!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get('Content-Type')||''))fail(403,'登录来源未授权');
   }else adminSameOrigin();
   await throttle('admin-login');const b=native?{token:new URLSearchParams(await rawBody(req,4096)).get('token')}:await payload(req,4096);
   if(typeof b.token!=='string'||!equal(b.token,env.ADMIN_TOKEN))fail(401,'管理员认证失败');
   await db.prepare('CREATE TABLE IF NOT EXISTS be_admin_sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL)').run();
   const token=randomHex(32),previous=adminCookieValue();
   const statements=[q('DELETE FROM be_admin_sessions WHERE expires<=?',now)];
   if(/^[a-f0-9]{64}$/.test(previous))statements.push(q('DELETE FROM be_admin_sessions WHERE digest=?',await adminDigest(previous)));
   statements.push(q('INSERT INTO be_admin_sessions(digest,expires) VALUES(?,?)',await adminDigest(token),now+SESSION_TTL));
   await db.batch(statements);result=adminCookieResponse(token,SESSION_TTL/1000);
   if(native){const h=new Headers(result.headers);h.set('Location','/admin');h.delete('Content-Type');result=new Response(null,{status:303,headers:h})}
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
   if(path==='/admin/api/owner-migration-ticket'&&req.method==='POST'){
    await throttle('admin-owner-migration-ticket');
    const b=await payload(req,4096),legacyId=b.legacyId;
    if(typeof legacyId!=='string'||!legacyId.trim()||legacyId!==legacyId.trim()||legacyId.length>128||/[\x00-\x1f]/.test(legacyId))fail(400,'旧账号编号无效');
    await ownerTicketSchema();
    const ticket=randomHex(16),expires=now+30*60000;
    await run('INSERT INTO be_owner_upgrade_tickets(legacy_id,digest,expires) VALUES(?,?,?) ON CONFLICT(legacy_id) DO UPDATE SET digest=excluded.digest,expires=excluded.expires',legacyId,await codeDigest(env.CODE_SECRET,'owner-migration:'+ticket),expires);
    result=json({ticket,expires});
   }else if(path==='/admin/api/staff'&&req.method==='GET'){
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
   }else if(path==='/admin/api/reports'&&req.method==='GET'){
    await communitySchema();const status=url.searchParams.get('status')||'pending';if(!['pending','dismissed','resolved'].includes(status))fail(400,'举报状态无效');
    const offset=Number(url.searchParams.get('offset')||0);if(!Number.isInteger(offset)||offset<0||offset>10000)fail(400,'分页无效');
    const rows=await all("SELECT r.id,r.target_uid,r.target_name,r.reason,r.note,r.evidence,r.status,r.created_at,r.resolved_at,l.id license_id FROM be_social_reports r JOIN be_accounts a ON a.id=r.target_owner JOIN be_licenses l ON l.id=a.license_id WHERE r.status=? ORDER BY r.created_at DESC,r.id LIMIT 51 OFFSET ?",status,offset);
    result=json({rows:rows.slice(0,50),next:rows.length>50?offset+50:null});
   }else if(path==='/admin/api/reports/action'&&req.method==='POST'){
    await communitySchema();const b=await payload(req,4096);if(!['dismiss','resolve','suspend'].includes(b.action))fail(400,'操作无效');
    const report=await one("SELECT r.id,r.status,a.license_id FROM be_social_reports r JOIN be_accounts a ON a.id=r.target_owner WHERE r.id=?",vtext(b.id,128,'举报编号'));
    if(!report||report.status!=='pending')fail(409,'该举报已处理或不存在');
    const next=b.action==='dismiss'?'dismissed':'resolved';
    const statements=[q("UPDATE be_social_reports SET status=?,resolved_at=? WHERE id=? AND status='pending'",next,now,report.id)];
    if(b.action==='suspend')statements.unshift(q("UPDATE be_licenses SET social_enabled=0,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM be_social_reports WHERE id=? AND status='pending')",now,report.license_id,report.id));
    const changed=await db.batch(statements);if(!changed.at(-1).meta.changes)fail(409,'该举报已处理');
    result=json({ok:true});
   }else if(path==='/admin/api/orders'&&req.method==='GET'){
    const search=(url.searchParams.get('q')||'').slice(0,100),like='%'+search.replace(/[\\%_]/g,m=>'\\'+m)+'%',status=url.searchParams.get('status')||'',offset=Math.max(0,Math.min(1000000,Number(url.searchParams.get('offset'))||0));
    await db.prepare('CREATE TABLE IF NOT EXISTS be_public_uids (profile_id TEXT PRIMARY KEY, uid TEXT NOT NULL UNIQUE)').run();
    await legacyLinkSchema();
    const rows=await all("SELECT l.id,l.order_no,l.buyer_ref,l.status,l.social_enabled,l.created_at,l.updated_at,l.code_expires,a.id account_id,a.username,a.last_login,u.uid,CASE WHEN k.account_id IS NULL THEN 0 ELSE 1 END legacy_linked FROM be_licenses l LEFT JOIN be_accounts a ON a.license_id=l.id LEFT JOIN be_public_uids u ON u.profile_id=('p:'||a.id) LEFT JOIN be_legacy_links k ON k.account_id=a.id WHERE (?='' OR l.status=?) AND (l.order_no LIKE ? ESCAPE '\\' OR l.buyer_ref LIKE ? ESCAPE '\\' OR a.username LIKE ? ESCAPE '\\' OR a.id=? OR u.uid=?) ORDER BY l.created_at DESC,l.id LIMIT 100 OFFSET ?",status,status,like,like,like,search,search,offset);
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
   if(path==='/session'&&req.method==='GET')result=json(await publicUser(u));
   else if(path==='/account/legacy-link'&&req.method==='GET'){await legacyLinkSchema();const link=await one('SELECT linked_at FROM be_legacy_links WHERE account_id=?',u.id);result=json({linked:!!link,linkedAt:link?.linked_at??null})}
   else if(path==='/account/legacy-link'&&req.method==='POST'){
    await limit('legacy-link',5,600000,u.id);await limit('legacy-link-ip',20,600000,ip);const b=await payload(req,4096);const legacyId=await verifiedLegacyId(b.proof);const hash=await codeDigest(env.CODE_SECRET,'legacy-link:'+legacyId);await legacyLinkSchema();
    await run("INSERT OR IGNORE INTO be_legacy_links(account_id,legacy_digest,linked_at) SELECT a.id,?,? FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.id=? AND l.status='active'",hash,now,u.id);
    const link=await one('SELECT legacy_digest,linked_at FROM be_legacy_links WHERE account_id=?',u.id);if(!link||link.legacy_digest!==hash)fail(409,'该旧账号或当前购买账号已绑定其他身份，未覆盖原绑定');
    result=json({linked:true,linkedAt:link.linked_at});
   }
   else if(path==='/logout'&&req.method==='POST'){await run('DELETE FROM be_sessions WHERE digest=?',await digest(bearer(req)));result=json({ok:true})}
   else if(path==='/invite'&&req.method==='POST')fail(403,'请在购买授权管理后台登记订单');
   else if(path==='/social/preferences'){
    await socialConsentSchema();
    if(req.method==='POST'){
     const b=await payload(req,2048);if(typeof b.enabled!=='boolean')fail(400,'联机开关无效');
     if(b.enabled&&!u.social_enabled)fail(403,'管理员已暂停联机权限');
     await limit('social-consent',20,600000,u.id);
     await run('INSERT INTO be_social_consent(account_id,enabled,updated_at) VALUES(?,?,?) ON CONFLICT(account_id) DO UPDATE SET enabled=excluded.enabled,updated_at=excluded.updated_at',u.id,+b.enabled,now);
    }else if(req.method!=='GET')fail(405,'不支持该请求');
    const consent=await one('SELECT enabled FROM be_social_consent WHERE account_id=?',u.id);
    result=json({enabled:!!consent?.enabled,allowed:!!u.social_enabled});
   }
   else if(path.startsWith('/social/')){
    await socialConsentSchema();
    if(!u.social_enabled)fail(403,'联机权限已暂停');
    if(!(await one('SELECT enabled FROM be_social_consent WHERE account_id=?',u.id))?.enabled)fail(403,'联机尚未开启');
    if(path==='/social/search'||path==='/social/friend')await limit('uid-lookup',60,600000,u.id);
    if(path==='/social/discover')await limit('discovery',60,600000,u.id);
    if(path==='/social/report')await limit('community-report',10,86400000,u.id);
    if(path==='/social/block')await limit('community-block',30,600000,u.id);
    await communitySchema();
    result=await socialRoute(req,db,u,{isOwnerAllowed:async id=>!!await one("SELECT 1 FROM be_accounts a JOIN be_licenses l ON a.license_id=l.id JOIN be_social_consent c ON c.account_id=a.id WHERE a.id=? AND l.status='active' AND l.social_enabled=1 AND c.enabled=1",id)});
   }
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
