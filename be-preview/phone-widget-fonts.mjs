// Stable IDs are saved in desktop presets. Only trusted font-family tokens enter markup.
export const widgetFonts=Object.freeze({
 system:'系统默认',serif:'宋体 / 衬线','sans-serif':'黑体 / 无衬线',rounded:'圆体',kai:'楷体',mono:'等宽','monospace':'等宽（原版）',
 script:'英文花体 · 签名',cursive:'英文连笔 · 手写',caveat:'英文手写 · Caveat',cormorant:'英文古典斜体 · Cormorant',bodoni:'英文时尚衬线 · Bodoni',jost:'英文几何体 · Jost',nunito:'英文柔和圆体 · Nunito',dmmono:'英文打字机 · DM Mono',
});
export function normalizeWidgetFont(value,fallback='serif'){return typeof value==='string'&&Object.hasOwn(widgetFonts,value)?value:fallback}
export function widgetFontFamily(value,fallback='serif'){
 const key=normalizeWidgetFont(value,fallback);
 return ['serif','sans-serif','monospace'].includes(key)?key:'var(--be-wfont-'+key+')';
}
export function widgetFontOptions(){return Object.entries(widgetFonts).map(([key,label])=>'<option value="'+key+'" style="font-family:'+widgetFontFamily(key)+'">'+label+'</option>').join('')}
