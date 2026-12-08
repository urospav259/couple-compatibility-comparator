import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

from compatibility_lab.exceptions import DomainError
from compatibility_lab.identity.domain import Principal, SessionRecord, SessionResult
from compatibility_lab.identity.passwords import Passwords
from compatibility_lab.identity.persistence import IdentityRepository

LOGIN_WINDOW = timedelta(minutes=15)
ACCOUNT_ATTEMPT_LIMIT = 5
IP_ATTEMPT_LIMIT = 30


def fingerprint(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


class IdentityService:
    def __init__(self, sessions: sessionmaker[Session], passwords: Passwords) -> None:
        self.sessions = sessions
        self.passwords = passwords

    def checked_session(
        self,
        tx: Session,
        token: str | None,
        csrf: str | None = None,
        *,
        write: bool = False,
        exclusive: bool = False,
    ) -> SessionRecord:
        record = IdentityRepository(tx).session(fingerprint(token or ""), exclusive=exclusive)
        if record is None or not record.active or record.expires_at <= datetime.now(UTC):
            raise DomainError(401, "session_expired", "Your session has ended. Sign in again.")
        if write and (
            not csrf
            or len(csrf) > 128
            or not hmac.compare_digest(csrf.encode(), record.csrf_token.encode())
        ):
            raise DomainError(403, "csrf_invalid", "Refresh your session before trying again.")
        return record

    def authorize(
        self,
        tx: Session,
        token: str | None,
        csrf: str | None = None,
        *,
        write: bool = False,
        expected_account_id: UUID | None = None,
    ) -> Principal:
        record = self.checked_session(tx, token, csrf, write=write)
        if record.principal is None:
            raise DomainError(401, "sign_in_required", "Sign in to open your demo workspace.")
        if expected_account_id is None:
            raise DomainError(400, "account_context_required", "The account context is required.")
        if expected_account_id != record.principal.id:
            raise DomainError(
                409, "session_changed", "The signed-in account changed. Reload your session."
            )
        return record.principal

    def _issue(self, repo: IdentityRepository, user: Principal | None) -> SessionResult:
        token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        expires = datetime.now(UTC) + (timedelta(hours=8) if user else timedelta(minutes=15))
        repo.add_session(fingerprint(token), csrf, expires, user.id if user else None)
        return SessionResult(user, csrf, expires, token)

    def bootstrap(self, token: str | None) -> SessionResult:
        with self.sessions.begin() as tx:
            repo = IdentityRepository(tx)
            existing = repo.session(fingerprint(token or ""), exclusive=True)
            if existing and existing.active and existing.expires_at > datetime.now(UTC):
                return SessionResult(existing.principal, existing.csrf_token, existing.expires_at)
            if existing:
                repo.revoke(existing.token_hash)
            return self._issue(repo, None)

    def login(
        self, token: str | None, csrf: str | None, email: str, password: str, client: str
    ) -> SessionResult:
        email = email.casefold()
        with self.sessions.begin() as tx:
            self.checked_session(tx, token, csrf, write=True)
            repo = IdentityRepository(tx)
            allowed = repo.reserve_attempt(
                [
                    (fingerprint("email:" + email), ACCOUNT_ATTEMPT_LIMIT),
                    (fingerprint("ip:" + client), IP_ATTEMPT_LIMIT),
                ],
                datetime.now(UTC),
                LOGIN_WINDOW,
            )
            credentials = repo.credentials(email)
        # Attempts are committed before a failed login; password hashing holds no DB lock.
        if not allowed:
            raise DomainError(
                429,
                "login_rate_limited",
                "Too many sign-in attempts. Try again in 15 minutes.",
                retry_after=int(LOGIN_WINDOW.total_seconds()),
            )
        verified = self.passwords.verify(
            password, credentials.password_hash if credentials else None
        )
        if credentials is None or not verified or not credentials.active:
            raise DomainError(401, "invalid_credentials", "The email or password is incorrect.")
        with self.sessions.begin() as tx:
            self.checked_session(tx, token, csrf, write=True, exclusive=True)
            repo = IdentityRepository(tx)
            current = repo.credentials(email)
            if (
                current is None
                or not current.active
                or current.password_hash != credentials.password_hash
            ):
                raise DomainError(401, "invalid_credentials", "The email or password is incorrect.")
            repo.revoke(fingerprint(token or ""))
            repo.reset_account_attempts(fingerprint("email:" + email))
            return self._issue(repo, current.principal)

    def logout(self, token: str | None, csrf: str | None) -> SessionResult:
        with self.sessions.begin() as tx:
            self.checked_session(tx, token, csrf, write=True, exclusive=True)
            repo = IdentityRepository(tx)
            repo.revoke(fingerprint(token or ""))
            return self._issue(repo, None)
