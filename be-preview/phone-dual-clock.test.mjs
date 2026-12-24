import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dualClockFields,dualClockMarkup,paintDualClock,normalizeDualClock} from './phone-dual-clock.mjs';
import {widgets,desktopSpan,normalizeDesktop,editDesktopPreset,restoreDesktopPreset} from './phone-desktop.mjs';
const context={now:new Date('2026-12-15T16:30:00Z'),deviceZone:'America/Los_Angeles',roles:[{id:'a',name:'阿白',timeZone:'Asia/Shanghai'},{id:'b',name:'阿墨',timeZone:'Europe/London'}],activeRoleId:'a'};
test('same instant correctly crosses midnight and calendar day',()=>{
 const {own,other}=dualClockFields({},context);
 assert.equal(own.time,'08:30');assert.equal(own.date,'12月15日 周二');
 assert.equal(other.time,'00:30');assert.equal(other.date,'12月16日 周三');
});
test('follows selected role or current role, not assumed city',()=>{
 assert.equal(dualClockFields({roleId:'b'},context).other.time,'16:30');
 assert.equal(dualClockFields({}, {...context,activeRoleId:'b'}).other.name,'阿墨');
 assert.equal(dualClockFields({}, {...context,activeRoleId:'missing'}).other.name,'阿白');
});
test('device and role daylight saving are computed by Intl and midnight stays 00:00',()=>{
 const summer=dualClockFields({}, {...context,now:new Date('2026-07-01T07:00:00Z')});
 assert.equal(summer.own.time,'00:00');
 assert.equal(summer.other.time,'15:00');
});
test('unset or incorrect role zone follows device explicitly; removed roles do not show a fake time',()=>{
 for(const timeZone of ['',undefined,'Invalid/Zone']){
  const f=dualClockFields({}, {...context,roles:[{id:'a',name:'阿白',timeZone}]});
  assert.equal(f.other.time,f.own.time);assert.equal(f.other.date,'跟随本机时区');
 }
 assert.equal(dualClockFields({roleId:'removed'},context).other.time,'--:--');
 assert.equal(dualClockFields({}, {...context,roles:[]}).other.date,'请选择角色');
 assert.deepEqual(normalizeDualClock({roleId:123}),{roleId:''});
});
test('escapes role names and generates non-interactive library preview',()=>{
 const ctx={...context,roles:[{id:'a',name:'<img src=x onerror="bad">',timeZone:'UTC'}]};
 const markup=dualClockMarkup({},ctx);
 assert.ok(!markup.includes('<img src=x'));
 assert.match(markup,/&lt;img/);
 assert.match(markup,/data-desktop-item="dualclock"/);
 assert.doesNotMatch(dualClockMarkup({}, {...ctx,preview:true}),/data-desktop-item|tabindex/);
});
test('minute refresh updates just clock fields',()=>{
 const nodes={};
 const side=key=>({title:'',querySelector:selector=>nodes[key+selector]??=({textContent:''})});
 const sides={own:side('own'),other:side('other')};
 const root={querySelector:selector=>sides[selector.match(/"(.*?)"/)[1]]};
 paintDualClock(root,{},context);
 assert.equal(nodes['other[data-dual-clock-field="time"]'].textContent,'00:30');
 paintDualClock(root,{}, {...context,now:new Date('2026-12-15T16:31:00Z')});
 assert.equal(nodes['other[data-dual-clock-field="time"]'].textContent,'00:31');
});
test('registered 4x2 widget, opt-in and persisted across preset switches',()=>{
 assert.ok(widgets.some(w=>w.id==='dualclock'));
 assert.deepEqual(desktopSpan('dualclock'),[4,2]);
 assert.ok(!normalizeDesktop({}).pages.flat().includes('dualclock'));
 const desktop=normalizeDesktop({pages:[['dualclock']],dualClock:{roleId:'b'}});
 assert.ok(desktop.pages[0].includes('dualclock'));
 const state=editDesktopPreset(undefined,'create',{id:'d',name:'双城',desktop,wallpaper:''});
 const restored=restoreDesktopPreset(state,'d',normalizeDesktop({}));
 assert.equal(restored.desktop.dualClock.roleId,'b');
 assert.ok(restored.desktop.pages[0].includes('dualclock'));
});
test('production HTML integrates library, editor and existing minute timer',()=>{
 const html=readPhoneSource();
 const tick=html.slice(html.indexOf('function beHomeClock()'),html.indexOf('function beScheduleHomeClock()'));
 assert.match(tick,/paintDualClock/);
 assert.ok(tick.indexOf('paintDualClock')<tick.indexOf('if(!t||!d)return'));
 assert.match(html,/dualclock:window\.__beDesktop\.dualClockMarkup/);
 assert.match(html,/data-dual-clock-config/);assert.match(html,/t.onclick=beDualClockEditor/);
 assert.match(html,/dualClock:normalizeDualClock\(\{roleId:select.value\}\)/);
});
