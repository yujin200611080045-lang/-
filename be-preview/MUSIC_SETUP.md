# 音乐 App（V0.10.1.174）

音乐 App 位于小手机桌面，Audius 默认公开曲库、网易云可选扫码绑定；搜索、收藏、进度、播放队列和歌词使用同一播放器。离开 App 不销毁音频实例。收藏保存于现有独立玩家存档，登录凭证不进入存档。

部署：静态主页无需改动。将 be-preview/api/music.js 部署为与 lab.html 相同域名的 /api/music（Vercel Node.js function，项目 Root Directory 为 be-preview）。如果现有静态站不支持函数，需要通过同源反向代理连接该函数，不能把登录凭证发往陌生公共代理。

运营方服务器环境变量：
- NETEASE_API_BASE：自己控制、经核验的 HTTPS 网易云第三方 API 服务。不得使用共享账号或解灰、解锁功能；应核实接口授权、服务条款。
- MUSIC_SESSION_SECRET：至少 32 字符的随机密钥，例如 32 随机字节的 hex。只设置在服务端；不要提交 Git。
- AUDIUS_API_KEY：Audius 官方开发者免费计划的公开 API key，可选；如公开无 key 搜索受限则配置。
- AUDIUS_API_BEARER_TOKEN：可选，服务器使用，绝不可公开。

网易云会话经 AES-GCM 加密、绑定小手机账号 ID，浏览器以 Secure HttpOnly SameSite=Strict cookie 保存至 30 天；上游会话可能更早失效，届时重扫。用户不输入网易云密码；接口仅按照所属账号既有权益请求标准音质，不播放试听或尝试绕过版权限制。

验收：先真实搜索 Audius 公共歌曲并确认 iOS Safari 可播；网易云扫码、搜索免费歌曲及会员权益内歌曲、关闭页面后重新进入、切换账号隔离、退出登录；若服务未配置，页面会提示接口不可用，绝不假装已经登录。音乐平台具体接口稳定性及授权仍待部署后验证。
