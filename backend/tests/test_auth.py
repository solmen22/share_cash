"""ログイン（POST /api/login）、ログアウト（POST /api/logout）と、ログインしていない要求の拒否のテスト"""

import hashlib

import pytest

from app import config
from tests.test_api import ME, MY_ACCOUNT, ONIKU_ACCOUNT, ONIKU_ID, balance, history_count

COOKIE = config.settings.session_cookie_name


def login(test_client, login_id='sample', password='password'):
    return test_client.post('/api/login', json={'loginId': login_id, 'password': password})


def session_count(db) -> int:
    return db.execute('SELECT count(*) AS n FROM sessions').fetchone()['n']


def test_login_sets_cookie_and_me_returns_the_user(anonymous_client, db):
    response = login(anonymous_client)
    assert response.status_code == 204
    cookie = response.headers['set-cookie']
    assert f'{COOKIE}=' in cookie
    assert 'HttpOnly' in cookie
    assert 'SameSite=lax' in cookie
    assert 'Path=/api' in cookie
    assert anonymous_client.get('/api/me').json()['id'] == ME
    assert session_count(db) == 1


def test_another_login_id_logs_in_as_that_user(anonymous_client):
    assert login(anonymous_client, 'oniku').status_code == 204
    assert anonymous_client.get('/api/me').json()['id'] == ONIKU_ID


@pytest.mark.parametrize(
    ('login_id', 'password'),
    [('sample', 'wrong-password'), ('nobody', 'password'), ('SAMPLE', 'password')],
)
def test_wrong_login_id_or_password_returns_the_same_error(anonymous_client, db, login_id, password):
    response = login(anonymous_client, login_id, password)
    assert response.status_code == 401
    assert response.json() == {
        'detail': {'code': 'INVALID_CREDENTIALS', 'message': 'ログイン ID またはパスワードが違います'}
    }
    assert 'set-cookie' not in response.headers
    assert session_count(db) == 0


@pytest.mark.parametrize('body', [{}, {'loginId': '', 'password': 'password'}, {'loginId': 'sample', 'password': ''}])
def test_empty_login_is_rejected(anonymous_client, body):
    assert anonymous_client.post('/api/login', json=body).status_code == 422


@pytest.mark.parametrize(
    ('method', 'path', 'body'),
    [
        ('get', '/api/me', None),
        ('get', '/api/recipients', None),
        ('get', '/api/history', None),
        ('get', '/api/billings', None),
        ('post', '/api/transfers', {'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 100}),
        ('post', '/api/billings', {'fromUserId': ONIKU_ID, 'toBankAccountNumber': MY_ACCOUNT, 'amount': 100}),
    ],
)
def test_requests_without_login_are_rejected(anonymous_client, db, method, path, body):
    response = getattr(anonymous_client, method)(path, **({'json': body} if body else {}))
    assert response.status_code == 401
    assert response.json()['detail']['code'] == 'NOT_AUTHENTICATED'
    assert balance(db, MY_ACCOUNT) == 5000
    assert history_count(db) == 0
    assert db.execute('SELECT count(*) AS n FROM billing_history').fetchone()['n'] == 0


def test_unknown_cookie_is_rejected(anonymous_client):
    anonymous_client.cookies.set(COOKIE, 'not-a-real-session', path='/api')
    assert anonymous_client.get('/api/me').status_code == 401


def test_old_header_no_longer_switches_the_user(anonymous_client):
    response = anonymous_client.get('/api/me', headers={'X-User-Id': ME})
    assert response.status_code == 401


def test_logout_deletes_the_session_and_the_cookie_stops_working(anonymous_client, db):
    login(anonymous_client)
    token = anonymous_client.cookies.get(COOKIE)
    response = anonymous_client.post('/api/logout')
    assert response.status_code == 204
    assert f'{COOKIE}=""' in response.headers['set-cookie']
    assert session_count(db) == 0
    # ログアウトの前に Cookie の値を写していても、もう使えない
    anonymous_client.cookies.set(COOKIE, token, path='/api')
    assert anonymous_client.get('/api/me').status_code == 401


def test_logout_without_login_succeeds(anonymous_client):
    assert anonymous_client.post('/api/logout').status_code == 204


def test_logout_in_one_browser_keeps_the_other_logged_in(anonymous_client, client_as):
    other = client_as(ME)
    login(anonymous_client)
    anonymous_client.post('/api/logout')
    assert other.get('/api/me').json()['id'] == ME


def test_each_login_creates_a_new_value(anonymous_client, client_as, db):
    login(anonymous_client)
    first = anonymous_client.cookies.get(COOKIE)
    login(anonymous_client)
    assert anonymous_client.cookies.get(COOKIE) != first
    assert session_count(db) == 2


def test_database_stores_only_the_hash_of_the_cookie(anonymous_client, db):
    login(anonymous_client)
    token = anonymous_client.cookies.get(COOKIE)
    stored = db.execute('SELECT token_hash FROM sessions').fetchone()['token_hash']
    assert bytes(stored) == hashlib.sha256(token.encode()).digest()
    assert token.encode() not in bytes(stored)


def test_credentials_store_only_password_hashes(db):
    hashes = [r['password_hash'] for r in db.execute('SELECT password_hash FROM user_credentials')]
    assert len(hashes) == 19
    assert all(h.startswith('$argon2id$') for h in hashes)
    assert 'password' not in hashes


@pytest.mark.parametrize('origin', ['http://evil.example', 'http://localhost:5174'])
def test_post_from_another_site_is_rejected(client, db, origin):
    response = client.post(
        '/api/transfers',
        headers={'Origin': origin},
        json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 100},
    )
    assert response.status_code == 403
    assert response.json()['detail']['code'] == 'FORBIDDEN_ORIGIN'
    assert balance(db, MY_ACCOUNT) == 5000


@pytest.mark.parametrize(
    'origin',
    [
        # 画面の開発用サーバー（CORS_ORIGINS の初期値）
        'http://localhost:5173',
        # 要求先と同じアドレス（スマホから --host で開いた場合など）。テスト用のクライアントの要求先は testserver
        'http://testserver',
    ],
)
def test_post_from_the_app_is_allowed(client, origin):
    response = client.post(
        '/api/transfers',
        headers={'Origin': origin},
        json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 100},
    )
    assert response.status_code == 201


def test_login_from_another_site_is_rejected(anonymous_client, db):
    response = anonymous_client.post(
        '/api/login',
        headers={'Origin': 'http://evil.example'},
        json={'loginId': 'sample', 'password': 'password'},
    )
    assert response.status_code == 403
    assert session_count(db) == 0
