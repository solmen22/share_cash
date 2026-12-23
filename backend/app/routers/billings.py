from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn, get_current_user_id
from ..schemas import Billing, BillingPaymentRequest, ErrorResponse, TransferResponse
from ..services.billing import list_unpaid_billings, pay_billing

router = APIRouter()


@router.get('/billings', response_model=list[Billing], summary='自分宛ての未払いの請求の一覧')
def read_billings(
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> list[Billing]:
    return [Billing(**billing) for billing in list_unpaid_billings(conn, user_id)]


@router.post(
    '/billings/{billing_id}/payment',
    response_model=TransferResponse,
    status_code=201,
    summary='請求の支払い',
    responses={
        400: {'model': ErrorResponse, 'description': '残高不足、送金元の口座の選択が必要'},
        403: {'model': ErrorResponse, 'description': '自分の口座以外からの支払い'},
        404: {'model': ErrorResponse, 'description': '自分宛ての請求または口座が見つからない'},
        409: {'model': ErrorResponse, 'description': '支払済みの請求'},
    },
)
def create_billing_payment(
    billing_id: UUID,
    request: BillingPaymentRequest,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> TransferResponse:
    return TransferResponse(**pay_billing(conn, user_id, billing_id, request))
