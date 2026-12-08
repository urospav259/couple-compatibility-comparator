"""Add immutable questionnaires and answer history"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

INITIAL_DEFINITION = {
    "version": "core-v1",
    "title": "Values & everyday life",
    "introduction": "Answer as a fictional adult. Your own answers and partner expectations "
    "are separate. You can leave questions unanswered or explicitly skip "
    "them.",
    "sections": [
        {
            "key": "life_plans",
            "title": "Life plans",
            "description": "The shape of the life you want to build.",
        },
        {
            "key": "daily_life",
            "title": "Everyday habits",
            "description": "The small things that shape a shared day.",
        },
        {
            "key": "communication",
            "title": "Communication",
            "description": "How you connect, plan and work through differences.",
        },
        {
            "key": "leisure",
            "title": "Free time",
            "description": "What gives you energy outside daily responsibilities.",
        },
        {
            "key": "personal_space",
            "title": "Personal space",
            "description": "Time together, independence and personal boundaries.",
        },
    ],
    "questions": [
        {
            "key": "children",
            "category": "life_plans",
            "kind": "choice",
            "title": "Plans about children",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "wants", "label": "Would like children"},
                {"key": "does_not_want", "label": "Does not want children"},
                {"key": "unsure", "label": "Unsure"},
            ],
        },
        {
            "key": "relationship_pace",
            "category": "life_plans",
            "kind": "choice",
            "title": "Pace of a new relationship",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "slow", "label": "Take it slowly"},
                {"key": "steady", "label": "Build steadily"},
                {"key": "fast", "label": "Move quickly"},
            ],
        },
        {
            "key": "location",
            "category": "life_plans",
            "kind": "choice",
            "title": "Where to live",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "settled", "label": "Stay in the current area"},
                {"key": "flexible", "label": "Flexible about location"},
                {"key": "moving", "label": "Plan to move"},
            ],
        },
        {
            "key": "finances",
            "category": "life_plans",
            "kind": "choice",
            "title": "Approach to shared finances",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "shared", "label": "Mostly shared"},
                {"key": "separate", "label": "Mostly independent"},
                {"key": "mixed", "label": "A mix of both"},
            ],
        },
        {
            "key": "smoking",
            "category": "daily_life",
            "kind": "choice",
            "title": "Smoking habits",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "never", "label": "Never"},
                {"key": "occasional", "label": "Occasionally"},
                {"key": "regular", "label": "Regularly"},
            ],
        },
        {
            "key": "alcohol",
            "category": "daily_life",
            "kind": "choice",
            "title": "Alcohol habits",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "none", "label": "Do not drink"},
                {"key": "social", "label": "Socially"},
                {"key": "regular", "label": "Regularly"},
            ],
        },
        {
            "key": "sleep",
            "category": "daily_life",
            "kind": "choice",
            "title": "Daily rhythm",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "early", "label": "Early bird"},
                {"key": "late", "label": "Night owl"},
                {"key": "flexible", "label": "Flexible"},
            ],
        },
        {
            "key": "tidiness",
            "category": "daily_life",
            "kind": "choice",
            "title": "Tidiness at home",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "tidy", "label": "Prefer a tidy space"},
                {"key": "relaxed", "label": "Relaxed about tidiness"},
                {"key": "adaptable", "label": "Adaptable"},
            ],
        },
        {
            "key": "conflict",
            "category": "communication",
            "kind": "choice",
            "title": "Working through a disagreement",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "talk_now", "label": "Talk it through soon"},
                {"key": "space_then_talk", "label": "Take space, then talk"},
                {"key": "support_first", "label": "Start with reassurance"},
            ],
        },
        {
            "key": "affection",
            "category": "communication",
            "kind": "choice",
            "title": "Showing affection",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "words", "label": "Words of affirmation"},
                {"key": "time", "label": "Time together"},
                {"key": "actions", "label": "Practical support"},
                {"key": "touch", "label": "Physical affection"},
            ],
        },
        {
            "key": "planning",
            "category": "communication",
            "kind": "choice",
            "title": "Making plans",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "structured", "label": "Plan ahead"},
                {"key": "spontaneous", "label": "Be spontaneous"},
                {"key": "mixed", "label": "Some structure, some flexibility"},
            ],
        },
        {
            "key": "healthy_relationship",
            "category": "communication",
            "kind": "text",
            "title": "What does a healthy relationship look like?",
            "help_text": "Free text is saved as context. It is not automatically "
            "interpreted or scored.",
            "options": [],
        },
        {
            "key": "social_energy",
            "category": "leisure",
            "kind": "choice",
            "title": "Social energy",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "quiet", "label": "Quieter settings"},
                {"key": "social", "label": "Lots of social time"},
                {"key": "mixed", "label": "A balance of both"},
            ],
        },
        {
            "key": "weekends",
            "category": "leisure",
            "kind": "choice",
            "title": "An ideal weekend",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "outdoors", "label": "Outdoors"},
                {"key": "culture", "label": "Culture and events"},
                {"key": "home", "label": "At home"},
                {"key": "mixed", "label": "A mix"},
            ],
        },
        {
            "key": "activity",
            "category": "leisure",
            "kind": "choice",
            "title": "Activity level",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "low", "label": "Mostly low-key"},
                {"key": "moderate", "label": "Moderately active"},
                {"key": "high", "label": "Very active"},
            ],
        },
        {
            "key": "alone_time",
            "category": "personal_space",
            "kind": "choice",
            "title": "Time to yourself",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "daily", "label": "Some time every day"},
                {"key": "sometimes", "label": "Now and then"},
                {"key": "rarely", "label": "Rarely need it"},
            ],
        },
        {
            "key": "shared_hobbies",
            "category": "personal_space",
            "kind": "choice",
            "title": "Sharing interests",
            "help_text": "Describe yourself, then choose what you would accept in a "
            "partner. Differences do not automatically mean "
            "incompatibility.",
            "options": [
                {"key": "essential", "label": "Shared hobbies matter a lot"},
                {"key": "some", "label": "Some overlap is enough"},
                {"key": "independent", "label": "Independent interests work well"},
            ],
        },
        {
            "key": "personal_boundary",
            "category": "personal_space",
            "kind": "text",
            "title": "What personal boundary would you want a partner to understand?",
            "help_text": "Free text is saved as context. It is not automatically "
            "interpreted or scored.",
            "options": [],
        },
    ],
}
INITIAL_CHECKSUM = "f534a4a695a639ad0e49ba166a94314e0f6f8c2c17e74d20e9f51eb137d4dd18"

revision = "0003_questionnaires"
down_revision = "0002_identity_profiles"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "questionnaire_versions",
        sa.Column("version", sa.String(length=64), nullable=False),
        sa.Column("definition", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("checksum", sa.String(length=64), nullable=False),
        sa.PrimaryKeyConstraint("version", name=op.f("pk_questionnaire_versions")),
    )
    op.create_table(
        "answer_sets",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("questionnaire_version", sa.String(length=64), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.CheckConstraint("revision >= 1", name=op.f("ck_answer_sets_positive_revision")),
        sa.ForeignKeyConstraint(
            ["profile_id"],
            ["profiles.id"],
            name=op.f("fk_answer_sets_profile_id_profiles"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["questionnaire_version"],
            ["questionnaire_versions.version"],
            name=op.f("fk_answer_sets_questionnaire_version_questionnaire_versions"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_answer_sets")),
        sa.UniqueConstraint(
            "profile_id", "questionnaire_version", name=op.f("uq_answer_sets_profile_id")
        ),
    )
    op.create_table(
        "answer_revisions",
        sa.Column("answer_set_id", sa.Uuid(), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("answers", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("answered_self", sa.Integer(), nullable=False),
        sa.Column("skipped_self", sa.Integer(), nullable=False),
        sa.Column("partner_answered", sa.Integer(), nullable=False),
        sa.Column(
            "saved_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.CheckConstraint(
            "answered_self >= 0 AND skipped_self >= 0 AND partner_answered >= 0",
            name=op.f("ck_answer_revisions_nonnegative_progress"),
        ),
        sa.CheckConstraint("revision >= 1", name=op.f("ck_answer_revisions_positive_revision")),
        sa.ForeignKeyConstraint(
            ["answer_set_id"],
            ["answer_sets.id"],
            name=op.f("fk_answer_revisions_answer_set_id_answer_sets"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("answer_set_id", "revision", name=op.f("pk_answer_revisions")),
    )

    version_table = sa.table(
        "questionnaire_versions",
        sa.column("version", sa.String()),
        sa.column("definition", postgresql.JSONB()),
        sa.column("checksum", sa.String()),
    )
    op.bulk_insert(
        version_table,
        [{"version": "core-v1", "definition": INITIAL_DEFINITION, "checksum": INITIAL_CHECKSUM}],
    )
    op.execute("""
        CREATE FUNCTION reject_questionnaire_content_update() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            RAISE EXCEPTION 'Published questionnaire content is immutable' USING ERRCODE = '23514';
        END;
        $$;
    """)
    op.execute("""
        CREATE TRIGGER questionnaire_versions_immutable BEFORE UPDATE OR DELETE
        ON questionnaire_versions FOR EACH ROW EXECUTE FUNCTION reject_questionnaire_content_update()
    """)
    op.execute("""
        CREATE TRIGGER answer_revisions_immutable BEFORE UPDATE
        ON answer_revisions FOR EACH ROW EXECUTE FUNCTION reject_questionnaire_content_update()
    """)


def downgrade() -> None:
    op.execute("DROP TRIGGER answer_revisions_immutable ON answer_revisions")
    op.execute("DROP TRIGGER questionnaire_versions_immutable ON questionnaire_versions")
    op.execute("DROP FUNCTION reject_questionnaire_content_update()")
    op.drop_table("answer_revisions")
    op.drop_table("answer_sets")
    op.drop_table("questionnaire_versions")
