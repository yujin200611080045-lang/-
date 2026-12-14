# 小手机 · 个人后台消息

这个模板用来把后台消息部署到玩家自己的 Cloudflare 账号。每份部署拥有独立的消息队列、收件箱和通知密钥。项目只保存准备投递的短消息、角色和面具标识以及设备订阅。

[在 Cloudflare 部署](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fyujin200611080045-lang%2Fbe-role-messages-worker)

1. 打开小手机的「设置 → 后台消息」，复制个人配对密钥，再点「在 Cloudflare 部署」。
2. 登录自己的 Cloudflare，根据部署页说明选择自己的 GitHub 账号。在 `PAIRING_KEY` 中粘贴配对密钥。若部署页未显示该字段，部署后在 Worker 的「Settings → Variables and Secrets」添加同名 Secret 并保存。
3. 复制部署完成后显示的 `https://…workers.dev` 地址，回到小手机「后台消息」验证并绑定。
4. iPhone 从主屏幕打开小手机。在「后台消息」开启系统通知，按「15 秒后发送测试消息」，然后锁屏检查。

在单聊里发送「三分钟后给我发消息」或「5 分钟后提醒我喝水」。聊天里显示登记成功时间后，可以关闭页面。定时任务支持 10 秒到 7 天，并可在「后台消息」取消。到点保存聊天消息后再尝试通知。断网或系统通知关闭时，重新打开小手机可补收最近 30 天的消息。

Worker 接受小手机正式站点的浏览器请求，配对密钥验证与消息处理在玩家自己的 Cloudflare 中完成。系统通知只显示通用提示，VAPID 密钥由 Worker 生成并保存。玩家的模型 API Key 与完整聊天记录留在本机。当前版本包含聊天约定的定时发送，角色自行决定何时联系由后续认知功能接入。

## 命令行部署

也可以在模板根目录用 `npm ci`、`npm run deploy` 发布，再用 `npm exec -- wrangler secret put PAIRING_KEY` 写入小手机生成的密钥。Durable Object 迁移使用 SQLite，支持 Workers 免费方案。

小手机源仓库中的 `role-message-service/` 是模板的源码。集成测试文件与前端解析器一起保留在小手机仓库中。独立部署模板只包含发布所需文件。
