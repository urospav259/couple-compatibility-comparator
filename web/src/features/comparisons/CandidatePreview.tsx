import {
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import type { Candidate } from "../../api/comparisons/ComparisonApi";

export function CandidatePreview({ data }: { data: Candidate }) {
  const { candidate, definition } = data;
  return (
    <Accordion variant="outlined">
      <AccordionSummary expandIcon={<ExpandMoreRounded />}>
        Published synthetic answers
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>
          <Typography variant="body2">
            These are authored demo fixtures, separate from private accounts.
            Candidate revision {candidate.revision} ·{" "}
            {candidate.questionnaire_version}.
          </Typography>
          <Typography>
            {candidate.profile.display_name} · Age{" "}
            {candidate.profile.age ?? "not shared"} ·{" "}
            {candidate.profile.relationship_intent?.replaceAll("_", " ") ??
              "Intention not shared"}
          </Typography>
          {definition.questions.map((question) => {
            const answer = candidate.answers.find(
              (a) => a.question_key === question.key,
            );
            const label = question.options?.find(
              (o) => o.key === answer?.self_choice,
            )?.label;
            const accepted = question.options
              ?.filter((o) => answer?.partner_choices?.includes(o.key))
              .map((o) => o.label);
            return (
              <Stack key={question.key} spacing={0.5}>
                <Typography sx={{ fontWeight: 650 }}>
                  {question.title}
                </Typography>
                <Typography variant="body2">
                  Their answer: {label ?? "Not answered"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Accepts: {accepted?.join(", ") || "Not specified"}
                  {answer?.importance ? ` · Weight ${answer.importance}` : ""}
                  {answer?.dealbreaker ? " · Dealbreaker" : ""}
                </Typography>
              </Stack>
            );
          })}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
