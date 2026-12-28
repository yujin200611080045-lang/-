import test from 'node:test';
import assert from 'node:assert/strict';
import {openPreparedPacket,installPreparedResources} from './prepared-resources.mjs';
test('different or absent avatar cannot provision prepared resources',async()=>{
 assert.equal(await installPreparedResources(null),false);
 assert.equal(await installPreparedResources(new Blob(['different avatar'])),false);
 await assert.rejects(openPreparedPacket(new Blob(['different avatar']),'heart',new ArrayBuffer(376514)),/麻薯素体版本不一致/);
 await assert.rejects(openPreparedPacket(null,'heart',new ArrayBuffer(1)),/不完整/);
});
