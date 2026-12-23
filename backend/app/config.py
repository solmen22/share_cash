import os
from dataclasses import dataclass
from uuid import UUID

# 初期データの「サンプル」さん
DEFAULT_CURRENT_USER_ID = '00000000-0000-4000-8000-000000000000'


@dataclass(frozen=True)
class Settings:
    database_url: str
    # ログイン機能ができるまで、このユーザーを「操作している自分」として扱う
    current_user_id: UUID
    cors_origins: list[str]
    # 検証用のユーザー切り替え。true の間は、画面が X-User-Id で指定したユーザーとして操作する。
    # 誰でも他人として操作できるため、開発と検証のとき以外は false にする
    allow_user_switch: bool


def load_settings() -> Settings:
    origins = os.getenv('CORS_ORIGINS', 'http://localhost:5173')
    return Settings(
        database_url=os.getenv(
            'DATABASE_URL', 'postgresql://share_cash:share_cash@localhost:5432/share_cash'
        ),
        current_user_id=UUID(os.getenv('CURRENT_USER_ID', DEFAULT_CURRENT_USER_ID)),
        cors_origins=[origin.strip() for origin in origins.split(',') if origin.strip()],
        allow_user_switch=os.getenv('ALLOW_USER_SWITCH', 'true').lower() == 'true',
    )


settings = load_settings()
