#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
启教 Agent (QijiaoAgent v4.0) —— Windows 桌面一键启动器（供 PyInstaller 打包为 .exe）
特性：
1. 自动探测 8000~8030 可用空闲端口，避免端口冲突闪退。
2. 监听 0.0.0.0，电脑本机与同一 Wi-Fi 下的手机 APK 均可直接连接使用。
3. 自动拉起系统默认浏览器打开工作台。
4. 用户历史记录与自定义教材持久化保存在 .exe 同级目录 backend_data/ 中。
"""

from __future__ import annotations

import os
import socket
import sys
import threading
import time
import webbrowser

# 显式引入后端模块，确保 PyInstaller 自动收集完整依赖
import backend  # noqa: F401
import backend.classroom_engine  # noqa: F401
import backend.config  # noqa: F401
import backend.llm_gateway  # noqa: F401
import backend.prompt_engine  # noqa: F401
import backend.reflection_engine  # noqa: F401
import backend.storage  # noqa: F401
import backend.textbook_engine  # noqa: F401
import server


def find_free_port(start: int = 8000, end: int = 8030) -> int:
    for p in range(start, end + 1):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("0.0.0.0", p))
                return p
            except OSError:
                continue
    return start


def detect_lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
        finally:
            s.close()
    except Exception:
        pass
    return ""


def open_browser_later(url: str, delay: float = 1.3) -> None:
    def _worker():
        time.sleep(delay)
        try:
            webbrowser.open(url)
        except Exception:
            pass

    threading.Thread(target=_worker, daemon=True).start()


def main() -> None:
    host = os.environ.get("QIJIAO_HOST", "0.0.0.0")
    env_port = os.environ.get("QIJIAO_PORT")
    port = int(env_port) if env_port else find_free_port(8000, 8030)
    local_url = f"http://127.0.0.1:{port}"
    lan_ip = detect_lan_ip()

    print("=" * 66)
    print("  启教 Agent v4.0 —— K12 全学段智能备课与模拟课堂实训平台")
    print("  支持 DeepSeek-V4.1-Flash-1214 官方思考等级与流式教案美化渲染")
    print("-" * 66)
    print(f"  电脑本机访问 : {local_url}")
    if lan_ip:
        print(f"  手机 APK 连接 : http://{lan_ip}:{port}")
    print(f"  数据存储目录 : {backend.config.DATA_DIR}")
    print("  提示：关闭本窗口即可停止服务，请勿在使用过程中关闭。")
    print("=" * 66)

    if os.environ.get("QIJIAO_NO_BROWSER", "0") != "1":
        open_browser_later(local_url)

    if server.FASTAPI_AVAILABLE:
        try:
            import uvicorn

            uvicorn.run(server.app, host=host, port=port, log_level="warning")
            return
        except Exception as exc:
            print(f"[提示] FastAPI 启动异常 ({exc})，已自动切换为内置标准库服务...")

    server.run_stdlib_server(host=host, port=port)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n服务已停止。")
    except Exception as exc:
        print(f"\n[错误] 启动失败: {exc}")
        if getattr(sys, "frozen", False):
            input("按回车键退出...")
