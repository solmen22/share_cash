from collections.abc import Iterator
from uuid import UUID

from fastapi import Header, HTTPException, Request
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from . import config


def create_pool(database_url: str) -> ConnectionPool:
    return ConnectionPool(database_url, kwargs={'row_factory': dict_row}, open=True)


def get_conn(request: Request) -> Iterator[Connection]:
    """要求ごとに接続を1つ貸し出す。処理が例外なく終われば確定し、例外が出れば取り消す"""
    with request.app.state.pool.connection() as conn:
        yield conn


def get_current_user_id(x_user_id: str | None = Header(default=None, alias='X-User-Id')) -> UUID:
    """操作している自分の id。ログイン機能を作るときはここを置き換える。

    検証用のユーザー切り替えが有効（ALLOW_USER_SWITCH=true）で、画面が X-User-Id を付けて
    呼び出した場合は、そのユーザーとして扱う。それ以外は .env の CURRENT_USER_ID のユーザーとして扱う。
    """
    if config.settings.allow_user_switch and x_user_id:
        try:
            return UUID(x_user_id)
        except ValueError:
            raise HTTPException(status_code=400, detail='X-User-Id がユーザー id の形式ではありません') from None
    return config.settings.current_user_id


def require_user_switch() -> None:
    """検証用のユーザー切り替えが無効な場合は、存在しない API として扱う"""
    if not config.settings.allow_user_switch:
        raise HTTPException(status_code=404, detail='Not Found')
