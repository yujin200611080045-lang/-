import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasZoomLimit,atlasScaleMeters,islandCameraLimits} from './island-view-scale.mjs';
import {atlasTransform,atlasHit,atlasScreen,zoomAtlas} from './island-atlas.mjs';
test('expanded atlas retains physical maximum zoom precision and anchored pinch',()=>{const a=atlasTransform(390,844,atlasZoomLimit(133),{x:0,z:0},133),b=atlasTransform(390,844,atlasZoomLimit(266),{x:0,z:0},266);assert.equal(a.scale,b.scale);const p={x:210,z:-120};const v=atlasTransform(390,844,2,p,266);const xy=atlasScreen(p,v);assert.deepEqual(atlasHit(...xy,v),p);const z=zoomAtlas(v,100,...xy);assert.equal(z.zoom,24);assert.deepEqual(atlasHit(...xy,z),p);assert.equal(atlasScaleMeters(266,1),50)});
test('camera far plane and height cap follow expanded terrain, legacy stays unchanged',()=>{assert.deepEqual(islandCameraLimits({experimental:true}),{far:1500,maxFocusHeight:60});assert.deepEqual(islandCameraLimits({experimental:true,horizontal:2,vertical:1.25}),{far:3000,maxFocusHeight:75});assert.deepEqual(islandCameraLimits({}),{far:1100,maxFocusHeight:14})});
