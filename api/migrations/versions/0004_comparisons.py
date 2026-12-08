"""Add synthetic candidates and private comparison runs.

Revision ID: 0004_comparisons
Revises: 0003_questionnaires
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0004_comparisons"
down_revision = "0003_questionnaires"
branch_labels = None
depends_on = None

# Frozen synthetic fixture: never load mutable application resources in a migration.
CANDIDATES = [
    {
        "id": "alex-v1",
        "revision": 1,
        "description": "Synthetic adult with explicit boundaries and everyday preferences.",
        "questionnaire_version": "core-v1",
        "profile": {
            "display_name": "Alex",
            "age": 31,
            "gender": "man",
            "relationship_intent": "long_term",
            "preferences": {
                "gender_mode": "any",
                "age_mode": "range",
                "age_min": 24,
                "age_max": 45,
                "intent_mode": "selected",
                "intents": ["long_term"],
            },
        },
        "answers": [
            {
                "question_key": "children",
                "self_state": "answered",
                "self_choice": "wants",
                "partner_mode": "selected",
                "partner_choices": ["wants"],
                "importance": 1,
                "dealbreaker": True,
            },
            {
                "question_key": "relationship_pace",
                "self_state": "answered",
                "self_choice": "steady",
                "partner_mode": "selected",
                "partner_choices": ["steady"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "location",
                "self_state": "answered",
                "self_choice": "moving",
                "partner_mode": "selected",
                "partner_choices": ["moving"],
                "importance": 3,
                "dealbreaker": False,
            },
            {
                "question_key": "finances",
                "self_state": "answered",
                "self_choice": "shared",
                "partner_mode": "selected",
                "partner_choices": ["shared"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "smoking",
                "self_state": "answered",
                "self_choice": "occasional",
                "partner_mode": "selected",
                "partner_choices": ["occasional"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "alcohol",
                "self_state": "answered",
                "self_choice": "regular",
                "partner_mode": "selected",
                "partner_choices": ["regular"],
                "importance": 3,
                "dealbreaker": False,
            },
            {
                "question_key": "sleep",
                "self_state": "answered",
                "self_choice": "early",
                "partner_mode": "selected",
                "partner_choices": ["early"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "tidiness",
                "self_state": "answered",
                "self_choice": "relaxed",
                "partner_mode": "selected",
                "partner_choices": ["relaxed"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "conflict",
                "self_state": "answered",
                "self_choice": "support_first",
                "partner_mode": "selected",
                "partner_choices": ["support_first"],
                "importance": 3,
                "dealbreaker": False,
            },
            {
                "question_key": "affection",
                "self_state": "answered",
                "self_choice": "time",
                "partner_mode": "selected",
                "partner_choices": ["time"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "planning",
                "self_state": "answered",
                "self_choice": "spontaneous",
                "partner_mode": "selected",
                "partner_choices": ["spontaneous"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "social_energy",
                "self_state": "answered",
                "self_choice": "quiet",
                "partner_mode": "selected",
                "partner_choices": ["quiet"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "weekends",
                "self_state": "answered",
                "self_choice": "culture",
                "partner_mode": "selected",
                "partner_choices": ["culture"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "activity",
                "self_state": "answered",
                "self_choice": "high",
                "partner_mode": "selected",
                "partner_choices": ["high"],
                "importance": 3,
                "dealbreaker": False,
            },
            {
                "question_key": "alone_time",
                "self_state": "answered",
                "self_choice": "daily",
                "partner_mode": "selected",
                "partner_choices": ["daily"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "shared_hobbies",
                "self_state": "answered",
                "self_choice": "some",
                "partner_mode": "selected",
                "partner_choices": ["some"],
                "importance": 2,
                "dealbreaker": False,
            },
        ],
    },
    {
        "id": "sam-v1",
        "revision": 1,
        "description": "Synthetic adult with different expectations and one unanswered topic.",
        "questionnaire_version": "core-v1",
        "profile": {
            "display_name": "Sam",
            "age": 27,
            "gender": "non_binary",
            "relationship_intent": "exploring",
            "preferences": {
                "gender_mode": "any",
                "age_mode": "range",
                "age_min": 24,
                "age_max": 45,
                "intent_mode": "selected",
                "intents": ["exploring"],
            },
        },
        "answers": [
            {
                "question_key": "relationship_pace",
                "self_state": "answered",
                "self_choice": "fast",
                "partner_mode": "selected",
                "partner_choices": ["fast"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "location",
                "self_state": "answered",
                "self_choice": "settled",
                "partner_mode": "selected",
                "partner_choices": ["settled"],
                "importance": 3,
                "dealbreaker": False,
            },
            {
                "question_key": "finances",
                "self_state": "answered",
                "self_choice": "separate",
                "partner_mode": "selected",
                "partner_choices": ["separate"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "smoking",
                "self_state": "answered",
                "self_choice": "regular",
                "partner_mode": "selected",
                "partner_choices": ["regular"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "alcohol",
                "self_state": "answered",
                "self_choice": "none",
                "partner_mode": "selected",
                "partner_choices": ["none"],
                "importance": 3,
                "dealbreaker": False,
            },
            {
                "question_key": "sleep",
                "self_state": "answered",
                "self_choice": "late",
                "partner_mode": "selected",
                "partner_choices": ["late"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "tidiness",
                "self_state": "answered",
                "self_choice": "adaptable",
                "partner_mode": "selected",
                "partner_choices": ["adaptable"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "conflict",
                "self_state": "answered",
                "self_choice": "talk_now",
                "partner_mode": "selected",
                "partner_choices": ["talk_now"],
                "importance": 3,
                "dealbreaker": False,
            },
            {
                "question_key": "affection",
                "self_state": "answered",
                "self_choice": "actions",
                "partner_mode": "selected",
                "partner_choices": ["actions"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "planning",
                "self_state": "answered",
                "self_choice": "mixed",
                "partner_mode": "selected",
                "partner_choices": ["mixed"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "social_energy",
                "self_state": "answered",
                "self_choice": "social",
                "partner_mode": "selected",
                "partner_choices": ["social"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "weekends",
                "self_state": "answered",
                "self_choice": "home",
                "partner_mode": "selected",
                "partner_choices": ["home"],
                "importance": 2,
                "dealbreaker": False,
            },
            {
                "question_key": "activity",
                "self_state": "answered",
                "self_choice": "low",
                "partner_mode": "selected",
                "partner_choices": ["low"],
                "importance": 3,
                "dealbreaker": False,
            },
            {
                "question_key": "alone_time",
                "self_state": "answered",
                "self_choice": "sometimes",
                "partner_mode": "selected",
                "partner_choices": ["sometimes"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "shared_hobbies",
                "self_state": "answered",
                "self_choice": "independent",
                "partner_mode": "selected",
                "partner_choices": ["independent"],
                "importance": 2,
                "dealbreaker": False,
            },
        ],
    },
    {
        "id": "taylor-v1",
        "revision": 1,
        "description": "Synthetic adult with sparse answers, useful for exploring missing data.",
        "questionnaire_version": "core-v1",
        "profile": {
            "display_name": "Taylor",
            "age": 35,
            "gender": "woman",
            "relationship_intent": "friendship",
            "preferences": {
                "gender_mode": "any",
                "age_mode": "range",
                "age_min": 24,
                "age_max": 45,
                "intent_mode": "selected",
                "intents": ["friendship"],
            },
        },
        "answers": [
            {
                "question_key": "children",
                "self_state": "answered",
                "self_choice": "unsure",
                "partner_mode": "selected",
                "partner_choices": ["unsure"],
                "importance": 1,
                "dealbreaker": True,
            },
            {
                "question_key": "finances",
                "self_state": "answered",
                "self_choice": "mixed",
                "partner_mode": "selected",
                "partner_choices": ["mixed"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "sleep",
                "self_state": "answered",
                "self_choice": "flexible",
                "partner_mode": "selected",
                "partner_choices": ["flexible"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "affection",
                "self_state": "answered",
                "self_choice": "touch",
                "partner_mode": "selected",
                "partner_choices": ["touch"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "social_energy",
                "self_state": "answered",
                "self_choice": "mixed",
                "partner_mode": "selected",
                "partner_choices": ["mixed"],
                "importance": 1,
                "dealbreaker": False,
            },
            {
                "question_key": "alone_time",
                "self_state": "answered",
                "self_choice": "rarely",
                "partner_mode": "selected",
                "partner_choices": ["rarely"],
                "importance": 1,
                "dealbreaker": False,
            },
        ],
    },
]


def upgrade() -> None:
    op.create_table(
        "demo_candidates",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False),
        sa.Column(
            "questionnaire_version",
            sa.String(64),
            sa.ForeignKey("questionnaire_versions.version"),
            nullable=False,
        ),
        sa.Column("data", postgresql.JSONB(), nullable=False),
        sa.CheckConstraint("revision >= 1", name="ck_demo_candidates_positive_revision"),
    )
    op.create_table(
        "comparison_runs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "profile_id",
            sa.Uuid(),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "candidate_id",
            sa.String(64),
            sa.ForeignKey("demo_candidates.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("request_id", sa.Uuid(), nullable=False),
        sa.Column("request", postgresql.JSONB(), nullable=False),
        sa.Column("result", postgresql.JSONB(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.UniqueConstraint("profile_id", "request_id"),
    )
    table = sa.table(
        "demo_candidates",
        sa.column("id"),
        sa.column("revision"),
        sa.column("enabled"),
        sa.column("questionnaire_version"),
        sa.column("data", postgresql.JSONB()),
    )
    op.bulk_insert(
        table,
        [
            dict(
                id=c["id"],
                revision=c["revision"],
                enabled=True,
                questionnaire_version=c["questionnaire_version"],
                data=c,
            )
            for c in CANDIDATES
        ],
    )
    op.execute("""
        CREATE FUNCTION protect_demo_candidate_content() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            IF NEW.id IS DISTINCT FROM OLD.id OR NEW.revision IS DISTINCT FROM OLD.revision
               OR NEW.data IS DISTINCT FROM OLD.data
               OR NEW.questionnaire_version IS DISTINCT FROM OLD.questionnaire_version THEN
                RAISE EXCEPTION 'Published demo candidates are immutable; publish a new ID';
            END IF;
            RETURN NEW;
        END $$
    """)
    op.execute("""
        CREATE TRIGGER immutable_demo_candidate BEFORE UPDATE ON demo_candidates
        FOR EACH ROW EXECUTE FUNCTION protect_demo_candidate_content()
    """)
    op.execute("""
        CREATE TRIGGER immutable_comparison BEFORE UPDATE ON comparison_runs
        FOR EACH ROW EXECUTE FUNCTION reject_questionnaire_content_update()
    """)


def downgrade() -> None:
    op.drop_table("comparison_runs")
    op.drop_table("demo_candidates")
    op.execute("DROP FUNCTION protect_demo_candidate_content()")
