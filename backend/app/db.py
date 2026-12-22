from collections.abc import Iterator
from uuid import UUID

from fastapi import Request
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from .config import settings


def create_pool(database_url: str) -> ConnectionPool:
    return ConnectionPool(database_url, kwargs={'row_factory': dict_row}, open=True)


def get_conn(request: Request) -> Iterator[Connection]:
    """要求ごとに接続を1つ貸し出す。処理が例外なく終われば確定し、例外が出れば取り消す"""
    with request.app.state.pool.connection() as conn:
        yield conn


def get_current_user_id() -> UUID:
    """操作している自分の id。ログイン機能を作るときはここを置き換える"""
    return settings.current_user_id
