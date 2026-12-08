import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAnswerHistory } from "../../api/questionnaires/questionnaire.queries";

export function AnswerHistory({
  userId,
  profileId,
  version,
}: {
  userId: string;
  profileId: string;
  version: string;
}) {
  const [open, setOpen] = useState(false);
  const history = useAnswerHistory(userId, profileId, version, open);
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Accordion
      expanded={open}
      onChange={(_, expanded) => setOpen(expanded)}
      variant="outlined"
      sx={{ mt: 3 }}
    >
      <AccordionSummary expandIcon={<ExpandMoreRounded />}>
        <Typography>Saved revisions</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1}>
          {history.isFetching && !history.data && (
            <Typography role="status">Loading saved revisions…</Typography>
          )}
          {history.isError && (
            <Alert
              severity="error"
              action={
                <Button onClick={() => void history.refetch()}>Retry</Button>
              }
            >
              Could not load saved revisions.
            </Alert>
          )}
          {history.isSuccess && !items.length && (
            <Typography color="text.secondary">
              No saved revisions yet. Save your progress to create the first
              one.
            </Typography>
          )}
          {items.map((item) => (
            <Button
              key={item.revision}
              component={Link}
              to={`/questionnaire?version=${encodeURIComponent(version)}&revision=${item.revision}`}
              sx={{ justifyContent: "flex-start", textAlign: "left" }}
            >
              Revision {item.revision} · {item.progress.answered_self} answered
              · {new Date(item.saved_at).toLocaleString()}
            </Button>
          ))}
          {history.hasNextPage && (
            <Button
              onClick={() => void history.fetchNextPage()}
              disabled={history.isFetchingNextPage}
            >
              Load earlier revisions
            </Button>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
