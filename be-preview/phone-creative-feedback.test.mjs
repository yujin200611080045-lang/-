import test from 'node:test';
import assert from 'node:assert/strict';
import {creativeDocument} from './phone-creative.mjs';
test('untrusted works receive only the progress bridge, not the native feedback capability',()=>{const html=creativeDocument('<p>test</p>','test-token');assert.match(html,/load:\(\)=>call\("load"\)/);assert.match(html,/save:v=>call\("save",v\)/);assert.doesNotMatch(html,/feedback:/);assert.match(html,/connect-src 'none'/);});
