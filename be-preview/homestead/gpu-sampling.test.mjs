import test from 'node:test';
import assert from 'node:assert/strict';
import {createRenderProfiler} from './render-profiler.mjs';
import {readFileSync} from 'node:fs';
function fake(){const events=[],ext={TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2};let id=0;const gl={getExtension:n=>n==='EXT_disjoint_timer_query_webgl2'?ext:null,getParameter:()=>false,createQuery:()=>++id,beginQuery:(_,q)=>events.push(['begin',q]),endQuery:()=>events.push(['end']),deleteQuery:q=>events.push(['delete',q]),getQueryParameter:()=>false};return {events,profiler:createRenderProfiler({getContext:()=>gl},true)}}
test('GPU timer does not nest and dispose releases both active and pending queries',()=>{const {events,profiler}=fake();profiler.beginGPU();profiler.beginGPU();profiler.endGPU();profiler.beginGPU();profiler.dispose();assert.deepEqual(events,[['begin',1],['end'],['begin',2],['end'],['delete',2],['delete',1]])});
test('reset closes an outstanding GPU timer',()=>{const {events,profiler}=fake();profiler.beginGPU();profiler.reset();assert.deepEqual(events,[['begin',1],['end'],['delete',1]])});
test('GPU timer excludes diagnostic resource audit and records shadow refreshes',()=>{const s=readFileSync(new URL('./scene.mjs',import.meta.url),'utf8');assert.match(s,/profiler\?\.beginGPU\(\);\s*try\{measure\("renderSubmit",\(\)=>renderer.render\(scene,camera.camera\)\)\}finally\{profiler\?\.endGPU\(\)\}/);assert.match(s,/profiler\?\.record\("shadowRefresh",Number\(shadowRefresh\)\)/)});
