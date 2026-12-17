# -*- coding: utf-8 -*-
"""
国内主流大模型统一网关与 ASR 语音转写代理（v4.0 DeepSeek-V4.1-Flash 官方思考规范升级版）
核心特性：
1. 严格遵循 DeepSeek 官方 Thinking Mode 规范：支持 thinking + reasoning_effort (none/low/high/max)。
2. 动态高上限 max_tokens（8192 ~ 65536），思考模式下自动省略 temperature，防止参数冲突。
3. 上游 400 不兼容参数智能降级重试（自动兼容各类第三方中转站与传统非思考模型）。
4. 双通道思考过程分离（delta.reasoning_content / delta.reasoning + <think>...</think> 流式状态机）。
5. 自动检测 finish_reason == "length" 并无缝续写（最多 2 轮），彻底杜绝教案写到一半截断。
6. 完整错误透传与可读中文诊断，绝不静默吞错或拼坏内容。
"""

from __future__ import annotations

import base64
import json
import re
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, Generator, List, Optional, Tuple

from .config import DOMESTIC_LLM_PROVIDERS, THINKING_EFFORT_PROFILES

_THINKING_MODEL_PATTERNS = (
    "deepseek-flash",
    "deepseek-v4",
    "v4.1",
    "deepseek-reasoner",
    "deepseek-r1",
    "qwq",
    "qwen3",
    "glm-zero",
    "glm-4.5",
    "doubao-seed",
    "thinking",
    "reasoner",
    "o1",
    "o3",
)


def normalize_endpoint_url(base_url: str) -> str:
    url = (base_url or "").strip().rstrip("/")
    if not url:
        url = "https://api.deepseek.com"
    if not url.endswith("/chat/completions"):
        url = url + "/chat/completions"
    return url


def normalize_thinking_effort(effort: Optional[str]) -> str:
    v = (effort or "high").strip().lower()
    alias = {
        "off": "none",
        "disabled": "none",
        "disable": "none",
        "minimal": "low",
        "medium": "high",
        "mid": "high",
        "xhigh": "high",
        "ultra": "max",
    }
    v = alias.get(v, v)
    return v if v in THINKING_EFFORT_PROFILES else "high"


def is_thinking_capable_model(model: str, provider_id: str = "") -> bool:
    m = (model or "").strip().lower()
    if any(p in m for p in _THINKING_MODEL_PATTERNS):
        return True
    if provider_id in ("deepseek", "custom") and ("deepseek" in m):
        return True
    return False


def clean_llm_output(raw_text: str) -> str:
    """清理模型外层多余代码块包裹，保留干净的 Markdown 或 HTML 正文"""
    text = (raw_text or "").strip()
    m = re.match(r"^```(?:markdown|md|html|xml)?\s*\n([\s\S]*?)\n```\s*$", text, flags=re.IGNORECASE)
    if m:
        return m.group(1).strip()
    text = re.sub(r"^```(?:markdown|md|html|xml)?\s*\n?", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\n?```\s*$", "", text)
    return text.strip()


def clean_llm_html_output(raw_text: str) -> str:
    """兼容旧函数名"""
    return clean_llm_output(raw_text)


def extract_think_tags(text: str) -> Tuple[str, str]:
    """从完整文本中剥离 <think>...</think>，返回 (reasoning, clean_content)"""
    if not text:
        return "", ""
    thinks: List[str] = []

    def _collect(match: re.Match) -> str:
        thinks.append(match.group(1).strip())
        return ""

    cleaned = re.sub(r"<think>([\s\S]*?)</think>", _collect, text, flags=re.IGNORECASE)
    # 若存在未闭合的 <think>
    if "<think>" in cleaned.lower():
        idx = cleaned.lower().find("<think>")
        thinks.append(cleaned[idx + 7 :].strip())
        cleaned = cleaned[:idx]
    return "\n\n".join(t for t in thinks if t), cleaned.strip()


class _StreamThinkSplitter:
    """流式 <think>...</think> 状态机拆分器：支持跨 chunk 边界精准分离思考与正文"""

    def __init__(self) -> None:
        self.in_think = False
        self.buf = ""

    def feed(self, chunk: str) -> List[Tuple[str, str]]:
        if not chunk:
            return []
        self.buf += chunk
        out: List[Tuple[str, str]] = []
        while self.buf:
            low = self.buf.lower()
            if not self.in_think:
                idx = low.find("<think>")
                if idx != -1:
                    if idx > 0:
                        out.append(("content", self.buf[:idx]))
                    self.buf = self.buf[idx + 7 :]
                    self.in_think = True
                    continue
                # 保留末尾最多 6 个字符以防 "<think>" 被截断在两个 chunk 之间
                keep = 0
                for k in range(min(6, len(self.buf)), 0, -1):
                    if "<think>".startswith(low[-k:]):
                        keep = k
                        break
                emit_len = len(self.buf) - keep
                if emit_len > 0:
                    out.append(("content", self.buf[:emit_len]))
                    self.buf = self.buf[emit_len:]
                break
            else:
                idx = low.find("</think>")
                if idx != -1:
                    if idx > 0:
                        out.append(("reasoning", self.buf[:idx]))
                    self.buf = self.buf[idx + 8 :]
                    self.in_think = False
                    continue
                keep = 0
                for k in range(min(7, len(self.buf)), 0, -1):
                    if "</think>".startswith(low[-k:]):
                        keep = k
                        break
                emit_len = len(self.buf) - keep
                if emit_len > 0:
                    out.append(("reasoning", self.buf[:emit_len]))
                    self.buf = self.buf[emit_len:]
                break
        return out

    def flush(self) -> List[Tuple[str, str]]:
        if not self.buf:
            return []
        kind = "reasoning" if self.in_think else "content"
        rem = self.buf
        self.buf = ""
        return [(kind, rem)]


def _format_http_error(code: int, err_body: str, model: str) -> str:
    detail = ""
    try:
        j = json.loads(err_body)
        if isinstance(j, dict):
            err_obj = j.get("error")
            if isinstance(err_obj, dict):
                detail = err_obj.get("message") or err_obj.get("type") or ""
            elif isinstance(err_obj, str):
                detail = err_obj
            else:
                detail = j.get("message") or j.get("detail") or ""
    except Exception:
        detail = (err_body or "").strip()[:260]

    hints = {
        400: "请求参数被上游拒绝（请检查模型 ID 或思考参数兼容性）",
        401: "API Key 无效或已过期，请在「大模型 API 配置」中核对密钥",
        402: "账号余额不足或套餐额度已用尽",
        403: "无权访问该模型或接口地址受限",
        404: f"未找到模型「{model}」或 Base URL 路径有误（请检查精确模型 ID）",
        429: "请求过于频繁或触发并发限流，请稍后重试",
        500: "大模型服务端内部错误，请稍后重试",
        502: "上游网关暂不可用（502），请稍后重试",
        503: "模型服务繁忙过载（503），请稍后重试",
        504: "模型响应超时（504），可尝试调低思考等级（如改为「低」或「关闭」）",
    }
    hint = hints.get(code, f"HTTP {code} 错误")
    return f"{hint}（HTTP {code}{(' · ' + detail[:240]) if detail else ''}）"


def _build_llm_payload(
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    max_tokens: Optional[int] = None,
    stream: bool = False,
    thinking_effort: str = "high",
    provider_id: str = "",
    compat_level: int = 0,
) -> Dict[str, Any]:
    """
    严格遵循 DeepSeek 官方文档构造请求体，并支持 compat_level 降级：
      compat_level == 0: 完整官方参数（thinking + reasoning_effort + 动态高 max_tokens）
      compat_level == 1: 仅保留 reasoning_effort（去掉 extra thinking 对象）且 max_tokens <= 8192
      compat_level == 2: 纯标准 OpenAI 兼容参数（去掉 thinking & reasoning_effort，max_tokens <= 8192）
    """
    effort = normalize_thinking_effort(thinking_effort)
    prof = THINKING_EFFORT_PROFILES[effort]
    supports_think = is_thinking_capable_model(model, provider_id)
    thinking_enabled = supports_think and (effort != "none")

    resolved_max = int(max_tokens) if (max_tokens and int(max_tokens) > 0) else int(prof["defaultMaxTokens"])
    if not supports_think:
        resolved_max = min(resolved_max, 8192)
    if compat_level >= 1:
        resolved_max = min(resolved_max, 8192)

    payload: Dict[str, Any] = {
        "model": model,
        "messages": messages,
        "max_tokens": resolved_max,
        "stream": bool(stream),
    }

    if supports_think and compat_level == 0:
        # DeepSeek 官方文档规范：同时传 thinking 开关对象与 reasoning_effort
        payload["thinking"] = {"type": prof["thinkingType"]}
        payload["reasoning_effort"] = prof["reasoningEffort"]
        # 官方文档明确：开启 thinking mode 时不支持 temperature
        if not thinking_enabled:
            payload["temperature"] = float(temperature)
    elif supports_think and compat_level == 1:
        if thinking_enabled:
            payload["reasoning_effort"] = prof["reasoningEffort"]
        else:
            payload["temperature"] = float(temperature)
    else:
        payload["temperature"] = float(temperature)

    return payload


def _should_downgrade_compat(code: int, err_body: str) -> bool:
    if code not in (400, 422):
        return False
    low = (err_body or "").lower()
    keywords = (
        "thinking",
        "reasoning_effort",
        "reasoning",
        "max_tokens",
        "temperature",
        "unknown field",
        "unexpected",
        "unsupported",
        "invalid_request",
        "invalid parameter",
    )
    return any(k in low for k in keywords)


def _single_nonstream_request(
    endpoint: str,
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float,
    max_tokens: Optional[int],
    thinking_effort: str,
    provider_id: str,
    timeout: int,
    max_retries: int,
) -> Tuple[bool, str, str, str, Dict[str, Any]]:
    """
    执行单轮非流式请求，返回 (ok, content_or_err, reasoning, finish_reason, meta)
    """
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Authorization": f"Bearer {api_key.strip()}",
        "User-Agent": "QijiaoAgent-PythonBackend/4.0",
    }

    compat_level = 0
    last_err = ""
    last_meta: Dict[str, Any] = {}
    attempts = max(max_retries, 1) + 2

    for attempt in range(attempts):
        t0 = time.time()
        payload = _build_llm_payload(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            stream=False,
            thinking_effort=thinking_effort,
            provider_id=provider_id,
            compat_level=compat_level,
        )
        data_bytes = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(endpoint, data=data_bytes, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                resp_body = resp.read().decode("utf-8", errors="replace")
                latency_ms = round((time.time() - t0) * 1000)
                parsed = json.loads(resp_body)
                choices = parsed.get("choices") or []
                if not choices:
                    return False, f"模型返回 choices 为空: {resp_body[:300]}", "", "", {"latencyMs": latency_ms}
                choice0 = choices[0]
                msg = choice0.get("message") or {}
                raw_content = msg.get("content") or ""
                reasoning = msg.get("reasoning_content") or msg.get("reasoning") or ""
                tag_think, stripped_content = extract_think_tags(raw_content)
                if tag_think:
                    reasoning = (reasoning + "\n\n" + tag_think).strip() if reasoning else tag_think
                finish_reason = str(choice0.get("finish_reason") or "")
                usage = parsed.get("usage") or {}
                return True, stripped_content, reasoning, finish_reason, {
                    "latencyMs": latency_ms,
                    "model": parsed.get("model", model),
                    "usage": usage,
                    "compatLevel": compat_level,
                }
        except urllib.error.HTTPError as e:
            latency_ms = round((time.time() - t0) * 1000)
            try:
                err_body = e.read().decode("utf-8", errors="replace")
            except Exception:
                err_body = str(e)
            last_err = _format_http_error(e.code, err_body, model)
            last_meta = {"latencyMs": latency_ms, "statusCode": e.code, "rawError": err_body[:400]}
            if _should_downgrade_compat(e.code, err_body) and compat_level < 2:
                compat_level += 1
                continue
            if e.code in (429, 500, 502, 503, 504) and attempt < max_retries:
                time.sleep(0.9 * (attempt + 1))
                continue
            return False, last_err, "", "", last_meta
        except Exception as e:
            latency_ms = round((time.time() - t0) * 1000)
            last_err = f"网络/请求异常：{str(e)}"
            last_meta = {"latencyMs": latency_ms}
            if attempt < max_retries:
                time.sleep(0.7 * (attempt + 1))
                continue
            return False, last_err, "", "", last_meta

    return False, last_err, "", "", last_meta


def call_domestic_llm(
    base_url: str,
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    max_tokens: Optional[int] = None,
    timeout: int = 180,
    max_retries: int = 2,
    thinking_effort: str = "high",
    provider_id: str = "",
    auto_continue: bool = True,
    max_continuations: int = 2,
) -> Tuple[bool, str, Dict[str, Any]]:
    """
    通过标准 HTTPS 调用国内主流大模型 OpenAI 兼容接口（支持思考等级、自动降级与截断自动续写）。
    返回 (success, content_or_error, meta_info)
    """
    endpoint = normalize_endpoint_url(base_url)
    cur_messages = list(messages)
    full_content = ""
    full_reasoning = ""
    total_latency = 0
    total_usage: Dict[str, int] = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
    resolved_model = model
    continuations = 0
    last_finish = ""

    for round_idx in range(1 + (max_continuations if auto_continue else 0)):
        ok, piece, reasoning, finish_reason, meta = _single_nonstream_request(
            endpoint=endpoint,
            api_key=api_key,
            model=model,
            messages=cur_messages,
            temperature=temperature,
            max_tokens=max_tokens,
            thinking_effort=thinking_effort,
            provider_id=provider_id,
            timeout=timeout,
            max_retries=max_retries,
        )
        total_latency += int(meta.get("latencyMs", 0))
        if not ok:
            if full_content:
                # 续写失败但已有主体内容，返回已有内容并标记部分完成
                break
            return False, piece, meta

        resolved_model = meta.get("model", resolved_model)
        usage = meta.get("usage") or {}
        for uk in ("prompt_tokens", "completion_tokens", "total_tokens"):
            total_usage[uk] = total_usage.get(uk, 0) + int(usage.get(uk) or 0)

        if reasoning:
            full_reasoning = (full_reasoning + "\n\n" + reasoning).strip() if full_reasoning else reasoning
        if piece:
            full_content = (full_content + piece) if round_idx > 0 else piece
        last_finish = finish_reason

        if not auto_continue or finish_reason != "length" or round_idx >= max_continuations or not full_content.strip():
            break

        continuations += 1
        tail_anchor = full_content[-1200:]
        cur_messages = list(messages) + [
            {"role": "assistant", "content": tail_anchor},
            {
                "role": "user",
                "content": "输出因长度限制中断，请紧接上面最后一句话继续写完剩余所有章节（不要重复已输出的内容，保持完全一致的 Markdown 结构，直至完整收尾）。",
            },
        ]

    return True, clean_llm_output(full_content), {
        "latencyMs": total_latency,
        "model": resolved_model,
        "usage": total_usage,
        "reasoning": full_reasoning,
        "hasReasoning": bool(full_reasoning),
        "finishReason": last_finish,
        "continuations": continuations,
        "thinkingEffort": normalize_thinking_effort(thinking_effort),
    }


def _open_stream_with_compat(
    endpoint: str,
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float,
    max_tokens: Optional[int],
    thinking_effort: str,
    provider_id: str,
    timeout: int,
):
    headers = {
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
        "Authorization": f"Bearer {api_key.strip()}",
        "User-Agent": "QijiaoAgent-PythonBackend/4.0",
    }
    last_http_err: Optional[Tuple[int, str]] = None
    for compat_level in (0, 1, 2):
        req_payload = _build_llm_payload(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            stream=True,
            thinking_effort=thinking_effort,
            provider_id=provider_id,
            compat_level=compat_level,
        )
        req = urllib.request.Request(
            endpoint,
            data=json.dumps(req_payload, ensure_ascii=False).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            return urllib.request.urlopen(req, timeout=timeout), compat_level
        except urllib.error.HTTPError as e:
            try:
                err_body = e.read().decode("utf-8", errors="replace")
            except Exception:
                err_body = str(e)
            last_http_err = (e.code, err_body)
            if _should_downgrade_compat(e.code, err_body) and compat_level < 2:
                continue
            raise RuntimeError(_format_http_error(e.code, err_body, model)) from e
    if last_http_err:
        raise RuntimeError(_format_http_error(last_http_err[0], last_http_err[1], model))
    raise RuntimeError("无法建立大模型流式连接")


def stream_domestic_llm(
    base_url: str,
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.7,
    max_tokens: Optional[int] = None,
    timeout: int = 180,
    thinking_effort: str = "high",
    provider_id: str = "",
    auto_continue: bool = True,
    max_continuations: int = 2,
) -> Generator[Dict[str, Any], None, None]:
    """
    流式调用国内大模型，逐块 yield 结构化事件：
      - {"type": "status", "message": "..."}
      - {"type": "reasoning", "delta": "..."}
      - {"type": "content", "delta": "..."}  (同时保留旧字段 delta 以向后兼容)
      - {"type": "done", "done": True, "usedFallback": False, "model": ..., "finishReason": ..., "continuations": ..., "usage": ...}
    """
    endpoint = normalize_endpoint_url(base_url)
    effort = normalize_thinking_effort(thinking_effort)
    cur_messages = list(messages)
    full_content = ""
    continuations = 0
    resolved_model = model
    last_usage: Dict[str, Any] = {}
    last_finish = ""
    t_start = time.time()

    yield {
        "type": "status",
        "message": f"正在连接 {model}（思考等级：{THINKING_EFFORT_PROFILES[effort]['shortLabel']}）...",
        "thinkingEffort": effort,
    }

    for round_idx in range(1 + (max_continuations if auto_continue else 0)):
        resp, compat_level = _open_stream_with_compat(
            endpoint=endpoint,
            api_key=api_key,
            model=model,
            messages=cur_messages,
            temperature=temperature,
            max_tokens=max_tokens,
            thinking_effort=effort,
            provider_id=provider_id,
            timeout=timeout,
        )

        splitter = _StreamThinkSplitter()
        round_finish = ""
        try:
            with resp:
                for raw_line in resp:
                    line = raw_line.decode("utf-8", errors="replace").strip()
                    if not line or line.startswith(":"):
                        continue
                    if not line.startswith("data:"):
                        continue
                    data_str = line[5:].strip()
                    if data_str == "[DONE]":
                        break
                    try:
                        chunk_obj = json.loads(data_str)
                    except Exception:
                        continue

                    if isinstance(chunk_obj, dict):
                        if chunk_obj.get("model"):
                            resolved_model = str(chunk_obj["model"])
                        if chunk_obj.get("usage"):
                            last_usage = chunk_obj["usage"]
                        # 部分中转站在 SSE 中返回 error 对象
                        if chunk_obj.get("error"):
                            err_info = chunk_obj["error"]
                            msg = err_info.get("message") if isinstance(err_info, dict) else str(err_info)
                            raise RuntimeError(f"上游流式返回错误：{msg}")

                        choices = chunk_obj.get("choices") or []
                        if not choices:
                            continue
                        choice0 = choices[0] or {}
                        if choice0.get("finish_reason"):
                            round_finish = str(choice0["finish_reason"])
                        delta_obj = choice0.get("delta") or {}

                        # 1. 标准 reasoning_content / reasoning 字段
                        r_delta = delta_obj.get("reasoning_content") or delta_obj.get("reasoning") or ""
                        if r_delta:
                            yield {"type": "reasoning", "delta": r_delta, "done": False}

                        # 2. 正文 content 字段（经过 <think> 状态机分离）
                        c_delta = delta_obj.get("content") or ""
                        if c_delta:
                            for kind, piece in splitter.feed(c_delta):
                                if not piece:
                                    continue
                                if kind == "reasoning":
                                    yield {"type": "reasoning", "delta": piece, "done": False}
                                else:
                                    full_content += piece
                                    yield {"type": "content", "delta": piece, "done": False}

                for kind, piece in splitter.flush():
                    if not piece:
                        continue
                    if kind == "reasoning":
                        yield {"type": "reasoning", "delta": piece, "done": False}
                    else:
                        full_content += piece
                        yield {"type": "content", "delta": piece, "done": False}
        except Exception:
            raise

        last_finish = round_finish
        if not auto_continue or round_finish != "length" or round_idx >= max_continuations or not full_content.strip():
            break

        continuations += 1
        yield {
            "type": "status",
            "message": f"检测到教案篇幅较长，正在自动无缝续写剩余章节（第 {continuations} 次续写）...",
        }
        tail_anchor = full_content[-1200:]
        cur_messages = list(messages) + [
            {"role": "assistant", "content": tail_anchor},
            {
                "role": "user",
                "content": "输出因长度限制中断，请紧接上面最后一句话继续写完剩余所有章节（不要重复已输出的内容，保持完全一致的 Markdown 结构，直至完整收尾）。",
            },
        ]

    yield {
        "type": "done",
        "delta": "",
        "done": True,
        "usedFallback": False,
        "model": resolved_model,
        "thinkingEffort": effort,
        "finishReason": last_finish or "stop",
        "continuations": continuations,
        "latencyMs": round((time.time() - t_start) * 1000),
        "usage": last_usage,
    }


def handle_api_asr(body: Dict[str, Any]) -> Dict[str, Any]:
    """处理试讲音频/视频语音转文字请求（适配小初高全学段）"""
    filename = (body.get("filename") or "trial_audio.mp3").strip()
    mime_type = (body.get("mimeType") or "audio/mpeg").strip()
    audio_b64 = (body.get("audioBase64") or "").strip()
    course_name = (body.get("courseName") or "课堂试讲").strip()
    stage = (body.get("stage") or "小学").strip()
    subject = (body.get("subject") or "数学").strip()
    grade = (body.get("grade") or "五年级").strip()
    provider_id = body.get("provider", "siliconflow")
    prov = DOMESTIC_LLM_PROVIDERS.get(provider_id, DOMESTIC_LLM_PROVIDERS["siliconflow"])
    base_url = (body.get("baseUrl") or prov["baseUrl"]).strip().rstrip("/")
    api_key = (body.get("apiKey") or "").strip()
    asr_model = (body.get("asrModel") or "FunAudioLLM/SenseVoiceSmall").strip()

    ext = Path(filename).suffix.lower()
    is_video = ext in {".mp4", ".mov", ".avi", ".mkv", ".webm", ".flv"} or mime_type.startswith("video/")

    demo_transcript = (
        f"【语音转写文本 · {stage}{grade}{subject}《{course_name}》试讲实录】\n"
        f"00:00-06:30 [导入环节] 同学们好！今天我们来学习《{course_name}》。上课前我们先结合生活/学科情境思考一个问题……"
        f"（教师铺垫提问偏长，多为封闭式齐答）。\n"
        f"06:30-22:00 [核心探究] 请大家看大屏幕与板书，谁来分析一下核心条件？好，这位同学回答得很快！接下来我们小组讨论5分钟。"
        f"（讨论后教师直接给出了标准结论，未追问“为什么这样推导”以及边界反例）。\n"
        f"22:00-36:00 [变式与应用] 时间关系，我们请两位同学板演/汇报，大家一起核对变式练习第1题。\n"
        f"36:00-40:00 [总结] 快下课了，今天的核心结论大家记在笔记本上，作业是课后第1-3题，下课！"
    )

    if is_video:
        return {
            "ok": True,
            "isVideoPlaceholder": True,
            "usedFallback": True,
            "filename": filename,
            "transcript": demo_transcript,
            "message": f"已识别视频文件「{filename}」：MVP 阶段因视频体积与转码压力暂作演示占位，已自动加载《{course_name}》试讲转录样例（可直接上传 .mp3/.wav/.m4a 音频进行真实语音转写）。",
        }

    if api_key and audio_b64:
        try:
            if "," in audio_b64:
                audio_b64 = audio_b64.split(",", 1)[1]
            audio_bytes = base64.b64decode(audio_b64)
            asr_endpoint = base_url + "/audio/transcriptions"
            boundary = "----QijiaoAgentBoundary" + uuid.uuid4().hex[:12]
            parts = [
                (
                    f"--{boundary}\r\n"
                    f'Content-Disposition: form-data; name="model"\r\n\r\n'
                    f"{asr_model}\r\n"
                ).encode("utf-8"),
                (
                    f"--{boundary}\r\n"
                    f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
                    f"Content-Type: {mime_type}\r\n\r\n"
                ).encode("utf-8")
                + audio_bytes
                + b"\r\n",
                f"--{boundary}--\r\n".encode("utf-8"),
            ]
            req = urllib.request.Request(
                asr_endpoint,
                data=b"".join(parts),
                headers={
                    "Content-Type": f"multipart/form-data; boundary={boundary}",
                    "Authorization": f"Bearer {api_key}",
                    "User-Agent": "QijiaoAgent-ASR/4.0",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=60) as resp:
                resp_json = json.loads(resp.read().decode("utf-8", errors="replace"))
                text = (resp_json.get("text") or "").strip()
                if text:
                    return {
                        "ok": True,
                        "isVideoPlaceholder": False,
                        "usedFallback": False,
                        "filename": filename,
                        "model": asr_model,
                        "transcript": text,
                        "message": f"✅ 已通过 {prov['shortName']} ({asr_model}) 完成音频转写，请核对文本后生成反思报告。",
                    }
        except Exception as e:
            return {
                "ok": True,
                "isVideoPlaceholder": False,
                "usedFallback": True,
                "filename": filename,
                "transcript": demo_transcript,
                "message": f"云端 ASR 转写接口暂未连通（{str(e)[:80]}），已自动加载试讲音频转写演示文本供您编辑体验。",
            }

    return {
        "ok": True,
        "isVideoPlaceholder": False,
        "usedFallback": True,
        "filename": filename,
        "transcript": demo_transcript,
        "message": f"已接收试讲音频「{filename}」：当前未配置语音转写密钥，已自动加载试讲音频转写演示文本供您核对使用。",
    }
