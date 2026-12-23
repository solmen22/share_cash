from uuid import UUID

from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from ..db import get_conn, get_current_user_id
from ..schemas import BillingPaymentRequest, ErrorResponse, PaymentLink, PaymentLinkRequest, TransferResponse
from ..services.payment_link import cancel_link, create_link, get_link, pay_link

router = APIRouter()

ERRORS = {
    404: {'model': ErrorResponse, 'description': 'リンクが使えない（存在しない、期限切れ、取り消し済み）'},
    409: {'model': ErrorResponse, 'description': '支払済みのリンク'},
}


@router.post('/payment-links', response_model=PaymentLink, status_code=201, summary='請求リンクの発行')
def post_payment_link(
    request: PaymentLinkRequest,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> PaymentLink:
    return PaymentLink(**create_link(conn, user_id, request))


@router.get('/payment-links/{link_id}', response_model=PaymentLink, summary='請求リンクの内容', responses=ERRORS)
def read_payment_link(
    link_id: UUID,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> PaymentLink:
    return PaymentLink(**get_link(conn, user_id, link_id))


@router.delete('/payment-links/{link_id}', status_code=204, summary='請求リンクの取り消し', responses=ERRORS)
def delete_payment_link(
    link_id: UUID,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> Response:
    cancel_link(conn, user_id, link_id)
    return Response(status_code=204)


@router.post(
    '/payment-links/{link_id}/payment',
    response_model=TransferResponse,
    status_code=201,
    summary='請求リンクの支払い',
    responses=ERRORS,
)
def post_payment_link_payment(
    link_id: UUID,
    request: BillingPaymentRequest,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> TransferResponse:
    return TransferResponse(**pay_link(conn, user_id, link_id, request))
