import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import * as desktop from './phone-desktop.mjs';
import {normalizeFloatingProfile,floatingProfileMarkup} from './phone-floating-profile.mjs';
import {todoAppearance,todoFonts} from './phone-todo-state.mjs';
import {courseAppearance,courseFonts} from './phone-courses.mjs';
test('shared font selection includes bundled English script and other distinct styles, accepts old IDs and rejects injection',()=>{
 assert.ok(Object.keys(desktop.widgetFonts).length>=14);
 for(const key of ['script','caveat','cormorant','bodoni','dmmono','jost','nunito','kai']){
  assert.equal(desktop.normalizeWidgetFont(key),key);
  assert.equal(desktop.widgetFontFamily(key),'var(--be-wfont-'+key+')');
  assert.ok(Object.hasOwn(todoFonts,key));assert.ok(Object.hasOwn(courseFonts,key));
 }
 assert.equal(desktop.normalizeWidgetFont('x;display:none'),'serif');
 assert.equal(desktop.normalizeWidgetFont('monospace'),'monospace');
 const css=readFileSync(new URL('./phone-widget-fonts.css',import.meta.url),'utf8');
 assert.match(css,/Snell Roundhand/);assert.match(css,/Be Caveat/);
 for(const asset of css.matchAll(/url\("\.\/([^"]+)"\)/g))assert.ok(existsSync(new URL('./'+asset[1],import.meta.url)),asset[1]);
 assert.ok(existsSync(new URL('./fonts/widget/LICENSES.txt',import.meta.url)));
});
test('all user text widgets retain chosen fonts and independent title/signature fonts through presets',()=>{
 const state=desktop.normalizeDesktop({pages:[['portraitfade','floatingprofile-a','lyric-a','strip-a','todo','courses']],portraitAppearance:{portraitfade:{titleFont:'script',subtitleFont:'bodoni'}},floatingProfiles:{'floatingprofile-a':{nameFont:'script',signatureFont:'dmmono'}},lyricWidgets:{'lyric-a':{font:'cormorant'}},strips:{'strip-a':{font:'jost'}},todoAppearance:{font:'nunito'},courseAppearance:{font:'caveat'},noteFont:'kai'});
 assert.equal(state.portraitAppearance.portraitfade.titleFont,'script');
 assert.equal(state.portraitAppearance.portraitfade.subtitleFont,'bodoni');
 assert.equal(state.floatingProfiles['floatingprofile-a'].nameFont,'script');
 assert.equal(state.floatingProfiles['floatingprofile-a'].signatureFont,'dmmono');
 assert.equal(state.lyricWidgets['lyric-a'].font,'cormorant');
 assert.equal(state.strips['strip-a'].font,'jost');
 assert.equal(state.todoAppearance.font,'nunito');assert.equal(state.courseAppearance.font,'caveat');
 assert.equal(state.noteFont,'kai');
 assert.match(desktop.lyricWidgetMarkup({font:'script'}),/--lyric-font:var\(--be-wfont-script\)/);
 assert.match(floatingProfileMarkup({nameFont:'caveat'}),/--fp-name-font:var\(--be-wfont-caveat\)/);
 const preset=desktop.editDesktopPreset(undefined,'create',{id:'p',name:'字体',desktop:state,wallpaper:''});
 assert.deepEqual(desktop.restoreDesktopPreset(preset,'p',desktop.normalizeDesktop({})).desktop,state);
 assert.equal(normalizeFloatingProfile({nameFont:'x'}).nameFont,'serif');assert.equal(todoAppearance({font:'x'}).font,'serif');assert.equal(courseAppearance({font:'x'}).font,'system');
});
