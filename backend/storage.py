# -*- coding: utf-8 -*-
"""
线程安全原子持久化存储层（历史记录 + 自定义导入教材库）
采用 RLock 并发控制 + 临时文件原子替换（os.replace），防止多线程并发写入导致 JSON 损坏。
"""

from __future__ import annotations

import json
import os
import threading
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from .config import CUSTOM_TEXTBOOKS_FILE, HISTORY_FILE

_STORE_LOCK = threading.RLock()


def _atomic_write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + f".{uuid.uuid4().hex[:6]}.tmp")
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, path)


def _default_seed_history() -> List[Dict[str, Any]]:
    """初始化覆盖小学/初中/高中三学段的真实教研种子历史记录"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    return [
        {
            "id": "hist_seed_1",
            "title": "【小学】五年级数学上册 · 《平行四边形的面积》新授课详案",
            "kind": "lesson",
            "mode": "daily_template",
            "modeLabel": "日常生成（知识库模板）",
            "stage": "小学",
            "subject": "数学",
            "grade": "五年级",
            "version": "人教版",
            "volume": "上册",
            "unit": "第六单元 · 多边形的面积",
            "topic": "平行四边形的面积",
            "lessonType": "新授课",
            "minutes": 40,
            "modelUsed": "本地教材知识库 + 多维详案模板",
            "status": "已完成",
            "starred": True,
            "createdAt": now_str,
            "updatedAt": now_str,
            "summary": "依据2022版义务教育数学课标，采用“数方格—割补转化—公式推导—分层变式”四阶探究流程，含可视化板书与量规评价。",
            "params": {
                "stage": "小学",
                "subject": "数学",
                "grade": "五年级",
                "volume": "上册",
                "lessonType": "新授课",
                "minutes": 40,
            },
            "html": (
                '<div class="lp-head"><div class="lp-title">小学数学 · 五年级上册 · 平行四边形的面积</div>'
                '<div class="lp-sub">人教版 · 第六单元 多边形的面积 · 新授课 · 建议 40 分钟 · 日常标准模板</div></div>'
                '<div class="generated-title">一、核心素养目标（对标2022版义务教育新课标）</div>'
                '<div class="editable" contenteditable="true"><ul>'
                '<li><b>空间观念与几何直观：</b>经历用数方格和割补法探索平行四边形面积公式的过程，感悟“转化”数学思想。</li>'
                '<li><b>推理意识与运算能力：</b>理解平行四边形底和高与转化后长方形长和宽的对应关系，掌握 S=ah。</li>'
                '<li><b>应用意识与学习习惯：</b>能运用公式解决校园花坛测量等真实问题，养成规范作图习惯。</li></ul></div>'
                '<div class="generated-title">二、教学流程（40 分钟）</div>'
                '<div class="editable" contenteditable="true">'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>情境激趣 · 冲突导入</b><span class="lp-time">5 分钟</span></div>'
                '<div class="lp-step-body">出示长方形与平行四边形花坛实景图，引发“邻边相乘”还是“底乘高”的认知冲突。</div>'
                '<div class="lp-interact"><b>师生互动：</b>同桌交流猜想依据，用方格纸初步验证。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">2</span><b>动手割补 · 探究转化</b><span class="lp-time">15 分钟</span></div>'
                '<div class="lp-step-body">四人小组进行“剪—移—拼”操作，讨论为何必须沿高剪开，归纳面积公式 S=ah。</div>'
                '<div class="lp-interact"><b>师生互动：</b>小组代表投影展示两种剪拼法并归纳等量关系。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">3</span><b>变式辨析 · 分层闯关</b><span class="lp-time">14 分钟</span></div>'
                '<div class="lp-step-body">基础关计算标准例题；辨析关强调底高对应；拓展关拉动平行四边形木框观察周长与面积变化。</div>'
                '<div class="lp-interact"><b>师生互动：</b>手势判断错因，强化底高对应意识。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">4</span><b>结构总结 · 分层作业</b><span class="lp-time">6 分钟</span></div>'
                '<div class="lp-step-body">梳理“未知→转化→已知”思想，布置基础必做与生活测量实践选做作业。</div>'
                '<div class="lp-interact"><b>师生互动：</b>学生用一句话总结核心收获。</div></div></div>'
            ),
        },
        {
            "id": "hist_seed_2",
            "title": "【初中】八年级数学下册 · 《勾股定理》探究式新授课详案",
            "kind": "lesson",
            "mode": "ai_llm",
            "modeLabel": "AI 大模型定制",
            "stage": "初中",
            "subject": "数学",
            "grade": "八年级",
            "version": "人教版",
            "volume": "下册",
            "unit": "第十七章 · 勾股定理",
            "topic": "17.1 勾股定理",
            "lessonType": "新授课",
            "minutes": 45,
            "modelUsed": "DeepSeek-V3 (deepseek-chat)",
            "status": "已完成",
            "starred": True,
            "createdAt": now_str,
            "updatedAt": now_str,
            "summary": "以赵爽弦图与毕达哥拉斯地砖问题为双主线，完成“特例观察—面积割补猜想—赵爽弦图严格证明—直角三角形求解”闭环。",
            "params": {
                "stage": "初中",
                "subject": "数学",
                "grade": "八年级",
                "volume": "下册",
                "lessonType": "新授课",
                "minutes": 45,
            },
            "html": (
                '<div class="lp-head"><div class="lp-title">初中数学 · 八年级下册 · 勾股定理</div>'
                '<div class="lp-sub">人教版 · 第十七章 勾股定理 · 新授课 · 建议 45 分钟 · AI 深度定制</div></div>'
                '<div class="generated-title">一、核心素养目标（对标2022版义务教育初中数学课标）</div>'
                '<div class="editable" contenteditable="true"><ul>'
                '<li><b>抽象能力与几何直观：</b>从方格纸等腰直角三角形过渡到一般直角三角形，通过面积法发现 a²+b²=c² 的数量关系。</li>'
                '<li><b>推理能力与数学文化：</b>经历赵爽弦图的拼图与代数恒等变形证明，感悟数形结合思想与中国古代数学成就。</li></ul></div>'
                '<div class="generated-title">二、教学流程（45 分钟）</div>'
                '<div class="editable" contenteditable="true">'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>文化情境 · 地砖猜想</b><span class="lp-time">6 分钟</span></div>'
                '<div class="lp-step-body">展示2002年北京国际数学家大会会徽（赵爽弦图）与等腰直角三角形地砖图，提出直角三角形三边平方关系猜想。</div>'
                '<div class="lp-interact"><b>师生互动：</b>学生计算以三边为边长的正方形面积，初步归纳规律。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">2</span><b>网格割补 · 一般验证</b><span class="lp-time">14 分钟</span></div>'
                '<div class="lp-step-body">在网格中构造两直角边为3和4的一般直角三角形，引导学生用“割”与“补”两种方法求斜边正方形面积。</div>'
                '<div class="lp-interact"><b>师生互动：</b>对比补形法与分割法效率，过渡到代数严格证明。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">3</span><b>赵爽弦图 · 严格证明</b><span class="lp-time">13 分钟</span></div>'
                '<div class="lp-step-body">利用四个全等直角三角形拼出大正方形，通过面积恒等式 c² = 4×(1/2)ab + (b-a)² 严谨推出 a²+b²=c²。</div>'
                '<div class="lp-interact"><b>师生互动：</b>强调前提条件必须是“直角三角形”且 c 为斜边，辨析分类讨论陷阱。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">4</span><b>变式应用 · 中考衔接</b><span class="lp-time">12 分钟</span></div>'
                '<div class="lp-step-body">设置“已知两边为3和4求第三边”易错变式（未指明斜边需分类讨论）与梯子滑落实际应用题。</div>'
                '<div class="lp-interact"><b>师生互动：</b>板演点评分类讨论规范步骤。</div></div></div>'
            ),
        },
        {
            "id": "hist_seed_3",
            "title": "【高中】高一数学必修第一册 · 《函数的单调性》大概念新授课",
            "kind": "lesson",
            "mode": "ai_llm",
            "modeLabel": "AI 大模型定制",
            "stage": "高中",
            "subject": "数学",
            "grade": "高一",
            "version": "人教A版",
            "volume": "必修第一册",
            "unit": "第三章 · 函数的概念与性质",
            "topic": "3.2.1 单调性与最大（小）值",
            "lessonType": "新授课",
            "minutes": 45,
            "modelUsed": "DeepSeek-R1 (deepseek-reasoner)",
            "status": "已完成",
            "starred": True,
            "createdAt": now_str,
            "updatedAt": now_str,
            "summary": "围绕高中数学抽象与逻辑推理素养，完成“图象上升直观描述→自然语言→符号化严格定义（∀x1,x2∈D）”的思维跃迁。",
            "params": {
                "stage": "高中",
                "subject": "数学",
                "grade": "高一",
                "volume": "必修第一册",
                "lessonType": "新授课",
                "minutes": 45,
            },
            "html": (
                '<div class="lp-head"><div class="lp-title">高中数学 · 必修第一册 · 函数的单调性</div>'
                '<div class="lp-sub">人教A版 · 第三章 函数的概念与性质 · 新授课 · 建议 45 分钟 · AI 深度定制</div></div>'
                '<div class="generated-title">一、核心素养目标（对标普通高中数学课程标准）</div>'
                '<div class="editable" contenteditable="true"><ul>'
                '<li><b>数学抽象：</b>经历由函数图象直观上升/下降到全称量词符号定义（∀x₁,x₂∈I，当x₁&lt;x₂时f(x₁)&lt;f(x₂)）的严格抽象过程。</li>'
                '<li><b>逻辑推理：</b>熟练掌握定义法证明函数单调性的五步法（取值—作差—变形—定号—下结论），深刻理解“任意性”与“区间局部性”。</li></ul></div>'
                '<div class="generated-title">二、教学流程（45 分钟）</div>'
                '<div class="editable" contenteditable="true">'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>情境建构 · 直观感知</b><span class="lp-time">6 分钟</span></div>'
                '<div class="lp-step-body">展示某地24小时气温变化曲线与二次函数 y=x² 图象，引导学生用自然语言描述局部变化趋势。</div>'
                '<div class="lp-interact"><b>师生互动：</b>追问“仅凭肉眼看图能保证在无穷区间内处处上升吗？”引发严格定义需求。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">2</span><b>反例辨析 · 符号抽象</b><span class="lp-time">15 分钟</span></div>'
                '<div class="lp-step-body">故意省略“任意”二字给出伪定义，引导学生构造锯齿函数反例，突出全称量词 ∀x₁,x₂∈I 的不可替代性。</div>'
                '<div class="lp-interact"><b>师生互动：</b>讨论反比例函数 y=1/x 能否说“在 (-∞,0)∪(0,+∞) 上单调递减”，澄清并集误区。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">3</span><b>定义证明 · 规范建构</b><span class="lp-time">14 分钟</span></div>'
                '<div class="lp-step-body">以对勾函数/分式函数为例示范定义法证明单调性，强调通分、因式分解与配方定号技巧。</div>'
                '<div class="lp-interact"><b>师生互动：</b>学生独立完成变式证明并互评书写规范性。</div></div>'
                '<div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">4</span><b>体系归纳 · 高考迁移</b><span class="lp-time">10 分钟</span></div>'
                '<div class="lp-step-body">提炼“形→数→形”研究函数性质的通法，预告后续导数工具视角，布置分层探究作业。</div>'
                '<div class="lp-interact"><b>师生互动：</b>学生自主总结易错点清单。</div></div></div>'
            ),
        },
        {
            "id": "hist_seed_4",
            "title": "【小学】四年级英语上册 · 《Unit 3 My friends》试讲五维反思报告",
            "kind": "reflect",
            "mode": "ai_llm",
            "modeLabel": "AI 五维量化诊断",
            "stage": "小学",
            "subject": "英语",
            "grade": "四年级",
            "topic": "Unit 3 My friends (Part A Let's talk)",
            "modelUsed": "启教量化诊断算法 + 智谱 GLM",
            "status": "已完成",
            "starred": False,
            "createdAt": now_str,
            "updatedAt": now_str,
            "summary": "综合诊断 85 分（良好）：目标达成度高，需压缩热身游戏时长并强化 He/She is... 与 He/She has... 的对比追问。",
            "params": {
                "stage": "小学",
                "courseName": "四年级英语上册 Unit 3 My friends",
                "subject": "英语",
                "grade": "四年级",
                "materialType": "自我反思笔记",
                "content": "导入环节猜谜游戏用时8分钟偏长，学生对 tall and strong 掌握好，但经常把 He has glasses 说成 He is glasses。小组贴画介绍朋友环节气氛热烈，但展示时间只够2组上台，最后总结略显仓促。",
            },
            "html": (
                '<div class="lp-head"><div class="lp-title">教学反思五维诊断 · 《Unit 3 My friends》</div>'
                '<div class="lp-sub">小学四年级英语 · 自我反思笔记 · 量化评估报告</div></div>'
                '<div class="generated-title">一、五维量化诊断总览（综合评分：85 分 · 良好）</div>'
                '<div class="editable" contenteditable="true">'
                '目标达成度：<b>88</b> ｜ 环节衔接：<b>82</b> ｜ 提问有效性：<b>79</b> ｜ 时间分配：<b>74</b> ｜ 教态语言：<b>91</b></div>'
                '<div class="generated-title">二、核心问题精准定位与改进闭环</div>'
                '<div class="editable" contenteditable="true"><div class="reflect-action-summary">'
                '1. <b>压缩热身时长：</b>将 Warm-up 由 8 分钟缩减至 3 分钟快闪 Chant，释放 5 分钟给小组展示与总结。<br>'
                '2. <b>色块对比支架：</b>板书用蓝色卡片区分 is + 形容词，橙色卡片区分 has + 名词词组，现场纠偏负迁移。</div></div>'
            ),
        },
    ]


def load_history() -> List[Dict[str, Any]]:
    with _STORE_LOCK:
        if not HISTORY_FILE.exists():
            seed = _default_seed_history()
            _atomic_write_json(HISTORY_FILE, seed)
            return seed
        try:
            with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list) and len(data) > 0:
                    return data
        except Exception:
            pass
        seed = _default_seed_history()
        _atomic_write_json(HISTORY_FILE, seed)
        return seed


def save_history(items: List[Dict[str, Any]]) -> None:
    with _STORE_LOCK:
        _atomic_write_json(HISTORY_FILE, items)


def upsert_history_item(item: Dict[str, Any]) -> Dict[str, Any]:
    with _STORE_LOCK:
        items = load_history()
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
        if not item.get("id"):
            item["id"] = "hist_" + uuid.uuid4().hex[:10]
        item.setdefault("createdAt", now_str)
        item["updatedAt"] = now_str
        idx = next((i for i, x in enumerate(items) if x.get("id") == item["id"]), -1)
        if idx >= 0:
            items[idx] = {**items[idx], **item}
            saved = items[idx]
        else:
            items.insert(0, item)
            saved = item
        _atomic_write_json(HISTORY_FILE, items)
        return {"ok": True, "item": saved, "total": len(items)}


def update_history_item(item_id: str, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    with _STORE_LOCK:
        items = load_history()
        for idx, it in enumerate(items):
            if it.get("id") == item_id:
                items[idx] = {**it, **patch, "updatedAt": datetime.now().strftime("%Y-%m-%d %H:%M")}
                _atomic_write_json(HISTORY_FILE, items)
                return items[idx]
        return None


def delete_history_item(item_id: str) -> Dict[str, Any]:
    with _STORE_LOCK:
        items = load_history()
        new_items = [x for x in items if x.get("id") != item_id]
        _atomic_write_json(HISTORY_FILE, new_items)
        return {"ok": True, "deletedId": item_id, "total": len(new_items)}


def clear_history_items(keep_starred: bool = False) -> Dict[str, Any]:
    with _STORE_LOCK:
        items = load_history()
        new_items = [x for x in items if x.get("starred")] if keep_starred else []
        _atomic_write_json(HISTORY_FILE, new_items)
        return {"ok": True, "items": new_items, "total": len(new_items)}


def load_custom_textbooks() -> List[Dict[str, Any]]:
    with _STORE_LOCK:
        if not CUSTOM_TEXTBOOKS_FILE.exists():
            return []
        try:
            with open(CUSTOM_TEXTBOOKS_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except Exception:
            return []


def save_custom_textbooks(entries: List[Dict[str, Any]]) -> None:
    with _STORE_LOCK:
        _atomic_write_json(CUSTOM_TEXTBOOKS_FILE, entries)
