from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn, get_current_user_id
from ..schemas import BillingRequest, BillingResponse, ErrorResponse
from ..services.billing import create_billing

router = APIRouter()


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
