// Scoped scrapbook layouts. Existing daily shares are referenced, never duplicated or deleted.
export const PAGE_W=420,PAGE_H=680;
export const STICKERS=['heart','star','flower','tape','bow','note'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const num=(n,d)=>Number.isFinite(Number(n))?Number(n):d;
const color=x=>/^#[0-9a-f]{6}$/i.test(x||'')?x:'#a77b8c';
const imageOK=x=>typeof x==='string'&&x.length<=350000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(x);
export function normalizeAlbumItem(x){
 if(!x||typeof x.id!=='string'||!['post','photo','image','text','sticker'].includes(x.kind))return null;
 const o={id:x.id.slice(0,180),kind:x.kind,x:clamp(num(x.x,210),0,PAGE_W),y:clamp(num(x.y,340),0,PAGE_H),scale:clamp(num(x.scale,1),.2,4),angle:clamp(num(x.angle,0),-360,360),color:color(x.color)};
 if(x.kind==='post'){if(typeof x.postId!=='string')return null;o.postId=x.postId.slice(0,180)}
 if(x.kind==='photo'||x.kind==='image'){if(!imageOK(x.src))return null;Object.assign(o,{src:x.src,w:clamp(num(x.w,220),12,420),h:clamp(num(x.h,200),12,680)})}
 if(x.kind==='text')o.text=String(x.text||'').slice(0,500);
 if(x.kind==='sticker')o.shape=STICKERS.includes(x.shape)?x.shape:'heart';
 return o;
}
export function normalizeAlbumLayout(raw){const pages={};for(const [key,value] of Object.entries(raw?.pages||{})){if(!/^(?:front|back|p(?:0|[1-9][0-9]{0,5}))$/.test(key)||!value||!Array.isArray(value.items))continue;pages[key]={items:value.items.slice(0,100).map(normalizeAlbumItem).filter(Boolean),known:Array.isArray(value.known)?value.known.filter(x=>typeof x==='string').slice(0,500):[]}}return {pages}}
export function pageCount(layout,posts){const keys=Object.keys(layout?.pages||{}).filter(k=>/^p\d+$/.test(k)).map(k=>Number(k.slice(1)));return Math.max(1,Math.ceil(posts.length/4),Math.ceil((Math.max(-1,...keys)+1)/2))}
export function pageItems(layout,posts,key){const saved=layout?.pages?.[key];if(key==='front'||key==='back'){if(saved)return {items:saved.items.map(x=>({...x})),known:[]};return {items:key==='front'?[{id:'cover-title',kind:'text',text:'OUR DAYS',x:210,y:250,scale:1.4,angle:0,color:'#946577'},{id:'cover-heart',kind:'sticker',shape:'heart',x:210,y:365,scale:1.6,angle:0,color:'#946577'}]:[],known:[]}}
 const i=Number(key.slice(1)),rows=posts.slice(i*2,i*2+2),known=new Set(saved?.known||[]),items=(saved?.items||[]).filter(x=>x.kind!=='post'||posts.some(p=>p.id===x.postId)).map(x=>({...x}));
 const reserved=new Set(Object.entries(layout?.pages||{}).filter(([k])=>k!==key).flatMap(([,v])=>[...(v.known||[]),...(v.items||[]).filter(x=>x.kind==='post').map(x=>x.postId)]));
 for(const [j,p] of rows.entries()){if(!known.has(p.id)&&!reserved.has(p.id)&&!items.some(x=>x.kind==='post'&&x.postId===p.id))items.push({id:'post-'+p.id,kind:'post',postId:p.id,x:210,y:rows.length===1?340:185+j*310,scale:.95,angle:j?3:-3,color:'#67565e'});known.add(p.id)}
 return {items,known:[...known]};
}
export function itemBounds(o){if(o.kind==='post')return [290,280];if(o.kind==='photo'||o.kind==='image')return [o.w,o.h];if(o.kind==='text')return [Math.min(390,Math.max(42,Array.from(o.text||'').length*22)),Math.max(30,Math.ceil(Array.from(o.text||'').length/16)*28)];return o.shape==='tape'?[118,35]:o.shape==='note'?[108,108]:[84,84]}
export function hitItem(items,x,y){return [...items].reverse().find(o=>{const a=-o.angle*Math.PI/180,dx=(x-o.x)/o.scale,dy=(y-o.y)/o.scale,[w,h]=itemBounds(o);return Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<=w/2+8&&Math.abs(dx*Math.sin(a)+dy*Math.cos(a))<=h/2+8})}
function sticker(c,o){c.fillStyle=o.color;c.strokeStyle=o.color;c.lineWidth=3;c.lineCap='round';c.beginPath();
 if(o.shape==='heart'){c.moveTo(0,30);c.bezierCurveTo(-65,-10,-20,-58,0,-20);c.bezierCurveTo(20,-58,65,-10,0,30);c.fill()}
 else if(o.shape==='star'){for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,r=i%2?10:38;i?c.lineTo(Math.cos(a)*r,Math.sin(a)*r):c.moveTo(Math.cos(a)*r,Math.sin(a)*r)}c.closePath();c.fill()}
 else if(o.shape==='flower'){for(let i=0;i<6;i++){const a=i*Math.PI/3;c.beginPath();c.ellipse(Math.cos(a)*20,Math.sin(a)*20,17,13,a,0,7);c.fill()}c.fillStyle='#fff4e4';c.beginPath();c.arc(0,0,11,0,7);c.fill()}
 else if(o.shape==='tape'){c.globalAlpha=.72;c.fillRect(-59,-17,118,34);c.strokeStyle='#ffffff';for(let x=-50;x<60;x+=12){c.beginPath();c.moveTo(x,-17);c.lineTo(x,17);c.stroke()}c.globalAlpha=1}
 else if(o.shape==='bow'){c.moveTo(0,0);c.bezierCurveTo(-55,-47,-48,38,0,0);c.bezierCurveTo(48,38,55,-47,0,0);c.fill();c.moveTo(-3,0);c.lineTo(-20,40);c.moveTo(3,0);c.lineTo(20,40);c.stroke()}
 else {c.fillRect(-54,-54,108,108);c.strokeStyle='#ffffff90';for(let y=-20;y<=30;y+=15){c.beginPath();c.moveTo(-39,y);c.lineTo(39,y);c.stroke()}}
}
function textLines(c,s,x,y,limit=16,max=10,step=27){const chars=Array.from(String(s||''));for(let i=0;i<Math.min(max,Math.ceil(chars.length/limit));i++)c.fillText(chars.slice(i*limit,(i+1)*limit).join(''),x,y+i*step,390)}
export function paintAlbum(c,items,posts,getImage,selected=null){
 c.clearRect(0,0,PAGE_W,PAGE_H);c.textAlign='center';c.textBaseline='middle';
 for(const o of items){c.save();c.translate(o.x,o.y);c.rotate(o.angle*Math.PI/180);c.scale(o.scale,o.scale);
  if(o.kind==='post'){const p=posts.find(x=>x.id===o.postId);if(p){const im=getImage(p.photo);if(im){const r=Math.min(260/im.width,190/im.height),w=im.width*r,h=im.height*r;c.fillStyle='#fffdf8';c.fillRect(-w/2-6,-135,w+12,h+19);c.drawImage(im,-w/2,-129,w,h)}
   c.fillStyle=o.color;c.font='19px Georgia, sans-serif';textLines(c,p.caption,0,im?80:-60,14,im?2:4,22);if(p.wallNote){c.font='14px sans-serif';textLines(c,p.wallNote,0,im?111:50,18,im?1:2,17)}c.font='13px sans-serif';const stamp=p.wallDate??String(p.time||'').slice(0,10),time=p.wallTime??String(p.time||'').slice(11,16);c.fillText([stamp,time].filter(Boolean).join(' · '),0,128,280)}}
  else if(o.kind==='photo'||o.kind==='image'){const im=getImage(o.src),[w,h]=itemBounds(o);if(o.kind==='photo'){c.fillStyle='#fffdf8';c.fillRect(-w/2-6,-h/2-6,w+12,h+22)}if(im)c.drawImage(im,-w/2,-h/2,w,h)}
  else if(o.kind==='text'){c.fillStyle=o.color;c.font='22px Georgia, sans-serif';const [w,h]=itemBounds(o);textLines(c,o.text,0,-h/2+14,16,19,28)}
  else sticker(c,o);
  if(o.id===selected){const [w,h]=itemBounds(o);c.strokeStyle='#8b6d7c';c.lineWidth=1.5/o.scale;c.setLineDash([5/o.scale,4/o.scale]);c.strokeRect(-w/2-7,-h/2-7,w+14,h+14)}c.restore();
 }
}
