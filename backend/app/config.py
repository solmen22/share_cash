import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    # 画面のアドレス。CORS の許可と、状態を変える要求の Origin の確認に使う
    cors_origins: list[str]
    # 検証用の簡易ログイン。初期設定は false で、ログイン ID とパスワードが必須。true の間は、ユーザーを選ぶだけでパスワードなしにログインでき、
    # ユーザーの一覧の API も使える。誰でも他人としてログインできるため、本番では false にする
    allow_user_switch: bool
    # ログインの Cookie の名前
    session_cookie_name: str
    # true にすると、Cookie を HTTPS の通信でだけ送る。本番では true にする
    cookie_secure: bool


def _flag(name: str, default: str) -> bool:
    return os.getenv(name, default).lower() == 'true'


def load_settings() -> Settings:
    origins = os.getenv('CORS_ORIGINS', 'http://localhost:5173')
    return Settings(
        database_url=os.getenv(
            'DATABASE_URL', 'postgresql://share_cash:share_cash@localhost:5432/share_cash'
        ),
        cors_origins=[origin.strip() for origin in origins.split(',') if origin.strip()],
        allow_user_switch=_flag('ALLOW_USER_SWITCH', 'false'),
        session_cookie_name=os.getenv('SESSION_COOKIE_NAME', 'share_cash_session'),
        cookie_secure=_flag('COOKIE_SECURE', 'false'),
    )


settings = load_settings()
