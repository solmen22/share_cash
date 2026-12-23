from concurrent.futures import ThreadPoolExecutor

import psycopg
import pytest
from psycopg.rows import dict_row

from app.config import DEFAULT_CURRENT_USER_ID
from app.schemas import TransferRequest
from app.services.transfer import InsufficientBalanceError, transfer

ME = DEFAULT_CURRENT_USER_ID
MY_ACCOUNT = '1234567'
ONIKU_ID = '00000000-0000-4000-8000-000000000001'
ONIKU_ACCOUNT = '2000001'
SAKANA_ACCOUNT = '2000002'


def balance(db, account_number: str) -> int:
    row = db.execute(
        'SELECT balance FROM bank_account WHERE account_number = %s', (account_number,)
    ).fetchone()
    return row['balance']


def history_count(db) -> int:
    return db.execute('SELECT count(*) AS n FROM transaction_history').fetchone()['n']


def add_account(db, account_number: str, user_id: str, balance: int = 1000) -> None:
    db.execute(
        """
        INSERT INTO bank_account (account_number, user_id, branch_name, branch_code, balance)
        VALUES (%s, %s, '本店', '001', %s)
        """,
        (account_number, user_id, balance),
    )


# 自分の情報


def test_me_returns_user_and_single_account(client):
    response = client.get('/api/me')
    assert response.status_code == 200
    assert response.json() == {
        'id': ME,
        'name': 'サンプル',
        'iconUrl': '/icons/human1.png',
        'accounts': [
            {'accountNumber': MY_ACCOUNT, 'branchName': 'XX支店', 'branchCode': '123', 'balance': 5000}
        ],
    }


def test_me_returns_all_accounts_when_user_has_several(client, db):
    add_account(db, '1234568', ME)
    accounts = client.get('/api/me').json()['accounts']
    assert [a['accountNumber'] for a in accounts] == [MY_ACCOUNT, '1234568']


# 送金相手の一覧


def test_recipients_excludes_me_and_hides_balance(client):
    recipients = client.get('/api/recipients').json()
    assert len(recipients) == 18
    assert ME not in [r['id'] for r in recipients]
    first = recipients[0]
    assert first['name'] == 'オニク'
    assert first['accounts'] == [{'accountNumber': ONIKU_ACCOUNT, 'branchName': '本店', 'branchCode': '001'}]


def test_recipients_lists_every_account_of_a_user(client, db):
    add_account(db, '2000101', ONIKU_ID)
    oniku = next(r for r in client.get('/api/recipients').json() if r['id'] == ONIKU_ID)
    assert [a['accountNumber'] for a in oniku['accounts']] == [ONIKU_ACCOUNT, '2000101']


# 送金：成功する場合


def test_transfer_moves_money_and_records_history(client, db):
    response = client.post(
        '/api/transfers',
        json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 1000, 'message': 'ランチ代です！'},
    )
    assert response.status_code == 201
    body = response.json()
    assert body['fromBankAccountNumber'] == MY_ACCOUNT
    assert body['toBankAccountNumber'] == ONIKU_ACCOUNT
    assert body['amount'] == 1000
    assert body['message'] == 'ランチ代です！'
    assert body['completedAt'] is not None
    assert body['fromBalance'] == 4000

    assert balance(db, MY_ACCOUNT) == 4000
    assert balance(db, ONIKU_ACCOUNT) == 11000
    row = db.execute('SELECT * FROM transaction_history').fetchone()
    assert row['id'] is not None
    assert str(row['id']) == body['id']
    assert row['completed_at'] is not None


def test_transfer_whole_balance(client, db):
    response = client.post('/api/transfers', json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 5000})
    assert response.status_code == 201
    assert balance(db, MY_ACCOUNT) == 0


@pytest.mark.parametrize('payload_message', [None, '', 'omit'])
def test_empty_message_is_stored_as_null(client, db, payload_message):
    payload = {'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 100}
    if payload_message != 'omit':
        payload['message'] = payload_message
    response = client.post('/api/transfers', json=payload)
    assert response.status_code == 201
    assert response.json()['message'] is None
    assert db.execute('SELECT message FROM transaction_history').fetchone()['message'] is None


def test_message_of_50_characters_is_accepted(client):
    response = client.post(
        '/api/transfers', json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 1, 'message': 'あ' * 50}
    )
    assert response.status_code == 201


def test_from_account_can_be_specified_when_user_has_several(client, db):
    add_account(db, '1234568', ME, balance=3000)
    response = client.post(
        '/api/transfers',
        json={'fromBankAccountNumber': '1234568', 'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 3000},
    )
    assert response.status_code == 201
    assert balance(db, '1234568') == 0
    assert balance(db, MY_ACCOUNT) == 5000


def test_transfer_to_another_own_account(client, db):
    add_account(db, '1234568', ME, balance=0)
    response = client.post(
        '/api/transfers',
        json={'fromBankAccountNumber': MY_ACCOUNT, 'toBankAccountNumber': '1234568', 'amount': 500},
    )
    assert response.status_code == 201
    assert balance(db, '1234568') == 500


# 送金：失敗する場合。いずれも残高と履歴が変わらないことを確かめる


def assert_nothing_changed(db):
    assert balance(db, MY_ACCOUNT) == 5000
    assert balance(db, ONIKU_ACCOUNT) == 10000
    assert history_count(db) == 0


def test_transfer_over_balance_is_rejected(client, db):
    response = client.post('/api/transfers', json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 5001})
    assert response.status_code == 400
    assert response.json() == {
        'detail': {'code': 'INSUFFICIENT_BALANCE', 'message': '残高を超える金額は送金できません'}
    }
    assert_nothing_changed(db)


@pytest.mark.parametrize('amount', [0, -1, 1.5, '1000', True, 1_000_000_000, None])
def test_invalid_amount_is_rejected(client, db, amount):
    response = client.post('/api/transfers', json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': amount})
    assert response.status_code == 422
    assert_nothing_changed(db)


def test_message_over_50_characters_is_rejected(client, db):
    response = client.post(
        '/api/transfers', json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 1, 'message': 'あ' * 51}
    )
    assert response.status_code == 422
    assert_nothing_changed(db)


@pytest.mark.parametrize('account_number', ['123456', '12345678', 'abcdefg', '２０００００１'])
def test_malformed_account_number_is_rejected(client, db, account_number):
    response = client.post('/api/transfers', json={'toBankAccountNumber': account_number, 'amount': 1})
    assert response.status_code == 422
    assert_nothing_changed(db)


def test_unknown_recipient_account_is_rejected(client, db):
    response = client.post('/api/transfers', json={'toBankAccountNumber': '9999999', 'amount': 1})
    assert response.status_code == 404
    assert response.json()['detail']['code'] == 'ACCOUNT_NOT_FOUND'
    assert_nothing_changed(db)


def test_transfer_to_same_account_is_rejected(client, db):
    response = client.post('/api/transfers', json={'toBankAccountNumber': MY_ACCOUNT, 'amount': 1})
    assert response.status_code == 400
    assert response.json()['detail']['code'] == 'SAME_ACCOUNT'
    assert_nothing_changed(db)


def test_from_account_is_required_when_user_has_several(client, db):
    add_account(db, '1234568', ME)
    response = client.post('/api/transfers', json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 1})
    assert response.status_code == 400
    assert response.json()['detail']['code'] == 'ACCOUNT_SELECTION_REQUIRED'
    assert_nothing_changed(db)


def test_transfer_from_someone_elses_account_is_rejected(client, db):
    response = client.post(
        '/api/transfers',
        json={'fromBankAccountNumber': SAKANA_ACCOUNT, 'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 1},
    )
    assert response.status_code == 403
    assert response.json()['detail']['code'] == 'NOT_OWN_ACCOUNT'
    assert balance(db, SAKANA_ACCOUNT) == 10000
    assert_nothing_changed(db)


def test_db_rejects_negative_balance_and_empty_message(db):
    """API を通さずに書き込んだ場合も、DB の制約で止まることを確かめる"""
    with pytest.raises(psycopg.errors.CheckViolation):
        db.execute("UPDATE bank_account SET balance = -1 WHERE account_number = %s", (MY_ACCOUNT,))
    with pytest.raises(psycopg.errors.CheckViolation):
        db.execute(
            """INSERT INTO transaction_history (from_bank_account_number, to_bank_account_number, amount, message)
               VALUES (%s, %s, 1, '')""",
            (MY_ACCOUNT, ONIKU_ACCOUNT),
        )
    with pytest.raises(psycopg.errors.CheckViolation):
        add_account(db, '123456', ME)


# 請求履歴の制約。請求の API はまだないため、SQL で直接書き込んで確かめる


def insert_billing(db, from_user_id=ME, to_account=ONIKU_ACCOUNT, amount=1000, message=None, transaction_id=None):
    return db.execute(
        """
        INSERT INTO billing_history (from_user_id, to_bank_account_number, amount, message, transaction_history_id)
        VALUES (%s, %s, %s, %s, %s)
        RETURNING id, created_at, transaction_history_id
        """,
        (from_user_id, to_account, amount, message, transaction_id),
    ).fetchone()


def test_billing_can_be_created_unpaid_and_linked_to_a_transaction(client, db):
    bill = insert_billing(db)
    assert bill['created_at'] is not None
    assert bill['transaction_history_id'] is None

    paid = client.post('/api/transfers', json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 1000}).json()
    db.execute(
        'UPDATE billing_history SET transaction_history_id = %s WHERE id = %s', (paid['id'], bill['id'])
    )
    row = db.execute('SELECT transaction_history_id FROM billing_history WHERE id = %s', (bill['id'],)).fetchone()
    assert str(row['transaction_history_id']) == paid['id']


def test_one_transaction_cannot_pay_two_billings(client, db):
    paid = client.post('/api/transfers', json={'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 1000}).json()
    insert_billing(db, transaction_id=paid['id'])
    with pytest.raises(psycopg.errors.UniqueViolation):
        insert_billing(db, transaction_id=paid['id'])


def test_several_unpaid_billings_are_allowed(db):
    insert_billing(db)
    insert_billing(db)
    assert db.execute('SELECT count(*) AS n FROM billing_history').fetchone()['n'] == 2


@pytest.mark.parametrize(
    'kwargs, error',
    [
        ({'amount': 0}, psycopg.errors.CheckViolation),
        ({'message': ''}, psycopg.errors.CheckViolation),
        ({'message': 'あ' * 51}, psycopg.errors.StringDataRightTruncation),
        ({'to_account': '9999999'}, psycopg.errors.ForeignKeyViolation),
        ({'from_user_id': '00000000-0000-4000-8000-999999999999'}, psycopg.errors.ForeignKeyViolation),
        ({'transaction_id': '00000000-0000-4000-8000-999999999999'}, psycopg.errors.ForeignKeyViolation),
    ],
)
def test_billing_constraints(db, kwargs, error):
    with pytest.raises(error):
        insert_billing(db, **kwargs)


# 同時に送金した場合


def _transfer_in_new_connection(from_user: str, to_account: str, amount: int, from_account: str | None = None):
    from tests.conftest import TEST_DATABASE_URL

    request = TransferRequest(
        to_bank_account_number=to_account, from_bank_account_number=from_account, amount=amount
    )
    with psycopg.connect(TEST_DATABASE_URL, row_factory=dict_row) as conn:
        try:
            transfer(conn, from_user, request)
            return 'ok'
        except InsufficientBalanceError:
            return 'insufficient'


def test_concurrent_transfers_never_overdraw(db):
    """残高 5,000円から 1,000円の送金を10件同時に行うと、5件だけ成功する"""
    from uuid import UUID

    with ThreadPoolExecutor(max_workers=10) as pool:
        results = list(pool.map(lambda _: _transfer_in_new_connection(UUID(ME), ONIKU_ACCOUNT, 1000), range(10)))
    assert results.count('ok') == 5
    assert results.count('insufficient') == 5
    assert balance(db, MY_ACCOUNT) == 0
    assert balance(db, ONIKU_ACCOUNT) == 15000
    assert history_count(db) == 5


def test_mutual_transfers_do_not_deadlock(db):
    """A から B と B から A の送金を同時に繰り返しても、止まらずにすべて成功する"""
    from uuid import UUID

    def run(i: int) -> str:
        if i % 2 == 0:
            return _transfer_in_new_connection(UUID(ME), ONIKU_ACCOUNT, 1)
        return _transfer_in_new_connection(UUID(ONIKU_ID), MY_ACCOUNT, 1)

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(run, range(40)))
    assert results == ['ok'] * 40
    assert balance(db, MY_ACCOUNT) == 5000
    assert balance(db, ONIKU_ACCOUNT) == 10000


# 請求


def billing_count(db) -> int:
    return db.execute('SELECT count(*) AS n FROM billing_history').fetchone()['n']


def test_billing_is_recorded_without_moving_money(client, db):
    response = client.post(
        '/api/billings',
        json={'fromUserId': ONIKU_ID, 'toBankAccountNumber': MY_ACCOUNT, 'amount': 99, 'message': ''},
    )
    assert response.status_code == 201
    body = response.json()
    assert body['fromUserId'] == ONIKU_ID
    assert body['toBankAccountNumber'] == MY_ACCOUNT
    assert body['amount'] == 99
    assert body['message'] is None
    assert body['createdAt']
    row = db.execute('SELECT * FROM billing_history').fetchone()
    assert str(row['id']) == body['id']
    assert row['transaction_history_id'] is None
    assert balance(db, MY_ACCOUNT) == 5000
    assert balance(db, ONIKU_ACCOUNT) == 10000
    assert history_count(db) == 0


def test_billing_can_exceed_own_balance_and_omit_account(client):
    response = client.post('/api/billings', json={'fromUserId': ONIKU_ID, 'amount': 999_999_999})
    assert response.status_code == 201
    assert response.json()['toBankAccountNumber'] == MY_ACCOUNT


@pytest.mark.parametrize(
    'body, status, code',
    [
        ({'fromUserId': ME, 'amount': 1}, 400, 'SELF_BILLING'),
        ({'fromUserId': '00000000-0000-4000-8000-999999999999', 'amount': 1}, 404, 'PAYER_NOT_FOUND'),
        ({'fromUserId': ONIKU_ID, 'toBankAccountNumber': ONIKU_ACCOUNT, 'amount': 1}, 403, 'NOT_OWN_ACCOUNT'),
        ({'fromUserId': ONIKU_ID, 'toBankAccountNumber': '9999999', 'amount': 1}, 404, 'ACCOUNT_NOT_FOUND'),
    ],
)
def test_billing_rejected(client, db, body, status, code):
    response = client.post('/api/billings', json=body)
    assert response.status_code == status
    assert response.json()['detail']['code'] == code
    assert billing_count(db) == 0


def test_billing_requires_account_selection_when_several(client, db):
    add_account(db, '1234568', ME)
    response = client.post('/api/billings', json={'fromUserId': ONIKU_ID, 'amount': 1})
    assert response.status_code == 400
    assert response.json()['detail']['code'] == 'ACCOUNT_SELECTION_REQUIRED'


@pytest.mark.parametrize('extra', [{'amount': 0}, {'amount': '1'}, {'amount': 1, 'message': 'あ' * 51}])
def test_billing_invalid_input(client, db, extra):
    response = client.post('/api/billings', json={'fromUserId': ONIKU_ID, **extra})
    assert response.status_code == 422
    assert billing_count(db) == 0
