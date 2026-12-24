from tests.test_api import ME, MY_ACCOUNT, ONIKU_ACCOUNT, ONIKU_ID, balance, history_count


def create(client, **body):
    return client.post('/api/payment-links', json={'amount': 500, **body})


def count(db) -> int:
    return db.execute('SELECT count(*) AS n FROM payment_link_transaction').fetchone()['n']


def expire(db, link_id: str) -> None:
    db.execute(
        "UPDATE payment_link_transaction SET created_at = now() - interval '1 day 1 second' WHERE id = %s",
        (link_id,),
    )


def test_create_and_read(client, client_as, db):
    response = create(client, message='')
    assert response.status_code == 201
    link = response.json()
    assert link['isOwn'] is True and link['isPaid'] is False and link['message'] is None
    other = client_as(ONIKU_ID).get(f"/api/payment-links/{link['id']}").json()
    assert other['isOwn'] is False and other['requester']['id'] == ME
    assert balance(db, MY_ACCOUNT) == 5000


def test_zero_amount_is_rejected(client, db):
    assert create(client, amount=0).status_code == 422
    assert count(db) == 0


def test_login_is_required(anonymous_client):
    assert anonymous_client.get('/api/payment-links/00000000-0000-4000-8000-000000000001').status_code == 401


def test_pay_once_and_history(client, client_as, db):
    link_id = create(client).json()['id']
    payer = client_as(ONIKU_ID)
    assert client.post(f'/api/payment-links/{link_id}/payment', json={}).json()['detail']['code'] == 'SELF_PAYMENT'
    assert payer.post(f'/api/payment-links/{link_id}/payment', json={}).status_code == 201
    assert payer.post(f'/api/payment-links/{link_id}/payment', json={}).status_code == 409
    assert balance(db, MY_ACCOUNT) == 5500 and balance(db, ONIKU_ACCOUNT) == 9500
    assert history_count(db) == 1
    assert client.delete(f'/api/payment-links/{link_id}').status_code == 409

    mine = client.get('/api/history?type=billing').json()
    assert [(i['direction'], i['isCompleted'], i['counterpart']['id'], i['linkId']) for i in mine] == [
        ('out', True, ONIKU_ID, link_id)
    ]
    theirs = payer.get('/api/history').json()
    assert {(i['type'], i['direction']) for i in theirs} == {('billing', 'in'), ('transfer', 'out')}
    assert all((i['linkId'] or i['billingId']) == link_id for i in theirs)


def test_unpaid_link_appears_only_in_owner_history(client, client_as):
    link_id = create(client).json()['id']
    [item] = client.get('/api/history?type=billing&status=pending').json()
    assert item['linkId'] == link_id and item['counterpart'] is None
    assert client_as(ONIKU_ID).get('/api/history').json() == []


def test_cancel(client, client_as, db):
    link_id = create(client).json()['id']
    assert client_as(ONIKU_ID).delete(f'/api/payment-links/{link_id}').status_code == 404
    assert client.delete(f'/api/payment-links/{link_id}').status_code == 204
    assert client.get(f'/api/payment-links/{link_id}').status_code == 404
    assert count(db) == 0


def test_expired_link_cannot_be_used(client, client_as, db):
    link_id = create(client).json()['id']
    expire(db, link_id)
    payer = client_as(ONIKU_ID)
    assert payer.get(f'/api/payment-links/{link_id}').status_code == 404
    assert payer.post(f'/api/payment-links/{link_id}/payment', json={}).status_code == 404
    assert client.get('/api/history').json() == []
    assert history_count(db) == 0


def test_cleanup_deletes_only_expired_unpaid_links(client, client_as, db):
    from app.services.payment_link import delete_expired_links

    paid = create(client).json()['id']
    client_as(ONIKU_ID).post(f'/api/payment-links/{paid}/payment', json={})
    old, fresh = create(client).json()['id'], create(client).json()['id']
    expire(db, paid)
    expire(db, old)
    delete_expired_links(db)
    ids = {str(r['id']) for r in db.execute('SELECT id FROM payment_link_transaction').fetchall()}
    assert ids == {paid, fresh}
