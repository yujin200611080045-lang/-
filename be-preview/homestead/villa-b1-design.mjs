// Design-only B1 extension. Deliberately not a buildable plan until terrain
// excavation, retaining walls and below-grade navigation share one contract.
export const villaB1=Object.freeze({width:24,depth:28,height:3.6,rooms:[
 {name:'影音室',x:1,z:3,w:6,d:5,kind:'room'},
 {name:'音乐 / 游戏室',x:1,z:8,w:6,d:5,kind:'room'},
 {name:'健身室',x:1,z:13,w:6,d:5,kind:'room'},
 {name:'卫浴 / 更衣',x:1,z:18,w:6,d:4,kind:'room'},
 {name:'休闲厅 / 水吧',x:17,z:3,w:6,d:9,kind:'room'},
 {name:'楼梯及过厅',x:17,z:12,w:6,d:5,kind:'room'},
 {name:'储藏 / 设备',x:17,z:17,w:6,d:5,kind:'room'},
 {name:'露天庭院',x:8,z:7,w:8,d:12,kind:'court'},
 {name:'有顶回廊',x:7,z:3,w:10,d:4,kind:'walk'},
 {name:'有顶回廊',x:7,z:19,w:10,d:3,kind:'walk'},
 {name:'西廊',x:7,z:7,w:1,d:12,kind:'walk'},
 {name:'东廊',x:16,z:7,w:1,d:12,kind:'walk'}
],pool:{x:12,z:10,w:3,d:7}});
export function villaB1Areas(spec=villaB1){const out={room:0,court:0,walk:0};for(const r of spec.rooms)out[r.kind]+=r.w*r.d;return out}
export function mountVillaB1Preview(root){
 const ns='http://www.w3.org/2000/svg',el=(tag,attrs={},label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(label)n.textContent=label;return n};
 const panel=document.createElement('details');panel.className='beBuildDetailStock';panel.style.cssText='display:block;padding:12px;max-width:100%;overflow:auto';
 const title=document.createElement('summary');title.textContent='B1 · 下沉娱乐庭院（规划预览）';panel.append(title);
 const p=document.createElement('p');p.textContent='同一套绿境别墅的地下扩展。此图仅供规划，尚未开放施工，不扣材料、不修改存档。';panel.append(p);
 const svg=el('svg',{viewBox:'0 0 260 300',width:'100%',role:'img','aria-label':'地下娱乐庭院平面规划'});svg.style.cssText='max-height:380px;display:block';
 svg.append(el('rect',{x:10,y:10,width:240,height:280,fill:'#e8e2d7',stroke:'#a99d8c'}));
 for(const r of villaB1.rooms){const x=10+r.x*10,y=10+r.z*10;svg.append(el('rect',{x,y,width:r.w*10,height:r.d*10,fill:r.kind==='court'?'#cedcc4':r.kind==='walk'?'#efe9dd':'#d9c9b6',stroke:'#a69b8c','stroke-width':.7}));if(r.w>=3)svg.append(el('text',{x:x+r.w*5,y:y+r.d*5,'font-size':r.kind==='walk'?8:9,'text-anchor':'middle',fill:'#51483e'},r.name))}
 const q=villaB1.pool;svg.append(el('rect',{x:10+q.x*10,y:10+q.z*10,width:q.w*10,height:q.d*10,rx:2,fill:'#8db8be'}));svg.append(el('text',{x:10+q.x*10+15,y:10+q.z*10+35,'font-size':9,'text-anchor':'middle',fill:'#344f55'},'泳池'));
 for(const [x,z] of [[9.5,9],[9.5,15.5],[10,17.5]])svg.append(el('circle',{cx:10+x*10,cy:10+z*10,r:7,fill:'#829971'}));
 panel.append(svg);const areas=villaB1Areas(),note=document.createElement('p');note.textContent='规划室内 '+areas.room+' m² · 露天庭院 '+areas.court+' m² · 回廊 '+areas.walk+' m² · 层高 '+villaB1.height+' m';panel.append(note);root.append(panel);return panel;
}
