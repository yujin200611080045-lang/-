import test from 'node:test';
import assert from 'node:assert/strict';
import {readRolePhoneJSON,parseRolePhoneCatalog,mergeRolePhoneCatalog,visibleRolePhoneApps,parseRolePhoneContent,rolePhoneContentMessages,normalizeRolePhoneApps,rolePhoneDesktopLayout,rolePhoneRecordIds,rolePhoneIconKey,rolePhoneContentProtocol} from './phone-role-device.mjs';
test('generated catalog preserves the message app and gates romance commissions',()=>{
 const apps=parseRolePhoneCatalog(JSON.stringify({apps:[{name:'琴谱',kind:'collection',description:'收藏琴谱'},{name:'恋爱委托所',kind:'other',description:'不可绕过条件'}]}));
 assert.equal(apps[0].id,'messages');assert.equal(apps[0].name,'微信');assert.ok(apps.some(a=>a.name==='相册'));
 assert.ok(visibleRolePhoneApps(apps,false).every(a=>a.id!=='commission'));
 assert.equal(visibleRolePhoneApps(apps,true).at(-1).id,'commission');
});
test('app generation appends new entries without repeating saved records',()=>{
 const row={title:'练习',body:'慢速练习'};
 assert.equal(parseRolePhoneContent(JSON.stringify({entries:[row,row]})).length,1);
 assert.equal(parseRolePhoneContent(JSON.stringify({entries:[row]}),[row]).length,0);
 assert.match(rolePhoneContentMessages({name:'琴谱'},{persona:'角色设定',world:'世界书'},[])[1].content,/世界书/);
});

test('prefaced and fenced JSON is recovered without accepting ambiguous or broken output',()=>{
 const raw=JSON.stringify({apps:[{name:'琴谱',kind:'collection',description:'收藏琴谱'}]});
 assert.equal(parseRolePhoneCatalog('好的，以下是结果：\n'+raw+'\n以上。').length,7);
 assert.equal(parseRolePhoneCatalog('<think>分析 {无效}</think>\n'+raw).length,7);
 assert.throws(()=>readRolePhoneJSON(raw+'\n'+raw,'apps'),/唯一有效/);
 assert.throws(()=>readRolePhoneJSON('后续说明','apps'),/唯一有效/);
 assert.throws(()=>readRolePhoneJSON('{"apps":[','apps'),/唯一有效/);
 assert.deepEqual(readRolePhoneJSON('好的\n{"entries":[{"title":"花括号","body":"a { b }"}]}','entries').entries[0].body,'a { b }');
});

test('catalog accepts names-only, Chinese fields and missing descriptions without inventing apps',()=>{
 const apps=parseRolePhoneCatalog(JSON.stringify({apps:['琴谱',{名称:'练琴日程',类型:'日程'},{title:'音乐',type:'music'},{appName:'服装灵感',purpose:'保存设计灵感'},{name:'恋爱委托所'}]}));
 assert.ok(apps.some(a=>a.name==='日历'));assert.ok(apps.some(a=>a.name==='音乐'));assert.ok(apps.some(a=>a.name==='相册'));assert.ok(!apps.some(a=>a.name==='练琴日程'||a.name==='服装灵感'));
 assert.throws(()=>parseRolePhoneCatalog('{"apps":[]}'),/返回 0 项/);
 assert.throws(()=>parseRolePhoneCatalog('{"apps":[{"description":"无名称"}]}'),/description/);
 const merged=mergeRolePhoneCatalog([{id:'app-custom-x',name:'自己的备忘录',kind:'notes',description:'记录',custom:true}],apps);
 assert.ok(merged.some(a=>a.id==='app-custom-x'));assert.equal(merged.filter(a=>a.name==='备忘录').length,1);
});

test('existing screenshot catalog migrates into actual apps without dropping old record IDs',()=>{
 const old=[['航旅与行程','calendar'],['备忘录','notes'],['浏览器','browser'],['众壑殊观·工作台与采购','other'],['音乐','music'],['账单与消费','other'],['近期通讯录消息','other']].map(([name,kind],i)=>({id:'app-'+(i+1),name,kind,description:name}));
 const normalized=normalizeRolePhoneApps(old),layout=rolePhoneDesktopLayout(old,false);
 assert.deepEqual(layout.dock.map(a=>a.name),['电话','短信','微信','浏览器']);
 assert.deepEqual(layout.apps.map(a=>a.name),['备忘录','航旅纵横','音乐','钱包']);
 assert.deepEqual(rolePhoneRecordIds(normalized.find(a=>a.kind==='groups')),['app-chat-groups','app-4','app-7']);
 assert.ok(rolePhoneRecordIds(normalized.find(a=>a.kind==='wallet')).includes('app-6'));
 assert.deepEqual(normalizeRolePhoneApps(normalized),normalized);
 assert.ok(rolePhoneDesktopLayout(old,true).apps.some(a=>a.kind==='commission'));
 assert.ok(rolePhoneContentMessages(normalized.find(a=>a.kind==='groups'),{},[])[0].content.includes('微信内部的群聊'));
 assert.equal(rolePhoneIconKey(layout.dock[0]),'phone');
});

test('SMS native fields normalize to cognitive records and deduplicate',()=>{
 const app={kind:'sms'},rows=[{sender:'航空公司',text:'您的行程已更新'},{发件人:'服务通知',短信内容:'请查阅通知'},{from:'+33 000',message:'Bonjour'}];
 const parsed=parseRolePhoneContent(JSON.stringify({entries:rows}),[],app);
 assert.deepEqual(parsed,[{title:'航空公司',body:'您的行程已更新'},{title:'服务通知',body:'请查阅通知'},{title:'+33 000',body:'Bonjour'}]);
 assert.deepEqual(parseRolePhoneContent(JSON.stringify({messages:rows}),parsed,app),[]);
 assert.deepEqual(parseRolePhoneContent('{"entries":[{"text":"测试短信"}]}',[],app),[{title:'未知发件人',body:'测试短信'}]);
 assert.match(rolePhoneContentProtocol(app),/sender/);
});
test('native record schemas preserve useful app fields instead of demanding literary titles',()=>{
 const fixtures=[
 ['phone',{calls:[{contact:'朋友',direction:'未接',time:'08:30',duration:'0秒'}]},'朋友','未接 · 08:30 · 0秒'],
 ['browser',{searches:[{query:'巴黎天气'}]},'巴黎天气','巴黎天气'],
 ['music',{tracks:[{song:'练习曲',artist:'演奏者'}]},'练习曲','演奏者'],
 ['notes',{notes:[{content:'带上乐谱'}]},'带上乐谱','带上乐谱'],
 ['wallet',{transactions:[{merchant:'咖啡店',amount:5}]},'咖啡店','5'],
 ['shopping',{items:[{product:'围巾',status:'收藏'}]},'围巾','收藏'],
 ['groups',{groups:[{groupName:'工作群',messages:[{speaker:'同事',text:'收到'}]}]},'工作群','同事：收到']
 ];
 for(const [kind,data,title,body] of fixtures)assert.deepEqual(parseRolePhoneContent(JSON.stringify(data),[],{kind}),[{title,body}]);
});
test('empty updates are legitimate but invalid and ambiguous records are not saved',()=>{
 assert.deepEqual(parseRolePhoneContent('{"entries":[]}',[],{kind:'sms'}),[]);
 assert.throws(()=>parseRolePhoneContent('{"entries":[{"sender":"某人"}]}',[],{kind:'sms'}),/没有有效内容/);
 assert.throws(()=>parseRolePhoneContent('{"entries":[],"messages":[]}',[],{kind:'sms'}),/多个记录列表/);
 assert.deepEqual(parseRolePhoneContent('{"entries":[{"title":"旧记录","body":"旧正文"}]}',[],{kind:'sms'}),[{title:'旧记录',body:'旧正文'}]);
});

test('native role-phone views filter real records without fabricating data',async()=>{
 const {rolePhoneView,rolePhoneVisibleRecords}=await import('./phone-role-device.mjs');
 for(const kind of ['sms','phone','browser','notes','calendar','music','shopping','collection','diary','wallet','maps','travel','reading','mail','files'])assert.ok(rolePhoneView({kind}).title);
 const rows=[{title:'朋友',body:'未接',time:'2026-01-01'},{title:'同事',body:'去电',time:'2026-01-02'}];
 assert.deepEqual(rolePhoneVisibleRecords(rows,'phone','未接来电'),[rows[0]]);
 assert.deepEqual(rolePhoneVisibleRecords(rows,'phone','最近通话','同事'),[rows[1]]);
 assert.deepEqual(rolePhoneVisibleRecords(rows,'phone'),[rows[1],rows[0]]);
});

test('role phone appearance has safe independent defaults and preserves selected accessories',async()=>{
 const {normalizeRolePhoneAppearance}=await import('./phone-role-device.mjs');
 assert.deepEqual(normalizeRolePhoneAppearance(null),{caseId:'cream',charmId:'none',wallpaperId:'cream',iconStyle:'paper',wallpaperImage:''});
 assert.equal(normalizeRolePhoneAppearance({caseId:'rose',charmId:'rabbit',wallpaperId:'sage'}).charmId,'rabbit');
 assert.equal(normalizeRolePhoneAppearance({wallpaperImage:'javascript:bad',caseId:'unknown'}).wallpaperImage,'');
});

test('fixed face angles preserve continuous rotation and select nearest equivalent face',async()=>{const {rolePhoneFaceAngle}=await import('./phone-role-device.mjs');assert.equal(rolePhoneFaceAngle(725,'front'),720);assert.equal(rolePhoneFaceAngle(-175,'rear'),-180);assert.equal(rolePhoneFaceAngle(250,'rear'),180)});

import {readFileSync as readDeviceFile,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
const chrome=['/usr/bin/google-chrome','/usr/lib/chromium/chromium'].find(existsSync);
test('preview is inert, full desktop opens browser records and returns without a frame',{skip:!chrome},()=>{
 const dir=mkdtempSync(tmpdir()+'/device-');
 try{
 const source=readDeviceFile(new URL('./phone-role-device.mjs',import.meta.url),'utf8').replaceAll('export ','');
 const css=readDeviceFile(new URL('./phone-role-device.css',import.meta.url),'utf8');
 writeFileSync(dir+'/index.html',`<!doctype html><meta charset="utf-8"><style>#shell{position:fixed;inset:0}${css}</style><div id="shell"></div><script>
 ${source}
 {
 const shell=document.getElementById('shell'),q=s=>shell.querySelector(s);
 const browser={id:'app-browser',kind:'browser',name:'浏览器',description:'搜索与网页浏览历史'};
 let step=0;function check(x){step++;if(!x){document.title='failed step '+step+' viewport '+innerWidth+'x'+innerHeight;throw Error('device layout')}}
 function render(full=false,app=null){
  const root=document.createElement('section');root.className='beRolePhone';shell.replaceChildren(root);
  mountRolePhone(root,{selected:{id:'r'},apps:[browser,{name:'备忘录',kind:'notes',id:'app-notes'}],full,app,entries:[{title:'查看记录',result:'打开的标题',reaction:'原来在这儿',body:'测试内容',time:new Date().toISOString()}],
   enter:()=>render(true),open:()=>render(true,browser),back:()=>render(!!app)});
 }
 render();
 check(q('.rp3Controls').children.length===1&&q('.rp3Screen').inert);
 const preview=q('.rpGlyph');
 check(preview.offsetWidth<=48&&preview.getBoundingClientRect().width<=50);
 q('.rpEnter').click();
 const size=q('.beDock .rpGlyph').getBoundingClientRect().width;
 const expected=Math.min(60,Math.max(44,Math.min(innerWidth*.155,innerHeight*.084)));
 check(Math.abs(size-expected)<1&&Math.abs(q('.beDesktopPage .rpGlyph').getBoundingClientRect().width-expected)<1&&getComputedStyle(q('.beAppName')).fontSize==='12px');
 check(q('.rpFullscreen')&&!q('.rp3Stage'));
 q('[aria-label="浏览器"]').click();
 check(q('.rpNativeApp').offsetWidth===innerWidth&&!q('.rp3Device'));
 q('.rpRow').click();check(q('.rpFullText').textContent==='测试内容'&&q('.rpQuery').textContent==='查看记录'&&q('.rpReadPage h2').textContent==='打开的标题'&&q('.rpReaction p').textContent==='原来在这儿');
 check(!q('.rpHomeIndicator')&&q('.rpRefresh'));
 q('.rpBack').click();check(!q('.rpRows').hidden);
 q('.rpBack').click();check(q('.rpFullscreen.beRolePhoneHome'));
 q('.rpBack').click();check(q('.rpEnter'));
 const phone=document.createElement('section');shell.replaceChildren(phone);
 mountRolePhone(phone,{selected:{},app:{kind:'messages',name:'微信'},full:true,renderSpecial:body=>mountDeviceChats(body,{owner:'甲',threads:[{name:'乙',personId:'peer',messages:[{text:'你好呀。怎么突然学猫叫了',sender:'role',time:Date.now()}]}],groups:[],active:'peer'})});
 check(shell.querySelectorAll('.wxMine').length===2&&q('.rpNavTitle').textContent==='乙'&&!q('.wxText time'));
 document.title='passed';
 }
 </script>`);
 const result=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--window-size=390,844','--user-data-dir='+dir+'/profile','--dump-dom','file://'+dir+'/index.html'],{encoding:'utf8',timeout:20000,stdio:['ignore','pipe','pipe']});
 assert.ok(result.includes('<title>passed</title>'),result.match(/<title>.*?<\/title>/)?.[0]);
 }finally{rmSync(dir,{recursive:true,force:true})}
});

import {deviceSentences} from './phone-role-device.mjs';
test('device bubbles preserve punctuation and explicit breaks',()=>{
 assert.deepEqual(deviceSentences('你好呀\n怎么突然学猫叫了'),['你好呀','怎么突然学猫叫了']);
 assert.deepEqual(deviceSentences('真的吗？！好吧。下次见（？）'),['真的吗？！','好吧。','下次见（？）']);
 assert.deepEqual(deviceSentences('3.14\nhttps://example.com/?x=2'),['3.14','https://example.com/?x=2']);
});

test('device apps use distinct context guidance and retain a longer batch',()=>{
 const prompts=['notes','browser','mail','music','wallet','calendar'].map(kind=>rolePhoneContentMessages({kind},{})[0].content.split('【该APP的输出格式】')[0]);
 assert.equal(new Set(prompts).size,6);
 assert.match(prompts[1],/关键词/);
 assert.match(prompts[4],/退款/);
 const entries=Array.from({length:12},(_,i)=>({title:'记录'+i,text:'内容'+i}));
 assert.equal(parseRolePhoneContent(JSON.stringify({entries}),[],{kind:'notes'}).length,12);
});

import {parseDeviceBatch,isDiscoveryApp} from './phone-role-device.mjs';
test('discovery refresh requires six unique complete pages without changing existing records',()=>{
 const rows=Array.from({length:6},(_,i)=>({query:'搜索'+i,result:'页面'+i,content:'第'+i+'节讲解旋律和伴奏的分层练习。先把右手的旋律单独弹出来，再逐渐加上左手低音，录一遍听听内声部有没有盖住旋律。',reaction:'这句我得再听一遍'}));
 const raw=entries=>JSON.stringify({entries}),app={kind:'browser',name:'浏览器'};
 for(const kind of ['browser','shopping','maps','reading','music','travel']){
  const items=parseDeviceBatch(raw(rows),[],{kind});
  assert.equal(items.length,6);assert.equal(items[0].result,'页面0');assert.equal(items[0].reaction,rows[0].reaction);
  assert.throws(()=>parseDeviceBatch(raw(rows),items,{kind}),/完整新记录/);
  assert.doesNotMatch(rolePhoneContentMessages({kind},{})[0].content,/无新内容返回空数组/);
 }
 assert.ok(isDiscoveryApp({name:'Pinterest',kind:'collection'}));
 for(const last of [rows[0],{...rows[5],reaction:''},{...rows[5],content:'只有标题'}])assert.throws(()=>parseDeviceBatch(raw([...rows.slice(0,5),last]),[],app),/只有5条/);
 assert.deepEqual(parseDeviceBatch(raw([]),[],{kind:'sms'}),[]);
});
