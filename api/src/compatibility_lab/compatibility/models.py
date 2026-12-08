from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from compatibility_lab.database import Base


class DemoCandidate(Base):
    __tablename__ = "demo_candidates"
    __table_args__ = (CheckConstraint("revision >= 1", name="positive_revision"),)
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    revision: Mapped[int]
    enabled: Mapped[bool] = mapped_column(default=True)
    questionnaire_version: Mapped[str] = mapped_column(ForeignKey("questionnaire_versions.version"))
    data: Mapped[dict[str, object]] = mapped_column(JSONB)


class ComparisonRun(Base):
    __tablename__ = "comparison_runs"
    __table_args__ = (UniqueConstraint("profile_id", "request_id"),)
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    profile_id: Mapped[UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    candidate_id: Mapped[str] = mapped_column(ForeignKey("demo_candidates.id", ondelete="CASCADE"))
    request_id: Mapped[UUID]
    request: Mapped[dict[str, object]] = mapped_column(JSONB)
    result: Mapped[dict[str, object]] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
