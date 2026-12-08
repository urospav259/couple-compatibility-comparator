from datetime import datetime, timedelta
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from compatibility_lab.database import Workspace
from compatibility_lab.identity.domain import Credentials, Principal, SessionRecord
from compatibility_lab.identity.models import Account, AuthSession, LoginThrottle


def principal(account: Account) -> Principal:
    return Principal(account.id, account.workspace_id, account.email, account.display_name)


class IdentityRepository:
    def __init__(self, tx: Session) -> None:
        self.tx = tx

    def session(self, token_hash: str, *, exclusive: bool = False) -> SessionRecord | None:
        row = self.tx.scalar(
            select(AuthSession)
            .where(
                AuthSession.token_hash == token_hash,
            )
            .with_for_update(read=not exclusive)
        )
        if row is None:
            return None
        account = (
            self.tx.scalar(
                select(Account).where(Account.id == row.account_id).with_for_update(read=True)
            )
            if row.account_id
            else None
        )
        return SessionRecord(
            row.token_hash,
            row.csrf_token,
            row.expires_at,
            principal(account) if account else None,
            account.active if account else row.account_id is None,
        )

    def add_session(
        self, token_hash: str, csrf: str, expires: datetime, account_id: UUID | None
    ) -> None:
        self.tx.add(
            AuthSession(
                token_hash=token_hash, csrf_token=csrf, expires_at=expires, account_id=account_id
            )
        )

    def revoke(self, token_hash: str) -> None:
        self.tx.execute(delete(AuthSession).where(AuthSession.token_hash == token_hash))

    def credentials(self, email: str) -> Credentials | None:
        account = self.tx.scalar(select(Account).where(Account.email == email))
        return (
            Credentials(principal(account), account.password_hash, account.active)
            if account
            else None
        )

    def reserve_attempt(
        self, buckets: list[tuple[str, int]], now: datetime, window: timedelta
    ) -> bool:
        # Sorted locks keep simultaneous account/IP buckets in a consistent order.
        rows = []
        limits = dict(buckets)
        for key in sorted(limits):
            self.tx.execute(
                insert(LoginThrottle)
                .values(key=key, attempts=0, window_start=now)
                .on_conflict_do_nothing()
            )
            row = self.tx.scalars(
                select(LoginThrottle).where(LoginThrottle.key == key).with_for_update()
            ).one()
            if now - row.window_start >= window:
                row.attempts = 0
                row.window_start = now
            rows.append(row)
        if any(row.attempts >= limits[row.key] for row in rows):
            return False
        for row in rows:
            row.attempts += 1
        return True

    def reset_account_attempts(self, key: str) -> None:
        self.tx.execute(delete(LoginThrottle).where(LoginThrottle.key == key))

    def seed_account(self, email: str, display_name: str, password_hash: str) -> Principal | None:
        if self.tx.scalar(select(Account.id).where(Account.email == email)):
            return None
        workspace = Workspace(name=f"{display_name}'s synthetic workspace")
        self.tx.add(workspace)
        self.tx.flush()
        account = Account(
            workspace_id=workspace.id,
            email=email,
            display_name=display_name,
            password_hash=password_hash,
            active=True,
        )
        self.tx.add(account)
        self.tx.flush()
        return principal(account)
