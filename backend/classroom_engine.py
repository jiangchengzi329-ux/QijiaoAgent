# -*- coding: utf-8 -*-
"""
K12 三学段（小学 / 初中 / 高中）模拟课堂多智能体认知状态机引擎
================================================================================
核心算法优化：
1. 三学段专属 AI 学生画像库（小学 / 初中 / 高中各 6 位典型认知性格学生）
2. 教学意图多标签分类器（classify_teacher_intent）：识别 9 类教师授课与控场行为
3. 学生认知状态动力学演化算法（update_student_states）：维护每位学生的
   [attention 注意力, comprehension 理解度, engagement 参与度] 实时状态向量，
   计算课堂活力指数（Class Engagement Index）
4. 加权发言调度与学段自适应台词生成（支持云端大模型 JSON 增强 + 本地算法引擎无缝兜底）
"""

from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Tuple

from .config import DOMESTIC_LLM_PROVIDERS, STAGE_PROFILES, infer_stage_from_grade
from .llm_gateway import call_domestic_llm


# ==============================================================================
# 1. 小学 / 初中 / 高中三学段专属 AI 学生画像库
# ==============================================================================
STAGE_STUDENT_PERSONAS: Dict[str, Dict[str, Dict[str, Any]]] = {
    "小学": {
        "A": {
            "id": "A",
            "name": "林小满",
            "tag": "积极型",
            "trait": "思维快、爱举手抢答，常第一时间说出关键点，但有时回答不够完整或跳步。",
            "initState": {"attention": 90, "comprehension": 82, "engagement": 92},
        },
        "B": {
            "id": "B",
            "name": "周朵朵",
            "tag": "薄弱型",
            "trait": "基础偏弱，遇到抽象词语或复杂算理容易犯迷糊，会小声提出不懂，需要老师用直观举例解释。",
            "initState": {"attention": 76, "comprehension": 52, "engagement": 62},
        },
        "C": {
            "id": "C",
            "name": "陈思远",
            "tag": "爱追问",
            "trait": "十万个为什么，专问教案没预设的生活延伸或深层原因，考验师范生临场应变与科普储备。",
            "initState": {"attention": 86, "comprehension": 80, "engagement": 85},
        },
        "D": {
            "id": "D",
            "name": "王小虎",
            "tag": "走神型",
            "trait": "容易看窗外或玩铅笔走神，不主动发言；被老师点名提问时会慌张说“啊？老师你刚刚说啥？”。",
            "initState": {"attention": 38, "comprehension": 55, "engagement": 35},
        },
        "E": {
            "id": "E",
            "name": "苏小萌",
            "tag": "内向型",
            "trait": "心里明白但胆小声音轻，需要老师温和鼓励才敢大声说出完整想法。",
            "initState": {"attention": 82, "comprehension": 74, "engagement": 48},
        },
        "F": {
            "id": "F",
            "name": "赵子轩",
            "tag": "较真型",
            "trait": "喜欢抠字眼或寻找特殊反例，考验师范生表达的严谨性。",
            "initState": {"attention": 84, "comprehension": 82, "engagement": 76},
        },
    },
    "初中": {
        "A": {
            "id": "A",
            "name": "陆嘉豪",
            "tag": "逻辑活跃",
            "trait": "理科思维敏捷，喜欢展示自己的解题捷径或快速抢答，但偶有跳步漏写前提条件的毛病。",
            "initState": {"attention": 88, "comprehension": 84, "engagement": 88},
        },
        "B": {
            "id": "B",
            "name": "许清欢",
            "tag": "概念易混",
            "trait": "面对初中抽象定理、物理受力或文言虚词容易混淆，不敢轻易发言，需要老师搭台阶分步拆解。",
            "initState": {"attention": 74, "comprehension": 50, "engagement": 56},
        },
        "C": {
            "id": "C",
            "name": "顾明哲",
            "tag": "追问拓展",
            "trait": "喜欢追问知识点背后的原理推导以及中考压轴题/跨学科变式，考验教师知识纵深。",
            "initState": {"attention": 86, "comprehension": 82, "engagement": 84},
        },
        "D": {
            "id": "D",
            "name": "张昊宇",
            "tag": "青春走神",
            "trait": "处于青春期易产生倦怠，常低头转笔或偷偷看漫画/刷其他题；被点名时略带敷衍或不好意思，需尊重自尊地拉回。",
            "initState": {"attention": 40, "comprehension": 58, "engagement": 36},
        },
        "E": {
            "id": "E",
            "name": "沈知夏",
            "tag": "慢热内敛",
            "trait": "笔记工整、笔头能力强，但青春期害羞不爱主动举手，给足思考支架后能给出高质量回答。",
            "initState": {"attention": 85, "comprehension": 78, "engagement": 46},
        },
        "F": {
            "id": "F",
            "name": "周锐",
            "tag": "严谨质疑",
            "trait": "专门盯着定理适用条件、分类讨论漏洞与实验误差发问，倒逼教师讲授严密无懈可击。",
            "initState": {"attention": 86, "comprehension": 83, "engagement": 78},
        },
    },
    "高中": {
        "A": {
            "id": "A",
            "name": "林致远",
            "tag": "竞赛思辨",
            "trait": "思维深刻，擅长从一题多解、结构模型或高观点视角切入，常提出更快或更一般化的思路。",
            "initState": {"attention": 90, "comprehension": 88, "engagement": 86},
        },
        "B": {
            "id": "B",
            "name": "陈语嫣",
            "tag": "抽象吃力",
            "trait": "对高中高度抽象的符号定义、综合大题建模或深层文本解读感到吃力，易产生畏难情绪，需要直观图像与分步支架。",
            "initState": {"attention": 75, "comprehension": 48, "engagement": 54},
        },
        "C": {
            "id": "C",
            "name": "程叙白",
            "tag": "本质追问",
            "trait": "聚焦学科大概念与高考命题逻辑，喜欢追问“为何要这样定义”“在更一般情境下是否成立”。",
            "initState": {"attention": 88, "comprehension": 84, "engagement": 84},
        },
        "D": {
            "id": "D",
            "name": "刘子墨",
            "tag": "刷题分心",
            "trait": "因课业压力大，容易在听讲时低头偷偷刷其他科练习册或犯困；需要高价值问题或温和点名重新激活。",
            "initState": {"attention": 42, "comprehension": 60, "engagement": 38},
        },
        "E": {
            "id": "E",
            "name": "温书瑶",
            "tag": "沉静细致",
            "trait": "善于独立钻研与系统归纳，但课堂上习惯静听，被针对性点名启发时能输出条理极强的分析。",
            "initState": {"attention": 86, "comprehension": 80, "engagement": 50},
        },
        "F": {
            "id": "F",
            "name": "方知行",
            "tag": "学术较真",
            "trait": "极度看重逻辑严密性，常就定义域、充分必要性、史料真伪或实验控制变量提出尖锐反例。",
            "initState": {"attention": 88, "comprehension": 86, "engagement": 80},
        },
    },
}


# ==============================================================================
# 2. 教学意图多标签分类算法
# ==============================================================================
INTENT_RULES: List[Tuple[str, str, str, float]] = [
    ("explain_analogy", "举例类比支架", r"比如|例如|就像|好比|打个比方|画图|图象|数轴|生活里|举个例子|直观|拆解", 2.4),
    ("ask_higher_order", "高阶启发追问", r"为什么|为何|怎么推导|如何证明|如果.*会怎样|反例|比较|本质|前提条件|分类讨论|思考一下|能否", 2.2),
    ("manage_discipline", "课堂注意力调控", r"抬头|看黑板|专心|收起|放下|注意听|听清了吗|再说一遍|坐端|回到课堂|别走神", 2.5),
    ("encourage", "正向激励赋能", r"很好|非常棒|不错|大胆说|没关系|勇敢|表扬|掌声|有想法|别紧张|慢慢说|太精彩", 2.0),
    ("correct_error", "纠偏与严谨规范", r"注意|容易错|前提|必须|不能直接|不是.*而是|纠正|规范|反例|漏洞|严谨|边界", 2.1),
    ("experiment_inquiry", "合作探究/实验", r"小组|讨论|合作|动手|剪|折|实验|探究|验证|上台|展示|板演", 1.9),
    ("summarize", "结构化归纳总结", r"总结|归纳|回顾|核心|口诀|板书|作业|下课|梳理|体系", 1.8),
    ("ask_recall", "基础回忆提问", r"是什么|等于|谁来读|谁知道|记住了吗|懂了吗|明白了吗", 1.4),
]


def classify_teacher_intent(teacher_input: str) -> Dict[str, Any]:
    """基于加权多特征正则匹配，识别教师本轮话术的主要教学意图与标签"""
    text = (teacher_input or "").strip()
    scores: Dict[str, float] = {}
    labels: List[str] = []
    for key, label, pattern, weight in INTENT_RULES:
        hits = len(re.findall(pattern, text))
        if hits > 0:
            scores[key] = round(hits * weight, 2)
            labels.append(label)

    if not scores:
        return {
            "primary": "direct_lecture",
            "primaryLabel": "常规知识讲授",
            "tags": ["常规知识讲授"],
            "scores": {"direct_lecture": 1.0},
        }

    ranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    primary_key = ranked[0][0]
    label_map = {k: lbl for k, lbl, _, _ in INTENT_RULES}
    return {
        "primary": primary_key,
        "primaryLabel": label_map.get(primary_key, "常规知识讲授"),
        "tags": [label_map[k] for k, _ in ranked[:3]],
        "scores": scores,
    }


# ==============================================================================
# 3. 多学生认知状态动力学演化算法
# ==============================================================================
def _clamp_state(val: float) -> int:
    return int(max(15, min(100, round(val))))


def update_student_states(
    personas: Dict[str, Dict[str, Any]],
    prev_states: Dict[str, Dict[str, int]],
    active_ids: List[str],
    intent_info: Dict[str, Any],
    called_id: str,
    turn_index: int,
) -> Tuple[Dict[str, Dict[str, int]], int]:
    """
    根据教师教学意图、是否点名以及学生性格敏感度矩阵，演化所有在场学生的认知状态向量：
    - attention: 注意力 (15-100)
    - comprehension: 理解度 (15-100)
    - engagement: 参与度 (15-100)
    返回 (updated_states, class_engagement_index)
    """
    primary = intent_info["primary"]
    intent_scores = intent_info["scores"]
    new_states: Dict[str, Dict[str, int]] = {}

    for sid in active_ids:
        p = personas.get(sid)
        if not p:
            continue
        base = prev_states.get(sid) or p.get("initState") or {"attention": 75, "comprehension": 70, "engagement": 70}
        att = float(base.get("attention", 75))
        comp = float(base.get("comprehension", 70))
        eng = float(base.get("engagement", 70))

        # 1. 自然注意力衰减（走神型 D 在纯讲授时衰减更快）
        if sid == "D" and called_id != "D":
            att -= 6 if primary == "direct_lecture" else 2
            eng -= 4 if primary == "direct_lecture" else 1
        elif primary == "direct_lecture":
            att -= 2

        # 2. 教学意图对各性格学生的差异化激励
        if "explain_analogy" in intent_scores:
            comp += 14 if sid == "B" else 6
            att += 6 if sid == "B" else 3
            eng += 8 if sid == "B" else 4
        if "ask_higher_order" in intent_scores:
            eng += 12 if sid in ("A", "C", "F") else 5
            att += 7
            comp += 5 if sid in ("A", "C", "F") else 2
        if "experiment_inquiry" in intent_scores:
            eng += 10
            att += 8
            comp += 6
        if "encourage" in intent_scores:
            eng += 15 if sid in ("E", "B") else 5
            att += 6 if sid == "E" else 3
        if "correct_error" in intent_scores:
            comp += 10 if sid in ("A", "B", "F") else 5
            att += 5
        if "summarize" in intent_scores:
            comp += 8
            att += 3

        # 3. 点名效应
        if called_id == sid:
            if sid == "D":
                if "manage_discipline" in intent_scores or "encourage" in intent_scores:
                    att += 28
                    eng += 20
                    comp += 8
                else:
                    att += 18
                    eng += 8
            elif sid == "E":
                eng += 18 if "encourage" in intent_scores else 10
                att += 10
            else:
                att += 10
                eng += 12

        new_states[sid] = {
            "attention": _clamp_state(att),
            "comprehension": _clamp_state(comp),
            "engagement": _clamp_state(eng),
        }

    # 计算课堂活力指数（加权均值：注意力35% + 理解度35% + 参与度30%）
    if new_states:
        idx_sum = sum(
            st["attention"] * 0.35 + st["comprehension"] * 0.35 + st["engagement"] * 0.30
            for st in new_states.values()
        )
        engagement_index = int(round(idx_sum / len(new_states)))
    else:
        engagement_index = 75

    return new_states, engagement_index


def _get_merged_personas(stage: str, body: Dict[str, Any]) -> Dict[str, Dict[str, Any]]:
    stage_key = stage if stage in STAGE_STUDENT_PERSONAS else "小学"
    personas = {k: dict(v) for k, v in STAGE_STUDENT_PERSONAS[stage_key].items()}
    custom_list = body.get("customStudents") or []
    if isinstance(custom_list, list):
        for item in custom_list:
            if isinstance(item, dict) and item.get("id"):
                sid = str(item["id"])
                base = personas.get(sid, {"initState": {"attention": 78, "comprehension": 72, "engagement": 72}})
                personas[sid] = {
                    "id": sid,
                    "name": str(item.get("name") or base.get("name") or "同学"),
                    "tag": str(item.get("tag") or base.get("tag") or "普通型"),
                    "trait": str(item.get("trait") or item.get("shortDesc") or base.get("trait") or "认真参与课堂互动"),
                    "initState": base.get("initState", {"attention": 78, "comprehension": 72, "engagement": 72}),
                }
    return personas


# ==============================================================================
# 4. 三学段自适应离线仿真引擎（认知状态机驱动）
# ==============================================================================
def simulate_classroom_fallback(body: Dict[str, Any]) -> Dict[str, Any]:
    lesson = body.get("lessonContext") or {}
    grade = (lesson.get("grade") or "三年级").strip()
    stage = (body.get("stage") or lesson.get("stage") or infer_stage_from_grade(grade)).strip()
    if stage not in STAGE_STUDENT_PERSONAS:
        stage = "小学"

    personas = _get_merged_personas(stage, body)
    teacher_input = (body.get("teacherInput") or "").strip()
    called_id = (body.get("calledStudentId") or "").strip()
    active_ids = body.get("activeStudentIds") or ["A", "B", "C", "D"]
    prev_states = body.get("studentStates") or {}
    turn_index = len(body.get("chatHistory") or []) + 1

    topic = (lesson.get("topic") or "本节课题").strip()
    subject = (lesson.get("subject") or "语文").strip()

    # 自动检测教师是否口头点名
    if not called_id:
        for sid, p in personas.items():
            nm = p.get("name", "")
            if nm and (nm in teacher_input or (len(nm) >= 2 and nm[1:] in teacher_input)):
                called_id = sid
                break
        if not called_id and re.search(r"走神|后排|低头|刷题|发呆", teacher_input):
            called_id = "D"

    intent_info = classify_teacher_intent(teacher_input)
    new_states, engagement_index = update_student_states(
        personas, prev_states, active_ids, intent_info, called_id, turn_index
    )

    def make_reply(sid: str, action: str, text: str) -> Dict[str, Any]:
        p = personas.get(sid, {"name": "同学", "tag": "学生"})
        return {
            "studentId": sid,
            "name": p["name"],
            "tag": p["tag"],
            "action": action,
            "text": text,
            "state": new_states.get(sid, {"attention": 75, "comprehension": 75, "engagement": 75}),
        }

    replies: List[Dict[str, Any]] = []
    coach_tip = ""
    primary = intent_info["primary"]
    snippet = teacher_input[:24] if teacher_input else topic

    # 场景 1：点名走神学生 D（分学段差异化反应）
    if called_id == "D":
        gentle = bool(re.search(r"再说一遍|听清|意思是|看黑板|回到|想想|没关系|一起", teacher_input))
        if stage == "小学":
            if gentle:
                replies.append(make_reply("D", "不好意思地放下铅笔，盯着黑板认真想了想", f"噢！谢谢老师提醒，我刚听明白了，《{topic}》这里最关键的地方我记住了，接下来一定专心听讲！"))
                if "A" in active_ids:
                    replies.append(make_reply("A", "热心举手补充", f"老师，我也可以帮{personas['D']['name']}一起复述一遍刚才的重点！"))
                coach_tip = "👏 小学控场得当！温和拉回走神学生并给台阶作答，既稳住秩序又保护了孩子自尊。"
            else:
                replies.append(make_reply("D", "手里的橡皮啪嗒掉在桌上，猛地抬头一脸茫然", "啊？老师你刚刚说啥？我刚才看窗外树上的小鸟了，没听清问题……"))
                coach_tip = "💡 临场考验（小学版）：走神学生卡壳了！建议用温和幽默的口吻收回注意力，并把问题简化重述一遍。"
        elif stage == "初中":
            if gentle:
                replies.append(make_reply("D", "略微红了脸，合上桌角草稿本坐直身体", f"不好意思老师，刚才走神了。顺着您刚才给的提示，我觉得《{topic}》这一步应该是先看已知条件再推导。"))
                coach_tip = "👏 初中控场得体！尊重青春期学生自尊心，用学术问题台阶自然将其拉回课堂。"
            else:
                replies.append(make_reply("D", "手忙脚乱地盖住桌下的练习册，低声嘟囔", "呃……老师您刚问的是哪一步？我刚才低头算上一道题，没太跟上……"))
                coach_tip = "💡 临场考验（初中版）：青春期学生走神被点名容易尴尬抵触，切忌严厉当众训斥，建议先降低问题坡度引导其参与。"
        else:
            if gentle:
                replies.append(make_reply("D", "把压在课本下的其他科试卷收进抽屉，认真看向黑板", f"抱歉老师，刚赶作业分心了。您刚强调的《{topic}》核心逻辑我跟上了，这里确实需要先验证前提条件。"))
                coach_tip = "👏 高中课堂调控成熟！以平等尊重的学术引导唤醒分心学生，有效恢复课堂专注度。"
            else:
                replies.append(make_reply("D", "猛地合上桌上的其他科刷题本，有些不好意思地起身", "老师抱歉，我刚才在补下节课的作业，您刚才说的那个推导步骤能再点拨一下吗？"))
                coach_tip = "💡 临场考验（高中版）：高中学业压力大易出现低头刷题现象，建议用高价值问题或高考关联点重新吸引其回到当前课堂。"

        return {
            "ok": True,
            "stage": stage,
            "replies": replies,
            "coachTip": coach_tip,
            "intent": intent_info,
            "studentStates": new_states,
            "engagementIndex": engagement_index,
            "source": "python_cognitive_engine",
        }

    # 场景 2：经典示范课专项触发（小学西沙群岛 / 初中勾股定理 / 高中函数单调性）
    if stage == "小学" and ("五光十色" in teacher_input or ("西沙群岛" in (topic + teacher_input) and ("海水" in teacher_input or "颜色" in teacher_input))):
        if primary == "explain_analogy" and len(teacher_input) > 16:
            if "B" in active_ids:
                replies.append(make_reply("B", "眼睛一亮，用力点点头", "哇，老师你这么打比方我就彻底懂啦！原来“五光十色”不光是颜色多，还在阳光下闪闪发光呢！"))
            if "C" in active_ids:
                replies.append(make_reply("C", "托着下巴继续追问", "老师，既然是因为海底有山崖、峡谷导致海水深浅不一，那如果我们拿杯子把西沙群岛的海水舀出来，杯子里的水还是五光十色的吗？"))
            coach_tip = "✨ 你用具象举例帮薄弱生理解了词语（理解度显著提升）！现在爱追问的同学抛出了“舀一杯水还有没有颜色”的科学迁移问题，快引导大家思考！"
        else:
            if "A" in active_ids:
                replies.append(make_reply("A", "高高举起右手抢答", "老师我知道！因为海底有各种各样的彩色珊瑚，把海水映成彩色的了！"))
            if "B" in active_ids:
                replies.append(make_reply("B", "皱着眉头小声举手", "老师，“五光十色”到底是什么意思呀？跟“五颜六色”有什么不一样？我不太懂……"))
            if "C" in active_ids:
                replies.append(make_reply("C", "歪着脑袋好奇发问", "老师，那为什么别的地方的海不是这个颜色？我去海边玩看到的海怎么都是蓝灰色的呀？"))
            if "D" in active_ids:
                replies.append(make_reply("D", "低头用尺子转铅笔，眼神飘向窗外", "（小声嘀咕）这支铅笔怎么老转不稳呢……（完全没看黑板，您可以点名提问他）"))
            coach_tip = "🎯 小学课堂四种典型学情同现！请依次：①纠偏积极生A的“珊瑚染色”误解；②用生活比喻帮B懂“五光十色”；③回应C的跨学科追问；④点名唤醒走神的D！"
        return {
            "ok": True, "stage": stage, "replies": replies, "coachTip": coach_tip,
            "intent": intent_info, "studentStates": new_states, "engagementIndex": engagement_index,
            "source": "python_cognitive_engine",
        }

    if stage == "初中" and ("勾股" in (topic + teacher_input) or "直角三角形" in teacher_input):
        if primary in ("explain_analogy", "correct_error"):
            if "B" in active_ids:
                replies.append(make_reply("B", "在草稿纸上画完弦图，松了口气", "哦！用四个直角三角形拼成大正方形，面积相等一拆开，a²+b²=c² 就推出来了！我以前总把斜边和直角边弄混，现在清楚多了！"))
            if "F" in active_ids:
                replies.append(make_reply("F", "扶了扶眼镜举手质疑", "老师，那如果题目只说‘一个直角三角形两边长分别是 3 和 4’，没说 4 是直角边还是斜边，是不是必须分类讨论，不能直接算成 5？"))
            coach_tip = "✨ 初中逻辑建构非常扎实！严谨质疑生周锐主动提出了中考高频易错点“分类讨论”，快借机强化前提条件与审题规范！"
        else:
            if "A" in active_ids:
                replies.append(make_reply("A", "迅速在草稿纸上写下算式举手", "老师，这我知道！勾三股四弦五，直接 3²+4²=5²，只要看到三角形两边是3和4，第三边就是5！"))
            if "B" in active_ids:
                replies.append(make_reply("B", "盯着网格图有些犯难", "老师，网格里那个斜着放的大正方形，它的边长不是整数，我不知道怎么算它的面积……"))
            if "C" in active_ids:
                replies.append(make_reply("C", "举手追问原理", "老师，我们只试了 3、4、5 这一组数，怎么能保证所有直角三角形都满足 a²+b²=c² 呢？锐角或钝角三角形为什么不行？"))
            coach_tip = "🎯 初中课堂典型思维碰撞：①纠偏陆嘉豪忽略“直角三角形+斜边位置”的跳步；②用“割补法”帮许清欢算斜正方形面积；③用赵爽弦图回应顾明哲的一般性证明追问！"
        return {
            "ok": True, "stage": stage, "replies": replies, "coachTip": coach_tip,
            "intent": intent_info, "studentStates": new_states, "engagementIndex": engagement_index,
            "source": "python_cognitive_engine",
        }

    if stage == "高中" and ("单调性" in (topic + teacher_input) or "函数" in teacher_input):
        if primary in ("explain_analogy", "correct_error", "ask_higher_order"):
            if "B" in active_ids:
                replies.append(make_reply("B", "对照板书上的五步法连连点头", "老师把“任取 x₁<x₂”结合图象上的动点一演示，我就明白为什么不能只拿几个特殊点代入来证明单调性了！"))
            if "F" in active_ids:
                replies.append(make_reply("F", "眉头微蹙，提出严格反例", "老师，那反比例函数 f(x)=1/x 在 (-∞,0) 和 (0,+∞) 上都单调递减，我们能不能说它在 (-∞,0)∪(0,+∞) 上是减函数？如果取 x₁=-1, x₂=1，反而 f(-1)<f(1) 呀！"))
            coach_tip = "✨ 高中数学抽象推进极佳！学术较真生方知行抛出了高考经典易错点“单调区间不能用并集符号连接”，请趁势板书强调区间的连续性与局部性！"
        else:
            if "A" in active_ids:
                replies.append(make_reply("A", "思索片刻发言", "老师，从图象看就是从左往右上升，或者以后学了导数直接看 f'(x)>0 不就能判断单调递增了吗？为什么还要写那么长的符号定义？"))
            if "B" in active_ids:
                replies.append(make_reply("B", "看着课本上的符号定义有些迷茫", "老师，定义里那个 ‘∀x₁,x₂∈I，当 x₁<x₂ 时都有 f(x₁)<f(x₂)’ 太抽象了，做证明题时作差之后总是不知道怎么变形定号……"))
            if "C" in active_ids:
                replies.append(make_reply("C", "托腮深度追问", "老师，如果把定义里的‘任意’去掉，改成‘存在无数对 x₁<x₂ 满足 f(x₁)<f(x₂)’，能推出函数单调递增吗？"))
            coach_tip = "🎯 高中思辨课堂已激活！请重点：①回应林致远“为何需要严格符号定义”；②用构造锯齿反例回应程叙白的“任意性”追问；③示范“作差—因式分解/通分—定号”支架帮陈语嫣破除畏难！"
        return {
            "ok": True, "stage": stage, "replies": replies, "coachTip": coach_tip,
            "intent": intent_info, "studentStates": new_states, "engagementIndex": engagement_index,
            "source": "python_cognitive_engine",
        }

    # 场景 3：通用三学段认知状态机动态响应（适配任意课题与学科）
    if primary in ("explain_analogy", "encourage"):
        if "B" in active_ids:
            b_txt = {
                "小学": f"哦！老师你用这么好玩的例子一讲，我对《{topic}》一下就听明白啦！",
                "初中": f"嗯！老师把《{topic}》拆成这样几步并用例子类比，我刚才卡壳的地方终于通了。",
                "高中": f"经老师这样直观建模拆解，《{topic}》里这个抽象概念的逻辑脉络清晰多了，我再试着推一遍。",
            }[stage]
            replies.append(make_reply("B", "恍然大悟地记下笔记", b_txt))
        if "E" in active_ids:
            e_txt = {
                "小学": "老师……我也想到了一个小例子，不知道对不对……",
                "初中": "老师，顺着刚才的思路，我笔记本上也试着列了一个推导步骤，想请您看看对不对。",
                "高中": "老师，结合您刚才的启发，我觉得这里还可以从边界条件再补充一种情况。",
            }[stage]
            replies.append(make_reply("E", "微微抬头，鼓起勇气轻声发言", e_txt))
        if "C" in active_ids:
            c_txt = {
                "小学": f"老师，那如果在《{topic}》里换一种情况，这个方法还管用吗？",
                "初中": f"老师，如果把《{topic}》的已知条件变一下，或者放到综合题里，结论还会成立吗？",
                "高中": f"老师，从学科大概念来看，《{topic}》的这个结论在更一般的高考迁移情境中是否存在限制条件？",
            }[stage]
            replies.append(make_reply("C", "紧接着追问深层问题", c_txt))
        coach_tip = f"✅ 【{intent_info['primaryLabel']}】效果显著！薄弱生理解度明显上升，建议乘势鼓励内向生并回应高阶追问。"
    else:
        if "A" in active_ids:
            a_txt = {
                "小学": f"老师我来抢答！关于《{topic}》您刚讲的“{snippet}”，我觉得核心秘诀就在最关键的那个词上！",
                "初中": f"老师我来说一下思路！在《{topic}》这一步，我觉得可以直接抓住核心关系快速得出结论。",
                "高中": f"老师，关于《{topic}》中“{snippet}”这部分，我觉得除了常规解法，还可以从结构对称性/整体视角直接切入。",
            }[stage]
            replies.append(make_reply("A", "率先举手积极作答", a_txt))
        if "B" in active_ids:
            b_txt = {
                "小学": f"老师，刚才您讲到“{snippet}”时我有点没跟上，能再举个生活中的小例子吗？",
                "初中": f"老师，我对《{topic}》里“{snippet}”的因果过渡还是有点模糊，能不能再慢一点拆解一下？",
                "高中": f"老师，在《{topic}》的抽象表述中，从上一步推到“{snippet}”的依据我还不太透彻，能结合直观图示或特例讲一下吗？",
            }[stage]
            replies.append(make_reply("B", "看着课本略显困惑地举手", b_txt))
        if "F" in active_ids:
            f_txt = {
                "小学": f"老师，{personas['A']['name']}刚才说得不够全面吧？要是遇到特殊情况怎么办呀？",
                "初中": f"老师，刚才那个结论是不是漏了前提条件？如果不满足条件还能直接套用吗？",
                "高中": f"老师，这里从充分性到必要性的推导是否严格等价？我怀疑边界值处可能存在反例。",
            }[stage]
            replies.append(make_reply("F", "认真核对教材细节后提出质疑", f_txt))
        elif "C" in active_ids:
            c_txt = {
                "小学": f"老师，书上《{topic}》是这么说的，那为什么生活里有时候不太一样呢？",
                "初中": f"老师，《{topic}》这个知识点和我们前面学过的内容之间有什么本质联系？",
                "高中": f"老师，这个知识点在学科体系里处于什么枢纽位置？高考综合情境一般会从哪个角度切入考查？",
            }[stage]
            replies.append(make_reply("C", "举手抛出拓展追问", c_txt))
        coach_tip = f"🎯 已识别教学策略【{intent_info['primaryLabel']}】（当前课堂活力指数 {engagement_index} 分）。建议回应薄弱生的支架需求，并对积极生/质疑生进行追问深化！"

    return {
        "ok": True,
        "stage": stage,
        "replies": replies,
        "coachTip": coach_tip,
        "intent": intent_info,
        "studentStates": new_states,
        "engagementIndex": engagement_index,
        "source": "python_cognitive_engine",
    }


def handle_api_classroom_chat(body: Dict[str, Any]) -> Dict[str, Any]:
    """
    模拟课堂群聊对话接口（支持小学 / 初中 / 高中三学段课堂）：
    先运行教学意图识别与认知状态机，再优先调用国内大模型生成高保真多角色台词；
    若未配置密钥或调用异常，自动无缝切换至本地认知状态机仿真引擎。
    """
    lesson = body.get("lessonContext") or {}
    grade = (lesson.get("grade") or "三年级").strip()
    stage = (body.get("stage") or lesson.get("stage") or infer_stage_from_grade(grade)).strip()
    if stage not in STAGE_STUDENT_PERSONAS:
        stage = "小学"

    provider_id = body.get("provider", "deepseek")
    prov = DOMESTIC_LLM_PROVIDERS.get(provider_id, DOMESTIC_LLM_PROVIDERS["deepseek"])
    base_url = (body.get("baseUrl") or prov["baseUrl"]).strip()
    api_key = (body.get("apiKey") or "").strip()
    model = (body.get("model") or prov["defaultModel"]).strip()
    temperature = float(body.get("temperature", 0.75))

    if not api_key:
        return simulate_classroom_fallback(body)

    teacher_input = (body.get("teacherInput") or "").strip()
    called_id = (body.get("calledStudentId") or "").strip()
    active_ids = body.get("activeStudentIds") or ["A", "B", "C", "D"]
    history_turns = body.get("chatHistory") or []
    prev_states = body.get("studentStates") or {}

    personas = _get_merged_personas(stage, body)
    intent_info = classify_teacher_intent(teacher_input)
    new_states, engagement_index = update_student_states(
        personas, prev_states, active_ids, intent_info, called_id, len(history_turns) + 1
    )

    stage_meta = STAGE_PROFILES[stage]
    active_personas_desc = "\n".join(
        f"- 学生{sid}【{personas[sid]['name']}（{personas[sid]['tag']}）| 当前注意力:{new_states.get(sid,{}).get('attention',75)} 理解度:{new_states.get(sid,{}).get('comprehension',75)}】：{personas[sid]['trait']}"
        for sid in active_ids if sid in personas
    )
    called_hint = (
        f"注意：教师本轮明确点名提问了【学生{called_id} · {personas.get(called_id, {}).get('name', '')}（{personas.get(called_id, {}).get('tag', '')}）】，请务必让该学生按其学段特征和性格首要作答！"
        if called_id else f"请从在场学生中挑选 2—3 位不同性格的学生，针对老师的这句话同时作出高度贴合【{stage}生】真实年龄语感与认知水平的课堂反应。"
    )
    recent_context = "\n".join(
        f"{t.get('speaker', '老师')}: {t.get('text', '')}" for t in history_turns[-8:]
    )

    sys_prompt = (
        f"你是一个专为师范生与中小学教师设计的【{stage}模拟课堂多角色 AI 学生扮演引擎】。\n"
        f"当前学段与课堂：{stage} · {lesson.get('grade', grade)}{lesson.get('subject', '语文')}《{lesson.get('topic', '课堂试讲')}》。\n"
        f"学段认知特征：{stage_meta['cognitiveStage']}\n"
        f"课堂氛围基调：{stage_meta['classroomStyle']}（切忌把初中/高中生写成幼稚小学生口吻，也切忌把小学生写成大学生口吻！）。\n"
        f"教案核心要点：{lesson.get('summaryText', '')[:500]}\n"
        f"在场 AI 学生画像与实时认知状态：\n{active_personas_desc}\n\n"
        "请严格输出纯 JSON 对象（不要用 ```json 包裹），格式如下：\n"
        '{"replies": [{"studentId": "A", "name": "姓名", "tag": "性格标签", "action": "神态动作描写", "text": "高度符合该学段真实口吻的台词"}], "coachTip": "给授课教师的一句简短临场督导建议"}'
    )
    usr_prompt = (
        f"【最近课堂对话记录】\n{recent_context or '（刚开课）'}\n\n"
        f"【授课教师刚刚说的话（系统识别意图：{intent_info['primaryLabel']}）】\n{teacher_input}\n\n"
        f"{called_hint}"
    )

    ok, content_or_err, meta = call_domestic_llm(
        base_url=base_url,
        api_key=api_key,
        model=model,
        messages=[
            {"role": "system", "content": sys_prompt},
            {"role": "user", "content": usr_prompt},
        ],
        temperature=temperature,
        max_tokens=1100,
        timeout=45,
    )
    if ok and content_or_err:
        try:
            raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", content_or_err.strip(), flags=re.I)
            parsed = json.loads(raw)
            if isinstance(parsed.get("replies"), list) and len(parsed["replies"]) > 0:
                for r in parsed["replies"]:
                    sid = r.get("studentId", "A")
                    if sid in new_states:
                        r["state"] = new_states[sid]
                return {
                    "ok": True,
                    "stage": stage,
                    "replies": parsed["replies"],
                    "coachTip": parsed.get("coachTip", "请根据学生们的不同反应继续引导课堂！"),
                    "intent": intent_info,
                    "studentStates": new_states,
                    "engagementIndex": engagement_index,
                    "source": "domestic_llm_api",
                    "model": meta.get("model", model),
                }
        except Exception:
            pass

    return simulate_classroom_fallback(body)
