from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn, get_current_user_id
from ..schemas import (
    Billing,
    BillingDenialResponse,
    BillingPaymentRequest,
    BillingRequest,
    BillingResponse,
    ErrorResponse,
    TransferResponse,
)
from ..services.billing import create_billing, deny_billing, list_unpaid_billings, pay_billing

router = APIRouter()

# ---- 請求の作成（KITAMURA さん）


@router.post(
    '/billings',
    response_model=BillingResponse,
    status_code=201,
    summary='請求',
    responses={
        400: {'model': ErrorResponse, 'description': '自分への請求、受け取る口座の選択が必要'},
        403: {'model': ErrorResponse, 'description': '自分の口座以外での受け取り'},
        404: {'model': ErrorResponse, 'description': '口座または請求先が見つからない'},
    },
)
def post_billing(
    request: BillingRequest,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> BillingResponse:
    return BillingResponse(**create_billing(conn, user_id, request))


# ---- 自分宛ての請求の一覧と支払い（Tanaka さん）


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
        409: {'model': ErrorResponse, 'description': '支払済みまたは取消済みの請求'},
    },
)
def create_billing_payment(
    billing_id: UUID,
    request: BillingPaymentRequest,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> TransferResponse:
    return TransferResponse(**pay_billing(conn, user_id, billing_id, request))


@router.post(
    '/billings/{billing_id}/denial',
    response_model=BillingDenialResponse,
    summary='自分宛ての未払い請求をことわる',
    responses={
        404: {'model': ErrorResponse, 'description': '自分宛ての請求が見つからない'},
        409: {'model': ErrorResponse, 'description': '支払済みまたは取消済みの請求'},
    },
)
def post_billing_denial(
    billing_id: UUID,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> BillingDenialResponse:
    return BillingDenialResponse(**deny_billing(conn, user_id, billing_id))
