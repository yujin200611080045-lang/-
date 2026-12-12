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
