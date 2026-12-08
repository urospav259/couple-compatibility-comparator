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
import { Link } from "react-router-dom";
import { useState } from "react";
import { useSourceHistory } from "../../api/sources/source.queries";

export function SourceHistory({ user, id }: { user: string; id: string }) {
  const [open, setOpen] = useState(false);
  const history = useSourceHistory(user, id, open);
  return (
    <Accordion
      expanded={open}
      onChange={(_, value) => setOpen(value)}
      variant="outlined"
    >
      <AccordionSummary expandIcon={<ExpandMoreRounded />}>
        Source revisions
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1}>
          {history.isPending && (
            <Typography role="status">Loading source revisions…</Typography>
          )}
          {history.isError && (
            <Alert
              severity="error"
              action={
                <Button onClick={() => void history.refetch()}>Retry</Button>
              }
            >
              {history.error.message}
            </Alert>
          )}
          {history.data?.pages
            .flatMap((page) => page.items)
            .map((row) => (
              <Button
                component={Link}
                key={row.revision}
                to={`/sources?source=${id}&revision=${row.revision}`}
                sx={{ justifyContent: "flex-start" }}
              >
                Revision {row.revision} ·{" "}
                {row.provenance.method.replaceAll("_", " ")} ·{" "}
                {new Date(row.saved_at).toLocaleString()}
              </Button>
            ))}
          {history.hasNextPage && (
            <Button
              disabled={history.isFetchingNextPage}
              onClick={() => void history.fetchNextPage()}
            >
              Load earlier revisions
            </Button>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
