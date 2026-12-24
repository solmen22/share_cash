import asyncio
import logging
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager, suppress
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from .config import settings
from .db import create_pool
from .routers import auth, billings, history, me, payment_links, recipients, transfers, users
from .services.payment_link import delete_expired_links
from .services.transfer import TransferError


# 期限が切れた請求リンクを削除する間隔（秒）
CLEANUP_INTERVAL_SECONDS = 60


async def delete_expired_links_periodically(app: FastAPI) -> None:
    def run() -> None:
        with app.state.pool.connection() as conn:
            delete_expired_links(conn)

    while True:
        try:
            await asyncio.to_thread(run)
        except Exception:
            # DB に接続できないときなどは、次の回にやり直す
            logging.getLogger(__name__).exception('期限切れの請求リンクを削除できませんでした')
        await asyncio.sleep(CLEANUP_INTERVAL_SECONDS)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.pool = create_pool(settings.database_url)
    cleanup = asyncio.create_task(delete_expired_links_periodically(app))
    yield
    cleanup.cancel()
    with suppress(asyncio.CancelledError):
        await cleanup
    app.state.pool.close()


app = FastAPI(title='share_cash API', lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=['*'],
    allow_headers=['*'],
)


# 状態を変える要求で、Origin（要求を送った画面のアドレス）を確かめる
# Cookie の SameSite=Lax に加え、別のサイトの画面からログイン中の利用者の操作として要求を送らせる攻撃（CSRF）を防ぐ
UNSAFE_METHODS = {'POST', 'PUT', 'PATCH', 'DELETE'}


def is_allowed_origin(origin: str, host: str | None) -> bool:
    # 画面と API が同じアドレスに見える場合（Vite の転送、スマホから --host で開いた場合、本番）は、
    # Origin のホストと要求先の Host が一致する
    return origin in settings.cors_origins or (host is not None and urlsplit(origin).netloc == host)


@app.middleware('http')
async def check_origin(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    origin = request.headers.get('origin')
    # ブラウザは別のサイトの画面から送る POST に Origin を付ける。Origin のない要求（ブラウザ以外のプログラムや
    # 自動テストからの要求）は別のサイトの画面から送られたものではないため、確認の対象にしない
    if request.method in UNSAFE_METHODS and origin and not is_allowed_origin(origin, request.headers.get('host')):
        return JSONResponse(
            status_code=403,
            content={'detail': {'code': 'FORBIDDEN_ORIGIN', 'message': 'この画面からは操作できません'}},
        )
    return await call_next(request)


@app.exception_handler(TransferError)
async def handle_transfer_error(_: Request, error: TransferError) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content={'detail': {'code': error.code, 'message': error.message}},
    )


app.include_router(auth.router, prefix='/api')
app.include_router(me.router, prefix='/api')
app.include_router(recipients.router, prefix='/api')
app.include_router(transfers.router, prefix='/api')
app.include_router(history.router, prefix='/api')
app.include_router(users.router, prefix='/api')
app.include_router(billings.router, prefix='/api')
app.include_router(payment_links.router, prefix='/api')
