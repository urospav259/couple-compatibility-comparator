from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from compatibility_lab.database import Base
from compatibility_lab.sources.domain import SourceKind


class Source(Base):
    __tablename__ = "sources"
    __table_args__ = (
        UniqueConstraint("profile_id", "fingerprint"),
        CheckConstraint("revision >= 1 AND revision <= 25", name="bounded_revision"),
        CheckConstraint("kind IN ('simulated_comment', 'survey')", name="source_kind"),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    profile_id: Mapped[UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    kind: Mapped[SourceKind] = mapped_column(String(32))
    revision: Mapped[int]
    fingerprint: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class SourceRevision(Base):
    __tablename__ = "source_revisions"
    __table_args__ = (CheckConstraint("revision >= 1 AND revision <= 25", name="bounded_revision"),)
    source_id: Mapped[UUID] = mapped_column(
        ForeignKey("sources.id", ondelete="CASCADE"), primary_key=True
    )
    revision: Mapped[int] = mapped_column(primary_key=True)
    data: Mapped[dict[str, object]] = mapped_column(JSONB)
    provenance: Mapped[dict[str, object]] = mapped_column(JSONB)
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
