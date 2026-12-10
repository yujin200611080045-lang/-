# 小手机联机服务 · 第一阶段

本目录为待部署的真实社交服务模块。前端使用当前账号服务的同源 `/social/*` 路由，沿用原有 Bearer 会话，不使用模拟数据，也不会因后端未部署而改变已有存档。

## 接入当前账号 Worker

1. 在现有 D1 数据库执行 `schema.sql`（全部为独立 social_* 表与索引，幂等追加；不会修改、删除或迁移现有个人数据）。
2. 在账号 Worker 中导入 `socialRoute`，按现有服务的授权与 CORS 逻辑处理 OPTIONS。请求路径以 `/social/` 开头时，**先执行原有登录会话验证**，再将经过验证的 user (至少 id、username) 和实际 D1 binding 传给模块：
   ```js
   import {socialRoute} from './social.mjs';
   // Inside existing fetch handler after authenticating the bearer:
   if (url.pathname.startsWith('/social/')) {
     return applyExistingCors(await socialRoute(request, env.DB, authenticatedUser));
   }
   ```
   上述 DB 和 CORS 函数仅是示意，使用原服务已有的绑定名称和 CORS 实现。不要信任请求 JSON 里的账号 ID，不要对外暴露数据库管理接口。
3. 发布原 Worker 后，以两个独立已授权测试账号验证公开、申请、私聊、混合群、拒绝、退群与跨身份访问限制。勿使用用户真实私人聊天作为测试素材。

## 行为与边界

- 四种身份关系统一为独立身份 ID；角色卡的本机编号仅返还所属玩家，角色公开编号由后端生成。默认不公开玩家昵称或任何角色。
- 好友须接受申请；解除好友后不能继续私聊发送。混合群须接受邀请后才能读取/发送；退群后禁止访问。所有读写以当前账号所属的明确身份鉴权。
- 私聊房间按双方身份确定，防止重复；消息采用客户端幂等 ID；每身份每分钟最多 60 条。
- 查询返回最近 100 条消息；前端仅在联机大厅前台低频同步，退出停止轮询。此阶段不声称 WebSocket、后台自动回复或连续自主社交。
- 角色回复由玩家主动授权调用其本机模型预设，生成后人工审核再发送；不上传完整角色卡、世界书、认知或 API Key 到联机数据库。
- 后续：可靠分页、拉黑/举报/管理、群成员新增、跨玩家角色自主决策、认知中枢独立社交记忆、后台执行与推送。

## 本地验证

`node --test social-service/social.test.mjs` (Node 22.13+，使用内存 SQLite 模拟 D1 的 prepare/bind/batch；不是生产 D1 实机测试)。
