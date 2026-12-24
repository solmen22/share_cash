from datetime import datetime
from typing import Annotated, Literal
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


class LoginRequest(CamelModel):
    login_id: str = Field(min_length=1, max_length=30)
    password: str = Field(min_length=1, max_length=200)


class DevLoginRequest(CamelModel):
    user_id: UUID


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


class DevUser(CamelModel):
    """検証用のユーザー選択画面に出すユーザー。口座と残高も返す"""

    id: UUID
    name: str
    icon_url: str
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


class MessageModel(CamelModel):
    message: str | None = Field(default=None, max_length=MESSAGE_MAX_LENGTH)

    @field_validator('message', mode='before')
    @classmethod
    def empty_message_to_none(cls, value: object) -> object:
        # 画面はメッセージが空欄のとき空文字を送るため、DB には NULL で保存する
        return None if value == '' else value


class TransferRequest(MessageModel):
    to_bank_account_number: AccountNumber
    # 自分の口座が1つの場合は省略できる。複数ある場合は必須
    from_bank_account_number: AccountNumber | None = None
    amount: int = Field(strict=True, gt=0, le=AMOUNT_MAX)


class TransferResponse(CamelModel):
    id: UUID
    from_bank_account_number: str
    to_bank_account_number: str
    amount: int
    message: str | None
    completed_at: datetime
    # 送金後の送金元口座の残高
    from_balance: int


class BillingRequester(CamelModel):
    id: UUID
    name: str
    icon_url: str


class Billing(CamelModel):
    """自分宛ての未払いの請求"""

    id: UUID
    # 請求した人。もらう口座の持ち主
    requester: BillingRequester
    to_account: RecipientAccount
    amount: int
    message: str | None
    created_at: datetime
    elapsed_days: int


class BillingDenialResponse(CamelModel):
    id: UUID
    denied_at: datetime


class BillingPaymentRequest(MessageModel):
    # 自分の口座が1つの場合は省略できる。複数ある場合は必須
    from_bank_account_number: AccountNumber | None = None


class ErrorDetail(CamelModel):
    code: str
    message: str


class ErrorResponse(CamelModel):
    detail: ErrorDetail


class AccountSummary(CamelModel):
    """履歴に表示する口座。残高は含まない"""

    account_number: str
    branch_name: str
    branch_code: str


class Counterpart(CamelModel):
    """取引の相手のユーザー"""

    id: UUID
    name: str
    icon_url: str


# 履歴の絞り込み。sent は送金、received は受け取り、billing は請求（請求した・請求されたの両方）
HistoryType = Literal['all', 'sent', 'received', 'billing']
# completed は支払済、pending は未払い、denied は拒否による取消
BillingStatus = Literal['all', 'completed', 'pending', 'denied']


class HistoryItem(CamelModel):
    # transfer は取引履歴、billing は請求履歴
    type: Literal['transfer', 'billing']
    # transfer の out は送金、in は受け取り。billing の out は自分が請求した、in は自分が請求された
    direction: Literal['out', 'in']
    id: UUID
    amount: int
    message: str | None
    # 画面に表示する元の日時。transfer は完了日時、billing は請求日時
    occurred_at: datetime
    # 請求が支払済か。transfer は常に true
    is_completed: bool
    # transfer は完了日時、billing は支払われた日時（未払いなら null）
    completed_at: datetime | None
    # 未払いのリンクでの請求は、払う人が決まっていないため null
    denied_at: datetime | None
    counterpart: Counterpart | None
    # 相手の口座。transfer の out は送金先、in は送金元。
    # billing の out は相手が支払いに使った口座（未払いなら null）、in は請求の受取口座（支払先）
    counterpart_account: AccountSummary | None
    # 自分の口座。transfer の out は送金元、in は入金先。
    # billing の out は請求の受取口座、in は自分が支払いに使った口座（未払いなら null）
    my_account: AccountSummary | None
    # transfer が請求への支払いの場合、その請求の id
    billing_id: UUID | None
    # リンクでの請求の場合、そのリンクの id
    link_id: UUID | None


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


class PaymentLinkRequest(MessageModel):
    # お金を受け取る自分の口座。自分の口座が1つの場合は省略できる
    to_bank_account_number: AccountNumber | None = None
    amount: int = Field(strict=True, gt=0, le=AMOUNT_MAX)


class PaymentLink(CamelModel):
    id: UUID
    # 請求した人。もらう口座の持ち主
    requester: BillingRequester
    to_account: RecipientAccount
    amount: int
    message: str | None
    created_at: datetime
    expires_at: datetime
    # 自分が発行したリンクか
    is_own: bool
    is_paid: bool
