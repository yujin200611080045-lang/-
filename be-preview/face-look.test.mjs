import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFace, normalizeEye, eyeDefaults, eyeShapeScale} from './face-look.mjs';
import {normalizeLook} from './avatar-look.mjs';
test('legacy save retains original face and independent sides',()=>{
 const f=normalizeFace();assert.equal(f.left.style,'original');assert.equal(f.right.style,'original');f.left.iris='#abcdef';assert.equal(f.right.iris,eyeDefaults.iris);
 const old=normalizeLook({});assert.deepEqual(old.mochiFace,normalizeFace());
});
test('face options roundtrip and clamps malicious values',()=>{
 const id='face:'+ 'a'.repeat(64);
 const f=normalizeFace({left:{style:'local',irisFile:id,nuanceFile:id,localTint:'on',cropX:.9,cropW:1,tilt:100,pupilX:-3},right:{style:'jelly',pupilShape:'heart',iris:'#aabbcc'},brow:{thickness:99},cheek:{opacity:-1}});
 assert.equal(f.left.irisFile,id);assert.equal(f.left.nuanceFile,id);assert.equal(f.left.localTint,'on');assert.ok(f.left.cropW<=.101);assert.equal(f.left.tilt,10);assert.equal(f.left.pupilX,-.22);assert.equal(f.right.pupilShape,'heart');assert.equal(f.brow.thickness,1.6);assert.equal(f.cheek.opacity,0);assert.deepEqual(normalizeFace(JSON.parse(JSON.stringify(f))),f);
 assert.equal(normalizeEye({style:'local',irisFile:'data:image/png;base64,abc'}).style,'original');
});

test('compact eye is a separately saved open shape and does not alter existing silhouettes',()=>{
 const round=normalizeEye({style:'jelly',shape:'round'}),short=normalizeEye({style:'jelly',shape:'compact'});
 assert.deepEqual(eyeShapeScale(round),{x:1,y:1});assert.deepEqual(eyeShapeScale(short),{x:1.04,y:.74});
 assert.equal(normalizeFace({left:short,right:round}).left.shape,'compact');assert.equal(normalizeFace({left:short,right:round}).right.shape,'round');
 assert.deepEqual(eyeShapeScale(normalizeEye({shape:'compact'})),{x:1,y:1});
});
