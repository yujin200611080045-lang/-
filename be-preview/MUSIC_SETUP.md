# 音乐 App（V0.10.1.178）
Audius 使用公开曲库直接搜索和播放；不依赖网易云后端。网易云使用玩家自有账号及其音乐权益，不提供解锁、解灰或共享会员。

## 部署独立网易云服务
当前小手机入口是 GitHub Pages，不能执行 Node.js API。不要将现有小手机站点切换成旧版前端，也不要继续在静态站请求 /api/music。
1. 在 Vercel 新建独立项目，导入此仓库 main，Root Directory 设为 `music-service`，Framework Preset 选 Other。
2. 设置服务端环境变量 `MUSIC_SESSION_SECRET` 为至少 32 字符的稳定随机密钥，绝不提交到 Git。
3. 部署后访问该项目生产 HTTPS 域名下的 `/api/music?action=health`，应返回 service=be-music, configured=true；由真实小手机账号测试跨域、扫码和播放。默认仅允许 GitHub Pages 的 origin；如需其他受控入口，可于服务端设置 MUSIC_ALLOWED_ORIGINS。
4. 仅在确认域名为项目所有者控制后，将 `be-preview/music-service-config.mjs` 的 MUSIC_SERVICE_URL 设置为该生产域名下的完整 /api/music 地址，并更新相应前端模块缓存版本。
默认调用锁定版本的网易云第三方 API 库；可选 NETEASE_API_BASE 仅用于自控的 HTTPS 服务。不得使用陌生公共代理。接口及版权授权、地区限制、上游稳定性仍需实测。
会话使用加密 HttpOnly Secure Partitioned cookie，绑定玩家账号，有效期至多 30 天；浏览器隐私限制或平台会话过期时可能需要重新扫码。浏览器不受支持时不能保证持续登录。
验收：Audius 搜索与实际播放、网易云扫码、免费和会员歌曲权益、关闭页面重进、账号隔离、退出登录，以及 iOS Safari 的跨站 cookie 行为。未连接时明确提示仅 Audius 可用，不显示虚假登录。
