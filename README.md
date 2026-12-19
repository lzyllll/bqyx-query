# BQYX Query Tool - 爆枪英雄军队数据排行榜与趋势分析平台

基于 **Python FastAPI (`uv` + `asyncpg`) + PostgreSQL** 与 **React 19 + Vite + Tailwind CSS v4 + ECharts** 的全栈 Web 应用，用于查询和分析《爆枪英雄》全服军队排行与逐小时/每日贡献趋势。

## ✨ 核心功能

### 1. 在线军队排行榜（PostgreSQL 数据库真分页）
- **两种排名方式**：**按总贡献排名** 与 **贡献增长排名**（支持 **近1小时 / 今日实时 / 昨日 / 本周 / 上周 / 本月 / 自定义日历滑动条**，手动点击「查询」更新结果）。
- **数据库原生真分页**：默认 `25 条/页`，基于 PostgreSQL 窗口函数先算全局真实名次再分页；勾选「关注」「过滤0增长」或搜索时，依然保留每支军队的全服真实排名。
- **响应式体验**：桌面端采用橙白相间可视化数据表，手机端自动切换为无横向滚动的极简圆角卡片列表。
- **实用工具**：支持本地绑定「我的军队」（顶部速览、一键定位、置顶显示）、星标关注、多军跨页对比、单军详细档案（近 7/14/30 天日趋势 + 近 24h/72h/7 天按小时变化）、赶超预测测算器、战报长图（PNG）与筛选结果 Excel 导出。

### 2. 数据趋势图（ECharts）
- **两种分析标准**：**按总贡献** 与 **按贡献增长**。
- **多维度查询与智能展示**：支持按军队 ID（逗号多选）、名称搜索、Top N 排行、数值区间筛选；支持 **按小时（当日 00:00 至次日 00:00）/ 按日 / 按周 / 按月**，支持「聚焦差异 / 从 0 起点」Y 轴切换、「合并对比 / 分军小图」双视图、`14万` 满贡基准线及 Excel / PNG 导出。

### 3. 功能使用统计看板（`/analytics`）
- **无阻塞自动埋点**：后台异步统计全站排行榜查询、趋势图分析、军团探索、互动工具与导出频次（仅记录匿名访客哈希，不存明文 IP）。
- **ECharts 产品洞察**：展示每日趋势、五大模块占比、Top 10 功能热度（含独立人数 UV）、24 小时活跃分布，以及可折叠的周期偏好、冷门/零使用功能提示与最近 25 条实时动态。

## 🛠️ 技术栈

- **后端 (`backend/`)**：Python 3.13, `uv`, FastAPI, Uvicorn, `asyncpg` (PostgreSQL), Pydantic v2, `openpyxl`
- **前端 (`frontend/`)**：React 19, TypeScript, Vite 6, Tailwind CSS v4, ECharts, Lucide Icons

## 🚀 快速开始

### 1. 安装依赖

```bash
# 安装 Python 后端依赖（使用 uv）
uv sync --directory backend

# 安装前端依赖
npm --prefix frontend install
```

### 2. 配置环境变量并初始化 PostgreSQL

```bash
cp .env.example .env
# 在 .env 中填入 PG_URI=postgresql://...

# 方式 A：纯新建空库
psql "$PG_URI" -f scripts/init-pg-schema.sql

# 方式 B：建表并从旧 MongoDB 一键迁移历史数据（需先 npm install pg）
node scripts/migrate-mongo-to-pg.js --init-schema
```

详细迁移与采集入库指南见 [docs/pg-migration-plan.md](docs/pg-migration-plan.md)。

### 3. 开发模式

```bash
# 终端 1：启动 FastAPI 后端 (http://localhost:3000，接口文档 /docs)
npm run dev

# 终端 2：启动 React 前端开发服务器 (http://localhost:5173，自动代理 /api -> 3000)
npm run dev:frontend
```

### 4. 生产构建与运行

```bash
# 构建前端产物到 public/
npm run build

# 启动 FastAPI 服务（同时托管前端静态资源与 API）
npm start
```

## 📝 主要 API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/health` | GET | 服务与 PostgreSQL 连接健康检查 |
| `/api/rank/meta` | GET | 获取最早/最新快照日期与最新已完成整点 |
| `/api/rank` | GET | 排行榜真分页接口（支持 `total`/`last_1h`/`today`/`daily`/`this_week`/`weekly`/`monthly`/`custom` 及筛选排序） |
| `/api/unions/search` | GET | 按军队 ID 或名称搜索全服军队 |
| `/api/unions/{union_id}/detail` | GET | 单军档案（近 30 天趋势 + 24h/72h/7 天按小时变化 + 邻近赶超预测） |
| `/api/charts/union-data` | GET | 趋势图接口（按总贡献 / 按贡献增长，支持小时/日/周/月） |
| `/api/export/rank` | GET | 导出当前筛选条件的排行榜 Excel |
| `/api/export/chart-data` | GET | 导出趋势图数据 Excel |
| `/api/analytics/overview` | GET | 使用统计可视化看板聚合数据（`days=7/30/90/0`） |
| `/api/analytics/track` | POST | 前端轻量交互功能埋点上报 |
| `/docs` | GET | FastAPI 自动交互式接口文档 (Swagger UI) |

---

本项目仅供学习交流使用，请勿用于商业或非法用途。
