// Recovery is session-local and never changes the saved quality or appearance.
// A running checkpoint alone is insufficient: require recent scene activity
// and no orderly exit or pagehide before the next document boot.
export function recoveryDecision(sessions,lifecycle,now=Date.now()){
 const last=sessions?.at(-1);if(last?.status!=='running'||last.mode)return false;
 const events=last.events??[],end=events.at(-1)?.at;
 if(!Number.isFinite(end)||now-end<0||now-end>30*60*1000)return false;
 if(!events.some(e=>e.stage==='mount-scene')||events.some(e=>e.stage==='exit'||e.stage==='scene-dispose-done'))return false;
 const rows=(lifecycle??[]).filter(e=>e.at>=end&&e.at<=now);
 const boot=rows.find(e=>e.stage==='boot');
 if(!boot)return false;
 return !rows.some(e=>e.at<=boot.at&&(e.stage==='pagehide'||e.stage==='reload-request'||e.stage==='home-scene'&&['exit-request','abort-handlers-complete','exit'].includes(e.detail)));
}
export function recoveryProfile(profile,active){
 return active?{...profile,shadow:0,density:Math.min(profile.density,.48),dprPixels:Math.min(profile.dprPixels,400000),mobileRatio:Math.min(profile.mobileRatio,.85),activeFps:Math.min(profile.activeFps,24),idleFps:Math.min(profile.idleFps,12)}:profile;
}
