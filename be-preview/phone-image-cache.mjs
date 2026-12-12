// Bound retained source strings as well as entry count. No object URLs or decoded
// full-resolution bitmaps are retained by this validation cache.
export function createImageValidator({maxChars=1024*1024,maxEntries=24}={}){
 const cache=new Map();let chars=0;
 return src=>{
  if(typeof src!=='string')return false;
  if(cache.has(src)){const value=cache.get(src);cache.delete(src);cache.set(src,value);return value}
  const valid=/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src);
  if(valid&&src.length<=maxChars&&maxEntries>0){
   while(cache.size&&(chars+src.length>maxChars||cache.size>=maxEntries)){const key=cache.keys().next().value;cache.delete(key);chars-=key.length}
   cache.set(src,true);chars+=src.length;
  }
  return valid;
 };
}
