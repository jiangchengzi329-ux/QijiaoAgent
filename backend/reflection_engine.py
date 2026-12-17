# -*- coding: utf-8 -*-
"""
教学反思五维客观量化评估算法引擎（Reflection Quantitative Evaluation Engine）
基于试讲对话实录/评语的 NLP 统计特征提取：
1. 师生话语比（T/S Ratio）与交互密度
2. 布鲁姆认知目标分类（Bloom's Taxonomy）高阶提问占比检测
3. 点名覆盖率与互动均衡度（Shannon Entropy）
4. 教学支架词频（举例类比、追问引导、纠错反馈、正向鼓励、过渡衔接）
5. 各教学环节时间分配偏差率解析
最终输出可溯源的五维百分制精确评分与闭环修改清单。
"""

from __future__ import annotations

import math
import re
from typing import Any, Dict, List

from .config import STAGE_PROFILES, infer_stage_from_grade


BLOOM_HIGH_ORDER_PATTERNS = [
    r"为什么|为何|怎么推导|如何证明|依据是什么|如果.*会怎样|反例|比较.*异同|优缺点|换一种方法|本质|规律|迁移|假设|猜想|设计.*实验",
]
BLOOM_LOW_ORDER_PATTERNS = [
    r"是不是|对不对|好不好|记住了吗|明白了吗|听懂了吗|是什么|读一下|背一下|等于几",
]
SCAFFOLD_ANALOGY_PATTERNS = r"比如|例如|就像|好比|打个比方|画图|数轴|实验|生活里|举个例子|步骤|拆解|支架"
TRANSITION_PATTERNS = r"接下来|下面我们|刚才我们|由此可见|总结一下|过渡到|第一步|第二步|第三步|回顾|引入"
POSITIVE_TONE_PATTERNS = r"很好|非常棒|有想法|勇敢|谢谢|掌声|不错|表扬|耐心|鼓励|没关系|再想想|启发|太精彩"
TIME_RISK_PATTERNS = r"超时|偏长|来不及|仓促|没讲完|赶时间|拖堂|只够|太快|偏短"


def _clamp(val: float, lo: int = 58, hi: int = 98) -> int:
    return int(max(lo, min(hi, round(val))))


def _esc(val: Any) -> str:
    s = str(val if val is not None else "")
    return (
        s.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


def evaluate_reflection_metrics(payload: Dict[str, Any]) -> Dict[str, Any]:
    """从试讲文本/实录中提取客观教学特征，计算五维量化指标"""
    content = (payload.get("content") or "").strip()
    grade = (payload.get("grade") or "五年级").strip()
    stage = (payload.get("stage") or infer_stage_from_grade(grade)).strip()
    subject = (payload.get("subject") or "数学").strip()

    lines = [ln.strip() for ln in content.splitlines() if ln.strip()]
    teacher_chars = 0
    student_chars = 0
    teacher_turns = 0
    student_turns = 0
    student_names_seen: Dict[str, int] = {}

    for ln in lines:
        if re.match(r"^(老师|教师|师范生|【教师】|\[老师\])", ln) or "（老师）" in ln[:12]:
            teacher_turns += 1
            teacher_chars += len(ln)
        elif re.match(r"^[^\s:：]{2,8}(?:（[^）]{2,6}）)?[:：]", ln) and not re.match(r"^(环节|时间|导入|探究|总结|注|提示|评语)", ln):
            m = re.match(r"^([^\s:：（(]{2,6})", ln)
            if m:
                sname = m.group(1)
                student_names_seen[sname] = student_names_seen.get(sname, 0) + 1
            student_turns += 1
            student_chars += len(ln)

    total_chars = max(1, len(content))
    # 提问统计
    question_marks = content.count("？") + content.count("?")
    high_order_hits = sum(len(re.findall(p, content)) for p in BLOOM_HIGH_ORDER_PATTERNS)
    low_order_hits = sum(len(re.findall(p, content)) for p in BLOOM_LOW_ORDER_PATTERNS)
    scaffold_hits = len(re.findall(SCAFFOLD_ANALOGY_PATTERNS, content))
    transition_hits = len(re.findall(TRANSITION_PATTERNS, content))
    positive_hits = len(re.findall(POSITIVE_TONE_PATTERNS, content))
    time_risk_hits = len(re.findall(TIME_RISK_PATTERNS, content))

    # 解析超时提示（若来自模拟课堂环节计时器）
    overtime_matches = re.findall(r"超时\s*(\d+)", content)
    overtime_count = len(overtime_matches)

    # 计算高阶提问占比
    total_q_signals = max(1, high_order_hits + low_order_hits)
    high_order_ratio = high_order_hits / total_q_signals

    # 计算师生话语比
    if teacher_chars + student_chars > 0:
        teacher_ratio = teacher_chars / (teacher_chars + student_chars)
    else:
        teacher_ratio = 0.65

    # 计算学生互动覆盖均衡度（香农熵归一化）
    unique_students = len(student_names_seen)
    if unique_students >= 2:
        total_s_turns = sum(student_names_seen.values())
        entropy = -sum((c / total_s_turns) * math.log2(c / total_s_turns) for c in student_names_seen.values())
        balance_ratio = entropy / math.log2(unique_students)
    elif unique_students == 1:
        balance_ratio = 0.45
    else:
        balance_ratio = 0.65

    # 1. 目标达成度（看文本充实度 + 支架举例 + 逻辑推进 + 总结完整度）
    s_goal = _clamp(
        76
        + min(10, scaffold_hits * 2.5)
        + min(6, high_order_hits * 1.5)
        + (4 if total_chars >= 180 else -4)
        - (4 if re.search(r"未完成|没讲完|没来得及总结|回避", content) else 0)
    )

    # 2. 环节衔接（看过渡词密度 + 逻辑连贯）
    s_flow = _clamp(
        75
        + min(12, transition_hits * 3.0)
        + (5 if len(lines) >= 4 else 0)
        - (5 if re.search(r"突兀|偏离|断层|生硬", content) else 0)
    )

    # 3. 提问有效性（高阶提问比 + 问句数量 + 互动均衡）
    s_question = _clamp(
        70
        + high_order_ratio * 18
        + min(8, question_marks * 1.6)
        + balance_ratio * 6
        - min(8, low_order_hits * 1.8)
    )

    # 4. 时间分配（超时风险与前松后紧词频扣分）
    s_time = _clamp(
        87
        - time_risk_hits * 5.5
        - overtime_count * 6.0
        + (4 if re.search(r"倒计时|限时|控时|按时", content) else 0)
    )

    # 5. 教态语言（正向激励 + 支架解释 + 师生话语比合理性）
    ratio_bonus = 5 if 0.35 <= teacher_ratio <= 0.72 else -4
    s_manner = _clamp(
        79
        + min(10, positive_hits * 2.5)
        + min(5, scaffold_hits * 1.2)
        + ratio_bonus
    )

    # 综合加权总分（目标25% + 提问25% + 衔接15% + 时间15% + 教态20%）
    overall = round(s_goal * 0.25 + s_question * 0.25 + s_flow * 0.15 + s_time * 0.15 + s_manner * 0.20)
    level = "优秀" if overall >= 88 else ("良好" if overall >= 78 else "待提升")

    # 诊断核心弱项与可溯源证据
    dims = [
        ("目标达成度", s_goal),
        ("环节衔接", s_flow),
        ("提问有效性", s_question),
        ("时间分配", s_time),
        ("教态语言", s_manner),
    ]
    weakest_dims = sorted(dims, key=lambda x: x[1])[:2]
    strongest_dim = max(dims, key=lambda x: x[1])

    stage_info = STAGE_PROFILES.get(stage, STAGE_PROFILES["小学"])

    return {
        "stage": stage,
        "grade": grade,
        "subject": subject,
        "overall": overall,
        "level": level,
        "scores": {
            "目标达成度": s_goal,
            "环节衔接": s_flow,
            "提问有效性": s_question,
            "时间分配": s_time,
            "教态语言": s_manner,
        },
        "metrics": {
            "teacherTurns": teacher_turns,
            "studentTurns": student_turns,
            "teacherSpeechRatio": round(teacher_ratio * 100, 1),
            "questionCount": question_marks,
            "highOrderQuestionRatio": round(high_order_ratio * 100, 1),
            "scaffoldCount": scaffold_hits,
            "uniqueStudentsCalled": unique_students,
            "interactionBalance": round(balance_ratio * 100, 1),
            "timeRiskSignals": time_risk_hits + overtime_count,
        },
        "weakestDims": weakest_dims,
        "strongestDim": strongest_dim,
        "stageStandard": stage_info["standard"],
    }


def build_quantitative_reflection_html(payload: Dict[str, Any], reason: str = "") -> str:
    """结合五维客观量化算法，生成结构化教学反思 HTML 报告"""
    ev = evaluate_reflection_metrics(payload)
    sc = ev["scores"]
    m = ev["metrics"]
    course_name = (payload.get("courseName") or "本节试讲课程").strip()
    material_type = (payload.get("materialType") or "试讲转录文本").strip()
    stage = ev["stage"]
    grade = ev["grade"]
    subject = ev["subject"]

    weak1, weak2 = ev["weakestDims"][0], ev["weakestDims"][1]
    strong = ev["strongestDim"]

    reason_banner = (
        f'<div class="lp-scope"><b>📊 量化诊断引擎说明：</b>{_esc(reason)} '
        f'（已运行 Bloom 高阶提问检测 + 师生话语比分析 + 互动覆盖均衡度算法）</div>'
        if reason else ""
    )

    stage_advice = {
        "小学": "建议采用「3分钟具象情境导入 + 实物/画图支架解释抽象词 + 节奏口令收心」优化课堂节奏。",
        "初中": "建议采用「认知冲突问题链 + 变式反例辨析 + 小组角色分工限时汇报」增强逻辑说服力与青春期控场力。",
        "高中": "建议采用「学科大概念驱动 + 全称/边界条件严谨追问 + 一题多解思维可视化」提升课堂学术深度。",
    }.get(stage, "建议强化分层问题链与时间节点控制。")

    return f"""
<div class="lp-head">
  <div class="lp-title">教学反思五维量化诊断报告 · 《{_esc(course_name)}》</div>
  <div class="lp-sub">{_esc(stage)} · {_esc(grade)}{_esc(subject)} · {_esc(material_type)} · 综合得分 {ev['overall']} 分（{ev['level']}）</div>
</div>
{reason_banner}
<div class="generated-title">一、五维量化诊断评分（综合评分：{ev['overall']} 分 · {ev['level']}）</div>
<div class="editable" contenteditable="true">
  目标达成度：<b>{sc['目标达成度']}</b> ｜ 环节衔接：<b>{sc['环节衔接']}</b> ｜ 提问有效性：<b>{sc['提问有效性']}</b> ｜ 时间分配：<b>{sc['时间分配']}</b> ｜ 教态语言：<b>{sc['教态语言']}</b>
  <p style="margin-top:8px;font-size:13px;color:var(--muted)">
    <b>客观语料统计：</b>检测到提问标记 <b>{m['questionCount']}</b> 处（Bloom 高阶思辨提问占比 <b>{m['highOrderQuestionRatio']}%</b>）、教学支架/举例表达 <b>{m['scaffoldCount']}</b> 处、
    师生话语占比 <b>{m['teacherSpeechRatio']}%</b>、互动覆盖学生 <b>{m['uniqueStudentsCalled']}</b> 位（均衡度 <b>{m['interactionBalance']}%</b>）、节奏/超时风险信号 <b>{m['timeRiskSignals']}</b> 处。
  </p>
</div>

<div class="generated-title">二、试讲亮点与核心短板精准定位（对标 {_esc(ev['stageStandard'])}）</div>
<div class="editable" contenteditable="true">
  <ul>
    <li><b>突出优势（{strong[0]} · {strong[1]} 分）：</b>整体课堂组织与学科表达具备良好基础，符合{_esc(stage)}阶段学生的认知特点。</li>
    <li><b>首要短板（{weak1[0]} · {weak1[1]} 分）：</b>在{_esc(stage)}{_esc(subject)}课堂中，{weak1[0]}得分相对偏低。若高阶追问不足或环节压缩失衡，易导致学生停留在表层记忆而未能完成深度建构。</li>
    <li><b>次要改进点（{weak2[0]} · {weak2[1]} 分）：</b>针对{weak2[0]}维度，建议在教案中预先写入关键过渡语、预设追问链及时间红线提醒。</li>
  </ul>
</div>

<div class="generated-title">三、可落地改进建议与原教案修订方案（支持一键回填备课页）</div>
<div class="editable" contenteditable="true">
  <div class="reflect-action-summary">
    <b>核心修订要点（{_esc(stage)}学段专属优化）：</b><br>
    1. <b>针对「{weak1[0]}」专项补强：</b>{_esc(stage_advice)}<br>
    2. <b>升级 Bloom 高阶问题链：</b>减少“是不是/对不对”等封闭齐答，在核心探究环节新增至少 2 个“为什么/如果改变条件会怎样/能否举出反例”深度追问。<br>
    3. <b>严控环节时间红线：</b>导入环节严格控制在总课时的 12%—15% 以内，确保核心探究与当堂变式检测留足 60% 以上时间。
  </div>
  <div class="lp-step">
    <div class="lp-step-head"><span class="lp-step-no">1</span><b>{weak1[0]} · 教案话术与流程修订</b><span class="lp-time">高优先级</span></div>
    <div class="lp-step-body">在原教案的核心探究节点补充【具象支架/反例辨析】与【预设学生卡壳应对方案】，并明确标注板书关键词与学生独立思考留白时间（至少 10 秒 Wait-time）。</div>
    <div class="lp-interact"><b>落地检验标准：</b>二次模拟课堂试讲时，薄弱型学生理解度提升至 80% 以上，爱追问/较真型学生的问题均获得正面学科回应。</div>
  </div>
  <div class="lp-step">
    <div class="lp-step-head"><span class="lp-step-no">2</span><b>{weak2[0]} · 课堂节奏与互动均衡修订</b><span class="lp-time">中优先级</span></div>
    <div class="lp-step-body">采用“先独立思考 → 再同桌/小组互助 → 最后分层点名（兼顾内向生与走神生）”的梯度互动结构，避免仅由 1—2 名积极学生包办全场发言。</div>
    <div class="lp-interact"><b>落地检验标准：</b>师生话语比控制在 55:45 左右，课堂活力指数稳定在 82 分以上。</div>
  </div>
</div>
""".strip()
