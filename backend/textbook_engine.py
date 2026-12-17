# -*- coding: utf-8 -*-
"""
K12 全学段教材解析与知识库管理引擎
支持小学/初中/高中全学科主流版本自动识别、PDF/ZIP 批量解析入库与自定义知识库在线更新。
"""

from __future__ import annotations

import base64
import io
import re
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .config import STAGE_PROFILES, infer_stage_from_grade
from .storage import load_custom_textbooks, save_custom_textbooks


def _extract_text_from_pdf_bytes(pdf_bytes: bytes, max_pages: int = 25) -> Tuple[int, str]:
    """优先使用 pypdf / pdfplumber 提取 PDF 前 max_pages 页文本，若未安装则回退至字节流文本提取"""
    total_pages = 0
    extracted_chunks: List[str] = []
    try:
        import pypdf
        reader = pypdf.PdfReader(io.BytesIO(pdf_bytes))
        total_pages = len(reader.pages)
        for i in range(min(total_pages, max_pages)):
            try:
                t = reader.pages[i].extract_text() or ""
                if t.strip():
                    extracted_chunks.append(t)
            except Exception:
                continue
        if extracted_chunks:
            return total_pages, "\n".join(extracted_chunks)
    except Exception:
        pass

    try:
        import pdfplumber
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            total_pages = len(pdf.pages)
            for i in range(min(total_pages, max_pages)):
                t = pdf.pages[i].extract_text() or ""
                if t.strip():
                    extracted_chunks.append(t)
        if extracted_chunks:
            return total_pages, "\n".join(extracted_chunks)
    except Exception:
        pass

    total_pages = max(1, len(re.findall(rb"/Type\s*/Page\b", pdf_bytes)))
    text_fallback = pdf_bytes[:200000].decode("utf-8", errors="ignore")
    return total_pages, text_fallback


def _detect_stage_and_grade(combined_hint: str, defaults: Dict[str, Any]) -> Tuple[str, str]:
    stage = defaults.get("stage") or "小学"
    grade = defaults.get("grade") or "三年级"

    if not defaults.get("lockGrade"):
        grade_patterns = [
            ("高中", "高一", r"高一|高中一年级|必修一|必修第一册|必修1"),
            ("高中", "高二", r"高二|高中二年级|选择性必修一|选择性必修二|选择性必修1|选择性必修2"),
            ("高中", "高三", r"高三|高中三年级|选择性必修三|选择性必修3|高考一轮"),
            ("初中", "七年级", r"七年级|初一|七上|七下|grade\s*7"),
            ("初中", "八年级", r"八年级|初二|八上|八下|grade\s*8"),
            ("初中", "九年级", r"九年级|初三|九上|九下|grade\s*9"),
            ("小学", "一年级", r"一年级|一上|一下|1年级|grade\s*1"),
            ("小学", "二年级", r"二年级|二上|二下|2年级|grade\s*2"),
            ("小学", "三年级", r"三年级|三上|三下|3年级|grade\s*3"),
            ("小学", "四年级", r"四年级|四上|四下|4年级|grade\s*4"),
            ("小学", "五年级", r"五年级|五上|五下|5年级|grade\s*5"),
            ("小学", "六年级", r"六年级|六上|六下|6年级|grade\s*6"),
        ]
        matched = False
        for st, g_cn, pat in grade_patterns:
            if re.search(pat, combined_hint, re.I):
                stage, grade = st, g_cn
                matched = True
                break
        if not matched:
            if re.search(r"高中|普通高中|选择性必修|必修第", combined_hint):
                stage, grade = "高中", "高一"
            elif re.search(r"初中|初级中学", combined_hint):
                stage, grade = "初中", "七年级"
            else:
                stage = infer_stage_from_grade(grade)
    else:
        stage = defaults.get("stage") or infer_stage_from_grade(grade)
    return stage, grade


def _detect_subject(combined_hint: str, stage: str, defaults: Dict[str, Any]) -> str:
    subject = defaults.get("subject") or "语文"
    if not defaults.get("lockSubject"):
        rules = [
            ("数学", r"数学|代数|几何|函数|微积分|math"),
            ("英语", r"英语|english|pep|外研|译林|牛津|go\s*for\s*it"),
            ("物理", r"物理|力学|电学|光学|热学|physics"),
            ("化学", r"化学|元素|有机|无机|chemistry"),
            ("生物学" if stage == "高中" else "生物", r"生物|细胞|遗传|生态|biology"),
            ("思想政治" if stage == "高中" else "道德与法治", r"道德与法治|思想政治|政治|道法"),
            ("历史", r"历史|中外历史|纲要|history"),
            ("地理", r"地理|地形|气候|人文地理|geography"),
            ("科学", r"科学|小学科学|science"),
            ("语文", r"语文|识字|古诗|文言文|习作|阅读"),
        ]
        for subj, pat in rules:
            if re.search(pat, combined_hint, re.I):
                subject = subj
                break
    return subject


def _detect_volume(combined_hint: str, stage: str, defaults: Dict[str, Any]) -> str:
    volume = defaults.get("volume") or ("必修第一册" if stage == "高中" else "上册")
    if not defaults.get("lockVolume"):
        for vol_name, pat in [
            ("必修第一册", r"必修第一册|必修一|必修1"),
            ("必修第二册", r"必修第二册|必修二|必修2"),
            ("必修第三册", r"必修第三册|必修三|必修3"),
            ("必修上册", r"必修上册|必修上"),
            ("必修下册", r"必修下册|必修下"),
            ("选择性必修第一册", r"选择性必修第一册|选择性必修一|选择性必修1"),
            ("选择性必修第二册", r"选择性必修第二册|选择性必修二|选择性必修2"),
            ("选择性必修第三册", r"选择性必修第三册|选择性必修三|选择性必修3"),
            ("下册", r"下册|[一二三四五六七八九1-9]下"),
            ("上册", r"上册|[一二三四五六七八九1-9]上"),
        ]:
            if re.search(pat, combined_hint):
                volume = vol_name
                break
    return volume


def _detect_version_and_publisher(combined_hint: str, clean_name: str, defaults: Dict[str, Any]) -> Tuple[str, str]:
    version = (defaults.get("version") or "").strip()
    publisher = (defaults.get("publisher") or "").strip()
    if version:
        return version, publisher or "自定义导入出版社"

    version_rules = [
        ("人教A版", "人民教育出版社", r"人教A版|人教a版|A版"),
        ("人教B版", "人民教育出版社", r"人教B版|人教b版|B版"),
        ("统编版（部编版）", "人民教育出版社", r"统编|部编"),
        ("北师大版", "北京师范大学出版社", r"北师大|北师"),
        ("苏科版", "江苏凤凰科学技术出版社", r"苏科"),
        ("苏教版", "江苏凤凰教育出版社", r"苏教"),
        ("浙教版", "浙江教育出版社", r"浙教"),
        ("浙科版", "浙江科学技术出版社", r"浙科"),
        ("华师大版", "华东师范大学出版社", r"华师|华东师"),
        ("沪科版", "上海科学技术出版社", r"沪科"),
        ("沪教版", "上海教育出版社", r"沪教|牛津上海"),
        ("沪粤版", "上海科技/广东教育出版社", r"沪粤"),
        ("鲁科版", "山东科学技术出版社", r"鲁科"),
        ("鲁教版", "山东教育出版社", r"鲁教"),
        ("粤教版", "广东教育出版社", r"粤教"),
        ("科粤版", "科学/广东教育出版社", r"科粤"),
        ("粤人版", "广东人民出版社", r"粤人"),
        ("湘教版", "湖南教育出版社", r"湘教"),
        ("冀教版", "河北教育出版社", r"冀教"),
        ("西师大版", "西南大学出版社", r"西师"),
        ("青岛版", "青岛出版社", r"青岛"),
        ("外研版", "外语教学与研究出版社", r"外研"),
        ("译林版", "译林出版社", r"译林"),
        ("仁爱版", "科学普及出版社", r"仁爱"),
        ("教科版", "教育科学出版社", r"教科版"),
        ("济南版", "济南出版社", r"济南版"),
        ("商务星球版", "商务印书馆/星球地图出版社", r"商务星球|星球版"),
        ("中图版", "中国地图出版社", r"中图版"),
        ("上外版", "上海外语教育出版社", r"上外版"),
        ("人教版", "人民教育出版社", r"人教|pep|人民教育"),
    ]
    for ver, pub, pat in version_rules:
        if re.search(pat, combined_hint, re.I):
            return f"{ver}（导入教材）", publisher or pub

    return f"自定义导入版（{clean_name[:14]}）", publisher or "人民教育出版社 / 校本教研库"


def _parse_single_pdf_to_kb_entry(
    filename: str,
    pdf_bytes: bytes,
    defaults: Dict[str, Any],
) -> Dict[str, Any]:
    """从单个 PDF 教材文件（文件名 + 目录/正文文本）智能提取学段、学科、年级、版本、册次、单元与课题结构"""
    page_count, raw_text = _extract_text_from_pdf_bytes(pdf_bytes)
    clean_name = Path(filename).stem
    combined_hint = f"{clean_name}\n{raw_text[:4000]}"

    stage, grade = _detect_stage_and_grade(combined_hint, defaults)
    subject = _detect_subject(combined_hint, stage, defaults)
    volume = _detect_volume(combined_hint, stage, defaults)
    version, publisher = _detect_version_and_publisher(combined_hint, clean_name, defaults)
    std_name = STAGE_PROFILES.get(stage, STAGE_PROFILES["小学"])["standard"]

    units: List[Dict[str, Any]] = []
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]

    unit_pat = re.compile(r"^(第[一二三四五六七八九十\d]+[单元章节篇]|Unit\s*\d+|Module\s*\d+|Chapter\s*\d+)[\s:：·—\-]*(.*)$", re.I)
    topic_pat = re.compile(r"^(\d{1,2}(?:\.\d{1,2})?)\s*[\.、·\s]\s*([^\d\n]{2,26}?)(?:\s+\.{2,}\s*|\s+)(\d{1,3})?$")

    current_unit: Optional[Dict[str, Any]] = None
    for ln in lines[:450]:
        u_m = unit_pat.match(ln)
        if u_m:
            u_title = u_m.group(1).strip()
            u_theme = re.sub(r"\.{2,}.*|\d+$", "", u_m.group(2)).strip() or f"{clean_name} 专题单元"
            current_unit = {
                "单元": u_title,
                "单元主题": u_theme[:28],
                "起始页码": 1,
                "建议课时": "6—8",
                "知识点": [f"理解并掌握「{u_theme or u_title}」的核心概念与学科方法", "在真实情境任务中迁移应用"],
                "教学目标": [f"围绕「{u_theme or u_title}」落实{std_name}核心素养目标", "培养逻辑推理与自主探究习惯"],
                "教学重点": [f"掌握本单元「{u_theme or u_title}」核心知识与关键技能"],
                "教学难点": [f"在综合变式情境中灵活运用「{u_theme or u_title}」解决问题"],
                "课题": [],
            }
            units.append(current_unit)
            continue

        t_m = topic_pat.match(ln)
        if t_m:
            t_name = t_m.group(2).strip()
            t_page = int(t_m.group(3)) if t_m.group(3) and t_m.group(3).isdigit() else None
            if len(t_name) >= 2 and not re.search(r"目录|版权|出版社|编者|说明", t_name):
                if current_unit is None:
                    current_unit = {
                        "单元": "第一单元",
                        "单元主题": f"《{clean_name}》核心单元",
                        "起始页码": 1,
                        "建议课时": "6",
                        "知识点": [f"掌握《{clean_name}》核心内容与方法"],
                        "教学目标": [f"落实{std_name}核心素养要求"],
                        "教学重点": [f"掌握《{clean_name}》重点知识与方法"],
                        "教学难点": [f"突破《{clean_name}》综合迁移难点"],
                        "课题": [],
                    }
                    units.append(current_unit)
                if len(current_unit["课题"]) < 12:
                    topic_obj: Dict[str, Any] = {
                        "名称": t_name,
                        "页码": t_page if t_page is not None else (len(current_unit["课题"]) * 4 + 2),
                        "建议课时": "2",
                        "知识点": [
                            f"深入理解《{t_name}》的核心概念与关键内容（源自导入 PDF：{filename}）",
                            f"掌握《{t_name}》的基本方法并完成针对性分层练习",
                        ],
                        "教学目标": [
                            f"准确理解《{t_name}》核心要点，达成{std_name}（{subject}）目标",
                            f"通过探究与变式训练熟练迁移《{t_name}》方法",
                        ],
                        "教学重点": [f"掌握《{t_name}》的核心知识点与规范步骤"],
                        "教学难点": [f"在复杂情境中灵活迁移运用《{t_name}》"],
                        "核实状态": f"已从导入 PDF《{filename}》（共{page_count}页）解析生成，支持在线编辑",
                    }
                    current_unit["课题"].append(topic_obj)

    if not units or all(len(u.get("课题", [])) == 0 for u in units):
        sample_snippet = re.sub(r"\s+", " ", raw_text[:180]).strip() or f"导入自 PDF 文件《{filename}》（共 {page_count} 页）"
        units = [
            {
                "单元": "导入单元 1",
                "单元主题": clean_name,
                "起始页码": 1,
                "建议课时": "2—4",
                "知识点": [f"《{clean_name}》整体知识结构与核心方法"],
                "教学目标": [f"完成《{clean_name}》单元核心素养学习目标"],
                "教学重点": [f"《{clean_name}》核心知识与关键技能"],
                "教学难点": [f"《{clean_name}》综合迁移与实际应用"],
                "课题": [
                    {
                        "名称": f"{clean_name} · 第1课时（核心新知）",
                        "页码": 2,
                        "建议课时": "1",
                        "知识点": [f"理解《{clean_name}》核心概念与基础内容", f"教材内容摘要：{sample_snippet[:70]}"],
                        "教学目标": [f"掌握《{clean_name}》第一课时重点知识与基本技能"],
                        "教学重点": [f"把握《{clean_name}》核心内容与基本方法"],
                        "教学难点": [f"理解《{clean_name}》深层逻辑并准确表达"],
                        "核实状态": f"PDF 教材导入（{filename} · 共 {page_count} 页）",
                    },
                    {
                        "名称": f"{clean_name} · 第2课时（进阶应用）",
                        "页码": max(4, min(page_count, 6)),
                        "建议课时": "1",
                        "知识点": [f"《{clean_name}》重点方法的变式应用与拓展迁移"],
                        "教学目标": [f"能独立运用《{clean_name}》方法解决综合问题"],
                        "教学重点": [f"《{clean_name}》核心方法的熟练运用"],
                        "教学难点": [f"在新情境中灵活迁移《{clean_name}》所学知识"],
                        "核实状态": f"PDF 教材导入（{filename} · 共 {page_count} 页）",
                    },
                ],
            }
        ]

    return {
        "学段": stage,
        "学科": subject,
        "适用年级": grade,
        "版本名称": version,
        "出版社": publisher,
        "册次": volume,
        "页数": page_count,
        "来源文件": filename,
        "单元目录": units,
    }


def _merge_parsed_entry_into_store(parsed: Dict[str, Any], store: List[Dict[str, Any]]) -> Dict[str, Any]:
    stage = parsed.get("学段") or infer_stage_from_grade(parsed.get("适用年级", ""))
    subj = parsed["学科"]
    grade = parsed["适用年级"]
    ver = parsed["版本名称"]
    pub = parsed["出版社"]
    vol = parsed["册次"]
    new_units = parsed["单元目录"]
    std_name = STAGE_PROFILES.get(stage, STAGE_PROFILES["小学"])["standard"]

    target = None
    for item in store:
        if (
            item.get("学科") == subj
            and item.get("适用年级") == grade
            and item.get("版本名称") == ver
            and (item.get("学段") or infer_stage_from_grade(item.get("适用年级", ""))) == stage
        ):
            target = item
            break

    if not target:
        target = {
            "学段": stage,
            "学科": subj,
            "版本名称": ver,
            "出版社": pub,
            "教材系列": f"{stage}导入教材·{subj}",
            "适用学年": "2025—2026学年",
            "适用年级": grade,
            "版本说明": f"由教师通过【教材导入模块】上传 PDF/ZIP 解析入库（来源：{parsed.get('来源文件', '上传文件')}），支持随时在线修改与扩充。",
            "册次数据": {},
        }
        store.append(target)

    if vol not in target["册次数据"]:
        target["册次数据"][vol] = {
            "册次": vol,
            "版本名称": ver,
            "出版社": pub,
            "依据课程标准": f"{std_name}（{subj}）",
            "核实状态": f"已通过 PDF/ZIP 导入知识库（源文件：{parsed.get('来源文件', '')}）",
            "单元目录": new_units,
        }
    else:
        existing_units = target["册次数据"][vol].get("单元目录") or []
        existing_names = {u.get("单元", "") + "_" + u.get("单元主题", "") for u in existing_units}
        for u in new_units:
            key = u.get("单元", "") + "_" + u.get("单元主题", "")
            if key not in existing_names:
                existing_units.append(u)
            else:
                for eu in existing_units:
                    if eu.get("单元", "") + "_" + eu.get("单元主题", "") == key:
                        eu_topics = eu.get("课题") or []
                        t_names = {t.get("名称") if isinstance(t, dict) else str(t) for t in eu_topics}
                        for nt in u.get("课题", []):
                            if nt.get("名称") not in t_names:
                                eu_topics.append(nt)
                        eu["课题"] = eu_topics
        target["册次数据"][vol]["单元目录"] = existing_units

    return target


def handle_api_textbook_upload(body: Dict[str, Any]) -> Dict[str, Any]:
    """处理前端上传的 .pdf 或 .zip（内含批量 .pdf）文件并解析更新知识库"""
    files_list = body.get("files") or []
    if not files_list and body.get("fileBase64"):
        files_list = [{"filename": body.get("filename", "uploaded.pdf"), "fileBase64": body.get("fileBase64")}]

    defaults = {
        "stage": body.get("stage", "小学"),
        "subject": body.get("subject", "语文"),
        "grade": body.get("grade", "三年级"),
        "volume": body.get("volume", "上册"),
        "version": body.get("version", ""),
        "publisher": body.get("publisher", ""),
        "lockSubject": bool(body.get("lockSubject", False)),
        "lockGrade": bool(body.get("lockGrade", False)),
        "lockVolume": bool(body.get("lockVolume", False)),
    }

    store = load_custom_textbooks()
    processed_logs: List[Dict[str, Any]] = []
    updated_entries: List[Dict[str, Any]] = []

    for f_item in files_list:
        fname = (f_item.get("filename") or "textbook.pdf").strip()
        b64 = (f_item.get("fileBase64") or "").strip()
        if not b64:
            continue
        if "," in b64:
            b64 = b64.split(",", 1)[1]
        try:
            raw_bytes = base64.b64decode(b64)
        except Exception as e:
            processed_logs.append({"filename": fname, "ok": False, "message": f"Base64 解码失败: {e}"})
            continue

        ext = Path(fname).suffix.lower()
        if ext == ".zip":
            try:
                with zipfile.ZipFile(io.BytesIO(raw_bytes), "r") as zf:
                    pdf_members = [
                        info for info in zf.infolist()
                        if not info.is_dir()
                        and not info.filename.startswith("__MACOSX")
                        and info.filename.lower().endswith(".pdf")
                    ]
                    if not pdf_members:
                        processed_logs.append({
                            "filename": fname,
                            "ok": False,
                            "message": "压缩包内未找到任何 .pdf 文件，请确认压缩包内包含 PDF 教材。",
                        })
                        continue

                    for info in pdf_members:
                        raw_member_name = info.filename
                        try:
                            member_name = raw_member_name.encode("cp437").decode("gbk")
                        except Exception:
                            member_name = raw_member_name
                        short_member = Path(member_name).name
                        if short_member.startswith("."):
                            continue
                        pdf_bytes = zf.read(info.filename)
                        parsed = _parse_single_pdf_to_kb_entry(short_member, pdf_bytes, defaults)
                        merged = _merge_parsed_entry_into_store(parsed, store)
                        updated_entries.append(merged)
                        topic_cnt = sum(len(u.get("课题", [])) for u in parsed["单元目录"])
                        processed_logs.append({
                            "filename": f"{fname} ➔ {short_member}",
                            "ok": True,
                            "stage": parsed["学段"],
                            "subject": parsed["学科"],
                            "grade": parsed["适用年级"],
                            "version": parsed["版本名称"],
                            "volume": parsed["册次"],
                            "pages": parsed["页数"],
                            "unitCount": len(parsed["单元目录"]),
                            "topicCount": topic_cnt,
                            "message": f"成功解析【{parsed['学段']}·{parsed['学科']}·{parsed['适用年级']}{parsed['册次']}·{parsed['版本名称']}】（{len(parsed['单元目录'])} 单元 / {topic_cnt} 课题）",
                        })
            except Exception as e:
                processed_logs.append({"filename": fname, "ok": False, "message": f"ZIP 压缩包解压失败: {e}"})
        elif ext == ".pdf":
            try:
                parsed = _parse_single_pdf_to_kb_entry(fname, raw_bytes, defaults)
                merged = _merge_parsed_entry_into_store(parsed, store)
                updated_entries.append(merged)
                topic_cnt = sum(len(u.get("课题", [])) for u in parsed["单元目录"])
                processed_logs.append({
                    "filename": fname,
                    "ok": True,
                    "stage": parsed["学段"],
                    "subject": parsed["学科"],
                    "grade": parsed["适用年级"],
                    "version": parsed["版本名称"],
                    "volume": parsed["册次"],
                    "pages": parsed["页数"],
                    "unitCount": len(parsed["单元目录"]),
                    "topicCount": topic_cnt,
                    "message": f"成功解析【{parsed['学段']}·{parsed['学科']}·{parsed['适用年级']}{parsed['册次']}·{parsed['版本名称']}】（{len(parsed['单元目录'])} 单元 / {topic_cnt} 课题）",
                })
            except Exception as e:
                processed_logs.append({"filename": fname, "ok": False, "message": f"PDF 解析异常: {e}"})
        else:
            processed_logs.append({"filename": fname, "ok": False, "message": "仅支持 .pdf 或内含 .pdf 的 .zip 文件"})

    save_custom_textbooks(store)
    return {
        "ok": True,
        "processed": processed_logs,
        "updatedEntries": updated_entries,
        "customEntries": store,
        "totalCustomEntries": len(store),
    }


def handle_api_textbook_save(body: Dict[str, Any]) -> Dict[str, Any]:
    """保存用户在前端在线修改/新增/删除后的知识库条目"""
    entry = body.get("entry")
    if not isinstance(entry, dict) or not entry.get("学科") or not entry.get("版本名称"):
        return {"ok": False, "error": "缺少必要的教材学科、年级或版本信息"}

    if not entry.get("学段"):
        entry["学段"] = infer_stage_from_grade(entry.get("适用年级", ""))

    store = load_custom_textbooks()
    matched = False
    for idx, item in enumerate(store):
        if (
            item.get("学科") == entry.get("学科")
            and item.get("适用年级") == entry.get("适用年级")
            and item.get("版本名称") == entry.get("版本名称")
            and (item.get("学段") or infer_stage_from_grade(item.get("适用年级", ""))) == entry.get("学段")
        ):
            store[idx] = entry
            matched = True
            break
    if not matched:
        store.append(entry)

    save_custom_textbooks(store)
    return {"ok": True, "entry": entry, "totalCustomEntries": len(store)}
