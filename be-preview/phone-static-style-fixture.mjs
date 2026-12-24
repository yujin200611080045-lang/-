// Test-only reader for ordered static styles, independent of HTML/CSS file boundaries.
import {readFileSync} from 'node:fs';
export function readLegacyStyles(html){
 const head=html.slice(0,html.indexOf('</head>'));
 return [...head.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link rel="stylesheet" href="\.\/(phone-core-legacy\.css|phone-legacy-layer-\d+\.css)(?:\?[^"]*)?">/g)].map(m=>m[2]?readFileSync(new URL('./'+m[2],import.meta.url),'utf8'):m[1]).join('\n');
}
