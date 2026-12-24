"""テスト用の DB を使う設定。開発用の DB（share_cash）のデータは変更しない。

テストのたびに share_cash_test の表を作り直し、db/init の表の定義と初期データを入れる。
"""

import os
from collections.abc import Callable, Iterator
from contextlib import ExitStack
from pathlib import Path

import psycopg
import pytest
from psycopg import conninfo
from psycopg.rows import dict_row

TEST_DATABASE_URL = os.getenv(
    'TEST_DATABASE_URL',
    'postgresql://share_cash:share_cash@localhost:5432/share_cash_test',
)
# app を読み込む前に接続先をテスト用の DB に切り替える
os.environ['DATABASE_URL'] = TEST_DATABASE_URL
# 初期設定では無効の簡易ログインを、テストの準備で各ユーザーとしてログインするために有効にする
os.environ['ALLOW_USER_SWITCH'] = 'true'

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

INIT_SQL_DIR = Path(__file__).resolve().parents[2] / 'db' / 'init'
TEST_SQL_FILES = ['01_schema.sql', '02_seed.sql']


def _ensure_test_database() -> None:
    params = conninfo.conninfo_to_dict(TEST_DATABASE_URL)
    name = params['dbname']
    maintenance_url = conninfo.make_conninfo(TEST_DATABASE_URL, dbname='postgres')
    with psycopg.connect(maintenance_url, autocommit=True) as conn:
        exists = conn.execute('SELECT 1 FROM pg_database WHERE datname = %s', (name,)).fetchone()
        if not exists:
            conn.execute(f'CREATE DATABASE "{name}"')


@pytest.fixture(scope='session', autouse=True)
def _test_database() -> None:
    _ensure_test_database()


@pytest.fixture(autouse=True)
def reset_database(_test_database: None) -> None:
    with psycopg.connect(TEST_DATABASE_URL, autocommit=True) as conn:
        conn.execute('DROP SCHEMA public CASCADE')
        conn.execute('CREATE SCHEMA public')
        # 03_sample_history.sql（画面確認用の履歴）は入れない。テストは履歴が空の状態から始める
        for name in TEST_SQL_FILES:
            conn.execute((INIT_SQL_DIR / name).read_text(encoding='utf-8'))


# 初期データの「サンプル」さん。client はこのユーザーでログインした状態から始める
ME = '00000000-0000-4000-8000-000000000000'


def dev_login(test_client: TestClient, user_id: str) -> None:
    """簡易ログイン。テスト用のクライアントは受け取った Cookie を次の要求に自動で付ける"""
    response = test_client.post('/api/dev/login', json={'userId': user_id})
    assert response.status_code == 204, response.text


@pytest.fixture
def anonymous_client() -> Iterator[TestClient]:
    """ログインしていないクライアント"""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def client(anonymous_client: TestClient) -> TestClient:
    """サンプルさんでログインしたクライアント"""
    dev_login(anonymous_client, ME)
    return anonymous_client


@pytest.fixture
def client_as() -> Iterator[Callable[[str], TestClient]]:
    """指定したユーザーでログインした、別のクライアントを作る。ユーザーごとに Cookie を分けるため"""
    with ExitStack() as stack:
        def make(user_id: str) -> TestClient:
            test_client = stack.enter_context(TestClient(app))
            dev_login(test_client, user_id)
            return test_client

        yield make


@pytest.fixture
def db() -> Iterator[psycopg.Connection]:
    """テストの中で DB の状態を直接確かめるための接続"""
    with psycopg.connect(TEST_DATABASE_URL, autocommit=True, row_factory=dict_row) as conn:
        yield conn
