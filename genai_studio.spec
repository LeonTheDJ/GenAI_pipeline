# -*- mode: python ; coding: utf-8 -*-

from pathlib import Path

ROOT_DIR = Path(SPECPATH)

a = Analysis(
    [str(ROOT_DIR / "backend" / "desktop_app.py")],
    pathex=[str(ROOT_DIR / "backend")],
    binaries=[],
    datas=[
        (str(ROOT_DIR / "frontend" / "dist"), "frontend/dist"),
        (str(ROOT_DIR / "backend" / "seed_data"), "backend/seed_data"),
    ],
    hiddenimports=[
        "uvicorn.logging",
        "uvicorn.loops",
        "uvicorn.loops.auto",
        "uvicorn.protocols",
        "uvicorn.protocols.http",
        "uvicorn.protocols.http.auto",
        "uvicorn.protocols.websockets",
        "uvicorn.protocols.websockets.auto",
        "uvicorn.lifespan",
        "uvicorn.lifespan.on",
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="GenAIStudio",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name="GenAIStudio",
)
