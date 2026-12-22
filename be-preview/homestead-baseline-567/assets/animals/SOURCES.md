# 家园动物模型

这些 GLB 随应用分发。作者均将下列资源以 [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) 发布，可免费商用及再分发。

| 文件 | 作者与来源 | 工程处理 |
| --- | --- | --- |
| shiba、husky、cow、horse、whiteHorse、alpaca、deer、fox、donkey | Quaternius，[Ultimate Animated Animal Pack](https://quaternius.com/packs/ultimateanimatedanimals.html)，亦收录于 [Poly Pizza](https://poly.pizza/bundle/Animated-Animal-Pack-ILAPXeUYiS)。从 [quaternius-showcase 的带授权说明镜像](https://github.com/trebeljahr/quaternius-showcase/blob/main/LICENSES.md)取得 GLB。 | 保留家园用到的原始动画、骨骼及材质，移除其他动作并去除重复关键帧。 |
| pug、sheep、pig | Quaternius，[Farm Animal Pack](https://quaternius.com/packs/farmanimal.html)，亦收录于 [Poly Pizza](https://poly.pizza/bundle/Farm-Animal-Pack-1kUvRTPLzT)。使用作者上传到 [OpenGameArt](https://opengameart.org/content/lowpoly-animated-farm-animal-pack) 的原版 Blender 文件及包内授权。 | 导出 GLB，烘焙原骨骼约束，保留站立、步行、慢走、跑动及跳跃。 |
| cat | Quaternius，[Animal Pack Vol. 2](https://opengameart.org/content/animated-animales-low-poly)，另见 [Poly Pizza 猫咪](https://poly.pizza/m/2f54vbV0In)。 | 原版 Blender 文件导出 GLB，按作者预览还原旧版材质槽配色，保留 Idle 和 Walking。 |
| corgi、duck、chicken | Gobkit，[CC0 资源目录](https://gobkit.com/api/free) 中的 Corgi、Duck、BrahmaChicken。 | 保留原有骨骼、纹理、待机及行走。 |

运行时按品种统一缩放和摆正脚底。animal-models.mjs 定义资源和动作映射。外观与画质调整保留存档里的品种、毛色选项和照料状态。
