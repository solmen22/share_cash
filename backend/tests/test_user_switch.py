"""検証用のユーザー切り替え（X-User-Id）と GET /api/users のテスト"""

import dataclasses

import pytest

from app import config
from tests.test_api import ME, MY_ACCOUNT, ONIKU_ACCOUNT, ONIKU_ID, add_account, balance

SAKANA_ID = '00000000-0000-4000-8000-000000000002'
SAKANA_ACCOUNT = '2000002'


def as_user(user_id: str) -> dict:
    return {'X-User-Id': user_id}


@pytest.fixture
def switch_disabled(monkeypatch):
    monkeypatch.setattr(config, 'settings', dataclasses.replace(config.settings, allow_user_switch=False))


def test_users_lists_everyone_with_accounts(client, db):
    db.execute("INSERT INTO users (id, name, icon_url) VALUES ('00000000-0000-4000-8000-000000000099', '口座なし', '/icons/human1.png')")
    users = client.get('/api/users').json()
    assert len(users) == 20
    assert users[0]['id'] == ME
    assert users[0]['accounts'] == [
        {'accountNumber': MY_ACCOUNT, 'branchName': 'XX支店', 'branchCode': '123', 'balance': 5000}
    ]
    no_account = next(u for u in users if u['name'] == '口座なし')
    assert no_account['accounts'] == []


def test_without_header_the_default_user_is_used(client):
    assert client.get('/api/me').json()['id'] == ME


def test_header_switches_me_and_recipients(client):
    me = client.get('/api/me', headers=as_user(ONIKU_ID)).json()
    assert me['id'] == ONIKU_ID
    assert me['accounts'][0]['accountNumber'] == ONIKU_ACCOUNT
    recipient_ids = [r['id'] for r in client.get('/api/recipients', headers=as_user(ONIKU_ID)).json()]
    assert ONIKU_ID not in recipient_ids
    assert ME in recipient_ids


def test_header_switches_the_sender_of_a_transfer(client, db):
    response = client.post(
        '/api/transfers', headers=as_user(ONIKU_ID), json={'toBankAccountNumber': MY_ACCOUNT, 'amount': 1000}
    )
    assert response.status_code == 201
    assert response.json()['fromBankAccountNumber'] == ONIKU_ACCOUNT
    assert balance(db, ONIKU_ACCOUNT) == 9000
    assert balance(db, MY_ACCOUNT) == 6000


def test_switched_user_cannot_send_from_someone_elses_account(client):
    response = client.post(
        '/api/transfers',
        headers=as_user(ONIKU_ID),
        json={'fromBankAccountNumber': MY_ACCOUNT, 'toBankAccountNumber': SAKANA_ACCOUNT, 'amount': 1},
    )
    assert response.status_code == 403


def test_sender_and_receiver_see_the_same_transfer_in_their_history(client):
    sent = client.post(
        '/api/transfers', headers=as_user(ONIKU_ID), json={'toBankAccountNumber': SAKANA_ACCOUNT, 'amount': 700}
    ).json()
    oniku = client.get('/api/history', headers=as_user(ONIKU_ID)).json()
    sakana = client.get('/api/history', headers=as_user(SAKANA_ID)).json()
    assert [(i['id'], i['direction']) for i in oniku] == [(sent['id'], 'out')]
    assert [(i['id'], i['direction']) for i in sakana] == [(sent['id'], 'in')]
    assert client.get('/api/history').json() == []


def test_header_with_multiple_accounts(client, db):
    add_account(db, '2000101', ONIKU_ID)
    accounts = client.get('/api/me', headers=as_user(ONIKU_ID)).json()['accounts']
    assert [a['accountNumber'] for a in accounts] == [ONIKU_ACCOUNT, '2000101']


def test_malformed_header_is_rejected(client):
    response = client.get('/api/me', headers=as_user('not-a-uuid'))
    assert response.status_code == 400


def test_unknown_user_is_not_found(client):
    response = client.get('/api/me', headers=as_user('00000000-0000-4000-8000-999999999999'))
    assert response.status_code == 404


def test_disabled_switch_ignores_header_and_hides_users(client, switch_disabled):
    assert client.get('/api/me', headers=as_user(ONIKU_ID)).json()['id'] == ME
    assert client.get('/api/users').status_code == 404
