"""Desktop application entrypoint for GenAI Creative Studio."""

import os
import socket
import sys
import threading
import time
import urllib.request

import uvicorn

from app.main import create_app


def _ensure_stdio() -> None:
    """Provide dummy stdio streams when launched in windowed mode (console=False)."""
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def _wait_for_health(url: str, timeout_s: float = 15.0) -> None:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.15)


def main() -> None:
    _ensure_stdio()
    port = _find_free_port()
    app = create_app()
    config = uvicorn.Config(
        app,
        host="127.0.0.1",
        port=port,
        log_level="warning",
        log_config=None,
    )
    server = uvicorn.Server(config)

    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    base_url = f"http://127.0.0.1:{port}"
    _wait_for_health(f"{base_url}/api/health")

    try:
        import webview

        webview.create_window(
            "GenAI Creative Studio",
            base_url,
            width=1440,
            height=900,
            min_size=(1024, 700),
        )
        webview.start()
    except ImportError:
        import webbrowser

        webbrowser.open(base_url)
        try:
            while thread.is_alive():
                time.sleep(0.5)
        except KeyboardInterrupt:
            pass
    finally:
        server.should_exit = True
        thread.join(timeout=3.0)


if __name__ == "__main__":
    main()
