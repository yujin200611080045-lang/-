// Each logical message may include a timestamp and several top-level nodes.
// Reuse exact matches, preserving images, focus and contrast attributes.
const cache=new WeakMap();
export function patchChatRows(container,parts){
 const previous=cache.get(container)??[];
 if(previous.length===parts.length&&previous.every((g,i)=>g.html===parts[i]))return false;
 const byMarkup=new Map();
 for(const group of previous){
  const bucket=byMarkup.get(group.html)??[];
  bucket.push(group);byMarkup.set(group.html,bucket);
 }
 const next=parts.map(html=>{
  const old=byMarkup.get(html)?.shift();
  if(old)return old;
  const template=container.ownerDocument.createElement('template');
  template.innerHTML=html;
  return {html,nodes:[...template.content.childNodes]};
 });
 // If the container was initialized by other code, do not retain unknown nodes.
 const keep=new Set(next.flatMap(g=>g.nodes));
 for(const node of [...container.childNodes])if(!keep.has(node))node.remove();
 let cursor=container.firstChild;
 for(const {nodes} of next)for(const node of nodes){
  if(node===cursor)cursor=cursor.nextSibling;
  else container.insertBefore(node,cursor);
 }
 cache.set(container,next);
 return true;
}

// Scope this memo to a mounted transcript. Compare actual display fields, not just IDs;
// callers bypass memoization for cards whose state can change independently.
export function createChatRowMemo(limit=120){
 let rows=new Map();
 return {
  clear(){rows.clear()},
  render(row,fields,build){
   const previous=rows.get(row);
   if(previous&&fields.length===previous.fields.length&&fields.every((value,i)=>Object.is(value,previous.fields[i]))){
    rows.delete(row);rows.set(row,previous);return previous.html;
   }
   const html=build();
   rows.delete(row);rows.set(row,{fields,html});
   while(rows.size>limit)rows.delete(rows.keys().next().value);
   return html;
  }
 };
}

// Use one short-lived image URL per source in the mounted transcript.
export function createChatImageSources(){
 const urls=new Map(),used=new Set();
 return {
  begin(){used.clear()},
  get(source){
   used.add(source);
   if(urls.has(source))return urls.get(source);
   try{
    const comma=source.indexOf(',');
    const encoded=source.slice(comma+1);
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:source.slice(5,comma-7)}));
    urls.set(source,url);
    return url;
   }catch{return source}
  },
  prune(){
   for(const [source,url] of urls)if(!used.has(source)){URL.revokeObjectURL(url);urls.delete(source)}
   used.clear();
  },
  dispose(){
   for(const url of urls.values())URL.revokeObjectURL(url);
   urls.clear();used.clear();
  }
 };
}
