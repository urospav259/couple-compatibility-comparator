from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from compatibility_lab.database import Base


class QuestionnaireVersion(Base):
    __tablename__ = "questionnaire_versions"
    version: Mapped[str] = mapped_column(String(64), primary_key=True)
    definition: Mapped[dict[str, object]] = mapped_column(JSONB)
    checksum: Mapped[str] = mapped_column(String(64))


class AnswerSet(Base):
    __tablename__ = "answer_sets"
    __table_args__ = (
        UniqueConstraint("profile_id", "questionnaire_version"),
        CheckConstraint("revision >= 1", name="positive_revision"),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    profile_id: Mapped[UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    questionnaire_version: Mapped[str] = mapped_column(ForeignKey("questionnaire_versions.version"))
    revision: Mapped[int] = mapped_column(Integer)


class AnswerRevision(Base):
    __tablename__ = "answer_revisions"
    __table_args__ = (
        CheckConstraint("revision >= 1", name="positive_revision"),
        CheckConstraint(
            "answered_self >= 0 AND skipped_self >= 0 AND partner_answered >= 0",
            name="nonnegative_progress",
        ),
    )
    answer_set_id: Mapped[UUID] = mapped_column(
        ForeignKey("answer_sets.id", ondelete="CASCADE"), primary_key=True
    )
    revision: Mapped[int] = mapped_column(Integer, primary_key=True)
    answers: Mapped[list[dict[str, object]]] = mapped_column(JSONB)
    answered_self: Mapped[int] = mapped_column(Integer)
    skipped_self: Mapped[int] = mapped_column(Integer)
    partner_answered: Mapped[int] = mapped_column(Integer)
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
