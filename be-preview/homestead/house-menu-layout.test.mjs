import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('house actions use safe insets, no conflicting transform, and 44px targets',()=>{
 const css=read('./build.css'),island=read('./island.css');
 const panel=css.match(/#shell \.beIsland \.beHouseActions\{([^}]+)\}/)?.[1];
 assert.ok(panel);
 for(const token of ['left:var(--hud-left,10px)','right:var(--hud-right,10px)','margin-inline:auto','transform:none','box-sizing:border-box','overflow:auto','pointer-events:auto'])assert.ok(panel.includes(token),token);
 assert.doesNotMatch(island,/#shell\[data-island-layout="landscape"\] \.beIsland \.beHouseActions\{/);
 const button=css.match(/#shell \.beIsland \.beHouseActions button\{([^}]+)\}/)?.[1];
 assert.ok(button.includes('min-height:44px')&&button.includes('min-width:44px'));
 assert.match(read('./build-interactions.mjs'),/data-house-decorate[^\n]*装修/);
 assert.match(read('./build-interactions.mjs'),/decorate\(house,selected\)/);
});
