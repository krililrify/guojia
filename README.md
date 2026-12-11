# guojia · 纯静态 VIP 节点与权益

原生 HTML / CSS / JavaScript，直接部署 `public/` 到 Cloudflare Pages。无运行依赖、构建依赖、服务端函数、登录、数据库或在线保存接口。

## 部署

在现有 GitHub 连接的 Pages 项目中设置：

| 配置 | 值 |
| --- | --- |
| 框架预设 | None |
| 构建命令 | 留空 |
| 构建输出目录 | `public` |
| 根目录 | 仓库根目录 |

提交本次全部文件变更（包括删除旧文件），等待 Pages 部署。旧 `public/_worker.js` 必须随本次提交删除，不能只覆盖新增文件。

项目配置已无任何数据库 / KV / R2 绑定，不需要创建存储资源或配置管理员 Secrets。现有 Pages 控制台中如有手动创建的旧绑定，请在生产和预览环境中解除；旧管理员变量也不再使用。本次没有删除账户里的原数据库，保留其回退备份用途。

Pages 自动将 `admin.html` 映射为 `/admin`；`_redirects` 将 `/admin/` 统一到 `/admin`。根目录 `404.html` 让已删除的接口路径返回 404，不会回退到前台页面。参见 [Cloudflare 静态路由文档](https://developers.cloudflare.com/pages/configuration/serving-pages/)。

## 本地参数编辑器

打开 `/admin`。所有修改只存在当前浏览器内存中，刷新前请导出；不上传文件、不保存到线上、不请求 GitHub API。

1. 在“卡片权益设置”修改 VIP1 / VIP2 / VIP3 简介、设备数、设备说明、服务支持开关、服务名称和平台。有效输入实时同步到预览。
2. 在“添加线路组”选择国家 / 地区、名称、节点数量、最低 VIP 等级、历史状态、备注和排序。填写时预览草稿，点击“应用线路组到本地”纳入导出配置。
3. 列表中的“编辑 / 删除”管理线路组。“国家 / 地区批量管理”可更换 ISO 代码或删除该国家 / 地区所有线路组。原项目把国家和地区统一存于 `country` 字段，没有独立地区表；继续沿用该结构和国旗规则。
4. “导入 JSON”读取完整配置文件；“完整 JSON”可编辑包括扩展字段在内的全部数据。校验失败保留原配置，不使用默认数据替代。
5. “恢复默认配置”恢复本次页面载入的项目 JSON（迁移后的真实生产配置）。不会恢复为旧代码中的示例数据。
6. 点击“导出完整 JSON”下载 `config.json`。线路组草稿、无效权益和未应用 JSON 草稿需要先处理，避免导出遗漏。
7. 用下载文件直接替换仓库 `public/config.json` 并提交 GitHub；等待 Pages 自动部署。

预览是内嵌的真实前台 `/?preview=1`，使用同一 HTML、CSS、脚本和计算逻辑。草稿只通过同源消息送入预览。前台保留 `?vip=1/2/3` 高亮，仍每 30 秒检查静态配置更新。

## 完整配置结构

`public/config.json` 同时供前台、编辑器、导入、导出和预览使用。

| 字段 | 说明 |
| --- | --- |
| `schema_version` | 当前为 `1` |
| `nodes` | 线路组完整字段：`id, country, name, status, tiers, note, sort_order, updated_at, quantity` |
| `cards` | 三档完整权益，包含 `tier, tagline, devices, device_note, service_enabled, service_label, service_names, platforms` |
| `updated_at` | 配置更新时间 |
| `metadata` | 原始配置元数据数组，完整保留所有键和值；表单修改时同步相应已知键 |

`nodes` 和 `cards` 是展示的权威来源；`metadata` 保留迁移记录和扩展配置，不再通过它计算展示内容。顶层、节点、权益、元数据行中的额外字段都会无损保留；校验不裁剪字符串、不重建字段白名单。节点旧记录缺少 `quantity` 时，仍按原规则计为 1。未更改最低等级时，编辑线路组保留旧 `tiers` 多选数组；只有明确更改等级才替换归属。

节点数量仍为 1–200，设备数仍为 1–999 的整数或递增区间。VIP1 起的线路计入三档；VIP2 起计入 VIP2 / VIP3；VIP3 仅计入 VIP3。每组每档只计算一次，历史 `outage` 不减少支持范围。前台继续按国家去重展示支持范围，不额外改为节点数量展示。

## 迁移与验证

生产快照、实际表结构说明和核对结果见 `docs/MIGRATION.md`、`docs/production-snapshot.json`。15 个线路组、17 条展示元数据和真实三档权益均已迁移；VIP3 设备数保留生产值 `3–20`。没有以旧代码默认配置覆盖生产设置。

```bash
node scripts/serve.mjs
# http://127.0.0.1:8788，编辑器 /admin
node scripts/check.mjs
node --test tests/*.test.mjs
```

需要 Node.js 22.13 或以上，无需安装依赖。有 npm 的环境也可以使用 `npm run dev`、`npm run check`、`npm test`。

改造前原有 39 项测试通过。改造后保留国家展示和计算测试，将已移除的数据库事务、登录和 API 测试替换为静态配置、迁移完整性、校验、编辑及无损往返测试；不能把这些已删除功能的旧测试表述为仍在运行。

## 文件结构

```text
public/
  index.html, app.js       前台展示
  admin.html, editor.js    浏览器本地参数编辑器
  config.json             唯一展示配置文件
  config-model.js         共享校验、编辑和无损导入导出
  status-model.js          原有业务计算（未修改）
  vip-config.js            原有权益字段校验
  countries.js             原有国家和国旗规则（未修改）
  styles.css               保留前台视觉，附加编辑器样式
  _headers, _redirects      Pages 静态头和路由
  404.html                 不存在的页面 / 接口返回 404
scripts/                   无依赖本地预览与检查
 tests/                    静态架构回归测试
 docs/                     迁移证据（不部署到 public）
wrangler.toml              仅 Pages 项目及输出目录
```
