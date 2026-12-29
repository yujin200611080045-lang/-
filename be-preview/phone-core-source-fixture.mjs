// Test-only source view: actual entry and extracted classic business script.
// Preserve existing source-slicing boundaries, without altering runtime loading.
import {readFileSync} from 'node:fs';
export function readPhoneSource(){
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 const core=readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
 if(!core.trim()||html.includes('id="beCoreScript"')||!html.includes('</body>'))throw Error('unexpected core layout');
 return html.replace('</body>',()=>'<script type="text/plain" id="beCoreScript">'+core+'</script></body>');
}

// Use the real inactive inspector path in isolated request and reply tests.
export function inspectorSource(html){
 const start=html.indexOf('function beInspectStart('),end=html.indexOf('function beInspectMarkup(',start);
 if(start<0||end<=start)throw Error('missing turn inspection functions');
 return 'const beTurnInspectors=new WeakMap();\n'+html.slice(start,end);
}
