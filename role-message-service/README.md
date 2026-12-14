# 小手机角色消息

独立的 Cloudflare Worker。前端仍从现有 GitHub Pages 发布，Worker 通过现有购买账号服务的 `/session` 验证身份，每个账号使用一个 SQLite Durable Object。服务端保存任务、消息以及设备推送订阅。

首版支持在单聊中发送「三分钟后给我发消息」「5 分钟后提醒我喝水」「十秒后跟我说“我到了”」。收到登记成功时间后，可以关闭页面。倒计时从服务端登记开始，支持 10 秒到 7 天。待发送任务可在「设置 → 角色消息」取消。到点先保存消息，随后尝试系统推送。手机断网或系统通知关闭时，重新打开小手机仍可补收最近 30 天的消息。已有角色卡和面具用于把消息归入对应私聊。

单聊当前使用本地解析的指令和约定文案。上传内容限于准备投递的短消息、会话标识及设备订阅。玩家的模型 API Key 和完整聊天历史留在设备。首版接购买账号。角色基于作息、关系和认知在后台自行选时、生成新内容属于下一阶段，能复用此处的投递链路。

## 部署

在已有免费 Cloudflare 账号用 Wrangler 发布独立的 `be-role-messages` Worker。项目现有账号服务使用 `yujinai.workers.dev` 子域，此配置假设新 Worker 同属该账号。如更改 Worker 地址，同时修改前端 `phone-role-messages.mjs`。前端 origin 当前为 `https://yujin200611080045-lang.github.io`。

1. 在本目录执行 `npm ci`、`npm test`，通过后运行 `npm run deploy`。
2. 在本地生成一对 VAPID 密钥，例如运行 `npm exec -- web-push generate-vapid-keys`。用 `npm exec -- wrangler secret put VAPID_PUBLIC_KEY` 和 `npm exec -- wrangler secret put VAPID_PRIVATE_KEY` 分别登记。保存一份密钥以便迁移，生产环境轮换后设备需重新订阅。
3. 带正式前端的 Origin 请求 Worker 的 `/health`，确认 `ok` 和 `push` 都为 `true`，再发布 GitHub Pages 前端。
4. 在 iPhone 从主屏幕打开小手机，到「设置 → 角色消息」开启系统通知。约定「三分钟后提醒我喝水」并记下确认时间。锁屏，检查通知与聊天记录。再关闭通知或让手机断网复测，重新打开小手机应补收且只出现一条。锁屏弹窗时间受设备联网状态和系统通知设置影响。

消息记录与推送重试分开，客户端按服务端消息编号去重。锁屏通知只展示通用提示。Worker 存储、闹钟恢复和推送失败使用本地 Cloudflare 运行时验证，真实手机推送需在部署后联调。
