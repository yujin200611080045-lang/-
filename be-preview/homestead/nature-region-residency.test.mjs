import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./nature.mjs',import.meta.url),'utf8');
test('walking regions are spatially queried and evicted outside a retention margin',()=>{assert.match(source,/releaseRadius=loadRadius\+Math.max\(24,cell\*2\)/);assert.match(source,/regions.get\(i\+':'\+j\)/);assert.match(source,/if\(d>releaseRadius\)releaseRegion\(region\)/);assert.match(source,/resident.add\(region\)/)});
test('region eviction cancels stale async batches and releases only owned instance resources',()=>{assert.match(source,/regionEpoch.set\(region.group,\(regionEpoch.get\(region.group\)\?\?0\)\+1\)/);assert.match(source,/if\(disposed\|\|\(regionEpoch.get\(group\)\?\?0\)!==epoch\)return/);const release=source.slice(source.indexOf('function releaseRegion'),source.indexOf('function applyQuality'));assert.match(release,/prior.filter\(h=>h.mesh!==mesh\)/);assert.match(release,/mesh.removeFromParent\(\);mesh.dispose\(\)/);assert.match(release,/region.built.clear\(\)/);assert.doesNotMatch(release,/geometry.dispose|material.dispose|texture.dispose/)});
