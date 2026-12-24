"""検証用の簡易ログイン（POST /api/dev/login）と GET /api/users のテスト"""

import dataclasses

import pytest

from app import config
from tests.conftest import dev_login
from tests.test_api import ME, MY_ACCOUNT, ONIKU_ACCOUNT, ONIKU_ID, add_account, balance

SAKANA_ID = '00000000-0000-4000-8000-000000000002'
SAKANA_ACCOUNT = '2000002'


@pytest.fixture
def switch_disabled(monkeypatch):
    monkeypatch.setattr(config, 'settings', dataclasses.replace(config.settings, allow_user_switch=False))


def test_users_lists_everyone_with_accounts(anonymous_client, db):
    db.execute("INSERT INTO users (id, name, icon_url) VALUES ('00000000-0000-4000-8000-000000000099', '口座なし', '/icons/human1.png')")
    users = anonymous_client.get('/api/users').json()
    assert len(users) == 20
    assert users[0]['id'] == ME
    assert users[0]['accounts'] == [
        {'accountNumber': MY_ACCOUNT, 'branchName': 'XX支店', 'branchCode': '123', 'balance': 5000}
    ]
    no_account = next(u for u in users if u['name'] == '口座なし')
    assert no_account['accounts'] == []


def test_users_do_not_include_login_information(anonymous_client):
    user = anonymous_client.get('/api/users').json()[0]
    assert set(user) == {'id', 'name', 'iconUrl', 'accounts'}


def test_dev_login_switches_me_and_recipients(client_as):
    oniku = client_as(ONIKU_ID)
    me = oniku.get('/api/me').json()
    assert me['id'] == ONIKU_ID
    assert me['accounts'][0]['accountNumber'] == ONIKU_ACCOUNT
    recipient_ids = [r['id'] for r in oniku.get('/api/recipients').json()]
    assert ONIKU_ID not in recipient_ids
    assert ME in recipient_ids


def test_dev_login_switches_the_sender_of_a_transfer(client_as, db):
    response = client_as(ONIKU_ID).post('/api/transfers', json={'toBankAccountNumber': MY_ACCOUNT, 'amount': 1000})
    assert response.status_code == 201
    assert response.json()['fromBankAccountNumber'] == ONIKU_ACCOUNT
    assert balance(db, ONIKU_ACCOUNT) == 9000
    assert balance(db, MY_ACCOUNT) == 6000


def test_logged_in_user_cannot_send_from_someone_elses_account(client_as):
    response = client_as(ONIKU_ID).post(
        '/api/transfers',
        json={'fromBankAccountNumber': MY_ACCOUNT, 'toBankAccountNumber': SAKANA_ACCOUNT, 'amount': 1},
    )
    assert response.status_code == 403


def test_sender_and_receiver_see_the_same_transfer_in_their_history(client, client_as):
    oniku, sakana = client_as(ONIKU_ID), client_as(SAKANA_ID)
    sent = oniku.post('/api/transfers', json={'toBankAccountNumber': SAKANA_ACCOUNT, 'amount': 700}).json()
    assert [(i['id'], i['direction']) for i in oniku.get('/api/history').json()] == [(sent['id'], 'out')]
    assert [(i['id'], i['direction']) for i in sakana.get('/api/history').json()] == [(sent['id'], 'in')]
    # サンプルさんでログインしているクライアントには、ほかの2人の取引が出ない
    assert client.get('/api/history').json() == []


def test_dev_login_with_multiple_accounts(client_as, db):
    add_account(db, '2000101', ONIKU_ID)
    accounts = client_as(ONIKU_ID).get('/api/me').json()['accounts']
    assert [a['accountNumber'] for a in accounts] == [ONIKU_ACCOUNT, '2000101']


def test_dev_login_again_replaces_the_user_in_the_same_browser(client):
    dev_login(client, ONIKU_ID)
    assert client.get('/api/me').json()['id'] == ONIKU_ID


def test_dev_login_creates_a_session_like_normal_login(anonymous_client, db):
    dev_login(anonymous_client, ONIKU_ID)
    rows = db.execute('SELECT user_id FROM sessions').fetchall()
    assert [str(r['user_id']) for r in rows] == [ONIKU_ID]
    assert anonymous_client.post('/api/logout').status_code == 204
    assert anonymous_client.get('/api/me').status_code == 401


def test_malformed_user_id_is_rejected(anonymous_client):
    response = anonymous_client.post('/api/dev/login', json={'userId': 'not-a-uuid'})
    assert response.status_code == 422


def test_unknown_user_is_not_found(anonymous_client, db):
    response = anonymous_client.post('/api/dev/login', json={'userId': '00000000-0000-4000-8000-999999999999'})
    assert response.status_code == 404
    assert response.json()['detail']['code'] == 'USER_NOT_FOUND'
    assert db.execute('SELECT count(*) AS n FROM sessions').fetchone()['n'] == 0


def test_disabled_switch_hides_dev_login_and_users(anonymous_client, switch_disabled, db):
    assert anonymous_client.post('/api/dev/login', json={'userId': ONIKU_ID}).status_code == 404
    assert anonymous_client.get('/api/users').status_code == 404
    assert anonymous_client.get('/api/me').status_code == 401
    assert db.execute('SELECT count(*) AS n FROM sessions').fetchone()['n'] == 0


def test_disabled_switch_keeps_normal_login(anonymous_client, switch_disabled):
    response = anonymous_client.post('/api/login', json={'loginId': 'oniku', 'password': 'password'})
    assert response.status_code == 204
    assert anonymous_client.get('/api/me').json()['id'] == ONIKU_ID
