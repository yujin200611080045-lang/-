import test from 'node:test';import assert from 'node:assert/strict';
import {interactionIntent,spontaneousIntent} from './interaction-intent.mjs';
import {pairSpec,photoPoses,pairActions} from './pair-catalog.mjs';
const role=(state={},together=false)=>({state,together});
const rows=(...values)=>values.map(([label,value])=>({label,value}));
test('ordinary activities do not require relationship scores, but respect current wishes',()=>{
 for(const action of ['一起拍照','肩并肩比耶','单手托脸','挥手','并肩散步'])assert.equal(interactionIntent(role(),'visit',action).accept,true,action);
 assert.equal(interactionIntent(role({motivation:[{text:'需要独处'}]}),'visit','肩并肩比耶').code,'alone');
 assert.equal(interactionIntent(role({mood:rows(['疲劳',90])}),'visit','一起蹦跳').code,'fatigue');
 assert.equal(interactionIntent(role({personality:[{text:'喜欢互动和来访'}]}),'visit','肩并肩比耶').accept,true);
});
test('one numerical axis or relationship status does not grant intimate consent',()=>{
 assert.equal(interactionIntent(role({relationships:rows(['好感',98])}),'visit','拥抱').accept,false);
 assert.equal(interactionIntent(role({personality:[{text:'不喜欢拥抱'}]},true),'visit','背后拥抱').code,'boundary');
 const r=role({relationships:rows(['好感',75],['信任',80],['熟悉程度',70],['依恋',65]),motivation:rows(['亲近',65])});
 assert.equal(interactionIntent(r,'visit','面对面拥抱').accept,true);r.state.personality=[{text:'不愿摸头'}];
 assert.equal(interactionIntent(r,'visit','摸头').code,'boundary');assert.equal(interactionIntent(r,'visit','牵手').accept,true);
});
test('autonomous suggestions use actual state rather than random relationship rewards',()=>{
 assert.equal(spontaneousIntent(role()),null);assert.equal(spontaneousIntent(role({mood:rows(['疲惫',80])})),'并肩坐在草地上');assert.equal(spontaneousIntent(role({motivation:[{label:'陪伴',value:95},{text:'需要独处'}]})),null);
});
test('all seven distinct actions map to a full-body motion spec, with old aliases retained',()=>{
 assert.equal(new Set(photoPoses).size,7);assert.equal(new Set(photoPoses.map(n=>pairSpec(n).motion)).size,7);assert.equal(pairSpec('拥抱').name,'面对面拥抱');assert.ok(pairActions.includes('并肩散步'));
});
