# 家园建筑库 V0.10.1.142

## 实现
- 保留 V141 原来六套预设，新增十套可编辑预设，独立 Lv.1–5 筛选（不设置建造等级门槛），按当前等级生成缩略图。每一个新图纸使用同一 plan/levels/cells/walls/stairs 数据结构，2D、实际 3D、屋顶切换、复制到自定义图纸、材料工程量、已有地基和建造流程。
- Lv1 三套 29.9–32.7 m²，Lv2 三套 62.6–65.3 m²，Lv3 三套 155.2–166.1 m²，另有地中海 DXF 适配 Lv4 334.9 m²。原有六套不改布局、ID 或存档迁移。
- 新增可采集原木墙材和可制作石砖，直接使用既有库存/批量配方与建造扣料；四坡及曼萨尔屋顶、半木构架、可选外部哥特窗框。屋面和木构架采用共享实例几何。外部窗口源资源只有 2 个材质 primitive，GLB 约5 KB，已将实际几何标准化用于实时预览；其余三份 GLB 仅存资源库，未接入编辑器。首次进入不下载完整资源包。
- 所有新图纸均通过实际楼板/墙门及楼梯连通图检查（关闭墙与窗不可通过；验证的是开门后的可达性），既有碰撞、家具、道路、地形及生态规则仍适用。无改变自然岛屿或玩家建筑。
- [原始图纸、下载与许可记录](architecture-sources/README.md)

## 实际测试
- Node 全回归：44/44；原有六套包含双人床、床头柜、衣柜、沙发、茶几组合测试；新增9个 Lv1–3 预设逐套验证面积、序列化、可编辑复制、耗材、连通、沙发碰撞；Lv4 DXF 两层楼板/楼梯连通。
- Chromium 真实 WebGL（软件 ANGLE/SwiftShader，不是 iPhone Safari）：
  - 正式 lab.html：从家园打开建造，切换 Lv3，选择预设，读取 2D 平面图，复制到可编辑图纸并保存；无页面异常。
  - 正式岛地形、测试专用独立存档、真实 planConstruction 放置双翼田园住宅，实际键盘行走。关闭入口门停在门外 z=27.80，打开门后走到 z=24.54、indoorLocation=0楼（屋基 y=17.65），检验不同门状态的碰撞；室内家具放置，双人床生成两套独立 entry/exit/lie 位置和动作（未实际执行双人睡觉动画）。
  - 独立 WebGL 预览 (800×560, DPR1)：原木小屋58 calls/1858 triangles；双翼田园住宅110/3758；曼萨尔宅邸148/7114；一楼剖开71/4022。
  - 岛上第一人称室内 10秒 (390×844, 流畅, DPR 1, shadows off) 13.22 avg FPS, 4.61 minimum, 5.00 1% low, CPU 6.60ms, software GPU 75.16ms, 182 draw calls, 83,496 triangles. [报告](architecture-validation/software-profile.json)。资源在采样窗口内无下载。并非同镜头 V141 vs V142 的性能差值或真机验收。
- [真实 QA WebGL 预览](architecture-preview.html)、[原木小屋](architecture-validation/pioneer-1836-outside.jpg)、[双翼田园住宅](architecture-validation/pocock-double-outside.jpg)、[曼萨尔屋内剖面](architecture-validation/heritage-mansard-cut.jpg)、[真实建造 UI](architecture-validation/gallery.jpg)、[编辑图纸](architecture-validation/edit.jpg)、[第一人称卧室](architecture-validation/first-person-bedroom.jpg)。截图由实际 Chromium WebGL/Canvas 渲染，不是 AI 生成效果图。

## 未完成
- Vaux/Bicknell/Biltmore/Versailles进一步逐张转译，高级庄园与宫殿正式预设、完整多翼与连廊、曲墙/圆房、U形与旋转楼梯、地下室、彩玻/穹顶/镜廊、大理石及金饰、加工台、房间级LOD和真正室内外照明隔离，尚未发布。Lv4 只是单个新适配图纸，Lv5保留原有住宅，Lv6未上线。
- iPhone Safari 真机 30FPS、多角色逐房通行和家具动作、所有新图纸现场实景的完整验收仍待进行。软件渲染不能替代真机；未宣称已通过这些项。
