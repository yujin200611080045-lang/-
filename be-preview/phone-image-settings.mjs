import {DEFAULT_IMAGE_STYLE_PROMPT,IMAGE_STYLE_PROMPT_LIMIT} from './phone-image-api.mjs?v=2';
const sizeOptions=['1024x1024','1024x1536','1536x1024','512x512','256x256','1792x1024','1024x1792','auto'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function mountImageSettings(host,service,{back}={}){
 const config=service.getConfig();
 host.innerHTML=`<section class="beSettingsPage beImageSettings"><header class="beSettingsNav"><button data-back aria-label="返回设置">‹ 设置</button><span>模型接口</span></header>
 <div class="beSettingsIntro"><div class="beSettingsKicker">IMAGE GENERATION</div><h1>生图模型</h1><p>为角色的日常记录生成图片。独立于文字模型配置。</p></div>
 <div class="beSettingsGroup"><label class="beSettingsToggle"><span><strong>启用生图服务</strong><small>允许情侣空间使用此接口生成餐食照片</small></span><input id="imgEnabled" type="checkbox" ${config.enabled?'checked':''} role="switch"></label></div>
 <h2>连接配置</h2><div class="beSettingsGroup beSettingsFields">
 <label>API Base URL<input id="imgUrl" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.example.com/v1" value="${esc(config.url)}"></label>
 <label>API Key<div class="beSettingsKey"><input id="imgKey" type="password" autocomplete="off" spellcheck="false" placeholder="输入你的密钥" value="${esc(config.key)}"><button id="imgReveal" type="button">显示</button></div></label>
 <label>模型名称<input id="imgModel" autocomplete="off" spellcheck="false" placeholder="填写支持生图的模型 ID" value="${esc(config.model)}"></label>
 <button class="beSettingsMinor" id="imgModels">拉取模型列表</button><select id="imgModelList" aria-label="模型列表" hidden></select>
 </div><h2>输出选项</h2><div class="beSettingsGroup beSettingsFields"><label>图片尺寸<select id="imgSize">${sizeOptions.map(s=>`<option ${s===config.size?'selected':''}>${s}</option>`).join('')}</select></label>
 <label>返回格式<select id="imgFormat"><option value="auto">自动（推荐）</option><option value="b64_json">Base64 图片</option><option value="url">图片链接</option></select></label></div>
 <h2>生图提示词</h2><div class="beSettingsGroup beSettingsFields"><label for="imgStylePrompt">全局画面风格</label><textarea id="imgStylePrompt" rows="8" maxlength="${IMAGE_STYLE_PROMPT_LIMIT}" placeholder="描述你喜欢的摄影风格…">${esc(config.stylePrompt??DEFAULT_IMAGE_STYLE_PROMPT)}</textarea><small>默认使用真人日常随手拍风格。生成时会在角色当次的场景描述后追加这里的内容；可自由修改，留空则只使用当次场景描述。</small><button type="button" class="beSettingsMinor" id="imgStyleReset">恢复内置日常摄影提示词</button></div>
 <button id="imgSave" class="beSettingsPrimary">保存配置</button><p id="imgSaveStatus" role="status" aria-live="polite"></p><h2>连接与测试</h2><div class="beSettingsGroup beSettingsFields"><button id="imgTest" class="beSettingsMinor">测试连接 · 获取模型列表</button><button id="imgGenerate" class="beSettingsMinor">试生成一张图片 ↗</button><small>试生成会调用当前填写的接口，可能消耗你的模型额度。测试不自动保存配置。</small><p id="imgStatus" role="status" aria-live="polite"></p><img id="imgPreview" alt="生图测试结果" hidden></div>
 <p class="beSettingsFoot">兼容 OpenAI 风格的 /images/generations 接口。密钥仅保存在当前账号的本机浏览器中，不参与云端同步或存档导出。请求直接发送给你指定的服务，需支持浏览器跨域访问。</p></section>`;
 const $=id=>host.querySelector('#'+id);$('imgFormat').value=config.format;
 const draft=()=>({enabled:$('imgEnabled').checked,url:$('imgUrl').value,key:$('imgKey').value,model:$('imgModel').value,size:$('imgSize').value,format:$('imgFormat').value,stylePrompt:$('imgStylePrompt').value});
 const status=(msg,error=false)=>{const node=$('imgStatus');if(node){node.textContent=msg;node.dataset.error=String(error)}};
 host.querySelector('[data-back]').onclick=back;
 $('imgReveal').onclick=()=>{const input=$('imgKey');input.type=input.type==='password'?'text':'password';$('imgReveal').textContent=input.type==='password'?'显示':'隐藏'};
 $('imgStyleReset').onclick=()=>{$('imgStylePrompt').value=DEFAULT_IMAGE_STYLE_PROMPT;$('imgSaveStatus').textContent='已恢复内置提示词，点击保存配置后生效。';$('imgSaveStatus').dataset.error='false'};
 $('imgSave').onclick=()=>{const node=$('imgSaveStatus');try{service.save(draft());node.textContent=service.ready()?'已保存并启用生图服务。':'已保存，生图服务未启用。';node.dataset.error='false'}catch(e){node.textContent=e.message;node.dataset.error='true'}};
 const page=host.firstElementChild;
 async function task(fn){const buttons=[...page.querySelectorAll('button:not([data-back])')];buttons.forEach(b=>b.disabled=true);try{await fn()}catch(e){if(page.isConnected)status(e.message,true)}finally{buttons.forEach(b=>b.disabled=false)}}
 const models=()=>task(async()=>{status('正在连接…');const list=await service.listModels(draft());if(!page.isConnected)return;const select=$('imgModelList');select.replaceChildren(new Option('选择模型…',''),...list.map(m=>new Option(m,m)));select.hidden=!list.length;status('连接成功，返回 '+list.length+' 个模型。请选择支持生图的模型。')});
 $('imgModels').onclick=models;$('imgTest').onclick=models;$('imgModelList').onchange=e=>{if(e.target.value)$('imgModel').value=e.target.value};
 $('imgGenerate').onclick=()=>task(async()=>{status('正在试生成，可能需要一分钟…');const blob=await service.generate('木餐桌上有一杯茶、一个小红苹果，旁边放着半打开的笔记本。',draft());if(!page.isConnected)return;const img=$('imgPreview'),url=URL.createObjectURL(blob);img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;img.hidden=false;status('试生成成功。请保存配置，以供情侣空间使用。')});
}
