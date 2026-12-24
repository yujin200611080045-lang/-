import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {posix as p} from 'node:path';
const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'});
const files=git('ls-files','-z').split('\0').filter(Boolean).filter(x=>/\.(mjs|js|ts|tsx|jsx|cjs|css|html|py|sh|yml|yaml)$/.test(x)&&!/(^|\/)(vendor|park-vendor|homestead-baseline-567|node_modules|dist|fonts)\//.test(x)&&!x.includes('.min.')&&existsSync(root+'/'+x));
const known=new Set(files),groups={},modules=[],globals={};
for(const path of files){
 const full=root+'/'+path,bytes=statSync(full).size,s=readFileSync(full,'utf8'),group=path.startsWith('be-preview/homestead/')?'be-preview/homestead':path.split('/')[0];
 const g=groups[group]??={files:0,bytes:0,tests:0};g.files++;g.bytes+=bytes;if(/\.test\./.test(path))g.tests++;
 const refs=new Set();
 for(const m of s.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*|\bsrc\s*=\s*|\bhref\s*=\s*|\bnew URL\(\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g)){
  const target=p.normalize(p.join(p.dirname(path),m[1].split(/[?#]/)[0]));if(known.has(target))refs.add(target);
 }
 const interfaces=[...new Set([...s.matchAll(/\bwindow\.(__be\w+)/g)].map(m=>m[1]))].sort();
 for(const name of interfaces)(globals[name]??=[]).push(path);
 modules.push({path,bytes,lines:s.split('\n').length,relativeDependencies:[...refs].sort(),globalInterfaces:interfaces});
}
const report={schema:1,head:git('rev-parse','HEAD').trim(),groups,files:modules.length,bytes:modules.reduce((n,m)=>n+m.bytes,0),modules,globalInterfaces:globals,limitations:'Lexical scan of tracked working-tree files; may include comments or miss computed imports and runtime dependencies.'};
console.log(JSON.stringify(report,null,2));
