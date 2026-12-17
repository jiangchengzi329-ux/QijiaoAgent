# -*- coding: utf-8 -*-
"""
全局配置中心：国内主流大模型配置目录 + K12 三学段（小学/初中/高中）课程标准与主流教材版本元数据
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Dict, List

if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
    # PyInstaller 单文件 .exe 运行模式：静态资源从解压目录读取，用户数据持久化到 .exe 同级目录
    BASE_DIR = Path(getattr(sys, "_MEIPASS"))
    DATA_DIR = Path(sys.executable).resolve().parent / "backend_data"
else:
    BASE_DIR = Path(__file__).resolve().parent.parent
    DATA_DIR = BASE_DIR / "backend_data"

DATA_DIR.mkdir(parents=True, exist_ok=True)
HISTORY_FILE = DATA_DIR / "history.json"
CUSTOM_TEXTBOOKS_FILE = DATA_DIR / "custom_textbooks.json"

# ==============================================================================
# 1. K12 三学段（小学 / 初中 / 高中）教育元数据与课标规范
# ==============================================================================
STAGE_PROFILES: Dict[str, Dict[str, Any]] = {
    "小学": {
        "id": "elementary",
        "name": "小学",
        "enName": "Elementary School",
        "grades": ["一年级", "二年级", "三年级", "四年级", "五年级", "六年级"],
        "defaultMinutes": 40,
        "standard": "《义务教育课程标准（2022年版）》",
        "cognitiveStage": "皮亚杰具体运算阶段（6—12岁）：思维以直观形象为主，需借助具象情境、实物操作、趣味游戏与生活类比建构概念。",
        "pedagogyFocus": "重情境激趣、直观表象、习惯养成与游戏化支架；控场需善用节奏口令与正向表扬。",
        "classroomStyle": "童趣活泼、具象直观、高频短节奏互动",
        "subjects": ["语文", "数学", "英语", "科学", "道德与法治"],
    },
    "初中": {
        "id": "middle",
        "name": "初中",
        "enName": "Middle School",
        "grades": ["七年级", "八年级", "九年级"],
        "defaultMinutes": 45,
        "standard": "《义务教育课程标准（2022年版）》",
        "cognitiveStage": "皮亚杰形式运算过渡阶段（12—15岁）：抽象逻辑与假设推理能力快速成长，青春期自我意识强，注重同伴评价与逻辑说服力。",
        "pedagogyFocus": "重逻辑推导、实验探究、变式训练与跨学科建模，兼顾中考核心考点与青春期课堂心理疏导。",
        "classroomStyle": "逻辑探究、问题链驱动、自主思辨与小组协作",
        "subjects": ["语文", "数学", "英语", "物理", "化学", "生物", "道德与法治", "历史", "地理"],
    },
    "高中": {
        "id": "high",
        "name": "高中",
        "enName": "High School",
        "grades": ["高一", "高二", "高三"],
        "defaultMinutes": 45,
        "standard": "《普通高中课程标准（2017年版2020年修订）》",
        "cognitiveStage": "成熟形式运算阶段（15—18岁）：具备较高抽象建模、批判性思维与元认知能力，关注学科大概念、逻辑严密性与高考评价体系。",
        "pedagogyFocus": "重学科大概念统领、高阶思辨、科学探究/史料实证、一题多解与新高考真实情境迁移。",
        "classroomStyle": "学术思辨、深度探究、结构化体系建构",
        "subjects": ["语文", "数学", "英语", "物理", "化学", "生物学", "思想政治", "历史", "地理"],
    },
}

# 各学段主流教材版本官方映射（用于 PDF 智能解析与校验）
MAINSTREAM_VERSIONS_REGISTRY: Dict[str, Dict[str, List[str]]] = {
    "小学": {
        "语文": ["统编版（部编版）"],
        "数学": ["人教版", "北师大版", "苏教版", "青岛版", "冀教版", "西师大版", "沪教版"],
        "英语": ["人教版（PEP·三年级起点）", "外研版（新标准·三年级起点）", "译林版（三年级起点）", "沪教牛津版", "冀教版（三年级起点）", "教科版（广州）"],
        "科学": ["教科版", "人教鄂教版", "苏教版", "青岛版"],
        "道德与法治": ["统编版（部编版）"],
    },
    "初中": {
        "语文": ["统编版（部编版）"],
        "数学": ["人教版", "北师大版", "苏科版", "浙教版", "华师大版", "沪科版", "冀教版", "湘教版", "青岛版"],
        "英语": ["人教版（Go for it! / 新目标）", "外研版（新标准）", "译林版（牛津初中）", "沪教牛津版", "仁爱版（科普版）", "冀教版"],
        "物理": ["人教版", "沪科版", "北师大版", "苏科版", "教科版", "沪粤版"],
        "化学": ["人教版", "沪教版", "鲁教版", "科粤版"],
        "生物": ["人教版", "北师大版", "苏教版", "济南版"],
        "道德与法治": ["统编版（部编版）"],
        "历史": ["统编版（部编版）"],
        "地理": ["人教版", "湘教版", "商务星球版", "中图版", "粤人版"],
    },
    "高中": {
        "语文": ["统编版（部编版）"],
        "数学": ["人教A版", "人教B版", "北师大版", "苏教版", "湘教版", "沪教版"],
        "英语": ["人教版（2019新课标）", "外研版（2019新课标）", "译林版（2019新课标）", "北师大版（2019新课标）", "上外版（新世纪）"],
        "物理": ["人教版", "鲁科版", "粤教版", "沪科版", "教科版"],
        "化学": ["人教版", "鲁科版", "苏教版"],
        "生物学": ["人教版", "浙科版", "苏教版", "北师大版", "沪科版"],
        "思想政治": ["统编版（部编版）"],
        "历史": ["统编版（部编版）"],
        "地理": ["人教版", "湘教版", "鲁教版", "中图版"],
    },
}


def infer_stage_from_grade(grade: str) -> str:
    """根据年级名称自动推断所属学段（小学 / 初中 / 高中）"""
    g = (grade or "").strip()
    if any(k in g for k in ("高一", "高二", "高三", "高中", "必修", "选择性必修")):
        return "高中"
    if any(k in g for k in ("七年级", "八年级", "九年级", "初一", "初二", "初三", "初中")):
        return "初中"
    return "小学"


# ==============================================================================
# 2. 中国国内主流大模型配置目录 & 官方思考等级规范（支持 DeepSeek-V4.1-Flash-1214）
# ==============================================================================
THINKING_EFFORT_PROFILES: Dict[str, Dict[str, Any]] = {
    "none": {
        "id": "none",
        "label": "关闭思考（极速直出）",
        "shortLabel": "关闭",
        "thinkingType": "disabled",
        "reasoningEffort": "none",
        "defaultMaxTokens": 8192,
        "desc": "关闭思维链推理，响应最快，适合快速模板生成与轻量问答。",
    },
    "low": {
        "id": "low",
        "label": "低 · 轻度思考（快捷均衡）",
        "shortLabel": "低",
        "thinkingType": "enabled",
        "reasoningEffort": "low",
        "defaultMaxTokens": 16384,
        "desc": "轻度思维链推理，兼顾速度与结构严谨度，适合常规备课与课堂互动。",
    },
    "high": {
        "id": "high",
        "label": "高 · 深度思考（官方推荐）",
        "shortLabel": "高",
        "thinkingType": "enabled",
        "reasoningEffort": "high",
        "defaultMaxTokens": 32768,
        "desc": "DeepSeek V4.1 Flash 默认深度思考模式，教案结构严密、追问链与分层设计质量最高。",
    },
    "max": {
        "id": "max",
        "label": "极限 · 深度教研（最强推理）",
        "shortLabel": "极限",
        "thinkingType": "enabled",
        "reasoningEffort": "max",
        "defaultMaxTokens": 65536,
        "desc": "开启最大推理预算，适合公开课精品详案、高阶跨学科大单元与深度五维教学诊断。",
    },
}

DOMESTIC_LLM_PROVIDERS: Dict[str, Dict[str, Any]] = {
    "deepseek": {
        "id": "deepseek",
        "name": "DeepSeek（深度求索）",
        "shortName": "DeepSeek",
        "vendor": "杭州深度求索人工智能基础技术研究有限公司",
        "baseUrl": "https://api.deepseek.com",
        "defaultModel": "deepseek-flash",
        "supportsThinking": True,
        "models": [
            {"id": "deepseek-flash", "name": "DeepSeek-V4.1-Flash-1214 (deepseek-flash · 官方首选别名)", "recommended": True, "supportsThinking": True},
            {"id": "deepseek-v4.1-flash-1214", "name": "DeepSeek-V4.1-Flash-1214 (完整版本号 · 适配中转站)", "recommended": True, "supportsThinking": True},
            {"id": "deepseek/deepseek-v4.1-flash-1214", "name": "deepseek/deepseek-v4.1-flash-1214 (OpenRouter/聚合路由)", "recommended": False, "supportsThinking": True},
            {"id": "deepseek-v4-pro", "name": "DeepSeek-V4-Pro (deepseek-v4-pro · 旗舰推理)", "recommended": False, "supportsThinking": True},
            {"id": "deepseek-chat", "name": "DeepSeek-V3 (deepseek-chat · 经典通用)", "recommended": False, "supportsThinking": False},
            {"id": "deepseek-reasoner", "name": "DeepSeek-R1 (deepseek-reasoner · 深度推理)", "recommended": False, "supportsThinking": True},
        ],
        "keyPlaceholder": "sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "docUrl": "https://api-docs.deepseek.com/",
        "badge": "V4.1 Flash · 思考可调",
        "desc": "全面支持 DeepSeek-V4.1-Flash-1214 官方思考等级调节（关闭/低/高/极限），百万上下文与超长输出，教案绝不截断。",
    },
    "doubao": {
        "id": "doubao",
        "name": "豆包大模型（字节跳动火山方舟）",
        "shortName": "豆包 Doubao",
        "vendor": "字节跳动 · 火山引擎方舟平台",
        "baseUrl": "https://ark.cn-beijing.volces.com/api/v3",
        "defaultModel": "doubao-1-5-pro-32k-250115",
        "models": [
            {"id": "doubao-1-5-pro-32k-250115", "name": "Doubao-1.5-Pro-32k (旗舰全能版)", "recommended": True},
            {"id": "doubao-1-5-lite-32k-250115", "name": "Doubao-1.5-Lite-32k (极速轻量版)", "recommended": False},
            {"id": "doubao-pro-32k-241215", "name": "Doubao-Pro-32k (稳定通用版)", "recommended": False},
            {"id": "deepseek-v4.1-flash-1214", "name": "火山方舟托管 DeepSeek-V4.1-Flash-1214", "recommended": True, "supportsThinking": True},
            {"id": "deepseek-v3-250324", "name": "火山方舟托管 DeepSeek-V3", "recommended": False},
        ],
        "keyPlaceholder": "火山方舟 API Key（支持填写 ep-xxxx 推理接入点 ID 作为模型名）",
        "docUrl": "https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey",
        "badge": "中文语感佳 · 互动强",
        "desc": "非常适合生成生动的课堂情境导入、分学段模拟课堂角色扮演与自然教学话术。",
    },
    "zhipu": {
        "id": "zhipu",
        "name": "智谱清言（GLM 大模型）",
        "shortName": "智谱 GLM",
        "vendor": "北京智谱华章科技有限公司 (BigModel)",
        "baseUrl": "https://open.bigmodel.cn/api/paas/v4",
        "defaultModel": "glm-4-flash",
        "models": [
            {"id": "glm-4-flash", "name": "GLM-4-Flash (官方免费高速模型 · 推荐测试)", "recommended": True},
            {"id": "glm-4-plus", "name": "GLM-4-Plus (高阶旗舰模型)", "recommended": False},
            {"id": "glm-4-air", "name": "GLM-4-Air (高性价比均衡模型)", "recommended": False},
            {"id": "glm-zero-preview", "name": "GLM-Zero-Preview (深度思考推理模型)", "recommended": False},
        ],
        "keyPlaceholder": "xxxxxxxxxxxxxxxx.yyyyyyyyyyyyyyyy",
        "docUrl": "https://open.bigmodel.cn/usercenter/apikeys",
        "badge": "含免费额度 · 师范教研",
        "desc": "对国内义务教育与普通高中新课标及统编教材体系理解深入，GLM-4-Flash 提供免费调用额度。",
    },
    "qwen": {
        "id": "qwen",
        "name": "通义千问（阿里云百炼）",
        "shortName": "通义千问 Qwen",
        "vendor": "阿里云百炼大模型服务平台 (DashScope)",
        "baseUrl": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "defaultModel": "qwen-plus",
        "models": [
            {"id": "qwen-plus", "name": "Qwen-Plus (均衡主力模型 · 推荐)", "recommended": True},
            {"id": "qwen-max", "name": "Qwen-Max (千问旗舰大模型)", "recommended": False},
            {"id": "qwen-turbo", "name": "Qwen-Turbo (极速响应模型)", "recommended": False},
            {"id": "qwq-32b", "name": "QwQ-32B (数学与理综推理增强模型)", "recommended": False},
        ],
        "keyPlaceholder": "sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "docUrl": "https://bailian.console.aliyun.com/?apiKey=1",
        "badge": "全学科均衡 · 稳定",
        "desc": "阿里云百炼 OpenAI 兼容接口，在语文鉴赏、数理化推导、英语读写与文综思辨上表现稳健。",
    },
    "kimi": {
        "id": "kimi",
        "name": "Kimi 大模型（月之暗面）",
        "shortName": "Kimi Moonshot",
        "vendor": "北京月之暗面科技有限公司 (Moonshot AI)",
        "baseUrl": "https://api.moonshot.cn/v1",
        "defaultModel": "kimi-latest",
        "models": [
            {"id": "kimi-latest", "name": "kimi-latest (最新演进模型 · 推荐)", "recommended": True},
            {"id": "moonshot-v1-32k", "name": "moonshot-v1-32k (长文本教案与课堂实录分析)", "recommended": False},
            {"id": "moonshot-v1-8k", "name": "moonshot-v1-8k (标准速响应模型)", "recommended": False},
        ],
        "keyPlaceholder": "sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "docUrl": "https://platform.moonshot.cn/console/api-keys",
        "badge": "长文本反思 · 细腻",
        "desc": "擅长处理超长课堂实录转录文本、指导教师评语深度剖析与大单元整体教学设计。",
    },
    "siliconflow": {
        "id": "siliconflow",
        "name": "硅基流动（SiliconFlow 聚合）",
        "shortName": "硅基流动",
        "vendor": "SiliconFlow 硅基流动云平台",
        "baseUrl": "https://api.siliconflow.cn/v1",
        "defaultModel": "deepseek-v4.1-flash-1214",
        "supportsThinking": True,
        "models": [
            {"id": "deepseek-v4.1-flash-1214", "name": "deepseek-v4.1-flash-1214 (DeepSeek V4.1 Flash · 推荐)", "recommended": True, "supportsThinking": True},
            {"id": "deepseek/deepseek-v4.1-flash-1214", "name": "deepseek/deepseek-v4.1-flash-1214 (聚合前缀格式)", "recommended": False, "supportsThinking": True},
            {"id": "deepseek-ai/DeepSeek-V3", "name": "deepseek-ai/DeepSeek-V3", "recommended": False},
            {"id": "deepseek-ai/DeepSeek-R1", "name": "deepseek-ai/DeepSeek-R1", "recommended": False, "supportsThinking": True},
            {"id": "Qwen/Qwen2.5-72B-Instruct", "name": "Qwen/Qwen2.5-72B-Instruct", "recommended": False},
            {"id": "THUDM/glm-4-9b-chat", "name": "THUDM/glm-4-9b-chat (免费开源模型)", "recommended": False},
        ],
        "keyPlaceholder": "sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "docUrl": "https://cloud.siliconflow.cn/account/ak",
        "badge": "多模型聚合 · 含ASR",
        "desc": "一站式调用 DeepSeek、Qwen、GLM 及 SenseVoiceSmall 语音识别模型。",
    },
    "spark": {
        "id": "spark",
        "name": "讯飞星火（科大讯飞教育大模型）",
        "shortName": "讯飞星火",
        "vendor": "科大讯飞开放平台",
        "baseUrl": "https://spark-api-open.xf-yun.com/v1",
        "defaultModel": "generalv3.5",
        "models": [
            {"id": "4.0Ultra", "name": "Spark 4.0 Ultra (星火旗舰版)", "recommended": True},
            {"id": "generalv3.5", "name": "Spark Max (generalv3.5 · 教育场景优化)", "recommended": False},
            {"id": "lite", "name": "Spark Lite (免费轻量模型)", "recommended": False},
        ],
        "keyPlaceholder": "APIPassword（星火 HTTP 接口认证密钥）",
        "docUrl": "https://console.xfyun.cn/services/bm35",
        "badge": "深耕K12教育",
        "desc": "结合科大讯飞智慧教育积累，贴合国内小初高全学段课堂评价与学情分析场景。",
    },
    "hunyuan": {
        "id": "hunyuan",
        "name": "腾讯混元（Hunyuan）",
        "shortName": "腾讯混元",
        "vendor": "腾讯云混元大模型",
        "baseUrl": "https://api.hunyuan.cloud.tencent.com/v1",
        "defaultModel": "hunyuan-turbo",
        "models": [
            {"id": "hunyuan-turbo", "name": "hunyuan-turbo (高速主力版)", "recommended": True},
            {"id": "hunyuan-pro", "name": "hunyuan-pro (专业增强版)", "recommended": False},
            {"id": "hunyuan-lite", "name": "hunyuan-lite (免费轻量版)", "recommended": False},
        ],
        "keyPlaceholder": "sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "docUrl": "https://console.cloud.tencent.com/hunyuan/api-key",
        "badge": "稳定可靠",
        "desc": "腾讯混元 OpenAI 兼容接口，支持高质量教案生成与学情归纳。",
    },
    "custom": {
        "id": "custom",
        "name": "自定义中转站 / OpenAI 兼容接口",
        "shortName": "自定义中转",
        "vendor": "任意支持 OpenAI /v1/chat/completions 规范的第三方中转站、OpenRouter 或本地模型",
        "baseUrl": "https://api.deepseek.com",
        "defaultModel": "deepseek-v4.1-flash-1214",
        "supportsThinking": True,
        "models": [
            {"id": "deepseek-v4.1-flash-1214", "name": "deepseek-v4.1-flash-1214 (第三方中转常用 ID · 推荐)", "recommended": True, "supportsThinking": True},
            {"id": "deepseek/deepseek-v4.1-flash-1214", "name": "deepseek/deepseek-v4.1-flash-1214 (OpenRouter 完整 ID)", "recommended": False, "supportsThinking": True},
            {"id": "deepseek-flash", "name": "deepseek-flash (DeepSeek 官方别名)", "recommended": False, "supportsThinking": True},
        ],
        "keyPlaceholder": "输入中转站或云平台 API Key (sk-...)",
        "docUrl": "",
        "badge": "中转直连 · 思考可调",
        "desc": "支持任意第三方中转站、OpenRouter、阿里云/火山方舟自定义接入点及本地 Ollama/vLLM，可自定义 Base URL、精确模型 ID 与思考等级。",
    },
}
