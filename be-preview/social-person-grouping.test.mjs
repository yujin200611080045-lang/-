import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedSocialPeerGroups} from './cognitive-archive-view.mjs';
import {prepareSocialCognition} from './phone-social-cognition.mjs';
test('reader groups stable peer IDs while preserving room provenance and private scope',()=>{
 const a={roleId:'r',roomId:'a',peerId:'p',peerName:'旧名',updatedAt:'2026-12-01',revision:0,seen:[],otherProfile:[],memories:[],relationship:{trust:4,affection:null},observations:1};
 const b={...a,roomId:'b',peerName:'新名',updatedAt:'2026-12-02',relationship:{trust:-4,affection:null}};
 const store={version:1,branches:{[JSON.stringify(['r','a','p'])]:a,[JSON.stringify(['r','b','p'])]:b,other:{...a,peerId:'q',peerName:'新名'},foreign:{...a,roleId:'other'},legacy1:{...a,peerId:undefined},legacy2:{...a,peerId:undefined}}};
 const groups=linkedSocialPeerGroups(store,'r'),g=groups.find(x=>x.peerId==='p');
 assert.equal(groups.length,4);assert.equal(g.peerName,'新名');assert.equal(g.rooms.length,2);
 assert.deepEqual(g.rooms.map(x=>x.row.relationship.trust),[-4,4]);
 assert.equal(prepareSocialCognition(store,{roleId:'r',roomId:'a',peerId:'p',triggerId:'t',triggerText:'你好'}).context.relationship.trust,4);
 assert.equal(prepareSocialCognition(store,{roleId:'r',roomId:'b',peerId:'p',triggerId:'t',triggerText:'你好'}).context.relationship.trust,-4);
});
