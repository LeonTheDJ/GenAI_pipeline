"""Desktop application entrypoint for GenAI Creative Studio."""

import base64
import os
import socket
import sys
import threading
import time
import urllib.request
from pathlib import Path

import uvicorn

from app.core.config import get_settings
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


def _unique_download_path(directory: Path, filename: str) -> Path:
    safe_name = Path(filename).name or "image.png"
    candidate = directory / safe_name
    if not candidate.exists():
        return candidate
    stem = candidate.stem
    suffix = candidate.suffix or ".png"
    counter = 1
    while True:
        numbered = directory / f"{stem}_{counter}{suffix}"
        if not numbered.exists():
            return numbered
        counter += 1


class DesktopApi:
    """Bridge exposed to the pywebview frontend for native desktop actions."""

    def __init__(self, base_url: str) -> None:
        self._base_url = base_url

    def save_image_to_downloads(self, source: str, filename: str = "image.png") -> dict[str, str]:
        downloads_dir = Path.home() / "Downloads"
        downloads_dir.mkdir(parents=True, exist_ok=True)
        target = _unique_download_path(downloads_dir, filename)

        if source.startswith("data:") and ";base64," in source:
            _, b64_payload = source.split(";base64,", 1)
            raw_bytes = base64.b64decode(b64_payload)
        elif source.startswith("/assets/"):
            rel_name = Path(source.removeprefix("/assets/")).name
            local_file = get_settings().assets_dir / rel_name
            if local_file.is_file():
                raw_bytes = local_file.read_bytes()
            else:
                with urllib.request.urlopen(f"{self._base_url}{source}", timeout=15.0) as resp:
                    raw_bytes = resp.read()
        else:
            url = f"{self._base_url}{source}" if source.startswith("/") else source
            with urllib.request.urlopen(url, timeout=15.0) as resp:
                raw_bytes = resp.read()

        target.write_bytes(raw_bytes)
        return {"saved_path": str(target), "filename": target.name}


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

        webview.settings["ALLOW_DOWNLOADS"] = True
        webview.create_window(
            "GenAI Creative Studio",
            base_url,
            width=1440,
            height=900,
            min_size=(1024, 700),
            js_api=DesktopApi(base_url),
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
