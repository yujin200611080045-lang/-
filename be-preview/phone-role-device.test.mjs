import test from 'node:test';
import assert from 'node:assert/strict';
import {readRolePhoneJSON,parseRolePhoneCatalog,mergeRolePhoneCatalog,visibleRolePhoneApps,parseRolePhoneContent,rolePhoneContentMessages,normalizeRolePhoneApps,rolePhoneDesktopLayout,rolePhoneRecordIds,rolePhoneIconKey} from './phone-role-device.mjs';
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
