// Lightweight desktop art: one minute clock update, no canvas or animation loop.
import {dualClockFields} from './phone-dual-clock.mjs?v=1';
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function normalizeTimeSlit(value={}){
 return {source:value?.source==='role'?'role':'local',roleId:typeof value?.roleId==='string'?value.roleId.slice(0,160):'',glow:typeof value?.glow==='number'&&Number.isFinite(value.glow)?Math.min(1,Math.max(0,value.glow)):.65};
}
export function timeSlitFields(value,context={}){
 const a=normalizeTimeSlit(value),fields=dualClockFields({roleId:a.roleId},context),clock=a.source==='role'?fields.other:fields.own;
 const match=clock.time.match(/^(\d{2}):(\d{2})$/);
 return {...clock,progress:match?(Number(match[1])*60+Number(match[2]))/1440:null};
}
function slitTitle(f){return [f.name,f.time,f.zone||f.date].filter(Boolean).join(' · ')}
export function timeSlitMarkup(value,context={}){
 const a=normalizeTimeSlit(value),f=timeSlitFields(a,context);
 return '<div class="beWidget beTimeSlitTile"'+(context.preview?'':' data-desktop-item="timeslit" tabindex="0" role="button" aria-label="时间光缝，点击编辑"')+' style="--slit-glow:'+a.glow+'" title="'+escapeHtml(slitTitle(f))+'"><div class="beTimeSlitTrack" style="--slit-position:'+((f.progress??0)*100).toFixed(4)+'%"'+(f.progress===null?' data-slit-missing':'')+'><span class="beTimeSlitAura" aria-hidden="true"></span><span class="beTimeSlitLine" aria-hidden="true"></span><span class="beTimeSlitMarker"><i aria-hidden="true"></i><time data-slit-time>'+escapeHtml(f.time)+'</time></span></div></div>';
}
export function paintTimeSlit(node,value,context={}){
 if(!node)return;
 const f=timeSlitFields(value,context),track=node.querySelector('.beTimeSlitTrack'),time=node.querySelector('[data-slit-time]');
 node.title=slitTitle(f);
 if(track){track.style.setProperty('--slit-position',((f.progress??0)*100).toFixed(4)+'%');track.toggleAttribute('data-slit-missing',f.progress===null)}
 if(time&&time.textContent!==f.time)time.textContent=f.time;
}
const paperText=(v,fallback)=>typeof v==='string'?v.slice(0,60):fallback;
export function normalizeFoldedLetter(value={}){
 return {left:paperText(value?.left,'Somewhere,'),right:paperText(value?.right,'with you.'),tone:value?.tone==='dark'?'dark':'light'};
}
export function foldedLetterMarkup(value,context={}){
 const a=normalizeFoldedLetter(value);
 return '<div class="beWidget beFoldedLetterTile" data-letter-tone="'+a.tone+'"'+(context.preview?'':' data-desktop-item="foldedletter" tabindex="0" role="button" aria-label="折叠信纸，点击编辑"')+'><div class="beFoldedLetterPaper"><div class="beLetterLeaf beLetterLeft"><span>'+escapeHtml(a.left)+'</span></div><div class="beLetterLeaf beLetterRight"><span>'+escapeHtml(a.right)+'</span></div></div></div>';
}
