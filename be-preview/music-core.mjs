// Provider-neutral metadata; do not store credentials or expiring audio URLs.
export const MUSIC_SOURCES=['audius','netease'];
export function httpsUrl(value){try{const u=new URL(value);return u.protocol==='https:'?u.href:''}catch{return ''}}
export function normalizeAudius(t){
 if(!t?.id||!t.title)return null;
 return {source:'audius',id:String(t.id),title:String(t.title),artist:String(t.user?.name||'未知歌手'),duration:Number(t.duration)||0,cover:httpsUrl(t.artwork?.['150x150']||t.artwork?.['480x480']),restricted:!!(t.is_stream_gated||t.stream_conditions||t.access?.stream===false||t.is_unlisted)};
}
export function normalizeNetease(t){
 if(!t?.id||!t.name)return null;
 return {source:'netease',id:String(t.id),title:String(t.name),artist:(t.ar||t.artists||[]).map(a=>a.name).filter(Boolean).join(' / ')||'未知歌手',duration:Number(t.dt||t.duration||0)/1000,cover:httpsUrl(t.al?.picUrl||t.album?.picUrl),restricted:false,fee:Number(t.fee)||0};
}
export const songKey=t=>t.source+':'+t.id;
export function mergeTracks(...arrays){const seen=new Set();return arrays.flat().filter(t=>t&&MUSIC_SOURCES.includes(t.source)&&!seen.has(songKey(t))&&seen.add(songKey(t)))}
export function formatMusicTime(value){const sec=Math.max(0,Math.floor(Number(value)||0));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
export function safeSavedTracks(value){return Array.isArray(value)?mergeTracks(value.filter(t=>t&&typeof t.id==='string'&&typeof t.title==='string'&&typeof t.artist==='string').map(t=>({source:t.source,id:t.id,title:t.title,artist:t.artist,cover:httpsUrl(t.cover),duration:Number(t.duration)||0,restricted:!!t.restricted,fee:Number(t.fee)||0}))).slice(0,1000):[]}
export function parseLrc(raw){return String(raw||'').split(/\r?\n/).flatMap(line=>{const matches=[...line.matchAll(/\[(\d+):(\d{2})(?:[.:](\d+))?\]/g)];const text=line.replace(/\[[^\]]*\]/g,'').trim();return text?matches.map(m=>({time:Number(m[1])*60+Number(m[2])+Number('0.'+(m[3]||'0')),text})):[]}).sort((a,b)=>a.time-b.time)}
export function lyricAt(lines,time){let index=-1;for(let i=0;i<lines.length&&lines[i].time<=time;i++)index=i;return index}
