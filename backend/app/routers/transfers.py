from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn, get_current_user_id
from ..schemas import ErrorResponse, TransferRequest, TransferResponse
from ..services.transfer import transfer

router = APIRouter()


@router.post(
    '/transfers',
    response_model=TransferResponse,
    status_code=201,
    summary='送金',
    responses={
        400: {'model': ErrorResponse, 'description': '残高不足、同じ口座への送金、送金元の口座の選択が必要'},
        403: {'model': ErrorResponse, 'description': '自分の口座以外からの送金'},
        404: {'model': ErrorResponse, 'description': '口座が見つからない'},
    },
)
def create_transfer(
    request: TransferRequest,
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> TransferResponse:
    return TransferResponse(**transfer(conn, user_id, request))
