import secrets

from pwdlib import PasswordHash


class Passwords:
    def __init__(self) -> None:
        self.hasher = PasswordHash.recommended()
        self.dummy_hash = self.hasher.hash(secrets.token_urlsafe(32))

    def hash(self, value: str) -> str:
        return self.hasher.hash(value)

    def verify(self, value: str, stored: str | None) -> bool:
        valid = self.hasher.verify(value, stored or self.dummy_hash)
        return valid and stored is not None
