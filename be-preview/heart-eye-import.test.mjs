import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {readHeartZip,heartCrops} from './heart-eye-import.mjs';
const names=['heart eye.png','heart mask .png','eye mask.png','all texture.png'];
const png=Buffer.from([137,80,78,71,13,10,26,10,1,2,3,4]);
function crc32(bytes){let c=~0;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=c>>>1^(-(c&1)&0xedb88320)}return (~c)>>>0}
function zip(names,method=8,bad=false){let offset=0;const local=[],central=[];for(const name of names){const n=Buffer.from('folder/'+name),data=method===8?deflateRawSync(png):png;const crc=crc32(png)^(bad?1:0),a=Buffer.alloc(30),b=Buffer.alloc(46);a.writeUInt32LE(0x04034b50);a.writeUInt16LE(method,8);a.writeUInt32LE(crc>>>0,14);a.writeUInt32LE(data.length,18);a.writeUInt32LE(png.length,22);a.writeUInt16LE(n.length,26);b.writeUInt32LE(0x02014b50);b.writeUInt16LE(method,10);b.writeUInt32LE(crc>>>0,16);b.writeUInt32LE(data.length,20);b.writeUInt32LE(png.length,24);b.writeUInt16LE(n.length,28);b.writeUInt32LE(offset,42);local.push(a,n,data);central.push(b,n);offset+=a.length+n.length+data.length}const dir=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(names.length,8);end.writeUInt16LE(names.length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);return new Blob([...local,dir,end])}
test('heart ZIP accepts exact required files and stored/deflate entries',async()=>{for(const method of [0,8]){const z=await readHeartZip(zip(names,method));assert.deepEqual([...z.keys()],names);assert.deepEqual(Buffer.from(await z.get('heart eye.png').arrayBuffer()),png)}assert.equal(heartCrops.left[2],heartCrops.right[2])});
test('heart ZIP rejects incomplete, duplicate, damaged and non-ZIP input',async()=>{for(const f of [zip(names.slice(0,3)),zip([...names,names[0]]),zip(names,0,true),new Blob(['not a zip'])])await assert.rejects(readHeartZip(f))});
