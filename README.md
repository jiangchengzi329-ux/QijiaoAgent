# 启教 Agent (QijiaoAgent v4.0) —— K12 全学段智能备课与模拟课堂实训平台

面向小学、初中、高中全学段教师与师范生的智能化教学实训平台，覆盖 **智能备课、课堂互动、模拟课堂、教学反思、学情分析、教材知识库管理** 全闭环，提供 **Web 桌面端、Windows 一键启动 `.exe` 与 Android `.apk` 安装包**。

## v4.0 核心升级亮点

### 1. 全面支持 DeepSeek-V4.1-Flash-1214 与 4 档官方思考等级
- **官方推荐默认配置**：默认接入 `https://api.deepseek.com` + `deepseek-flash`（自动路由至最新 `DeepSeek-V4.1-Flash-1214`），同时内置 `deepseek-v4.1-flash-1214`、`deepseek/deepseek-v4.1-flash-1214` 及自定义中转站渠道。
- **4 档思考等级实时可调**（严格遵循 DeepSeek 官方 `thinking` + `reasoning_effort` 参数规范）：
  - `none`（关闭思考 · `max_tokens: 8K` · 极速直出）
  - `low`（低 · 轻度思考 · `max_tokens: 16K` · 快捷均衡）
  - `high`（高 · 深度思考 · `max_tokens: 32K` · 官方默认推荐）
  - `max`（极限 · 深度教研 · `max_tokens: 64K` · 最强推理）
- **可折叠「🧠 AI 思考过程」面板**：双通道分离 `reasoning_content` 与 `<think>` 推理过程，思考时自动展开，正文生成后可随时折叠查阅，导出 Word / 复制全文时自动剔除。

### 2. 彻底根治长教案输出截断与流式渲染崩坏
- **结构化 Markdown 提示词**：4 大 AI 模块全面转向规范 Markdown 输出，节省约 40% 无效 HTML 标签 Token。
- **自动截断检测与无缝续写**：后端检测 `finish_reason == "length"` 时自动续写剩余章节（最多 2 轮），长详案 100% 完整输出。
- **安全流式美化渲染器（`js/lesson_renderer.js`）**：55ms 节流实时将 Markdown 美化渲染为启教专属教案卡片、教学步骤卡、板书黑板框与响应式表格，免疫半截标签渲染失败；报错或断流时透明展示真实原因并提供「一键重试 / 改用本地教研模板」。

### 3. 全端体验升级（Web / Windows `.exe` / Android `.apk`）
- **清新 AI 助教首页**：顶部 4 色圆角大图标卡 + 中间纯白大圆角 AI 助教卡片（快捷提问、`↻ 换一换`、图片预览、语音输入）。
- **Windows 单文件 `.exe`**：双击即可运行，自动探测空闲端口并拉起浏览器，历史数据持久化至同级 `backend_data/` 目录。
- **Android `.apk` 安装包**：内置完整 K12 教材库首屏秒开，底部 4 格 TabBar + 左侧边缘滑出抽屉 + 双栏分段堆叠 + 局域网后端连接管理 + 原生文件分享导出。

---

## 快速下载与使用

前往本仓库右侧 **[Releases](../../releases)** 直接下载编译好的安装包：
- **Windows 电脑端**：下载 `QijiaoAgent-v4.0.exe`，双击即用（无需配置 Python 环境）。
- **Android 手机端**：下载 `QijiaoAgent-v4.0-android.apk` 安装到手机；手机与运行 `.exe`（或 `python server.py`）的电脑连入同一 Wi-Fi，在 App 顶部点击「连接电脑后端」填入终端显示的局域网 IP 即可联动使用。

## 源码运行方式

```bash
pip install -r requirements.txt
python server.py
```
浏览器访问 `http://127.0.0.1:8000` 即可使用。
