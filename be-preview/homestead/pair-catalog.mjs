// Positions are relative to the two actors, not to the camera. Units are avatar heights.
const rows=[
 ['肩并肩比耶','side',.65,'peace'],['双人拼心','side',.49,'heart'],['单手托脸','side',.66,'cheek-one'],['双手捧脸','side',.68,'cheek-two'],['歪头贴贴','side',.60,'tilt'],['脸颊相靠','side',.56,'cheek-touch'],['牵手看镜头','side',.63,'hands'],['十指相扣','side',.62,'fingers'],['面对面拥抱','face',.38,'hug'],['侧面拥抱','side',.40,'side-hug'],['背后拥抱','rear',.35,'rear-hug'],['摸头','side',.49,'pat'],['兔耳恶作剧','side',.49,'ears'],['开心大笑','side',.70,'laugh'],['并肩坐在草地上','side',.65,'sit'],['靠着对方肩膀','side',.59,'lean'],['两人一起趴在床上','bed',.68,'prone'],['面对面互看','face',.70,'look'],['一起蹦跳','side',.75,'jump'],['自然行走抓拍','side',.74,'walk'],['手牵手转圈','face',.52,'spin'],['一方张开双手，另一方主动靠近拥抱','face',.38,'invite-hug'],['互相摸头','side',.49,'mutual-pat'],['轻轻打闹','face',.65,'playful'],['牵手散步','side',.63,'hand-walk']
];
export const photoPoses=rows.map(r=>r[0]);
const aliases={'两人一起比心':'双人拼心','拥抱':'面对面拥抱','牵手':'牵手看镜头','并肩散步':'自然行走抓拍','依靠肩膀':'靠着对方肩膀','双人舞':'手牵手转圈'};
export const pairActions=[...photoPoses,...Object.keys(aliases)];
export function pairSpec(name){const row=rows.find(r=>r[0]===(aliases[name]??name));return row&&{name:row[0],layout:row[1],spacing:row[2],motion:row[3],duration:['walk','spin','hand-walk','mutual-pat','playful'].includes(row[3])?4:3.2};}
