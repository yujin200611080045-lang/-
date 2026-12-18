import test from 'node:test';
import assert from 'node:assert/strict';
import {creativeFollowup} from './phone-creative.mjs';
import {parseHereCreative} from './phone-offstage.mjs';
test('independent sequel and edition metadata',()=>{const original={id:'a',title:'谜题',progress:{step:4}};const next=creativeFollowup(original,'sequel');assert.equal(next.chapter,2);assert.equal(next.seriesId,'a');assert.equal(next.progress,undefined);assert.equal(original.progress.step,4);const edition=creativeFollowup({...next,id:'b'},'edition');assert.equal(edition.chapter,2);assert.equal(edition.edition,2);assert.equal(edition.parentWorkId,'b');});
test('explicit followup requires id and brief',()=>{assert.equal(parseHereCreative({action:'sequel',brief:'下一篇'}),null);assert.deepEqual(parseHereCreative({action:'edition',id:'a',brief:'新版本'}),{action:'edition',id:'a',brief:'新版本'});});
