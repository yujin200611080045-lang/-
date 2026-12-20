import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseCreativeCsv,creativeExport} from './phone-creative.mjs';
test('structured CSV reader preserves quoted commas, quotes and empty final field',()=>assert.deepEqual(parseCreativeCsv('name,value\r\n"a,b","x""y"\r\nz,""'),[['name','value'],['a,b','x"y'],['z','']]));
test('dedicated reader uses text nodes, structured controls and preserves generated HTML sandbox',()=>{
 const src=readFileSync(new URL('./phone-creative.mjs',import.meta.url),'utf8');
 assert.match(src,/n\.textContent=t/);assert.match(src,/beMusicControls/);assert.match(src,/beDocumentPaper/);assert.match(src,/structured\?\[mediaPanel\]:\[frame\]/);assert.match(src,/sandbox','allow-scripts'/);assert.match(src,/URL\.revokeObjectURL\(audioURL\)/);
 const body='# 原文\n<script>内容</script>';
 assert.equal(creativeExport({title:'手稿',media:{kind:'document',document:{format:'md',body}}},'md').data,body);
});
