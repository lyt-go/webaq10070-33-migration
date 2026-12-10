# 构建溯源审查台

登记构建产物溯源，核对编译版本中的依赖列表与签名摘要。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   ├── src/legacy-redirect.ts 根路径旧书签 → 发布前缀的一次性兼容映射
│   ├── desk.html / desk.js / bulletin.js  现场简报独立入口（编辑台 + 安全渲染）
│   ├── server.mjs            生产发布静态服务器（/review-release 挂载 + 旧根 302）
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）与生产 base
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

### 部署前缀（生产发布）

工作台（`index.html` + Vue 应用）与现场简报（`desk.html` + `desk.js`）统一发布在
实际部署前缀 `/review-release/` 下。`vite.config.ts` 会把该前缀写入构建 `base`，
产物中的脚本、样式与入口引用全部带前缀（如 `/review-release/assets/app-*.js`），
因此把 `dist/` 放到 `/review-release/` 挂载后不会再出现根目录脚本 404、空工作区。

- 默认生产前缀：`/review-release/`（`vite build` 生产模式自动启用）。
- 更换前缀：构建时设置 `VITE_BASE`（也兼容 `VITE_BASE_URL`、`BASE_PATH`、`BASE_URL`），
  例如 `VITE_BASE=/release/ npm run build`；不带首尾斜杠也会自动规范化。
- 本地 `npm run dev` 默认仍从站点根 `http://127.0.0.1:5173/` 提供，不受影响。
- Vue 路由使用 `createWebHistory(import.meta.env.BASE_URL)`，深链
  （如 `/review-release/lock`）与侧边栏跳转都解析在前缀内；直接打开
  `/review-release/index.html` 会规范到前缀根概览。
- 两个页面之间的链接使用相对地址（`index.html` 里的 `desk.html`、`desk.html` 里的 `./`），
  无论前缀是什么，互跳都留在同一次发布范围内。

生产静态服务器（零依赖，带前缀挂载、SPA 深链回退与旧根书签 302）：

```bash
cd frontend
npm run build
npm run serve:release            # 默认 http://127.0.0.1:8090/review-release/
PORT=9000 RELEASE_PREFIX=/review-release/ npm run serve:release
```

### 根路径旧书签兼容

迁移期间仍有根路径旧书签（如 `http://host/lock`、`/desk.html`）。兼容策略：

1. 两个 HTML 头部各有一段极早执行的内联引导（构建时把 `%BASE_URL%` 替换为真实前缀），
   在业务脚本加载前把根路径旧地址一次性 `location.replace` 到前缀下的等价地址：
   `/lock` → `/review-release/lock`（保留原模块）、`/desk.html` →
   `/review-release/desk.html`、`/` 与 `/index.html` → `/review-release/`（工作台概览，
   不会导到简报）。
2. `src/legacy-redirect.ts` 提供同一套映射，并在工作台 `src/main.ts` 与简报 `desk.js`
   入口兜底；已在前缀内的地址一律不干预。
3. 跳转只做一次且使用 `replace`，历史中不保留旧兼容页，不会形成跳转环，
   也不会重复装载入口脚本；浏览器后退/前进读到的都是前缀下实际可用的版本。
4. 数据仍在同一源的 `localStorage`（`build-trace-desk:entries`、`field-bulletin`），
   旧入口核对与新路径看到的是同一份登记；兼容层不做任何数据复制或自动登记，
   已确认记录改走新路径不会产生同一笔重复登记。

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 构建产物 | `artifact` | 构建产物 | 产物路径、编译版本、签名摘要 |
| 依赖清单 | `dep` | 依赖清单 | 包名、安装版本、许可类型 |
| 锁定文件 | `lock` | 锁定文件 | 文件路径、锁定算法、锁定版本 |
| 许可证审计 | `license` | 许可证审计 | 许可名称、使用范围、合规判定 |
| 漏洞记录 | `vuln` | 漏洞记录 | 漏洞编号、受影响包、严重等级 |
| 补丁管理 | `patch` | 补丁管理 | 补丁编号、目标版本、应用时刻 |
| 构建配置 | `config` | 构建配置 | 配置键、配置值、生效环境 |
| 流水线记录 | `pipeline` | 流水线记录 | 运行编号、触发人、执行时长 |
| 签名验证 | `sign` | 签名验证 | 签名对象、签名算法、验证结果 |
| 环境变量 | `env_var` | 环境变量 | 变量键、脱敏值、注入方式 |
| 镜像层 | `docker` | 镜像层 | 层摘要、创建指令、层体积 |
| 构建缓存 | `cache2` | 构建缓存 | 缓存键、命中次数、失效规则 |
| 回滚记录 | `rollback` | 回滚记录 | 回滚版本、原版本号、回滚原因 |
| 构建标签 | `tag` | 构建标签 | 标签名称、绑定提交、创建时刻 |
| 构建监控 | `monitor` | 构建监控 | 监控项、阈值、当前值 |
| 审计日志 | `audit` | 审计日志 | 操作人、操作名称、操作时刻 |
| 密钥扫描 | `secrets` | 密钥扫描 | 扫描对象、命中规则、处理方式 |
| 部署验证 | `deploy` | 部署验证 | 部署环境、验证脚本、通过标记 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `build-trace-desk:entries` 这一项，或调用 `resetModule(模块)`。
