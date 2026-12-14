import {VIDEO_PROVIDERS} from './phone-video-api.mjs?v=2';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function mountVideoSettings(host,service,{back}={}){
 const c=service.getConfig();
 host.innerHTML='<section class="beSettingsPage beImageSettings"><header class="beSettingsNav"><button data-back>‹ 设置</button><span>模型接口</span></header><div class="beSettingsIntro"><h1>视频生成接口</h1></div><div class="beSettingsGroup"><label class="beSettingsToggle"><span><strong>启用视频生成</strong></span><input id="vidEnabled" type="checkbox" role="switch" '+(c.enabled?'checked':'')+'></label></div><div class="beSettingsGroup beSettingsFields"><label>接口协议<select id="vidProvider">'+Object.entries(VIDEO_PROVIDERS).map(([k,p])=>'<option value="'+k+'">'+esc(p.label)+'</option>').join('')+'</select></label><label>API Base URL<input id="vidUrl" type="url" autocomplete="off" spellcheck="false" value="'+esc(c.url)+'" placeholder="https://…/v1"></label><label>API Key<div class="beSettingsKey"><input id="vidKey" type="password" autocomplete="off" spellcheck="false" value="'+esc(c.key)+'"><button id="vidReveal" type="button">显示</button></div></label><label>模型 ID<input id="vidModel" autocomplete="off" spellcheck="false" value="'+esc(c.model)+'"></label><label>时长（秒）<input id="vidSeconds" inputmode="numeric" value="'+esc(c.seconds)+'"></label><label>分辨率 / 尺寸<input id="vidSize" value="'+esc(c.size)+'"></label><label id="vidRatioLabel">画幅<select id="vidRatio">'+['1:1','4:3','3:4','16:9','9:16','21:9'].map(v=>'<option>'+v+'</option>').join('')+'</select></label><small id="vidHint"></small></div><button class="beSettingsPrimary" id="vidSave">保存配置</button><p id="vidStatus" role="status"></p><p class="beSettingsFoot">密钥只保存在本机。需要接口支持浏览器跨域访问。保存不会生成视频或扣费。</p><div id="vidPending"></div></section>';
 const $=id=>host.querySelector('#'+id);
 $('vidProvider').value=c.provider;$('vidRatio').value=c.ratio;
 const hint=()=>{const p=$('vidProvider').value;$('vidRatioLabel').hidden=p!=='dmx';$('vidHint').textContent=p==='dmx'?'Agnes 4–12 秒，720P 起；首尾帧支持同一张参考图。':p==='dashscope'?'填写百炼业务空间 HTTPS 地址或兼容代理地址，时长及分辨率以所选模型为准。':'填写支持 /v1/videos 图生视频的接口，尺寸如 720x1280；模型须接受参考图上传。'};
 hint();
 $('vidProvider').onchange=()=>{const p=VIDEO_PROVIDERS[$('vidProvider').value];for(const [field,id] of [['url','vidUrl'],['model','vidModel'],['seconds','vidSeconds'],['size','vidSize'],['ratio','vidRatio']])$(id).value=p[field];$('vidKey').value='';hint()};
 $('vidReveal').onclick=()=>{$('vidKey').type=$('vidKey').type==='password'?'text':'password';$('vidReveal').textContent=$('vidKey').type==='password'?'显示':'隐藏'};
 host.querySelector('[data-back]').onclick=back;
 $('vidSave').onclick=()=>{try{service.save({provider:$('vidProvider').value,enabled:$('vidEnabled').checked,url:$('vidUrl').value,key:$('vidKey').value,model:$('vidModel').value,seconds:$('vidSeconds').value,size:$('vidSize').value,ratio:$('vidRatio').value});$('vidStatus').textContent=service.ready()?'已保存 · 已启用':'已保存 · 未启用'}catch(e){$('vidStatus').textContent=e.message}};
 const job=service.pending();
 if(job)$('vidPending').textContent='有一段视频尚未确认完成，请在宠物视频页查询该任务。';
}
