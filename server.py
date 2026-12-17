#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
启教 Agent (QijiaoAgent v3.0) —— K12 全学段（小学/初中/高中）智能备课与模拟课堂实训平台
================================================================================
重构后采用清晰的分层模块化后端架构（`backend/`）：
- `backend/config.py`            : K12 三学段教育课标元数据、全学段主流教材版本目录与国内大模型配置
- `backend/storage.py`           : 线程安全原子持久化存储层（RLock + 临时文件原子替换）
- `backend/llm_gateway.py`       : 统一国内主流大模型网关（指数退避重试 / SSE 流式 / ASR 语音转写）
- `backend/textbook_engine.py`   : K12 全学段 PDF/ZIP 智能教材解析与知识库管理引擎
- `backend/prompt_engine.py`     : 学段自适应动态提示词构建器与离线教研兜底引擎
- `backend/classroom_engine.py`  : 小初高三学段多智能体认知状态机模拟课堂引擎（意图识别 + 注意力/理解度动力学）
- `backend/reflection_engine.py` : 教学反思五维客观量化评估算法（Bloom 高阶提问 + 师生话语比 + 互动熵）

双引擎自适应启动：优先使用 FastAPI + Uvicorn；未安装第三方库时自动降级为 Python 标准库 ThreadingHTTPServer。
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
from datetime import datetime
from typing import Any, Dict

from backend import __version__
from backend.classroom_engine import STAGE_STUDENT_PERSONAS, handle_api_classroom_chat
from backend.config import (
    BASE_DIR,
    DOMESTIC_LLM_PROVIDERS,
    MAINSTREAM_VERSIONS_REGISTRY,
    STAGE_PROFILES,
    THINKING_EFFORT_PROFILES,
)
from backend.llm_gateway import (
    call_domestic_llm,
    handle_api_asr,
    normalize_thinking_effort,
    stream_domestic_llm,
)
from backend.prompt_engine import _esc, build_messages_for_task, build_smart_fallback_html
from backend.reflection_engine import evaluate_reflection_metrics
from backend.storage import (
    clear_history_items,
    delete_history_item,
    load_custom_textbooks,
    load_history,
    update_history_item,
    upsert_history_item,
)
from backend.textbook_engine import handle_api_textbook_save, handle_api_textbook_upload


# ==============================================================================
# 核心业务路由处理器（FastAPI 与 stdlib HTTP Server 共享）
# ==============================================================================
def handle_api_health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "启教 Agent (QijiaoAgent) K12 全学段 Python 后端服务",
        "version": __version__,
        "stages": list(STAGE_PROFILES.keys()),
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "providersCount": len(DOMESTIC_LLM_PROVIDERS),
        "supportedProviders": [
            {"id": k, "name": v["name"], "shortName": v["shortName"], "defaultModel": v["defaultModel"]}
            for k, v in DOMESTIC_LLM_PROVIDERS.items()
        ],
    }


def handle_api_stages() -> Dict[str, Any]:
    return {
        "ok": True,
        "stages": STAGE_PROFILES,
        "versionsRegistry": MAINSTREAM_VERSIONS_REGISTRY,
        "classroomPersonas": STAGE_STUDENT_PERSONAS,
    }


def handle_api_providers() -> Dict[str, Any]:
    return {
        "status": "ok",
        "providers": DOMESTIC_LLM_PROVIDERS,
        "thinkingEfforts": THINKING_EFFORT_PROFILES,
    }


def handle_api_test_connection(body: Dict[str, Any]) -> Dict[str, Any]:
    provider_id = body.get("provider", "deepseek")
    prov = DOMESTIC_LLM_PROVIDERS.get(provider_id, DOMESTIC_LLM_PROVIDERS["deepseek"])
    base_url = (body.get("baseUrl") or prov["baseUrl"]).strip()
    api_key = (body.get("apiKey") or "").strip()
    model = (body.get("model") or prov["defaultModel"]).strip()
    thinking_effort = normalize_thinking_effort(body.get("thinkingEffort", "none"))

    if not api_key:
        return {
            "ok": False,
            "provider": provider_id,
            "model": model,
            "message": "未填写 API Key。当前 Python 后端连接正常，填入有效密钥后即可连通云端大模型；未填密钥时系统将自动启用 Python 后端内置 K12 教研算法引擎生成。",
            "backendConnected": True,
        }

    ok, reply_or_err, meta = call_domestic_llm(
        base_url=base_url,
        api_key=api_key,
        model=model,
        messages=[
            {"role": "system", "content": "你是一个连接测试助手，请用15字以内简短回复。"},
            {"role": "user", "content": "请回复：启教Agent大模型连接成功！"},
        ],
        temperature=0.2,
        max_tokens=128,
        timeout=30,
        max_retries=1,
        thinking_effort="none",
        provider_id=provider_id,
        auto_continue=False,
    )
    if ok:
        return {
            "ok": True,
            "provider": provider_id,
            "model": meta.get("model", model),
            "thinkingEffort": thinking_effort,
            "latencyMs": meta.get("latencyMs", 0),
            "reply": reply_or_err,
            "message": f"成功连通 {prov['shortName']} ({meta.get('model', model)})，响应耗时 {meta.get('latencyMs', 0)} ms",
            "backendConnected": True,
        }
    return {
        "ok": False,
        "provider": provider_id,
        "model": model,
        "latencyMs": meta.get("latencyMs", 0),
        "message": f"后端已转发请求，但大模型接口返回错误：{reply_or_err}",
        "backendConnected": True,
    }


def handle_api_fallback(body: Dict[str, Any]) -> Dict[str, Any]:
    task = body.get("task", "lesson_ai")
    payload = body.get("payload") or {}
    reason = (body.get("reason") or "已按需切换至 Python 后端内置 K12 教研算法引擎生成。").strip()
    html_out = build_smart_fallback_html(task, payload, reason=reason)
    res: Dict[str, Any] = {
        "ok": True,
        "source": "python_backend_smart_engine",
        "model": "Python后端K12教研引擎",
        "contentFormat": "html",
        "html": html_out,
        "usedFallback": True,
    }
    if task == "reflect":
        res["reflectionMetrics"] = evaluate_reflection_metrics(payload)
    return res


def handle_api_generate(body: Dict[str, Any]) -> Dict[str, Any]:
    task = body.get("task") or body.get("taskType") or "lesson_ai"
    provider_id = body.get("provider", "deepseek")
    prov = DOMESTIC_LLM_PROVIDERS.get(provider_id, DOMESTIC_LLM_PROVIDERS["deepseek"])
    base_url = (body.get("baseUrl") or prov["baseUrl"]).strip()
    api_key = (body.get("apiKey") or "").strip()
    model = (body.get("model") or prov["defaultModel"]).strip()
    temperature = float(body.get("temperature", 0.7))
    thinking_effort = normalize_thinking_effort(body.get("thinkingEffort", "high"))
    max_tokens = body.get("maxTokens")
    allow_fallback = bool(body.get("allowFallback", True))
    payload = body.get("payload") or {}
    direct_prompt = (body.get("prompt") or "").strip()

    if direct_prompt and not payload:
        messages = [
            {"role": "system", "content": "你是启教Agent，一位专业的中国K12教学实践助手。请用清晰简洁的中文要点回答教师问题。"},
            {"role": "user", "content": direct_prompt},
        ]
    else:
        messages = build_messages_for_task(task, payload)
    metrics_extra = evaluate_reflection_metrics(payload) if task == "reflect" else None

    if not api_key:
        if allow_fallback:
            html_out = build_smart_fallback_html(
                task,
                payload,
                reason=f"当前选择了【{prov['shortName']} · {model}】，未配置 API Key，已由 Python 后端内置 K12 教研算法引擎生成定制结果。",
            )
            res: Dict[str, Any] = {
                "ok": True,
                "source": "python_backend_smart_engine",
                "provider": provider_id,
                "model": f"Python后端K12教研引擎 ({prov['shortName']} 待配密钥)",
                "contentFormat": "html",
                "html": html_out,
                "usedFallback": True,
            }
            if metrics_extra:
                res["reflectionMetrics"] = metrics_extra
            return res
        return {
            "ok": False,
            "error": f"请先在「大模型 API 配置」中填写 {prov['name']} 的 API Key，或点击使用本地教研模板。",
        }

    ok, content_or_err, meta = call_domestic_llm(
        base_url=base_url,
        api_key=api_key,
        model=model,
        messages=messages,
        temperature=temperature,
        max_tokens=int(max_tokens) if max_tokens else None,
        timeout=180,
        thinking_effort=thinking_effort,
        provider_id=provider_id,
        auto_continue=True,
    )

    if ok and content_or_err.strip():
        res = {
            "ok": True,
            "source": "domestic_llm_api",
            "provider": provider_id,
            "providerName": prov["name"],
            "model": meta.get("model", model),
            "thinkingEffort": meta.get("thinkingEffort", thinking_effort),
            "latencyMs": meta.get("latencyMs", 0),
            "usage": meta.get("usage", {}),
            "continuations": meta.get("continuations", 0),
            "finishReason": meta.get("finishReason", "stop"),
            "reasoning": meta.get("reasoning", ""),
            "contentFormat": "markdown",
            "markdown": content_or_err,
            "text": content_or_err,
            "usedFallback": False,
        }
        if metrics_extra:
            res["reflectionMetrics"] = metrics_extra
        return res

    return {
        "ok": False,
        "error": content_or_err,
        "statusCode": meta.get("statusCode", 0),
        "provider": provider_id,
        "model": model,
        "canFallback": True,
    }


def _build_sse_generator(body: Dict[str, Any]):
    task = body.get("task", "lesson_ai")
    provider_id = body.get("provider", "deepseek")
    prov = DOMESTIC_LLM_PROVIDERS.get(provider_id, DOMESTIC_LLM_PROVIDERS["deepseek"])
    base_url = (body.get("baseUrl") or prov["baseUrl"]).strip()
    api_key = (body.get("apiKey") or "").strip()
    model = (body.get("model") or prov["defaultModel"]).strip()
    temperature = float(body.get("temperature", 0.7))
    thinking_effort = normalize_thinking_effort(body.get("thinkingEffort", "high"))
    max_tokens = body.get("maxTokens")
    payload = body.get("payload") or {}

    if not api_key:
        html_out = build_smart_fallback_html(
            task,
            payload,
            reason=f"尚未配置 {prov['shortName']} API Key，已由 Python 后端内置 K12 教研算法引擎流式生成。",
        )
        yield f"data: {json.dumps({'type': 'meta', 'contentFormat': 'html', 'usedFallback': True, 'model': 'Python后端K12教研引擎'}, ensure_ascii=False)}\n\n"
        chunk_size = 180
        for i in range(0, len(html_out), chunk_size):
            yield f"data: {json.dumps({'type': 'content', 'delta': html_out[i : i + chunk_size], 'done': False}, ensure_ascii=False)}\n\n"
            time.sleep(0.012)
        yield f"data: {json.dumps({'type': 'done', 'delta': '', 'done': True, 'usedFallback': True, 'contentFormat': 'html', 'model': 'Python后端K12教研引擎'}, ensure_ascii=False)}\n\n"
        return

    messages = build_messages_for_task(task, payload)
    yield f"data: {json.dumps({'type': 'meta', 'contentFormat': 'markdown', 'usedFallback': False, 'providerName': prov['name'], 'model': model, 'thinkingEffort': thinking_effort}, ensure_ascii=False)}\n\n"
    try:
        for ev in stream_domestic_llm(
            base_url=base_url,
            api_key=api_key,
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=int(max_tokens) if max_tokens else None,
            timeout=180,
            thinking_effort=thinking_effort,
            provider_id=provider_id,
            auto_continue=True,
        ):
            yield f"data: {json.dumps(ev, ensure_ascii=False)}\n\n"
    except Exception as e:
        # 透明报错事件：绝不再将本地假模板拼接到半截大模型正文后
        yield f"data: {json.dumps({'type': 'error', 'done': True, 'error': str(e), 'canFallback': True, 'provider': provider_id, 'model': model}, ensure_ascii=False)}\n\n"


# ==============================================================================
# FastAPI 应用定义
# ==============================================================================
try:
    from fastapi import FastAPI, HTTPException, Request
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import FileResponse, StreamingResponse

    FASTAPI_AVAILABLE = True
except ImportError:
    FASTAPI_AVAILABLE = False

if FASTAPI_AVAILABLE:
    app = FastAPI(
        title="启教 Agent (QijiaoAgent v3.0) K12 全学段后端 API",
        description="面向小学、初中、高中教师与师范生的智能备课、三学段模拟课堂、五维量化反思与学情分析服务",
        version=__version__,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health")
    async def api_health():
        return handle_api_health()

    @app.get("/api/stages")
    async def api_stages():
        return handle_api_stages()

    @app.get("/api/providers")
    async def api_providers():
        return handle_api_providers()

    @app.get("/api/textbook/custom")
    async def api_get_custom_textbooks():
        return {"ok": True, "customEntries": load_custom_textbooks()}

    @app.post("/api/textbook/upload")
    async def api_upload_textbooks(request: Request):
        return handle_api_textbook_upload(await request.json())

    @app.post("/api/textbook/save")
    async def api_save_textbook(request: Request):
        return handle_api_textbook_save(await request.json())

    @app.post("/api/classroom/chat")
    async def api_classroom_chat(request: Request):
        return handle_api_classroom_chat(await request.json())

    @app.post("/api/reflect/metrics")
    async def api_reflect_metrics(request: Request):
        return {"ok": True, "metrics": evaluate_reflection_metrics(await request.json())}

    @app.post("/api/asr")
    async def api_asr(request: Request):
        return handle_api_asr(await request.json())

    @app.post("/api/test-connection")
    async def api_test_connection(request: Request):
        return handle_api_test_connection(await request.json())

    @app.post("/api/generate")
    async def api_generate(request: Request):
        return handle_api_generate(await request.json())

    @app.post("/api/fallback")
    async def api_fallback(request: Request):
        return handle_api_fallback(await request.json())

    @app.post("/api/chat/stream")
    async def api_chat_stream(request: Request):
        body = await request.json()
        return StreamingResponse(
            _build_sse_generator(body),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    @app.get("/api/history")
    async def api_get_history():
        return {"ok": True, "items": load_history()}

    @app.post("/api/history")
    async def api_add_history(request: Request):
        return upsert_history_item(await request.json())

    @app.put("/api/history/{item_id}")
    async def api_update_history(item_id: str, request: Request):
        updated = update_history_item(item_id, await request.json())
        if not updated:
            raise HTTPException(status_code=404, detail="未找到该历史记录")
        return {"ok": True, "item": updated}

    @app.delete("/api/history/{item_id}")
    async def api_delete_history(item_id: str):
        return delete_history_item(item_id)

    @app.post("/api/history/clear")
    async def api_clear_history(request: Request):
        body = {}
        try:
            body = await request.json()
        except Exception:
            pass
        return clear_history_items(bool(body.get("keepStarred", False)))

    @app.get("/")
    async def serve_index():
        return FileResponse(BASE_DIR / "index.html", headers={"Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"})

    @app.get("/{file_path:path}")
    async def serve_static(file_path: str):
        target = (BASE_DIR / file_path).resolve()
        if target.is_file() and str(target).startswith(str(BASE_DIR)):
            return FileResponse(target, headers={"Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"})
        raise HTTPException(status_code=404, detail="File Not Found")


# ==============================================================================
# 标准库 HTTP Server 零依赖兜底运行器
# ==============================================================================
def run_stdlib_server(host: str = "127.0.0.1", port: int = 8000) -> None:
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

    class QijiaoRequestHandler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(BASE_DIR), **kwargs)

        def end_headers(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            super().end_headers()

        def do_OPTIONS(self):
            self.send_response(204)
            self.end_headers()

        def _send_json(self, data: Any, status: int = 200):
            body_bytes = json.dumps(data, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body_bytes)))
            self.end_headers()
            self.wfile.write(body_bytes)

        def _read_json_body(self) -> Dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0") or 0)
            if length <= 0:
                return {}
            raw = self.rfile.read(length).decode("utf-8", errors="replace")
            try:
                return json.loads(raw)
            except Exception:
                return {}

        def do_GET(self):
            path = self.path.split("?", 1)[0]
            if path == "/api/health":
                return self._send_json(handle_api_health())
            if path == "/api/stages":
                return self._send_json(handle_api_stages())
            if path == "/api/providers":
                return self._send_json(handle_api_providers())
            if path == "/api/history":
                return self._send_json({"ok": True, "items": load_history()})
            if path == "/api/textbook/custom":
                return self._send_json({"ok": True, "customEntries": load_custom_textbooks()})
            return super().do_GET()

        def do_POST(self):
            path = self.path.split("?", 1)[0]
            body = self._read_json_body()
            if path == "/api/test-connection":
                return self._send_json(handle_api_test_connection(body))
            if path == "/api/generate":
                return self._send_json(handle_api_generate(body))
            if path == "/api/fallback":
                return self._send_json(handle_api_fallback(body))
            if path == "/api/classroom/chat":
                return self._send_json(handle_api_classroom_chat(body))
            if path == "/api/reflect/metrics":
                return self._send_json({"ok": True, "metrics": evaluate_reflection_metrics(body)})
            if path == "/api/asr":
                return self._send_json(handle_api_asr(body))
            if path == "/api/textbook/upload":
                return self._send_json(handle_api_textbook_upload(body))
            if path == "/api/textbook/save":
                return self._send_json(handle_api_textbook_save(body))
            if path == "/api/history":
                return self._send_json(upsert_history_item(body))
            if path == "/api/history/clear":
                return self._send_json(clear_history_items(bool(body.get("keepStarred", False))))
            if path == "/api/chat/stream":
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.end_headers()
                for chunk in _build_sse_generator(body):
                    self.wfile.write(chunk.encode("utf-8"))
                    self.wfile.flush()
                return
            return self._send_json({"ok": False, "error": f"Unknown API route: {path}"}, status=404)

        def do_PUT(self):
            path = self.path.split("?", 1)[0]
            if path.startswith("/api/history/"):
                item_id = path[len("/api/history/"):]
                updated = update_history_item(item_id, self._read_json_body())
                if updated:
                    return self._send_json({"ok": True, "item": updated})
                return self._send_json({"ok": False, "error": "Not found"}, status=404)
            return self._send_json({"ok": False, "error": "Method not allowed"}, status=405)

        def do_DELETE(self):
            path = self.path.split("?", 1)[0]
            if path.startswith("/api/history/"):
                item_id = path[len("/api/history/"):]
                return self._send_json(delete_history_item(item_id))
            return self._send_json({"ok": False, "error": "Method not allowed"}, status=405)

    server = ThreadingHTTPServer((host, port), QijiaoRequestHandler)
    print(f"🚀 [标准库零依赖模式] 启教 Agent v{__version__} 服务已启动: http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n服务已停止。")
        server.server_close()


if __name__ == "__main__":
    host = os.environ.get("QIJIAO_HOST", "127.0.0.1")
    port = int(os.environ.get("QIJIAO_PORT", "8000"))
    if FASTAPI_AVAILABLE:
        try:
            import uvicorn
            print(f"🚀 [FastAPI + Uvicorn 模式] 启教 Agent v{__version__} 服务已启动: http://{host}:{port}")
            uvicorn.run(app, host=host, port=port, log_level="info")
            sys.exit(0)
        except Exception as exc:
            print(f"⚠️ FastAPI 启动失败 ({exc})，自动切换至 Python 标准库 HTTP 服务...")
    run_stdlib_server(host=host, port=port)
