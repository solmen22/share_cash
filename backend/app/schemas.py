from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

MESSAGE_MAX_LENGTH = 50
# 画面の送金額の入力欄は9桁まで
AMOUNT_MAX = 999_999_999

AccountNumber = Annotated[str, Field(pattern=r'^[0-9]{7}$', examples=['2000001'])]


class CamelModel(BaseModel):
    """JSON の項目名を画面の TypeScript に合わせて accountNumber のような形にする"""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class OwnAccount(CamelModel):
    account_number: str
    branch_name: str
    branch_code: str
    balance: int


class Me(CamelModel):
    id: UUID
    name: str
    icon_url: str
    # 口座が1つの場合は要素が1つの配列になる
    accounts: list[OwnAccount]


class RecipientAccount(CamelModel):
    """送金相手の口座。残高は返さない"""

    account_number: str
    branch_name: str
    branch_code: str


class Recipient(CamelModel):
    id: UUID
    name: str
    icon_url: str
    # 口座が1つの相手は要素が1つになるため、画面は口座を選ばせずにその口座番号で送金できる
    accounts: list[RecipientAccount]


class TransferRequest(CamelModel):
    to_bank_account_number: AccountNumber
    # 自分の口座が1つの場合は省略できる。複数ある場合は必須
    from_bank_account_number: AccountNumber | None = None
    amount: int = Field(strict=True, gt=0, le=AMOUNT_MAX)
    message: str | None = Field(default=None, max_length=MESSAGE_MAX_LENGTH)

    @field_validator('message', mode='before')
    @classmethod
    def empty_message_to_none(cls, value: object) -> object:
        # 画面はメッセージが空欄のとき空文字を送るため、DB には NULL で保存する
        return None if value == '' else value


class TransferResponse(CamelModel):
    id: UUID
    from_bank_account_number: str
    to_bank_account_number: str
    amount: int
    message: str | None
    completed_at: datetime
    # 送金後の送金元口座の残高
    from_balance: int


class ErrorDetail(CamelModel):
    code: str
    message: str


class ErrorResponse(CamelModel):
    detail: ErrorDetail


class BillingRequest(CamelModel):
    # お金を払う相手（ユーザー）。どの口座から払うかは支払い時に決めるため、口座番号ではなくユーザーで指定する
    from_user_id: UUID
    # お金を受け取る自分の口座。自分の口座が1つの場合は省略できる
    to_bank_account_number: AccountNumber | None = None
    amount: int = Field(strict=True, gt=0, le=AMOUNT_MAX)
    message: str | None = Field(default=None, max_length=MESSAGE_MAX_LENGTH)

    @field_validator('message', mode='before')
    @classmethod
    def empty_message_to_none(cls, value: object) -> object:
        return None if value == '' else value


class BillingResponse(CamelModel):
    id: UUID
    from_user_id: UUID
    to_bank_account_number: str
    amount: int
    message: str | None
    created_at: datetime
