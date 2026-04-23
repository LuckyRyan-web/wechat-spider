# 文章筛选入库工作流设计

> 日期：2026-04-24
> 状态：待确认

## 背景与动机

当前项目的监控公众号功能是「全量自动抓取」模式：添加监控后，定时任务自动拉取文章列表、自动下载 HTML 正文、自动 AI 分析。所有抓取到的文章直接进入数据库，没有人工筛选环节。

用户的实际需求是「人工筛选入库」模式：监控优质公众号，浏览最近文章，只将自己认为有价值的文章收入个人资源库。资源库用于两个核心场景：**个人知识库**（收藏优质文章方便查阅学习）和**数据分析**（分析写作风格、选题趋势等）。

## 核心流程变化

```
现在：监控公众号 → 自动抓文章列表 → 自动下载HTML → 自动AI分析
期望：监控公众号 → 拉取文章列表(只存元信息) → 人工筛选 → 勾选入库 → 下载HTML → AI分析
```

## 数据模型

### 新建 `article_candidates` 表

定时任务或手动搜索拉取的文章落入此表，只存元信息（不下载正文）：

```sql
CREATE TABLE article_candidates (
    id TEXT PRIMARY KEY,                      -- "{fakeid}:{aid}"
    fakeid TEXT NOT NULL,                     -- 公众号标识
    aid TEXT NOT NULL,                        -- 文章ID
    title TEXT NOT NULL DEFAULT '',
    link TEXT NOT NULL DEFAULT '',
    digest TEXT DEFAULT '',                   -- 摘要
    cover TEXT DEFAULT '',                    -- 封面图URL
    create_time INTEGER DEFAULT 0,            -- 发布时间
    update_time INTEGER DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'watch',     -- 来源: 'watch' / 'search' / 'import'
    raw_json TEXT DEFAULT '{}',               -- 原始API响应
    fetched_at INTEGER NOT NULL DEFAULT 0     -- 拉入候选的时间
);
CREATE INDEX idx_candidates_fakeid ON article_candidates(fakeid);
```

### 现有 `articles` 表不变

继续作为「资源库」，只存用户确认入库的文章。`article_html`、`article_analysis`、`article_comments` 等关联表也不需要改动。

### 去重规则

- 拉取候选时：文章已在 `articles` 表中（已入库）→ 跳过
- 拉取候选时：文章已在 `article_candidates` 中 → 跳过（UPSERT）

## 定时任务改造

### crawl 任务

**改造前：** 拉文章列表 → 存入 `articles` → 下载缺失 HTML

**改造后：** 只拉文章列表 → 去重后存入 `article_candidates`

- 目标表从 `articles` 改为 `article_candidates`
- 去掉自动下载 HTML 的步骤
- `task_runs` 结果调整为 `{new_candidates, skipped_existing}`

### analyze 任务

**废弃独立的 analyze cron 调度**，改为入库后自动触发：

- 用户勾选文章入库 → 后台下载 HTML → HTML 完成后自动 AI 分析
- `watch_accounts` 表的 `analyze_cron` 字段废弃

## 入库流水线

用户勾选文章点击「入库」后，后端执行：

```
1. 从 article_candidates 读取所选文章      (同步)
2. INSERT INTO articles                    (同步)
3. DELETE FROM article_candidates           (同步)
4. 逐篇下载 HTML 正文 → 存入 article_html  (异步)
5. HTML 完成 → AI 分析 → 存入 article_analysis (异步)
```

步骤 1-3 同步完成（毫秒级），步骤 4-5 异步执行，前端通过查询 `has_html` / `has_analysis` 状态跟踪进度。

## API 设计

### 候选文章相关

```
GET  /api/candidates                -- 查询候选文章列表（支持 fakeid 过滤、分页）
GET  /api/candidates/accounts       -- 查询有候选文章的公众号列表及数量
POST /api/candidates/dismiss        -- 忽略/删除候选文章 { ids: [...] }
```

### 入库操作

```
POST /api/articles/collect          -- 勾选入库 { ids: ["fakeid:aid", ...] }
                                    -- Response: { collected: 3, pipeline_started: true }
```

### 手动导入

```
POST /api/articles/import           -- 粘贴链接直接入库 { urls: ["https://mp.weixin.qq.com/s/xxx", ...] }
                                    -- 解析URL → 抓取元信息 → 直接INSERT articles → 启动HTML下载+AI分析
```

### 手动搜索公众号

```
GET  /api/candidates/search-account   -- 搜索公众号并拉取其最近文章
                                      -- Query: ?keyword=xxx&count=20
                                      -- 复用现有微信搜索 API，结果临时返回（不入库）
                                      -- 前端展示后，用户勾选的文章通过 POST /api/articles/collect 入库
```

搜索结果不写入 `article_candidates`，仅作为前端临时数据展示。用户勾选后，collect 接口会直接将文章写入 `articles`（跳过候选阶段）。

## UI 页面结构

### 1. 「待筛选」页面（新建）

核心操作界面，展示 `article_candidates` 中的文章：

- **左侧**：公众号列表（来自 `watch_accounts`），可切换查看各公众号的候选文章
- **顶部**：聚合信息 — 「共 X 篇待筛选文章」「最近拉取时间」
- **文章列表**：标题、摘要、封面缩略图、发布时间、来源标记（监控/搜索/导入）
- **操作**：
  - 勾选多篇 → 点击「入库」
  - 单篇快速入库
  - 「忽略」— 从候选列表删除但不入库
  - 全选当页
- **手动导入入口**：顶部工具栏
  - 「粘贴链接」按钮 → 弹窗输入 URL → 直接入库
  - 「搜索公众号」按钮 → 临时搜索 → 浏览文章 → 勾选入库

### 2. 「资源库」页面（改造现有 `article.vue`）

展示 `articles` 表中的已入库文章：

- 保持现有功能：查看、导出（HTML/Markdown/Excel/PDF 等）
- 状态展示：HTML 下载中 / 已缓存 / 分析中 / 已分析
- 已有的下载和导出功能不变

### 3. 「管理」页面

保持现有结构（监控公众号 + 任务历史），但：

- 去掉 `analyze_cron` 配置项
- 任务历史结果展示调整为候选文章数量

## 数据库迁移

新增一个迁移版本（v4）：

1. 创建 `article_candidates` 表及索引
2. 将 `watch_accounts.analyze_cron` 标记为废弃（保留字段但不再使用，避免破坏现有数据）

## 不在本次范围内

- 候选文章定期清理策略（后续按需添加）
- 标签/分类系统（用户选择了简单的一键入库，不需要分类）
- 候选文章的预览功能（入库前只看标题/摘要/封面，不预览正文）
