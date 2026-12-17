import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRolePhoneCatalog,visibleRolePhoneApps,parseRolePhoneContent,rolePhoneContentMessages} from './phone-role-device.mjs';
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
