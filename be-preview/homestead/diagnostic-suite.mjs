export const scenarios=[
 ['spawn','出生点','定位后保持镜头静止。'],
 ['forest','茂密森林内部','定位至可通行的密林，保持镜头静止。'],
 ['water','溪流及海岸附近','定位至岸边，保持镜头静止。'],
 ['overview','全岛俯视','恢复默认全岛镜头并保持静止。'],
 ['walk','第一人称移动','采样期间持续使用摇杆或 WASD 行走，不采集或建造。'],
 ['avatar','第三人称人物移动','先启用并加载已有3D人物，采样期间点击可通行地面让人物移动。'],
 ['building','建筑及家具密集区域','先进入已有建筑及家具密集区；没有此区域时跳过，不创建测试建筑。']
];
export function validateScenario(id,p){
 const a=p.start??{},b=p.end??{},motion=p.motion??{};
 if(p.interrupted||p.durationMs<9800||p.durationMs>11000||p.overflow||p.frames<2)return '采样中断、时长不足或有效帧不足';
 if(a.firstPerson!==b.firstPerson)return '采样期间切换了镜头模式';
 if(p.contextLost)return 'WebGL 上下文中断';
 if(id==='spawn'&&(!a.firstPerson||!a.atSpawn||(motion.camera>1||(motion.rotationRadians??0)>.35)))return '未在出生点静止采样';
 if(id==='forest'&&(!a.firstPerson||!(a.trees>=8)||(motion.camera>1||(motion.rotationRadians??0)>.35)))return '未在密林内静止采样（12米内至少8棵树）';
 if(id==='water'&&(!a.firstPerson||!(a.waterDistance<=5)||(motion.camera>1||(motion.rotationRadians??0)>.35)))return '未在距水边5米以内静止采样';
 if(id==='overview'&&(a.firstPerson||!a.overview||(motion.camera>1||(motion.rotationRadians??0)>.35)||Math.abs(a.zoom-b.zoom)>2))return '未保持默认全岛俯视';
 if(id==='walk'&&(!a.firstPerson||!(motion.camera>=2)))return '第一人称实际移动不足2米';
 if(id==='avatar'&&(a.firstPerson||!a.avatarReady||!(motion.avatar>=2)))return '第三人称模型未就绪或实际移动不足2米';
 if(id==='building'&&(!a.firstPerson||!(a.nearBuildings>=1)||!(a.nearFurniture>=3)))return '附近无满足条件的建筑与至少3件已摆放家具';
 return null;
}
export function resourceSummary(start,end,entries){
 const rows=entries.filter(r=>r.startTime>=start&&r.startTime<=end&&(()=>{try{const u=new URL(r.name);return u.origin===location.origin&&u.pathname.includes('/homestead/')}catch{return false}})());
 return {requests:rows.length,transferBytes:rows.reduce((n,r)=>n+(r.transferSize||0),0),cachedOrUnreported:rows.filter(r=>!r.transferSize).length,maxDurationMs:Math.max(0,...rows.map(r=>r.duration)),totalDurationMs:rows.reduce((n,r)=>n+r.duration,0)};
}
