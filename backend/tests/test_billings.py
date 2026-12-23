from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from uuid import UUID

import psycopg
import pytest
from psycopg.rows import dict_row

from app.schemas import BillingPaymentRequest
from app.services.billing import BillingAlreadyDeniedError, BillingAlreadyPaidError, deny_billing, pay_billing
from tests.conftest import TEST_DATABASE_URL
from tests.test_api import (
    ME,
    MY_ACCOUNT,
    ONIKU_ACCOUNT,
    ONIKU_ID,
    SAKANA_ACCOUNT,
    add_account,
    balance,
    history_count,
    insert_billing,
)

# このファイルのテストで使う、「サンプル」さん宛ての未払いの請求
# （画面確認用の db/init/03_sample_history.sql と同じ2件。テスト用の DB には 03 を入れないため、ここで入れる）
ONIKU_BILLING = '00000000-0000-4000-9000-000000000001'
SAKANA_BILLING = '00000000-0000-4000-9000-000000000002'


@pytest.fixture(autouse=True)
def billings_to_me(db):
    db.execute(
        """
        INSERT INTO billing_history (id, from_user_id, to_bank_account_number, amount, message, created_at) VALUES
          (%s, %s, %s, 5000, '忘年会代です', '2026-12-22 00:05:00+09'),
          (%s, %s, %s, 2000, NULL, '2026-12-20 18:30:00+09')
        """,
        (ONIKU_BILLING, ME, ONIKU_ACCOUNT, SAKANA_BILLING, ME, SAKANA_ACCOUNT),
    )


def pay(client, billing_id=ONIKU_BILLING, **body):
    return client.post(f'/api/billings/{billing_id}/payment', json=body)


def deny(client, billing_id=ONIKU_BILLING):
    return client.post(f'/api/billings/{billing_id}/denial')


def transaction_id_of(db, billing_id: str):
    return db.execute(
        'SELECT transaction_history_id FROM billing_history WHERE id = %s', (billing_id,)
    ).fetchone()['transaction_history_id']


def assert_unpaid_and_nothing_moved(db, billing_id=ONIKU_BILLING):
    assert balance(db, MY_ACCOUNT) == 5000
    assert balance(db, ONIKU_ACCOUNT) == 10000
    assert history_count(db) == 0
    assert transaction_id_of(db, billing_id) is None


def test_billings_are_listed_newest_first(client):
    response = client.get('/api/billings')
    assert response.status_code == 200
    billings = response.json()
    assert [b['id'] for b in billings] == [ONIKU_BILLING, SAKANA_BILLING]
    assert billings[0]['amount'] == 5000
    assert billings[0]['message'] == '忘年会代です'
    assert billings[0]['requester'] == {'id': ONIKU_ID, 'name': 'オニク', 'iconUrl': '/icons/human1.png'}
    assert billings[0]['toAccount'] == {
        'accountNumber': ONIKU_ACCOUNT,
        'branchName': '本店',
        'branchCode': '001',
    }
    assert billings[1]['message'] is None


def test_elapsed_days_count_full_24_hour_periods(client, db):
    db.execute(
        """
        UPDATE billing_history SET created_at = now() - CASE
            WHEN id = %s THEN interval '167 hours 59 minutes'
            ELSE interval '168 hours'
        END
        """,
        (ONIKU_BILLING,),
    )
    assert [b['elapsedDays'] for b in client.get('/api/billings').json()] == [6, 7]


def test_billings_exclude_requests_to_other_people(client, db):
    insert_billing(db, from_user_id=ONIKU_ID, to_account=MY_ACCOUNT)
    assert len(client.get('/api/billings').json()) == 2


def test_payment_moves_money_and_marks_billing_paid(client, db):
    response = pay(client, fromBankAccountNumber=MY_ACCOUNT, message='あざす。')
    assert response.status_code == 201
    result = response.json()
    assert result['fromBankAccountNumber'] == MY_ACCOUNT
    assert result['toBankAccountNumber'] == ONIKU_ACCOUNT
    assert result['amount'] == 5000
    assert result['message'] == 'あざす。'
    assert result['fromBalance'] == 0
    assert balance(db, MY_ACCOUNT) == 0
    assert balance(db, ONIKU_ACCOUNT) == 15000
    assert str(transaction_id_of(db, ONIKU_BILLING)) == result['id']
    # 請求のメッセージは、支払いのメッセージで上書きされない
    row = db.execute('SELECT message FROM billing_history WHERE id = %s', (ONIKU_BILLING,)).fetchone()
    assert row['message'] == '忘年会代です'
    assert [b['id'] for b in client.get('/api/billings').json()] == [SAKANA_BILLING]


def test_deny_records_time_without_moving_money_and_prevents_payment(client, db):
    response = deny(client)
    assert response.status_code == 200
    assert response.json()['id'] == ONIKU_BILLING
    denied_at = datetime.fromisoformat(response.json()['deniedAt'].replace('Z', '+00:00'))
    assert [b['id'] for b in client.get('/api/billings').json()] == [SAKANA_BILLING]
    for result in (deny(client), pay(client)):
        assert result.status_code == 409
        assert result.json()['detail']['code'] == 'BILLING_ALREADY_DENIED'
    row = db.execute('SELECT denied_at FROM billing_history WHERE id = %s', (ONIKU_BILLING,)).fetchone()
    assert row['denied_at'] == denied_at
    assert_unpaid_and_nothing_moved(db)


def test_cannot_deny_others_or_paid_billing(client, db):
    other = insert_billing(db, from_user_id=ONIKU_ID, to_account=MY_ACCOUNT)
    assert deny(client, other['id']).status_code == 404
    assert pay(client).status_code == 201
    result = deny(client)
    assert result.status_code == 409
    assert result.json()['detail']['code'] == 'BILLING_ALREADY_PAID'
    assert db.execute('SELECT count(denied_at) AS n FROM billing_history').fetchone()['n'] == 0
    with pytest.raises(psycopg.errors.CheckViolation):
        db.execute('UPDATE billing_history SET denied_at = now() WHERE id = %s', (ONIKU_BILLING,))


def test_payment_and_denial_cannot_both_succeed(db):
    def run(action):
        with psycopg.connect(TEST_DATABASE_URL, row_factory=dict_row) as conn:
            try:
                if action == 'pay':
                    pay_billing(conn, UUID(ME), UUID(ONIKU_BILLING), BillingPaymentRequest())
                else:
                    deny_billing(conn, UUID(ME), UUID(ONIKU_BILLING))
                return action
            except (BillingAlreadyPaidError, BillingAlreadyDeniedError):
                return None

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(run, ['deny', 'pay']))
    assert results.count(None) == 1
    row = db.execute('SELECT * FROM billing_history WHERE id = %s', (ONIKU_BILLING,)).fetchone()
    assert (row['denied_at'] is not None) == ('deny' in results)
    assert (row['transaction_history_id'] is not None) == ('pay' in results)
    assert history_count(db) == results.count('pay')


def test_paying_twice_is_rejected(client, db):
    assert pay(client, SAKANA_BILLING).status_code == 201
    response = pay(client, SAKANA_BILLING)
    assert response.status_code == 409
    assert response.json()['detail']['code'] == 'BILLING_ALREADY_PAID'
    assert balance(db, MY_ACCOUNT) == 3000
    assert balance(db, SAKANA_ACCOUNT) == 12000
    assert history_count(db) == 1


def test_payment_over_balance_is_rejected(client, db):
    bill = insert_billing(db, amount=5001)
    response = pay(client, bill['id'])
    assert response.status_code == 400
    assert response.json()['detail']['code'] == 'INSUFFICIENT_BALANCE'
    assert_unpaid_and_nothing_moved(db, bill['id'])


def test_amount_and_recipient_in_the_request_are_ignored(client):
    """画面から別の金額や送金先を送られても、請求の内容で支払う"""
    result = pay(client, amount=1, toBankAccountNumber=SAKANA_ACCOUNT).json()
    assert result['amount'] == 5000
    assert result['toBankAccountNumber'] == ONIKU_ACCOUNT


def test_paying_someone_elses_billing_is_rejected(client, db):
    bill = insert_billing(db, from_user_id=ONIKU_ID, to_account=SAKANA_ACCOUNT)
    response = pay(client, bill['id'])
    assert response.status_code == 404
    assert response.json()['detail']['code'] == 'BILLING_NOT_FOUND'
    assert_unpaid_and_nothing_moved(db, bill['id'])


@pytest.mark.parametrize(
    'billing_id, status', [('00000000-0000-4000-9000-999999999999', 404), ('abc', 422)]
)
def test_unknown_billing_is_rejected(client, billing_id, status):
    assert pay(client, billing_id).status_code == status


def test_message_over_50_characters_is_rejected(client, db):
    assert pay(client, message='あ' * 51).status_code == 422
    assert_unpaid_and_nothing_moved(db)


def test_from_account_is_required_when_user_has_several(client, db):
    add_account(db, '1234568', ME, balance=6000)
    response = pay(client)
    assert response.status_code == 400
    assert response.json()['detail']['code'] == 'ACCOUNT_SELECTION_REQUIRED'
    assert_unpaid_and_nothing_moved(db)
    assert pay(client, fromBankAccountNumber='1234568').json()['fromBalance'] == 1000


def test_paying_from_someone_elses_account_is_rejected(client, db):
    response = pay(client, fromBankAccountNumber=SAKANA_ACCOUNT)
    assert response.status_code == 403
    assert_unpaid_and_nothing_moved(db)


def test_concurrent_payments_of_one_billing_pay_only_once(db):
    """残高が何回分もある状態で同じ請求を10件同時に支払っても、1件だけ成功する"""
    db.execute('UPDATE bank_account SET balance = 100000 WHERE account_number = %s', (MY_ACCOUNT,))

    def run(_: int) -> str:
        with psycopg.connect(TEST_DATABASE_URL, row_factory=dict_row) as conn:
            try:
                pay_billing(conn, UUID(ME), UUID(ONIKU_BILLING), BillingPaymentRequest())
                return 'ok'
            except BillingAlreadyPaidError:
                return 'already paid'

    with ThreadPoolExecutor(max_workers=10) as pool:
        results = list(pool.map(run, range(10)))
    assert results.count('ok') == 1
    assert results.count('already paid') == 9
    assert balance(db, MY_ACCOUNT) == 95000
    assert history_count(db) == 1
