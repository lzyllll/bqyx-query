"""FastAPI 应用入口（PostgreSQL + asyncpg + GZip + 前端 SPA 静态托管）。"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.db import close_pool, init_pool, is_db_connected
from app.routers import analytics, charts, exports, rank

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("bqyx.app")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_pool()
    yield
    await close_pool()


app = FastAPI(
    title="爆枪英雄 · 军队排行榜 API",
    version="2.0.0",
    lifespan=lifespan,
)

# CORS + GZip 压缩（>1KB 响应自动 gzip，单页 JSON 压至 ~2KB）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1024)


# 统一异常处理，保证前端拿到 { success: false, error: "..." }
@app.exception_handler(ValueError)
async def value_error_handler(_request: Request, exc: ValueError):
    return JSONResponse(status_code=400, content={"success": False, "error": str(exc)})


@app.exception_handler(RuntimeError)
async def runtime_error_handler(_request: Request, exc: RuntimeError):
    return JSONResponse(status_code=503, content={"success": False, "error": str(exc)})


@app.exception_handler(Exception)
async def generic_error_handler(_request: Request, exc: Exception):
    logger.exception("未捕获服务端异常: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"success": False, "error": "服务器内部错误，请稍后重试。"},
    )


@app.get("/api/health", tags=["system"])
async def health_check():
    return {
        "success": True,
        "data": {
            "status": "ok",
            "database": "postgresql",
            "connected": is_db_connected(),
        },
    }


# 挂载业务 API 路由
app.include_router(rank.router)
app.include_router(charts.router)
app.include_router(exports.router)
app.include_router(analytics.router)


# 挂载前端构建产物（public/assets）与 SPA 回退路由
public_dir: Path = settings.public_dir
assets_dir = public_dir / "assets"
if assets_dir.is_dir():
    app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")


@app.get("/{full_path:path}", include_in_schema=False)
async def serve_spa(full_path: str):
    if full_path.startswith("api/") or full_path == "api":
        return JSONResponse(status_code=404, content={"success": False, "error": "API 端点不存在。"})

    candidate = (public_dir / full_path).resolve()
    if (
        full_path
        and candidate.is_file()
        and str(candidate).startswith(str(public_dir.resolve()))
    ):
        return FileResponse(candidate)

    index_file = public_dir / "index.html"
    if index_file.is_file():
        return FileResponse(index_file)

    return JSONResponse(
        status_code=404,
        content={"success": False, "error": "前端构建产物 public/index.html 不存在，请先构建前端。"},
    )


def run() -> None:
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=False,
    )


if __name__ == "__main__":
    run()
