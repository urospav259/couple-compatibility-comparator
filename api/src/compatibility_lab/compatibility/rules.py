"""Deterministic core-v1 rules. No HTTP, database I/O or inferred text attributes."""

from collections.abc import Sequence
from typing import Literal

from compatibility_lab.compatibility.schemas import (
    DirectionResult,
    Eligibility,
    Finding,
    FindingStatus,
)
from compatibility_lab.profiles.schemas import ProfileInput
from compatibility_lab.questionnaires.schemas import Answer, Definition

RULE_VERSION = "core-rules-v1"


def eligibility(states: Sequence[Eligibility]) -> Eligibility:
    if "ineligible" in states:
        return "ineligible"
    return "unknown" if "unknown" in states else "eligible"


def profile_findings(owner: ProfileInput, other: ProfileInput) -> list[Finding]:
    preferences = owner.preferences
    results = []
    boundaries: list[tuple[str, str, str, list[str], int | str | None]] = [
        (
            "age",
            "Age boundary",
            preferences.age_mode,
            [str(preferences.age_min), str(preferences.age_max)],
            other.age,
        ),
        (
            "gender",
            "Gender boundary",
            preferences.gender_mode,
            list(preferences.genders),
            other.gender,
        ),
        (
            "relationship_intent",
            "Relationship intention",
            preferences.intent_mode,
            list(preferences.intents),
            other.relationship_intent,
        ),
    ]
    for key, title, mode, accepted, observed in boundaries:
        status: FindingStatus = "unknown"
        reason = "Your boundary is not specified."
        expected = accepted if mode in {"range", "selected"} else []
        if mode == "any":
            status, reason = "no_preference", "Explicitly no restriction for this field."
        elif mode != "unknown" and observed is None:
            reason = "The other profile has not shared this value."
        elif mode != "unknown":
            matches = (
                int(accepted[0]) <= int(str(observed)) <= int(accepted[1])
                if key == "age"
                else str(observed) in accepted
            )
            status = "match" if matches else "dealbreaker"
            reason = (
                "Within the explicit boundary." if matches else "Outside the explicit boundary."
            )
        results.append(
            Finding(
                source="profile",
                key=key,
                category="profile",
                title=title,
                status=status,
                reason=reason,
                expected=expected,
                observed=str(observed) if observed is not None else None,
                importance=0,
                is_dealbreaker=mode in {"range", "selected"},
            )
        )
    return results


def compare_direction(
    direction: Literal["you_to_candidate", "candidate_to_you"],
    definition: Definition,
    owner: ProfileInput,
    other: ProfileInput,
    own_answers: Sequence[Answer],
    other_answers: Sequence[Answer],
) -> DirectionResult:
    own = {a.question_key: a for a in own_answers}
    target = {a.question_key: a for a in other_answers}
    findings = profile_findings(owner, other)
    matched_weight = evaluated_weight = total_weight = 0
    boundary_states: list[Eligibility] = [
        "ineligible"
        if f.status == "dealbreaker"
        else "unknown"
        if f.status == "unknown"
        else "eligible"
        for f in findings
    ]
    for question in definition.questions:
        answer = own.get(question.key, Answer(question_key=question.key))
        value = target.get(question.key, Answer(question_key=question.key))
        labels = {option.key: option.label for option in question.options}
        observed = (
            labels.get(value.self_choice or "")
            if value.self_state == "answered" and question.kind == "choice"
            else None
        )
        expected = [labels[key] for key in answer.partner_choices]
        status: FindingStatus = "unknown"
        reason = "No explicit partner criterion was supplied."
        if answer.partner_mode == "any":
            status, reason = "no_preference", "Explicitly no preference; excluded from scoring."
        elif answer.partner_mode == "skipped":
            reason = "This partner preference was explicitly skipped."
        elif answer.partner_mode == "text":
            status, reason = (
                "context_only",
                "Free text is context, without automatic interpretation.",
            )
        elif answer.partner_mode == "selected":
            if answer.importance == 0:
                status, reason = "ignored", "An explicit preference with zero weight."
            else:
                total_weight += answer.importance
                if observed is None:
                    reason = "The other person has not answered, or skipped this answer."
                else:
                    evaluated_weight += answer.importance
                    matches = value.self_choice in answer.partner_choices
                    if matches:
                        matched_weight += answer.importance
                        status, reason = "match", "The answer is in the explicitly accepted set."
                    else:
                        status = "dealbreaker" if answer.dealbreaker else "difference"
                        reason = "The answer is outside the explicitly accepted set."
                if answer.dealbreaker:
                    boundary_states.append(
                        "unknown"
                        if observed is None
                        else "ineligible"
                        if status == "dealbreaker"
                        else "eligible"
                    )
        findings.append(
            Finding(
                source="questionnaire",
                key=question.key,
                category=question.category,
                title=question.title,
                status=status,
                reason=reason,
                expected=expected,
                observed=observed,
                importance=answer.importance,
                is_dealbreaker=answer.dealbreaker,
            )
        )
    return DirectionResult(
        direction=direction,
        eligibility=eligibility(boundary_states),
        status="evaluated" if evaluated_weight else "insufficient_data",
        matched_weight=matched_weight,
        evaluated_weight=evaluated_weight,
        total_weight=total_weight,
        alignment=round(matched_weight / evaluated_weight, 6) if evaluated_weight else None,
        coverage=round(evaluated_weight / total_weight, 6) if total_weight else None,
        findings=findings,
    )
