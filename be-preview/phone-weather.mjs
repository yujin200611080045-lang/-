const forecastUrl='https://api.open-meteo.com/v1/forecast';
const backupForecastUrl='https://api.met.no/weatherapi/locationforecast/2.0/compact';
const searchUrl='https://geocoding-api.open-meteo.com/v1/search';
const refreshInterval=15*60*1000;
const validCoords=value=>value&&Number.isFinite(value.latitude)&&Math.abs(value.latitude)<=90&&Number.isFinite(value.longitude)&&Math.abs(value.longitude)<=180;

async function getJson(base,query,timeout=8000){
 const url=new URL(base);
 url.search=new URLSearchParams(query).toString();
 const response=await fetch(url,{signal:AbortSignal.timeout(timeout),credentials:'omit'});
 if(!response.ok)throw Error('天气服务暂时不可用');
 return response.json();
}

function condition(code){
 if(code===0)return '晴';
 if(code===1)return '大致晴朗';
 if(code===2)return '多云';
 if(code===3)return '阴';
 if(code===45||code===48)return '有雾';
 if([51,53,55].includes(code))return '毛毛雨';
 if([56,57,66,67].includes(code))return '冻雨';
 if([61,63,65].includes(code))return '下雨';
 if([71,73,75,77,85,86].includes(code))return '下雪';
 if([80,81,82].includes(code))return '阵雨';
 if([95,96,99].includes(code))return '雷暴';
 return '天气已更新';
}

export async function fetchLocalForecast({latitude,longitude}){
 const lat=latitude.toFixed(2),lon=longitude.toFixed(2);
 try{
  const {current,daily}=await getJson(forecastUrl,{
   latitude:lat,longitude:lon,current:'temperature_2m,weather_code',
   daily:'temperature_2m_max,temperature_2m_min',timezone:'auto',forecast_days:'1',
  },4200);
  const values=[current?.temperature_2m,daily?.temperature_2m_max?.[0],daily?.temperature_2m_min?.[0]];
  if(!values.every(Number.isFinite))throw Error('未收到完整天气数据');
  const [temp,high,low]=values.map(Math.round);
  return {temp,high,low,summary:condition(current.weather_code)};
 }catch{
  const data=await getJson(backupForecastUrl,{lat,lon});
  const hours=data.properties?.timeseries??[];
  const now=Date.now();
  let nearest,delta=Infinity;
  const temps=[];
  for(const entry of hours){
   const time=Date.parse(entry.time);
   const temp=entry.data?.instant?.details?.air_temperature;
   if(!Number.isFinite(time)||!Number.isFinite(temp))continue;
   const gap=Math.abs(now-time);
   if(gap<delta){delta=gap;nearest=entry}
   if(time>=now&&time<=now+86400000)temps.push(temp);
  }
  if(!nearest||delta>21600000||!temps.length)throw Error('未收到完整天气数据');
  const details=nearest.data.instant.details;
  const symbol=nearest.data.next_1_hours?.summary?.symbol_code??nearest.data.next_6_hours?.summary?.symbol_code??'';
  const code=symbol.includes('thunder')?95:symbol.includes('sleet')?66:symbol.includes('snow')?71:
   symbol.includes('showers')?80:symbol.includes('rain')?61:symbol.startsWith('fog')?45:
   details.cloud_area_fraction<15?0:details.cloud_area_fraction<45?1:details.cloud_area_fraction<85?2:3;
  const temp=Math.round(details.air_temperature);
  return {temp,high:Math.round(Math.max(details.air_temperature,...temps)),
   low:Math.round(Math.min(details.air_temperature,...temps)),summary:condition(code),next24:true};
 }
}
export async function searchWeatherCities(name){
 const data=await getJson(searchUrl,{name,count:8,language:'zh',format:'json'});
 return (data.results??[]).filter(item=>validCoords(item)&&typeof item.name==='string').map(item=>({
  name:item.name,details:[...new Set([item.admin1,item.country].filter(s=>s&&s!==item.name))].join(' · '),
  latitude:item.latitude,longitude:item.longitude,
 }));
}
function currentCoordinates(){
 return new Promise((resolve,reject)=>{
  if(!navigator.geolocation){reject(Error('这台设备暂时无法定位，可以手动选城市'));return}
  navigator.geolocation.getCurrentPosition(
   ({coords})=>resolve(coords),
   error=>reject(Error(error.code===1?'定位未授权，可以手动选城市':'暂时定位不到，可以重试或手动选城市')),
   {enableHighAccuracy:false,maximumAge:60000,timeout:8000},
  );
 });
}

export function createPhoneWeather(accountId){
 const localKey='be-phone-weather-v1:'+accountId;
 let saved;
 try{saved=JSON.parse(localStorage.getItem(localKey))}catch{}
 let selection=saved?.selection;
 if(selection?.mode!=='device'&&!(selection?.mode==='city'&&validCoords(selection)))selection=null;
 let forecast=selection?saved?.forecast:null;
 const widgets=new Set();
 let dialog,job,message='',generation=0,lastAttempt=0,timer=0;
 function persist(){
  try{localStorage.setItem(localKey,JSON.stringify({selection,forecast}))}catch{}
 }
 function weatherEffect(){
  const summary=forecast?.summary||'';
  return /雪/.test(summary)?'snow':/雷/.test(summary)?'storm':/雨/.test(summary)?'rain':/雾/.test(summary)?'fog':/云|阴/.test(summary)?'cloud':/晴/.test(summary)?(new Date().getHours()<6||new Date().getHours()>=18?'night':'sun'):'none';
 }
 function update(){
  for(const widget of widgets){if(!widget.isConnected){widgets.delete(widget);continue}
  const effect=weatherEffect();
  widget.dataset.weatherEffect=effect;
  const desktop=widget.closest('.beDesktop');if(desktop)desktop.dataset.weatherEffect=effect;
  const label=selection?.mode==='city'?selection.name:selection?'当前位置':'天气';
  widget.querySelector('[data-weather-city]').textContent=label;
  widget.querySelector('[data-weather-summary]').textContent=message||(forecast?.summary??'点这里设置');
  const range=widget.querySelector('.beWeatherRange');
  range.setAttribute('aria-label',forecast?.next24?'未来 24 小时温度范围':'当天温度范围');
  widget.querySelector('[data-weather-range-period]').textContent=forecast?.next24?'未来 24 小时':'';
  widget.querySelector('[data-weather-temp]').textContent=forecast?forecast.temp+'°':'';
  widget.querySelector('[data-weather-high]').textContent=forecast?'H '+forecast.high+'°':'';
  widget.querySelector('[data-weather-low]').textContent=forecast?'L '+forecast.low+'°':'';
  }
 }
 function refresh(force=false){
  if(!selection)return;
  if(job)return job;
  if(!force&&Date.now()-lastAttempt<refreshInterval)return;
  const place=selection,version=generation;
  lastAttempt=Date.now();
  message=forecast?'':'正在更新…';update();
  job=(async()=>{
   try{
    const coords=place.mode==='device'?await currentCoordinates():place;
    if(version!==generation)return;
    const next=await fetchLocalForecast(coords);
    if(version!==generation)return;
    forecast=next;message='';persist();
   }catch(e){
    if(version!==generation)return;
    message=forecast?forecast.summary+' · 上次更新':e.message||'天气更新失败，点这里重试';
   }finally{
    if(version===generation){job=null;update()}
   }
  })();
  return job;
 }
 function choose(place){
  if(place.mode===selection?.mode&&(place.mode==='device'||place.latitude===selection.latitude&&place.longitude===selection.longitude)){refresh(true);return}
  selection=place;
  forecast=null;
  generation++;
  job=null;
  persist();
  refresh(true);
 }
 function openOptions(){
  if(!dialog){
   dialog=document.createElement('dialog');
   dialog.className='phone-panel phone-weather-panel';
   dialog.innerHTML=`<h2>天气</h2>
    <button type="button" data-location>使用当前位置</button>
    <form data-city-form>
     <label>城市<input name="city" type="search" placeholder="如 上海、巴黎" maxlength="80" required></label>
     <button type="submit">搜索城市</button>
    </form>
    <p data-weather-status role="status"></p><div data-city-results></div>
    <small>天气数据来自 <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> 或 <a href="https://docs.api.met.no/" target="_blank" rel="noopener">MET Norway</a>，温度四舍五入。<br>使用定位时，会把近似坐标发送给天气服务。</small>
    <form method="dialog"><button type="submit">关闭</button></form>`;
   document.body.append(dialog);
   const status=dialog.querySelector('[data-weather-status]');
   const results=dialog.querySelector('[data-city-results]');
   const locationButton=dialog.querySelector('[data-location]');
   const cityForm=dialog.querySelector('[data-city-form]');
   let searchGeneration=0;
   locationButton.onclick=()=>{
    searchGeneration++;
    choose({mode:'device'});
    dialog.close();
   };
   cityForm.onsubmit=async event=>{
    event.preventDefault();
    const name=cityForm.elements.city.value.trim();
    if(name.length<2){status.textContent='请输入至少两个字符的城市名';return}
    const version=++searchGeneration;
    results.replaceChildren();status.textContent='正在搜索…';
    try{
     const places=await searchWeatherCities(name);
     if(version!==searchGeneration)return;
     status.textContent=places.length?'选择一个城市':'没找到这个城市，试试全名或拼音';
     for(const {name,details,latitude,longitude} of places){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=[name,details].filter(Boolean).join(' · ');
      button.onclick=()=>{choose({mode:'city',name,latitude,longitude});dialog.close()};
      results.append(button);
     }
    }catch{if(version===searchGeneration)status.textContent='城市搜索暂时不可用，请重试'}
   };
   dialog.addEventListener('close',()=>{searchGeneration++});
  }
  if(!dialog.open)dialog.showModal();
 }
 function onVisible(){
  clearTimeout(timer);timer=0;
  for(const widget of widgets)if(!widget.isConnected)widgets.delete(widget);
  if(document.hidden||!widgets.size)return;
  refresh();timer=setTimeout(onVisible,selection?Math.max(1000,refreshInterval-(Date.now()-lastAttempt)):refreshInterval);
 }
 window.addEventListener('focus',onVisible);
 window.addEventListener('online',()=>{if([...widgets].some(w=>w.isConnected))refresh(true)});
 document.addEventListener('visibilitychange',onVisible);
 return {
  effect:weatherEffect,
  unmountAll(){clearTimeout(timer);timer=0;widgets.clear()},
  mount(element){
   widgets.add(element);
   element.onclick=openOptions;
   update();
   onVisible();
  },
 };
}
