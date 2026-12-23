// Link imports are local and do not request a model.
export function stickerURL(value){
 try{const u=new URL(String(value));return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
export function parseStickerText(raw){
 const text=String(raw??'').replace(/\r/g,'').replace(/(https:\/\/[^\s]+)\n[ \t]*(?=[a-f0-9]{12,}\.)/gi,'$1').replace(/(https:\/\/[^\s]+\.jpe)\n[ \t]*g\b/gi,'$1g');
 const entries=[],seen=new Set();let previous=0;
 for(const m of text.matchAll(/https:\/\/[^\s<>"，；、。]+/g)){
  const url=stickerURL(m[0].replace(/[),;，。]+$/,''));const name=text.slice(previous,m.index).trim().split('\n').filter(Boolean).at(-1)?.replace(/[:：]\s*$/,'').trim()||'表情包';
  previous=m.index+m[0].length;
  if(url&&!seen.has(url)){seen.add(url);entries.push({name:name.slice(0,100),src:url})}
 }
 return entries.slice(0,2000);
}
export function stickerCategory(row){return String(row?.category||'未分类')}
export function stickerCategories(rows){return [...new Set(rows.map(stickerCategory))]}
export function stickerSelection(rows,category){return category==='全部'?rows:rows.filter(r=>stickerCategory(r)===category)}
// Read the central directory rather than trusting local file header sizes.
export async function docxText(file){
 if(file.size>15*1024*1024)throw Error('Word 文件超过 15 MB');
 const bytes=new Uint8Array(await file.arrayBuffer()),d=new DataView(bytes.buffer);
 let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(d.getUint32(i,true)===0x06054b50){end=i;break}
 if(end<0)throw Error('不是有效的 DOCX 文件');
 let p=d.getUint32(end+16,true),count=d.getUint16(end+10,true);
 for(let i=0;i<count;i++){
  if(p+46>bytes.length||d.getUint32(p,true)!==0x02014b50)throw Error('Word 压缩目录损坏');
  const method=d.getUint16(p+10,true),size=d.getUint32(p+20,true),unpacked=d.getUint32(p+24,true),n=d.getUint16(p+28,true),extra=d.getUint16(p+30,true),comment=d.getUint16(p+32,true),offset=d.getUint32(p+42,true);
  const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+n));p+=46+n+extra+comment;
  if(name!=='word/document.xml')continue;
  if(unpacked>8*1024*1024||offset+30>bytes.length||d.getUint32(offset,true)!==0x04034b50)throw Error('Word 正文无效或过大');
  const start=offset+30+d.getUint16(offset+26,true)+d.getUint16(offset+28,true);
  if(start+size>bytes.length)throw Error('Word 文件不完整');
  let data=bytes.subarray(start,start+size);
  if(method===8){if(typeof DecompressionStream!=='function')throw Error('当前浏览器不能解压 Word，请复制正文或导入 TXT');
   const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const chunks=[];let total=0;try{while(true){const r=await reader.read();if(r.done)break;total+=r.value.byteLength;if(total>8*1024*1024){await reader.cancel();throw Error('Word 正文过大')}chunks.push(r.value)}}finally{reader.releaseLock()}data=new Uint8Array(await new Blob(chunks).arrayBuffer());
  }else if(method!==0)throw Error('不支持此 Word 压缩格式');
  const xml=new DOMParser().parseFromString(new TextDecoder().decode(data),'application/xml');
  if(xml.getElementsByTagName('parsererror').length)throw Error('Word 正文解析失败');
  return [...xml.getElementsByTagNameNS('*','p')].map(p=>[...p.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('')).join('\n');
 }
 throw Error('找不到 Word 正文');
}
export async function probeSticker(src,{fetcher=fetch,timeout=10000}={}){
 if(!stickerURL(src))return 'local';
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);
 try{const r=await fetcher(src,{method:'HEAD',mode:'cors',cache:'no-store',credentials:'omit',signal:ctrl.signal,referrerPolicy:'no-referrer'});
  if(r.status===404||r.status===410)return 'dead';
  if(r.ok&&/^image\//i.test(r.headers.get('content-type')||''))return 'ok';
  return 'unknown';
 }catch{return 'unknown'}finally{clearTimeout(timer)}
}
