"""GET /api/history のテスト。履歴は空の状態から、送金の API と SQL で作る"""

import pytest

from tests.test_api import ME, MY_ACCOUNT, ONIKU_ACCOUNT, ONIKU_ID, add_account

SAKANA_ID = '00000000-0000-4000-8000-000000000002'
SAKANA_ACCOUNT = '2000002'
SATO_ID = '00000000-0000-4000-8000-000000000003'
SATO_ACCOUNT = '2000003'
TANAKA_ACCOUNT = '2000004'


def send(client, to_account: str, amount: int, message: str | None = None, from_account: str = MY_ACCOUNT) -> dict:
    response = client.post(
        '/api/transfers',
        json={'fromBankAccountNumber': from_account, 'toBankAccountNumber': to_account, 'amount': amount, 'message': message},
    )
    assert response.status_code == 201, response.text
    return response.json()


def send_as(db, from_account: str, to_account: str, amount: int, message: str | None = None) -> str:
    """自分以外のユーザーの送金を SQL で記録する（API は自分の口座からしか送金できないため）"""
    return str(
        db.execute(
            """INSERT INTO transaction_history (from_bank_account_number, to_bank_account_number, amount, message)
               VALUES (%s, %s, %s, %s) RETURNING id""",
            (from_account, to_account, amount, message),
        ).fetchone()['id']
    )


def bill(db, payer_user_id: str, to_account: str, amount: int, message: str | None = None, paid_by: str | None = None) -> str:
    return str(
        db.execute(
            """INSERT INTO billing_history (from_user_id, to_bank_account_number, amount, message, transaction_history_id)
               VALUES (%s, %s, %s, %s, %s) RETURNING id""",
            (payer_user_id, to_account, amount, message, paid_by),
        ).fetchone()['id']
    )


def history(client, **params) -> list[dict]:
    response = client.get('/api/history', params=params)
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture
def records(client, db) -> dict[str, str]:
    """4種類の履歴を古い順に1件以上ずつ作る"""
    ids = {}
    ids['sent'] = send(client, ONIKU_ACCOUNT, 1000, 'ランチ代')['id']
    ids['received'] = send_as(db, SAKANA_ACCOUNT, MY_ACCOUNT, 3000, '立て替え')
    # 自分が佐藤さんに請求し、佐藤さんが支払った
    paid_to_me = send_as(db, SATO_ACCOUNT, MY_ACCOUNT, 500, '飲み会代')
    ids['paid_to_me'] = paid_to_me
    ids['billing_out_paid'] = bill(db, SATO_ID, MY_ACCOUNT, 500, '飲み会代', paid_by=paid_to_me)
    # 自分がサカナさんに請求し、まだ支払われていない
    ids['billing_out_pending'] = bill(db, SAKANA_ID, MY_ACCOUNT, 2000)
    # オニクさんが自分に請求し、自分が支払った
    paid_by_me = send(client, ONIKU_ACCOUNT, 300, 'タクシー代')['id']
    ids['paid_by_me'] = paid_by_me
    ids['billing_in_paid'] = bill(db, ME, ONIKU_ACCOUNT, 300, 'タクシー代', paid_by=paid_by_me)
    # 田中さんが自分に請求し、まだ支払っていない
    ids['billing_in_pending'] = bill(db, ME, TANAKA_ACCOUNT, 900, 'お土産代')
    return ids


def by_id(items: list[dict]) -> dict[str, dict]:
    return {item['id']: item for item in items}


def test_denied_billing_history_for_both_users(client, db, records):
    billing_id = bill(db, ME, ONIKU_ACCOUNT, 900)
    response = client.post(f'/api/billings/{billing_id}/denial')
    denied_at = response.json()['deniedAt']
    assert by_id(history(client))[billing_id]['deniedAt'] == denied_at
    for kind in ('all', 'billing'):
        items = history(client, type=kind, status='denied')
        assert [item['id'] for item in items] == [billing_id]
        assert items[0]['direction'] == 'in'
        assert items[0]['completedAt'] is None and items[0]['isCompleted'] is False
        for status in ('pending', 'completed'):
            assert billing_id not in by_id(history(client, type=kind, status=status))
    other = client.get('/api/history?status=denied', headers={'X-User-Id': ONIKU_ID}).json()
    assert len(other) == 1 and other[0]['direction'] == 'out'
    assert other[0]['deniedAt'] == denied_at
    assert other[0]['counterpart']['id'] == ME


def test_history_is_empty_without_records(client):
    assert history(client) == []


def test_all_returns_every_kind_newest_first(client, records):
    items = history(client)
    assert len(items) == 8
    dates = [item['deniedAt'] or item['completedAt'] or item['occurredAt'] for item in items]
    assert dates == sorted(dates, reverse=True)
    kinds = {(i['type'], i['direction']) for i in items}
    assert kinds == {('transfer', 'out'), ('transfer', 'in'), ('billing', 'out'), ('billing', 'in')}


@pytest.mark.parametrize('action, status', [('payment', 'completed'), ('denial', 'denied')])
def test_billing_order_uses_action_time_but_keeps_request_time(client, db, action, status):
    # 古い請求を最後に処理し、請求日時と処理日時の順序が逆になるようにする
    older = bill(db, ME, ONIKU_ACCOUNT, 100)
    newer = bill(db, ME, SAKANA_ACCOUNT, 200)
    db.execute("UPDATE billing_history SET created_at = now() - interval '7 days' WHERE id = %s", (older,))
    original = by_id(history(client))[older]['occurredAt']

    def finish(billing_id):
        body = {'json': {}} if action == 'payment' else {}
        response = client.post(f'/api/billings/{billing_id}/{action}', **body)
        assert response.is_success, response.text

    finish(newer)
    pending = bill(db, ME, TANAKA_ACCOUNT, 300)
    finish(older)

    items = history(client)
    assert [i['id'] for i in items if i['type'] == 'billing'] == [older, pending, newer]
    assert by_id(items)[older]['occurredAt'] == original
    assert [i['id'] for i in history(client, type='billing', status=status)] == [older, newer]


def test_sent_transfer_fields(client, records):
    item = by_id(history(client))[records['sent']]
    assert item['type'] == 'transfer' and item['direction'] == 'out'
    assert item['amount'] == 1000 and item['message'] == 'ランチ代'
    assert item['isCompleted'] is True and item['completedAt'] == item['occurredAt']
    assert item['counterpart'] == {'id': ONIKU_ID, 'name': 'オニク', 'iconUrl': '/icons/human1.png'}
    assert item['counterpartAccount'] == {'accountNumber': ONIKU_ACCOUNT, 'branchName': '本店', 'branchCode': '001'}
    assert item['myAccount']['accountNumber'] == MY_ACCOUNT
    assert item['billingId'] is None


def test_received_transfer_fields(client, records):
    item = by_id(history(client))[records['received']]
    assert item['direction'] == 'in'
    assert item['counterpart']['id'] == SAKANA_ID
    assert item['counterpartAccount']['accountNumber'] == SAKANA_ACCOUNT
    assert item['myAccount']['accountNumber'] == MY_ACCOUNT


def test_billing_i_sent_shows_payer_and_paid_account(client, records):
    items = by_id(history(client))
    paid = items[records['billing_out_paid']]
    assert paid['type'] == 'billing' and paid['direction'] == 'out'
    assert paid['isCompleted'] is True and paid['completedAt'] is not None
    assert paid['counterpart']['id'] == SATO_ID
    # 支払いに使われた相手の口座と、受け取った自分の口座
    assert paid['counterpartAccount']['accountNumber'] == SATO_ACCOUNT
    assert paid['myAccount']['accountNumber'] == MY_ACCOUNT

    pending = items[records['billing_out_pending']]
    assert pending['isCompleted'] is False and pending['completedAt'] is None
    assert pending['counterpart']['id'] == SAKANA_ID
    assert pending['counterpartAccount'] is None
    assert pending['myAccount']['accountNumber'] == MY_ACCOUNT
    assert pending['message'] is None


def test_billing_i_received_shows_requester_account(client, records):
    items = by_id(history(client))
    paid = items[records['billing_in_paid']]
    assert paid['direction'] == 'in' and paid['isCompleted'] is True
    assert paid['counterpart']['id'] == ONIKU_ID
    assert paid['counterpartAccount']['accountNumber'] == ONIKU_ACCOUNT
    # 自分が支払いに使った口座
    assert paid['myAccount']['accountNumber'] == MY_ACCOUNT

    pending = items[records['billing_in_pending']]
    assert pending['isCompleted'] is False
    assert pending['counterpartAccount']['accountNumber'] == TANAKA_ACCOUNT
    assert pending['myAccount'] is None


def test_transfer_that_pays_a_billing_has_billing_id(client, records):
    items = by_id(history(client))
    assert items[records['paid_to_me']]['billingId'] == records['billing_out_paid']
    assert items[records['paid_by_me']]['billingId'] == records['billing_in_paid']


@pytest.mark.parametrize(
    'params, expected',
    [
        ({'type': 'sent'}, {'sent', 'paid_by_me'}),
        ({'type': 'received'}, {'received', 'paid_to_me'}),
        ({'type': 'billing'}, {'billing_out_paid', 'billing_out_pending', 'billing_in_paid', 'billing_in_pending'}),
        ({'type': 'billing', 'status': 'completed'}, {'billing_out_paid', 'billing_in_paid'}),
        ({'type': 'billing', 'status': 'pending'}, {'billing_out_pending', 'billing_in_pending'}),
        # すべてのときも、状態の絞り込みは請求の行だけにかかり、送金と受け取りは残る
        ({'type': 'all', 'status': 'pending'}, {'sent', 'received', 'paid_to_me', 'paid_by_me', 'billing_out_pending', 'billing_in_pending'}),
        ({'type': 'all', 'status': 'completed'}, {'sent', 'received', 'paid_to_me', 'paid_by_me', 'billing_out_paid', 'billing_in_paid'}),
        # 送金のときは状態を指定しても結果が変わらない
        ({'type': 'sent', 'status': 'pending'}, {'sent', 'paid_by_me'}),
    ],
)
def test_filters(client, records, params, expected):
    names = {v: k for k, v in records.items()}
    items = history(client, **params)
    assert {names[i['id']] for i in items} == expected


@pytest.mark.parametrize('params', [{'type': 'transfer'}, {'status': 'paid'}])
def test_invalid_filter_is_rejected(client, params):
    assert client.get('/api/history', params=params).status_code == 422


def test_other_users_records_are_excluded(client, db):
    send_as(db, SAKANA_ACCOUNT, ONIKU_ACCOUNT, 100)
    bill(db, SAKANA_ID, ONIKU_ACCOUNT, 100)
    assert history(client) == []


def test_transfer_between_own_accounts_appears_as_sent_and_received(client, db):
    add_account(db, '1234568', ME, balance=0)
    sent = send(client, '1234568', 100)
    items = [i for i in history(client) if i['id'] == sent['id']]
    assert {i['direction'] for i in items} == {'out', 'in'}


def test_multiple_accounts_show_which_account_was_used(client, db):
    add_account(db, '1234568', ME, balance=1000)
    sent = send(client, ONIKU_ACCOUNT, 100, from_account='1234568')
    received_id = send_as(db, SAKANA_ACCOUNT, '1234568', 50)
    items = by_id(history(client))
    assert items[sent['id']]['myAccount']['accountNumber'] == '1234568'
    assert items[received_id]['myAccount']['accountNumber'] == '1234568'
