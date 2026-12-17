<div align="center">

# 启教 Agent (QijiaoAgent v4.0)

**K12 全学段（小学 / 初中 / 高中）智能备课与模拟课堂实训平台**

[![Release](https://img.shields.io/badge/Release-v4.0.0-0f766e?style=flat-square)](https://github.com/jiangchengzi329-ux/QijiaoAgent/releases/tag/v4.0.0)
[![DeepSeek](https://img.shields.io/badge/DeepSeek-V4.1--Flash--1214-2563eb?style=flat-square)](https://api-docs.deepseek.com/)
[![Python](https://img.shields.io/badge/Python-3.10%2B-3776ab?style=flat-square)](https://www.python.org/)
[![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20Windows%20EXE%20%7C%20Android%20APK-10b981?style=flat-square)](https://github.com/jiangchengzi329-ux/QijiaoAgent/releases/tag/v4.0.0)
[![Zero CDN](https://img.shields.io/badge/Frontend-Zero%20External%20CDN-f59e0b?style=flat-square)](#项目目录结构)

**备课 → 互动 → 模拟试讲 → 五维反思 → 学情分析 → 教案迭代**，全流程闭环赋能中小学教师与师范生微格实训。

[立即下载 Windows EXE](https://github.com/jiangchengzi329-ux/QijiaoAgent/releases/download/v4.0.0/QijiaoAgent-v4.0.exe) · [立即下载 Android APK](https://github.com/jiangchengzi329-ux/QijiaoAgent/releases/download/v4.0.0/QijiaoAgent-v4.0-android.apk) · [查看 Release 说明](https://github.com/jiangchengzi329-ux/QijiaoAgent/releases/tag/v4.0.0)

</div>

---

## 目录

- [核心亮点与 v4.0 升级](#核心亮点与-v40-升级)
- [功能模块全景](#功能模块全景)
- [DeepSeek-V4.1-Flash-1214 与多模型支持](#deepseek-v41-flash-1214-与多模型支持)
- [系统架构](#系统架构)
- [快速开始与安装指南](#快速开始与安装指南)
- [项目目录结构](#项目目录结构)
- [核心后端 API 一览](#核心后端-api-一览)
- [二次开发与打包构建](#二次开发与打包构建)
- [常见问题排查 (FAQ)](#常见问题排查-faq)
- [更新日志](#更新日志)

---

## 核心亮点与 v4.0 升级

1. **全面适配 DeepSeek-V4.1-Flash-1214 官方思考规范**
   - 默认接入官方 `https://api.deepseek.com` 与 `deepseek-flash`（自动路由至 `DeepSeek-V4.1-Flash-1214`），同时内置 `deepseek-v4.1-flash-1214`、`deepseek/deepseek-v4.1-flash-1214` 及自定义中转站渠道。
   - **4 档官方思考等级实时调节**（`none` / `low` / `high` / `max`），严格遵循官方 `thinking` + `reasoning_effort` 参数规范，开启思考模式时自动省略 `temperature` 避免冲突，并支持上游 400 参数不兼容时自动降级重试。
2. **彻底根治长教案输出截断与流式渲染失败**
   - **结构化 Markdown 提示词**：4 大 AI 模块全面改为输出规范 Markdown，相比旧版手写嵌套 HTML 节省约 40% Token。
   - **动态超高输出上限 + 自动无缝续写**：`max_tokens` 按思考等级动态配置（8K ~ 64K）；后端自动监测 `finish_reason == "length"`，触发时自动续写剩余章节（最多 2 轮），长详案 100% 完整输出。
   - **安全流式美化渲染器（`js/lesson_renderer.js`）**：55ms 节流实时将流式 Markdown 美化为启教专属教案卡片、教学环节卡、板书黑板框与响应式表格，免疫半截标签导致的渲染崩溃；提供可折叠 **「🧠 AI 思考过程」** 卡片（导出 Word 与复制全文时自动剔除）与「⏹ 停止生成」按钮。
   - **透明错误诊断**：调用异常或断流时保留已生成内容，展示真实中文错误原因并提供 **「🔁 一键重试」** 与 **「📘 改用本地教研模板」**，绝不静默拼接乱码。
3. **三端协同与零依赖体验**
   - **Web 桌面端**：重构清爽 AI 助教首页（顶部 4 色圆角大图标卡 + 纯白 AI 助教对话卡片 + 快捷提问与换一换），零外部 CDN 依赖。
   - **Windows 单文件 `.exe`**：双击即可运行，自动探测 `8000~8030` 空闲端口并打开浏览器，用户数据持久化保存在同级 `backend_data/` 目录。
   - **Android `.apk` 安装包**：完整内置 K12 教材库实现首屏秒开，支持底部 4 格 TabBar、左边缘滑出抽屉、双栏分段堆叠、局域网/公网后端一键切换及安卓原生文件分享导出。

---

## 功能模块全景

| 模块 | 核心能力 | 亮点特性 |
| :--- | :--- | :--- |
| **🏠 AI 助教首页** | 教学高频问答、模块快捷入口、实时实践统计 | 支持快捷提问气泡、`↻ 换一换` 题库、图片上传预览、语音输入与实时对话 |
| **📖 智能备课 Agent** | 日常知识库极速模板 + AI 深度定制双引擎 | 覆盖小初高 3 学段 30+ 主流教材版本，内置分词倒排索引 + BM25 毫秒快搜；支持在线编辑与导出 Word |
| **💬 课堂互动 Agent** | 分层问题链、探究任务、小组合作与控场口令 | 自动匹配学段认知特征与班级学情，生成可落地教师逐字引导话术与当堂快检（Exit Ticket） |
| **🎭 模拟课堂 Agent** | 小学 / 初中 / 高中三套独立多智能体试讲教室 | 9 类教学意图分类器 + 学生专注度/理解度动力学演化 + 实时课堂活力指数（0—100）+ 教案环节同步计时器 |
| **🔍 教学反思 Agent** | 试讲转录文本 / 音频转写 / 教师评语三选一输入 | 内置五维客观量化评估算法（Bloom 高阶提问占比、师生话语比、点名互动香农熵、时间偏差），支持一键回填备课迭代教案 |
| **📊 学情分析 Agent** | 班级测验数据与典型错因深度诊断 | 生成 🔴🟠🟢 三级薄弱点定位、靶向讲评微课流程与 ABC 三层变式巩固单 |
| **📚 教材导入与知识库** | PDF / ZIP 教材自动解析入库与可视化维护 | 支持小初高全学科自定义教材增删改查、知识库 JSON 备份导出 |

<details>
<summary><b>点击展开：内置 K12 全学段主流教材版本覆盖清单</b></summary>

- **小学（1—6 年级）**：语文（统编版）、数学（人教/北师大/苏教/青岛/冀教/西师/沪教）、英语（人教PEP/外研/译林/沪教牛津/冀教/教科）、科学（教科/人教鄂教/苏教/青岛）、道德与法治（统编版），完整保留小学 42 册详尽教材与封面图。
- **初中（七—九年级）**：语文（统编版）、数学（人教/北师大/苏科/浙教/华师/沪科/冀教/湘教/青岛）、英语（人教新目标/外研/译林牛津/沪教牛津/仁爱/冀教）、物理、化学、生物、道德与法治、历史、地理全主流版本。
- **高中（高一—高三）**：语文、数学（人教A/人教B/北师大/苏教/湘教/沪教）、英语（2019 新课标）、物理、化学、生物学、思想政治、历史、地理全主流版本。

</details>

---

## DeepSeek-V4.1-Flash-1214 与多模型支持

### 官方思考等级参数映射

| 界面思考等级 | `thinking.type` | `reasoning_effort` | 默认 `max_tokens` | 适用场景 |
| :--- | :---: | :---: | :---: | :--- |
| **⚡ 关闭思考** | `disabled` | `none` | `8,192` | 极速响应、常规教学问答与快速初稿 |
| **💡 低 · 轻度思考** | `enabled` | `low` | `16,384` | 常规日常备课、课堂互动方案，兼顾速度与严谨度 |
| **🧠 高 · 深度思考（默认）** | `enabled` | `high` | `32,768` | 官方推荐默认档，详尽教学设计、逐字追问链与分层作业 |
| **🔥 极限 · 深度教研** | `enabled` | `max` | `65,536` | 公开课竞赛精品详案、大单元跨学科设计与深度反思诊断 |

### 已内置的大模型服务商
- **DeepSeek（官方默认）**：`https://api.deepseek.com`（`deepseek-flash` / `deepseek-v4.1-flash-1214` / `deepseek-v4-pro` / `deepseek-chat` / `deepseek-reasoner`）
- **自定义中转站 / OpenAI 兼容接口**：支持任意第三方中转站、OpenRouter、本地 Ollama / vLLM，可自由填写 Base URL 与精确模型 ID
- **其余内置国内平台**：豆包（火山方舟）、智谱清言（GLM）、通义千问（阿里云百炼）、Kimi（月之暗面）、硅基流动（SiliconFlow，含 ASR）、讯飞星火、腾讯混元

> 未配置 API Key 时，系统仍可通过 Python 后端内置 **K12 教研算法引擎** 完整体验全部业务流程。

---

## 系统架构

```mermaid
flowchart LR
    subgraph Clients["多端前端（零外部 CDN）"]
        W["Web 桌面端 / Windows EXE"]
        M["Android APK (Capacitor)"]
    end

    subgraph Render["前端核心引擎"]
        LR["安全流式美化渲染器\n(lesson_renderer.js)"]
        KB["K12 倒排索引与目录\n(k12_catalog.js / data.js)"]
    end

    subgraph Backend["Python 分层后端 (FastAPI / stdlib 双引擎)"]
        API["REST & SSE 路由\n(server.py)"]
        GW["统一大模型网关\n思考等级 / <think>拆分 / 截断续写\n(llm_gateway.py)"]
        PE["结构化 Markdown 提示词\n与离线教研兜底 (prompt_engine.py)"]
        CE["模拟课堂认知状态机\n(classroom_engine.py)"]
        RE["五维客观量化评估\n(reflection_engine.py)"]
        TE["PDF/ZIP 教材解析\n(textbook_engine.py)"]
        ST["线程安全原子存储\n(storage.py)"]
    end

    W --> LR
    M --> LR
    LR -->|"HTTP / SSE"| API
    API --> GW
    API --> PE
    API --> CE
    API --> RE
    API --> TE
    API --> ST
    GW -->|"OpenAI 兼容协议\nthinking + reasoning_effort"| LLM["DeepSeek-V4.1-Flash-1214\n及其他主流大模型"]
```

---

## 快速开始与安装指南

### 方式一：Windows 一键免安装运行（推荐）
1. 前往 [Releases v4.0.0](https://github.com/jiangchengzi329-ux/QijiaoAgent/releases/tag/v4.0.0) 下载 **`QijiaoAgent-v4.0.exe`**。
2. 直接双击运行，程序会自动查找 `8000~8030` 空闲端口并打开默认浏览器进入工作台。
3. 历史记录与自定义教材自动保存在 `.exe` 同级目录的 `backend_data/` 文件夹中。

### 方式二：Android 手机端安装与联动
1. 前往 [Releases v4.0.0](https://github.com/jiangchengzi329-ux/QijiaoAgent/releases/tag/v4.0.0) 下载 **`QijiaoAgent-v4.0-android.apk`** 并安装到安卓手机。
2. 让手机与运行 `QijiaoAgent-v4.0.exe`（或 `python server.py`）的电脑连入**同一 Wi-Fi**（演示现场推荐电脑连接手机个人热点）。
3. 打开手机 App，点击顶部右上角 **「连接电脑后端」**，填入电脑终端显示的局域网地址（例如 `192.168.1.8:8000`，仅填 IP 也可自动补全端口），点击测试并保存即可。
   - **异地 / 4G / 5G 访问**：将后端部署到云服务器或配合内网穿透（如 cpolar / Cloudflare Tunnel），在 App 中填入公网 `http://` 或 `https://` 地址即可，无需重装 APK。

### 方式三：Python 源码运行

```bash
git clone https://github.com/jiangchengzi329-ux/QijiaoAgent.git
cd QijiaoAgent
pip install -r requirements.txt
python server.py
```

- 浏览器访问 `http://127.0.0.1:8000`。
- 若未安装 `fastapi`/`uvicorn`，`server.py` 会自动降级至 Python 标准库 `ThreadingHTTPServer` 零依赖运行。
- 支持环境变量自定义监听地址与端口：
  ```bash
  # Windows PowerShell
  $env:QIJIAO_HOST="0.0.0.0"; $env:QIJIAO_PORT="8010"; python server.py
  ```

---

## 项目目录结构

```text
QijiaoAgent/
├── server.py                  # FastAPI + stdlib 双引擎入口与 REST/SSE 路由
├── launcher.py                # Windows 单文件 .exe 启动器（自动寻端口 + 拉起浏览器）
├── index.html                 # 主界面结构（含重构 AI 助教首页与 4 档思考等级 UI）
├── styles.css                 # 全局样式（5 套主题皮肤 + 思考过程折叠卡 + 渲染器样式）
├── app.js                     # 核心业务交互、SSE 流式消费、导出与历史管理
├── data.js                    # 内置 K12 教材知识库数据
├── backend/
│   ├── config.py              # K12 课标元数据、大模型配置与官方思考等级规范
│   ├── llm_gateway.py         # 大模型统一网关（thinking/reasoning_effort/续写/流式拆分/ASR）
│   ├── prompt_engine.py       # 4 大模块结构化 Markdown 提示词与离线教研兜底引擎
│   ├── classroom_engine.py    # 小初高三学段多智能体认知状态机模拟课堂引擎
│   ├── reflection_engine.py   # 五维客观量化教学反思评估算法
│   ├── textbook_engine.py     # PDF/ZIP 智能教材解析引擎
│   └── storage.py             # RLock + os.replace 线程安全原子持久化存储
├── js/
│   ├── lesson_renderer.js     # 安全流式 Markdown -> 教案卡片美化渲染器
│   ├── home_assistant.js      # 首页 AI 助教对话、换一换、图片与语音交互
│   ├── k12_catalog.js         # K12 全学段教材目录与 BM25 倒排快搜引擎
│   ├── k12_controller.js      # 跨学段/跨版本联动控制器
│   ├── classroom_stages.js    # 小初高模拟课堂学段配置与示范课
│   └── state_store.js         # 前端状态存储模块
├── mobile/                    # 移动端专属样式、Capacitor 原生桥接与打包脚本备份
├── requirements.txt           # Python 依赖清单
├── start_server.bat           # Windows 一键启动脚本
└── start_server.sh            # Linux / macOS 一键启动脚本
```

---

## 核心后端 API 一览

| 方法与路径 | 说明 |
| :--- | :--- |
| `GET /api/health` | 服务健康检查与版本状态 |
| `GET /api/providers` | 获取大模型提供商目录与 4 档思考等级配置表（`thinkingEfforts`） |
| `GET /api/stages` | 获取小初高课标元数据、教材版本表与模拟课堂学生画像 |
| `POST /api/test-connection` | 后端代理测试大模型 API Key 与模型 ID 连通性 |
| `POST /api/chat/stream` | SSE 流式生成接口（推送 `meta / status / reasoning / content / done / error` 结构化事件，内置自动续写） |
| `POST /api/generate` | 非流式生成接口（含思考过程分离与自动续写） |
| `POST /api/fallback` | 按需获取 Python 后端内置 K12 教研引擎兜底方案 |
| `POST /api/classroom/chat` | 多智能体模拟课堂实时互动与认知状态更新 |
| `POST /api/reflect/metrics` | 教学反思五维客观量化评分计算 |
| `POST /api/asr` | 试讲音频语音转文字代理 |
| `POST /api/textbook/upload` | PDF / ZIP 教材上传与目录智能解析 |
| `GET/POST/PUT/DELETE /api/history` | 教学成果历史记录持久化增删改查 |

---

## 二次开发与打包构建

### 重新打包 Windows `.exe`
```powershell
pip install pyinstaller
python -m PyInstaller --noconfirm --clean --onefile --console --name "QijiaoAgent-v4.0" `
  --add-data "index.html;." --add-data "styles.css;." --add-data "app.js;." --add-data "data.js;." --add-data "js;js" `
  --hidden-import "uvicorn.logging" --hidden-import "uvicorn.loops.auto" `
  --hidden-import "uvicorn.protocols.http.auto" --hidden-import "uvicorn.lifespan.on" `
  --collect-submodules "fastapi" --collect-submodules "starlette" `
  launcher.py
```

### 重新打包 Android `.apk`
需配置 **Node.js**、**JDK 17** 与 **Android SDK 34**，在移动端 Capacitor 工程中执行 `mobile/build_apk.bat` 或：
```bash
npx cap sync android
cd android && ./gradlew assembleDebug
```

---

## 常见问题排查 (FAQ)

- **Q：双击 `.exe` 后端口 8000 被其他程序占用怎么办？**
  - A：`QijiaoAgent-v4.0.exe` 会自动在 `8000~8030` 中探测首个空闲端口并自动打开对应浏览器地址，无需手动处理。
- **Q：手机 APK 填入电脑局域网 IP 后连接超时？**
  - A：请确认手机与电脑在同一 Wi-Fi（或电脑连接手机热点），并在电脑 Windows 防火墙弹窗中勾选允许程序访问专用与公用网络。
- **Q：使用第三方中转站调用 `deepseek-v4.1-flash-1214` 报 400 或 404？**
  - A：在「大模型 API 配置」中选择 **自定义中转站**，核对中转站提供的精确 Base URL 与模型 ID（如 `deepseek-v4.1-flash-1214` 或 `deepseek/deepseek-v4.1-flash-1214`）；若中转站暂不支持官方 `thinking` 字段，后端会自动降级兼容重试。
- **Q：生成长教案时等待较久？**
  - A：开启 `极限 (max)` 思考等级时模型会进行深度推理，可实时展开顶部「🧠 AI 思考过程」查看进度；日常使用建议选择 `高 (high)` 或 `低 (low)`。

---

## 更新日志

- **v4.0.0（2026-12）**：
  - 全面支持 `DeepSeek-V4.1-Flash-1214` 与 4 档官方思考等级（`none / low / high / max`）。
  - 重构结构化 Markdown 提示词、自动截断续写、前端安全流式教案美化渲染器与可折叠思考过程卡片。
  - 重构 Web 端与移动端 AI 助教首页，新增左边缘滑出抽屉与移动端双栏分段堆叠。
  - 新增 Windows 单文件 `.exe` 桌面启动器与 Android `.apk` 正式发布包。
- **v3.0.0**：升级至小初高 K12 全学段 30+ 主流教材版本、三学段独立模拟课堂与五维量化反思引擎。
