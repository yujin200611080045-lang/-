export const crops={
 wheat:{name:'小麦',minutes:5,harvest:3,leaf:'#889c57',fruit:'#cfb065',shape:'grain'},
 carrot:{name:'胡萝卜',minutes:7,harvest:3,leaf:'#789156',fruit:'#cb854b',shape:'root'},
 potato:{name:'土豆',minutes:9,harvest:4,leaf:'#788455',fruit:'#b89970',shape:'root'},
 tomato:{name:'番茄',minutes:12,harvest:4,leaf:'#6f8c5d',fruit:'#bd674e',shape:'vine'},
 strawberry:{name:'草莓',minutes:10,harvest:3,leaf:'#6f965c',fruit:'#b86058',shape:'berry'},
 blueberry:{name:'蓝莓',minutes:14,harvest:3,leaf:'#74995b',fruit:'#647da3',shape:'berry'},
 blackberry:{name:'黑莓',minutes:16,harvest:3,leaf:'#688d58',fruit:'#514553',shape:'berry'},
 pumpkin:{name:'南瓜',minutes:18,harvest:2,leaf:'#729056',fruit:'#cf8b50',shape:'gourd'},
 sunflower:{name:'向日葵',minutes:14,harvest:3,leaf:'#788f56',fruit:'#d6b669',shape:'sun'},
};
export const animalProducts={milk:'牛奶',wool:'羊毛',egg:'鸡蛋',duckEgg:'鸭蛋',truffle:'松露'};
export const farmItems=Object.fromEntries([
 ...Object.entries(crops).flatMap(([id,crop])=>[[id,{name:crop.name,icon:'grass'}],['seed:'+id,{name:crop.name+'种子',icon:'flower'}]]),
 ...Object.entries(animalProducts).map(([id,name])=>[id,{name,icon:'root'}]),
 ['animalFeed',{name:'饲料',icon:'grass'}],
]);
