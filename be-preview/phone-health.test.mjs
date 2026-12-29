import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
const chrome=['/usr/bin/google-chrome','/usr/lib/chromium/chromium'].find(existsSync);
test('Health mobile layout, private calendar and profile switching',{skip:!chrome},()=>{
 const dir=mkdtempSync(tmpdir()+'/health-');
 try{
 const source=readFileSync(new URL('./phone-health.mjs',import.meta.url),'utf8').replaceAll('export function','function');
 writeFileSync(dir+'/index.html',`<!doctype html><meta charset="utf-8"><style>select{color:black!important;background:black!important}main{padding:22px}</style><main></main><script>
 ${source}
 (async()=>{
 const shell=document.querySelector('main'),owner={id:'m',name:'我'},role={id:'r',name:'角色'};
 mountHealth({shell,owner,roles:[role],esc:x=>x,account:'test',current:()=>true,save:(o,k,v)=>o[k]=v,uid:()=>1});
 const root=shell.firstChild.shadowRoot,q=s=>root.querySelector(s);
 function check(ok){if(!ok)throw Error('layout failure')}
 for(const w of [320,390]){
 q('main').style.width=w+'px';
 check(q('main').scrollWidth<=w&&!q('form'));
 q('.tiles button').click();
 q('main').style.width=w+'px';
 check(q('main').scrollWidth<=w&&getComputedStyle(q('select')).color==='rgb(255, 255, 255)');
 q('textarea').value='7 h';q('form').requestSubmit();await Promise.resolve();
 check(q('.tiles b').textContent==='7 h');
 q('nav button:last-child').click();check(!q('.period')&&!q('.tiles b'));
 q('nav button').click();q('.period').click();q('main').style.width=w+'px';
 check(q('main').scrollWidth<=w&&q('[data-role]')&&!q('[data-role]').checked);
 q('header button').click();
 }
 document.title='passed';
 })()
 </script>`);
 const result=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--user-data-dir='+dir+'/profile','--dump-dom','file://'+dir+'/index.html'],{encoding:'utf8',timeout:20000,stdio:['ignore','pipe','pipe']});
 assert.ok(result.includes('<title>passed</title>'));
 }finally{rmSync(dir,{recursive:true,force:true})}
});
