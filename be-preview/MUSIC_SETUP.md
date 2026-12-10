# 音乐 App（V0.10.1.178）
Audius 使用公开曲库直接搜索和播放；不依赖网易云后端。网易云使用玩家自有账号及其音乐权益，不提供解锁、解灰或共享会员。

## 部署独立网易云服务
当前小手机入口是 GitHub Pages，不能执行 Node.js API。不要将现有小手机站点切换成旧版前端，也不要继续在静态站请求 /api/music。
1. 在 Vercel 新建独立项目，导入此仓库 main，Root Directory 设为 `music-service`，Framework Preset 选 Other。
2. 设置服务端环境变量 `MUSIC_SESSION_SECRET` 为至少 32 字符的稳定随机密钥，绝不提交到 Git。
3. 部署后访问该项目生产 HTTPS 域名下的 `/api/music?action=health`，应返回 service=be-music, configured=true；由真实小手机账号测试跨域、扫码和播放。默认仅允许 GitHub Pages 的 origin；如需其他受控入口，可于服务端设置 MUSIC_ALLOWED_ORIGINS。
4. 仅在确认域名为项目所有者控制后，将 `be-preview/music-service-config.mjs` 的 MUSIC_SERVICE_URL 设置为该生产域名下的完整 /api/music 地址，并更新相应前端模块缓存版本。
默认调用锁定版本的网易云第三方 API 库；可选 NETEASE_API_BASE 仅用于自控的 HTTPS 服务。不得使用陌生公共代理。接口及版权授权、地区限制、上游稳定性仍需实测。
会话使用加密 HttpOnly Secure Partitioned cookie；同时向同一玩家返回不包含明文网易云凭证、绑定账号的加密会话凭据，仅保存于本机浏览器，解决 iOS 跨站 Cookie 阻止问题。有效期至多 30 天；平台会话过期仍需重新扫码。扫码票据短期保存在本机，恢复页面后继续轮询。
验收：Audius 搜索与实际播放、网易云扫码、免费和会员歌曲权益、关闭页面重进、账号隔离、退出登录，以及 iOS Safari 的跨站 cookie 行为。未连接时明确提示仅 Audius 可用，不显示虚假登录。

## 不使用 Vercel：Render 免费 Node Web Service
在 Render Dashboard 选择 New → Web Service，连接本仓库。
- Branch: main
- Root Directory: music-service
- Language: Node
- Build Command: npm install --omit=dev
- Start Command: npm start
- Instance Type: Free（测试/个人使用，闲置会休眠）
- Health Check Path（可选）: /api/music?action=health
- Environment: MUSIC_SESSION_SECRET，使用 Render 随机生成的稳定密钥（至少 32 字符）。
部署完成后复制生产 onrender.com 域名。先验证 /api/music?action=health，再接入前端；免费服务唤醒可能超过前端请求时限，正式接入时需要处理首次唤醒。无需迁移 GitHub Pages。
