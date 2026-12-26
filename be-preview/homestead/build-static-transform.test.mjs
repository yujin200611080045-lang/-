import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./build-geometry.mjs',import.meta.url),'utf8');
test('opening batches retain independent animation, picking and disposal',()=>{
 assert.match(source,/const pieces=new Map\(\)/);
 assert.match(source,/new THREE\.InstancedMesh\(assets\.box,surface,matrices\.length\)/);
 assert.match(source,/mesh\.userData\.opening=key;\s*group\.add\(mesh\);meshes\.push\(mesh\)/);
 assert.match(source,/for\(const mesh of meshes\)mesh\.dispose\(\)/);
});
test('cached building transforms retain cutaway, moving preview and animated opening updates',()=>{
 assert.match(source,/pivot\.traverse\(node=>\{if\(node!==pivot&&!leaves\?\.includes\(node\)\)cacheLocal\(node\)\}\)/);
 assert.match(source,/root\.add\(cacheLocal\(mesh\)\)/);
 assert.match(source,/mesh\.position\.y=y;mesh\.updateMatrix\(\)/);
 assert.match(source,/anchor\.position\.y=y;anchor\.updateMatrix\(\)/);
 assert.match(source,/root\.rotation\.y=angle;root\.updateMatrix\(\)/);
 assert.match(source,/else pivot\.rotation\.y=progress/);
});

test('ground plaza stays visible above basement in cutaway and rebuilt house receives view',()=>{assert.match(source,/const gradePaving=description\.grade===1&&levelIndex===0&&view\.floor>=1/);assert.match(source,/const roofVisible=stage!==4\|\|gradePaving/);assert.match(source,/state===lastView&&house===lastCutawayHouse/);});

test('Jiangnan facade keeps dedicated courtyard eaves and lattice details',()=>{assert.match(source,/jiangnan&&side\.every\(k=>level\.decks\[k\]\)/);assert.match(source,/jiangnan&&spec\.type==='hip'/);assert.match(source,/jiangnan-courtyard-floor-'\)&&frame==='lattice'/);});

test('Jiangnan roof uses a shared curved mesh with explicit disposal',()=>{assert.match(source,/const jiangnanRoof=/);assert.match(source,/cornerLift=\.075\*\(1-t\)\*\*3/);assert.match(source,/jiangnanRoof\.dispose\(\)/);assert.match(source,/jiangnan\?'jiangnanRoof':'hipRoof'/);});

test('Jiangnan stepped entry parapets only occupy solid wing walls and share roof visibility',()=>{assert.match(source,/for\(const edge of \['h:3,7','h:5,7'\]\)/);assert.match(source,/if\(walls\.get\(edge\)\?\.type!=='wall'\)continue/);assert.match(source,/across\(4,'limestone',edge,base\+\.09/);});

test('paired gate retains live leaf transforms and independent instance groups',()=>{
 assert.match(source,/const group=leaves\?leaves\[leafIndex\]:pivot/);
 assert.match(source,/leaves\[0\]\.rotation\.y=Math\.abs\(progress\);leaves\[1\]\.rotation\.y=-Math\.abs\(progress\)/);
 assert.match(source,/leaves\[1\]\.position\.x=span/);
});
