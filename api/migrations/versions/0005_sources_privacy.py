"""Add versioned sources and a private-data revision fence.

Revision ID: 0005_sources_privacy
Revises: 0004_comparisons
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0005_sources_privacy"
down_revision = "0004_comparisons"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "profiles", sa.Column("data_revision", sa.Integer(), nullable=False, server_default="1")
    )
    op.alter_column("profiles", "data_revision", server_default=None)
    op.create_check_constraint(
        op.f("ck_profiles_positive_data_revision"), "profiles", "data_revision >= 1"
    )
    op.create_table(
        "sources",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "profile_id",
            sa.Uuid(),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("kind", sa.String(32), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("fingerprint", sa.String(64), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.UniqueConstraint("profile_id", "fingerprint"),
        sa.CheckConstraint(
            "revision >= 1 AND revision <= 25", name=op.f("ck_sources_bounded_revision")
        ),
        sa.CheckConstraint(
            "kind IN ('simulated_comment', 'survey')", name=op.f("ck_sources_source_kind")
        ),
    )
    op.create_table(
        "source_revisions",
        sa.Column(
            "source_id",
            sa.Uuid(),
            sa.ForeignKey("sources.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("revision", sa.Integer(), primary_key=True),
        sa.Column("data", postgresql.JSONB(), nullable=False),
        sa.Column("provenance", postgresql.JSONB(), nullable=False),
        sa.Column(
            "saved_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint(
            "revision >= 1 AND revision <= 25", name=op.f("ck_source_revisions_bounded_revision")
        ),
    )
    op.execute("""
        CREATE TRIGGER immutable_source_revision BEFORE UPDATE ON source_revisions
        FOR EACH ROW EXECUTE FUNCTION reject_questionnaire_content_update()
    """)


def downgrade() -> None:
    op.drop_table("source_revisions")
    op.drop_table("sources")
    op.drop_constraint(op.f("ck_profiles_positive_data_revision"), "profiles", type_="check")
    op.drop_column("profiles", "data_revision")
