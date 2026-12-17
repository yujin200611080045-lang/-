import test from 'node:test';
import assert from 'node:assert/strict';
import {readRolePhoneJSON,parseRolePhoneCatalog,mergeRolePhoneCatalog,visibleRolePhoneApps,parseRolePhoneContent,rolePhoneContentMessages} from './phone-role-device.mjs';
test('generated catalog preserves the message app and gates romance commissions',()=>{
 const apps=parseRolePhoneCatalog(JSON.stringify({apps:[{name:'琴谱',kind:'collection',description:'收藏琴谱'},{name:'恋爱委托所',kind:'other',description:'不可绕过条件'}]}));
 assert.equal(apps.length,2);assert.equal(apps[0].id,'messages');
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
 assert.equal(parseRolePhoneCatalog('好的，以下是结果：\n'+raw+'\n以上。').length,2);
 assert.equal(parseRolePhoneCatalog('<think>分析 {无效}</think>\n'+raw).length,2);
 assert.throws(()=>readRolePhoneJSON(raw+'\n'+raw,'apps'),/唯一有效/);
 assert.throws(()=>readRolePhoneJSON('后续说明','apps'),/唯一有效/);
 assert.throws(()=>readRolePhoneJSON('{"apps":[','apps'),/唯一有效/);
 assert.deepEqual(readRolePhoneJSON('好的\n{"entries":[{"title":"花括号","body":"a { b }"}]}','entries').entries[0].body,'a { b }');
});

test('catalog accepts names-only, Chinese fields and missing descriptions without inventing apps',()=>{
 const apps=parseRolePhoneCatalog(JSON.stringify({apps:['琴谱',{名称:'练琴日程',类型:'日程'},{title:'音乐',type:'music'},{appName:'服装灵感',purpose:'保存设计灵感'},{name:'恋爱委托所'}]}));
 assert.deepEqual(apps.map(a=>a.name),['消息','琴谱','练琴日程','音乐','服装灵感']);
 assert.equal(apps[2].kind,'calendar');assert.equal(apps[4].description,'保存设计灵感');
 assert.throws(()=>parseRolePhoneCatalog('{"apps":[]}'),/返回 0 项/);
 assert.throws(()=>parseRolePhoneCatalog('{"apps":[{"description":"无名称"}]}'),/description/);
 const merged=mergeRolePhoneCatalog([{id:'app-custom-x',name:'自己的备忘录',kind:'notes',description:'记录',custom:true}],apps);
 assert.equal(merged[1].id,'app-custom-x');assert.equal(merged.length,6);
});
