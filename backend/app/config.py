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


def load_settings() -> Settings:
    origins = os.getenv('CORS_ORIGINS', 'http://localhost:5173')
    return Settings(
        database_url=os.getenv(
            'DATABASE_URL', 'postgresql://share_cash:share_cash@localhost:5432/share_cash'
        ),
        current_user_id=UUID(os.getenv('CURRENT_USER_ID', DEFAULT_CURRENT_USER_ID)),
        cors_origins=[origin.strip() for origin in origins.split(',') if origin.strip()],
    )


settings = load_settings()
