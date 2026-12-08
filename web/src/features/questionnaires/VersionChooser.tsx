import { Button, MenuItem, Stack, TextField } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useQuestionnaireVersions } from "../../api/questionnaires/questionnaire.queries";
import type { QuestionnaireData } from "../../api/questionnaires/QuestionnaireApi";

export function VersionChooser({
  userId,
  catalogue,
}: {
  userId: string;
  catalogue: QuestionnaireData;
}) {
  const versions = useQuestionnaireVersions(userId);
  const navigate = useNavigate();
  const items = new Map(
    (versions.data?.pages.flatMap((page) => page.items) ?? []).map((item) => [
      item.version,
      item,
    ]),
  );
  if (!items.has(catalogue.definition.version))
    items.set(catalogue.definition.version, {
      version: catalogue.definition.version,
      title: catalogue.definition.title,
      question_count: catalogue.definition.questions.length,
      is_current: catalogue.is_current,
    });
  return (
    <Stack spacing={1} sx={{ mb: 3, maxWidth: 440 }}>
      <TextField
        select
        label="Questionnaire version"
        value={catalogue.definition.version}
        onChange={(event) =>
          navigate(
            `/questionnaire?version=${encodeURIComponent(event.target.value)}`,
          )
        }
      >
        {[...items.values()].map((item) => (
          <MenuItem value={item.version} key={item.version}>
            {item.title} · {item.version}
            {item.is_current ? " (current)" : ""}
          </MenuItem>
        ))}
      </TextField>
      {versions.isError && (
        <Button onClick={() => void versions.refetch()}>
          Retry loading versions
        </Button>
      )}
      {versions.hasNextPage && (
        <Button
          onClick={() => void versions.fetchNextPage()}
          disabled={versions.isFetchingNextPage}
        >
          More versions
        </Button>
      )}
    </Stack>
  );
}
