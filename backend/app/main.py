from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .db import create_pool
from .routers import billings, history, me, recipients, transfers, users
from .services.transfer import TransferError


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.pool = create_pool(settings.database_url)
    yield
    app.state.pool.close()


app = FastAPI(title='share_cash API', lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=['*'],
    allow_headers=['*'],
)


@app.exception_handler(TransferError)
async def handle_transfer_error(_: Request, error: TransferError) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content={'detail': {'code': error.code, 'message': error.message}},
    )


app.include_router(me.router, prefix='/api')
app.include_router(recipients.router, prefix='/api')
app.include_router(transfers.router, prefix='/api')
app.include_router(history.router, prefix='/api')
app.include_router(users.router, prefix='/api')
app.include_router(billings.router, prefix='/api')
