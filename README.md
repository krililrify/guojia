# guojia · 静态 VIP 权益展示

仅保留前台。没有后台、登录、数据库、在线保存接口或第三方依赖。

## 后续修改：只改一个文件

打开 GitHub 上的 [public/config.json](https://github.com/krililrify/guojia/edit/main/public/config.json)，点击编辑，修改参数并提交到 `main`。Cloudflare Pages 会自动部署，完成后刷新网站即可。

- **设备数量与服务权益**：修改 `cards` 中对应 `tier`（1 / 2 / 3）的内容。
- **国家 / 地区、线路组、节点数量与 VIP 归属**：修改 `nodes`。
- **页面标题等固定文字**：修改 `public/index.html`。

例如，将 VIP3 的设备数量改为 `5–8`：在 `cards` 中找到 `"tier": 3` 的对象，将其 `devices` 值改成 `"5–8"`。

### 三档卡片 `cards`

| 字段 | 用途 |
| --- | --- |
| `tier` | 固定等级 1、2、3，每档保留一个对象 |
| `tagline` | 卡片简介 |
| `devices` | 在线设备数，如 `"1"`、`"3–20"` |
| `device_note` | 设备说明，可填空字符串隐藏 |
| `service_enabled` | 是否支持服务，填 `true` 或 `false`，不加引号 |
| `service_label` | 服务类别，如 AI 与流媒体 |
| `service_names` | 具体服务，可清空 |
| `platforms` | 支持平台，可清空 |

### 线路组 `nodes`

| 字段 | 用途 |
| --- | --- |
| `country` | 两位 ISO 国家 / 地区代码，如 JP、SG、HK、TW |
| `name` | 线路组名称 |
| `quantity` | 节点数量，1–200 的整数 |
| `tiers` | 最低支持等级数组：`[1]`、`[2]`、`[3]`；原多选记录继续兼容 |
| `id` | 唯一 UUID；编辑原有记录时保持原值，复制新增记录时需使用新的 UUID |
| `status` | 保留 available / outage 历史状态，均计入支持范围 |
| `note` | 备注，前台不展示 |
| `sort_order`、`updated_at` | 历史排序与时间字段，常规改文案、数量、权益时可保留 |

前台按 `nodes` 数组顺序首次出现的国家展示；需要调整国家显示顺序，移动对应记录在数组中的位置。

VIP1 起的线路自动计入三档；VIP2 起计入 VIP2 / VIP3；VIP3 仅计入 VIP3。同一国家去重，每组每档只计算一次。前台继续展示支持国家，不改变为按节点数展示。

`schema_version` 保留为 `1`。顶层 `metadata` 是完整迁移保留的历史元数据，前台展示以 `nodes`、`cards` 为准，日常修改无需同步修改历史元数据。顶层 `updated_at` 可按需更新为 ISO 时间。完整历史快照位于 `docs/production-snapshot.json`，不参与线上展示，也不需要随新配置修改。

JSON 的键和文字使用双引号，数字与布尔值不要加引号，最后一项后不要留逗号。错误配置会显示加载提示，不会用示例数据覆盖。

## 部署与校验

Cloudflare Pages 连接 `krililrify/guojia`，生产分支 `main`；框架 None，构建命令留空，构建输出目录 `public`，根目录留空。不需要环境变量、Secrets 或任何存储绑定。

`/admin`、`/admin/`、`/admin.html` 这些旧地址会跳转首页，旧编辑器脚本不再加载；旧在线接口返回不存在的页面。`404.html` 防止未知路径回退为首页。保留 `?vip=1/2/3` 卡片高亮和前台配置刷新逻辑。

```bash
node scripts/serve.mjs
# http://127.0.0.1:8788
node scripts/check.mjs
node --test tests/*.test.mjs
```

Node.js 22.13 或以上，无需安装依赖。有 npm 时也可以使用 `npm run dev`、`npm run check`、`npm test`。提交前运行配置检查可发现非法字段。

`public/` 只包含前台页面、配置、展示计算与校验脚本、样式、图标和静态响应头。原数据库迁移记录见 `docs/MIGRATION.md`；当前项目已不依赖数据库。
