import test from 'node:test';
import assert from 'node:assert/strict';
import {pageLayoutFor,applyPageLayout} from './phone-page-layout.mjs';
test('independent apps and future routes get an edge-to-edge canvas by default',()=>{
 for(const route of ['home','inspectphone','social','chat','groupchat','homestead','music','reading','couplespace','chatsettings','offlinechat','offlinesettings','roleprofile','mymoments','wallet','cognitivehub','newApp'])assert.equal(pageLayoutFor(route),'canvas',route);
});
test('legacy forms and login retain their original protected content layout',()=>{
 for(const route of ['login','error','settings','cards','masks','presets','research','diary','linkedphone','schedule','beautify','offline','offlinejournal','health'])assert.equal(pageLayoutFor(route),'content',route);
});
test('navigation resets layout independently of previously mounted content',()=>{
 const shell={dataset:{}};
 for(const [v,layout] of [['music','canvas'],['settings','content'],['home','canvas'],['login','content']]){
  applyPageLayout(shell,v);assert.equal(shell.dataset.bePageLayout,layout)
 }
});
