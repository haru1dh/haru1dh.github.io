"""Optional HTTP service for TIMLab's shared, deterministic screening engine.

The browser can calculate without this service. This bridge runs the same engine
under Node, rather than maintaining a second, potentially inconsistent solver.
"""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import json
import math
import os
from pathlib import Path
import shutil
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
RUNNER = ROOT / "backend" / "runner.mjs"
MAX_BODY_BYTES = 131_072
TIMEOUT_SECONDS = 90
MAX_CONCURRENT = 2
_slots = asyncio.Semaphore(MAX_CONCURRENT)


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(
    title="TIMLab Screening API",
    description="Shared browser/Node screening engine. Not an experimentally validated CFD service.",
    version="1.0.0",
    lifespan=lifespan,
)


def _number(value: Any, name: str, lower: float, upper: float) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise HTTPException(422, f"{name}: 유한한 숫자가 필요합니다.")
    if not math.isfinite(value) or not lower <= value <= upper:
        raise HTTPException(422, f"{name}: 허용 범위는 {lower}–{upper}입니다.")
    return float(value)


def _guard(payload: Any, operation: str) -> dict[str, Any]:
    if not isinstance(payload, dict) or not isinstance(payload.get("design"), dict):
        raise HTTPException(422, "design 객체가 필요합니다.")
    design = payload["design"]
    # These are resource limits. Scientific/geometry validation is performed by
    # the shared engine, so the HTTP and browser calculations use the same rules.
    width = _number(design.get("width"), "width (mm)", 1, 200)
    height = _number(design.get("height"), "height (mm)", 1, 200)
    grid = _number(design.get("grid", 2), "grid (mm)", 0.1, 200)
    if math.ceil(width / grid) > 42 or math.ceil(height / grid) > 42:
        raise HTTPException(422, "서버 계산은 각 방향 최대 42셀입니다. 격자 간격을 키워 주세요.")
    _number(design.get("steps", 40), "steps", 1, 100)
    chips = design.get("chips")
    if not isinstance(chips, list) or not 1 <= len(chips) <= 20:
        raise HTTPException(422, "칩은 1–20개로 지정해 주세요.")
    options = payload.get("options", {})
    if not isinstance(options, dict):
        raise HTTPException(422, "options는 객체여야 합니다.")
    allowed = {"pattern", "dose", "offsetX", "offsetY", "gapDelta", "powerScale", "steps", "variant", "id", "label"}
    if set(options) - allowed:
        raise HTTPException(422, "지원하지 않는 계산 옵션이 있습니다.")
    for key, lo, hi in [("dose", 0, 100_000), ("offsetX", -200, 200), ("offsetY", -200, 200),
                        ("gapDelta", -20, 20), ("powerScale", 0, 100), ("steps", 1, 100)]:
        if key in options:
            _number(options[key], key, lo, hi)
    if "pattern" in options and options["pattern"] not in {"chip-lines", "cross", "dots", "serpentine"}:
        raise HTTPException(422, "알 수 없는 도포 패턴입니다.")
    normalized = {"operation": operation, "design": design, "options": options}
    if operation == "candidates":
        count = payload.get("count", 8)
        if isinstance(count, bool) or not isinstance(count, int) or not 1 <= count <= 12:
            raise HTTPException(422, "후보 수는 1–12 사이의 정수여야 합니다.")
        normalized["count"] = count
    # JSON's NaN extension must never cross the runtime boundary.
    try:
        json.dumps(normalized, ensure_ascii=False, allow_nan=False)
    except (ValueError, TypeError):
        raise HTTPException(422, "입력에 JSON으로 표현할 수 없는 값이 있습니다.")
    return normalized


async def _body(request: Request) -> Any:
    length = request.headers.get("content-length")
    if length is not None:
        try:
            if int(length) > MAX_BODY_BYTES:
                raise HTTPException(413, "입력은 128 KiB 이하여야 합니다.")
        except ValueError:
            raise HTTPException(400, "잘못된 Content-Length입니다.")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_BODY_BYTES:
            raise HTTPException(413, "입력은 128 KiB 이하여야 합니다.")
    try:
        return json.loads(data)
    except (ValueError, UnicodeDecodeError):
        raise HTTPException(422, "올바른 JSON 입력이 필요합니다.")


async def _calculate(payload: dict[str, Any]) -> Any:
    node = shutil.which("node")
    if node is None or not RUNNER.is_file() or not (DIST / "engine.js").is_file():
        raise HTTPException(503, "계산 실행 환경이 준비되지 않았습니다.")
    try:
        await asyncio.wait_for(_slots.acquire(), timeout=2)
    except TimeoutError:
        raise HTTPException(429, "계산 중입니다. 잠시 후 다시 시도해 주세요.")
    process = None
    try:
        # No shell, variable command, file path from the user, or network fetch.
        process = await asyncio.create_subprocess_exec(
            node, "--max-old-space-size=192", str(RUNNER),
            stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE, cwd=str(ROOT),
            env={"PATH": os.environ.get("PATH", ""), "LANG": "C.UTF-8"},
        )
        data = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode()
        stdout, _ = await asyncio.wait_for(process.communicate(data), timeout=TIMEOUT_SECONDS)
        try:
            reply = json.loads(stdout)
        except (ValueError, UnicodeDecodeError):
            raise HTTPException(500, "계산 결과를 읽지 못했습니다.")
        if process.returncode or not reply.get("ok"):
            status = 422 if reply.get("kind") == "validation" else 500
            raise HTTPException(status, reply.get("error", "계산을 완료하지 못했습니다."))
        return reply["result"]
    except TimeoutError:
        if process is not None and process.returncode is None:
            process.kill()
            await process.wait()
        raise HTTPException(504, "계산 시간이 제한을 초과했습니다. 격자나 후보 수를 줄여 주세요.")
    except asyncio.CancelledError:
        if process is not None and process.returncode is None:
            process.kill()
            await process.wait()
        raise
    finally:
        _slots.release()


@app.get("/api/health")
async def health():
    ready = shutil.which("node") is not None and RUNNER.is_file() and (DIST / "engine.js").is_file()
    return JSONResponse({"status": "ok" if ready else "unavailable", "engine": "shared-js-screening",
                         "mode": "optional-server", "experimentallyValidated": False}, status_code=200 if ready else 503)


@app.post("/api/simulate")
async def simulate(request: Request):
    return await _calculate(_guard(await _body(request), "simulate"))


@app.post("/api/candidates")
async def candidates(request: Request):
    return await _calculate(_guard(await _body(request), "candidates"))


@app.get("/api/{unknown:path}", include_in_schema=False)
async def unknown_api(unknown: str):
    raise HTTPException(404, "존재하지 않는 API입니다.")


@app.get("/studio", include_in_schema=False)
async def studio():
    path = DIST / "studio.html"
    if not path.is_file():
        path = DIST / "index.html"
    if not path.is_file():
        raise HTTPException(503, "웹 화면이 아직 준비되지 않았습니다.")
    return FileResponse(path)


# html=True serves index.html at / and directory indexes. Unknown paths keep a
# genuine 404, rather than masking missing JavaScript/CSS with an HTML response.
app.mount("/", StaticFiles(directory=str(DIST), html=True, check_dir=False), name="studio")
