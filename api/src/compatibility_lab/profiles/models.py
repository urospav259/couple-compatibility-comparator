from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, ForeignKey, Integer
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from compatibility_lab.database import Base


class Profile(Base):
    __tablename__ = "profiles"
    __table_args__ = (
        CheckConstraint("revision >= 1", name="positive_revision"),
        CheckConstraint("data_revision >= 1", name="positive_data_revision"),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    owner_account_id: Mapped[UUID] = mapped_column(
        ForeignKey("accounts.id", ondelete="CASCADE"), unique=True
    )
    workspace_id: Mapped[UUID] = mapped_column(ForeignKey("workspaces.id"), index=True)
    revision: Mapped[int] = mapped_column(Integer, default=1)
    data_revision: Mapped[int] = mapped_column(Integer, default=1)
    data: Mapped[dict[str, object]] = mapped_column(JSONB)
