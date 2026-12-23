"""パスワードの照合と、ログインの Cookie に入れる値の作成"""

import hashlib
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

_hasher = PasswordHasher()
# ログイン ID が存在しないときも照合を1回行い、応答にかかる時間で登録済みの ID を探られないようにする
_DUMMY_HASH = _hasher.hash('dummy-password-for-unknown-login-id')


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    """password_hash が None（ログイン ID が存在しない）の場合も照合を行い、False を返す"""
    try:
        matched = _hasher.verify(password_hash or _DUMMY_HASH, password)
    except (VerificationError, InvalidHashError):
        return False
    return matched and password_hash is not None


def new_session_token() -> str:
    """Cookie に入れる、推測できない値"""
    return secrets.token_urlsafe(32)


def hash_session_token(token: str) -> bytes:
    """DB の sessions.token_hash に入れる値"""
    return hashlib.sha256(token.encode()).digest()
