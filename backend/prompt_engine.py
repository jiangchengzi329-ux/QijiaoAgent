# -*- coding: utf-8 -*-
"""
K12 全学段（小学 / 初中 / 高中）动态提示词工程与离线教研兜底生成引擎
"""

from __future__ import annotations

import json
from typing import Any, Dict, List

from .config import STAGE_PROFILES, infer_stage_from_grade
from .reflection_engine import build_quantitative_reflection_html


def _esc(val: Any) -> str:
    s = str(val if val is not None else "")
    return (
        s.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


def build_messages_for_task(task: str, payload: Dict[str, Any]) -> List[Dict[str, str]]:
    """根据学段（小学/初中/高中）与教学任务构建专业结构化 HTML 提示词"""
    grade = (payload.get("grade") or "五年级").strip()
    stage = (payload.get("stage") or infer_stage_from_grade(grade)).strip()
    if stage not in STAGE_PROFILES:
        stage = "小学"
    stage_meta = STAGE_PROFILES[stage]

    common_markdown_spec = (
        "【输出格式硬性要求（结构化 Markdown）】\n"
        "1. 严禁输出任何 HTML 标签（不要写 `<div>`/`<span>`/`<br>`，不要用 ```markdown 代码块包裹全文），请直接输出干净规范的 Markdown。\n"
        "2. 严格使用以下结构层级，平台会自动美化渲染为卡片与可编辑教案：\n"
        "   - 第一行主标题：`# 《课题名》教学设计详案（或报告标题）`\n"
        "   - 第二行元信息引用：`> 学段学科 · 年级册次 · 教材版本 · 课型 · 课时长度`\n"
        "   - 章节标题：`## 一、章节名称`、`## 二、章节名称` ...\n"
        "   - 教学/活动环节子标题：`### 环节 1：环节名称（X 分钟）`（在环节下方写清教师活动、学生活动、追问话术，并用 `**师生互动与评价点：** ...` 标注互动评价）\n"
        "   - 板书设计请使用引用块 `>` 或纯文本代码块 ```text 清晰呈现视觉结构；数据对比、评分或分层清单推荐使用 Markdown 表格或有序/无序列表。\n"
        "3. 请务必完整写完所有要求章节，切勿中途省略或用“略”字敷衍。\n"
        f"4. 内容必须高度贴合中国大陆【{stage}】一线课堂真实情境与{stage_meta['standard']}要求，严格匹配该学段学生认知水平（{stage_meta['cognitiveStage']}）。"
    )

    module_prefs = payload.get("modulePrefs") or {}
    pref_addon = ""
    if module_prefs:
        pref_lines = ["\n【本模块专属生成规范与偏好设置】"]
        for k, v in module_prefs.items():
            if v is not None and str(v).strip() != "":
                pref_lines.append(f"- {k}: {v}")
        pref_addon = "\n".join(pref_lines) + "\n"

    if task == "lesson_ai":
        subject = payload.get("subject", "数学")
        version = payload.get("version", "人教版")
        volume = payload.get("volume", "上册")
        unit_name = payload.get("unitName", "")
        topic_name = payload.get("topicName", "本课课题")
        lesson_type = payload.get("lessonType", "新授课")
        minutes = payload.get("minutes", stage_meta["defaultMinutes"])
        extra_req = payload.get("extra", "").strip()
        custom_tags = payload.get("customTags", [])
        kb_info = payload.get("kbContext", {})

        kb_text = json.dumps(kb_info, ensure_ascii=False, indent=2) if kb_info else "无额外教材条目"
        tags_text = "、".join(custom_tags) if custom_tags else "常规个性化定制"

        system_prompt = (
            f"你是一位拥有20年一线经验的中国{stage}特级教师兼国家级教研员，精通{stage_meta['standard']}（{subject}）"
            f"及人教版、统编版、北师大版、苏教/苏科版、浙教/浙科版、鲁教/鲁科版、外研版、译林版等全学段主流教材体系。\n"
            f"教学指导原则：{stage_meta['pedagogyFocus']}\n"
            "请深度融合教师的【个性化补充要求】、【定制侧重点标签】、【课型】与【课时长度】，生成一份可直接用于公开课或日常授课的高品质完整详案。\n\n"
            + common_markdown_spec
        )
        user_prompt = (
            f"请为以下【{stage}】教学任务生成一份深度定制的【AI 智能生成教学设计详案】：\n"
            f"- 学段与学科：{stage} · {subject}\n"
            f"- 年级册次：{grade}{volume}\n"
            f"- 教材版本：{version}\n"
            f"- 所属单元：{unit_name}\n"
            f"- 课题名称：{topic_name}\n"
            f"- 课型定位：{lesson_type}\n"
            f"- 课时长度：{minutes} 分钟（请确保各环节时长之和严格等于 {minutes} 分钟！）\n"
            f"- 定制倾向标签：{tags_text}\n"
            f"- 【教师核心补充要求（最高优先级）】：\n"
            f"  {extra_req or '请结合本课重难点，强化情境导入、高阶思维追问链与ABC分层练习。'}\n\n"
            f"- 【教材知识库基准数据】：\n{kb_text}\n\n"
            f"请严格按 Markdown 章节完整输出以下七大板块：\n"
            f"## 一、AI 定制设计理念与学情分析\n"
            f"## 二、核心素养教学目标（对标{stage_meta['standard']}）\n"
            f"## 三、教学重难点与突破支架\n"
            f"## 四、教学准备\n"
            f"## 五、教学流程详案（严格按 {minutes} 分钟，使用 `### 环节 1：名称（X 分钟）` 切分，包含师生逐字话术与 `**师生互动与评价点：**`）\n"
            f"## 六、结构化板书设计\n"
            f"## 七、ABC 三层分层作业与过程性评价量规"
        )
        return [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt + pref_addon},
        ]

    elif task == "interaction":
        stage_desc = payload.get("stage", f"{stage}（{grade}）")
        subject = payload.get("subject", "数学")
        lesson_type = payload.get("lessonType", "新授课")
        topic = payload.get("topic", "课堂探究主题")
        form = payload.get("form", "综合互动方案")
        traits = payload.get("traits", "学生思维活跃，但合作讨论容易偏离主题。")
        duration = payload.get("duration", "15分钟核心互动模块")

        system_prompt = (
            f"你是一位专精于{stage}课堂高参与度互动设计的教育专家，深谙该学段学生认知规律与课堂组织策略。\n"
            "请设计一套步骤清晰、带有针对性控场策略与教师逐字引导话术的课堂互动方案。\n\n"
            + common_markdown_spec
        )
        user_prompt = (
            f"请为以下课堂设计【{form}】：\n"
            f"- 适用学段与学科：{stage_desc} · {subject}\n"
            f"- 课型：{lesson_type} ｜ 互动时长：{duration}\n"
            f"- 教学主题：{topic}\n"
            f"- 班级学情特点：{traits}\n\n"
            f"请完整输出：\n"
            f"## 一、互动设计总览与学情适配策略\n"
            f"## 二、分阶段互动实施方案（3—4 个 `### 环节 N：名称（X 分钟）` 卡片，含 `**师生互动与评价点：**`）\n"
            f"## 三、“事实性—理解性—迁移性—批判性”四级进阶问题链\n"
            f"## 四、当堂快检（Exit Ticket）与课堂调控锦囊"
        )
        return [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt + pref_addon},
        ]

    elif task == "reflect":
        course_name = payload.get("courseName", "")
        subject = payload.get("subject", "语文")
        input_source = payload.get("inputSource", "transcript")
        material_type = payload.get("materialType", "试讲转录文本")
        focus_dim = payload.get("focusDim", "全维度五维综合诊断")
        linked_lesson = payload.get("linkedLessonTitle", "")
        content = payload.get("content", "")

        system_prompt = (
            f"你是一位资深{stage}教学督导与师范生技能竞赛评委，擅长基于试讲转录文本、音频转写或评语，"
            "严格围绕【目标达成度、环节衔接、提问有效性、时间分配、教态语言】五大核心维度进行量化诊断，"
            "精准定位试讲问题并输出可直接回填教案的逐字修改方案。\n\n"
            + common_markdown_spec
        )
        linked_line = f"- 关联原备课教案：{linked_lesson}\n" if linked_lesson else ""
        user_prompt = (
            f"请对以下【{stage}】课堂教学材料进行深度诊断：\n"
            f"- 学段与学科：{stage} · {grade}{subject}\n"
            f"- 课程/课题名称：{course_name}\n"
            f"- 输入源类型：{material_type}（source={input_source}）\n"
            f"{linked_line}"
            f"- 重点关注维度：{focus_dim}\n"
            f"- 课堂记录/试讲转录/评语原文：\n{content}\n\n"
            f"请严格按以下 Markdown 章节完整输出：\n"
            f"## 一、五维量化诊断评分（用 Markdown 表格明确给出【目标达成度】【环节衔接】【提问有效性】【时间分配】【教态语言】5个维度的百分制得分、综合得分与核心依据）\n"
            f"## 二、试讲/课堂具体问题精准定位（引用原文片段逐条归因）\n"
            f"## 三、可落地改进建议与具体修改方案（先给出3—5条可直接回填教案的核心改动要点，再用 `### 环节 N：...` 给出修改后逐字话术与时间重分配）"
        )
        return [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt + pref_addon},
        ]

    elif task == "analysis":
        subject = payload.get("subject", "数学")
        class_name = payload.get("className", "五年级 2 班")
        topic = payload.get("topic", "单元测验")
        exam_type = payload.get("examType", "单元形成性测验")
        stats = payload.get("stats", "")

        system_prompt = (
            f"你是一位{stage}教育测量与数据驱动精准教学专家。请根据班级测验数据与错题分布，"
            "生成包含整体画像、🔴🟠🟢三级薄弱点诊断、靶向讲评微课流程与 ABC 三层变式巩固题的学情分析报告。\n\n"
            + common_markdown_spec
        )
        user_prompt = (
            f"请生成【{stage}精准学情分析与教学调整报告】：\n"
            f"- 学科与班级：{subject} · {class_name}\n"
            f"- 测验类型与主题：{exam_type} · {topic}\n"
            f"- 数据与错题概况：\n{stats}\n\n"
            f"请完整输出：\n"
            f"## 一、班级整体学情画像\n"
            f"## 二、🔴🟠🟢三级知识薄弱点与认知错因诊断\n"
            f"## 三、下一课时精准讲评微课（使用 `### 环节 N：名称（X 分钟）` 卡片）\n"
            f"## 四、ABC 三层靶向巩固方案与 3 道变式纠错题及解析"
        )
        return [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt + pref_addon},
        ]

    return [
        {"role": "system", "content": f"你是一位专业的{stage}教学AI助手。\n\n" + common_markdown_spec},
        {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
    ]


def build_smart_fallback_html(task: str, payload: Dict[str, Any], reason: str = "") -> str:
    """
    当未配置云端 API Key 或网络受限时，由 Python 后端内置 K12 教研引擎动态生成高质量 HTML。
    教学反思任务直接调用五维客观量化评估算法引擎（reflection_engine）。
    """
    if task == "reflect":
        return build_quantitative_reflection_html(payload, reason=reason)

    grade = (payload.get("grade") or "五年级").strip()
    stage = (payload.get("stage") or infer_stage_from_grade(grade)).strip()
    if stage not in STAGE_PROFILES:
        stage = "小学"
    stage_meta = STAGE_PROFILES[stage]
    reason_banner = f'<div class="lp-scope"><b>🐍 Python 后端 K12 教研引擎：</b>{_esc(reason)}</div>' if reason else ""

    if task == "lesson_ai":
        subject = payload.get("subject", "数学")
        version = payload.get("version", "人教版")
        volume = payload.get("volume", "上册")
        unit_name = payload.get("unitName", "核心单元")
        topic_name = payload.get("topicName", "本课课题")
        lesson_type = payload.get("lessonType", "新授课")
        minutes = int(payload.get("minutes") or stage_meta["defaultMinutes"])
        extra_req = (payload.get("extra") or "").strip() or "强化核心素养情境导入、高阶问题链追问与分层练习。"
        custom_tags = payload.get("customTags") or []
        kb = payload.get("kbContext") or {}

        kp_list = kb.get("知识点") or [f"理解《{topic_name}》核心概念、原理与基本方法", f"在{stage}真实情境中迁移运用《{topic_name}》"]
        obj_list = kb.get("教学目标") or [f"落实{stage_meta['standard']}（{subject}）核心素养要求", f"掌握《{topic_name}》核心逻辑并完成分层变式练习"]
        key_list = kb.get("教学重点") or [f"理解并熟练掌握《{topic_name}》核心知识结构"]
        diff_list = kb.get("教学难点") or [f"突破《{topic_name}》易错边界与综合变式迁移"]

        t1 = max(3, round(minutes * 0.14))
        t2 = max(5, round(minutes * 0.38))
        t3 = max(4, round(minutes * 0.32))
        t4 = max(2, minutes - t1 - t2 - t3)

        tags_html = "".join(f'<span class="tag" style="margin-right:6px">{_esc(t)}</span>' for t in custom_tags)

        return f"""
<div class="lp-head">
  <div class="lp-title">{_esc(stage)}{_esc(subject)} · {_esc(grade)}{_esc(volume)} · 《{_esc(topic_name)}》</div>
  <div class="lp-sub">{_esc(version)} · {_esc(unit_name)} · {_esc(lesson_type)} · 建议 {minutes} 分钟 · AI 深度定制详案</div>
</div>
{reason_banner}
<div class="generated-title">一、AI 定制设计理念与{_esc(stage)}学情精准分析</div>
<div class="editable" contenteditable="true">
  <p><b>学段认知定位：</b>{_esc(stage_meta['cognitiveStage'])}</p>
  <p><b>教师个性化补充要求落实：</b>{_esc(extra_req)}</p>
  {f'<p style="margin-top:6px"><b>已注入定制维度：</b>{tags_html}</p>' if tags_html else ''}
</div>
<div class="generated-title">二、核心素养教学目标（对标 {_esc(stage_meta['standard'])}）</div>
<div class="editable" contenteditable="true">
  <ul>{''.join(f'<li>{_esc(x)}</li>' for x in obj_list)}</ul>
</div>
<div class="generated-title">三、教学重难点与核心知识点</div>
<div class="editable" contenteditable="true">
  <p><b>核心知识点：</b>{'；'.join(_esc(x) for x in kp_list)}</p>
  <p><b>教学重点：</b>{'；'.join(_esc(x) for x in key_list)}</p>
  <p><b>教学难点：</b>{'；'.join(_esc(x) for x in diff_list)}</p>
</div>
<div class="generated-title">四、教学流程详案（严格切分 {minutes} 分钟 · {_esc(lesson_type)}）</div>
<div class="editable" contenteditable="true">
  <div class="lp-step">
    <div class="lp-step-head"><span class="lp-step-no">1</span><b>情境导入 · 激发认知冲突</b><span class="lp-time">{t1} 分钟</span></div>
    <div class="lp-step-body">结合{_esc(stage)}学生熟悉的真实生活或学科前沿情境导入《{_esc(topic_name)}》，落实补充要求“{_esc(extra_req[:48])}”，抛出核心驱动问题引发全班思考。</div>
    <div class="lp-interact"><b>师生互动与评价点：</b>学生独立思考 10 秒后自由表达直觉猜想，教师板书关键词不急于下结论。</div>
  </div>
  <div class="lp-step">
    <div class="lp-step-head"><span class="lp-step-no">2</span><b>核心探究 · 支架建构与思辨</b><span class="lp-time">{t2} 分钟</span></div>
    <div class="lp-step-body">围绕核心知识点“{_esc(kp_list[0])}”展开递进式探究：先由特例/直观表象切入，再引导学生小组合作推导一般规律，主动构造反例辨析难点“{_esc(diff_list[0])}”。</div>
    <div class="lp-interact"><b>师生互动与评价点：</b>设置三级追问链（是什么 → 为什么 → 若改变条件会怎样），兼顾薄弱生支架与学优生拓展。</div>
  </div>
  <div class="lp-step">
    <div class="lp-step-head"><span class="lp-step-no">3</span><b>分层变式 · 当堂巩固与诊断</b><span class="lp-time">{t3} 分钟</span></div>
    <div class="lp-step-body">投放基础过关题、易错辨析题与综合迁移题三层变式任务，学生独立完成后进行同伴互评与典型错因投影精讲。</div>
    <div class="lp-interact"><b>师生互动与评价点：</b>指名不同层次学生板演/汇报，即时诊断正确率并现场纠偏。</div>
  </div>
  <div class="lp-step">
    <div class="lp-step-head"><span class="lp-step-no">4</span><b>结构归纳 · 素养升华与作业</b><span class="lp-time">{t4} 分钟</span></div>
    <div class="lp-step-body">师生共同完善结构化思维导图板书，提炼本课学科思想方法，布置 ABC 三星分层课后任务。</div>
    <div class="lp-interact"><b>师生互动与评价点：</b>学生用 1 分钟写下“今日核心收获 + 1 个仍想探究的问题”作为课堂出口票。</div>
  </div>
</div>
<div class="generated-title">五、结构化板书与 ABC 分层作业</div>
<div class="editable" contenteditable="true">
  <p><b>主板书：</b>《{_esc(topic_name)}》 ➔ 核心概念 / 推导路径 / 易错警示红线</p>
  <p><b>★ 基础必做：</b>教材课后基础巩固题（全体达标）<br>
  <b>★★ 能力提升：</b>条件变式与跨单元综合题（中等及以上）<br>
  <b>★★★ 探究拓展：</b>结合生活/学科前沿开展小课题调查或一题多解汇报（学优生选做）</p>
</div>
""".strip()

    if task == "interaction":
        stage_desc = payload.get("stage", f"{stage}（{grade}）")
        subject = payload.get("subject", "数学")
        topic = payload.get("topic", "课堂探究主题")
        form = payload.get("form", "综合互动方案")
        traits = payload.get("traits", "学生思维活跃但需加强聚焦")
        return f"""
<div class="lp-head">
  <div class="lp-title">课堂互动方案 · 《{_esc(topic)}》</div>
  <div class="lp-sub">{_esc(stage_desc)} · {_esc(subject)} · {_esc(form)}</div>
</div>
{reason_banner}
<div class="generated-title">一、学情适配与控场策略</div>
<div class="editable" contenteditable="true">针对班级特点「{_esc(traits)}」，采用“限时微任务 + 角色分工卡 + 梯度追问”机制，确保全员深度卷入。</div>
<div class="generated-title">二、分阶段互动实施方案</div>
<div class="editable" contenteditable="true">
  <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>破冰冲突 · 快速聚焦</b><span class="lp-time">4 分钟</span></div>
  <div class="lp-step-body">呈现与《{_esc(topic)}》相关的反直觉现象或生活真问题，全班手势投票表态，迅速拉满课堂参与度。</div>
  <div class="lp-interact"><b>控场要点：</b>倒计时 30 秒同桌速议，指名观点对立的两位学生陈述理由。</div></div>
  <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">2</span><b>结构化四人小组合作探究</b><span class="lp-time">8 分钟</span></div>
  <div class="lp-step-body">明确 1 号主讲、2 号记录、3 号质疑纠错、4 号计时汇报，围绕《{_esc(topic)}》核心任务单展开合作推理与反例检验。</div>
  <div class="lp-interact"><b>防偏离支架：</b>提供固定汇报句式与计时器，教师巡视重点点拨薄弱组。</div></div>
  <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">3</span><b>四级问题链深度追问与快检</b><span class="lp-time">5 分钟</span></div>
  <div class="lp-step-body">依次推进：①事实确认 ②原理解释 ③条件变式迁移 ④批判性反例辨析，并完成 2 分钟 Exit Ticket 快检。</div>
  <div class="lp-interact"><b>评价反馈：</b>当堂统计手势正确率，即时锁定下节课补救重点。</div></div>
</div>
""".strip()

    # analysis fallback
    subject = payload.get("subject", "数学")
    class_name = payload.get("className", "五年级 2 班")
    topic = payload.get("topic", "单元测验")
    stats = payload.get("stats", "")
    return f"""
<div class="lp-head">
  <div class="lp-title">学情分析与靶向教学报告 · 《{_esc(topic)}》</div>
  <div class="lp-sub">{_esc(class_name)} · {_esc(subject)} · 精准数据诊断与分层补偿</div>
</div>
{reason_banner}
<div class="generated-title">一、班级整体学情画像</div>
<div class="editable" contenteditable="true">基于提交数据：{_esc(stats[:280])}。整体呈现“基础概念掌握稳健、综合应用与易错细节分化明显”的典型学情特征。</div>
<div class="generated-title">二、三级知识薄弱点与认知错因诊断</div>
<div class="editable" contenteditable="true">
  <p>🔴 <b>高危薄弱点：</b>核心步骤转化与边界条件审题疏漏，属于程序性知识与条件判断未形成自动化联结。</p>
  <p>🟠 <b>中度易错点：</b>真实情境建模与变式题迁移不够熟练，容易照搬固定套路。</p>
  <p>🟢 <b>优势掌握点：</b>基础识记与常规直接套用题得分率较高，可作为讲评课的正向激励切入点。</p>
</div>
<div class="generated-title">三、下一课时靶向讲评微课与 ABC 三层补救策略</div>
<div class="editable" contenteditable="true">
  <div class="lp-step"><div class="lp-step-head"><span class="lp-step-no">1</span><b>典型错例匿名展评（8 分钟）</b><span class="lp-time">8 分钟</span></div>
  <div class="lp-step-body">精选 2 份高危典型错解投影对比，让学生充当“小老师”圈出第一步出错节点并口述算理/逻辑纠偏。</div>
  <div class="lp-interact"><b>分层落实：</b>A 层面批核心步骤基础题；B 层完成同型变式 3 题巩固；C 层挑战跨知识点综合拓展题。</div></div>
</div>
""".strip()
